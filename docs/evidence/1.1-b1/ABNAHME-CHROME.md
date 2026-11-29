# 1.1-B1 – Abnahme von Hand in Chrome (Windows)

**Ergebnis: vom Owner gemeldet, 8/8 PASS (29.11.2026).** Dies ist eine Meldung des
Betreibers, kein automatischer Testlauf. Die Bildschirmfotos und Einzelbeobachtungen liegen
nicht im Repository.

| Punkt | Wert |
|---|---|
| Durchgeführt von | Ralf (Owner), 29.11.2026 |
| System | Windows, Google Chrome 158.0.8127.38 |
| Stand | Entwicklungs-Commit `ba55c62` (PR #53), gebaut mit `node scripts/build-targets.mjs chromium` in einem eigenen Git-Worktree |
| Profil | eigenes, temporäres Chrome-Profil (`--user-data-dir`); normale Chrome-Profile und Firefox unberührt |
| Daten | zwei synthetische TOTP-Konten (`JBSWY3DPEHPK3PXP`, `GEZDGNBVGY3TQOJQ`) |
| Laden | `chrome://extensions` → Entwicklermodus → Entpackte Erweiterung laden (ohne DevTools) |

| Nr. | Prüfung | Ergebnis |
|---|---|---|
| M-1 | Sperren im Popup, Entsperren mit dem Master-Passwort, Codes sichtbar | **PASS** |
| M-2 | Wieder öffnen nach 20 s: ohne Passwort entsperrt | **PASS** |
| M-3 | Wieder öffnen nach 90 s ohne Aktivität: ohne Passwort entsperrt (Sitzung bleibt) | **PASS** |
| M-4 | Manuelles Sperren mit dem Schloss: danach Passwortfeld | **PASS** |
| M-5 | Automatisch sperren nach 1 Minute: nach 70 s Passwortfeld | **PASS** |
| M-6 (C-1) | Neu laden in `chrome://extensions`: danach gesperrt, nach dem Entsperren alle Konten da | **PASS** |
| M-7 | Chrome-Neustart mit demselben Profil: gesperrt, Tresor erhalten | **PASS** |
| M-8 | Strg+Umschalt+2 öffnet das Popup | **PASS** |

Damit ist der Neulade-Weg über `chrome://extensions` (C-1) von Hand belegt. Die Automatisierung
kann ihn nicht zuverlässig prüfen (siehe README, P9).

## Kurzanleitung Neuladen (C-1), ohne DevTools

1. Chrome mit einem Wegwerf-Profil starten:
   `& 'C:\Program Files\Google\Chrome\Application\chrome.exe' --user-data-dir="$env:TEMP\cta-chrome-b1" --no-first-run`
2. `chrome://extensions` → **Entwicklermodus** → **Entpackte Erweiterung laden** →
   `dist\targets\chromium`.
3. Test-Master-Passwort festlegen, ein synthetisches Konto anlegen und im Popup entsperren.
4. `chrome://extensions` → auf der CTA-Karte **Neu laden** (Kreispfeil).
5. Popup öffnen → **erwartet: Passwortfeld**. Nach dem Entsperren ist das Konto da.
6. Aufräumen: Chrome schließen, dann
   `$P = Join-Path $env:TEMP 'cta-chrome-b1'; if (Test-Path -LiteralPath $P) { Remove-Item -LiteralPath $P -Recurse -Force }`.
