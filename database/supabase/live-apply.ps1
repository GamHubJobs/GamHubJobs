<#
  GamHub Jobs: add the platform to the LIVE Supabase project (07, 08, 09, 10), then check it (03_verify).
  Run it only with the owner's approval, right after a fresh backup.

  What it does, in order:
    1. Checks that a backup made in the last 3 hours exists and passes backup.ps1's own check.
    2. Asks for the LIVE project's Session pooler connection string and password (refuses any other project).
    3. Reads only: counts the accounts and profiles, and runs 03_verify.sql, which must say ok everywhere
       (the 19 December protections must already be in place).
    4. Shows what it found and asks you to type UPDATE LIVE.
    5. Runs 07_platform.sql, 08_platform_functions.sql, 09_storage.sql, 10_direct_submissions.sql, 12_premium_media.sql, 13_analytics.sql, 14_no_free_renewal.sql, 15_pay_before_submission.sql, 16_discover.sql, 17_paged_lists.sql, 18_admin_second_step.sql, 19_paid_days_and_changes.sql, 20_talent_video.sql. Each one is all or nothing: on an
       error that file is undone and the script stops. They add tables, columns, functions and rules; they
       delete no table, column or row, and are safe to run again.
    6. Checks again: 03_verify.sql must say ok everywhere, and the number of accounts and profiles must not
       have gone down.
  psql runs inside Docker (the Supabase image already downloaded). The password is not stored.

  Run from the repository folder, with Docker Desktop running:
    powershell -ExecutionPolicy Bypass -File database\supabase\live-apply.ps1
