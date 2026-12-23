-- GamHub Jobs: the timer that sends waiting emails every 10 minutes. Run by email-setup.ps1, not by hand: that script gives
-- the project's address and the timer's secret through environment variables, so neither is written in a file.
-- Safe to run again: the same names are replaced. It changes no table of the website and no person's data.
-- To stop it:  select cron.unschedule('ghj-emails');
\getenv functions_url GHJ_FUNCTIONS_URL
\getenv cron_secret GHJ_CRON_SECRET
\if :{?functions_url}
\else
  \warn 'GHJ_FUNCTIONS_URL is missing. Use email-setup.ps1.'
  select 1/0;
\endif
\if :{?cron_secret}
\else
  \warn 'GHJ_CRON_SECRET is missing. Use email-setup.ps1.'
  select 1/0;
\endif
\o /dev/null
begin;
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- The secret is kept encrypted in Supabase Vault. It can only start the email program; it opens no data.
select vault.update_secret(id, :'cron_secret') from vault.secrets where name = 'ghj_cron_secret';
select vault.create_secret(:'cron_secret', 'ghj_cron_secret', 'Starts the GamHub Jobs email program')
  where not exists (select 1 from vault.secrets where name = 'ghj_cron_secret');

select cron.schedule('ghj-emails', '*/10 * * * *', format($job$select net.http_post(url := %L,
  headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret',
    (select decrypted_secret from vault.decrypted_secrets where name = 'ghj_cron_secret')),
  body := '{}'::jsonb, timeout_milliseconds := 60000) as request_id$job$, :'functions_url' || '/scheduled'));

-- The timer writes one log row per run; a week of them is enough.
select cron.schedule('ghj-timer-log-cleanup', '17 3 * * *', $job$delete from cron.job_run_details where end_time < now() - interval '7 days'$job$);
commit;
\o
