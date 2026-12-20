-- Only when the new app is about to replace the website. Reads, changes nothing.
-- Run it in the Supabase SQL editor, then Export > Download CSV.
-- The file is personal data: keep it out of this repository, send it to nobody, and delete it after
-- "npm run import-members" (see docs/RELEASE.md).
select u.email,
       u.email_confirmed_at is not null as confirmed,
       u.created_at,
       coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', '') as name,
       coalesce(p.phone, '') as phone,
       coalesce(p.role, 'user') as role
from auth.users u
left join public.profiles p on p.id = u.id
where u.deleted_at is null
order by u.created_at;
