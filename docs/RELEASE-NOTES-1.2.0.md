# Release notes 1.2.0

Status: **published with 1.2.0 on 2026-12-20** (AMO release notes de and en-US, GitHub release v1.2.0). The notes below are unchanged.
- The release date is set at publication.
- The content is that of release candidate RC1 (`1.1.90`). Open release checks and decisions:
  [ACCEPTANCE.md](evidence/1.2-rc1/ACCEPTANCE.md), "Release handover".
- No compatibility with a specific other authenticator app is claimed until a real import with
  matching codes is recorded (F2 part B). The sentence about the draft translations stays until
  the owner's translation decision.

## English

**Faster in the popup**
- **Search:** click the magnifier in the popup footer, or start typing while an entry has the
  focus. Upper and lower case and accents are ignored; Escape clears the search. The search text
  is never stored.
- **Keyboard:** the Up and Down arrow keys move between entries, Home and End jump to the first
  and last one; Enter or Space copies the code as before.
- **Favorites:** mark accounts with the star ☆ under Settings → 2FA entries. Favorites come first
  in the popup; your sorting applies within the favorites and within the other accounts.
- **Width:** on the desktop the popup becomes wider by itself when an account name does not fit,
  from 270 up to 360 px. Longer names still end in "…" and show in full as a tooltip.
- **Android:** the font-size setting now also scales the account rows in the popup.

**Biometric unlock on Firefox for Android (optional)**
- Settings → Security → "Open with fingerprint or device lock (view codes only)". Setting it up
  needs your master password and creates a passkey on your device.
- The locked popup then offers "Unlock with biometrics". This opens the codes for viewing and
  copying. Everything that changes the vault or its protection still needs the master password:
  adding, editing, deleting and reordering entries, favorites, import, export and restore,
  the Security settings, and changing the master password. Appearance and other display
  settings (theme, colors, font size, language, sorting, QR scanner) stay changeable as before.
- Turned off by default. If you never turn it on, nothing changes for you.

**Import, backup and export**
- **One "Import and restore" section** under Settings → General. From an encrypted CTA backup you
  can now add selected entries to an existing vault: a preview shows each entry, and you tick the
  ones to add. Existing entries are never changed, and entries already stored are not added twice.
  Replacing the whole vault from a backup is still possible.
- **More import formats:** text files with `otpauth://` links (one per line) and Google
  Authenticator export links (`otpauth-migration://`), as a file or as a scanned QR code. They use
  the same preview.
- **Backup reminder:** the export area shows a note when no encrypted backup exists yet, or when
  your accounts changed and the last backup is older than 30 days. A backup counts only after you
  confirm "Yes, saved". The reminder can be turned off. No popup banner, no system notification.
- **New export:** an unencrypted list of `otpauth://` links, one per line, for moving to another
  authenticator app. It needs your master password and a confirmation. It is not a CTA backup:
  favorites, order and websites are not included.

**Settings and QR scanner**
- New **Security** tab: automatic lock, idle lock, biometric unlock and changing the master
  password are now in one place.
- QR scanner: the setting "Close the capture view after the import" now works. After "Add
  account" in a tab opened only for a screen capture, the tab closes and your web page is shown
  again.
- Escape during a screen capture closes that tab and returns to your web page. Nothing is saved.

**Unchanged**
- Your encrypted vault, settings and the Firefox extension ID are kept on update from 1.1.0.
- Encryption: AES-256-GCM; PBKDF2-SHA-256 with 600,000 iterations.
- CTA makes no network requests and collects no data.
- Required permissions are unchanged. New optional permission, Firefox only: access to
  `compact-totp-auth.github.io`, requested only when you turn on biometric unlock. It serves as
  the passkey's identifier; CTA sends nothing to this address. Chrome and Edge request nothing new.
- Minimum versions: Firefox 140, Firefox for Android 142, Chrome and Edge 148.

**Known limitations**
- Biometric unlock is available only on Firefox for Android. On desktop Firefox, Chrome and Edge
  the option is not shown.
- An encrypted backup that contains favorites cannot be read by CTA 1.1.
- Google Authenticator import (`otpauth-migration://` export links): tested only with synthetic
  test fixtures built to the known export format, not yet with a real export from the Google
  Authenticator app.
- The link-list export has not yet been imported into another authenticator app with matching
  codes; no other app is named as compatible until that is done.
- Translations: the texts new in 1.2 in French, Spanish, Italian, Brazilian Portuguese, Dutch and
  Polish are machine-assisted drafts without a native-speaker or secondary review. The texts from
  1.1 keep their status (machine-assisted secondary review, no native-speaker review).

## Deutsch

**Schneller im Popup**
- **Suche:** Lupe in der Fußzeile des Popups anklicken oder einfach lostippen, während ein Eintrag
  markiert ist. Groß- und Kleinschreibung sowie Akzente spielen keine Rolle; Escape leert die
  Suche. Der Suchtext wird nie gespeichert.
- **Tastatur:** Mit den Pfeiltasten nach oben und unten wechselst du zwischen den Einträgen, Pos1
  und Ende springen zum ersten und letzten. Enter oder Leertaste kopieren den Code wie bisher.
- **Favoriten:** Konten unter Einstellungen → 2FA-Einträge mit dem Stern ☆ markieren. Favoriten
  stehen im Popup oben; die gewählte Sortierung gilt innerhalb der Favoriten und innerhalb der
  übrigen Konten.
- **Breite:** Auf dem Desktop wird das Popup von selbst breiter, wenn ein Kontoname nicht passt,
  von 270 bis höchstens 360 px. Noch längere Namen enden weiterhin mit „…“ und erscheinen
  vollständig als Tooltip.
