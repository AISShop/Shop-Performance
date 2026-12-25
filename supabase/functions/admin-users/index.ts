// สร้างผู้ใช้ / ออกรหัสผ่านชั่วคราว : เรียกได้เฉพาะ Admin และเฉพาะอีเมลที่อยู่ใน app_users
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
const cors = { "Access-Control-Allow-Origin": "https://aisshop.github.io", "Vary": "Origin", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const temp = () => { const a = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789"; let s = ""; while (s.length < 14) { const v = crypto.getRandomValues(new Uint8Array(1))[0]; if (v < 216) s += a[v % 54]; } return s; };
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!, auth = req.headers.get("Authorization") ?? "";
    const user = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
    const { data: me } = await user.rpc("my_access");
    if (me?.role !== "ADMIN") return out({ error: "เฉพาะ Admin" }, 403);
    const email = String((await req.json()).email ?? "").trim().toLowerCase();
    const { data: row } = await user.from("app_users").select("email").eq("email", email).maybeSingle();
    if (!row) return out({ error: "ยังไม่มีผู้ใช้นี้ในระบบ" }, 400);
    if (email === me.email) return out({ error: "ใช้เมนูเปลี่ยนรหัสสำหรับบัญชีตัวเอง" }, 400);
    const adm = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } }), password = temp();
    const c = await adm.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { must_change: true } });
    if (c.error) {
      let id: string | undefined;
      for (let page = 1; !id && page < 50; page++) { const l = await adm.auth.admin.listUsers({ page, perPage: 200 }); if (l.error) throw l.error; id = l.data.users.find((u) => u.email?.toLowerCase() === email)?.id; if (l.data.users.length < 200) break; }
      if (!id) throw c.error;
      const u = await adm.auth.admin.updateUserById(id, { password, email_confirm: true, user_metadata: { must_change: true } });
      if (u.error) throw u.error;
    }
    return out({ email, password });
  } catch (e) { console.error(e); return out({ error: "สร้างผู้ใช้ไม่สำเร็จ" }, 500); }
});
