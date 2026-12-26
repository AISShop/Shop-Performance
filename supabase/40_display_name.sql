-- รันต่อจาก 39 : ชื่อที่แสดง (ลายน้ำ, จัดทำโดย ใน Excel, หน้าผู้ใช้) ไม่มีผลกับการเข้าระบบ · Admin ตั้งให้เท่านั้น
begin;
alter table public.app_users add column display_name text check(display_name is null or (length(display_name) between 1 and 30 and display_name=btrim(display_name)));
do $$ declare d text:=pg_get_functiondef('public.my_access()'::regprocedure); a text:='''can_export'',m.can_export'; begin
  if position(a in d)=0 then raise exception 'ไม่พบจุดแก้ my_access'; end if;
  execute replace(d,a,a||',''name'',m.display_name'); end $$;
commit;
