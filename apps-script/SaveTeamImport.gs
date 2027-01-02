/**
 * SaveTeamImport.gs : ดึงไฟล์ Save team จากโฟลเดอร์ Google Drive เดียวกับไฟล์ DT ส่งเข้าระบบ
 * วางเป็นไฟล์ใหม่ในโปรเจกต์เดียวกับ AISShopImport.gs (ไม่ต้องแก้ไฟล์เดิม ใช้ค่าตั้งเดิมทั้งหมด)
 *
 * ใช้งาน : 1) รัน saveNow ดึงไฟล์ที่วางไว้แล้วทันที  2) รัน installSave ครั้งเดียว ให้เช็คเองทุก 5 นาที
 * รับ .csv / .zip ที่ชื่อมี save และ team (เช่น SAVE_TEAM_DAILY_..._part1.csv) อย่าเปลี่ยนเลข part
 * ส่งเฉพาะยอดรวมต่อ วัน / สาขา / User / เหตุผล ไม่ส่งเบอร์ รหัสลูกค้า หรือเลขเคส
 * นำเข้าสำเร็จแล้ว : เก็บสำเนาที่ปิดข้อมูลเป็น XXXX ในโฟลเดอร์ Shop-Masked แล้วย้ายต้นฉบับไปถังขยะ (ใช้ MaskFiles.gs ร่วมด้วย)
 */
var SVT_DAYS = 4;          // ดูไฟล์ที่วางย้อนหลังกี่วัน
var SVT_MASK = true;       // true = ปิดข้อมูลแล้วย้ายต้นฉบับลงถังขยะ (กู้คืนได้ 30 วัน) · false = ไม่แตะต้นฉบับ

