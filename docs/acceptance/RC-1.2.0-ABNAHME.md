# Abnahme CTA 1.2.0 RC1 (1.1.90)

Gilt für die Pakete aus [docs/evidence/1.2-rc1/BUILD.md](../evidence/1.2-rc1/BUILD.md):
Quelle `main` `4ca1fd7`, zwei unabhängige Builds, byte-gleich.

**Regeln für alle Abschnitte**
- Nur Wegwerfprofile und synthetische Daten. Nie der echte Tresor, nie ein echtes Geheimnis,
  nie die installierte CTA 1.1.0 oder das normale Browserprofil.
- Ergebnis je Zeile: **OK / Fehler / nicht getestet**, bei Fehler ein Bildschirmfoto.
- Was 1.1.0-RC4 und die Abnahmen der Einzelpakete schon bestätigt haben und sich seitdem nicht
  geändert hat, wird nicht wiederholt (Tabelle am Ende).
- Die Details und Testdaten stehen in den Einzel-Checklisten; hier steht, **was** im RC und
  **womit** geprüft wird.

## 0. Pakete und Installation

| Plattform | Paket | Status | Installation |
|---|---|---|---|
| Firefox Desktop | `C:\Workspace\_cta-1.2-rc1-a\dist\signing\1.1.90\signed\compact_totp_authenticator-1.1.90.xpi` | **unlisted signiert und geprüft** (2026-12-16), SHA-256 `152291420f8d0bc0a0aa4cdc551b8a7bb34a30c0596001904a481bc49f226e2e` | XPI in ein Wegwerfprofil ziehen; für 1-U zuerst CTA 1.1.0 von AMO. Ohne Update reicht weiter das temporäre Add-on aus `…\1.1.90\source` |
| Chrome, Edge | `C:\Workspace\_cta-1.2-rc1-a\dist\targets\chromium` | unsigniert, Version 1.1.0 | „Entpackte Erweiterung laden“ in einem neuen Browserprofil |
| Firefox Android | `C:\Workspace\_cta-1.2-rc1-atb8-a\dist\android-test-signed\feae06850b60468da691-1.1.0.8.xpi` | **unlisted signiert und geprüft** (2026-12-16), 1.1.0.8, SHA-256 `14dccfa8cf508589f7ad6cd498362649c679c395f0629a6420c25176a3fd895f` | per USB nach `Download/`, Firefox Beta: Menü → Add-ons → Zahnrad → „Add-on aus Datei installieren“; 1.1.0.7 nicht verwenden |

**Firefox Desktop, Wegwerfprofil (PowerShell):**

```powershell
New-Item -ItemType Directory -Force "$env:TEMP\cta-rc1-ff" | Out-Null
& "C:\Program Files\Mozilla Firefox\firefox.exe" -no-remote -profile "$env:TEMP\cta-rc1-ff" about:debugging#/runtime/this-firefox
```

Dort „Temporäres Add-on laden“ → `C:\Workspace\_cta-1.2-rc1-a\dist\signing\1.1.90\source\manifest.json`.
Ein temporäres Add-on verliert seine Daten beim Schließen von Firefox.

**Chrome bzw. Edge, Wegwerfprofil (PowerShell):**

```powershell
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --user-data-dir="$env:TEMP\cta-rc1-chrome" chrome://extensions
& "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --user-data-dir="$env:TEMP\cta-rc1-edge" edge://extensions
```

Entwicklermodus an → „Entpackte Erweiterung laden“ → `C:\Workspace\_cta-1.2-rc1-a\dist\targets\chromium`.

**Testdaten (alle Plattformen):** Master-Passwort `RC1-Testpasswort-2026`,
Export-Passwort `RC1-Exportpasswort-2026`, dazu die Konten aus den Einzel-Checklisten
(BR: [BR-IMPORT-WIEDERHERSTELLEN-1.2.md](BR-IMPORT-WIEDERHERSTELLEN-1.2.md), Suche:
[POPUP-SUCHE-TASTATUR-1.2.md](POPUP-SUCHE-TASTATUR-1.2.md), Biometrie:
[S3-BIOMETRIE-ABNAHME.md](S3-BIOMETRIE-ABNAHME.md)).

