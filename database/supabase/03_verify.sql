-- Read-only. Every row should say ok = true after 01_containment.sql.
select check_name, ok from (
  select r || ' cannot write profiles' as check_name,
         not (has_table_privilege(r, 'public.profiles', 'INSERT, UPDATE, DELETE, TRUNCATE')
              or has_any_column_privilege(r, 'public.profiles', 'INSERT, UPDATE')) as ok
  from unnest(array['anon', 'authenticated']) r
  union all
  select r || ' cannot insert jobs', not has_any_column_privilege(r, 'public.jobs', 'INSERT')
  from unnest(array['anon', 'authenticated']) r
  union all
  select r || ' cannot run ' || f, not has_function_privilege(r, f, 'EXECUTE')
  from unnest(array['anon', 'authenticated', 'service_role']) r
  cross join unnest(array['public.add_paid_downloads(uuid,text,text,integer,text)',
                          'public.increment_downloads(uuid)']) f
  union all
  select r || ' can still read public jobs',
         has_table_privilege(r, 'public.jobs', 'SELECT') and has_table_privilege(r, 'public.profiles', 'SELECT')
  from unnest(array['anon', 'authenticated']) r
  union all
  select 'job insert policy forces pending and unpaid',
         coalesce((select with_check ~ 'approved = false' and with_check ~ 'payment_verified = false'
                   from pg_policies where schemaname = 'public' and policyname = 'jobs_insert_authenticated'), false)
) checks order by ok, check_name;
