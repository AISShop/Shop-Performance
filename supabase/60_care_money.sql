-- รันต่อจาก 59 : Care Plus แสดงยอดเงิน Year / Free กับทุกคน เห็นแค่ 2 หลักแรก (ตัดที่ฐานข้อมูล) · รายพนักงานไม่ส่ง
begin;
create or replace function app.two(n numeric) returns numeric language sql immutable set search_path='' as $$
  select case when n is null then null when n<100 then greatest(0,floor(n)) else trunc(floor(n),2-length(floor(n)::text)) end $$;
revoke all on function app.two(numeric) from public,anon;
drop function public.report_part(text,date,date,text,text,text,text);
create function public.report_part(p_product text,p_from date,p_to date,p_series text,p_group text default 'AREA',p_location text default null,p_area text default null)
returns table(key text,part numeric,ry numeric,rf numeric) language sql stable security definer set search_path='' set statement_timeout='30s' as $$
  select a.key,round(greatest(0,least(1,coalesce(b.num,0)/a.num)),3),case when o.k then app.two(greatest(0,coalesce(b.amount,0))) end,case when o.k then app.two(greatest(0,coalesce(a.amount,0)-greatest(0,coalesce(b.amount,0)))) end
  from app.report_full(p_product,p_from,p_to,p_group,null,null,p_location,p_area) a
    left join app.report_full(p_product,p_from,p_to,p_group,p_series,null,p_location,p_area) b on b.key=a.key
    cross join (select p_group<>'STAFF' and app.self_id() is null and exists(select 1 from public.products p where p.id=p_product and p.method='CARE_ATTACH') k) o where a.num>0 order by 1 $$;
revoke all on function public.report_part(text,date,date,text,text,text,text) from public,anon;
grant execute on function public.report_part(text,date,date,text,text,text,text) to authenticated;
commit;
