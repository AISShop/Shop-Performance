-- 67 : Care Plus By Brand · %ATR ราย แบรนด์ = แพ็กในไฟล์ Care ของแบรนด์นั้น ÷ เครื่องในไฟล์ DT ของแบรนด์นั้น (หักยกเลิกทั้งสองฝั่ง ฐานเดียวกับ Care Plus เดิม)
create table if not exists app.care_brand(src_region text not null,src_date date not null,sale_date date not null,location_code text not null,brand text not null,den numeric not null default 0,num numeric not null default 0);
create index if not exists care_brand_src on app.care_brand(src_region,src_date); create index if not exists care_brand_day on app.care_brand(sale_date);
alter table app.care_brand enable row level security; revoke all on app.care_brand from public,anon,authenticated;
create or replace function app.brand_code(b text) returns text language sql immutable set search_path='' as $$ select case when upper(trim(b)) in('APPLE','SAMSUNG','OPPO','VIVO','XIAOMI') then upper(trim(b)) else 'OTHER' end $$;
revoke all on function app.brand_code(text) from public,anon;
do $do$
declare s text; a text; b text;
begin
  s:=pg_get_functiondef('app.build_file(text,date)'::regprocedure);
  if position('care_brand' in s)=0 then
    a:='delete from public.model_facts where src_region=p_region and src_date=p_date;'; b:='  -- Product ที่จับด้วยรายชื่อรุ่น';
    if length(s)-length(replace(s,a,''))<>length(a) or length(s)-length(replace(s,b,''))<>length(b) then raise exception 'build_file : ไม่พบจุดแก้'; end if;
    s:=replace(s,a,a||E'\n  delete from app.care_brand where src_region=p_region and src_date=p_date;');
    execute replace(s,b,$x$  -- เครื่องที่ขายราย แบรนด์ (ตัวหารของ Care Plus By Brand)
  insert into app.care_brand(src_region,src_date,sale_date,location_code,brand,den)
  select p_region,p_date,sale_date,location_code,app.brand_code(brand),sum(q) from pg_temp.ev where is_dev group by 3,4,5;

$x$||b);
  end if;
  s:=pg_get_functiondef('app.build_care(date)'::regprocedure);
  if position('care_brand' in s)=0 then
    a:='delete from public.facts where src_region=''CARE'' and src_date=m1;';
    if length(s)-length(replace(s,a,''))<>length(a) then raise exception 'build_care : ไม่พบจุดแก้'; end if;
    execute replace(s,a,a||$x$
  delete from app.care_brand where src_region='CARE' and src_date=m1;
  insert into app.care_brand(src_region,src_date,sale_date,location_code,brand,num)
  select 'CARE',m1,c.order_date,c.location_code,app.brand_code(c.brand),count(*) from public.care_orders c
  where c.order_date>=m1 and c.order_date<m2 and c.excluded_reason is null group by 3,4,5;$x$);
  end if;
end $do$;
-- คืนเฉพาะ % ไม่มีจำนวนเครื่องหรือแพ็ก ทุกสิทธิ์ · brand ALL = ทุกแบรนด์
create or replace function public.report_brand(p_product text,p_from date,p_to date,p_group text default 'ALL',p_area text default null,p_location text default null)
returns table(key text,label text,area text,brand text,pct numeric,target numeric) language plpgsql stable security definer set search_path='' set statement_timeout='30s' set plan_cache_mode=force_custom_plan as $$
#variable_conflict use_column
begin
  if not app.can_product(p_product) or not exists(select 1 from public.products q where q.id=p_product and q.active and q.method='CARE_ATTACH') then raise exception 'ไม่มีสิทธิ์ดู Product นี้' using errcode='42501'; end if;
  if app.self_id() is not null then raise exception 'ไม่มีสิทธิ์' using errcode='42501'; end if;
  if p_group is null or p_group not in('ALL','AREA','BRANCH') then raise exception 'p_group ไม่ถูกต้อง'; end if;
  return query
  with br as materialized (select b.code,b.name,coalesce(b.area,'-') ar,coalesce(b.file_region,b.region_code) reg,b.file_region fr from public.branches b where b.status not in('PENDING','EXCLUDED') and b.code in(select app.my_branches())
      and (p_area is null or coalesce(b.area,'-')=p_area) and (p_location is null or b.code=p_location)),
  f as materialized (select b.code,x.brand,date_trunc('month',x.sale_date)::date mo,sum(x.den) d,sum(x.num) n from app.care_brand x join br b on b.code=x.location_code
      where x.sale_date between p_from and p_to and (x.src_region<>'CARE' or x.sale_date<(select value::date from public.settings where key='import_from') or exists(select 1 from public.import_log g where g.kind='DAILY' and g.status='OK' and g.file_region=b.fr and g.file_date=x.sale_date)) group by 1,2,3),
  t as materialized (select q.code,q.mo,app.target_for(p_product,'ALL',q.mo,q.code) t from (select distinct f.code,f.mo from f) q),
  g as (select case p_group when 'ALL' then 'ALL' when 'AREA' then b.ar else b.code end k,min(b.name) nm,min(b.ar) ar,coalesce(f.brand,'ALL') brand,sum(f.d) d,sum(f.n) n,sum(f.d*t.t)/nullif(sum(f.d) filter(where t.t is not null),0) tg
      from f join br b on b.code=f.code join t on t.code=f.code and t.mo=f.mo group by grouping sets((1,f.brand),(1)))
  select g.k,case p_group when 'ALL' then 'รวม' when 'BRANCH' then g.nm else g.k end,case when p_group='ALL' then null else g.ar end,g.brand,app.pct_r(g.n/nullif(greatest(g.d,0),0),g.tg),g.tg from g where g.d>0 or g.n>0 order by 1,4;
end $$;
revoke all on function public.report_brand(text,date,date,text,text,text) from public,anon; grant execute on function public.report_brand(text,date,date,text,text,text) to authenticated;
