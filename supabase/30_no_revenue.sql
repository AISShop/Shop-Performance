-- รันต่อจาก 29 : การ์ด Teams ของ Product ที่เป้าเป็นบาท (Tablet, Smart Watch) แสดง %Achieve และจำนวนเครื่อง ไม่แสดงยอดเงิน เหมือนหน้าเว็บ
begin;
do $$ declare d text:=pg_get_functiondef('app.teams_card(text,text,date,boolean)'::regprocedure); a text:='norev:=p.id=''TABLET'';'; begin
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'ไม่พบจุดแก้ teams_card'; end if; execute replace(d,a,'norev:=p.target_unit=''BAHT'';'); end $$;
commit;
