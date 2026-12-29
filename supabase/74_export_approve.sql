-- 74 : ยืนยันก่อน Export ตัวเลขเต็ม (เฉพาะ Admin)
--   PC : แสดงรหัส 2 หลัก + แจ้งเตือนเข้ามือถือ ใส่รหัสแล้วอนุมัติ · มือถือ : PIN 6 หลัก · สำรอง : รหัสจาก Authenticator
--   ทุกตารางอยู่ใน schema app เข้าถึงผ่านฟังก์ชันที่ตรวจผู้เรียกเองเท่านั้น · กุญแจส่งแจ้งเตือนสร้างในฟังก์ชัน push ไม่เคยออกมาที่เว็บ
create table app.push_keys(id int primary key default 1 check(id=1),pub text not null,jwk jsonb not null);
create table app.push_devices(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,sid uuid not null,endpoint text not null unique,p256dh text not null,auth text not null,ua text,created_at timestamptz not null default now(),used_at timestamptz);
create index push_devices_user on app.push_devices(user_id);
create table app.export_requests(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,sid uuid not null,who text not null,code text,descr text not null default '',ua text,via text,
  status text not null default 'PENDING' check(status in('PENDING','OK','USED','REJECT','EXPIRED')),fails int not null default 0,created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '2 minutes',pushed_at timestamptz,told_at timestamptz);
create index export_requests_user on app.export_requests(user_id,created_at desc);
alter table app.push_keys enable row level security; alter table app.push_devices enable row level security; alter table app.export_requests enable row level security;
revoke all on app.push_keys,app.push_devices,app.export_requests from public,anon,authenticated;

-- ผู้เรียกต้องเป็น Admin ที่เข้าระบบอยู่ (app.me ตรวจอุปกรณ์และยืนยันสองชั้นให้แล้ว) คืนรหัสเซสชัน
create function app.adm_sid() returns uuid language plpgsql stable security definer set search_path='' as $$
declare s uuid:=nullif(auth.jwt()->>'session_id','')::uuid; begin
  if s is null or (app.me()).role is distinct from 'ADMIN' then raise exception 'เฉพาะ Admin' using errcode='42501'; end if; return s; end $$;
create function app.req_ua() returns text language sql stable set search_path='' as $$ select left(nullif(current_setting('request.headers',true),'')::jsonb->>'user-agent',250) $$;
create function app.ex_log(r app.export_requests,p_act text) returns void language sql security definer set search_path='' as $$
  insert into public.audit_log(who,act,detail) values(r.who,p_act,left(concat_ws(' · ',nullif(r.descr,''),case r.via when 'PHONE' then 'อนุมัติบนมือถือ' when 'PIN' then 'PIN' when 'TOTP' then 'Authenticator' end),200)) $$;
create function app.ex_new(p_descr text) returns app.export_requests language plpgsql security definer set search_path='' as $$
declare s uuid:=app.adm_sid(); u uuid:=auth.uid(); r app.export_requests; begin
  perform pg_advisory_xact_lock(hashtext('export'||u::text));
  if (select count(*) from app.export_requests where user_id=u and created_at>now()-interval '10 minutes')>=15 then raise exception 'ขอ Export ถี่เกินไป รอสักครู่แล้วลองใหม่'; end if;
  delete from app.export_requests where created_at<now()-interval '2 days';
  update app.export_requests set status='EXPIRED' where user_id=u and status='PENDING';
  insert into app.export_requests(user_id,sid,who,descr,ua) values(u,s,app.who(),left(coalesce(p_descr,''),150),app.req_ua()) returning * into r; return r; end $$;

