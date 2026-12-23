<#
  GamHub Jobs: install the ModemPay payment programs in the DEVELOPMENT project, with ModemPay's TEST keys only.
  There is no switch for the live project: this script refuses it, and refuses a live key (sk_live_).

  What it does:
    1. Reads the development project's address from supabase\dev.env.
    2. Asks for the ModemPay test key and, if you have one, the test webhook's signing secret. Both stay hidden and are not stored
       on this computer (a temporary file is deleted straight after use).
    3. Asks ModemPay whether it accepts the key. No payment is made.
    4. Signs in to Supabase in your browser. It signs out again at the end.
    5. Saves the secrets with PAYMENTS_MODE=test, uploads "payments" and "payments-webhook", and checks that both refuse strangers.
  It does not turn the "online_payments" switch on. Safe to run again.

  Run from the repository folder:
    powershell -ExecutionPolicy Bypass -File database\supabase\payments-setup.ps1
#>
param(
  [string]$LiveRef = 'whrlhlssojgpbcwregmf',
  [string]$DevEnvFile
)
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path.TrimEnd('\')
if (-not $DevEnvFile) { $DevEnvFile = Join-Path $repo 'supabase\dev.env' }
$script:envFile = $null; $script:signedIn = $false

function Clear-Access {
  $ErrorActionPreference = 'Continue'
  if ($script:envFile -and (Test-Path -LiteralPath $script:envFile)) { Remove-Item -LiteralPath $script:envFile -Force }
  $script:envFile = $null
  if ($script:signedIn) {
    $script:signedIn = $false
    & supabase logout --yes *> $null
    if ($LASTEXITCODE -eq 0) { Write-Host 'Signed out of the Supabase tool again.' }
    else { Write-Host 'Could not sign out. Please run: supabase logout' -ForegroundColor Yellow }
  }
}
function Stop-Payments([string]$message) {
  Write-Host ''; Write-Host "STOPPED: $message" -ForegroundColor Red
  Clear-Access; exit 1
}
function Read-Hidden([string]$question) {
  $secure = Read-Host $question -AsSecureString
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { return "$([Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr))".Trim() } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}
function Get-Status([string]$method, [string]$url, [hashtable]$headers, [string]$body) {
  # The HTTP status number, or 0 when there was no answer.
  $ask = @{ Uri = $url; Method = $method; Headers = $headers; UseBasicParsing = $true; TimeoutSec = 20 }
  if ($method -eq 'POST') { $ask.Body = $body; $ask.ContentType = 'application/json' }
  try { return [int](Invoke-WebRequest @ask).StatusCode }
  catch { if ($_.Exception.Response) { return [int]$_.Exception.Response.StatusCode } else { return 0 } }
}
trap { Stop-Payments "Unexpected error: $($_.Exception.Message)" }

# 1. Which project: only the development one.
if (-not (Test-Path -LiteralPath $DevEnvFile)) { Stop-Payments "There is no $DevEnvFile yet. See DEVELOPMENT.md." }
$devUrl = $null
foreach ($line in Get-Content -LiteralPath $DevEnvFile) {
  if ($line -match '^\s*GHJ_DEV_SUPABASE_URL\s*=\s*"?([^"#\s]+)') { $devUrl = $Matches[1] }
}
if (-not $devUrl -or $devUrl -notmatch '^https://([a-z0-9]{20})\.supabase\.co/?$') { Stop-Payments 'GHJ_DEV_SUPABASE_URL in supabase/dev.env is not a Supabase project address.' }
$ref = $Matches[1]
if ($ref -eq $LiveRef) { Stop-Payments 'supabase/dev.env names the LIVE project. Nothing was sent.' }
if (-not (Get-Command supabase -ErrorAction SilentlyContinue)) { Stop-Payments 'The Supabase tool is not installed.' }
$functions = "https://$ref.supabase.co/functions/v1"
Write-Host "Project: GamHub Dev ($ref). The live project is never touched." -ForegroundColor Cyan

# 2. The keys, hidden.
$key = Read-Hidden 'ModemPay TEST secret key, starts with sk_test_ (nothing shows as you paste)'
if ($key -match '^sk_live_') { $key = $null; Stop-Payments 'That is a LIVE key: it moves real money. Turn on Test mode in ModemPay and copy the test key. Nothing was sent.' }
if ($key -notmatch '^sk_test_[A-Za-z0-9_-]{8,}$') { $key = $null; Stop-Payments 'That is not a ModemPay test key. It starts with sk_test_. Nothing was sent.' }
$hook = Read-Hidden 'Webhook signing secret, starts with wh (press Enter to go on without one)'
if ($hook -and $hook -notmatch '^wh[A-Za-z0-9_+/=.-]{8,}$') { $key = $null; $hook = $null; Stop-Payments 'That is not a webhook signing secret. It starts with wh. Nothing was sent.' }

# 3. Does ModemPay accept the key? Asks about a payment that does not exist.
$s = Get-Status 'GET' 'https://api.modempay.com/v1/payments/verify?intent_secret=ghj-setup-check' @{ Authorization = "Bearer $key" }
if ($s -eq 401) { Stop-Payments 'ModemPay does not accept that key. Copy it again, or create a new test key.' }
if ($s -eq 403) { Stop-Payments 'ModemPay says that key may not look at payments. Create a test key with the "Accept payments" preset.' }
if ($s -eq 0 -or $s -ge 500) { Stop-Payments 'ModemPay did not answer. Check the internet connection and try again in a few minutes.' }
Write-Host '  ok      ModemPay answered and did not refuse the key'

# 4. Sign in, save the secrets, upload.
Write-Host 'Your browser opens to sign in to Supabase. If it shows a code, type that code here. Never send the code to anyone.'
$ErrorActionPreference = 'Continue'   # the Supabase tool writes ordinary messages where errors go
& supabase login
if ($LASTEXITCODE -ne 0) { Stop-Payments 'Signing in did not work. Nothing was changed.' }
$script:signedIn = $true

$lines = "MODEMPAY_SECRET_KEY=$key`nPAYMENTS_MODE=test`nSITE_URL=http://localhost:5173`nALLOWED_ORIGINS=http://localhost:5173`n"
if ($hook) { $lines += "MODEMPAY_WEBHOOK_SECRET=$hook`n" }
$script:envFile = [System.IO.Path]::GetTempFileName()
[System.IO.File]::WriteAllText($script:envFile, $lines)
$lines = $null; $key = $null
& supabase secrets set --env-file $script:envFile --project-ref $ref *> $null
$set = $LASTEXITCODE
Remove-Item -LiteralPath $script:envFile -Force; $script:envFile = $null
if ($set -ne 0) { Stop-Payments 'Could not save the secrets. Is this the Supabase account that owns GamHub Dev?' }
Write-Host '  ok      secrets saved in GamHub Dev, in test mode'

Write-Host 'Uploading the payment programs ...'
& supabase functions deploy payments --use-api --project-ref $ref --workdir $repo
if ($LASTEXITCODE -ne 0) { Stop-Payments 'The upload of "payments" did not work; the message is above.' }
# ModemPay has no Supabase sign-in: this program checks ModemPay's signature itself.
& supabase functions deploy payments-webhook --no-verify-jwt --use-api --project-ref $ref --workdir $repo
if ($LASTEXITCODE -ne 0) { Stop-Payments 'The upload of "payments-webhook" did not work; the message is above.' }

# 5. Both must be there and refuse strangers. New secrets can take a few seconds to arrive.
function Wait-Status([string]$url, [hashtable]$headers, [string]$body, [int]$want) {
  foreach ($try in 1..8) {
    $got = Get-Status 'POST' $url $headers $body
    if ($got -eq $want) { return $got }
    Start-Sleep -Seconds 3
  }
  return $got
}
$s = Wait-Status "$functions/payments" @{} '{"action":"checkout"}' 401
if ($s -ne 401) { Stop-Payments "The payments program should refuse a visitor who is not signed in (401), but answered $s." }
Write-Host '  ok      payments refuses visitors who are not signed in'
$note = '{"event":"setup.check","payload":{}}'
if ($hook) {
  $s = Wait-Status "$functions/payments-webhook" @{ 'x-modem-signature' = ('0' * 128) } $note 400
  if ($s -ne 400) { Stop-Payments "The webhook should refuse a false signature (400), but answered $s." }
  Write-Host '  ok      the webhook refuses a false signature'
  $mac = New-Object System.Security.Cryptography.HMACSHA512 (, [Text.Encoding]::UTF8.GetBytes($hook))
  $sign = -join ($mac.ComputeHash([Text.Encoding]::UTF8.GetBytes($note)) | ForEach-Object { $_.ToString('x2') }); $mac.Dispose(); $hook = $null
  $s = Wait-Status "$functions/payments-webhook" @{ 'x-modem-signature' = $sign } $note 200
  if ($s -ne 200) { Stop-Payments "The webhook should accept a message signed with your secret (200), but answered $s." }
  Write-Host '  ok      the webhook accepts a message signed with your secret'
} else {
  Write-Host '  note    no webhook secret given. Payments are still checked when the payer returns to the site.' -ForegroundColor Yellow
}
Clear-Access
Write-Host ''
Write-Host 'Done. GamHub Dev is ready for a ModemPay TEST payment. No real money can be used there.' -ForegroundColor Green
Write-Host 'Next: on the practice site, open /admin > Switches and prices and turn on online payment.'
exit 0
