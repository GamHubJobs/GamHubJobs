<#
  GamHub Jobs: install the ModemPay payment programs.
  Without -Live it works on the DEVELOPMENT project and takes only a TEST key (sk_test_). With -Live it works on the live project and
  takes only a LIVE key (sk_live_), after you type PAYMENTS LIVE. Each refuses the other's key.

  What it does:
    1. Reads the development project's address from supabase\dev.env.
    2. Asks for the ModemPay key. It stays hidden and is not stored on this computer (a temporary file is deleted straight after use).
       It must be the NEWEST key in that mode: ModemPay signs its messages with the newest one. No webhook is needed in ModemPay.
    3. Asks ModemPay whether it accepts the key. No payment is made.
    4. Signs in to Supabase in your browser. It signs out again at the end.
    5. Saves the secrets (in development with PAYMENTS_MODE=test, which must not exist in the live project), uploads "payments",
       "payments-webhook" and "scheduled" (the email program, which shares code with them), and checks that they refuse strangers.
  It does not turn the "online_payments" switch on. Safe to run again.

  Run from the repository folder:
    powershell -ExecutionPolicy Bypass -File database\supabase\payments-setup.ps1
    powershell -ExecutionPolicy Bypass -File database\supabase\payments-setup.ps1 -Live
  To upload newer programs and keep the key that is already there, add -CodeOnly (it asks for no key).
#>
param(
  [switch]$Live,
  [switch]$CodeOnly,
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

# 1. Which project.
if (-not (Test-Path -LiteralPath $DevEnvFile)) { Stop-Payments "There is no $DevEnvFile yet. See DEVELOPMENT.md." }
$devUrl = $null
foreach ($line in Get-Content -LiteralPath $DevEnvFile) {
  if ($line -match '^\s*GHJ_DEV_SUPABASE_URL\s*=\s*"?([^"#\s]+)') { $devUrl = $Matches[1] }
}
if (-not $devUrl -or $devUrl -notmatch '^https://([a-z0-9]{20})\.supabase\.co/?$') { Stop-Payments 'GHJ_DEV_SUPABASE_URL in supabase/dev.env is not a Supabase project address.' }
$ref = $Matches[1]
if ($ref -eq $LiveRef) { Stop-Payments 'supabase/dev.env names the LIVE project. Nothing was sent.' }
if (-not (Get-Command supabase -ErrorAction SilentlyContinue)) { Stop-Payments 'The Supabase tool is not installed.' }
$name = 'GamHub Dev'; $mode = 'TEST'; $prefix = 'sk_test_'; $wrong = 'sk_live_'; $site = 'http://localhost:5173'; $origins = $site
if ($Live) { $ref = $LiveRef; $name = 'LIVE GamHub Jobs'; $mode = 'LIVE'; $prefix = 'sk_live_'; $wrong = 'sk_test_'; $site = 'https://www.gamhubjobs.com'; $origins = 'https://www.gamhubjobs.com,https://gamhubjobs.com' }
$functions = "https://$ref.supabase.co/functions/v1"
if ($Live) { Write-Host "Project: LIVE GamHub Jobs ($ref). $(if ($CodeOnly) { 'Programs only, no key.' } else { 'The key you give here takes real money.' })" -ForegroundColor Yellow }
else { Write-Host "Project: GamHub Dev ($ref). The live project is never touched." -ForegroundColor Cyan }

if (-not $CodeOnly) {
# 2. The key, hidden.
$key = Read-Hidden "ModemPay $mode secret key, starts with $prefix (nothing readable shows as you paste)"
if ($key.StartsWith($wrong)) { $key = $null; Stop-Payments "That key starts with $wrong, but $name takes only a $mode key. Switch Test mode in ModemPay and copy the other key. Nothing was sent." }
if ($key -notmatch "^$prefix[A-Za-z0-9_-]{8,}`$") { $key = $null; Stop-Payments "That is not a ModemPay $mode key. It starts with $prefix. Nothing was sent." }

# 3. Does ModemPay accept the key? Asks about a payment that does not exist.
$s = Get-Status 'GET' 'https://api.modempay.com/v1/payments/verify?intent_secret=ghj-setup-check' @{ Authorization = "Bearer $key" }
if ($s -eq 401) { Stop-Payments 'ModemPay does not accept that key. Copy it again, or create a new one.' }
if ($s -eq 403) { Stop-Payments 'ModemPay says that key may not look at payments. Create a key with the "Accept payments" preset.' }
if ($s -eq 0 -or $s -ge 500) { Stop-Payments 'ModemPay did not answer. Check the internet connection and try again in a few minutes.' }
Write-Host '  ok      ModemPay answered and did not refuse the key'
}

# 4. Sign in, save the secrets, upload.
Write-Host 'Your browser opens to sign in to Supabase. If it shows a code, type that code here. Never send the code to anyone.'
$ErrorActionPreference = 'Continue'   # the Supabase tool writes ordinary messages where errors go
& supabase login
if ($LASTEXITCODE -ne 0) { Stop-Payments 'Signing in did not work. Nothing was changed.' }
$script:signedIn = $true

if ($Live -or $CodeOnly) {
  $names = @(& supabase secrets list --project-ref $ref 2>$null | ForEach-Object { "$_" })
  if ($LASTEXITCODE -ne 0) { Stop-Payments 'Could not read the list of secret names. Is this the right Supabase account? Nothing was changed.' }
  if ($CodeOnly -and -not ($names -match '(^|\W)MODEMPAY_SECRET_KEY(\W|$)')) { Stop-Payments 'There is no ModemPay key in this project yet. Run this without -CodeOnly.' }
  if ($Live -and $names -match '(^|\W)PAYMENTS_MODE(\W|$)') { Stop-Payments 'PAYMENTS_MODE is set in the live project, where it must not be. Remove it under Edge Functions > Secrets, then run this again.' }
}
if ($Live) {
  Write-Host ''
  Write-Host $(if ($CodeOnly) { 'This updates the payment and email programs of gamhubjobs.com. The key and the switches stay as they are.' } else { 'This installs real online payments for gamhubjobs.com. Customers see them only after you turn the switch on.' }) -ForegroundColor Yellow
  if ("$(Read-Host 'Type PAYMENTS LIVE and press Enter to go ahead (anything else stops, nothing changed)')".Trim() -cne 'PAYMENTS LIVE') { Stop-Payments 'You chose to stop. Nothing was changed.' }
}
if (-not $CodeOnly) {
$lines = "MODEMPAY_SECRET_KEY=$key`nSITE_URL=$site`nALLOWED_ORIGINS=$origins`n"
if (-not $Live) { $lines += "PAYMENTS_MODE=test`n" }
$script:envFile = [System.IO.Path]::GetTempFileName()
[System.IO.File]::WriteAllText($script:envFile, $lines)
$lines = $null
# What ModemPay signs its messages with: the SHA-256 of the key, as text.
$sha = [System.Security.Cryptography.SHA256]::Create()
$signKey = -join ($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($key)) | ForEach-Object { $_.ToString('x2') }); $sha.Dispose(); $key = $null
& supabase secrets set --env-file $script:envFile --project-ref $ref *> $null
$set = $LASTEXITCODE
Remove-Item -LiteralPath $script:envFile -Force; $script:envFile = $null
if ($set -ne 0) { Stop-Payments "Could not save the secrets. Is this the Supabase account that owns $name?" }
Write-Host "  ok      secrets saved in $name, $mode mode"
}

