# CTA 1.1-B5 – Signiertes Android-Testpaket 1.0.0.5 und Gerätetest

Status: **Kandidat für den fünften Testbuild: Version `1.0.0.5` aus Commit `7777dcd` (Freigabe zur
Vorbereitung 2026-12-02, nur Gerätetest, keine Veröffentlichung).** Die Signierung führt
ausschließlich Ralf aus, nach Prüfung des Kandidaten.

Neu gegenüber `1.0.0.4` (Nachweise: `docs/evidence/1.1-b3/QR-DEVICE-FINDINGS-4.md`):
- **Bildschirmausschnitt, Erkennung:** Ein gewählter Ausschnitt wird in mehreren Größen gelesen. In
  `1.0.0.4` wurde Code A in einem Ausschnitt meist nicht erkannt.
- **Rückmeldung:** Jeder Scan-Klick zeigt in der Ausschnitt-Ansicht „Auswahl wird gelesen …“ und
  danach die Vorschau oder „In der Auswahl wurde kein QR-Code gefunden …“.
- **Keine doppelten Konten:** Ein schon gespeichertes Konto (gleicher Schlüssel, Algorithmus,
  Stellen und Intervall) wird auf keinem Weg ein zweites Mal angelegt. Die Vorschau sagt „bereits
  gespeichert als „…““.
- **Bildschirmausschnitt auf der Einstellungsseite:** Die Karte bleibt sichtbar und erfasst die
  Webseite, auf der du CTA geöffnet hast, erneut. Das geschieht nur, solange der Tab noch dieselbe
  Adresse zeigt; sonst gibt es eine Erklärung und „Zur Webseite wechseln“.
- **Unverändert:** Gesten, QR-Erkennung für Fotos, Kontozeilen. **Nicht enthalten:** die
  experimentelle Bildverbesserung.

Vorhandene Testbuilds:
- Die signierten Testbuilds `1.0.0` (`288e340`, SHA-256 `f30ddfb1…54a0`), `1.0.0.2` (`304bb74`,
  SHA-256 `6fff88d1…4507`), `1.0.0.3` (`c55ac2a`) und `1.0.0.4` (`f4d82f4`) bleiben unverändert.
- Dieser Build entsteht in einem neuen Ordner und überschreibt keine vorhandene Datei.

Version `1.0.0.5`:
- Sie gilt nur für die Test-Add-on-ID.
- Die produktive CTA (ID `{f587432b-…}`, veröffentlicht als 1.0.0) und `src/manifest.json` bleiben
  bei `1.0.0`.
- Nur synthetische Daten: Testkarte `docs/acceptance/android-qr-testkarte.png`, Testpasswort
  `Geraetetest-2026-synthetisch`.
- Zugangsdaten, Geheimnisse und Passwörter gehören **nie** in einen Chat, ein Issue oder ein
  Protokoll.

Ablauf: **A** Schutz und Voraussetzungen → **B** Paket bauen, prüfen, signieren, kontrollieren →
**C** Installation am Gerät → **D** Gerätetest → **E** Rückmeldung → **F** Aufräumen.

## A. Schutz des produktiven Profils und Voraussetzungen

**Schutz des produktiven Tresors (verbindlich):**
1. **Eigenes Testpaket:**
   - Build-Ziel `android-test` mit eigener Add-on-ID `{51e386f1-3428-4a4a-9485-4ce1605e9c78}` und
     dem Namen „Compact TOTP Authenticator (Android-Test)“.
   - Firefox gibt jeder Add-on-ID einen eigenen Speicher. Das Testpaket kann den Tresor der
     produktiven CTA-ID `{f587432b-…}` weder lesen noch schreiben.
2. **Eigene Browser-App am Gerät:**
   - Firefox **Beta** (`org.mozilla.firefox_beta`) oder **Nightly** (`org.mozilla.fenix`) aus dem
     Play Store.
   - **Nicht** bei Firefox Sync anmelden, keine Daten importieren.
   - Ein vorhandenes Firefox (Release) auf dem Gerät bleibt unberührt.
3. **Desktop-Firefox bleibt unberührt:**
   - Die signierte `.xpi` **nicht** in Desktop-Firefox öffnen oder per Drag-and-drop ablegen;
     Firefox würde sie sonst im produktiven Desktop-Profil installieren.
   - Kein Export und kein Import eines produktiven Tresors.
4. **Nur synthetische Konten:** die Testkarte, die Links in Abschnitt D und selbst erfundene Namen.

**Voraussetzungen am Rechner (Windows, PowerShell):**
- Git und Node 24 (`node --version` zeigt v24.x).
- Ein AMO-Konto mit akzeptierter Entwicklervereinbarung.
- AMO-API-Zugangsdaten (JWT-Issuer und JWT-Secret) unter
  <https://addons.mozilla.org/developers/addon/api/key/>. Sie werden in B.4 nur in die
  PowerShell-Sitzung eingegeben.
- Optional die Android-Plattform-Tools (`adb`) für die Übertragung per USB-Kabel.

**Voraussetzungen am Gerät:**
- Android 10 oder neuer: Laut Mozilla-Bug-Berichten fehlt „Install Extension from File“ unter
  Android 9 und älter.
- Eine Kamera auf der Rückseite, Bildschirmfotos möglich.
- Die Testkarte auf einem zweiten Bildschirm (Rechner) oder ausgedruckt.

## B. Paket bauen, prüfen, signieren und kontrollieren (Rechner)

Alle Blöcke der Reihe nach in **einer** PowerShell-Sitzung ausführen, jeden Block vollständig
kopieren und einfügen.

**Harte Stopps:**
- Jeder Block läuft als Ganzes, geschrieben als `. { … }`.
- Scheitert eine Prüfung, schreibt der Block `STOPP: …` in Rot und bricht **sofort** ab. Danach
  kann keine `OK`-Zeile mehr erscheinen.
- Jeder folgende Block meldet nur noch `STOPP: ein früherer Block ist gescheitert` und tut nichts.
- **Nur** die grüne Schlusszeile `ERGEBNIS B.x: OK` bedeutet bestanden. Fehlt sie, gilt der Block als
  gescheitert, auch wenn darüber einzelne „OK“ stehen.
- Bei `STOPP` nicht weitermachen und die Ausgabe ohne Zugangsdaten melden.

