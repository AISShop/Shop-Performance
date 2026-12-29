-- รันต่อจาก 72 : Product ใหม่ Save team (Save Mobile · Save ABB เปิดภายหลัง)
--   ที่มา = ไฟล์ SAVE_TEAM_DAILY_..._partN.csv อัปในหน้า File · %ATR = Y / (Y + N) จาก save_status_yn_m1 · เป้า 60%
--   เครื่องผู้ใช้สรุปเป็นจำนวนต่อ วัน / สาขา / User / เหตุผล ก่อนส่ง จึงไม่มีเบอร์ รหัสลูกค้า หรือเลขเคสเข้าระบบ
begin;
alter table public.products drop constraint products_method_check, add constraint products_method_check check(method in('PAY_ATTACH','CARE_ATTACH','SALES','ORDER_PREFIX','BRAND','TYPE_ATTACH','SAVE_FILE'));
alter table public.products add constraint products_save_check check(method<>'SAVE_FILE' or (den_scope='MODELS' and target_unit='PCT'));
alter table public.import_log drop constraint import_log_kind_check, add constraint import_log_kind_check check(kind in('DAILY','CARE','SAVE'));
alter table public.product_series add column soon boolean not null default false;
comment on column public.product_series.soon is 'true = แสดงเป็นปุ่มทึบ ยังเลือกไม่ได้';
insert into public.products(id,name,sort,method,den_scope,target_unit) values('SAVE','Save team',9,'SAVE_FILE','MODELS','PCT');
insert into public.product_series(product_id,code,name,sort,soon) values('SAVE','MOBILE','Save Mobile',1,false),('SAVE','ABB','Save ABB',2,true);
insert into public.targets(month,product_id,series,scope_type,scope_code,value) values(null,'SAVE','ALL','ALL','',0.6);
create table app.save_days(part smallint not null,sale_date date not null,location_code text not null,staff_id text not null default '',reason text not null,y int not null default 0,n int not null default 0,
  at timestamptz not null default now(),primary key(sale_date,location_code,staff_id,reason,part));
alter table app.save_days enable row level security; revoke all on app.save_days from public,anon,authenticated;
comment on table app.save_days is 'Save team : จำนวนลูกค้าที่ขอเลิก แยก Save ได้ (y) / ไม่ได้ (n) ต่อเหตุผล';

create function app.build_save(a date,z date) returns void language plpgsql set search_path='' as $$
begin
  delete from public.facts where src_region='SAVE' and sale_date between a and z;
  insert into public.facts(src_region,src_date,sale_date,location_code,staff_id,product_id,series,den,num)
  select 'SAVE',date_trunc('month',d.sale_date)::date,d.sale_date,d.location_code,d.staff_id,'SAVE','MOBILE',sum(d.y+d.n),sum(d.y) from app.save_days d where d.sale_date between a and z group by 2,3,4,5;
end $$;

