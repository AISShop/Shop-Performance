-- รันต่อจาก 61 : เรียกรายงานหลายรายการในครั้งเดียว ลดจำนวนรอบที่มือถือต้องคุยกับเซิร์ฟเวอร์
--   security invoker : ทุกฟังก์ชันข้างในตรวจสิทธิ์ของผู้เรียกเองเหมือนเรียกทีละตัว · เรียกได้เฉพาะชื่อในรายการ · ข้อผิดพลาดแยกเป็นรายการ
create or replace function public.report_batch(c jsonb) returns jsonb language plpgsql stable security invoker set search_path='' set statement_timeout='30s' as $$
declare x jsonb; o jsonb:='[]'; r jsonb; f text; a text; begin
  if jsonb_typeof(c)<>'array' or jsonb_array_length(c)>12 then raise exception 'คำขอไม่ถูกต้อง' using errcode='22023'; end if;
  for x in select v from jsonb_array_elements(c) v loop
    f:=x->>'f';
    if f is null or f<>all(array['report','report_month','report_month_den','report_share','report_mom','report_goal','report_part','report_models']) then raise exception 'คำขอไม่ถูกต้อง' using errcode='22023'; end if;
    begin
      select string_agg(format('%I=>%L',e.key,e.value),',' order by e.key) into a from jsonb_each_text(x->'a') e;
      execute format('select coalesce(jsonb_agg(to_jsonb(t) order by %s),''[]'') from public.%I(%s) t',case when f='report_models' then 't.amount desc,t.model' else 't.key' end,f,a) into r;
      o:=o||jsonb_build_array(jsonb_build_object('d',r));
    exception when others then o:=o||jsonb_build_array(jsonb_build_object('e',jsonb_build_object('code',sqlstate,'message',sqlerrm))); end;
  end loop; return o; end $$;
revoke all on function public.report_batch(jsonb) from public,anon;
grant execute on function public.report_batch(jsonb) to authenticated;
