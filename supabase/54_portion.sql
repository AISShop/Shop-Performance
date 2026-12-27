-- รันต่อจาก 53 : แต่ละ Product เลือกได้ว่าระดับไหนวัดกับเป้า ระดับที่ไม่วัดแสดงเป็นสัดส่วน (Portion) ของระดับบน 1 ขั้น
--   พนักงาน = % ของสาขา · สาขา = % ของ Area · Area = % ของทั่วประเทศ (เท่าที่ผู้ใช้คนนั้นมีสิทธิ์เห็น)
--   ยอดที่ใช้คิด : เป้าเป็นบาท = ยอดขาย · เป้าเป็น % = จำนวนรายการที่ทำได้ · นอกนั้น = จำนวน
begin;
alter table public.products add column goal_at text[] not null default '{AREA,BRANCH,STAFF}' check(goal_at<@array['AREA','BRANCH','STAFF']);
update public.products set goal_at='{AREA,BRANCH}' where id in('TABLET','WATCH','FINANCE');
update public.products set goal_at='{}' where method in('ORDER_PREFIX','BRAND');
-- ส่งเฉพาะสัดส่วน ไม่ส่งยอดของระดับบน · ผู้ใช้แบบเห็นเฉพาะตัวเอง เทียบกับยอดรวมของสาขาที่ตัวเองขาย
create function public.report_share(p_product text,p_from date,p_to date,p_group text default 'STAFF',p_series text default null,p_location text default null,p_area text default null)
returns table(key text,share numeric) language plpgsql stable security definer set search_path='' set statement_timeout='30s' as $$
#variable_conflict use_column
declare v_self text:=app.self_id(); v_hide text[]:=case when p_group='STAFF' and v_self is null then app.hidden_staff(p_from,p_to) else '{}' end; p public.products; begin
  if not app.can_product(p_product) then raise exception 'ไม่มีสิทธิ์ดู Product นี้' using errcode='42501'; end if;
  if p_group not in('ALL','AREA','BRANCH','STAFF') then raise exception 'p_group ไม่ถูกต้อง'; end if;
  if p_group='STAFF' and not coalesce((app.me()).see_person,false) then raise exception 'ไม่มีสิทธิ์ดูรายบุคคล' using errcode='42501'; end if;
  select * into p from public.products where id=p_product and active;
  return query
  with f as materialized (select x.location_code lc,coalesce(b.area,'-') ar,coalesce(sm.main_id,x.staff_id) sid,to_char(x.sale_date,'@YYYYMM') mo,sum(case p.target_unit when 'BAHT' then x.amount when 'PCT' then x.num else x.den end) v
      from public.facts x join public.branches b on b.code=x.location_code left join public.staff sm on sm.id=x.staff_id
      where b.status not in('PENDING','EXCLUDED') and b.code in(select app.my_branches()) and x.product_id=p.id and x.sale_date between p_from and p_to and (p_series is null or x.series=p_series)
        and (x.src_region<>'CARE' or x.sale_date<(select value::date from public.settings where key='import_from') or exists(select 1 from public.import_log g where g.kind='DAILY' and g.status='OK' and g.file_region=b.file_region and g.file_date=x.sale_date))
      group by 1,2,3,4),
  g as (select f.*,case p_group when 'ALL' then 'ALL' when 'AREA' then ar when 'BRANCH' then lc else sid||'@'||lc end k,
      case when p_group='STAFF' or v_self is not null then lc when p_group='BRANCH' then ar else 'ALL' end up from f),
  t as (select up,sum(v) v from g group by 1),
  n as (select k,up,sum(v) v from g where (v_self is null or sid=v_self) and (p_group<>'STAFF' or sid||mo<>all(v_hide)) and (p_location is null or lc=p_location) and (p_area is null or ar=p_area) group by 1,2)
  select n.k,round(sum(n.v)/nullif(sum(t.v),0),4) from n join t using(up) group by 1 order by 1; end $$;
revoke all on function public.report_share(text,date,date,text,text,text,text) from public,anon;
grant execute on function public.report_share(text,date,date,text,text,text,text) to authenticated;
commit;
