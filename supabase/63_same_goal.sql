-- Product ที่วัดเป็น % (%ATR) : ใช้เป้าเดียวกันทุกระดับ Area / สาขา / พนักงาน เสมอ รวม Product ที่เพิ่มใหม่
update public.products set goal_at='{AREA,BRANCH,STAFF}' where target_unit='PCT' and not goal_at @> array['AREA','BRANCH','STAFF'];
alter table public.products add constraint products_pct_goal_all check(target_unit<>'PCT' or goal_at @> array['AREA','BRANCH','STAFF']);
