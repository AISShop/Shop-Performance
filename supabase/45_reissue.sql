-- 45 : ออกใบเสร็จใหม่ (IMEI เดิม สาขาเดิม) โดยไม่มีรายการยกเลิกใบเก่าในไฟล์ ให้นับเฉพาะใบล่าสุด
do $do$
declare s text:=pg_get_functiondef('app.build_file(text,date)'::regprocedure); a text:=$q$) x where sale_date>=v_from;$q$;
  c text:=pg_get_functiondef('public.import_commit(uuid,integer,text)'::regprocedure); k text:=$q$where l.status in('Used Reserve','Credit Note') and l.receipt_no in(select r from touched_r) and ($q$;
begin
  if position('reissue' in s)=0 then
    if length(s)-length(replace(s,a,''))<>length(a) then raise exception 'build_file : ไม่พบจุดแก้'; end if;
    execute replace(s,a,a||$q$

  -- reissue : ใบที่ทุกเครื่องถูกออกใบใหม่ในสาขาเดิม และใบใหม่ไม่ถูกยกเลิก = ใบเก่าใช้ไม่ได้แล้ว ไม่นับทั้งใบ
  delete from pg_temp.ev where receipt_no in(
    select d.receipt_no from (
      select l.receipt_no,
        exists(select 1 from public.sales_lines c where c.receipt_no=l.receipt_no and c.serial_no=l.serial_no and c.status='Credit Note' and c.qty<0) cn,
        exists(select 1 from public.sales_lines n where n.serial_no=l.serial_no and n.location_code=l.location_code and n.receipt_no<>l.receipt_no and n.product_type='DEVICE' and n.qty>0
          and n.status in('New Receipt','Goods Replace','Used Reserve') and (n.file_date,n.receipt_no)>(l.file_date,l.receipt_no)
          and not exists(select 1 from public.sales_lines c where c.receipt_no=n.receipt_no and c.serial_no=n.serial_no and c.status='Credit Note' and c.qty<0)) newer
      from public.sales_lines l where l.receipt_no in(select e.receipt_no from pg_temp.ev e) and l.product_type='DEVICE' and l.serial_no is not null and l.qty>0 and l.status in('New Receipt','Goods Replace','Used Reserve')) d
    group by 1 having bool_and(d.cn or d.newer) and bool_or(d.newer and not d.cn));$q$);
  end if;
  -- นำเข้าไฟล์ใหม่ : ไฟล์อื่นที่มีเลขเครื่องเดียวกัน คำนวณใหม่ด้วย
  if position('l.serial_no in(select s from touched)' in c)=0 then
    if length(c)-length(replace(c,k,''))<>length(k) then raise exception 'import_commit : ไม่พบจุดแก้'; end if;
    execute replace(c,k,$q$where ((l.status in('Used Reserve','Credit Note') and l.receipt_no in(select r from touched_r)) or l.serial_no in(select s from touched)) and ($q$);
  end if;
  declare r record; begin for r in select distinct file_region a,file_date b from public.sales_lines order by 2,1 loop perform app.build_file(r.a,r.b); end loop; end;
end $do$;
