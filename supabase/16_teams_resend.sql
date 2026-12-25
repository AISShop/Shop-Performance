-- รันต่อจาก 15 : Quick Pay ไม่มีโดนัท และตั้งจำนวนครั้งที่กดส่งซ้ำได้ต่อการ์ดของแต่ละวัน
begin;
alter table public.teams_groups add column if not exists max_resend int not null default 3 check(max_resend between 0 and 20);
alter table public.teams_log add column if not exists sends int not null default 0;
do $$ declare d text; a text; begin
  d:=pg_get_functiondef('app.teams_card(text,text,date,boolean)'::regprocedure); a:='if not isp and tot>0 and coalesce(need,0)<=0 then';
  if position(a in d)=0 then raise exception 'ไม่พบจุดแก้ card'; end if; execute replace(d,a,'if not isp and p.method<>''ORDER_PREFIX'' and tot>0 and coalesce(need,0)<=0 then');
  d:=pg_get_functiondef('app.teams_collect()'::regprocedure); a:='update public.teams_log l set status=';
  if position(a in d)=0 then raise exception 'ไม่พบจุดแก้ collect'; end if; execute replace(d,a,'update public.teams_log l set sends=l.sends+(r.status_code between 200 and 299)::int*(not l.test)::int,status=');
  d:=pg_get_functiondef('public.teams_save(jsonb,text)'::regprocedure); a:='has_hook=exists(';
  if position(a in d)=0 then raise exception 'ไม่พบจุดแก้ save'; end if; execute replace(d,a,'max_resend=coalesce((p->>''max_resend'')::int,max_resend),has_hook=exists(');
  d:=pg_get_functiondef('public.teams_now(uuid)'::regprocedure); a:='if d is null then k:=k+1; continue; end if;';
  if position(a in d)=0 or position('if n=0 then raise exception ''ยังไม่มีวันที่ข้อมูลครบ''; end if;' in d)=0 or position('n int:=0; k int:=0;' in d)=0 or position('perform 1' in d)>0 then raise exception 'ไม่พบจุดแก้ now'; end if;
  d:=replace(d,'n int:=0; k int:=0;','n int:=0; k int:=0; x2 int:=0;');
  d:=replace(d,a,a||E'\n    if exists(select 1 from public.teams_log l where l.group_id=g.id and l.product_id=r.product_id and l.card=r.card and l.data_date=d and not l.test and l.sends>g.max_resend) then x2:=x2+1; continue; end if;');
  d:=replace(d,'if n=0 then raise exception ''ยังไม่มีวันที่ข้อมูลครบ''; end if;','if n=0 and x2>0 then raise exception ''ส่งครบจำนวนแล้ว (ส่งซ้ำได้ % ครั้ง) เพิ่มได้ที่ตั้งค่ากลุ่ม'',g.max_resend; elsif n=0 then raise exception ''ยังไม่มีวันที่ข้อมูลครบ''; end if;');
  d:=replace(d,'perform app.teams_post(i);','perform app.teams_post(i);'); d:=replace(d,'if (select count(*) from app.teams_cards','perform app.teams_collect(); if (select count(*) from app.teams_cards'); execute d;
end $$;
commit;
