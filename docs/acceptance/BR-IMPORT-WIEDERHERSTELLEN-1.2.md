# Abnahme BR1 + BR3: Import und Wiederherstellen (CTA 1.2.0, #17)

Freigabe durch den Owner am 2026-12-14 (PR #118, Entscheidung BR3-a): Es gibt einen Bereich
„Import und Wiederherstellen“ mit einem Dateifeld. Standard ist „Ausgewählte hinzufügen“.
„Ganzen Tresor ersetzen“ ist nur ein unauffälliger Link.

Nur in einem Test-Profil mit synthetischen Daten prüfen. Keinen echten Tresor verwenden, keine
echten Geheimnisse und nicht die installierte CTA 1.1.0.

## Testdaten

- Master-Passwort: `BR1-Testpasswort-2026`
- Export-Passwort: `BR1-Exportpasswort-2026`

| Name | Geheimer Schlüssel | Einstellungen |
|---|---|---|
| BR Alpha | `JBSWY3DPEHPK3PXP` | Standard (SHA-1, 6 Stellen, 30 s), als Favorit (★) markiert |
| BR Beta | `GEZDGNBVGY3TQOJQ` | Standard |
| BR Gamma | `MFRGGZDFMZTWQ2LK` | Standard |
| BR Delta | `KRSXG5CTMVRXEZLU` | Standard |

## Vorbereitung

1. Ein neues Firefox-Profil anlegen und den Test-Build installieren. Danach einen Tresor mit
   dem Master-Passwort anlegen.
2. Die vier Konten im Tab „2FA-Einträge“ anlegen und BR Alpha mit dem Stern als Favorit
   markieren.
3. Unter „Allgemein → Export und Sicherung“ verschlüsselt exportieren, mit dem Export-Passwort.
   Die Datei speichern.
4. Danach BR Beta und BR Delta löschen. Bei BR Gamma die Stellen auf **8** ändern; damit
   entsteht derselbe Schlüssel mit anderen Einstellungen.

## A. Automatisch geprüft

| Nr. | Prüfung | Nachweis |
|---|---|---|
| A-1 | Prüfung mit Export- und Master-Passwort; falsches Passwort ändert nichts | `test/br1-import.test.mjs`, Browser F2-2, C4-4 |
| A-2 | Nur angehakte Einträge kommen hinzu; vorhandene bleiben unverändert | `test/br1-import.test.mjs` |
| A-3 | „bereits vorhanden“ und „Konflikt“ lassen sich nicht hinzufügen, auch nicht durch eine manipulierte Seite | `test/br1-import.test.mjs` |
| A-4 | Prüfung gilt höchstens 3 Minuten, endet mit jeder Sperre, gilt nur einmal und nicht nach einer Änderung in einem anderen Tab | `test/br1-import.test.mjs`, Browser R-3 |
| A-5 | Nur in einer Passwort-Sitzung, nicht in einer Biometrie-Sitzung | `test/s3-biometric.test.mjs` R-1 |
| A-6 | Ersetzen über den Link: Vorschau, ein Bestätigungsdialog, vorheriger Stand bleibt | Browser R-1, Chromium R-1 |
| A-7 | Höchstens 1.000 Einträge | `test/br1-import.test.mjs` |

## B. Sichtprüfung im RC-Durchlauf

| Nr. | Schritt | Erwartung |
|---|---|---|
| B-1 | „Allgemein“ öffnen | Ein Abschnitt „Import und Wiederherstellen“ mit einem Dateifeld. Es gibt keinen eigenen Abschnitt „Wiederherstellen“ mehr. „Vorheriger Tresorstand“ erscheint nur, wenn es einen gibt |
| B-2 | Die Sicherungsdatei wählen | Es erscheinen Export-Passwort, Master-Passwort und „Sicherung prüfen“, noch keine Vorschau |
| B-3 | Falsches Export-Passwort, dann prüfen | Eigene Meldung direkt unter dem Knopf; nur dieses Feld ist geleert; die Datei bleibt gewählt |
| B-4 | Richtige Passwörter, dann prüfen | Grüne Meldung „Sicherung erfolgreich geprüft …“. Tabelle mit Häkchen: BR Alpha „Duplikat“ ohne Häkchen, BR Beta „neu“ angehakt, BR Gamma „Gleicher Schlüssel mit anderen Einstellungen“ ohne Häkchen, BR Delta „neu“ angehakt |
| B-5 | Den Haken bei BR Delta entfernen, dann „Ausgewählte hinzufügen“ | Nur BR Beta kommt hinzu. BR Alpha bleibt Favorit; BR Gamma behält 8 Stellen. Die Meldung nennt 1 hinzugefügt und 3 nicht hinzugefügt; die Liste darunter nennt die Gründe. Kein Hinweis, eine Klartext-Datei zu löschen |
| B-6 | Dieselbe Datei erneut prüfen | Unter der Tabelle steht klein „Stattdessen den ganzen Tresor durch diese Sicherung ersetzen …“. Er sieht aus wie ein Link, nicht wie ein gleichrangiger Knopf |
| B-7 | Den Link anklicken | Die Auswahl verschwindet. Zuerst kommt der rote Warnsatz zum Ersetzen, dann die Vorschau: was verloren geht, was dazukommt, die aufbewahrte Kopie. „Tresor jetzt ersetzen“ öffnet genau einen Dialog, in dem „Abbrechen“ vorausgewählt ist. Mit „Abbrechen“ bleibt alles unverändert |
| B-8 | Alle Einträge löschen, dann die Sicherung erneut wählen und prüfen | Kein Ersetzen-Link. Alle vier Einträge sind angehakt. „Ausgewählte hinzufügen“ stellt alle vier her, BR Alpha steht als Favorit oben |
| B-9 | Eine Klartext-Datei importieren, zum Beispiel `test/fixtures/legacy-synthetic.json` | Dieselbe Tabelle mit Häkchen. Das Master-Passwort-Feld steht unter der Tabelle. Einen Haken entfernen, dann hinzufügen: Der Eintrag ohne Haken fehlt und steht in der Liste der nicht hinzugefügten Einträge |
| B-10 | Tastatur | Mit Tab erreicht man der Reihe nach „Alle auswählen“, die Häkchen, „Ausgewählte hinzufügen“, „Abbrechen“ und den Link. Die Leertaste setzt und entfernt einen Haken |
| B-11 | Android, größte Schrift | Die Tabelle mit Häkchen und der Link sind bedienbar; nichts wird abgeschnitten |

Ergebnis je Zeile: PASS, FAIL oder NOT_TESTED, bei FAIL mit Bildschirmfoto.

Die Übersetzungen der neuen Texte für fr, es, pt_BR, nl, pl und it sind KI-Übersetzungen. Ein
Muttersprachler hat sie nicht geprüft.
