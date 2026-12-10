# CTA S1 – Biometrie-Matrix Desktop und Chromium (Wegwerf-Testerweiterung)

Status: Vorbereitung 2026-12-10. Die Testerweiterung ist **nicht** Teil von CTA. Ziel ist die
Entscheidung D-B8: welche Desktop-Browser 1.2.0 mit Biometrie unterstützt.

Nachweis der automatischen Vorprüfung: `docs/evidence/s1-prf/S1-SMOKE.md`.

**Abgrenzung wie in S0:**
- eigene Test-ID, eigener Speicher, nur eine synthetische Testzeichenfolge;
- **kein** echter Tresor, kein echtes Firefox-Profil, keine echten Konten;
- der Bericht (Schritt 7) enthält weder Salt noch PRF-Ausgabe noch Credential-ID.

## A. Bauen (einmal, PowerShell)

```powershell
Set-Location C:\Workspace\compact-totp-authenticator
git fetch origin; git checkout spike/s1-prf-matrix
node spikes/s0-webauthn-prf/build.mjs --rp-id compact-totp-auth.github.io --test-id "{171f5d65-cd47-42c5-a947-336715b2470e}" --optional-host
node spikes/s0-webauthn-prf/build.mjs --rp-id compact-totp-auth.github.io --target chromium --optional-host
```

Ergebnis:
- `dist\spikes\s1-webauthn-prf-firefox-optional`
- `dist\spikes\s1-webauthn-prf-chromium-optional`

Voraussetzung: **Windows Hello** ist mit Fingerabdruck oder Gesicht eingerichtet (Einstellungen →
Konten → Anmeldeoptionen).

## B. Firefox Desktop (etwa 10 Minuten)

1. Wegwerfprofil starten:
   ```powershell
   & "C:\Program Files\Mozilla Firefox\firefox.exe" -no-remote -profile "$env:TEMP\cta-s1-ff"
   ```
   Falls der Ordner fehlt, vorher `New-Item -ItemType Directory -Force "$env:TEMP\cta-s1-ff"`.
2. `about:debugging#/runtime/this-firefox` → „Temporäres Add-on laden“ →
   `dist\spikes\s1-webauthn-prf-firefox-optional\manifest.json`. Die Testseite öffnet sich über das
   Symbol der Erweiterung.
3. Auf der Testseite nacheinander:
   - **1** Umgebung prüfen;
   - **2** Host-Berechtigung anfragen → Abfrage erlauben;
   - **3** Umfangstests;
   - **4** Registrieren → Windows Hello bestätigen;
   - **5** Entsperren, **dreimal**, und die Fingerabdruck-Kürzel (Fingerprint) vergleichen;
   - **6** anderes Salt;
   - **2b** Berechtigung entziehen, dann **5**: erwartet ist eine Fehlermeldung (SecurityError), keine
     Windows-Hello-Abfrage;
   - **2** erneut erlauben, dann **5**: erwartet ist dasselbe Kürzel wie vorher;
   - **7** Bericht kopieren.
4. Firefox schließen, mit demselben Befehl neu starten, Add-on erneut laden, **5** ausführen:
   gleiches Kürzel? (Temporäre Add-ons behalten den Speicher bei gleicher ID.)

## C. Chrome und Edge (je etwa 10 Minuten)

1. Wegwerfprofil starten:
   ```powershell
   & "C:\Program Files\Google\Chrome\Application\chrome.exe" --user-data-dir="$env:TEMP\cta-s1-chrome" chrome://extensions
   & "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --user-data-dir="$env:TEMP\cta-s1-edge" edge://extensions
   ```
2. Entwicklermodus einschalten → „Entpackte Erweiterung laden“ →
   `dist\spikes\s1-webauthn-prf-chromium-optional`.
3. Die Testseite über das Puzzle-Symbol → „CTA S1 …“ öffnen und dieselbe Reihenfolge wie in B.3 ausführen.
4. Zusätzlich **4b** und **5b** (eigene Erweiterungs-Herkunft statt github.io): funktioniert die
   Registrierung, und bleibt das Kürzel über mehrere 5b-Läufe gleich?
5. **7** Bericht kopieren.

## D. Optional: Sicherheitsschlüssel

Falls du einen FIDO2-Schlüssel mit hmac-secret hast (zum Beispiel YubiKey 5): in B oder C bei
**4** statt Windows Hello den Schlüssel wählen und **5** zweimal ausführen.

## E. Aufräumen (nur wenn du es willst)

```powershell
Remove-Item -Recurse -Force "$env:TEMP\cta-s1-ff", "$env:TEMP\cta-s1-chrome", "$env:TEMP\cta-s1-edge"
```

Den angelegten Test-Passkey löschst du in Windows unter Einstellungen → Konten → Passkeys
(Eintrag „compact-totp-auth.github.io“ bzw. „chrome-extension://…“).

## F. Rückmeldung (bitte ausfüllen, Berichte aus Schritt 7 anhängen)

| Prüfung | Firefox | Chrome | Edge |
|---|---|---|---|
| 4 Registrieren mit Windows Hello (PRF bei Registrierung?) | | | |
| 5 dreimal gleiches Kürzel | | | |
| 6 anderes Salt: anderes Kürzel, Payload öffnet nicht | | | |
| 2b entzogen → 5 schlägt ohne Abfrage fehl | | | |
| 2 erneut erlaubt → 5 gleiches Kürzel | | | |
| Neustart → 5 gleiches Kürzel | | | |
| 4b/5b eigene Herkunft | – | | |
| Sicherheitsschlüssel (optional) | | | |

Jede Zeile bitte mit OK, Fehlermeldung (Bildschirmfoto) oder „nicht getestet“ beantworten.
