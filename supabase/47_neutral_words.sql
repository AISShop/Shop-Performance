-- 47 : ตัดชื่อแบรนด์ออกจากข้อความที่เก็บ (ชื่อสาขา ชื่อไฟล์ ยี่ห้อ ชื่อ Staff Type) ทั้งของเดิมและที่เข้ามาใหม่ · ไม่แตะรหัส จำนวน หรือยอด
create or replace function app.clean(t text) returns text language sql immutable set search_path='' as $$
  select btrim(regexp_replace(regexp_replace(t,'(^|[^A-Za-z])AIS(?![A-Za-z])[\s_]*','\1','g'),'เอไอเอส\s*','','g')) $$;
revoke all on function app.clean(text) from public,anon,authenticated;
do $do$
declare d text; r record; begin
  for r in select * from (values
    ('app.branch_fill()',$q$begin
  if new.file_region is null then$q$,$q$begin
  new.name:=app.clean(new.name);
  if new.file_region is null then$q$),
    ('public.import_begin(text,text,date,text,text,text)','left(p_file,200)','left(app.clean(p_file),200)'),
    ('public.import_commit(uuid,integer,text)','r->>9,r->>10,r->>11,nullif(','r->>9,app.clean(r->>10),r->>11,nullif(')) v(f,a,b) loop
    d:=pg_get_functiondef(r.f::regprocedure);
    if position('app.clean(' in d)>0 then continue; end if;
    if length(d)-length(replace(d,r.a,''))<>length(r.a) then raise exception 'ไม่พบจุดแก้ %',r.f; end if;
    execute replace(d,r.a,r.b);
  end loop;
end $do$;
-- ชื่อย่อในการ์ด Teams : ใช้ตัวกรองกลาง
create or replace function app.tm_short(p text) returns text language sql immutable set search_path='' as $$
  select trim(regexp_replace(regexp_replace(app.clean(p),'^\s*(Shop\s+|ช็อป\s*)','','i'),'\mCentral\s+','','i')) $$;
do $do$ declare d text; a text:='regexp_replace(e.full_nm,''^\s*(AIS\s+)?(Shop'; begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='app' and p.proname='teams_card';
  if position(a in d)>0 then execute replace(d,a,'regexp_replace(app.clean(e.full_nm),''^\s*(Shop'); end if; end $do$;
update public.staff_types set name=app.clean(name) where name is distinct from app.clean(name);
update public.branches set name=app.clean(name) where name is distinct from app.clean(name);
update public.import_log set file_name=app.clean(file_name) where file_name is distinct from app.clean(file_name);
update public.sales_lines set brand=app.clean(brand) where brand is distinct from app.clean(brand);
