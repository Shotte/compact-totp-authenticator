# 1.1-B2 – Browser-Kurztests auf der Windows-Test-VM (Entwurf)

Für Ralf, in der **interaktiven RDP-Sitzung** auf der Test-VM. Nur synthetische Testdaten,
Wegwerf-Profile. **Keine Änderung am Forgejo-Runner, an SSH, an der Firewall oder am Netzwerk.**
Edge ist schon installiert. Brave und Vivaldi werden erst nach deiner gesonderten Freigabe
installiert (Teil 3).

Die Rechner-Details (Adresse, VM-ID) stehen absichtlich nicht im Repository.

Bekannter Stand der VM laut deinem Inventar:
- Windows 11 Pro 26200, 8 logische CPUs, 12 GB RAM;
- 16,5 GB frei auf C:;
- Edge 158.0.4370.45, Node.js 24.19.0, Git 2.55.0;
- ForgejoRunner läuft als Dienst (LocalSystem, also ohne Desktop);
- die Popup-Tests brauchen deshalb deine angemeldete RDP-Sitzung.

## 1. Einmalig: Arbeitskopie in einem eigenen Ordner

```powershell
$W = Join-Path $env:TEMP 'cta-vm-smoke'
git clone --depth 1 --branch dev/1.1-b2-chromium-integration https://github.com/Shotte/compact-totp-authenticator.git $W
cd $W
git log -1 --format='%h %s'
node scripts/build-targets.mjs chromium
```

- `npm ci` ist **nicht** nötig: Die Chromium-Skripte nutzen nur Node-Bordmittel.
- Platzbedarf: etwa 15 MB.

## 2. Edge: automatischer Kurztest in der RDP-Sitzung (etwa 20 Minuten)

Vorher prüfen, dass gerade kein Forgejo-Job läuft. Läuft einer, warten:

```powershell
Get-Process | Where-Object { $_.ProcessName -match 'act|runner|node' } | Select-Object ProcessName,Id,SessionId,CPU
```

Dann, im selben Ordner:

```powershell
cd (Join-Path $env:TEMP 'cta-vm-smoke')
$env:RESULTS_DIR = Join-Path $env:TEMP 'cta-vm-results'
$Edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
node test/chromium/chromium-check.mjs $Edge          # 12 Prüfungen zum Sitzungsschlüssel, etwa 15 min
node test/chromium/chromium-suite.mjs $Edge          # Funktionssuite, etwa 5 min
Get-ChildItem $env:RESULTS_DIR
```

- Während des Laufs öffnet sich ein Edge-Fenster mit einem eigenen temporären Profil. **Bitte
  nicht anklicken und die RDP-Sitzung nicht minimieren**: Ein minimiertes RDP-Fenster kann den
  Desktop anhalten, dann öffnet sich das Popup nicht.
- Ergebnis: am Ende je eine Zeile `… PASS, … FAIL/ERROR …`. Schick mir bitte die beiden
  JSON-Dateien aus `cta-vm-results`.
- Falls Edge auch hier nicht auf die Fernsteuerung reagiert (wie auf deinem Rechner): als
  Rückfall die Prüfung von Hand aus `docs/evidence/1.1-b1/ABNAHME-EDGE.md`.

## 3. Vorschlag: Brave und Vivaldi (erst nach Freigabe installieren)

| | Brave | Vivaldi |
|---|---|---|
| Quelle | offizieller Installer (brave.com bzw. GitHub-Releases mit SHA-256-Prüfsummen) | offizieller Installer von vivaldi.com |
| Installationsart | pro Benutzer (`%LOCALAPPDATA%\BraveSoftware`); richtet einen Update-Dienst und Aufgaben ein | **Standalone-Installation** in einen eigenen Ordner, z. B. `C:\cta-browsers\vivaldi`; ohne Update-Dienst, vollständig per Ordner entfernbar |
| Platz Programm | etwa 0,6–0,8 GB | etwa 0,5–0,7 GB |
| Platz Testprofil (temporär) | 50–150 MB pro Lauf | 50–150 MB pro Lauf |
| Lauf | `node test/chromium/chromium-check.mjs <brave.exe> --quick`, dann `chromium-suite.mjs <brave.exe>` | dasselbe mit `vivaldi.exe` |

- **Gesamt:** höchstens etwa 2 GB inklusive Profile. Danach bleiben auf C: mindestens etwa
  14 GB frei.
- **Empfehlung:**
  - Vivaldi als Standalone, damit nichts im System verbleibt.
  - Brave nur, wenn du den Update-Dienst akzeptierst. Sonst Brave weiter von Hand (wie Opera).
- **Unterstützung:** Beide gelten für 1.1 als „kompatibilitätsgetestet“, nicht als
  offiziell unterstützt. Es entsteht kein CI-Job und keine Runner-Änderung.
- **Laufender Aufwand:**
  - Browser-Updates: Brave aktualisiert sich selbst; Vivaldi standalone von Hand, etwa
    monatlich.
  - Pro Testrunde etwa 25 Minuten in der RDP-Sitzung.
  - Kein Einfluss auf den Forgejo-Runner, solange nicht gleichzeitig ein Job läuft. RAM: ein
    Testbrowser braucht etwa 0,5–1 GB von 12 GB.

## 4. Aufräumen (mit Pfadprüfung)

Alle Testbrowser schließen. Dann:

```powershell
cd $env:USERPROFILE
foreach ($n in 'cta-vm-smoke', 'cta-vm-results') {
  $P = Join-Path $env:TEMP $n
  if ((Split-Path $P -Leaf) -eq $n -and (Test-Path -LiteralPath $P)) { Remove-Item -LiteralPath $P -Recurse -Force }
}
# Wegwerf-Profile der Testläufe (Ordner cta-chromium-* im TEMP)
Get-ChildItem $env:TEMP -Directory -Filter 'cta-chromium-*' | ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force }
```

Brave oder Vivaldi entfernen (nur falls installiert):
- **Vivaldi standalone:** den Installationsordner nach Pfadprüfung löschen.
- **Brave:** Einstellungen → Apps → Brave → Deinstallieren.
