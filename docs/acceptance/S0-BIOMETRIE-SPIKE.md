# CTA S0 – Biometrie-Machbarkeit am Galaxy S24 Ultra (Wegwerf-Testerweiterung)

Status: **Freigabe für die isolierte Phase S0 am 2026-12-03.** Die Testerweiterung ist **nicht** Teil
von CTA. Signieren und Testen führt ausschließlich Ralf aus.

**Was S0 klären soll**, gemessen am S24 Ultra in Firefox Beta (≥ 150) und Firefox 160:
- Darf eine Erweiterungsseite unter Firefox für Android überhaupt WebAuthn aufrufen?
- Gibt die Plattform-Anmeldung per Fingerabdruck über die Erweiterung **PRF** ein Geheimnis heraus,
  beim Registrieren und beim Entsperren?
- Ist dieses Geheimnis über mehrere Entsperrungen, einen Firefox-Neustart und einen Neustart des
  Telefons hinweg **gleich**?
- Wie verhalten sich Abbrechen, falscher Finger und ein anderes Salt?
- Welche Host-Berechtigung ist nötig, und mit welcher Abfrage?

Hintergrund: `docs/PROPOSAL-BIOMETRIC-UNLOCK.md`. Code: `spikes/s0-webauthn-prf/` (Commit `027df07`).

**Abgrenzung (verbindlich):**
- **Eigene Test-ID:** `{c8e7268e-0c5a-447e-ba45-66d2b2d290f0}`, Name „CTA S0 WebAuthn PRF Spike
  (test only)“, eigener Speicher.
- **Kein Zugriff auf CTA:** keine Tresore, keine Konten, keine echten TOTP-Geheimnisse. Die
  Testerweiterung kennt nur eine synthetische Testzeichenfolge.
- **Host-Berechtigung nur hier:** Die einzige Host-Berechtigung ist `https://<Test-Domain>/*`, und
  sie gilt **nur** für diese Testerweiterung. Für CTA ist sie **nicht** freigegeben.
- **Keine Geheimnisse im Bericht:** Der Bericht der Testseite enthält weder Salt noch PRF-Ausgabe
  noch Credential-ID. Zugangsdaten gehören nie in einen Chat.

## A. Vorbereitung

**Am Telefon:**
1. **Displaysperre und Fingerabdruck** sind eingerichtet.
2. **Passkey-Anbieter:**
   - Einstellungen → Allgemeine Verwaltung → Passwörter, Passkeys und Autofill. Bevorzugten Dienst
     notieren: Google Passwortmanager oder Samsung Pass.
   - S0 wird zuerst mit dem **Google Passwortmanager** ausgeführt, danach, falls möglich, mit
     Samsung Pass (Abschnitt D, S0-13).
3. **Firefox Beta** (aktuell 162) ist installiert. Firefox 160 (Release) ist optional für S0-14.
   Firefox Beta → Einstellungen → Über Firefox Beta → Version notieren.

**Test-Domain:**
- Eine Subdomain einer Domain wählen, die **dir gehört**, z. B. `s0-cta.<deine-domain>`.
- Sie muss nichts ausliefern. Kein Server und kein DNS-Eintrag ist nötig; ob das genügt, ist selbst
  Teil von S0.
- **Keine fremde Domain** verwenden, sonst würde der Passkey zu einer fremden Domain gehören.

## B. Bauen, prüfen und signieren (Rechner, PowerShell)

Alle Blöcke der Reihe nach in **einer** PowerShell-Sitzung einfügen. Bestanden ist ein Block nur mit
der grünen Zeile `ERGEBNIS S0-B.x: OK`. Bei `STOPP` aufhören und die Ausgabe ohne Zugangsdaten
melden.

**B.1 – Worktree und Test-Domain** (erwartet: `ERGEBNIS S0-B.1: OK`)