-- PC : สร้างคำขอ ได้รหัส 2 หลัก
create function public.export_request(p_descr text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare r app.export_requests; c text; begin
  r:=app.ex_new(p_descr); c:=lpad((('x'||encode(extensions.gen_random_bytes(3),'hex'))::bit(24)::int%100)::text,2,'0');
  update app.export_requests set code=c where id=r.id;
  return jsonb_build_object('id',r.id,'code',c,'secs',120,'devs',(select count(*) from app.push_devices d join auth.sessions s on s.id=d.sid where d.user_id=r.user_id and d.sid<>r.sid)); end $$;
-- PC : ถามผล (ตอบได้แม้เครื่องเพิ่งถูกให้ออก จะได้บอกเหตุผลถูก)
create function public.export_poll(p_id uuid) returns text language sql stable security definer set search_path='' as $$
  select coalesce((select case when status='PENDING' and now()>=expires_at then 'EXPIRED' else status end from app.export_requests where id=p_id and user_id=auth.uid() and sid::text=auth.jwt()->>'session_id'),'EXPIRED') $$;
create function public.export_cancel(p_id uuid) returns void language sql security definer set search_path='' as $$
  update app.export_requests set status='EXPIRED' where id=p_id and user_id=auth.uid() and sid::text=auth.jwt()->>'session_id' and status='PENDING' $$;
-- เริ่มสร้างไฟล์ : ใช้การอนุมัติได้ครั้งเดียว ภายใน 5 นาทีหลังขอ และเฉพาะเครื่องที่ขอ
create function public.export_use(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare s uuid:=app.adm_sid(); begin
  update app.export_requests set status='USED' where id=p_id and user_id=auth.uid() and sid=s and status='OK' and created_at>now()-interval '5 minutes';
  if not found then raise exception 'การอนุมัติหมดอายุ กรุณากด Export ใหม่'; end if; end $$;

-- มือถือ : คำขอที่รอฉันอนุมัติ (ไม่ส่งรหัสมา) · เครื่องที่ขอเองไม่เห็นและอนุมัติตัวเองไม่ได้
create function public.export_pending() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s uuid:=app.adm_sid(); begin
  return (select jsonb_build_object('id',id,'descr',descr,'ua',ua,'at',created_at,'secs',ceil(extract(epoch from expires_at-now()))) from app.export_requests where user_id=auth.uid() and sid<>s and status='PENDING' and code is not null and now()<expires_at order by created_at desc limit 1); end $$;
create function public.export_approve(p_id uuid,p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare s uuid:=app.adm_sid(); r app.export_requests; begin
  select * into r from app.export_requests where id=p_id and user_id=auth.uid() and sid<>s for update;
  if r.id is null or r.status<>'PENDING' or r.code is null or now()>=r.expires_at then return jsonb_build_object('gone',true); end if;
  if p_code is distinct from r.code then
    update app.export_requests set fails=fails+1,status=case when fails>=2 then 'REJECT' else status end where id=p_id;
    if r.fails>=2 then perform app.ex_log(r,'EXPORT_WRONG'); return jsonb_build_object('gone',true,'max',true); end if; return jsonb_build_object('left',2-r.fails); end if;
  update app.export_requests set status='OK',via='PHONE' where id=p_id returning * into r; perform app.ex_log(r,'EXPORT_APPROVE'); return jsonb_build_object('ok',true); end $$;
-- "ไม่ใช่ฉัน" : ยกเลิก และให้เครื่องที่ขอออกจากระบบทันที
create function public.export_reject(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare s uuid:=app.adm_sid(); r app.export_requests; begin
  update app.export_requests set status='REJECT' where id=p_id and user_id=auth.uid() and sid<>s and status in('PENDING','OK') returning * into r;
  if r.id is null then return; end if; perform app.ex_log(r,'EXPORT_REJECT'); delete from auth.sessions where id=r.sid and user_id=r.user_id; end $$;

-- มือถือ Export เอง : PIN ของเครื่องนี้ ใช้ตัวนับผิด 5 ครั้งเดียวกับตอนเปิดแอป
create function public.export_pin(p_pin text,p_descr text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare s uuid:=app.adm_sid(); d uuid; j jsonb; r app.export_requests; begin
  select id into d from app.pin_devices where sid=s and user_id=auth.uid() limit 1; if d is null then return jsonb_build_object('none',true); end if;
  j:=public.pin_open(d,p_pin); if j->>'s' is null then return j; end if;
  r:=app.ex_new(p_descr); update app.export_requests set status='OK',via='PIN' where id=r.id returning * into r; perform app.ex_log(r,'EXPORT_APPROVE'); return jsonb_build_object('id',r.id); end $$;
-- สำรอง : ต้องเพิ่งผ่านรหัส 6 หลักของ Authenticator บนเซสชันนี้ภายใน 2 นาที (ดูจาก token ที่ Supabase ออกให้)
create function public.export_totp(p_descr text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare s uuid:=app.adm_sid(); r app.export_requests; begin
  if not exists(select 1 from jsonb_array_elements(case jsonb_typeof(auth.jwt()->'amr') when 'array' then auth.jwt()->'amr' else '[]' end) a where a->>'method'='totp' and to_timestamp((a->>'timestamp')::bigint)>now()-interval '2 minutes') then raise exception 'กรุณาใส่รหัสจาก Authenticator อีกครั้ง'; end if;
  r:=app.ex_new(p_descr); update app.export_requests set status='OK',via='TOTP' where id=r.id returning * into r; perform app.ex_log(r,'EXPORT_APPROVE'); return jsonb_build_object('id',r.id); end $$;

-- เครื่องที่รับแจ้งเตือน : ผูกกับการเข้าระบบ ออกจากระบบแล้วไม่ส่งอีก · รับเฉพาะปลายทางของผู้ให้บริการจริง
create function public.push_on(p_endpoint text,p_p256dh text,p_auth text) returns void language plpgsql security definer set search_path='' as $$
declare s uuid:=app.adm_sid(); n boolean; begin
  if p_endpoint !~ '^https://(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)/' or length(p_endpoint)>1000 or p_p256dh !~ '^[A-Za-z0-9_-]{87}$' or p_auth !~ '^[A-Za-z0-9_-]{22}$' then raise exception 'เครื่องนี้รับแจ้งเตือนไม่ได้'; end if;
  n:=not exists(select 1 from app.push_devices where endpoint=p_endpoint and user_id=auth.uid());
  if n and (select count(*) from app.push_devices where user_id=auth.uid())>=10 then raise exception 'ลงทะเบียนได้ไม่เกิน 10 เครื่อง ลบเครื่องเก่าก่อน'; end if;
  insert into app.push_devices(user_id,sid,endpoint,p256dh,auth,ua) values(auth.uid(),s,p_endpoint,p_p256dh,p_auth,app.req_ua())
    on conflict(endpoint) do update set user_id=excluded.user_id,sid=excluded.sid,p256dh=excluded.p256dh,auth=excluded.auth,ua=excluded.ua;
  if n then insert into public.audit_log(who,act) values(app.who(),'PUSH_ON'); end if; end $$;
create function public.push_list() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s uuid:=app.adm_sid(); begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'ua',d.ua,'at',d.created_at,'last',d.used_at,'me',d.sid=s,'off',not exists(select 1 from auth.sessions q where q.id=d.sid)) order by d.created_at),'[]') from app.push_devices d where d.user_id=auth.uid()); end $$;
create function public.push_off(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin perform app.adm_sid(); delete from app.push_devices where id=p_id and user_id=auth.uid(); if found then insert into public.audit_log(who,act) values(app.who(),'PUSH_OFF'); end if; end $$;

-- ใช้โดยฟังก์ชัน push เท่านั้น (service_role) : กุญแจ และรายการที่ต้องส่ง ส่งซ้ำคำขอเดิมไม่ได้
create function public.push_vapid(p_pub text default null,p_jwk jsonb default null) returns jsonb language plpgsql security definer set search_path='' as $$
begin if p_pub is not null then insert into app.push_keys(pub,jwk) values(p_pub,p_jwk) on conflict do nothing; end if; return (select jsonb_build_object('pub',pub,'jwk',jwk) from app.push_keys); end $$;
create function public.push_job(p_kind text,p_sid uuid,p_id uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare r app.export_requests; t text; b text; u uuid; begin
  select s.user_id into u from auth.sessions s where s.id=p_sid; if u is null then return '[]'; end if;
  if p_kind='req' then update app.export_requests set pushed_at=now() where id=p_id and sid=p_sid and status='PENDING' and pushed_at is null and code is not null returning * into r; if r.id is null then return '[]'; end if; t:='อนุมัติ Export ตัวเลขเต็ม'; b:=concat_ws(' · ',nullif(r.descr,''),'แตะเพื่อใส่รหัส 2 หลัก');
  elsif p_kind='done' then update app.export_requests set told_at=now() where id=p_id and sid=p_sid and status='USED' and told_at is null returning * into r; if r.id is null then return '[]'; end if; t:='มีการ Export ตัวเลขเต็ม'; b:=concat_ws(' · ',coalesce((select nullif(x.name,'') from public.app_users x where x.email=r.who),split_part(r.who,'@',1)),nullif(r.descr,''));
  elsif p_kind='test' then t:='ทดสอบแจ้งเตือน'; b:='เครื่องนี้พร้อมรับคำขออนุมัติแล้ว'; else return '[]'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'endpoint',d.endpoint,'p256dh',d.p256dh,'auth',d.auth,'ttl',case p_kind when 'done' then 86400 else 120 end,'msg',jsonb_build_object('t',t,'b',b,'k',p_kind))),'[]')
    from app.push_devices d join auth.sessions s on s.id=d.sid and s.user_id=d.user_id join auth.users a on a.id=d.user_id join public.app_users m on m.email=lower(a.email) and m.active and m.role='ADMIN'
    where case p_kind when 'req' then d.user_id=u and d.sid<>p_sid when 'test' then d.sid=p_sid else d.user_id<>u end); end $$;
