-- 49 : แบบแถบเมนูด้านล่างบนมือถือ / แท็บเล็ต ที่ Admin เลือก (WHITE / DARK)
insert into public.settings(key,value) values('nav_style','WHITE') on conflict(key) do nothing;
create or replace function public.login_look() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_object_agg(s.key,s.value) from public.settings s where s.key in('login_art','login_lay','app_icon','nav_style') $$;
