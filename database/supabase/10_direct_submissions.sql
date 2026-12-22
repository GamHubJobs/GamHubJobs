-- GamHub Jobs platform, part 4: direct submissions on the website. Run after 09_storage.sql.
-- What it adds:
--   • public-media: a public store for logos, company pictures and profile photos (PNG, JPEG or WebP, 2 MB).
--     People can only put files in their own folder; a logo address is accepted only if it points to a file
--     that the person uploaded there.
--   • private-documents also takes JPEG and PNG (photos of certificates), and the file kinds certificate,
--     portfolio, job_attachment and company_document. Who may open a file does not change.
--   • Jobs: supporting files, a reference (JOB-XXXXXXXX), "sent twice" protection, "waiting for payment" for a
--     paid plan without credits (the payment, once confirmed, releases the job for review), and "corrections
--     requested" from the administrator.
--   • Applications: up to 3 supporting files besides the CV, visible to the employer like the CV.
-- Functions below with the same name as in 08 replace them; always run 07, 08, 09 and 10 in that order.
-- Nothing here deletes or changes existing data. Safe to run again.

begin;
set local lock_timeout = '5s';

-- ════════════════ Columns and tables ════════════════

alter table public.jobs add column if not exists awaiting_payment boolean not null default false;
alter table public.jobs add column if not exists changes_requested boolean not null default false;
alter table public.companies add column if not exists gallery text[] not null default '{}';
alter table public.talent_profiles add column if not exists photo_url text;
do $$ begin
  alter table public.companies add constraint companies_gallery_chk check (cardinality(gallery) <= 6);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.talent_profiles add constraint talent_photo_chk check (char_length(photo_url) <= 500);
exception when duplicate_object then null; end $$;

