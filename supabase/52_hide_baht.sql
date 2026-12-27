-- รันต่อจาก 51 : Product ที่เป้าเป็นบาท (Tablet, Smart Watch) ยอดเงินและเป้าบาทเห็นเฉพาะ Admin ตัดตั้งแต่ฐานข้อมูล
-- ผู้ใช้อื่นได้ %Achieve (คำนวณจากยอดบาท / เป้าบาทเหมือนเดิม) กับจำนวนเครื่อง · target ที่ส่งไป = 1 หมายถึง "มีเป้า" (100%) ไม่ใช่ตัวเลขจริง
begin;
create function app.hide_baht(p_product text) returns boolean language sql stable security definer set search_path='' as $$
  select not app.is_admin() and exists(select 1 from public.products p where p.id=p_product and p.target_unit='BAHT') $$;
revoke all on function app.hide_baht(text) from public,anon,authenticated;
do $$ declare e text[]; d text; begin
  foreach e slice 1 in array array[
    ['report','declare h boolean:=not app.see_dev(); begin','declare h boolean:=not app.see_dev(); hb boolean:=app.hide_baht(p_product); begin'],
    ['report','r.num,r.amount,r.paid,r.pct,r.target,r.target_unit','r.num,case when hb then null else r.amount end,case when hb then null else r.paid end,r.pct,case when hb and r.target is not null then 1::numeric else r.target end,r.target_unit'],
    ['report_days','sum(case p.target_unit when ''BAHT'' then x.amount','sum(case p.target_unit when ''BAHT'' then case when v_hb then x.den else x.amount end'],
    ['report_days','declare v_self text:=app.self_id();','declare v_hb boolean:=app.hide_baht(p_product); v_self text:=app.self_id();'],
    ['report_daily','sum(case when x.product_id=''DEVICE'' then 0 else x.amount end),sum(x.paid)','case when app.hide_baht(p_product) then null else sum(case when x.product_id=''DEVICE'' then 0 else x.amount end) end,case when app.hide_baht(p_product) then null else sum(x.paid) end'],
    ['report_models','select x.model,sum(x.qty),sum(x.amount),','select x.model,sum(x.qty),case when app.hide_baht(p_product) then null else sum(x.amount) end,']] loop
    select pg_get_functiondef(p.oid) into strict d from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname=e[1];
    if (length(d)-length(replace(d,e[2],'')))/length(e[2])<>1 then raise exception 'ไม่พบจุดแก้ %: %',e[1],e[2]; end if;
    execute replace(d,e[2],e[3]);
  end loop; end $$;
commit;
