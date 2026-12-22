-- Read-only. Run it in the SQL editor each time you make a copy (PLATFORM.md, "Your own copy"),
-- then Export > Download CSV and keep the file in the same folder as the copy.
-- It changes nothing and reads no personal data: only permissions, extension names, the sign-up
-- trigger and the Storage rules, which the copy's schema.sql leaves out.
select 'can read accounts' as item,
       (has_table_privilege('postgres', 'auth.users', 'select')
        and has_table_privilege('postgres', 'auth.identities', 'select'))::text as detail
union all
select 'extension', e.extname || ' ' || e.extversion from pg_extension e
union all
select 'trigger on auth.users', pg_get_triggerdef(t.oid) || ';'
from pg_trigger t where t.tgrelid = 'auth.users'::regclass and not t.tgisinternal
union all
select 'storage rule', p.policyname || ' (' || p.cmd || ' on storage.' || p.tablename || ')'
from pg_policies p where p.schemaname = 'storage';
