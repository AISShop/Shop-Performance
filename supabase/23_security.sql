-- รันต่อจาก 22 : ความปลอดภัย (ปิดสมัครเอง, ยืนยันสองชั้น, เตะอุปกรณ์ออกได้ทันที, บันทึกการใช้งาน, จำกัดขนาดข้อมูลนำเข้า)
begin;
-- คนนอกสมัครบัญชีเองไม่ได้ : สร้างได้เฉพาะอีเมล/ชื่อผู้ใช้ที่ Admin เพิ่มไว้ในหน้าผู้ใช้
create function app.only_listed() returns trigger language plpgsql security definer set search_path='' as $$
begin if not exists(select 1 from public.app_users u where u.email=lower(new.email) and u.active) then raise exception 'ไม่เปิดให้สมัครเอง' using errcode='42501'; end if; return new; end $$;
create trigger only_listed before insert on auth.users for each row execute function app.only_listed();
-- ของที่สร้างใหม่ในอนาคตปิดไว้ก่อน ต้องเปิดสิทธิ์เองทีละตัว
alter default privileges for role postgres in schema public revoke all on tables from anon,authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon,authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public,anon,authenticated;
alter default privileges for role postgres in schema app revoke execute on functions from public;

-- ผู้ใช้ปัจจุบัน : บัญชีเปิดอยู่ + อุปกรณ์ยังไม่ถูกให้ออก + ถ้าเปิดยืนยันสองชั้นไว้ต้องผ่านรหัส 6 หลักแล้ว
create or replace function app.me() returns public.app_users language sql stable security definer set search_path='' as $$
  select u from public.app_users u join auth.users a on lower(a.email)=u.email
  where a.id=(select auth.uid()) and a.email_confirmed_at is not null and u.active
    and (auth.jwt()->>'session_id' is null or exists(select 1 from auth.sessions s where s.id=(auth.jwt()->>'session_id')::uuid and s.user_id=a.id))
    and (coalesce(auth.jwt()->>'aal','')='aal2' or not exists(select 1 from auth.mfa_factors f where f.user_id=a.id and f.status='verified')) $$;
do $$ declare d text:=pg_get_functiondef('app.teams_as_admin()'::regprocedure); a text:='''role'',''authenticated'''; begin
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'ไม่พบจุดแก้ teams_as_admin'; end if; execute replace(d,a,a||',''aal'',''aal2'''); end $$;

