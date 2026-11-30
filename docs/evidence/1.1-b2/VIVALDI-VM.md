# 1.1-B2 – Vivaldi standalone on the test VM

Status: **run on 2026-11-30 (owner authorization of the same day).**
- Install: PASS.
- Extension load: PASS.
- Functional checks: NOT_TESTED, because Vivaldi needs an interactive desktop (see Results).

Informational compatibility test only; Chrome and Edge are the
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

## Results (2026-11-30, harness commit d6cc254)

Environment: test VM, the dedicated non-administrative account over SSH, session 0 (no
interactive desktop), Node 24.

### Install

| Item | Result |
|---|---|
| Free space before / after install / after tests | 16.48 GB / 15.47 GB / 15.08 GB (reserve of 5 GB kept) |
| Source | official feed, `https://downloads.vivaldi.com/stable-auto/Vivaldi.8.3.4191.47.x64.exe` |
| Authenticode | `Valid`. Signer CN=Vivaldi Technologies AS (Oslo, NO). Issuer GlobalSign GCC R45 EV CodeSigning CA 2020. Thumbprint `F7A524AD45E585F8B71E6204B2583714151A08EF`. Checked before execution |
| Installer SHA-256 | `BE76967567C83EE3C1BBC54B93369FB4A3F9F1C50F4D647FC690CBA88F59C6D2` (installer deleted after the install) |
| Install | `--vivaldi-silent --do-not-launch-chrome --vivaldi-standalone --vivaldi-install-dir=C:\CTA\browsers\vivaldi`. Exit 0, no elevation, about 1.06 GB. `vivaldi.exe` signature `Valid` |
| Version | **Vivaldi 8.3.4191.47**; engine reported over DevTools: `Chrome/156.0.8078.110` |
| Footprint outside the folder | `HKCU\Software\Vivaldi`: version, language, toast activator CLSID, `AutoUpdate\DeltaPatchFailed=0`. Also an installer log in the account's temp folder |
| Not created | No service (registry of services checked), no scheduled task (`schtasks`), no Run key, no Start-menu or desktop shortcut |
| Default browser | No change to the http/https associations or `StartMenuInternet` |
| Update notifier | `update_notifier.exe` exists in the folder but is not registered, and was not running after the install |

### Smoke test

| Run | Result |
|---|---|
| `chromium-check.mjs --quick` (pipe) | ERROR: harness watchdog after 25 min, no check completed. The browser started and answered DevTools |
| `chromium-suite.mjs` (pipe) | ERROR: harness watchdog after 15 min, no check completed |
| Diagnosis, pipe and port transport | Start under 1.3 s; the extension loads, and the CTA service worker appears as a target (port mode). **Every new tab stays empty**: the target is `page` with no URL, and `Runtime.evaluate` in the options page never answers (5 × 10 s, both transports) |

**Cause (infrastructure, not product):**
- Vivaldi's browser UI is itself a web application (`chrome-extension://mpognobbkildjkofajifpdfhcoklimli/window.html`, `main.html`), and it creates and renders the tabs.
- Without an interactive desktop (session 0), new tabs are never committed, so no extension page can be reached.
- Chrome and Edge render tabs in session 0; Vivaldi does not.
- **Vivaldi therefore needs an interactive desktop.** As instructed, the test stops here: no access to the owner's RDP session, nothing bypassed.

**Harness note:**
- In port mode `launchChromium` takes the first `chrome-extension://` service worker as the extension.
- In Vivaldi that is Vivaldi's own worker (`mpognobb…`), not CTA (`moakdbmh…`).
- Before any Vivaldi run on a desktop, the ID must come from the loaded path or the manifest name.
  This is not changed yet, because the Chrome and Edge gates do not use port mode in CI.

### Verdicts

| Check | Verdict |
|---|---|
| Install without administrator rights, standalone, signature verified | PASS |
| No services, tasks, autostart or default-browser change | PASS |
| CTA loads (service worker running) | PASS |
| Session-key checks (K0, P1–P11) | NOT_TESTED (interactive desktop required) |
| Functional suite (43 checks) | NOT_TESTED (interactive desktop required) |

**Next step (owner decision):**
- Option 1: a short manual smoke test by Ralf on a desktop, with the same standalone build and a
  disposable profile: install CTA unpacked, set up a synthetic vault, add an account, compare the
  code, lock and unlock, close and reopen the popup.
- Option 2: a dedicated desktop session for the test account (procedure: VIVALDI-INTERACTIVE.md; needs an owner decision about RDP
  for that account).
- Vivaldi stays informational either way.

The Vivaldi folder stays in `C:\CTA\browsers\vivaldi` for that follow-up. Removal is the command
above.
