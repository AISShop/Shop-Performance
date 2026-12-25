-- รันต่อจาก 11 : ไม่เก็บบิลที่มีแต่ SIM / บริการ / ของแถม (ไม่ใช้คำนวณ) เพื่อประหยัดพื้นที่
-- เก็บเสมอ : บิลที่มีเครื่อง Gadget IoT อุปกรณ์เสริม, Quick Pay (MC), รุ่นที่ผูกกับ Product, บิลที่จ่ายด้วยรหัสของ Product (ผ่อน / Trade-in)
begin;
alter table public.import_log add column if not exists kept_rows int;
create or replace function app.trim_lines(p_region text,p_date date) returns int language plpgsql set search_path='' as $$
declare n int; begin
  with r as (select distinct receipt_no from public.sales_lines where file_region=p_region and file_date=p_date and product_type in('SIM','ESIM','SERVICE','PREMIUM','FBB')),
  bad as (select r.receipt_no from r where not exists(select 1 from public.sales_lines l where l.receipt_no=r.receipt_no and (
      coalesce(l.product_type,'SIM') not in('SIM','ESIM','SERVICE','PREMIUM','FBB') or l.order_no like 'MC%'
      or exists(select 1 from public.product_models m where m.model=l.model) or exists(select 1 from public.product_pay_types t where t.pay_type=l.pay_type)
      or exists(select 1 from public.product_pay_types t join public.products p on p.id=t.product_id and p.method='ORDER_PREFIX' where starts_with(upper(l.order_no),t.pay_type)))))
  delete from public.sales_lines l using bad where l.file_region=p_region and l.file_date=p_date and l.receipt_no=bad.receipt_no;
  get diagnostics n=row_count; return n; end $$;
revoke all on function app.trim_lines(text,date) from public,anon,authenticated;
do $$ declare d text:=pg_get_functiondef('public.import_commit(uuid,int,text)'::regprocedure); a text:='loop perform app.build_care(f.a); end loop;'; b text:='update public.import_log set status=''OK'',row_count=n,'; begin
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 or position(b in d)=0 then raise exception 'ไม่พบจุดแก้'; end if;
  execute replace(replace(d,a,a||E'\n    perform app.trim_lines(g.file_region,g.file_date);'),b,b||'kept_rows=case when g.kind=''DAILY'' then (select count(*) from public.sales_lines s where s.file_region=g.file_region and s.file_date=g.file_date) else n end,');
end $$;
commit;