```powershell
. {
  $global:s0Stop = $false
  function global:Stop-S0([string]$why) { $global:s0Stop = $true; Write-Host "STOPP: $why" -ForegroundColor Red; throw "STOPP: $why" }
  Set-Location C:\Workspace\compact-totp-authenticator
  git fetch origin
  $global:s0commit = "027df07d4c17428ec99addb76e71e09d1bd188d0"
  $global:s0wt = "C:\Workspace\_cta-s0-spike-027df07"
  $global:rpId = (Read-Host "Test-Domain (z. B. s0-cta.deine-domain.de)").Trim().ToLower()
  if ($rpId -notmatch '^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$') { Stop-S0 "ungültige Test-Domain '$rpId'" }
  if (Test-Path $s0wt) { Stop-S0 "$s0wt existiert schon" }
  git worktree add --detach $s0wt $s0commit
  if ($LASTEXITCODE -ne 0) { Stop-S0 "git worktree add fehlgeschlagen" }
  Set-Location $s0wt
  if ((git rev-parse HEAD) -ne $s0commit) { Stop-S0 "falscher Commit" }
  if (git status --porcelain) { Stop-S0 "Worktree nicht sauber" }
  Write-Host "ERGEBNIS S0-B.1: OK (Worktree $s0wt auf $s0commit, Test-Domain $rpId)" -ForegroundColor Green
}
```

**B.2 – Bauen und prüfen** (erwartet: `ERGEBNIS S0-B.2: OK`)

```powershell
. {
  if ($s0Stop -or -not $s0wt) { Write-Host "STOPP: ein früherer Block ist gescheitert" -ForegroundColor Red; return }
  Set-Location $s0wt
  npm ci --ignore-scripts; if ($LASTEXITCODE -ne 0) { Stop-S0 "npm ci fehlgeschlagen" }
  node --test spikes/s0-webauthn-prf/s0-core.test.mjs; if ($LASTEXITCODE -ne 0) { Stop-S0 "S0-Tests fehlgeschlagen" }
  node spikes/s0-webauthn-prf/build.mjs --rp-id $rpId; if ($LASTEXITCODE -ne 0) { Stop-S0 "Build fehlgeschlagen" }
  npx web-ext lint --source-dir dist/spikes/s0-webauthn-prf; if ($LASTEXITCODE -ne 0) { Stop-S0 "web-ext lint fehlgeschlagen" }
  $global:s0root = (Resolve-Path dist/spikes/s0-webauthn-prf).Path
  $expected = @{
    "background.js" = "005df792b92235bec65e567782b26799bd8a194ee8f9673b9ad7d46a44166c42"
    "s0-core.js"    = "7fb66908164042f5281b1a60508ae76660c84e116ecc7cd18924c435306685e9"
    "spike.css"     = "48d4abf242edecb06e822bd70528cbfd3d56323d99f3848c96e03fbdf0a22bc2"
    "spike.html"    = "16fd98df31a459d01208cb46a9b54a06a87efd3584f265ce32cc8b1985e27f94"
    "spike.js"      = "be4ffa928d895e20d6c8534e007ad6118e6bede5ee9e66c21dd4cfcae72ee355"
  }
  $files = @(Get-ChildItem $s0root -File -Force | ForEach-Object Name | Sort-Object)
  if (($files -join ",") -ne "background.js,config.js,manifest.json,s0-core.js,spike.css,spike.html,spike.js") { Stop-S0 "unerwartete Dateien: $($files -join ', ')" }
  foreach ($f in $expected.Keys) { if ((Get-FileHash "$s0root\$f" -Algorithm SHA256).Hash.ToLower() -ne $expected[$f]) { Stop-S0 "$f weicht ab" } }
  node -e "const m=require(process.argv[1]+'/manifest.json'),c=require('fs').readFileSync(process.argv[1]+'/config.js','utf8'),rp=process.argv[2];const ok=m.browser_specific_settings.gecko.id==='{c8e7268e-0c5a-447e-ba45-66d2b2d290f0}'&&m.permissions.join()==='storage'&&m.host_permissions.length===1&&m.host_permissions[0]==='https://'+rp+'/*'&&!m.content_scripts&&c.includes('export const RP_ID = '+JSON.stringify(rp)+';');console.log('Manifest (Test-ID, nur storage, nur https://'+rp+'/*): '+(ok?'ja':'NEIN'));process.exit(ok?0:1)" $s0root $rpId
  if ($LASTEXITCODE -ne 0) { Stop-S0 "Manifest oder RP-ID falsch" }
  Write-Host "ERGEBNIS S0-B.2: OK (7 Dateien, statische Dateien wie geprüft, einzige Host-Berechtigung https://$rpId/*)" -ForegroundColor Green
}
```

**B.3 – Signieren (nur Ralf, unlisted, eigene Test-ID)**

Die Test-ID ist neu, deshalb legt AMO dafür ein eigenes, nicht gelistetes Test-Add-on an. Das
CTA-Test-Add-on bleibt unberührt. Erwartet: `ERGEBNIS S0-B.3: OK`.

