/**
 * AISShopImport.gs : ดึงไฟล์ Daily (ทุกภาค) และ Care Plus จาก Gmail / Google Drive ส่งเข้า Supabase
 * สร้างเป็นโปรเจกต์ Apps Script ใหม่ แยกจากระบบเดิม ไม่ใช้ Google Sheet
 *
 * ตั้งค่าใน Project Settings > Script Properties (ห้ามใส่รหัสในโค้ด)
 *   SUPABASE_URL     https://xxxx.supabase.co
 *   SUPABASE_KEY     publishable key (sb_publishable_...)  ห้ามใช้ secret / service_role
 *   IMPORT_TOKEN     รหัสนำเข้าที่ได้จาก Supabase
 *   DRIVE_FOLDER_ID  (ไม่บังคับ) โฟลเดอร์ที่ Power Automate เซฟไฟล์แนบไว้
 *
 * ใช้งาน : รัน checkSetup > รัน installHourly ครั้งเดียว > ถ้าต้องการย้อนหลัง รัน backfill
 */
var AIS_START = '2026-12-01';      // วันเริ่มระบบ
var AIS_LOOKBACK_DAYS = 4;         // รอบปกติดูย้อนกี่วัน
var AIS_CHUNK = 1000;              // แถวต่อการส่ง 1 ครั้ง
var AIS_MAX_MS = 270000;           // หยุดก่อนชนเพดาน 6 นาที รอบถัดไปทำต่อ

// คอลัมน์ที่ส่ง เท่านั้น : ชื่อ ที่อยู่ เบอร์ เลขบัตรของลูกค้าไม่ถูกอ่านออกมา
var AIS_DAILY_COLS = ['LOCATION CODE', 'PROCESS DATE', 'LOCATION REGION', 'SALE TYPE', 'RECPT/INV DATE', 'RECPT/INV NO', 'DOC TYPE', 'CN DATE',
  'STATUS', 'PRODUCT TYPE', 'BRAND', 'MODEL', 'SERIAL NO', 'QTY', 'GRAND TOTAL', 'PAY TYPE', 'PAID AMT',
  'SALE EMPLOYEE CODE', 'SALE EMPLOYEE NAME', 'SALE_EMPLOYEE_ID'];
var AIS_CARE_COLS = ['order_num', 'order_completed_dt', 'location_cd', 'location_region', 'emp_login', 'order_imei_number', 'order_brand', 'order_model',
  'package_duration', 'order_price_per_unit', 'order_promotion_name', 'delete_dt'];

/** ตั้งให้ทำงานทุกชั่วโมง (รันครั้งเดียว) */
function installHourly() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'runImport') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('runImport').timeBased().everyHours(1).create();
  Logger.log('ตั้งเวลาแล้ว ทำงานทุกชั่วโมง');
}
/** ตรวจว่าต่อ Supabase ได้ */
function checkSetup() { aisRpc_('import_seen', { p_md5: ['test'] }); Logger.log('เชื่อมต่อ Supabase สำเร็จ'); }
/** รอบปกติ */
function runImport() { aisRun_(aisDaysAgo_(AIS_LOOKBACK_DAYS)); }
/** ย้อนหลังตั้งแต่วันเริ่มระบบ ถ้าขึ้นว่ายังไม่หมด ให้รันซ้ำ */
function backfill() { aisRun_(AIS_START); }

function aisRun_(since) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) { Logger.log('รอบก่อนยังทำงานอยู่'); return; }
  try {
    if (since < AIS_START) since = AIS_START;
    var t0 = Date.now(), files = aisFromGmail_(since).concat(aisFromDrive_(since)), ok = 0, fail = 0;
    if (!files.length) { Logger.log('ไม่พบไฟล์ใหม่'); return; }
    files.forEach(function (f) { f.md5 = aisMd5_(f.blob.getBytes()); });
    var seen = {};
    for (var s = 0; s < files.length; s += 200) aisRpc_('import_seen', { p_md5: files.slice(s, s + 200).map(function (f) { return f.md5; }) }).forEach(function (m) { seen[m] = 1; });
    // เก่าไปใหม่ เพื่อให้ไฟล์แก้ไขที่ส่งมาทีหลังเป็นตัวสุดท้าย
    files.sort(function (a, b) { return a.time - b.time; });
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      if (seen[f.md5]) continue;
      if (Date.now() - t0 > AIS_MAX_MS) { Logger.log('ยังไม่หมด รอบถัดไปจะทำต่อ'); break; }
      seen[f.md5] = 1;
      try { aisUnpack_(f.blob, f.name, 0).forEach(function (x) { aisSend_(x, f.md5); ok++; }); }
      catch (e) { fail++; Logger.log('ผิดพลาด ' + f.name + ' : ' + e.message); }
    }
    Logger.log('เสร็จ ส่ง ' + ok + ' ไฟล์ ผิดพลาด ' + fail + ' ไฟล์');
  } finally { lock.releaseLock(); }
}