#>
param(
  [string]$BackupRoot = (Join-Path $env:USERPROFILE 'GamHubBackups'),
  [string]$LiveRef = 'whrlhlssojgpbcwregmf',
  [string]$DevEnvFile,
  [int]$BackupMaxHours = 3,
  [string]$Image = 'public.ecr.aws/supabase/postgres:17.6.1.095'
)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path.TrimEnd('\')
$sqlDir = $PSScriptRoot
if (-not $DevEnvFile) { $DevEnvFile = Join-Path $repo 'supabase\dev.env' }
$work = $null

trap { Stop-Apply "Unexpected error: $_" }

function Clear-Connection {
  foreach ($n in 'PGPASSWORD', 'PGHOST', 'PGPORT', 'PGUSER', 'PGDATABASE', 'PGSSLMODE') { Remove-Item "Env:$n" -ErrorAction SilentlyContinue }
}
function Stop-Apply([string]$message) {
  Write-Host ''
  Write-Host "STOPPED: $message" -ForegroundColor Red
  Clear-Connection
  if ($script:work -and (Test-Path -LiteralPath $script:work)) { Remove-Item -LiteralPath $script:work -Recurse -Force }
  exit 1
}
function Invoke-Psql([string[]]$psqlArgs) {
  $ErrorActionPreference = 'Continue'
  $out = & docker run --rm -e PGHOST -e PGPORT -e PGUSER -e PGDATABASE -e PGPASSWORD -e PGSSLMODE `
    -e PGCLIENTENCODING=UTF8 -e PGAPPNAME=ghj-live-apply -v "${sqlDir}:/sql:ro" $Image psql -X -v ON_ERROR_STOP=1 @psqlArgs 2>&1
  return @{ Code = $LASTEXITCODE; Out = @($out | ForEach-Object { "$_" }) }
}
function Get-Verify {
  $v = Invoke-Psql @('-At', '-F', '|', '-f', '/sql/03_verify.sql')
  $rows = @($v.Out | Where-Object { $_ -match '^.+\|[tf]$' })
  return @{ Code = $v.Code; Out = $v.Out; Rows = $rows; Bad = @($rows | Where-Object { $_.EndsWith('|f') }) }
}
function Get-Counts {
  $c = Invoke-Psql @('-At', '-c', "select (select count(*) from auth.users) || ',' || (select count(*) from public.profiles) || ',' || (to_regnamespace('ghj_private') is not null)::int")
  $line = $c.Out | Where-Object { $_ -match '^\d+,\d+,\d$' } | Select-Object -Last 1
  if ($c.Code -ne 0 -or -not $line) { Stop-Apply ("Could not read the live project:`n" + ($c.Out -join "`n")) }
  $p = $line -split ','
  return @{ Users = [int]$p[0]; Profiles = [int]$p[1]; HasPlatform = ($p[2] -eq '1') }
}

# 1. A fresh, checked backup.
$latest = Get-ChildItem -LiteralPath $BackupRoot -Directory -ErrorAction SilentlyContinue |
  Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'data.sql') } | Sort-Object LastWriteTime | Select-Object -Last 1
if (-not $latest) { Stop-Apply "No backup was found in $BackupRoot. Run backup.ps1 first." }
$age = (Get-Date) - (Get-Item -LiteralPath (Join-Path $latest.FullName 'data.sql')).LastWriteTime
if ($age.TotalHours -gt $BackupMaxHours) {
  Stop-Apply "The newest backup ($($latest.Name)) is $([int]$age.TotalHours) hours old. Run backup.ps1 again first, so the copy is from just before this change."
}
$ErrorActionPreference = 'Continue'
& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $sqlDir 'backup.ps1') -CheckOnly $latest.FullName -BackupRoot $BackupRoot -ProjectRef $LiveRef *> $null
$backupOk = ($LASTEXITCODE -eq 0)
$ErrorActionPreference = 'Stop'
if (-not $backupOk) { Stop-Apply "The backup $($latest.FullName) did not pass its check. Run backup.ps1 again." }
Write-Host "Backup found and checked: $($latest.FullName)" -ForegroundColor Cyan

foreach ($f in '07_platform.sql', '08_platform_functions.sql', '09_storage.sql', '10_direct_submissions.sql', '12_premium_media.sql', '13_analytics.sql', '14_no_free_renewal.sql', '15_pay_before_submission.sql', '16_discover.sql', '03_verify.sql') {
  if (-not (Test-Path -LiteralPath (Join-Path $sqlDir $f))) { Stop-Apply "$f is missing from $sqlDir." }
}

# 2. Docker and the image with psql.
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { Stop-Apply 'Docker Desktop is not installed.' }
$ErrorActionPreference = 'Continue'
& docker info *> $null; $dockerOk = ($LASTEXITCODE -eq 0)
& docker image inspect $Image *> $null; $imageOk = ($LASTEXITCODE -eq 0)
$ErrorActionPreference = 'Stop'
if (-not $dockerOk) { Stop-Apply 'Docker Desktop is not running. Start it, wait for "Engine running", then try again.' }
if (-not $imageOk) { Stop-Apply "The Supabase image is missing. Run dev-setup.ps1 or backup.ps1 once, which download it." }

# 3. The connection: the live project only.
$devRef = $null
if (Test-Path -LiteralPath $DevEnvFile) {
  foreach ($line in Get-Content -LiteralPath $DevEnvFile) { if ($line -match '^\s*GHJ_DEV_SUPABASE_URL\s*=\s*"?https://([a-z0-9]{20})\.supabase\.co') { $devRef = $Matches[1] } }
}
$testUrl = $env:GHJ_LIVEAPPLY_TEST_URL   # used only by the automated test, and only for a database on this computer
if ($testUrl) { $cs = $testUrl } else {
  Write-Host "This changes the LIVE project $LiveRef (gamhubjobs.com)." -ForegroundColor Yellow
  Write-Host 'In Supabase, open the GamHub project (not GamHub Dev), press Connect, choose "Session pooler", and copy the connection string.'
  Write-Host 'Do not type the password here: it is asked for next, hidden.'
  $cs = "$(Read-Host 'Paste it here (leave [YOUR-PASSWORD] or [YOUR-DATABASE-PASSWORD] as it is)')".Trim().Trim('"')
}
if ($devRef -and $cs.Contains($devRef)) { $cs = $null; Stop-Apply 'That connection string is for the DEVELOPMENT project. Nothing was sent.' }
if ($cs -notmatch '^postgres(?:ql)?://([^:@/]+)(?::([^@]*))?@([^:/?@]+)(?::(\d+))?/([^?\s]+)') {
  $cs = $null; Stop-Apply 'That does not look like a connection string. It starts with postgresql://'
}
$pgUser = $Matches[1]; $pgPass = $Matches[2]; $pgHost = $Matches[3]; $pgPort = $Matches[4]; $pgDb = $Matches[5]
$cs = $null
$isLocal = $pgHost -in @('127.0.0.1', 'localhost')
if ($testUrl -and -not $isLocal) { Stop-Apply 'The test address may only point at this computer.' }
if (-not $isLocal -and -not ($pgUser -eq "postgres.$LiveRef" -or $pgHost -eq "db.$LiveRef.supabase.co")) {
  Stop-Apply "That connection string is not for the live project ($LiveRef). Nothing was sent."
}
if (-not $pgPort) { $pgPort = '5432' }
if (-not $pgPass -or $pgPass -match '^\[[A-Za-z0-9_-]*PASSWORD[A-Za-z0-9_-]*\]$') {
  $secure = Read-Host 'LIVE database password (nothing shows as you type)' -AsSecureString
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { $pgPass = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
  if (-not $pgPass) { Stop-Apply 'No password was typed.' }
} else {
  $pgPass = [Uri]::UnescapeDataString($pgPass)
}
$env:PGHOST = $(if ($isLocal) { 'host.docker.internal' } else { $pgHost })
$env:PGPORT = $pgPort; $env:PGUSER = $pgUser; $env:PGDATABASE = $pgDb; $env:PGPASSWORD = $pgPass
$env:PGSSLMODE = $(if ($isLocal) { 'disable' } else { 'require' })
$pgPass = $null

# 4. Read-only checks before any change.
$before = Get-Counts
$v = Get-Verify
if ($v.Code -ne 0 -or $v.Rows.Count -eq 0) { Stop-Apply ("03_verify.sql could not run:`n" + ($v.Out -join "`n")) }
if ($v.Bad.Count -gt 0) { Stop-Apply ("The live project is not in the expected state (03_verify.sql):`n" + ($v.Bad -join "`n") + "`nNothing was changed. Send these lines to Claude.") }
Write-Host ''
Write-Host "Connected to the LIVE project $LiveRef." -ForegroundColor Yellow
Write-Host "  accounts (auth.users): $($before.Users)   profiles: $($before.Profiles)"
Write-Host '  the 19 December protections are in place (03_verify.sql: all ok)'
if ($before.HasPlatform) { Write-Host '  the platform files were run before; running them again is safe' }
Write-Host ''
Write-Host 'Next: 07_platform.sql, 08_platform_functions.sql, 09_storage.sql, 10_direct_submissions.sql, 12_premium_media.sql, 13_analytics.sql, 14_no_free_renewal.sql, 15_pay_before_submission.sql, 16_discover.sql, 17_paged_lists.sql, 18_admin_second_step.sql, 19_paid_days_and_changes.sql, 20_talent_video.sql, then the check.'
if (-not $testUrl) {
  $answer = "$(Read-Host 'Type UPDATE LIVE and press Enter to go ahead (anything else stops, nothing changed)')"
  if ($answer.Trim() -cne 'UPDATE LIVE') { Stop-Apply 'You chose to stop. Nothing was changed.' }
}

# 5. The change.
$done = @()
foreach ($f in '07_platform.sql', '08_platform_functions.sql', '09_storage.sql', '10_direct_submissions.sql', '12_premium_media.sql', '13_analytics.sql', '14_no_free_renewal.sql', '15_pay_before_submission.sql', '16_discover.sql', '17_paged_lists.sql', '18_admin_second_step.sql', '19_paid_days_and_changes.sql', '20_talent_video.sql') {
  Write-Host "Running $f ..."
  $r = Invoke-Psql @('-q', '-f', "/sql/$f")
  if ($r.Code -ne 0) {
    $kept = if ($done.Count) { "Already done and kept (they only add, and are safe): $($done -join ', '). " } else { '' }
    Stop-Apply ("$f failed and was undone. ${kept}The live site keeps working. The message:`n" + ($r.Out -join "`n"))
  }
  $done += $f
}

# 6. Check again.
$after = Get-Counts
$v2 = Get-Verify
Write-Host ''
foreach ($row in $v2.Rows) {
  $name, $ok = $row -split '\|(?=[tf]$)'
  if ($ok -eq 't') { Write-Host "  ok      $name" } else { Write-Host "  NOT OK  $name" -ForegroundColor Red }
}
Write-Host "  accounts: $($before.Users) before, $($after.Users) after   profiles: $($before.Profiles) before, $($after.Profiles) after"
Clear-Connection
if ($v2.Code -ne 0 -or $v2.Rows.Count -eq 0 -or $v2.Bad.Count -gt 0) { Stop-Apply 'The check after the change found a problem (above). Send these lines to Claude.' }
if ($after.Users -lt $before.Users -or $after.Profiles -lt $before.Profiles -or -not $after.HasPlatform) {
  Stop-Apply 'The numbers above are not as expected. Send these lines to Claude.'
}
Write-Host ''
Write-Host 'Done. The live project has the platform, every check says ok, and no account or profile was lost.' -ForegroundColor Green
Write-Host 'The switches (such as online payments) and prices were not changed. The website itself is unchanged until it is published.'
exit 0
