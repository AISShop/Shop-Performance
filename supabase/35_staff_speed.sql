-- รันต่อจาก 34 : หน้าพนักงานช้า เพราะตัวกรอง "เฉพาะตัวเอง" ถูกคิดซ้ำทุกแถว ให้คิดครั้งเดียวต่อการเรียก
do $$ declare d text; r text[]; begin
  foreach r slice 1 in array array[
    ['staff_activity','','(app.self_id() is null or r.mid=app.self_id())','(v_self is null or r.mid=v_self)'],
    ['staff_list','','(app.self_id() is null or p.mid=app.self_id())','(v_self is null or p.mid=v_self)']] loop
    select pg_get_functiondef(p.oid) into strict d from pg_proc p where p.proname=r[1] and p.pronamespace='public'::regnamespace;
    if (length(d)-length(replace(d,r[3],'')))/length(r[3])<>1 or position(E'#variable_conflict use_column\nbegin' in d)=0 then raise exception 'ไม่พบจุดแก้ %',r[1]; end if;
    execute replace(replace(d,r[3],r[4]),E'#variable_conflict use_column\nbegin',E'#variable_conflict use_column\ndeclare v_self text:=app.self_id();\nbegin');
  end loop; end $$;
-- สิทธิ์ Product เช็กครั้งเดียว ไม่เช็กซ้ำทุกแถวขาย
do $$ declare d text; r text[]; begin
  select pg_get_functiondef(p.oid) into strict d from pg_proc p where p.proname='staff_activity' and p.pronamespace='public'::regnamespace;
  foreach r slice 1 in array array[
    ['  with ro as (select r.user_name u','  with pp as materialized (select q.id,q.target_unit from public.products q where q.active and app.can_product(q.id)),'||E'\n  ro as materialized (select r.user_name u'],
    ['left join public.products p on p.id=x.product_id','left join pp p on p.id=x.product_id'],
    ['(x.product_id=''DEVICE'' or (p.active and app.can_product(p.id)))','(x.product_id=''DEVICE'' or p.id is not null)']] loop
    if (length(d)-length(replace(d,r[1],'')))/length(r[1])<>1 then raise exception 'ไม่พบจุดแก้ %',r[1]; end if; d:=replace(d,r[1],r[2]);
  end loop; execute d; end $$;