-- File kinds and types. The old checks had the names PostgreSQL gave them in 07.
alter table public.documents drop constraint if exists documents_kind_check;
alter table public.documents drop constraint if exists documents_mime_type_check;
do $$ begin
  alter table public.documents add constraint documents_kind_chk
    check (kind in ('cv', 'other', 'certificate', 'portfolio', 'job_attachment', 'company_document'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.documents add constraint documents_mime_chk check (mime_type in ('application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/jpeg', 'image/png'));
exception when duplicate_object then null; end $$;

-- Requests to change a listing ("Update your company / job / profile") are kept with the service requests.
alter table public.service_requests drop constraint if exists service_requests_service_check;
alter table public.service_requests drop constraint if exists service_requests_message_check;
do $$ begin
  alter table public.service_requests add constraint service_requests_service_chk
    check (service in ('social_media', 'update_company', 'update_job', 'update_talent'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.service_requests add constraint service_requests_message_chk
    check (char_length(message) between 10 and case when service = 'social_media' then 3000 else 12000 end);
exception when duplicate_object then null; end $$;

create table if not exists public.job_attachments (
  job_id uuid not null references public.jobs(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (job_id, document_id));
create table if not exists public.application_documents (
  application_id uuid not null references public.applications(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (application_id, document_id));
create index if not exists job_attachments_doc_idx on public.job_attachments (document_id);
create index if not exists application_documents_doc_idx on public.application_documents (document_id);
-- Read and written only through the functions below. A new Supabase table is open to browsers until this runs.
alter table public.job_attachments enable row level security;
alter table public.application_documents enable row level security;
revoke all on table public.job_attachments, public.application_documents from public, anon, authenticated;

-- Visitors may see the new public pictures; nothing else new is public.
grant select (gallery) on public.companies to anon, authenticated;
grant select (photo_url) on public.talent_profiles to anon, authenticated;

-- ════════════════ File stores ════════════════

update storage.buckets set allowed_mime_types = array['application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/jpeg', 'image/png']
  where id = 'private-documents';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('public-media', 'public-media', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

/** How many pictures a person keeps in public-media (at most 30, so the free storage is not filled). */
create or replace function ghj_private.media_count(p_user uuid) returns int
language sql stable security definer set search_path = '' as $f$
  select count(*)::int from storage.objects where bucket_id = 'public-media' and (storage.foldername(name))[1] = p_user::text;
$f$;

/** True when a picture is shown on a job, company or talent profile, so deleting it would break the page. */
create or replace function ghj_private.media_in_use(p_name text) returns boolean
language sql stable security definer set search_path = '' as $f$
  select exists (select 1 from public.jobs where deleted_at is null and logo_url like '%/public-media/' || p_name)
    or exists (select 1 from public.companies where logo_url like '%/public-media/' || p_name
               or exists (select 1 from unnest(gallery) g where g like '%/public-media/' || p_name)
               or coalesce(pending_change::text, '') like '%/public-media/' || p_name || '"%')
    or exists (select 1 from public.talent_profiles where photo_url like '%/public-media/' || p_name
               or coalesce(pending_change::text, '') like '%/public-media/' || p_name || '"%');
$f$;

drop policy if exists ghj_media_insert_own on storage.objects;
create policy ghj_media_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'public-media' and (storage.foldername(name))[1] = auth.uid()::text
    and not exists (select 1 from public.profiles where id = auth.uid() and disabled_at is not null)
    and ghj_private.media_count(auth.uid()) < 30);
drop policy if exists ghj_media_read_own on storage.objects;
create policy ghj_media_read_own on storage.objects for select to authenticated
  using (bucket_id = 'public-media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists ghj_media_delete_own on storage.objects;
create policy ghj_media_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'public-media' and (storage.foldername(name))[1] = auth.uid()::text and not ghj_private.media_in_use(name));
-- No update policy: a picture is replaced by uploading a new one.

-- ════════════════ Helpers ════════════════

create or replace function ghj_private.ref(p_prefix text, p_id uuid) returns text
language sql immutable set search_path = '' as $f$
  select p_prefix || '-' || upper(substr(replace(p_id::text, '-', ''), 1, 8));
$f$;

/** A picture address: only one in the person's own public-media folder, on a Supabase project, that exists. */
create or replace function ghj_private.media_url(p_url text, p_user uuid, p_label text) returns text
language plpgsql stable security definer set search_path = '' as $f$
declare v_name text;
begin
  if p_url is null then return null; end if;
  if p_url !~ '^(https://[a-z0-9]{20}\.supabase\.co|http://(localhost|127\.0\.0\.1)(:[0-9]+)?)/storage/v1/object/public/public-media/[0-9a-f-]{36}/[A-Za-z0-9._-]{1,120}$' then
    perform ghj_private.fail('BAD_IMAGE', p_label || ' must be a picture uploaded on GamHub Jobs.');
  end if;
  v_name := substring(p_url from '/public-media/(.*)$');
  if split_part(v_name, '/', 1) <> p_user::text then perform ghj_private.fail('BAD_IMAGE', p_label || ' is not one of your pictures.'); end if;
  if not exists (select 1 from storage.objects where bucket_id = 'public-media' and name = v_name) then
    perform ghj_private.fail('NO_FILE', p_label || ': the upload did not finish. Please choose the picture again.');
  end if;
  return p_url;
end; $f$;

/** A list of the person's own uploaded files, of the given kinds, at most p_max. */
create or replace function ghj_private.my_documents(p jsonb, p_user uuid, p_kinds text[], p_max int) returns uuid[]
language plpgsql stable security definer set search_path = '' as $f$
declare v_ids uuid[];
begin
  if p is null or jsonb_typeof(p) = 'null' then return '{}'; end if;
  if jsonb_typeof(p) <> 'array' then perform ghj_private.fail('BAD_FILES', 'The attached files were not understood.'); end if;
  begin
    select coalesce(array_agg(distinct x::uuid), '{}') into v_ids from jsonb_array_elements_text(p) x;
  exception when others then perform ghj_private.fail('BAD_FILES', 'The attached files were not understood.'); end;
  if cardinality(v_ids) > p_max then perform ghj_private.fail('TOO_MANY_FILES', 'Attach at most ' || p_max || ' files.'); end if;
  if (select count(*) from public.documents where id = any(v_ids) and owner_id = p_user and kind = any(p_kinds)) <> cardinality(v_ids) then
    perform ghj_private.fail('BAD_FILES', 'One of the attached files is not yours, or not the right kind.');
  end if;
  return v_ids;
end; $f$;


-- ════════════════ Files ════════════════

/** Records an uploaded private file. Its type and size are taken from storage when storage reports them. */
create or replace function public.register_document(p_path text, p_file_name text, p_mime text, p_size int, p_kind text default 'cv')
returns jsonb language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); d public.documents; o record; v_mime text; v_size int; v_kind text := coalesce(p_kind, 'cv');
begin
  if split_part(p_path, '/', 1) <> v::text or p_path like '%..%' then perform ghj_private.fail('BAD_PATH', 'That file is not yours.'); end if;
  select metadata into o from storage.objects where bucket_id = 'private-documents' and name = p_path;
  if not found then perform ghj_private.fail('NO_FILE', 'The upload did not finish. Please try again.'); end if;
  v_mime := coalesce(nullif(o.metadata ->> 'mimetype', ''), p_mime);
  v_size := coalesce((o.metadata ->> 'size')::int, p_size);
  if v_kind not in ('cv', 'other', 'certificate', 'portfolio', 'job_attachment', 'company_document') then
    perform ghj_private.fail('BAD_KIND', 'Unknown kind of file.');
  end if;
  if v_mime not in ('application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/jpeg', 'image/png')
     or (v_kind = 'cv' and v_mime not in ('application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')) then
    perform ghj_private.fail('BAD_FILE_TYPE', case when v_kind = 'cv' then 'A CV must be a PDF or Word (.docx) file.'
      else 'Files must be PDF, Word (.docx), JPEG or PNG.' end);
  end if;
  if (select count(*) from public.documents where owner_id = v) >= 30 then
    perform ghj_private.fail('TOO_MANY_FILES', 'You can keep 30 files. Please delete one first.');
  end if;
  insert into public.documents (owner_id, path, file_name, mime_type, size_bytes, kind)
  values (v, p_path, left(btrim(p_file_name), 200), v_mime, v_size, v_kind) returning * into d;
  return to_jsonb(d);
end; $f$;

/** Removes the record of a file. The page deletes the file itself from storage first.
    A file that an employer is still considering, or that is attached to a job under review, cannot be removed. */
create or replace function public.delete_my_document(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); v_path text;
begin
  if exists (select 1 from public.applications a where a.applicant_id = v and a.status not in ('withdrawn', 'rejected', 'hired')
             and (a.document_id = p_id or exists (select 1 from public.application_documents x where x.application_id = a.id and x.document_id = p_id))) then
    perform ghj_private.fail('IN_USE', 'This file is part of an open application. Withdraw the application first.');
  end if;
  if exists (select 1 from public.job_attachments x join public.jobs j on j.id = x.job_id
             where x.document_id = p_id and j.owner_id = v and j.deleted_at is null and j.closed_at is null) then
    perform ghj_private.fail('IN_USE', 'This file is attached to one of your jobs. Remove it from the job first.');
  end if;
  update public.talent_profiles set cv_document_id = null where owner_id = v and cv_document_id = p_id;
  delete from public.documents where id = p_id and owner_id = v returning path into v_path;
  if v_path is null then perform ghj_private.fail('NOT_FOUND', 'File not found.'); end if;
  return v_path;
end; $f$;

/** Who may open a file: its owner, an administrator, and an employer the person applied to (CV or supporting file). */
create or replace function ghj_private.may_open_document(p_name text) returns boolean
language sql stable security definer set search_path = '' as $f$
  select exists (select 1 from public.documents d join public.applications a on a.document_id = d.id
    join public.jobs j on j.id = a.job_id where d.path = p_name and j.owner_id = auth.uid() and a.status <> 'withdrawn')
  or exists (select 1 from public.documents d join public.application_documents x on x.document_id = d.id
    join public.applications a on a.id = x.application_id join public.jobs j on j.id = a.job_id
    where d.path = p_name and j.owner_id = auth.uid() and a.status <> 'withdrawn');
$f$;

create or replace function public.document_path(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); v_path text; v_owner uuid;
begin
  select d.path, d.owner_id into v_path, v_owner from public.documents d where d.id = p_id;
  if v_path is null or not (v_owner = v or ghj_private.is_admin(v) or ghj_private.may_open_document(v_path)) then
    perform ghj_private.fail('NOT_FOUND', 'File not found.');
  end if;
  -- An employer or administrator opening someone's file is recorded; the owner opening their own is not.
  if v_owner <> v then perform ghj_private.audit(v, 'document.open', 'document', p_id::text, jsonb_build_object('owner', v_owner)); end if;
  return v_path;
end; $f$;

/** Supporting files (certificates, portfolio) added to my application, at most 3, while the employer can still read it. */
create or replace function public.add_application_documents(p_application uuid, p_documents uuid[]) returns int
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); a public.applications; v_ids uuid[];
begin
  select * into a from public.applications where id = p_application and applicant_id = v for update;
  if not found then perform ghj_private.fail('NOT_FOUND', 'Application not found.'); end if;
  if a.status in ('withdrawn', 'rejected', 'hired') then perform ghj_private.fail('CLOSED', 'This application is closed.'); end if;
  v_ids := ghj_private.my_documents(to_jsonb(coalesce(p_documents, '{}')), v, array['certificate', 'portfolio', 'other', 'cv'], 3);
  if (select count(*) from public.application_documents where application_id = a.id and document_id <> all(v_ids)) + cardinality(v_ids) > 3 then
    perform ghj_private.fail('TOO_MANY_FILES', 'An application can have at most 3 supporting files.');
  end if;
  insert into public.application_documents (application_id, document_id) select a.id, x from unnest(v_ids) x on conflict do nothing;
  return (select count(*) from public.application_documents where application_id = a.id);
end; $f$;

-- ════════════════ Companies and talent profiles: pictures ════════════════

create or replace function ghj_private.company_fields(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := auth.uid(); v_gallery text[] := '{}'; g text;
begin
  if jsonb_typeof(p -> 'gallery') = 'array' then
    if jsonb_array_length(p -> 'gallery') > 6 then perform ghj_private.fail('TOO_MANY_FILES', 'Add at most 6 company pictures.'); end if;
    for g in select jsonb_array_elements_text(p -> 'gallery') loop
      v_gallery := v_gallery || ghj_private.media_url(nullif(btrim(g), ''), v, 'A company picture');
    end loop;
    v_gallery := array_remove(v_gallery, null);
  end if;
  return jsonb_strip_nulls(jsonb_build_object(
    'name', ghj_private.txt(p, 'name', 120, true, 'Company name'),
    'industry', ghj_private.txt(p, 'industry', 80), 'location', ghj_private.txt(p, 'location', 120),
    'website', ghj_private.web_address(ghj_private.txt(p, 'website', 300), 'Website'),
    'email', ghj_private.txt(p, 'email', 200), 'phone', ghj_private.txt(p, 'phone', 40),
    'size', ghj_private.txt(p, 'size', 40), 'description', ghj_private.txt(p, 'description', 5000)))
    -- The logo and pictures are part of the change only when the form sends them; a form without them keeps them.
    || case when p ? 'logo_url' then jsonb_build_object('logo_url', ghj_private.media_url(ghj_private.txt(p, 'logo_url', 500), v, 'The logo')) else '{}' end
    || case when p ? 'gallery' then jsonb_build_object('gallery', to_jsonb(v_gallery)) else '{}' end;
end; $f$;

/** Creates or edits my company. New and rejected profiles wait for review; edits to a live profile
    are kept aside until an administrator approves them, so the live page never shows unchecked text. */
create or replace function public.save_my_company(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); f jsonb := ghj_private.company_fields(p); c public.companies; v_gallery text[];
begin
  if char_length(f ->> 'name') < 2 then perform ghj_private.fail('MISSING_NAME', 'Company name is required.'); end if;
  select coalesce(array_agg(x), '{}') into v_gallery from jsonb_array_elements_text(f -> 'gallery') x;
  select * into c from public.companies where owner_id = v for update;
  if not found then
    insert into public.companies (owner_id, slug, name, industry, location, website, email, phone, size, description, logo_url, gallery)
    values (v, ghj_private.slug(f ->> 'name'), f ->> 'name', f ->> 'industry', f ->> 'location', f ->> 'website', f ->> 'email',
      f ->> 'phone', f ->> 'size', f ->> 'description', f ->> 'logo_url', v_gallery) returning * into c;
    update public.profiles set account_type = 'employer' where id = v;
    perform ghj_private.notify(v, 'review', 'We received your company profile: ' || c.name,
      'Reference ' || ghj_private.ref('CO', c.id) || '. Our team reviews it before it goes live.', '/dashboard?tab=company');
    perform ghj_private.notify_admins('review', 'New company to review: ' || c.name, ghj_private.ref('CO', c.id), '/admin?tab=companies');
    perform ghj_private.audit(v, 'company.create', 'company', c.id::text);
  elsif c.status = 'approved' then
    update public.companies set pending_change = f, updated_at = now() where id = c.id returning * into c;
    perform ghj_private.notify_admins('review', 'Changes to review: ' || c.name, ghj_private.ref('CO', c.id), '/admin?tab=companies');
  elsif c.status = 'hidden' then
    perform ghj_private.fail('HIDDEN', 'This profile was hidden by GamHub Jobs. Please contact us.');
  else
    update public.companies set name = f ->> 'name', industry = f ->> 'industry', location = f ->> 'location',
      website = f ->> 'website', email = f ->> 'email', phone = f ->> 'phone', size = f ->> 'size',
      description = f ->> 'description',
      logo_url = case when f ? 'logo_url' then f ->> 'logo_url' else logo_url end,
      gallery = case when f ? 'gallery' then v_gallery else gallery end, status = 'pending', review_note = null, updated_at = now()
    where id = c.id returning * into c;
  end if;
  return to_jsonb(c) - 'reviewed_by' || jsonb_build_object('reference', ghj_private.ref('CO', c.id));
end; $f$;

create or replace function ghj_private.talent_fields(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v_skills text[]; v_years int;
begin
  select coalesce(array_agg(left(btrim(s), 60)) filter (where btrim(s) <> ''), '{}') into v_skills
    from jsonb_array_elements_text(case when jsonb_typeof(p -> 'skills') = 'array' then p -> 'skills' else '[]' end) s;
  if cardinality(v_skills) > 40 then perform ghj_private.fail('TOO_MANY_SKILLS', 'Please list at most 40 skills.'); end if;
  begin v_years := nullif(p ->> 'experience_years', '')::int;
  exception when others then perform ghj_private.fail('BAD_YEARS', 'Years of experience must be a number.'); end;
  if v_years < 0 or v_years > 60 then perform ghj_private.fail('BAD_YEARS', 'Years of experience must be between 0 and 60.'); end if;
  if pg_column_size(p -> 'details') > 100000 then perform ghj_private.fail('TOO_LONG_DETAILS', 'The portfolio and history are too long.'); end if;
  return jsonb_build_object(
    'full_name', ghj_private.txt(p, 'full_name', 120, true, 'Full name'),
    'headline', ghj_private.txt(p, 'headline', 160), 'category', ghj_private.txt(p, 'category', 80),
    'location', ghj_private.txt(p, 'location', 120), 'experience_years', v_years, 'skills', to_jsonb(v_skills),
    'bio', ghj_private.txt(p, 'bio', 5000), 'email', ghj_private.txt(p, 'email', 200), 'phone', ghj_private.txt(p, 'phone', 40),
    'details', case when jsonb_typeof(p -> 'details') = 'object' then p -> 'details' else '{}' end)
    || case when p ? 'photo_url' then jsonb_build_object('photo_url', ghj_private.media_url(ghj_private.txt(p, 'photo_url', 500), auth.uid(), 'The profile photo')) else '{}' end;
end; $f$;

create or replace function public.save_my_talent_profile(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); f jsonb := ghj_private.talent_fields(p); t public.talent_profiles; v_skills text[];
begin
  select coalesce(array_agg(s), '{}') into v_skills from jsonb_array_elements_text(f -> 'skills') s;
  select * into t from public.talent_profiles where owner_id = v for update;
  if not found then
    insert into public.talent_profiles (owner_id, slug, full_name, headline, category, location, experience_years, skills, bio, email, phone, photo_url, details)
    values (v, ghj_private.slug(f ->> 'full_name'), f ->> 'full_name', f ->> 'headline', f ->> 'category', f ->> 'location',
      (f ->> 'experience_years')::int, v_skills, f ->> 'bio', f ->> 'email', f ->> 'phone', f ->> 'photo_url', f -> 'details') returning * into t;
    perform ghj_private.notify(v, 'review', 'We received your talent profile',
      'Reference ' || ghj_private.ref('TP', t.id) || '. Our team reviews it before it goes live.', '/dashboard?tab=talent');
    perform ghj_private.notify_admins('review', 'New talent profile to review: ' || t.full_name, ghj_private.ref('TP', t.id), '/admin?tab=talent');
    perform ghj_private.audit(v, 'talent.create', 'talent', t.id::text);
  elsif t.status = 'approved' then
    update public.talent_profiles set pending_change = f, updated_at = now() where id = t.id returning * into t;
    perform ghj_private.notify_admins('review', 'Changes to review: ' || t.full_name, ghj_private.ref('TP', t.id), '/admin?tab=talent');
  elsif t.status = 'hidden' then
    perform ghj_private.fail('HIDDEN', 'This profile was hidden by GamHub Jobs. Please contact us.');
  else
    update public.talent_profiles set full_name = f ->> 'full_name', headline = f ->> 'headline', category = f ->> 'category',
      location = f ->> 'location', experience_years = (f ->> 'experience_years')::int, skills = v_skills, bio = f ->> 'bio',
      email = f ->> 'email', phone = f ->> 'phone', photo_url = case when f ? 'photo_url' then f ->> 'photo_url' else photo_url end,
      details = f -> 'details', status = 'pending', review_note = null, updated_at = now()
    where id = t.id returning * into t;
  end if;
  return to_jsonb(t) - 'reviewed_by' || jsonb_build_object('reference', ghj_private.ref('TP', t.id));
end; $f$;

-- ════════════════ Jobs ════════════════

create or replace function ghj_private.job_fields(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare v_deadline date; v_mode text := coalesce(nullif(p ->> 'application_mode', ''), 'external'); v_apply text; v_email text;
begin
  if p ->> 'deadline' is not null and p ->> 'deadline' <> '' then
    begin v_deadline := (p ->> 'deadline')::date;
    exception when others then perform ghj_private.fail('BAD_DEADLINE', 'The closing date is not a date.'); end;
    if v_deadline < current_date then perform ghj_private.fail('BAD_DEADLINE', 'The closing date has already passed.'); end if;
  end if;
  if v_mode not in ('external', 'platform', 'both') then perform ghj_private.fail('BAD_MODE', 'Choose how people should apply.'); end if;
  v_apply := ghj_private.web_address(ghj_private.txt(p, 'apply_url', 500), 'Application link');
  v_email := ghj_private.txt(p, 'email', 200, true, 'Contact email');
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then perform ghj_private.fail('BAD_EMAIL', 'Please give a valid contact email.'); end if;
  return jsonb_build_object(
    'title', ghj_private.txt(p, 'title', 120, true, 'Job title'), 'company', ghj_private.txt(p, 'company', 120),
    'email', v_email, 'location', ghj_private.txt(p, 'location', 120), 'type', coalesce(ghj_private.txt(p, 'type', 40), 'Full Time'),
    'description', ghj_private.txt(p, 'description', 8000), 'requirements', ghj_private.txt(p, 'requirements', 8000),
    'salary', ghj_private.txt(p, 'salary', 120), 'deadline', v_deadline::text, 'experience', ghj_private.txt(p, 'experience', 120),
    'industry', ghj_private.txt(p, 'industry', 80), 'category', ghj_private.txt(p, 'category', 80),
    'website', ghj_private.web_address(ghj_private.txt(p, 'website', 300), 'Website'), 'apply_url', v_apply,
    'perks', ghj_private.txt(p, 'perks', 2000), 'logo_url', ghj_private.media_url(ghj_private.txt(p, 'logo_url', 500), auth.uid(), 'The logo'),
    'application_mode', v_mode);
end; $f$;

/** Posts a job for review. Free: one per account, as before. Standard or Premium: uses one job credit; without a
    credit, the job waits for payment (the order is returned) and goes to review once the payment is confirmed.
    The same job sent again within 30 minutes (a double click, or WhatsApp after the website) returns the first one. */
create or replace function public.submit_job(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare
  v uuid := ghj_private.me(); f jsonb := ghj_private.job_fields(p); v_plan text := coalesce(nullif(p ->> 'plan', ''), 'free');
  c public.companies; v_credit uuid; j public.jobs; v_admin boolean := ghj_private.is_admin(v); v_docs uuid[];
  v_awaiting boolean := false; v_order jsonb; v_ref text; v_company text;
begin
  if not ghj_private.setting_on('platform_submissions') then
    perform ghj_private.fail('SUBMISSIONS_OFF', 'Online posting is paused. Please send your job on WhatsApp.');
  end if;
  perform ghj_private.plan_of('job', v_plan);
  v_docs := ghj_private.my_documents(p -> 'attachments', v, array['job_attachment', 'company_document', 'other'], 3);
  select * into c from public.companies where owner_id = v;
  v_company := coalesce(c.name, f ->> 'company');
  if v_company is null then perform ghj_private.fail('MISSING_COMPANY', 'Company name is required.'); end if;

  select * into j from public.jobs where owner_id = v and deleted_at is null and lower(title) = lower(f ->> 'title')
    and lower(company) = lower(v_company) and submitted_at > now() - interval '30 minutes' order by submitted_at desc limit 1;
  if found then
    return jsonb_build_object('id', j.id, 'slug', j.slug, 'plan', j.plan, 'reference', ghj_private.ref('JOB', j.id), 'duplicate', true,
      'status', case when j.awaiting_payment then 'awaiting_payment' when j.approved then 'live' else 'pending' end);
  end if;

  if f ->> 'application_mode' = 'external' and f ->> 'apply_url' is null then
    f := jsonb_set(f, '{application_mode}', '"both"'); -- no outside link: people apply here, or by the email given
  end if;
  if v_plan <> 'free' then
    select id into v_credit from public.job_credits
      where user_id = v and used < total and (expires_at is null or expires_at > now()) and (plan is null or plan = v_plan)
      order by expires_at nulls last, created_at limit 1 for update;
    if v_credit is null then
      if (select count(*) from public.jobs where owner_id = v and awaiting_payment and deleted_at is null) >= 3 then
        perform ghj_private.fail('TOO_MANY_UNPAID', 'You have 3 jobs waiting for payment. Pay for them, or delete one, before sending another.');
      end if;
      v_order := public.create_payment_order('job', v_plan, null);
      v_awaiting := true;
    else
      update public.job_credits set used = used + 1 where id = v_credit;
    end if;
  end if;
  if v_credit is not null or v_admin or v_awaiting then perform set_config('ghj.skip_free_limit', 'on', true); end if;
  insert into public.jobs (title, company, email, location, type, description, requirements, salary, deadline, experience,
    industry, category, website, apply_url, perks, logo_url, application_mode, plan, approved, rejected, payment_verified,
    owner_id, company_id, slug, credit_id, source, submitted_at, awaiting_payment)
  values (f ->> 'title', v_company, f ->> 'email', f ->> 'location', f ->> 'type', f ->> 'description',
    f ->> 'requirements', f ->> 'salary', f ->> 'deadline', f ->> 'experience', f ->> 'industry', f ->> 'category', f ->> 'website',
    f ->> 'apply_url', f ->> 'perks', coalesce(f ->> 'logo_url', c.logo_url), f ->> 'application_mode', v_plan, false, false,
    v_credit is not null, v, c.id, ghj_private.slug(f ->> 'title'), v_credit, case when v_admin then 'admin' else 'web' end, now(), v_awaiting)
  returning * into j;
  perform set_config('ghj.skip_free_limit', '', true);
  insert into public.job_attachments (job_id, document_id) select j.id, x from unnest(v_docs) x;
  v_ref := ghj_private.ref('JOB', j.id);
  perform ghj_private.notify(v, 'review', 'We received your job: ' || j.title,
    'Reference ' || v_ref || '. ' || case when v_awaiting
      then 'It goes to review once the payment for order ' || (v_order ->> 'code') || ' is confirmed.'
      else 'Our team reviews it, usually within 24 hours. You will get a notice when it is live or if anything needs changing.' end,
    '/dashboard?tab=jobs');
  perform ghj_private.notify_admins('review', case when v_awaiting then 'New job waiting for payment: ' else 'New job to review: ' end || j.title,
    j.company || ' · ' || v_ref, '/admin?tab=jobs');
  perform ghj_private.audit(v, 'job.create', 'job', j.id::text,
    jsonb_build_object('plan', v_plan, 'credit', v_credit, 'awaiting_payment', v_awaiting, 'attachments', cardinality(v_docs)));
  return jsonb_build_object('id', j.id, 'slug', j.slug, 'plan', v_plan, 'reference', v_ref, 'duplicate', false,
    'status', case when v_awaiting then 'awaiting_payment' else 'pending' end, 'order', v_order);
end; $f$;

/** Edits my job. Corrections asked for by an administrator go back for review. p.attachments, when given, replaces the files. */
create or replace function public.update_my_job(p_id uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare j public.jobs := ghj_private.own_job(p_id); f jsonb := ghj_private.job_fields(p); v_docs uuid[];
begin
  if j.closed_at is not null then perform ghj_private.fail('CLOSED', 'This job is closed.'); end if;
  if j.company_id is not null then f := jsonb_set(f, '{company}', to_jsonb(j.company)); end if;
  if p ? 'attachments' then
    v_docs := ghj_private.my_documents(p -> 'attachments', j.owner_id, array['job_attachment', 'company_document', 'other'], 3);
    delete from public.job_attachments where job_id = j.id;
    insert into public.job_attachments (job_id, document_id) select j.id, x from unnest(v_docs) x;
  end if;
  if j.approved then
    update public.jobs set pending_change = f, updated_at = now() where id = j.id;
    perform ghj_private.notify_admins('review', 'Changes to review: ' || j.title, j.company || ' · ' || ghj_private.ref('JOB', j.id), '/admin?tab=jobs');
    return jsonb_build_object('id', j.id, 'status', 'change_pending', 'reference', ghj_private.ref('JOB', j.id));
  end if;
  update public.jobs set title = f ->> 'title', company = coalesce(f ->> 'company', company), email = f ->> 'email',
    location = f ->> 'location', type = f ->> 'type', description = f ->> 'description', requirements = f ->> 'requirements',
    salary = f ->> 'salary', deadline = f ->> 'deadline', experience = f ->> 'experience', industry = f ->> 'industry',
    category = f ->> 'category', website = f ->> 'website', apply_url = f ->> 'apply_url', perks = f ->> 'perks',
    logo_url = coalesce(f ->> 'logo_url', logo_url), application_mode = f ->> 'application_mode',
    rejected = false, changes_requested = false, review_note = null, updated_at = now()
  where id = j.id;
  if j.changes_requested or j.rejected then
    perform ghj_private.notify_admins('review', 'Corrections received: ' || j.title, j.company || ' · ' || ghj_private.ref('JOB', j.id), '/admin?tab=jobs');
  end if;
  return jsonb_build_object('id', j.id, 'status', case when j.awaiting_payment then 'awaiting_payment' else 'pending' end,
    'reference', ghj_private.ref('JOB', j.id));
end; $f$;

create or replace function public.get_my_jobs() returns jsonb
language sql stable security definer set search_path = '' as $f$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', j.id, 'slug', j.slug, 'reference', ghj_private.ref('JOB', j.id), 'title', j.title, 'company', j.company, 'plan', j.plan,
    'location', j.location, 'type', j.type, 'deadline', j.deadline, 'application_mode', j.application_mode, 'apply_url', j.apply_url,
    'email', j.email, 'description', j.description, 'requirements', j.requirements, 'salary', j.salary,
    'experience', j.experience, 'industry', j.industry, 'category', j.category, 'website', j.website, 'perks', j.perks,
    'logo_url', j.logo_url,
    'status', case when j.closed_at is not null then 'closed' when j.approved and j.expires_at < now() then 'expired'
      when j.approved then 'live' when j.rejected then 'rejected' when j.awaiting_payment then 'awaiting_payment'
      when j.changes_requested then 'changes_requested' else 'pending' end,
    'review_note', j.review_note, 'change_pending', j.pending_change is not null, 'expires_at', j.expires_at,
    'submitted_at', j.submitted_at, 'updated_at', j.updated_at,
    'attachments', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'file_name', d.file_name, 'kind', d.kind)), '[]')
        from public.job_attachments x join public.documents d on d.id = x.document_id where x.job_id = j.id),
    'applications', (select jsonb_build_object('total', count(*) filter (where a.status <> 'withdrawn'),
        'new', count(*) filter (where a.status = 'submitted')) from public.applications a where a.job_id = j.id))
    order by j.submitted_at desc), '[]')
  from public.jobs j where j.owner_id = ghj_private.me() and j.deleted_at is null;
$f$;

/** The employer's view of applicants, now with each applicant's supporting files. */
create or replace function public.get_application_documents(p_application uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare v uuid := ghj_private.me();
begin
  if not exists (select 1 from public.applications a join public.jobs j on j.id = a.job_id
                 where a.id = p_application and (a.applicant_id = v or j.owner_id = v or ghj_private.is_admin(v))) then
    perform ghj_private.fail('NOT_FOUND', 'Application not found.');
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'file_name', d.file_name, 'kind', d.kind, 'mime_type', d.mime_type)), '[]')
    from public.application_documents x join public.documents d on d.id = x.document_id where x.application_id = p_application);
