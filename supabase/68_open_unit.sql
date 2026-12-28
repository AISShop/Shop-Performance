-- รันต่อจาก 67 : Product ที่เปิดให้ทุกคนเห็นจำนวนรายวัน (ใต้แท่งกราฟ) โดยไม่ต้องกดลูกตา · ตอนนี้มี Trade-in
--   ส่งเฉพาะจำนวนที่ทำได้รายวัน · จำนวนเครื่อง ยอดเงิน และช่องอื่นยังส่งให้เฉพาะ Admin
begin;
alter table public.products add column if not exists open_unit boolean not null default false;
comment on column public.products.open_unit is 'true = ทุกคนเห็นจำนวนที่ทำได้รายวันใต้กราฟ';
update public.products set open_unit=true where id='TRADEIN';
do $$ declare d text:=pg_get_functiondef('public.report_days(text,date,date,text,text,text,text,text)'::regprocedure); a text:=$q$where p.id=p_product and p.target_unit='UNIT')$q$; begin
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'ไม่พบจุดแก้ report_days'; end if;
  execute replace(d,a,$q$where p.id=p_product and (p.target_unit='UNIT' or p.open_unit))$q$); end $$;
commit;