-- แถวที่ส่งมา : [วันที่, สาขา, User, เหตุผล, Y, N] · แทนที่เฉพาะช่วงวันที่ที่อยู่ในไฟล์ (ไฟล์สะสมหรือไฟล์วันเดียวก็ใช้ได้) · ไฟล์หลาย part ไม่ทับกัน
create function app.save_commit(p_batch uuid) returns jsonb language plpgsql set search_path='' as $$
#variable_conflict use_column
declare v_from date:=(select value::date from public.settings where key='import_from'); a date; z date; t int; o int; pt int; msg text; nb int;
begin
  select coalesce(substring(l.file_region from '^P([0-9]{1,2})$')::int,1) into pt from public.import_log l where l.id=p_batch;
  if exists(select 1 from app.stage where batch=p_batch and (r->>0 !~ '^\d{4}-\d\d-\d\d$' or r->>1 !~ '^\d{3,6}$' or r->>2 !~ '^[A-Za-z0-9._-]{0,40}$' or length(r->>3) not between 1 and 80 or r->>3 ~ '\d{6}' or r->>4 !~ '^\d{1,6}$' or r->>5 !~ '^\d{1,6}$')) then msg:='รูปแบบข้อมูลในไฟล์ผิดปกติ'; end if;
  if msg is null then
    select min((r->>0)::date),max((r->>0)::date),sum((r->>4)::int+(r->>5)::int) into a,z,t from app.stage where batch=p_batch and (r->>0)::date>=v_from;
    if a is null then msg:='ไฟล์ก่อนวันเริ่มระบบ '||v_from;
    elsif z>((now() at time zone 'Asia/Bangkok')::date) then msg:='มีวันที่ในอนาคต กรุณาตรวจไฟล์';
    elsif z>a and exists(select 1 from app.save_days where part=pt and sale_date>z and sale_date<date_trunc('month',z)+interval '1 month') then msg:='มีไฟล์ Save team ที่ใหม่กว่าแล้ว';
    else select coalesce(sum(y+n),0) into o from app.save_days where part=pt and sale_date between a and z;
      if t<o*0.9 then msg:=format('ไฟล์มี %s รายการ น้อยกว่าเดิม %s มาก ไม่แทนที่ กรุณาตรวจไฟล์',t,o); end if; end if;
  end if;
  if msg is not null then delete from app.stage where batch=p_batch;
    update public.import_log set status='REJECTED',message=msg,row_count=coalesce(t,0),finished_at=now() where id=p_batch; return jsonb_build_object('status','REJECTED','message',msg); end if;
  delete from app.save_days where part=pt and sale_date between a and z;
  if pt=1 then delete from app.save_days where part>1 and sale_date between a and z and at<now()-interval '12 hours'; end if;   -- ชุดใหม่เริ่มที่ part 1 : ล้าง part อื่นของชุดเก่า
  insert into app.save_days(part,sale_date,location_code,staff_id,reason,y,n)
    select pt,(r->>0)::date,r->>1,lower(coalesce(r->>2,'')),app.clean(r->>3),sum((r->>4)::int),sum((r->>5)::int) from app.stage where batch=p_batch and (r->>0)::date>=v_from group by 2,3,4,5;
  perform app.build_save(a,z);
  select count(distinct location_code) into nb from app.save_days d where d.part=pt and d.sale_date between a and z and not exists(select 1 from public.branches b where b.code=d.location_code);
  delete from app.stage where batch=p_batch;
  update public.import_log set status='OK',row_count=t,kept_rows=t,file_date=z,finished_at=now(),message=case when nb>0 then format('มี %s สาขาที่ไม่อยู่ในรายชื่อ ไม่นับ',nb) end where id=p_batch;
  return jsonb_build_object('status','OK','rows',t,'from',a,'to',z);
end $$;

-- Top เหตุผล : สัดส่วนของเหตุผลในฝั่ง Save ได้ / ไม่ได้ %Save ของเหตุผลนั้น และที่ที่พบมากสุด · ทุกคนเห็นเป็น % จำนวนจริงเฉพาะ Admin
create function public.report_reason(p_product text,p_from date,p_to date,p_area text default null,p_location text default null) returns jsonb language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
declare v_self text:=app.self_id(); v_full boolean:=app.is_admin(); o jsonb;
begin
  if not app.can_product(p_product) or not exists(select 1 from public.products q where q.id=p_product and q.active and q.method='SAVE_FILE') then raise exception 'ไม่มีสิทธิ์ดู Product นี้' using errcode='42501'; end if;
  with br as materialized (select b.code,b.name,coalesce(b.area,'-') ar from public.branches b where b.status not in('PENDING','EXCLUDED') and b.code in(select app.my_branches()) and (p_area is null or coalesce(b.area,'-')=p_area) and (p_location is null or b.code=p_location)),
  d as materialized (select x.reason,case when p_area is null and p_location is null and (select count(distinct ar) from br)>1 then 'A'||b.ar else 'B'||b.code end w,sum(x.y) y,sum(x.n) n from app.save_days x join br b on b.code=x.location_code left join public.staff s on s.id=x.staff_id
     where x.sale_date between p_from and p_to and (v_self is null or coalesce(s.main_id,x.staff_id)=v_self) group by 1,2),
  k as (select 'y' s,reason,w,y c from d where y>0 union all select 'n',reason,w,n from d where n>0),
  g as (select s,reason,sum(c) c,sum(sum(c)) over(partition by s) t,row_number() over(partition by s order by sum(c) desc,reason) i from k group by s,reason),
  h as (select k.s,k.reason,k.w,sum(k.c) c,row_number() over(partition by k.s,k.reason order by sum(k.c) desc,k.w) i from k group by 1,2,3),
  m as (select reason,sum(y)/nullif(sum(y+n),0) v from d group by 1)
  select jsonb_object_agg(q.s,q.l) into o from (select g.s,jsonb_agg(jsonb_build_object('r',g.reason,'p',round(g.c/g.t,4),'v',round(m.v,4),'c',case when v_full then g.c end,
      'w',case when v_self is null and p_location is null then (select jsonb_agg(jsonb_build_array(h.w,round(h.c/g.c,4)) order by h.i) from h where h.s=g.s and h.reason=g.reason and h.i<=3) end) order by g.i) l
    from g join m using(reason) where g.i<=10 group by g.s) q;
  return coalesce(o,'{}'::jsonb);
