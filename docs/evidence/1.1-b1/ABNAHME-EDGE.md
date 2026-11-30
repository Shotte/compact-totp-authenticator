# 1.1-B1 – Prüfung von Hand in Microsoft Edge (und Neuladen in Chrome)

Für Ralf. Etwa 15 Minuten. **Entwicklungsstand, keine Veröffentlichung.** Nur synthetische
Testdaten, nie echte Konten.

Warum von Hand:
- Edge 158 ließ sich auf deinem Rechner nicht fernsteuern. Auf dem Windows-Runner der CI hat
  die vollständige automatische Prüfung in Edge 158.0.4370.33 alle 12 Punkte bestanden. Diese
  Prüfung von Hand ist deshalb **optional**: Sie bestätigt das Ergebnis auf deinem eigenen
  Edge.
- Das Neuladen der Erweiterung kann die Automatisierung in Chrome nicht prüfen: Chrome sperrt
  eine über DevTools geladene Erweiterung nach dem Neuladen. Deshalb gibt es Teil 2.

Dein normales Edge- und Chrome-Profil bleibt unberührt: Beide laufen mit einem eigenen,
temporären Profilordner.

## Vorbereitung

In PowerShell:

```powershell
cd C:\Workspace\compact-totp-authenticator
git fetch origin; git checkout dev/1.1-b1-chromium-platform; git pull
npm run build:targets
```

Ergebnis: der Ordner `dist\targets\chromium`.

## 1. Edge

```powershell
& "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --user-data-dir="$env:TEMP\cta-edge-test" --no-first-run
```

1. `edge://extensions` öffnen, links **Entwicklermodus** einschalten, **Entpackte Erweiterung
   laden**, dann `C:\Workspace\compact-totp-authenticator\dist\targets\chromium` wählen.
2. Über das Puzzle-Symbol CTA anheften. Die Einstellungen öffnen sich: Test-Master-Passwort
   festlegen, z. B. `Edge-Test-Master-2026!`, und zwei Konten mit dem Testschlüssel
   `JBSWY3DPEHPK3PXP` anlegen.
3. **Allgemein → Verhalten → Automatisch sperren nach:** 5 Minuten.

| Nr. | Schritt | Erwartet | Ergebnis |
|---|---|---|---|
| E-1 | Popup öffnen (Symbol oder Strg+Umschalt+2) | Konten mit Codes, ohne Passwort. Das Symbol ist ein graues Schild | |
| E-2 | Popup schließen, **20 s** warten, wieder öffnen | ohne Passwort entsperrt | |
| E-3 | Popup schließen, **90 s** nichts tun, wieder öffnen | ohne Passwort entsperrt | |
| E-4 | Im Popup auf das Schloss klicken, dann wieder öffnen | Passwortfeld (gesperrt) | |
| E-5 | Entsperren. Einstellungen: automatisch sperren nach **1 Minute**. Popup schließen, **70 s** warten, öffnen | Passwortfeld | |
| E-6 | Entsperren. `edge://extensions` → bei CTA **Neu laden** (Kreispfeil). Popup öffnen | Passwortfeld; nach dem Entsperren sind alle Konten da | |
| E-7 | Entsperren. Edge ganz schließen und mit demselben Befehl wieder starten. Popup öffnen | Passwortfeld; nach dem Entsperren sind alle Konten da | |
| E-8 | Einstellungen → Darstellung → Dunkel, Popup ansehen | Popup dunkel, gut lesbar | |

Aufräumen: Edge schließen, dann `Remove-Item -Recurse -Force "$env:TEMP\cta-edge-test"`.

## 2. Chrome: nur das Neuladen

```powershell
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --user-data-dir="$env:TEMP\cta-chrome-test" --no-first-run
```

`chrome://extensions` → **Entwicklermodus** → **Entpackte Erweiterung laden** →
`dist\targets\chromium`. Ein Test-Master-Passwort festlegen und ein Konto anlegen.

| Nr. | Schritt | Erwartet | Ergebnis |
|---|---|---|---|
| C-1 | Entsperren, dann in `chrome://extensions` bei CTA **Neu laden**. Popup öffnen | Passwortfeld; nach dem Entsperren sind alle Konten da | |

Aufräumen: Chrome schließen, dann `Remove-Item -Recurse -Force "$env:TEMP\cta-chrome-test"`.

Rückmeldung bitte als Liste, zum Beispiel „E-1 OK, E-5 Fehler: …, C-1 OK“, dazu die Edge-Version
aus `edge://settings/help`.
