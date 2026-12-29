-- 75 : แปลงเลขระบุตัว (IMEI/Serial, เลขใบเสร็จ, เลข Order) เป็นรหัสลับ เก็บในฐานข้อมูลโดยไม่เหลือเลขจริง
--   HMAC-SHA256 ด้วยกุญแจลับใน Vault : เลขเดิมได้รหัสเดิมเสมอ การจับคู่/กันซ้ำจึงเหมือนเดิม · เลข Order คง 2 ตัวหน้า (เช่น MC) ไว้แยก Quick Pay
--   ทำที่เซิร์ฟเวอร์ (trigger ก่อนบันทึก) เลขจริงจึงไม่ถูกเก็บ · staff_id / PIN ไม่เกี่ยว ไม่แตะ
do $$ begin
  if not exists(select 1 from vault.secrets where name='idhash') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'idhash','กุญแจทำรหัสลับเลขระบุตัว');
  end if;
end $$;

create or replace function app.h(v text) returns text language plpgsql stable security definer set search_path='' as $$
declare k text:=current_setting('app.idk',true); begin
  if v is null then return null; end if;
  if coalesce(k,'')='' then select decrypted_secret into k from vault.decrypted_secrets where name='idhash' limit 1; if coalesce(k,'')='' then raise exception 'ไม่พบกุญแจรหัสลับ'; end if; perform set_config('app.idk',k,true); end if;
  return encode(extensions.hmac(v,k,'sha256'),'hex'); end $$;
-- เลข Order : คง 2 ตัวหน้าไว้ (ใช้แยก Quick Pay = MC) แปลงเฉพาะส่วนที่เหลือ
create or replace function app.ho(v text) returns text language plpgsql stable security definer set search_path='' as $$
begin if v is null then return null; end if; return left(v,2)||app.h(substr(v,3)); end $$;
revoke all on function app.h(text),app.ho(text) from public,anon,authenticated;

create or replace function app.hash_sales() returns trigger language plpgsql security definer set search_path='' as $$
begin new.serial_no:=app.h(new.serial_no); new.receipt_no:=app.h(new.receipt_no); new.order_no:=app.ho(new.order_no); return new; end $$;
create or replace function app.hash_care() returns trigger language plpgsql security definer set search_path='' as $$
begin new.imei:=app.h(new.imei); new.order_num:=app.h(new.order_num); return new; end $$;
revoke all on function app.hash_sales(),app.hash_care() from public,anon,authenticated;
drop trigger if exists hash_sales on public.sales_lines;
drop trigger if exists hash_care on public.care_orders;
create trigger hash_sales before insert on public.sales_lines for each row execute function app.hash_sales();
create trigger hash_care before insert on public.care_orders for each row execute function app.hash_care();

-- แปลงข้อมูลเดิมครั้งเดียว (UPDATE ไม่ผ่าน trigger INSERT จึงไม่แปลงซ้ำ) · อยู่ใน migration เดียวกับ trigger จึงไม่มีช่วงข้อมูลปนกัน
update public.sales_lines set serial_no=app.h(serial_no), receipt_no=app.h(receipt_no), order_no=app.ho(order_no);
update public.care_orders set imei=app.h(imei), order_num=app.h(order_num);
