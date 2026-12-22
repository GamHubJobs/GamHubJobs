<#
  GamHub Jobs: make your own copy of the Supabase database (the Free Plan has no backups).

  It runs the three commands from Supabase's guide "Backup and Restore using the CLI"
  (supabase db dump: roles, schema, data), plus one reference file, then checks the files.
  It only reads from the database. It needs the Supabase CLI and Docker Desktop (running).
  It never stores the password: it asks for it, uses it for the three commands, then forgets it.

  Run from the repository folder:
    powershell -ExecutionPolicy Bypass -File database\supabase\backup.ps1
  Check a copy again later:
    powershell -ExecutionPolicy Bypass -File database\supabase\backup.ps1 -CheckOnly "C:\Users\<you>\GamHubBackups\<date>"
  Rehearse without contacting anything (the CLI prints what it would run, for a made-up local address):
    powershell -ExecutionPolicy Bypass -File database\supabase\backup.ps1 -DryRun
#>
param(
  [string]$BackupRoot = (Join-Path $env:USERPROFILE 'GamHubBackups'),
  [string]$ProjectRef = 'whrlhlssojgpbcwregmf',
  [string]$CheckOnly,
  [switch]$DryRun
)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path.TrimEnd('\')

# The three files Supabase's guide makes, and one extra file kept only as a record.
$dumps = @(
  @{ File = 'roles.sql';  Args = @('--role-only') },
  @{ File = 'schema.sql'; Args = @() },
  @{ File = 'data.sql';   Args = @('--use-copy', '--data-only', '-x', 'storage.buckets_vectors', '-x', 'storage.vector_indexes') }
)
$reference = @{ File = 'auth_storage_schema.reference.sql'; Args = @('-s', 'auth,storage') }

function Stop-Backup([string]$message) {
  Write-Host ''
  Write-Host "STOPPED: $message" -ForegroundColor Red
  exit 1
}

function Get-CopyRowCount([string]$file, [string]$table) {
  # Counts the rows of one table in a data file made with --use-copy. -1 means the table is not in the file.
  $start = 'COPY ' + $table + ' '
  $inside = $false; $found = $false; $count = 0
  foreach ($line in [System.IO.File]::ReadLines($file)) {
    if ($inside) {
      if ($line -eq '\.') { $inside = $false } else { $count++ }
    } elseif ($line.StartsWith($start)) {
      $inside = $true; $found = $true
    }
  }
  if ($found) { return $count }
  return -1
}

function Test-BackupFolder([string]$folder) {
  Write-Host ''
  Write-Host "Checking $folder"
  $ok = $true
  foreach ($name in @('roles.sql', 'schema.sql', 'data.sql')) {
    $path = Join-Path $folder $name
    if (-not (Test-Path -LiteralPath $path)) { Write-Host "  MISSING  $name" -ForegroundColor Red; $ok = $false; continue }
    $size = (Get-Item -LiteralPath $path).Length
    if ($size -eq 0) { Write-Host "  EMPTY    $name" -ForegroundColor Red; $ok = $false }
    else { Write-Host ('  ok       {0,-11} {1:N0} bytes' -f $name, $size) }
  }
  if (-not $ok) { return $false }

  $schema = Join-Path $folder 'schema.sql'
  if (Select-String -LiteralPath $schema -SimpleMatch -Quiet -Pattern 'CREATE TABLE IF NOT EXISTS "public"."profiles"') {
    Write-Host '  ok       schema.sql contains the profiles table'
  } else { Write-Host '  PROBLEM  schema.sql does not contain the profiles table' -ForegroundColor Red; $ok = $false }

  $data = Join-Path $folder 'data.sql'
  foreach ($table in @('"auth"."users"', '"auth"."identities"', '"public"."profiles"', '"public"."jobs"')) {
    $rows = Get-CopyRowCount $data $table
    if ($rows -lt 0) { Write-Host "  PROBLEM  data.sql has no section for $table" -ForegroundColor Red; $ok = $false }
    else { Write-Host ('  rows     {0,-22} {1}' -f $table, $rows) }
  }

  $sums = Join-Path $folder 'checksums.txt'
  if (Test-Path -LiteralPath $sums) {
    foreach ($entry in Get-Content -LiteralPath $sums) {
      $parts = $entry -split '\s+', 2
      if ($parts.Count -ne 2) { continue }
      $path = Join-Path $folder $parts[1]
      if (-not (Test-Path -LiteralPath $path)) { Write-Host "  MISSING  $($parts[1]) (listed in checksums.txt)" -ForegroundColor Red; $ok = $false; continue }
      if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $parts[0]) {
        Write-Host "  CHANGED  $($parts[1]) differs from when it was saved" -ForegroundColor Red; $ok = $false
      }
    }
    if ($ok) { Write-Host '  ok       every file matches checksums.txt' }
  }
  return $ok
}

