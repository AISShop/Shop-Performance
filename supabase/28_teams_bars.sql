-- รันต่อจาก 27 : การ์ด Teams แบบแถบความคืบหน้า และ %Achieve คิดเฉพาะเมื่อทุกสาขาที่ขายมีเป้าครบ
begin;
-- เดิม : ยอดทั้งประเทศหารด้วยเป้าเฉพาะบาง Area ทำให้ % สูงผิดจริง
do $$ declare d text:=pg_get_functiondef('public.report(text,date,date,text,text,text,text,text)'::regprocedure); r text[]; begin
  foreach r slice 1 in array array[
    ['from br b join public.targets t on t.product_id=p.id and t.scope_type=''BRANCH''','from br b left join public.targets t on t.product_id=p.id and t.scope_type=''BRANCH'''],
    ['where p.target_unit<>''PCT'' and p_group<>''STAFF'' group by 1),','where p.target_unit<>''PCT'' and p_group<>''STAFF'' group by 1 having count(*) filter(where t.value is null and b.code in(select location_code from f))=0),']] loop
    if (length(d)-length(replace(d,r[1],'')))/length(r[1])<>1 then raise exception 'ไม่พบจุดแก้ report %',r[1]; end if; d:=replace(d,r[1],r[2]);
  end loop; execute d; end $$;

create function app.tm_m(v numeric) returns text language sql immutable set search_path='' as $$ select case when abs(v)>=1e6 then trim(to_char(v/1e6,case when abs(v)>=1e7 then 'FM999,990.0' else 'FM999,990.00' end))||' ล้าน' else app.tm_n(v) end $$;
-- ช่องตัวเลขหัวการ์ด
create function app.tm_tile(h text,v text,st text,col text default 'Default') returns jsonb language sql immutable set search_path='' as $$
  select jsonb_build_object('type','Column','width',1,'style',st,'roundedCorners',true,'verticalContentAlignment','Center','items',jsonb_build_array(
    app.tm_t(h,'{"size":"Small","isSubtle":true,"horizontalAlignment":"Center"}'),
    app.tm_t(v,jsonb_build_object('size',case when length(v)>6 then 'Medium' else 'Large' end,'weight','Bolder','spacing','None','horizontalAlignment','Center','color',col)))) $$;
-- ชื่อ + ค่า + แถบ : เครื่องที่ไม่รู้จัก ProgressBar จะเห็นแถบตัวอักษรแทน
create function app.tm_bar(nm text,v text,col text,pc numeric) returns jsonb language sql immutable set search_path='' as $$
  select jsonb_build_array(
    jsonb_build_object('type','ColumnSet','spacing','Small','columns',jsonb_build_array(
      jsonb_build_object('type','Column','width','stretch','items',jsonb_build_array(app.tm_t(nm,'{"size":"Small","weight":"Bolder"}'))),
      jsonb_build_object('type','Column','width','auto','items',jsonb_build_array(app.tm_t(v,jsonb_build_object('size','Small','weight','Bolder','color',col,'horizontalAlignment','Right')))))),
    jsonb_build_object('type','ProgressBar','value',greatest(0,least(100,round(pc)))::int,'max',100,'color',col,'spacing','ExtraSmall',
      'fallback',jsonb_build_object('type','TextBlock','spacing','None','size','Small','color',col,'text',repeat('▰',greatest(0,least(16,round(pc*.16)))::int)||repeat('▱',16-greatest(0,least(16,round(pc*.16)))::int)))) $$;

create or replace function app.teams_card(p_product text,p_card text,p_date date,p_test boolean default false) returns jsonb language plpgsql stable set search_path='' as $$
declare p public.products; ar text:=case when p_card='AREA' then null else substr(p_card,8) end; g text:=case when p_card='AREA' then 'AREA' else 'BRANCH' end;
  m1 date:=date_trunc('month',p_date)::date; o1 date:=(m1-interval '1 month')::date; o2 date; pace numeric; t record; y record; rs jsonb; rowsj jsonb; tot numeric; tg numeric; old numeric; yr numeric; need numeric; lack int; n int; dup int; mx numeric;
  isp boolean; money boolean; care boolean; rt boolean; norev boolean; hasold boolean; unit text; ex text; st text; col text; tiles jsonb; sm jsonb:='{"size":"Small","spacing":"None"}';
