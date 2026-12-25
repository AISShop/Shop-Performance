-- รันต่อจาก 04 : Quick Pay, รหัสพนักงาน (ID จับคู่ CODE), รายชื่อพนักงานสำหรับ No Transaction
begin;
alter table public.sales_lines add column order_no text;
create index on public.sales_lines(order_no) where order_no is not null;
alter table public.staff add column main_id text;
create index on public.staff(emp_code);

-- บางไฟล์ใส่ SALE_EMPLOYEE_CODE ในช่อง SALE_EMPLOYEE_ID : รวมเข้ากับ ID จริงของคนเดียวกัน
create function app.link_staff() returns void language sql set search_path='' as $$
  update public.staff s set main_id=x.m from (
    select a.id,coalesce((select b.id from public.staff b where b.id !~ '^[0-9]+$' and ltrim(b.emp_code,'0')=ltrim(coalesce(a.emp_code,a.id),'0') order by b.last_seen desc nulls last,b.id limit 1),a.id) m
    from public.staff a where a.id ~ '^[0-9]+$') x where s.id=x.id and s.main_id is distinct from x.m $$;
create function app.staff_main(p text) returns text language sql stable set search_path='' as $$
  select coalesce((select coalesce(s.main_id,s.id) from public.staff s where s.id=lower(trim(p))),
    (select coalesce(s.main_id,s.id) from public.staff s where trim(p) ~ '^[0-9]+$' and ltrim(s.emp_code,'0')=ltrim(trim(p),'0') order by (s.id ~ '^[0-9]+$'),s.last_seen desc nulls last limit 1),lower(trim(p))) $$;

create table public.roster(
  user_name text primary key check(user_name=lower(trim(user_name)) and user_name<>''),
  location_code text not null references public.branches(code) on update cascade, updated_at timestamptz not null default now());
create index on public.roster(location_code);
alter table public.roster enable row level security;
revoke all on public.roster from anon,authenticated;
grant select,insert,update,delete on public.roster to authenticated;
create policy admin_read on public.roster for select to authenticated using((select app.is_admin()));
create policy admin_insert on public.roster for insert to authenticated with check((select app.is_admin()));
create policy admin_update on public.roster for update to authenticated using((select app.is_admin())) with check((select app.is_admin()));
create policy admin_delete on public.roster for delete to authenticated using((select app.is_admin()));

alter table public.products drop constraint products_method_check;
alter table public.products add constraint products_method_check check(method in('PAY_ATTACH','CARE_ATTACH','SALES','ORDER_PREFIX'));
alter table public.products add constraint products_order_check check(method<>'ORDER_PREFIX' or (den_scope='MODELS' and target_unit<>'PCT'));
insert into public.products(id,name,sort,method,den_scope,target_unit) values('QUICKPAY','Quick Pay',6,'ORDER_PREFIX','MODELS','UNIT');
insert into public.product_series values('QUICKPAY','ALL','Quick Pay',8);
insert into public.product_pay_types values('QUICKPAY','MC');

do $$
declare d text; i int; p text[]; f text;
  fs text[]:=array['app.build_file(text,date)','public.import_commit(uuid,integer,text)','public.report(text,date,date,text,text,text,text,text)','public.report_days(text,date,date,text,text,text,text,text)'];