if ($CheckOnly) {
  if (-not (Test-Path -LiteralPath $CheckOnly)) { Stop-Backup "There is no folder $CheckOnly" }
  if (Test-BackupFolder $CheckOnly) { Write-Host ''; Write-Host 'The copy looks complete.' -ForegroundColor Green; exit 0 }
  Stop-Backup 'The copy is incomplete or damaged. Make a new one.'
}

if (-not (Get-Command supabase -ErrorAction SilentlyContinue)) {
  Stop-Backup 'The Supabase CLI is not installed (https://supabase.com/docs/guides/local-development/cli/getting-started).'
}

$root = [System.IO.Path]::GetFullPath($BackupRoot).TrimEnd('\')
if (($root + '\').StartsWith($repo + '\', [System.StringComparison]::OrdinalIgnoreCase)) {
  Stop-Backup "Choose a folder outside the repository ($repo): the copy holds personal data and must never be committed."
}

if ($DryRun) {
  $url = 'postgresql://postgres@127.0.0.1:1/postgres'
  Write-Host 'Rehearsal: nothing is contacted. For each file, the CLI prints the script it would run in Docker.'
  foreach ($d in ($dumps + $reference)) {
    Write-Host ''
    Write-Host "===== $($d.File)" -ForegroundColor Cyan
    & supabase db dump --db-url $url --dry-run @($d.Args)
    if ($LASTEXITCODE -ne 0) { Stop-Backup "The CLI could not prepare $($d.File)." }
  }
  exit 0
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Stop-Backup 'Docker Desktop is not installed. The Supabase CLI runs pg_dump inside Docker (see the guide, step 1).'
}
$ErrorActionPreference = 'Continue'
& docker info *> $null
$dockerOk = ($LASTEXITCODE -eq 0)
$ErrorActionPreference = 'Stop'
if (-not $dockerOk) { Stop-Backup 'Docker Desktop is installed but not running. Start it, wait until it says it is running, then try again.' }

Write-Host 'In Supabase, open the GamHub Jobs project, press Connect, choose "Session pooler", and copy the connection string. Do not type the password here: it is asked for next, hidden.'
$cs = (Read-Host 'Paste it here (it still says [YOUR-PASSWORD] or [YOUR-DATABASE-PASSWORD]; leave that as it is)').Trim().Trim('"')
if ($cs -notmatch '^postgres(ql)?://') { Stop-Backup 'That does not look like a connection string. It starts with postgresql://' }
if (-not $cs.Contains($ProjectRef)) { Stop-Backup "That connection string is not for the GamHub Jobs project ($ProjectRef)." }
$placeholder = [regex]::Match($cs, '\[[A-Za-z0-9_-]*PASSWORD[A-Za-z0-9_-]*\]', 'IgnoreCase').Value
if ($placeholder) {
  $secure = Read-Host 'Database password (nothing shows as you type)' -AsSecureString
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
  if (-not $plain) { Stop-Backup 'No password was typed.' }
  $url = $cs.Replace($placeholder, [Uri]::EscapeDataString($plain))
  $plain = $null
} else {
  $url = $cs
}
$cs = $null
if ($url -match '[\[\]]') { $url = $null; Stop-Backup 'The connection string still has a [ or ] in it. Copy it again from Supabase without changing it, and type the password only when asked.' }

$folder = Join-Path $root (Get-Date -Format 'yyyy-MM-dd_HHmm')
New-Item -ItemType Directory -Force -Path $folder | Out-Null
Write-Host "Saving into $folder"

foreach ($d in $dumps) {
  Write-Host ''
  Write-Host "Saving $($d.File) ..." -ForegroundColor Cyan
  & supabase db dump --db-url $url -f (Join-Path $folder $d.File) @($d.Args)
  if ($LASTEXITCODE -ne 0) {
    $url = $null
    Stop-Backup "The CLI could not save $($d.File); its message is above. Nothing in the database was changed."
  }
}
Write-Host ''
Write-Host "Saving $($reference.File) (a record only; never run it) ..." -ForegroundColor Cyan
& supabase db dump --db-url $url -f (Join-Path $folder $reference.File) @($reference.Args)
$referenceOk = ($LASTEXITCODE -eq 0)
$url = $null
if (-not $referenceOk) {
  Write-Host 'That record could not be saved. The backup is still usable: save the query from the guide (step 1) instead.' -ForegroundColor Yellow
}

if (-not (Test-BackupFolder $folder)) { Stop-Backup 'The copy is incomplete. Do not run the platform SQL yet.' }

Get-ChildItem -LiteralPath $folder -File | Where-Object { $_.Name -ne 'checksums.txt' } | ForEach-Object {
  '{0}  {1}' -f (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash, $_.Name
} | Set-Content -LiteralPath (Join-Path $folder 'checksums.txt') -Encoding ASCII

Write-Host ''
Write-Host 'Done. Compare the "auth"."users" rows with the number of users in Supabase > Authentication > Users.' -ForegroundColor Green
Write-Host 'These files hold personal data and password hashes: keep them private, and a second copy off this computer.'
