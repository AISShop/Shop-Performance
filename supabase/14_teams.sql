-- รันต่อจาก 13 : ส่งการ์ดสรุปเข้า Microsoft Teams แยกกลุ่มตาม Area ผ่าน Webhook ของ Workflows
-- URL ของ Webhook เก็บใน schema app (เรียกผ่าน API ไม่ได้) หน้าเว็บเห็นแค่ว่า "บันทึกแล้ว"
do $$ begin
  if exists(select 1 from pg_available_extensions where name='pg_net') then create extension if not exists pg_net; end if;
  if exists(select 1 from pg_available_extensions where name='pg_cron') then create extension if not exists pg_cron; end if;
end $$;
begin;
insert into public.settings(key,value,note) values('daily_regions','ROS,RON,RONE,ROC,ROE,CB','ภาคที่ต้องมีไฟล์ Daily ทุกวัน') on conflict(key) do nothing;
create table public.teams_groups(
  id uuid primary key default gen_random_uuid(), name text not null, area text,           -- null = ทั่วประเทศ
  send_area boolean not null default false, send_branch boolean not null default true,
  products text[],                                                                          -- null = ทุก Product
  send_time time not null default '09:30', cutoff time not null default '20:00',
  active boolean not null default false, has_hook boolean not null default false, created_at timestamptz not null default now(),
  check(send_area or send_branch), check(cutoff>send_time));
create table app.teams_hooks(group_id uuid primary key references public.teams_groups(id) on delete cascade, url text not null);
create table public.teams_log(
  id bigint generated always as identity primary key, group_id uuid references public.teams_groups(id) on delete set null, group_name text,
  product_id text, card text, data_date date, test boolean not null default false,
  status text not null default 'PENDING' check(status in('PENDING','SENT','ERROR','SKIPPED')), message text, tries int not null default 0, req bigint, created_at timestamptz not null default now(), sent_at timestamptz);
create unique index teams_log_once on public.teams_log(group_id,product_id,card,data_date) where not test;
create index on public.teams_log(created_at desc);
alter table public.teams_groups enable row level security; alter table public.teams_log enable row level security; alter table app.teams_hooks enable row level security;
revoke all on public.teams_groups,public.teams_log,app.teams_hooks from anon,authenticated;
grant select on public.teams_groups,public.teams_log to authenticated;
create policy admin_read on public.teams_groups for select to authenticated using((select app.is_admin()));
create policy admin_read on public.teams_log for select to authenticated using((select app.is_admin()));

-- ---------- ข้อความและตัวเลข ----------
create function app.tm_n(v numeric) returns text language sql immutable set search_path='' as $$ select trim(to_char(round(v),'FM999,999,999,990')) $$;
create function app.tm_p(v numeric) returns text language sql immutable set search_path='' as $$ select trim(to_char(round(v*100,1),'FM999,990.0'))||'%' $$;
create function app.tm_d(d date) returns text language sql immutable set search_path='' as $$ select extract(day from d)::int||' '||(array['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'])[extract(month from d)::int] $$;
create function app.tm_t(t text,o jsonb default '{}') returns jsonb language sql immutable set search_path='' as $$ select jsonb_build_object('type','TextBlock','text',t,'wrap',true)||o $$;
create function app.tm_c(t text,o jsonb default '{}') returns jsonb language sql immutable set search_path='' as $$ select jsonb_build_object('type','TableCell','items',jsonb_build_array(app.tm_t(t,'{"size":"Small"}'::jsonb||o))) $$;
create function app.tm_s(a text,b text,c text default null) returns jsonb language sql immutable set search_path='' as $$
  select jsonb_build_object('type','Column','width','stretch','items',jsonb_build_array(app.tm_t(a,'{"size":"Small","isSubtle":true}'),app.tm_t(b,'{"size":"Large","weight":"Bolder","spacing":"None"}'::jsonb||case when c is null then '{}'::jsonb else jsonb_build_object('color',c) end))) $$;