end $$;

do $do$ declare d text; a text; r text[]; begin
  foreach r slice 1 in array array[
    ['public.import_commit(uuid,integer,text)',$q$  if g.kind='DAILY' then
    create temp table touched on commit drop$q$,$q$  if g.kind='SAVE' then return app.save_commit(p_batch); end if;
  if g.kind='DAILY' then
    create temp table touched on commit drop$q$],
    ['public.import_begin(text,text,date,text,text,text)',$q$p_region='CARE'$q$,$q$p_region in('CARE','SAVE')$q$],
    ['app.no_names(jsonb,text)',$q$select case when k='CARE'$q$,$q$select case when k='SAVE' then case when btrim(e->>2) !~ '^[A-Za-z0-9._-]{1,40}$' then jsonb_set(e,'{2}','""',false) else e end when k='CARE'$q$],
    ['app.staff_month(date)',$q$x.product_id<>'DEVICE_NA'$q$,$q$x.product_id not in('DEVICE_NA','SAVE')$q$],
    ['public.data_info()',$q$    'last',$q$,$q$    'save',(select max(file_date) from public.import_log where kind='SAVE' and status='OK'),
    'last',$q$],
    ['app.teams_cards(uuid)',$q$g.products is null or$q$,$q$(g.products is null and p.method<>'SAVE_FILE') or$q$]] loop
    d:=pg_get_functiondef(r[1]::regprocedure); if (length(d)-length(replace(d,r[2],'')))/length(r[2])<>1 then raise exception '%',r[1]; end if; execute replace(d,r[2],r[3]); end loop;
end $do$;
create or replace function app.tm_wait(p_product text,p_card text,p_date date) returns text language sql stable set search_path='' as $$
  select case when (select method from public.products where id=p_product)='SAVE_FILE' then case when not exists(select 1 from public.import_log l where l.kind='SAVE' and l.status='OK' and l.file_date>=p_date) then 'รอไฟล์ Save team' end else nullif(concat_ws(' · ',
    (select 'รอไฟล์ DT '||string_agg(r,', ') from unnest(app.tm_regions(p_card)) r where not exists(select 1 from public.import_log l where l.kind='DAILY' and l.status='OK' and l.file_region=r and l.file_date=p_date)),
    case when (select method from public.products where id=p_product)='CARE_ATTACH' and not exists(select 1 from public.import_log l where l.kind='CARE' and l.status='OK' and l.file_date>=p_date) then 'รอไฟล์ Care Plus' end),'') end $$;
revoke all on function app.build_save(date,date),app.save_commit(uuid),public.report_reason(text,date,date,text,text) from public,anon,authenticated;
grant execute on function public.report_reason(text,date,date,text,text) to authenticated;
commit;
