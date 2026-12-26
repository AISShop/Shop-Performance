-- รันต่อจาก 31 : การ์ด Teams แบบคลื่นเขียว ใช้กับการส่งทดสอบก่อน (settings.teams_wave = TEST / ALL / OFF)
-- รูปแท่ง ตัวเลขในวงกลม และคลื่น อยู่ใน teams_assets.json โหลดเข้า app.tm_img ครั้งเดียว :
--   1) select net.http_get('https://raw.githubusercontent.com/AISShop/Shop-Performance/main/supabase/teams_assets.json',timeout_milliseconds:=60000);
--   2) รอ 1 นาที แล้ว select app.tm_img_load(<เลขที่ได้จากข้อ 1>);
begin;
create table app.tm_img(k text primary key,b text not null);
alter table app.tm_img enable row level security;
revoke all on app.tm_img from public,anon,authenticated;
insert into public.settings(key,value) values('teams_wave','TEST') on conflict(key) do nothing;
create function app.tm_img_load(p_req bigint) returns int language plpgsql security definer set search_path='' as $$
declare n int; begin insert into app.tm_img select e.key,e.value from net._http_response r,jsonb_each_text(r.content::jsonb) e where r.id=p_req and r.status_code=200 on conflict(k) do update set b=excluded.b;
  get diagnostics n=row_count; return n; end $$;
create function app.tm_i(p_k text) returns text language sql stable set search_path='' as $$ select 'data:image/png;base64,'||b from app.tm_img where k=p_k $$;
-- จัดการ์ดเดิมใหม่ : ตัวเลขทุกตัวมาจากการ์ดเดิม เปลี่ยนแค่หน้าตา ถ้าขาดรูปใดรูปหนึ่งคืนการ์ดเดิม
create function app.tm_wave(c jsonb) returns jsonb language plpgsql stable set search_path='' as $$
declare b jsonb:=c->'body'; t jsonb:=b->2->'columns'; hl text:=t->0->'items'->0->>'text'; hv text:=t->0->'items'->1->>'text'; co text:=t->0->'items'->1->>'color'; hk text; plan boolean; pc numeric; tk int; hp int; hi text; st text;
  i int:=3; n int:=0; x jsonb; rw jsonb:='[]'; ex jsonb:='[]'; k text; u1 text; u2 text; hd jsonb; kv jsonb; o jsonb; tp text:=app.tm_i('top'); bt text:=app.tm_i('bot');
  num constant text:='[^0-9.]'; big boolean:=(select count(*) from jsonb_array_elements(c->'body') e where e->>'type'='ColumnSet')>10;   -- ตั้งแต่ 10 แถวใช้รูปชุดเล็ก ให้การ์ดไม่เกินที่ Teams รับได้