create function public.push_sent(p_ok uuid[],p_gone uuid[]) returns void language sql security definer set search_path='' as $$ update app.push_devices set used_at=now() where id=any(p_ok); delete from app.push_devices where id=any(p_gone) $$;

revoke all on function app.adm_sid(),app.req_ua(),app.ex_log(app.export_requests,text),app.ex_new(text),public.export_request(text),public.export_poll(uuid),public.export_cancel(uuid),public.export_use(uuid),public.export_pending(),public.export_approve(uuid,text),public.export_reject(uuid),public.export_pin(text,text),public.export_totp(text),public.push_on(text,text,text),public.push_list(),public.push_off(uuid),public.push_vapid(text,jsonb),public.push_job(text,uuid,uuid),public.push_sent(uuid[],uuid[]) from public,anon,authenticated;
grant execute on function public.export_request(text),public.export_poll(uuid),public.export_cancel(uuid),public.export_use(uuid),public.export_pending(),public.export_approve(uuid,text),public.export_reject(uuid),public.export_pin(text,text),public.export_totp(text),public.push_on(text,text,text),public.push_list(),public.push_off(uuid) to authenticated;
grant execute on function public.push_vapid(text,jsonb),public.push_job(text,uuid,uuid),public.push_sent(uuid[],uuid[]) to service_role;