end; $f$;

-- ════════════════ Payments: a confirmed payment releases the jobs that were waiting for it ════════════════

create or replace function ghj_private.activate_payment(p_id uuid, p_provider text, p_reference text, p_actor uuid)
returns public.payments language plpgsql security definer set search_path = '' as $f$
declare pay public.payments; pl public.plans; v_now timestamptz := now(); v_credit uuid; r record;
begin
  select * into pay from public.payments where id = p_id for update;
  if not found or pay.status <> 'pending' or pay.user_id is null then
    perform ghj_private.fail('ALREADY_PROCESSED', 'This payment was already processed or no longer exists.');
  end if;
  pl := ghj_private.plan_of(pay.listing_type, pay.plan);
  if pay.listing_type = 'company' then
    update public.companies set plan = pay.plan, featured = pl.featured,
      expires_at = case when approved_at is not null then v_now + make_interval(days => pl.days) else expires_at end, updated_at = v_now
    where id = pay.target_id and owner_id = pay.user_id;
    if not found then perform ghj_private.fail('LISTING_GONE', 'The company profile for this payment no longer exists. Cancel the payment instead.'); end if;
  elsif pay.listing_type = 'talent' then
    update public.talent_profiles set plan = pay.plan, featured = pl.featured,
      expires_at = case when approved_at is not null then v_now + make_interval(days => pl.days) else expires_at end, updated_at = v_now
    where id = pay.target_id and owner_id = pay.user_id;
    if not found then perform ghj_private.fail('LISTING_GONE', 'The talent profile for this payment no longer exists. Cancel the payment instead.'); end if;
  end if;
  begin
    update public.payments set status = 'paid', verified = true, paid_at = v_now, provider = p_provider, reference = p_reference,
      modempay_ref = case when p_provider = 'modempay' then p_reference else modempay_ref end,
      confirmed_by = p_actor, problem = null, updated_at = v_now
    where id = p_id returning * into pay;
  exception when unique_violation then
    perform ghj_private.fail('DUPLICATE_REFERENCE', 'That reference was already used for another payment.');
  end;
  if pl.job_posts > 0 then
    insert into public.job_credits (user_id, payment_id, plan, total, expires_at)
    values (pay.user_id, pay.id, pay.plan, pl.job_posts,
      case when pay.listing_type = 'company' then v_now + make_interval(days => pl.days) end)
    returning id into v_credit;
    -- Jobs sent before paying use the new posts first, oldest first, and go to review.
    if pay.listing_type = 'job' then
      for r in select id, title, company from public.jobs where owner_id = pay.user_id and awaiting_payment and plan = pay.plan
          and deleted_at is null order by submitted_at limit pl.job_posts for update loop
        update public.jobs set awaiting_payment = false, credit_id = v_credit, payment_verified = true, updated_at = v_now where id = r.id;
        update public.job_credits set used = used + 1 where id = v_credit;
        perform ghj_private.notify_admins('review', 'Paid job to review: ' || r.title, r.company || ' · ' || ghj_private.ref('JOB', r.id), '/admin?tab=jobs');
      end loop;
    end if;
  end if;
  perform ghj_private.notify(pay.user_id, 'payment', 'Payment received: ' || pl.label,
    'Thank you. Your receipt (' || ghj_private.ref('GHJ', pay.id) || ') is under Payments in your dashboard.', '/dashboard?tab=payments');
  perform ghj_private.audit(p_actor, 'payment.confirm', 'payment', pay.id::text,
    jsonb_build_object('provider', p_provider, 'reference', p_reference, 'amount', pay.amount));
  return pay;
