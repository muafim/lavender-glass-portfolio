-- The hosted Data API enforces safe updates, including inside the CMS RPC.
-- Only replace records that belong to the locked, previously read revision.
-- On a fresh local replay the original writer may still be in public until
-- two_administrators moves it. On staging it is already private.
do $migration$
declare
  writer regprocedure := coalesce(
    to_regprocedure('portfolio_private.portfolio_commit(integer,jsonb,boolean)'),
    to_regprocedure('public.portfolio_commit(integer,jsonb,boolean)')
  );
  definition text;
begin
  if writer is null or (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid=writer)
      is distinct from 'b66f4c0b358a84731760759aee8712f6' then
    raise exception 'Unrecognized CMS writer. Review changes before applying.';
  end if;
  definition := replace(pg_get_functiondef(writer),chr(13),'');
  definition := replace(definition, $before$ delete from portfolio_private.media_use;
 foreach t in array portfolio_private.content_tables() || array['media_assets'] loop
   execute format('delete from public.%I',t);
 end loop;$before$, $after$ declare
   previous_graph jsonb := public.portfolio_read(true);
 begin
   delete from portfolio_private.media_use u
   where u.asset_id in (select m->>'id' from jsonb_array_elements(previous_graph->'media_assets') m);
   foreach t in array portfolio_private.content_tables() || array['media_assets'] loop
     if t='media_assets' then
       delete from public.media_assets a
       where a.id in (select m->>'id' from jsonb_array_elements(previous_graph->'media_assets') m);
     else
       execute format('delete from public.%I r where (r.id,r.status) in
         (select old.id,old.status from jsonb_to_recordset($1) old(id text,status public.portfolio_status))',t)
         using previous_graph->t;
     end if;
   end loop;
 end;$after$);
  definition := replace(definition,
    $before$private_state=coalesce(batches->'private_state','{}');$before$,
    $after$private_state=coalesce(batches->'private_state','{}')
 where singleton and revision=expected;
 if not found then raise exception 'stale revision' using errcode='40001'; end if;$after$);
  if position('previous_graph jsonb' in definition)=0 or position('where singleton and revision=expected' in definition)=0 then
    raise exception 'Could not scope all CMS writes.';
  end if;
  execute definition;
end $migration$;
