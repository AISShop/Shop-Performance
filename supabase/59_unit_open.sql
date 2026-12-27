-- รันต่อจาก 58 : Quick Pay / Link Up (นับเป็นจำนวน ไม่มีเป้า) ส่งจำนวนให้ทุกคน · ยอดเงินยังส่งให้เฉพาะ Admin
begin;
do $$ declare r text[]; d text; begin
  foreach r slice 1 in array array[
    ['public.report(text,date,date,text,text,text,text,text)','  return query select r.key,r.label,r.region,r.location_code,null::numeric,null::numeric,null::numeric,null::numeric,',$q$  if exists(select 1 from public.products p where p.id=p_product and p.target_unit='UNIT') then return query select r.key,r.label,r.region,r.location_code,r.den,r.num,null::numeric,null::numeric,r.pct,r.target,r.target_unit,r.area,r.pin,null::numeric,null::int,null::int
    from app.report_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area) r order by 1; return; end if;
  return query select r.key,r.label,r.region,r.location_code,null::numeric,null::numeric,null::numeric,null::numeric,$q$],
    ['public.report_days(text,date,date,text,text,text,text,text)','if app.see_dev() then return query',$q$if app.see_dev() or exists(select 1 from public.products p where p.id=p_product and p.target_unit='UNIT') then return query$q$],
    ['public.report_models(text,date,date,text,text)','case when app.see_dev() then sum(x.qty) else',$q$case when app.see_dev() or max(p.target_unit)='UNIT' then sum(x.qty) else$q$],
    ['public.staff_activity(date,date,text,text,text)','case when not (select app.see_dev()) then',$q$case when not (select app.see_dev()) and pid not in(select q.id from public.products q where q.target_unit='UNIT') then$q$]] loop
    d:=pg_get_functiondef(r[1]::regprocedure); if (length(d)-length(replace(d,r[2],'')))/length(r[2])<>1 then raise exception 'ไม่พบจุดแก้ %',r[1]; end if; execute replace(d,r[2],r[3]); end loop; end $$;
commit;
