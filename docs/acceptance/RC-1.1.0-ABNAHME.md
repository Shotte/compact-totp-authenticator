# CTA 1.1.0 – Abnahme-Checkliste für den Eigentümer (Entwurf, 2026-12-04)

Diese Liste fasst die **manuellen** Prüfungen zusammen, die vor dem Release noch fehlen. Alles
Automatische läuft in der CI. Nur synthetische Daten verwenden:
- Testkarte `docs/acceptance/android-qr-testkarte.png`
- erfundene Kontonamen
- ein Testpasswort, das du nirgends sonst nutzt

Ergebnis je Zeile: **OK / Fehler / nicht getestet**, bei Fehler ein Bildschirmfoto.

| Block | Wann | Was du brauchst |
|---|---|---|
| A | **erledigt 2026-12-04:** G-21 PASS, G-13 Popup PASS, G-13 Einstellungen FEHLER | – |
| A2 | mit einem Build, der den Fix aus PR #64 enthält | S24 Ultra |
| B, C | sofort, mit dem Stand von #59 (später `main`) | Windows-PC mit Firefox, Chrome und Edge |
| D | erst mit einem Android-Build, der die Sprachwahl enthält (siehe D.0) | S24 Ultra |
| E, F | erst nach deiner Freigabe für WP-8 (Release-Kandidat) | – |

## 0. Prüfstand vorbereiten (für B und C)

PowerShell, ein frischer Worktree, der dein Arbeitsverzeichnis nicht berührt:

```powershell
$Repo = "C:\Workspace\compact-totp-authenticator"
$Ref  = "origin/dev/1.1-c-i18n"   # nach dem Merge von #59: "origin/main"
$Wt   = "C:\Workspace\_cta-rc-check"
git -C $Repo fetch origin
git -C $Repo worktree add --detach $Wt $Ref
Set-Location $Wt
npm ci --ignore-scripts
npm test
node scripts/build-targets.mjs all --zip
node scripts/check-release.mjs
node scripts/check-release.mjs dist/targets/chromium --target chromium
Get-FileHash dist\targets\chromium.zip -Algorithm SHA256
```

Erwartung:
- `npm test` ohne Fehler;
- die Audits melden „29/29 checks OK“ und „32/32 checks OK“.

**QR-Testseite für B.** Lass das folgende Fenster offen und öffne im Browser `http://127.0.0.1:8765/`:

```powershell
Set-Location C:\Workspace\_cta-rc-check
node -e "require('http').createServer((q,s)=>{s.setHeader('content-type','text/html');s.end('<img src=data:image/png;base64,'+require('fs').readFileSync('docs/acceptance/android-qr-testkarte.png').toString('base64')+' style=width:420px>')}).listen(8765,'127.0.0.1')"
```

**Aufräumen am Ende:**

```powershell
git -C C:\Workspace\compact-totp-authenticator worktree remove --force C:\Workspace\_cta-rc-check
```

## A. Android G-21 und G-13 (signiertes Android-Test 1.0.0.5)

Layout und Darstellung des Popups sind seit 1.0.0.5 unverändert: `popup.html` und `popup.css`
sind gleich. Geändert hat sich nur das Laden der Sprache in `popup.js` und `lib/ui.js`; das prüft
D. Deshalb genügt der vorhandene Build. Die Schritte stehen in `docs/acceptance/ANDROID-GERAETETEST.md`.

| ID | Schritt | Erwartung |
|---|---|---|
| A-1 (G-21) | Zwei Konten manuell anlegen: „Example Mail (alice@example.test)“ mit `JBSWY3DPEHPK3PXP` und „Example Mail (bob@example.test)“ mit `JBSWY3DPEHPK3PXQ`. Danach das Overlay öffnen | Je Zeile: Name höchstens zweizeilig, darunter der **vollständige** Code (8 Ziffern bei CTA Test B). alice und bob sind unterscheidbar. Tippen kopiert, langes Drücken zeigt den Namen |
| A-2 (G-13) | Android → Display → Anzeigegröße und Schriftgröße auf Maximum. Overlay, CTA-Einstellungen und einmal den Bildschirmausschnitt öffnen | Keine waagerechte Scrollleiste, nichts abgeschnitten, jeder Code vollständig. Danach zurückstellen |

### Ergebnis 2026-12-04 (Gerätetest, 1.0.0.5)

| Prüfung | Ergebnis |
|---|---|
| G-21 | PASS |
| G-13 Popup | PASS |
| **G-13 Einstellungsseite** | **FEHLER**: Titel, Sperren-Knopf und Tabs ragen über den Bildschirm; nur nach Verkleinern per Hand bedienbar |

**Ursache und Fix:** PR #64 (`docs/evidence/1.1-b3/G13-SETTINGS-REFLOW.md`).

## A2. Wiederholung G-13 Einstellungsseite (nach #64, neuer signierter Build nötig)

Vorbereitung:
- Android → Einstellungen → Anzeige: „Bildschirmzoom“ bzw. „Anzeigegröße“ auf Maximum, „Schriftgröße“ auf Maximum.
- CTA-Einstellungen öffnen und **nicht** von Hand zoomen.

