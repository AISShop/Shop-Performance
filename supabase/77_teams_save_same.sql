-- 77 : Save team ส่ง Teams แบบเดียวกับ Product อื่น (ไม่เลือก = ทุก Product รวม Save team)
--   ไฟล์ Save team ช้ากว่า DT 1 วัน จึงใช้ยอดล่าสุดในไฟล์ และเขียนวันที่บนการ์ดตามจริง · หน่วยเป็น "ราย"
--   รันกับฐานข้อมูลจริงแล้ว 2026-12-30 (migration ชื่อ teams_save_same) · รันซ้ำจะหยุดเองโดยไม่แก้อะไร
begin;
create or replace function app.tm_date(p_product text,p_date date) returns date language sql stable set search_path='' as $$
  select case when (select method from public.products where id=p_product)='SAVE_FILE' then least(p_date,coalesce((select max(file_date) from public.import_log where kind='SAVE' and status='OK'),p_date)) else p_date end $$;
revoke all on function app.tm_date(text,date) from public,anon,authenticated;
do $do$ declare r record; d text; begin
  for r in select * from (values
    ('app.teams_cards(uuid)',$q$(g.products is null and p.method<>'SAVE_FILE') or$q$,$q$g.products is null or$q$),
    ('app.tm_wait(text,text,date)',$q$l.kind='SAVE' and l.status='OK' and l.file_date>=p_date)$q$,$q$l.kind='SAVE' and l.status='OK' and l.file_date>=p_date-1)$q$),
    ('app.teams_post(bigint)',$q$app.teams_card(l.product_id,l.card,l.data_date,l.test)$q$,$q$app.teams_card(l.product_id,l.card,app.tm_date(l.product_id,l.data_date),l.test)$q$),
    ('public.teams_card(text,text,date)',$q$app.teams_card(p_product,p_card,p_date)$q$,$q$app.teams_card(p_product,p_card,app.tm_date(p_product,p_date))$q$),
    ('app.teams_card(text,text,date,boolean)',$q$when p.method='BRAND' then 'ชิ้น' else 'เครื่อง' end;$q$,$q$when p.method='BRAND' then 'ชิ้น' when p.method='SAVE_FILE' then 'ราย' else 'เครื่อง' end;$q$),
    ('app.teams_card(text,text,date,boolean)',$q$app.tm_n(coalesce(y.den,0))||' เครื่อง'||case when y.den>0$q$,$q$app.tm_n(coalesce(y.den,0))||' '||unit||case when y.den>0$q$),
    ('app.teams_card(text,text,date,boolean)',$q$app.tm_tile('เครื่อง',app.tm_n(t.den),'emphasis')$q$,$q$app.tm_tile(unit,app.tm_n(t.den),'emphasis')$q$)
  ) v(f,a,b) loop
    d:=pg_get_functiondef(r.f::regprocedure);
    if (length(d)-length(replace(d,r.a,'')))/length(r.a)<>1 then raise exception '% ไม่ตรงกับที่คาด : %',r.f,r.a; end if;
    execute replace(d,r.a,r.b);
  end loop;
end $do$;
commit;