end; $f$;

-- ════════════════ Administrators ════════════════

/** Sends a job back to its owner with a note. It stays unpublished; the owner's edit sends it back for review. */
create or replace function public.admin_request_changes(p_id uuid, p_note text) returns text
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin(); j public.jobs;
begin
  if char_length(btrim(coalesce(p_note, ''))) < 3 then perform ghj_private.fail('NOTE_REQUIRED', 'Tell the owner what to correct.'); end if;
  if char_length(p_note) > 1000 then perform ghj_private.fail('TOO_LONG_NOTE', 'The note is too long.'); end if;
  select * into j from public.jobs where id = p_id and deleted_at is null for update;
  if not found then perform ghj_private.fail('NOT_FOUND', 'Job not found.'); end if;
  if j.approved then perform ghj_private.fail('ALREADY_LIVE', 'This job is live. Use "Reject" on its waiting changes, or take it down.'); end if;
  update public.jobs set changes_requested = true, rejected = false, review_note = btrim(p_note), reviewed_by = v, reviewed_at = now(), updated_at = now()
  where id = j.id;
  perform ghj_private.notify(j.owner_id, 'review', 'Please correct your job: ' || j.title,
    'Reference ' || ghj_private.ref('JOB', j.id) || '. ' || btrim(p_note), '/dashboard?tab=jobs');
  perform ghj_private.audit(v, 'job.changes_requested', 'job', j.id::text, jsonb_build_object('note', p_note));
  return 'changes_requested';
