-- GamHub Jobs platform, part 12: a plan's days count from the approval, and owners see their job's waiting changes.
-- Run after 18_admin_second_step.sql. Changes no existing row. Safe to run again.

begin;
set local lock_timeout = '5s';

/** A company or talent profile that was never approved gets its paid (or earned) days from the day it is approved.
    Without this, an end date an administrator had set before the payment stayed, and the paid days were lost. */
create or replace function ghj_private.days_from_approval() returns trigger
language plpgsql security definer set search_path = '' as $f$
begin
  if tg_table_name = 'talent_credits' then
    update public.talent_profiles set expires_at = null where id = new.used_for and approved_at is null and expires_at is not null;
  elsif new.listing_type = 'company' then
    update public.companies set expires_at = null where id = new.target_id and approved_at is null and expires_at is not null;
  elsif new.listing_type = 'talent' then
    update public.talent_profiles set expires_at = null where id = new.target_id and approved_at is null and expires_at is not null;
  end if;
  return null;
end; $f$;
revoke all on function ghj_private.days_from_approval() from public, anon, authenticated;

drop trigger if exists ghj_days_from_approval on public.payments;
create trigger ghj_days_from_approval after update of status on public.payments
  for each row when (new.status = 'paid' and old.status is distinct from 'paid') execute function ghj_private.days_from_approval();
drop trigger if exists ghj_days_from_approval on public.talent_credits;
create trigger ghj_days_from_approval after update of used_at on public.talent_credits
  for each row when (new.used_at is not null and old.used_at is null) execute function ghj_private.days_from_approval();

/** As in 10, and also the changes that wait for review, so the edit form can start from them. Only the job's owner gets this. */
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
    'review_note', j.review_note, 'change_pending', j.pending_change is not null, 'pending_change', j.pending_change, 'expires_at', j.expires_at,
    'submitted_at', j.submitted_at, 'updated_at', j.updated_at,
    'attachments', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'file_name', d.file_name, 'kind', d.kind)), '[]')
        from public.job_attachments x join public.documents d on d.id = x.document_id where x.job_id = j.id),
    'applications', (select jsonb_build_object('total', count(*) filter (where a.status <> 'withdrawn'),
        'new', count(*) filter (where a.status = 'submitted')) from public.applications a where a.job_id = j.id))
    order by j.submitted_at desc), '[]')
  from public.jobs j where j.owner_id = ghj_private.me() and j.deleted_at is null;
$f$;

commit;
