-- รันต่อจาก 60 : ยอดเงิน Care Plus รายพนักงาน (2 หลักแรก) ส่งให้ผู้ที่มีสิทธิ์ดูรายบุคคลในพื้นที่ของตัวเอง · ผู้ใช้ที่เห็นเฉพาะตัวเองยังไม่ส่ง
do $$ declare d text:=pg_get_functiondef('public.report_part(text,date,date,text,text,text,text)'::regprocedure); a text:='p_group<>''STAFF'' and '; begin
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'ไม่พบจุดแก้'; end if; execute replace(d,a,''); end $$;
