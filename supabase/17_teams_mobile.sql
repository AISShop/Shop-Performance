-- รันต่อจาก 16 : จัดการ์ด Teams ให้พอดีมือถือ โดนัทเล็กข้างตัวเลข ตารางไม่เกิน 4 คอลัมน์ Tablet / Quick Pay ไม่มีโดนัท
create or replace function app.tm_short(p text) returns text language sql immutable set search_path='' as $$
  select trim(regexp_replace(regexp_replace(regexp_replace(p,'(^|[^A-Za-z])AIS\s+','\1'),'^\s*(Shop\s+|ช็อป\s*)','','i'),'\mCentral\s+','','i')) $$;
create or replace function app.tm_cell(items jsonb) returns jsonb language sql immutable set search_path='' as $$ select jsonb_build_object('type','TableCell','items',items) $$;
-- โดนัท 84px + ข้อความด้านขวา
create or replace function app.tm_row(data jsonb,lines jsonb) returns jsonb language sql immutable set search_path='' as $$
  select jsonb_build_object('type','ColumnSet','spacing','Medium','columns',jsonb_build_array(
    jsonb_build_object('type','Column','width','84px','verticalContentAlignment','Center','items',jsonb_build_array(jsonb_build_object('type','Chart.Donut','data',data,'fallback','drop'))),
    jsonb_build_object('type','Column','width','stretch','verticalContentAlignment','Center','items',lines))) $$;
create or replace function app.teams_card(p_product text,p_card text,p_date date,p_test boolean default false) returns jsonb language plpgsql stable set search_path='' as $$
declare p public.products; ar text:=case when p_card='AREA' then null else substr(p_card,8) end; g text:=case when p_card='AREA' then 'AREA' else 'BRANCH' end;
  m1 date:=date_trunc('month',p_date)::date; o1 date:=(m1-interval '1 month')::date; o2 date; pace numeric; t record; y record; rs jsonb; rowsj jsonb; heads text[]; w jsonb; body jsonb; top jsonb; tot numeric; tg numeric; old numeric; yr numeric; need numeric; lack int; n int; dup int;
  isp boolean; money boolean; care boolean; hasold boolean; hastg boolean; unit text; mom text; col text;
  algn jsonb:='{"horizontalAlignment":"Right"}'; sm jsonb:='{"size":"Small","spacing":"None"}'; sb jsonb:='{"size":"Small","isSubtle":true,"spacing":"None"}'; hg jsonb:='{"size":"ExtraLarge","weight":"Bolder","spacing":"None"}';
