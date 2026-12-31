-- รันต่อจาก 77 : ปรับตำแหน่ง/โอนย้าย ที่มีผลวันที่ 1 ให้ใช้ค่าใหม่ตั้งแต่เดือนนั้นเลย (เดิมเริ่มเดือนถัดไป) เดือนก่อนหน้ายังเป็นตำแหน่งเดิม
begin;
do $do$ declare d text; a text:='e.eff>=date_trunc(''month'',p_month)::date order by e.eff,e.id limit 1'; begin
  select pg_get_functiondef('app.staff_at(date)'::regprocedure) into d;
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'staff_at ไม่ตรงกับที่คาด'; end if;
  execute replace(d,a,replace(a,'e.eff>=','e.eff>'));
end $do$;
commit;
