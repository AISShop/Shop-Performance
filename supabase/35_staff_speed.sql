-- รันต่อจาก 34 : หน้าพนักงานช้า เพราะตัวกรอง "เฉพาะตัวเอง" ถูกคิดซ้ำทุกแถว ให้คิดครั้งเดียวต่อการเรียก
do $$ declare d text; r text[]; begin
  foreach r slice 1 in array array[
    ['staff_activity','','(app.self_id() is null or r.mid=app.self_id())','(v_self is null or r.mid=v_self)'],
    ['staff_list','','(app.self_id() is null or p.mid=app.self_id())','(v_self is null or p.mid=v_self)']] loop
    select pg_get_functiondef(p.oid) into strict d from pg_proc p where p.proname=r[1] and p.pronamespace='public'::regnamespace;
    if (length(d)-length(replace(d,r[3],'')))/length(r[3])<>1 or position(E'#variable_conflict use_column\nbegin' in d)=0 then raise exception 'ไม่พบจุดแก้ %',r[1]; end if;
    execute replace(replace(d,r[3],r[4]),E'#variable_conflict use_column\nbegin',E'#variable_conflict use_column\ndeclare v_self text:=app.self_id();\nbegin');
  end loop; end $$;