**Quellen:**
- [web-ext sign](https://extensionworkshop.com/documentation/develop/web-ext-command-reference/):
  `--channel unlisted` bedeutet Selbstverteilung.
- [Signing and distribution overview](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/):
  Nicht gelistete Versionen sind auf AMO weder sichtbar noch installierbar; vor dem Signieren läuft
  eine automatische Prüfung.

### B.1 Eigener Worktree am verifizierten Commit

Der Build entsteht in einem eigenen Ordner aus genau dem geprüften Commit. Das normale
Repository und seine Dateien bleiben unberührt.

```powershell
. {
  $global:ctaStop = $false
  function global:Stop-Cta([string]$why) { $global:ctaStop = $true; Write-Host "STOPP: $why" -ForegroundColor Red; throw "STOPP: $why" }
  Set-Location C:\Workspace\compact-totp-authenticator
  git fetch origin
  $global:commit = "7777dcd075572632b1f390fe3f800111968e4f52"
  $global:wt = "C:\Workspace\_cta-android-test-7777dcd"
  if (Test-Path $wt) { Stop-Cta "$wt existiert schon (Abschnitt F, Aufräumen)" }
  git worktree add --detach $wt $commit
  if ($LASTEXITCODE -ne 0) { Stop-Cta "git worktree add fehlgeschlagen" }
  Set-Location $wt
  if ((git rev-parse HEAD) -ne $commit) { Stop-Cta "falscher Commit" }
  if (git status --porcelain) { Stop-Cta "Worktree nicht sauber" }
  New-Item -ItemType Directory -Force dist | Out-Null
  Set-Content dist/android-test-protokoll.txt "Commit: $commit`nDatum: $(Get-Date -Format o)`nNode: $(node --version)"
  Write-Host "ERGEBNIS B.1: OK (Worktree $wt auf $commit)" -ForegroundColor Green
}
```

**Erwartet:** `ERGEBNIS B.1: OK (Worktree C:\Workspace\_cta-android-test-7777dcd auf 7777dcd0…)`.
Die Ordner früherer Testbuilds (`_cta-android-test-288e340`, `_cta-android-test-304bb74`,
`_cta-android-test-c55ac2a`, `_cta-android-test-f4d82f4`) bleiben unberührt.

### B.2 Bauen, prüfen und mit der Referenz vergleichen

Der Block baut das Paket und führt Tests und Lint aus. Danach prüft er:
- das Quell-Manifest: `src/manifest.json` ist weiter die produktive Version 1.0.0 mit der
  produktiven ID;
- das Test-Manifest;
- den Inhalts-Fingerabdruck aller 42 Paketdateien.

```powershell
. {
  if ($ctaStop -or -not $wt) { Write-Host "STOPP: ein früherer Block ist gescheitert" -ForegroundColor Red; return }
  Set-Location $wt
  npm ci --ignore-scripts; if ($LASTEXITCODE -ne 0) { Stop-Cta "npm ci fehlgeschlagen" }
  node scripts/build-targets.mjs android-test; if ($LASTEXITCODE -ne 0) { Stop-Cta "Build fehlgeschlagen" }
  npm test; if ($LASTEXITCODE -ne 0) { Stop-Cta "Tests fehlgeschlagen" }
  npm run lint; if ($LASTEXITCODE -ne 0) { Stop-Cta "Lint fehlgeschlagen" }
  npx web-ext lint --source-dir dist/targets/android-test; if ($LASTEXITCODE -ne 0) { Stop-Cta "web-ext lint fehlgeschlagen" }
  node -e "const s=require('./src/manifest.json'),m=require('./dist/targets/android-test/manifest.json');const src=s.version==='1.0.0'&&s.browser_specific_settings.gecko.id==='{f587432b-b553-483e-b08d-4feac6378113}';const t=m.browser_specific_settings.gecko.id==='{51e386f1-3428-4a4a-9485-4ce1605e9c78}'&&m.name==='Compact TOTP Authenticator (Android-Test)'&&!!m.browser_specific_settings.gecko_android&&m.version==='1.0.0.5'&&m.permissions.join()==='storage,alarms,activeTab'&&!m.host_permissions&&!m.content_scripts;console.log('Quell-Manifest 1.0.0, produktive ID: '+(src?'ja':'NEIN'));console.log('Test-Manifest (Test-ID, Name, 1.0.0.5, Rechte): '+(t?'ja':'NEIN'));process.exit(src&&t?0:1)"
  if ($LASTEXITCODE -ne 0) { Stop-Cta "Manifest falsch" }
  $global:root = (Resolve-Path dist/targets/android-test).Path
  [string[]]$lines = Get-ChildItem $root -Recurse -File -Force | ForEach-Object { $_.FullName.Substring($root.Length + 1).Replace('\', '/') + ' ' + (Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower() }
  [Array]::Sort($lines, [StringComparer]::Ordinal)
  $fp = [BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($lines -join "`n"))).Replace('-', '').ToLower()
  Add-Content dist/android-test-protokoll.txt "Inhalts-Fingerabdruck: $fp ($($lines.Count) Dateien)"
  if ($lines.Count -ne 42 -or $fp -ne "b0b766b1c9e0d4686cb2ab4ccb83b0a183937784fff703a678818bfb064ff26a") { Stop-Cta "Inhalt weicht ab ($($lines.Count) Dateien, $fp)" }
  Write-Host "ERGEBNIS B.2: OK (42 Dateien, Fingerabdruck b0b766b1…f26a, Quell- und Test-Manifest geprüft)" -ForegroundColor Green
}
```

**Erwartet:**
- Die Ausgaben von Tests und Lint stehen dazwischen.
- `Quell-Manifest 1.0.0, produktive ID: ja` und
  `Test-Manifest (Test-ID, Name, 1.0.0.5, Rechte): ja`.
- Am Ende: `ERGEBNIS B.2: OK (…)`.

**Referenz:** der Fingerabdruck aus Claudes zwei unabhängigen Builds desselben Commits, in zwei
sauberen Worktrees; beide Builds sind identisch.
- 42 Dateien, `b0b766b1c9e0d4686cb2ab4ccb83b0a183937784fff703a678818bfb064ff26a`.
- `manifest.json` allein: SHA-256 `d16bdd8dac60319b7f8e985a0e41df566ca7a26323d98c620c780ad12d7743e9`.

### B.3 Unsigniertes Paket und Prüfsumme

```powershell
. {
  if ($ctaStop -or -not $root) { Write-Host "STOPP: ein früherer Block ist gescheitert" -ForegroundColor Red; return }
  Set-Location $wt
  npx web-ext build --source-dir dist/targets/android-test --artifacts-dir dist/android-test --filename cta-android-test-unsigned.zip --overwrite-dest
  if ($LASTEXITCODE -ne 0) { Stop-Cta "web-ext build fehlgeschlagen" }
  $unsignedHash = (Get-FileHash dist/android-test/cta-android-test-unsigned.zip -Algorithm SHA256).Hash
  Add-Content dist/android-test-protokoll.txt "Unsigniert SHA-256: $unsignedHash"
  Write-Host "ERGEBNIS B.3: OK (unsigniert SHA-256 $unsignedHash)" -ForegroundColor Green
}
```

### B.4 Signieren (nur Ralf, Kanal unlisted)

Die Zugangsdaten werden nur abgefragt und am Ende des Blocks wieder entfernt. Sie erscheinen
nicht im Protokoll.

```powershell
. {
  if ($ctaStop -or -not $root) { Write-Host "STOPP: ein früherer Block ist gescheitert" -ForegroundColor Red; return }
  Set-Location $wt
  if (Test-Path dist/android-test-signed/*.xpi) { Stop-Cta "dist/android-test-signed enthält schon eine .xpi (nicht überschreiben; melden)" }
  $env:WEB_EXT_API_KEY = Read-Host "AMO JWT-Issuer"
  $env:WEB_EXT_API_SECRET = [System.Net.NetworkCredential]::new("", (Read-Host "AMO JWT-Secret" -AsSecureString)).Password
  try {
    npx web-ext sign --channel unlisted --source-dir dist/targets/android-test --artifacts-dir dist/android-test-signed --approval-timeout 900000
    $signExit = $LASTEXITCODE
  } finally {
    Remove-Item Env:WEB_EXT_API_KEY, Env:WEB_EXT_API_SECRET -ErrorAction SilentlyContinue
  }
  if ($signExit -ne 0) { Stop-Cta "Signierung fehlgeschlagen (Ausgabe ohne Zugangsdaten melden)" }
  $n = @(Get-ChildItem dist/android-test-signed/*.xpi).Count
  if ($n -ne 1) { Stop-Cta "$n signierte .xpi in dist/android-test-signed (erwartet: genau eine)" }
  Write-Host "ERGEBNIS B.4: OK (eine signierte .xpi)" -ForegroundColor Green
}
```

**Ergebnis:**
- Erwartet wird genau eine `.xpi` in `dist\android-test-signed\`.
- **Statusdatei:** `web-ext sign` legt dabei die Datei `.amo-upload-uuid` im Quellordner
  `dist\targets\android-test\` an (web-ext 10.8.0). Sie gehört nicht zum Produkt und steht nicht in
  der `.xpi`. B.5 lässt sie beim Vergleich aus und nennt sie.
- **Zeitüberschreitung:** Dauert die automatische Prüfung länger als 15 Minuten, bricht der Befehl
  mit `STOPP` ab.
  1. Die signierte Datei später im AMO Developer Hub beim nicht gelisteten Add-on herunterladen.
  2. Sie als einzige `.xpi` in `dist\android-test-signed\` ablegen.
  3. In derselben Sitzung `$global:ctaStop = $false` eingeben und mit B.5 weitermachen.
- **Version:** AMO nimmt jede Version eines Add-ons nur einmal an, auch nach dem Löschen. Das
  Test-Add-on hat `1.0.0`, `1.0.0.2`, `1.0.0.3` und `1.0.0.4` schon. Dieser Build hat deshalb
  `1.0.0.5` (Build-Ziel `android-test`, `ANDROID_TEST_BUILD = 5`). Meldet AMO trotzdem „Version already
  exists“: `STOPP`, nichts ändern und die Ausgabe ohne Zugangsdaten melden.

### B.5 Signierte Datei kontrollieren und Prüfsumme festhalten

AMO kann `manifest.json` beim Signieren umformatieren (bei 0.9.x beobachtet: die letzte
Zeilenumschaltung fehlte). Deshalb prüft dieser Block:
- **Quellordner unverändert:** Fingerabdruck wie in B.2, ohne die web-ext-Statusdateien
  `.amo-upload-uuid` und `.web-extension-id`.
- **Manifest:** `manifest.json` der `.xpi` **inhaltlich** gleich dem geprüften Build, also alle
  Schlüssel und Werte, unabhängig von Leerzeichen und Reihenfolge.
- **Dateien:** alle anderen 41 Dateien Byte für Byte gleich.
- **Signatur:** AMOs Signaturdateien in `META-INF/` sind vorhanden.
- **Nichts zusätzlich:** keine weiteren Dateien in der `.xpi`, auch keine Statusdatei.

```powershell
. {
  if ($ctaStop -or -not $root) { Write-Host "STOPP: ein früherer Block ist gescheitert" -ForegroundColor Red; return }
  Set-Location $wt
  $xpis = @(Get-ChildItem dist/android-test-signed/*.xpi)
  if ($xpis.Count -ne 1) { Stop-Cta "$($xpis.Count) signierte .xpi gefunden (erwartet: genau eine)" }
  $global:xpi = $xpis[0].FullName
  $signedHash = (Get-FileHash $xpi -Algorithm SHA256).Hash
  $state = @('.amo-upload-uuid', '.web-extension-id')
  $src = @{}; $ignored = @()
  Get-ChildItem $root -Recurse -File -Force | ForEach-Object { $rel = $_.FullName.Substring($root.Length + 1).Replace('\', '/'); if ($state -contains $rel) { $ignored += $rel } else { $src[$rel] = [System.IO.File]::ReadAllBytes($_.FullName) } }
  $sha = [System.Security.Cryptography.SHA256]::Create()
  [string[]]$lines = $src.Keys | ForEach-Object { $_ + ' ' + [BitConverter]::ToString($sha.ComputeHash($src[$_])).Replace('-', '').ToLower() }
  [Array]::Sort($lines, [StringComparer]::Ordinal)
  $fp = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($lines -join "`n"))).Replace('-', '').ToLower()
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $z = [System.IO.Compression.ZipFile]::OpenRead($xpi)
  $inXpi = @{}; foreach ($e in $z.Entries | Where-Object { -not $_.FullName.EndsWith('/') }) { $s = $e.Open(); $m = New-Object System.IO.MemoryStream; $s.CopyTo($m); $s.Close(); $inXpi[$e.FullName] = $m.ToArray() }
  $z.Dispose()
  if (-not $inXpi.ContainsKey('manifest.json')) { Stop-Cta "keine manifest.json in der .xpi" }
  $sig = '^META-INF/(manifest\.mf|mozilla\.sf|mozilla\.rsa|cose\.manifest|cose\.sig)$'
  $changed = @($src.Keys | Where-Object { $_ -ne 'manifest.json' -and (-not $inXpi.ContainsKey($_) -or [BitConverter]::ToString($sha.ComputeHash($inXpi[$_])) -ne [BitConverter]::ToString($sha.ComputeHash($src[$_]))) })
  $extra = @($inXpi.Keys | Where-Object { -not $src.ContainsKey($_) -and $_ -notmatch $sig })
  [System.IO.File]::WriteAllBytes("$PWD/dist/signed-manifest.json", $inXpi['manifest.json'])
  $mcheck = node -e "const fs=require('fs'),u=require('util');const a=JSON.parse(fs.readFileSync(process.argv[1],'utf8')),b=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));const same=u.isDeepStrictEqual(a,b),g=b.browser_specific_settings.gecko,id=g.id==='{51e386f1-3428-4a4a-9485-4ce1605e9c78}'&&b.name==='Compact TOTP Authenticator (Android-Test)'&&b.version==='1.0.0.5';console.log('Manifest inhaltlich gleich: '+(same?'ja':'NEIN'));console.log('Test-ID, Name, Version '+b.version+': '+(id?'ja':'NEIN'));console.log('Manifest-Bytes: '+(fs.readFileSync(process.argv[1]).equals(fs.readFileSync(process.argv[2]))?'identisch':'von AMO umformatiert (zulaessig bei inhaltlich gleich)'));process.exit(same&&id?0:1)" "$root/manifest.json" dist/signed-manifest.json
  $manifestOk = $LASTEXITCODE -eq 0
  $mcheck | ForEach-Object { Write-Host $_ }
  $checks = [ordered]@{
    "Quellordner unverändert (42 Dateien, Fingerabdruck wie B.2)" = $lines.Count -eq 42 -and $fp -eq "b0b766b1c9e0d4686cb2ab4ccb83b0a183937784fff703a678818bfb064ff26a"
    "Manifest inhaltlich gleich, Test-ID, 1.0.0.5" = $manifestOk
    "Signaturdateien (META-INF)" = $inXpi.ContainsKey('META-INF/mozilla.rsa') -and $inXpi.ContainsKey('META-INF/cose.sig')
    "Alle anderen 41 Dateien byte-identisch" = $changed.Count -eq 0
    "Keine zusaetzlichen Dateien in der .xpi" = $extra.Count -eq 0
  }
  $checks.GetEnumerator() | ForEach-Object { Write-Host ("{0}: {1}" -f $_.Key, $(if ($_.Value) { 'ja' } else { 'NEIN' })) }
  if ($ignored.Count) { Write-Host "Statusdatei von web-ext ignoriert (nicht in der .xpi, kein Produktbestandteil): $($ignored -join ', ')" }
  Add-Content dist/android-test-protokoll.txt "Signiert: $(Split-Path $xpi -Leaf)`nSigniert SHA-256: $signedHash`n$($mcheck -join "`n")`nKontrollen: $(($checks.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }) -join '; ')`nIgnoriert: $($ignored -join ', ')"
  if ($changed.Count -or $extra.Count) { Write-Host "Abweichend: $(($changed + $extra) -join ', ')" -ForegroundColor Red }
  if (@($checks.Values | Where-Object { -not $_ }).Count) { Stop-Cta "Kontrolle der signierten Datei gescheitert; die Datei NICHT installieren" }
  Write-Host "Signiert SHA-256: $signedHash"
  Write-Host "ERGEBNIS B.5: OK (signierte Datei geprüft, darf installiert werden)" -ForegroundColor Green
}
```

**Erwartet:**
- `Manifest inhaltlich gleich: ja` und `Test-ID, Name, Version 1.0.0.5: ja`.
- `Manifest-Bytes: identisch` oder `von AMO umformatiert (…)`; beides ist zulässig.
- Die fünf Kontrollen jeweils mit `ja`.
- Höchstens der Hinweis `Statusdatei von web-ext ignoriert (…): .amo-upload-uuid`.
- `Signiert SHA-256: …` (64 Zeichen) und zum Schluss `ERGEBNIS B.5: OK (…)`.

**Stopp:** jede `STOPP`-Zeile oder eine fehlende `ERGEBNIS B.5: OK`-Zeile. Die Datei dann
**nicht** installieren.

## C. Installation am Gerät

**Quelle:** [Installing self-distributed extensions – Install from file on Android](https://extensionworkshop.com/documentation/publish/install-self-distributed/)

0. **Vorherigen Testbuild entfernen** (falls installiert): Menü (⋮) → Erweiterungen →
   „Compact TOTP Authenticator (Android-Test)“ → Entfernen. Damit beginnt der Test mit leerem
   Tresor; der Test-Tresor enthält nur synthetische Daten.
1. Firefox **Beta** oder **Nightly** aus dem Play Store installieren und öffnen. Den
   Willkommensbildschirm abschließen, **nicht** bei Sync anmelden.
2. Die `.xpi` aufs Gerät bringen, auf **einem** der beiden Wege:
   - **USB-Dateiübertragung:** die Datei aus `dist\android-test-signed\` in den Ordner `Download`
     des Geräts kopieren und in `cta-android-test-5.xpi` umbenennen.
   - **adb** (USB-Debugging am Gerät eingeschaltet), in derselben PowerShell-Sitzung:

     ```powershell
     adb devices
     adb push $xpi /sdcard/Download/cta-android-test-5.xpi
     ```
3. In Firefox: **Einstellungen → Über Firefox Beta** (bzw. Nightly) → fünfmal schnell auf das Logo
   tippen.
4. Zurück zu **Einstellungen** → **Erweiterung aus Datei installieren** („Install Extension from
   File“) → `Download/cta-android-test-5.xpi` → **Hinzufügen**.
5. Kontrolle: **Menü (⋮) → Erweiterungen** zeigt „Compact TOTP Authenticator (Android-Test)“;
   in den Details der Erweiterung steht Version **1.0.0.5**.

## D. Gerätetest (der Reihe nach)

Ergebnis je Schritt: **OK / Fehler / nicht getestet**. Bei einem Fehler eine kurze Beschreibung und
ein Bildschirmfoto, **nie** mit sichtbarem Schlüssel.

**Abnahme für diesen Build (Pflicht: neu G-6g, G-6h, G-6i, G-6j; dazu G-1a, G-3, G-3b, G-6, G-6a, G-6c, G-6d, G-6e,
G-6f, G-21):**
0. **Neu in 1.0.0.5 (G-6g bis G-6j):**
   - Bildschirmausschnitte A → B → A, gestartet auch von der Einstellungsseite.
   - Sichtbare Meldung, wenn im Ausschnitt kein Code ist.
   - Kein zweites Konto auf allen fünf Wegen.
   - Sicherer Umgang mit einem weitergeleiteten oder geschlossenen Webseiten-Tab.
1. **Einstieg (G-1a):** Das Antippen von „QR-Code scannen“ öffnet **keinen** System-Wähler. Es
   erscheinen zuerst die vier CTA-Karten.
2. **Kamera-Foto (G-3, G-3b):**
   - Nach „Foto aufnehmen“ zeigt Firefox seine Auswahl Kamera/Dateien. Das ist eine bekannte
     Firefox-Grenze und kein Fehler; bitte genau notieren, was erscheint.
   - Danach wird ein Foto von Code A **und** ein Foto von Code B erkannt.
3. **Vorhandene Bilder:**
   - Bilder mit beiden Codes werden erkannt (G-6).
   - Das ursprüngliche Original-JPEG wird erkannt (G-6c).
   - Das bisher gescheiterte Foto von Code B wird erkannt (G-6e).
4. **Bildschirmausschnitt (G-6a, G-6f):**
   - Er läuft **ohne** Kamera- oder Dateiwähler.
   - Die ganze Aufnahme ist zu sehen.
   - Ein Finger zieht den Rahmen; zwei Finger verschieben und zoomen, ohne Moduswechsel und ohne
     ungewollten Rahmen.
   - „Ansicht zurücksetzen“ stellt die Ausgangsansicht her.
   - Der gezoomt gewählte Code wird richtig erkannt.
5. **Kontozeilen (G-21):**
   - Name über bis zu zwei Zeilen, darunter der **vollständige** 6- oder 8-stellige Code, rechts
     das Kopier-Symbol.
   - Zwei Konten desselben Anbieters sind unterscheidbar.
   - Auch bei größter Schrift ist nichts abgeschnitten.
6. **Vorschau (G-3, G-4, G-5):** Jede Vorschau zeigt die richtigen Kontodaten und den Schlüssel
   maskiert. Gespeichert wird erst nach „Konto hinzufügen“.
7. **Abbrechen und Wiederholen (G-6d):**
   - Nach „Zurück“ im Wähler oder einer Fehlermeldung ist die Auswahl sofort wieder benutzbar.
   - Nichts hängt, und es entsteht **kein** ungewolltes Konto.
8. **Erkennungszeit** (vom Bestätigen des Fotos bzw. Antippen der Datei bis zur sichtbaren
   Vorschau, Stoppuhr eines zweiten Geräts; G-3a, G-6, G-6c, G-6e):
   - Screenshot höchstens 3 Sekunden;
   - 12-MP-Foto höchstens 5 Sekunden;
   - länger ist kein Abbruch, aber bitte genau notieren.

**Die beiden Original-Fotos vom 2026-12-01 (nur am Gerät, nicht ins Repository):**

| Foto | Größe | SHA-256 (am Rechner mit `Get-FileHash`) |
|---|---|---|
| **Foto A** = das ursprünglich gescheiterte G-6c-JPEG, Code A | 6.265.216 Bytes, EXIF-Ausrichtung 6 | `27cca46ee71b0b154781b32c8d13fb50d6bfe2ecbfdb9406f8d83a7c93af5a71` |
| **Foto B**, Code B, scheiterte in `1.0.0.3` | 5.953.123 Bytes, EXIF-Ausrichtung 6 | `aa07b0a8ccdc180f7514963f94c2352807c5574487998b6596dd54fff6f108c6` |

Foto A und das G-6c-JPEG sind laut Größe und Prüfsumme dieselbe Datei. Deshalb deckt G-6c beide
ab.

| Nr. | Schritt | Erwartung |
|---|---|---|
| G-0 | Gerät (Hersteller, Modell), Android-Version, Firefox-Variante und -Version notieren (Einstellungen → Über Firefox) | Notiert; „Erweiterung aus Datei installieren“ war vorhanden |
| G-1 | Eine beliebige Webseite öffnen → Menü (⋮) → Erweiterungen → „Compact TOTP Authenticator (Android-Test)“ | Overlay öffnet sich mit „Einrichten“. Anzahl der Taps notieren |
| G-1a | **Einstieg (Pflicht):** nach G-2 im Overlay auf „QR-Code scannen“ tippen (Symbol neben Schloss und Zahnrad) | **Kein** Android-Dialog („Aktion auswählen“, Kamera, Dateien). Es erscheinen die vier CTA-Karten „Foto aufnehmen“, „Bild auswählen“, „Bildschirmausschnitt erfassen“, „Link einfügen“. Es gibt **keine** Karte „Kamera verwenden“. „Zurück“ führt zur Kontoliste |
| G-2 | Einstellungen öffnen, Tresor mit `Geraetetest-2026-synthetisch` einrichten | Tresor angelegt, entsperrt |
| G-3 | **Kamera-Foto, nur Code A (Pflicht):** Overlay → „QR-Code scannen“ → **„Foto aufnehmen“** → Firefox zeigt seine Auswahl (Kamera/Dateien bzw. Kamera/Medien) → „Kamera“ → **nur Code A** der Testkarte fotografieren (Code B abdecken oder nah heran) → bestätigen | Der Auswahl-Dialog stammt von Firefox (er lässt sich nicht umgehen); bitte die Einträge notieren. Danach öffnet sich die Einstellungsseite mit der Vorschau: Name „CTA Test A (geraetetest@example.test)“, SHA-1, 6 Stellen, 30, Schlüssel maskiert, **noch nichts gespeichert**. **Nicht** erlaubt: „im Bild wurde kein QR-Code gefunden“ |
| G-3a | **Erkennungszeit Kamera:** G-3 noch zweimal ausführen (jeweils „Abbrechen“), die Zeit vom Tippen auf das Häkchen der Kamera-App bis zur Vorschau stoppen | Drei Zeiten notieren (G-3 und zweimal G-3a) |
| G-3b | **Kamera-Foto, nur Code B (Pflicht):** wie G-3, aber **nur Code B** fotografieren (Code A abdecken) | Vorschau „CTA Test B (geraetetest)“, SHA-256, 8 Stellen, 60, Schlüssel maskiert; „Abbrechen“. Gelingt es erst beim zweiten Foto, beide Versuche notieren |
| G-4 | In der Vorschau „Schlüssel zeigen“, dann „Schlüssel verbergen“, dann **„Abbrechen“** | Vorschau verschwindet, „Verworfen. Es wurde nichts gespeichert.“; kein neues Konto in der Liste |
| G-5 | G-3 wiederholen und diesmal **„Konto hinzufügen“** | Konto „CTA Test A …“ erscheint in der Liste und im Overlay |
| G-6 | **Vorhandene Bilder mit beiden Codes (Pflicht):** zwei Bilder, auf denen die **ganze** Testkarte zu sehen ist: (a) ein Bildschirmfoto der Testkarte (in Firefox Beta geöffnet), (b) ein Foto der Testkarte mit der normalen Kamera-App (JPEG). Overlay → „QR-Code scannen“ → **„Bild auswählen“** → Bild (a) → Zeit bis zur Vorschau stoppen → „Abbrechen“. Dasselbe mit Bild (b). Zum Schluss noch einmal (a) und **„Konto hinzufügen“**, wenn Code B erscheint | Notieren, welcher Dialog sich nach „Bild auswählen“ öffnet. Erwartet ist eine Dateiauswahl **ohne** Kamera-Angebot. Zeigt Android eine App-Auswahl, die Einträge notieren und ein Bildschirmfoto machen. Bei (a) und (b) erscheint jeweils eine Vorschau mit „CTA Test A“ (SHA-1, 6, 30) oder „CTA Test B“ (SHA-256, 8, 60), Schlüssel maskiert. Welcher Code erscheint, bitte notieren |
| G-6a | **Bildschirmausschnitt (Pflicht):** die **ganze** Testkarte (beide Codes, Code B unten) in Firefox Beta als Seite oder Bild öffnen → Menü (⋮) → Erweiterungen → CTA → „QR-Code scannen“ → **„Bildschirmausschnitt erfassen“** | **Kein Kamera- oder Dateiwähler.** Oben eine kompakte Leiste (Hinweis „1 Finger: Rahmen ziehen. 2 Finger: verschieben, zoomen …“, drei Knöpfe), darunter die **ganze** Aufnahme einschließlich Code B. Weiter mit G-6f |
| G-6f | **Gesten im Ausschnitt (Pflicht), in der Ansicht aus G-6a:** (1) mit **einem** Finger einen Rahmen beginnen und, noch während der Finger liegt, einen **zweiten** Finger aufsetzen; (2) mit **zwei** Fingern auf Code B **zoomen** (spreizen) und **verschieben**; (3) „Ansicht zurücksetzen“; (4) noch einmal auf Code B zoomen und mit **einem** Finger einen Rahmen um Code B ziehen → „Auswahl scannen“ | (1) Der angefangene Rahmen verschwindet, es wird **nichts** gescannt. (2) Die Aufnahme vergrößert und bewegt sich, kein Rahmen entsteht, die Webseite dahinter scrollt nicht, die Aufnahme verschwindet nie ganz. (3) Die ganze Aufnahme ist wieder zu sehen, der Knopf verschwindet. (4) Maskierte Vorschau **CTA Test B**, SHA-256, 8, 60; „Abbrechen“ speichert nichts. Auch quer halten (G-14) und dabei einmal (2) wiederholen |
| G-6b | **Link einfügen:** Overlay → „QR-Code scannen“ → „Link einfügen“ | Die Einstellungsseite öffnet sich mit dem Feld „otpauth://-Link“ im Fokus (weiter mit G-7) |
| G-6c | **Ursprünglich gescheitertes Original-JPEG = Foto A (Pflicht):** das Foto von Code A (6.265.216 Bytes, EXIF-Ausrichtung 6), das in `1.0.0.2` „kein QR-Code gefunden“ ergab → „QR-Code scannen“ → „Bild auswählen“ → dieses Bild; Zeit stoppen | Vorschau „CTA Test A“, SHA-1, 6 Stellen, 30, Schlüssel maskiert. Zeit notieren |
| G-6d | **Abbrechen und Wiederholen (Pflicht):** Anzahl der Konten in der Liste notieren → „QR-Code scannen“ → „Bild auswählen“ → im Wähler **Zurück** → dieselbe Karte noch einmal → wieder Zurück; dann „Foto aufnehmen“ → Zurück → noch einmal; dann ein Bild **ohne** QR-Code wählen; dann eine Vorschau mit „Abbrechen“ schließen; dann zweimal schnell hintereinander auf eine Karte tippen | Nach jedem Zurück steht wieder die CTA-Auswahl da, mit dem Hinweis „Kein Bild ausgewählt“. Jede Karte öffnet ihren Dialog erneut. Beim Bild ohne Code erscheint eine Fehlermeldung, danach ist die Auswahl sofort wieder benutzbar. Nichts hängt. Am Ende ist die Anzahl der Konten **unverändert** |
| G-6e | **Bisher gescheitertes Foto B (Pflicht):** das Foto von Code B (5.953.123 Bytes, EXIF-Ausrichtung 6), das in `1.0.0.3` „kein QR-Code gefunden“ ergab → „QR-Code scannen“ → „Bild auswählen“ → dieses Bild; Zeit stoppen | Vorschau „CTA Test B“, SHA-256, 8 Stellen, 60, Schlüssel maskiert. Zeit notieren; „Abbrechen“ |
| G-6g | **Ausschnitte A → B → A (Pflicht):** Testkarte (beide Codes) in Firefox Beta öffnen → CTA → „QR-Code scannen“ → „Bildschirmausschnitt erfassen“ → Rahmen um **Code A** → „Auswahl scannen“ → Vorschau „Abbrechen“. Dann auf der Einstellungsseite (Bereich „2FA-Einträge“) die Karte **„Bildschirmausschnitt erfassen“** antippen → Rahmen um **Code B** → scannen → „Abbrechen“. Noch einmal die Karte → mit zwei Fingern zoomen, verschieben, „Ansicht zurücksetzen“ → Rahmen um **Code A** → scannen | Die Karte ist auf der Einstellungsseite sichtbar. Nach jedem Antippen wechselt Firefox kurz zur Testkarte und zurück, dann zeigt die Ansicht die Testkarte erneut, ohne das Erweiterungsmenü. Jede Vorschau zeigt den gewählten Code: A (SHA-1, 6, 30), B (SHA-256, 8, 60), A |
| G-6h | **Kein Code im Ausschnitt (Pflicht):** in der Ausschnitt-Ansicht einen Rahmen nur um weiße Fläche ziehen → „Auswahl scannen“ | In der Ansicht selbst steht kurz „Auswahl wird gelesen …“, dann „In der Auswahl wurde kein QR-Code gefunden …“. Die Ansicht bleibt offen; ein neuer Rahmen um einen Code funktioniert sofort |
| G-6i | **Keine doppelten Konten (Pflicht):** CTA Test A ist gespeichert (G-5). Anzahl der Konten notieren. Code A noch einmal über (1) Bildschirmausschnitt, (2) „Bild auswählen“ (Foto A), (3) „Foto aufnehmen“, (4) „Link einfügen“ (Link A unten) einlesen; (5) im Bereich „Konto manuell hinzufügen“ ein Konto mit beliebigem Namen und dem Schlüssel `INKECLKTLFHFISCFKREUGLKEIVLESQ2FFVAQ` speichern. Zum Schluss einen **neuen** Code (Link B, falls noch nicht gespeichert) einlesen und zweimal schnell auf „Konto hinzufügen“ tippen | (1)–(4): Die Vorschau zeigt „Dieses Konto ist bereits gespeichert als „CTA Test A …“. Es wird kein zweiter Eintrag angelegt.“, „Konto hinzufügen“ ist ausgegraut. (5): Meldung „… dieses Konto ist bereits gespeichert …; es wurde kein neuer Eintrag angelegt“. Der neue Code wird genau **einmal** angelegt. Anzahl der Konten am Ende: vorher + 1. Kein Schlüssel ist in einer Meldung zu sehen |
| G-6j | **Webseiten-Tab weitergeleitet oder geschlossen (Pflicht):** nach G-6g im Tab der Testkarte eine **andere** Seite öffnen (z. B. `https://example.com`) → zur Einstellungsseite wechseln → Karte „Bildschirmausschnitt erfassen“ antippen. Dann „Zur Webseite wechseln“ antippen, zurück zur Einstellungsseite. Danach den Tab der anderen Seite **schließen** → Karte noch einmal antippen | Nach dem Weiterleiten: **keine** Aufnahme von example.com, keine Ausschnitt-Ansicht; Meldung „Die Webseite kann nicht erneut erfasst werden (sie wurde geändert oder geschlossen) …“ und Knopf „Zur Webseite wechseln“, der zum Tab wechselt. Nach dem Schließen: keine Aufnahme; Meldung „Für einen Bildschirmausschnitt CTA auf der Webseite mit dem QR-Code öffnen …“ |
| G-7 | Link A aus der Tabelle unten in das Feld „otpauth://-Link“ einfügen → „Link lesen“ | Vorschau korrekt; „Abbrechen“ (Konto A existiert schon) |
| G-8 | `https://example.com` einfügen → „Link lesen“ | Fehlermeldung, keine Vorschau |
| G-9 | **Touch:** Overlay öffnen, einmal auf „CTA Test A“ tippen | Sofort Häkchen und „Code kopiert“ |
| G-10 | **Zwischenablage:** Adressleiste antippen → lange drücken → Einfügen. Mit dem Code im Overlay vergleichen | Eingefügt ist **genau** der angezeigte Code (6 Ziffern, ohne Leerzeichen) |
| G-11 | **Langer Name:** manuell ein Konto „Synthetische Organisation mit sehr langem Kontonamen für die Abteilung Rechnungswesen“ mit dem Schlüssel `JBSWY3DPEHPK3PXP` anlegen (Bereich „Konto manuell hinzufügen“ aufklappen). Im Overlay lange auf diese Zeile drücken | Die Zeile zeigt den vollen Namen; **kein** Häkchen, keine Kopiervorschau von Android. Danach ein normaler Tap: kopiert |
| G-12 | Im manuellen Bereich einen Namen tippen, Bereich zu- und wieder aufklappen; ebenso bei offener QR-Vorschau | Eingabe und Vorschau bleiben erhalten |
| G-21 | **Kontozeilen (Pflicht):** zusätzlich zwei Konten manuell anlegen: „Example Mail (alice@example.test)“ mit Schlüssel `JBSWY3DPEHPK3PXP` und „Example Mail (bob@example.test)“ mit Schlüssel `JBSWY3DPEHPK3PXQ`. Dann das Overlay öffnen (Konten CTA Test A, CTA Test B, die beiden Example-Mail-Konten, der lange Name aus G-11) | Jede Zeile: Name oben (höchstens zwei Zeilen, langer Name endet mit „…“), darunter der **vollständige** Code (6 Ziffern, bei CTA Test B 8 Ziffern), rechts das Kopier-Symbol. Die beiden Example-Mail-Konten sind an „alice“ und „bob“ zu unterscheiden. Tippen kopiert, langes Drücken zeigt den vollen Namen. Bildschirmfoto |
| G-13 | **Schmaler Bildschirm:** Android-Einstellungen → Display → „Anzeigegröße“ und „Schriftgröße“ auf das Maximum → Overlay (mit den Konten aus G-21), CTA-Einstellungen und einmal den Bildschirmausschnitt (G-6a) öffnen | Keine waagerechte Scrollleiste, keine abgeschnittenen Knöpfe oder Beschriftungen; in jeder Kontozeile der **vollständige** Code (auch 8 Ziffern); der Ausschnitt zeigt die ganze Aufnahme. Danach zurückstellen |
| G-14 | **Drehung:** Gerät quer halten (Overlay und Einstellungen), dann wieder hoch | Lesbar; quer zwei Spalten, wenn breit genug |
| G-15 | **Sprache:** Android-Systemsprache Deutsch (falls nicht schon), Overlay und Einstellungen ansehen | Deutsche Texte, nichts abgeschnitten |
| G-16 | Schloss im Overlay antippen, Overlay neu öffnen; falsches Passwort | Gesperrt; das falsche Passwort wird abgelehnt |
| G-17 | **Hintergrund lang:** Auto-Sperre 1 Minute → Home → 2 Minuten warten → Overlay | Gesperrt |
| G-18 | **Hintergrund kurz:** Auto-Sperre 15 Minuten → 30 Sekunden andere App → zurück | Noch entsperrt |
| G-19 | **Browser-Neustart:** Android-Einstellungen → Apps → Firefox Beta/Nightly → „Beenden erzwingen“ → neu öffnen → Overlay | Gesperrt; nach dem Entsperren sind alle Konten da |
| G-20 | **PBKDF2-Zeit:** direkt nach G-19 das erste Entsperren stoppen (Tippen auf „Entsperren“ bis die Codes erscheinen); dann sperren und erneut entsperren; dann ein falsches Passwort | Drei Zeiten notieren. Erwartet: das erste und das falsche etwa gleich lang (0,5–3 s), das zweite deutlich kürzer (Firefox-Zwischenspeicher, siehe UNLOCK-TIMING.md) |

**Links zum Einfügen (synthetisch, wie Testkarte):**

```text
otpauth://totp/CTA%20Test%20A:geraetetest%40example.test?secret=INKECLKTLFHFISCFKREUGLKEIVLESQ2FFVAQ&issuer=CTA%20Test%20A
otpauth://totp/CTA%20Test%20B:geraetetest?secret=INKECLKTLFHFISCFKREUGLKEIVLESQ2FFVBA&issuer=CTA%20Test%20B&algorithm=SHA256&digits=8&period=60
```

## E. Rückmeldung (bitte genau diese Angaben)

1. **Inhalt von `dist\android-test-protokoll.txt`:** Commit, Inhalts-Fingerabdruck,
   Prüfsummen, Manifest-Kontrollen und Kontrollen (Version 1.0.0.5).
   Die Datei enthält keine Zugangsdaten.
2. **Gerät und Software aus G-0:** Hersteller und Modell, Android-Version, Firefox-Variante und
   -Version.
3. **Die Tabelle G-0 bis G-21** (mit G-1a, G-3a, G-3b, G-6a bis G-6j), mit OK / Fehler / nicht getestet und einer
   Kurzbeschreibung bei Fehlern.
4. **Messwerte:**
   - Taps aus G-1;
   - Erkennungszeiten in Sekunden: drei aus G-3/G-3a, eine aus G-3b, je eine für Bild (a) und (b) aus G-6, je eine aus G-6c und G-6e;
   - welcher Code bei G-6 (a) und (b) erschien (A oder B);
   - drei Zeiten aus G-20 in Sekunden;
   - der eingefügte Text aus G-10 im Vergleich zum angezeigten Code; die synthetischen Codes darf
     man nennen.
5. **Dialoge (G-1a, G-3, G-6):**
   - Erschien nach „QR-Code scannen“ irgendein Android-Dialog vor den CTA-Karten (G-1a)?
   - Welche Dialoge kamen nach „Foto aufnehmen“ (G-3) und nach „Bild auswählen“ (G-6)? Bei einer
     App-Auswahl die Einträge und ein Bildschirmfoto.
   - Kam eine Berechtigungsabfrage, und von wem: Firefox oder Kamera-App?
   - Wie viele Schritte waren es bis zur Vorschau?
6. **Bildschirmfotos** (nur synthetische Daten, kein sichtbarer Schlüssel):
   - die Vorschau aus G-3 und G-3b;
   - der Ausschnitt aus G-6a und eine gezoomte Ansicht aus G-6f;
   - die Meldung aus G-6h, die Duplikat-Vorschau aus G-6i und die Meldung aus G-6j;
   - die Kontozeilen aus G-21 und bei größter Schrift aus G-13;
   - G-11 mit langem Druck;
   - G-13 schmal;
   - G-14 quer.
7. **Auffälligkeiten:** Fehlermeldungen im Wortlaut, Abstürze, unerwartete Dialoge, und die
   Ausgabe von `web-ext sign` bei Problemen, ohne Zugangsdaten.

## F. Aufräumen

**Am Gerät:**
- Erweiterung entfernen: Menü → Erweiterungen → Erweiterung → Entfernen.
- Die Bildschirmfotos der Testkarte und `Download/cta-android-test-5.xpi` löschen.
- Firefox Beta oder Nightly bei Bedarf deinstallieren.
- Anzeigegröße, Schriftgröße und Sprache zurückstellen.

**Am Rechner** (der signierte Build liegt nur im Worktree). Erst nach der Rückmeldung aufräumen.
Die Ordner der früheren Testbuilds (`_cta-android-test-288e340`, `_cta-android-test-304bb74`,
`_cta-android-test-c55ac2a`, `_cta-android-test-f4d82f4`) nur auf eigenen Wunsch entfernen.

```powershell
Set-Location C:\Workspace\compact-totp-authenticator
Copy-Item C:\Workspace\_cta-android-test-7777dcd\dist\android-test-protokoll.txt "$env:USERPROFILE\Documents\cta-android-test-5-protokoll.txt"
git worktree remove --force C:\Workspace\_cta-android-test-7777dcd
git worktree list
```

**Bei der adb-Variante zusätzlich:**

```powershell
adb shell rm /sdcard/Download/cta-android-test-5.xpi
```

Das nicht gelistete Test-Add-on im AMO Developer Hub bleibt bestehen. Es ist nicht öffentlich, und
ein Löschen ist nicht nötig.
