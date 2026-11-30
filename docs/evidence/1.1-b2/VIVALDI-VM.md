# 1.1-B2 – Vivaldi standalone on the test VM (prepared, not run)

Status: **procedure for review.** Informational compatibility test only; Chrome and Edge are the
officially supported Chromium targets. It runs in the dedicated non-administrative test account,
only in the CTA folders (`C:\CTA\browsers`, `C:\CTA\workspace`, `C:\CTA\results`). No elevation,
no system-wide install, no update service, no change to other services. Host details are not
recorded in the repository.

## Source and verification

- **Version:**
  - The current stable x64 build comes from Vivaldi's official update feed
    `https://update.vivaldi.com/update/1.0/public/appcast.x64.xml`.
  - On 2026-11-30 it named 8.3.4191.47, installer
    `https://downloads.vivaldi.com/stable-auto/Vivaldi.8.3.4191.47.x64.exe`.
- **Integrity:**
  - The Authenticode signature must be `Valid`, with a signer subject that contains
    "Vivaldi Technologies".
  - Vivaldi publishes no checksum list, so the SHA-256 is recorded as evidence.
- **Installer switches:** `--vivaldi-silent --do-not-launch-chrome --vivaldi-standalone
  --vivaldi-install-dir=<folder>`.
  - These switches come from community and deployment sources, not from official Vivaldi
    documentation:
    - [Vivaldi forum: scripted installation parameters](https://forum.vivaldi.net/post/617572)
    - [Vivaldi forum](https://forum.vivaldi.net/post/557505)
    - [Silent Install HQ guide](https://silentinstallhq.com/vivaldi-silent-install-how-to-guide/)
  - According to these sources, a silent standalone install needs `--vivaldi-install-dir`, and
    the installer starts child processes (hence `Start-Process -Wait`).
  - The first run therefore also verifies the switches. If the installer needs an interactive
    session, it is NOT_TESTED, and the fallback is the owner installing the standalone build into
    the same folder from a desktop session.

## Steps (as the test account, over SSH; script file with `powershell -File`)

```powershell
$ErrorActionPreference = 'Stop'
$free = (New-Object System.IO.DriveInfo 'C').AvailableFreeSpace / 1GB
if ($free -lt 5) { throw "less than 5 GB free ($([math]::Round($free,1)) GB): stop" }
$feed = [xml](Invoke-WebRequest -UseBasicParsing 'https://update.vivaldi.com/update/1.0/public/appcast.x64.xml').Content
$url = ($feed.rss.channel.item | Select-Object -First 1).enclosure.url
if ($url -notmatch '^https://downloads\.vivaldi\.com/.+\.x64\.exe$') { throw "unexpected URL $url" }
$exe = 'C:\CTA\browsers\Vivaldi-installer.x64.exe'
Invoke-WebRequest -UseBasicParsing $url -OutFile $exe
$sig = Get-AuthenticodeSignature $exe
if ($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'Vivaldi Technologies') { throw "signature: $($sig.Status) $($sig.SignerCertificate.Subject)" }
(Get-FileHash $exe -Algorithm SHA256).Hash | Set-Content 'C:\CTA\results\vivaldi-installer.sha256'
Start-Process $exe -ArgumentList '--vivaldi-silent', '--do-not-launch-chrome', '--vivaldi-standalone', '--vivaldi-install-dir=C:\CTA\browsers\vivaldi' -Wait
Test-Path 'C:\CTA\browsers\vivaldi\Application\vivaldi.exe'
(Get-Item 'C:\CTA\browsers\vivaldi\Application\vivaldi.exe').VersionInfo.ProductVersion
Remove-Item -LiteralPath $exe
```

Expected space: about 0.5–0.7 GB for the program and 50–150 MB per test profile.

## Smoke test (informational)

The same harness as for Edge, with the Vivaldi binary, disposable profiles under the workspace
`tmp` folder, `CTA_TEST_ISOLATED=1`:
- `node test/chromium/chromium-check.mjs C:\CTA\browsers\vivaldi\Application\vivaldi.exe --quick`;
- then `node test/chromium/chromium-suite.mjs C:\CTA\browsers\vivaldi\Application\vivaldi.exe`.

Results go to `C:\CTA\results\vivaldi-<commit>\`. Vivaldi results never gate CI.

## Removal

Close Vivaldi, then delete the folder:

```powershell
if (Test-Path 'C:\CTA\browsers\vivaldi') { Remove-Item -LiteralPath 'C:\CTA\browsers\vivaldi' -Recurse -Force }
```

Nothing outside the folder is created by a standalone install, according to the installer
switches. The first run checks this: a list of files in the account's profile changed during the
install.
