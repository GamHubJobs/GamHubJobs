<#
  GamHub Jobs: install the email program ("scheduled" Edge Function) and the timer that starts it every 10 minutes.
  Without -Live it works on the DEVELOPMENT project; with -Live on the live project. Each refuses the other's address.

  What it does:
    1. Asks for the project's connection string and database password (hidden, never stored) and only reads.
    2. Signs in to Supabase in your browser (supabase login). It signs out again at the end.
    3. Checks the secret names (values stay hidden): BREVO_API_KEY and MAIL_FROM. In development MAIL_ONLY_TO must be there too,
       so only chosen addresses get an email. In the live project MAIL_ONLY_TO must not be there.
    4. With -Live: needs a backup from the last 3 hours, shows how many emails are waiting, and asks you to type EMAILS LIVE.
    5. Sets CRON_SECRET (a new random text, never shown), SITE_URL and ALLOWED_ORIGINS.
    6. Uploads supabase/functions/scheduled, runs 11_email_schedule.sql, and starts the timer's command once to see it work.
  Safe to run again. Docker Desktop must be running (psql runs inside it).

  Run from the repository folder:
    powershell -ExecutionPolicy Bypass -File database\supabase\email-setup.ps1
    powershell -ExecutionPolicy Bypass -File database\supabase\email-setup.ps1 -Live