Write-Host 'Uploading the payment programs ...'
& supabase functions deploy payments --use-api --project-ref $ref --workdir $repo
if ($LASTEXITCODE -ne 0) { Stop-Payments 'The upload of "payments" did not work; the message is above.' }
# ModemPay has no Supabase sign-in: this program checks ModemPay's signature itself.
& supabase functions deploy payments-webhook --no-verify-jwt --use-api --project-ref $ref --workdir $repo
if ($LASTEXITCODE -ne 0) { Stop-Payments 'The upload of "payments-webhook" did not work; the message is above.' }
# Shares code with the two above, so it is kept at the same version. Its own secrets stay as they are.
& supabase functions deploy scheduled --no-verify-jwt --use-api --project-ref $ref --workdir $repo
if ($LASTEXITCODE -ne 0) { Stop-Payments 'The upload of "scheduled" (emails) did not work; the message is above.' }
# Turns TikTok's short share links into full ones for the Discover page. For signed-in people only; it needs no secret.
& supabase functions deploy tiktok-link --use-api --project-ref $ref --workdir $repo
if ($LASTEXITCODE -ne 0) { Stop-Payments 'The upload of "tiktok-link" did not work; the message is above.' }

# 5. They must be there and refuse strangers. New secrets can take a few seconds to arrive.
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
$s = Wait-Status "$functions/payments-webhook" @{ 'x-modem-signature' = ('0' * 128) } $note 400
if ($s -ne 400) { Stop-Payments "Messages with a false signature should be refused (400), but the answer was $s." }
Write-Host '  ok      messages with a false signature are refused'
if (-not $CodeOnly) {
$mac = New-Object System.Security.Cryptography.HMACSHA512 (, [Text.Encoding]::UTF8.GetBytes($signKey)); $signKey = $null
$sign = -join ($mac.ComputeHash([Text.Encoding]::UTF8.GetBytes($note)) | ForEach-Object { $_.ToString('x2') }); $mac.Dispose()
$s = Wait-Status "$functions/payments-webhook" @{ 'x-modem-signature' = $sign } $note 200
if ($s -ne 200) { Stop-Payments "A message signed with your key should be accepted (200), but the answer was $s." }
Write-Host '  ok      messages signed with your key are accepted'
}
$s = Wait-Status "$functions/scheduled" @{} '{}' 403
if ($s -ne 403) { Stop-Payments "The email program should refuse strangers (403), but the answer was $s." }
Write-Host '  ok      the email program is in place and refuses strangers'
$s = Wait-Status "$functions/tiktok-link" @{} '{}' 401
if ($s -ne 401) { Stop-Payments "The TikTok link program should refuse a visitor who is not signed in (401), but answered $s." }
Write-Host '  ok      the TikTok link program is in place and refuses visitors who are not signed in'
Clear-Access
Write-Host ''
if ($CodeOnly) {
  Write-Host "Done. $name has the newest payment and email programs. The key and the switches were not changed." -ForegroundColor Green
} elseif ($Live) {
  Write-Host 'Done. The live project is ready for real ModemPay payments. Customers do not see them yet.' -ForegroundColor Green
  Write-Host 'The switch is at /admin > Switches and prices > Online payment with ModemPay.'
} else {
  Write-Host 'Done. GamHub Dev is ready for a ModemPay TEST payment. No real money can be used there.' -ForegroundColor Green
}
exit 0
