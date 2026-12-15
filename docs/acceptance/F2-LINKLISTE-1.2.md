# Abnahme F2: Export als otpauth-Linkliste (CTA 1.2.0, #105)

Freigabe durch den Owner am 2026-12-14 (PR #118, Entscheidung F2-a). Genau ein zusätzliches
Klartext-Exportformat: ein `otpauth://totp/…`-Link pro Zeile, Datei `cta-otpauth-links-<Datum>.txt`.
Das Format dient dem Umzug in eine andere Authenticator-App und ist **keine vollständige
CTA-Sicherung**. Nicht enthalten sind Favoriten, Reihenfolge und Website.

Nur synthetische Daten verwenden. Kein echter Tresor, keine echten Geheimnisse.

## Testdatei

`test/fixtures/otpauth-links-f2-synthetic.txt` enthält drei synthetische Konten:

| Name in CTA | Algorithmus | Stellen | Periode | Zweck |
|---|---|---|---|---|
| Example (f2-test@example.org) | SHA-1 | 6 | 30 s | Standardfall mit Aussteller und Konto |
| Beispiel Bank (f2-konto) | SHA-256 | 8 | 30 s | abweichende Parameter |
| F2 Test: Sonderzeichen | SHA-1 | 6 | 60 s | Doppelpunkt im Namen (leerer Aussteller im Link) |

## A. CTA selbst (automatisch geprüft)

| Nr. | Prüfung | Nachweis |
|---|---|---|
| A-1 | Export nur mit Bestätigung und frischem Master-Passwort | `test/uri-export.test.mjs`, CI |
| A-2 | Rundweg: CTA liest die Datei wieder ein, Name, Geheimnis und Parameter sind gleich | `test/uri-export.test.mjs`, CI |
| A-3 | Website, Favorit und Reihenfolge stehen nicht in der Datei | `test/uri-export.test.mjs`, CI |
| A-4 | Kein Angebot „Ja, gespeichert“ (zählt nicht als Sicherung) | `test/uri-export.test.mjs`, CI |
| A-5 | Hinweis „keine vollständige CTA-Sicherung“ erscheint bei dieser Auswahl | Sichtprüfung im RC-Durchlauf |

## B. Fremde Apps (manuell, noch nicht geprüft)

Eine App gilt erst als kompatibel, wenn sie hier mit PASS eingetragen ist. Vorher wird keine
Kompatibilität behauptet.

Ablauf je App:
1. Die Testdatei auf das Gerät der App kopieren und in der App importieren (Klartext- bzw.
   „otpauth“-/„Google-Authenticator-URI“-Import, je nach App).
2. Dieselbe Datei in einem Test-Profil von CTA importieren (Allgemein → Import).
3. Für alle drei Konten die Codes in der App und in CTA zur selben Zeit vergleichen. Name und
   Aussteller notieren, wie die App sie anzeigt.
4. Die Konten in der App und die Testdatei danach löschen.

| App, Version, Plattform | Import möglich | Codes gleich (3/3) | Anzeige der Namen | Ergebnis |
|---|---|---|---|---|
| (vom Owner gewählt) | | | | NOT_TESTED |

Bekannte Einschränkung: Ein Name mit Doppelpunkt, der nicht die Form „Aussteller (Konto)“ hat,
wird mit leerem Aussteller geschrieben, damit CTA ihn unverändert zurückliest. Andere Apps
zeigen ihn möglicherweise anders an.