```powershell
. {
  if ($s0Stop -or -not $s0root) { Write-Host "STOPP: ein früherer Block ist gescheitert" -ForegroundColor Red; return }
  Set-Location $s0wt
  if (Test-Path dist/s0-signed/*.xpi) { Stop-S0 "dist/s0-signed enthält schon eine .xpi" }
  $env:WEB_EXT_API_KEY = Read-Host "AMO JWT-Issuer"
  $env:WEB_EXT_API_SECRET = [System.Net.NetworkCredential]::new("", (Read-Host "AMO JWT-Secret" -AsSecureString)).Password
  try {
    npx web-ext sign --channel unlisted --source-dir dist/spikes/s0-webauthn-prf --artifacts-dir dist/s0-signed --approval-timeout 900000
    $signExit = $LASTEXITCODE
  } finally { Remove-Item Env:WEB_EXT_API_KEY, Env:WEB_EXT_API_SECRET -ErrorAction SilentlyContinue }
  if ($signExit -ne 0) { Stop-S0 "Signierung fehlgeschlagen (Ausgabe ohne Zugangsdaten melden)" }
  $x = @(Get-ChildItem dist/s0-signed/*.xpi)
  if ($x.Count -ne 1) { Stop-S0 "$($x.Count) signierte .xpi (erwartet: genau eine)" }
  $global:s0xpi = $x[0].FullName
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $z = [System.IO.Compression.ZipFile]::OpenRead($s0xpi)
  $names = @($z.Entries | ForEach-Object FullName | Where-Object { $_ -notmatch '^META-INF/' } | Sort-Object)
  $sigOk = @($z.Entries | Where-Object { $_.FullName -eq 'META-INF/cose.sig' }).Count -eq 1
  $z.Dispose()
  if (($names -join ",") -ne "background.js,config.js,manifest.json,s0-core.js,spike.css,spike.html,spike.js" -or -not $sigOk) { Stop-S0 "Inhalt der signierten Datei unerwartet: $($names -join ', ')" }
  Write-Host "Signiert SHA-256: $((Get-FileHash $s0xpi -Algorithm SHA256).Hash)"
  Write-Host "ERGEBNIS S0-B.3: OK (signierte Testerweiterung $s0xpi)" -ForegroundColor Green
}
```

**B.4 – Aufs Telefon** (USB-Debugging an)

```powershell
adb devices
adb push $s0xpi /sdcard/Download/cta-s0-spike.xpi
```

## C. Installation am Telefon

1. Firefox Beta → Einstellungen → „Erweiterung aus Datei installieren“ →
   `Download/cta-s0-spike.xpi` → **Hinzufügen**.
2. **Berechtigungsabfrage beim Installieren:** den genauen Wortlaut notieren (Zugriff auf
   „<Test-Domain>“). Bitte ein Bildschirmfoto.
3. Menü (⋮) → Erweiterungen → „CTA S0 WebAuthn PRF Spike (test only)“. Es öffnet sich ein **Tab**
   mit der Testseite.

## D. Testablauf (der Reihe nach)

Nach jedem Schritt erscheint oben eine Statuszeile und im „Protokoll“ ein neuer Eintrag. **Nur
synthetische Daten.**

