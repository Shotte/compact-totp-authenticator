# CTA 1.2.0 – Abnahme Backup-Erinnerung (#106, Paket BR2)

Kurze Sichtprüfung für den Eigentümer. Technische Beschreibung: `docs/SECURITY.md` §17.

**Nur synthetische Daten und ein Wegwerfprofil.** Kein Produktivprofil, keine echten Konten:
- Firefox: neues Profil über `about:profiles` → „Neues Profil anlegen“, Erweiterung dort über
  `about:debugging` → „Temporäres Add-on laden“ aus dem Build dieses PRs.
- Chrome/Edge: neues Browserprofil, Erweiterung über „Entpackte Erweiterung laden“.
- Master-Passwort und Export-Passwort nur für diesen Test, z. B. `test-passwort-123`.
- Testeinträge erfunden, z. B. Name „Beispiel 1“, Geheimnis `JBSWY3DPEHPK3PXP`.

Ergebnis je Zeile: **OK / Fehler / nicht getestet**, bei Fehler ein Bildschirmfoto.

## A. Desktop (Firefox, danach Chrome oder Edge)

| Nr. | Schritt | Erwartung | Ergebnis |
|---|---|---|---|
| A-1 | Einrichten, noch **keinen** Eintrag anlegen. Einstellungen → Allgemein → „Export und Sicherung“ öffnen. | Kein Erinnerungshinweis. Unter dem Export-Formular steht das Häkchen „Erinnern, wenn eine verschlüsselte Sicherung fällig ist …“, es ist gesetzt. | |
| A-2 | Einen Testeintrag anlegen, wieder „Export und Sicherung“ öffnen. | Über dem Formular erscheint eine orange Zeile: „Es gibt noch keine verschlüsselte Sicherung …“. Sonst ändert sich nichts. | |
| A-3 | Popup öffnen. | Popup unverändert, **kein** Hinweis, kein Banner, keine Systembenachrichtigung. | |
| A-4 | **Unverschlüsselten** Export erstellen (Warnung bestätigen). | Hinweis bleibt (unverschlüsselte Exporte zählen nicht). | |
| A-5 | Verschlüsselten Export erstellen, im Speichern-Dialog **Abbrechen** wählen. | Unter dem Formular erscheint eine Zeile „Hast du die Sicherungsdatei an einem sicheren Ort gespeichert?“ mit dem Knopf „Ja, gespeichert“. Der orange Hinweis **bleibt**. Knopf nicht drücken. | |
| A-5a | Seite neu laden. | Hinweis bleibt, die Frage ist weg (ignorierte Bestätigung zählt nicht). | |
| A-5b | Verschlüsselten Export erstellen, Datei speichern, dann „Ja, gespeichert“ drücken. | Frage und Hinweis verschwinden, darunter steht „Sicherung vermerkt“. | |
| A-5c | Verschlüsselten Export erstellen, Frage stehen lassen, dann einen **unverschlüsselten** Export erstellen. | Die Frage verschwindet und kommt beim unverschlüsselten Export **nicht** wieder. | |
| A-5d | Verschlüsselten Export erstellen, Frage stehen lassen, einen zweiten verschlüsselten Export mit **falschem** Master-Passwort versuchen. | Fehlermeldung; die alte Frage ist verschwunden (sie gehört nur zu genau einem Export). | |
| A-5e | Verschlüsselten Export erstellen, Frage stehen lassen, oben „Sperren“ wählen und wieder entsperren. | Die Frage ist verschwunden; der Hinweis bleibt. | |
| A-6 | Einen weiteren Eintrag anlegen, Seite neu laden. | Kein Hinweis (die Sicherung ist jünger als 30 Tage). | |
| A-6a | Verschlüsselten Export erstellen, Frage stehen lassen, einen weiteren Eintrag anlegen, dann erst „Ja, gespeichert“ drücken. Danach Abschnitt C mit diesem Stand ausführen. | Nach der 30-Tage-Simulation erscheint der Hinweis „… hat sich seitdem geändert …“: die späte Bestätigung gilt nur für den exportierten Stand, nicht für den neueren Eintrag. | |
| A-7 | „Älter als 30 Tage“ simulieren, siehe Abschnitt C. Seite neu laden. | Hinweis: „Deine letzte verschlüsselte Sicherung ist vom ‹Datum vor 31 Tagen›, und dein Tresor hat sich seitdem geändert …“. | |
| A-8 | Häkchen entfernen. | Hinweis verschwindet, unter dem Formular erscheint „Gespeichert“. Nach dem Neuladen bleibt das Häkchen aus und der Hinweis weg. | |
| A-9 | Häkchen wieder setzen. | Hinweis erscheint wieder. | |
| A-10 | Sprache auf Englisch stellen (Allgemein → Sprache), Abschnitt ansehen, einen verschlüsselten Export erstellen. | Hinweis, Häkchen, Frage „Did you save the backup file in a safe place?“, Knopf „Yes, saved“ und danach „Backup recorded“ englisch, vollständig lesbar, nichts abgeschnitten. | |

