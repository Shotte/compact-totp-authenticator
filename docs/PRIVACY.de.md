# Datenschutzerklärung – Compact TOTP Authenticator

**English:** [Privacy policy in English](PRIVACY.md)

Diese Datenschutzerklärung gilt für Compact TOTP Authenticator (CTA) ab Version 1.3.0 in Firefox am Computer und unter Android sowie in Chrome und Edge.

Für Version 1.2.2 und ältere Versionen gilt die [bisherige Datenschutzerklärung](https://github.com/Shotte/compact-totp-authenticator/blob/v1.2.2/docs/PRIVACY.md) (auf Englisch).

## Überblick

- Der Entwickler erhält keine Daten von CTA. CTA verwendet keine Analysedienste, Telemetrie oder Werbung und verkauft keine Daten.
- CTA sendet nur dann Netzwerkanfragen, wenn du einen **gemeinsamen Tresor** einrichtest oder nutzt. Die Funktion ist freiwillig und standardmäßig ausgeschaltet. CTA tauscht dabei eine verschlüsselte Datei mit dem Nextcloud- oder WebDAV-Server **deiner** Wahl aus und kontaktiert keinen anderen Server.
- Den gemeinsamen Tresor gibt es in Firefox am Computer und unter Android ab Version 1.3.0, in Chrome und Edge ab der Version, die ihn dort einführt. „Die neue Version“ meint im Folgenden diese Version in allen Browsern. **CTA 1.3.0 für Chrome und Edge hat diese Funktion nicht und sendet keine Netzwerkanfragen.**

## Welche Daten CTA auf deinem Gerät verarbeitet

Ohne gemeinsamen Tresor bleiben diese Daten auf deinem Gerät.

- **Deine TOTP-Konten:** CTA speichert Kontonamen, die optionale Website, den geheimen TOTP-Schlüssel und die Einstellungen für die Code-Erzeugung verschlüsselt in deinem Browserprofil. CTA verwendet AES-256-GCM. Den Schlüssel leitet CTA mit PBKDF2-SHA-256 und 600.000 Iterationen aus deinem lokalen CTA-Passwort ab.
- **Dein lokales CTA-Passwort:** Bis Version 1.2.2 hieß es „Master-Passwort“. CTA verwendet es nur zur Schlüsselableitung und speichert das Passwort selbst nicht. Solange dein Tresor entsperrt ist, hält CTA den nicht exportierbaren Schlüssel im Speicher. In Chrome und Edge übernimmt das der Service Worker der Erweiterung, in Firefox der Sitzungsspeicher des Browsers. Beim Sperren entfernt CTA den Schlüssel.
- **Deine Einstellungen:** Dazu gehören zum Beispiel Design, Schriftgröße, Sprache und die Zeit bis zur automatischen Sperre.
- **Die Adresse des aktuellen Tabs:** Wenn du das Popup öffnest, verwendet CTA die Adresse, um passende Konten hervorzuheben. Dabei speichert und überträgt CTA die Adresse nicht.
- **Die Zwischenablage:** CTA schreibt einen Code in die Zwischenablage, wenn du ihn kopierst.
- **QR-Codes:** CTA wertet auf deinem Gerät ein ausgewähltes Bild, ein aufgenommenes Foto, einen erfassten Tab-Ausschnitt oder das von dir gestartete Live-Kamerabild aus und verwirft die Aufnahmen danach. Ein erfasster Tab-Ausschnitt bleibt höchstens 60 Sekunden im Arbeitsspeicher, bis ihn die Scan-Seite übernimmt. CTA speichert nur das Konto, dessen Übernahme du bestätigst, und zwar verschlüsselt wie jedes andere Konto. Bei einer erneuten Aufnahme merkt sich CTA für die laufende Browsersitzung die Tab-Nummer und einen SHA-256-Fingerabdruck der Seitenadresse. Die Seitenadresse selbst und der Seiteninhalt werden dafür nicht gespeichert.
- **Sicherungserinnerung:** CTA speichert auf deinem Gerät die Uhrzeit der letzten bestätigten verschlüsselten Sicherung und den damaligen Stand des Tresors als Revisionsnummer. Dazu gehören keine Kontodaten.
- **Biometrisches Entsperren, freiwillig und nur in Firefox für Android:** Beim Einschalten wird ein Passkey eingerichtet, der den Fingerabdruck oder die Displaysperre deines Geräts nutzt. Browser und Betriebssystem verarbeiten den Passkey und die biometrischen Daten. CTA erhält weder deinen Fingerabdruck noch deine PIN. Im Browserprofil speichert CTA eine verschlüsselte und signierte Kopie der Daten für die schreibgeschützte Codeansicht sowie verschlüsselt abgelegte Schlüssel. Das Ergebnis des Passkeys öffnet diese Kopie und wird selbst nicht gespeichert. Falls dein Passkey-Anbieter (zum Beispiel Google, Samsung oder Apple) Passkeys zwischen Geräten abgleicht, erfolgt dieser Abgleich durch den Anbieter. Beim Einschalten fragt Firefox nach der optionalen Berechtigung für `compact-totp-auth.github.io`. Nur mit dieser Berechtigung erlaubt Firefox einem Add-on, eine Passkey-Domain zu verwenden. Die Domain dient als Kennung für den Passkey. CTA kontaktiert sie nicht und sendet ihr keine Daten. Der Umgang des Browsers, des Betriebssystems oder des Passkey-Anbieters mit dem Passkey fällt außerhalb dieser Erklärung. Scheitert die Einrichtung oder brichst du sie ab, nimmt CTA eine eigens dafür erteilte Berechtigung wieder zurück.

## Exporte und Sicherungen

Exporte sind Dateien, die du selbst speicherst. Ein verschlüsselter Export hat ein eigenes Passwort. Einen unverschlüsselten Export erstellt CTA erst, nachdem du einen ausdrücklichen Hinweis bestätigt hast.

## Gemeinsamer Tresor (freiwillig)

Mit einem gemeinsamen Tresor kannst du dieselben Einträge auf mehreren Geräten verwenden. Es gibt ihn in Firefox ab Version 1.3.0, in Chrome und Edge ab der neuen Version.

**Zustimmung bei der Einrichtung.** Ab der neuen Version zeigt CTA bei der Einrichtung zuerst einen eigenen Hinweis. Er nennt den Server und die Daten, die CTA dorthin sendet. Bevor du „Zustimmen und weiter“ wählst, sendet CTA nichts an den Server. Danach kann auch dein Browser fragen: nach dem Zugriff auf diesen einen Server und in Firefox zusätzlich nach der Zustimmung zur Übertragung der Anmeldedaten. Firefox bezeichnet diese Daten als „Authentifizierungs-Informationen“. Wenn du den Hinweis von CTA abbrichst oder die Abfrage deines Browsers ablehnst, sendet CTA nichts, und du nutzt CTA weiter nur auf diesem Gerät. Firefox-Versionen vor der neuen Version haben keinen eigenen Hinweis; dort fragt nach dem Absenden des Formulars nur Firefox selbst.

**Wenn du beim Verbinden mit einem vorhandenen Tresor erst die Vorschau abbrichst.** Die Vorschau kommt nach deiner Zustimmung. CTA hat den Server dann für den Verbindungstest schon kontaktiert: Benutzername und App-Passwort wurden gesendet, die gemeinsame Datei gelesen und die unten beschriebene kleine Testdatei angelegt und wieder gelöscht. Brichst du die Vorschau ab, werden keine Konten zusammengeführt, und die gemeinsame Datei bleibt unverändert.

**Wenn du den Zugriff im Browser entziehst.** CTA sendet dann nichts mehr an den Server. Deine Codes funktionieren weiter, und Änderungen bleiben auf deinem Gerät. Ab der neuen Version bleibt der Abgleich auch nach einem Neustart des Browsers angehalten, bis du „Serverzugriff wieder erlauben“ wählst und zustimmst oder in den Browsereinstellungen wieder einen Zugriff erteilst, der diesen Server einschließt. Der Zugriff auf einen anderen Server beendet die Pause nicht. Dein Browser zeigt dabei möglicherweise keine eigene Abfrage. In früheren Firefox-Versionen fragt „Jetzt synchronisieren“ erneut nach dem Zugriff.

**Welche Daten der Server erhält.**

- Bei jeder Anfrage sendet CTA den Benutzernamen und das App-Passwort für den Server über HTTPS. Unverschlüsselte Verbindungen verwendet CTA nicht.
- CTA liest und schreibt die Datei `cta-shared-vault.json`. Sie enthält deine Konten mit Namen, Websites, geheimen TOTP-Schlüsseln und Einstellungen für die Code-Erzeugung. Dazu kommen Favoriten, die Reihenfolge der Einträge, Änderungszeitpunkte, Angaben zu gelöschten Einträgen und Fassungen, die auf deine Entscheidung warten. CTA verschlüsselt diese Daten auf deinem Gerät mit AES-256-GCM. Den Schlüssel leitet CTA mit PBKDF2-SHA-256 und 600.000 Iterationen aus dem Passwort des gemeinsamen Tresors ab. Lesbar sind nur technische Angaben, die zum Entschlüsseln nötig sind, etwa der Salt für die Schlüsselableitung und die Anzahl der Iterationen.
- Bei der Einrichtung legt CTA kurz eine kleine Testdatei ohne personenbezogene Daten an. Damit prüft CTA, ob der Server versehentliches Überschreiben verhindert. Anschließend löscht CTA die Testdatei.

CTA sendet weder dein lokales CTA-Passwort noch das Passwort des gemeinsamen Tresors oder deine lokalen Einstellungen an den Server.

**Was der Server sehen kann.** Der Server erhält den Benutzernamen und das App-Passwort für den Server. Er kann die Dateigröße, die Zeitpunkte von Zugriffen und Änderungen, deine IP-Adresse und die üblichen Angaben sehen, die dein Browser bei einer Verbindung übermittelt. Die Kontodaten liegen als verschlüsselte Datei vor; der Server kann deine Einträge nicht lesen. Wer Zugriff auf die Datei hat, auch der Serverbetreiber, kann versuchen, das Passwort des gemeinsamen Tresors zu erraten. Verwende deshalb ein starkes Passwort. Der Server kann ältere Fassungen oder Sicherungen behalten. Wenn du das Tresorpasswort änderst, bleiben solche Fassungen mit ihrem damaligen Passwort lesbar. Für die Verarbeitung durch den Serverbetreiber gilt dessen Datenschutzerklärung.

**Wann CTA den Server kontaktiert.** CTA greift bei der Einrichtung, bei „Jetzt synchronisieren“ und beim Ändern oder Eingeben eines geänderten Tresorpassworts auf den Server zu. Solange dein Tresor mit dem lokalen CTA-Passwort entsperrt ist, gleicht CTA außerdem automatisch ab: nach dem Entsperren und nach Änderungen, beim Öffnen oder erneuten Anzeigen des Popups oder der Einstellungen und wenn das Gerät bei sichtbarem Popup oder sichtbaren Einstellungen wieder online geht. Solange eine dieser Ansichten sichtbar ist, erfolgt der Abgleich ungefähr alle 15 Sekunden, sonst ungefähr alle 15 Minuten. Kann CTA einen Abgleich nicht abschließen, versucht es ihn nach etwa einer Minute erneut. Im Ruhezustand des Geräts und bei geschlossenem Browser kontaktiert CTA den Server nicht. Wenn Android Firefox im Hintergrund anhält, wird der Abgleich fortgesetzt, sobald du zurückkehrst und der Tresor entsperrt ist. Nach einer abgelehnten Anmeldung, einem entzogenen Zugriff oder einem geänderten Tresorpasswort pausiert der automatische Abgleich, bis du reagierst. Bei gesperrtem Tresor oder ausschließlich biometrisch geöffneter Codeansicht greift CTA nicht auf den Server zu.

**Was auf deinem Gerät gespeichert wird.** CTA speichert Serveradresse, Benutzername, App-Passwort und den aus dem gemeinsamen Tresorpasswort abgeleiteten Schlüssel ausschließlich im verschlüsselten lokalen Tresor. Solange eine Passwortänderung noch nicht bestätigt ist, speichert CTA dort auch den neuen Schlüssel. Das gemeinsame Tresorpasswort selbst wird nicht gespeichert. Exporte enthalten weder diese Verbindungsdaten noch die Schlüssel für den gemeinsamen Tresor. Zeitpunkt und Ergebnis des letzten Abgleichs speichert CTA ohne Kontodaten. Ab der neuen Version merkt sich CTA außerhalb des verschlüsselten Tresors außerdem, dass du den Zugriff entzogen hast, und nur bis zum Abschluss oder Abbruch einer Einrichtung den Namen des Servers, für den der Zugriff erteilt wurde. Nur für die laufende Browsersitzung hält CTA im Arbeitsspeicher fest, für welche Server Zugriff erteilt wurde. Benutzername und Passwörter gehören nicht dazu.

**So beendest du den Abgleich.** Unter Einstellungen → Tresor → „Verbindung trennen“ beendet CTA den Abgleich, entfernt die Server-Anmeldedaten und den Schlüssel für den gemeinsamen Tresor aus dem lokalen Tresor und gibt den Zugriff auf den Server sowie in Firefox die Zustimmung zur Übertragung der Anmeldedaten zurück. Deine Einträge bleiben auf dem Gerät. Eine ältere verschlüsselte Kopie, die CTA beim Wiederherstellen oder Ersetzen eines Tresors behalten hat, kann die früheren Verbindungsdaten und den Schlüssel noch enthalten. **Die gemeinsame Datei bleibt auf dem Server, bis du sie dort löschst.** Das App-Passwort kannst du beim Server widerrufen. Wenn die Einrichtung scheitert oder du sie abbrichst, nimmt CTA die für diesen Versuch neu erteilten Berechtigungen zurück. Bereits vorhandene Berechtigungen bleiben bestehen. Wird der Browser während der Einrichtung geschlossen, nehmen die neue und spätere Versionen sie zurück, sobald du CTA das nächste Mal mit dem lokalen CTA-Passwort entsperrst. In früheren Firefox-Versionen können sie bestehen bleiben, bis du sie in den Add-on-Einstellungen entfernst. Ohne gemeinsamen Tresor kontaktiert CTA den Server auch dann nicht.

## Weitergabe und Nutzung

Es gibt kein CTA-Konto und keinen CTA-Server. Der Entwickler erhält keine Daten aus der Erweiterung. CTA verwendet deine Daten nur für die beschriebenen Funktionen. Es gibt keine Werbung, keine Profilbildung und keine Übertragung an Dritte außer an den Server, den du für den gemeinsamen Tresor auswählst.

## Begrenzte Nutzung im Chrome Web Store

Die Nutzung von Informationen aus Chrome-APIs entspricht der Nutzerdatenrichtlinie des Chrome Web Store einschließlich der Anforderungen zur begrenzten Nutzung („Limited Use“).

## Kontakt

Fragen zur Datenschutzerklärung kannst du über die Projektseite für Rückmeldungen stellen: https://github.com/Shotte/compact-totp-authenticator/issues

Stand dieser Fassung: gemeinsamer Tresor auch in Chrome und Edge (ab der Version, die ihn dort einführt).
