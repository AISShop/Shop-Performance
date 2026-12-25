-- รันต่อจาก 07 : นับเฉพาะสาขาที่ Admin เพิ่มเอง รหัสที่ไม่อยู่ในรายชื่อไม่ถูกสร้างและไม่เตือน
do $$ declare d text:=pg_get_functiondef('public.import_commit(uuid,integer,text)'::regprocedure); a int; b int; k text;
begin
  foreach k in array array['    -- สาขาใหม่รอ Admin ยืนยันก่อนขึ้นรายงาน','    insert into public.branches(code,name,region_code,status)'] loop
    a:=position(k in d); if a=0 then raise exception 'ไม่พบ "%"',k; end if;
    b:=position('get diagnostics new_b=row_count;' in substr(d,a)); if b=0 then raise exception 'ไม่พบจุดจบ'; end if;
    d:=left(d,a-1)||substr(d,a+b-1+length('get diagnostics new_b=row_count;')+1);
  end loop;
  if d like '%PENDING%' then raise exception 'ยังมีจุดสร้างสาขา'; end if;
  execute d;
end $$;
-- เพิ่มสาขาทีหลัง : เติมภาคของไฟล์จากข้อมูลที่มีอยู่ ยอดย้อนหลังจึงขึ้นทันที
create or replace function app.branch_fill() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.file_region is null then
    select l.file_region,coalesce(new.region_code,l.region_code) into new.file_region,new.region_code from public.sales_lines l where l.location_code=new.code order by l.file_date desc limit 1;
  end if;
  return new; end $$;
revoke all on function app.branch_fill() from public;
drop trigger if exists branch_fill on public.branches;
create trigger branch_fill before insert on public.branches for each row execute function app.branch_fill();
delete from public.branches where status in('PENDING','EXCLUDED') and name='สาขาใหม่ '||code;
update public.import_log set message=null where message like 'พบสาขาใหม่%';
