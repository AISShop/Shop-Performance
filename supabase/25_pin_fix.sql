-- รหัสพนักงาน (PIN) : เติมให้ครบแม้ไฟล์ Care Plus เข้าก่อนไฟล์ขาย และใช้รูปแบบเดียวกันทั้งระบบ (ไม่มี 0 นำหน้า)
create or replace function app.pin_norm() returns trigger language plpgsql set search_path='' as $$
begin
  if tg_table_name='staff' then if new.emp_code ~ '^0+[0-9]+$' then new.emp_code:=coalesce(nullif(ltrim(new.emp_code,'0'),''),'0'); end if;
  elsif new.pin ~ '^0+[0-9]+$' then new.pin:=coalesce(nullif(ltrim(new.pin,'0'),''),'0'); end if;
  return new;
end $$;
revoke all on function app.pin_norm() from public,anon,authenticated;
drop trigger if exists pin_norm on public.staff;
create trigger pin_norm before insert or update of emp_code on public.staff for each row execute function app.pin_norm();
drop trigger if exists pin_norm on public.roster;
create trigger pin_norm before insert or update of pin on public.roster for each row execute function app.pin_norm();

-- เดิม : คนที่ Care Plus มาก่อนด้วยวันที่ใหม่กว่า จะไม่ได้รหัสจากไฟล์ขาย
do $do$ declare d text; a text; b text; begin
  select pg_get_functiondef('public.import_commit(uuid,integer,text)'::regprocedure) into d;
  a:=$x$order by lower(r->>19),n desc
      on conflict(id) do update set emp_code=coalesce(excluded.emp_code,staff.emp_code),last_branch=excluded.last_branch,last_seen=excluded.last_seen
      where staff.last_seen is null or staff.last_seen<=excluded.last_seen;$x$;
  b:=$x$order by lower(r->>19),(r->>17 is null),n desc
      on conflict(id) do update set emp_code=case when staff.last_seen>excluded.last_seen then coalesce(staff.emp_code,excluded.emp_code) else coalesce(excluded.emp_code,staff.emp_code) end,
        last_branch=case when staff.last_seen>excluded.last_seen then staff.last_branch else excluded.last_branch end,last_seen=greatest(staff.last_seen,excluded.last_seen);$x$;
  if position(a in d)=0 then raise exception 'import_commit ไม่ตรงกับที่คาด'; end if;
  execute replace(d,a,b);
end $do$;

update public.staff set emp_code=emp_code where emp_code ~ '^0+[0-9]+$';
update public.roster set pin=pin where pin ~ '^0+[0-9]+$';
select app.link_staff();