create function app.tm_o(title text,data jsonb) returns jsonb language sql immutable set search_path='' as $$
  select jsonb_build_object('type','Column','width','stretch','items',jsonb_build_array(jsonb_build_object('type','Chart.Donut','title',title,'data',data,
    'fallback',app.tm_t(title||' : '||(select string_agg((e->>'legend')||' '||app.tm_n((e->>'value')::numeric),' / ') from jsonb_array_elements(data) e),'{"size":"Small"}')))) $$;

-- ภาคที่การ์ดนี้ต้องใช้ : ทุก Area = ทุกภาค, รายสาขา = เฉพาะภาคของสาขาใน Area นั้น
create function app.tm_regions(p_card text) returns text[] language sql stable set search_path='' as $$
  select case when p_card='AREA' then string_to_array((select value from public.settings where key='daily_regions'),',')
    else (select array_agg(distinct file_region) from public.branches where status='ACTIVE' and area=substr(p_card,8) and file_region is not null) end $$;
-- null = พร้อมส่ง, ไม่ null = เหตุผลที่ยังส่งไม่ได้
create function app.tm_wait(p_product text,p_card text,p_date date) returns text language sql stable set search_path='' as $$
  select nullif(concat_ws(' · ',
    (select 'รอไฟล์ DT '||string_agg(r,', ') from unnest(app.tm_regions(p_card)) r where not exists(select 1 from public.import_log l where l.kind='DAILY' and l.status='OK' and l.file_region=r and l.file_date=p_date)),
    case when (select method from public.products where id=p_product)='CARE_ATTACH' and not exists(select 1 from public.import_log l where l.kind='CARE' and l.status='OK' and l.file_date>=p_date) then 'รอไฟล์ Care Plus' end),'') $$;

-- ---------- สร้างการ์ด (เรียกหลังตั้งตัวตนเป็น Admin แล้ว) ----------
create function app.teams_card(p_product text,p_card text,p_date date,p_test boolean default false) returns jsonb language plpgsql stable set search_path='' as $$
declare p public.products; ar text:=case when p_card='AREA' then null else substr(p_card,8) end; g text:=case when p_card='AREA' then 'AREA' else 'BRANCH' end;
  m1 date:=date_trunc('month',p_date)::date; o1 date:=(m1-interval '1 month')::date; o2 date; pace numeric; t record; y record; rs jsonb; rowsj jsonb; heads jsonb; w jsonb; body jsonb; stats jsonb; dn jsonb; tot numeric; tg numeric; old numeric; yr numeric; need numeric; lack int; isp boolean; money boolean; care boolean; hasold boolean; hastg boolean; unit text; algn jsonb:='{"horizontalAlignment":"Right"}'; n int;
