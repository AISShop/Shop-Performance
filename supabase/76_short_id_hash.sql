-- 76 : ย่อรหัสลับ (IMEI/Serial, เลขใบเสร็จ, เลข Order) จาก 64 เหลือ 24 ตัวอักษร และคืนพื้นที่ที่ค้าง (256 > 141 MB)
--   รันกับฐานข้อมูลจริงแล้ว 2026-12-30 08:37 (migration ชื่อ short_id_hash) · ไฟล์นี้เก็บไว้เป็นบันทึก ไม่ต้องรันซ้ำ (รันซ้ำจะหยุดเองโดยไม่แก้อะไร)
--   ห้ามรัน 75_id_hash.sql ซ้ำหลังไฟล์นี้ : รหัสจะกลับเป็น 64 ตัวและถูกแปลงซ้อน การจับคู่จะผิด
--   ใช้ ALTER TYPE ... USING เพื่อเขียนตารางใหม่ในครั้งเดียว ไม่เหลือแถวเก่าค้าง · คำนวณยอดใหม่ทุกไฟล์แล้วเทียบ ต่างแม้แถวเดียว = ยกเลิกทั้งหมด
begin;
set local statement_timeout='170s'; set local lock_timeout='15s';
select pg_advisory_xact_lock(726100);
lock table public.sales_lines, public.care_orders in access exclusive mode;
do $$ begin
  if exists(select 1 from public.import_log where status='LOADING') then raise exception 'มีการนำเข้าค้างอยู่'; end if;
  if exists(select 1 from public.sales_lines where length(receipt_no)<>64 or length(serial_no)<>64 or length(order_no)<>66)
    or exists(select 1 from public.care_orders where length(order_num)<>64 or length(imei)<>64) then raise exception 'รหัสเดิมไม่ใช่รูปแบบที่คาด (อาจย่อไปแล้ว)'; end if;
end $$;
create temp table chk on commit drop as select 's' k,count(*) n,count(distinct serial_no) a,count(distinct receipt_no) b,count(distinct order_no) c from public.sales_lines
  union all select 'c',count(*),count(distinct imei),count(distinct order_num),0 from public.care_orders;
create temp table pair on commit drop as select count(distinct c.imei) n from public.care_orders c join public.sales_lines s on s.serial_no=c.imei;

create or replace function app.h(v text) returns text language plpgsql stable security definer set search_path='' as $f$
declare k text:=current_setting('app.idk',true); begin
  if v is null then return null; end if;
  if coalesce(k,'')='' then select decrypted_secret into k from vault.decrypted_secrets where name='idhash' limit 1; if coalesce(k,'')='' then raise exception 'ไม่พบกุญแจรหัสลับ'; end if; perform set_config('app.idk',k,true); end if;
  return left(encode(extensions.hmac(v,k,'sha256'),'hex'),24); end $f$;

alter table public.sales_lines alter column serial_no type text using left(serial_no,24), alter column receipt_no type text using left(receipt_no,24), alter column order_no type text using left(order_no,26);
alter table public.care_orders alter column imei type text using left(imei,24), alter column order_num type text using left(order_num,24);
analyze public.sales_lines; analyze public.care_orders;

do $$ declare f record; bad int; badc int; r text; begin
  if exists((select 's' k,count(*) n,count(distinct serial_no) a,count(distinct receipt_no) b,count(distinct order_no) c from public.sales_lines union all select 'c',count(*),count(distinct imei),count(distinct order_num),0 from public.care_orders) except (select k,n,a,b,c from chk)) then raise exception 'จำนวนรหัสไม่เท่าเดิม'; end if;
  if (select count(distinct c.imei) from public.care_orders c join public.sales_lines s on s.serial_no=c.imei)<>(select n from pair) then raise exception 'การจับคู่ Care Plus ไม่เท่าเดิม'; end if;
  begin
    create temp table b0 as select * from public.facts; create temp table c0 as select order_num,excluded_reason from public.care_orders;
    for f in select distinct file_region a,file_date b from public.sales_lines order by 2,1 loop perform app.build_file(f.a,f.b); end loop;
    perform app.build_care('2026-11-01'); perform app.build_care('2026-12-01');
    select count(*) into bad from ((select * from b0 except all select * from public.facts) union all (select * from public.facts except all select * from b0)) x;
    select count(*) into badc from c0 join public.care_orders c using(order_num) where c.excluded_reason is distinct from c0.excluded_reason;
    raise exception 'CHK % %',bad,badc;   -- ย้อนการคำนวณทดสอบกลับเสมอ
  exception when raise_exception then r:=sqlerrm; end;
  if r is distinct from 'CHK 0 0' then raise exception 'ยอดไม่ตรง ยกเลิกทั้งหมด : %',r; end if;
end $$;
commit;