| ID | Schritt | Erwartung |
|---|---|---|
| A2-1 | Seite öffnen | Titel vollständig lesbar (darf umbrechen). „Sperren“ neben oder unter dem Titel, ganz auf dem Bildschirm |
| A2-2 | Tabs | Alle vier sichtbar, ohne seitliches Wischen (dürfen in zwei Reihen stehen); jeder öffnet mit einem Tippen |
| A2-3 | 2FA-Einträge: QR-Karten, „Konto manuell hinzufügen“ öffnen, Kontoliste | Bearbeiten, Löschen, ↑ und ↓ ganz sichtbar und tippbar; lange Namen brechen um |
| A2-4 | Darstellung, QR Scanner, Allgemein | Jede Überschrift, Auswahl, Liste und jeder Knopf ganz sichtbar, nirgends seitliches Scrollen |
| A2-5 | Zwei-Finger-Zoom | Möglich, aber nie nötig |
| A2-6 | Popup (wie G-13) | weiterhin PASS |

Danach Anzeige- und Schriftgröße zurückstellen. Jede Zeile OK / Fehler mit Bildschirmfoto.

## B. Desktop: QR per Bildschirmausschnitt in Firefox, Chrome und Edge

Das ist der Release-Blocker aus ROADMAP R1.1-n: der echte Ablauf über `activeTab`, ohne die
Host-Berechtigung, die nur der Test-Build hat.

**Profile starten** (je ein leeres Testprofil):

```powershell
$Wt = "C:\Workspace\_cta-rc-check"
New-Item -ItemType Directory -Force "$env:TEMP\cta-rc-ff","$env:TEMP\cta-rc-chrome","$env:TEMP\cta-rc-edge" | Out-Null
& "C:\Program Files\Mozilla Firefox\firefox.exe" -no-remote -profile "$env:TEMP\cta-rc-ff" "about:debugging#/runtime/this-firefox"
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --user-data-dir="$env:TEMP\cta-rc-chrome" --no-first-run "chrome://extensions"
& "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --user-data-dir="$env:TEMP\cta-rc-edge" --no-first-run "edge://extensions"
```

**Erweiterung laden:**
- **Firefox:** „Temporäres Add-on laden“ → `C:\Workspace\_cta-rc-check\src\manifest.json`.
- **Chrome und Edge:** Entwicklermodus einschalten → „Entpackte Erweiterung laden“ → `C:\Workspace\_cta-rc-check\dist\targets\chromium`. Danach das CTA-Symbol anheften.

| ID | Schritt (in jedem der drei Browser) | Erwartung |
|---|---|---|
| B-1 | Tresor mit Testpasswort einrichten. Die Seite `http://127.0.0.1:8765/` öffnen | – |
| B-2 | Auf dieser Seite: CTA-Symbol → „QR-Code scannen“ (Einstellung „Automatisch“) | Die Seite wird eingefroren angezeigt, **ohne** Berechtigungsabfrage |
| B-3 | Code A mit etwas Rand auswählen | Vorschau mit maskiertem Schlüssel; „Konto hinzufügen“ legt es an |
| B-4 | Dasselbe mit Code B wiederholen. Danach Code A noch einmal | Code B wird angelegt. Code A: Hinweis „Bereits gespeichert“, kein Duplikat |
| B-5 | Escape während der Auswahl | Abbruch, nichts gespeichert |
| B-6 | Firefox `about:addons` bzw. die Details der Erweiterung in Chrome/Edge: Berechtigungen ansehen | Nur Speicher, Alarme, aktiver Tab (optional: Leerlauf). **Kein** Zugriff auf Websites |

## C. Sprachwahl in Chrome und Edge (Sichtprüfung)

Funktional prüft das der Check L-1 in der CI: Französisch, Optionen und echtes Popup. Hier geht
es um das Aussehen. Profile aus B weiterverwenden.

| ID | Schritt | Erwartung |
|---|---|---|
| C-1 | Einstellungen → Allgemein → Sprache → „Português (Brasil)“ | Die Seite lädt neu, alles ist portugiesisch, die Tabs sind nicht abgeschnitten |
| C-2 | Popup öffnen. Einstellungen → QR Scanner → Methode „Immer fragen“, dann im Popup „QR-Code scannen“ | Popup und Scan-Auswahl auf Portugiesisch. Die Untertitel dürfen umbrechen, nichts ist abgeschnitten |
| C-3 | Dasselbe mit „Italiano“ und „Polski“ | wie C-1 und C-2 |
| C-4 | Sprache zurück auf „Automatisch“ | Wieder die Browsersprache. Der Erweiterungsname in den Browsermenüs folgt immer der Browsersprache |
| C-5 | Firefox: C-1 bis C-4 einmal mit Französisch | wie oben |

## D. Android: Sprachwahl und Layout

