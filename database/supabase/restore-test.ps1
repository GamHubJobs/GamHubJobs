<#
  GamHub Jobs: prove that a backup can be turned back into a working database.

  It builds a temporary database in Docker Desktop on this computer, restores the backup into it, counts every table,
  checks that accounts, rules and sign-up work, and then closes the temporary database, which removes it.

  - It never connects to Supabase: the temporary database has no network at all, and it asks for no password.
  - The backup is opened for reading only. The restored rows live in memory only and are gone when the test ends.
  - It prints table names and numbers, never anyone's details.

  Run from the repository folder (it takes the newest complete backup):
    powershell -ExecutionPolicy Bypass -File database\supabase\restore-test.ps1
  Or name one:
    powershell -ExecutionPolicy Bypass -File database\supabase\restore-test.ps1 -Backup "C:\Users\<you>\GamHubBackups\<date>"
#>
param(
  [string]$Backup,
  [string]$BackupRoot = (Join-Path $env:USERPROFILE 'GamHubBackups'),
  [string]$Image = 'public.ecr.aws/supabase/postgres:17.6.1.095'
)
$ErrorActionPreference = 'Stop'
$name = 'gamhub-restore-test-' + [Guid]::NewGuid().ToString('N').Substring(0, 8)
$files = @('roles.sql', 'schema.sql', 'data.sql', 'auth_storage_schema.reference.sql')

function Stop-Test([string]$message) {
  Write-Host ''
  Write-Host "STOPPED: $message" -ForegroundColor Red
  Write-Host 'The live website, its database and the backup were not touched.'
  exit 1
}
function Test-Complete([string]$folder) {
  foreach ($f in ($files + 'checksums.txt')) {
    $p = Join-Path $folder $f
    if (-not (Test-Path -LiteralPath $p) -or (Get-Item -LiteralPath $p).Length -eq 0) { return $false }
  }
  return $true
}

if (-not $Backup) {
  if (-not (Test-Path -LiteralPath $BackupRoot)) { Stop-Test "There is no folder $BackupRoot" }
  $newest = Get-ChildItem -LiteralPath $BackupRoot -Directory | Sort-Object Name -Descending | Where-Object { Test-Complete $_.FullName } | Select-Object -First 1
  if (-not $newest) { Stop-Test "There is no complete backup in $BackupRoot. Run backup.ps1 first." }
  $Backup = $newest.FullName
}
if (-not (Test-Path -LiteralPath $Backup)) { Stop-Test "There is no folder $Backup" }
$Backup = (Resolve-Path -LiteralPath $Backup).Path
if (-not (Test-Complete $Backup)) { Stop-Test "The backup in $Backup is not complete. Choose another one." }

Write-Host "Backup: $Backup"
foreach ($entry in Get-Content -LiteralPath (Join-Path $Backup 'checksums.txt')) {
  $parts = $entry -split '\s+', 2
  if ($parts.Count -ne 2) { continue }
  $p = Join-Path $Backup $parts[1]
  if (-not (Test-Path -LiteralPath $p) -or (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash -ne $parts[0]) {
    Stop-Test "$($parts[1]) is missing or differs from when it was saved."
  }
}
Write-Host '  ok       every file is exactly as it was saved'

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { Stop-Test 'Docker Desktop is not installed.' }
$ErrorActionPreference = 'Continue'
& docker info *> $null; $dockerOk = ($LASTEXITCODE -eq 0)
& docker image inspect $Image *> $null; $imageOk = ($LASTEXITCODE -eq 0)
if (-not $dockerOk) { Stop-Test 'Docker Desktop is not running. Start it, wait for "Engine running", then try again.' }
if (-not $imageOk) {
  Write-Host 'Downloading the database program (once; about 400 MB) ...'
  & docker pull $Image
  if ($LASTEXITCODE -ne 0) { Stop-Test 'The database program could not be downloaded.' }
}

$ok = $false; $gone = $false
try {
  Write-Host 'Starting a temporary database on this computer, without any network ...'
  # The password only satisfies the program: nothing outside the container can reach this database.
  & docker run -d --rm --name $name --network none --tmpfs /var/lib/postgresql/data:size=1g `
    -e "POSTGRES_PASSWORD=$([Guid]::NewGuid().ToString('N'))" -v "${Backup}:/backup:ro" -v "${PSScriptRoot}:/sql:ro" $Image *> $null
  if ($LASTEXITCODE -ne 0) { Write-Host 'The temporary database could not be started.' -ForegroundColor Red }
  else {
    $ready = $false
    foreach ($i in 1..60) {
      # The program starts twice while it sets itself up; only the second time does it answer on a network address.
      & docker exec $name pg_isready -q -h 127.0.0.1 *> $null
      if ($LASTEXITCODE -eq 0) { $ready = $true; break }
      Start-Sleep -Seconds 1
    }
    if (-not $ready) { Write-Host 'The temporary database did not become ready.' -ForegroundColor Red }
    else {
      & docker exec $name bash /sql/restore-test.sh | ForEach-Object {
        if ($_ -eq 'RESTORE-OK') { $ok = $true }
        elseif ($_ -match '^\s*PROBLEM') { Write-Host $_ -ForegroundColor Red }
        else { Write-Host $_ }
      }
    }
  }
} finally {
  # Started with --rm, so closing it also removes it. Its data was in memory only.
  & docker stop -t 3 $name *> $null
  foreach ($i in 1..15) {
    if (-not (& docker ps -a --filter "name=$name" --format '{{.Names}}')) { $gone = $true; break }
    Start-Sleep -Seconds 1
  }
}
Write-Host ''
if ($gone) { Write-Host 'The temporary database and its copy of the data are gone.' }
else { Write-Host "The temporary database could not be closed. In Docker Desktop, open Containers and delete $name." -ForegroundColor Red }
if (-not $ok) { Stop-Test 'The practice restore found a problem; it is described above.' }
Write-Host 'Done. This backup can be turned back into a working database.' -ForegroundColor Green
Write-Host 'Uploaded files (such as CVs and pictures), email designs, keys and sign-in settings are not part of a backup.'
exit 0
