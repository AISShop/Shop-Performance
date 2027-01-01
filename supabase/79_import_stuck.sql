-- รันต่อจาก 78 : ไฟล์ใหญ่ไม่หมดเวลา และไฟล์ที่ล้มเหลวไม่สะสมสำเนา ไม่ขวางไฟล์อื่น
-- 1) trim_lines : เงื่อนไขเดิมทุกข้อ แยกเป็นขั้นพร้อมสถิติ เดิมฐานข้อมูลเดาจำนวนแถวของวันใหม่ผิด จึงวนเทียบทีละใบเสร็จจนเกิน 2 นาที
create or replace function app.trim_lines(p_region text,p_date date) returns integer language plpgsql set search_path to '' as $function$
declare n int; begin
  create temp table if not exists tr_r(r text) on commit drop; truncate pg_temp.tr_r;
  create temp table if not exists tr_k(r text) on commit drop; truncate pg_temp.tr_k;
  insert into pg_temp.tr_r select distinct receipt_no from public.sales_lines where file_region=p_region and file_date=p_date and product_type in('SIM','ESIM','SERVICE','PREMIUM','FBB') and receipt_no is not null;
  analyze pg_temp.tr_r;
  insert into pg_temp.tr_k select distinct l.receipt_no from pg_temp.tr_r join public.sales_lines l on l.receipt_no=tr_r.r
    where coalesce(l.product_type,'SIM') not in('SIM','ESIM','SERVICE','PREMIUM','FBB') or l.order_no like 'MC%'
      or l.model in(select m.model from public.product_models m where m.model is not null) or l.pay_type in(select t.pay_type from public.product_pay_types t where t.pay_type is not null)
      or exists(select 1 from public.product_pay_types t join public.products p on p.id=t.product_id and p.method='ORDER_PREFIX' where starts_with(upper(l.order_no),t.pay_type));
  analyze pg_temp.tr_k;
  delete from pg_temp.tr_r using pg_temp.tr_k where tr_r.r=tr_k.r;
  delete from public.sales_lines l using pg_temp.tr_r where l.file_region=p_region and l.file_date=p_date and l.receipt_no=tr_r.r;
  get diagnostics n=row_count; return n; end $function$;

-- 2) import_begin : ไฟล์เดิมเริ่มรอบใหม่ = ล้างสำเนารอบที่ล้มเหลวทันที · ล้มเหลว 3 รอบใน 50 นาที = พัก ให้ไฟล์อื่นไปต่อ แล้วลองใหม่เองรอบชั่วโมงถัดไป
create or replace function public.import_begin(p_kind text,p_region text,p_date date,p_file text,p_md5 text,p_token text default null::text) returns uuid language plpgsql security definer set search_path to '' as $function$
declare v uuid; who text:=app.check_import(p_token);
begin
  if p_kind='DAILY' and (p_region is null or p_region !~ '^[A-Z]{2,8}$' or p_region in('CARE','SAVE') or p_date is null) then raise exception 'ชื่อไฟล์ไม่ถูกต้อง ต้องเป็น TDMDailySales_YYYYMMDD_ภาค'; end if;
  if who='AUTO' and p_md5 is not null and (select count(*) from public.import_log where status='LOADING' and md5=p_md5 and file_name=left(app.clean(p_file),200) and started_at>now()-interval '50 minutes')>=3 then raise exception 'ไฟล์นี้นำเข้าไม่สำเร็จ 3 รอบ พักไว้ก่อน จะลองใหม่เอง'; end if;
  delete from app.stage where batch in(select id from public.import_log where status='LOADING' and (started_at<now()-interval '1 day' or (who='AUTO' and md5=p_md5 and file_name=left(app.clean(p_file),200))));
  delete from public.import_log where status='LOADING' and started_at<now()-interval '1 day';
  insert into public.import_log(kind,file_region,file_date,file_name,md5,source) values(p_kind,p_region,p_date,left(app.clean(p_file),200),p_md5,who) returning id into v;
  return v;
end $function$;
alter function public.import_begin(text,text,date,text,text,text) set statement_timeout to '60s';