begin
  select * into p from public.products where id=p_product; isp:=p.target_unit='PCT'; money:=p.target_unit='BAHT'; care:=p.method='CARE_ATTACH'; rt:=p.method='TYPE_ATTACH'; norev:=p.id='TABLET';   -- Tablet ไม่แสดงยอดเงิน
  unit:=case when p.method='ORDER_PREFIX' then 'รายการ' when p.method='BRAND' then 'ชิ้น' else 'เครื่อง' end;
  o2:=least((o1+(p_date-m1)),(m1-1)); pace:=extract(day from p_date)/extract(day from (m1+interval '1 month'-interval '1 day'));
  select * into t from public.report(p_product,m1,p_date,'ALL',p_area=>ar); if t.key is null or coalesce(t.den,0)<=0 then return null; end if;
  select * into y from public.report(p_product,p_date,p_date,'ALL',p_area=>ar);
  select case when isp then q.num when money and not norev then q.amount else q.den end into old from public.report(p_product,o1,o2,'ALL',p_area=>ar) q;
  if care then select q.num into yr from public.report(p_product,m1,p_date,'ALL','YEAR',p_area=>ar) q; end if;
  -- มีเป้าครบทุกแถวเท่านั้นจึงเทียบเป้า
  select jsonb_agg(to_jsonb(z)),count(*),count(*)-count(distinct z.nm),case when bool_and(z.target is not null) and t.target is not null then t.target end,bool_or(z.old>0) into rs,n,dup,tg,hasold from (
    select case when g='AREA' then a.label else app.tm_short(a.label) end nm,a.label full_nm,a.num,a.den,a.amount,a.pct,a.target,(select case when isp then c.num when money and not norev then c.amount else c.den end from public.report(p_product,o1,o2,g,p_area=>ar) c where c.key=a.key) old
    from public.report(p_product,m1,p_date,g,p_area=>ar) a where (a.den>0 or a.num>0) and a.key<>'-') z;
  if n is null or n=0 then return null; end if;
  tot:=case when isp then t.num when money and not norev then t.amount else t.den end; hasold:=coalesce(hasold,false) and coalesce(old,0)>0;
  need:=case when tg is null then null when isp then greatest(0,ceil(tg*t.den-t.num-1e-9)) when money then greatest(0,tg-t.amount) else greatest(0,tg-t.den) end;

  -- หัวการ์ด 3 ช่อง
  col:=case when tg is null then 'Accent' when (case when isp then t.pct/tg else t.pct/pace end)>=1 then 'Good' when (case when isp then t.pct/tg else t.pct/pace end)>=.85 then 'Warning' else 'Attention' end; st:=lower(col);
  if tg is null then
    tiles:=jsonb_build_array(app.tm_tile(case when isp then '%ATR' else 'ทำได้' end,case when isp then app.tm_a(t.num/t.den,rt) when money and not norev then app.tm_m(t.amount) else app.tm_n(t.den) end,st,col),
      case when isp then app.tm_tile('ทำได้',app.tm_n(t.num),'emphasis') when money and not norev then app.tm_tile('จำนวน',app.tm_n(t.den),'emphasis') when norev then app.tm_tile('เป้า','ยังไม่ตั้ง','emphasis') else app.tm_tile('ยอดเงิน',app.tm_m(t.amount),'emphasis') end,
      case when isp then app.tm_tile('เครื่อง',app.tm_n(t.den),'emphasis') else app.tm_tile(case when g='AREA' then 'เฉลี่ย/Area' else 'เฉลี่ย/สาขา' end,case when money and not norev then app.tm_m(tot/n) else app.tm_n(tot/n) end,'emphasis') end);
  else
    tiles:=jsonb_build_array(app.tm_tile(case when isp then 'ทำได้' else '%Achieve' end,case when isp then app.tm_a(t.num/t.den,rt) else app.tm_p(t.pct) end,st,col),
      case when isp then app.tm_tile('เทียบเป้า',round(t.pct/tg*100)||'%','emphasis') else app.tm_tile('แผนวันนี้',app.tm_p(pace),'emphasis') end,
      case when norev then app.tm_tile('จำนวน',app.tm_n(t.den),'emphasis') when need>0 then app.tm_tile('ขาดอีก'||case when money then ' (บาท)' else '' end,app.tm_m(need),'emphasis') else app.tm_tile('ขาดอีก','✓','emphasis','Good') end);
  end if;

  -- แถวสาขา / Area เรียงจากดีสุด
  select max(case when isp then e.num/nullif(e.den,0) when money and not norev then e.amount else e.den end) into mx from jsonb_to_recordset(rs) e(num numeric,den numeric,amount numeric);
  select jsonb_agg(b.v order by e.i,b.o) into rowsj from (
    select q.*,row_number() over(order by q.k desc nulls last,q.den desc,q.nm) i from (
      select x.nm,x.full_nm,x.num,x.den,x.amount,x.pct,x.target,case when isp then x.num/nullif(x.den,0) when tg is not null then x.pct when money and not norev then x.amount else x.den end k
      from jsonb_to_recordset(rs) x(nm text,full_nm text,num numeric,den numeric,amount numeric,pct numeric,target numeric)) q) e
    cross join lateral (select case when tg is null then 1 when isp then coalesce(e.k,0)/e.target else coalesce(e.k,0)/pace end r) c
    cross join lateral jsonb_array_elements(app.tm_bar(e.i||'. '||case when dup>0 and g='BRANCH' then regexp_replace(e.full_nm,'^\s*(AIS\s+)?(Shop\s+|ช็อป\s*)','','i') else e.nm end,
      case when isp then coalesce(app.tm_a(e.k,rt),'–') when tg is not null then app.tm_p(e.k) when money and not norev then app.tm_n(e.k) else app.tm_n(e.k)||case when norev then ' เครื่อง' else '' end end,
      case when tg is null then 'Accent' when c.r>=1 then 'Good' when c.r>=.85 then 'Warning' else 'Attention' end,
      100*case when tg is null then coalesce(e.k,0)/nullif(mx,0) when isp then coalesce(e.k,0)/e.target else coalesce(e.k,0) end)) with ordinality b(v,o);

  ex:=concat_ws(' · ',case when care and t.num>0 then 'Year '||round(coalesce(yr,0)/t.num*100)||'% ('||app.tm_n(coalesce(yr,0))||')' end,case when care and t.num>0 then 'Free '||(100-round(coalesce(yr,0)/t.num*100))||'% ('||app.tm_n(t.num-coalesce(yr,0))||')' end,
    case when hasold then 'MoM '||case when tot>=old then '▲ ' else '▼ ' end||app.tm_p(abs(tot/old-1)) end);
  if p.method='BRAND' then select concat_ws(' · ',nullif(ex,''),'Hot Model: '||string_agg(regexp_replace(h.model,'^(CASE|FILM|BOXSET|WIRELESS|WIRED)(?=[A-Z])','\1 ')||' ('||app.tm_n(h.qty)||')',' · ' order by h.qty desc,h.amount desc)) into ex
    from (select * from public.report_models(p_product,m1,p_date,ar) q where q.qty>0 order by q.qty desc,q.amount desc,q.model limit 3) h; end if;
  select count(*) into lack from unnest(app.tm_regions(p_card)) u(fr),generate_series(greatest(m1,(select value::date from public.settings where key='import_from')),p_date,interval '1 day') d where not exists(select 1 from public.import_log l where l.kind='DAILY' and l.status='OK' and l.file_region=u.fr and l.file_date=d::date);

  return jsonb_build_object('type','AdaptiveCard','$schema','http://adaptivecards.io/schemas/adaptive-card.json','version','1.5','msteams',jsonb_build_object('width','Full'),'body',jsonb_build_array(
      app.tm_t(case when p_test then '[ทดสอบ] ' else '' end||p.name||case when p.focus then ' · Focus' else '' end||' · '||case when g='AREA' then 'ทุก Area' when ar~'^[0-9]+$' then 'Area '||ar else ar end,'{"size":"Medium","weight":"Bolder"}'),
      app.tm_t('สะสม 1–'||app.tm_d(p_date)||' '||extract(year from p_date)::int||case when tg is null or norev then '' else ' · เป้า '||case when isp then replace(app.tm_a(tg,rt),'.0%','%') when money then app.tm_m(tg)||' บาท' else app.tm_n(tg)||' '||unit end end,sm||'{"isSubtle":true}'),
      jsonb_build_object('type','ColumnSet','spacing','Medium','columns',tiles))||rowsj
    ||case when coalesce(ex,'')<>'' then jsonb_build_array(app.tm_t(ex,'{"size":"Small","spacing":"Medium"}')) else '[]'::jsonb end||jsonb_build_array(
      app.tm_t('วันที่ '||app.tm_d(p_date)||' : '||case when isp then app.tm_n(coalesce(y.num,0))||' / '||app.tm_n(coalesce(y.den,0))||' เครื่อง'||case when y.den>0 then ' · '||app.tm_a(y.num/y.den,rt) else '' end when money and not norev then app.tm_n(coalesce(y.amount,0))||' บาท · '||app.tm_n(coalesce(y.den,0))||' '||unit else app.tm_n(coalesce(y.den,0))||' '||unit end
        ||case when lack>0 then ' · ข้อมูลเดือนนี้ยังขาด '||lack||' ไฟล์' else '' end,case when coalesce(ex,'')<>'' then sm else '{"size":"Small","spacing":"Medium"}'::jsonb end||'{"isSubtle":true}')));
end $$;
revoke all on function app.tm_m(numeric),app.tm_tile(text,text,text,text),app.tm_bar(text,text,text,numeric),app.teams_card(text,text,date,boolean) from public,anon,authenticated;
commit;
