<#
CTA release candidate: preflight, read-only AMO version check, and AMO UNLISTED signing
(WP-8, docs/PLAN-WP8-RC-1.1.0.md section 4). Windows PowerShell 5.1 and PowerShell 7.

  -Mode Preflight  (default) local checks only: no credentials, nothing sent to AMO
  -Mode CheckAmo   preflight, then the read-only AMO version check (asks for the credentials)
  -Mode Sign       preflight, AMO check, typed confirmation, then web-ext sign --channel unlisted

-Channel accepts only "unlisted"; there is no listed path in this script. Credentials are read
with Read-Host -AsSecureString (no echo, not in the command history), live only in this
process's environment, and are removed in a finally block, also on failure. Any failed or
inconclusive check stops before the next step. Verifying the signed XPI is a separate step
(npm run verify:signed, PLAN section 5).

  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\sign-candidate.ps1 -Version 1.0.90 -Channel unlisted -ExpectedSumsSha256 <hash> -Mode Preflight
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version,
  [Parameter(Mandatory = $true)][ValidateSet('unlisted')][string]$Channel,
  # SHA-256 of dist\signing\<version>\SHA256SUMS (the file list), as recorded in the RC evidence
  [Parameter(Mandatory = $true)][ValidatePattern('^[0-9a-fA-F]{64}$')][string]$ExpectedSumsSha256,
  [ValidateSet('Preflight', 'CheckAmo', 'Sign')][string]$Mode = 'Preflight',
  [string]$WorkTree = ''  # default: the checkout that holds this script (set below; $PSScriptRoot is empty here in PS 5.1)
)
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
if (-not $WorkTree) { $WorkTree = Split-Path -Parent $PSScriptRoot }
$ExtId = '{f587432b-b553-483e-b08d-4feac6378113}'
$Tools = Split-Path -Parent $PSScriptRoot  # node scripts and web-ext come from this checkout
$Reserved = [version]'1.1.0'  # the final release number (D-3); never signed as a candidate

function Stop-Signing([string]$Message) { throw "STOP: $Message" }
function Write-Ok([string]$Message) { Write-Host "OK    $Message" }

