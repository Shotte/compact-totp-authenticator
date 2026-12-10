# CTA 1.2 – Abnahme Popup: Suche (U1) und Pfeiltasten (U3)

Betrifft PR #103 (Pfeiltasten, #46) und PR #104 (Suche, #60). Ausgeführt aus dem Quellstand von
#104, der #103 enthält. Etwa 20 Minuten. **Nur Wegwerfprofil und Testkonten, nie der echte Tresor.**

## A. Vorbereitung (Firefox Desktop)

```powershell
Set-Location C:\Workspace\compact-totp-authenticator
git fetch origin; git checkout feat/popup-search
New-Item -ItemType Directory -Force "$env:TEMP\cta-u1u3" | Out-Null
& "C:\Program Files\Mozilla Firefox\firefox.exe" -no-remote -profile "$env:TEMP\cta-u1u3" about:debugging#/runtime/this-firefox
```

1. „Temporäres Add-on laden“ → `C:\Workspace\compact-totp-authenticator\src\manifest.json`.
2. Tresor anlegen, Master-Passwort `U1U3-Testpasswort-2026`.
3. Diese fünf Testkonten von Hand anlegen (Einstellungen → 2FA-Einträge):

| Name | Geheimnis |
|---|---|
| GitHub (alice) | `JBSWY3DPEHPK3PXP` |
| Bäckerei Müller | `GEZDGNBVGY3TQOJQ` |
| Crédit Agricole | `MFRGGZDFMZTWQ2LK` |
| Łódź Bank | `KRUGKIDROVUWG2ZA` |
| GitLab (bob) | `NBSWY3DPO5XXE3DE` |

## B. Pfeiltasten (U3, #46)

| Nr. | Schritt | Erwartet |
|---|---|---|
| T-1 | Popup öffnen, **Tab** | Fokusrahmen auf der ersten Zeile |
| T-2 | **Pfeil runter** zweimal, dann **Pfeil hoch** | Fokus wandert eine Zeile weiter bzw. zurück |
| T-3 | **Ende**, dann **Pfeil runter** | letzte Zeile; kein Sprung an den Anfang |
| T-4 | **Pos1**, dann **Pfeil hoch** | erste Zeile; kein Sprung ans Ende |
| T-5 | Mit Pfeiltasten auf eine Zeile, **Enter** | genau dieser Code wird kopiert (grüner Haken) |
| T-6 | **Tab** durch die Zeilen bis in die Fußleiste | wie bisher: jede Zeile, dann Suche, Scan, Sperren, Einstellungen |
| T-7 | Sperren, im Passwortfeld **Pfeiltasten** drücken | der Cursor bewegt sich im Feld wie immer |

## C. Suche (U1, #60)

| Nr. | Schritt | Erwartet |
|---|---|---|
| S-1 | Popup öffnen | kein Suchfeld sichtbar; das Layout ist wie bisher |
| S-2 | Lupe in der Fußleiste klicken, `git` tippen | nur „GitHub (alice)“ und „GitLab (bob)“ |
| S-3 | Feld leeren, `backerei` tippen | „Bäckerei Müller“ (Umlaute egal) |
| S-4 | `CREDIT`, dann `lodz` | „Crédit Agricole“ bzw. „Łódź Bank“ |
| S-5 | `xyz` | Hinweis „Keine passenden Einträge“ |
| S-6 | **Esc** | Suchfeld weg, alle fünf Einträge, Fokus auf der ersten Zeile |
| S-7 | Mit **Tab** auf eine Zeile, Buchstaben `g` tippen | das Suchfeld öffnet sich mit „g“ |
| S-8 | **Pfeil runter**, dann **Pfeil hoch** | Fokus in die Liste und zurück ins Feld |
| S-9 | Suche offen lassen, über einen 30-Sekunden-Wechsel warten | der Filter bleibt, die Codes erneuern sich |
| S-10 | Sperren und wieder entsperren | Suchfeld zu und leer (nichts gespeichert) |

## D. Android (Samsung, maximale Schriftgröße)

Erst nach einem signierten Testbuild; das bereite ich gesondert vor.
- **A-1:** Lupe antippen. Das Suchfeld ist vollständig sichtbar, die Tastatur öffnet sich, die Seite
  zoomt nicht.
- **A-2:** S-2 bis S-5 auf dem Gerät.

## E. Screenreader (optional, NVDA unter Windows)

- **R-1:** Die Liste wird als „2FA-Einträge, Liste“ angesagt, jede Zeile als „Code für … kopieren“.
- **R-2:** Bei einer Suche wird „Passende Einträge: 2“ angesagt.

## F. Aufräumen (nur wenn du es willst)

`Remove-Item -Recurse -Force "$env:TEMP\cta-u1u3"`

Jede Zeile bitte mit OK, Fehler (Bildschirmfoto) oder „nicht getestet“ zurückmelden.
