-- รันต่อจาก 18 : Link Up วัดเป็นจำนวนชิ้น, รายชื่อพนักงานมี PIN ID และ Staff Type (AIS Pro Apple / AIS Pro Samsung / Staff เพิ่มได้)
begin;
update public.products set target_unit='UNIT' where id='LINKUP';
do $$ declare d text:=pg_get_functiondef('app.teams_card(text,text,date,boolean)'::regprocedure); r text[]; begin
  foreach r slice 1 in array array[
    [$a$app.tm_c('ยอดขาย',algn||'{"weight":"Bolder"}'),app.tm_c('จำนวน',algn||'{"weight":"Bolder"}'))))$a$,$b$app.tm_c('จำนวน',algn||'{"weight":"Bolder"}'),app.tm_c('สัดส่วน',algn||'{"weight":"Bolder"}'))))$b$],
    [$a$app.tm_c(app.tm_n(h.amount),algn||'{"weight":"Bolder"}'),app.tm_c(app.tm_n(h.qty),algn)))$a$,$b$app.tm_c(app.tm_n(h.qty),algn||'{"weight":"Bolder"}'),app.tm_c(app.tm_p(h.qty/t.den),algn)))$b$],
    [$a$else jsonb_build_array(app.tm_s('จำนวน',$a$,$b$when p.method='BRAND' then jsonb_build_array(app.tm_s('จำนวน',app.tm_n(t.den)||' '||unit),jsonb_build_object('type','Column','width','stretch','verticalContentAlignment','Bottom','items',jsonb_build_array(app.tm_t('ยอดขาย '||app.tm_n(t.amount)||' บาท',sb)))) else jsonb_build_array(app.tm_s('จำนวน',$b$],
    ['order by q.amount desc,q.model) i','order by q.qty desc,q.amount desc,q.model) i'],
    ['{"width":"66px"},{"width":"44px"}]','{"width":"48px"},{"width":"50px"}]']] loop
    if (length(d)-length(replace(d,r[1],'')))/length(r[1])<>1 then raise exception 'ไม่พบจุดแก้ teams_card %',r[1]; end if; d:=replace(d,r[1],r[2]);
  end loop; execute d; end $$;

create table public.staff_types(code text primary key check(code ~ '^[A-Z0-9_]{2,30}$'),name text not null unique check(trim(name)<>''),show_tag boolean not null default true,sort int not null default 100);
insert into public.staff_types values('APPLE','AIS Pro Apple',true,1),('SAMSUNG','AIS Pro Samsung',true,2),('STAFF','Staff',false,3);
alter table public.staff_types enable row level security;
revoke all on public.staff_types from public,anon,authenticated;
grant select,insert,update,delete on public.staff_types to authenticated;
create policy admin_all on public.staff_types for all to authenticated using((select app.is_admin())) with check((select app.is_admin()));

-- รับเฉพาะรหัสผู้ใช้ ไม่รับชื่อ-นามสกุล
alter table public.roster add constraint roster_user_check check(user_name ~ '^[a-z0-9._-]{2,40}$');
alter table public.roster add column pin text check(pin ~ '^[0-9]{1,15}$'), add column staff_type text not null default 'STAFF' references public.staff_types(code) on update cascade;
create unique index roster_pin on public.roster(ltrim(pin,'0'));
create index on public.roster(staff_type);
create index on public.staff(ltrim(emp_code,'0'));

-- หาคนเดียวกันในไฟล์ขาย : จับ User Name ก่อน ถ้าไม่เจอจับ PIN ID
create function app.roster_main(u text,p text) returns text language sql stable set search_path='' as $$
  select coalesce((select coalesce(s.main_id,s.id) from public.staff s where s.id=u),
    (select coalesce(s.main_id,s.id) from public.staff s where ltrim(s.emp_code,'0')=ltrim(coalesce(p,case when u ~ '^[0-9]+$' then u end),'0') order by (s.id ~ '^[0-9]+$'),s.last_seen desc nulls last limit 1),u) $$;
do $$ declare d text:=pg_get_functiondef('public.staff_activity(date,date,text,text,text)'::regprocedure); r text[]; begin
  foreach r slice 1 in array array[
    ['app.staff_main(r.user_name) mid','r.pin rp,app.roster_main(r.user_name,r.pin) mid'],
    ['(select s.emp_code from public.staff s where s.id=ro.mid)','coalesce(ro.rp,(select s.emp_code from public.staff s where s.id=ro.mid))']] loop
    if (length(d)-length(replace(d,r[1],'')))/length(r[1])<>1 then raise exception 'ไม่พบจุดแก้ staff_activity %',r[1]; end if; d:=replace(d,r[1],r[2]);
  end loop; execute d; end $$;

-- รายชื่อพนักงานตามสิทธิ์ : tag = ป้ายห้อยท้าย (ว่าง = ไม่แสดง), ids = ทุกรหัสของคนนี้ในไฟล์ขาย
create function public.staff_list() returns table(user_name text,main_id text,location_code text,area text,pin text,staff_type text,tag text,ids text[]) language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
#variable_conflict use_column
begin
  if not coalesce((app.me()).see_person,false) then raise exception 'ไม่มีสิทธิ์ดูรายบุคคล' using errcode='42501'; end if;
  return query with ro as (select r.*,app.roster_main(r.user_name,r.pin) mid,b.area ar from public.roster r join public.branches b on b.code=r.location_code where b.status='ACTIVE' and b.code in(select app.my_branches())),
    al as (select s.main_id m,array_agg(s.id) a from public.staff s where s.main_id is not null group by 1)
  select ro.user_name,ro.mid,ro.location_code,ro.ar,coalesce(ro.pin,s.emp_code),t.name,case when t.show_tag then t.name end,array_append(coalesce(al.a,'{}'),ro.mid)
  from ro join public.staff_types t on t.code=ro.staff_type left join public.staff s on s.id=ro.mid left join al on al.m=ro.mid order by ro.user_name;
end $$;
revoke all on function app.roster_main(text,text),public.staff_list() from public,anon,authenticated;
grant execute on function public.staff_list() to authenticated;
-- บางแถวในไฟล์ต้นทางใส่ชื่อ-นามสกุลมาในช่องรหัสพนักงาน : ตัดทิ้งก่อนบันทึก และล้างที่ค้างอยู่ (ยอดไม่เปลี่ยน แสดงเป็น "ไม่ระบุ")
create function app.no_names(e jsonb,k text) returns jsonb language sql immutable set search_path='' as $$
  select case when k='CARE' then case when btrim(e->>4) !~ '^[A-Za-z0-9._-]{1,40}$' then jsonb_set(e,'{4}','null',false) else e end
    else jsonb_set(case when btrim(e->>17) !~ '^[A-Za-z0-9._-]{1,40}$' then jsonb_set(e,'{17}','null',false) else e end,'{19}',case when btrim(e->>19) !~ '^[A-Za-z0-9._-]{1,40}$' then 'null'::jsonb else coalesce(e->19,'null') end,false) end $$;
revoke all on function app.no_names(jsonb,text) from public,anon,authenticated;
do $$ declare d text:=pg_get_functiondef('public.import_rows(uuid,jsonb,text)'::regprocedure); a text:='jsonb_set(e,''{18}'',''null''::jsonb,false)'; begin
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'ไม่พบจุดแก้ import_rows'; end if;
  execute replace(d,a,'app.no_names('||a||',(select l.kind from public.import_log l where l.id=p_batch))'); end $$;
update public.sales_lines set staff_id=null where staff_id !~ '^[a-z0-9._-]{1,40}$';
update public.care_orders set staff_id=null where staff_id !~ '^[a-z0-9._-]{1,40}$';
update public.facts set staff_id='' where staff_id<>'' and staff_id !~ '^[a-z0-9._-]{1,40}$';
delete from public.staff where id !~ '^[a-z0-9._-]{1,40}$';
update public.staff set emp_code=null where emp_code !~ '^[A-Za-z0-9._-]{1,40}$';
commit;
