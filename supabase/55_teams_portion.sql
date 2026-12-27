-- รันต่อจาก 54 (โหลด teams_assets.json ใหม่ด้วย ไอคอน Link Up เล็กลง) : การ์ด Teams ของ Product ที่ไม่มีเป้า (Quick Pay, Link Up)
--   ไม่แสดงยอดเงิน แสดง Transaction แทน · รายสาขามี % เล็กๆ ต่อท้ายจำนวน = สัดส่วนของ Area (การ์ดทุก Area = สัดส่วนของทั่วประเทศ)
--   ความสูงการ์ดเท่าเดิม : ชื่อสาขากว้างเท่าเดิม แถบสั้นลงเล็กน้อยให้ % · การ์ดของ Product อื่นไม่เปลี่ยน
begin;
-- จำนวนบิลของ Product แบบแบรนด์ (Link Up นับเป็นชิ้น 1 บิลมีได้หลายชิ้น) ไม่นับบิลที่ยกเลิกหมดแล้ว
create function app.tm_bills(p_product text,p_from date,p_to date,p_area text) returns bigint language sql stable set search_path='' as $$
  select count(*) from (select l.receipt_no from public.sales_lines l join public.branches b on b.code=l.location_code
    where upper(l.brand)=any(array(select t.pay_type from public.product_pay_types t where t.product_id=p_product)) and l.file_date between p_from and p_to and l.status in('New Receipt','Goods Replace','Used Reserve','Credit Note')
      and b.status not in('PENDING','EXCLUDED') and (p_area is null or coalesce(b.area,'-')=p_area)
    group by l.location_code,l.receipt_no having sum(case when l.status='Credit Note' then -abs(l.qty) else l.qty end)>0) x $$;
revoke all on function app.tm_bills(text,date,date,text) from public,anon,authenticated;
do $$ declare e text[]; d text; begin
  foreach e slice 1 in array array[
    ['teams_card(text,text,date,boolean)','else app.tm_tile(''ยอดเงิน'',app.tm_m(t.amount),''emphasis'') end',
      'when p.method=''BRAND'' then app.tm_tile(''Transaction'',app.tm_n(app.tm_bills(p_product,m1,p_date,ar)),''emphasis'') else app.tm_tile(''เฉลี่ย/วัน'',app.tm_n(round(t.den/extract(day from p_date))),''emphasis'') end'],
    ['teams_card(text,text,date,boolean)','case when norev then '' เครื่อง'' else '''' end end','case when norev then '' เครื่อง'' when p.target_unit=''UNIT'' and tg is null then '' · ''||case when e.den>0 and e.den/t.den<.005 then ''<1'' else round(100*greatest(0,e.den)/t.den)::text end||''%'' else '''' end end'],
    ['teams_card(text,text,date,boolean)','app.tm_n(tg)||'' ''||unit end end,sm','app.tm_n(tg)||'' ''||unit end end||case when p.method=''ORDER_PREFIX'' then '' · Transaction'' when p.method=''BRAND'' then '' · จำนวนชิ้น'' else '''' end,sm'],
    ['teams_card(text,text,date,boolean)','app.tm_t(''สะสม 1–''||app.tm_d(p_date)','app.tm_t(case when p.method=''ORDER_PREFIX'' then '''' else ''สะสม '' end||''1–''||app.tm_d(p_date)'],
    ['tm_wave(jsonb)','o:=(c-''msteams'')','o:=(c-''msteams''-case when po then ''$schema'' else '''' end)'],
    ['tm_icon(jsonb,text)','>26900','>26990'],
    ['tm_wave(jsonb)','  i int:=3; n int:=0;','  po boolean:=c->''body''->3->''columns''->1->''items''->0->>''text'' ~ '' · <?[0-9]+%$''; vt text; i int:=3; n int:=0;'],
    ['tm_wave(jsonb)','''width'',60,''spacing''','''width'',case when po then 65 else 60 end,''spacing'''],
    ['tm_wave(jsonb)','''width'',40,''spacing''','''width'',case when po then 35 else 40 end,''spacing'''],
    ['tm_wave(jsonb)','''width'',''56px'',''spacing'',''Small'',''items'',jsonb_build_array(app.tm_t(x->''columns''->1->''items''->0->>''text'',jsonb_build_object(''weight'',''Bolder'',''color'',co,''horizontalAlignment'',''Right'',''wrap'',false)))',
      '''width'',case when po then ''68px'' else ''56px'' end,''spacing'',''Small'',''items'',jsonb_build_array(case when po then jsonb_build_object(''type'',''RichTextBlock'',''horizontalAlignment'',''Right'',''inlines'',jsonb_build_array(jsonb_build_object(''type'',''TextRun'',''text'',split_part(vt,'' · '',1),''weight'',''Bolder'',''color'',co),jsonb_build_object(''type'',''TextRun'',''text'','' ''||split_part(vt,'' · '',2),''size'',''Small''))) else app.tm_t(vt,jsonb_build_object(''weight'',''Bolder'',''color'',co,''horizontalAlignment'',''Right'',''wrap'',false)) end)'],
    ['tm_wave(jsonb)','n:=n+1; co:=x->''columns''->1->''items''->0->>''color'';','n:=n+1; co:=x->''columns''->1->''items''->0->>''color''; vt:=x->''columns''->1->''items''->0->>''text'';']] loop
    d:=pg_get_functiondef(('app.'||e[1])::regprocedure);
    if (length(d)-length(replace(d,e[2],'')))/length(e[2])<>1 then raise exception 'ไม่พบจุดแก้ %: %',e[1],e[2]; end if;
    execute replace(d,e[2],e[3]);
  end loop; end $$;
commit;
