-- รันต่อจาก 36 : ยอดเงิน Care Plus = ค่าแพ็กจากชื่อโปรโมชัน (เดิมเก็บราคาเครื่อง ไม่เคยถูกแสดง)
-- YEAR = จ่ายครั้งเดียว 12 เดือน · FREE = ค่ารายเดือนต่อเดือน (ส่วนใหญ่ฟรีเดือนแรก เริ่มเก็บเดือนถัดไป)
begin;
create function app.care_fee(p text) returns numeric language sql immutable set search_path='' as $$
  select replace(coalesce((regexp_match(p,'([0-9][0-9,]*)\s*(?:B|บาท)','i'))[1],(regexp_match(p,'Free\s*[0-9]+\s*M\s*([0-9][0-9,]*)','i'))[1]),',','')::numeric $$;
revoke all on function app.care_fee(text) from public,anon,authenticated;
do $$ declare d text:=pg_get_functiondef('app.build_care(date)'::regprocedure); a text:='sum(coalesce(c.price,0))'; begin
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'ไม่พบจุดแก้ build_care'; end if; execute replace(d,a,'sum(coalesce(app.care_fee(c.promotion),0))'); end $$;
-- โปรโมชันแบบใหม่ที่อ่านราคาไม่ได้ : เตือน Admin
create function public.care_unpriced(p_month date) returns table(promotion text,n bigint) language plpgsql stable security definer set search_path='' as $$
#variable_conflict use_column
begin if not app.is_admin() then raise exception 'เฉพาะ Admin' using errcode='42501'; end if;
  return query select coalesce(c.promotion,'(ว่าง)'),count(*) from public.care_orders c where c.order_date>=date_trunc('month',p_month) and c.order_date<date_trunc('month',p_month)+interval '1 month' and c.excluded_reason is null and app.care_fee(c.promotion) is null group by 1 order by 2 desc; end $$;
revoke all on function public.care_unpriced(date) from public,anon,authenticated; grant execute on function public.care_unpriced(date) to authenticated;
do $$ declare f record; begin for f in select distinct date_trunc('month',order_date)::date m from public.care_orders loop perform app.build_care(f.m); end loop; end $$;
commit;
