# Gerätetest: Schriftgröße im Android-Popup (#100, für 1.1.1)

Prüft auf dem S24 Ultra, dass die Einstellung „Schriftgröße“ die Kontoliste im Popup sichtbar
verändert, ohne dass Zeilen zu klein zum Antippen werden. Etwa 10 Minuten.
- Nur in der Firefox-**Test-App** und mit einem **Testtresor** mit synthetischen Konten. Nie im
  täglichen Firefox oder mit deinem echten Tresor.
- Du brauchst einen signierten Testbuild mit dieser Änderung. Den liefert Claude erst nach deiner
  Freigabe.

**Testkonten** (Einstellungen → 2FA-Einträge → „Konto manuell hinzufügen“):
- „Example Mail“ mit `JBSWY3DPEHPK3PXP`;
- „Ein sehr langer Kontoname für Rechnungswesen und Buchhaltung“ mit `GEZDGNBVGY3TQOJQ`;
- „Acht Stellen“ mit `MFRGGZDFMZTWQ2LK` und **8 Stellen** (Bereich „Erweitert“).

| ID | Schritt | Erwartung |
|---|---|---|
| F-1 | Android-Schrift und Anzeigegröße normal. CTA-Einstellungen → Darstellung → Schriftgröße **16**. Popup öffnen | Wie in 1.1.0: Name auf bis zu zwei Zeilen, Code darunter, Zeilen gut antippbar |
| F-2 | Schriftgröße **12**, Popup öffnen | Namen und Codes **deutlich kleiner**, Zeilen niedriger und kompakter; jede Zeile bleibt mit einem Finger sicher antippbar |
| F-3 | Schriftgröße **20**, Popup öffnen | Namen und Codes **deutlich größer**, Zeilen höher; der 8-stellige Code ist vollständig sichtbar |
| F-4 | Android → Anzeige: Schriftgröße **und** Bildschirmzoom auf Maximum. F-1 bis F-3 wiederholen | Keine seitliche Scrollleiste, kein abgeschnittener Code; 12 kleiner als 16, 16 kleiner als 20 |
| F-5 | Bei Schriftgröße 20 und maximaler Android-Schrift einen Code antippen | Der Code wird kopiert (wie bisher) |
| F-6 | Desktop-Firefox: Schriftgröße 12 und 20 im Popup | Unverändert gegenüber 1.1.0 (Desktop-Zeilen, eigene Zeilenhöhen-Einstellung) |

Danach Schriftgröße und Android-Anzeige zurückstellen. Jede Zeile mit OK oder Fehler melden, bei
einem Fehler mit Bildschirmfoto.

**Automatisch abgedeckt:** `test/browser/popup-font-scale.mjs` (CI, Firefox release). Er misst das
Android-Layout bei 12, 16 und 20 px, 100 % und 200 % Systemschrift sowie 412 und 320 px Breite. Er
prüft, dass die Größen wachsen, dass Zeilen mindestens 48 px hoch sind, dass nichts seitlich
scrollt und dass der Standard und der Desktop unverändert bleiben.