**D.0 – Entscheidung nötig.** 1.0.0.5 enthält die Sprachwahl nicht. Zwei Wege:
1. **Empfohlen:** D als Teil der Geräteabnahme des Release-Kandidaten (WP-9), ohne
   Zwischen-Build.
2. Ein Android-Test-Build 1.0.0.6, nur für diese Prüfung. Das widerspräche deiner Entscheidung
   „kein 1.0.0.6 ohne konkreten Bedarf“, solange D nicht vorgezogen werden muss.

| ID | Schritt | Erwartung |
|---|---|---|
| D-1 | CTA-Einstellungen → Allgemein → Sprache → „Português (Brasil)“ | Die Seite lädt neu auf Portugiesisch. Das Overlay ist beim nächsten Öffnen portugiesisch |
| D-2 | Overlay → „QR-Code scannen“ (Auswahl erscheint immer) | Keine abgeschnittenen Knöpfe. Untertitel dürfen umbrechen |
| D-3 | D-1 und D-2 mit „Italiano“, dann mit maximaler Schriftgröße (wie G-13) | Keine waagerechte Scrollleiste, Codes vollständig |
| D-4 | Zurück auf „Automatisch“ | Wieder die Gerätesprache |

## E. Update 1.0.0 → 1.1.0 mit bestehendem Tresor (nach dem Signieren des Kandidaten)

Automatisch prüft das `test/browser/update-test.mjs` in der CI (ESR, unsignierter Update-Pfad).
Laut RELEASE.md §5 ist die **signierte** Prüfung Release-blockierend.

| ID | Schritt | Erwartung |
|---|---|---|
| E-1 | Testprofil mit dem gelisteten CTA 1.0.0 von AMO. Tresor mit 5 synthetischen Konten anlegen, eigene Reihenfolge und ein Design einstellen | – |
| E-2 | Den signierten 1.1.0-Kandidaten aus der Datei installieren (`about:addons` → Zahnrad → „Add-on aus Datei installieren“) | Update ohne neue Berechtigungsabfrage, gleiche Erweiterungs-ID |
| E-3 | Entsperren | Alle 5 Konten, gleiche Reihenfolge, Codes stimmen. Einstellungen erhalten, die Sprache steht auf „Automatisch“ |
| E-4 | Firefox neu starten, erneut entsperren | wie E-3 |

## F. Paket und Integrität des Release-Kandidaten (WP-8, erst nach deiner Freigabe)

**Vorher zu entscheiden (Plan A-3):** Das Firefox-Paket bekommt für Firefox für Android
`gecko_android` (Minimum 142). Heute verlangt `check-release` „desktop only“. Diese Prüfung wird
mit der Freigabe umgestellt.

```powershell
Set-Location C:\Workspace\_cta-rc-check
git -C . log -1 --oneline                  # muss der freigegebene main-Commit sein
npm ci --ignore-scripts
npm test
npm run release:source -- --version 1.1.0 --no-update-url
node scripts/check-release.mjs dist/signing/1.1.0/source
node scripts/build-targets.mjs chromium --zip
node scripts/check-release.mjs dist/targets/chromium --target chromium
$h1 = (Get-FileHash dist\targets\chromium.zip -Algorithm SHA256).Hash
node scripts/build-targets.mjs chromium --zip
$h2 = (Get-FileHash dist\targets\chromium.zip -Algorithm SHA256).Hash
"reproduzierbar: $($h1 -eq $h2)  $h1"
```

Signieren und veröffentlichen sind **eigene Schritte mit eigener Freigabe**: `docs/SIGNING.md`;
Chrome Web Store und Edge Add-ons sind getrennte Entscheidungen. Den signierten Kandidaten prüfst
du danach so:

```powershell
node scripts/verify-signed.mjs "C:\Pfad\zum\signierten-1.1.0.xpi" dist/signing/1.1.0
```

| ID | Prüfung | Erwartung |
|---|---|---|
| F-1 | `release:source` und `check-release` | alle Checks OK, `SHA256SUMS` notiert |
| F-2 | Chromium-ZIP zweimal gebaut | gleicher SHA-256 |
| F-3 | `verify-signed` | PASS, gleiche ID und Version 1.1.0 |
| F-4 | Danach E-1 bis E-4 mit genau diesem XPI | OK |

## Bereits automatisch abgedeckt (kein Handlungsbedarf)

| Bereich | Prüfung |
|---|---|
| Sprachwahl | L-1 in Firefox ×5 und in Chrome/Edge |
| Layout aller 8 Sprachen | emuliert in Firefox Desktop (`docs/evidence/1.1-c/locale-layout-win32.json`), kein Befund über Deutsch hinaus |
| Übersetzungen | Schlüssel und Platzhalter vollständig; sicherheitsrelevante Formulierungen unabhängig gegengelesen (4 Korrekturen) |
| Android-Emulator-Gate | Firefox 160 und 162 Beta |

**Weiter offen:** die muttersprachliche Prüfung der sechs maschinell erstellten Übersetzungen
(`docs/evidence/1.1-c/TRANSLATION-REVIEW.md`).
