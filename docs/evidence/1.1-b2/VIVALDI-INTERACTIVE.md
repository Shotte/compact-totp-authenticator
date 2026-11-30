# 1.1-B2 – Vivaldi in a dedicated interactive test session (prepared, not run)

Owner decision of 2026-11-30:
- The interactive Vivaldi run is **postponed until after the Android UI review**.
- The preferred later route is **B: a temporary RDP right for the test account, set by the owner**.
- Until then the RDP configuration and user sessions stay unchanged.

Status: **procedure prepared. Nothing has been changed:** no RDP permission, no
session, no service. It follows from VIVALDI-VM.md: Vivaldi 8.3.4191.47 is installed
standalone in `C:\CTA\browsers\vivaldi`, but its web-based UI renders no tabs in session 0.
The functional checks therefore need an interactive desktop of the dedicated test account.
The owner's workstation is never used for unattended tests. Vivaldi stays informational.

## Preconditions (owner decisions)

1. **Time window.**
   - A Windows client edition allows one interactive session at a time.
   - Signing in the test account would disconnect any other interactive session, including
     the owner's RDP session. The run therefore happens only in a window the owner chooses,
     with the owner's own session signed out or deliberately disconnected by the owner.
   - On a Windows Server edition with Remote Desktop Services, sessions can coexist. Even then
     no other session is touched.
2. **Access route for the test account**, one of:
   - **A: hypervisor console.** The owner signs in the test account on the VM's virtual console.
     No permission change is needed.
   - **B: temporary RDP right.** The owner (administrator) adds the test account to *Remote
     Desktop Users* for the window and removes it afterwards. This is a system change, made only
     by the owner and only after a separate approval.
3. **No change** to ForgejoRunner, its services, SSH, the firewall or other user profiles. No
   elevation for the test.

## Run (as the test account, in its own interactive session)

1. Open Windows PowerShell (not as administrator).
2. Run `powershell -NoProfile -ExecutionPolicy Bypass -File C:\CTA\workspace\vm-vivaldi-desktop.ps1`
   (script below).
3. Do not use the session during the run, about 45 minutes. The tests open and close popups and
   check focus; any interaction can invalidate a check, which then ends up NOT_TESTED and is
   never counted as PASS.
4. When the script ends, sign out the test account. With route B the owner removes the RDP right.

```powershell
# vm-vivaldi-desktop.ps1 — Vivaldi functional checks in an interactive session of the test account.
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
$sid = (Get-Process -Id $PID).SessionId
if ($sid -eq 0 -or -not [Environment]::UserInteractive) { throw "not an interactive session (session $sid): stop" }
if ($env:USERNAME -ne 'cta-test') { throw "run only as the dedicated test account: stop" }
$free = (New-Object System.IO.DriveInfo 'C').AvailableFreeSpace / 1GB
if ($free -lt 5) { throw "less than 5 GB free: stop" }
$viv = 'C:\CTA\browsers\vivaldi\Application\vivaldi.exe'
if (-not (Test-Path $viv)) { throw "Vivaldi standalone not found: stop" }
Set-Location C:\CTA\workspace\cta
git fetch --quiet origin dev/1.1-b2-chromium-integration; git checkout --quiet --detach origin/dev/1.1-b2-chromium-integration
$sha = (git rev-parse HEAD).Substring(0, 7)
$env:TEMP = 'C:\CTA\workspace\tmp'; $env:TMP = $env:TEMP; New-Item -ItemType Directory -Force $env:TEMP | Out-Null
$env:CTA_TEST_ISOLATED = '1'
$env:CTA_TEST_ENV = "test VM, dedicated non-admin account, own interactive session $sid, Vivaldi standalone"
$out = "C:\CTA\results\vivaldi-desktop-$sha"; New-Item -ItemType Directory -Force $out | Out-Null; $env:RESULTS_DIR = $out
[ordered]@{ commit = $sha; vivaldi = (Get-Item $viv).VersionInfo.ProductVersion; session = $sid; interactive = $true; startedAt = (Get-Date).ToString('o') } | ConvertTo-Json | Set-Content "$out\environment.json" -Encoding utf8
foreach ($t in @(@{ n = 'check'; a = @('test/chromium/chromium-check.mjs', "`"$viv`""); max = 1800 }, @{ n = 'suite'; a = @('test/chromium/chromium-suite.mjs', "`"$viv`""); max = 1200 })) {
  $p = Start-Process node -ArgumentList $t.a -NoNewWindow -PassThru -RedirectStandardOutput "$out\$($t.n).log" -RedirectStandardError "$out\$($t.n).err"
  $null = $p.Handle
  if (-not $p.WaitForExit($t.max * 1000)) { Stop-Process -Id $p.Id -Force; "$($t.n): stopped after $($t.max) s" }
  "$($t.n): exit $($p.ExitCode) | " + ((Get-Content "$out\$($t.n).log" -Tail 1) -join '')
  Get-Process vivaldi -ErrorAction SilentlyContinue | Where-Object { $_.SessionId -eq $sid } | Stop-Process -Force -ErrorAction SilentlyContinue
}
"results: $out"
```

## Evaluation

- The results are collected over SSH and committed with host details redacted, as for the Edge
  runs.
- The verdicts follow the harness gate rules: FAIL, ERROR, or a critical NOT_TESTED or missing
  check means not passed.
- Vivaldi results never gate CI.
- Known harness note (VIVALDI-VM.md): the script uses the pipe transport. Port mode would
  pick Vivaldi's own service worker as the extension.

## Fallback

A short manual smoke test by the owner on any desktop with the same standalone build and a
disposable profile. This is a manual check, not an unattended test: install CTA unpacked, set up
a synthetic vault, add an account, compare the code, lock and unlock, close and reopen the
popup.
