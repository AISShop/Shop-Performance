-- รันต่อจาก 23 : สาขาประจำของพนักงาน = สาขาที่ขายจริงหลายวันที่สุดในเดือนล่าสุดของคนนั้น (เดิมใช้สาขาที่ขายล่าสุด ทำให้คนที่ไปช่วยสาขาอื่นอยู่ผิดที่)
create or replace function app.staff_month(p_month date) returns table(mid text,code text,last_sale date) language sql stable set search_path='' as $$
  select distinct on(m) m,c,max(z) over(partition by m) from (
    select coalesce(s.main_id,x.staff_id) m,x.location_code c,count(distinct x.sale_date) filter(where x.den>0 or x.num>0) d,count(*) n,max(x.sale_date) z from public.facts x left join public.staff s on s.id=x.staff_id
    where x.staff_id<>'' and x.sale_date>=date_trunc('month',p_month)::date and x.sale_date<(date_trunc('month',p_month)+interval '1 month')::date group by 1,2) q order by m,d desc,n desc,z desc,c $$;
create function public.staff_home() returns table(id text,code text,days int,total int,others text) language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
#variable_conflict use_column
begin
  if not app.is_admin() then raise exception 'เฉพาะ Admin' using errcode='42501'; end if;
  return query with x as (select coalesce(s.main_id,f.staff_id) m,f.location_code c,f.sale_date d from public.facts f left join public.staff s on s.id=f.staff_id
      where f.staff_id<>'' and (f.den>0 or f.num>0) and f.sale_date>=(select date_trunc('month',max(sale_date))-interval '2 months' from public.facts)),
    l as (select m,date_trunc('month',max(d)) mo from x group by 1),
    g as (select x.m,x.c,count(distinct x.d)::int n,count(*) k,max(x.d) z from x join l on l.m=x.m and x.d>=l.mo group by 1,2),
    r as (select g.*,row_number() over(partition by m order by n desc,k desc,z desc,c) i,sum(n) over(partition by m)::int t from g)
  select a.m,a.c,a.n,a.t,(select string_agg(b.c||' '||b.n||' วัน',', ' order by b.i) from r b where b.m=a.m and b.i>1) from r a where a.i=1 order by a.m;
end $$;
revoke all on function public.staff_home() from public,anon,authenticated;
grant execute on function public.staff_home() to authenticated;
