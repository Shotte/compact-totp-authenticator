# Release notes 1.2.1

Status: **published with 1.2.1 on 2026-12-21** (AMO release notes de and en-US, GitHub release
v1.2.1; record in [evidence/1.2.1/RELEASE-1.2.1.md](evidence/1.2.1/RELEASE-1.2.1.md)). The notes
below are unchanged. The short AMO text is in [AMO-LISTING-1.2.1.md](AMO-LISTING-1.2.1.md).

A small update: a show/hide button for the master password, three fixes and clearer wording.
Vault, encryption, extension ID and permissions are unchanged; your data is kept on update.

## English

- **Show or hide the master password** (#152): when you create the vault or change the master
  password, each new-password field has an eye button at its right edge. It shows or hides only
  that field and never submits the form. Both fields are hidden again as soon as the form is
  sent, and when you switch tabs or lock. It works with the keyboard (Tab, Enter, Space) and by
  touch. Its accessible name is "Show password" or "Hide password", matching the action.
- **Settings page no longer stays empty** (#86): if the extension's background does not answer
  while the page opens, the page retries a few times and then shows a load error with a
  "Try again" button instead of an empty page.
- **Language change during a vault replacement** (#93): changing the language while the preview
  for replacing the vault from a backup is open now tells you, in the new language, that the
  preview was discarded.
- **Clearer wording** (#94): the notes about the previous vault state before a password change,
  and the instructions for a damaged vault, now name the real buttons and sections. The damaged-
  vault text says that removing CTA helps only if you have an encrypted backup file and know its
  export password. The Brazilian Portuguese auto-lock label says "automático" again.
- **Translations:** the new and changed texts other than German and English are machine-assisted
  drafts without native-speaker review.

## Deutsch

- **Master-Passwort anzeigen oder verbergen** (#152): Beim Anlegen des Tresors und beim Ändern des
  Master-Passworts hat jedes Feld für das neue Passwort rechts ein Augen-Symbol. Es zeigt oder
  verbirgt nur dieses Feld und schickt das Formular nie ab. Beim Absenden, beim Tab-Wechsel und
  beim Sperren sind beide Felder sofort wieder verborgen. Bedienbar mit Tastatur (Tab, Enter,
  Leertaste) und per Touch. Der zugängliche Name lautet je nach Aktion „Passwort anzeigen“ oder
  „Passwort verbergen“.
- **Einstellungsseite bleibt nicht mehr leer** (#86): Antwortet der Hintergrund der Erweiterung
  beim Öffnen nicht, versucht die Seite es einige Male und zeigt dann einen Ladefehler mit
  „Erneut versuchen“ statt einer leeren Seite.
- **Sprachwechsel beim Ersetzen des Tresors** (#93): Wechselst du die Sprache, während die
  Vorschau zum Ersetzen des Tresors aus einer Sicherung offen ist, sagt dir die Seite in der neuen
  Sprache, dass die Vorschau verworfen wurde.
- **Klarere Texte** (#94): Der Hinweis zum vorherigen Tresorstand vor einer Passwortänderung und
  die Anleitung bei beschädigtem Tresor nennen jetzt die echten Knöpfe und Bereiche. Der Text zum
  beschädigten Tresor sagt, dass Entfernen nur hilft, wenn du eine verschlüsselte Sicherungsdatei
  hast und ihr Export-Passwort kennst. Die brasilianisch-portugiesische Beschriftung der
  automatischen Sperre sagt wieder „automático“.
- **Übersetzungen:** Die neuen und geänderten Texte außer Deutsch und Englisch sind
  maschinengestützte Entwürfe ohne Prüfung durch Muttersprachler.
