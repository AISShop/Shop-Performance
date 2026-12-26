-- 44 : รับเครื่องที่จองไว้ (Used Reserve) แล้วจ่ายหลายช่องทาง ไฟล์จะออกเครื่องเดิมซ้ำหลายบรรทัด ให้นับเครื่องเดียว
do $do$
declare s text:=pg_get_functiondef('app.build_file(text,date)'::regprocedure); a text:=$q$where l.file_region=p_region and l.file_date=p_date and l.qty<>0 and ($q$;
begin
  if position('split-pay' in s)>0 then return; end if;
  if length(s)-length(replace(s,a,''))<>length(a) then raise exception 'build_file : ไม่พบจุดแก้'; end if;
  execute replace(s,a,$q$where l.file_region=p_region and l.file_date=p_date and l.qty<>0
     -- split-pay : เลขเครื่องเดิมในใบเสร็จเดิม นับบรรทัดแรกบรรทัดเดียว
     and not (l.status='Used Reserve' and l.serial_no is not null and exists(select 1 from public.sales_lines z where z.receipt_no=l.receipt_no and z.file_region=l.file_region and z.file_date=l.file_date
       and z.status=l.status and z.serial_no=l.serial_no and z.model is not distinct from l.model and z.qty<>0 and z.line_no<l.line_no))
     and ($q$);
  -- คำนวณย้อนหลังทุกไฟล์ที่ยังมีข้อมูลดิบ
  declare r record; begin for r in select distinct file_region a,file_date b from public.sales_lines order by 2,1 loop perform app.build_file(r.a,r.b); end loop; end;
end $do$;
