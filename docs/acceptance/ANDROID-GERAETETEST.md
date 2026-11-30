# CTA 1.1-B3 – Gerätetest Firefox für Android (Abnahme-Checkliste)

Status: **vorbereitet, nicht freigegeben.** Signierung und Verteilung des Testpakets erst nach
ausdrücklicher Freigabe durch Ralf. Nur synthetische Daten (Testkarte
`docs/acceptance/android-qr-testkarte.png`). Der produktive CTA-Tresor bleibt unberührt.

## 1. Trennung vom produktiven Tresor

- **Eigenes Testpaket:**
  - Build-Ziel `android-test` mit eigener Add-on-ID `{51e386f1-3428-4a4a-9485-4ce1605e9c78}` und
    dem Namen „Compact TOTP Authenticator (Android-Test)“.
  - Es hat einen eigenen Speicher und kann den Tresor der produktiven CTA-ID weder lesen noch
    überschreiben.
- **Eigene Browser-App:**
  - Firefox Beta oder Firefox Nightly aus dem Play Store, ohne Anmeldung bei Firefox Sync.
  - Das ist eine andere App mit eigenen Daten als ein eventuell installiertes Firefox.
- **Nicht nötig und nicht erlaubt:** echte Konten, der Export eines produktiven Tresors, die
  Desktop-Installation von CTA.

## 2. Testpaket bauen, prüfen und signieren (Ralfs Rechner, PowerShell)

