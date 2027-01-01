<#
  GamHub Jobs: give the DEVELOPMENT Supabase project the live structure, then the new platform files.

  What it sends to the development project, in this order:
    1. schema.sql from your newest backup folder: the live tables, functions and rules, with nobody's data.
    2. The two sign-up triggers on auth.users (copied from that folder's auth_storage_schema.reference.sql).
    3. 07_platform.sql, 08_platform_functions.sql, 09_storage.sql, 10_direct_submissions.sql, 12_premium_media.sql, 13_analytics.sql, 14_no_free_renewal.sql, 15_pay_before_submission.sql, 16_discover.sql, 17_paged_lists.sql, 18_admin_second_step.sql, 19_paid_days_and_changes.sql, 20_talent_video.sql, 21_abuse_limits.sql from this folder.
       All four are safe to run again, so a development project that already has them simply gets the newest.
    4. 03_verify.sql, which only reads, and every row must say ok.
  It never reads or sends data.sql, so no real person's details reach the development project.

  It refuses to run against the live project: the development address comes from supabase/dev.env,
  and the connection string you paste must name that project and must not name the live one.
  It asks for the development database password and does not store it. psql runs inside Docker
  (the Supabase image the backup already downloaded), so nothing else needs installing.

  Run from the repository folder, with Docker Desktop running:
    powershell -ExecutionPolicy Bypass -File database\supabase\dev-setup.ps1
  Add -SampleListings to fill the lists with 300 made-up jobs, 70 companies and 120 profiles (dev_sample_lists.sql),
  or -RemoveSampleListings to take exactly those away again.
#>
param(
  [string]$BackupRoot = (Join-Path $env:USERPROFILE 'GamHubBackups'),
  [string]$BackupFolder,
  [string]$LiveRef = 'whrlhlssojgpbcwregmf',
  [string]$DevEnvFile,
  [switch]$SampleListings,
  [switch]$RemoveSampleListings,
  [string]$Image = 'public.ecr.aws/supabase/postgres:17.6.1.095'
)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path.TrimEnd('\')
$sqlDir = $PSScriptRoot
if (-not $DevEnvFile) { $DevEnvFile = Join-Path $repo 'supabase\dev.env' }
$work = $null

# Any unexpected error still clears the password and the temporary folder.
trap { Stop-Setup "Unexpected error: $_" }

function Stop-Setup([string]$message) {
  Write-Host ''
  Write-Host "STOPPED: $message" -ForegroundColor Red
  foreach ($n in 'PGPASSWORD', 'PGHOST', 'PGPORT', 'PGUSER', 'PGDATABASE', 'PGSSLMODE') { Remove-Item "Env:$n" -ErrorAction SilentlyContinue }
  if ($script:work -and (Test-Path -LiteralPath $script:work)) { Remove-Item -LiteralPath $script:work -Recurse -Force }
  exit 1
}

function Invoke-Psql([string[]]$psqlArgs) {
  # Connection details travel as environment variables (docker -e NAME copies them), never on the command line.
  $ErrorActionPreference = 'Continue'
  $out = & docker run --rm -e PGHOST -e PGPORT -e PGUSER -e PGDATABASE -e PGPASSWORD -e PGSSLMODE `
    -e PGCLIENTENCODING=UTF8 -e PGAPPNAME=ghj-dev-setup `
    -v "${sqlDir}:/sql:ro" -v "$($script:work):/work:ro" $Image psql -X -v ON_ERROR_STOP=1 @psqlArgs 2>&1
  $code = $LASTEXITCODE
  return @{ Code = $code; Out = @($out | ForEach-Object { "$_" }) }
}

# 1. Which project is the development one.
if (-not (Test-Path -LiteralPath $DevEnvFile)) { Stop-Setup "There is no $DevEnvFile yet. See DEVELOPMENT.md." }
$devUrl = $null
foreach ($line in Get-Content -LiteralPath $DevEnvFile) {
  if ($line -match '^\s*GHJ_DEV_SUPABASE_URL\s*=\s*"?([^"#\s]+)') { $devUrl = $Matches[1] }
}
if (-not $devUrl -or $devUrl -notmatch '^https://([a-z0-9]{20})\.supabase\.co/?$') {
  Stop-Setup 'GHJ_DEV_SUPABASE_URL in supabase/dev.env is not a Supabase project address (https://<20 letters>.supabase.co).'
}
$devRef = $Matches[1]
if ($devRef -eq $LiveRef) { Stop-Setup 'supabase/dev.env names the LIVE project. The development project must be a different one.' }

# 2. Docker and the image with psql.
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { Stop-Setup 'Docker Desktop is not installed.' }
$ErrorActionPreference = 'Continue'
& docker info *> $null; $dockerOk = ($LASTEXITCODE -eq 0)
& docker image inspect $Image *> $null; $imageOk = ($LASTEXITCODE -eq 0)
$ErrorActionPreference = 'Stop'
if (-not $dockerOk) { Stop-Setup 'Docker Desktop is not running. Start it, wait for "Engine running", then try again.' }
if (-not $imageOk) {
  Write-Host "Downloading $Image (about 1.7 GB, once) ..."
  $ErrorActionPreference = 'Continue'; & docker pull $Image; $pulled = ($LASTEXITCODE -eq 0); $ErrorActionPreference = 'Stop'
  if (-not $pulled) { Stop-Setup 'Docker could not download the Supabase image.' }
}

# 3. The live structure, from the backup (never data.sql).
if (-not $BackupFolder) {
  $latest = Get-ChildItem -LiteralPath $BackupRoot -Directory -ErrorAction SilentlyContinue |
    Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'schema.sql') } | Sort-Object Name | Select-Object -Last 1
  if (-not $latest) { Stop-Setup "No backup with a schema.sql was found in $BackupRoot. Make the backup first (backup.ps1)." }
  $BackupFolder = $latest.FullName
}
$schemaFile = Join-Path $BackupFolder 'schema.sql'
$referenceFile = Join-Path $BackupFolder 'auth_storage_schema.reference.sql'
foreach ($f in $schemaFile, $referenceFile) { if (-not (Test-Path -LiteralPath $f)) { Stop-Setup "$f is missing." } }
if (-not (Select-String -LiteralPath $schemaFile -SimpleMatch 'CREATE TABLE IF NOT EXISTS "public"."profiles"' -Quiet)) {
  Stop-Setup "$schemaFile does not hold the profiles table."
}
if (Select-String -LiteralPath $schemaFile -Pattern '^COPY |^INSERT INTO ' -Quiet) { Stop-Setup "$schemaFile holds data rows; only a structure file may be used." }
$triggers = @(Select-String -LiteralPath $referenceFile -Pattern '^CREATE OR REPLACE TRIGGER "[A-Za-z0-9_]+" AFTER INSERT ON "auth"\."users" FOR EACH ROW EXECUTE FUNCTION "public"\."[A-Za-z0-9_]+"\(\);$' |
  ForEach-Object { $_.Line })
