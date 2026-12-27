-- รันต่อจาก 56 : สินค้าที่วัดเป็นบาท (Tablet, Smart Watch) ระดับทั่วประเทศ/Area ที่ตั้งเป้ายังไม่ครบทุกสาขา
--   %Ach = ยอดขายของสาขาที่มีเป้า / เป้าของสาขานั้น (เดิมไม่คิดให้จนกว่าจะครบ) · ครบทุกสาขาแล้วได้ค่าเท่าเดิม
begin;
do $$ declare d text:=pg_get_functiondef('app.report_full(text,date,date,text,text,text,text,text)'::regprocedure); r text[]; begin
  foreach r slice 1 in array array[
    ['  a as (select k,min(reg) reg',$q$  tv as (select t.scope_code code from public.targets t where p.target_unit<>'PCT' and t.product_id=p.id and t.scope_type='BRANCH' and t.series=coalesce(p_series,'ALL') and t.month between date_trunc('month',p_from)::date and p_to),
  a as (select k,min(reg) reg$q$],
    ['sum(paid) paid from f group by k)','sum(paid) paid,sum(case when location_code in(select code from tv) then amount else 0 end) ga,sum(case when location_code in(select code from tv) then den else 0 end) gd from f group by k)'],
    ['having count(*) filter(where t.value is null and b.code in(select location_code from f))=0)','having count(t.value)>0)'],
    ['then z.amount/nullif(z.tg,0) when',$q$then case when p_group in('ALL','AREA','REGION') and v_self is null then z.ga else z.amount end/nullif(z.tg,0) when$q$],
    ['then z.den/nullif(z.tg,0) else',$q$then case when p_group in('ALL','AREA','REGION') and v_self is null then z.gd else z.den end/nullif(z.tg,0) else$q$]] loop
    if (length(d)-length(replace(d,r[1],'')))/length(r[1])<>1 then raise exception 'ไม่พบจุดแก้ %',r[1]; end if; d:=replace(d,r[1],r[2]); end loop;
  execute d; end $$;
-- ยอดรายวันเฉพาะสาขาที่มีเป้า รวมเป็นทั่วประเทศ/Area
create or replace function app.goal_days(p_product text,p_from date,p_to date,p_group text,p_series text,p_location text,p_area text) returns table(key text,sale_date date,v numeric)
language sql stable security definer set search_path='' as $$
  select case p_group when 'ALL' then 'ALL' else coalesce(b.area,'-') end,d.sale_date,sum(d.v) from app.report_days_full(p_product,p_from,p_to,'BRANCH',p_series,null,p_location,p_area) d join public.branches b on b.code=d.key
  where exists(select 1 from public.targets t where t.product_id=p_product and t.scope_type='BRANCH' and t.scope_code=d.key and t.series=coalesce(p_series,'ALL') and t.month between date_trunc('month',p_from)::date and p_to) group by 1,2 $$;
revoke all on function app.goal_days(text,date,date,text,text,text,text) from public,anon;
create or replace function public.report_days(p_product text,p_from date,p_to date,p_group text default 'REGION',p_series text default null,p_region text default null,p_location text default null,p_area text default null)
returns table(key text,sale_date date,v numeric) language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
#variable_conflict use_column
declare g boolean:=p_group in('ALL','AREA') and p_region is null and app.self_id() is null; begin
  if not app.hide_baht(p_product) then return query select * from app.report_days_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area); return; end if;
  return query with t as materialized (select r.key,r.target from app.report_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area) r)
    select d.key,d.sale_date,round(d.v/nullif(coalesce(t.target,max(d.v) over(partition by d.key)),0),4)
      from app.report_days_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area) d left join t on t.key=d.key where not(g and t.target is not null)
    union all select d.key,d.sale_date,round(d.v/nullif(t.target,0),4) from app.goal_days(p_product,p_from,p_to,p_group,p_series,p_location,p_area) d join t on t.key=d.key where g and t.target is not null; end $$;
-- ตั้งเป้าแล้วกี่สาขา และยอดรายวันเป็นสัดส่วนของเป้า (ไม่มีจำนวนเงิน)
create or replace function public.report_goal(p_product text,p_from date,p_to date,p_group text default 'AREA',p_series text default null,p_location text default null,p_area text default null)
returns table(key text,have int,total int,d jsonb) language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
#variable_conflict use_column
begin
  if p_group not in('ALL','AREA') or app.self_id() is not null or not exists(select 1 from public.products p where p.id=p_product and p.target_unit='BAHT') then return; end if;
  return query with t as materialized (select r.key,r.target from app.report_full(p_product,p_from,p_to,p_group,p_series,null,p_location,p_area) r where r.target>0),
    s as materialized (select r.key code from app.report_full(p_product,p_from,p_to,'BRANCH',p_series,null,p_location,p_area) r where r.den<>0 or r.amount<>0),
    c as (select case p_group when 'ALL' then 'ALL' else coalesce(b.area,'-') end k,count(*) filter(where x.y) h,count(*) filter(where x.y or b.code in(select code from s)) n
      from public.branches b cross join lateral (select exists(select 1 from public.targets g where g.product_id=p_product and g.scope_type='BRANCH' and g.scope_code=b.code and g.series=coalesce(p_series,'ALL') and g.month between date_trunc('month',p_from)::date and p_to) y) x
      where b.status not in('PENDING','EXCLUDED') and b.code in(select app.my_branches()) and (p_location is null or b.code=p_location) and (p_area is null or coalesce(b.area,'-')=p_area) group by 1),
    q as (select g.key,jsonb_object_agg(g.sale_date,round(g.v/t.target,4)) d from app.goal_days(p_product,p_from,p_to,p_group,p_series,p_location,p_area) g join t on t.key=g.key group by 1)
  select t.key,c.h::int,c.n::int,coalesce(q.d,'{}') from t join c on c.k=t.key left join q on q.key=t.key order by 1; end $$;
revoke all on function public.report_goal(text,date,date,text,text,text,text) from public,anon;
grant execute on function public.report_goal(text,date,date,text,text,text,text) to authenticated;
commit;
