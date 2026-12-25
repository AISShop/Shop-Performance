-- AIS Shop Performance : ตาราง สิทธิ์ และสูตรคำนวณ
-- รันใน Supabase SQL Editor ครั้งเดียว บนโปรเจกต์ใหม่ที่ว่างเท่านั้น
begin;
create schema app;                      -- ไม่เปิดให้เรียกจากภายนอก
revoke all on schema app from public;

-- ---------- ตั้งค่า (Admin แก้เองได้) ----------
create table public.settings(key text primary key, value text not null, note text);
insert into public.settings values
 ('import_from','2026-12-01','ไม่รับไฟล์ก่อนวันนี้'),
 ('raw_months','3','เก็บรายการละเอียดกี่เดือน (สรุปรายวันเก็บถาวร)');

create table public.branches(
  code text primary key, name text not null, area text,
  file_region text,          -- ภาคตามชื่อไฟล์ เช่น ROS (ระบบเติมเองตอนนำเข้า)
  region_code text,          -- LOCATION REGION ในไฟล์ เช่น SU, SL
  segment text,
  status text not null default 'ACTIVE' check(status in('ACTIVE','PENDING','CLOSED')),
  created_at timestamptz not null default now());

create table public.products(
  id text primary key, name text not null, sort int not null default 100,
  method text not null check(method in('PAY_ATTACH','CARE_ATTACH','SALES')),
  den_scope text not null default 'MODELS' check(den_scope in('MODELS','DEVICE')),
  target_unit text not null default 'PCT' check(target_unit in('PCT','BAHT','UNIT')),
  active boolean not null default true,
  check(id ~ '^[A-Z0-9_]{2,20}$' and id<>'DEVICE'),
  check(method<>'CARE_ATTACH' or den_scope='DEVICE'), check(method<>'SALES' or den_scope='MODELS'));
comment on table public.products is 'PAY_ATTACH = นับจากรหัสชำระเงิน (Trade-in, Finance) / CARE_ATTACH = Care Plus / SALES = ยอดขายเทียบเป้า';
create table public.product_series(
  product_id text references public.products on update cascade on delete cascade,
  code text, name text not null, sort int not null default 100, primary key(product_id,code));
create table public.product_models(
  product_id text not null, series text not null, model text not null, brand text, active boolean not null default true,
  primary key(product_id,model),
  foreign key(product_id,series) references public.product_series on update cascade on delete cascade);
create table public.product_pay_types(
  product_id text references public.products on update cascade on delete cascade, pay_type text, primary key(product_id,pay_type));
create table public.non_device_brands(brand text primary key);

create table public.targets(
  id bigint generated always as identity primary key,
  month date check(month is null or extract(day from month)=1),    -- ว่าง = ใช้ทุกเดือน
  product_id text not null references public.products on update cascade on delete cascade,
  series text not null default 'ALL',
  scope_type text not null default 'ALL' check(scope_type in('ALL','REGION','AREA','BRANCH','STAFF')),
  scope_code text not null default '',
  value numeric not null check(value>=0),                          -- 20% = 0.20 / บาท = จำนวนเต็ม
  unique nulls not distinct(month,product_id,series,scope_type,scope_code));

create table public.app_users(
  email text primary key check(email=lower(email)), full_name text,
  role text not null default 'VIEWER' check(role in('ADMIN','VIEWER')),
  products text[],                                                 -- ว่าง = ทุก Product
  see_person boolean not null default true, can_export boolean not null default true,
  active boolean not null default true, created_at timestamptz not null default now());
create table public.user_scopes(
  email text references public.app_users on update cascade on delete cascade,
  scope_type text not null check(scope_type in('ALL','REGION','AREA','BRANCH')), scope_code text not null default '',
  primary key(email,scope_type,scope_code));

-- ---------- ข้อมูลจากไฟล์ (ไม่มีข้อมูลลูกค้า) ----------
create table public.staff(id text primary key, emp_code text, name text, last_branch text, last_seen date);
create table public.sales_lines(
  file_region text not null, file_date date not null, line_no int not null,
  location_code text not null, region_code text, sale_type text, receipt_date date, receipt_no text, doc_type text,
  cn_date date, status text, product_type text, brand text, model text, serial_no text,
  qty numeric not null default 0, amount numeric not null default 0, pay_type text, paid numeric not null default 0, staff_id text,
  primary key(file_region,file_date,line_no));
create index on public.sales_lines(receipt_no);
create index on public.sales_lines(serial_no) where serial_no is not null;
create table public.care_orders(
  order_num text primary key, order_date date not null, location_code text not null, staff_id text, imei text,
  brand text, model text, duration text, price numeric, promotion text, deleted boolean not null default false,
  excluded_reason text);
