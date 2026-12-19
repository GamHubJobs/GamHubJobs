-- Read-only. Save this output before running any other file in this folder.
-- Lists owners and permissions only; it reads no application rows.
select 'table' as kind, c.relname::text as object,
       pg_get_userbyid(c.relowner)::text as owner, c.relacl::text as acl
from pg_class c
where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
union all
select 'column', a.attrelid::regclass::text || '.' || a.attname, null, a.attacl::text
from pg_attribute a join pg_class c on c.oid = a.attrelid
where c.relnamespace = 'public'::regnamespace and a.attacl is not null
union all
select 'function', p.oid::regprocedure::text,
       pg_get_userbyid(p.proowner)::text, p.proacl::text
from pg_proc p where p.pronamespace = 'public'::regnamespace
union all
select 'policy', tablename || '.' || policyname, roles::text,
       cmd || ' using=' || coalesce(qual, '-') || ' check=' || coalesce(with_check, '-')
from pg_policies where schemaname = 'public'
order by 1, 2;
