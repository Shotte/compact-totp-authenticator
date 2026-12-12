# S3 Biometrie: Sichtabnahme der funktionierenden Oberfläche (CTA 1.2.0)

Prüft die Oberfläche aus `docs/S3-UI-PROPOSAL-1.2.md` am echten Gerät: S3 Teil B (PR, Branch
`feat/s3-biometric-ui`), aufbauend auf Teil A (#108).

- **Gerät:** Samsung Galaxy S24 Ultra, Firefox für Android.
- **Desktop zeigt die Biometrie bewusst nicht an** (G-S3-6), bis die S1-Läufe mit Windows Hello
  vorliegen.
- **Nur Testdaten.** Niemals den echten Tresor oder das echte Firefox-Profil verwenden.

## Gezielter Lauf mit Test-Build 1.1.0.7

Paket: `feae06850b60468da691-1.1.0.7.xpi`, SHA-256
`119545a9f62c3d2f110ff821b72d0510ae1108215e4064f03dba1e45093bf6e8`. Die Prüfung des signierten
Pakets ist bestanden (`docs/evidence/1.2-s3/ANDROID-TEST-1.1.0.7.md`).

**Sauberer Start (wichtig für die Berechtigungs-Tests):**
1. In Firefox Beta: Add-ons → „Compact TOTP Authenticator (Android-Test)“ 1.1.0.6 →
   **Entfernen**. Das löscht den Test-Tresor und die Berechtigung. Die echte CTA 1.1.0 nicht
   anfassen.
2. In Samsung Pass bzw. der Passkey-Verwaltung den Passkey für `compact-totp-auth.github.io`
   löschen.
3. 1.1.0.7 per USB nach `Download/` kopieren und installieren (Menü → Add-ons → Zahnrad →
   „Add-on aus Datei installieren“). Die Add-on-Liste zeigt 1.1.0.7.
4. Abschnitt A durchführen (Testpasswort, drei Testkonten, 10 Minuten, Leerlauf-Sperre an).

**Reihenfolge, Schwerpunkte zuerst:**

| Block | Punkte | Befund |
|---|---|---|
| 1 | C-1 (Hinweis vor der Abfrage), C-3 (Berechtigung ablehnen), C-3b, **C-3c** (Berechtigung danach wieder aus), **C-3d** (Fingerabdruck abbrechen → Berechtigung wieder aus), C-4 | UX-S3-01, Fehlerfälle beim Einrichten |
| 2 | **D-1** (Abfrage startet beim Öffnen, kein Passwort sichtbar), **D-2** (nur gesperrt, keine Abfrage von selbst), D-3, D-4 | UX-S3-02 |
| 3 | **D-6, D-6b, D-6c** (Abbruch, Knöpfe getrennt, Einhand-Bedienung, keine Wiederholung von selbst), D-7, D-7b | UX-S3-02 |
| 4 | D-8, **D-9, D-9b** (Neustart: keine Abfrage von selbst, dann einmal beim Öffnen) | Sitzung |
| 5 | **D-10a** (Sperr-Einstellungen ausgegraut, Hinweis, Sortierung und Sprache änderbar), D-10, D-11 | D-10a |
| 6 | E (Berechtigung entziehen, Ausschalten), H (Konten und Einstellungen erhalten) | Berechtigung, Sitzung |
| 7 | F (maximale Schriftgröße) für die Entsperrseite, G (Aufräumen) | Layout |
| optional | D-12 (Firefox Release) | Machbarkeit |

Bereits mit 1.1.0.6 bestanden und nur im Durchlauf mitzuprüfen: C-3b, D-5, D-7, D-10.

### Ergebnis 1.1.0.7 (vom Eigentümer gemeldet, 2026-12-12)

Gerät: Galaxy S24 Ultra, Firefox Beta, Samsung Pass. Die Werte sind vom Eigentümer gemeldet, nicht automatisch erfasst. Einzelwerte je Schritt wurden nicht übermittelt.

| Punkt | Ergebnis |
|---|---|
| **UX-S3-01** (Hinweis vor der Berechtigungsabfrage, Berechtigung nach Fehlschlag wieder entfernt) | **PASS**, am Gerät bestätigt |
| **UX-S3-02**, Layout-Variante A (Abfrage beim Öffnen, „Erneut versuchen“ unten, Passwort getrennt in der Mitte) | **PASS**, am Gerät bestätigt. Der Eigentümer hat Variante A abgenommen |
| **D-10a** (Sperr-Einstellungen in der Biometrie-Sitzung ausgegraut) | **PASS**, am Gerät bestätigt |
| Übrige durchgeführte Punkte | PASS, wie gemeldet |
| D-2 (Sperren über das Schloss ohne Abfrage) | **Abweichung:** Samsung Pass fragte sofort. Ursache und Korrektur siehe unten |
| C-4 (Einrichten) | Bestanden, mit **zwei** Fingerabdruck-Abfragen. Bewertung siehe unten |
| **F** (maximale Schriftgröße) | **Mit 1.1.0.7 nicht wiederholt.** Bestanden mit 1.1.0.6, also mit der alten Entsperr-Oberfläche. Die neu gestaltete Entsperrseite ist bei maximaler Schrift **nicht am Gerät geprüft** |
| **H** (Konten und Einstellungen bleiben erhalten) | **Mit 1.1.0.7 nicht wiederholt.** Bestanden mit 1.1.0.6. Für 1.1.0.7 nicht direkt belegt |
| G (Aufräumen) | Erledigt. Test-Add-on und Samsung-Pass-Testzugang sind entfernt, es sind keine Reste übrig |

**D-2, sofortige Abfrage nach dem Schloss:**
- Ursache: Ein Zustandsfehler im Popup, kein Sicherheitsfehler.
  - Das Popup merkte sich beim Laden, dass es frisch geöffnet wurde.
  - Diese Markierung wurde nur verbraucht, wenn das Popup gesperrt öffnete.
  - Öffnete es entsperrt, zum Beispiel direkt nach dem biometrischen Entsperren, blieb die Markierung stehen. Das spätere Antippen des Schlosses startete dann die Abfrage.
- Sicherheit: Jede Abfrage braucht weiterhin den Fingerabdruck und öffnet nur die Codeansicht. Es wurde nichts umgangen und nichts geschwächt.
- Korrektur in `popup.js`: Nur der erste Aufruf beim Öffnen darf die Abfrage starten (`showLocked(..., { onOpen: true })`). Das Schloss und ein Sitzungsende nie.
- Ein Regressionstest ist ergänzt.
- Die Korrektur ist **nicht** in einem signierten Build. Am Gerät ist D-2 erst mit dem nächsten Android-Build prüfbar.

**C-4, zwei Fingerabdruck-Abfragen beim Einrichten:**
- Das ist so vorgesehen und durch Samsung Pass bedingt.
- Die erste Abfrage legt den Passkey an (`create()`).
- Samsung Pass liefert dabei kein PRF-Ergebnis; das ist seit S0 belegt (`prfOnCreate=false`). CTA holt es deshalb mit einer zweiten Abfrage (`get()`). Ohne PRF-Ergebnis lässt sich der biometrische Schlüssel nicht ableiten.
- Ein Anbieter, der PRF schon beim Anlegen liefert, kommt mit einer Abfrage aus; der Code nutzt das automatisch.
- Kein Fehler, keine Änderung.

## A. Vorbereitung

1. **Signierter Android-Test-Build** aus dem Branch: eigene Test-ID, Name
   „Compact TOTP Authenticator (Android-Test)“. Das Signieren braucht deine Freigabe; den
   Befehlsblock bekommst du dann von Claude.
2. **Installation** wie bei A2 und G-A1: per USB nach `Download/`, dann in Firefox installieren.
3. **Einrichten:** Master-Passwort `S3-Testpasswort-2026`. Konten über „Eintrag hinzufügen“:

   | Name | Geheimnis |
   |---|---|
   | GitHub (alice) | `JBSWY3DPEHPK3PXP` |
   | Bäckerei Müller | `GEZDGNBVGY3TQOJQ` |
   | Łódź Bank | `KRUGKIDROVUWG2ZA` |

4. **Sperr-Einstellungen vorher setzen** (Einstellungen → Sicherheit): automatische Sperre
   **10 Minuten**, Leerlauf-Sperre **an**. Notiere die Werte; Abschnitt H prüft, dass sie
   erhalten bleiben.

## B. Ohne Einrichtung ändert sich nichts

| Nr. | Schritt | Erwartet |
|---|---|---|
| B-1 | CTA sperren und öffnen | Wie in 1.1: Passwortfeld und „Entsperren“. **Kein** Biometrie-Knopf |
| B-2 | Einstellungen → Sicherheit, entsperrt | Unter der Leerlauf-Sperre steht **ein** Kästchen „Mit Fingerabdruck oder Gerätesperre öffnen (nur Codes ansehen)“ mit einem Erklärsatz. Kein neuer Reiter |
| B-3 | Einstellungen, gesperrt | Das Kästchen ist nicht zu sehen |

## C. Einrichten

| Nr. | Schritt | Erwartet |
|---|---|---|
| C-1 | Kästchen antippen | Das Kästchen bleibt zunächst aus. Darunter erscheint **zuerst der „Hinweis zur Geräteentsperrung“** („Firefox wird gleich eine Berechtigung für compact-totp-auth.github.io anfordern …“), dann das Feld „Aktuelles Passwort“ mit „Bestätigen“ und „Abbrechen“ (UX-S3-01) |
| C-2 | „Abbrechen“ | Das Feld verschwindet, es wurde nichts geändert |
| C-3 | Erneut antippen, Passwort eingeben, „Bestätigen“, die Berechtigung **ablehnen** | „Berechtigung nicht erteilt; die Biometrie bleibt aus.“ Das Kästchen bleibt aus |
| C-3b | Erneut, ein **falsches** Passwort, „Bestätigen“, Berechtigung zulassen | Sofort „Das Master-Passwort ist falsch. Es wurde nichts geändert.“ **Keine** Fingerabdruck-Abfrage, es wird also kein Passkey angelegt. Das Kästchen bleibt aus |
| C-3c | Firefox-Menü → Add-ons → CTA (Android-Test) → Berechtigungen | Der Zugriff auf `compact-totp-auth.github.io` ist **wieder aus** (dieser Versuch hatte ihn erteilt) |
| C-3d | Erneut, richtiges Passwort, Berechtigung zulassen, die Fingerabdruck-Abfrage **abbrechen** | „Abgebrochen. Es wurde nichts geändert.“ Kästchen aus; in den Add-on-Berechtigungen ist der Zugriff wieder aus |
| C-4 | Richtiges Passwort, „Bestätigen“ | Der Hinweis zur Geräteentsperrung ist zu sehen. Firefox fragt nach der Berechtigung für `compact-totp-auth.github.io` → zulassen. Dann fragt der Passkey-Anbieter nach dem Fingerabdruck → bestätigen. Es erscheint „Biometrie eingerichtet.“, und das Kästchen ist an |

## D. Entsperren mit Biometrie

| Nr. | Schritt | Erwartet |
|---|---|---|
| D-1 | CTA sperren (Schloss), dann den Tab schließen und CTA über das Add-on-Menü **neu öffnen** | Die Fingerabdruck-Abfrage startet **sofort von selbst**. Dahinter: Fingerabdruck-Symbol, „Mit Biometrie öffnen“, „Bestätige mit Fingerabdruck …“. **Kein** Passwortfeld und **kein** Passwort-Knopf |
| D-2 | Nur CTA sperren (Schloss), ohne neu zu öffnen | Die Seite „Mit Biometrie öffnen“ erscheint **ohne** Abfrage, mit „Mit Biometrie öffnen“ **unten** und „Mit Passwort entsperren“ in der Mitte. Unten antippen startet die Abfrage |
| D-3 | Fingerabdruck bestätigen | Die Codeliste erscheint, kompakt wie immer. In der Fußzeile steht klein „Nur Codes · Stand <Datum Uhrzeit>“ |
| D-4 | Einen Code antippen | Er wird kopiert, wie gewohnt |
| D-5 | Zahnrad (Einstellungen) | Die Einstellungsseite zeigt das Passwortfeld und „Dafür ist das Master-Passwort nötig …“. Nach dem Passwort ist alles normal bedienbar |
| D-6 | CTA neu öffnen, Abfrage **abbrechen** | „Abgebrochen. Es wurde nichts geändert.“ „Erneut versuchen“ steht **unten** (mit dem Daumen erreichbar), „Mit Passwort entsperren“ deutlich getrennt in der Mitte. Es kommt **keine** neue Abfrage von selbst |
| D-6b | Einhändig mit dem Daumen „Erneut versuchen“ antippen, mehrmals | Trifft jedes Mal „Erneut versuchen“, nie versehentlich „Mit Passwort entsperren“. Die Abfrage startet erst nach dem Antippen |
| D-6c | Während der Seite: zu einer anderen App wechseln und zurück, Seite neu laden | Keine Abfrage von selbst |
| D-7 | „Mit Passwort entsperren“ | Die normale Sperrseite mit dem Passwortfeld (erst jetzt sichtbar) und darüber „Mit Biometrie öffnen“ als Rückweg |
| D-8 | Dreimal hintereinander per Fingerabdruck öffnen | Klappt jedes Mal |
| D-9 | Firefox ganz schließen (aus den letzten Apps wischen), neu starten | Beim Start der App erscheint **keine** Abfrage von selbst, auch nicht durch einen wiederhergestellten CTA-Tab |
| D-9b | Dann CTA über das Add-on-Menü öffnen | Die Abfrage startet einmal von selbst und funktioniert; die Codes stimmen |
| D-10 | In der Biometrie-Sitzung: Einstellungen → Einträge (bearbeiten, löschen, verschieben), Export, Import, Passwort ändern, Sperr-Einstellungen | Nichts davon ist ohne Master-Passwort möglich; überall erscheint das Passwortfeld bzw. „Dafür ist das Master-Passwort nötig …“ |
| D-7b | Mit Passwort entsperren, dann sperren (Schloss) | Das Passwortfeld bleibt (Wahl gilt für diese Seite); „Mit Biometrie öffnen“ darüber führt zurück |
| D-10a | In der Biometrie-Sitzung: Einstellungen → Sicherheit | Automatische Sperre, Leerlauf-Sperre und deren Minuten sind **ausgegraut**, darüber steht „Die Sperr-Einstellungen lassen sich nur nach dem Entsperren mit dem Master-Passwort ändern.“ Der Biometrie-Schalter ist nicht zu sehen. Sortierung, Sprache und Darstellung bleiben änderbar und wirken sofort |
| D-11 | Dort das Master-Passwort eingeben | Volle Verwaltung wie gewohnt; die Fußzeile „Nur Codes“ verschwindet im Popup |
| D-12 | Optional, wenn Firefox (Release) installiert ist und Add-ons aus Dateien erlaubt: D-1, D-6 und D-9 dort wiederholen | Wie in Beta. Klappt der automatische Start nicht, bitte notieren (Release ist bisher `not_tested`) |

## E. Berechtigung entziehen und Ausschalten

| Nr. | Schritt | Erwartet |
|---|---|---|
| E-1 | Firefox → Add-ons → CTA (Test) → Berechtigungen → `compact-totp-auth.github.io` ausschalten | – |
| E-2 | CTA gesperrt öffnen | Kein Biometrie-Knopf; das Passwort funktioniert |
| E-3 | Mit dem Passwort entsperren, Einstellungen → Sicherheit | Das Kästchen ist aus. Der Hinweis lautet „Die Berechtigung für die Biometrie wurde entzogen … Das Entsperren mit dem Passwort funktioniert wie bisher.“ Es kommt **keine** Berechtigungsabfrage von selbst |
| E-4 | Kästchen an, Passwort eingeben | Neu einrichten wie in C-4 |
| E-5 | Kästchen aus, Passwort eingeben | „Biometrie ausgeschaltet.“ Danach zeigt die Sperrseite keinen Biometrie-Knopf mehr |

## F. Maximale Schriftgröße

| Nr. | Schritt | Erwartet |
|---|---|---|
| F-1 | Android-Schriftgröße auf Maximum, B-2, D-1, D-3 und E-3 wiederholen | Nichts ist abgeschnitten. Die Fußzeile kürzt den Text mit „…“, statt die Symbole zu verdrängen |

## H. Tresor und Einstellungen bleiben erhalten

| Nr. | Schritt | Erwartet |
|---|---|---|
| H-1 | Nach E-5 mit dem Passwort entsperren | Alle drei Konten in der Reihenfolge von A-3, Codes stimmen |
| H-2 | Einstellungen → Sicherheit | Automatische Sperre weiterhin 10 Minuten, Leerlauf-Sperre an (Werte aus A-4) |

## G. Aufräumen

Den Test-Build deinstallieren. Den Passkey für `compact-totp-auth.github.io` in der
Passkey-Verwaltung des Anbieters löschen, zum Beispiel Samsung Pass oder Google Passwortmanager.

## Ergebnis

| Abschnitt | Ergebnis | Bemerkung |
|---|---|---|
| B | | |
| C | | |
| D | | |
| E | | |
| F | | |
| H | | |
| Gesamteindruck (kompakt, verständlich) | | |

**Vorlauf mit Test-Build 1.1.0.6** (vom Eigentümer gemeldet, 2026-12-12):
- C-3b PASS.
- Biometrisches Entsperren funktional PASS (Galaxy S24 Ultra, Firefox Beta, Samsung Pass).
- UX nicht abgenommen:
  - **UX-S3-01:** Berechtigungsabfrage ohne Erklärung.
  - **UX-S3-02:** Biometrie-Knopf über dem Passwortfeld, für Einhandbedienung ungünstig.
- D-7 Passwort-Ausweg nach Abbruch PASS.
- D-10 Verwaltung, Import und Export bleiben geschützt (PASS). Befund **D-10a**: Die Sperrdauer ließ sich zuerst ändern und wurde erst beim Speichern abgelehnt.
- Alle drei Befunde sind in 1.1.0.7 umgesetzt; abzunehmen sind C-1, C-3c, C-3d, C-4, D-1 bis D-9b und D-10a.