create index on public.care_orders(order_date);
create index on public.care_orders(imei);
create table public.facts(                                          -- สรุปรายวัน เก็บถาวร
  src_region text not null, src_date date not null, sale_date date not null,
  location_code text not null, staff_id text not null, product_id text not null, series text not null,
  den numeric not null default 0, num numeric not null default 0, amount numeric not null default 0, paid numeric not null default 0);
create index on public.facts(src_region,src_date);
create index on public.facts(product_id,sale_date);
create table public.import_log(
  id uuid primary key default gen_random_uuid(), kind text not null check(kind in('DAILY','CARE')),
  file_region text, file_date date, file_name text, md5 text, source text,
  row_count int not null default 0, status text not null default 'LOADING' check(status in('LOADING','OK','REJECTED')),
  message text, started_at timestamptz not null default now(), finished_at timestamptz);
create index on public.import_log(md5);
create table app.stage(batch uuid not null, n bigint generated always as identity, r jsonb not null);
create index on app.stage(batch);
create table app.tokens(hash bytea primary key, note text, active boolean not null default true, created_at timestamptz not null default now());

-- ---------- สิทธิ์ ----------
create function app.me() returns public.app_users language sql stable security definer set search_path='' as $$
  select u from public.app_users u join auth.users a on lower(a.email)=u.email
  where a.id=(select auth.uid()) and a.email_confirmed_at is not null and u.active $$;
create function app.is_admin() returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select (app.me()).role='ADMIN'),false) $$;
create function app.my_branches() returns setof text language sql stable security definer set search_path='' as $$
  select b.code from public.branches b, app.me() m
  where m.email is not null and (m.role='ADMIN' or exists(select 1 from public.user_scopes s where s.email=m.email and (
     s.scope_type='ALL' or (s.scope_type='REGION' and s.scope_code in(b.file_region,b.region_code))
     or (s.scope_type='AREA' and s.scope_code=b.area) or (s.scope_type='BRANCH' and s.scope_code=b.code)))) $$;
create function app.can_product(p text) returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select m.role='ADMIN' or m.products is null or p=any(m.products) from app.me() m where m.email is not null),false) $$;
create function app.check_import(p_token text) returns text language plpgsql stable security definer set search_path='' as $$
begin
  if p_token is not null and exists(select 1 from app.tokens where active and hash=sha256(convert_to(p_token,'UTF8'))) then return 'AUTO'; end if;
  if app.is_admin() then return 'ADMIN'; end if;
  raise exception 'ไม่มีสิทธิ์นำเข้าข้อมูล' using errcode='42501';
end $$;
create function app.new_import_token(p_note text default 'Apps Script') returns text language plpgsql set search_path='' as $$
declare t text:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
begin
  update app.tokens set active=false where note=p_note;
  insert into app.tokens(hash,note) values(sha256(convert_to(t,'UTF8')),p_note); return t;
end $$;

