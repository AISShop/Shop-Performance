-- รันต่อจาก 37 : ซ่อนจำนวน Device (ตัวหารของ %ATR) จากคนที่ไม่มีสิทธิ์ ปิดที่ฐานข้อมูล ไม่ใช่แค่หน้าจอ
-- Admin เห็นปกติเสมอ · เปิดให้รายคนด้วย app_users.see_device
begin;
alter table public.app_users add column see_device boolean not null default false;
create function app.see_dev() returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select m.role='ADMIN' or m.see_device from app.me() m where m.email is not null),false) $$;
revoke all on function app.see_dev() from public,anon,authenticated;

do $$ declare d text; a text; begin
  -- ตัวคำนวณเดิมย้ายไปไว้ข้างใน แล้วให้ตัวที่หน้าเว็บเรียกเป็นตัวกรอง
  d:=pg_get_functiondef('public.report(text,date,date,text,text,text,text,text)'::regprocedure);
  execute replace(d,'FUNCTION public.report(','FUNCTION app.report_full(');
  d:=pg_get_functiondef('public.report_dens(text,date,date,text,text,text,text,text)'::regprocedure);
  execute replace(d,'FUNCTION public.report_dens(','FUNCTION app.report_dens_full(');
  d:=pg_get_functiondef('public.my_access()'::regprocedure); a:='''can_export'',m.can_export';
  if position(a in d)=0 then raise exception 'ไม่พบจุดแก้ my_access'; end if; execute replace(d,a,a||',''dev'',m.role=''ADMIN'' or m.see_device');
  d:=pg_get_functiondef('public.staff_activity(date,date,text,text,text)'::regprocedure); a:='jsonb_object_agg(pid,n)';
  if position(a in d)=0 then raise exception 'ไม่พบจุดแก้ staff_activity'; end if;
  execute replace(d,a,'jsonb_object_agg(pid,case when pid=''DEVICE'' and not (select app.see_dev()) then least(greatest(n,0),1) else n end)');
end $$;
revoke all on function app.report_full(text,date,date,text,text,text,text,text),app.report_dens_full(text,date,date,text,text,text,text,text) from public,anon,authenticated;

drop function public.report(text,date,date,text,text,text,text,text);
-- lack = ขาดอีกกี่รายการ · band 0 ไม่มีเครื่อง 1 น้อยกว่า 5 เครื่อง 2 ตั้งแต่ 5 · ord = ลำดับมากน้อย ใช้เรียงเท่านั้น
create function public.report(p_product text,p_from date,p_to date,p_group text default 'REGION',p_series text default null,p_region text default null,p_location text default null,p_area text default null)
returns table(key text,label text,region text,location_code text,den numeric,num numeric,amount numeric,paid numeric,pct numeric,target numeric,target_unit text,area text,pin text,lack numeric,band int,ord int)
language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
#variable_conflict use_column
declare h boolean:=not app.see_dev(); begin
  return query select r.key,r.label,r.region,r.location_code,case when h and r.target_unit='PCT' then null else r.den end,r.num,r.amount,r.paid,r.pct,r.target,r.target_unit,r.area,r.pin,
    case when h and r.target_unit='PCT' and r.target is not null then greatest(0,ceil(r.target*r.den-r.num-1e-9)) end,
    case when h and r.target_unit='PCT' then case when coalesce(r.den,0)=0 then 0 when r.den<5 then 1 else 2 end end,
    case when h and r.target_unit='PCT' then (dense_rank() over(order by coalesce(r.den,0)))::int end
  from app.report_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area) r order by 1; end $$;

-- รายวัน : คนที่ไม่มีสิทธิ์ได้อัตราของวันนั้นแทนจำนวนเครื่อง
create or replace function public.report_dens(p_product text,p_from date,p_to date,p_group text default 'REGION',p_series text default null,p_region text default null,p_location text default null,p_area text default null)
returns table(key text,sale_date date,v numeric) language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
#variable_conflict use_column
begin
  if app.see_dev() or not exists(select 1 from public.products p where p.id=p_product and p.target_unit='PCT') then
    return query select * from app.report_dens_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area); return; end if;
  return query select d.key,d.sale_date,coalesce(n.v,0)/d.v from app.report_dens_full(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area) d
    left join public.report_days(p_product,p_from,p_to,p_group,p_series,p_region,p_location,p_area) n on n.key=d.key and n.sale_date=d.sale_date where d.v>0; end $$;
revoke all on function public.report(text,date,date,text,text,text,text,text),public.report_dens(text,date,date,text,text,text,text,text) from public,anon;
grant execute on function public.report(text,date,date,text,text,text,text,text),public.report_dens(text,date,date,text,text,text,text,text) to authenticated;
commit;
