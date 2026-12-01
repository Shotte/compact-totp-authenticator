# CTA 1.1-B3 – Signiertes Android-Testpaket und Gerätetest

Status: **Kandidat für den dritten Testbuild: Version `1.0.0.3` aus Commit `c55ac2a` (Freigabe zur
Vorbereitung 2026-12-02).** Die Signierung führt ausschließlich Ralf aus, nach Prüfung des
Kandidaten.

Neu gegenüber `1.0.0.2`:
- **Decoder:** ZXing statt jsQR.
- **Bildaufbereitung:** CTA liest das Bild unskaliert und mittelt Flächen in JavaScript, statt mit
  der Canvas zu skalieren (siehe `docs/evidence/1.1-b3/QR-DECODER-EVALUATION.md` §6).
- **Bedienung:** Das Popup zeigt immer zuerst die vier CTA-Karten.

Vorhandene Testbuilds:
- Die signierten Testbuilds `1.0.0` (`288e340`, SHA-256 `f30ddfb1…54a0`) und `1.0.0.2` (`304bb74`,
  SHA-256 `6fff88d1…4507`) bleiben unverändert.
- Dieser Build entsteht in einem neuen Ordner und überschreibt keine vorhandene Datei.

Version `1.0.0.3`:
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

Alle Blöcke der Reihe nach in **einer** PowerShell-Sitzung ausführen und jeden Block vollständig
kopieren. Zeigt ein Block `STOPP`, nicht weitermachen und die Ausgabe melden.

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
Set-Location C:\Workspace\compact-totp-authenticator
git fetch origin
$commit = "c55ac2a28d7386096201b11b0cc84e1699710a80"
$wt = "C:\Workspace\_cta-android-test-c55ac2a"
if (Test-Path $wt) { Write-Host "STOPP: $wt existiert schon (Abschnitt F, Aufräumen)" } else {
  git worktree add --detach $wt $commit
  Set-Location $wt
  if ((git rev-parse HEAD) -ne $commit) { Write-Host "STOPP: falscher Commit" } elseif ((git status --porcelain).Length -gt 0) { Write-Host "STOPP: Worktree nicht sauber" } else { Write-Host "OK: Worktree $wt auf $commit" }
  New-Item -ItemType Directory -Force dist | Out-Null
  Set-Content dist/android-test-protokoll.txt "Commit: $commit`nDatum: $(Get-Date -Format o)`nNode: $(node --version)"
}
```

**Erwartet:** `OK: Worktree C:\Workspace\_cta-android-test-c55ac2a auf c55ac2a2…`.
Vorhandene Ordner `_cta-android-test-288e340` und `_cta-android-test-304bb74` (frühere Testbuilds)
bleiben unberührt.
**Stopp:** jede `STOPP`-Zeile oder eine Fehlermeldung von `git`.

### B.2 Bauen, prüfen und mit der Referenz vergleichen

```powershell
npm ci --ignore-scripts
node scripts/build-targets.mjs android-test
npm test; if ($LASTEXITCODE -ne 0) { Write-Host "STOPP: Tests fehlgeschlagen" } else { Write-Host "OK: Tests bestanden" }
npm run lint; if ($LASTEXITCODE -ne 0) { Write-Host "STOPP: Lint fehlgeschlagen" } else { Write-Host "OK: Lint" }
npx web-ext lint --source-dir dist/targets/android-test; if ($LASTEXITCODE -ne 0) { Write-Host "STOPP: web-ext lint fehlgeschlagen" } else { Write-Host "OK: web-ext lint" }
node -e "const m=require('./dist/targets/android-test/manifest.json'); const ok=m.browser_specific_settings.gecko.id==='{51e386f1-3428-4a4a-9485-4ce1605e9c78}' && /Android-Test/.test(m.name) && !!m.browser_specific_settings.gecko_android && m.version==='1.0.0.3' && m.permissions.join()==='storage,alarms,activeTab' && !m.host_permissions && !m.content_scripts; console.log(ok ? 'Manifest OK, Version ' + m.version : 'STOPP: Manifest falsch'); process.exit(ok?0:1)"
$root = (Resolve-Path dist/targets/android-test).Path
[string[]]$lines = Get-ChildItem $root -Recurse -File | ForEach-Object { $_.FullName.Substring($root.Length + 1).Replace('\', '/') + ' ' + (Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower() }
[Array]::Sort($lines, [StringComparer]::Ordinal)
$fp = [BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($lines -join "`n"))).Replace('-', '').ToLower()
if ($lines.Count -eq 41 -and $fp -eq "3c80541bba40fa7a85e2776a31c39f98b36ce2b9abc26c0b6431c4335697711c") { Write-Host "OK: Inhalt identisch mit der geprüften Referenz" } else { Write-Host "STOPP: Inhalt weicht ab ($($lines.Count) Dateien, $fp)" }
Add-Content dist/android-test-protokoll.txt "Inhalts-Fingerabdruck: $fp ($($lines.Count) Dateien)"
```

**Erwartet** (die Ausgaben von Tests und Lint stehen dazwischen):
- `OK: Tests bestanden`, `OK: Lint`, `OK: web-ext lint`;
- `Manifest OK, Version 1.0.0.3`;
- `OK: Inhalt identisch mit der geprüften Referenz`.

Der Fingerabdruck stammt aus Claudes Build desselben Commits in einem sauberen Worktree:
41 Dateien, `3c80541b…711c`; `manifest.json` allein hat SHA-256 `4655ded2…8a9f`.
**Stopp:** jede `STOPP`-Zeile.

### B.3 Unsigniertes Paket und Prüfsumme

```powershell
npx web-ext build --source-dir dist/targets/android-test --artifacts-dir dist/android-test --filename cta-android-test-unsigned.zip --overwrite-dest
$unsigned = (Get-Item dist/android-test/cta-android-test-unsigned.zip).FullName
$unsignedHash = (Get-FileHash $unsigned -Algorithm SHA256).Hash
Add-Content dist/android-test-protokoll.txt "Unsigniert SHA-256: $unsignedHash"
Write-Host "Unsigniert SHA-256: $unsignedHash"
```

### B.4 Signieren (nur Ralf, Kanal unlisted)

Die Zugangsdaten werden nur abgefragt und am Ende des Blocks wieder entfernt. Sie erscheinen
nicht im Protokoll.

```powershell
$env:WEB_EXT_API_KEY = Read-Host "AMO JWT-Issuer"
$env:WEB_EXT_API_SECRET = [System.Net.NetworkCredential]::new("", (Read-Host "AMO JWT-Secret" -AsSecureString)).Password
try {
  npx web-ext sign --channel unlisted --source-dir dist/targets/android-test --artifacts-dir dist/android-test-signed --approval-timeout 900000
  if ($LASTEXITCODE -ne 0) { Write-Host "STOPP: Signierung fehlgeschlagen (Ausgabe ohne Zugangsdaten melden)" }
} finally {
  Remove-Item Env:WEB_EXT_API_KEY, Env:WEB_EXT_API_SECRET -ErrorAction SilentlyContinue
}
Get-ChildItem dist/android-test-signed/*.xpi
```

**Ergebnis:**
- Erwartet wird eine `.xpi` in `dist\android-test-signed\`.
- Dauert die automatische Prüfung länger als 15 Minuten, bricht der Befehl ab. Die signierte Datei
  lässt sich dann später im AMO Developer Hub beim nicht gelisteten Add-on herunterladen und in
  `dist\android-test-signed\` ablegen.
- **Version:** AMO nimmt jede Version eines Add-ons nur einmal an, auch nach dem Löschen. Das
  Test-Add-on hat `1.0.0` und `1.0.0.2` schon. Dieser Build hat deshalb `1.0.0.3` (Build-Ziel
  `android-test`, `ANDROID_TEST_BUILD = 3`). Meldet AMO trotzdem „Version already exists“: `STOPP`,
  nichts ändern und die Ausgabe ohne Zugangsdaten melden.

### B.5 Signierte Datei kontrollieren und Prüfsumme festhalten

AMO kann `manifest.json` beim Signieren umformatieren (bei 0.9.x beobachtet: die letzte
Zeilenumschaltung fehlte). Deshalb vergleicht dieser Block:
- `manifest.json` **inhaltlich** mit dem geprüften Build (alle Schlüssel und Werte, unabhängig von
  Leerzeichen und Reihenfolge), und
- **alle anderen 40 Dateien Byte für Byte** mit dem geprüften Build aus B.2;
- dazu: keine zusätzlichen Dateien außer AMOs Signaturdateien in `META-INF/`.

```powershell
$root = (Resolve-Path dist/targets/android-test).Path
$xpi = (Get-ChildItem dist/android-test-signed/*.xpi | Select-Object -First 1).FullName
if (-not $xpi) { Write-Host "STOPP: keine signierte .xpi in dist/android-test-signed" }
$signedHash = (Get-FileHash $xpi -Algorithm SHA256).Hash
Add-Type -AssemblyName System.IO.Compression.FileSystem
$sha = [System.Security.Cryptography.SHA256]::Create()
$z = [System.IO.Compression.ZipFile]::OpenRead($xpi)
$inXpi = @{}; foreach ($e in $z.Entries | Where-Object { -not $_.FullName.EndsWith('/') }) { $s = $e.Open(); $m = New-Object System.IO.MemoryStream; $s.CopyTo($m); $s.Close(); $inXpi[$e.FullName] = $m.ToArray() }
$z.Dispose()
$src = @{}; Get-ChildItem $root -Recurse -File | ForEach-Object { $src[$_.FullName.Substring($root.Length + 1).Replace('\', '/')] = [System.IO.File]::ReadAllBytes($_.FullName) }
$sig = '^META-INF/(manifest\.mf|mozilla\.sf|mozilla\.rsa|cose\.manifest|cose\.sig)$'
$changed = @($src.Keys | Where-Object { $_ -ne 'manifest.json' -and (-not $inXpi.ContainsKey($_) -or [BitConverter]::ToString($sha.ComputeHash($inXpi[$_])) -ne [BitConverter]::ToString($sha.ComputeHash($src[$_]))) })
$extra = @($inXpi.Keys | Where-Object { -not $src.ContainsKey($_) -and $_ -notmatch $sig })
[System.IO.File]::WriteAllBytes("$PWD/dist/signed-manifest.json", $inXpi['manifest.json'])
$mcheck = node -e "const fs=require('fs'),u=require('util');const a=JSON.parse(fs.readFileSync(process.argv[1],'utf8')),b=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));const same=u.isDeepStrictEqual(a,b),g=b.browser_specific_settings.gecko;console.log('Manifest inhaltlich gleich: '+(same?'OK':'STOPP'));console.log('Test-ID, Name, Version '+b.version+': '+(g.id==='{51e386f1-3428-4a4a-9485-4ce1605e9c78}'&&b.name==='Compact TOTP Authenticator (Android-Test)'&&b.version==='1.0.0.3'?'OK':'STOPP'));console.log('Manifest-Bytes: '+(fs.readFileSync(process.argv[1]).equals(fs.readFileSync(process.argv[2]))?'identisch':'von AMO umformatiert (zulaessig, wenn inhaltlich gleich OK)'))" "$root/manifest.json" dist/signed-manifest.json; $mcheck
$checks = [ordered]@{ "Signaturdateien (META-INF)" = $inXpi.ContainsKey('META-INF/mozilla.rsa') -and $inXpi.ContainsKey('META-INF/cose.sig'); "Alle anderen $($src.Count - 1) Dateien byte-identisch" = $changed.Count -eq 0; "Keine zusaetzlichen Dateien" = $extra.Count -eq 0 }
$checks.GetEnumerator() | ForEach-Object { "{0}: {1}" -f $_.Key, $(if ($_.Value) { 'OK' } else { 'STOPP' }) }
if ($changed.Count -or $extra.Count) { "Abweichend: $($changed + $extra -join ', ')" }
Add-Content dist/android-test-protokoll.txt "Signiert: $(Split-Path $xpi -Leaf)`nSigniert SHA-256: $signedHash`n$($mcheck -join "`n")`nKontrollen: $(($checks.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }) -join '; ')"
Write-Host "Signiert SHA-256: $signedHash"
```

**Erwartet:**
- `Manifest inhaltlich gleich: OK`
- `Test-ID, Name, Version 1.0.0.3: OK`
- `Manifest-Bytes: identisch` oder `von AMO umformatiert (…)`; beides ist zulässig, solange die
  erste Zeile `OK` zeigt.
- `Signaturdateien (META-INF): OK`, `Alle anderen 40 Dateien byte-identisch: OK`,
  `Keine zusaetzlichen Dateien: OK`
- `Signiert SHA-256: …` (64 Zeichen) steht danach im Protokoll.

**Stopp:** jede `STOPP`-Zeile oder eine Zeile `Abweichend: …`. Die Datei dann **nicht** installieren.

## C. Installation am Gerät

**Quelle:** [Installing self-distributed extensions – Install from file on Android](https://extensionworkshop.com/documentation/publish/install-self-distributed/)

0. **Vorherigen Testbuild entfernen** (falls installiert): Menü (⋮) → Erweiterungen →
   „Compact TOTP Authenticator (Android-Test)“ → Entfernen. Damit beginnt der Test mit leerem
   Tresor; der Test-Tresor enthält nur synthetische Daten.
1. Firefox **Beta** oder **Nightly** aus dem Play Store installieren und öffnen. Den
   Willkommensbildschirm abschließen, **nicht** bei Sync anmelden.
2. Die `.xpi` aufs Gerät bringen, auf **einem** der beiden Wege:
   - **USB-Dateiübertragung:** die Datei aus `dist\android-test-signed\` in den Ordner `Download`
     des Geräts kopieren und in `cta-android-test-3.xpi` umbenennen.
   - **adb** (USB-Debugging am Gerät eingeschaltet), in derselben PowerShell-Sitzung:

     ```powershell
     adb devices
     adb push $xpi /sdcard/Download/cta-android-test-3.xpi
     ```
3. In Firefox: **Einstellungen → Über Firefox Beta** (bzw. Nightly) → fünfmal schnell auf das Logo
   tippen.
4. Zurück zu **Einstellungen** → **Erweiterung aus Datei installieren** („Install Extension from
   File“) → `Download/cta-android-test-3.xpi` → **Hinzufügen**.
5. Kontrolle: **Menü (⋮) → Erweiterungen** zeigt „Compact TOTP Authenticator (Android-Test)“;
   in den Details der Erweiterung steht Version **1.0.0.3**.

## D. Gerätetest (der Reihe nach)

Ergebnis je Schritt: **OK / Fehler / nicht getestet**. Bei einem Fehler eine kurze Beschreibung und
ein Bildschirmfoto, **nie** mit sichtbarem Schlüssel.

**Abnahme QR-Import für diesen Build (Pflicht, Schritte G-1a, G-3, G-3a, G-6, G-6a, G-6c, G-6d):**
1. Das Antippen von „QR-Code scannen“ öffnet **keinen** System-Wähler. Es erscheinen zuerst die
   vier CTA-Karten (G-1a).
2. Ein Kamera-Foto, auf dem **nur Code A** zu sehen ist, wird erkannt (G-3).
3. Vorhandene PNG- und JPEG-Bilder mit **beiden Codes** werden erkannt (G-6). Das ursprünglich
   gescheiterte Original-JPEG wird erkannt (G-6c).
4. Der Bildschirmausschnitt läuft **ohne** Kamera- oder Dateiwähler (G-6a).
5. Jede Vorschau zeigt die richtigen Kontodaten, den Schlüssel maskiert, und speichert erst nach
   „Konto hinzufügen“ (G-3, G-4, G-5).
6. Nach „Zurück“ im Wähler oder einer Fehlermeldung ist die Auswahl sofort wieder benutzbar (G-6d).
7. **Erkennungszeit** (vom Bestätigen des Fotos bzw. Antippen der Datei bis zur sichtbaren
   Vorschau, Stoppuhr eines zweiten Geräts; G-3a, G-6, G-6c):
   - Screenshot höchstens 3 Sekunden;
   - 12-MP-Foto höchstens 5 Sekunden;
   - länger ist kein Abbruch, aber bitte genau notieren.

| Nr. | Schritt | Erwartung |
|---|---|---|
| G-0 | Gerät (Hersteller, Modell), Android-Version, Firefox-Variante und -Version notieren (Einstellungen → Über Firefox) | Notiert; „Erweiterung aus Datei installieren“ war vorhanden |
| G-1 | Eine beliebige Webseite öffnen → Menü (⋮) → Erweiterungen → „Compact TOTP Authenticator (Android-Test)“ | Overlay öffnet sich mit „Einrichten“. Anzahl der Taps notieren |
| G-1a | **Einstieg (Pflicht):** nach G-2 im Overlay auf „QR-Code scannen“ tippen (Symbol neben Schloss und Zahnrad) | **Kein** Android-Dialog („Aktion auswählen“, Kamera, Dateien). Es erscheinen die vier CTA-Karten „Foto aufnehmen“, „Bild auswählen“, „Bildschirmausschnitt erfassen“, „Link einfügen“. Es gibt **keine** Karte „Kamera verwenden“. „Zurück“ führt zur Kontoliste |
| G-2 | Einstellungen öffnen, Tresor mit `Geraetetest-2026-synthetisch` einrichten | Tresor angelegt, entsperrt |
| G-3 | **Kamera-Foto, nur Code A (Pflicht):** Overlay → „QR-Code scannen“ → **„Foto aufnehmen“** → Firefox zeigt seine Auswahl Kamera/Medien → „Kamera“ → **nur Code A** der Testkarte fotografieren (Code B abdecken oder nah heran) → bestätigen | Der Kamera/Medien-Dialog stammt von Firefox (er lässt sich nicht umgehen). Danach öffnet sich die Einstellungsseite mit der Vorschau: Name „CTA Test A (geraetetest@example.test)“, SHA-1, 6 Stellen, 30, Schlüssel maskiert, **noch nichts gespeichert**. **Nicht** erlaubt: „im Bild wurde kein QR-Code gefunden“ |
| G-3a | **Erkennungszeit Kamera:** G-3 noch zweimal ausführen (jeweils „Abbrechen“), die Zeit vom Tippen auf das Häkchen der Kamera-App bis zur Vorschau stoppen | Drei Zeiten notieren (G-3 und zweimal G-3a) |
| G-4 | In der Vorschau „Schlüssel zeigen“, dann „Schlüssel verbergen“, dann **„Abbrechen“** | Vorschau verschwindet, „Verworfen. Es wurde nichts gespeichert.“; kein neues Konto in der Liste |
| G-5 | G-3 wiederholen und diesmal **„Konto hinzufügen“** | Konto „CTA Test A …“ erscheint in der Liste und im Overlay |
| G-6 | **Vorhandene Bilder mit beiden Codes (Pflicht):** zwei Bilder, auf denen die **ganze** Testkarte zu sehen ist: (a) ein Bildschirmfoto der Testkarte (in Firefox Beta geöffnet), (b) ein Foto der Testkarte mit der normalen Kamera-App (JPEG). Overlay → „QR-Code scannen“ → **„Bild auswählen“** → Bild (a) → Zeit bis zur Vorschau stoppen → „Abbrechen“. Dasselbe mit Bild (b). Zum Schluss noch einmal (a) und **„Konto hinzufügen“**, wenn Code B erscheint | Notieren, welcher Dialog sich nach „Bild auswählen“ öffnet. Erwartet ist eine Dateiauswahl **ohne** Kamera-Angebot. Zeigt Android eine App-Auswahl, die Einträge notieren und ein Bildschirmfoto machen. Bei (a) und (b) erscheint jeweils eine Vorschau mit „CTA Test A“ (SHA-1, 6, 30) oder „CTA Test B“ (SHA-256, 8, 60), Schlüssel maskiert. Welcher Code erscheint, bitte notieren |
| G-6a | **Bildschirmausschnitt (Pflicht):** Testkarte (Code B) in Firefox Beta als Seite oder Bild öffnen → Menü (⋮) → Erweiterungen → CTA → „QR-Code scannen“ → **„Bildschirmausschnitt erfassen“** → Rahmen um Code B ziehen → „Auswahl scannen“ | **Kein Kamera- oder Dateiwähler.** Eine Erfassungsansicht zeigt die eingefrorene Seite. Nach dem Scan erscheint die maskierte Vorschau (CTA Test B, SHA-256, 8, 60). „Abbrechen“ speichert nichts |
| G-6b | **Link einfügen:** Overlay → „QR-Code scannen“ → „Link einfügen“ | Die Einstellungsseite öffnet sich mit dem Feld „otpauth://-Link“ im Fokus (weiter mit G-7) |
| G-6c | **Ursprünglich gescheitertes Original-JPEG (Pflicht):** das Foto von Code A (6.265.216 Bytes, EXIF-Ausrichtung 6), das in `1.0.0.2` „kein QR-Code gefunden“ ergab → „QR-Code scannen“ → „Bild auswählen“ → dieses Bild; Zeit stoppen | Vorschau „CTA Test A“, SHA-1, 6 Stellen, 30, Schlüssel maskiert. Zeit notieren |
| G-6d | **Abbrechen und Wiederholen (Pflicht):** „QR-Code scannen“ → „Bild auswählen“ → im Wähler **Zurück** → dieselbe Karte noch einmal → wieder Zurück; dann „Foto aufnehmen“ → Zurück → noch einmal; dann ein Bild **ohne** QR-Code wählen | Nach jedem Zurück steht wieder die CTA-Auswahl da, mit dem Hinweis „Kein Bild ausgewählt“. Jede Karte öffnet ihren Dialog erneut. Beim Bild ohne Code erscheint eine Fehlermeldung, danach ist die Auswahl sofort wieder benutzbar. Nichts hängt |
| G-7 | Link A aus der Tabelle unten in das Feld „otpauth://-Link“ einfügen → „Link lesen“ | Vorschau korrekt; „Abbrechen“ (Konto A existiert schon) |
| G-8 | `https://example.com` einfügen → „Link lesen“ | Fehlermeldung, keine Vorschau |
| G-9 | **Touch:** Overlay öffnen, einmal auf „CTA Test A“ tippen | Sofort Häkchen und „Code kopiert“ |
| G-10 | **Zwischenablage:** Adressleiste antippen → lange drücken → Einfügen. Mit dem Code im Overlay vergleichen | Eingefügt ist **genau** der angezeigte Code (6 Ziffern, ohne Leerzeichen) |
| G-11 | **Langer Name:** manuell ein Konto „Synthetische Organisation mit sehr langem Kontonamen für die Abteilung Rechnungswesen“ mit dem Schlüssel `JBSWY3DPEHPK3PXP` anlegen (Bereich „Konto manuell hinzufügen“ aufklappen). Im Overlay lange auf diese Zeile drücken | Die Zeile zeigt den vollen Namen; **kein** Häkchen, keine Kopiervorschau von Android. Danach ein normaler Tap: kopiert |
| G-12 | Im manuellen Bereich einen Namen tippen, Bereich zu- und wieder aufklappen; ebenso bei offener QR-Vorschau | Eingabe und Vorschau bleiben erhalten |
| G-13 | **Schmaler Bildschirm:** Android-Einstellungen → Display → „Anzeigegröße“ und „Schriftgröße“ auf das Maximum → Overlay und CTA-Einstellungen öffnen | Keine waagerechte Scrollleiste, keine abgeschnittenen Knöpfe oder Beschriftungen; danach zurückstellen |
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
   Prüfsummen, Manifest-Kontrollen und Kontrollen (Version 1.0.0.3).
   Die Datei enthält keine Zugangsdaten.
2. **Gerät und Software aus G-0:** Hersteller und Modell, Android-Version, Firefox-Variante und
   -Version.
3. **Die Tabelle G-0 bis G-20** (mit G-1a, G-3a, G-6a bis G-6d), mit OK / Fehler / nicht getestet und einer
   Kurzbeschreibung bei Fehlern.
4. **Messwerte:**
   - Taps aus G-1;
   - Erkennungszeiten in Sekunden: drei aus G-3/G-3a, je eine für Bild (a) und (b) aus G-6, eine aus G-6c;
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
   - die Vorschau aus G-3;
   - G-11 mit langem Druck;
   - G-13 schmal;
   - G-14 quer.
7. **Auffälligkeiten:** Fehlermeldungen im Wortlaut, Abstürze, unerwartete Dialoge, und die
   Ausgabe von `web-ext sign` bei Problemen, ohne Zugangsdaten.

## F. Aufräumen

**Am Gerät:**
- Erweiterung entfernen: Menü → Erweiterungen → Erweiterung → Entfernen.
- Die Bildschirmfotos der Testkarte und `Download/cta-android-test-3.xpi` löschen.
- Firefox Beta oder Nightly bei Bedarf deinstallieren.
- Anzeigegröße, Schriftgröße und Sprache zurückstellen.

**Am Rechner** (der signierte Build liegt nur im Worktree). Erst nach der Rückmeldung aufräumen.
Die Ordner der früheren Testbuilds (`_cta-android-test-288e340`, `_cta-android-test-304bb74`) nur auf
eigenen Wunsch entfernen.

```powershell
Set-Location C:\Workspace\compact-totp-authenticator
Copy-Item C:\Workspace\_cta-android-test-c55ac2a\dist\android-test-protokoll.txt "$env:USERPROFILE\Documents\cta-android-test-3-protokoll.txt"
git worktree remove --force C:\Workspace\_cta-android-test-c55ac2a
git worktree list
```

**Bei der adb-Variante zusätzlich:**

```powershell
adb shell rm /sdcard/Download/cta-android-test-3.xpi
```

Das nicht gelistete Test-Add-on im AMO Developer Hub bleibt bestehen. Es ist nicht öffentlich, und
ein Löschen ist nicht nötig.