-- ---------- สูตรคำนวณ : ไฟล์ Daily หนึ่งไฟล์ ----------
create function app.build_file(p_region text,p_date date) returns void language plpgsql set search_path='' as $$
declare v_from date:=(select value::date from public.settings where key='import_from');
begin
  if not exists(select 1 from public.sales_lines where file_region=p_region and file_date=p_date) then return; end if;
  delete from public.facts where src_region=p_region and src_date=p_date;
  drop table if exists pg_temp.ev;
  create temp table ev on commit drop as
  select * from (
   select l.receipt_no, l.location_code, coalesce(l.staff_id,'') staff_id, l.product_type, l.brand, l.model,
     (l.status='Credit Note') is_cn,
     case when l.status='Credit Note' then -abs(l.qty) else l.qty end q,
     case when l.status='Credit Note' then -abs(l.amount) else l.amount end amt,
     (l.product_type='DEVICE' and not exists(select 1 from public.non_device_brands n where n.brand=l.brand)) is_dev,
     case when l.status='Used Reserve' then l.file_date
          when l.status='Credit Note' then coalesce(
             (select max(u.file_date) from public.sales_lines u where u.receipt_no=l.receipt_no and u.status='Used Reserve' and u.file_date<=l.file_date),l.receipt_date)
          else l.receipt_date end sale_date
   from public.sales_lines l
   where l.file_region=p_region and l.file_date=p_date and l.qty<>0 and (
     l.status in('New Receipt','Goods Replace','Used Reserve')
     -- ยกเลิกข้ามวัน : หักเฉพาะใบเสร็จขาย ไม่หักใบจอง และไม่หักออนไลน์ที่ยังไม่เคยรับสินค้า
     or (l.status='Credit Note' and l.doc_type like 'Receipt%' and l.qty<0
         -- ออกและยกเลิกวันเดียวกันโดยไม่มีใบ New Receipt ในไฟล์ = ไม่เคยถูกนับ จึงไม่ต้องหัก
         and (l.receipt_date<l.file_date or exists(select 1 from public.sales_lines o where o.receipt_no=l.receipt_no and o.model=l.model and o.status in('New Receipt','Goods Replace') and o.qty>0))
         and not (
         exists(select 1 from public.sales_lines w where w.receipt_no=l.receipt_no and w.status='Waiting Delivery Order')
         and not exists(select 1 from public.sales_lines u where u.receipt_no=l.receipt_no and u.status='Used Reserve' and u.file_date<=l.file_date))))
  ) x where sale_date>=v_from;

  -- ฐานเครื่องที่ขายทั้งหมด (ตัวหารของ Care Plus และ Finance)
  insert into public.facts(src_region,src_date,sale_date,location_code,staff_id,product_id,series,den,amount)
  select p_region,p_date,sale_date,location_code,staff_id,'DEVICE','ALL',sum(q),sum(amt) from pg_temp.ev where is_dev group by 3,4,5;

  -- Product ที่จับด้วยรายชื่อรุ่น : Trade-in, Tablet, Smart Watch และตัวใหม่
  insert into public.facts(src_region,src_date,sale_date,location_code,staff_id,product_id,series,den,num,amount)
  select p_region,p_date,e.sale_date,e.location_code,e.staff_id,p.id,m.series,sum(e.q),
    sum(case when p.method='PAY_ATTACH' and exists(select 1 from public.sales_lines y join public.product_pay_types t on t.pay_type=y.pay_type and t.product_id=p.id where y.receipt_no=e.receipt_no) then e.q else 0 end),
    sum(e.amt)
  from pg_temp.ev e join public.product_models m on m.model=e.model and m.active join public.products p on p.id=m.product_id and p.active and p.den_scope='MODELS'
  group by 3,4,5,6,7;

  -- Finance : ใบที่มีเครื่อง = DEVICE (นับเครื่อง) / ใบที่ไม่มีเครื่อง = GADGET (นับใบ)
  insert into public.facts(src_region,src_date,sale_date,location_code,staff_id,product_id,series,num,paid)
  with rc as (
    select p.id pid,e.receipt_no,e.is_cn,max(e.sale_date) sale_date,min(e.location_code) loc,min(e.staff_id) sid,
      coalesce(sum(e.q) filter(where e.is_dev),0) dev_q,
      exists(select 1 from public.sales_lines d where d.receipt_no=e.receipt_no and d.product_type='DEVICE' and d.qty<>0
         and not exists(select 1 from public.non_device_brands n where n.brand=d.brand)) has_dev
    from pg_temp.ev e join public.products p on p.method='PAY_ATTACH' and p.den_scope='DEVICE' and p.active
    where exists(select 1 from public.sales_lines y join public.product_pay_types t on t.pay_type=y.pay_type and t.product_id=p.id where y.receipt_no=e.receipt_no)
    group by p.id,e.receipt_no,e.is_cn)
  select p_region,p_date,sale_date,loc,sid,pid,case when has_dev then 'DEVICE' else 'GADGET' end,
    sum(case when has_dev then dev_q when not is_cn then 1
        when (select sum(case when s.status='Credit Note' then -abs(s.qty) else s.qty end) from public.sales_lines s where s.receipt_no=rc.receipt_no and s.status in('New Receipt','Goods Replace','Used Reserve','Credit Note'))<=0 then -1 else 0 end),
    sum(coalesce(case when is_cn
      then (select sum(y.paid) from public.sales_lines y join public.product_pay_types t on t.pay_type=y.pay_type and t.product_id=pid where y.receipt_no=rc.receipt_no and y.file_region=p_region and y.file_date=p_date and y.paid<0)
      else (select sum(y.paid) from public.sales_lines y join public.product_pay_types t on t.pay_type=y.pay_type and t.product_id=pid where y.receipt_no=rc.receipt_no and y.paid>0) end,0))
  from rc group by 3,4,5,6,7;
end $$;

