-- รันต่อจาก 33 : ส่งพื้นที่ที่ตัวเองได้รับสิทธิ์ให้หน้าเว็บแสดงว่ากำลังดูที่ไหน (เห็นเฉพาะของตัวเอง)
do $$ declare d text:=pg_get_functiondef('public.my_access()'::regprocedure); a text:='''self'',m.self_id,'; begin
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'ไม่พบจุดแก้ my_access'; end if;
  execute replace(d,a,a||'''scopes'',(select coalesce(jsonb_agg(jsonb_build_array(s.scope_type,s.scope_code) order by s.scope_type,s.scope_code),''[]''::jsonb) from public.user_scopes s where s.email=m.email),'); end $$;