begin
  select * into p from public.products where id=p_product; isp:=p.target_unit='PCT'; money:=p.target_unit='BAHT'; care:=p.method='CARE_ATTACH'; unit:=case when p.method='ORDER_PREFIX' then 'รายการ' else 'เครื่อง' end;
  o2:=least((o1+(p_date-m1)),(m1-1)); pace:=extract(day from p_date)/extract(day from (m1+interval '1 month'-interval '1 day'));
  select * into t from public.report(p_product,m1,p_date,'ALL',p_area=>ar); if t.key is null or coalesce(t.den,0)<=0 then return null; end if;
  select * into y from public.report(p_product,p_date,p_date,'ALL',p_area=>ar);
  select case when isp then q.num when money then q.amount else q.den end into old from public.report(p_product,o1,o2,'ALL',p_area=>ar) q;
  if care then select q.num into yr from public.report(p_product,m1,p_date,'ALL','YEAR',p_area=>ar) q; end if;
  tot:=case when isp then t.num when money then t.amount else t.den end; tg:=case when isp then t.target else t.target end;
  select jsonb_agg(to_jsonb(z) order by z.k desc nulls last,z.v desc),bool_or(z.old>0),bool_or(z.target is not null),count(*),case when bool_and(z.target is not null) then tg end into rs,hasold,hastg,n,tg from (
    select case when g='AREA' then a.label else regexp_replace(regexp_replace(a.label,'(^|[^A-Za-z])AIS\s+','\1'),'^\s*(Shop\s+|ช็อป\s*)','','i') end nm,a.num,a.den,a.amount,a.pct,a.target,
      case when isp then a.num when money then a.amount else a.den end v,case when isp then a.num/nullif(a.den,0) when bool_and(a.target is not null) over() then a.pct else case when money then a.amount else a.den end end k,b.num yr,
      case when isp then c.num when money then c.amount else c.den end old
    from public.report(p_product,m1,p_date,g,p_area=>ar) a left join public.report(p_product,m1,p_date,g,'YEAR',p_area=>ar) b on care and b.key=a.key left join public.report(p_product,o1,o2,g,p_area=>ar) c on c.key=a.key
    where (a.den>0 or a.num>0) and a.key<>'-') z;
  if n is null or n=0 then return null; end if; hasold:=coalesce(hasold,false) and coalesce(old,0)>0;
  need:=case when tg is null then null when isp then greatest(0,ceil(tg*t.den-t.num-1e-9)) else greatest(0,tg-tot) end;

  stats:=case when isp then jsonb_build_array(app.tm_s('%ATR',app.tm_p(t.num/t.den),case when tg is null then null when t.num/t.den>=tg then 'Good' when t.num/t.den>=tg*.85 then 'Warning' else 'Attention' end),app.tm_s('ทำได้ / เครื่อง',app.tm_n(t.num)||' / '||app.tm_n(t.den)))
    when money then jsonb_build_array(app.tm_s('ยอดขาย (บาท)',app.tm_n(t.amount)),app.tm_s('จำนวน',app.tm_n(t.den)||' '||unit)) else jsonb_build_array(app.tm_s('จำนวน',app.tm_n(t.den)||' '||unit),app.tm_s('ยอดเงิน (บาท)',app.tm_n(t.amount))) end;
  if tg is not null then stats:=stats||app.tm_s('เป้า',case when isp then app.tm_p(tg) else app.tm_n(tg) end); if not isp then stats:=stats||app.tm_s('%Achieve',app.tm_p(tot/tg),case when tot/tg>=pace then 'Good' when tot/tg>=pace*.85 then 'Warning' else 'Attention' end); end if; end if;
  if need>0 then stats:=stats||app.tm_s('ขาดอีก',app.tm_n(need),'Attention'); end if;
  if hasold then stats:=stats||app.tm_s('MoM',case when tot>=old then '▲ ' else '▼ ' end||app.tm_p(abs(tot/old-1)),case when tot>=old then 'Good' else 'Attention' end); end if;

  dn:='[]';
  if isp then dn:=dn||app.tm_o('%ATR',jsonb_build_array(jsonb_build_object('legend','ทำได้','value',t.num,'color','good'),jsonb_build_object('legend','ยังไม่ได้','value',greatest(0,t.den-t.num),'color','neutral'))); end if;
  if care and t.num>0 then dn:=dn||app.tm_o('Free vs Year',jsonb_build_array(jsonb_build_object('legend','Year','value',coalesce(yr,0),'color','categoricalGreen'),jsonb_build_object('legend','Free','value',t.num-coalesce(yr,0),'color','categoricalMarigold')));
  elsif need>0 then dn:=dn||app.tm_o('เทียบเป้า',jsonb_build_array(jsonb_build_object('legend','ทำได้','value',round(tot),'color','good'),jsonb_build_object('legend','ขาดอีก','value',round(need),'color','attention'))); end if;
  if not isp and tot>0 and coalesce(need,0)<=0 then dn:=dn||app.tm_o(case when g='AREA' then 'สัดส่วนแต่ละ Area' else 'สัดส่วนแต่ละสาขา' end,(select jsonb_agg(jsonb_build_object('legend',e->>'nm','value',round((e->>'v')::numeric)) order by (e->>'v')::numeric desc) from jsonb_array_elements(rs) e where (e->>'v')::numeric>0)); end if;

  heads:=jsonb_build_array('#',case when g='AREA' then 'Area' else 'สาขา' end)||case when isp then '["ทำได้ / เครื่อง","%ATR"]'::jsonb when money then '["ยอดขาย","จำนวน"]'::jsonb else '["จำนวน","สัดส่วน"]'::jsonb end||case when not isp and hastg then '["%Ach"]'::jsonb else '[]'::jsonb end||case when care then '["Year"]'::jsonb else '[]'::jsonb end||case when hasold then '["MoM"]'::jsonb else '[]'::jsonb end;
  w:=jsonb_build_array(1,case when g='AREA' then 3 else 5 end)||case when isp then '[4,2]'::jsonb when money then '[4,2]'::jsonb else '[2,2]'::jsonb end||case when not isp and hastg then '[2]'::jsonb else '[]'::jsonb end||case when care then '[2]'::jsonb else '[]'::jsonb end||case when hasold then '[3]'::jsonb else '[]'::jsonb end;
  select jsonb_build_array(jsonb_build_object('type','TableRow','style','emphasis','cells',(select jsonb_agg(app.tm_c(h,'{"weight":"Bolder"}'::jsonb||case when i>2 then algn else '{}'::jsonb end) order by i) from jsonb_array_elements_text(heads) with ordinality q(h,i))))||
    jsonb_agg(jsonb_build_object('type','TableRow','cells',jsonb_build_array(app.tm_c(e.i::text),app.tm_c(e.nm,'{"weight":"Bolder"}'))
      ||case when isp then jsonb_build_array(app.tm_c(app.tm_n(e.num)||' / '||app.tm_n(e.den),algn),app.tm_c(coalesce(app.tm_p(e.num/nullif(e.den,0)),'–'),algn||'{"weight":"Bolder"}'||case when e.target is null or e.den<=0 then '{}'::jsonb else jsonb_build_object('color',case when e.num/e.den>=e.target then 'Good' when e.num/e.den>=e.target*.85 then 'Warning' else 'Attention' end) end))
        when money then jsonb_build_array(app.tm_c(app.tm_n(e.amount),algn||'{"weight":"Bolder"}'),app.tm_c(app.tm_n(e.den),algn)) else jsonb_build_array(app.tm_c(app.tm_n(e.den),algn||'{"weight":"Bolder"}'),app.tm_c(app.tm_p(e.den/t.den),algn)) end
      ||case when not isp and hastg then jsonb_build_array(app.tm_c(coalesce(app.tm_p(e.pct),'–'),algn||case when e.pct is null then '{}'::jsonb else jsonb_build_object('color',case when e.pct>=pace then 'Good' when e.pct>=pace*.85 then 'Warning' else 'Attention' end) end)) else '[]'::jsonb end
      ||case when care then jsonb_build_array(app.tm_c(case when e.num>0 then app.tm_p(coalesce(e.yr,0)/e.num) else '–' end,algn)) else '[]'::jsonb end
      ||case when hasold then jsonb_build_array(case when coalesce(e.old,0)<=0 then app.tm_c('–',algn) else app.tm_c(case when e.v>=e.old then '▲ ' else '▼ ' end||app.tm_p(abs(e.v/e.old-1)),algn||jsonb_build_object('color',case when e.v>=e.old then 'Good' else 'Attention' end)) end) else '[]'::jsonb end) order by e.i)
  into rowsj from (select i,q->>'nm' nm,(q->>'num')::numeric num,(q->>'den')::numeric den,(q->>'amount')::numeric amount,(q->>'pct')::numeric pct,(q->>'target')::numeric target,(q->>'v')::numeric v,(q->>'yr')::numeric yr,(q->>'old')::numeric old from jsonb_array_elements(rs) with ordinality z(q,i)) e;

  select count(*) into lack from unnest(app.tm_regions(p_card)) u(fr),generate_series(greatest(m1,(select value::date from public.settings where key='import_from')),p_date,interval '1 day') d where not exists(select 1 from public.import_log l where l.kind='DAILY' and l.status='OK' and l.file_region=u.fr and l.file_date=d::date);
  body:=jsonb_build_array(
    jsonb_build_object('type','Container','style','good','bleed',true,'items',jsonb_build_array(
      app.tm_t(case when p_test then '[ทดสอบ] ' else '' end||p.name||' · '||case when g='AREA' then 'ทุก Area' else case when ar~'^[0-9]+$' then 'Area '||ar else ar end||' รายสาขา' end,'{"size":"Large","weight":"Bolder"}'),
      app.tm_t('สะสม MTD 1–'||app.tm_d(p_date)||' '||extract(year from p_date)::int,'{"size":"Small","spacing":"None"}'))),
    jsonb_build_object('type','ColumnSet','columns',stats))||case when jsonb_array_length(dn)>0 then jsonb_build_array(jsonb_build_object('type','ColumnSet','columns',dn)) else '[]'::jsonb end||
    jsonb_build_array(jsonb_build_object('type','Table','firstRowAsHeaders',true,'showGridLines',false,'columns',(select jsonb_agg(jsonb_build_object('width',x::int) order by i) from jsonb_array_elements_text(w) with ordinality q(x,i)),'rows',rowsj),
      app.tm_t('วันที่ '||app.tm_d(p_date)||' : '||case when isp then app.tm_n(coalesce(y.num,0))||' / '||app.tm_n(coalesce(y.den,0))||case when y.den>0 then ' ('||app.tm_p(y.num/y.den)||')' else '' end when money then app.tm_n(coalesce(y.amount,0))||' บาท · '||app.tm_n(coalesce(y.den,0))||' '||unit else app.tm_n(coalesce(y.den,0))||' '||unit end
        ||case when lack>0 then ' · ข้อมูลเดือนนี้ยังขาด '||lack||' ไฟล์' else '' end,'{"size":"Small","isSubtle":true}'));
  return jsonb_build_object('type','AdaptiveCard','$schema','http://adaptivecards.io/schemas/adaptive-card.json','version','1.5','msteams',jsonb_build_object('width','Full'),'body',body);
