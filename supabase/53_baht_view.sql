-- รันต่อจาก 52 : Tablet / Smart Watch (เป้าเป็นบาท) เลือกได้รายผู้ใช้ว่าเห็นตัวเลขแบบไหน app_users.baht_view
--   HIDE = XXX ทั้งหมด (ค่าเริ่มต้น) · PART = XXX บางส่วน เช่น 52.XX M · FULL = เห็นครบเหมือน Admin
-- ตัดที่ฐานข้อมูล : PART ส่งแค่เลขหน้าจุด ส่วนที่เป็น XX ไม่ถูกส่งออกไปเลย · %Achieve ทุกคนได้ค่าจริง
begin;
alter table public.app_users add column baht_view text not null default 'HIDE' check(baht_view in('HIDE','PART','FULL'));
create function app.baht_mode(p_product text) returns text language sql stable security definer set search_path='' as $$
  select case when not exists(select 1 from public.products p where p.id=p_product and p.target_unit='BAHT') then null
    else (select case when m.role='ADMIN' or m.baht_view='FULL' then null else m.baht_view end from (select (app.me()).*) m) end $$;
create or replace function app.hide_baht(p_product text) returns boolean language sql stable security definer set search_path='' as $$ select app.baht_mode(p_product) is not null $$;
-- เหลือเฉพาะเลขหน้าจุดของหน่วย M / K · ต่ำกว่า 1,000 = 0 (หน้าเว็บแสดง XXX)
create function app.part_n(n numeric) returns numeric language sql immutable set search_path='' as $$ select case when n>=1e6 then trunc(n/1e6)*1e6 when n>=1e3 then trunc(n/1e3)*1e3 when n is null then null else 0 end $$;
revoke all on function app.baht_mode(text),app.part_n(numeric) from public,anon,authenticated;

-- ord ของ 2 Product นี้ = ยอดขายเทียบกับตัวที่สูงสุดในชุดเดียวกัน (1-1000) ใช้เรียงลำดับและวาดแท่งเท่านั้น
create or replace function public.report(p_product text,p_from date,p_to date,p_group text default 'REGION',p_series text default null,p_region text default null,p_location text default null,p_area text default null)
returns table(key text,label text,region text,location_code text,den numeric,num numeric,amount numeric,paid numeric,pct numeric,target numeric,target_unit text,area text,pin text,lack numeric,band int,ord int)
language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
#variable_conflict use_column
declare h boolean:=not app.see_dev(); bm text:=app.baht_mode(p_product); begin
  if bm is not null then
    return query select r.key,r.label,r.region,r.location_code,case when bm='PART' then app.part_n(r.den) end,null::numeric,case when bm='PART' then app.part_n(r.amount) end,null::numeric,r.pct,case when r.target is not null then 1::numeric end,r.target_unit,r.area,r.pin,
      null::numeric,case when coalesce(r.den,0)=0 and coalesce(r.amount,0)=0 then 0 else 2 end,
      greatest(1,round(1000*coalesce(r.amount,0)/nullif(max(r.amount) over(),0)))::int
    from app.report_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area) r order by 1; return; end if;
  return query select r.key,r.label,r.region,r.location_code,case when h and r.target_unit='PCT' then null else r.den end,r.num,r.amount,r.paid,r.pct,r.target,r.target_unit,r.area,r.pin,
    case when h and r.target_unit='PCT' and r.target is not null then greatest(0,ceil(r.target*r.den-r.num-1e-9)) end,
    case when h and r.target_unit='PCT' then case when coalesce(r.den,0)=0 then 0 when r.den<5 then 1 else 2 end end,
    case when h and r.target_unit='PCT' then (dense_rank() over(order by coalesce(r.den,0)))::int end
  from app.report_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area) r order by 1; end $$;

