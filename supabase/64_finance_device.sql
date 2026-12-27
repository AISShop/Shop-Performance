-- 64 : Finance %ATR นับเฉพาะใบผ่อนที่มีเครื่อง ÷ เครื่องทั้งหมด · ใบที่ไม่มีเครื่อง (GADGET) ดูแยกได้ แต่ไม่รวมใน %ATR
do $do$
declare f regprocedure; s text; a text:='(p_series is null or x.series=p_series)';
  b text:=$q$(x.series=p_series or (p_series is null and (x.series<>'GADGET' or p.method<>'PAY_ATTACH' or p.den_scope<>'DEVICE')))$q$;
  c text:='app.target_for(p.id,s,mo,lc)) t from w)'; d text:='sum(case when x.product_id<>''DEVICE'' and p.target_unit=''PCT'' then x.num else x.den end) n';
begin
  foreach f in array array['app.report_full(text,date,date,text,text,text,text,text)','app.report_days_full(text,date,date,text,text,text,text,text)',
    'public.report_daily(text,date,date,text,text,text,text)','public.report_share(text,date,date,text,text,text,text)']::regprocedure[] loop
    s:=pg_get_functiondef(f); if position(b in s)>0 then continue; end if;
    if length(s)-length(replace(s,a,''))<>length(a) then raise exception '% : ไม่พบจุดแก้',f; end if;
    s:=replace(s,a,b);
    -- แท็บ Device ของ Finance = ยอดเดียวกับรวม จึงใช้เป้าเดียวกันถ้าไม่ได้ตั้งแยก
    if f='app.report_full(text,date,date,text,text,text,text,text)'::regprocedure then
      if length(s)-length(replace(s,c,''))<>length(c) then raise exception 'report_full : ไม่พบจุดเป้า'; end if;
      s:=replace(s,c,$q$app.target_for(p.id,s,mo,lc),case when s='DEVICE' and p.method='PAY_ATTACH' and p.den_scope='DEVICE' then app.target_for(p.id,'ALL',mo,lc) end) t from w)$q$);
    end if;
    execute s;
  end loop;
  s:=pg_get_functiondef('public.staff_activity(date,date,text,text,text)'::regprocedure);
  if position('GADGET' in s)=0 then
    if length(s)-length(replace(s,d,''))<>length(d) or position('select q.id,q.target_unit from public.products q' in s)=0 then raise exception 'staff_activity : ไม่พบจุดแก้'; end if;
    s:=replace(s,'select q.id,q.target_unit from public.products q','select q.id,q.target_unit,q.method,q.den_scope from public.products q');
    execute replace(s,d,$q$sum(case when x.product_id='DEVICE' or p.target_unit<>'PCT' then x.den when x.series='GADGET' and p.method='PAY_ATTACH' and p.den_scope='DEVICE' then 0 else x.num end) n$q$);
  end if;
end $do$;