end $$;

-- ---------- ส่ง ----------
create function app.teams_post(p_log bigint) returns void language plpgsql security definer set search_path='' as $$
declare l public.teams_log; u text; c jsonb; e text; begin
  select * into l from public.teams_log where id=p_log; select url into u from app.teams_hooks where group_id=l.group_id;
  if u is null then update public.teams_log set status='ERROR',message='ยังไม่ได้ใส่ Webhook',tries=3 where id=p_log; return; end if;
  begin c:=app.teams_card(l.product_id,l.card,l.data_date,l.test); exception when others then e:=sqlerrm; end;
  if e is not null then update public.teams_log set status='ERROR',message='สร้างการ์ดไม่สำเร็จ: '||left(e,200),tries=tries+1 where id=p_log; return; end if;
  if c is null then update public.teams_log set status='SKIPPED',message='ไม่มียอดขายในช่วงนี้' where id=p_log; return; end if;
  if octet_length(c::text)>27000 then update public.teams_log set status='ERROR',message='การ์ดใหญ่เกินที่ Teams รับได้',tries=3 where id=p_log; return; end if;
  update public.teams_log set status='PENDING',message=null,tries=tries+1,req=net.http_post(url:=u,body:=jsonb_build_object('type','message','attachments',jsonb_build_array(jsonb_build_object('contentType','application/vnd.microsoft.card.adaptive','contentUrl',null,'content',c))),headers:='{"Content-Type":"application/json"}'::jsonb,timeout_milliseconds:=20000) where id=p_log;
