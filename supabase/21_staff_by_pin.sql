-- รันต่อจาก 20 : จับคนในรายชื่อกับไฟล์ขายด้วย PIN ID ก่อน แล้วจึง User Name (เปลี่ยน User Name ได้โดยยอดไม่หลุด)
create or replace function app.roster_main(u text,p text) returns text language sql stable set search_path='' as $$
  select coalesce(
    (select coalesce(s.main_id,s.id) from public.staff s where ltrim(s.emp_code,'0')=nullif(ltrim(p,'0'),'') order by (s.id ~ '^[0-9]+$'),s.last_seen desc nulls last limit 1),
    (select coalesce(s.main_id,s.id) from public.staff s where s.id=u),
    (select coalesce(s.main_id,s.id) from public.staff s where u ~ '^[0-9]+$' and ltrim(s.emp_code,'0')=ltrim(u,'0') order by (s.id ~ '^[0-9]+$'),s.last_seen desc nulls last limit 1),u) $$;