end; $f$;

/** Approves or rejects a job, company or talent profile, or the changes waiting on a live one. */
-- p_seen: the updated_at the administrator was shown. If the owner saved since, nothing is approved unread.
create or replace function public.admin_review(p_kind text, p_id uuid, p_approve boolean, p_note text default null,
  p_seen timestamptz default null) returns text
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin(); j public.jobs; c public.companies; t public.talent_profiles; f jsonb; v_days int; v_result text;
  v_skills text[]; v_gallery text[];
begin
  if char_length(p_note) > 1000 then perform ghj_private.fail('TOO_LONG_NOTE', 'The note is too long.'); end if;
  -- A rejection tells the owner what to change.
  if not p_approve and char_length(btrim(coalesce(p_note, ''))) < 3 then perform ghj_private.fail('NOTE_REQUIRED', 'Tell the owner what to change.'); end if;
  if p_kind = 'job' then
    select * into j from public.jobs where id = p_id and deleted_at is null for update;
    if not found then perform ghj_private.fail('NOT_FOUND', 'Job not found.'); end if;
    if p_seen is not null and j.updated_at > p_seen then perform ghj_private.fail('CHANGED', 'The owner changed it after you opened it. Please look again.'); end if;
    if j.approved and j.pending_change is not null then
      f := j.pending_change;
      if p_approve then
        update public.jobs set title = f ->> 'title', company = coalesce(f ->> 'company', company), email = f ->> 'email',
          location = f ->> 'location', type = f ->> 'type', description = f ->> 'description', requirements = f ->> 'requirements',
          salary = f ->> 'salary', deadline = f ->> 'deadline', experience = f ->> 'experience', industry = f ->> 'industry',
          category = f ->> 'category', website = f ->> 'website', apply_url = f ->> 'apply_url', perks = f ->> 'perks',
          logo_url = coalesce(f ->> 'logo_url', logo_url), application_mode = f ->> 'application_mode',
          pending_change = null, review_note = null, reviewed_by = v, reviewed_at = now(), updated_at = now() where id = j.id;
        v_result := 'change_approved';
      else
        update public.jobs set pending_change = null, review_note = p_note, reviewed_by = v, reviewed_at = now() where id = j.id;
        v_result := 'change_rejected';
      end if;
    elsif p_approve then
      if j.awaiting_payment then
        perform ghj_private.fail('NOT_PAID', 'This job is waiting for payment. Confirm the payment under Payments first; the job then comes back here.');
      end if;
      update public.jobs set approved = true, rejected = false, changes_requested = false, review_note = null, reviewed_by = v, reviewed_at = now()
      where id = j.id;
      v_result := 'approved';
    else
      update public.jobs set approved = false, rejected = true, changes_requested = false, review_note = p_note, reviewed_by = v, reviewed_at = now()
      where id = j.id;
      v_result := 'rejected';
    end if;
    perform ghj_private.notify(j.owner_id, 'review', case when v_result like '%approved' then 'Your job is live: ' else 'Your job needs changes: ' end || j.title,
      'Reference ' || ghj_private.ref('JOB', j.id) || '. ' || coalesce(p_note, ''), '/dashboard?tab=jobs');
  elsif p_kind in ('company', 'talent') then
    if p_kind = 'company' then
      select * into c from public.companies where id = p_id for update;
      if not found then perform ghj_private.fail('NOT_FOUND', 'Company not found.'); end if;
      if p_seen is not null and c.updated_at > p_seen then perform ghj_private.fail('CHANGED', 'The owner changed it after you opened it. Please look again.'); end if;
      f := c.pending_change; v_days := (ghj_private.plan_of('company', c.plan)).days;
      if c.status = 'approved' and f is not null then
        if p_approve then
          select coalesce(array_agg(x), '{}') into v_gallery from jsonb_array_elements_text(coalesce(f -> 'gallery', '[]')) x;
          update public.companies set name = f ->> 'name', industry = f ->> 'industry', location = f ->> 'location', website = f ->> 'website',
            email = f ->> 'email', phone = f ->> 'phone', size = f ->> 'size', description = f ->> 'description',
            logo_url = case when f ? 'logo_url' then f ->> 'logo_url' else logo_url end,
            gallery = case when f ? 'gallery' then v_gallery else gallery end,
            pending_change = null, review_note = null, reviewed_by = v, reviewed_at = now(), updated_at = now() where id = c.id;
          update public.jobs set company = f ->> 'name' where company_id = c.id;
          v_result := 'change_approved';
        else
          update public.companies set pending_change = null, review_note = p_note, reviewed_by = v, reviewed_at = now() where id = c.id;
          v_result := 'change_rejected';
        end if;
      else
        update public.companies set status = case when p_approve then 'approved' else 'rejected' end,
          approved_at = case when p_approve then coalesce(approved_at, now()) else approved_at end,
          expires_at = case when p_approve and (expires_at is null or expires_at < now()) then now() + make_interval(days => v_days) else expires_at end,
          review_note = case when p_approve then null else p_note end, reviewed_by = v, reviewed_at = now() where id = c.id;
        v_result := case when p_approve then 'approved' else 'rejected' end;
      end if;
      perform ghj_private.notify(c.owner_id, 'review', case when v_result like '%approved' then 'Your company profile is live: ' else 'Your company profile needs changes: ' end || c.name,
        'Reference ' || ghj_private.ref('CO', c.id) || '. ' || coalesce(p_note, ''), '/dashboard?tab=company');
    else
      select * into t from public.talent_profiles where id = p_id for update;
      if not found then perform ghj_private.fail('NOT_FOUND', 'Profile not found.'); end if;
      if p_seen is not null and t.updated_at > p_seen then perform ghj_private.fail('CHANGED', 'The owner changed it after you opened it. Please look again.'); end if;
      f := t.pending_change; v_days := (ghj_private.plan_of('talent', t.plan)).days;
      if t.status = 'approved' and f is not null then
        if p_approve then
          select coalesce(array_agg(s), '{}') into v_skills from jsonb_array_elements_text(f -> 'skills') s;
          update public.talent_profiles set full_name = f ->> 'full_name', headline = f ->> 'headline', category = f ->> 'category',
            location = f ->> 'location', experience_years = (f ->> 'experience_years')::int, skills = v_skills, bio = f ->> 'bio',
            email = f ->> 'email', phone = f ->> 'phone', details = f -> 'details',
            photo_url = case when f ? 'photo_url' then f ->> 'photo_url' else photo_url end,
            pending_change = null, review_note = null, reviewed_by = v, reviewed_at = now(), updated_at = now() where id = t.id;
          v_result := 'change_approved';
        else
          update public.talent_profiles set pending_change = null, review_note = p_note, reviewed_by = v, reviewed_at = now() where id = t.id;
          v_result := 'change_rejected';
        end if;
      else
        update public.talent_profiles set status = case when p_approve then 'approved' else 'rejected' end,
          approved_at = case when p_approve then coalesce(approved_at, now()) else approved_at end,
          expires_at = case when p_approve and (expires_at is null or expires_at < now()) then now() + make_interval(days => v_days) else expires_at end,
          review_note = case when p_approve then null else p_note end, reviewed_by = v, reviewed_at = now() where id = t.id;
        v_result := case when p_approve then 'approved' else 'rejected' end;
      end if;
      perform ghj_private.notify(t.owner_id, 'review', case when v_result like '%approved' then 'Your talent profile is live' else 'Your talent profile needs changes' end,
        'Reference ' || ghj_private.ref('TP', t.id) || '. ' || coalesce(p_note, ''), '/dashboard?tab=talent');
    end if;
  else
    perform ghj_private.fail('BAD_KIND', 'Unknown item.');
  end if;
  perform ghj_private.audit(v, p_kind || '.' || v_result, p_kind, p_id::text, jsonb_build_object('note', p_note));
  return v_result;
