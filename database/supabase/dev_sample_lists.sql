-- GamHub Dev and the automated tests only: many made-up listings, to try the lists page by page.
-- Run by dev-setup.ps1 -SampleListings. Never part of live-apply.ps1. Every entry starts with "demo-" and belongs to a made-up
-- account at example.test, so dev-setup.ps1 -RemoveSampleListings can take exactly these away again.
begin;
do $$ begin
  if (select count(*) from auth.users where email not like '%@example.test') > 20 then raise exception 'This project has real accounts. Sample listings belong in the development project only.'; end if;
end $$;
delete from public.jobs where slug like 'demo-%';
delete from auth.users where email like 'demo%@example.test';
insert into auth.users (id, email) select ('dddddddd-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'demo' || n || '@example.test' from generate_series(1, 120) n;
insert into public.companies (id, owner_id, slug, name, industry, location, description, plan, featured, status, approved_at)
  select ('dddddddd-0000-4000-9000-' || lpad(n::text, 12, '0'))::uuid, ('dddddddd-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'demo-company-' || n,
    (array['Baobab', 'River', 'Kora', 'Sunrise', 'Palm', 'Atlantic'])[1 + n % 6] || ' ' || (array['Foods', 'Tours', 'Trading', 'Clinic', 'Studio'])[1 + n % 5] || ' ' || n,
    (array['Hospitality', 'IT & Tech', 'Finance', 'Healthcare', 'Education'])[1 + n % 5], (array['Banjul, Gambia', 'Serekunda, Gambia', 'Bakau, Gambia', 'Brikama, Gambia'])[1 + n % 4],
    'A made-up company for trying the website. ' || repeat('It does not exist. ', 8), (array['free', 'free', 'free', 'premium30', 'premium60'])[1 + n % 5], n % 5 > 2, 'approved', now() - n * interval '3 hours'
  from generate_series(1, 70) n;
alter table public.jobs disable trigger user;
insert into public.jobs (slug, title, company, email, location, type, description, requirements, salary, deadline, experience, industry, category, plan, approved, submitted_at, expires_at, company_id, application_mode)
  select 'demo-job-' || n, t.title || ' ' || n, c.name, 'jobs@example.test', c.location, (array['Full Time', 'Full Time', 'Part Time', 'Contract', 'Internship'])[1 + n % 5],
    'A made-up job for trying the website. ' || repeat('You work with a friendly team, talk to customers and keep good records. ', 14) || case when n % 60 = 0 then 'You use Zoomcraft every day.' else '' end,
    repeat('• You read and write well' || chr(10), 6), 'D' || (8 + n % 30) || ',000', to_char(now() + (1 + n % 40) * interval '1 day', 'YYYY-MM-DD'), (1 + n % 6) || ' years', t.field, t.field,
    (array['free', 'free', 'free', 'free', 'free', 'free', 'premium30', 'premium60'])[1 + n % 8], true, now() - n * interval '1 hour', now() + interval '60 days', c.id, 'both'
  from generate_series(1, 300) n
  cross join lateral (select (array['Accountant', 'Nurse', 'Driver', 'Web Developer', 'Teacher', 'Waiter'])[1 + n % 6] as title, (array['Finance', 'Healthcare', 'Transport & Logistics', 'IT & Tech', 'Education', 'Hospitality'])[1 + n % 6] as field) t
  join public.companies c on c.slug = 'demo-company-' || (1 + n % 70);
alter table public.jobs enable trigger user;
insert into public.talent_profiles (owner_id, slug, full_name, headline, category, location, experience_years, skills, bio, details, plan, featured, status, approved_at)
  select ('dddddddd-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'demo-talent-' || n, 'Demo Person ' || n, (array['Accountant', 'Nurse', 'Driver', 'Designer'])[1 + n % 4],
    (array['Finance', 'Healthcare', 'Logistics', 'Design'])[1 + n % 4], 'Banjul, Gambia', n % 12, array['Excel', 'Customer care', 'Skill ' || n], 'A made-up person for trying the website. ' || repeat('Careful and on time. ', 10),
    jsonb_build_object('availability', (array['Immediately', '2 Weeks', '1 Month'])[1 + n % 3], 'job_type', 'Full-Time', 'work', '[]'::jsonb, 'education', '[]'::jsonb), (array['free', 'free', 'free', 'premium30', 'premium60'])[1 + n % 5], n % 5 = 4, 'approved', now() - n * interval '2 hours'
  from generate_series(1, 120) n;
commit;