function Invoke-Preflight {
  if ([version]$Version -le [version]'1.0.0' -or [version]$Version -ge $Reserved) {
    Stop-Signing "$Version is not a test candidate: it must be above 1.0.0 and below $Reserved" }
  Set-Location -LiteralPath $WorkTree
  $base = Join-Path $WorkTree "dist\signing\$Version"
  $src = Join-Path $base 'source'
  if (-not (Test-Path -LiteralPath (Join-Path $src 'manifest.json'))) { Stop-Signing "no prepared source in $src" }
  if (Test-Path -LiteralPath (Join-Path $base 'signed')) { Stop-Signing "$base\signed exists: $Version was already signed or attempted" }

  $sums = Join-Path $base 'SHA256SUMS'
  if ((Get-FileHash -LiteralPath $sums -Algorithm SHA256).Hash -ne $ExpectedSumsSha256.ToUpperInvariant()) {
    Stop-Signing 'SHA256SUMS is not the recorded candidate file list' }
  Write-Ok 'SHA256SUMS hash equals the recorded value'
  $expected = @{}
  foreach ($line in Get-Content -LiteralPath $sums) {
    if ($line -match '^([0-9a-f]{64})  (.+)$') { $expected[$Matches[2]] = $Matches[1] } else { Stop-Signing "malformed SHA256SUMS line: $line" } }
  $files = @(Get-ChildItem -LiteralPath $src -Recurse -File)
  if ($files.Count -ne $expected.Count) { Stop-Signing "source has $($files.Count) files, SHA256SUMS lists $($expected.Count)" }
  foreach ($f in $files) {
    $rel = $f.FullName.Substring($src.Length + 1).Replace('\', '/')
    if (-not $expected.ContainsKey($rel) -or $expected[$rel] -ne (Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash.ToLowerInvariant()) {
      Stop-Signing "file differs from SHA256SUMS: $rel" } }
  Write-Ok "$($files.Count) source files match SHA256SUMS"

  $info = Get-Content -Raw -LiteralPath (Join-Path $base 'release-source.json') | ConvertFrom-Json
  if ($info.version -ne $Version -or $info.channel -ne 'unlisted' -or $null -ne $info.updateUrl -or $info.srcHasUncommittedChanges) {
    Stop-Signing "release-source.json does not describe an unlisted $Version candidate" }
  $m = Get-Content -Raw -LiteralPath (Join-Path $src 'manifest.json') | ConvertFrom-Json
  $g = $m.browser_specific_settings.gecko
  if ($m.version -ne $Version -or $g.id -ne $ExtId -or @($g.PSObject.Properties.Name) -contains 'update_url') {
    Stop-Signing 'manifest: wrong version or ID, or an update_url' }
  Write-Ok "manifest $Version, ID $ExtId, no update_url"

  & git fetch -q origin
  if ($LASTEXITCODE -ne 0) { Stop-Signing 'git fetch origin failed' }
  $mainTree = (& git rev-parse origin/main:src | Out-String).Trim()
  if ($LASTEXITCODE -ne 0 -or $info.sourceTree -ne $mainTree) { Stop-Signing "candidate src tree $($info.sourceTree) is not origin/main:src ($mainTree)" }
  Write-Ok "src tree $mainTree = origin/main"

  & node (Join-Path $Tools 'scripts/check-release.mjs') $src | Out-Null
  if ($LASTEXITCODE -ne 0) { Stop-Signing 'check-release failed' }
  Write-Ok 'check-release'
  return $src
}

function Read-Secret([string]$Prompt) {
  $secure = Read-Host -Prompt $Prompt -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

$exitCode = 1
try {
  $src = Invoke-Preflight
  if ($Mode -eq 'Preflight') {
    Write-Host "PREFLIGHT PASSED for $Version. Nothing was sent to AMO."
    $exitCode = 0
  } else {
    try {
      $env:WEB_EXT_API_KEY = Read-Secret 'AMO JWT issuer'
      $env:WEB_EXT_API_SECRET = Read-Secret 'AMO JWT secret'
      if (-not $env:WEB_EXT_API_KEY -or -not $env:WEB_EXT_API_SECRET) { Stop-Signing 'empty credentials' }
      & node (Join-Path $Tools 'scripts/amo-versions.mjs') $Version
      if ($LASTEXITCODE -ne 0) { Stop-Signing "AMO version check did not pass (exit $LASTEXITCODE; 1 = version used, 2 = inconclusive)" }
      if ($Mode -eq 'CheckAmo') {
        Write-Host "AMO CHECK PASSED for $Version. Nothing was signed."
        $exitCode = 0
      } else {
        $phrase = "SIGN $Version UNLISTED"
        if ((Read-Host "Type '$phrase' to upload $Version to AMO for unlisted signing") -cne $phrase) { Stop-Signing 'not confirmed' }
        & node (Join-Path $Tools 'node_modules/web-ext/bin/web-ext.js') sign --channel unlisted --source-dir $src --artifacts-dir (Join-Path (Split-Path -Parent $src) 'signed')
        if ($LASTEXITCODE -ne 0) { Stop-Signing "web-ext sign failed (exit $LASTEXITCODE)" }
        Write-Host "SIGNED $Version (unlisted). Next, separately: npm run verify:signed (PLAN section 5)."
        $exitCode = 0
      }
    } finally {
      Remove-Item Env:WEB_EXT_API_KEY, Env:WEB_EXT_API_SECRET -ErrorAction SilentlyContinue
      Write-Host "credentials removed from the environment: $(-not (Test-Path Env:WEB_EXT_API_KEY) -and -not (Test-Path Env:WEB_EXT_API_SECRET))"
    }
  }
} catch {
  Write-Host $_.Exception.Message -ForegroundColor Red
  $exitCode = 1
}
exit $exitCode