-- รายวัน : คนที่ไม่เห็นตัวเลขได้ยอดของวันนั้นเป็นสัดส่วนของเป้าเดือน ถ้าไม่มีเป้าได้สัดส่วนเทียบวันที่ขายสูงสุด
do $$ declare d text; a text; begin
  d:=pg_get_functiondef('public.report_days(text,date,date,text,text,text,text,text)'::regprocedure);
  a:='case when v_hb then x.den else x.amount end'; if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'ไม่พบจุดแก้ report_days'; end if;
  d:=replace(replace(d,a,'x.amount'),'v_hb boolean:=app.hide_baht(p_product); ','');
  execute replace(d,'FUNCTION public.report_days(','FUNCTION app.report_days_full(');
  d:=pg_get_functiondef('public.report_daily(text,date,date,text,text,text,text)'::regprocedure); a:='select * into p from public.products where id=p_product and active;';
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'ไม่พบจุดแก้ report_daily'; end if;
  execute replace(d,a,'if app.hide_baht(p_product) then return; end if; '||a);
  d:=pg_get_functiondef('public.report_models(text,date,date,text,text)'::regprocedure); a:='if app.self_id() is not null then return; end if;';
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'ไม่พบจุดแก้ report_models'; end if;
  execute replace(d,a,'if app.self_id() is not null or app.hide_baht(p_product) then return; end if;');
  d:=pg_get_functiondef('public.staff_activity(date,date,text,text,text)'::regprocedure); a:='case when pid=''DEVICE'' and not (select app.see_dev()) then';
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'ไม่พบจุดแก้ staff_activity'; end if;
  execute replace(d,a,'case when (pid=''DEVICE'' and not (select app.see_dev())) or pid=any(array(select q.id from public.products q where app.hide_baht(q.id))) then');
  d:=pg_get_functiondef('public.report_dens(text,date,date,text,text,text,text,text)'::regprocedure); a:='if app.see_dev() or not exists';
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'ไม่พบจุดแก้ report_dens'; end if;
  execute replace(d,a,'if app.hide_baht(p_product) then return; end if; '||a);
  d:=pg_get_functiondef('public.my_access()'::regprocedure); a:='''dev'',m.role=''ADMIN'' or m.see_device';
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'ไม่พบจุดแก้ my_access'; end if;
  execute replace(d,a,a||',''mv'',case when m.role=''ADMIN'' then ''FULL'' else m.baht_view end');
end $$;
revoke all on function app.report_days_full(text,date,date,text,text,text,text,text) from public,anon,authenticated;
create or replace function public.report_days(p_product text,p_from date,p_to date,p_group text default 'REGION',p_series text default null,p_region text default null,p_location text default null,p_area text default null)
returns table(key text,sale_date date,v numeric) language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
#variable_conflict use_column
begin
  if not app.hide_baht(p_product) then return query select * from app.report_days_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area); return; end if;
  return query select d.key,d.sale_date,round(d.v/nullif(coalesce(t.target,max(d.v) over(partition by d.key)),0),4)
    from app.report_days_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area) d
    left join app.report_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area) t on t.key=d.key; end $$;
-- MoM ของคนที่ไม่เห็นตัวเลข : ส่งเฉพาะ % เปลี่ยนแปลง
create function public.report_mom(p_product text,p_from date,p_to date,p_old_from date,p_old_to date,p_group text default 'AREA',p_series text default null,p_location text default null,p_area text default null)
returns table(key text,mom numeric) language sql stable security definer set search_path='' set statement_timeout='30s' as $$
  select a.key,round(a.amount/b.amount-1,3) from app.report_full(p_product,p_from,p_to,p_group,p_series,null,p_location,p_area) a
    join app.report_full(p_product,p_old_from,p_old_to,p_group,p_series,null,p_location,p_area) b on b.key=a.key and b.amount>0 order by 1 $$;
revoke all on function public.report_mom(text,date,date,date,date,text,text,text,text) from public,anon;
grant execute on function public.report_mom(text,date,date,date,date,text,text,text,text) to authenticated;
commit;
