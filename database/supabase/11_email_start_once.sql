-- Used by email-setup.ps1: runs exactly the command of the "ghj-emails" timer once and prints its request number.
select command from cron.job where jobname = 'ghj-emails' \gset
:command \gset
\echo request=:request_id
