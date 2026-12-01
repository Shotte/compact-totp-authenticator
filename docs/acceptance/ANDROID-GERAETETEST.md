# CTA 1.1-B3 – Signiertes Android-Testpaket und Gerätetest

Status: **vorbereitet; die Signierung führt ausschließlich Ralf aus.**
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
$commit = "288e34031b53736cc3e35b07682a91bc655aecc2"
$wt = "C:\Workspace\_cta-android-test-288e340"
if (Test-Path $wt) { Write-Host "STOPP: $wt existiert schon (Abschnitt F, Aufräumen)" } else {
  git worktree add --detach $wt $commit
  Set-Location $wt
  if ((git rev-parse HEAD) -ne $commit) { Write-Host "STOPP: falscher Commit" } elseif ((git status --porcelain).Length -gt 0) { Write-Host "STOPP: Worktree nicht sauber" } else { Write-Host "OK: Worktree $wt auf $commit" }
  New-Item -ItemType Directory -Force dist | Out-Null
  Set-Content dist/android-test-protokoll.txt "Commit: $commit`nDatum: $(Get-Date -Format o)`nNode: $(node --version)"
}
```

**Erwartet:** `OK: Worktree C:\Workspace\_cta-android-test-288e340 auf 288e3403…`.
**Stopp:** jede `STOPP`-Zeile oder eine Fehlermeldung von `git`.

### B.2 Bauen, prüfen und mit der Referenz vergleichen

```powershell
npm ci --ignore-scripts
node scripts/build-targets.mjs android-test
npm test; if ($LASTEXITCODE -ne 0) { Write-Host "STOPP: Tests fehlgeschlagen" } else { Write-Host "OK: Tests bestanden" }
npm run lint; if ($LASTEXITCODE -ne 0) { Write-Host "STOPP: Lint fehlgeschlagen" } else { Write-Host "OK: Lint" }
npx web-ext lint --source-dir dist/targets/android-test; if ($LASTEXITCODE -ne 0) { Write-Host "STOPP: web-ext lint fehlgeschlagen" } else { Write-Host "OK: web-ext lint" }
node -e "const m=require('./dist/targets/android-test/manifest.json'); const ok=m.browser_specific_settings.gecko.id==='{51e386f1-3428-4a4a-9485-4ce1605e9c78}' && /Android-Test/.test(m.name) && !!m.browser_specific_settings.gecko_android && m.permissions.join()==='storage,alarms,activeTab' && !m.host_permissions && !m.content_scripts; console.log(ok ? 'Manifest OK, Version ' + m.version : 'STOPP: Manifest falsch'); process.exit(ok?0:1)"
$root = (Resolve-Path dist/targets/android-test).Path
[string[]]$lines = Get-ChildItem $root -Recurse -File | ForEach-Object { $_.FullName.Substring($root.Length + 1).Replace('\', '/') + ' ' + (Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower() }
[Array]::Sort($lines, [StringComparer]::Ordinal)
$fp = [BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($lines -join "`n"))).Replace('-', '').ToLower()
if ($lines.Count -eq 39 -and $fp -eq "dd651d7f940380c4938d3799315b3efe22ca29edfa9ba199b0d7d1caa0f2c34a") { Write-Host "OK: Inhalt identisch mit der geprüften Referenz" } else { Write-Host "STOPP: Inhalt weicht ab ($($lines.Count) Dateien, $fp)" }
Add-Content dist/android-test-protokoll.txt "Inhalts-Fingerabdruck: $fp ($($lines.Count) Dateien)"
```

**Erwartet** (die Ausgaben von Tests und Lint stehen dazwischen):
- `OK: Tests bestanden`, `OK: Lint`, `OK: web-ext lint`;
- `Manifest OK, Version 1.0.0`;
- `OK: Inhalt identisch mit der geprüften Referenz`.

Der Fingerabdruck stammt aus Claudes Build desselben Commits: 39 Dateien, `dd651d7f…c34a`.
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
- **Hinweis zur Version:** AMO nimmt jede Version nur einmal an. Für eine zweite Signierung muss das
  Testpaket eine höhere Version bekommen; das passt Claude im Build-Ziel an.

### B.5 Signierte Datei kontrollieren und Prüfsumme festhalten

```powershell
$xpi = (Get-ChildItem dist/android-test-signed/*.xpi | Select-Object -First 1).FullName
$signedHash = (Get-FileHash $xpi -Algorithm SHA256).Hash
Add-Type -AssemblyName System.IO.Compression.FileSystem
function Get-Entries($path) { $z = [System.IO.Compression.ZipFile]::OpenRead($path); try { $sha = [System.Security.Cryptography.SHA256]::Create(); foreach ($e in $z.Entries | Where-Object { $_.FullName -notlike 'META-INF/*' -and $_.Length -gt 0 }) { $s = $e.Open(); [pscustomobject]@{ Name = $e.FullName; Hash = [BitConverter]::ToString($sha.ComputeHash($s)) }; $s.Close() } } finally { $z.Dispose() } }
$z = [System.IO.Compression.ZipFile]::OpenRead($xpi); $meta = @($z.Entries.FullName | Where-Object { $_ -like 'META-INF/*' }); $r = New-Object System.IO.StreamReader(($z.Entries | Where-Object FullName -eq 'manifest.json').Open()); $man = $r.ReadToEnd() | ConvertFrom-Json; $r.Close(); $z.Dispose()
$diff = Compare-Object (Get-Entries $unsigned) (Get-Entries $xpi) -Property Name, Hash
$checks = [ordered]@{ "Signaturdateien (META-INF)" = ($meta -contains 'META-INF/mozilla.rsa') -and ($meta -contains 'META-INF/manifest.mf'); "Test-ID" = $man.browser_specific_settings.gecko.id -eq '{51e386f1-3428-4a4a-9485-4ce1605e9c78}'; "Name" = $man.name -eq 'Compact TOTP Authenticator (Android-Test)'; "Inhalt = unsigniertes Paket" = ($null -eq $diff) }
$checks.GetEnumerator() | ForEach-Object { "{0}: {1}" -f $_.Key, $(if ($_.Value) { 'OK' } else { 'STOPP' }) }
Add-Content dist/android-test-protokoll.txt "Signiert: $(Split-Path $xpi -Leaf)`nSigniert SHA-256: $signedHash`nVersion: $($man.version)`nMETA-INF: $($meta -join ', ')`nKontrollen: $(($checks.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }) -join '; ')"
Get-Content dist/android-test-protokoll.txt
```

**Erwartet:**
- Alle vier Kontrollen zeigen `OK`.
- „Inhalt = unsigniertes Paket“ belegt, dass AMO genau den geprüften Build signiert und nur die
  Signaturdateien ergänzt hat.

## C. Installation am Gerät

**Quelle:** [Installing self-distributed extensions – Install from file on Android](https://extensionworkshop.com/documentation/publish/install-self-distributed/)

1. Firefox **Beta** oder **Nightly** aus dem Play Store installieren und öffnen. Den
   Willkommensbildschirm abschließen, **nicht** bei Sync anmelden.
2. Die `.xpi` aufs Gerät bringen, auf **einem** der beiden Wege:
   - **USB-Dateiübertragung:** die Datei aus `dist\android-test-signed\` in den Ordner `Download`
     des Geräts kopieren und in `cta-android-test.xpi` umbenennen.
   - **adb** (USB-Debugging am Gerät eingeschaltet), in derselben PowerShell-Sitzung:

     ```powershell
     adb devices
     adb push $xpi /sdcard/Download/cta-android-test.xpi
     ```
3. In Firefox: **Einstellungen → Über Firefox Beta** (bzw. Nightly) → fünfmal schnell auf das Logo
   tippen.
4. Zurück zu **Einstellungen** → **Erweiterung aus Datei installieren** („Install Extension from
   File“) → `Download/cta-android-test.xpi` → **Hinzufügen**.
5. Kontrolle: **Menü (⋮) → Erweiterungen** zeigt „Compact TOTP Authenticator (Android-Test)“.

## D. Gerätetest (der Reihe nach)

Ergebnis je Schritt: **OK / Fehler / nicht getestet**. Bei einem Fehler eine kurze Beschreibung und
ein Bildschirmfoto, **nie** mit sichtbarem Schlüssel.

| Nr. | Schritt | Erwartung |
|---|---|---|
| G-0 | Gerät (Hersteller, Modell), Android-Version, Firefox-Variante und -Version notieren (Einstellungen → Über Firefox) | Notiert; „Erweiterung aus Datei installieren“ war vorhanden |
| G-1 | Eine beliebige Webseite öffnen → Menü (⋮) → Erweiterungen → „Compact TOTP Authenticator (Android-Test)“ | Overlay öffnet sich mit „Einrichten“. Anzahl der Taps notieren |
| G-2 | Einstellungen öffnen, Tresor mit `Geraetetest-2026-synthetisch` einrichten | Tresor angelegt, entsperrt |
| G-3 | **Kamera-Foto (Pflicht für 1.1):** Overlay → Knopf „QR-Code scannen“ (Einstellung „Automatisch“) → Android zeigt den Firefox-Wähler „Kamera / Medien“ → „Kamera“ → **nur Code A** der Testkarte fotografieren (Code B abdecken oder nah heran) → bestätigen | Kein Zwischenschritt in CTA: der Firefox-Wähler erscheint sofort (er stammt von Firefox, nicht von CTA). Danach öffnet sich die Einstellungsseite mit der Vorschau: Name „CTA Test A (geraetetest@example.test)“, SHA-1, 6 Stellen, 30, Schlüssel maskiert, **noch nichts gespeichert**. Zeigt das Foto beide Codes, erscheint einer der beiden |
| G-4 | In der Vorschau „Schlüssel zeigen“, dann „Schlüssel verbergen“, dann **„Abbrechen“** | Vorschau verschwindet, „Verworfen. Es wurde nichts gespeichert.“; kein neues Konto in der Liste |
| G-5 | G-3 wiederholen und diesmal **„Konto hinzufügen“** | Konto „CTA Test A …“ erscheint in der Liste und im Overlay |
| G-6 | **Bild auswählen:** Bildschirmfoto von Code B (Testkarte auf dem Gerät öffnen) → Einstellungen → „QR-Scanner“ → Methode „Bilddatei“ → Overlay → „QR-Code scannen“ → das Bildschirmfoto wählen. Danach Methode wieder auf „Automatisch“ | Die **Dateiauswahl öffnet sich direkt, ohne Kamera-Angebot**. Vorschau: SHA-256, 8 Stellen, 60; hinzufügen. Auch auf der Einstellungsseite öffnet „Bild auswählen“ direkt die Dateiauswahl |
| G-6a | **Bildschirmausschnitt:** Einstellungen → „QR-Scanner“ → Methode „Bildschirmausschnitt“ (oder „Immer fragen“ und dann „Bildschirmausschnitt erfassen“) → Testkarte (Code B) in Firefox Beta als Seite oder Bild öffnen → Menü (⋮) → Erweiterungen → CTA → „QR-Code scannen“ → Rahmen um den QR-Code ziehen → „Auswahl scannen“. Danach Methode wieder auf „Automatisch“ | **Kein Kamera- oder Dateiwähler.** Eine Erfassungsansicht zeigt die eingefrorene Seite; nach dem Scan erscheint die maskierte Vorschau; „Abbrechen“ speichert nichts. (Unter „Automatisch“ startet „QR-Code scannen“ auf Android das Kamera-Foto, nicht den Ausschnitt) |
| G-6b | **Live-Kamera:** im Auswahlfenster „Kamera verwenden“ | Erwartet nach den Emulator-Messungen: Firefox lehnt die Kamera für die Erweiterung ab (Meldung, dass der Zugriff verweigert wurde), CTA bietet das Kamera-Foto an. Bitte genau notieren, welche Abfragen erscheinen |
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

1. **Inhalt von `dist\android-test-protokoll.txt`:** Commit, Hashes, Version und Kontrollen.
   Die Datei enthält keine Zugangsdaten.
2. **Gerät und Software aus G-0:** Hersteller und Modell, Android-Version, Firefox-Variante und
   -Version.
3. **Die Tabelle G-0 bis G-20**, mit OK / Fehler / nicht getestet und einer Kurzbeschreibung bei
   Fehlern.
4. **Messwerte:**
   - Taps aus G-1;
   - drei Zeiten aus G-20 in Sekunden;
   - der eingefügte Text aus G-10 im Vergleich zum angezeigten Code; die synthetischen Codes darf
     man nennen.
5. **Kamera-Ablauf (G-3, G-6b):**
   - Welche App öffnete sich (G-3)? Welche Meldung kam bei der Live-Kamera (G-6b)?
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
- Die Bildschirmfotos der Testkarte und `Download/cta-android-test.xpi` löschen.
- Firefox Beta oder Nightly bei Bedarf deinstallieren.
- Anzeigegröße, Schriftgröße und Sprache zurückstellen.

**Am Rechner** (der signierte Build liegt nur im Worktree):

```powershell
Set-Location C:\Workspace\compact-totp-authenticator
Copy-Item C:\Workspace\_cta-android-test-288e340\dist\android-test-protokoll.txt "$env:USERPROFILE\Documents\cta-android-test-protokoll.txt"
git worktree remove --force C:\Workspace\_cta-android-test-288e340
git worktree list
```

**Bei der adb-Variante zusätzlich:**

```powershell
adb shell rm /sdcard/Download/cta-android-test.xpi
```

Das nicht gelistete Test-Add-on im AMO Developer Hub bleibt bestehen. Es ist nicht öffentlich, und
ein Löschen ist nicht nötig.
