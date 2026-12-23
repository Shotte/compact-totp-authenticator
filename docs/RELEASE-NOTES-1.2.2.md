# Release notes 1.2.2

Status: **1.2.2 published on AMO on 2026-12-23** with the short release notes de and en-US (record in
[evidence/1.2.2/RELEASE-1.2.2.md](evidence/1.2.2/RELEASE-1.2.2.md)). The GitHub release v1.2.2 uses the
English notes below and adds the known issue #166. The short AMO text is in [AMO-LISTING-1.2.2.md](AMO-LISTING-1.2.2.md).

More room for your codes in the desktop popup, and fewer open tabs when you scan QR codes.
Vault, encryption, extension ID and permissions are unchanged; your data is kept on update.

## English

- **Two columns in the desktop popup, optional** (#140): under Settings → Appearance → "Columns"
  you can show the code list in two columns. One column stays the default. Two columns need a
  wider popup; if it does not fit the browser window or screen, the popup shows one column for
  now and keeps your choice.
- **Adjustable popup height on the desktop** (#140): drag the grip below the popup's footer with
  the mouse to make the code list taller or shorter. The height is saved in this browser profile
  and is not synced. "Restore automatic size" under Appearance resets it. Browsers limit the
  popup to 600 px. In a small browser window the popup shrinks for now; the saved height returns
  when there is room again.
- **QR scans reuse the open settings tab** (#84): a scan started from the popup uses a settings
  tab that is already open, but only if it has no unsaved changes and no operation in progress.
  Otherwise, for example with typed text or an open preview, a new tab opens and the existing tab
  stays as it is. New scan tabs open next to the current tab.
- **Android:** the popup keeps its layout, without the grip and the "Columns" setting. The reuse
  of the settings tab applies there too.
- **Translations:** the new texts other than German and English are machine-assisted drafts
  without native-speaker review.

## Deutsch

- **Zwei Spalten im Popup am Computer, wählbar** (#140): Unter Einstellungen → Darstellung →
  „Spalten“ kannst du die Codeliste in zwei Spalten anzeigen. Standard bleibt eine Spalte. Zwei
  Spalten brauchen ein breiteres Popup. Passt es nicht ins Browserfenster oder auf den Bildschirm,
  zeigt das Popup vorübergehend eine Spalte und merkt sich deine Wahl.
- **Popup-Höhe am Computer einstellbar** (#140): Zieh mit der Maus am Griff unter der Fußleiste des
  Popups, um die Codeliste höher oder niedriger zu machen. Die Höhe wird in diesem Browserprofil
  gespeichert und nicht synchronisiert. „Automatische Größe wiederherstellen“ unter „Darstellung“
  setzt sie zurück. Browser begrenzen das Popup auf 600 px. In einem kleinen Browserfenster wird
  das Popup vorübergehend niedriger; die gespeicherte Höhe kommt zurück, sobald wieder Platz ist.
- **QR-Scans nutzen den offenen Einstellungen-Tab** (#84): Ein Scan aus dem Popup verwendet einen
  bereits offenen Einstellungen-Tab, aber nur, wenn dort keine ungespeicherten Änderungen
  vorliegen und kein Vorgang läuft. Sonst, etwa bei eingetipptem Text oder offener Vorschau,
  öffnet sich ein neuer Tab, und der vorhandene bleibt, wie er ist. Neue Scan-Tabs öffnen sich
  neben dem aktuellen Tab.
- **Android:** Das Popup behält sein Layout, ohne Griff und ohne die Einstellung „Spalten“. Den
  offenen Einstellungen-Tab nutzt ein Scan auch dort.
- **Übersetzungen:** Die neuen Texte außer Deutsch und Englisch sind maschinengestützte Entwürfe
  ohne Prüfung durch Muttersprachler.