function aisWanted_(name) { return /TDMDailySales_\d{8}_[A-Z]+/i.test(name) || /care.?plus/i.test(name) && /\.(csv|zip)$/i.test(name) || /daily.*\.zip$/i.test(name); }
function aisFromGmail_(since) {
  var out = [], q = 'has:attachment {filename:zip filename:csv} after:' + since.replace(/-/g, '/'), start = 0, th;
  var min = new Date(since + 'T00:00:00+07:00').getTime();
  do {
    th = GmailApp.search(q, start, 100); start += 100;
    GmailApp.getMessagesForThreads(th).forEach(function (ms) { ms.forEach(function (m) {
      if (m.getDate().getTime() < min) return;
      m.getAttachments({ includeInlineImages: false }).forEach(function (a) { if (aisWanted_(a.getName())) out.push({ name: a.getName(), blob: a.copyBlob(), time: m.getDate().getTime() }); });
    }); });
  } while (th.length === 100);
  return out;
}
function aisFromDrive_(since) {
  var id = PropertiesService.getScriptProperties().getProperty('DRIVE_FOLDER_ID'), out = [];
  if (!id) return out;
  var it = DriveApp.getFolderById(id).searchFiles("modifiedDate >= '" + since + "T00:00:00+07:00' and trashed = false");
  while (it.hasNext()) { var f = it.next(); if (aisWanted_(f.getName())) out.push({ name: f.getName(), blob: f.getBlob(), time: f.getLastUpdated().getTime() }); }
  return out;
}

/** แตก zip (รวม zip ซ้อน zip) คืนรายการไฟล์ข้อความ */
function aisUnpack_(blob, name, depth) {
  if (/\.zip$/i.test(name)) {
    if (depth > 2) return [];
    var out = [];
    Utilities.unzip(blob.setContentType('application/zip')).forEach(function (b) { if (/\.(zip|csv|txt)$/i.test(b.getName())) out = out.concat(aisUnpack_(b, b.getName(), depth + 1)); });
    if (!out.length && depth === 0) throw new Error('ไม่พบไฟล์ข้อมูลใน zip');
    return out;
  }
  return [{ name: name.split('/').pop(), blob: blob }];
}

function aisSend_(x, md5) {
  var p = aisParse_(x.name, aisText_(x.blob));
  var id = aisRpc_('import_begin', { p_kind: p.kind, p_region: p.region, p_date: p.date, p_file: x.name, p_md5: md5 });
  for (var i = 0; i < p.rows.length; i += AIS_CHUNK) aisRpc_('import_rows', { p_batch: id, p_rows: p.rows.slice(i, i + AIS_CHUNK) });
  var r = aisRpc_('import_commit', { p_batch: id, p_expected: p.rows.length });
  Logger.log(x.name + ' : ' + r.status + ' ' + (r.message || r.rows + ' แถว'));
}

