-- รันต่อจาก 68 : User ทดสอบ (ชื่อขึ้นต้น test / dummy หรือ demo ตามด้วยตัวเลข) ยอดนับรวมในสาขา / Area / ทั่วประเทศ แต่ไม่แสดงเป็นรายบุคคลทุกหน้า
begin;
create or replace function app.test_user(u text) returns boolean language sql immutable set search_path='' as $$ select coalesce(u ~* '^(test|dummy)|^demo[0-9]*$',false) $$;
revoke all on function app.test_user(text) from public,anon,authenticated;
do $$ declare d text; r text[]; begin
  foreach r slice 1 in array array[
    ['app.hidden_staff(date,date)','where s.hide or s.gone',$q$where s.hide or s.gone
    or false) || (select coalesce(array_agg(distinct coalesce(t.main_id,t.id)||to_char(m,'@YYYYMM')),'{}') from generate_series(date_trunc('month',a),z,interval '1 month') m,public.staff t where app.test_user(coalesce(t.main_id,t.id))$q$],
    ['app.staff_at(date)','t.code,t.hide_person,','t.code,t.hide_person or app.test_user(r.user_name),'],
    ['app.staff_month(date)',$q$where x.staff_id<>'' and$q$,$q$where x.staff_id<>'' and not app.test_user(coalesce(s.main_id,x.staff_id)) and$q$]] loop
    d:=pg_get_functiondef(r[1]::regprocedure); if (length(d)-length(replace(d,r[2],'')))/length(r[2])<>1 then raise exception 'ไม่พบจุดแก้ %',r[1]; end if; d:=replace(d,r[2],r[3]);
    if r[1] like 'app.hidden%' then d:=replace(replace(d,E'select coalesce(array_agg(s.mid',E'select (select coalesce(array_agg(s.mid'),E'\n    or false)',')'); d:=replace(d,'app.test_user(coalesce(t.main_id,t.id))','app.test_user(coalesce(t.main_id,t.id)))'); end if;
    execute d; end loop; end $$;
commit;
