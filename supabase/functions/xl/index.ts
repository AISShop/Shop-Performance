// เปิดไฟล์ Export ใน Excel บน iPhone : ฝากไฟล์ในที่เก็บส่วนตัว ได้ลิงก์สุ่มอายุ 2 นาที แล้วลบทิ้ง
// Excel บน iPhone รับเฉพาะเซิร์ฟเวอร์ที่ตอบแบบ WebDAV (OPTIONS / PROPFIND) ที่นี่ให้อ่านอย่างเดียว แก้ไขหรือดูรายการไฟล์ไม่ได้
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
const TTL = 120, MAX = 25 * 1024 * 1024, B = "xl", CT = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const cors = { "Access-Control-Allow-Origin": "https://aisshop.github.io", "Vary": "Origin", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const AL = "OPTIONS, GET, HEAD, PROPFIND", DAV = { "DAV": "1, 2", "MS-Author-Via": "DAV", "Allow": AL, "Public": AL, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const url = Deno.env.get("SUPABASE_URL")!, adm = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } }).storage.from(B);
const now = () => Math.floor(Date.now() / 1000), exp = (k: string) => +k.split("-")[0];
const purge = async () => { const { data } = await adm.list("", { limit: 1000 }); const old = (data ?? []).map((f) => f.name).filter((n) => !(exp(n) > now())); if (old.length) await adm.remove(old); return old.length; };
Deno.serve(async (q) => {
  const p = new URL(q.url).pathname.replace(/^\/functions\/v1/, "").replace(/^\/xl\/?/, ""), m = q.method;
  try {
    if (m === "OPTIONS") return q.headers.get("access-control-request-method") ? new Response("ok", { headers: cors }) : new Response(null, { status: 200, headers: { ...DAV, "Content-Length": "0" } });
    if (m === "GET" && p === "gc") { await purge(); return new Response(null, { status: 204 }); }   // ลบเฉพาะไฟล์ที่หมดอายุแล้ว
    if (m === "POST") {
      const user = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: q.headers.get("Authorization") ?? "" } }, auth: { persistSession: false } });
      const { data: me } = await user.rpc("my_access"); if (!me?.email || !me.can_export) return out({ error: "ไม่มีสิทธิ์ Export" }, 403);
      if (+(q.headers.get("content-length") ?? 0) > MAX) return out({ error: "ไฟล์ใหญ่เกินไป" }, 413);
      const b = new Uint8Array(await q.arrayBuffer()); if (b.length > MAX) return out({ error: "ไฟล์ใหญ่เกินไป" }, 413); if (b[0] !== 0x50 || b[1] !== 0x4b) return out({ error: "ไม่ใช่ไฟล์ Excel" }, 400);
      const key = `${now() + TTL}-${[...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, "0")).join("")}`;
      const { error } = await adm.upload(key, b, { contentType: CT, cacheControl: "0" }); if (error) throw error;
      // @ts-ignore EdgeRuntime มีในเครื่องของ Supabase
      EdgeRuntime.waitUntil((async () => { await purge(); await new Promise((r) => setTimeout(r, (TTL + 5) * 1000)); await adm.remove([key]); })().catch(() => {}));
      return out({ key, ttl: TTL });
    }
    const t = /^(\d{10}-[0-9a-f]{64})\/([\w.-]{1,90}\.xlsx)$/.exec(p);
    if (!["GET", "HEAD", "PROPFIND"].includes(m)) return new Response(null, { status: 403, headers: DAV });
    if (!t || !(exp(t[1]) > now())) return new Response(null, { status: 404, headers: DAV });
    const at = new Date((exp(t[1]) - TTL) * 1000), tag = `"${t[1].slice(11, 27)}"`, H = { ...DAV, "Content-Type": CT, "ETag": tag, "Last-Modified": at.toUTCString() };
    if (m === "GET") { const { data, error } = await adm.download(t[1]); if (error || !data) return new Response(null, { status: 404, headers: DAV }); return new Response(data, { status: 200, headers: { ...H, "Content-Length": String(data.size) } }); }
    const { data: i, error } = await adm.info(t[1]); if (error || !i) return new Response(null, { status: 404, headers: DAV });
    const n = String(i.size ?? 0); if (m === "HEAD") return new Response(null, { status: 200, headers: { ...H, "Content-Length": n } });
    return new Response(`<?xml version="1.0" encoding="utf-8"?><D:multistatus xmlns:D="DAV:"><D:response><D:href>/functions/v1/xl/${t[1]}/${t[2]}</D:href><D:propstat><D:prop><D:displayname>${t[2]}</D:displayname><D:resourcetype/><D:getcontentlength>${n}</D:getcontentlength><D:getcontenttype>${CT}</D:getcontenttype><D:getetag>${tag}</D:getetag><D:getlastmodified>${at.toUTCString()}</D:getlastmodified><D:creationdate>${at.toISOString()}</D:creationdate></D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response></D:multistatus>`, { status: 207, headers: { ...DAV, "Content-Type": "application/xml; charset=utf-8" } });
  } catch (e) { console.error(String(e)); return m === "POST" ? out({ error: "เตรียมไฟล์ไม่สำเร็จ" }, 500) : new Response(null, { status: 500, headers: DAV }); }
});
