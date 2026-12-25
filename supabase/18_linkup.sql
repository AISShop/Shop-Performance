-- รันต่อจาก 17 : Product แบบนับตามแบรนด์ (Link Up) ไม่มีเป้า ติดป้าย Focus และ Top Hot Model
begin;
alter table public.products add column if not exists focus boolean not null default false;
alter table public.products drop constraint products_method_check;
alter table public.products add constraint products_method_check check(method in('PAY_ATTACH','CARE_ATTACH','SALES','ORDER_PREFIX','BRAND'));
alter table public.products add constraint products_brand_check check(method<>'BRAND' or (den_scope='MODELS' and target_unit<>'PCT'));
insert into public.products(id,name,sort,method,den_scope,target_unit,focus) values('LINKUP','Link Up',7,'BRAND','MODELS','BAHT',true);
insert into public.product_series values('LINKUP','ALL','Link Up',9);
insert into public.product_pay_types values('LINKUP','LINKUP');   -- วิธี BRAND : ช่องนี้เก็บชื่อแบรนด์

-- ยอดรายรุ่น เก็บถาวรแม้รายการดิบถูกล้างตามอายุ อ่านผ่าน report_models เท่านั้น
create table public.model_facts(
  src_region text not null, src_date date not null, sale_date date not null, location_code text not null,
  product_id text not null references public.products on update cascade on delete cascade, model text not null,
  qty numeric not null default 0, amount numeric not null default 0);
create index on public.model_facts(src_region,src_date);
create index on public.model_facts(product_id,sale_date);
alter table public.model_facts enable row level security;
revoke all on public.model_facts from public,anon,authenticated;

do $$ declare d text:=pg_get_functiondef('app.build_file(text,date)'::regprocedure); a text:='delete from public.facts where src_region=p_region and src_date=p_date;'; b text:='  -- Quick Pay : '; begin
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 or (length(d)-length(replace(d,b,'')))/length(b)<>1 then raise exception 'ไม่พบจุดแก้ build_file'; end if;
  execute replace(replace(d,a,a||E'\n  delete from public.model_facts where src_region=p_region and src_date=p_date;'),b,$x$  -- Product ที่จับด้วยแบรนด์ : Link Up (ยอดรวม และรายรุ่น)
  insert into public.facts(src_region,src_date,sale_date,location_code,staff_id,product_id,series,den,amount)
  select p_region,p_date,e.sale_date,e.location_code,e.staff_id,p.id,'ALL',sum(e.q),sum(e.amt)
  from pg_temp.ev e join public.product_pay_types t on t.pay_type=upper(e.brand) join public.products p on p.id=t.product_id and p.method='BRAND' and p.active group by 3,4,5,6;
  insert into public.model_facts(src_region,src_date,sale_date,location_code,product_id,model,qty,amount)
  select p_region,p_date,e.sale_date,e.location_code,p.id,coalesce(e.model,'-'),sum(e.q),sum(e.amt)
  from pg_temp.ev e join public.product_pay_types t on t.pay_type=upper(e.brand) join public.products p on p.id=t.product_id and p.method='BRAND' and p.active group by 3,4,5,6;

$x$||b);
end $$;

create function public.report_models(p_product text,p_from date,p_to date,p_area text default null,p_location text default null)
returns table(model text,qty numeric,amount numeric,shops int) language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
#variable_conflict use_column
begin
  if not app.can_product(p_product) then raise exception 'ไม่มีสิทธิ์ดู Product นี้' using errcode='42501'; end if;
  return query select x.model,sum(x.qty),sum(x.amount),(count(distinct x.location_code) filter(where x.qty>0))::int
  from public.model_facts x join public.branches b on b.code=x.location_code join public.products p on p.id=x.product_id and p.active
  where x.product_id=p_product and x.sale_date between p_from and p_to and b.status not in('PENDING','EXCLUDED') and b.code in(select app.my_branches())
    and (p_area is null or coalesce(b.area,'-')=p_area) and (p_location is null or b.code=p_location)
  group by 1 having sum(x.qty)<>0 or sum(x.amount)<>0 order by 3 desc,1;
end $$;
revoke all on function public.report_models(text,date,date,text,text) from public,anon,authenticated;
grant execute on function public.report_models(text,date,date,text,text) to authenticated;

-- การ์ด Teams : หน่วยเป็นชิ้น ป้าย Focus และ Top Hot Model 5 รุ่น
do $$ declare d text:=pg_get_functiondef('app.teams_card(text,text,date,boolean)'::regprocedure); r text[]; begin
  foreach r slice 1 in array array[
    [$a$then 'รายการ' else 'เครื่อง' end;$a$,$b$then 'รายการ' when p.method='BRAND' then 'ชิ้น' else 'เครื่อง' end;$b$],
    ['lack int; n int;','lack int; hot jsonb:=''[]''; n int;'],
    ['  select count(*) into lack from',$b$  if p.method='BRAND' then
    select jsonb_build_array(app.tm_t('Top Hot Model','{"weight":"Bolder","spacing":"Medium"}'),jsonb_build_object('type','Table','firstRowAsHeaders',true,'showGridLines',false,'spacing','Small','columns','[{"width":"18px"},{"width":1},{"width":"66px"},{"width":"44px"}]'::jsonb,
      'rows',jsonb_build_array(jsonb_build_object('type','TableRow','style','emphasis','cells',jsonb_build_array(app.tm_c('ที่','{"weight":"Bolder"}'),app.tm_c('รุ่น','{"weight":"Bolder"}'),app.tm_c('ยอดขาย',algn||'{"weight":"Bolder"}'),app.tm_c('จำนวน',algn||'{"weight":"Bolder"}'))))
        ||jsonb_agg(jsonb_build_object('type','TableRow','cells',jsonb_build_array(app.tm_c(h.i::text),app.tm_c(regexp_replace(h.model,'^(CASE|FILM|BOXSET|WIRELESS)(?=[A-Z])','\1 '),'{"weight":"Bolder"}'),app.tm_c(app.tm_n(h.amount),algn||'{"weight":"Bolder"}'),app.tm_c(app.tm_n(h.qty),algn))) order by h.i))) into hot
    from (select q.*,row_number() over(order by q.amount desc,q.model) i from public.report_models(p_product,m1,p_date,ar) q where q.qty>0 order by i limit 5) h;
    if hot->1->'rows'->1 is null then hot:='[]'; end if;
  end if;
  select count(*) into lack from$b$],
    [$a$extract(year from p_date)::int,sm)$a$,$b$extract(year from p_date)::int||case when p.focus then ' · Focus' else '' end,sm)$b$],
    [$a$'rows',rowsj),$a$,$b$'rows',rowsj))||hot||jsonb_build_array($b$]] loop
    if (length(d)-length(replace(d,r[1],'')))/length(r[1])<>1 then raise exception 'ไม่พบจุดแก้ teams_card %',r[1]; end if; d:=replace(d,r[1],r[2]);
  end loop; execute d; end $$;
commit;

-- คำนวณไฟล์ที่มีอยู่แล้วทั้งหมดใหม่ เพื่อเติม Link Up
do $$ declare f record; begin for f in select distinct file_region a,file_date b from public.sales_lines loop perform app.build_file(f.a,f.b); end loop; end $$;
