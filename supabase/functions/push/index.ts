// ส่งแจ้งเตือนเข้ามือถือ (Web Push : RFC 8291 + VAPID) เรียกได้เฉพาะ Admin ที่เข้าระบบอยู่ · เนื้อหาและผู้รับกำหนดจากฐานข้อมูล ไม่รับจากหน้าเว็บ
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import { newKeys, send } from "./webpush.js";
const cors = { "Access-Control-Allow-Origin": "https://aisshop.github.io", "Vary": "Origin", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
Deno.serve(async (q) => {
  if (q.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!, auth = q.headers.get("Authorization") ?? "";
    const user = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
    const { data: me } = await user.rpc("my_access"); if (me?.role !== "ADMIN") return out({ error: "เฉพาะ Admin" }, 403);
    // token ผ่านการตรวจลายเซ็นแล้วจาก my_access ด้านบน
    const sid = JSON.parse(atob(auth.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).session_id;
    const adm = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const rpc = async (f: string, a: unknown) => { const r = await adm.rpc(f, a as never); if (r.error) throw r.error; return r.data; };
    let key = await rpc("push_vapid", {}); if (!key?.pub) { const n = await newKeys(); key = await rpc("push_vapid", { p_pub: n.pub, p_jwk: n.jwk }); }
    const { k, id } = await q.json(); if (k === "key") return out({ pub: key.pub });
    if (!["req", "done", "test"].includes(k)) return out({ error: "คำขอไม่ถูกต้อง" }, 400);
    const T = await rpc("push_job", { p_kind: k, p_sid: sid, p_id: id ?? null }), good: string[] = [], gone: string[] = [];
    await Promise.all(T.map(async (t: { id: string; ttl: number; msg: unknown }) => { try { const s = await send(t, key, JSON.stringify(t.msg), t.ttl); if (s >= 200 && s < 300) good.push(t.id); else { console.error("push", s); if (s === 404 || s === 410) gone.push(t.id); } } catch (e) { console.error(String(e)); } }));
    if (T.length) await rpc("push_sent", { p_ok: good, p_gone: gone });
    return out({ sent: good.length, of: T.length });
  } catch (e) { console.error(e); return out({ error: "ส่งแจ้งเตือนไม่สำเร็จ" }, 500); }
});
