-- รันต่อจาก 79 : ปิดเดือน (freeze) · ยอดรายวันอัดแน่น 1 แถวต่อคนต่อสินค้า ดูย้อนหลังได้ครบทุกวัน แล้วลบใบเสร็จของเดือนที่ปิด
-- ไฟล์นี้ติดตั้งระบบเท่านั้น ยังไม่ปิดเดือนใด และไม่ลบข้อมูล
create table if not exists app.facts_pack(month date not null,src_region text not null,location_code text not null,staff_id text not null,product_id text not null,series text not null,
  d smallint[] not null,den numeric[] not null,num numeric[] not null,amount numeric[] not null,paid numeric[] not null,primary key(month,product_id,series,location_code,staff_id,src_region));
create index if not exists facts_pack_staff on app.facts_pack(staff_id);
create table if not exists app.save_pack(month date not null,part smallint not null,location_code text not null,staff_id text not null,reason text not null,d smallint[] not null,y int[] not null,n int[] not null,primary key(month,location_code,staff_id,reason,part));
create table if not exists app.frozen(month date primary key,at timestamptz not null default now(),info jsonb);
alter table app.facts_pack enable row level security; alter table app.save_pack enable row level security; alter table app.frozen enable row level security;
revoke all on app.facts_pack,app.save_pack,app.frozen from public,anon,authenticated;

-- (case ... = ให้ฐานข้อมูลประเมินจำนวนแถวใกล้จริง ไม่เลือกวิธีอ่านที่ช้า)
-- อ่านยอดสรุป = เดือนที่เปิดอยู่ + เดือนที่ปิดแล้ว (คลี่กลับเป็นรายวัน)
create or replace function app.facts_in(a date,b date) returns table(src_region text,src_date date,sale_date date,location_code text,staff_id text,product_id text,series text,den numeric,num numeric,amount numeric,paid numeric) language sql stable as $f$
  select f.src_region,f.src_date,f.sale_date,f.location_code,f.staff_id,f.product_id,f.series,f.den,f.num,f.amount,f.paid from public.facts f where f.sale_date between a and b
  union all select p.src_region,p.month,p.month+(u.d-1),p.location_code,p.staff_id,p.product_id,p.series,u.den,u.num,u.amount,u.paid from app.facts_pack p cross join lateral unnest(p.d,p.den,p.num,p.amount,p.paid) u(d,den,num,amount,paid)
    where p.month>=date_trunc('month',a)::date and p.month<=b and case when p.month+(u.d-1) between a and b then true else false end $f$;
create or replace function app.save_in(a date,b date) returns table(part smallint,sale_date date,location_code text,staff_id text,reason text,y integer,n integer) language sql stable as $f$
  select s.part,s.sale_date,s.location_code,s.staff_id,s.reason,s.y,s.n from app.save_days s where s.sale_date between a and b
  union all select p.part,p.month+(u.d-1),p.location_code,p.staff_id,p.reason,u.y,u.n from app.save_pack p cross join lateral unnest(p.d,p.y,p.n) u(d,y,n)
    where p.month>=date_trunc('month',a)::date and p.month<=b and case when p.month+(u.d-1) between a and b then true else false end $f$;
-- วันแรกที่ยังแก้ยอดได้
create or replace function app.open_from() returns date language sql stable set search_path to '' as $f$ select greatest((select value::date from public.settings where key='import_from'),(select (max(month)+interval '1 month')::date from app.frozen)) $f$;
revoke all on function app.facts_in(date,date),app.save_in(date,date),app.open_from() from public,anon,authenticated;

-- เปลี่ยนจุดอ่าน / จุดเขียนในฟังก์ชันเดิม เฉพาะส่วนที่ระบุ ถ้าไม่ตรงที่คาดจะหยุดทั้งหมด
do $do$ declare r record; d text; k int; begin
  for r in select * from (values
    ('app.report_full','public.facts x','app.facts_in(p_from,p_to) x',1),('app.report_days_full','public.facts x','app.facts_in(p_from,p_to) x',1),('app.report_dens_full','public.facts x','app.facts_in(p_from,p_to) x',1),
    ('public.report_share','public.facts x','app.facts_in(p_from,p_to) x',1),('public.report_daily','public.facts x','app.facts_in(p_from,p_to) x',1),('public.staff_activity','public.facts x','app.facts_in(p_from,p_to) x',1),
    ('app.staff_month','public.facts x','app.facts_in(date_trunc(''month'',p_month)::date,(date_trunc(''month'',p_month)+interval ''1 month -1 day'')::date) x',1),
    ('public.staff_alerts','public.facts f','app.facts_in(date_trunc(''month'',p_month)::date,(date_trunc(''month'',p_month)+interval ''1 month -1 day'')::date) f',1),
    ('public.staff_home','public.facts f','app.facts_in((date_trunc(''month'',current_date)-interval ''4 months'')::date,(current_date+400)) f',1),
    ('public.staff_home','max(sale_date))','coalesce(max(sale_date),(select max(month) from app.frozen)))',1),
    ('app.my_branches','public.facts f','(select staff_id,location_code from public.facts union all select staff_id,location_code from app.facts_pack) f',1),
    ('app.roster_guard','public.facts f','app.facts_in(''2000-01-01'',''2100-01-01'') f',3),
    ('public.report_reason','app.save_days x','app.save_in(p_from,p_to) x',1),
    ('app.build_file','(select value::date from public.settings where key=''import_from'')','app.open_from()',1),
    ('app.build_file','where src_region=p_region and src_date=p_date;','where src_region=p_region and src_date=p_date and sale_date>=v_from;',3),
    ('app.build_care','if not exists(select 1 from public.care_orders','if exists(select 1 from app.frozen f where f.month=m1) or not exists(select 1 from public.care_orders',1),
    ('app.save_commit','(select value::date from public.settings where key=''import_from'')','app.open_from()',1),
    ('public.import_commit','v_from:=(select value::date from public.settings where key=''import_from'');','v_from:=(select value::date from public.settings where key=''import_from''); if g.kind=''DAILY'' and g.file_date<app.open_from() and g.file_date>=v_from then msg:=''เดือนนี้ปิดแล้ว ไม่รับไฟล์เพิ่ม''; end if;',1),
    ('public.import_commit','if n=0 then msg:=','if msg is not null then null; elsif n=0 then msg:=',1),
    ('public.import_commit','if mx<coalesce(','if exists(select 1 from app.frozen f where f.month=m) then msg:=''เดือนนี้ปิดแล้ว ไม่รับไฟล์เพิ่ม''; elsif mx<coalesce(',1)
  ) v(f,a,b,c) loop
    select pg_get_functiondef(p.oid) into strict d from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname||'.'||p.proname=r.f;
    k:=(length(d)-length(replace(d,r.a,'')))/length(r.a); if k<>r.c then raise exception '% : พบ % จุด คาด % (%)',r.f,k,r.c,left(r.a,50); end if;
    execute replace(d,r.a,r.b); end loop; end $do$;