end; $f$;

/** One list for each admin tab. p_status and p_search narrow it; at most 500 rows a call. Search also finds references. */
create or replace function public.admin_list(p_kind text, p_status text default null, p_search text default null,
  p_limit int default 100, p_offset int default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare q text := '%' || coalesce(p_search, '') || '%'; n int := least(greatest(p_limit, 1), 500); o int := greatest(p_offset, 0); r jsonb;
begin
  perform ghj_private.admin();
  if p_kind = 'users' then
    select jsonb_agg(x) into r from (select p.id, u.email, p.full_name, p.phone, p.role, p.account_type, p.disabled_at, p.created_at,
        (select coalesce(sum(total - used), 0) from public.job_credits c where c.user_id = p.id) credits_left
      from public.profiles p join auth.users u on u.id = p.id
      where (u.email ilike q or coalesce(p.full_name, '') ilike q)
        and (p_status is null or (p_status = 'suspended' and p.disabled_at is not null) or p.account_type = p_status or p.role = p_status)
      order by p.created_at desc nulls last limit n offset o) x;
  elsif p_kind = 'jobs' then
    select jsonb_agg(x) into r from (select j.id, j.slug, ghj_private.ref('JOB', j.id) reference, j.title, j.company, j.email, j.location,
        j.type, j.salary, j.deadline, j.experience, j.industry, j.website, j.perks, j.logo_url, j.plan, j.approved, j.rejected,
        j.awaiting_payment, j.changes_requested, j.closed_at, j.deleted_at, j.expires_at, j.submitted_at, j.updated_at, j.review_note,
        j.pending_change, j.application_mode, j.source, j.owner_id, ghj_private.email_of(j.owner_id) owner_email, j.description,
        j.requirements, j.apply_url, j.payment_verified,
        case when j.deleted_at is not null then 'removed' when j.closed_at is not null then 'closed' when j.approved then 'live'
          when j.rejected then 'rejected' when j.awaiting_payment then 'awaiting_payment' when j.changes_requested then 'changes_requested'
          else 'pending' end status,
        (select count(*) from public.applications a where a.job_id = j.id) applications,
        (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'file_name', d.file_name, 'kind', d.kind, 'mime_type', d.mime_type)), '[]')
          from public.job_attachments x join public.documents d on d.id = x.document_id where x.job_id = j.id) attachments
      from public.jobs j where (j.title ilike q or j.company ilike q or ghj_private.ref('JOB', j.id) ilike q)
        and (p_status is null
          or (p_status = 'pending' and not j.approved and not j.rejected and not j.awaiting_payment and not j.changes_requested and j.deleted_at is null)
          or (p_status = 'changes' and j.pending_change is not null) or (p_status = 'live' and j.approved)
          or (p_status = 'rejected' and j.rejected)
          or (p_status = 'awaiting_payment' and j.awaiting_payment and j.deleted_at is null)
          or (p_status = 'changes_requested' and j.changes_requested and j.deleted_at is null))
      order by j.submitted_at desc limit n offset o) x;
  elsif p_kind = 'companies' then
    select jsonb_agg(to_jsonb(c) || jsonb_build_object('owner_email', ghj_private.email_of(c.owner_id), 'reference', ghj_private.ref('CO', c.id),
        'documents', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'file_name', d.file_name, 'kind', d.kind, 'mime_type', d.mime_type)), '[]')
          from public.documents d where d.owner_id = c.owner_id and d.kind = 'company_document'))) into r
    from (select * from public.companies where (name ilike q or ghj_private.ref('CO', id) ilike q) and (p_status is null or status = p_status
          or (p_status = 'changes' and pending_change is not null)) order by created_at desc limit n offset o) c;
  elsif p_kind = 'talent' then
    select jsonb_agg(to_jsonb(t) || jsonb_build_object('owner_email', ghj_private.email_of(t.owner_id), 'reference', ghj_private.ref('TP', t.id),
        'documents', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'file_name', d.file_name, 'kind', d.kind, 'mime_type', d.mime_type)), '[]')
          from public.documents d where d.owner_id = t.owner_id and d.kind in ('certificate', 'portfolio')))) into r
    from (select * from public.talent_profiles where (full_name ilike q or ghj_private.ref('TP', id) ilike q) and (p_status is null or status = p_status
          or (p_status = 'changes' and pending_change is not null)) order by created_at desc limit n offset o) t;
  elsif p_kind = 'applications' then
    select jsonb_agg(x) into r from (select a.id, a.status, a.created_at, j.title job_title, j.company, ghj_private.ref('JOB', j.id) job_reference,
        ghj_private.email_of(a.applicant_id) applicant_email, a.document_id,
        (select count(*) from public.application_documents d where d.application_id = a.id) supporting_files
      from public.applications a join public.jobs j on j.id = a.job_id
      where (j.title ilike q or j.company ilike q) and (p_status is null or a.status = p_status)
      order by a.created_at desc limit n offset o) x;
  elsif p_kind = 'payments' then
    select jsonb_agg(x) into r from (select p.id, 'GHJ-' || upper(substr(replace(p.id::text, '-', ''), 1, 8)) code, p.amount, p.currency,
        p.listing_type, p.plan, p.status, p.provider, p.reference, p.problem, p.refunded_amount, p.created_at, p.paid_at,
        coalesce(p.email, ghj_private.email_of(p.user_id)) email,
        (select count(*) from public.jobs j where j.owner_id = p.user_id and j.awaiting_payment and j.plan = p.plan and j.deleted_at is null
           and p.listing_type = 'job' and p.status = 'pending') jobs_waiting
      from public.payments p where (coalesce(p.email, '') ilike q or coalesce(p.reference, '') ilike q
        or ('GHJ-' || upper(substr(replace(p.id::text, '-', ''), 1, 8))) ilike q)
      order by p.created_at desc limit n offset o) x
    where p_status is null or x.status = p_status or (p_status = 'problem' and x.problem is not null);
  elsif p_kind = 'credits' then
    select jsonb_agg(x) into r from (select c.id, c.user_id, ghj_private.email_of(c.user_id) email, c.plan, c.total, c.used,
        c.expires_at, c.note, c.created_at from public.job_credits c order by c.created_at desc limit n offset o) x
    where x.email ilike q;
  elsif p_kind = 'reports' then
    select jsonb_agg(x) into r from (select r2.*, ghj_private.email_of(r2.reporter_id) reporter_email,
        case r2.target_type
          when 'job' then (select title from public.jobs where id::text = r2.target_id)
          when 'company' then (select name from public.companies where id::text = r2.target_id)
          when 'talent' then (select full_name from public.talent_profiles where id::text = r2.target_id) end target_name
      from public.reports r2 where p_status is null or r2.status = p_status order by r2.created_at desc limit n offset o) x;
  elsif p_kind = 'service_requests' then
    select jsonb_agg(x) into r from (select s.*, ghj_private.ref('REQ', s.id) reference, ghj_private.email_of(s.requester_id) email,
        (select name from public.companies c where c.id = s.company_id) company
      from public.service_requests s where p_status is null or s.status = p_status order by s.created_at desc limit n offset o) x;
  elsif p_kind = 'audit' then
    select jsonb_agg(x) into r from (select l.id, l.action, l.target_type, l.target_id, l.detail, l.created_at,
        ghj_private.email_of(l.actor_id) actor_email
      from public.audit_log l where l.action ilike q order by l.id desc limit n offset o) x;
  else
    perform ghj_private.fail('BAD_KIND', 'Unknown list.');
  end if;
  return coalesce(r, '[]');
