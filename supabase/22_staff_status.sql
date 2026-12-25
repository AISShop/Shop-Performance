-- รันต่อจาก 21 : สถานะพนักงานรายเดือน (ลาออก / โอนย้าย / ปรับตำแหน่ง / ยังอยู่), แจ้งเตือนคนที่หายไป, รวม User จากทุก Product กับรายชื่อ
begin;
create index if not exists facts_sale_date on public.facts(sale_date);
create table public.staff_events(
  id bigint generated always as identity primary key,
  user_name text not null references public.roster on update cascade on delete cascade,
  kind text not null check(kind in('LEFT','MOVE','ROLE','STAY')), eff date not null,
  from_branch text not null, to_branch text not null, from_type text not null references public.staff_types on update cascade, to_type text not null references public.staff_types on update cascade, created_at timestamptz not null default now());
create index on public.staff_events(user_name,eff);
alter table public.staff_events enable row level security;
revoke all on public.staff_events from public,anon,authenticated;
grant select on public.staff_events to authenticated;
create policy admin_read on public.staff_events for select to authenticated using((select app.is_admin()));

-- สภาพของแต่ละคนในเดือนนั้น : เดือนที่เปลี่ยนยังใช้ค่าเดิม + หมายเหตุ เดือนถัดไปจึงใช้ค่าใหม่
create function app.staff_at(p_month date) returns table(user_name text,mid text,pin text,location_code text,staff_type text,hide boolean,gone boolean,tag text,tname text,remark text,added date) language sql stable set search_path='' as $$
  select r.user_name,app.roster_main(r.user_name,r.pin),r.pin,coalesce(n.from_branch,r.location_code),t.code,t.hide_person,l.eff is not null and l.eff<date_trunc('month',p_month)::date,case when t.show_tag and not t.hide_person then t.name end,t.name,k.txt,date_trunc('month',r.updated_at)::date
  from public.roster r
  left join lateral (select e.from_branch,e.from_type from public.staff_events e where e.user_name=r.user_name and e.kind in('MOVE','ROLE') and e.eff>=date_trunc('month',p_month)::date order by e.eff,e.id limit 1) n on true
  left join lateral (select e.eff from public.staff_events e where e.user_name=r.user_name and e.kind='LEFT' order by e.eff limit 1) l on true
  left join lateral (select string_agg(case e.kind when 'LEFT' then 'ลาออก' when 'MOVE' then 'โอนย้ายไป '||e.to_branch||' '||coalesce(trim(regexp_replace(app.tm_short(b.name),'\s+',' ','g')),'') else 'ปรับตำแหน่งเป็น '||coalesce(tt.name,e.to_type) end||case when e.kind='MOVE' and e.to_type<>e.from_type then ' และปรับเป็น '||coalesce(tt.name,e.to_type) when e.kind='ROLE' and e.to_branch<>e.from_branch then ' และย้ายไป '||e.to_branch else '' end||' '||app.tm_d(e.eff),' · ' order by e.eff,e.id) txt
    from public.staff_events e left join public.branches b on b.code=e.to_branch left join public.staff_types tt on tt.code=e.to_type
    where e.user_name=r.user_name and e.kind<>'STAY' and date_trunc('month',e.eff)=date_trunc('month',p_month)) k on true
  join public.staff_types t on t.code=coalesce(n.from_type,r.staff_type) $$;

-- ยอดของแต่ละคนในเดือน (ทุก Product) สาขาหลัก = สาขาที่มีรายการมากสุด
create function app.staff_month(p_month date) returns table(mid text,code text,last_sale date) language sql stable set search_path='' as $$
  select distinct on(m) m,c,max(z) over(partition by m) from (
    select coalesce(s.main_id,x.staff_id) m,x.location_code c,count(*) n,max(x.sale_date) z from public.facts x left join public.staff s on s.id=x.staff_id
    where x.staff_id<>'' and x.sale_date>=date_trunc('month',p_month)::date and x.sale_date<(date_trunc('month',p_month)+interval '1 month')::date group by 1,2) q order by m,n desc,c $$;

-- เดือนก่อนมียอด เดือนนี้ไม่มี : เตือนเมื่อภาคนั้นมีไฟล์ของเดือนนี้แล้วอย่างน้อย 7 วัน และยังไม่ได้บันทึกสถานะ
create function app.staff_missing(p_month date) returns table(mid text,code text,last_sale date) language sql stable set search_path='' as $$
  select p.mid,coalesce(a.location_code,p.code),p.last_sale from app.staff_month((date_trunc('month',p_month)-interval '1 month')::date) p
  left join app.staff_at(p_month) a on a.mid=p.mid join public.branches b on b.code=coalesce(a.location_code,p.code) and b.status='ACTIVE'
  where not exists(select 1 from app.staff_month(p_month) c where c.mid=p.mid) and not coalesce(a.gone or a.hide,false)
    and not exists(select 1 from public.staff_events e where e.user_name=a.user_name and date_trunc('month',e.eff)=date_trunc('month',p_month))
    and (select count(distinct g.file_date) from public.import_log g where g.kind='DAILY' and g.status='OK' and g.file_region=b.file_region and g.file_date>=date_trunc('month',p_month)::date and g.file_date<(date_trunc('month',p_month)+interval '1 month')::date)>=7 $$;