**Quellen:**
- Signierkanal: [web-ext sign](https://extensionworkshop.com/documentation/develop/web-ext-command-reference/). `--channel unlisted` bedeutet Selbstverteilung; die Version ist auf AMO weder sichtbar noch installierbar.
- [Signing and distribution overview](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/): Vor dem Signieren läuft eine automatische Prüfung; Mozilla kann jederzeit manuell nachprüfen.
- Eine neue Add-on-ID legt in Ralfs AMO-Konto ein neues, nicht gelistetes Add-on an.

**Voraussetzungen:**
- Node 24, Git, die Android-Plattform-Tools (`adb`) nur für die USB-Variante.
- AMO-API-Zugangsdaten (JWT-Issuer und -Secret) aus dem AMO Developer Hub, nur für Schritt 2.4.

### 2.1 Stand holen und bauen

```powershell
Set-Location C:\Workspace\compact-totp-authenticator
git fetch origin
git checkout dev/1.1-b3-android
git pull --ff-only
git log --oneline -1                  # Commit notieren
npm ci --ignore-scripts
node scripts/build-targets.mjs android-test
```

### 2.2 Prüfungen vor dem Signieren

```powershell
npm test                              # erwartet: alle Tests bestanden
npm run lint                          # erwartet: errors 0
npx web-ext lint --source-dir dist/targets/android-test --self-hosted
node -e "const m=require('./dist/targets/android-test/manifest.json'); const ok=m.browser_specific_settings.gecko.id==='{51e386f1-3428-4a4a-9485-4ce1605e9c78}' && /Android-Test/.test(m.name) && !!m.browser_specific_settings.gecko_android && m.permissions.join()==='storage,alarms,activeTab'; console.log(ok ? 'Manifest OK' : 'Manifest FALSCH'); process.exit(ok?0:1)"
```

Nur weitermachen, wenn alle vier Befehle fehlerfrei durchlaufen und „Manifest OK“ erscheint.
Die Test-ID darf **nie** die produktive ID `{f587432b-…}` sein.

### 2.3 Unsigniertes Paket und Hash

```powershell
npx web-ext build --source-dir dist/targets/android-test --artifacts-dir dist/android-test --filename cta-android-test-unsigned.zip --overwrite-dest
Get-FileHash dist/android-test/cta-android-test-unsigned.zip -Algorithm SHA256
```

### 2.4 Signieren (erst nach ausdrücklicher Freigabe, nur durch Ralf)

Die Zugangsdaten werden nur für diese Sitzung abgefragt und nirgends gespeichert:

```powershell
$env:WEB_EXT_API_KEY    = Read-Host "AMO JWT-Issuer"
$env:WEB_EXT_API_SECRET = [System.Net.NetworkCredential]::new("", (Read-Host "AMO JWT-Secret" -AsSecureString)).Password
npx web-ext sign --channel unlisted --source-dir dist/targets/android-test --artifacts-dir dist/android-test-signed --approval-timeout 900000
Remove-Item Env:WEB_EXT_API_KEY, Env:WEB_EXT_API_SECRET
```

- Erwartet: eine `.xpi` in `dist\android-test-signed\`.
- Dauert die automatische Prüfung länger als 15 Minuten, bricht der Befehl ab. Die signierte Datei
  ist dann später im AMO Developer Hub beim nicht gelisteten Add-on abrufbar.

### 2.5 Signatur, Inhalt und Hash kontrollieren

```powershell
$xpi = Get-ChildItem dist/android-test-signed/*.xpi | Select-Object -First 1
Get-FileHash $xpi.FullName -Algorithm SHA256        # SHA-256 notieren (Abnahmeprotokoll)
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::OpenRead($xpi.FullName)
$zip.Entries.FullName | Where-Object { $_ -like 'META-INF/*' }   # erwartet: mozilla.rsa, mozilla.sf, manifest.mf, cose.*
$m = New-Object System.IO.StreamReader(($zip.Entries | Where-Object FullName -eq 'manifest.json').Open()); $man = $m.ReadToEnd() | ConvertFrom-Json; $m.Close(); $zip.Dispose()
$man.browser_specific_settings.gecko.id             # erwartet: {51e386f1-3428-4a4a-9485-4ce1605e9c78}
$man.name                                           # erwartet: Compact TOTP Authenticator (Android-Test)
```

## 3. Installation auf dem Gerät

**Quelle:** [Installing self-distributed extensions – Install from file on Android](https://extensionworkshop.com/documentation/publish/install-self-distributed/)
- Pfad: Einstellungen → Über Firefox → fünfmal auf das Logo tippen → Einstellungen → „Install Extension from File“.
- Laut Mozilla-Bug-Berichten erst ab Android 10. Die Seite selbst nennt keine Kanäle oder Mindestversionen; das prüft der Test (G-0).

1. **Firefox Beta oder Nightly** aus dem Play Store installieren. Den Willkommensbildschirm
   abschließen, **nicht** bei Sync anmelden, keine anderen Erweiterungen installieren.
2. Die signierte `.xpi` auf das Gerät bringen:
   - per USB-Dateiübertragung in den Ordner `Download`, oder
   - per adb (USB-Debugging am Gerät eingeschaltet):

     ```powershell
     adb devices
     adb push $xpi.FullName /sdcard/Download/cta-android-test.xpi
     ```
3. In Firefox: **Einstellungen → Über Firefox** (bei Beta/Nightly „Über Firefox Beta/Nightly“) →
   fünfmal schnell auf das Logo tippen.
4. Zurück zu **Einstellungen** → **Erweiterung aus Datei installieren** (englisch „Install
   Extension from File“) → `Download/cta-android-test.xpi` wählen → **Hinzufügen**.
5. Kontrolle: **Menü (⋮) → Erweiterungen** zeigt „Compact TOTP Authenticator (Android-Test)“.

### 3.1 Aufräumen nach dem Test

- Am Gerät:
  - Erweiterung entfernen (Menü → Erweiterungen → Erweiterung → Entfernen).
  - `Download/cta-android-test.xpi` und die Screenshots der Testkarte löschen.
  - Firefox Beta oder Nightly bei Bedarf deinstallieren.
- Am Rechner:

  ```powershell
  Remove-Item -Recurse -Force dist/android-test, dist/android-test-signed, dist/targets/android-test
  adb shell rm /sdcard/Download/cta-android-test.xpi   # nur bei der adb-Variante
  ```

- Das nicht gelistete Test-Add-on im AMO Developer Hub bleibt bestehen. Eine spätere Version
  erhält eine höhere Versionsnummer.

## 4. Checkliste

Testgerät notieren: Hersteller und Modell, Android-Version, Firefox-Variante und Version.
Ergebnis je Zeile: **OK / Fehler / nicht getestet**, bei Fehler eine kurze Beschreibung und ein
Bildschirmfoto.

| Nr. | Schritt | Erwartung |
|---|---|---|
| G-0 | Firefox-Variante, Version und Android-Version notieren; ist „Erweiterung aus Datei installieren“ vorhanden? | Menüpunkt vorhanden (sonst Test abbrechen und melden) |
| G-1 | Auf einer beliebigen Webseite: Menü (⋮) → Erweiterungen → „Compact TOTP Authenticator (Android-Test)“ | Ein Overlay öffnet sich; ohne Tresor erscheint die Einrichtung. Anzahl der Taps bis hier notieren |
| G-2 | Einstellungen öffnen, Tresor mit einem Testpasswort einrichten, zum Beispiel `Geraetetest-2026-synthetisch` | Tresor angelegt, entsperrt |
| G-3 | **Kamera:** QR-Bereich → „Mit Kamera scannen“ → Testkarte Code A abfotografieren (die Karte liegt auf einem zweiten Bildschirm oder ausgedruckt vor) | Die Kamera fragt erst jetzt nach der Berechtigung (Kamera-App); Vorschau wie auf der Karte; der Schlüssel ist maskiert |
| G-4 | In der Vorschau „Schlüssel zeigen“, dann „Schlüssel verbergen“; danach „Konto hinzufügen“ | Erst jetzt erscheint das Konto in der Liste |
| G-5 | **Screenshot:** Screenshot von Code B machen → „Bild auswählen“ → Screenshot wählen | Vorschau: SHA-256, 8 Stellen, 60 s. Zuerst „Abbrechen“ (nichts gespeichert), dann erneut wählen und hinzufügen |
| G-6 | Einen `otpauth://`-Link aus der Testkarte (Text unten) einfügen → „Link lesen“ | Vorschau korrekt |
| G-7 | Den Text `https://example.com` einfügen → „Link lesen“ | Fehlermeldung, keine Vorschau, nichts gespeichert |
| G-8 | **Touch:** Overlay öffnen, auf eine Kontozeile tippen | Häkchen erscheint, „Code kopiert“ |
| G-8a | **Langer Name:** Ein Konto mit sehr langem Namen anlegen (z. B. „Synthetische Organisation mit sehr langem Kontonamen für die Abteilung Rechnungswesen“), im Overlay lange auf die Zeile drücken | Die Zeile zeigt den vollen Namen; **kein** Kopieren (kein Häkchen, keine Android-Kopiervorschau). Ein normaler Tap danach kopiert |
| G-8b | Einstellungen: Bereiche „QR-Code importieren“ (offen) und „Konto manuell hinzufügen“ (zu); im manuellen Bereich einen Namen tippen, Bereich zu- und wieder aufklappen | Eingabe bleibt erhalten; bei offener QR-Vorschau bleibt sie beim Zu- und Aufklappen erhalten |
| G-9 | **Zwischenablage:** In die Adressleiste lange drücken → Einfügen | Eingefügt wird genau der angezeigte Code, ohne Leerzeichen |
| G-10 | Schloss-Symbol im Overlay antippen, Overlay neu öffnen | Gesperrt; Entsperren nur mit Passwort |
| G-11 | Falsches Passwort eingeben | Abgelehnt |
| G-12 | **Drehung:** Gerät ins Querformat drehen (Overlay und Einstellungen) | Lesbar, keine waagerechte Scrollleiste; im Querformat zwei Spalten ab ausreichender Breite |
| G-13 | **Hintergrund:** Auto-Sperre auf 1 Minute stellen, Firefox in den Hintergrund (Home), 2 Minuten warten, Overlay öffnen | Gesperrt |
| G-14 | **Hintergrund kurz:** Auto-Sperre 15 Minuten, 30 Sekunden in eine andere App, zurück | Noch entsperrt |
| G-15 | **Neustart:** Firefox in den Android-Einstellungen beenden („Beenden erzwingen“), neu öffnen, Overlay öffnen | Gesperrt; die Konten sind nach dem Entsperren vollständig |
| G-16 | **PBKDF2-Zeit:** direkt nach G-15 das erste Entsperren mit der Stoppuhr messen (Tippen auf „Entsperren“ bis die Codes erscheinen) | Zeit notieren (erwartet etwa 0,5–3 s, je nach Gerät) |
| G-17 | Sofort sperren und erneut entsperren, Zeit messen | Zeit notieren. Ist sie deutlich kürzer als G-16, ist das zu erwarten: Firefox hält die letzte Ableitung im Speicher; siehe Untersuchung K-cache |
| G-18 | Falsches Passwort, Zeit messen | Zeit notieren (etwa wie G-16) |
| G-19 | Einstellungen: Ziele (Knöpfe, Felder, Reiter) gut mit dem Finger treffbar; der Text ist bei großer Systemschrift lesbar | OK oder konkrete Stelle |
| G-20 | **Aufräumen:** Erweiterung entfernen (Menü → Erweiterungen → Erweiterung → Entfernen), Testkarte löschen, ggf. Firefox Beta oder Nightly deinstallieren | Keine Testdaten bleiben zurück |

**Links zum Einfügen (synthetisch, gleiche Codes wie auf der Testkarte):**

```text
otpauth://totp/CTA%20Test%20A:geraetetest%40example.test?secret=INKECLKTLFHFISCFKREUGLKEIVLESQ2FFVAQ&issuer=CTA%20Test%20A
otpauth://totp/CTA%20Test%20B:geraetetest?secret=INKECLKTLFHFISCFKREUGLKEIVLESQ2FFVBA&issuer=CTA%20Test%20B&algorithm=SHA256&digits=8&period=60
```

## 5. Rückmeldung

- Die Tabelle mit den Ergebnissen, die Gerätedaten, die Zeiten aus G-16 bis G-18 und die Anzahl
  der Taps aus G-1.
- Bildschirmfotos nur mit synthetischen Daten.
- Keine Bildschirmfotos mit sichtbarem Schlüssel aus G-4.
