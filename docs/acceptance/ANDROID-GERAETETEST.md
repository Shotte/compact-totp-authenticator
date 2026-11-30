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

## 2. Testpaket bauen (Entwicklerrechner, ohne Signierung)

```powershell
cd C:\Workspace\compact-totp-authenticator
git checkout dev/1.1-b3-android
npm ci --ignore-scripts
node scripts/build-targets.mjs android-test
npx web-ext build --source-dir dist/targets/android-test --artifacts-dir dist/android-test --filename cta-android-test.zip --overwrite-dest
```

**Signieren (erst nach Freigabe, nur durch Ralf, mit dessen AMO-Zugang):**
- Kanal *unlisted* für die Test-ID, z. B. `npx web-ext sign --channel unlisted --source-dir dist/targets/android-test`.
- Ergebnis: eine signierte `.xpi`. Ihre SHA-256 wird notiert.

## 3. Installation auf dem Gerät

1. Firefox Beta oder Nightly installieren und öffnen. Den Willkommensbildschirm abschließen, **nicht**
   bei Sync anmelden.
2. Die signierte `.xpi` auf das Gerät kopieren, z. B. per USB nach `Download/`.
3. Firefox → **Einstellungen → Über Firefox** → fünfmal auf das Firefox-Logo tippen. Das
   Debug-Menü erscheint.
4. Zurück zu **Einstellungen** → **Erweiterung aus Datei installieren** → die `.xpi` wählen →
   **Hinzufügen**.
5. Kontrolle: Unter **Menü (⋮) → Erweiterungen** erscheint „Compact TOTP Authenticator
   (Android-Test)“.

## 4. Checkliste

Testgerät notieren: Hersteller und Modell, Android-Version, Firefox-Variante und Version.
Ergebnis je Zeile: **OK / Fehler / nicht getestet**, bei Fehler eine kurze Beschreibung und ein
Bildschirmfoto.

| Nr. | Schritt | Erwartung |
|---|---|---|
| G-1 | Auf einer beliebigen Webseite: Menü (⋮) → Erweiterungen → „Compact TOTP Authenticator (Android-Test)“ | Ein Overlay öffnet sich; ohne Tresor erscheint die Einrichtung. Anzahl der Taps bis hier notieren |
| G-2 | Einstellungen öffnen, Tresor mit einem Testpasswort einrichten, zum Beispiel `Geraetetest-2026-synthetisch` | Tresor angelegt, entsperrt |
| G-3 | **Kamera:** QR-Bereich → „Mit Kamera scannen“ → Testkarte Code A abfotografieren (die Karte liegt auf einem zweiten Bildschirm oder ausgedruckt vor) | Die Kamera fragt erst jetzt nach der Berechtigung (Kamera-App); Vorschau wie auf der Karte; der Schlüssel ist maskiert |
| G-4 | In der Vorschau „Schlüssel zeigen“, dann „Schlüssel verbergen“; danach „Konto hinzufügen“ | Erst jetzt erscheint das Konto in der Liste |
| G-5 | **Screenshot:** Screenshot von Code B machen → „Bild auswählen“ → Screenshot wählen | Vorschau: SHA-256, 8 Stellen, 60 s. Zuerst „Abbrechen“ (nichts gespeichert), dann erneut wählen und hinzufügen |
| G-6 | Einen `otpauth://`-Link aus der Testkarte (Text unten) einfügen → „Link lesen“ | Vorschau korrekt |
| G-7 | Den Text `https://example.com` einfügen → „Link lesen“ | Fehlermeldung, keine Vorschau, nichts gespeichert |
| G-8 | **Touch:** Overlay öffnen, auf eine Kontozeile tippen | Häkchen erscheint, „Code kopiert“ |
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
