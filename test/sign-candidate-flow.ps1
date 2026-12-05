# Control-flow test for scripts/sign-candidate.ps1 (Windows PowerShell 5.1 and 7). Never signs.
# Read-Host is replaced by scripted answers; in cases B-H `node` is replaced, so amo-versions and
# web-ext are simulated (no request to AMO). Case A sends one read-only request with synthetic,
# invalid credentials and expects AMO to refuse it. Synthetic credentials only.
# Run against a THROWAWAY copy of the prepared candidate (a git worktree of origin/main with
# dist\signing\<version> copied in), never the real candidate worktree:
#   powershell -NoProfile -ExecutionPolicy Bypass -File test\sign-candidate-flow.ps1 -WorkTree C:\Workspace\_cta-tamper -ExpectedSumsSha256 <hash>
param([Parameter(Mandatory = $true)][string]$WorkTree, [Parameter(Mandatory = $true)][string]$ExpectedSumsSha256, [string]$Version = '1.0.90')
$ErrorActionPreference = 'Stop'
$Script = Join-Path $PSScriptRoot '..\scripts\sign-candidate.ps1'
$V = [regex]::Escape($Version)
$Common = @{ Version = $Version; Channel = 'unlisted'; ExpectedSumsSha256 = $ExpectedSumsSha256; WorkTree = $WorkTree }
$RealNode = (Get-Command node -CommandType Application | Select-Object -First 1).Source
$global:Answers = $null; $global:Calls = $null; $global:Amo = 0; $global:WebExt = 0

function global:Read-Host { param([string]$Prompt, [switch]$AsSecureString)
  $a = $global:Answers.Dequeue()
  if ($AsSecureString) { $s = New-Object Security.SecureString; foreach ($c in $a.ToCharArray()) { $s.AppendChar($c) }; return $s }
  return $a }

function Enable-NodeMock { function global:node {
  $line = $args -join ' '
  if ($line -match 'amo-versions') { $global:Calls.Add("amo-versions key=$([bool]$env:WEB_EXT_API_KEY)"); $global:LASTEXITCODE = $global:Amo; return }
  if ($line -match 'web-ext') { $global:Calls.Add("web-ext $line"); $global:LASTEXITCODE = $global:WebExt; return }
  & $RealNode @args } }
function Disable-NodeMock { Remove-Item Function:\node -ErrorAction SilentlyContinue }

$results = @()
function Test-Case([string]$Name, [string]$Mode, [string[]]$Answers, [int]$ExpectExit, [scriptblock]$Check) {
  $global:Answers = New-Object Collections.Queue; $Answers | ForEach-Object { $global:Answers.Enqueue($_) }
  $global:Calls = New-Object Collections.Generic.List[string]
  $out = & $Script @Common -Mode $Mode *>&1 | Out-String
  $code = $LASTEXITCODE
  $envClean = -not (Test-Path Env:WEB_EXT_API_KEY) -and -not (Test-Path Env:WEB_EXT_API_SECRET)
  $ok = ($code -eq $ExpectExit) -and $envClean -and (& $Check $out)
  $script:results += [pscustomobject]@{ Case = $Name; Pass = $ok; Exit = $code; EnvCleared = $envClean; Calls = ($global:Calls -join ' | ') }
  if (-not $ok -or $Name -like "A *") { Write-Host "---- $Name output:`n$out" }
}
$cred = @('user:00000:000', 'synthetic-not-a-secret')

# A: real AMO request with synthetic credentials -> refused -> inconclusive -> STOP (no mock)
Disable-NodeMock
Test-Case 'A CheckAmo, AMO refuses credentials (real request)' 'CheckAmo' $cred 1 { param($o) $o -match 'inconclusive' -and $o -match 'STOP: AMO version check did not pass' }

Enable-NodeMock
$global:Amo = 1
Test-Case 'B Sign, version already used -> stop before web-ext' 'Sign' ($cred + "SIGN $Version UNLISTED") 1 { param($o) $o -match 'exit 1' -and -not ($global:Calls -match 'web-ext') }
$global:Amo = 2
Test-Case 'C Sign, AMO inconclusive -> stop before web-ext' 'Sign' ($cred + "SIGN $Version UNLISTED") 1 { param($o) $o -match 'exit 2' -and -not ($global:Calls -match 'web-ext') }
$global:Amo = 0
Test-Case 'D Sign, empty secret -> stop before AMO' 'Sign' @('user:00000:000', '') 1 { param($o) $o -match 'empty credentials' -and $global:Calls.Count -eq 0 }
Test-Case 'E Sign, wrong confirmation -> stop before web-ext' 'Sign' ($cred + "sign $Version unlisted") 1 { param($o) $o -match 'not confirmed' -and -not ($global:Calls -match 'web-ext') }
Test-Case 'F CheckAmo passes -> no web-ext' 'CheckAmo' $cred 0 { param($o) $o -match 'AMO CHECK PASSED' -and -not ($global:Calls -match 'web-ext') }
$global:WebExt = 1
Test-Case 'G Sign confirmed, web-ext fails -> STOP' 'Sign' ($cred + "SIGN $Version UNLISTED") 1 { param($o) $o -match 'web-ext sign failed' }
$global:WebExt = 0
Test-Case 'H Sign confirmed (web-ext simulated): exact unlisted arguments' 'Sign' ($cred + "SIGN $Version UNLISTED") 0 { param($o)
  $w = @($global:Calls | Where-Object { $_ -like 'web-ext*' })
  $w.Count -eq 1 -and $w[0] -match " sign --channel unlisted --source-dir \S+\\dist\\signing\\$V\\source --artifacts-dir \S+\\dist\\signing\\$V\\signed$" -and $w[0] -notmatch '--channel listed' -and $o -match "SIGNED $V" }
Disable-NodeMock

$results | Format-Table -AutoSize -Wrap | Out-String -Width 220
"PowerShell $($PSVersionTable.PSVersion); passed $(@($results | Where-Object Pass).Count)/$($results.Count)"
if (@($results | Where-Object { -not $_.Pass }).Count) { exit 1 }
