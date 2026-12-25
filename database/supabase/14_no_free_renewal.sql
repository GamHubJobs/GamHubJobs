-- GamHub Jobs platform, part 7: nothing free can be renewed for free. Run after 13_analytics.sql.
-- Owner's decision, 25 December 2026: when something free runs out, the only way to continue is a paid plan.
-- One free job for each account, and one company and one talent profile for each account, were already the rule. This closes the gaps:
--   • A listing that ended, was rejected and is then approved again no longer gets a new period. Approval is refused
--     until a plan is paid (or an administrator sets one by hand with "Set plan").
--   • A listing approved again before its end keeps the end date it had.
--   • After a refund that withdraws the plan, a company or talent profile keeps only what is left of its first free period.
--   • The reminder before a job ends says that posting it again needs a plan.
-- First free periods, paid plans and existing end dates are not changed. Nothing here deletes data. Safe to run again.

begin;
set local lock_timeout = '5s';

create or replace function public.set_job_expiry() returns trigger language plpgsql set search_path = '' as $f$
begin
  if new.approved = true and old.approved = false then
    if old.expires_at is null then
      new.expires_at := now() + make_interval(days => coalesce(
        (select days from public.plans where listing_type = 'job' and plan = new.plan), 7));
    elsif old.expires_at <= now() then
      raise exception 'This job has already had its time and ended on %. The owner can post it again with the Standard or Premium plan.',
        to_char(old.expires_at, 'DD Mon YYYY') using errcode = 'P0001', hint = 'ENDED';
    else
      new.expires_at := old.expires_at;
    end if;
  end if;
  return new;
end; $f$;

/** Companies and talent profiles: approval starts a period only the first time. */
create or replace function ghj_private.no_free_renewal() returns trigger
language plpgsql security definer set search_path = '' as $f$
begin
  if new.status = 'approved' and old.status <> 'approved' and old.expires_at is not null then
    if old.expires_at <= now() then
      perform ghj_private.fail('ENDED', 'This listing ended on ' || to_char(old.expires_at, 'DD Mon YYYY')
        || '. The owner must pay for a plan before it can be shown again. You can also use "Set plan".');
    end if;
    new.expires_at := old.expires_at;
  end if;
  return new;
end; $f$;
drop trigger if exists ghj_company_no_free_renewal on public.companies;
create trigger ghj_company_no_free_renewal before update of status on public.companies
  for each row execute function ghj_private.no_free_renewal();
drop trigger if exists ghj_talent_no_free_renewal on public.talent_profiles;
create trigger ghj_talent_no_free_renewal before update of status on public.talent_profiles
  for each row execute function ghj_private.no_free_renewal();

-- As in 08, except the end date after the plan is withdrawn.
create or replace function public.admin_record_refund(p_id uuid, p_amount int, p_note text default '', p_revoke boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin(); pay public.payments;
begin
  select * into pay from public.payments where id = p_id for update;
  if not found or pay.status not in ('paid', 'partially_refunded') then perform ghj_private.fail('NOT_PAID', 'Only a paid order can be refunded.'); end if;
  if p_amount is null or p_amount <= 0 or pay.refunded_amount + p_amount > pay.amount then
    perform ghj_private.fail('BAD_AMOUNT', 'The refund must be more than 0 and no more than what was paid.');
  end if;
  update public.payments set refunded_amount = refunded_amount + p_amount,
    status = case when refunded_amount + p_amount = amount then 'refunded' else 'partially_refunded' end,
    problem = null, updated_at = now() where id = p_id returning * into pay;
  if p_revoke then
    delete from public.job_credits where payment_id = p_id and used = 0;
    update public.job_credits set total = used where payment_id = p_id and used > 0;
    if pay.listing_type = 'company' then update public.companies set plan = 'free', featured = false,
      expires_at = least(expires_at, approved_at + make_interval(days => (ghj_private.plan_of('company', 'free')).days)) where id = pay.target_id; end if;
    if pay.listing_type = 'talent' then update public.talent_profiles set plan = 'free', featured = false,
      expires_at = least(expires_at, approved_at + make_interval(days => (ghj_private.plan_of('talent', 'free')).days)) where id = pay.target_id; end if;
  end if;
  perform ghj_private.notify(pay.user_id, 'payment', 'Refund recorded: ' || p_amount || ' ' || pay.currency, coalesce(p_note, ''), '/dashboard?tab=payments');
  perform ghj_private.audit(v, 'payment.refund', 'payment', p_id::text, jsonb_build_object('amount', p_amount, 'revoke', p_revoke, 'note', p_note));
  return jsonb_build_object('id', pay.id, 'status', pay.status, 'refunded_amount', pay.refunded_amount);
end; $f$;

-- As in 12, except the text for a job.
create or replace function public.run_daily_tasks() returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare n int := 0; r record;
begin
  for r in
    select owner_id as u, 'company:' || id as k, 'Your company listing ends on ' || to_char(expires_at, 'DD Mon YYYY') as t,
        'Choose a plan under Payments in your dashboard to stay listed.' as b from public.companies
      where status = 'approved' and expires_at between now() and now() + interval '3 days'
    union all
    select owner_id, 'talent:' || id, 'Your talent profile ends on ' || to_char(expires_at, 'DD Mon YYYY'),
        'Choose a plan under Payments in your dashboard to stay listed.' from public.talent_profiles
      where status = 'approved' and expires_at between now() and now() + interval '3 days'
    union all
    select owner_id, 'job:' || id, 'Your job "' || left(title, 80) || '" ends on ' || to_char(expires_at, 'DD Mon YYYY'),
        'If the place is still open after that day, post the job again with the Standard or Premium plan.' from public.jobs
      where approved and owner_id is not null and closed_at is null and expires_at between now() and now() + interval '3 days'
    union all
    select user_id, 'credits:' || id, (total - used) || ' job posting credits end on ' || to_char(expires_at, 'DD Mon YYYY'),
        'Post your jobs before that day to use them.' from public.job_credits
      where used < total and expires_at between now() and now() + interval '3 days'
  loop
    if not exists (select 1 from public.notifications where user_id = r.u and kind = 'renewal' and link = '/dashboard?renew=' || r.k
                   and created_at > now() - interval '7 days') then
      perform ghj_private.notify(r.u, 'renewal', r.t, r.b, '/dashboard?renew=' || r.k);
      n := n + 1;
    end if;
  end loop;
  return jsonb_build_object('reminders', n);
end; $f$;

revoke all on function ghj_private.no_free_renewal() from public, anon, authenticated, service_role;

commit;
