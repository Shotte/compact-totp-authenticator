# Chrome Web Store and Edge Add-ons: draft for the version with the shared vault (#193)

Status: **draft, not approved, not submitted.** Nothing here changes a live listing. It applies to the first Chrome and Edge version
after 1.3.0 that contains the shared vault. The version number is open. The other six languages follow after the owner has approved these two.

Base: the public 1.3.0 text, [STORE-DESCRIPTIONS-1.3.md](STORE-DESCRIPTIONS-1.3.md). Only the parts below change. They name no browser, so both
stores can use the same text and the separate Edge file is no longer needed.

## 1. Description

**New line at the end of "Features" / "Funktionen"**

```text
- Optional shared vault: use the same accounts on several devices through one encrypted file on a Nextcloud or WebDAV server you choose. Changes sync automatically while CTA is unlocked. If the same account was changed differently on two devices, CTA keeps both versions until you decide.
```

```text
- Freiwilliger gemeinsamer Tresor: Nutze dieselben Konten auf mehreren Geräten über eine verschlüsselte Datei auf einem Nextcloud- oder WebDAV-Server deiner Wahl. Solange CTA entsperrt ist, werden Änderungen automatisch abgeglichen. Wurde dasselbe Konto auf zwei Geräten unterschiedlich geändert, behält CTA beide Fassungen, bis du entscheidest.
```

**Replaces the paragraphs "CTA works offline …" and "This version does not sync …"**

```text
CTA works offline, with no telemetry, analytics or tracking. Your TOTP secrets are stored encrypted on your device. Without a shared vault, CTA makes no network requests.

If you set up a shared vault, CTA first names the server, explains what it sends, and waits for your consent. It then sends your user name and app password for that server and the encrypted vault file over HTTPS, only to this server. Your local CTA password and the shared vault password never leave your device. You can disconnect at any time. The developer receives no data.

Nobody can reset the shared vault password. Keep it in a safe place.
```

```text
CTA funktioniert offline, ohne Telemetrie, Analysedienste oder Tracking. Deine geheimen TOTP-Schlüssel sind verschlüsselt auf deinem Gerät gespeichert. Ohne gemeinsamen Tresor sendet CTA keine Netzwerkanfragen.

Wenn du einen gemeinsamen Tresor einrichtest, nennt CTA zuerst den Server, erklärt, welche Daten gesendet werden, und wartet auf deine Zustimmung. Danach sendet CTA deinen Benutzernamen und das App-Passwort für diesen Server sowie die verschlüsselte Tresordatei über HTTPS, und zwar nur an diesen Server. Dein lokales CTA-Passwort und das Passwort des gemeinsamen Tresors verlassen dein Gerät nicht. Du kannst die Verbindung jederzeit trennen. Der Entwickler erhält keine Daten.

Das Passwort des gemeinsamen Tresors kann niemand zurücksetzen. Bewahre es sicher auf.
```

## 2. Privacy forms

Everything in this section is `manual_review`: the owner compares it with the dashboard's own labels before saving.

| Field | 1.3.0 | New |
|---|---|---|
| Single purpose | Generate time-based one-time passwords … | add: "… An optional shared vault keeps these accounts in sync between the user's own devices." |
| Host permissions | none | `https://*/*`, optional only. Text below |
| Remote code | no | no |
| Data usage | no data collected | tick "Authentication information": user name, app password and the encrypted vault file go to the server the user chose. The developer receives nothing, but the form also covers sending data to others |
| Certifications | not sold, no unrelated use, no creditworthiness | unchanged |
| Privacy policy | `docs/PRIVACY.md` on `main` | same address, new text |

Justification for the host permission:

```text
Optional, never requested at installation. The user can set up a shared vault on their own Nextcloud or WebDAV server. Its address is not known in advance, so the manifest lists https://*/* as optional. At setup CTA requests only the one server the user entered, after its own consent dialog. "Disconnect" gives the access back. CTA reads and writes one encrypted file there and never accesses web pages through this permission.
```

## 3. Note for reviewers

Replaces the paragraph "Network" in [REVIEWER-NOTE-1.3.txt](REVIEWER-NOTE-1.3.txt). The source links must name the release commit.

```text
Network: no requests unless the user sets up the optional shared vault (Settings, Vault). It reads and writes one encrypted file on a Nextcloud or WebDAV server the user enters. Before the first request, CTA shows its own dialog with the server name and the data sent, then calls permissions.request() for this one server. Cancelling either sends nothing. If access is withdrawn in the browser, sync pauses until the user chooses "Allow server access again".

To see the dialog without a server: Settings, Vault, "Connect to an existing shared vault", enter any https address, user name and passwords, submit. Choose "Cancel".
```

The short Chrome note has little room. Replace "This build makes no network requests." with "No network requests unless the optional shared vault is set up (Settings, Vault)."

## 4. Open before a submission

- Owner's approval of the texts above and of [PRIVACY.md](../PRIVACY.md) / [PRIVACY.de.md](../PRIVACY.de.md); then six translations.
- **The privacy policy on `main` is the page both live listings link to.** Merging this branch publishes the new text at once. It is written to
  be true for 1.3.0 and for later versions.
- Decide whether reviewers get a test account on a WebDAV server. Without one they can check the dialog but not a sync.
- Screenshots: the Vault tab in Chrome or Edge, with a made-up server name.
- AMO: the description, its privacy policy field and the release notes say that only Firefox has the shared vault. They need the same change.
