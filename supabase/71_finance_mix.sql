-- รันต่อจาก 70 : Finance ตามหลัก Payment Mix (%) Units
--   ตัวหาร = เครื่องทุกเครื่องที่ไม่ใช่ Apple ไม่ว่าจ่ายแบบไหน (PRODUCT TYPE = DEVICE รวม Router) เก็บแยกเป็น DEVICE_NA ไม่กระทบตัวหารของ Care Plus / Accessory
--   ตัวตั้ง = เครื่องที่ไม่ใช่ Apple ในบิลที่มีรหัสไฟแนนซ์ แยก SG Finance+ / SS Finance+ / Other · บิลเดียวหลายรหัสเข้ากลุ่มเดียว (SG, SS, Other ตามลำดับ) จึงรวมกันเท่ากับ Financing พอดี
--   หลังรันต้องคำนวณ facts ใหม่ทุกวันของเดือนที่มีข้อมูล (app.build_file)
begin;
alter table public.products add column den_id text not null default 'DEVICE' check(den_id in('DEVICE','DEVICE_NA'));
comment on column public.products.den_id is 'ตัวหารของ Product ที่ den_scope=DEVICE : DEVICE = ทุกเครื่อง · DEVICE_NA = ทุกเครื่องที่ไม่ใช่ Apple';
alter table public.products drop constraint if exists products_den_id_reserved, add constraint products_den_id_reserved check(id<>'DEVICE_NA');
alter table public.product_pay_types add column series text;
comment on column public.product_pay_types.series is 'กลุ่มย่อยของรหัสชำระเงิน (Finance) ว่าง = Other';
update public.products set den_id='DEVICE_NA' where id='FINANCE';
insert into public.product_pay_types(product_id,pay_type) values('FINANCE','SL'),('FINANCE','TS') on conflict do nothing;
update public.product_pay_types set series=case when pay_type='SG' then 'SG' when pay_type in('LS','LE') then 'SS' else 'OTHER' end where product_id='FINANCE';
delete from public.product_series where product_id='FINANCE' and code='DEVICE';
insert into public.product_series(product_id,code,name,sort) values('FINANCE','SG','SG Finance+',1),('FINANCE','SS','SS Finance+',2),('FINANCE','OTHER','Other',3);
-- สัดส่วนของแต่ละกลุ่มย่อย (% ของตัวหารเดียวกัน) ส่งเฉพาะ % ทุกคนเห็นได้
create function public.report_split(p_product text,p_from date,p_to date,p_group text default 'AREA',p_location text default null,p_area text default null) returns table(key text,d jsonb) language sql stable security definer set search_path='' set statement_timeout='30s' as $$
  select r.key,jsonb_object_agg(s.code,round(coalesce(r.num,0)/r.den,4)) from public.product_series s join public.products p on p.id=s.product_id and p.den_id='DEVICE_NA',
    lateral app.report_full(p_product,p_from,p_to,p_group,s.code,null,p_location,p_area) r where s.product_id=p_product and s.code<>'GADGET' and r.den>0 group by 1 $$;
