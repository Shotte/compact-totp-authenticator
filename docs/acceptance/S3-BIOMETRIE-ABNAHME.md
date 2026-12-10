# S3 Biometrie: Sichtabnahme der funktionierenden Oberfläche (CTA 1.2.0)

Prüft die Oberfläche aus `docs/S3-UI-PROPOSAL-1.2.md` am echten Gerät: S3 Teil B (PR, Branch
`feat/s3-biometric-ui`), aufbauend auf Teil A (#108).

- **Gerät:** Samsung Galaxy S24 Ultra, Firefox für Android.
- **Desktop zeigt die Biometrie bewusst nicht an** (G-S3-6), bis die S1-Läufe mit Windows Hello
  vorliegen.
- **Nur Testdaten.** Niemals den echten Tresor oder das echte Firefox-Profil verwenden.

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

4. **Sperr-Einstellungen vorher setzen** (Einstellungen → Allgemein): automatische Sperre
   **10 Minuten**, Leerlauf-Sperre **an**. Notiere die Werte; Abschnitt H prüft, dass sie
   erhalten bleiben.

## B. Ohne Einrichtung ändert sich nichts

| Nr. | Schritt | Erwartet |
|---|---|---|
| B-1 | CTA sperren und öffnen | Wie in 1.1: Passwortfeld und „Entsperren“. **Kein** Biometrie-Knopf |
| B-2 | Einstellungen → Allgemein, entsperrt | Unter der Leerlauf-Sperre steht **ein** Kästchen „Mit Fingerabdruck oder Gerätesperre öffnen (nur Codes ansehen)“ mit einem Erklärsatz. Kein neuer Reiter |
| B-3 | Einstellungen, gesperrt | Das Kästchen ist nicht zu sehen |

## C. Einrichten

| Nr. | Schritt | Erwartet |
|---|---|---|
| C-1 | Kästchen antippen | Das Kästchen bleibt zunächst aus. Darunter erscheint das Feld „Aktuelles Passwort“ mit „Bestätigen“ und „Abbrechen“ |
| C-2 | „Abbrechen“ | Das Feld verschwindet, es wurde nichts geändert |
| C-3 | Erneut antippen, Passwort eingeben, „Bestätigen“, die Berechtigung **ablehnen** | „Berechtigung nicht erteilt; die Biometrie bleibt aus.“ Das Kästchen bleibt aus |
| C-3b | Erneut, ein **falsches** Passwort, „Bestätigen“, Berechtigung zulassen | Sofort „Das Master-Passwort ist falsch. Es wurde nichts geändert.“ **Keine** Fingerabdruck-Abfrage, es wird also kein Passkey angelegt. Das Kästchen bleibt aus |
| C-4 | Richtiges Passwort, „Bestätigen“ | Firefox fragt nach der Berechtigung für `compact-totp-auth.github.io` → zulassen. Dann fragt der Passkey-Anbieter nach dem Fingerabdruck → bestätigen. Es erscheint „Biometrie eingerichtet.“, und das Kästchen ist an |

## D. Entsperren mit Biometrie

| Nr. | Schritt | Erwartet |
|---|---|---|
| D-1 | CTA sperren und öffnen | Oben steht „Mit Biometrie öffnen“, darunter wie bisher das Passwortfeld |
| D-2 | „Mit Biometrie öffnen“ | Eine CTA-Seite „Mit Biometrie öffnen“ zeigt „Bestätige mit Fingerabdruck …“, dann kommt die Fingerabdruck-Abfrage |
| D-3 | Fingerabdruck bestätigen | Die Codeliste erscheint, kompakt wie immer. In der Fußzeile steht klein „Nur Codes · Stand <Datum Uhrzeit>“ |
| D-4 | Einen Code antippen | Er wird kopiert, wie gewohnt |
| D-5 | Zahnrad (Einstellungen) | Die Einstellungsseite zeigt das Passwortfeld und „Dafür ist das Master-Passwort nötig …“. Nach dem Passwort ist alles normal bedienbar |
| D-6 | Sperren, „Mit Biometrie öffnen“, Abfrage **abbrechen** | „Abgebrochen. Es wurde nichts geändert.“ mit „Erneut versuchen“ und „Mit Passwort entsperren“ |
| D-7 | „Mit Passwort entsperren“ | Die normale Sperrseite mit dem Passwortfeld |
| D-8 | Dreimal hintereinander per Fingerabdruck öffnen | Klappt jedes Mal |
| D-9 | Firefox ganz schließen (aus den letzten Apps wischen), neu starten, CTA öffnen | Gesperrt. „Mit Biometrie öffnen“ ist da und funktioniert; die Codes stimmen |
| D-10 | In der Biometrie-Sitzung: Einstellungen → Einträge (bearbeiten, löschen, verschieben), Export, Import, Passwort ändern, Sperr-Einstellungen | Nichts davon ist ohne Master-Passwort möglich; überall erscheint das Passwortfeld bzw. „Dafür ist das Master-Passwort nötig …“ |
| D-11 | Dort das Master-Passwort eingeben | Volle Verwaltung wie gewohnt; die Fußzeile „Nur Codes“ verschwindet im Popup |

## E. Berechtigung entziehen und Ausschalten

| Nr. | Schritt | Erwartet |
|---|---|---|
| E-1 | Firefox → Add-ons → CTA (Test) → Berechtigungen → `compact-totp-auth.github.io` ausschalten | – |
| E-2 | CTA gesperrt öffnen | Kein Biometrie-Knopf; das Passwort funktioniert |
| E-3 | Mit dem Passwort entsperren, Einstellungen → Allgemein | Das Kästchen ist aus. Der Hinweis lautet „Die Berechtigung für die Biometrie wurde entzogen … Das Entsperren mit dem Passwort funktioniert wie bisher.“ Es kommt **keine** Berechtigungsabfrage von selbst |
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
| H-2 | Einstellungen → Allgemein | Automatische Sperre weiterhin 10 Minuten, Leerlauf-Sperre an (Werte aus A-4) |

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
