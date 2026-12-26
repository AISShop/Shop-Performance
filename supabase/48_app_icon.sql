-- 48 : ไอคอนแอปที่ Admin เลือก (DAY / NIGHT / RING) อ่านได้ก่อนเข้าระบบ เพราะไอคอนถูกจำตอนเพิ่มลงหน้าจอ
insert into public.settings(key,value) values('app_icon','DAY') on conflict(key) do nothing;
create or replace function public.login_look() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_object_agg(s.key,s.value) from public.settings s where s.key in('login_art','login_lay','app_icon') $$;