-- ออกจากระบบเองเมื่อไม่ได้ใช้ (นาที)
insert into public.settings(key,value,note) values('idle_admin','120','ออกจากระบบเองเมื่อ Admin ไม่ได้ใช้ (นาที)'),('idle_user','720','ออกจากระบบเองเมื่อผู้ใช้ไม่ได้ใช้ (นาที)') on conflict(key) do nothing;
do $$ declare d text:=pg_get_functiondef('public.my_access()'::regprocedure); a text:='''can_export'',m.can_export'; begin
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'ไม่พบจุดแก้ my_access'; end if;
  execute replace(d,a,a||',''idle'',(select s.value::int from public.settings s where s.key=case when m.role=''ADMIN'' then ''idle_admin'' else ''idle_user'' end)'); end $$;

-- บันทึกการใช้งาน : ใคร ทำอะไร เมื่อไร (เก็บ 180 วัน) แก้หรือลบผ่านเว็บไม่ได้
create table public.audit_log(id bigint generated always as identity primary key,at timestamptz not null default now(),who text,act text not null,target text,n int,detail text);
create index on public.audit_log(at desc);
alter table public.audit_log enable row level security;
revoke all on public.audit_log from public,anon,authenticated;
grant select on public.audit_log to authenticated;
create policy admin_read on public.audit_log for select to authenticated using((select app.is_admin()));
create function app.who() returns text language sql stable security definer set search_path='' as $$ select lower(a.email) from auth.users a where a.id=(select auth.uid()) $$;
create function app.audit() returns trigger language plpgsql security definer set search_path='' as $$
declare k text:=tg_argv[0]; c int; s text; w text:=app.who(); begin
  if w is null then return null; end if;
  execute format('select count(*),left(string_agg(v,'', '') filter(where i<=5),300) from (select to_jsonb(r)->>%L v,row_number() over() i from chg r) q',k) into c,s;
  if c>0 then insert into public.audit_log(who,act,target,n,detail) values(w,tg_op,tg_table_name,c,s); end if; return null; end $$;
do $$ declare t text[]; begin
  foreach t slice 1 in array array[['app_users','email'],['user_scopes','email'],['branches','code'],['products','id'],['product_models','model'],['product_pay_types','pay_type'],['non_device_brands','brand'],['targets','scope_code'],['settings','key'],['staff_types','name'],['roster','user_name'],['staff_events','user_name'],['teams_groups','name']] loop
    execute format('create trigger audit_i after insert on public.%I referencing new table as chg for each statement execute function app.audit(%L)',t[1],t[2]);
    execute format('create trigger audit_u after update on public.%I referencing new table as chg for each statement execute function app.audit(%L)',t[1],t[2]);
    execute format('create trigger audit_d after delete on public.%I referencing old table as chg for each statement execute function app.audit(%L)',t[1],t[2]);
  end loop; end $$;
-- เหตุการณ์จากหน้าเว็บ : เข้าระบบ / Export / ตั้งค่ายืนยันสองชั้น
create function public.sec_event(p_act text,p_detail text default null) returns void language plpgsql security definer set search_path='' as $$
declare w text:=(app.me()).email; begin
  if w is null or p_act not in('LOGIN','EXPORT','PASSWORD','MFA_ON','MFA_OFF','TEMP_PASSWORD') then return; end if;
  if (select count(*) from public.audit_log where who=w and at>now()-interval '1 hour' and target is null)>=200 then return; end if;
  insert into public.audit_log(who,act,detail) values(w,p_act,left(p_detail,200)); end $$;

-- อุปกรณ์ที่เข้าระบบอยู่ และให้ออกทันที
create function public.sec_overview() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not app.is_admin() then raise exception 'เฉพาะ Admin' using errcode='42501'; end if;
  return jsonb_build_object('sessions',(select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'email',lower(a.email),'at',s.created_at,'last',coalesce(s.refreshed_at at time zone 'UTC',s.created_at),'ua',left(s.user_agent,200),'ip',host(s.ip),'mfa',s.aal::text='aal2','me',s.id::text=coalesce(auth.jwt()->>'session_id','')) order by coalesce(s.refreshed_at at time zone 'UTC',s.created_at) desc),'[]') from auth.sessions s join auth.users a on a.id=s.user_id),
    'users',(select coalesce(jsonb_agg(jsonb_build_object('email',u.email,'role',u.role,'active',u.active,'mfa',exists(select 1 from auth.mfa_factors f where f.user_id=a.id and f.status='verified')) order by u.role,u.email),'[]') from public.app_users u left join auth.users a on lower(a.email)=u.email)); end $$;
create function public.sec_kick(p_email text default null,p_session uuid default null) returns int language plpgsql security definer set search_path='' as $$
declare n int; e text; begin
  if not app.is_admin() then raise exception 'เฉพาะ Admin' using errcode='42501'; end if;
  if p_email is null and p_session is null then raise exception 'ไม่ได้ระบุอุปกรณ์'; end if;
  e:=coalesce(p_email,(select a.email from auth.sessions s join auth.users a on a.id=s.user_id where s.id=p_session));
  delete from auth.sessions s using auth.users a where a.id=s.user_id and (p_email is null or lower(a.email)=lower(p_email)) and (p_session is null or s.id=p_session); get diagnostics n=row_count;
  if n>0 then insert into public.audit_log(who,act,n,detail) values(app.who(),'KICK',n,left(e,200)); end if; return n; end $$;
-- มือถือหาย : Admin คนอื่นล้างยืนยันสองชั้นให้ได้
create function public.sec_reset_mfa(p_email text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not app.is_admin() then raise exception 'เฉพาะ Admin' using errcode='42501'; end if;
  delete from auth.mfa_factors f using auth.users a where a.id=f.user_id and lower(a.email)=lower(p_email);
  delete from auth.sessions s using auth.users a where a.id=s.user_id and lower(a.email)=lower(p_email);
  insert into public.audit_log(who,act,detail) values(app.who(),'MFA_RESET',left(p_email,200)); end $$;
-- ปิดบัญชี = ออกจากทุกอุปกรณ์ทันที
create function app.drop_sessions() returns trigger language plpgsql security definer set search_path='' as $$
begin if tg_op='DELETE' or not new.active then delete from auth.sessions s using auth.users a where a.id=s.user_id and lower(a.email)=old.email; end if; return null; end $$;
create trigger drop_sessions after update or delete on public.app_users for each row execute function app.drop_sessions();

-- จำกัดข้อมูลที่ส่งเข้ามาต่อครั้งและต่อไฟล์ กันยิงข้อมูลใหญ่ผิดปกติ
do $$ declare d text:=pg_get_functiondef('public.import_rows(uuid,jsonb,text)'::regprocedure); a text:='  insert into app.stage(batch,r) select'; begin
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'ไม่พบจุดแก้ import_rows'; end if;
  execute replace(d,a,$x$  if jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows)>5000 or pg_column_size(p_rows)>12000000 then raise exception 'ข้อมูลที่ส่งมาใหญ่หรือผิดรูปแบบ'; end if;
  if (select count(*) from app.stage where batch=p_batch)>300000 then raise exception 'ไฟล์มีจำนวนแถวมากผิดปกติ'; end if;
  if exists(select 1 from jsonb_array_elements(p_rows) v where jsonb_typeof(v)<>'array' or jsonb_array_length(v)>30 or length(v::text)>4000) then raise exception 'รูปแบบแถวข้อมูลผิดปกติ'; end if;
$x$||a); end $$;

revoke all on function app.only_listed(),app.who(),app.audit(),app.drop_sessions(),public.sec_event(text,text),public.sec_overview(),public.sec_kick(text,uuid),public.sec_reset_mfa(text) from public,anon,authenticated;
grant execute on function public.sec_event(text,text),public.sec_overview(),public.sec_kick(text,uuid),public.sec_reset_mfa(text) to authenticated;
commit;
select cron.schedule('audit-prune','40 18 * * *',$$delete from public.audit_log where at<now()-interval '180 days'$$);
