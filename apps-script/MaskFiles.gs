/**
 * MaskFiles.gs : ปิดข้อมูลส่วนตัวในไฟล์ต้นฉบับหลังนำเข้าแล้ว
 * วางในโปรเจกต์เดียวกับ AISShopImport.gs (เพิ่มเป็นไฟล์ใหม่ ไม่ต้องแก้ไฟล์เดิม)
 *
 * ทุกช่องที่ระบบไม่ใช้ = XXXX เหลือเฉพาะช่องใน AIS_DAILY_COLS / AIS_CARE_COLS
 * IMEI = XXXX ด้วย เพราะระบบเช็กเครื่องยกเลิกของ Care Plus เสร็จตั้งแต่ตอนนำเข้าแล้ว (ฐานข้อมูลอ่าน XXXX เป็นค่าว่าง)
 * สำเนาที่ปิดแล้วอยู่ในโฟลเดอร์ Shop-Masked ใช้นำเข้าใหม่ได้ ยอดเท่าเดิม
 * ต้นฉบับย้ายไปถังขยะ (กู้คืนได้ 30 วัน จากนั้น Google ลบถาวร) เมื่ออ่านสำเนาแล้วตรงกับต้นฉบับทุกแถวเท่านั้น
 *
 * ใช้งาน : 1) testMask ลอง 1 ไฟล์ ต้นฉบับไม่ถูกแตะ  2) maskNow ทำทั้งหมด กดครั้งเดียว ถ้ายังไม่หมดระบบทำต่อเองทุก 1-2 นาทีจนครบ  3) installMask ตั้งให้ทำเองทุกคืน
 */
var MASK_FOLDER = 'Shop-Masked';
var MASK_TEXT = 'XXXX';
var MASK_IMEI = ['SERIAL NO', 'order_imei_number'];
var MASK_MAX_MS = 240000;

function testMask() { maskRun_(true); }
function maskNow() { maskRun_(false); }
/** ทำต่อจากรอบก่อนเอง (ระบบตั้งให้ ไม่ต้องกด) */
function maskMore() { maskStop_(); maskRun_(false); }
function maskStop_() { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'maskMore') ScriptApp.deleteTrigger(t); }); }
function installMask() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'maskNow') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('maskNow').timeBased().everyDays(1).atHour(3).inTimezone('Asia/Bangkok').create();
  Logger.log('ตั้งเวลาแล้ว ปิดข้อมูลทุกคืน ตี 3-4');
}

function maskRun_(test) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) { if (!test) { maskStop_(); ScriptApp.newTrigger('maskMore').timeBased().after(120000).create(); } Logger.log('ระบบนำเข้ากำลังทำงาน' + (test ? ' ลองใหม่อีกครั้ง' : ' ระบบจะลองใหม่เองใน 2-3 นาที')); return; }
  try {
    var t0 = Date.now(), src = aisFolder_(), P = PropertiesService.getScriptProperties(), out = null, list = [], done = 0, wait = 0, other = 0, known = 0, fail = 0, more = false, all = P.getProperties();
    (function walk(d) {
      var it = d.getFiles(); while (it.hasNext()) { var f = it.next(); if (all['MASKSKIP_' + f.getId()]) { known++; continue; } if (/\.(zip|csv|eml)$/i.test(f.getName())) list.push({ f: f, t: Math.max(f.getDateCreated().getTime(), f.getLastUpdated().getTime()) }); }
      var s = d.getFolders(); while (s.hasNext()) walk(s.next());
    })(src);
    list.sort(function (a, b) { return a.t - b.t; });   // เก่าไปใหม่ : ไฟล์แก้ไขล่าสุดเป็นตัวที่เหลือ
    for (var i = 0; i < list.length; i++) {
      if (Date.now() - t0 > MASK_MAX_MS) { more = true; break; }
      var f = list[i].f, name = f.getName();
      try {
        var parts;
        if (/\.eml$/i.test(name)) {
          if (!P.getProperty('EML_' + f.getId())) { wait++; continue; }
          parts = aisMail_(f.getBlob().getDataAsString('ISO-8859-1'), 0, function (b) { return Utilities.newBlob(Utilities.base64Decode(b)); }, function (b) { return b.getDataAsString('ISO-8859-1'); });
          parts = parts.filter(function (p) { return aisKnown_(p.name) || (/\.zip$/i.test(p.name) && aisZipKnown_(p.data)); });
        } else {
          var b0 = f.getBlob(); if (!aisKnown_(name) && !(/\.zip$/i.test(name) && aisZipKnown_(b0))) { other++; if (!test) P.setProperty('MASKSKIP_' + f.getId(), '1'); continue; }
          parts = [{ name: name, data: b0 }];
        }
        if (!parts.length) { other++; if (!test) P.setProperty('MASKSKIP_' + f.getId(), '1'); continue; }       // ไม่ใช่ไฟล์ของระบบนี้ ไม่แตะ และจำไว้ไม่ต้องอ่านซ้ำ
        var md = parts.map(function (p) { return AIS_VER + aisMd5_(p.data.getBytes()); }), ok = aisRpc_('import_seen', { p_md5: md });
        if (md.some(function (m) { return ok.indexOf(m) < 0; })) { wait++; continue; }   // ยังไม่นำเข้า รอก่อน
        var made = [];
        parts.forEach(function (p) { aisUnpack_(p.data, p.name, 0).forEach(function (x) { made.push({ name: x.name, text: maskText_(x.name, aisText_(x.blob)) }); }); });
        if (!made.length) throw new Error('ไม่พบข้อมูลในไฟล์');
        out = out || maskFolder_(src);
        made.forEach(function (m) {
          var zn = (test ? 'TEST_' : '') + m.name.replace(/\.[^.]+$/, '') + '.zip', old = out.getFilesByName(zn), was = []; while (old.hasNext()) was.push(old.next());
          out.createFile(Utilities.zip([Utilities.newBlob(m.text, 'text/csv', m.name)], zn));
          was.forEach(function (o) { o.setTrashed(true); });
        });
        done++;
        if (test) { Logger.log('ทดลองเสร็จ : เปิดดู TEST_' + made[0].name.replace(/\.[^.]+$/, '') + '.zip ในโฟลเดอร์ ' + MASK_FOLDER + ' ต้นฉบับยังอยู่ครบ'); return; }
        f.setTrashed(true);
      } catch (e) { fail++; Logger.log('ข้าม ' + name + ' : ' + e.message + ' (ต้นฉบับยังอยู่)'); }
    }
    if (!test) { maskStop_(); if (more && done + other > 0) ScriptApp.newTrigger('maskMore').timeBased().after(60000).create(); }
    Logger.log((more ? (done + other > 0 ? 'ยังไม่หมด เหลือ ' + (list.length - i) + ' ไฟล์ ระบบทำต่อเองใน 1-2 นาที' : 'ยังไม่หมด ให้รันซ้ำ') : 'ครบแล้ว') + ' · ปิดข้อมูล ' + done + ' ไฟล์ · รอนำเข้า ' + wait + ' · ไฟล์อื่นที่ไม่แตะ ' + (other + known) + ' · ผิดพลาด ' + fail);
  } finally { lock.releaseLock(); }
}