end $$;
-- อ่านผลที่ Teams ตอบกลับ
create function app.teams_collect() returns void language plpgsql security definer set search_path='' as $$
begin
  update public.teams_log l set status=case when r.status_code between 200 and 299 then 'SENT' else 'ERROR' end,sent_at=case when r.status_code between 200 and 299 then r.created end,
    message=case when r.status_code between 200 and 299 then null else 'Teams ไม่รับ: '||coalesce(r.status_code::text,r.error_msg,'หมดเวลา') end
  from net._http_response r where l.status='PENDING' and r.id=l.req;
  update public.teams_log set status='ERROR',message='ไม่ได้รับคำตอบจาก Teams',tries=3 where status='PENDING' and created_at<now()-interval '1 hour';
end $$;
create function app.teams_as_admin() returns boolean language plpgsql security definer set search_path='' as $$
declare j text; begin
  select json_build_object('sub',a.id,'email',a.email,'role','authenticated')::text into j from auth.users a join public.app_users u on u.email=lower(a.email) where u.role='ADMIN' and u.active and a.email_confirmed_at is not null order by a.id limit 1;
  if j is null then return false; end if; perform set_config('request.jwt.claims',j,true); return true; end $$;
create function app.teams_cards(p_group uuid) returns table(product_id text,card text,ord int) language sql stable set search_path='' as $$
  select p.id,c.card,(p.sort*100+c.o)::int from public.teams_groups g join public.products p on p.active and (g.products is null or p.id=any(g.products))
  cross join lateral (select 'AREA' card,0 o where g.send_area union all
    select 'BRANCH:'||a,row_number() over(order by case when a~'^[0-9]+$' then a::int else 999 end,a)::int from (select distinct area a from public.branches where status='ACTIVE' and area is not null and (g.area is null or area=g.area)) q where g.send_branch) c
  where g.id=p_group $$;