-- ---------- สูตรคำนวณ : Care Plus หนึ่งเดือน ----------
create function app.build_care(p_month date) returns void language plpgsql set search_path='' as $$
declare m1 date:=date_trunc('month',p_month)::date; m2 date:=(date_trunc('month',p_month)+interval '1 month')::date;
begin
  if not exists(select 1 from public.care_orders where order_date>=m1 and order_date<m2) then return; end if;
  -- เครื่องถูกยกเลิกและไม่ถูกขายใหม่ = หัก order (หลักเดียวกับ Device)
  update public.care_orders c set excluded_reason=x.why from (
    select o.order_num, case when o.deleted then 'ยกเลิก Care Plus' when exists(
      select 1 from public.sales_lines k where k.serial_no=o.imei and k.product_type='DEVICE' and k.file_date>=o.order_date
       and ((k.status='Credit Note' and k.doc_type like 'Receipt%') or k.status in('Cancel Receipt','Cancel Receipt ABB'))
       and not exists(select 1 from public.sales_lines s where s.serial_no=o.imei and s.status in('New Receipt','Goods Replace','Used Reserve') and s.qty>0
          and s.receipt_no<>k.receipt_no and s.file_date>=k.file_date
          and not exists(select 1 from public.sales_lines z where z.receipt_no=s.receipt_no and z.serial_no=s.serial_no and z.status='Credit Note' and z.qty<0))
      ) then 'เครื่องถูกยกเลิก' end why
    from public.care_orders o where o.order_date>=m1 and o.order_date<m2) x
  where c.order_num=x.order_num and c.excluded_reason is distinct from x.why
    -- รายการเดิมที่หักแล้ว คงไว้เมื่อรายการขายต้นทางถูกล้างตามอายุ
    and not (x.why is null and c.excluded_reason='เครื่องถูกยกเลิก' and not exists(select 1 from public.sales_lines s where s.serial_no=c.imei));
  delete from public.facts where src_region='CARE' and src_date=m1;
  insert into public.facts(src_region,src_date,sale_date,location_code,staff_id,product_id,series,num,amount)
  select 'CARE',m1,c.order_date,c.location_code,coalesce(c.staff_id,''),p.id,'ALL',count(*),sum(coalesce(c.price,0))
  from public.care_orders c join public.products p on p.method='CARE_ATTACH' and p.active
  where c.order_date>=m1 and c.order_date<m2 and c.excluded_reason is null group by 3,4,5,6;
end $$;

-- ---------- นำเข้าไฟล์ ----------
create function public.import_seen(p_md5 text[],p_token text default null) returns text[] language plpgsql stable security definer set search_path='' as $$
begin perform app.check_import(p_token);
  return array(select distinct md5 from public.import_log where md5=any(p_md5) and status<>'LOADING'); end $$;

