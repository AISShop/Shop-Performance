-- 50 : เข้าแอปด้วย PIN 6 หลัก (เฉพาะมือถือ / iPad) · PIN เก็บแบบ hash ผูกกับเซสชันของเครื่องนั้น ผิดครบ 5 ครั้งต้องเข้าด้วยรหัสผ่าน
-- secret = กุญแจถอดรหัสข้อมูลเข้าระบบที่เก็บในเครื่อง ส่งให้เฉพาะเมื่อ PIN ถูก
create table if not exists app.pin_devices(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,sid uuid not null,hash text not null,secret text not null,fails int not null default 0,created_at timestamptz not null default now(),used_at timestamptz not null default now());
alter table app.pin_devices enable row level security; revoke all on app.pin_devices from public,anon,authenticated;
create index if not exists pin_devices_user on app.pin_devices(user_id);
create or replace function public.pin_set(p_pin text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=(select auth.uid()); s uuid:=nullif(auth.jwt()->>'session_id','')::uuid; v uuid; k text:=encode(extensions.gen_random_bytes(32),'base64'); begin
  if u is null or s is null or (app.me()).email is null then raise exception 'กรุณาเข้าสู่ระบบก่อน' using errcode='42501'; end if;
  if p_pin is null or p_pin !~ '^[0-9]{6}$' then raise exception 'PIN ต้องเป็นตัวเลข 6 หลัก'; end if;
  if p_pin ~ '^(.)\1{5}$' or position(p_pin in '01234567890')>0 or position(p_pin in '09876543210')>0 then raise exception 'PIN นี้เดาง่ายเกินไป เลือกเลขอื่น'; end if;
  delete from app.pin_devices where sid=s or used_at<now()-interval '90 days' or not exists(select 1 from auth.sessions q where q.id=pin_devices.sid);
  insert into app.pin_devices(user_id,sid,hash,secret) values(u,s,extensions.crypt(p_pin,extensions.gen_salt('bf',8)),k) returning id into v;
  insert into public.audit_log(who,act) values(app.who(),'PIN_SET');
  return jsonb_build_object('id',v,'s',k); end $$;
-- ตรวจ PIN ก่อนเข้าระบบ : ต้องรู้รหัสเครื่อง (สุ่ม 128 บิต) ด้วย จึงเดาจากภายนอกไม่ได้
create or replace function public.pin_open(p_id uuid,p_pin text) returns jsonb language plpgsql security definer set search_path='' as $$
declare r app.pin_devices; e text; begin
  select * into r from app.pin_devices where id=p_id for update;
  if r.id is null then return jsonb_build_object('gone',true); end if;
  select lower(a.email) into e from auth.users a join public.app_users m on m.email=lower(a.email) and m.active join auth.sessions s on s.id=r.sid and s.user_id=a.id where a.id=r.user_id;
  if e is null then delete from app.pin_devices where id=p_id; return jsonb_build_object('gone',true); end if;
  if extensions.crypt(coalesce(p_pin,''),r.hash)=r.hash then update app.pin_devices set fails=0,used_at=now() where id=p_id; return jsonb_build_object('s',r.secret); end if;
  if r.fails>=4 then delete from app.pin_devices where id=p_id; insert into public.audit_log(who,act) values(e,'PIN_LOCK'); return jsonb_build_object('gone',true,'max',true); end if;
  update app.pin_devices set fails=fails+1 where id=p_id; return jsonb_build_object('left',4-r.fails); end $$;
create or replace function public.pin_drop(p_id uuid) returns void language sql security definer set search_path='' as $$ delete from app.pin_devices where id=p_id $$;
revoke all on function public.pin_set(text),public.pin_open(uuid,text),public.pin_drop(uuid) from public,anon,authenticated;
grant execute on function public.pin_set(text) to authenticated; grant execute on function public.pin_open(uuid,text),public.pin_drop(uuid) to anon,authenticated;
