-- รันต่อจาก 57 : ตัวเลขจริง (เงินและจำนวน) ส่งให้เฉพาะ Admin · ผู้ใช้อื่นได้แค่ % ทุก Product
--   ค่าที่ใช้เรียงอันดับและวาดกราฟของผู้ใช้อื่นเป็นค่าเทียบกันเอง ไม่ใช่จำนวน · % ปัดทศนิยม กันเอาไปคำนวณย้อน
--   see_device / baht_view ใน app_users ไม่ใช้แล้ว (ไม่ลบคอลัมน์) · การ์ด Teams สร้างด้วยสิทธิ์ Admin จึงเหมือนเดิม
begin;
create or replace function app.see_dev() returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select m.role='ADMIN' from app.me() m where m.email is not null),false) $$;
create or replace function app.baht_mode(p_product text) returns text language sql stable security definer set search_path='' as $$
  select case when app.see_dev() or not exists(select 1 from public.products p where p.id=p_product and p.target_unit='BAHT') then null else 'HIDE' end $$;
-- ปัด % 3 ตำแหน่ง (อัตราส่วน 1:x ใช้ 4) แต่ไม่ให้ปัดจนข้ามเป้า
create or replace function app.pct_r(v numeric,t numeric) returns numeric language sql immutable set search_path='' as $$
  select case when t is not null and v<t and round(v,case when t>1 then 4 else 3 end)>=t then t-0.0001 else round(v,case when t>1 then 4 else 3 end) end $$;
revoke all on function app.pct_r(numeric,numeric) from public,anon;
-- ผู้ใช้อื่น : lack = จำนวนที่ทำได้แบบเทียบกันเอง (เต็ม 1000) ใช้เรียงอย่างเดียว · ord = ลำดับ/สัดส่วนเทียบแถวสูงสุด
create or replace function public.report(p_product text,p_from date,p_to date,p_group text default 'REGION',p_series text default null,p_region text default null,p_location text default null,p_area text default null)
returns table(key text,label text,region text,location_code text,den numeric,num numeric,amount numeric,paid numeric,pct numeric,target numeric,target_unit text,area text,pin text,lack numeric,band int,ord int)
language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
#variable_conflict use_column
begin
  if app.see_dev() then return query select r.key,r.label,r.region,r.location_code,r.den,r.num,r.amount,r.paid,r.pct,r.target,r.target_unit,r.area,r.pin,null::numeric,null::int,null::int
    from app.report_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area) r order by 1; return; end if;
  return query select r.key,r.label,r.region,r.location_code,null::numeric,null::numeric,null::numeric,null::numeric,
      app.pct_r(r.pct,case when r.target_unit='PCT' then r.target end),case when r.target_unit='PCT' then r.target when r.target is not null then 1::numeric end,r.target_unit,r.area,r.pin,
      case when r.target_unit='PCT' then round(1000*greatest(0,coalesce(r.num,0))/nullif(max(r.num) over(),0),1) end,
      case when coalesce(r.den,0)=0 and coalesce(r.num,0)=0 and coalesce(r.amount,0)=0 then 0 when r.target_unit='PCT' and coalesce(r.den,0)<5 then 1 else 2 end,
      case r.target_unit when 'PCT' then (dense_rank() over(order by coalesce(r.den,0)))::int
        when 'BAHT' then greatest(1,round(10000*coalesce(r.amount,0)/nullif(max(r.amount) over(),0)))::int else greatest(1,round(10000*coalesce(r.den,0)/nullif(max(r.den) over(),0)))::int end
    from app.report_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area) r order by 1; end $$;
-- รายวันของผู้ใช้อื่น : สินค้าบาทที่มีเป้า = % ของเป้า · นอกนั้น = วันนั้นเป็นเท่าไรของทั้งช่วง (รวม = 1)
create or replace function public.report_days(p_product text,p_from date,p_to date,p_group text default 'REGION',p_series text default null,p_region text default null,p_location text default null,p_area text default null)
returns table(key text,sale_date date,v numeric) language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
#variable_conflict use_column
declare g boolean:=p_group in('ALL','AREA') and p_region is null and app.self_id() is null; begin
  if app.see_dev() then return query select * from app.report_days_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area); return; end if;
  if not app.hide_baht(p_product) then return query select d.key,d.sale_date,round(d.v/nullif(sum(d.v) over(partition by d.key),0),5) from app.report_days_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area) d; return; end if;
  return query with t as materialized (select r.key,r.target from app.report_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area) r)
    select d.key,d.sale_date,round(d.v/nullif(coalesce(t.target,sum(d.v) over(partition by d.key)),0),5)
      from app.report_days_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area) d left join t on t.key=d.key where not(g and t.target is not null)
    union all select d.key,d.sale_date,round(d.v/nullif(t.target,0),5) from app.goal_days(p_product,p_from,p_to,p_group,p_series,p_location,p_area) d join t on t.key=d.key where g and t.target is not null; end $$;
