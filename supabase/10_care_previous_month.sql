-- รันต่อจาก 09 : รับไฟล์ Care Plus ของเดือนก่อนวันเริ่มระบบ ไว้เทียบ MoM (จำนวน ไม่มี %ATR เพราะไม่มีไฟล์ Daily)
begin;
insert into public.settings(key,value,note) values('care_from','2026-11-01','รับไฟล์ Care Plus ตั้งแต่เดือนนี้ ไว้เทียบเดือนก่อน') on conflict(key) do update set value=excluded.value,note=excluded.note;
do $$ declare f text; d text; a text; b text; begin
  foreach f in array array['public.report(text,date,date,text,text,text,text,text)','public.report_days(text,date,date,text,text,text,text,text)'] loop
    d:=pg_get_functiondef(f::regprocedure); a:='(x.src_region<>''CARE'' or exists(';
    if position(a in d)=0 then raise exception 'ไม่พบจุดแก้ %',f; end if;
    execute replace(d,a,'(x.src_region<>''CARE'' or x.sale_date<(select value::date from public.settings where key=''import_from'') or exists(');
  end loop;
  d:=pg_get_functiondef('public.import_commit(uuid,int,text)'::regprocedure); a:='if mx<v_from then msg:=''ไฟล์ก่อนวันเริ่มระบบ ''||v_from;'; b:='if mx<coalesce((select value::date from public.settings where key=''care_from''),v_from) then msg:=''ไฟล์ก่อนวันเริ่มระบบ ''||v_from;';
  if position(a in d)=0 then raise exception 'ไม่พบจุดแก้ import_commit'; end if; execute replace(d,a,b);
end $$;
commit;