-- วางแผนใหม่ทุกครั้งตามช่วงวันที่ที่ขอ
do $do$ declare r record; begin for r in select p.oid::regprocedure f from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname||'.'||p.proname in('app.report_dens_full','public.report_reason','public.staff_activity','public.staff_alerts','public.staff_home') loop
  execute format('alter function %s set plan_cache_mode to ''force_custom_plan''',r.f); end loop; end $do$;

-- ปิดเดือน : ทำทั้งหมดหรือไม่ทำเลย · ตัวเลขก่อนและหลังไม่ตรงแม้จุดเดียว = ยกเลิกทั้งหมด
create or replace function app.freeze_month(p_month date,p_raw boolean default false) returns jsonb language plpgsql set search_path to '' set statement_timeout to '300s' as $f$
declare m date:=date_trunc('month',p_month)::date; e date; nf int; np int; ns int; nl int:=0; nc int:=0; begin
  e:=(m+interval '1 month -1 day')::date;
  if m>(date_trunc('month',now() at time zone 'Asia/Bangkok')-interval '2 months')::date then raise exception 'ปิดได้เฉพาะเดือนที่ผ่านมาแล้วครบ 1 เดือน'; end if;
  perform pg_advisory_xact_lock(726100);
  if exists(select 1 from app.frozen where month=m) then raise exception 'เดือนนี้ปิดแล้ว'; end if;
  if exists(select 1 from public.facts where sale_date<m) then raise exception 'ต้องปิดเดือนก่อนหน้าก่อน'; end if;
  create temp table fz0 on commit drop as select src_region,sale_date,location_code,staff_id,product_id,series,den,num,amount,paid from app.facts_in(m,e);
  create temp table fs0 on commit drop as select * from app.save_in(m,e);
  select count(*) into nf from public.facts where sale_date between m and e;
  insert into app.facts_pack select m,src_region,location_code,staff_id,product_id,series,array_agg(dd order by dd,src_date),array_agg(den order by dd,src_date),array_agg(num order by dd,src_date),array_agg(amount order by dd,src_date),array_agg(paid order by dd,src_date) from
    (select src_region,src_date,location_code,staff_id,product_id,series,extract(day from sale_date)::smallint dd,trim_scale(den) den,trim_scale(num) num,trim_scale(amount) amount,trim_scale(paid) paid from public.facts where sale_date between m and e) q group by 2,3,4,5,6;
  get diagnostics np=row_count; delete from public.facts where sale_date between m and e;
  insert into app.save_pack select m,part,location_code,staff_id,reason,array_agg(dd order by dd),array_agg(y order by dd),array_agg(n order by dd) from
    (select part,location_code,staff_id,reason,extract(day from sale_date)::smallint dd,y,n from app.save_days where sale_date between m and e) q group by 2,3,4,5;
  get diagnostics ns=row_count; delete from app.save_days where sale_date between m and e;
  -- เทียบทีละแถว ทุกวัน ทุกคน ทุกสินค้า
  if exists((select * from pg_temp.fz0 except all select src_region,sale_date,location_code,staff_id,product_id,series,den,num,amount,paid from app.facts_in(m,e)))
    or exists((select src_region,sale_date,location_code,staff_id,product_id,series,den,num,amount,paid from app.facts_in(m,e) except all select * from pg_temp.fz0)) then raise exception 'ยอดก่อนและหลังไม่ตรง ยกเลิกทั้งหมด'; end if;
  if exists((select * from pg_temp.fs0 except all select * from app.save_in(m,e))) or exists((select * from app.save_in(m,e) except all select * from pg_temp.fs0)) then raise exception 'ยอด Save team ก่อนและหลังไม่ตรง ยกเลิกทั้งหมด'; end if;
  if p_raw then delete from public.sales_lines where file_date between m and e; get diagnostics nl=row_count; delete from public.care_orders where order_date between m and e; get diagnostics nc=row_count; end if;
  insert into app.frozen(month,info) values(m,jsonb_build_object('facts',nf,'pack',np,'save_pack',ns,'raw_dt',nl,'raw_care',nc));
  return (select info from app.frozen where month=m); end $f$;
revoke all on function app.freeze_month(date,boolean) from public,anon,authenticated;