create function app.teams_tick(p_now timestamptz default now()) returns int language plpgsql security definer set search_path='' set statement_timeout='120s' as $$
declare z timestamp:=p_now at time zone 'Asia/Bangkok'; d date:=z::date-1; r record; i bigint; n int:=0;
begin
  if not pg_try_advisory_xact_lock(726200) then return 0; end if;
  perform app.teams_collect(); if not exists(select 1 from public.teams_groups where active and has_hook) then return 0; end if;
  if not app.teams_as_admin() then return 0; end if;
  for r in select g.id gid,g.name,c.*,g.cutoff,(z::time>=g.cutoff) late from public.teams_groups g cross join lateral app.teams_cards(g.id) c
      where g.active and g.has_hook and z::time>=g.send_time
        and not exists(select 1 from public.teams_log l where l.group_id=g.id and l.product_id=c.product_id and l.card=c.card and l.data_date=d and not l.test and (l.status<>'ERROR' or l.tries>=3))
      order by g.name,c.ord loop
    exit when n>=12;     -- ทยอยส่ง ไม่ให้ Teams ปฏิเสธเพราะถี่เกิน
    if r.late or app.tm_wait(r.product_id,r.card,d) is not null then
      if r.late then insert into public.teams_log(group_id,group_name,product_id,card,data_date,status,message,tries) values(r.gid,r.name,r.product_id,r.card,d,'SKIPPED',concat_ws(' · ','ถึงเวลาปิดรอบแล้ว',app.tm_wait(r.product_id,r.card,d)),3)
        on conflict(group_id,product_id,card,data_date) where not test do nothing; end if;
      continue; end if;
    insert into public.teams_log(group_id,group_name,product_id,card,data_date) values(r.gid,r.name,r.product_id,r.card,d) on conflict(group_id,product_id,card,data_date) where not test do update set status='PENDING' returning id into i;
    perform app.teams_post(i); n:=n+1;
  end loop;
  delete from public.teams_log where created_at<now()-interval '90 days';
  return n;
end $$;