end; $f$;

/** Turning on the authenticator requirement is refused unless the administrator doing it has just used one,
    so nobody can lock the administrators out by switching it on before setting it up. */
create or replace function public.admin_set_setting(p_key text, p_value jsonb) returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin();
begin
  if jsonb_typeof(p_value) <> 'boolean' then perform ghj_private.fail('BAD_VALUE', 'Switches are on or off.'); end if;
  if p_key = 'admin_mfa_required' and p_value = 'true'::jsonb and coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' then
    perform ghj_private.fail('MFA_NOT_SET_UP', 'Set up your authenticator app and confirm a code first (Admin dashboard, Switches and prices, Two-step sign-in). Then switch this on.');
  end if;
  update public.app_settings set value = p_value, updated_at = now(), updated_by = v where key = p_key;
  if not found then perform ghj_private.fail('NOT_FOUND', 'Unknown setting.'); end if;
  perform ghj_private.audit(v, 'setting.change', 'setting', p_key, jsonb_build_object('value', p_value));
end; $f$;

-- ════════════════ Service requests and requests to change a listing ════════════════

create or replace function ghj_private.request_label(p_service text) returns text
language sql immutable set search_path = '' as $f$
  select case p_service when 'update_company' then 'company update request' when 'update_job' then 'job update request'
    when 'update_talent' then 'talent profile update request' else 'social media service request' end;