if ($triggers.Count -eq 0) { Stop-Setup "No sign-up trigger was found in $referenceFile." }
foreach ($f in '07_platform.sql', '08_platform_functions.sql', '09_storage.sql', '10_direct_submissions.sql', '12_premium_media.sql', '13_analytics.sql', '14_no_free_renewal.sql', '15_pay_before_submission.sql', '16_discover.sql', '03_verify.sql') {
  if (-not (Test-Path -LiteralPath (Join-Path $sqlDir $f))) { Stop-Setup "$f is missing from $sqlDir." }
}

$work = Join-Path ([IO.Path]::GetTempPath()) ('ghj-dev-setup-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
Copy-Item -LiteralPath $schemaFile -Destination (Join-Path $work 'schema.sql')
[IO.File]::WriteAllText((Join-Path $work 'auth_triggers.sql'), (($triggers -join "`n") + "`n"))
# A new Supabase project gives visitors (anon, authenticated) full rights on every new table and function.
# schema.sql lists the rights the live project grants, but not the ones it took away (01, 02 and 05 did that),
# so restoring it as it is would leave the copy LESS protected than the live site. This removes every right
# the new project added, then applies exactly the live project's own GRANT and REVOKE lines.
$liveRights = @(Select-String -LiteralPath $schemaFile -Pattern '^(GRANT|REVOKE) .+ ON (TABLE|FUNCTION|SEQUENCE) "public"\.' | ForEach-Object { $_.Line })
if ($liveRights.Count -eq 0) { Stop-Setup "$schemaFile lists no permissions; it does not look like a full structure file." }
$reset = @(
  'revoke all on all tables in schema public from anon, authenticated, service_role;',
  'revoke all on all sequences in schema public from anon, authenticated, service_role;',
  'revoke all on all functions in schema public from anon, authenticated, service_role;'
) + $liveRights
[IO.File]::WriteAllText((Join-Path $work 'live_rights.sql'), (($reset -join "`n") + "`n"))

# 4. The connection: the development project only.
$testUrl = $env:GHJ_DEVSETUP_TEST_URL   # used only by the automated test, and only for a database on this computer
if ($testUrl) {
  $cs = $testUrl
} else {
  Write-Host "Development project: $devRef   (the live project is $LiveRef and will be refused)" -ForegroundColor Cyan
  Write-Host 'In Supabase, open the GamHub Dev project, press Connect, choose "Session pooler", and copy the connection string. Do not type the password here: it is asked for next, hidden.'
  $cs = "$(Read-Host 'Paste it here (leave [YOUR-PASSWORD] or [YOUR-DATABASE-PASSWORD] as it is)')".Trim().Trim('"')
}
if ($cs.Contains($LiveRef)) { $cs = $null; Stop-Setup 'That connection string is for the LIVE project. Nothing was sent. Use the GamHub Dev project.' }
if ($cs -notmatch '^postgres(?:ql)?://([^:@/]+)(?::([^@]*))?@([^:/?@]+)(?::(\d+))?/([^?\s]+)') {
  $cs = $null; Stop-Setup 'That does not look like a connection string. It starts with postgresql://'
}
$pgUser = $Matches[1]; $pgPass = $Matches[2]; $pgHost = $Matches[3]; $pgPort = $Matches[4]; $pgDb = $Matches[5]
$cs = $null
$isLocal = $pgHost -in @('127.0.0.1', 'localhost')
if ($testUrl -and -not $isLocal) { Stop-Setup 'The test address may only point at this computer.' }
if (-not $isLocal -and -not ($pgUser.EndsWith(".$devRef") -or $pgHost.Contains($devRef))) {
  Stop-Setup "That connection string is not for the development project ($devRef). Nothing was sent."
}
if (-not $pgPort) { $pgPort = '5432' }
if (-not $pgPass -or $pgPass -match '^\[[A-Za-z0-9_-]*PASSWORD[A-Za-z0-9_-]*\]$') {
  $secure = Read-Host 'GamHub Dev database password (nothing shows as you type)' -AsSecureString
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { $pgPass = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
  if (-not $pgPass) { Stop-Setup 'No password was typed.' }
} else {
  $pgPass = [Uri]::UnescapeDataString($pgPass)
}
$env:PGHOST = $(if ($isLocal) { 'host.docker.internal' } else { $pgHost })
$env:PGPORT = $pgPort; $env:PGUSER = $pgUser; $env:PGDATABASE = $pgDb; $env:PGPASSWORD = $pgPass
$env:PGSSLMODE = $(if ($isLocal) { 'disable' } else { 'require' })
$pgPass = $null

# 5. What is there already.
$state = Invoke-Psql @('-At', '-c', "select (to_regclass('public.profiles') is not null)::int || ',' || (to_regnamespace('ghj_private') is not null)::int || ',' || (select count(*) from public.profiles where to_regclass('public.profiles') is not null)")
if ($state.Code -ne 0) {
  # The profiles count above fails on an empty project; ask again without it.
  $state = Invoke-Psql @('-At', '-c', "select (to_regclass('public.profiles') is not null)::int || ',' || (to_regnamespace('ghj_private') is not null)::int || ',0'")
}
if ($state.Code -ne 0) { Stop-Setup ("Could not connect to the development project:`n" + ($state.Out -join "`n")) }
$parts = ($state.Out | Where-Object { $_ -match '^\d,\d,\d+$' } | Select-Object -Last 1) -split ','
if ($parts.Count -ne 3) { Stop-Setup ("Unexpected answer from the database:`n" + ($state.Out -join "`n")) }
$hasProfiles = $parts[0] -eq '1'

if (-not $testUrl) {
  Write-Host ''
  Write-Host "Connected to the development project $devRef." -ForegroundColor Cyan
  if ($hasProfiles) { Write-Host 'It already has the live structure, so only the platform files and the check will run.' }
  else { Write-Host 'It is empty: the live structure, then the platform files, then the check will run.' }
  $answer = "$(Read-Host 'Type DEV and press Enter to go ahead (anything else stops)')"
  if ($answer.Trim() -cne 'DEV') { Stop-Setup 'You chose to stop. Nothing was changed.' }
}

# 6. The work. Each step is all or nothing: an error undoes that step and stops.
$steps = @()
if (-not $hasProfiles) {
  $steps += @{ Name = 'live structure (schema.sql) and the sign-up triggers'; Args = @('-q', '--single-transaction', '-f', '/work/schema.sql', '-f', '/work/auth_triggers.sql', '-f', '/work/live_rights.sql'); Verify = $true }
}
$steps += @{ Name = '07_platform.sql';           Args = @('-q', '-f', '/sql/07_platform.sql') }
$steps += @{ Name = '08_platform_functions.sql'; Args = @('-q', '-f', '/sql/08_platform_functions.sql') }
$steps += @{ Name = '09_storage.sql';            Args = @('-q', '-f', '/sql/09_storage.sql') }
$steps += @{ Name = '10_direct_submissions.sql'; Args = @('-q', '-f', '/sql/10_direct_submissions.sql') }
$steps += @{ Name = '12_premium_media.sql';      Args = @('-q', '-f', '/sql/12_premium_media.sql') }
$steps += @{ Name = '13_analytics.sql';      Args = @('-q', '-f', '/sql/13_analytics.sql') }
$steps += @{ Name = '14_no_free_renewal.sql';      Args = @('-q', '-f', '/sql/14_no_free_renewal.sql') }
$steps += @{ Name = '15_pay_before_submission.sql';      Args = @('-q', '-f', '/sql/15_pay_before_submission.sql') }
$steps += @{ Name = '16_discover.sql';      Args = @('-q', '-f', '/sql/16_discover.sql') }
$steps += @{ Name = '17_paged_lists.sql';      Args = @('-q', '-f', '/sql/17_paged_lists.sql') }
$steps += @{ Name = '18_admin_second_step.sql';      Args = @('-q', '-f', '/sql/18_admin_second_step.sql') }
$steps += @{ Name = '19_paid_days_and_changes.sql';      Args = @('-q', '-f', '/sql/19_paid_days_and_changes.sql') }
$steps += @{ Name = '20_talent_video.sql';      Args = @('-q', '-f', '/sql/20_talent_video.sql') }
$steps += @{ Name = '21_abuse_limits.sql';      Args = @('-q', '-f', '/sql/21_abuse_limits.sql') }
if ($SampleListings) { $steps += @{ Name = 'made-up listings (dev_sample_lists.sql)'; Args = @('-q', '-f', '/sql/dev_sample_lists.sql') } }
if ($RemoveSampleListings) { $steps += @{ Name = 'removing the made-up listings'; Args = @('-q', '--single-transaction', '-c', "delete from public.jobs where slug like 'demo-%'", '-c', "delete from auth.users where email like 'demo%@example.test'") } }
foreach ($s in $steps) {
  Write-Host "Running $($s.Name) ..."
  $r = Invoke-Psql $s.Args
  if ($r.Code -ne 0) { Stop-Setup ("$($s.Name) failed and was undone. The message:`n" + ($r.Out -join "`n")) }
  if ($s.Verify) {
    # The copy must be as protected as the live site before anything new is added.
    $early = Invoke-Psql @('-At', '-F', '|', '-f', '/sql/03_verify.sql')
    $earlyRows = @($early.Out | Where-Object { $_ -match '^.+\|[tf]$' })
    if ($early.Code -ne 0 -or $earlyRows.Count -eq 0 -or @($earlyRows | Where-Object { $_.EndsWith('|f') }).Count -gt 0) {
      Stop-Setup ("After the live structure, 03_verify.sql did not say ok everywhere:`n" + ($early.Out -join "`n"))
    }
    Write-Host '  the copy has the live protections (03_verify.sql: all ok)'
  }
}

# 7. The check (read-only).
$v = Invoke-Psql @('-At', '-F', '|', '-f', '/sql/03_verify.sql')
if ($v.Code -ne 0) { Stop-Setup ("03_verify.sql could not run:`n" + ($v.Out -join "`n")) }
$rows = @($v.Out | Where-Object { $_ -match '^.+\|[tf]$' })
$bad = @($rows | Where-Object { $_.EndsWith('|f') })
Write-Host ''
foreach ($row in $rows) {
  $name, $ok = $row -split '\|(?=[tf]$)'
  if ($ok -eq 't') { Write-Host "  ok      $name" } else { Write-Host "  NOT OK  $name" -ForegroundColor Red }
}
$tables = Invoke-Psql @('-At', '-c', "select count(*) from information_schema.tables where table_schema = 'public'")
foreach ($n in 'PGPASSWORD', 'PGHOST', 'PGPORT', 'PGUSER', 'PGDATABASE', 'PGSSLMODE') { Remove-Item "Env:$n" -ErrorAction SilentlyContinue }
Remove-Item -LiteralPath $work -Recurse -Force
$work = $null
if ($rows.Count -eq 0 -or $bad.Count -gt 0) { Stop-Setup 'The check found a problem (above). Send the lines above to Claude.' }
Write-Host ''
Write-Host "Done. The development project $devRef has the live structure and the platform ($(($tables.Out | Select-Object -Last 1)) tables), and every check says ok." -ForegroundColor Green
Write-Host 'No real person''s data was sent: only structure.'
exit 0
