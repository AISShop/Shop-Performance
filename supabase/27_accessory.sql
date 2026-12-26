-- รันต่อจาก 26 : Product Accessory วัดเป็นอัตราส่วน Accessory ต่อ 1 เครื่อง (1:x) เป้า 1:3 และยอดเครื่องรายวัน ไว้วาดกราฟ %ATR
begin;
alter table public.products drop constraint products_method_check;
alter table public.products add constraint products_method_check check(method in('PAY_ATTACH','CARE_ATTACH','SALES','ORDER_PREFIX','BRAND','TYPE_ATTACH'));
alter table public.products add constraint products_type_check check(method<>'TYPE_ATTACH' or (den_scope='DEVICE' and target_unit='PCT'));
insert into public.products(id,name,sort,method,den_scope,target_unit) values('ACC','Accessory',8,'TYPE_ATTACH','DEVICE','PCT');
insert into public.product_series values('ACC','ALL','Accessory',10);
insert into public.product_pay_types values('ACC','ACCESSORY');   -- วิธี TYPE_ATTACH : ช่องนี้เก็บ PRODUCT TYPE
insert into public.targets(month,product_id,series,scope_type,scope_code,value) values(null,'ACC','ALL','ALL','',3);   -- 3 = 1:3

-- นับชิ้นตาม PRODUCT TYPE หักยกเลิก ไม่นับของแถม 0 บาท
do $$ declare d text:=pg_get_functiondef('app.build_file(text,date)'::regprocedure); b text:='  -- Quick Pay : '; begin
  if (length(d)-length(replace(d,b,'')))/length(b)<>1 then raise exception 'ไม่พบจุดแก้ build_file'; end if;
  execute replace(d,b,$x$  -- Product ที่จับด้วย PRODUCT TYPE : Accessory (ตัวหาร = เครื่องทั้งหมด)
  insert into public.facts(src_region,src_date,sale_date,location_code,staff_id,product_id,series,num,amount)
  select p_region,p_date,e.sale_date,e.location_code,e.staff_id,p.id,'ALL',sum(e.q),sum(e.amt)
  from pg_temp.ev e join public.product_pay_types t on t.pay_type=upper(e.product_type) join public.products p on p.id=t.product_id and p.method='TYPE_ATTACH' and p.active
  where e.amt<>0 group by 3,4,5,6;

$x$||b);
end $$;

-- ตัวหารรายวัน สิทธิ์และเงื่อนไขเดียวกับ report_days
do $$ declare d text:=pg_get_functiondef('public.report_days(text,date,date,text,text,text,text,text)'::regprocedure); r text[]; begin
  foreach r slice 1 in array array[
    ['FUNCTION public.report_days(','FUNCTION public.report_dens('],
    [$a$sum(case p.target_unit when 'BAHT' then x.amount when 'UNIT' then x.den else x.num end)$a$,'sum(x.den)'],
    ['x.product_id=p.id and (p_series is null or x.series=p_series)',$b$x.product_id=case when p.den_scope='DEVICE' then 'DEVICE' else p.id end and (p.den_scope='DEVICE' or p_series is null or x.series=p_series)$b$]] loop
    if (length(d)-length(replace(d,r[1],'')))/length(r[1])<>1 then raise exception 'ไม่พบจุดแก้ report_days %',r[1]; end if; d:=replace(d,r[1],r[2]);
  end loop; execute d; end $$;
create function public.report_month_den(p_product text,p_from date,p_to date,p_group text default 'AREA',p_series text default null,p_location text default null,p_area text default null)
returns table(key text,d jsonb) language sql stable set search_path='' set statement_timeout='30s' as $$
  select x.key,jsonb_object_agg(x.sale_date,x.v) from public.report_dens(p_product=>p_product,p_from=>p_from,p_to=>p_to,p_group=>p_group,p_series=>p_series,p_location=>p_location,p_area=>p_area) x group by 1 $$;
revoke all on function public.report_dens(text,date,date,text,text,text,text,text),public.report_month_den(text,date,date,text,text,text,text) from public,anon,authenticated;
grant execute on function public.report_dens(text,date,date,text,text,text,text,text),public.report_month_den(text,date,date,text,text,text,text) to authenticated;

-- การ์ด Teams : แสดง 1:x แทน %
create function app.tm_r(v numeric) returns text language sql immutable set search_path='' as $$ select '1:'||trim(trailing '.' from trim(trailing '0' from to_char(round(v,2),'FM999990.00'))) $$;
create function app.tm_a(v numeric,ratio boolean) returns text language sql immutable set search_path='' as $$ select case when ratio then app.tm_r(v) else app.tm_p(v) end $$;
revoke all on function app.tm_r(numeric),app.tm_a(numeric,boolean) from public,anon,authenticated;
do $$ declare d text:=pg_get_functiondef('app.teams_card(text,text,date,boolean)'::regprocedure); r text[]; begin
  foreach r slice 1 in array array[
    ['isp boolean;','isp boolean; rt boolean;'],
    [$a$isp:=p.target_unit='PCT';$a$,$b$isp:=p.target_unit='PCT'; rt:=p.method='TYPE_ATTACH';$b$],
    [$a$app.tm_t('%ATR',sb),app.tm_t(app.tm_p(t.num/t.den),hg$a$,$b$app.tm_t(case when rt then 'เครื่อง : Accessory' else '%ATR' end,sb),app.tm_t(app.tm_a(t.num/t.den,rt),hg$b$],
    [$a$app.tm_n(t.num)||' / '||app.tm_n(t.den)||' เครื่อง'$a$,$b$app.tm_n(t.num)||case when rt then ' ชิ้น' else '' end||' / '||app.tm_n(t.den)||' เครื่อง'$b$],
    [$a$'เป้า '||app.tm_p(tg)||case when need>0 then ' · ขาดอีก '||app.tm_n(need) else$a$,$b$'เป้า '||app.tm_a(tg,rt)||case when rt then ' · ได้ '||app.tm_p(t.num/t.den/tg) else '' end||case when need>0 then ' · ขาดอีก '||app.tm_n(need)||case when rt then ' ชิ้น' else '' end else$b$],
    [$a$when isp then array['ทำได้/เครื่อง','%ATR']$a$,$b$when rt then array['ACC/เครื่อง','1:x'] when isp then array['ทำได้/เครื่อง','%ATR']$b$],
    [$a$app.tm_p(e.num/nullif(e.den,0))$a$,$b$app.tm_a(e.num/nullif(e.den,0),rt)$b$],
    [$a$' ('||app.tm_p(y.num/y.den)||')'$a$,$b$' ('||app.tm_a(y.num/y.den,rt)||')'$b$]] loop
    if (length(d)-length(replace(d,r[1],'')))/length(r[1])<>1 then raise exception 'ไม่พบจุดแก้ teams_card %',r[1]; end if; d:=replace(d,r[1],r[2]);
  end loop; execute d; end $$;
commit;

-- คำนวณไฟล์ที่มีอยู่แล้วทั้งหมดใหม่ เพื่อเติม Accessory
do $$ declare f record; begin for f in select distinct file_region a,file_date b from public.sales_lines loop perform app.build_file(f.a,f.b); end loop; end $$;
