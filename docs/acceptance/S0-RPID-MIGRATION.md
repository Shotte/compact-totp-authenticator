# S0 RP-ID-Migrationstest: `compact-totp-auth.github.io` (Testanleitung)

**Ziel:** prüfen, ob die neue, kostenlose RP ID `compact-totp-auth.github.io` auf dem S24 Ultra
genauso funktioniert wie `cta.shotte.de` in S0. Das umfasst Registrierung, PRF, mehrfaches
Entsperren, anderen Salt, Neustarts, Abbruch und einen nicht mehr verfügbaren Passkey.

**Abgrenzung:**
- Wegwerf-Testerweiterung mit **neuer Test-ID** `{171f5d65-cd47-42c5-a947-336715b2470e}`. Sie
  kollidiert nicht mit der signierten S0 0.0.1 (`{c8e7268e-…}`).
- Nur synthetische Daten. Kein Zugriff auf CTA, keine Tresore, keine echten TOTP-Geheimnisse.
- Nicht Teil von CTA 1.1.0.
- Die CTA-Testbuilds (1.0.0.5), die Produktion 1.0.0 und die signierte S0 0.0.1 bleiben
  unverändert.
- **Signieren erst nach deiner ausdrücklichen Freigabe** (Block M.4).

**Stand der Vorprüfung** (2026-12-03, Claude):

| Prüfung | Ergebnis |
|---|---|
| Organisation `compact-totp-auth` | vorhanden (GitHub API: Typ Organization) |
| `https://compact-totp-auth.github.io/` | HTTP 200, statisches HTML, kein `<script>`, keine Fremdressourcen; Repository-Inhalt nur `README.md` und `index.html` |
| Public Suffix List | `github.io` ist eingetragen, also ist `compact-totp-auth.github.io` registrierbar und als RP ID zulässig |
| Firefox-Regel (`ExtensionCanClaimRpId`) | kein Public Suffix, nicht einteilig, Host-Berechtigung `https://compact-totp-auth.github.io/*` vorhanden → zulässig |
| Build (Commit `891cda4`) | 7 Dateien; die 5 statischen Dateien sind byte-gleich mit S0 0.0.1; `web-ext lint`: 0 Fehler, 0 Warnungen; S0-Unit-Tests 5/5 |
| Probelauf M.1–M.3 (Windows PowerShell 5.1) | alle drei `ERGEBNIS: OK`; Gegenprobe mit einer veränderten `spike.js`: M.3 bricht mit „spike.js im Paket weicht ab“ ab. Worktree danach entfernt |

Ob Samsung Pass oder Google die RP ID auf dem Gerät akzeptieren, zeigt erst der Gerätetest
(Abschnitt C).

**Ergebnis am Gerät (Meldung 2026-12-04):** bestanden für R-2 bis R-5, R-7 und R-9 (Protokoll),
wiederholtes Entsperren laut Meldung; **Telefon-Neustart (R-13) bestanden** (Protokoll 2026-12-04,
derselbe `fp`, `decryptOk: true`). Offen: R-10, R-11, R-14, R-15, R-16, R-17. Auswertung:
`docs/evidence/1.1-b3/S0-DEVICE-FINDINGS-1.md` §9.

## A. Bauen und prüfen (PowerShell, Windows)

Alle Blöcke **nacheinander in einer PowerShell-Sitzung**. Jeder Block bricht beim ersten Fehler mit
einer roten `STOPP`-Zeile ab. **Weiter nur, wenn die grüne `ERGEBNIS`-Zeile erscheint.**

**M.1 – Worktree auf dem geprüften Commit**
```powershell
. {
  $global:mStop = $false
  function global:Stop-S0m([string]$why) { $global:mStop = $true; Write-Host "STOPP: $why" -ForegroundColor Red; throw "STOPP: $why" }
  Set-Location C:\Workspace\compact-totp-authenticator
  git fetch origin
  if ($LASTEXITCODE -ne 0) { Stop-S0m "git fetch fehlgeschlagen" }
  $global:mCommit = "891cda4ef33c9aebe74aaf4cfc8529377f97f645"
  $global:mWt = "C:\Workspace\_cta-s0-rpid-891cda4"
  if (Test-Path $mWt) { Stop-S0m "$mWt existiert schon" }
  git worktree add --detach $mWt $mCommit
  if ($LASTEXITCODE -ne 0) { Stop-S0m "git worktree add fehlgeschlagen" }
  Set-Location $mWt
  if ((git rev-parse HEAD) -ne $mCommit) { Stop-S0m "falscher Commit" }
  if (git status --porcelain) { Stop-S0m "Worktree nicht sauber" }
  Write-Host "ERGEBNIS M.1: OK (Worktree $mWt auf $mCommit)" -ForegroundColor Green
}
```

