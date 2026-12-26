-- รันต่อจาก 28 : Webhook ทดสอบแยกจากของจริง การส่งทดสอบใช้ช่องนี้เท่านั้น ไม่มีทางไปเข้ากลุ่มจริง
begin;
create table app.teams_test_hook(one boolean primary key default true check(one), url text not null);
alter table app.teams_test_hook enable row level security;
revoke all on app.teams_test_hook from public,anon,authenticated;
-- ใส่ URL = บันทึก, ไม่ใส่ = ถามว่าบันทึกไว้แล้วหรือยัง (ไม่คืน URL ออกมา)
create function public.teams_test_hook(p_url text default null) returns boolean language plpgsql security definer set search_path='' as $$
declare u text:=nullif(trim(p_url),''); begin
  if not app.is_admin() then raise exception 'เฉพาะ Admin' using errcode='42501'; end if;
  if u is not null then
    if u !~* '^https://([a-z0-9-]+\.)+(logic\.azure\.com|powerplatform\.com|powerautomate\.com|webhook\.office\.com)(:443)?/' then raise exception 'URL ไม่ใช่ Webhook ของ Teams'; end if;
    if exists(select 1 from app.teams_hooks where url=u) then raise exception 'URL นี้เป็นของกลุ่มจริง ใช้ Webhook ของกลุ่มทดสอบ'; end if;
    insert into app.teams_test_hook(url) values(u) on conflict(one) do update set url=excluded.url;
  end if;
  return exists(select 1 from app.teams_test_hook); end $$;
revoke all on function public.teams_test_hook(text) from public,anon,authenticated;
grant execute on function public.teams_test_hook(text) to authenticated;
do $$ declare d text; r text[]; begin
  foreach r slice 1 in array array[
    ['app.teams_post(bigint)','select url into u from app.teams_hooks where group_id=l.group_id;','if l.test then select url into u from app.teams_test_hook; else select url into u from app.teams_hooks where group_id=l.group_id; end if;'],
    ['public.teams_test(uuid,text)','if not coalesce(g.has_hook,false) then raise exception ''ใส่ Webhook และบันทึกก่อน''; end if;','if g.id is null then raise exception ''ไม่พบกลุ่มนี้''; end if; if not exists(select 1 from app.teams_test_hook) then raise exception ''ใส่ Webhook ทดสอบและบันทึกก่อน''; end if;'],
    ['public.teams_save(jsonb,text)','if not((p->>''send_area'')::boolean','if u is not null and exists(select 1 from app.teams_test_hook where url=u) then raise exception ''URL นี้เป็น Webhook ทดสอบ ใช้ของกลุ่มจริง''; end if; if not((p->>''send_area'')::boolean']] loop
    d:=pg_get_functiondef(r[1]::regprocedure);
    if (length(d)-length(replace(d,r[2],'')))/length(r[2])<>1 then raise exception 'ไม่พบจุดแก้ %',r[1]; end if; execute replace(d,r[2],r[3]);
  end loop; end $$;
commit;
