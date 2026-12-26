-- รันต่อจาก 30 : แถบใน Teams บางและตั้งความหนาไม่ได้ จึงซ้อน 3 แถบชิดกันให้เป็นแท่ง
begin;
do $$ declare d text:=pg_get_functiondef('app.tm_bar(text,text,text,numeric)'::regprocedure); begin
  if position('select jsonb_build_array(' in d)=0 then raise exception 'ไม่พบจุดแก้ tm_bar'; end if;
  execute replace(d,'FUNCTION app.tm_bar(','FUNCTION app.tm_bar1(');
end $$;
create or replace function app.tm_bar(nm text,v text,col text,pc numeric) returns jsonb language sql immutable set search_path='' as $$
  select b||jsonb_build_array(x,x) from (select b,(b->1)||'{"spacing":"None","fallback":"drop"}'::jsonb x from (select app.tm_bar1(nm,v,col,pc) b) q) w $$;
revoke all on function app.tm_bar1(text,text,text,numeric),app.tm_bar(text,text,text,numeric) from public,anon,authenticated;
commit;