-- ---------- หน้าเว็บ (Admin) ----------
create function public.teams_save(p jsonb,p_url text default null) returns uuid language plpgsql security definer set search_path='' as $$
declare v uuid:=nullif(p->>'id','')::uuid; u text:=nullif(trim(p_url),''); a text:=nullif(p->>'area',''); begin
  if not app.is_admin() then raise exception 'เฉพาะ Admin' using errcode='42501'; end if;
  if nullif(trim(p->>'name'),'') is null then raise exception 'ใส่ชื่อกลุ่ม'; end if;
  if a is not null and not exists(select 1 from public.branches where area=a) then raise exception 'ไม่พบ Area %',a; end if;
  if u is not null and u !~* '^https://([a-z0-9-]+\.)+(logic\.azure\.com|powerplatform\.com|powerautomate\.com|webhook\.office\.com)(:443)?/' then raise exception 'URL ไม่ใช่ Webhook ของ Teams'; end if;
  if not((p->>'send_area')::boolean or (p->>'send_branch')::boolean) then raise exception 'เลือกการ์ดอย่างน้อย 1 แบบ'; end if;
  if (p->>'cutoff')::time<=(p->>'send_time')::time then raise exception 'เวลาปิดรอบต้องหลังเวลาส่ง'; end if;
  if v is null then insert into public.teams_groups(name) values(trim(p->>'name')) returning id into v; end if;
  if u is not null then insert into app.teams_hooks values(v,u) on conflict(group_id) do update set url=excluded.url; end if;
  if (p->>'active')::boolean and not exists(select 1 from app.teams_hooks where group_id=v) then raise exception 'ใส่ Webhook ก่อนเปิดใช้งาน'; end if;
  update public.teams_groups set name=trim(p->>'name'),area=a,send_area=(p->>'send_area')::boolean,send_branch=(p->>'send_branch')::boolean,
    products=(select nullif(array_agg(x),'{}') from jsonb_array_elements_text(coalesce(p->'products','[]')) x),send_time=(p->>'send_time')::time,cutoff=(p->>'cutoff')::time,active=(p->>'active')::boolean,
    has_hook=exists(select 1 from app.teams_hooks where group_id=v) where id=v;
  if not found then raise exception 'ไม่พบกลุ่มนี้'; end if; return v; end $$;
create function public.teams_delete(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin if not app.is_admin() then raise exception 'เฉพาะ Admin' using errcode='42501'; end if; delete from public.teams_groups where id=p_id; end $$;
-- ทดสอบส่ง 1 Product ด้วยวันล่าสุดที่ข้อมูลครบ
create function public.teams_test(p_id uuid,p_product text) returns int language plpgsql security definer set search_path='' set statement_timeout='60s' as $$
declare g public.teams_groups; r record; d date; i bigint; n int:=0; begin
  if not app.is_admin() then raise exception 'เฉพาะ Admin' using errcode='42501'; end if;
  select * into g from public.teams_groups where id=p_id; if not coalesce(g.has_hook,false) then raise exception 'ใส่ Webhook และบันทึกก่อน'; end if;
  if (select count(*) from public.teams_log where test and created_at>now()-interval '1 minute')>=12 then raise exception 'ส่งทดสอบถี่เกินไป รอ 1 นาที'; end if;
  for r in select c.card from app.teams_cards(p_id) c where c.product_id=p_product order by c.ord limit 2 loop
    select max(x)::date into d from generate_series(current_date-40,current_date,interval '1 day') x where app.tm_wait(p_product,r.card,x::date) is null; if d is null then continue; end if;
    insert into public.teams_log(group_id,group_name,product_id,card,data_date,test,tries) values(g.id,g.name,p_product,r.card,d,true,2) returning id into i; perform app.teams_post(i); n:=n+1;
  end loop; if n=0 then raise exception 'Product นี้ไม่ได้เลือกไว้ หรือยังไม่มีวันที่ข้อมูลครบ'; end if; return n; end $$;
create function public.teams_status() returns void language plpgsql security definer set search_path='' as $$
begin if not app.is_admin() then raise exception 'เฉพาะ Admin' using errcode='42501'; end if; perform app.teams_collect(); end $$;
create function public.teams_card(p_product text,p_card text,p_date date) returns jsonb language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
begin if not app.is_admin() then raise exception 'เฉพาะ Admin' using errcode='42501'; end if; return app.teams_card(p_product,p_card,p_date); end $$;
revoke all on all functions in schema app from public,anon,authenticated;
grant execute on function app.is_admin(),app.my_branches(),app.can_product(text) to authenticated;
revoke all on function public.teams_save(jsonb,text),public.teams_delete(uuid),public.teams_test(uuid,text),public.teams_status(),public.teams_card(text,text,date) from public,anon,authenticated;
grant execute on function public.teams_save(jsonb,text),public.teams_delete(uuid),public.teams_test(uuid,text),public.teams_status(),public.teams_card(text,text,date) to authenticated;
commit;
do $$ begin if exists(select 1 from pg_extension where extname='pg_cron') then perform cron.schedule('teams-report','*/5 * * * *','select app.teams_tick()'); end if; end $$;
