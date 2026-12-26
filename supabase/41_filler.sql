-- รันต่อจาก 40 : ภาพเติมช่องว่างท้ายแถว Admin เลือกแบบได้ในหน้าความปลอดภัย (ดู filler.js)
begin;
insert into public.settings(key,value) values('filler','SHOP') on conflict(key) do nothing;
do $$ declare d text:=pg_get_functiondef('public.my_access()'::regprocedure); a text:='''can_export'',m.can_export'; begin
  if position(a in d)=0 then raise exception 'ไม่พบจุดแก้ my_access'; end if;
  execute replace(d,a,a||',''fx'',(select s.value from public.settings s where s.key=''filler'')'); end $$;
commit;
