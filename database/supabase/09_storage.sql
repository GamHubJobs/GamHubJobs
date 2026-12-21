-- GamHub Jobs platform, part 3 of 3: the private file store for CVs. Run after 08_platform_functions.sql.
-- Files are never public. Each person's files sit in a folder named after their user ID.
-- Who may open a file: its owner, an employer the person applied to (while the application is open),
-- and administrators. Storage refuses other file types and anything over 5 MB before it is saved.
-- Nothing here scans files for viruses: see PLATFORM.md.
-- Safe to run again.

begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('private-documents', 'private-documents', false, 5242880,
  array['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

/** True when the visitor owns a job this file was sent to, in an application that is not withdrawn. */
create or replace function ghj_private.may_open_document(p_name text) returns boolean
language sql stable security definer set search_path = '' as $f$
  select exists (select 1 from public.documents d join public.applications a on a.document_id = d.id
    join public.jobs j on j.id = a.job_id
    where d.path = p_name and j.owner_id = auth.uid() and a.status <> 'withdrawn');
$f$;
revoke all on function ghj_private.may_open_document(text) from public, anon;
grant execute on function ghj_private.may_open_document(text) to authenticated;

drop policy if exists ghj_docs_insert_own on storage.objects;
create policy ghj_docs_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'private-documents' and (storage.foldername(name))[1] = auth.uid()::text
    and not exists (select 1 from public.profiles where id = auth.uid() and disabled_at is not null));

drop policy if exists ghj_docs_read on storage.objects;
create policy ghj_docs_read on storage.objects for select to authenticated
  using (bucket_id = 'private-documents' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or ghj_private.is_admin()
    or ghj_private.may_open_document(name)));

drop policy if exists ghj_docs_delete_own on storage.objects;
create policy ghj_docs_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'private-documents' and (storage.foldername(name))[1] = auth.uid()::text);
-- No update policy: a file is replaced by uploading a new one, so an employer never sees a CV change under them.

commit;
