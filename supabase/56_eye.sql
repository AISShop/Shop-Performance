-- รันต่อจาก 55 : ลูกตาแสดงยอดเงินบนหน้าเว็บ ซ่อนเองหลังเปิดกี่นาที (settings.eye_min) เป็นการซ่อนบนจอเท่านั้น สิทธิ์ XXX ยังตัดที่ฐานข้อมูลเหมือนเดิม
begin;
insert into public.settings(key,value,note) values('eye_min','2','ลูกตาแสดงยอดเงิน ซ่อนเองหลังเปิดกี่นาที') on conflict(key) do nothing;
do $$ declare d text:=pg_get_functiondef('public.my_access()'::regprocedure); a text:='''idle'',(select s.value::int'; begin
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'ไม่พบจุดแก้ my_access'; end if;
  execute replace(d,a,'''eye'',(select s.value::int from public.settings s where s.key=''eye_min''),'||a); end $$;
commit;