/** โฟลเดอร์ปลายทาง อยู่นอกโฟลเดอร์นำเข้า เพื่อไม่ให้ระบบอ่านซ้ำ */
function maskFolder_(src) {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('MASK_FOLDER_ID');
  if (id) { try { var d = DriveApp.getFolderById(id); if (!d.isTrashed()) return d; } catch (e) { /* สร้างใหม่ */ } }
  var up = src.getParents(), n = (up.hasNext() ? up.next() : DriveApp.getRootFolder()).createFolder(MASK_FOLDER);
  P.setProperty('MASK_FOLDER_ID', n.getId()); return n;
}

/** คืนข้อความที่ปิดข้อมูลแล้ว และตรวจว่าอ่านได้ตรงกับต้นฉบับทุกแถว */
function maskText_(name, text) {
  text = text.replace(/^\uFEFF/, '');
  var a = aisParse_(name, text), daily = a.kind === 'DAILY', o;
  if (daily) {
    var L = text.split(/\r?\n/), H = L[0].split('|'), h = H.map(function (x) { return x.trim(); }), keep = maskKeep_(h, AIS_DAILY_COLS);
    o = [L[0]];
    for (var i = 1; i < L.length; i++) if (L[i].trim()) { var v = L[i].split('|'); o.push(v.map(function (x, k) { return keep[k] ? maskSafe_(h[k], x) : maskCell_(x); }).join('|')); }
    o = o.join('\r\n');
  } else {
    var R = Utilities.parseCsv(text), ck = maskKeep_(R[0].map(function (x) { return x.trim(); }), AIS_CARE_COLS), q = function (x) { return /[",\r\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
    o = R.map(function (r, n) { var full = r.length >= R[0].length; return r.map(function (x, k) { return q(n === 0 || (full && ck[k]) ? (n ? maskSafe_(R[0][k].trim(), x) : x) : maskCell_(x)); }).join(','); }).join('\r\n');
  }
  o = '\uFEFF' + o;
  var b = aisParse_(name, o); if (a.rows.length !== b.rows.length) throw new Error('จำนวนแถวไม่ตรง');
  var C = daily ? AIS_DAILY_COLS : AIS_CARE_COLS;
  for (var j = 0; j < a.rows.length; j++) for (var c = 0; c < C.length; c++) { var x0 = a.rows[j][c]; if (MASK_IMEI.indexOf(C[c]) >= 0) x0 = x0 === null ? null : MASK_TEXT; else if (typeof x0 === 'string') x0 = aisVal_(maskSafe_(C[c], x0)); if (x0 !== b.rows[j][c]) throw new Error('แถว ' + (j + 2) + ' ช่อง ' + C[c] + ' ไม่ตรงกับต้นฉบับ'); }
  return o;
}
function maskKeep_(h, want) { var k = {}; want.forEach(function (w) { if (w && MASK_IMEI.indexOf(w) < 0) k[h.indexOf(w)] = 1; }); return k; }
function maskCell_(x) { return String(x).trim() === '' ? x : MASK_TEXT; }
/** ช่องพนักงานที่มีชื่อคนหลุดมา (ช่องเลื่อน) ให้เว้นว่าง */
function maskSafe_(col, x) { return /^(SALE EMPLOYEE CODE|SALE_EMPLOYEE_ID|SALE_ORDER_OTH_NO|emp_login)$/.test(col) && String(x).trim() !== '' && !/^[A-Za-z0-9._@\/-]{1,60}$/.test(String(x).trim()) ? '' : x; }
