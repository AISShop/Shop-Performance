-- รันต่อจาก 19 : Staff Type ที่ไม่แสดงรายบุคคล (Mgr, Sup) ยอดยังนับรวมในสาขา / Area / ทั่วประเทศ
begin;
alter table public.staff_types add column hide_person boolean not null default false;
insert into public.staff_types(code,name,show_tag,sort,hide_person) values('MGR','Mgr',false,4,true),('SUP','Sup',false,5,true);
create function app.hidden_staff() returns text[] language sql stable security definer set search_path='' as $$
  select coalesce(array_agg(app.roster_main(r.user_name,r.pin)),'{}') from public.roster r join public.staff_types t on t.code=r.staff_type and t.hide_person $$;
revoke all on function app.hidden_staff() from public,anon,authenticated;
do $$ declare d text; r text[]; f text; begin
  foreach r slice 1 in array array[
    ['public.report(text,date,date,text,text,text,text,text)','declare p public.products;','declare v_hide text[]:=case when p_group=''STAFF'' then app.hidden_staff() else ''{}'' end; p public.products;'],
    ['public.report(text,date,date,text,text,text,text,text)','where x.sale_date between p_from and p_to and','where (p_group<>''STAFF'' or coalesce(sm.main_id,x.staff_id)<>all(v_hide)) and x.sale_date between p_from and p_to and'],
    ['public.report_days(text,date,date,text,text,text,text,text)','declare p public.products;','declare v_hide text[]:=case when p_group=''STAFF'' then app.hidden_staff() else ''{}'' end; p public.products;'],
    ['public.report_days(text,date,date,text,text,text,text,text)','where x.sale_date between p_from and p_to and','where (p_group<>''STAFF'' or coalesce(sm.main_id,x.staff_id)<>all(v_hide)) and x.sale_date between p_from and p_to and'],
    ['public.staff_activity(date,date,text,text,text)','where b.status=''ACTIVE'' and','where not exists(select 1 from public.staff_types h where h.code=r.staff_type and h.hide_person) and b.status=''ACTIVE'' and'],
    ['public.staff_list()','where b.status=''ACTIVE'' and','where not exists(select 1 from public.staff_types h where h.code=r.staff_type and h.hide_person) and b.status=''ACTIVE'' and']] loop
    d:=pg_get_functiondef(r[1]::regprocedure);
    if (length(d)-length(replace(d,r[2],'')))/length(r[2])<>1 then raise exception 'ไม่พบจุดแก้ %',r[1]; end if; execute replace(d,r[2],r[3]);
  end loop; end $$;
commit;
