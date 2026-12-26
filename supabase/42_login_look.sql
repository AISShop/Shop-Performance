-- รันต่อจาก 41 : ภาพและการวางหน้า Login ที่ Admin เลือก อ่านได้ก่อนเข้าระบบ จึงคืนเฉพาะ 2 ค่านี้
begin;
insert into public.settings(key,value) values('login_art','SHOP'),('login_lay','AUTO') on conflict(key) do nothing;
create function public.login_look() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_object_agg(s.key,s.value) from public.settings s where s.key in('login_art','login_lay') $$;
revoke all on function public.login_look() from public; grant execute on function public.login_look() to anon,authenticated;
commit;