begin
  foreach f in array fs loop
    d:=pg_get_functiondef(f::regprocedure);
    p:=case when f like 'app.build%' then array[
        'select l.receipt_no, l.location_code,','select l.receipt_no, l.order_no, l.location_code,',
        '  -- Finance : ใบที่มีเครื่อง','  -- Quick Pay : นับเลข SALE_ORDER_OTH_NO ที่ขึ้นต้นตามรหัส ไม่ซ้ำ
  insert into public.facts(src_region,src_date,sale_date,location_code,staff_id,product_id,series,den,amount)
  select p_region,p_date,max(e.sale_date),min(e.location_code),min(e.staff_id),p.id,''ALL'',
    case when not e.is_cn then 1 when coalesce((select sum(case when s.status=''Credit Note'' then -abs(s.qty) else s.qty end) from public.sales_lines s where s.order_no=e.order_no and s.status in(''New Receipt'',''Goods Replace'',''Used Reserve'',''Credit Note'')),0)<=0 then -1 else 0 end,sum(e.amt)
  from pg_temp.ev e join public.products p on p.method=''ORDER_PREFIX'' and p.active
  where exists(select 1 from public.product_pay_types t where t.product_id=p.id and starts_with(upper(e.order_no),t.pay_type)) group by p.id,e.order_no,e.is_cn;

  -- Finance : ใบที่มีเครื่อง']
      when f like '%import_commit%' then array[
        'qty,amount,pay_type,paid,staff_id)','qty,amount,pay_type,paid,staff_id,order_no)',
        'coalesce((r->>16)::numeric,0),lower(r->>19)
','coalesce((r->>16)::numeric,0),lower(coalesce(r->>19,r->>17)),r->>20
',
        '    -- สาขาใหม่รอ Admin','    perform app.link_staff();
    -- สาขาใหม่รอ Admin',
        '    perform app.build_care(m);
','    insert into public.staff(id,emp_code,last_branch,last_seen)
      select distinct on(staff_id) staff_id,case when staff_id ~ ''^[0-9]+$'' then staff_id end,location_code,order_date from public.care_orders where staff_id is not null and order_date>=m and order_date<m+interval ''1 month'' order by staff_id,order_date desc on conflict(id) do nothing;
    perform app.link_staff();
    perform app.build_care(m);
']
      when f like '%report(%' then array[
        'else x.staff_id||''@''||b.code end','else coalesce(sm.main_id,x.staff_id)||''@''||b.code end',
        'select x.*,b.name bname','select x.*,coalesce(sm.main_id,x.staff_id) mid,b.name bname',
        'join br b on b.code=x.location_code','join br b on b.code=x.location_code left join public.staff sm on sm.id=x.staff_id',
        'min(staff_id) sid','min(mid) sid',
        'coalesce(s.name,nullif(z.sid,''''),''ไม่ระบุ'')','coalesce(nullif(z.sid,''''),''ไม่ระบุ'')']
      else array[
        'else x.staff_id||''@''||b.code end','else coalesce(sm.main_id,x.staff_id)||''@''||b.code end',
        'join public.branches b on b.code=x.location_code','join public.branches b on b.code=x.location_code left join public.staff sm on sm.id=x.staff_id'] end;
    for i in 1..array_length(p,1) by 2 loop
      if position(p[i] in d)=0 then raise exception 'ไม่พบ "%" ใน %',p[i],f; end if;
      d:=replace(d,p[i],p[i+1]);
    end loop;
    execute d;
  end loop;
end $$;

-- พนักงานตามรายชื่อ พร้อมจำนวนรายการของแต่ละ Product (0 = No Transaction)
create function public.staff_activity(p_from date,p_to date,p_area text default null,p_region text default null,p_location text default null)
returns table(user_name text,location_code text,location_name text,area text,region text,counts jsonb) language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
#variable_conflict use_column
begin
  if not coalesce((app.me()).see_person,false) then raise exception 'ไม่มีสิทธิ์ดูรายบุคคล' using errcode='42501'; end if;
  return query
  with ro as (select r.user_name u,app.staff_main(r.user_name) mid,b.code,b.name,b.area ar,coalesce(b.file_region,b.region_code) reg from public.roster r join public.branches b on b.code=r.location_code
      where b.status='ACTIVE' and b.code in(select app.my_branches()) and (p_area is null or coalesce(b.area,'-')=p_area)
        and (p_region is null or p_region in(b.file_region,b.region_code)) and (p_location is null or b.code=p_location)),
  c as (select coalesce(sm.main_id,x.staff_id) mid,x.product_id pid,sum(case when x.product_id<>'DEVICE' and p.target_unit='PCT' then x.num else x.den end) n
      from public.facts x left join public.staff sm on sm.id=x.staff_id left join public.products p on p.id=x.product_id
      where x.sale_date between p_from and p_to and (x.product_id='DEVICE' or (p.active and app.can_product(p.id))) and coalesce(sm.main_id,x.staff_id) in(select mid from ro) group by 1,2),
  j as (select mid,jsonb_object_agg(pid,n) o from c group by 1)
  select ro.u,ro.code,ro.name,ro.ar,ro.reg,coalesce(j.o,'{}'::jsonb) from ro left join j using(mid) order by ro.code,ro.u;
end $$;
revoke all on function app.link_staff(),app.staff_main(text),public.staff_activity(date,date,text,text,text) from public,anon,authenticated;
grant execute on function public.staff_activity(date,date,text,text,text) to authenticated;

insert into public.staff(id,emp_code,last_branch,last_seen)
  select distinct on(staff_id) staff_id,case when staff_id ~ '^[0-9]+$' then staff_id end,location_code,order_date from public.care_orders where staff_id is not null order by staff_id,order_date desc on conflict(id) do nothing;
select app.link_staff();
-- ให้ดึงไฟล์ Daily เดิมเข้าใหม่ได้ เพื่อเติมเลข Order ของ Quick Pay
update public.import_log set md5=null where kind='DAILY';
commit;
