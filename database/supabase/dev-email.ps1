<#
  GamHub Jobs: install the email program ("scheduled" Edge Function) in the DEVELOPMENT Supabase project and send
  the emails that are waiting there.

  What it does:
    1. Signs in to Supabase in your browser (supabase login). It signs out again at the end.
    2. Checks that BREVO_API_KEY, MAIL_FROM and MAIL_ONLY_TO are in the project's secrets (names only; values stay hidden).
    3. Sets CRON_SECRET (a new random text, never shown), SITE_URL and ALLOWED_ORIGINS for the practice site.
    4. Uploads supabase/functions/scheduled and calls it once.
  It refuses the live project. Only addresses in MAIL_ONLY_TO can get an email. Safe to run again.

  Run from the repository folder:
    powershell -ExecutionPolicy Bypass -File database\supabase\dev-email.ps1
#>
param(
  [string]$LiveRef = 'whrlhlssojgpbcwregmf',
  [string]$DevEnvFile,
  [string]$Site = 'http://localhost:5173',
  [string]$FunctionsUrl   # only for this script's own test
)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path.TrimEnd('\')
if (-not $DevEnvFile) { $DevEnvFile = Join-Path $repo 'supabase\dev.env' }
$envFile = $null; $signedIn = $false

function Clear-Access {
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
trap { Stop-Email "Unexpected error: $_" }

$devUrl = $null
if (-not (Test-Path -LiteralPath $DevEnvFile)) { Stop-Email "There is no $DevEnvFile yet. See DEVELOPMENT.md." }
foreach ($line in Get-Content -LiteralPath $DevEnvFile) {
  if ($line -match '^\s*GHJ_DEV_SUPABASE_URL\s*=\s*"?([^"#\s]+)') { $devUrl = $Matches[1] }
}
if (-not $devUrl -or $devUrl -notmatch '^https://([a-z0-9]{20})\.supabase\.co/?$') {
  Stop-Email 'GHJ_DEV_SUPABASE_URL in supabase/dev.env is not a Supabase project address.'
}
$ref = $Matches[1]
if ($ref -eq $LiveRef) { Stop-Email 'supabase/dev.env names the LIVE project. This script is only for the development project.' }
if (-not $FunctionsUrl) { $FunctionsUrl = "https://$ref.supabase.co/functions/v1" }
if (-not (Get-Command supabase -ErrorAction SilentlyContinue)) { Stop-Email 'The Supabase tool is not installed.' }

Write-Host "Development project: $ref   (the live project is $LiveRef and is never touched)"
Write-Host ''
Write-Host 'Your browser opens to sign in to Supabase. If it shows a code, type that code here. Never send the code to anyone.'
$ErrorActionPreference = 'Continue'
& supabase login
if ($LASTEXITCODE -ne 0) { Stop-Email 'Signing in did not work. Nothing was changed.' }
$signedIn = $true

$names = @(& supabase secrets list --project-ref $ref 2>$null | ForEach-Object { "$_" })
if ($LASTEXITCODE -ne 0) { Stop-Email 'Could not read the list of secret names. Is this the Supabase account that owns GamHub Dev?' }
foreach ($need in 'BREVO_API_KEY', 'MAIL_FROM', 'MAIL_ONLY_TO') {
  if (-not ($names | Where-Object { $_ -match "(^|\W)$need(\W|$)" })) {
    Stop-Email "The secret $need is missing in GamHub Dev. Add it under Edge Functions > Secrets, then run this again."
  }
}
Write-Host '  ok      the three email secrets are there'

$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($bytes); $rng.Dispose()
$cron = -join ($bytes | ForEach-Object { $_.ToString('x2') })
$envFile = [System.IO.Path]::GetTempFileName()
[System.IO.File]::WriteAllText($envFile, "CRON_SECRET=$cron`nSITE_URL=$Site`nALLOWED_ORIGINS=$Site`n")
& supabase secrets set --env-file $envFile --project-ref $ref *> $null
$set = $LASTEXITCODE
Remove-Item -LiteralPath $envFile -Force; $envFile = $null
if ($set -ne 0) { Stop-Email 'Could not save the practice site settings.' }
Write-Host '  ok      practice site settings saved'

Write-Host 'Uploading the email program ...'
& supabase functions deploy scheduled --no-verify-jwt --use-api --project-ref $ref --workdir $repo
if ($LASTEXITCODE -ne 0) { Stop-Email 'The upload did not work; the message is above.' }

# New secrets can take a few seconds to reach the program.
$answer = $null; $problem = ''
foreach ($try in 1..10) {
  try {
    $answer = Invoke-RestMethod -Method Post -Uri "$FunctionsUrl/scheduled" -Headers @{ 'x-cron-secret' = $cron } -TimeoutSec 60 -ErrorAction Stop
    break
  } catch { $problem = $_.Exception.Message; Start-Sleep -Seconds 3 }
}
Remove-Variable cron
if ($null -eq $answer) { Stop-Email "The email program was uploaded but did not answer: $problem" }
if ($answer.emails.skipped) { Stop-Email "The email program says: $($answer.emails.skipped)" }
Clear-Access
Write-Host ''
Write-Host "Emails sent: $($answer.emails.sent)   not sent: $($answer.emails.failed)" -ForegroundColor Green
Write-Host '"Not sent" includes the made-up people: their addresses are never emailed.'