-- คนทั้งหมดของเดือน = รายชื่อ + ทุก User ที่มียอด Product ใดก็ได้ + คนที่หายไปรอตรวจสอบ (ไม่รวม Mgr/Sup และคนที่ออกแล้ว)
create function app.staff_people(p_month date) returns table(user_name text,mid text,code text,pin text,tag text,remark text,act boolean) language sql stable set search_path='' as $$
  with a as materialized (select * from app.staff_at(p_month)),c as materialized (select * from app.staff_month(p_month)),x as materialized (select * from app.staff_missing(p_month))
  select a.user_name,a.mid,a.location_code,coalesce(a.pin,s.emp_code),a.tag,coalesce(a.remark,case when x.mid is not null then 'รอตรวจสอบ' end),c.mid is not null
    from a left join c on c.mid=a.mid left join x on x.mid=a.mid left join public.staff s on s.id=a.mid
    where not a.gone and not a.hide and (c.mid is not null or x.mid is not null or a.added<=date_trunc('month',p_month)::date)
  union all select q.mid,q.mid,q.code,s.emp_code,null,q.rm,q.act from (select c.mid,c.code,null::text rm,true act from c union all select x.mid,x.code,'รอตรวจสอบ',false from x) q left join public.staff s on s.id=q.mid
    where not exists(select 1 from a where a.mid=q.mid) $$;

drop function public.staff_list();
create function public.staff_list(p_month date) returns table(user_name text,main_id text,location_code text,area text,pin text,tag text,remark text,act boolean,ids text[]) language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
#variable_conflict use_column
begin
  if not coalesce((app.me()).see_person,false) then raise exception 'ไม่มีสิทธิ์ดูรายบุคคล' using errcode='42501'; end if;
  return query with al as (select s.main_id m,array_agg(s.id) a from public.staff s where s.main_id is not null group by 1)
  select p.user_name,p.mid,p.code,b.area,p.pin,p.tag,p.remark,p.act,array_append(coalesce(al.a,'{}'),p.mid) from app.staff_people(p_month) p join public.branches b on b.code=p.code and b.status='ACTIVE' left join al on al.m=p.mid
  where b.code in(select app.my_branches()) order by p.user_name;
end $$;

do $$ declare d text; r text[]; begin
  foreach r slice 1 in array array[
    ['public.staff_activity(date,date,text,text,text)',
     substring(pg_get_functiondef('public.staff_activity(date,date,text,text,text)'::regprocedure) from 'with ro as \(select .*? from public\.roster r join public\.branches b on b\.code=r\.location_code'),
     'with ro as (select r.user_name u,r.pin rp,r.mid,b.code,b.name,b.area ar,coalesce(b.file_region,b.region_code) reg from app.staff_people(p_to) r join public.branches b on b.code=r.code'],
    ['public.staff_activity(date,date,text,text,text)','not exists(select 1 from public.staff_types h where h.code=r.staff_type and h.hide_person) and ',''],
    ['public.report(text,date,date,text,text,text,text,text)','app.hidden_staff()','app.hidden_staff(p_from,p_to)'],
    ['public.report(text,date,date,text,text,text,text,text)','coalesce(sm.main_id,x.staff_id)<>all(v_hide)','coalesce(sm.main_id,x.staff_id)||to_char(x.sale_date,''@YYYYMM'') not in(select unnest(v_hide))'],
    ['public.report_days(text,date,date,text,text,text,text,text)','app.hidden_staff()','app.hidden_staff(p_from,p_to)'],
    ['public.report_days(text,date,date,text,text,text,text,text)','coalesce(sm.main_id,x.staff_id)<>all(v_hide)','coalesce(sm.main_id,x.staff_id)||to_char(x.sale_date,''@YYYYMM'') not in(select unnest(v_hide))']] loop
    d:=pg_get_functiondef(r[1]::regprocedure);
    if r[2] is null or (length(d)-length(replace(d,r[2],'')))/length(r[2])<>1 then raise exception 'ไม่พบจุดแก้ % : %',r[1],r[2]; end if; execute replace(d,r[2],r[3]);
  end loop; end $$;
drop function app.hidden_staff();
-- ซ่อนรายบุคคลเป็นรายเดือน : ย้อนหลังแสดงตามเดิม
create function app.hidden_staff(a date,z date) returns text[] language sql stable security definer set search_path='' as $$
  select coalesce(array_agg(s.mid||to_char(m,'@YYYYMM')),'{}') from generate_series(date_trunc('month',a),z,interval '1 month') m,lateral app.staff_at(m::date) s where s.hide or s.gone $$;