create or replace function public.report_dens(p_product text,p_from date,p_to date,p_group text default 'REGION',p_series text default null,p_region text default null,p_location text default null,p_area text default null)
returns table(key text,sale_date date,v numeric) language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
#variable_conflict use_column
begin
  if app.see_dev() then return query select * from app.report_dens_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area); return; end if;
  if not exists(select 1 from public.products p where p.id=p_product and p.target_unit='PCT') then return; end if;
  return query select d.key,d.sale_date,round(coalesce(n.v,0)/d.v,3) from app.report_dens_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area) d
    left join app.report_days_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area) n on n.key=d.key and n.sale_date=d.sale_date where d.v>0; end $$;
create or replace function public.report_mom(p_product text,p_from date,p_to date,p_old_from date,p_old_to date,p_group text default 'AREA',p_series text default null,p_location text default null,p_area text default null)
returns table(key text,mom numeric) language sql stable security definer set search_path='' set statement_timeout='30s' as $$
  select a.key,round(a.v/b.v-1,3) from (select r.key,case r.target_unit when 'BAHT' then r.amount when 'PCT' then r.num else r.den end v from app.report_full(p_product,p_from,p_to,p_group,p_series,null,p_location,p_area) r) a
    join (select r.key,case r.target_unit when 'BAHT' then r.amount when 'PCT' then r.num else r.den end v from app.report_full(p_product,p_old_from,p_old_to,p_group,p_series,null,p_location,p_area) r) b on b.key=a.key and b.v>0 order by 1 $$;
-- สัดส่วนของกลุ่มย่อย เช่น Care Plus แบบ Year
create or replace function public.report_part(p_product text,p_from date,p_to date,p_series text,p_group text default 'AREA',p_location text default null,p_area text default null)
returns table(key text,part numeric) language sql stable security definer set search_path='' set statement_timeout='30s' as $$
  select a.key,round(greatest(0,least(1,coalesce(b.num,0)/a.num)),3) from app.report_full(p_product,p_from,p_to,p_group,null,null,p_location,p_area) a
    left join app.report_full(p_product,p_from,p_to,p_group,p_series,null,p_location,p_area) b on b.key=a.key where a.num>0 order by 1 $$;
revoke all on function public.report_part(text,date,date,text,text,text,text) from public,anon;
grant execute on function public.report_part(text,date,date,text,text,text,text) to authenticated;
do $$ declare r text[]; d text; begin
  foreach r slice 1 in array array[
    ['public.report_models(text,date,date,text,text)','  return query select x.model,sum(x.qty),case when app.hide_baht(p_product) then null else sum(x.amount) end,','  return query select x.model,case when app.see_dev() then sum(x.qty) else round(sum(x.qty)/nullif(sum(sum(x.qty)) over(),0),4) end,case when app.see_dev() then sum(x.amount) end,'],
    ['public.report_daily(text,date,date,text,text,text,text)','if app.hide_baht(p_product) then return; end if;','if not app.see_dev() then return; end if;'],
    ['public.staff_activity(date,date,text,text,text)',$q$case when (pid='DEVICE' and not (select app.see_dev())) or pid=any(array(select q.id from public.products q where app.hide_baht(q.id))) then$q$,'case when not (select app.see_dev()) then'],
    ['public.my_access()',$q$'dev',m.role='ADMIN' or m.see_device,'mv',case when m.role='ADMIN' then 'FULL' else m.baht_view end$q$,$q$'dev',m.role='ADMIN','mv',case when m.role='ADMIN' then 'FULL' else 'HIDE' end$q$]] loop
    d:=pg_get_functiondef(r[1]::regprocedure); if (length(d)-length(replace(d,r[2],'')))/length(r[2])<>1 then raise exception 'ไม่พบจุดแก้ %',r[1]; end if; execute replace(d,r[2],r[3]); end loop; end $$;
commit;