$f$;

create or replace function public.request_service(p_service text, p_message text) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); r public.service_requests; v_text text := btrim(p_message); v_update boolean := p_service like 'update\_%';
begin
  perform pg_advisory_xact_lock(hashtext('request_service'), hashtext(v::text));
  select * into r from public.service_requests where requester_id = v and service = p_service and message = v_text
    and created_at > now() - interval '30 minutes' order by created_at desc limit 1;
  if found then
    return jsonb_build_object('id', r.id, 'status', r.status, 'reference', ghj_private.ref('REQ', r.id), 'duplicate', true);
  end if;
  if (select count(*) from public.service_requests where requester_id = v and status = 'new' and (service like 'update\_%') = v_update)
     >= (case when v_update then 10 else 3 end) then
    perform ghj_private.fail('TOO_MANY', 'You already have open requests. We will contact you.');
  end if;
  insert into public.service_requests (requester_id, company_id, service, message)
  values (v, (select id from public.companies where owner_id = v), p_service, v_text) returning * into r;
  perform ghj_private.notify(v, 'service', 'We received your ' || ghj_private.request_label(r.service),
    'Reference ' || ghj_private.ref('REQ', r.id) || '. You will get a notice when it is done.', '/dashboard');
  perform ghj_private.notify_admins('service', 'New ' || ghj_private.request_label(r.service), ghj_private.ref('REQ', r.id), '/admin?tab=service_requests');
  return jsonb_build_object('id', r.id, 'status', r.status, 'reference', ghj_private.ref('REQ', r.id), 'duplicate', false);
exception when check_violation or not_null_violation then
  perform ghj_private.fail('BAD_REQUEST', 'Please describe what you need in at least 10 characters (and not more than a few pages).');
end; $f$;

create or replace function public.get_my_service_requests() returns jsonb
language sql stable security definer set search_path = '' as $f$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'service', service, 'message', message, 'status', status, 'admin_note', admin_note,
    'reference', ghj_private.ref('REQ', id), 'created_at', created_at)
    order by created_at desc), '[]') from public.service_requests where requester_id = ghj_private.me();
$f$;

create or replace function public.admin_update_service_request(p_id uuid, p_status text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin(); s public.service_requests;
begin
  update public.service_requests set status = p_status, admin_note = coalesce(p_note, admin_note), updated_at = now() where id = p_id returning * into s;
  if not found then perform ghj_private.fail('NOT_FOUND', 'Request not found.'); end if;
  perform ghj_private.notify(s.requester_id, 'service', 'Your ' || ghj_private.request_label(s.service) || ': ' || p_status,
    concat_ws(' ', 'Reference ' || ghj_private.ref('REQ', s.id) || '.', p_note), '/dashboard');
  perform ghj_private.audit(v, 'service.' || p_status, 'service_request', p_id::text);
exception when check_violation then perform ghj_private.fail('BAD_STATUS', 'Unknown status.');
end; $f$;

-- ════════════════ Writing to a person on the Talent Board ════════════════

/** The person's email and phone stay private: they get the message as a notice, with the sender's email to answer to. */
create or replace function public.contact_talent(p_slug text, p_message text) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); t public.talent_profiles; v_text text := btrim(coalesce(p_message, ''));
begin
  if char_length(v_text) not between 20 and 1500 then
    perform ghj_private.fail('BAD_MESSAGE', 'Please write between 20 and 1,500 characters.');
  end if;
  select * into t from public.talent_profiles where slug = p_slug and status = 'approved' and visibility = 'public'
    and (expires_at is null or expires_at > now());
  if not found then perform ghj_private.fail('NOT_FOUND', 'This profile is no longer available.'); end if;
  if t.owner_id = v then perform ghj_private.fail('OWN_PROFILE', 'This is your own profile.'); end if;
  perform pg_advisory_xact_lock(hashtext('contact_talent'), hashtext(v::text));
  if exists (select 1 from public.audit_log where actor_id = v and action = 'talent.contact' and target_id = t.id::text and created_at > now() - interval '1 day') then
    perform ghj_private.fail('ALREADY_SENT', 'You already wrote to this person today. They have your email address to answer.');
  end if;
  if (select count(*) from public.audit_log where actor_id = v and action = 'talent.contact' and created_at > now() - interval '1 day') >= 10 then
    perform ghj_private.fail('TOO_MANY', 'You can write to at most 10 people a day.');
  end if;
  perform ghj_private.notify(t.owner_id, 'message', 'An employer wrote to you about your talent profile',
    v_text || E'\n\nAnswer to: ' || ghj_private.email_of(v) || E'\nNever pay anyone for a job or an interview.', '/dashboard?tab=notifications');
  perform ghj_private.audit(v, 'talent.contact', 'talent', t.id::text);
  return jsonb_build_object('sent', true);
end; $f$;

-- ════════════════ Who may call what ════════════════
-- As in 08: every helper is closed to browsers and the server key; the browser functions are open to signed-in people only.
do $$
declare f record;
  browser text[] := array['register_document', 'delete_my_document', 'document_path', 'add_application_documents',
    'get_application_documents', 'save_my_company', 'save_my_talent_profile', 'submit_job', 'update_my_job', 'get_my_jobs',
    'admin_request_changes', 'admin_review', 'admin_list', 'admin_set_setting', 'request_service', 'get_my_service_requests',
    'admin_update_service_request', 'contact_talent'];
begin
  for f in select p.oid::regprocedure as sig, p.proname, n.nspname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where (n.nspname = 'public' and p.proname = any(browser)) or n.nspname = 'ghj_private' loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
    if f.nspname = 'public' then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
  -- Row rules call these as the visitor.
  grant execute on function ghj_private.is_admin(uuid) to anon, authenticated, service_role;
  grant execute on function ghj_private.may_open_document(text), ghj_private.media_count(uuid), ghj_private.media_in_use(text) to authenticated;
end $$;

commit;
