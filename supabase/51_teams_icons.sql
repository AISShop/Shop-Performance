-- รันต่อจาก 50 : ไอคอน Product หน้าชื่อในการ์ด Teams (ลายเส้นชุดเดียวกับแอปใน art.js แยกสีตาม Product)
-- สีบนการ์ดเป็นสีประจำ Product ไม่เกี่ยวกับสถานะ จึงไม่ใช้แดง ส้ม · Product ใหม่ที่ยังไม่มีภาพใช้ p_product (กล่อง)
-- โหลดรูปก่อน (อยู่ใน teams_assets.json คีย์ p_...) ตามวิธีในไฟล์ 32 : net.http_get แล้ว app.tm_img_load
begin;
-- ใส่ไอคอนหลังจัดการ์ดเสร็จ : ไม่แตะตัวเลขหรือส่วนอื่น ถ้าการ์ดจะใหญ่เกินที่ส่งได้ คืนการ์ดเดิมไม่มีไอคอน
create function app.tm_icon(c jsonb,p_product text) returns jsonb language plpgsql stable set search_path='' as $$
declare h text[]:=case when c#>>'{body,0,type}'='TextBlock' then '{body,0}'::text[] else '{body,0,items,0,columns,0,items,0}'::text[] end; t jsonb:=c#>h; u text:=coalesce(app.tm_i('p_'||p_product),app.tm_i('p_product')); o jsonb;
begin
  if c is null or u is null or t->>'type' is distinct from 'TextBlock' then return c; end if;
  o:=jsonb_set(c,h,jsonb_build_object('type','ColumnSet','columns',jsonb_build_array(
    jsonb_build_object('type','Column','width','22px','verticalContentAlignment','Center','items',jsonb_build_array(jsonb_build_object('type','Image','url',u,'width','22px'))),
    jsonb_build_object('type','Column','width','stretch','spacing','Small','verticalContentAlignment','Center','items',jsonb_build_array(t)))));
  return case when octet_length(o::text)>26900 then c else o end;
end $$;
revoke all on function app.tm_icon(jsonb,text) from public,anon,authenticated;
do $$ declare d text:=pg_get_functiondef('app.teams_post(bigint)'::regprocedure); a text:='then c:=app.tm_wave(c); end if;'; begin
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'ไม่พบจุดแก้ teams_post'; end if;
  execute replace(d,a,a||' c:=app.tm_icon(c,l.product_id);'); end $$;
commit;
