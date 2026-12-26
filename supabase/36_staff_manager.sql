-- รันต่อจาก 35 : ให้ผู้ใช้จัดการพนักงานในพื้นที่ของตัวเองได้ (app_users.can_staff) กันที่ฐานข้อมูลทุกทาง
-- Admin เท่านั้น : ย้ายข้ามพื้นที่, ลบคนที่มียอดแล้ว, อัปโหลดรายชื่อ, แก้ชนิด Staff Type
begin;
alter table public.app_users add column can_staff boolean not null default false;
create function app.can_staff() returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select m.role='ADMIN' or (m.can_staff and m.self_id is null) from app.me() m where m.email is not null),false) $$;
revoke all on function app.can_staff() from public,anon; grant execute on function app.can_staff() to authenticated;
-- ด่านเดียวที่ทุกการแก้รายชื่อต้องผ่าน (แก้ตรง, เปลี่ยนสถานะ, ยกเลิกสถานะ)
create function app.roster_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare mid text; mine text[]; r public.roster; begin
  if tg_op='DELETE' then r:=old; else r:=new; end if;
  if auth.uid() is null or app.is_admin() then return r; end if;
  if not app.can_staff() then raise exception 'ไม่มีสิทธิ์จัดการพนักงาน' using errcode='42501'; end if;
  mine:=array(select app.my_branches());
  if tg_op<>'INSERT' and not old.location_code=any(mine) then raise exception 'พนักงานคนนี้อยู่นอกพื้นที่ที่คุณดูแล' using errcode='42501'; end if;
  if tg_op='DELETE' then
    mid:=app.roster_main(old.user_name,old.pin);
    if exists(select 1 from public.facts f where f.staff_id in(select s.id from public.staff s where coalesce(s.main_id,s.id)=mid union select mid)) then raise exception 'คนนี้มียอดขายแล้ว ให้กด "เปลี่ยนสถานะ" แล้วเลือกลาออกแทน'; end if;
    return old; end if;
  if not new.location_code=any(mine) then raise exception 'ย้ายไปสาขานอกพื้นที่ที่คุณดูแลไม่ได้ ให้ Admin ย้ายให้' using errcode='42501'; end if;
  if tg_op='INSERT' or new.user_name<>old.user_name or new.pin is distinct from old.pin then
    mid:=app.roster_main(new.user_name,new.pin);
    if exists(select 1 from public.facts f where f.staff_id in(select s.id from public.staff s where coalesce(s.main_id,s.id)=mid union select mid) and f.sale_date>current_date-90)
      and not exists(select 1 from public.facts f where f.staff_id in(select s.id from public.staff s where coalesce(s.main_id,s.id)=mid union select mid) and f.sale_date>current_date-90 and f.location_code=any(mine))
      then raise exception 'PIN หรือ User Name นี้เป็นของคนที่ขายอยู่นอกพื้นที่ที่คุณดูแล ให้ Admin ย้ายให้'; end if; end if;
  return new; end $$;
revoke all on function app.roster_guard() from public,anon,authenticated;
create trigger guard before insert or update or delete on public.roster for each row execute function app.roster_guard();
create policy mgr_read on public.roster for select to authenticated using((select app.can_staff()) and location_code in(select app.my_branches()));
create policy mgr_insert on public.roster for insert to authenticated with check((select app.can_staff()) and location_code in(select app.my_branches()));
create policy mgr_update on public.roster for update to authenticated using((select app.can_staff()) and location_code in(select app.my_branches())) with check((select app.can_staff()) and location_code in(select app.my_branches()));
create policy mgr_delete on public.roster for delete to authenticated using((select app.can_staff()) and location_code in(select app.my_branches()));
create policy mgr_read on public.staff for select to authenticated using((select app.can_staff()) and last_branch in(select app.my_branches()));
create policy mgr_read on public.staff_types for select to authenticated using((select app.can_staff()));
create policy mgr_read on public.staff_events for select to authenticated using((select app.can_staff()) and (from_branch in(select app.my_branches()) or to_branch in(select app.my_branches())));
do $$ declare d text; r text[]; g text:='if not app.is_admin() then raise exception ''เฉพาะ Admin'''; begin
  foreach r slice 1 in array array[
    ['staff_home',g,'if not app.can_staff() then raise exception ''ไม่มีสิทธิ์จัดการพนักงาน'''],
    ['staff_home','from r a where a.i=1','from r a where a.i=1 and ((select app.is_admin()) or a.c in(select app.my_branches()))'],
    ['staff_alerts',g,'if not app.can_staff() then raise exception ''ไม่มีสิทธิ์จัดการพนักงาน'''],
    ['staff_alerts','left join public.staff s on s.id=x.mid','left join public.staff s on s.id=x.mid where ((select app.is_admin()) or x.code in(select app.my_branches()))'],
    ['staff_alerts','left join public.staff s on s.id=a.mid where a.gone','left join public.staff s on s.id=a.mid where a.gone and ((select app.is_admin()) or c.code in(select app.my_branches()))'],
    ['staff_status',g,'if not app.can_staff() then raise exception ''ไม่มีสิทธิ์จัดการพนักงาน'''],
    ['staff_status_undo',g,'if not app.can_staff() then raise exception ''ไม่มีสิทธิ์จัดการพนักงาน'''],
    ['staff_status_undo','raise exception ''ไม่พบรายการ''; end if;','raise exception ''ไม่พบรายการ''; end if;'||E'\n  if not app.is_admin() and not exists(select 1 from public.roster q where q.user_name=e.user_name and q.location_code in(select app.my_branches())) then raise exception ''พนักงานคนนี้อยู่นอกพื้นที่ที่คุณดูแล'' using errcode=''42501''; end if;'],
    ['my_access','''self'',m.self_id,','''self'',m.self_id,''can_staff'',m.role=''ADMIN'' or (m.can_staff and m.self_id is null),']] loop
    select pg_get_functiondef(p.oid) into strict d from pg_proc p where p.proname=r[1] and p.pronamespace='public'::regnamespace;
    if (length(d)-length(replace(d,r[2],'')))/length(r[2])<>1 then raise exception 'ไม่พบจุดแก้ % : %',r[1],r[2]; end if; execute replace(d,r[2],r[3]);
  end loop; end $$;
commit;
