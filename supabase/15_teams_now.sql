-- รันต่อจาก 14 : ปุ่ม "ส่งตอนนี้" ส่งจริงทุก Product ที่กลุ่มเลือกไว้ ด้วยวันล่าสุดที่ข้อมูลครบ (รอบอัตโนมัติของวันนั้นจะไม่ส่งซ้ำ)
create or replace function public.teams_now(p_id uuid) returns jsonb language plpgsql security definer set search_path='' set statement_timeout='120s' as $$
declare g public.teams_groups; r record; d date; i bigint; n int:=0; k int:=0; begin
  if not app.is_admin() then raise exception 'เฉพาะ Admin' using errcode='42501'; end if;
  select * into g from public.teams_groups where id=p_id; if not coalesce(g.has_hook,false) then raise exception 'ใส่ Webhook และบันทึกก่อน'; end if;
  if (select count(*) from app.teams_cards(p_id))>20 then raise exception 'การ์ดเกิน 20 ใบ เลือก Product ให้น้อยลง'; end if;
  if exists(select 1 from public.teams_log where group_id=p_id and not test and status='PENDING' and created_at>now()-interval '2 minutes') then raise exception 'กำลังส่งอยู่ รอสักครู่'; end if;
  for r in select c.* from app.teams_cards(p_id) c order by c.ord loop
    select max(x)::date into d from generate_series(current_date-40,current_date,interval '1 day') x where app.tm_wait(r.product_id,r.card,x::date) is null; if d is null then k:=k+1; continue; end if;
    insert into public.teams_log(group_id,group_name,product_id,card,data_date) values(g.id,g.name,r.product_id,r.card,d)
      on conflict(group_id,product_id,card,data_date) where not test do update set status='PENDING',message=null,tries=0,created_at=now(),sent_at=null returning id into i;
    perform app.teams_post(i); n:=n+1;
  end loop; if n=0 then raise exception 'ยังไม่มีวันที่ข้อมูลครบ'; end if; return jsonb_build_object('sent',n,'wait',k); end $$;
revoke all on function public.teams_now(uuid) from public,anon,authenticated;
grant execute on function public.teams_now(uuid) to authenticated;
