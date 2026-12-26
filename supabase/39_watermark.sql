-- รันต่อจาก 38 : ข้อความลายน้ำ Admin กำหนดเองได้ในหน้าความปลอดภัย (หน้าเว็บต่อท้ายด้วยชื่อผู้ใช้และเวลา)
begin;
insert into public.settings(key,value) values('watermark','ข้อมูลภายใน ห้ามส่งต่อ') on conflict(key) do nothing;
do $$ declare d text:=pg_get_functiondef('public.my_access()'::regprocedure); a text:='''can_export'',m.can_export'; begin
  if position(a in d)=0 then raise exception 'ไม่พบจุดแก้ my_access'; end if;
  execute replace(d,a,a||',''wm'',(select left(s.value,40) from public.settings s where s.key=''watermark'')'); end $$;
commit;
