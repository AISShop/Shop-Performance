-- รันต่อจาก 69 : MoM ของ Product ที่วัด %ATR = %ATR เดือนนี้ ÷ %ATR เดือนก่อน - 1 (เดิมเทียบจำนวน) ใช้เหมือนกันทุก Product %ATR ทั้งบนเว็บและการ์ด Teams
--   base_atr = %ATR รายสาขาของเดือนก่อนเริ่มระบบ (ไม่มีไฟล์ Daily) · den = จำนวนเครื่องไว้ถ่วงน้ำหนักเป็นราย Area / ทั่วประเทศ · ตัวข้อมูลใส่ในฐานข้อมูลเท่านั้น ไม่เก็บใน repo
begin;
create table public.base_atr(product_id text not null references public.products(id) on delete cascade,month date not null,location_code text not null references public.branches(code) on update cascade,
  pct numeric not null check(pct>=0),den numeric not null check(den>0),primary key(product_id,month,location_code));
alter table public.base_atr enable row level security; revoke all on public.base_atr from public,anon,authenticated;
create function app.base_pct(p_product text,p_month date,p_group text,p_series text,p_location text,p_area text) returns table(key text,pct numeric) language sql stable security definer set search_path='' as $$
  select case p_group when 'ALL' then 'ALL' when 'AREA' then coalesce(b.area,'-') else b.code end,sum(t.pct*t.den)/sum(t.den) from public.base_atr t join public.branches b on b.code=t.location_code
  where t.product_id=p_product and t.month=p_month and p_series is null and p_group in('ALL','AREA','BRANCH') and app.self_id() is null and app.can_product(p_product) and b.status not in('PENDING','EXCLUDED')
    and b.code in(select app.my_branches()) and (p_location is null or b.code=p_location) and (p_area is null or coalesce(b.area,'-')=p_area) group by 1 $$;
-- เดือนที่มีฐานใช้ฐาน (ทั้งเดือน) เดือนอื่นใช้ข้อมูลจริงช่วงวันเดียวกัน
create function app.old_pct(p_product text,p_from date,p_to date,p_group text,p_series text,p_location text,p_area text) returns table(key text,pct numeric) language plpgsql stable security definer set search_path='' as $$
begin
  if exists(select 1 from public.base_atr t where t.product_id=p_product and t.month=p_from) then return query select b.key,b.pct from app.base_pct(p_product,p_from,p_group,p_series,p_location,p_area) b; return; end if;
  return query select r.key,r.pct from app.report_full(p_product,p_from,p_to,p_group,p_series,null,p_location,p_area) r where r.den>0; end $$;
revoke all on function app.base_pct(text,date,text,text,text,text),app.old_pct(text,date,date,text,text,text,text) from public,anon,authenticated;
create function public.report_base(p_product text,p_month date,p_group text default 'AREA',p_series text default null,p_location text default null,p_area text default null) returns table(key text,pct numeric)
  language sql stable security definer set search_path='' set statement_timeout='30s' as $$ select b.key,round(b.pct,4) from app.base_pct(p_product,p_month,p_group,p_series,p_location,p_area) b $$;
revoke all on function public.report_base(text,date,text,text,text,text) from public,anon; grant execute on function public.report_base(text,date,text,text,text,text) to authenticated;
create or replace function public.report_mom(p_product text,p_from date,p_to date,p_old_from date,p_old_to date,p_group text default 'AREA',p_series text default null,p_location text default null,p_area text default null)
returns table(key text,mom numeric) language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
#variable_conflict use_column
begin
  if exists(select 1 from public.products p where p.id=p_product and p.target_unit='PCT') then
    return query select a.key,round(a.pct/b.pct-1,3) from app.report_full(p_product,p_from,p_to,p_group,p_series,null,p_location,p_area) a join app.old_pct(p_product,p_old_from,p_old_to,p_group,p_series,p_location,p_area) b on b.key=a.key and b.pct>0 where a.den>0 and a.pct is not null order by 1; return; end if;
  return query select a.key,round(a.v/b.v-1,3) from (select r.key,case r.target_unit when 'BAHT' then r.amount else r.den end v from app.report_full(p_product,p_from,p_to,p_group,p_series,null,p_location,p_area) r) a
    join (select r.key,case r.target_unit when 'BAHT' then r.amount else r.den end v from app.report_full(p_product,p_old_from,p_old_to,p_group,p_series,null,p_location,p_area) r) b on b.key=a.key and b.v>0 order by 1; end $$;
do $$ declare d text; r text[]; begin
  foreach r slice 1 in array array[
    ['public.report_batch(jsonb)',$q$'report_mom',$q$,$q$'report_mom','report_base',$q$],
    ['app.teams_card(text,text,date,boolean)','hasold:=coalesce(hasold,false) and coalesce(old,0)>0;',$q$hasold:=coalesce(hasold,false) and coalesce(old,0)>0;
  if isp then tot:=t.num/nullif(t.den,0); old:=(select q.pct from app.old_pct(p_product,o1,o2,'ALL',null,null,ar) q); hasold:=coalesce(old,0)>0 and tot is not null; end if;$q$]] loop
    d:=pg_get_functiondef(r[1]::regprocedure); if (length(d)-length(replace(d,r[2],'')))/length(r[2])<>1 then raise exception 'ไม่พบจุดแก้ %',r[1]; end if; execute replace(d,r[2],r[3]); end loop; end $$;
commit;