## B. Firefox für Android

| Nr. | Schritt | Erwartung | Ergebnis |
|---|---|---|---|
| B-1 | Wegwerfprofil bzw. frische Installation, einrichten, einen Testeintrag anlegen, Einstellungen → Allgemein → „Export und Sicherung“. | Hinweis „Es gibt noch keine verschlüsselte Sicherung …“ gut lesbar, Häkchen mit großer Tippfläche, nichts überlappt. | |
| B-2 | Verschlüsselten Export erstellen, Datei speichern, „Ja, gespeichert“ antippen. | Frage und Knopf gut lesbar und antippbar; danach verschwindet der Hinweis. | |
| B-3 | Popup öffnen. | Unverändert kompakt, kein Hinweis. | |

Die 30-Tage-Simulation (C) ist auf Android nicht nötig; die Regel ist dieselbe wie am Desktop.

## C. „Älter als 30 Tage“ sicher simulieren (nur Wegwerfprofil)

Die Erinnerung liest nur den Eintrag `backupInfo` in `storage.local`. Ihn zu ändern, kann nur
den Hinweis zeigen oder verstecken, nie den Tresor verändern (`docs/SECURITY.md` §17).

1. Optionsseite offen lassen, Rechtsklick → „Untersuchen“ (Firefox: über `about:debugging` →
   „Untersuchen“ bei CTA geht auch), Reiter **Konsole**.
2. Eingeben (Firefox):

   ```js
   const { backupInfo } = await browser.storage.local.get("backupInfo");
   await browser.storage.local.set({ backupInfo: { ...backupInfo, exportedAt: Date.now() - 31 * 86400000 } });
   ```

   In Chrome/Edge dasselbe mit `chrome.storage.local` statt `browser.storage.local`.
3. Optionsseite neu laden. Die Revision bleibt dabei die der letzten Sicherung; weil in A-6 ein
   Eintrag dazukam, ist der Tresor seitdem geändert und der Hinweis fällig.
4. Gegenprobe „alt, aber unverändert“: direkt nach einem neuen verschlüsselten Export mit
   „Ja, gespeichert“ Schritt 2 wiederholen und neu laden. Erwartung: **kein** Hinweis.

Danach das Wegwerfprofil löschen.

## D. Fragen an den Eigentümer (UX-Gate)

Wortlaut und Ablauf der Bestätigung sind vom Eigentümer freigegeben (2026-12-12); offen ist nur die Sichtabnahme.

- Ist der Hinweis ohne Erklärung verständlich?
- Ist die Frage „Hast du die Sicherungsdatei an einem sicheren Ort gespeichert?“ mit dem einen Knopf klar genug, und
  stört sie nicht, wenn man sie ignoriert?
- Ist das eine Häkchen überflüssig, oder reicht es so?
- Bleibt das Popup so kompakt wie bisher?
- Passt die Stelle im bestehenden Abschnitt „Export und Sicherung“?

## E. Technischer Hintergrund: warum eine Bestätigung (Korrektur des Eigentümers, 2026-12-10)

Ein gestarteter Download beweist keine Sicherung. Geprüft wurden die vorhandenen Wege ohne neue
Berechtigung und ohne Netz (D-P1):

- `<a download>` mit Blob-URL (heutiger Weg): kein Ereignis für „gespeichert“ oder „abgebrochen“.
- `browser.downloads`: würde den Abschluss melden, braucht aber die Berechtigung `downloads`;
  sie ist nicht deklariert und wird nicht ergänzt.
- `showSaveFilePicker` (File System Access API): meldet in Chromium das Schreiben über
  `writable.close()`, fehlt aber in Firefox, braucht eine frische Nutzeraktion, die nach der
  PBKDF2-Arbeit des Exports abgelaufen ist, und würde bei einem fehlgeschlagenen Export eine
  leere Datei hinterlassen, wenn man die Datei vorher wählt.

Deshalb ein Weg für alle Browser: Nur der Knopf „Ja, gespeichert“ schreibt `backupInfo`, mit der
Revision des exportierten Stands. Details: `docs/SECURITY.md` §17.
