-- Find a part by its factory part number: the rider's text with dashes, dots and spaces removed, matched from the start of the
-- number on file for this one bike's catalogue. Read-only; same access as part_search.
create or replace function public.part_number_search(p_catalog uuid, p_key text)
returns table(part_number text, description text, assembly text, quantity_raw text)
language sql stable set search_path to '' as $f$
 select p.part_number, p.description, a.name, p.quantity_raw
 from public.parts p join public.part_assemblies a on a.id=p.assembly_id
 where a.catalog_id=p_catalog and length(p_key) between 5 and 40 and p_key ~ '^[A-Z0-9]+$'
  and upper(regexp_replace(coalesce(p.part_number,''),'[^A-Za-z0-9]','','g')) like p_key||'%'
 order by a.position, p.position
 limit 20
$f$;
revoke all on function public.part_number_search(uuid,text) from public,anon;
grant execute on function public.part_number_search(uuid,text) to authenticated,service_role;
