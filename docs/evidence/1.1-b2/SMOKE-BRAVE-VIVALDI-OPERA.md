# 1.1-B2 – Kurztest von Hand in Brave, Vivaldi und Opera

Für Ralf, etwa 10 Minuten pro Browser. **Kompatibilitätstest, keine offizielle Unterstützung.**
Für 1.1 werden offiziell nur Chrome und Edge unterstützt. Entwicklungsstand, keine
Veröffentlichung. Nur synthetische Testdaten.

Jeder Browser läuft mit einem eigenen, temporären Profil. Deine normalen Profile bleiben
unberührt.

## Vorbereitung (einmal)

```powershell
$Repo = 'C:\Workspace\compact-totp-authenticator'
$W    = Join-Path $env:TEMP 'cta-b2-smoke'
git -C $Repo fetch origin
git -C $Repo worktree add --detach $W origin/dev/1.1-b2-chromium-integration
cd $W
node scripts/build-targets.mjs chromium
Test-Path "$W\dist\targets\chromium\manifest.json"   # muss True ausgeben
```

## Browser starten (jeweils mit eigenem Wegwerf-Profil)

```powershell
# Opera (bei dir installiert; Pfad ggf. anpassen: Get-ChildItem "$env:LOCALAPPDATA\Programs\Opera" -Filter opera.exe -Recurse)
& "$env:LOCALAPPDATA\Programs\Opera\opera.exe" --user-data-dir="$env:TEMP\cta-opera-test" --no-first-run
# Brave (falls installiert)
& "$env:ProgramFiles\BraveSoftware\Brave-Browser\Application\brave.exe" --user-data-dir="$env:TEMP\cta-brave-test" --no-first-run
# Vivaldi (falls installiert)
& "$env:LOCALAPPDATA\Vivaldi\Application\vivaldi.exe" --user-data-dir="$env:TEMP\cta-vivaldi-test" --no-first-run
```

## Erweiterung laden

| Browser | Seite | Schritte |
|---|---|---|
| Opera | `opera://extensions` | oben rechts **Entwicklermodus** → **Entpackte Erweiterung laden** |
| Brave | `brave://extensions` | **Entwicklermodus** → **Entpackte Erweiterung laden** |
| Vivaldi | `vivaldi://extensions` | **Entwicklermodus** → **Entpackte Erweiterung laden** |

Ordner jeweils: `%TEMP%\cta-b2-smoke\dist\targets\chromium`. Dann das Symbol im
Erweiterungsmenü anheften.

Einrichten: Popup → „Einstellungen öffnen“ → Master-Passwort `Smoke-Test-Master-2026!` →
ein Konto „Test A“ mit dem Schlüssel `JBSWY3DPEHPK3PXP` → **Allgemein → Automatisch sperren
nach:** 1 Minute.

## Prüfungen (pro Browser)

| Nr. | Schritt | Erwartet | Opera | Brave | Vivaldi |
|---|---|---|---|---|---|
| S-1 | Popup öffnen | „Test A“ mit sechsstelligem Code; graues Schild | | | |
| S-2 | Auf die Zeile klicken, in ein Textfeld einfügen (Strg+V) | Der eingefügte Code stimmt | | | |
| S-3 | Popup schließen, 20 s warten, öffnen | ohne Passwort entsperrt | | | |
| S-4 | Schloss im Popup klicken, wieder öffnen, entsperren | erst Passwortfeld, dann Code | | | |
| S-5 | Popup schließen, **70 s** warten, öffnen | Passwortfeld (automatisch gesperrt) | | | |
| S-6 | Erweiterungsseite → **Neu laden**, Popup öffnen, entsperren | Passwortfeld, danach ist das Konto da | | | |
| S-7 | Strg+Umschalt+2 auf einer Seite | Popup öffnet sich (falls nicht: Kürzel-Seite des Browsers ansehen und melden) | | | |

## Aufräumen

Alle Test-Browser schließen. Dann:

```powershell
cd $env:USERPROFILE
foreach ($n in 'cta-opera-test', 'cta-brave-test', 'cta-vivaldi-test') {
  $P = Join-Path $env:TEMP $n
  if ((Split-Path $P -Leaf) -eq $n -and (Test-Path -LiteralPath $P)) { Remove-Item -LiteralPath $P -Recurse -Force }
}
$W = Join-Path $env:TEMP 'cta-b2-smoke'
if ((Test-Path -LiteralPath "$W\.git")) {
  if (Test-Path -LiteralPath "$W\dist") { Remove-Item -LiteralPath "$W\dist" -Recurse -Force }
  git -C 'C:\Workspace\compact-totp-authenticator' worktree remove $W
}
```

Rückmeldung bitte als „Opera: S-1 OK, S-5 Fehler: …“, dazu die Versionsnummer des Browsers.
