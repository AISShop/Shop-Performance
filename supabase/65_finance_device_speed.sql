-- 65 : ต่อจาก 64 ผลลัพธ์เท่าเดิม แต่เขียนเงื่อนไขให้ฐานข้อมูลประเมินได้ถูก และวางแผนค้นหาตามค่าจริงทุกครั้ง (กันแผนกลางที่ช้ามากหลังเรียกซ้ำ)
do $do$
declare f regprocedure; s text; b text:=$q$(x.series=p_series or (p_series is null and (x.series<>'GADGET' or p.method<>'PAY_ATTACH' or p.den_scope<>'DEVICE')))$q$;
  k text:='select * into p from public.products where id=p_product and active;';
begin
  foreach f in array array['app.report_full(text,date,date,text,text,text,text,text)','app.report_days_full(text,date,date,text,text,text,text,text)',
    'public.report_daily(text,date,date,text,text,text,text)','public.report_share(text,date,date,text,text,text,text)']::regprocedure[] loop
    s:=pg_get_functiondef(f); if position('v_no text' in s)>0 then continue; end if;
    if length(s)-length(replace(s,b,''))<>length(b) or length(s)-length(replace(s,k,''))<>length(k) or length(s)-length(replace(s,'p public.products;',''))<>18 then raise exception '% : ไม่พบจุดแก้',f; end if;
    s:=replace(s,'p public.products;','p public.products; v_no text:=''-'';');
    s:=replace(s,k,k||$q$ if p_series is null and p.method='PAY_ATTACH' and p.den_scope='DEVICE' then v_no:='GADGET'; end if;$q$);
    execute replace(s,b,'(p_series is null or x.series=p_series) and x.series<>v_no');
    execute format('alter function %s set plan_cache_mode=force_custom_plan',f);
  end loop;
end $do$;
