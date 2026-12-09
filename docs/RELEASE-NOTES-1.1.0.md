# Release notes 1.1.0

Status: **final text for the owner's release decision, not published.**
- The release date is set at publication.
- Version 1.1.0 is the accepted RC4 (`1.0.93`) with only the version number changed
  (`compare-release` EQUIVALENT, RELEASE-DECISION-1.1.0.md).
- The sentence about the draft translations stays until the owner's translation decision
  (RELEASE-DECISION-1.1.0.md §4).

## English

**New platforms**
- **Firefox for Android** (142 or newer; tested on the emulator with 160 and 162 Beta):
  - a touch layout: larger rows, tap to copy, long press shows the full name;
  - a mobile-friendly settings page.
  - Accepted on a Samsung Galaxy S24 Ultra with the release candidate (layout at maximum font
    size, QR, languages).
- **Google Chrome and Microsoft Edge** (148 or newer; tested on 158), from the same codebase. Store publication is
  a separate step.

**QR import on every platform**
- Ways to add an account: capture a region of the current tab, choose an image, take a photo,
  paste an `otpauth://` link, or use the live camera where the browser allows it.
- Decoding happens offline on your device. A preview with the secret masked comes before anything
  is stored.
- Accounts that are already stored are recognized by their secret and settings, not their name,
  and are not added twice.

**Languages**
- New languages: French, Spanish, Italian, Brazilian Portuguese, Dutch and Polish, next to German
  and English. The new translations are drafts until a native-speaker review is done.
- New setting under Settings → General → Language: "Automatic" (the browser language, the
  default) or one of the eight languages.

**Site highlighting**
- When you open the popup, accounts whose website matches the current tab are highlighted. The
  address is used only for this and is not stored.

**Unchanged**
- Your encrypted vault, settings and the Firefox extension ID are kept on update from 1.0.0.
- Encryption: AES-256-GCM; PBKDF2-SHA-256 with 600,000 iterations.
- No network access, no data collection.
- New permissions: none. Screen capture uses the existing "active tab" permission.

**Known limitations**
- On Firefox for Android, "Take a photo" shows Firefox's Camera/Files chooser first, and the
  live camera is not available in extension pages (Firefox bug 1878830).
- The extension name in browser menus follows the browser's language, not CTA's language setting.

## Deutsch

**Neue Plattformen**
- **Firefox für Android** (ab 142; im Emulator getestet mit 160 und 162 Beta):
  - Touch-Layout: größere Zeilen, Tippen kopiert, langes Drücken zeigt den vollen Namen;
  - mobile Einstellungsseite.
  - Mit dem Release-Kandidaten auf einem Samsung Galaxy S24 Ultra abgenommen (Layout bei maximaler
    Schriftgröße, QR, Sprachen).
- **Google Chrome und Microsoft Edge** (ab 148; getestet mit 158), aus derselben Codebasis. Die Veröffentlichung in
  den Stores ist ein eigener Schritt.

**QR-Import auf allen Plattformen**
- Wege, ein Konto hinzuzufügen: Ausschnitt des aktuellen Tabs, Bild wählen, Foto aufnehmen,
  `otpauth://`-Link einfügen oder Live-Kamera, wo der Browser sie erlaubt.
- Die Erkennung läuft offline auf dem Gerät. Vor dem Speichern kommt eine Vorschau mit verdecktem
  Schlüssel.
- Bereits gespeicherte Konten werden an Schlüssel und Einstellungen erkannt, nicht am Namen, und
  nicht doppelt angelegt.

**Sprachen**
- Neue Sprachen: Französisch, Spanisch, Italienisch, Portugiesisch (Brasilien), Niederländisch und
  Polnisch, neben Deutsch und Englisch. Die neuen Übersetzungen sind Entwürfe bis zur Prüfung
  durch Muttersprachler.
- Neue Einstellung unter Einstellungen → Allgemein → Sprache: „Automatisch“ (Browsersprache,
  Standard) oder eine der acht Sprachen.

**Hervorhebung passender Konten**
- Beim Öffnen des Popups werden Konten hervorgehoben, deren Website zum aktuellen Tab passt. Die
  Adresse dient nur dazu und wird nicht gespeichert.

**Unverändert**
- Verschlüsselter Tresor, Einstellungen und Firefox-Erweiterungs-ID bleiben beim Update von 1.0.0
  erhalten.
- Verschlüsselung: AES-256-GCM; PBKDF2-SHA-256 mit 600.000 Iterationen.
- Kein Netzwerkzugriff, keine Datenerhebung.
- Neue Berechtigungen: keine. Der Bildschirmausschnitt nutzt die bestehende Berechtigung „aktiver
  Tab“.

**Bekannte Einschränkungen**
- Unter Firefox für Android zeigt „Foto aufnehmen“ zuerst Firefox' Auswahl Kamera/Dateien, und die
  Live-Kamera ist in Erweiterungsseiten nicht verfügbar (Firefox-Bug 1878830).
- Der Name der Erweiterung in Browsermenüs folgt der Browsersprache, nicht der Spracheinstellung
  von CTA.
