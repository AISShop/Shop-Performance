-- รันต่อจาก 05 : ไม่เก็บชื่อ-นามสกุล ใช้เฉพาะ User Name และ PIN ID (SALE_EMPLOYEE_CODE)
begin;
do $$
declare d text; i int; p text[]; f text;
  fs text[]:=array['public.import_commit(uuid,integer,text)','public.import_rows(uuid,jsonb,text)','public.my_access()','public.report(text,date,date,text,text,text,text,text)','public.staff_activity(date,date,text,text,text)'];
begin
  foreach f in array fs loop
    d:=pg_get_functiondef(f::regprocedure);
    p:=case when f like '%import_commit%' then array['(id,emp_code,name,last_branch,last_seen)','(id,emp_code,last_branch,last_seen)','r->>17,r->>18,r->>0','r->>17,r->>0','name=coalesce(excluded.name,staff.name),','']
      -- ถ้าตัวดึงไฟล์รุ่นเก่ายังส่งชื่อมา ตัดทิ้งก่อนบันทึก
      when f like '%import_rows%' then array['select p_batch,e from','select p_batch,jsonb_set(e,''{18}'',''null''::jsonb,false) from']
      when f like '%my_access%' then array['''name'',m.full_name,','']
      when f like '%report(%' then array['target_unit text, area text)','target_unit text, area text, pin text)','case when p_group<>''ALL'' then z.ar end','case when p_group<>''ALL'' then z.ar end,case when p_group=''STAFF'' then s.emp_code end']
      else array['region text, counts jsonb)','region text, counts jsonb, pin text)','coalesce(j.o,''{}''::jsonb) from','coalesce(j.o,''{}''::jsonb),(select s.emp_code from public.staff s where s.id=ro.mid) from'] end;
    for i in 1..array_length(p,1) by 2 loop
      if position(p[i] in d)=0 then raise exception 'ไม่พบ "%" ใน %',p[i],f; end if;
      d:=replace(d,p[i],p[i+1]);
    end loop;
    if f like '%report(%' or f like '%staff_activity%' then execute 'drop function '||f; end if;
    execute d;
    if f like '%report(%' or f like '%staff_activity%' then execute 'revoke all on function '||f||' from public,anon,authenticated'; execute 'grant execute on function '||f||' to authenticated'; end if;
  end loop;
end $$;
alter table public.staff drop column name;
alter table public.app_users drop column full_name;
delete from app.stage;
commit;
