-- รันต่อจาก 01_schema.sql : สถานะ "ไม่นับ" และฟังก์ชันสำหรับหน้าเว็บ
begin;
alter table public.branches drop constraint branches_status_check;
alter table public.branches add constraint branches_status_check check(status in('ACTIVE','PENDING','CLOSED','EXCLUDED'));
do $$ declare f regprocedure; begin
  foreach f in array array['public.report(text,date,date,text,text,text,text)','public.report_daily(text,date,date,text,text,text,text)']::regprocedure[] loop
    execute replace(pg_get_functiondef(f),'b.status<>''PENDING''','b.status not in(''PENDING'',''EXCLUDED'')');
  end loop; end $$;
drop policy viewer_read on public.branches;
create policy viewer_read on public.branches for select to authenticated using(status not in('PENDING','EXCLUDED') and code in(select app.my_branches()));

-- ยอดรายวันแยกตามกลุ่ม สำหรับแท่งและเส้นในการ์ด (key ตรงกับ report)
create function public.report_days(p_product text,p_from date,p_to date,p_group text default 'REGION',p_series text default null,p_region text default null,p_location text default null)
returns table(key text,sale_date date,v numeric) language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
#variable_conflict use_column
declare p public.products;
begin
  if not app.can_product(p_product) then raise exception 'ไม่มีสิทธิ์ดู Product นี้' using errcode='42501'; end if;
  if p_group not in('ALL','REGION','BRANCH','STAFF') then raise exception 'p_group ไม่ถูกต้อง'; end if;
  if p_group='STAFF' and not coalesce((app.me()).see_person,false) then raise exception 'ไม่มีสิทธิ์ดูรายบุคคล' using errcode='42501'; end if;
  select * into p from public.products where id=p_product and active;
  return query select case p_group when 'ALL' then 'ALL' when 'REGION' then coalesce(b.file_region,b.region_code) when 'BRANCH' then b.code else x.staff_id||'@'||b.code end,
    x.sale_date,sum(case p.target_unit when 'BAHT' then x.amount when 'UNIT' then x.den else x.num end)
  from public.facts x join public.branches b on b.code=x.location_code
  where x.sale_date between p_from and p_to and x.product_id=p.id and (p_series is null or x.series=p_series)
    and b.status not in('PENDING','EXCLUDED') and b.code in(select app.my_branches())
    and (p_region is null or p_region in(b.file_region,b.region_code)) and (p_location is null or b.code=p_location)
  group by 1,2;
end $$;
create function public.data_info() returns jsonb language sql stable security definer set search_path='' as $$
  select case when (app.me()).email is null then null else jsonb_build_object(
    'daily',(select max(file_date) from public.import_log where kind='DAILY' and status='OK'),
    'care',(select max(file_date) from public.import_log where kind='CARE' and status='OK'),
    'last',(select max(finished_at) from public.import_log where status='OK'),
    'from',(select value from public.settings where key='import_from')) end $$;
revoke all on function public.report_days(text,date,date,text,text,text,text),public.data_info() from public,anon,authenticated;
grant execute on function public.report_days(text,date,date,text,text,text,text),public.data_info() to authenticated;
commit;