Für den **QR-Scan** eine Seite mit einem synthetischen QR-Code, z. B.
[android-qr-testkarte.png](android-qr-testkarte.png) im Browser öffnen
(`C:\Workspace\_cta-1.2-rc1-a\docs\acceptance\android-qr-testkarte.png`).

## 1. Firefox Desktop (Windows)

| Nr. | Prüfung | Erwartet | Quelle |
|---|---|---|---|
| 1-1 | Einstellungen: fünf Tabs | Reihenfolge 2FA-Einträge, Allgemein, Sicherheit, Darstellung, QR-Scanner; „2FA-Einträge“ vollständig (anlegen, bearbeiten, löschen, verschieben, Stern) | #114 |
| 1-2 | Favoriten und Reihenfolge | Stern nur im Tab „2FA-Einträge“; Favoriten stehen im Popup oben, **ohne** Stern oder Trennlinie; Pfeile verschieben innerhalb der Gruppe | #60 |
| 1-3 | Popup-Breite | Kurze Namen: 270 px; lange Namen: breiter bis höchstens 360 px; Name, Code und Symbole überlappen nie | #121 |
| 1-4 | Suche und Pfeiltasten | nach POPUP-SUCHE-TASTATUR-1.2.md, Abschnitte B und C | #103, #104 |
| 1-5 | Bildschirmleser (NVDA, falls vorhanden) | Liste, Suchfeld und Kopieren werden angesagt | #46 |
| 1-6 | Import und Wiederherstellen | B-1 bis B-11 aus BR-IMPORT-WIEDERHERSTELLEN-1.2.md | #17 |
| 1-7 | Export als Linkliste | F2-LINKLISTE-1.2.md, A-5 und Rundweg (exportieren, in leerem Tresor wieder einlesen) | #105 |
| 1-7B | **F2 Teil B: fremde Apps** (offen) | F2-LINKLISTE-1.2.md Teil B: Testdatei `test/fixtures/otpauth-links-f2-synthetic.txt` in einer vom Owner gewählten App importieren, 3/3 Codes gleich. Bis dahin gilt **keine** App als kompatibel; ohne PASS bleibt die Kompatibilität unbestätigt (kein Blocker für die Funktion, aber offenes Kriterium in #105) | #105 |
| 1-8 | Backup-Erinnerung | BACKUP-ERINNERUNG-1.2.md, A-1 bis A-10 | #106 |
| 1-9 | **QR-Scan über das echte Symbol in der Symbolleiste** | QR-Testkarte öffnen, CTA-Symbol in der Symbolleiste anklicken, „Bildschirmausschnitt“, QR-Code einrahmen, „Konto hinzufügen“: der Scan-Tab schließt sich, die Testkarte ist wieder vorn, das Konto steht im Popup | #129, SD-real |
| 1-10 | Dasselbe mit Haken aus (Einstellungen → QR-Scanner → „Erfassungsansicht nach dem Import schließen“) | Der Scan-Tab bleibt mit „Gespeichert“ offen | #129 |
| 1-11 | Escape während der Auswahl (echter Klick auf das Symbol) | Scan-Tab schließt sich, Testkarte vorn, nichts gespeichert; gilt mit Haken an und aus | #85 |
| 1-12 | Namen in der Vorschau leeren, „Konto hinzufügen“ | Fehlermeldung, Tab bleibt, nichts gespeichert | #129 |
| 1-13 | Sprachen | Sprache nacheinander auf alle 8 stellen, Einstellungen und Popup ansehen: alles lesbar, nichts abgeschnitten. Die neuen Texte sind **KI-übersetzt**; geprüft wird die Darstellung, nicht die Sprachqualität | #94 |
| 1-14 | Windows-Dialoge N4 | wird von Claude lokal mit `test/browser/native-dialogs.mjs` ausgeführt (sichtbare Fenster, etwa 5 Minuten, braucht den Fokus; vorher ankündigen) | N1–N4 |
| 1-U | **Update von 1.1.0** (nur mit signiertem 1.1.90) | Wegwerfprofil: CTA 1.1.0 von AMO installieren, Tresor mit 3 Testkonten, automatische Sperre 10 Minuten, Leerlauf-Sperre an. Dann die signierte 1.1.90-XPI auf das Fenster ziehen. Erwartet: Konten, Reihenfolge und Sperr-Einstellungen unverändert, Entsperren mit demselben Passwort, alter verschlüsselter Export lässt sich einlesen | Update-Gate, #86 |
| 1-R | Neustart (nur mit signiertem 1.1.90) | Firefox schließen und öffnen: Tresor gesperrt, Daten vollständig | – |

## 2. Chrome und Edge

Je einmal in Chrome und in Edge:

| Nr. | Prüfung | Erwartet |
|---|---|---|
| 2-1 | Popup-Breite, Liste, Kopieren | wie 1-3; Klick kopiert den Code |
| 2-2 | Suche und Pfeiltasten | wie 1-4 |
| 2-3 | Fünf Tabs, Favoriten | wie 1-1 und 1-2 |
| 2-4 | Export (verschlüsselt und Linkliste) und Import in leeres Profil | Konten vollständig |
| 2-5 | **QR-Scan über das echte Symbol** | wie 1-9 bis 1-11 |
| 2-6 | Biometrie | Im Tab „Sicherheit“ gibt es **keinen** Biometrie-Schalter (auf Chromium abgeschaltet) |
| 2-7 | Edge: Popup mehrmals schnell öffnen und schließen | Popup erscheint jedes Mal vollständig; Ausfälle bitte mit Uhrzeit notieren (#115) |

## 3. Firefox Android (Galaxy S24 Ultra)

Mit dem signierten Android-Test-Build 1.1.0.8 (Nachweis: `docs/evidence/1.2-rc1/BUILD.md`, „Signed packages“). Installation wie bei 1.1.0.7.

| Nr. | Prüfung | Erwartet | Quelle |
|---|---|---|---|
| 3-1 | D-2: nur sperren (Schloss) | Die Biometrie-Seite erscheint **ohne** Abfrage; erst „Mit Biometrie öffnen“ startet sie. Mit 1.1.0.7 war das noch eine Abweichung; die Korrektur `2bacdc5` war in keinem signierten Build | S3 D-2 |
| 3-2 | D-1, D-6, D-6b, D-9, D-9b in Firefox Beta | wie in S3-BIOMETRIE-ABNAHME.md | S3 |
| 3-3 | D-12: D-1, D-6, D-9 in **Firefox Release** | wie Beta; Abweichungen notieren | S3 D-12 |
| 3-4 | D-10, D-10a: Biometrie-Sitzung | Verwaltung, Import, Export, Sperr-Einstellungen nur mit Master-Passwort; Tab „Sicherheit“ ausgegraut mit Hinweis; Sortierung, Sprache, Darstellung änderbar | S3 |
| 3-5 | F-1: maximale Android-Schriftgröße | Biometrie-Seite, Popup, Tab „Sicherheit“: nichts abgeschnitten | S3 F, #101 |
| 3-6 | Favoriten, Schriftgröße in CTA klein/normal/groß, dabei Android-Schrift und Anzeigegröße auf Maximum | Favoriten oben; Kontonamen und Codes wachsen sichtbar mit, Zeilen bleiben antippbar, nichts scrollt seitlich | #60, #100 |
| 3-7 | H: Daten bleiben erhalten | Nach Ausschalten der Biometrie und Browser-Neustart: Konten, Reihenfolge, Sperr-Einstellungen unverändert | S3 H |
| 3-8 | Backup-Erinnerung B-1, B-2 | BACKUP-ERINNERUNG-1.2.md | #106 |
| 3-9 | Aufräumen | Test-Build deinstallieren, Passkey für `compact-totp-auth.github.io` in Samsung Pass löschen | S3 G |

## 4. Plattformübergreifend

| Nr. | Prüfung | Erwartet |
|---|---|---|
| 4-1 | Nach Entsperren nur per Biometrie | keine Verwaltung ohne Master-Passwort (3-4); auf dem Desktop gibt es keine Biometrie |
| 4-2 | Sicherung von 1.1.0 in 1.2 einlesen | vollständig (aus 1-U oder einer 1.1.0-Testsicherung) |
| 4-3 | Sicherung mit Favorit in CTA 1.1.0 einlesen | wird **abgelehnt** (bekannt und dokumentiert in SECURITY.md); ohne Favorit klappt es |

## Was die Ergebnisse für die Issues abdecken

| RC-Prüfung | Issue | Deckt ab | Deckt **nicht** ab |
|---|---|---|---|
| 3-6 (mit 3-5) | #100 | Kriterium 5 (S24 bei maximaler Schrift und Anzeigegröße: alle drei Einstellungen lesbar und antippbar). Kriterien 1–4 sind automatisch belegt (`test/browser/popup-font-scale.mjs`, CI) | – |
| 1-U | #86 | Ob das leere Einstellungsfenster nach dem Update wieder auftritt (Beobachtung) und Kriterium 3 nur indirekt (U-9 ist der automatische Nachweis) | Kriterien 1 und 2 (Statusmeldung und Selbsterholung, wenn der Hintergrund spät antwortet): **nicht umgesetzt** auf `main`; ein unauffälliges 1-U schließt #86 nicht |
| 1-7B | #105 | Kriterium „jedes Format: verlustfreier Rundweg“ für fremde Apps, je geprüfter App | andere Apps als die geprüfte |
| 1-9 bis 1-12, 2-5 | #129 (gemergt) | Abnahme des echten Symbolleisten-Scans (SD-real/SC-real) | – |

## Bereits bestätigt, nicht wiederholen

| Bereich | Nachweis |
|---|---|
| Biometrie C-1 bis C-4, D-3 bis D-8, E (Android, 1.1.0.7) | S3-BIOMETRIE-ABNAHME.md, Ergebnis 2026-12-12 |
| Hinweis zur Geräteentsperrung (UX-S3-01), Daumen-Layout A (UX-S3-02) | dort |
| Grundfunktionen 1.1 (TOTP, Sperren, Wiederherstellen der Kopie) | RC-1.1.0-ABNAHME.md, Abschnitte A bis G |
| Backup-Bestätigung, Sichtabnahme der Bildschirmfotos | PR #111, 2026-12 |

## Ergebnis

| Abschnitt | Ergebnis | Bemerkung |
|---|---|---|
| 1 Firefox Desktop | automatisch PASS (2026-12-16/17): 1-1 bis 1-4, 1-6 B-1 bis B-9 und B-10 Reihenfolge, 1-7, 1-8, 1-9 bis 1-12 (echter Klick auf das Symbol), 1-13, 1-14 (N1–N5), 1-U, 1-R | offen: 1-5 NVDA (nicht installiert), B-10 Leertaste (Testwerkzeug), B-11 (Android), 1-7B fremde App; Nachweis `docs/evidence/1.2-rc1/ACCEPTANCE.md` |
| 2 Chrome | automatisch PASS: 2-1 bis 2-4, 2-6 | offen: 2-5 echter Klick auf das Symbol |
| 2 Edge | automatisch PASS: 2-1 bis 2-4, 2-6 | offen: 2-5, 2-7 (schnelles Öffnen/Schließen, #115) |
| 3 Android | PASS (von dir gemeldet, S24, 1.1.0.8, 2026-12-16) | 3-1 bis 3-9; Nachweis `docs/evidence/1.2-rc1/ACCEPTANCE.md` |
| 4 Übergreifend | PASS: 4-1 (S24 3-4), 4-2 (aus 1-U), 4-3 | – |
| #135 Leerlauf-Sperre bei echtem Windows-Leerlauf (signiertes 1.1.90, Profil `cta-rc1-upd`) | PASS (2026-12-17, mit Logging) | Leerlauf-Sperre 1 min, automatische Sperre 10 min, Berechtigung `idle` erteilt; Firefox meldete `idle` nach 61 s, gesperrt spätestens nach 63 s; Logging-Seite „Fertig: PASS“, Popup verlangte erneut das Master-Passwort. #135 bleibt offen (ursprünglicher CI-Fehler ungeklärt) |
| Gesamteindruck (kompakt, verständlich) | | bitte mitprüfen: Abstände im Tab „Darstellung“ (eine automatische Design-Prüfung meldete zu wenig Innenabstand am Formular; nicht untersucht, nicht geändert). Außerdem (#138, kein Blocker): Design „Automatisch“, eigene Farben an, Windows von Dunkel auf Hell umschalten (Einstellungen → Personalisierung → Farben), dann **Vorschau** im Tab „Darstellung“ und **Popup** getrennt prüfen: beide sollen die eigenen Farben zeigen. Wirkt sich ein Fehler auf das Popup oder die gespeicherten Einstellungen aus, bitte melden: dann wird #138 neu bewertet |
