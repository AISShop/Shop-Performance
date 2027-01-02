-- รันต่อจาก 80 : จำผลรายงานที่คำนวณแล้ว เปิดหน้าเดิมซ้ำไม่ต้องคำนวณใหม่ · ข้อมูลเปลี่ยนเมื่อไร ผลที่จำไว้เลิกใช้ทันที
create unlogged table if not exists app.rc(k text primary key,ctx text not null,v jsonb not null,at timestamptz not null default now());
create table if not exists app.rc_ver(x bigint primary key,at timestamptz not null default now());
alter table app.rc enable row level security; alter table app.rc_ver enable row level security;
revoke all on app.rc,app.rc_ver from public,anon,authenticated;

-- ตารางที่รายงานใช้ถูกแก้ = เพิ่ม 1 แถวต่อการบันทึก (เห็นพร้อมกับข้อมูลใหม่ ไม่ต้องรอคิวกัน)
create or replace function app.rc_bump() returns trigger language plpgsql security definer set search_path to '' as $f$ begin insert into app.rc_ver(x) values(txid_current()) on conflict do nothing; return null; end $f$;
do $do$ declare t text; begin foreach t in array array['public.facts','app.facts_pack','app.save_days','app.save_pack','app.frozen','app.care_brand','public.model_facts','public.care_orders','public.staff','public.staff_types','public.roster','public.staff_events','public.settings','public.import_log','public.products','public.product_models','public.product_series','public.product_pay_types','public.non_device_brands','public.targets','public.user_scopes','public.branches','public.app_users','public.base_atr'] loop
  execute format('create or replace trigger rc_bump after insert or update or delete or truncate on %s for each statement execute function app.rc_bump()',t); end loop; end $do$;

-- กุญแจ = สิทธิ์ของผู้ใช้คนนั้นทั้งแถว + รุ่นของข้อมูล + วันที่ : คนละสิทธิ์ใช้ผลร่วมกันไม่ได้
create or replace function app.rc_ctx() returns text language sql stable security definer set search_path to '' as $f$
  select md5(m::text||'|'||(select count(*)||'.'||coalesce(sum(x),0) from app.rc_ver)||'|'||current_date||'|'||(now() at time zone 'Asia/Bangkok')::date) from app.me() m where m.email is not null $f$;
create or replace function app.rc_get(p_k text[]) returns table(k text,v jsonb) language sql stable security definer set search_path to '' as $f$ select r.k,r.v from app.rc r where r.k=any(p_k) $f$;
create or replace function app.rc_put(p_ctx text,p_k text[],p_v jsonb[]) returns void language plpgsql security definer set search_path to '' as $f$ begin
  if p_ctx is distinct from app.rc_ctx() then return; end if;   -- ข้อมูลเปลี่ยนระหว่างคำนวณ : ไม่จำ
  insert into app.rc(k,ctx,v) select q.k,p_ctx,q.v from unnest(p_k,p_v) q(k,v) order by 1 on conflict do nothing;
  if random()<.04 then delete from app.rc r where r.k in(select z.k from app.rc z where z.at<now()-interval '6 hours' order by z.k limit 500 for update skip locked); delete from app.rc_ver r where r.x in(select z.x from app.rc_ver z where z.at<now()-interval '2 days' order by z.x limit 500 for update skip locked); end if;
exception when others then null; end $f$;
revoke all on function app.rc_bump(),app.rc_ctx(),app.rc_get(text[]),app.rc_put(text,text[],jsonb[]) from public,anon,authenticated;
grant execute on function app.rc_ctx(),app.rc_get(text[]),app.rc_put(text,text[],jsonb[]) to authenticated;

create or replace function public.report_batch(c jsonb) returns jsonb language plpgsql volatile set search_path to '' set statement_timeout to '30s' as $f$
declare x jsonb; o jsonb:='[]'; r jsonb; f text; a text; t text; h jsonb:='{}'; z text; nk text[]:='{}'; nv jsonb[]:='{}'; begin
  if jsonb_typeof(c)<>'array' or jsonb_array_length(c)>12 then raise exception 'คำขอไม่ถูกต้อง' using errcode='22023'; end if;
  t:=app.rc_ctx();
  if t is not null then select coalesce(jsonb_object_agg(g.k,g.v),'{}') into h from app.rc_get((select array_agg(md5(t||v::text)) from jsonb_array_elements(c) v)) g; end if;
  for x in select v from jsonb_array_elements(c) v loop
    f:=x->>'f';
    if f is null or f<>all(array['report','report_month','report_month_den','report_share','report_mom','report_base','report_split','report_goal','report_part','report_models']) then raise exception 'คำขอไม่ถูกต้อง' using errcode='22023'; end if;
    z:=md5(t||x::text);
    if z is not null and h?z then o:=o||jsonb_build_array(jsonb_build_object('d',h->z)); continue; end if;
    begin
      select string_agg(format('%I=>%L',e.key,e.value),',' order by e.key) into a from jsonb_each_text(x->'a') e;
      execute format('select coalesce(jsonb_agg(to_jsonb(t) order by %s),''[]'') from public.%I(%s) t',case when f='report_models' then 't.amount desc,t.model' else 't.key' end,f,a) into r;
      o:=o||jsonb_build_array(jsonb_build_object('d',r)); if z is not null and not z=any(nk) then nk:=nk||z; nv:=nv||r; end if;
    exception when others then o:=o||jsonb_build_array(jsonb_build_object('e',jsonb_build_object('code',sqlstate,'message',sqlerrm))); end;
  end loop;
  if cardinality(nk)>0 then perform app.rc_put(t,nk,nv); end if;
  return o; end $f$;
