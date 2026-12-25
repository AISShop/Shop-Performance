-- ไฟล์สำรองที่ปิดข้อมูลแล้ว (MaskFiles.gs) มี IMEI = XXXX : อ่านเป็นค่าว่าง ไม่ให้เข้าใจว่าเป็นเครื่องเดียวกัน
do $do$ declare d text; a text; begin
  select pg_get_functiondef('public.import_commit(uuid,integer,text)'::regprocedure) into d;
  foreach a in array array['r->>11,r->>12,','lower(r->>4),r->>5,'] loop
    if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'import_commit ไม่ตรงกับที่คาด'; end if;
  end loop;
  d:=replace(replace(d,'r->>11,r->>12,','r->>11,nullif(r->>12,''XXXX''),'),'lower(r->>4),r->>5,','lower(r->>4),nullif(r->>5,''XXXX''),');
  execute d;
end $do$;