| Nr. | Schritt | Erwartung / notieren |
|---|---|---|
| S0-1 | „1 · Umgebung prüfen“ | Eintrag `environment`: `uvpaa` (Fingerabdruck verfügbar), `capabilities` (insbesondere `extension:prf`), `hostPermission`, `browser` (Version) |
| S0-2 | Wenn `hostPermission` **false**: „2 · Host-Berechtigung anfragen“ und erlauben | Wortlaut der Abfrage notieren; Eintrag `host permission request` mit `ok: true` |
| S0-3 | „3 · Umfangstests“ | Zwei Einträge `scope: …`, beide `errorName: "SecurityError"` und `ok: true`. Es erscheint **keine** Fingerabdruck-Abfrage |
| S0-4 | „4 · Registrieren“ → Anbieter wählen (zuerst Google Passwortmanager) → Fingerabdruck | Eintrag `enrol`: `ok`, `prfEnabled`, `prfOnCreate`, `uv`, `backupEligible`, `origin`. Bei Fehler: `errorName`. Welche Dialoge erschienen? Bildschirmfotos |
| S0-5 | „5 · Entsperren“ → Fingerabdruck | Eintrag `unlock`: `prfOnGet`. Ist er `true`, kommen `fp`, `decryptOk` und `sameAsEnrolled` hinzu. Nach S0-4 ohne PRF-Ergebnis steht beim ersten Mal „first PRF result: payload sealed“ |
| S0-6 | „5 · Entsperren“ noch **zweimal** | Jedes Mal `decryptOk: true`, `sameAsEnrolled: true` und **derselbe** `fp` |
| S0-7 | „5 · Entsperren“ → in der Fingerabdruck-Abfrage **Abbrechen** | Eintrag `unlock` mit `errorName` (erwartet `NotAllowedError`); danach funktioniert „5“ wieder normal |
| S0-8 | „5 · Entsperren“ → **falschen Finger** auflegen, bis Android sperrt oder auf PIN wechselt; dann abbrechen | Was zeigte Android? Eintrag mit `errorName`; danach „5“ normal |
| S0-9 | „6 · Entsperren mit anderem Salt“ | `fp` **anders**, `decryptOk: false`, `ok: true` (erwartet) |
| S0-10 | **Firefox-Neustart:** Android-Einstellungen → Apps → Firefox Beta → „Beenden erzwingen“ → Firefox öffnen → Testseite wieder öffnen → „5 · Entsperren“ | Das Protokoll ist noch da; `decryptOk: true`, **derselbe** `fp` wie in S0-6 |
| S0-11 | **Telefon neu starten** → Firefox → Testseite → „5 · Entsperren“ | `decryptOk: true`, derselbe `fp` |
| S0-12 | Optional: in den Android-Einstellungen einen **zusätzlichen Fingerabdruck** anlegen → „5 · Entsperren“ | Notieren: funktioniert es weiter, oder kommt ein Fehler (`errorName`)? |
| S0-13 | Optional, wenn Samsung Pass als Passkey-Anbieter möglich ist: „Testdaten löschen“ → bevorzugten Dienst auf Samsung Pass → S0-4 bis S0-6 wiederholen | Wie S0-4 bis S0-6; Unterschiede notieren |
| S0-14 | Optional: dieselbe `.xpi` in Firefox 160 (Release) installieren, S0-1, S0-3, S0-4 und S0-5 | Ergebnisse notieren |
| S0-15 | „7 · Bericht kopieren“ | Der Bericht (JSON) ist in der Zwischenablage. Er enthält **keine** Geheimnisse und darf so gemeldet werden |

**Auswertung (für die Go/No-go-Entscheidung zu Android):**
- **Go** für Android nur, wenn alle folgenden Punkte zutreffen:
  - S0-3 zweimal `SecurityError`;
  - S0-4 ist ok, mit `uv: true`;
  - S0-5, S0-6, S0-10 und S0-11 zeigen `prfOnGet: true`, `decryptOk: true` und denselben `fp`;
  - S0-7 und S0-8 ändern nichts Dauerhaftes;
  - S0-9 gibt einen anderen `fp`.
- **No-go**, wenn eines davon zutrifft:
  - WebAuthn ist aus der Erweiterungsseite nicht erlaubt (Fehler bei S0-4, z. B. `NotAllowedError`
    ohne Abfrage oder `SecurityError` trotz Host-Berechtigung);
  - `prfOnGet` ist `false`;
  - `fp` ändert sich zwischen Entsperrungen oder Neustarts.

## E. Rückmeldung

1. **Gerät und Software:** Android-Version, Firefox Beta (und 160), Passkey-Anbieter.
2. **Die Tabelle S0-1 bis S0-15:** OK / Fehler / nicht getestet, mit Kurzbeschreibung.
3. **Der kopierte Bericht** (JSON) aus S0-15.
4. **Bildschirmfotos:** Berechtigungsabfrage (C.2), Anbieter-Auswahl und Fingerabdruck-Abfrage
   (S0-4), Abbruch (S0-7).
5. **Ausgaben bei Problemen** aus B.2 und B.3, ohne Zugangsdaten.

## F. Aufräumen

**Am Telefon:**
- Testseite → „Testdaten löschen“.
- Den Passkey **„CTA S0 (synthetic)“** im Passwortmanager löschen (Google Passwortmanager →
  Passkey der Test-Domain, bzw. Samsung Pass).
- Die Testerweiterung entfernen.
- `Download/cta-s0-spike.xpi` löschen.

**Am Rechner:**

```powershell
Set-Location C:\Workspace\compact-totp-authenticator
git worktree remove --force C:\Workspace\_cta-s0-spike-027df07
git worktree list
adb shell rm /sdcard/Download/cta-s0-spike.xpi
```

Das nicht gelistete S0-Test-Add-on auf AMO bleibt bestehen. Es ist nicht öffentlich.
