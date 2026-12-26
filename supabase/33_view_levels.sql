-- รันต่อจาก 32 : เพิ่มระดับการมองเห็น "เฉพาะตัวเอง" (app_users.self_id) กรองที่ฐานข้อมูลทุกฟังก์ชันที่ส่งตัวเลขออก
-- ระดับทั้งหมด : Admin / ทั่วประเทศ / Area / เฉพาะสาขา (user_scopes) / เฉพาะตัวเอง (self_id)
begin;
alter table public.app_users add column self_id text;
alter table public.app_users add constraint app_users_self_check check(self_id is null or (role='VIEWER' and self_id<>''));
create index facts_staff_idx on public.facts(staff_id);
-- รับ User Name หรือรหัสผู้ขาย เก็บเป็นรหัสหลักของคนนั้น ไม่พบ = ไม่ให้บันทึก
create function app.self_fix() returns trigger language plpgsql security definer set search_path='' as $$
declare v text:=lower(trim(new.self_id)); r text; begin
  if new.self_id is null then return new; end if;
  select app.roster_main(q.user_name,q.pin) into r from public.roster q where lower(q.user_name)=v;
  if r is null then select coalesce(s.main_id,s.id) into r from public.staff s where s.id=v; end if;
  if r is null then raise exception 'ไม่พบพนักงาน %',new.self_id; end if; new.self_id:=r; return new; end $$;
create trigger self_fix before insert or update of self_id on public.app_users for each row execute function app.self_fix();
-- null = ไม่จำกัดรายคน
create function app.self_id() returns text language sql stable security definer set search_path='' as $$
  select coalesce((select s.main_id from public.staff s where s.id=m.self_id),m.self_id) from app.me() m $$;
revoke all on function app.self_fix(),app.self_id() from public,anon,authenticated;
create or replace function app.my_branches() returns setof text language sql stable security definer set search_path='' as $$
  select b.code from public.branches b, app.me() m
  where m.email is not null and case when m.self_id is not null then
     b.code in(select f.location_code from public.facts f where f.staff_id in(select s.id from public.staff s where coalesce(s.main_id,s.id)=(select app.self_id()) union select (select app.self_id())))
     or b.code in(select r.location_code from public.roster r where app.roster_main(r.user_name,r.pin)=(select app.self_id()))
   else (m.role='ADMIN' or exists(select 1 from public.user_scopes s where s.email=m.email and (
     s.scope_type='ALL' or (s.scope_type='REGION' and s.scope_code in(b.file_region,b.region_code))
     or (s.scope_type='AREA' and s.scope_code=b.area) or (s.scope_type='BRANCH' and s.scope_code=b.code)))) end $$;
do $$ declare d text; f text; r text[]; me text:='and (v_self is null or coalesce(sm.main_id,x.staff_id)=v_self) '; begin
  foreach r slice 1 in array array[
    ['report','declare v_hide text[]:=case when p_group=''STAFF'' then','declare v_self text:=app.self_id(); v_hide text[]:=case when p_group=''STAFF'' and v_self is null then'],
    ['report','where (p_group<>''STAFF'' or coalesce(sm.main_id','where true '||me||'and (p_group<>''STAFF'' or coalesce(sm.main_id'],
    ['report','where p.target_unit<>''PCT'' and p_group<>''STAFF'' group by 1','where p.target_unit<>''PCT'' and p_group<>''STAFF'' and v_self is null group by 1'],
    ['report','where p_group=''STAFF'' and t.product_id=p.id','where (p_group=''STAFF'' or v_self is not null) and t.product_id=p.id'],
    ['report','left join ts on p_group=''STAFF'' and ts.sid=a.sid','left join ts on ts.sid=a.sid'],
    ['report_days','declare v_hide text[]:=case when p_group=''STAFF'' then','declare v_self text:=app.self_id(); v_hide text[]:=case when p_group=''STAFF'' and v_self is null then'],
    ['report_days','where (p_group<>''STAFF'' or coalesce(sm.main_id','where true '||me||'and (p_group<>''STAFF'' or coalesce(sm.main_id'],
    ['report_dens','declare v_hide text[]:=case when p_group=''STAFF'' then','declare v_self text:=app.self_id(); v_hide text[]:=case when p_group=''STAFF'' and v_self is null then'],
    ['report_dens','where (p_group<>''STAFF'' or coalesce(sm.main_id','where true '||me||'and (p_group<>''STAFF'' or coalesce(sm.main_id'],
    ['report_daily','  select * into p from public.products','  if app.self_id() is not null then raise exception ''ไม่มีสิทธิ์'' using errcode=''42501''; end if;'||E'\n  select * into p from public.products'],
    ['report_models','  return query select x.model','  if app.self_id() is not null then return; end if;   -- ยอดรายรุ่นไม่มีข้อมูลรายคน'||E'\n  return query select x.model'],
    ['staff_list','where b.code in(select app.my_branches()) order by','where b.code in(select app.my_branches()) and (app.self_id() is null or p.mid=app.self_id()) order by'],
    ['staff_activity','where b.status=''ACTIVE'' and b.code in(select app.my_branches())','where b.status=''ACTIVE'' and (app.self_id() is null or r.mid=app.self_id()) and b.code in(select app.my_branches())'],
    ['my_access','''see_person'',m.see_person','''self'',m.self_id,''see_person'',m.see_person']] loop
    select pg_get_functiondef(p.oid) into strict d from pg_proc p where p.proname=r[1] and p.pronamespace='public'::regnamespace;
    if (length(d)-length(replace(d,r[2],'')))/length(r[2])<>1 then raise exception 'ไม่พบจุดแก้ % : %',r[1],r[2]; end if; execute replace(d,r[2],r[3]);
  end loop; end $$;
commit;
