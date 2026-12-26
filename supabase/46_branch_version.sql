-- 46 : ให้หน้าที่เปิดค้างไว้รู้ว่ารายชื่อสาขาหรือ Area เปลี่ยน แล้วอัปเดตเอง
do $$ declare d text:=pg_get_functiondef('public.data_info()'::regprocedure); a text:='''last'',(select max(finished_at) from public.import_log where status=''OK''),'; begin
  if position('''br'',' in d)>0 then return; end if;
  if position(a in d)=0 then raise exception 'ไม่พบจุดแก้ data_info'; end if;
  execute replace(d,a,a||'''br'',(select md5(string_agg(concat_ws(''|'',code,name,coalesce(area,''''),status),'';'' order by code)) from public.branches),');
end $$;
