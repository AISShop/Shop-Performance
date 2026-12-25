-- รันต่อจาก 03_area.sql : Care Plus นับเฉพาะวันและภาคที่มีไฟล์ Daily แล้ว ตัวตั้งกับตัวหารจึงเป็นชุดเดียวกัน
begin;
do $$
declare f regprocedure; d text; a text:='where x.sale_date between p_from and p_to and';
begin
  foreach f in array array['public.report(text,date,date,text,text,text,text,text)','public.report_days(text,date,date,text,text,text,text,text)']::regprocedure[] loop
    d:=pg_get_functiondef(f);
    if position(a in d)=0 then raise exception 'ไม่พบจุดที่ต้องแก้ใน %',f; end if;
    execute replace(d,a,a||' (x.src_region<>''CARE'' or exists(select 1 from public.import_log g where g.kind=''DAILY'' and g.status=''OK'' and g.file_region=b.file_region and g.file_date=x.sale_date)) and');
  end loop;
end $$;
commit;