#>
param(
  [switch]$Live,
  [string]$LiveRef = 'whrlhlssojgpbcwregmf',
  [string]$DevEnvFile,
  [string]$BackupRoot = (Join-Path $env:USERPROFILE 'GamHubBackups'),
  [int]$BackupMaxHours = 3,
  [string]$Image = 'public.ecr.aws/supabase/postgres:17.6.1.095'
)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path.TrimEnd('\')
if (-not $DevEnvFile) { $DevEnvFile = Join-Path $repo 'supabase\dev.env' }
$sqlDir = $PSScriptRoot
$envFile = $null; $signedIn = $false
$secretVars = 'PGPASSWORD', 'PGHOST', 'PGPORT', 'PGUSER', 'PGDATABASE', 'PGSSLMODE', 'GHJ_CRON_SECRET', 'GHJ_FUNCTIONS_URL'

function Clear-Access {
  foreach ($n in $secretVars) { Remove-Item "Env:$n" -ErrorAction SilentlyContinue }
  if ($script:envFile -and (Test-Path -LiteralPath $script:envFile)) { Remove-Item -LiteralPath $script:envFile -Force }
  if ($script:signedIn) {
    $ErrorActionPreference = 'Continue'
    & supabase logout --yes *> $null
    if ($LASTEXITCODE -eq 0) { Write-Host 'Signed out of the Supabase tool again.' }
    else { Write-Host 'Could not sign out. Please run: supabase logout' -ForegroundColor Yellow }
    $script:signedIn = $false
  }
}
function Stop-Email([string]$message) {
  Write-Host ''; Write-Host "STOPPED: $message" -ForegroundColor Red
  Clear-Access; exit 1
}
function Invoke-Psql([string[]]$psqlArgs) {
  # Connection details and the timer's secret travel as environment variables (docker -e NAME copies them), never on the command line.
  $ErrorActionPreference = 'Continue'
  $out = & docker run --rm -e PGHOST -e PGPORT -e PGUSER -e PGDATABASE -e PGPASSWORD -e PGSSLMODE -e GHJ_CRON_SECRET -e GHJ_FUNCTIONS_URL `
    -e PGCLIENTENCODING=UTF8 -e PGAPPNAME=ghj-email-setup -v "${sqlDir}:/sql:ro" $Image psql -X -q -v ON_ERROR_STOP=1 @psqlArgs 2>&1
  return @{ Code = $LASTEXITCODE; Out = @($out | ForEach-Object { "$_" }) }
}
trap { Stop-Email "Unexpected error: $_" }

# 1. Which project.
$devUrl = $null
if (-not (Test-Path -LiteralPath $DevEnvFile)) { Stop-Email "There is no $DevEnvFile yet. See DEVELOPMENT.md." }
foreach ($line in Get-Content -LiteralPath $DevEnvFile) {
  if ($line -match '^\s*GHJ_DEV_SUPABASE_URL\s*=\s*"?([^"#\s]+)') { $devUrl = $Matches[1] }
}
if (-not $devUrl -or $devUrl -notmatch '^https://([a-z0-9]{20})\.supabase\.co/?$') {
  Stop-Email 'GHJ_DEV_SUPABASE_URL in supabase/dev.env is not a Supabase project address.'
}
$devRef = $Matches[1]
if ($devRef -eq $LiveRef) { Stop-Email 'supabase/dev.env names the LIVE project. The development project must be a different one.' }
$ref = $(if ($Live) { $LiveRef } else { $devRef }); $other = $(if ($Live) { $devRef } else { $LiveRef })
$name = $(if ($Live) { 'LIVE GamHub Jobs' } else { 'GamHub Dev' })
$site = $(if ($Live) { 'https://www.gamhubjobs.com' } else { 'http://localhost:5173' })
$origins = $(if ($Live) { 'https://www.gamhubjobs.com,https://gamhubjobs.com' } else { $site })
$functionsUrl = "https://$ref.supabase.co/functions/v1"
if ($env:GHJ_EMAIL_TEST_URL -and $env:GHJ_EMAIL_TEST_FUNCTIONS) { $functionsUrl = $env:GHJ_EMAIL_TEST_FUNCTIONS }   # only with the test database below

if ($Live) {
  $latest = Get-ChildItem -LiteralPath $BackupRoot -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^\d{4}-\d{2}-\d{2}_\d{4}$' } | Sort-Object Name | Select-Object -Last 1
  if (-not $latest) { Stop-Email 'There is no backup yet. Run backup.ps1 first.' }
  foreach ($f in 'roles.sql', 'schema.sql', 'data.sql') {
    $p = Join-Path $latest.FullName $f
    if (-not (Test-Path -LiteralPath $p) -or (Get-Item -LiteralPath $p).Length -eq 0) { Stop-Email "The newest backup ($($latest.Name)) is not complete. Run backup.ps1 again first." }
  }
  $age = (Get-Date) - [datetime]::ParseExact($latest.Name, 'yyyy-MM-dd_HHmm', $null)
  if ($age.TotalHours -gt $BackupMaxHours) { Stop-Email "The newest backup ($($latest.Name)) is $([int]$age.TotalHours) hours old. Run backup.ps1 again first." }
  Write-Host "Backup found: $($latest.FullName)" -ForegroundColor Cyan
}
if (-not (Get-Command supabase -ErrorAction SilentlyContinue)) { Stop-Email 'The Supabase tool is not installed.' }

$ErrorActionPreference = 'Continue'
& docker info *> $null; $dockerOk = ($LASTEXITCODE -eq 0)
& docker image inspect $Image *> $null; $imageOk = ($LASTEXITCODE -eq 0)
if (-not $dockerOk) { Stop-Email 'Docker Desktop is not running. Start it, wait for "Engine running", then try again.' }
if (-not $imageOk) { Stop-Email 'The Supabase image is missing. Run backup.ps1 once, which downloads it.' }

# 2. The database connection: this project only, reading only.
Write-Host "Project: $name ($ref)" -ForegroundColor $(if ($Live) { 'Yellow' } else { 'Cyan' })
$testUrl = $env:GHJ_EMAIL_TEST_URL   # used only by this script's own test, and only for a database on this computer
if ($testUrl) { $cs = $testUrl } else {
  Write-Host "In Supabase, open $name, press Connect, choose ""Session pooler"", and copy the connection string."
  $cs = "$(Read-Host 'Paste it here (leave [YOUR-PASSWORD] or [YOUR-DATABASE-PASSWORD] as it is)')".Trim().Trim('"')
}
if ($cs.Contains($other)) { $cs = $null; Stop-Email "That connection string is for the other project, not $name. Nothing was sent." }
if ($cs -notmatch '^postgres(?:ql)?://([^:@/]+)(?::([^@]*))?@([^:/?@]+)(?::(\d+))?/([^?\s]+)') { $cs = $null; Stop-Email 'That does not look like a connection string. It starts with postgresql://' }
$pgUser = $Matches[1]; $pgPass = $Matches[2]; $pgHost = $Matches[3]; $pgPort = $Matches[4]; $pgDb = $Matches[5]; $cs = $null
$isLocal = $pgHost -in @('127.0.0.1', 'localhost')
if ($testUrl -and -not $isLocal) { Stop-Email 'The test address may only point at this computer.' }
if (-not $isLocal -and -not ($pgUser -eq "postgres.$ref" -or $pgHost -eq "db.$ref.supabase.co")) { Stop-Email "That connection string is not for $name ($ref). Nothing was sent." }
if (-not $pgPort) { $pgPort = '5432' }
if (-not $pgPass -or $pgPass -match '^\[[A-Za-z0-9_-]*PASSWORD[A-Za-z0-9_-]*\]$') {
  $secure = Read-Host "$name database password (nothing shows as you type)" -AsSecureString
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { $pgPass = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
  if (-not $pgPass) { Stop-Email 'No password was typed.' }
} else { $pgPass = [Uri]::UnescapeDataString($pgPass) }
$env:PGHOST = $(if ($isLocal) { 'host.docker.internal' } else { $pgHost })
$env:PGPORT = $pgPort; $env:PGUSER = $pgUser; $env:PGDATABASE = $pgDb; $env:PGPASSWORD = $pgPass
$env:PGSSLMODE = $(if ($isLocal) { 'disable' } else { 'require' })
$pgPass = $null
$w = Invoke-Psql @('-At', '-c', "select 'waiting=' || count(*) from public.notifications where email_status = 'pending' and created_at > now() - interval '2 days'")
$waiting = $w.Out | Where-Object { $_ -match '^waiting=\d+$' } | Select-Object -Last 1
if ($w.Code -ne 0 -or -not $waiting) { Stop-Email ("Could not read the database:`n" + ($w.Out -join "`n")) }
$waiting = $waiting.Substring(8)
Write-Host "  ok      connected; emails waiting: $waiting"

# 3. Sign in and check the secret names.
Write-Host 'Your browser opens to sign in to Supabase. If it shows a code, type that code here. Never send the code to anyone.'
& supabase login
if ($LASTEXITCODE -ne 0) { Stop-Email 'Signing in did not work. Nothing was changed.' }
$signedIn = $true

$names = @(& supabase secrets list --project-ref $ref 2>$null | ForEach-Object { "$_" })
if ($LASTEXITCODE -ne 0) { Stop-Email "Could not read the list of secret names. Is this the Supabase account that owns $name?" }
$has = { param($n) [bool]($names | Where-Object { $_ -match "(^|\W)$n(\W|$)" }) }
foreach ($need in $(if ($Live) { 'BREVO_API_KEY', 'MAIL_FROM' } else { 'BREVO_API_KEY', 'MAIL_FROM', 'MAIL_ONLY_TO' })) {
  if (-not (& $has $need)) { Stop-Email "The secret $need is missing in $name. Add it under Edge Functions > Secrets, then run this again." }
}
if ($Live -and (& $has 'MAIL_ONLY_TO')) { Stop-Email 'MAIL_ONLY_TO is set in the live project, so real people would get no emails. Remove it there, then run this again.' }
Write-Host '  ok      the email secrets are there'
if ($Live -and -not $testUrl) {
  Write-Host ''
  Write-Host "This switches on automatic emails for gamhubjobs.com. Waiting now: $waiting." -ForegroundColor Yellow
  if ("$(Read-Host 'Type EMAILS LIVE and press Enter to go ahead (anything else stops, nothing changed)')".Trim() -cne 'EMAILS LIVE') { Stop-Email 'You chose to stop. Nothing was changed.' }
}

# 4. Settings, upload, timer.
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($bytes); $rng.Dispose()
$cron = -join ($bytes | ForEach-Object { $_.ToString('x2') })
$envFile = [System.IO.Path]::GetTempFileName()
[System.IO.File]::WriteAllText($envFile, "CRON_SECRET=$cron`nSITE_URL=$site`nALLOWED_ORIGINS=$origins`n")
& supabase secrets set --env-file $envFile --project-ref $ref *> $null
$set = $LASTEXITCODE
Remove-Item -LiteralPath $envFile -Force; $envFile = $null
if ($set -ne 0) { Stop-Email 'Could not save the settings.' }
Write-Host '  ok      settings saved'

Write-Host 'Uploading the email program ...'
& supabase functions deploy scheduled --no-verify-jwt --use-api --project-ref $ref --workdir $repo
if ($LASTEXITCODE -ne 0) { Stop-Email 'The upload did not work; the message is above.' }

$env:GHJ_CRON_SECRET = $cron; $env:GHJ_FUNCTIONS_URL = $functionsUrl; Remove-Variable cron
$r = Invoke-Psql @('-f', '/sql/11_email_schedule.sql')
if ($r.Code -ne 0) { Stop-Email ("The timer could not be set; that step was undone. The message:`n" + ($r.Out -join "`n")) }
Write-Host '  ok      timer set: every 10 minutes'

# 5. Start exactly the timer's own command once and read the answer. New secrets can take a few seconds to reach the program.
$answer = $null; $problem = 'no answer'
foreach ($try in 1..6) {
  $s = Invoke-Psql @('-At', '-f', '/sql/11_email_start_once.sql')
  $id = $s.Out | Where-Object { $_ -match '^request=\d+$' } | Select-Object -Last 1
  if ($s.Code -ne 0 -or -not $id) { Stop-Email ("The timer's command could not start:`n" + ($s.Out -join "`n")) }
  $id = $id.Substring(8)
  foreach ($wait in 1..10) {
    Start-Sleep -Seconds 2
    $p = Invoke-Psql @('-At', '-c', "select 'status=' || coalesce(status_code::text, 'none') || ' ' || coalesce(content, error_msg, '') from net._http_response where id = $id")
    $line = $p.Out | Where-Object { $_ -match '^status=' } | Select-Object -Last 1
    if ($line) { break }
  }
  if ($line -match '^status=200 (\{.*\})$') { $answer = $Matches[1] | ConvertFrom-Json; break }
  if ($line) { $problem = $line }
  Start-Sleep -Seconds 3
}
if ($null -eq $answer) { Stop-Email "The email program is installed but did not answer correctly: $problem" }
if ($answer.emails.skipped) { Stop-Email "The email program says: $($answer.emails.skipped)" }
Clear-Access
Write-Host ''
Write-Host "Done. Emails now go out by themselves every 10 minutes from $name." -ForegroundColor Green
Write-Host "Emails sent just now: $($answer.emails.sent)   not sent: $($answer.emails.failed)"
if (-not $Live) { Write-Host '"Not sent" includes the made-up people: their addresses are never emailed.' }
exit 0
