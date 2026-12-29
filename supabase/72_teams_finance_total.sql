-- รันต่อจาก 71 : การ์ด Teams ของ Finance แสดงยอดรวมอย่างเดียว ไม่แยก SG / SS / Other (หน้าเว็บยังแยกเหมือนเดิม)
do $do$ declare d text; a text:=$q$    case when p.den_id='DEVICE_NA' then (select string_agg(s.name||' '||app.tm_a(coalesce((q.d->>s.code)::numeric,0),false),' · ' order by s.sort) from public.product_series s,public.report_split(p_product,m1,p_date,'ALL',null,ar) q where s.product_id=p.id and s.code<>'GADGET') end,
$q$; begin
  d:=pg_get_functiondef('app.teams_card(text,text,date,boolean)'::regprocedure);
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'teams'; end if;
  execute replace(d,a,'');
end $do$;
