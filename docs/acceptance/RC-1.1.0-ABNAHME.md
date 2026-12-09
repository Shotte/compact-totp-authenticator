# CTA 1.1.0 – Abnahme-Checkliste für den Eigentümer (Stand 2026-12-09: RC3 1.0.92 abgenommen, B, C, E, A2 und D bestanden)

> **Ergebnis (gemeldet 2026-12-09, vom Eigentümer von Hand geprüft):** B 24/24, C 9/9, E-1…E-4,
> A2 7/7 plus Kamera und D 4/4 bestanden.
> - **Beobachtungen ohne Datenverlust:** UX-01 (#84), UX-02 (#85), E-UX-01 (#86), A2-KAMERA-01
>   (erwartetes Verhalten).
> - **Bericht:** `docs/evidence/1.1-rc3/ACCEPTANCE-RC3.md`; Bewertung und Gates:
>   `docs/RELEASE-DECISION-1.1.0.md`.
> - **Was die Sprachprüfungen (C, D, G-5 bis G-7, G-A1) belegen:** Sprachwahl, Anzeige,
>   vollständige und lesbare Darstellung ohne Abschneiden sowie die Bedienbarkeit. **Nicht** belegt
>   sind, ob die Übersetzungen inhaltlich stimmen und verständlich sind; das wurde nicht von
>   Muttersprachlern geprüft. Dafür gibt es nur die KI-gestützte Prüfung (Klarstellung des
>   Eigentümers, 2026-12-09).
> - **Offen:** nur die Release-Entscheidung des Eigentümers. Die Sprachregel für 1.1.0 steht in
>   `docs/RELEASE-DECISION-1.1.0.md` §4.
> - **Android-Test 1.0.0.5** ist vom Eigentümer bereits deinstalliert. Hinweise unten, die es
>   erwähnen, sind historisch.

> **Kandidatenwechsel RC2 → RC3 (2026-12-08).** RC3 `1.0.92` korrigiert nur Texte: Chrome und
> Edge zeigten bei Export und Leerlauf-Sperre „Firefox“ (PR #79, gemergt als `5eac7af`;
> `docs/evidence/1.1-rc3/RC3.md`). Damit gilt:
> - **RC2 1.0.91 ist historisch.** Seine signierten Ergebnisse (`verify-signed` 6/6, Update-Test,
>   SHA-256 `1e139461…6b85`) bleiben Nachweis, sie zählen nicht für RC3.
> - **Die finale Abnahme läuft auf RC3.** Die Schritte unten nennen schon `1.0.92` und den
>   Worktree `C:\Workspace\_cta-rc3` (XPI-Name auf dem Handy: `cta-rc-1.0.92.xpi`).
>   Chromium-ZIP RC3: `0eacf3a2…5c01f`.
> - **B und C** laufen auf den unsignierten RC3-Builds (#79 ist gemergt).
>   **E, A2 und D** laufen mit dem signierten 1.0.92 (signiert 2026-12-08, SHA-256
>   `b92566e0…f2a1`). Ergebnisse, die schon auf RC2 erfasst wurden, bitte auf RC3 wiederholen.
> - Wird RC3 nicht freigegeben, bleibt RC2 der Kandidat; dann gilt der Stand dieser Liste vor
>   dem 2026-12-08 (Git-Historie) für 1.0.91.

Diese Liste fasst die **manuellen** Prüfungen zusammen, die vor dem Release noch fehlen. Alles
Automatische läuft in der CI. Nur synthetische Daten verwenden:
- Testkarte `docs/acceptance/android-qr-testkarte.png`
- erfundene Kontonamen
- ein Testpasswort, das du nirgends sonst nutzt

Ergebnis je Zeile: **OK / Fehler / nicht getestet**, bei Fehler ein Bildschirmfoto.

| Block | Wann | Was du brauchst |
|---|---|---|
| A | **erledigt 2026-12-04:** G-21 PASS, G-13 Popup PASS, G-13 Einstellungen FEHLER | – |
| A2 | **erledigt 2026-12-09:** 7/7 PASS, Kamera PASS | S24 Ultra |
| B, C | **erledigt 2026-12-09:** B 24/24, C 9/9 PASS | Windows-PC mit Firefox, Chrome und Edge |
| D | **erledigt 2026-12-09:** 4/4 PASS | S24 Ultra |
| E, F | **erledigt:** E-1…E-4 PASS (2026-12-09), F-1…F-4 (2026-12-08) | Windows-PC, Wegwerfprofil |

**Reihenfolge (ein Durchgang):**

| Schritt | Block | Wann | Dauer (ca.) |
|---|---|---|---|
| 1 | §0 QR-Testseite starten, dann **B** (B-1…B-8) in Firefox, Chrome und Edge | sofort | 30 min |
| 2 | **C-a** (C-1…C-5) in denselben Profilen, dann **C-b** (C-6, C-7) mit `--lang=fr`; danach die Desktop-Profile löschen | sofort | 20 min |
| 3 | **erledigt 2026-12-08:** signiertes 1.0.92 geprüft (`verify-signed` 6/6, Update-Test U-1…U-8 und U-signed PASS; RC3.md §8). RC2 1.0.91 am 2026-12-07 ebenso (RC2.md §8, historisch) | – | – |
| 4 | **E** (E-1…E-5): Update 1.0.0 → 1.0.92 von Hand im Wegwerfprofil | nach Schritt 3 | 15 min |
| 5 | XPI per USB-Dateiübertragung aufs S24 Ultra, Installation in der Test-App (A2, Vorbereitung) | nach Schritt 3 | 10 min |
| 6 | **A2** (A2-1…A2-7) bei maximaler Anzeige- und Schriftgröße, dann **D** (D-1…D-4: Portugiesisch, Italienisch, zurück auf Automatisch); danach aufräumen | nach Schritt 5 | 30 min |

Ergebnisse je Zeile an Claude melden. Lokalisierung (G-L10N) und die Gerätetests bleiben offen, bis du sie ausdrücklich abnimmst.

**Kandidat:** RC3, Version `1.0.92`, unlisted auf der Produktions-ID von AMO signiert (2026-12-08; `verify-signed` 6/6, signierter Update-Test bestanden, SHA-256 `b92566e0…f2a1`, Datei `C:\Workspace\_cta-rc3\dist\signing\1.0.92\signed\compact_totp_authenticator-1.0.92.xpi`), an niemanden verteilt
(D-1). Er kommt **nie** in dein tägliches Firefox-Profil, weder am PC noch auf Android. Stand und
Hashes: `docs/evidence/1.1-rc2/RC2.md`. RC1 `1.0.90` ist signiert und geprüft, aber ohne den Hinweis unter „Website (optional)“; er bleibt nur als Nachweis (`docs/evidence/1.1-rc/RC1.md`); Ablauf: `docs/PLAN-WP8-RC-1.1.0.md`.

## 0. Prüfstand (für B und C)

Der Prüfstand ist der RC3-Worktree `C:\Workspace\_cta-rc3`. Claude hat ihn am 2026-12-08 gebaut
und geprüft (`docs/evidence/1.1-rc3/RC3.md`): `npm test` 354/354, die Audits 29/29 und 32/32,
Chromium-ZIP `0eacf3a2…5c01f`. Er steht auf `main` `5eac7af` (`src`-Tree `0a7c7b2`, gleich RC3). Du musst nichts bauen. Kontrolle,
falls du willst:

```powershell
Set-Location C:\Workspace\_cta-rc3
git log -1 --oneline                                   # 5eac7af Merge pull request #79 ...
(Get-FileHash dist\targets\chromium.zip -Algorithm SHA256).Hash   # 0EACF3A297B74FFB59F89D4EAC59C103E5E270B73B6825AF78AA4F0907B5C01F
```

**QR-Testseite für B.** Lass das folgende Fenster offen und öffne im Browser `http://127.0.0.1:8765/`:

```powershell
Set-Location C:\Workspace\_cta-rc3
node -e "require('http').createServer((q,s)=>{s.setHeader('content-type','text/html');s.end('<img src=data:image/png;base64,'+require('fs').readFileSync('docs/acceptance/android-qr-testkarte.png').toString('base64')+' style=width:420px>')}).listen(8765,'127.0.0.1')"
```

Den Worktree `_cta-rc3` **nicht** löschen: Er enthält den signierten Kandidaten RC3 und seine Nachweise.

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

## A2. Wiederholung G-13 Einstellungsseite (mit dem signierten Kandidaten 1.0.92)

Vorbereitung:
- Den signierten Kandidaten aufs Gerät bringen, **per normaler USB-Dateiübertragung** (kein USB-Debugging nötig): S24 Ultra per USB-Kabel anschließen, am Handy „Dateien übertragen“ wählen, im Windows-Explorer die Datei `C:\Workspace\_cta-rc3\dist\signing\1.0.92\signed\*.xpi` in den Ordner `Galaxy S24 Ultra\Interner Speicher\Download` kopieren und dort in `cta-rc-1.0.92.xpi` umbenennen.
- In der Firefox-App, in der bisher Android-Test 1.0.0.5 läuft (Beta oder Nightly), **nicht** in deinem täglichen Firefox: Einstellungen → „Erweiterung aus Datei installieren“ → `Download/cta-rc-1.0.92.xpi` → Hinzufügen. Fehlt der Eintrag: Einstellungen → „Über Firefox …“ → fünfmal auf das Logo tippen. Android-Test 1.0.0.5 bleibt installiert; es hat eine andere ID und einen eigenen Speicher. Kontrolle: Menü → Erweiterungen zeigt „Compact TOTP Authenticator“ 1.0.92 und daneben unverändert „(Android-Test)“ 1.0.0.5.
- Mit erfundenem Testpasswort einrichten und die zwei Konten aus A-1 anlegen.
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
| A2-7 | 2FA-Einträge → „Konto manuell hinzufügen“ öffnen | Unter „Website (optional)“ steht der Hinweis „Wird verwendet, um passende Konten hervorzuheben …“ vollständig (darf umbrechen), nichts abgeschnitten |

Danach Anzeige- und Schriftgröße zurückstellen. Aufräumen nach A2 und D (nur auf deine Anweisung): „Compact TOTP Authenticator“ 1.0.92 entfernen und `Download/cta-rc-1.0.92.xpi` in „Eigene Dateien“ löschen. Android-Test 1.0.0.5 ist schon deinstalliert. Jede Zeile OK / Fehler mit Bildschirmfoto.

## B. Desktop: QR per Bildschirmausschnitt in Firefox, Chrome und Edge

Das ist der Release-Blocker aus ROADMAP R1.1-n: der echte Ablauf über `activeTab`, ohne die
Host-Berechtigung, die nur der Test-Build hat.

**Was du testest:** unsignierte Entwicklungs-Builds aus `main`, nicht den reservierten Kandidaten
1.0.92:
- Firefox: `src/` als temporäres Add-on;
- Chrome und Edge: `dist\targets\chromium`.

Der Inhalt ist derselbe wie beim Kandidaten. Die Chromium-ZIP aus §0 hat denselben SHA-256
`0eacf3a2…5c01f`. Jeder Browser läuft mit einem **eigenen, leeren Wegwerfprofil**: Dein normales
Profil und dein echter Tresor bleiben unberührt. Nur das Testpasswort und die Testkarte verwenden.

**Vorher:** §0 ausführen (Prüfstand und QR-Testseite). Das Fenster mit der QR-Testseite bleibt
offen.

**Profile starten** (in einem zweiten PowerShell-Fenster):

```powershell
$P = "$env:TEMP\cta-rc-desktop"
New-Item -ItemType Directory -Force "$P\ff","$P\chrome","$P\edge" | Out-Null
& "C:\Program Files\Mozilla Firefox\firefox.exe" -no-remote -profile "$P\ff" "about:debugging#/runtime/this-firefox"
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --user-data-dir="$P\chrome" --no-first-run --no-default-browser-check "chrome://extensions"
& "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --user-data-dir="$P\edge" --no-first-run --no-default-browser-check "edge://extensions"
```

**Erweiterung laden:**
- **Firefox:** „Temporäres Add-on laden…“ → `C:\Workspace\_cta-rc3\src\manifest.json`. Danach im Menü „Erweiterungen“ (Puzzle-Symbol) CTA an die Symbolleiste anheften.
- **Chrome:** oben rechts „Entwicklermodus“ einschalten → „Entpackte Erweiterung laden“ → Ordner `C:\Workspace\_cta-rc3\dist\targets\chromium`. Danach Puzzle-Symbol → CTA anheften.
- **Edge:** links „Entwicklermodus“ einschalten → „Entpackt laden“ → derselbe Ordner. Danach CTA in der Symbolleiste anzeigen.

| ID | Schritt (in jedem der drei Browser) | Erwartung |
|---|---|---|
| B-1 | CTA-Einstellungen öffnen sich nach dem Laden (sonst: CTA-Symbol). Tresor mit einem Testpasswort einrichten. Dann einen neuen Tab mit `http://127.0.0.1:8765/` öffnen | Testkarte mit zwei QR-Codes sichtbar |
| B-2 | Auf dieser Seite: CTA-Symbol → „QR-Code scannen“ (Scan-Methode „Automatisch“) | Die Seite erscheint eingefroren zur Auswahl, **ohne** Berechtigungsabfrage |
| B-3 | Code A mit etwas Rand auswählen | Vorschau mit maskiertem Schlüssel; „Konto hinzufügen“ legt das Konto an; im Popup erscheint ein Code |
| B-4 | Dasselbe mit Code B. Danach Code A noch einmal | Code B wird angelegt. Bei Code A: Hinweis „Bereits gespeichert“, kein Duplikat |
| B-5 | Erneut scannen und während der Auswahl Escape drücken | Abbruch, nichts gespeichert |
| B-6 | Berechtigungen ansehen: Firefox `about:addons` → CTA → „Berechtigungen“; Chrome/Edge: Erweiterungen → CTA → „Details“ | Nur Speicher, Alarme, aktiver Tab (optional: Leerlauf). **Kein** Zugriff auf Websites |
| B-7 | Popup auf einer Seite öffnen, deren Adresse zu einem Konto passt: Konto bearbeiten, Website `127.0.0.1` eintragen, Popup auf der Testseite öffnen | Das passende Konto ist hervorgehoben. Das ist die Funktion hinter dem Lesen der Tab-Adresse (Store-Angaben, CHROMIUM-LISTING §5) |
| B-8 | Einstellungen → 2FA-Einträge → „Konto manuell hinzufügen“ öffnen (und einmal ein Konto bearbeiten) | Unter „Website (optional)“ steht in einer kleinen Zeile „Wird verwendet, um passende Konten hervorzuheben, wenn du diese Website besuchst.“ Das Formular bleibt kompakt; nichts überlappt |

## C. Sprachwahl und automatische Spracherkennung in Chrome und Edge

Funktional prüft das der Check L-1 in der CI: Französisch, Optionen und echtes Popup. Hier geht
es um das Aussehen, um die Bedienung von Hand und um die automatische Erkennung.

**C-a Sprache von Hand** (Profile aus B weiterverwenden):

| ID | Schritt | Erwartung |
|---|---|---|
| C-1 | Einstellungen → Allgemein → Sprache → „Português (Brasil)“ | Die Seite lädt neu, alles ist portugiesisch, die Tabs sind nicht abgeschnitten |
| C-2 | Einstellungen → QR Scanner → Methode „Immer fragen“, dann Popup öffnen → „QR-Code scannen“ | Popup und Scan-Auswahl auf Portugiesisch. Untertitel dürfen umbrechen, nichts ist abgeschnitten |
| C-3 | Dasselbe mit „Italiano“ und „Polski“ | wie C-1 und C-2 |
| C-4 | Sprache zurück auf „Automatisch“ | Wieder die Browsersprache (hier Deutsch); die Auswahl heißt „Automatisch (Browsersprache)“. Der Erweiterungsname in den Browsermenüs folgt immer der Browsersprache, nicht der CTA-Einstellung |
| C-5 | Firefox: C-1 bis C-4 einmal mit „Français“ | wie oben |

**C-b Automatische Erkennung** (je ein **neues** Wegwerfprofil, Browser auf Französisch gestartet):

```powershell
$P = "$env:TEMP\cta-rc-desktop"
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --user-data-dir="$P\chrome-fr" --lang=fr --no-first-run --no-default-browser-check "chrome://extensions"
& "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --user-data-dir="$P\edge-fr" --lang=fr --no-first-run --no-default-browser-check "edge://extensions"
```

| ID | Schritt (Chrome und Edge) | Erwartung |
|---|---|---|
| C-6 | Browsermenüs sind französisch. CTA wie in B laden, Tresor einrichten | Einstellungsseite und Popup französisch. Die Sprache steht auf „Automatique (langue du navigateur)“ |
| C-7 | Sprache → „Deutsch“, dann zurück auf „Automatique (langue du navigateur)“ | erst Deutsch, dann wieder Französisch |

**Aufräumen** (erst alle Testbrowser schließen):

```powershell
Remove-Item -Recurse -Force "$env:TEMP\cta-rc-desktop"
```

Danach den Prüfstand wie in §0 beschrieben entfernen. Ergebnis je Zeile: OK / Fehler mit
Bildschirmfoto / nicht getestet.

## D. Android: Sprachwahl und Layout

**D.0 – entschieden (2026-12-05):** D läuft mit dem signierten Kandidaten 1.0.92, in derselben
Sitzung und App wie A2. Es gibt kein 1.0.0.6.

| ID | Schritt | Erwartung |
|---|---|---|
| D-1 | CTA-Einstellungen → Allgemein → Sprache → „Português (Brasil)“ | Die Seite lädt neu auf Portugiesisch. Das Overlay ist beim nächsten Öffnen portugiesisch |
| D-2 | Overlay → „QR-Code scannen“ (Auswahl erscheint immer) | Keine abgeschnittenen Knöpfe. Untertitel dürfen umbrechen |
| D-3 | D-1 und D-2 mit „Italiano“, dann mit maximaler Schriftgröße (wie G-13) | Keine waagerechte Scrollleiste, Codes vollständig |
| D-4 | Zurück auf „Automatisch“ | Wieder die Gerätesprache |

## E. Update 1.0.0 → Kandidat 1.0.92 mit bestehendem Tresor (nach dem Signieren)

**Automatisch:**
- Die CI prüft auf jedem `main`-Push den Code-Weg `v1.0.0` → aktueller Stand (ESR, unsigniert).
- Nach dem Signieren läuft der **signierte** Update-Test 1.0.0 → 1.0.92 mit
  `update-test.mjs --via-file`: Wegwerfprofil, synthetischer Tresor, Signaturprüfung an
  (`docs/PLAN-WP8-RC-1.1.0.md` §5). Er ist laut RELEASE.md §5 Release-blockierend; erwartet wird
  U-signed PASS.

**Von Hand zusätzlich** (der Weg, den ein Nutzer sieht), in einem eigenen Wegwerfprofil:

```powershell
New-Item -ItemType Directory -Force "$env:TEMP\cta-rc-update" | Out-Null
& "C:\Program Files\Mozilla Firefox\firefox.exe" -no-remote -profile "$env:TEMP\cta-rc-update" "about:addons"
```

| ID | Schritt | Erwartung |
|---|---|---|
| E-1 | Zahnrad → „Add-on aus Datei installieren“ → `C:\Workspace\compact-totp-authenticator\dist\signing\1.0.0\signed\b6d63835a4834f55a37a-1.0.0.xpi`. Das ist die AMO-Datei von 1.0.0 (SHA-256 `9e966e68…5178`). Tresor mit 5 synthetischen Konten anlegen, eigene Reihenfolge und ein Design einstellen | 1.0.0 installiert |
| E-2 | Zahnrad → „Add-on aus Datei installieren“ → die signierte Datei in `C:\Workspace\_cta-rc3\dist\signing\1.0.92\signed\` | Update ohne neue Berechtigungsabfrage. Gleiche Erweiterung, Version 1.0.92 |
| E-3 | Entsperren | Alle 5 Konten, gleiche Reihenfolge, Codes stimmen. Einstellungen erhalten, die Sprache steht auf „Automatisch“ |
| E-4 | Firefox neu starten (gleicher Befehl wie oben), erneut entsperren | wie E-3 |
| E-5 | Firefox schließen, dann `Remove-Item -Recurse -Force "$env:TEMP\cta-rc-update"` | Profil gelöscht |

**Android:** Ein Update gibt es dort im echten Betrieb nicht. AMO bietet 1.0.0 nur für Firefox
Desktop an (AMO-API: Anwendung `firefox`), also hat niemand 1.0.0 von AMO auf Android. Für
Android ist 1.1.0 eine Erstinstallation, und die prüfen A2 und D.

Optional und nur informativ, **vor** A2 in der Test-App:
- 1.0.0 aus der Datei installieren;
- einen Tresor mit 2 synthetischen Konten anlegen;
- den Kandidaten 1.0.92 aus der Datei darüber installieren;
- E-3 prüfen und dann mit A2 und D auf dieser Installation weitermachen.

1.0.0 war nie für Android freigegeben. Ein Fehler **vor** dem Update ist deshalb kein Befund gegen 1.1.0.

## F. Paket und Integrität des Kandidaten 1.0.92

Gebaut und geprüft hat Claude den Kandidaten am 2026-12-08 (`docs/evidence/1.1-rc3/RC3.md`):
- Quelle `bf23629` (in `main` als `5eac7af`), `src/`-Tree `0a7c7b2`;
- `SHA256SUMS` `2fd411d2…de63`;
- Chromium-ZIP `0eacf3a2…5c01f`;
- alle Pakete zweimal gebaut, mit gleichen Hashes.

Signiert hast du 1.0.92 am 2026-12-08 (unlisted). Signiertes XPI: SHA-256 `b92566e0…f2a1`.
F-1 bis F-4 sind erledigt (RC3.md §8); für dich bleibt F-5. Ein zweites Signieren gibt es nicht:
Der Preflight lehnt 1.0.92 jetzt ab, weil `signed\` existiert.

| ID | Prüfung (PLAN §4/§5) | Erwartung |
|---|---|---|
| F-1 | `sign-candidate.ps1 -Mode Preflight` (ohne Zugangsdaten): Hash der `SHA256SUMS`, 49 Dateien, Manifest, `src`-Tree = `origin/main`, `check-release` | erledigt 2026-12-08 vor dem Signieren: PASSED |
| F-2 | `sign-candidate.ps1 -Mode CheckAmo` (fragt Zugangsdaten verdeckt ab, liest nur) | erledigt 2026-12-08 (du, vor dem Signieren) |
| F-3 | `npm run verify:signed` | erledigt 2026-12-08: 6/6 OK, ID `{f587432b-…}`, Version 1.0.92, keine `update_url` |
| F-4 | Signierter Update-Test `--via-file` | erledigt 2026-12-08: U-1…U-8 und U-signed PASS (Firefox 161.0.1) |
| F-5 | Danach E-1 bis E-5 mit genau diesem XPI | OK |

## G. RC4 `1.0.93`: Nachprüfung der korrigierten Texte (nur diese)

> **Ergebnis (gemeldet 2026-12-09):** G-1 bis G-7 PASS in en, es, pt-BR, nl, pl und it
> (Darstellung und Bedienung, **keine** Prüfung der Übersetzungsqualität). G-A1 PASS
> auf dem S24 Ultra mit dem signierten 1.0.93 (it, pt-BR, es, nl, pl, maximale Schrift), zurück auf
> Automatisch PASS. Beobachtung G-UX-01: Sprachwechsel verwirft die offene Prüfung; sicher, #93
> (1.1.1). Nachweis: `docs/evidence/1.1-rc4/RC4.md` §9.

RC4 unterscheidet sich von RC3 **nur in 14 Texten** (Vergleich in
`docs/evidence/1.1-rc4/RC4.md` §4). Der Code ist bytegleich, deshalb gelten B, E und A2 weiter.
Diese Prüfung braucht **keine** Signatur.
- **Dauer:** etwa 20 Minuten.
- **Umgebung:** nur ein Wegwerfprofil, nur synthetische Daten. Nie dein echter Tresor, weil
  „Ersetzen“ Daten austauscht.
- **Nicht nötig:** B, C, D, E und A2 vollständig zu wiederholen.

**Start (PowerShell):**

```powershell
New-Item -ItemType Directory -Force "$env:TEMP\cta-rc4-test" | Out-Null
& "C:\Program Files\Mozilla Firefox\firefox.exe" -no-remote -profile "$env:TEMP\cta-rc4-test" "about:debugging#/runtime/this-firefox"
```

„Temporäres Add-on laden…“ → `C:\Workspace\_cta-rc4\src\manifest.json`. Dann über die
Symbolleiste → Zahnrad die CTA-Einstellungen öffnen.

**Testdaten (synthetisch):**
- Master-Passwort `RC4-Testpasswort-2026`;
- Export-Passwort `RC4-Exportpasswort-2026`;
- Konten:

  | Name | Geheimer Schlüssel |
  |---|---|
  | Alpha Mail | `JBSWY3DPEHPK3PXP` |
  | Beta Bank | `GEZDGNBVGY3TQOJQ` |
  | Gamma Cloud | `MFRGGZDFMZTWQ2LK` |
  | Delta Lokal | `KRUGKIDROVUWG2ZA` |
  | Epsilon Test | `NBSWY3DPO5XXE3DE` |

| ID | Schritt | Erwartung |
|---|---|---|
| G-1 | Mit dem Master-Passwort einrichten. 2FA-Einträge → „Konto manuell hinzufügen“: Alpha Mail, Beta Bank und Gamma Cloud anlegen | 3 Einträge |
| G-2 | Allgemein → Export und Sicherung → „Verschlüsselte CTA-Sicherung (empfohlen)“, Export-Passwort zweimal, Master-Passwort → „Exportieren“; Datei speichern | Sicherung mit 3 Einträgen |
| G-3 | „Gamma Cloud“ löschen, „Delta Lokal“ anlegen | Alpha, Beta, Delta |
| G-4 | Allgemein → „Wiederherstellen: Tresor durch eine verschlüsselte Sicherung ersetzen“: Datei, Export-Passwort und Master-Passwort → „Sicherung prüfen“ → „Tresor jetzt ersetzen“ → „Ersetzen“ | Tresor = Alpha, Beta, Gamma; der vorige Stand mit Delta ist jetzt die aufbewahrte Kopie |
| G-5 | „Epsilon Test“ anlegen und „Beta Bank“ löschen. Dann erneut „Sicherung prüfen“ (Datei und beide Passwörter), **nicht** ersetzen | Die Vorschau zeigt die Zählzeile, „nur im aktuellen Tresor: Epsilon“, „nur in der Sicherung: Beta“ und **zusätzlich** den Satz zur aufbewahrten Kopie mit Datum. Dann „Abbrechen“ |
| G-6 | Für jede Sprache **Español, Português (Brasil), Nederlands, Polski, Italiano, English**: Allgemein → Anzeigesprache → Sprache. Die Seite lädt neu. (a) In „Allgemein“ den Hinweis unter der Leerlauf-Sperre lesen. (b) G-5 wiederholen (Sicherung prüfen, Abbrechen) | Die Texte entsprechen der Spalte „New (RC4)“ in `docs/evidence/1.1-rc4/RC4.md` §2: (a) `idleLockNote` in es, pt-BR, nl, it; (b) Zählzeile, „Nur in der Sicherung“ (es) und der Satz zur aufbewahrten Kopie (en, es, pt-BR, nl, pl). Nichts abgeschnitten, keine waagerechte Scrollleiste. Der Tresor bleibt unverändert (Alpha, Gamma, Epsilon) |
| G-7 | Anzeigesprache → „Automatisch“. Firefox schließen. `Remove-Item -Recurse -Force "$env:TEMP\cta-rc4-test"` und die Sicherungsdatei aus den Downloads löschen | aufgeräumt |

**Android G-A1 (1.0.93 ist signiert, 2026-12-09).**

Datei: `C:\Workspace\_cta-rc4\dist\signing\1.0.93\signed\compact_totp_authenticator-1.0.93.xpi`,
SHA-256 `43ae35f8684a9368ab645b455f39ec25ad18f2ea30ff1a4df4372c4bcf1cd949`.

1. S24 Ultra per USB anschließen, am Handy „Dateien übertragen“ wählen.
2. Die Datei nach `Interner Speicher\Download` kopieren und dort in `cta-rc-1.0.93.xpi` umbenennen.
3. In der **Test-App** (Beta oder Nightly, nicht in deinem täglichen Firefox): Einstellungen →
   „Erweiterung aus Datei installieren“ → `Download/cta-rc-1.0.93.xpi`.
   - Ist dort noch 1.0.92 installiert, wird es auf 1.0.93 aktualisiert; der Testtresor bleibt.
   - Sonst ist es eine Neuinstallation.
   - Für G-A1 ist **kein Tresor nötig**: Der Hinweis steht auch im gesperrten Zustand unter
     „Allgemein“.
4. Android → Einstellungen → Anzeige: Bildschirmzoom bzw. Anzeigegröße und Schriftgröße auf
   Maximum.

Danach alles zurückstellen. „Compact TOTP Authenticator“ 1.0.93 nur auf deine Anweisung entfernen
und `Download/cta-rc-1.0.93.xpi` löschen.

| ID | Schritt | Erwartung |
|---|---|---|
| G-A1 | Allgemein in Italiano, Português (Brasil), Español, Nederlands und Polski | Der Leerlauf-Hinweis ist vollständig sichtbar und umbricht sauber, ohne seitliches Scrollen |
| G-A2 (optional) | G-2 bis G-5 auf dem Handy in Español (längster neuer Text, „copia de seguridad“) | Die Vorschau ist vollständig lesbar |

Automatisch erledigt am 2026-12-09: `verify-signed` 6/6 und der signierte Update-Test
1.0.0 → 1.0.93 (U-1…U-9 und U-signed PASS; `docs/evidence/1.1-rc4/RC4.md` §8).

## Bereits automatisch abgedeckt (kein Handlungsbedarf)

| Bereich | Prüfung |
|---|---|
| Sprachwahl | L-1 in Firefox ×5 und in Chrome/Edge |
| Layout aller 8 Sprachen | emuliert in Firefox Desktop (`docs/evidence/1.1-c/locale-layout-win32.json`), kein Befund über Deutsch hinaus |
| Übersetzungen | Schlüssel und Platzhalter vollständig; sicherheitsrelevante Formulierungen unabhängig gegengelesen (4 Korrekturen) |
| Android-Emulator-Gate | Firefox 160 und 162 Beta |

**Weiter offen:** die muttersprachliche Prüfung der sechs maschinell erstellten Übersetzungen
(`docs/evidence/1.1-c/TRANSLATION-REVIEW.md`).