/** อ่านไฟล์ หยิบเฉพาะคอลัมน์ที่กำหนด ตามชื่อหัวคอลัมน์ */
function aisParse_(name, text) {
  text = text.replace(/^\uFEFF/, '');
  var first = text.slice(0, text.indexOf('\n'));
  if (first.indexOf('LOCATION CODE') >= 0 && first.indexOf('|') > 0) {
    var m = /_(\d{4})(\d{2})(\d{2})_([A-Z]+)/i.exec(name);
    if (!m) throw new Error('ชื่อไฟล์ไม่มีวันที่หรือภาค');
    var lines = text.split(/\r?\n/), c = aisCols_(lines[0].split('|'), AIS_DAILY_COLS), rows = [];
    for (var i = 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      var v = lines[i].split('|'), r = c.map(function (k) { return aisVal_(v[k]); });
      if (!/^\d+$/.test(r[0] || '')) throw new Error('แถว ' + (i + 1) + ' รหัสสาขาผิด รูปแบบไฟล์อาจเปลี่ยน');
      r[1] = aisDate_(r[1]); r[4] = aisDate_(r[4]); r[7] = aisDate_(r[7]);
      if (r[9] !== 'DEVICE') r[12] = null;           // เก็บเลขเครื่องเฉพาะ Device ไม่เก็บเลขซิม
      r[13] = aisNum_(r[13], i); r[14] = aisNum_(r[14], i); r[16] = aisNum_(r[16], i);
      rows.push(r);
    }
    return { kind: 'DAILY', region: m[4].toUpperCase(), date: m[1] + '-' + m[2] + '-' + m[3], rows: rows };
  }
  if (first.indexOf('order_num') >= 0 && first.indexOf('order_imei_number') >= 0) {
    var a = Utilities.parseCsv(text), cc = aisCols_(a[0], AIS_CARE_COLS), out = [];
    for (var j = 1; j < a.length; j++) {
      if (a[j].length < a[0].length) continue;
      var o = cc.map(function (k) { return aisVal_(a[j][k]); });
      if (!o[0]) continue;
      o[1] = aisDate_(o[1]); o[9] = aisNum_(o[9], j); out.push(o);
    }
    return { kind: 'CARE', region: null, date: null, rows: out };
  }
  throw new Error('ไม่ใช่ไฟล์ Daily หรือ Care Plus CSV ที่รู้จัก');
}
function aisCols_(head, want) {
  head = head.map(function (h) { return h.trim(); });
  return want.map(function (w) { var k = head.indexOf(w); if (k < 0) throw new Error('ไม่พบคอลัมน์ ' + w); return k; });
}
function aisVal_(s) { s = (s === undefined || s === null) ? '' : String(s).trim(); return s === '' ? null : s; }
function aisNum_(s, i) { if (s === null) return null; var n = Number(s.replace(/,/g, '')); if (isNaN(n)) throw new Error('แถว ' + (i + 1) + ' ตัวเลขผิด รูปแบบไฟล์อาจเปลี่ยน'); return n; }
function aisDate_(s) {
  if (!s) return null;
  var m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(s); if (m) return m[3] + '-' + m[2] + '-' + m[1];
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return m[0];
  throw new Error('รูปแบบวันที่ไม่รู้จัก');
}
function aisText_(blob) {
  var b = blob.getBytes();
  if ((b[0] & 255) === 0xEF && (b[1] & 255) === 0xBB) return blob.getDataAsString('UTF-8');
  try { return blob.getDataAsString('windows-874'); } catch (e) { return blob.getDataAsString('TIS-620'); }
}
function aisMd5_(bytes) { return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, bytes).map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join(''); }
function aisDaysAgo_(n) { return Utilities.formatDate(new Date(Date.now() - n * 86400000), 'Asia/Bangkok', 'yyyy-MM-dd'); }
function aisRpc_(fn, body) {
  var p = PropertiesService.getScriptProperties(), url = p.getProperty('SUPABASE_URL'), key = p.getProperty('SUPABASE_KEY'), tok = p.getProperty('IMPORT_TOKEN');
  if (!url || !key || !tok) throw new Error('ยังตั้งค่า Script Properties ไม่ครบ');
  if (/^sb_secret_/.test(key)) throw new Error('ใช้ publishable key เท่านั้น ห้ามใช้ secret key');
  body.p_token = tok;
  var r = UrlFetchApp.fetch(url.replace(/\/+$/, '') + '/rest/v1/rpc/' + fn, { method: 'post', contentType: 'application/json', headers: { apikey: key }, payload: JSON.stringify(body), muteHttpExceptions: true });
  if (r.getResponseCode() >= 300) throw new Error(fn + ' ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200));
  return JSON.parse(r.getContentText());
}
