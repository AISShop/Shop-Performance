-- รันต่อจาก 08 : ข้อมูลดิบรายวันสำหรับ Export (เฉพาะ Admin) หนึ่งครั้งต่อหนึ่งวัน เฉพาะสาขาในรายชื่อ
create or replace function public.export_lines(p_date date,p_area text default null,p_all boolean default false) returns jsonb
language plpgsql stable set search_path='' set statement_timeout='60s' as $$
begin
  if not app.is_admin() then raise exception 'เฉพาะ Admin' using errcode='42501'; end if;
  return (with b as (select code,name,area from public.branches where status in('ACTIVE','CLOSED') and (p_area is null or area=p_area)),
    d as (select s.* from public.sales_lines s where s.file_date=p_date and s.location_code in(select code from b)),
    k as (select distinct receipt_no from d where product_type in('DEVICE','GADGET','IOT','GADGET/IOT') or order_no like 'MC%')
    select coalesce(jsonb_agg(jsonb_build_array(d.file_date,b.area,d.location_code,b.name,coalesce(st.emp_code,''),d.staff_id,d.receipt_no,d.receipt_date,d.sale_type,d.doc_type,d.status,d.cn_date,d.product_type,d.brand,d.model,d.serial_no,d.qty,d.amount,d.pay_type,d.paid,d.order_no,d.file_region,d.line_no) order by d.location_code,d.receipt_no,d.line_no),'[]')
    from d join b on b.code=d.location_code left join public.staff st on st.id=d.staff_id where p_all or d.receipt_no in(select receipt_no from k)); end $$;
revoke all on function public.export_lines(date,text,boolean) from public,anon,authenticated;
grant execute on function public.export_lines(date,text,boolean) to authenticated;
create index if not exists sales_lines_file_date on public.sales_lines(file_date);