function installSave() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'saveNow') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('saveNow').timeBased().everyMinutes(5).create();
  Logger.log('ตั้งเวลาแล้ว เช็คไฟล์ Save team ทุก 5 นาที');
}
function saveNow() {
  var P = PropertiesService.getScriptProperties(), id = (P.getProperty('DRIVE_FOLDER_ID') || '').trim(), list = [];
  if (!id) throw new Error('ยังไม่ได้ใส่ DRIVE_FOLDER_ID ใน Script Properties');
  var min = new Date(aisDaysAgo_(SVT_DAYS) + 'T00:00:00+07:00').getTime(), it = DriveApp.searchFiles("'" + id + "' in parents and trashed = false and title contains 'save'");
  while (it.hasNext()) {
    var f = it.next(), t = Math.max(f.getDateCreated().getTime(), f.getLastUpdated().getTime());
    if (t >= min && svtKnown_(f.getName()) && P.getProperty('SAVE_' + f.getId()) !== String(f.getLastUpdated().getTime())) list.push({ f: f, t: t });
  }
  if (!list.length) Logger.log('ไม่พบไฟล์ Save team ใหม่');
  if (!list.length && !(SVT_MASK && svtLeft_(id).length)) return;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) { Logger.log('ระบบนำเข้า DT กำลังทำงาน รอบถัดไปทำต่อ'); return; }
  try {
    list.sort(function (a, b) { return a.t - b.t; });   // เก่าไปใหม่ : ไฟล์ล่าสุดเป็นตัวสุดท้าย
    list.forEach(function (x) {
      var f = x.f, stamp = String(f.getLastUpdated().getTime());
      try {
        var blob = f.getBlob(), md5 = 'sv1-' + aisMd5_(blob.getBytes()), good = true;
        if (aisRpc_('import_seen', { p_md5: [md5] }).length) Logger.log(f.getName() + ' : เคยอ่านไฟล์นี้แล้ว');
        else {
          var parts = aisUnpack_(blob, f.getName(), 0).filter(function (p) { return svtKnown_(p.name); });
          if (!parts.length) throw new Error('ไม่พบไฟล์ Save team ใน zip');
          parts.forEach(function (p) { if (svtSend_(p, md5) !== 'OK') good = false; });
        }
        P.setProperty('SAVE_' + f.getId(), stamp);
        if (good) P.deleteProperty('SAVEBAD_' + f.getId()); else P.setProperty('SAVEBAD_' + f.getId(), stamp);
      } catch (e) { Logger.log('ผิดพลาด ' + f.getName() + ' : ' + e.message + ' (รอบถัดไปลองใหม่)'); }
    });
    if (SVT_MASK) svtLeft_(id).forEach(svtMask_);
  } finally { lock.releaseLock(); }
}
// ---------- ปิดข้อมูลต้นฉบับ ----------
/** ไฟล์ Save team ที่นำเข้าแล้วแต่ต้นฉบับยังอยู่ (ไฟล์ที่ระบบไม่รับ หรือเคยปิดข้อมูลไม่ผ่าน จะไม่แตะ) */
function svtLeft_(id) {
  var P = PropertiesService.getScriptProperties(), out = [], it = DriveApp.searchFiles("'" + id + "' in parents and trashed = false and title contains 'save'");
  while (it.hasNext()) {
    var f = it.next(), k = f.getId(), stamp = String(f.getLastUpdated().getTime());
    if (svtKnown_(f.getName()) && P.getProperty('SAVE_' + k) === stamp && !P.getProperty('SAVEBAD_' + k) && P.getProperty('SAVENOMASK_' + k) !== stamp) out.push(f);
  }
  return out.sort(function (a, b) { return a.getDateCreated().getTime() - b.getDateCreated().getTime(); });   // เก่าไปใหม่ : สำเนาที่เหลือเป็นไฟล์ล่าสุด
}
function svtMask_(f) {
  var P = PropertiesService.getScriptProperties(), name = f.getName();
  try {
    var blob = f.getBlob(); if (!aisRpc_('import_seen', { p_md5: ['sv1-' + aisMd5_(blob.getBytes())] }).length) return;   // ยังไม่นำเข้า ไม่แตะ
    var made = aisUnpack_(blob, name, 0).filter(function (p) { return svtKnown_(p.name); }).map(function (p) { var t = svtMaskText_(p.name, aisText_(p.blob)); return { name: p.name, text: t, mon: svtMon_(p.name, t) }; });
    if (!made.length) throw new Error('ไม่พบข้อมูลในไฟล์');
    var out = maskFolder_(aisFolder_());
    made.forEach(function (m) {
      var zn = m.name.replace(/\.[^.]+$/, '') + '_' + m.mon + '.zip', old = out.getFilesByName(zn), was = []; while (old.hasNext()) was.push(old.next());
      out.createFile(Utilities.zip([Utilities.newBlob(m.text, 'text/csv', m.name)], zn));
      was.forEach(function (o) { o.setTrashed(true); });
    });
    f.setTrashed(true); Logger.log(name + ' : ปิดข้อมูลแล้ว สำเนาอยู่ใน ' + MASK_FOLDER + ' ต้นฉบับอยู่ในถังขยะ');
  } catch (e) { P.setProperty('SAVENOMASK_' + f.getId(), String(f.getLastUpdated().getTime())); Logger.log('ปิดข้อมูลไม่ได้ ' + name + ' : ' + e.message + ' (ต้นฉบับยังอยู่)'); }
}
/** เดือนล่าสุดในไฟล์ (202612) ต่อท้ายชื่อสำเนา : ไฟล์เดือนใหม่ไม่ทับสำเนาเดือนเก่า */
function svtMon_(name, text) { return svtParse_(name, text.replace(/^\uFEFF/, '')).rows.map(function (r) { return r[0]; }).sort().pop().slice(0, 7).replace('-', ''); }
/** เหลือเฉพาะช่องที่ระบบใช้ ที่เหลือ = XXXX และตรวจว่าสรุปยอดได้เท่าต้นฉบับทุกแถว */
function svtMaskText_(name, text) {
  text = text.replace(/^\uFEFF/, '');
  var a = svtCsv_(text), n = a[0].length, c = aisCols_(a[0], SVT_COLS), q = function (x) { return /[",\r\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
  var o = '\uFEFF' + a.map(function (r, i) {
    return r.map(function (x, k) {
      if (i === 0) return q(x); if (r.length !== n) return maskCell_(x);
      if (k === c[2]) return /^[A-Za-z0-9._-]{1,40}$/.test(String(x).trim()) ? x : '';        // ช่องพนักงานที่มีชื่อคนหลุดมา ให้เว้นว่าง
      if (k === c[3]) return q(x.replace(/\d{5,}/g, ''));                                       // เบอร์ที่พิมพ์ปนในเหตุผล
      return c.indexOf(k) >= 0 ? q(x) : maskCell_(x);
    }).join(',');
  }).join('\r\n');
  var key = function (t) { return svtParse_(name, t).rows.map(function (r) { return r.join('|'); }).sort().join('\n'); };
  if (key(text) !== key(o.replace(/^\uFEFF/, ''))) throw new Error('ยอดในสำเนาไม่ตรงกับต้นฉบับ');
  return o;
}
function svtKnown_(name) { return /save.*team.*\.(csv|zip)$/i.test(name); }
function svtSend_(x, md5) {
  var p = svtParse_(x.name, aisText_(x.blob).replace(/^\uFEFF/, ''));
  var id = aisRpc_('import_begin', { p_kind: p.kind, p_region: p.region, p_date: null, p_file: x.name, p_md5: md5 });
  for (var i = 0; i < p.rows.length; i += 1000) aisRpc_('import_rows', { p_batch: id, p_rows: p.rows.slice(i, i + 1000) });
  var r = aisRpc_('import_commit', { p_batch: id, p_expected: p.rows.length });
  Logger.log(x.name + ' : ' + (r.status === 'OK' ? 'สำเร็จ ' + r.rows + ' รายการ ข้อมูลถึง ' + r.to : 'ไม่รับไฟล์ ' + r.message));
  return r.status;
}

// ---------- อ่านไฟล์ : กติกาเดียวกับหน้าเว็บ (parser.js) ----------
var SVT_COLS = ['transaction_date', 'location_code', 'created_order_by_emp', 'order_reason', 'save_status_yn_m1'];
/** Save team : สรุปเป็นจำนวนต่อ วัน / สาขา / User / เหตุผล ในสคริปต์นี้ ไม่ส่งเบอร์ รหัสลูกค้า หรือเลขเคสออกไป */
function svtParse_(name, text) {
  var a = svtCsv_(text), c = aisCols_(a[0], SVT_COLS), sum = {}, bad = 0, ds = [], i, v;
  for (i = 1; i < a.length; i++) if (a[i].length === a[0].length) ds.push(aisVal_(a[i][c[0]]));
  var dm = ds.some(function (d) { var m = /^(\d{1,2})\/\d{1,2}\/\d{4}/.exec(d || ''); return m && +m[1] > 12; });   // ไฟล์ที่เปิดแล้วบันทึกจาก Excel : ดูว่าเลขแรกเป็นวันหรือเดือน
  var md = ds.some(function (d) { var m = /^\d{1,2}\/(\d{1,2})\/\d{4}/.exec(d || ''); return m && +m[1] > 12; });
  var day = function (d) { var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(d || ''); if (!m) return aisDate_(d); if (!dm && !md) throw new Error('อ่านวันที่ไม่ได้ว่าเลขไหนเป็นวันหรือเดือน ใช้ไฟล์ต้นฉบับที่ยังไม่เปิดใน Excel'); return m[3] + '-' + ('0' + (dm ? m[2] : m[1])).slice(-2) + '-' + ('0' + (dm ? m[1] : m[2])).slice(-2); };
  for (i = 1; i < a.length; i++) {
    if (a[i].length !== a[0].length) { if (a[i].join('').trim()) bad++; continue; }
    v = c.map(function (k) { return aisVal_(a[i][k]); });
    if (v[4] !== 'Y' && v[4] !== 'N') { bad++; continue; }
    if (!/^\d{3,6}$/.test(v[1] || '')) throw new Error('แถว ' + (i + 1) + ' รหัสสาขาผิด รูปแบบไฟล์อาจเปลี่ยน');
    var k = [day(v[0]), v[1], /^[A-Za-z0-9._-]{1,40}$/.test(v[2] || '') ? v[2].toLowerCase() : '', svtReason_(v[3])], q = k.join('|'), r = sum[q] || (sum[q] = k.concat([0, 0]));
    r[v[4] === 'Y' ? 4 : 5]++;
  }
  if (bad > a.length * .01) throw new Error('มี ' + bad + ' แถวที่อ่านไม่ได้ รูปแบบไฟล์อาจเปลี่ยน');
  var rows = Object.keys(sum).map(function (x) { return sum[x].map(function (y, j) { return j > 3 ? String(y) : y; }); }), p = /part\s*(\d{1,2})/i.exec(name);
  return { kind: 'SAVE', region: 'P' + (p ? +p[1] : 1), date: null, rows: rows };
}
/** รวมเหตุผลที่เขียนต่างกันจาก 2 ระบบ (IM / Order) ให้เป็นชื่อเดียวกัน */
var SVT_REASONS = [[/ควบคุมค่าใช้จ่าย|ลดค่าใช้จ่าย\/ควบคุม/, 'ควบคุมค่าใช้จ่าย'], [/(หลายหมายเลข|เบอร์อื่น).*true/, 'มีเบอร์อื่นของ True'], [/(หลายหมายเลข|เบอร์อื่น).*dtac/, 'มีเบอร์อื่นของ DTAC'], [/หลายหมายเลข|เบอร์อื่น/, 'มีหลายเบอร์ในระบบเรา'],
  [/ไม่ได้ใช้งานเอง|บุคคลอื่นใช้/, 'ไม่ได้ใช้เอง / ให้คนอื่นใช้'], [/ต่างประเทศ/, 'เดินทางไปต่างประเทศ'], [/สุขภาพ/, 'ปัญหาสุขภาพ'], [/บริษัท.*ออกค่าใช้จ่าย/, 'บริษัทออกค่าใช้จ่ายให้'], [/ซิมฟรี/, 'ยกเลิกซิมฟรีจากโปรเน็ตบ้าน'],
  [/เครือข่ายอื่น/, 'สนใจโปรเครือข่ายอื่น'], [/เหมาจ่าย/, 'ไม่ชอบโปรเหมาจ่ายรายเดือน'], [/แพง/, 'โปรแพง'], [/ต่อโปรโมชั่นเดิม|ต่อโปรโมชันเดิม/, 'ไม่ได้ต่อโปรเดิม'], [/ไม่อั้น/, 'อยากได้เน็ตไม่อั้น ไม่ลดสปีด'], [/ใช้งานน้อย/, 'ไม่มีโปรสำหรับใช้น้อย'],
  [/contractend|ครบกำหนดสัญญา/, 'ครบกำหนดสัญญา'], [/(handset|campaign).*true/, 'สนใจเครื่องพร้อมแพ็กของ True'], [/(handset|campaign).*dtac/, 'สนใจเครื่องพร้อมแพ็กของ DTAC'], [/handset|campaign/, 'สนใจเครื่องพร้อมแพ็กของเรา'],
  [/(promotion|โปร).*true/, 'สนใจโปรของ True'], [/(promotion|โปร).*dtac/, 'สนใจโปรของ DTAC'], [/สัญญาณ/, 'สัญญาณอ่อน'], [/internet.*เกินโปร|voice.*เกินโปร|ยอดสูงใช้งาน/, 'ยอดสูงจากใช้เกินโปร'], [/บริการเสริม/, 'ยอดสูงจากบริการเสริม'], [/network|อินเตอร์เน็ต|อินเทอร์เน็ต/, 'ปัญหาการใช้เน็ต'],
  [/โฉลก/, 'เบอร์ไม่ถูกโฉลก'], [/รบกวน/, 'เบอร์ถูกรบกวน'], [/มงคล/, 'อยากเปิดเบอร์มงคล'], [/ส่วนตัว|ไม่สะดวกแจ้ง/, 'เหตุผลส่วนตัว'], [/พนักงาน/, 'ไม่พอใจพนักงาน / บริการ']];
function svtReason_(s) {
  if (!s) return 'ไม่ระบุเหตุผล'; var z = s.toLowerCase().replace(/\s+/g, ''), i;
  for (i = 0; i < SVT_REASONS.length; i++) if (SVT_REASONS[i][0].test(z)) return SVT_REASONS[i][1];
  s = s.replace(/^\s*\d+\s*-?\s*/, '').replace(/^\s*:\s*/, '').replace(/AIS/gi, '').replace(/\d{5,}/g, '').replace(/\s+/g, ' ').trim(); if (s.indexOf(':') > 0) s = s.slice(s.indexOf(':') + 1).trim() || s;
  return s.slice(0, 60) || 'อื่น ๆ';
}
function svtCsv_(t) {
  var out = [], r = [], c = '', q = false;
  for (var i = 0; i < t.length; i++) {
    var h = t[i];
    if (q) { if (h === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += h; }
    else if (h === '"') q = true;
    else if (h === ',') { r.push(c); c = ''; }
    else if (h === '\n') { r.push(c); out.push(r); r = []; c = ''; }
    else if (h !== '\r') c += h;
  }
  if (c || r.length) { r.push(c); out.push(r); }
  return out;
}
