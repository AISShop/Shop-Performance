-- รันต่อจาก 12 : แยก Care Plus เป็นรายปี (YEAR) กับฟรี/รายเดือน (FREE) และบอกพื้นที่ฐานข้อมูลที่ใช้ไป
begin;
do $$ declare d text:=pg_get_functiondef('app.build_care(date)'::regprocedure); a text:='p.id,''ALL'',count(*)'; b text:='group by 3,4,5,6;'; f record; begin
  if position(a in d)=0 or position(b in d)=0 then raise exception 'ไม่พบจุดแก้'; end if;
  execute replace(replace(d,a,'p.id,case when c.duration ilike ''12 month%'' then ''YEAR'' else ''FREE'' end,count(*)'),b,'group by 3,4,5,6,7;');
  for f in select distinct date_trunc('month',order_date)::date m from public.care_orders loop perform app.build_care(f.m); end loop;
end $$;
insert into public.settings(key,value,note) values('db_limit_mb','500','พื้นที่ฐานข้อมูลของแพ็กเกจ (MB) แก้เมื่อเปลี่ยนแพ็กเกจ') on conflict(key) do nothing;
create or replace function public.storage_info() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not app.is_admin() then raise exception 'เฉพาะ Admin' using errcode='42501'; end if;
  return jsonb_build_object('used',round(pg_database_size(current_database())/1048576.0),'cap',(select value::int from public.settings where key='db_limit_mb'));
end $$;
revoke all on function public.storage_info() from public,anon,authenticated;
grant execute on function public.storage_info() to authenticated;
commit;
