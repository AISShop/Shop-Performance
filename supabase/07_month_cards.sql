-- รันต่อจาก 06 : ยอดรายวันทั้งเดือนต่อการ์ด (หนึ่งแถวต่อหนึ่งการ์ด) และรายการวันที่มีไฟล์แล้ว
begin;
create function public.report_month(p_product text,p_from date,p_to date,p_group text default 'AREA',p_series text default null,p_location text default null,p_area text default null)
returns table(key text,d jsonb) language sql stable set search_path='' set statement_timeout='30s' as $$
  select x.key,jsonb_object_agg(x.sale_date,x.v) from public.report_days(p_product=>p_product,p_from=>p_from,p_to=>p_to,p_group=>p_group,p_series=>p_series,p_location=>p_location,p_area=>p_area) x group by 1 $$;
revoke all on function public.report_month(text,date,date,text,text,text,text) from public,anon,authenticated;
grant execute on function public.report_month(text,date,date,text,text,text,text) to authenticated;
do $$ declare d text:=pg_get_functiondef('public.data_info()'::regprocedure); a text:='''from'',('; begin
  if position(a in d)=0 then raise exception 'ไม่พบจุดแก้'; end if;
  execute replace(d,a,'''days'',(select coalesce(jsonb_agg(distinct file_date),''[]'') from public.import_log where kind=''DAILY'' and status=''OK''),'||a);
end $$;
commit;