begin
  if c is null or tp is null or bt is null then return c; end if;
  hk:=case co when 'Good' then 'g' when 'Warning' then 'w' when 'Attention' then 'b' else 'a' end; plan:=t->1->'items'->0->>'text'='แผนวันนี้';
  st:=case hk when 'g' then case when plan then 'ตามแผน' else 'ถึงเป้า' end when 'w' then case when plan then 'ใกล้แผน' else 'ใกล้เป้า' end when 'b' then case when plan then 'ช้ากว่าแผน' else 'ต่ำกว่าเป้า' end else 'สะสมเดือนนี้' end;
  if hk<>'a' then
    pc:=least(100,regexp_replace(case when plan then hv else t->1->'items'->1->>'text' end,num,'','g')::numeric); hp:=round(pc/2)*2;
    if plan then tk:=least(100,greatest(2,round(regexp_replace(t->1->'items'->1->>'text',num,'','g')::numeric/2)*2)); end if;
    hi:=coalesce(app.tm_i('h'||hk||hp||coalesce('t'||tk,'')),app.tm_i('h'||hk||hp)); if hi is null then return c; end if;
  end if;
  while b->i->>'type'='ColumnSet' loop
    x:=b->i; k:=x->'columns'->0->'items'->0->>'text'; n:=n+1; co:=x->'columns'->1->'items'->0->>'color';
    u1:=app.tm_i(case when big then 'm' else 'n' end||case when n<=3 then 't' else 'n' end||n); u2:=app.tm_i(case when big then 'c' else 'b' end||case co when 'Good' then 'g' when 'Warning' then 'w' when 'Attention' then 'b' else 'a' end||(b->(i+1)->>'value')); if u1 is null or u2 is null then return c; end if;
    rw:=rw||jsonb_build_object('type','ColumnSet','spacing','Small','columns',jsonb_build_array(
      jsonb_build_object('type','Column','width','24px','items',jsonb_build_array(jsonb_build_object('type','Image','url',u1,'width','24px'))),
      jsonb_build_object('type','Column','width',60,'spacing','Small','items',jsonb_build_array(app.tm_t(regexp_replace(k,'^\d+\. ',''),'{"size":"Small","weight":"Bolder"}'))),
      jsonb_build_object('type','Column','width',40,'spacing','Small','items',jsonb_build_array(jsonb_build_object('type','Image','url',u2,'size','Stretch'))),
      jsonb_build_object('type','Column','width','56px','spacing','Small','items',jsonb_build_array(app.tm_t(x->'columns'->1->'items'->0->>'text',jsonb_build_object('weight','Bolder','color',co,'horizontalAlignment','Right','wrap',false))))));
    rw:=jsonb_set(rw,array[(n-1)::text,'columns'],(select jsonb_agg(e||'{"verticalContentAlignment":"Center"}'::jsonb) from jsonb_array_elements(rw->(n-1)->'columns') e));
    i:=i+1; while b->i->>'type'='ProgressBar' loop i:=i+1; end loop;
  end loop;
  if n=0 then return c; end if;
  while i<jsonb_array_length(b) loop ex:=ex||((b->i)||jsonb_build_object('spacing',case when ex='[]' then 'Default' else 'None' end)); i:=i+1; end loop;
  select jsonb_agg(jsonb_build_object('type','ColumnSet','spacing',case when o1=2 then 'None' else 'ExtraSmall' end,'columns',jsonb_build_array(
      jsonb_build_object('type','Column','width','stretch','items',jsonb_build_array(app.tm_t(t->(o1-1)->'items'->0->>'text','{"size":"Small","isSubtle":true}'))),
      jsonb_build_object('type','Column','width','auto','items',jsonb_build_array(app.tm_t(t->(o1-1)->'items'->1->>'text',jsonb_build_object('weight','Bolder','horizontalAlignment','Right','color',coalesce(t->(o1-1)->'items'->1->>'color','Default')))))) ) order by o1) into kv from generate_series(2,3) o1;
  co:=t->0->'items'->1->>'color';
  hd:=jsonb_build_array(
    jsonb_build_object('type','ColumnSet','columns',jsonb_build_array(
      jsonb_build_object('type','Column','width','stretch','items',jsonb_build_array(b->0,b->1)),
      jsonb_build_object('type','Column','width','auto','verticalContentAlignment','Center','items',jsonb_build_array(jsonb_build_object('type','Badge','text',st,'size','Large','shape','Rounded','appearance','Tint','style',case when co in('Good','Warning','Attention') then co else 'Accent' end,
        'fallback',app.tm_t(st,jsonb_build_object('size','Small','weight','Bolder','color',co))))))),
    jsonb_build_object('type','ColumnSet','spacing','Medium','columns',jsonb_build_array(
      jsonb_build_object('type','Column','width','auto','verticalContentAlignment','Center','items',jsonb_build_array(app.tm_t(hv,jsonb_build_object('size','ExtraLarge','weight','Bolder','color',co,'wrap',false)))),
      jsonb_build_object('type','Column','width','stretch','spacing','Large','separator',true,'verticalContentAlignment','Center','items',kv))));
  if hi is not null then hd:=hd||jsonb_build_object('type','Image','url',hi,'size','Stretch','spacing','Small','altText',hl||' '||hv); end if;
  o:=(c-'msteams')||jsonb_build_object('body',jsonb_build_array(jsonb_build_object('type','Container','bleed',true,'backgroundImage',jsonb_build_object('url',tp,'fillMode','Cover'),'items',hd))||rw
    ||jsonb_build_array(jsonb_build_object('type','Container','bleed',true,'spacing','Medium','separator',true,'backgroundImage',jsonb_build_object('url',bt,'fillMode','Cover','verticalAlignment','Bottom'),'items',ex)));
  return case when octet_length(o::text)>26500 then c else o end;
end $$;
do $$ declare d text:=pg_get_functiondef('app.teams_post(bigint)'::regprocedure); a text:='c:=app.teams_card(l.product_id,l.card,l.data_date,l.test);'; begin
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'ไม่พบจุดแก้ teams_post'; end if;
  execute replace(d,a,a||' if (select value from public.settings where key=''teams_wave'') in(''ALL'',case when l.test then ''TEST'' end) then c:=app.tm_wave(c); end if;'); end $$;
revoke all on function app.tm_img_load(bigint),app.tm_i(text),app.tm_wave(jsonb) from public,anon,authenticated;
commit;