revoke all on function public.report_split(text,date,date,text,text,text) from public,anon; grant execute on function public.report_split(text,date,date,text,text,text) to authenticated;
do $do$ declare d text; f text; n int; a text; b text; r text[]; begin
  -- รายงานทุกตัวใช้ตัวหารตาม den_id
  foreach f in array array['app.report_full(text,date,date,text,text,text,text,text)','app.report_dens_full(text,date,date,text,text,text,text,text)','public.report_daily(text,date,date,text,text,text,text)'] loop
    d:=pg_get_functiondef(f::regprocedure);
    n:=(length(d)-length(replace(d,'product_id=''DEVICE''','')))/19+(length(d)-length(replace(d,'product_id<>''DEVICE''','')))/20+(length(d)-length(replace(d,'then ''DEVICE'' else p.id','')))/23;
    if n<>(case when f like '%dens%' then 1 when f like '%daily%' then 4 else 5 end) then raise exception '% จุดแก้ %',f,n; end if;
    execute replace(replace(replace(d,'product_id=''DEVICE''','product_id=p.den_id'),'product_id<>''DEVICE''','product_id<>p.den_id'),'then ''DEVICE'' else p.id','then p.den_id else p.id');
  end loop;
  -- DEVICE_NA ไม่ใช้ตัดสินว่าใครมียอด / อยู่สาขาไหน
  d:=pg_get_functiondef('app.staff_month(date)'::regprocedure); a:=$q$where x.staff_id<>'' and$q$; if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'staff_month'; end if; execute replace(d,a,$q$where x.staff_id<>'' and x.product_id<>'DEVICE_NA' and$q$);
  -- สร้าง facts
  d:=pg_get_functiondef('app.build_file(text,date)'::regprocedure);
  foreach r slice 1 in array array[
    [$q$  -- เครื่องที่ขายราย แบรนด์$q$,$q$  -- เครื่องที่ไม่ใช่ Apple ทั้งหมด (ตัวหารของ Finance)
  insert into public.facts(src_region,src_date,sale_date,location_code,staff_id,product_id,series,den,amount)
  select p_region,p_date,sale_date,location_code,staff_id,'DEVICE_NA','ALL',sum(q),sum(amt) from pg_temp.ev where product_type='DEVICE' and coalesce(brand,'')<>'APPLE' group by 3,4,5;

  -- เครื่องที่ขายราย แบรนด์$q$],
    [$q$coalesce(sum(e.q) filter(where e.is_dev),0) dev_q,$q$,$q$coalesce(sum(e.q) filter(where case when p.den_id='DEVICE_NA' then e.product_type='DEVICE' and coalesce(e.brand,'')<>'APPLE' else e.is_dev end),0) dev_q,
      case when p.den_id='DEVICE_NA' then coalesce((select coalesce(t.series,'OTHER') from public.sales_lines y join public.product_pay_types t on t.pay_type=y.pay_type and t.product_id=p.id where y.receipt_no=e.receipt_no order by case t.series when 'SG' then 1 when 'SS' then 2 else 3 end limit 1),'OTHER') else 'DEVICE' end grp,
      p.den_id='DEVICE_NA' and exists(select 1 from public.sales_lines d where d.receipt_no=e.receipt_no and d.product_type='DEVICE' and d.qty<>0 and d.brand='APPLE') apple,$q$],
    [$q$exists(select 1 from public.sales_lines d where d.receipt_no=e.receipt_no and d.product_type='DEVICE' and d.qty<>0
         and not exists(select 1 from public.non_device_brands n where n.brand=d.brand)) has_dev$q$,$q$exists(select 1 from public.sales_lines d where d.receipt_no=e.receipt_no and d.product_type='DEVICE' and d.qty<>0
         and case when p.den_id='DEVICE_NA' then coalesce(d.brand,'')<>'APPLE' else not exists(select 1 from public.non_device_brands n where n.brand=d.brand) end) has_dev$q$],
    [$q$group by p.id,e.receipt_no,e.is_cn)$q$,$q$group by p.id,p.den_id,e.receipt_no,e.is_cn)$q$],
    [$q$case when has_dev then 'DEVICE' else 'GADGET' end,$q$,$q$case when has_dev then grp else 'GADGET' end,$q$],
    [$q$  from rc group by 3,4,5,6,7;$q$,$q$  from rc where has_dev or not apple group by 3,4,5,6,7;$q$]] loop
    if (length(d)-length(replace(d,r[1],'')))/length(r[1])<>1 then raise exception 'build_file %',r[1]; end if; d:=replace(d,r[1],r[2]); end loop;
  execute d;
  -- batch
  d:=pg_get_functiondef('public.report_batch(jsonb)'::regprocedure); a:=$q$'report_base',$q$; if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'batch'; end if; execute replace(d,a,$q$'report_base','report_split',$q$);
  -- การ์ด Teams : บรรทัดล่างบอกสัดส่วน 3 กลุ่ม
  d:=pg_get_functiondef('app.teams_card(text,text,date,boolean)'::regprocedure); a:=$q$    case when hasold then 'MoM '$q$; if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'teams'; end if;
  execute replace(d,a,$q$    case when p.den_id='DEVICE_NA' then (select string_agg(s.name||' '||app.tm_a(coalesce((q.d->>s.code)::numeric,0),false),' · ' order by s.sort) from public.product_series s,public.report_split(p_product,m1,p_date,'ALL',null,ar) q where s.product_id=p.id and s.code<>'GADGET') end,
$q$||a);
end $do$;
commit;