**M.2 – Bauen, Dateien und Manifest prüfen, Public Suffix List und Website prüfen**
```powershell
. {
  if ($mStop -or -not $mWt) { Write-Host "STOPP: ein früherer Block ist gescheitert" -ForegroundColor Red; return }
  Set-Location $mWt
  $rpId = "compact-totp-auth.github.io"; $testId = "{171f5d65-cd47-42c5-a947-336715b2470e}"
  npm ci --ignore-scripts; if ($LASTEXITCODE -ne 0) { Stop-S0m "npm ci fehlgeschlagen" }
  node --test spikes/s0-webauthn-prf/s0-core.test.mjs; if ($LASTEXITCODE -ne 0) { Stop-S0m "S0-Tests fehlgeschlagen" }
  node spikes/s0-webauthn-prf/build.mjs --rp-id $rpId --test-id $testId; if ($LASTEXITCODE -ne 0) { Stop-S0m "Build fehlgeschlagen" }
  npx web-ext lint --source-dir dist/spikes/s0-webauthn-prf; if ($LASTEXITCODE -ne 0) { Stop-S0m "web-ext lint fehlgeschlagen" }
  $global:mRoot = (Resolve-Path dist/spikes/s0-webauthn-prf).Path
  $global:mExpected = @{
    "background.js" = "005df792b92235bec65e567782b26799bd8a194ee8f9673b9ad7d46a44166c42"
    "config.js"     = "44da161eabfa065ede38571462f3adc475e52a04150a74bec98d62346db8d9d3"
    "manifest.json" = "f7c6fb808502a400202cd1b154fd7b5ef7340f8ac89caf9fde5a5a334cbce852"
    "s0-core.js"    = "7fb66908164042f5281b1a60508ae76660c84e116ecc7cd18924c435306685e9"
    "spike.css"     = "48d4abf242edecb06e822bd70528cbfd3d56323d99f3848c96e03fbdf0a22bc2"
    "spike.html"    = "16fd98df31a459d01208cb46a9b54a06a87efd3584f265ce32cc8b1985e27f94"
    "spike.js"      = "be4ffa928d895e20d6c8534e007ad6118e6bede5ee9e66c21dd4cfcae72ee355"
  }
  $files = @(Get-ChildItem $mRoot -File -Force | ForEach-Object Name | Sort-Object)
  if (($files -join ",") -ne "background.js,config.js,manifest.json,s0-core.js,spike.css,spike.html,spike.js") { Stop-S0m "unerwartete Dateien: $($files -join ', ')" }
  foreach ($f in $mExpected.Keys) { if ((Get-FileHash "$mRoot\$f" -Algorithm SHA256).Hash.ToLower() -ne $mExpected[$f]) { Stop-S0m "$f weicht ab" } }
  $m = Get-Content "$mRoot\manifest.json" -Raw | ConvertFrom-Json
  if ($m.browser_specific_settings.gecko.id -ne $testId) { Stop-S0m "falsche Test-ID" }
  if (($m.permissions -join ",") -ne "storage") { Stop-S0m "unerwartete Berechtigungen: $($m.permissions -join ',')" }
  if (@($m.host_permissions).Count -ne 1 -or $m.host_permissions[0] -ne "https://$rpId/*") { Stop-S0m "unerwartete Host-Berechtigungen" }
  if ($m.content_scripts) { Stop-S0m "content_scripts vorhanden" }
  $psl = (Invoke-WebRequest -UseBasicParsing https://publicsuffix.org/list/public_suffix_list.dat).Content -split "`n" | ForEach-Object { $_.Trim() }
  if ($psl -notcontains "github.io") { Stop-S0m "github.io fehlt in der Public Suffix List" }
  foreach ($r in @("*.github.io", $rpId, "*.$rpId", "!$rpId")) { if ($psl -contains $r) { Stop-S0m "PSL-Regel '$r' macht $rpId ungeeignet" } }
  $site = Invoke-WebRequest -UseBasicParsing "https://$rpId/"
  if ($site.StatusCode -ne 200) { Stop-S0m "Website antwortet nicht mit 200" }
  if ($site.Content -match "(?i)<script|<iframe|<object|<embed|src\s*=") { Stop-S0m "Website enthält Skripte oder eingebettete Ressourcen" }
  Write-Host "ERGEBNIS M.2: OK (7 Dateien wie geprüft, Test-ID $testId, nur storage und https://$rpId/*, PSL ok, Website statisch)" -ForegroundColor Green
}
```

**M.3 – Unsigniertes Paket zur Durchsicht bauen und prüfen**
```powershell
. {
  if ($mStop -or -not $mRoot) { Write-Host "STOPP: ein früherer Block ist gescheitert" -ForegroundColor Red; return }
  Set-Location $mWt
  npx web-ext build --source-dir dist/spikes/s0-webauthn-prf --artifacts-dir dist/s0-rpid-unsigned --filename cta-s0-rpid-unsigned.zip --overwrite-dest
  if ($LASTEXITCODE -ne 0) { Stop-S0m "web-ext build fehlgeschlagen" }
  $global:mZip = (Resolve-Path dist/s0-rpid-unsigned/cta-s0-rpid-unsigned.zip).Path
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $z = [System.IO.Compression.ZipFile]::OpenRead($mZip)
  try {
    $names = @($z.Entries | ForEach-Object FullName | Sort-Object)
    if (($names -join ",") -ne "background.js,config.js,manifest.json,s0-core.js,spike.css,spike.html,spike.js") { Stop-S0m "unerwarteter Paketinhalt: $($names -join ', ')" }
    $sha = [System.Security.Cryptography.SHA256]::Create()
    foreach ($e in $z.Entries) {
      $s = $e.Open(); $h = ([BitConverter]::ToString($sha.ComputeHash($s)) -replace "-", "").ToLower(); $s.Dispose()
      if ($h -ne $mExpected[$e.FullName]) { Stop-S0m "$($e.FullName) im Paket weicht ab" }
    }
  } finally { $z.Dispose() }
  Write-Host "Paket: $mZip"
  Write-Host "Paket SHA-256: $((Get-FileHash $mZip -Algorithm SHA256).Hash)"
  Write-Host "ERGEBNIS M.3: OK (unsigniertes Paket, 7 Einträge, jeder Eintrag wie geprüft)" -ForegroundColor Green
}
```

Der SHA-256 des ZIP ändert sich bei jedem Bau, weil Zeitstempel ins Archiv kommen. Verbindlich sind
die sieben Eintrags-Hashes aus M.2. Zur Durchsicht kannst du `dist\spikes\s0-webauthn-prf\` im
Worktree öffnen.

**M.4 – Signieren: nur nach deiner ausdrücklichen Freigabe, durch dich**

Unlisted, mit der neuen Test-ID. Weder CTA noch S0 0.0.1 werden berührt.
```powershell
. {
  if ($mStop -or -not $mRoot) { Write-Host "STOPP: ein früherer Block ist gescheitert" -ForegroundColor Red; return }
  Set-Location $mWt
  if (Test-Path dist/s0-rpid-signed/*.xpi) { Stop-S0m "dist/s0-rpid-signed enthält schon eine .xpi" }
  $env:WEB_EXT_API_KEY = Read-Host "AMO JWT-Issuer"
  $env:WEB_EXT_API_SECRET = [System.Net.NetworkCredential]::new("", (Read-Host "AMO JWT-Secret" -AsSecureString)).Password
  try {
    npx web-ext sign --channel unlisted --source-dir dist/spikes/s0-webauthn-prf --artifacts-dir dist/s0-rpid-signed --approval-timeout 900000
    $signExit = $LASTEXITCODE
  } finally { Remove-Item Env:WEB_EXT_API_KEY, Env:WEB_EXT_API_SECRET -ErrorAction SilentlyContinue }
  if ($signExit -ne 0) { Stop-S0m "Signierung fehlgeschlagen (Ausgabe ohne Zugangsdaten melden)" }
  $x = @(Get-ChildItem dist/s0-rpid-signed/*.xpi)
  if ($x.Count -ne 1) { Stop-S0m "$($x.Count) signierte .xpi (erwartet: genau eine)" }
  $global:mXpi = $x[0].FullName
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $z = [System.IO.Compression.ZipFile]::OpenRead($mXpi)
  try {
    $names = @($z.Entries | ForEach-Object FullName | Where-Object { $_ -notmatch '^META-INF/' } | Sort-Object)
    if (($names -join ",") -ne "background.js,config.js,manifest.json,s0-core.js,spike.css,spike.html,spike.js") { Stop-S0m "unerwarteter Inhalt: $($names -join ', ')" }
    if (@($z.Entries | Where-Object { $_.FullName -eq 'META-INF/cose.sig' }).Count -ne 1) { Stop-S0m "keine Mozilla-Signatur (META-INF/cose.sig)" }
    $sha = [System.Security.Cryptography.SHA256]::Create()
    foreach ($e in $z.Entries | Where-Object { $_.FullName -notmatch '^META-INF/' }) {
      $s = $e.Open(); $h = ([BitConverter]::ToString($sha.ComputeHash($s)) -replace "-", "").ToLower(); $s.Dispose()
      if ($h -ne $mExpected[$e.FullName]) { Stop-S0m "$($e.FullName) in der signierten Datei weicht ab" }
    }
  } finally { $z.Dispose() }
  Write-Host "Signiert SHA-256: $((Get-FileHash $mXpi -Algorithm SHA256).Hash)"
  Write-Host "ERGEBNIS M.4: OK (signierte Testerweiterung $mXpi, Inhalt wie geprüft)" -ForegroundColor Green
}
```

`web-ext sign` legt `.amo-upload-uuid` in `dist\spikes\s0-webauthn-prf\` ab. Das ist erwartet und
nicht Teil der Prüfung.

**M.5 – Aufs Telefon** (USB-Debugging an)
```powershell
adb devices
adb push $mXpi /sdcard/Download/cta-s0-rpid.xpi
```

## B. Vor dem Gerätetest

- Firefox Beta (≥ 150) auf dem S24 Ultra. Passkey-Anbieter: zuerst **Samsung Pass**.
- Die signierte S0 0.0.1 darf installiert bleiben, weil die IDs verschieden sind. Die Testseite zeigt
  oben die RP ID; für diesen Test muss dort **`compact-totp-auth.github.io`** stehen.
- Samsung Pass → Passkeys: Einträge für `compact-totp-auth.github.io` notieren. Erwartet: keine.
  Vorhandene löschen, damit der Test sauber startet.
- Firefox → Add-ons → „Erweiterung aus Datei installieren“ → `Download/cta-s0-rpid.xpi`. Über das
  Menü „CTA S0 spike“ die Testseite öffnen.

## C. Geräteschritte

| Schritt | Aktion | Erwartet / notieren |
|---|---|---|
| R-1 | Testseite öffnen | RP ID `compact-totp-auth.github.io` |
| R-2 | „1 · Umgebung prüfen“ | `uvpaa: true`, `extension:prf` in `capabilities`, `hostPermission`, Firefox-Version |
| R-3 | Falls `hostPermission: false`: „2 · Host-Berechtigung anfragen“ → erlauben | Wortlaut der Abfrage (nennt `compact-totp-auth.github.io`?); `ok: true` |
| R-4 | „3 · Umfangstests“ | Zweimal `SecurityError`, `ok: true`, **keine** Fingerabdruck-Abfrage |
| R-5 | „4 · Registrieren“ → Samsung Pass → Fingerabdruck | `ok: true`, `prfEnabled`, `prfOnCreate`, `uv`, `backupEligible`, `backedUp`, `rpId: compact-totp-auth.github.io`, Herkunft `moz-extension://…` |
| R-6 | Samsung Pass → Passkeys | **Genau ein** Eintrag `compact-totp-auth.github.io` „CTA S0 (synthetic)“ |
| R-7 | „5 · Entsperren“ | Beim ersten Mal: `ok: true`, „first PRF result: payload sealed“ |
| R-8 | „5 · Entsperren“ **dreimal** | Jedes Mal `prfOnGet: true`, `decryptOk: true`, `sameAsEnrolled: true`, **derselbe** `fp`. Den `fp` notieren |
| R-9 | „6 · Entsperren mit anderem Salt“ | Anderer `fp`, `decryptOk: false`, `ok: true` |
| R-10 | „5 · Entsperren“ → in der Abfrage **Abbrechen** | Eintrag mit `errorName` (erwartet `NotAllowedError`), Seite bleibt bedienbar; danach „5“ wieder normal mit demselben `fp` |
| R-11 | „5 · Entsperren“ → **falscher Finger**, bis Android auf PIN oder Muster wechselt; einmal **mit PIN** bestätigen | Notieren: Wurde die PIN akzeptiert? `uv: true`? Derselbe `fp`? (Die PIN ist als Ersatz zugelassen) |
| R-12 | Firefox Beta: Android-Einstellungen → Apps → „Beenden erzwingen“ → Testseite → „5“ | `decryptOk: true`, derselbe `fp` |
| R-13 | **Telefon neu starten** → Firefox → Testseite → „5“ | `decryptOk: true`, derselbe `fp` |
| R-14 | **Passkey nicht verfügbar:** in Samsung Pass den Eintrag `compact-totp-auth.github.io` löschen → Testseite → „5“ | Samsung Pass meldet „keine Passkeys“ oder Ähnliches → abbrechen. Eintrag mit `errorName`, **kein Absturz**, Seite bedienbar. Wortlaut notieren |
| R-15 | „Testdaten löschen“ → bestätigen → „5“ | Meldung „Erst Schritt 4 (Registrieren).“, kein Aufruf von WebAuthn |
| R-16 | Optional: bevorzugten Dienst auf **Google Passwortmanager** → R-5 bis R-10 | Ergebnisse wie oben; Unterschiede notieren |
| R-17 | Optional: dieselbe `.xpi` in **Firefox 160 (Release)** → R-2 bis R-8 | Ergebnisse notieren |
| R-18 | Vor R-15 oder am Ende jedes Durchgangs: „7 · Bericht kopieren“ | Bericht (JSON, ohne Geheimnisse) |

Den Bericht aus R-18 **vor** R-14 und R-15 kopieren, weil „Testdaten löschen“ das Protokoll leert.

**Bestanden (RP ID für die Architektur bestätigt), wenn alles zutrifft:**
- R-4 zweimal `SecurityError`;
- R-5 `ok`, `uv: true`;
- R-7, R-8, R-12 und R-13: `prfOnGet: true`, `decryptOk: true`, ein einziger `fp`;
- R-9 anderer `fp`;
- R-10 und R-14 enden mit einer Fehlermeldung, ohne Absturz und ohne dauerhafte Änderung.

**Nicht bestanden:**
- `SecurityError` oder `NotAllowedError` ohne Abfrage bei R-5;
- `prfOnGet: false`;
- ein wechselnder `fp`;
- „keine Passkeys“ bei R-7 oder R-8, obwohl R-6 den Eintrag zeigt. Dann tritt der ungeklärte
  S0-Erstfehler erneut auf: Bildschirmfoto, Schritt notieren, Konsolen-Diagnose aus
  `docs/evidence/1.1-b3/S0-DEVICE-FINDINGS-1.md` §7.

## D. Rückmeldung

1. Android-Version, Firefox Beta (und 160), Passkey-Anbieter.
2. Tabelle R-1 bis R-17: OK, Fehler oder nicht getestet, mit Kurzbeschreibung.
3. Der Bericht aus R-18. Der `fp` ist ein Vergleichswert, kein Schlüssel. Keine Kennungen, keine
   PRF-Ausgaben.

## E. Aufräumen

- Am Telefon: Testseite → „Testdaten löschen“; in Samsung Pass bzw. im Google Passwortmanager alle
  Einträge `compact-totp-auth.github.io` „CTA S0 (synthetic)“ löschen; die Testerweiterung
  entfernen.
- Am PC:
```powershell
Set-Location C:\Workspace\compact-totp-authenticator
git worktree remove --force C:\Workspace\_cta-s0-rpid-891cda4
git worktree list
adb shell rm /sdcard/Download/cta-s0-rpid.xpi
```