begin
  select * into p from public.products where id=p_product; isp:=p.target_unit='PCT'; money:=p.target_unit='BAHT'; care:=p.method='CARE_ATTACH'; unit:=case when p.method='ORDER_PREFIX' then 'รายการ' else 'เครื่อง' end;
  o2:=least((o1+(p_date-m1)),(m1-1)); pace:=extract(day from p_date)/extract(day from (m1+interval '1 month'-interval '1 day'));
  select * into t from public.report(p_product,m1,p_date,'ALL',p_area=>ar); if t.key is null or coalesce(t.den,0)<=0 then return null; end if;
  select * into y from public.report(p_product,p_date,p_date,'ALL',p_area=>ar);
  select case when isp then q.num when money then q.amount else q.den end into old from public.report(p_product,o1,o2,'ALL',p_area=>ar) q;
  if care then select q.num into yr from public.report(p_product,m1,p_date,'ALL','YEAR',p_area=>ar) q; end if;
  tot:=case when isp then t.num when money then t.amount else t.den end; tg:=t.target;
  select jsonb_agg(to_jsonb(z) order by z.k desc nulls last,z.v desc),bool_or(z.old>0),bool_or(z.target is not null),count(*),count(*)-count(distinct z.nm),case when bool_and(z.target is not null) then tg end into rs,hasold,hastg,n,dup,tg from (
    select case when g='AREA' then a.label else app.tm_short(a.label) end nm,a.label full_nm,a.num,a.den,a.amount,a.pct,a.target,
      case when isp then a.num when money then a.amount else a.den end v,case when isp then a.num/nullif(a.den,0) when bool_and(a.target is not null) over() then a.pct else case when money then a.amount else a.den end end k,b.num yr,
      case when isp then c.num when money then c.amount else c.den end old
    from public.report(p_product,m1,p_date,g,p_area=>ar) a left join public.report(p_product,m1,p_date,g,'YEAR',p_area=>ar) b on care and b.key=a.key left join public.report(p_product,o1,o2,g,p_area=>ar) c on c.key=a.key
    where (a.den>0 or a.num>0) and a.key<>'-') z;
  if n is null or n=0 then return null; end if; hasold:=coalesce(hasold,false) and coalesce(old,0)>0;
  need:=case when tg is null then null when isp then greatest(0,ceil(tg*t.den-t.num-1e-9)) else greatest(0,tg-tot) end;
  mom:=case when hasold then 'MoM '||case when tot>=old then '▲' else '▼' end||app.tm_p(abs(tot/old-1)) end;

  if isp then
    col:=case when tg is null then 'Default' when t.num/t.den>=tg then 'Good' when t.num/t.den>=tg*.85 then 'Warning' else 'Attention' end;
    top:=jsonb_build_array(app.tm_row(
      jsonb_build_array(jsonb_build_object('legend','ทำได้','value',t.num,'color','good'))||case when need>0 then jsonb_build_array(jsonb_build_object('legend','ขาดอีก','value',need,'color','attention')) else '[]'::jsonb end||jsonb_build_array(jsonb_build_object('legend','ที่เหลือ','value',greatest(0,t.den-t.num-coalesce(need,0)),'color','neutral')),
      jsonb_build_array(app.tm_t('%ATR',sb),app.tm_t(app.tm_p(t.num/t.den),hg||jsonb_build_object('color',col)),app.tm_t(app.tm_n(t.num)||' / '||app.tm_n(t.den)||' เครื่อง',sm||'{"weight":"Bolder"}'))
        ||case when tg is not null then jsonb_build_array(app.tm_t('เป้า '||app.tm_p(tg)||case when need>0 then ' · ขาดอีก '||app.tm_n(need) else ' · ถึงเป้าแล้ว' end,sm)) else '[]'::jsonb end
        ||case when mom is not null then jsonb_build_array(app.tm_t(mom,sm||jsonb_build_object('color',case when tot>=old then 'Good' else 'Attention' end))) else '[]'::jsonb end));
    if care and t.num>0 then top:=top||app.tm_row(jsonb_build_array(jsonb_build_object('legend','Year','value',coalesce(yr,0),'color','categoricalGreen'),jsonb_build_object('legend','Free','value',t.num-coalesce(yr,0),'color','categoricalMarigold')),
      jsonb_build_array(app.tm_t('Free vs Year',sb),app.tm_t('Year '||app.tm_p(coalesce(yr,0)/t.num)||' · '||app.tm_n(coalesce(yr,0)),sm||'{"weight":"Bolder","size":"Default"}'),app.tm_t('Free '||app.tm_p(1-coalesce(yr,0)/t.num)||' · '||app.tm_n(t.num-coalesce(yr,0)),sm||'{"weight":"Bolder","size":"Default"}'))); end if;
  elsif money and tg>0 and p.id<>'TABLET' then
    top:=jsonb_build_array(app.tm_row(jsonb_build_array(jsonb_build_object('legend','ทำได้','value',round(tot),'color','good'))||case when need>0 then jsonb_build_array(jsonb_build_object('legend','ขาดอีก','value',round(need),'color','attention')) else '[]'::jsonb end,
      jsonb_build_array(app.tm_t('%Achieve',sb),app.tm_t(app.tm_p(tot/tg),hg||jsonb_build_object('color',case when tot/tg>=pace then 'Good' when tot/tg>=pace*.85 then 'Warning' else 'Attention' end)),
        app.tm_t(app.tm_n(tot)||' บาท',sm||'{"weight":"Bolder"}'),app.tm_t(app.tm_n(t.den)||' '||unit,sm),app.tm_t('เป้า '||app.tm_n(tg),sm),app.tm_t(case when need>0 then 'ขาดอีก '||app.tm_n(need) else 'ถึงเป้าแล้ว' end,sm))
        ||case when mom is not null then jsonb_build_array(app.tm_t(mom,sm||jsonb_build_object('color',case when tot>=old then 'Good' else 'Attention' end))) else '[]'::jsonb end));
  else
    top:=jsonb_build_array(jsonb_build_object('type','ColumnSet','columns',case when money then jsonb_build_array(app.tm_s('ยอดขาย (บาท)',app.tm_n(t.amount)),app.tm_s('จำนวน',app.tm_n(t.den)||' '||unit)) else jsonb_build_array(app.tm_s('จำนวน',app.tm_n(t.den)||' '||unit),app.tm_s('ยอดเงิน (บาท)',app.tm_n(t.amount))) end));
    if tg>0 then top:=top||app.tm_t('เป้า '||app.tm_n(tg)||' · %Achieve '||app.tm_p(tot/tg)||case when need>0 then ' · ขาดอีก '||app.tm_n(need) else ' · ถึงเป้าแล้ว' end,sm); end if;
    if mom is not null then top:=top||app.tm_t(mom,sm||jsonb_build_object('color',case when tot>=old then 'Good' else 'Attention' end)); end if;
  end if;

  heads:=array['ที่',case when g='AREA' then 'Area' else 'สาขา' end]||case when care then array['%ATR'] when isp then array['ทำได้/เครื่อง','%ATR'] when money and hastg then array['ยอดขาย','%Ach'] when money then array['ยอดขาย','จำนวน'] else array['จำนวน','สัดส่วน'] end||case when care and hasold then array['MoM'] else array[]::text[] end;
  w:=case when care then '["18px",1,"46px"]'::jsonb||case when hasold then '["58px"]'::jsonb else '[]'::jsonb end when isp then '["18px",1,"74px","46px"]' when money and hastg then '["18px",1,"66px","50px"]' when money then '["18px",1,"66px","44px"]' else '["18px",1,"48px","50px"]' end;
  select jsonb_build_array(jsonb_build_object('type','TableRow','style','emphasis','cells',(select jsonb_agg(app.tm_c(h,'{"weight":"Bolder"}'::jsonb||case when i>2 then algn else '{}'::jsonb end) order by i) from unnest(heads) with ordinality q(h,i))))||
    jsonb_agg(jsonb_build_object('type','TableRow','cells',jsonb_build_array(app.tm_c(e.i::text),
        app.tm_cell(jsonb_build_array(app.tm_t(e.nm,'{"size":"Small","weight":"Bolder"}'))||case when care then jsonb_build_array(app.tm_t(app.tm_n(e.num)||'/'||app.tm_n(e.den)||case when e.num>0 then ' · Y '||round(coalesce(e.yr,0)/e.num*100)||'%' else '' end,sb)) when money and hastg then jsonb_build_array(app.tm_t(app.tm_n(e.den)||' '||unit,sb)) else '[]'::jsonb end))
      ||case when isp and not care then jsonb_build_array(app.tm_c(app.tm_n(e.num)||'/'||app.tm_n(e.den),algn)) else '[]'::jsonb end
      ||case when isp then jsonb_build_array(app.tm_c(coalesce(app.tm_p(e.num/nullif(e.den,0)),'–'),algn||'{"weight":"Bolder"}'||case when e.target is null or e.den<=0 then '{}'::jsonb else jsonb_build_object('color',case when e.num/e.den>=e.target then 'Good' when e.num/e.den>=e.target*.85 then 'Warning' else 'Attention' end) end))
        when money then jsonb_build_array(app.tm_c(app.tm_n(e.amount),algn||'{"weight":"Bolder"}'))||case when hastg then jsonb_build_array(app.tm_c(coalesce(app.tm_p(e.pct),'–'),algn||case when e.pct is null then '{}'::jsonb else jsonb_build_object('color',case when e.pct>=pace then 'Good' when e.pct>=pace*.85 then 'Warning' else 'Attention' end) end)) else jsonb_build_array(app.tm_c(app.tm_n(e.den),algn)) end
        else jsonb_build_array(app.tm_c(app.tm_n(e.den),algn||'{"weight":"Bolder"}'),app.tm_c(app.tm_p(e.den/t.den),algn)) end
      ||case when care and hasold then jsonb_build_array(case when coalesce(e.old,0)<=0 then app.tm_c('–',algn) else app.tm_c(case when e.v>=e.old then '▲' else '▼' end||app.tm_p(abs(e.v/e.old-1)),algn||jsonb_build_object('color',case when e.v>=e.old then 'Good' else 'Attention' end)) end) else '[]'::jsonb end) order by e.i)
  into rowsj from (select i,case when dup>0 and g='BRANCH' then regexp_replace(q->>'full_nm','^\s*(AIS\s+)?(Shop\s+|ช็อป\s*)','','i') else q->>'nm' end nm,(q->>'num')::numeric num,(q->>'den')::numeric den,(q->>'amount')::numeric amount,(q->>'pct')::numeric pct,(q->>'target')::numeric target,(q->>'v')::numeric v,(q->>'yr')::numeric yr,(q->>'old')::numeric old from jsonb_array_elements(rs) with ordinality z(q,i)) e;

  select count(*) into lack from unnest(app.tm_regions(p_card)) u(fr),generate_series(greatest(m1,(select value::date from public.settings where key='import_from')),p_date,interval '1 day') d where not exists(select 1 from public.import_log l where l.kind='DAILY' and l.status='OK' and l.file_region=u.fr and l.file_date=d::date);
  body:=jsonb_build_array(jsonb_build_object('type','Container','style','good','bleed',true,'items',jsonb_build_array(
      app.tm_t(case when p_test then '[ทดสอบ] ' else '' end||p.name||' · '||case when g='AREA' then 'ทุก Area' else case when ar~'^[0-9]+$' then 'Area '||ar else ar end||' รายสาขา' end,'{"size":"Medium","weight":"Bolder"}'),
      app.tm_t('สะสม MTD 1–'||app.tm_d(p_date)||' '||extract(year from p_date)::int,sm))))||top||
    jsonb_build_array(jsonb_build_object('type','Table','firstRowAsHeaders',true,'showGridLines',false,'spacing','Medium','columns',(select jsonb_agg(jsonb_build_object('width',x) order by i) from jsonb_array_elements(w) with ordinality q(x,i)),'rows',rowsj),
      app.tm_t('วันที่ '||app.tm_d(p_date)||' : '||case when isp then app.tm_n(coalesce(y.num,0))||' / '||app.tm_n(coalesce(y.den,0))||case when y.den>0 then ' ('||app.tm_p(y.num/y.den)||')' else '' end when money then app.tm_n(coalesce(y.amount,0))||' บาท · '||app.tm_n(coalesce(y.den,0))||' '||unit else app.tm_n(coalesce(y.den,0))||' '||unit end
        ||case when lack>0 then ' · ข้อมูลเดือนนี้ยังขาด '||lack||' ไฟล์' else '' end||case when care then ' · Y = สัดส่วน Year' else '' end,'{"size":"Small","isSubtle":true}'));
  return jsonb_build_object('type','AdaptiveCard','$schema','http://adaptivecards.io/schemas/adaptive-card.json','version','1.5','msteams',jsonb_build_object('width','Full'),'body',body);
end $$;
revoke all on function app.tm_short(text),app.tm_cell(jsonb),app.tm_row(jsonb,jsonb),app.teams_card(text,text,date,boolean) from public,anon,authenticated;