create function public.staff_alerts(p_month date) returns table(kind text,user_name text,main_id text,pin text,location_code text,area text,staff_type text,last_sale date,left_on date,listed boolean) language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
#variable_conflict use_column
begin
  if not app.is_admin() then raise exception 'เฉพาะ Admin' using errcode='42501'; end if;
  return query with a as materialized (select * from app.staff_at(p_month))
  select 'MISSING',coalesce(a.user_name,x.mid),x.mid,coalesce(a.pin,s.emp_code),x.code,b.area,coalesce(a.staff_type,'STAFF'),x.last_sale,null::date,a.user_name is not null
    from app.staff_missing(p_month) x join public.branches b on b.code=x.code left join a on a.mid=x.mid left join public.staff s on s.id=x.mid
  union all select 'BACK',a.user_name,a.mid,coalesce(a.pin,s.emp_code),c.code,b.area,a.staff_type,c.last_sale,(select min(e.eff) from public.staff_events e where e.user_name=a.user_name and e.kind='LEFT'),true
    from a join app.staff_month(p_month) c on c.mid=a.mid join public.branches b on b.code=c.code left join public.staff s on s.id=a.mid where a.gone
      and exists(select 1 from public.facts f left join public.staff q on q.id=f.staff_id where coalesce(q.main_id,f.staff_id)=a.mid and f.sale_date>=date_trunc('month',p_month)::date and f.sale_date<(date_trunc('month',p_month)+interval '1 month')::date and (f.den>0 or f.num>0));
end $$;

-- บันทึกสถานะ (หลายคนพร้อมกันได้) คนที่มาจากไฟล์ขายจะถูกเพิ่มเข้ารายชื่อให้
create function public.staff_status(p jsonb) returns int language plpgsql security definer set search_path='' as $$
declare j jsonb; r public.roster; k text; d date; tb text; tt text; n int:=0;
begin
  if not app.is_admin() then raise exception 'เฉพาะ Admin' using errcode='42501'; end if;
  for j in select * from jsonb_array_elements(p) loop
    k:=j->>'kind'; d:=(j->>'eff')::date;
    if k not in('LEFT','MOVE','ROLE','STAY') or d is null then raise exception 'ข้อมูลสถานะไม่ครบ'; end if;
    insert into public.roster(user_name,location_code,pin,staff_type) values(j->>'user_name',j->>'location_code',nullif(j->>'pin',''),coalesce(j->>'staff_type','STAFF')) on conflict(user_name) do nothing;
    select * into r from public.roster where user_name=j->>'user_name' for update;
    if k='STAY' then d:=date_trunc('month',d)::date; end if;
    if exists(select 1 from public.staff_events e where e.user_name=r.user_name and e.kind='LEFT') then raise exception '% บันทึกว่าลาออกแล้ว ต้องยกเลิกรายการเดิมก่อน',r.user_name; end if;
    if k<>'STAY' and exists(select 1 from public.staff_events e where e.user_name=r.user_name and e.kind<>'STAY' and e.eff>d) then raise exception '% มีการเปลี่ยนสถานะหลังวันที่นี้แล้ว',r.user_name; end if;
    tb:=case when k in('MOVE','ROLE') then coalesce(nullif(j->>'to_branch',''),r.location_code) else r.location_code end; tt:=case when k in('MOVE','ROLE') then coalesce(nullif(j->>'to_type',''),r.staff_type) else r.staff_type end;
    if k in('MOVE','ROLE') and tb=r.location_code and tt=r.staff_type then raise exception '% สาขาและตำแหน่งใหม่เหมือนเดิม',r.user_name; end if;
    if not exists(select 1 from public.branches b where b.code=tb and b.status='ACTIVE') and k<>'LEFT' then raise exception 'สาขา % ไม่ได้เปิดใช้',tb; end if;
    insert into public.staff_events(user_name,kind,eff,from_branch,to_branch,from_type,to_type) values(r.user_name,k,d,r.location_code,tb,r.staff_type,tt);
    update public.roster set location_code=tb,staff_type=tt where user_name=r.user_name; n:=n+1;
  end loop; return n; end $$;
create function public.staff_status_undo(p_id bigint) returns void language plpgsql security definer set search_path='' as $$
declare e public.staff_events; begin
  if not app.is_admin() then raise exception 'เฉพาะ Admin' using errcode='42501'; end if;
  select * into e from public.staff_events where id=p_id; if e.id is null then raise exception 'ไม่พบรายการ'; end if;
  if e.kind in('MOVE','ROLE') then
    if exists(select 1 from public.staff_events x where x.user_name=e.user_name and x.kind<>'STAY' and x.id>e.id) then raise exception 'ต้องยกเลิกรายการล่าสุดของคนนี้ก่อน'; end if;
    update public.roster set location_code=e.from_branch,staff_type=e.from_type where user_name=e.user_name; end if;
  delete from public.staff_events where id=p_id; end $$;
revoke all on function app.staff_at(date),app.staff_month(date),app.staff_missing(date),app.staff_people(date),app.hidden_staff(date,date),public.staff_list(date),public.staff_alerts(date),public.staff_status(jsonb),public.staff_status_undo(bigint) from public,anon,authenticated;
grant execute on function public.staff_list(date),public.staff_alerts(date),public.staff_status(jsonb),public.staff_status_undo(bigint) to authenticated;
commit;
