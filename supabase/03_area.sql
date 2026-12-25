-- รันต่อจาก 02_web.sql : ดูรายงานแยกตาม Area (จับจาก Location Code ในตาราง branches)
begin;
do $$
declare f text; d text; a text; r text[]; pairs text[]; i int;
begin
  foreach f in array array['report','report_days'] loop
    d:=pg_get_functiondef((case f when 'report' then 'public.report(text,date,date,text,text,text,text)' else 'public.report_days(text,date,date,text,text,text,text)' end)::regprocedure);
    pairs:=array[
      'p_location text DEFAULT NULL::text)','p_location text DEFAULT NULL::text, p_area text DEFAULT NULL::text)',
      '(''ALL'',''REGION'',''BRANCH'',''STAFF'')','(''ALL'',''AREA'',''REGION'',''BRANCH'',''STAFF'')',
      'and (p_location is null or b.code=p_location)','and (p_location is null or b.code=p_location) and (p_area is null or coalesce(b.area,''-'')=p_area)',
      'when ''REGION'' then coalesce(b.file_region,b.region_code)','when ''AREA'' then coalesce(b.area,''-'') when ''REGION'' then coalesce(b.file_region,b.region_code)'];
    if f='report' then pairs:=pairs||array[
      'target_unit text)','target_unit text, area text)',
      'b.name bname,','b.name bname,b.area ar,',
      'min(reg) reg,','min(reg) reg,min(ar) ar,',
      'when ''REGION'' then z.k when','when ''REGION'' then z.k when ''AREA'' then case when z.k=''-'' then ''ยังไม่ระบุ Area'' when z.k~''^[0-9]+$'' then ''Area ''||z.k else z.k end when',
      'z.tg,p.target_unit','z.tg,p.target_unit,case when p_group<>''ALL'' then z.ar end']; end if;
    for i in 1..array_length(pairs,1) by 2 loop
      if position(pairs[i] in d)=0 then raise exception 'ไม่พบ % ใน %',pairs[i],f; end if;
      d:=replace(d,pairs[i],pairs[i+1]);
    end loop;
    execute d;
    execute format('drop function public.%I(text,date,date,text,text,text,text)',f);
    execute format('revoke all on function public.%I(text,date,date,text,text,text,text,text) from public,anon,authenticated',f);
    execute format('grant execute on function public.%I(text,date,date,text,text,text,text,text) to authenticated',f);
  end loop;
end $$;
commit;