- **Android:** Die Einstellung für die Schriftgröße wirkt jetzt auch auf die Kontozeilen im Popup.

**Entsperren per Biometrie unter Firefox für Android (optional)**
- Einstellungen → Sicherheit → „Mit Fingerabdruck oder Gerätesperre öffnen (nur Codes ansehen)“.
  Zum Einrichten brauchst du dein Master-Passwort; dabei legt dein Gerät einen Passkey an.
- Im gesperrten Popup erscheint danach „Mit Biometrie öffnen“. Damit kannst du die Codes ansehen
  und kopieren. Alles, was den Tresor oder seinen Schutz verändert, braucht weiterhin das
  Master-Passwort: Einträge hinzufügen, bearbeiten, löschen und umsortieren, Favoriten, Import,
  Export und Wiederherstellen, die Sicherheitseinstellungen und das Ändern des Master-Passworts.
  Darstellung und andere Anzeige-Einstellungen (Design, Farben, Schriftgröße, Sprache, Sortierung,
  QR-Scanner) lassen sich wie bisher ändern.
- Standardmäßig aus. Wer es nicht einschaltet, merkt keinen Unterschied.

**Import, Sicherung und Export**
- **Ein Bereich „Import und Wiederherstellen“** unter Einstellungen → Allgemein. Aus einer
  verschlüsselten CTA-Sicherung kannst du jetzt einzelne Einträge in einen bestehenden Tresor
  übernehmen: Eine Vorschau zeigt jeden Eintrag, du hakst die gewünschten an. Vorhandene Einträge
  werden nie verändert, bereits gespeicherte nicht doppelt angelegt. Den ganzen Tresor durch eine
  Sicherung zu ersetzen, geht weiterhin.
- **Weitere Importformate:** Textdateien mit `otpauth://`-Links (einer pro Zeile) und
  Export-Links aus dem Google Authenticator (`otpauth-migration://`), als Datei oder als
  gescannter QR-Code. Auch sie laufen über dieselbe Vorschau.
- **Erinnerung an die Sicherung:** Im Export-Bereich erscheint ein Hinweis, wenn es noch keine
  verschlüsselte Sicherung gibt oder wenn sich deine Konten geändert haben und die letzte Sicherung
  älter als 30 Tage ist. Als Sicherung zählt sie erst, wenn du „Ja, gespeichert“ bestätigst. Die
  Erinnerung lässt sich abschalten. Kein Banner im Popup, keine Systembenachrichtigung.
- **Neuer Export:** eine unverschlüsselte Liste von `otpauth://`-Links, einer pro Zeile, für den
  Umzug in eine andere Authenticator-App. Dafür sind Master-Passwort und eine Bestätigung nötig.
  Sie ersetzt keine CTA-Sicherung: Favoriten, Reihenfolge und Websites fehlen darin.

**Einstellungen und QR-Scanner**
- Neuer Tab **Sicherheit**: Automatische Sperre, Leerlauf-Sperre, Biometrie und das Ändern des
  Master-Passworts sind jetzt an einer Stelle.
- QR-Scanner: Die Einstellung „Erfassungsansicht nach dem Import schließen“ wirkt jetzt. Nach
  „Konto hinzufügen“ in einem Tab, der nur für einen Bildschirmausschnitt geöffnet wurde, schließt
  sich der Tab und deine Webseite ist wieder vorn.
- Escape während des Bildschirmausschnitts schließt diesen Tab und kehrt zur Webseite zurück. Es
  wird nichts gespeichert.

**Unverändert**
- Verschlüsselter Tresor, Einstellungen und Firefox-Erweiterungs-ID bleiben beim Update von 1.1.0
  erhalten.
- Verschlüsselung: AES-256-GCM; PBKDF2-SHA-256 mit 600.000 Iterationen.
- CTA stellt keine Netzwerkanfragen und erhebt keine Daten.
- Die erforderlichen Berechtigungen sind unverändert. Neu ist eine optionale Berechtigung, nur in
  Firefox: Zugriff auf `compact-totp-auth.github.io`, angefragt erst beim Einschalten der
  Biometrie. Die Adresse dient nur als Kennung des Passkeys; CTA sendet nichts dorthin. Chrome und
  Edge fragen nichts Neues an.
- Mindestversionen: Firefox 140, Firefox für Android 142, Chrome und Edge 148.

**Bekannte Einschränkungen**
- Entsperren per Biometrie gibt es nur unter Firefox für Android. In Firefox auf dem Desktop, in
  Chrome und in Edge wird die Option nicht angezeigt.
- Eine verschlüsselte Sicherung mit Favoriten kann CTA 1.1 nicht lesen.
- Import aus dem Google Authenticator (Export-Links `otpauth-migration://`): nur mit synthetischen
  Testdateien nach dem bekannten Exportformat geprüft, noch nicht mit einem echten Export aus der
  Google-Authenticator-App.
- Der Linklisten-Export wurde noch in keine andere Authenticator-App mit übereinstimmenden Codes
  importiert; bis dahin wird keine App als kompatibel genannt.
- Übersetzungen: Die in 1.2 neuen Texte auf Französisch, Spanisch, Italienisch, Portugiesisch
  (Brasilien), Niederländisch und Polnisch sind maschinengestützte Entwürfe ohne Prüfung durch
  Muttersprachler und ohne Zweitprüfung. Die Texte aus 1.1 behalten ihren Stand
  (maschinengestützte Zweitprüfung, keine Prüfung durch Muttersprachler).