create function public.import_begin(p_kind text,p_region text,p_date date,p_file text,p_md5 text,p_token text default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare v uuid; who text:=app.check_import(p_token);
begin
  if p_kind='DAILY' and (p_region is null or p_region !~ '^[A-Z]{2,8}$' or p_region='CARE' or p_date is null) then raise exception 'ชื่อไฟล์ไม่ถูกต้อง ต้องเป็น TDMDailySales_YYYYMMDD_ภาค'; end if;
  delete from app.stage where batch in(select id from public.import_log where status='LOADING' and started_at<now()-interval '1 day');
  delete from public.import_log where status='LOADING' and started_at<now()-interval '1 day';
  insert into public.import_log(kind,file_region,file_date,file_name,md5,source) values(p_kind,p_region,p_date,left(p_file,200),p_md5,who) returning id into v;
  return v;
end $$;

create function public.import_rows(p_batch uuid,p_rows jsonb,p_token text default null) returns int
language plpgsql security definer set search_path='' set statement_timeout='60s' as $$
declare n int;
begin perform app.check_import(p_token);
  if not exists(select 1 from public.import_log where id=p_batch and status='LOADING') then raise exception 'ไม่พบรอบนำเข้า'; end if;
  insert into app.stage(batch,r) select p_batch,e from jsonb_array_elements(p_rows) with ordinality t(e,o) order by o;
  get diagnostics n=row_count; return n; end $$;

create function public.import_commit(p_batch uuid,p_expected int,p_token text default null) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='120s' as $$
#variable_conflict use_column
declare g public.import_log; n int; msg text; m date; f record; v_from date; mx date; old_n int; new_b int:=0;
begin
  perform app.check_import(p_token);
  perform pg_advisory_xact_lock(726100);
  select * into g from public.import_log where id=p_batch and status='LOADING';
  if g.id is null then raise exception 'ไม่พบรอบนำเข้า'; end if;
  select count(*) into n from app.stage where batch=p_batch;
  v_from:=(select value::date from public.settings where key='import_from');
  if n=0 then msg:='ไฟล์ว่าง ไม่แทนที่ข้อมูลเดิม';
  elsif n<>p_expected then msg:=format('รับข้อมูลไม่ครบ %s จาก %s แถว',n,p_expected);
  elsif g.kind='DAILY' and g.file_date<v_from then msg:='ไฟล์ก่อนวันเริ่มระบบ '||v_from;
  elsif g.kind='DAILY' and (select count(*) filter(where (r->>1)::date=g.file_date)<count(*)*0.8 from app.stage where batch=p_batch) then msg:='วันที่ในไฟล์ไม่ตรงกับชื่อไฟล์';
  end if;
  if msg is null and g.kind='CARE' then
    select max((r->>1)::date) into mx from app.stage where batch=p_batch;
    m:=date_trunc('month',mx)::date;
    select count(*) into old_n from public.care_orders where order_date>=m and order_date<m+interval '1 month';
    if mx<v_from then msg:='ไฟล์ก่อนวันเริ่มระบบ '||v_from;
    elsif exists(select 1 from public.care_orders where order_date>mx and order_date<m+interval '1 month') then msg:='มีไฟล์ Care Plus ที่ใหม่กว่าแล้ว';
    elsif n<old_n*0.9 then msg:=format('ไฟล์มี %s รายการ น้อยกว่าเดิม %s มาก ไม่แทนที่ กรุณาตรวจไฟล์',n,old_n); end if;
  end if;
  if msg is not null then
    delete from app.stage where batch=p_batch;
    -- รับไม่ครบ : ล้าง md5 เพื่อให้ลองส่งใหม่ได้
    update public.import_log set status='REJECTED',message=msg,row_count=n,finished_at=now(),md5=case when msg like 'รับข้อมูลไม่ครบ%' then null else md5 end where id=p_batch;
    return jsonb_build_object('status','REJECTED','message',msg);
  end if;

  if g.kind='DAILY' then
    create temp table touched on commit drop as select distinct serial_no s from public.sales_lines where file_region=g.file_region and file_date=g.file_date and serial_no is not null;
    create temp table touched_r on commit drop as select distinct receipt_no r from public.sales_lines where file_region=g.file_region and file_date=g.file_date;
    delete from public.sales_lines where file_region=g.file_region and file_date=g.file_date;
    insert into public.sales_lines(file_region,file_date,line_no,location_code,region_code,sale_type,receipt_date,receipt_no,doc_type,cn_date,status,product_type,brand,model,serial_no,qty,amount,pay_type,paid,staff_id)
    select g.file_region,g.file_date,row_number() over(order by s.n),r->>0,r->>2,r->>3,(r->>4)::date,r->>5,r->>6,(r->>7)::date,r->>8,r->>9,r->>10,r->>11,r->>12,
      coalesce((r->>13)::numeric,0),coalesce((r->>14)::numeric,0),r->>15,coalesce((r->>16)::numeric,0),lower(r->>19)
    from app.stage s where batch=p_batch;
    insert into public.staff(id,emp_code,name,last_branch,last_seen)
      select distinct on(lower(r->>19)) lower(r->>19),r->>17,r->>18,r->>0,g.file_date from app.stage where batch=p_batch and r->>19 is not null order by lower(r->>19),n desc
      on conflict(id) do update set emp_code=coalesce(excluded.emp_code,staff.emp_code),name=coalesce(excluded.name,staff.name),last_branch=excluded.last_branch,last_seen=excluded.last_seen
      where staff.last_seen is null or staff.last_seen<=excluded.last_seen;
    -- สาขาใหม่รอ Admin ยืนยันก่อนขึ้นรายงาน
    insert into public.branches(code,name,file_region,region_code,status)
      select l.location_code,'สาขาใหม่ '||l.location_code,g.file_region,mode() within group(order by l.region_code),'PENDING' from public.sales_lines l where file_region=g.file_region and file_date=g.file_date group by 1 on conflict do nothing;
    get diagnostics new_b=row_count;
    update public.branches b set file_region=g.file_region where file_region is distinct from g.file_region and code in(select location_code from public.sales_lines where file_region=g.file_region and file_date=g.file_date);
    insert into touched select distinct serial_no from public.sales_lines where file_region=g.file_region and file_date=g.file_date and serial_no is not null;
    insert into touched_r select distinct receipt_no from public.sales_lines where file_region=g.file_region and file_date=g.file_date;
    perform app.build_file(g.file_region,g.file_date);
    -- ไฟล์อื่นที่อ้างใบเสร็จเดียวกัน (รับสินค้า / ยกเลิก) คำนวณใหม่
    for f in select distinct l.file_region a,l.file_date b from public.sales_lines l where l.status in('Used Reserve','Credit Note') and l.receipt_no in(select r from touched_r) and (l.file_region,l.file_date)<>(g.file_region,g.file_date)
      loop perform app.build_file(f.a,f.b); end loop;
    for f in select distinct date_trunc('month',c.order_date)::date a from public.care_orders c where c.imei in(select s from touched)
      loop perform app.build_care(f.a); end loop;
  else
    delete from public.care_orders where order_date>=m and order_date<m+interval '1 month';
    insert into public.care_orders(order_num,order_date,location_code,staff_id,imei,brand,model,duration,price,promotion,deleted)
      select distinct on(r->>0) r->>0,(r->>1)::date,r->>2,lower(r->>4),r->>5,r->>6,r->>7,r->>8,(r->>9)::numeric,r->>10,(r->>11) is not null
      from app.stage where batch=p_batch and (r->>1)::date>=m order by r->>0,n desc
      on conflict(order_num) do nothing;
    insert into public.branches(code,name,region_code,status)
      select r->>2,'สาขาใหม่ '||(r->>2),max(r->>3),'PENDING' from app.stage where batch=p_batch group by r->>2 on conflict do nothing;
    get diagnostics new_b=row_count;
    perform app.build_care(m);
    update public.import_log set file_date=mx where id=p_batch;
  end if;
  delete from app.stage where batch=p_batch;
  -- ล้างรายการละเอียดที่เกินอายุ (สรุปรายวันยังอยู่)
  delete from public.sales_lines where file_date<(date_trunc('month',now())-make_interval(months=>(select value::int from public.settings where key='raw_months')))::date;
  update public.import_log set status='OK',row_count=n,finished_at=now(),message=case when new_b>0 then format('พบสาขาใหม่ %s แห่ง รอยืนยัน',new_b) end where id=p_batch;
  return jsonb_build_object('status','OK','rows',n,'new_branches',new_b);
end $$;

-- คำนวณใหม่หลังแก้รุ่น / เพิ่ม Product (เฉพาะช่วงที่ยังมีรายการละเอียด)
create function public.rebuild(p_from date,p_to date) returns int language plpgsql security definer set search_path='' set statement_timeout='120s' as $$
declare f record; n int:=0;
begin
  if not app.is_admin() then raise exception 'เฉพาะ Admin' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(726100);
  for f in select distinct file_region a,file_date b from public.sales_lines where file_date between p_from and p_to loop perform app.build_file(f.a,f.b); n:=n+1; end loop;
  for f in select distinct date_trunc('month',order_date)::date a from public.care_orders where order_date between p_from and p_to loop perform app.build_care(f.a); end loop;
  return n;
end $$;

-- ---------- รายงาน ----------
create function public.my_access() returns jsonb language sql stable security definer set search_path='' as $$
  select case when m.email is null then null else jsonb_build_object('email',m.email,'name',m.full_name,'role',m.role,'products',m.products,'see_person',m.see_person,'can_export',m.can_export) end from app.me() m $$;

create function app.target_for(p_product text,p_series text,p_month date,p_branch text) returns numeric language sql stable set search_path='' as $$
  select t.value from public.targets t join public.branches b on b.code=p_branch
  where t.product_id=p_product and t.series=p_series and (t.month=p_month or t.month is null) and (
    (t.scope_type='BRANCH' and t.scope_code=b.code) or (t.scope_type='AREA' and t.scope_code=b.area)
    or (t.scope_type='REGION' and t.scope_code in(b.file_region,b.region_code)) or t.scope_type='ALL')
  order by array_position(array['BRANCH','AREA','REGION','ALL'],t.scope_type),t.month nulls last limit 1 $$;

-- p_group : ALL / REGION / BRANCH / STAFF
create function public.report(p_product text,p_from date,p_to date,p_group text default 'REGION',p_series text default null,
  p_region text default null,p_location text default null)
returns table(key text,label text,region text,location_code text,den numeric,num numeric,amount numeric,paid numeric,pct numeric,target numeric,target_unit text)
language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
#variable_conflict use_column
declare p public.products; v_all boolean;
begin
  if not app.can_product(p_product) then raise exception 'ไม่มีสิทธิ์ดู Product นี้' using errcode='42501'; end if;
  if p_group not in('ALL','REGION','BRANCH','STAFF') then raise exception 'p_group ไม่ถูกต้อง'; end if;
  if p_group='STAFF' and not coalesce((app.me()).see_person,false) then raise exception 'ไม่มีสิทธิ์ดูรายบุคคล' using errcode='42501'; end if;
  select * into p from public.products where id=p_product and active;
  return query
  with br as (select b.* from public.branches b where b.status<>'PENDING' and b.code in(select app.my_branches())
      and (p_region is null or p_region in(b.file_region,b.region_code)) and (p_location is null or b.code=p_location)),
  f as (select x.*,b.name bname,coalesce(b.file_region,b.region_code) reg,
      case p_group when 'ALL' then 'ALL' when 'REGION' then coalesce(b.file_region,b.region_code) when 'BRANCH' then b.code else x.staff_id||'@'||b.code end k
    from public.facts x join br b on b.code=x.location_code
    where x.sale_date between p_from and p_to and ((x.product_id=p.id and (p_series is null or x.series=p_series)) or (p.den_scope='DEVICE' and x.product_id='DEVICE'))),
  a as (select k,min(reg) reg,min(location_code) loc,min(bname) bname,min(staff_id) sid,
      sum(case when p.den_scope='DEVICE' and product_id<>'DEVICE' then 0 else den end) den,
      sum(case when product_id='DEVICE' then 0 else num end) num,
      sum(case when product_id='DEVICE' then 0 else amount end) amount,sum(paid) paid from f group by k),
  -- เป้า % : ถ้ามีเป้ารวมใช้เป้ารวม ถ้าไม่มีถ่วงตามจำนวนที่ขายของแต่ละซีรีส์
  w as (select k,sum(den) d,location_code lc,date_trunc('month',sale_date)::date mo,case when p.den_scope='DEVICE' then coalesce(p_series,'ALL') else series end s
      from f where p.target_unit='PCT' and (p.den_scope='MODELS' or product_id='DEVICE') group by k,3,4,5),
  tp as (select k,sum(d*t)/nullif(sum(d) filter(where t is not null),0) t from
      (select w.*,coalesce(case when p_series is null then app.target_for(p.id,'ALL',mo,lc) end,app.target_for(p.id,s,mo,lc)) t from w) q group by k),
  -- เป้าบาท / เครื่อง : รวมเป้ารายสาขาของทุกเดือนในช่วง
  tb as (select case p_group when 'ALL' then 'ALL' when 'REGION' then coalesce(b.file_region,b.region_code) else b.code end k,sum(t.value) t
      from br b join public.targets t on t.product_id=p.id and t.scope_type='BRANCH' and t.scope_code=b.code and t.series=coalesce(p_series,'ALL')
        and t.month between date_trunc('month',p_from)::date and p_to
      where p.target_unit<>'PCT' and p_group<>'STAFF' group by 1),
  ts as (select t.scope_code sid,sum(t.value) t from public.targets t where p_group='STAFF' and t.product_id=p.id and t.scope_type='STAFF' and t.series=coalesce(p_series,'ALL')
        and (t.month between date_trunc('month',p_from)::date and p_to or (t.month is null and p.target_unit='PCT')) group by 1),
  z as (select a.*,coalesce(ts.t,tp.t,tb.t) tg from a left join tp using(k) left join tb using(k) left join ts on p_group='STAFF' and ts.sid=a.sid)
  select z.k,case p_group when 'ALL' then 'รวม' when 'REGION' then z.k when 'BRANCH' then z.bname else coalesce(s.name,nullif(z.sid,''),'ไม่ระบุ') end,
    case when p_group<>'ALL' then z.reg end,case when p_group in('BRANCH','STAFF') then z.loc end,z.den,z.num,z.amount,z.paid,
    case when p.target_unit='BAHT' then z.amount/nullif(z.tg,0) when p.target_unit='UNIT' then z.den/nullif(z.tg,0) else z.num/nullif(z.den,0) end,z.tg,p.target_unit
  from z left join public.staff s on s.id=z.sid order by z.k;
end $$;

create function public.report_daily(p_product text,p_from date,p_to date,p_series text default null,p_region text default null,p_location text default null,p_staff text default null)
returns table(sale_date date,den numeric,num numeric,amount numeric,paid numeric) language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
#variable_conflict use_column
declare p public.products;
begin
  if not app.can_product(p_product) then raise exception 'ไม่มีสิทธิ์ดู Product นี้' using errcode='42501'; end if;
  if p_staff is not null and not coalesce((app.me()).see_person,false) then raise exception 'ไม่มีสิทธิ์ดูรายบุคคล' using errcode='42501'; end if;
  select * into p from public.products where id=p_product and active;
  return query select x.sale_date,sum(case when p.den_scope='DEVICE' and x.product_id<>'DEVICE' then 0 else x.den end),
    sum(case when x.product_id='DEVICE' then 0 else x.num end),sum(case when x.product_id='DEVICE' then 0 else x.amount end),sum(x.paid)
  from public.facts x join public.branches b on b.code=x.location_code
  where x.sale_date between p_from and p_to and b.status<>'PENDING' and b.code in(select app.my_branches())
    and (p_region is null or p_region in(b.file_region,b.region_code)) and (p_location is null or b.code=p_location) and (p_staff is null or x.staff_id=p_staff)
    and ((x.product_id=p.id and (p_series is null or x.series=p_series)) or (p.den_scope='DEVICE' and x.product_id='DEVICE'))
  group by 1 order by 1;
end $$;

-- ภาคไหน วันไหน ยังไม่มีไฟล์
create function public.missing_files(p_from date,p_to date) returns table(file_region text,file_date date) language plpgsql stable security definer set search_path='' as $$
#variable_conflict use_column
begin if not app.is_admin() then raise exception 'เฉพาะ Admin' using errcode='42501'; end if;
  return query select r.x,d::date from (select distinct file_region x from public.import_log where kind='DAILY' and status='OK') r,
   generate_series(greatest(p_from,(select value::date from public.settings where key='import_from')),least(p_to,((now() at time zone 'Asia/Bangkok')::date-1)),interval '1 day') d
   where not exists(select 1 from public.import_log l where l.kind='DAILY' and l.status='OK' and l.file_region=r.x and l.file_date=d::date) order by 2,1; end $$;

-- รุ่นที่ขายแล้วแต่ยังไม่อยู่ใน Product ใด : ใช้หารุ่นใหม่ที่ต้องเพิ่ม
create function public.unmapped_models(p_from date,p_to date) returns table(model text,brand text,product_type text,units numeric) language plpgsql stable security definer set search_path='' as $$
#variable_conflict use_column
begin if not app.is_admin() then raise exception 'เฉพาะ Admin' using errcode='42501'; end if;
  return query select l.model,max(l.brand),l.product_type,sum(l.qty) from public.sales_lines l
   where l.file_date between p_from and p_to and l.product_type in('DEVICE','IOT','GADGET/IOT') and l.status in('New Receipt','Used Reserve','Goods Replace')
     and not exists(select 1 from public.product_models m where m.model=l.model) group by l.model,l.product_type order by 4 desc; end $$;

-- ---------- เปิดใช้ RLS และกำหนดสิทธิ์ ----------
do $$ declare t text; begin
  foreach t in array array['settings','branches','products','product_series','product_models','product_pay_types','non_device_brands','targets','app_users','user_scopes','staff','sales_lines','care_orders','facts','import_log'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from anon,authenticated',t);
    execute format('create policy admin_read on public.%I for select to authenticated using((select app.is_admin()))',t);
    execute format('grant select on public.%I to authenticated',t);
  end loop;
  foreach t in array array['settings','branches','products','product_series','product_models','product_pay_types','non_device_brands','targets','app_users','user_scopes'] loop
    execute format('create policy admin_insert on public.%I for insert to authenticated with check((select app.is_admin()))',t);
    execute format('create policy admin_update on public.%I for update to authenticated using((select app.is_admin())) with check((select app.is_admin()))',t);
    execute format('create policy admin_delete on public.%I for delete to authenticated using((select app.is_admin()))',t);
    execute format('grant insert,update,delete on public.%I to authenticated',t);
  end loop;
end $$;
create policy viewer_read on public.branches for select to authenticated using(status<>'PENDING' and code in(select app.my_branches()));
create policy viewer_read on public.products for select to authenticated using(app.can_product(id));
create policy viewer_read on public.product_series for select to authenticated using(app.can_product(product_id));
alter table app.stage enable row level security; alter table app.tokens enable row level security;

revoke all on all functions in schema app from public,anon,authenticated;
grant usage on schema app to authenticated;
grant execute on function app.is_admin(),app.my_branches(),app.can_product(text) to authenticated;
revoke all on all functions in schema public from public,anon,authenticated;
grant execute on function public.import_seen(text[],text),public.import_begin(text,text,date,text,text,text),public.import_rows(uuid,jsonb,text),public.import_commit(uuid,int,text) to anon,authenticated;
grant execute on function public.rebuild(date,date),public.my_access(),public.report(text,date,date,text,text,text,text),public.report_daily(text,date,date,text,text,text,text),public.missing_files(date,date),public.unmapped_models(date,date) to authenticated;

-- กันล็อกตัวเองออก : ต้องมี Admin ที่ใช้งานได้อย่างน้อย 1 คน
create function app.keep_admin() returns trigger language plpgsql security definer set search_path='' as $$
begin if not exists(select 1 from public.app_users where role='ADMIN' and active) then raise exception 'ต้องมี Admin อย่างน้อย 1 คน'; end if; return null; end $$;
create trigger keep_admin after update or delete on public.app_users for each statement execute function app.keep_admin();
commit;
