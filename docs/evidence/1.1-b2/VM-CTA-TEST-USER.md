# 1.1-B2 – Eigener Test-Benutzer `cta-test` auf der Windows-Test-VM (zum Prüfen und Ausführen)

Für Ralf. **Vorschlag, nicht ausgeführt.** Du prüfst die Befehle und führst sie selbst in einer
PowerShell **als Administrator** auf der VM aus. Ich ändere nichts an SSH oder an der VM.

Ziel:
- ein eigener, **nicht administrativer** Windows-Benutzer `cta-test`;
- SSH nur mit öffentlichem Schlüssel;
- ein eigener CTA-Arbeitsbereich;
- **kein Zugriff** auf die Dateien und Zugangsdaten des Forgejo-Runners;
- keine Änderung am Runner-Dienst oder an `sshd_config`.

In diesem Dokument stehen keine Passwörter, keine privaten Schlüssel und keine Rechneradressen.
Den öffentlichen Schlüssel bekommst du im Bericht, nicht im Repository.

## 0. Platz und Ausgangslage prüfen

```powershell
Get-PSDrive C | Select-Object @{n='FreiGB';e={[math]::Round($_.Free/1GB,1)}}
(Get-LocalGroupMember Administrators).Name
Get-CimInstance Win32_Service -Filter "Name like '%orgejo%'" | Select-Object Name, StartName, PathName
```

Aus der letzten Zeile den Ordner des Runners notieren, also den Ordner der `.exe` aus
`PathName`. Er wird in Schritt 5 gebraucht.

## 1. Benutzer anlegen (ohne Adminrechte)

```powershell
$pw = Read-Host "Neues Passwort für cta-test (wird nirgends gespeichert)" -AsSecureString
New-LocalUser -Name 'cta-test' -Password $pw -FullName 'CTA Test' -Description 'CTA browser tests, no admin' -AccountNeverExpires
Add-LocalGroupMember -Group 'Users' -Member 'cta-test' -ErrorAction SilentlyContinue
(Get-LocalGroupMember Administrators).Name -contains "$env:COMPUTERNAME\cta-test"   # muss False sein
```

Hinweis: Auf einem deutschen Windows heißen die Gruppen eventuell „Benutzer“ und
„Administratoren“. Dann `'Users'` und `Administrators` entsprechend ersetzen. Mit
`Get-LocalGroup` siehst du die Namen.

## 2. Profil einmal anlegen lassen

Der SSH-Schlüssel gehört in das Profil des Benutzers. Windows legt das Profil erst bei der
ersten Anmeldung an:

```powershell
$cred = New-Object System.Management.Automation.PSCredential('cta-test', $pw)
Start-Process -FilePath cmd.exe -ArgumentList '/c', 'exit' -Credential $cred -LoadUserProfile -Wait -WorkingDirectory 'C:\'
Test-Path 'C:\Users\cta-test'   # muss True sein
```

## 3. Öffentlichen Schlüssel eintragen (nur für `cta-test`)

`<ÖFFENTLICHER SCHLÜSSEL>` durch die Zeile `ssh-ed25519 AAAA…` aus dem Bericht ersetzen:

```powershell
$ssh = 'C:\Users\cta-test\.ssh'
New-Item -ItemType Directory -Force -Path $ssh | Out-Null
Set-Content -Path "$ssh\authorized_keys" -Value '<ÖFFENTLICHER SCHLÜSSEL>' -Encoding ascii
icacls $ssh /inheritance:r /grant 'cta-test:(OI)(CI)F' 'SYSTEM:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F'
icacls "$ssh\authorized_keys" /inheritance:r /grant 'cta-test:F' 'SYSTEM:F' '*S-1-5-32-544:F'
```

- `*S-1-5-32-544` ist die Administratoren-Gruppe, unabhängig von der Sprache.
- Für Nicht-Admins liest OpenSSH unter Windows `C:\Users\<Name>\.ssh\authorized_keys`. Die
  Admin-Datei `C:\ProgramData\ssh\administrators_authorized_keys` bleibt unberührt.
- Dein Konto `shotte` bekommt keinen zusätzlichen Schlüssel.

## 4. Eigener Arbeitsbereich

```powershell
New-Item -ItemType Directory -Force -Path 'C:\CTA\workspace', 'C:\CTA\browsers', 'C:\CTA\results' | Out-Null
icacls 'C:\CTA' /inheritance:r /grant '*S-1-5-32-544:(OI)(CI)F' 'SYSTEM:(OI)(CI)F' 'cta-test:(OI)(CI)M'
```

## 5. Runner-Dateien für `cta-test` sperren

`$Runner` auf den Ordner aus Schritt 0 setzen. Danach erst ansehen, dann sperren:

```powershell
$Runner = 'C:\PFAD\ZUM\RUNNER'        # anpassen
icacls $Runner                        # ansehen: Haben "Users" oder "Authenticated Users" Leserechte?
icacls $Runner /deny 'cta-test:(OI)(CI)(RX)'
```

Ein ausdrückliches Verbot nur für `cta-test` ändert nichts für den Runner, der als LocalSystem
läuft, und nichts für andere Benutzer. Liegen Runner-Daten noch woanders (zum Beispiel unter
`C:\ProgramData\…`), dort ebenso.

## 6. Prüfen

In einer zweiten Konsole, von deinem Rechner aus:

```powershell
ssh cta-test@<VM> whoami                      # zeigt <Rechner>\cta-test, ohne Passwortabfrage
ssh cta-test@<VM> "whoami /groups | findstr /i S-1-5-32-544"   # keine Ausgabe = nicht in Administratoren
ssh cta-test@<VM> "dir C:\PFAD\ZUM\RUNNER"    # muss "Zugriff verweigert" melden
```

Danach kann ich mit diesem Schlüssel als `cta-test` lesend arbeiten: Bestandsaufnahme, Build
in `C:\CTA\workspace`, Ergebnisse abholen.

**Grenze:**
- Die Popup-Tests brauchen einen angemeldeten Desktop. Eine SSH-Sitzung hat keinen.
- GUI-Läufe passieren daher weiter in einer RDP-Sitzung: wie bisher in deiner, oder später als
  `cta-test`. Dafür müsste `cta-test` in die Gruppe „Remotedesktopbenutzer“.
- Windows 11 Pro erlaubt nur eine aktive Sitzung gleichzeitig: Eine Anmeldung als `cta-test`
  trennt deine Sitzung.
- Das ist eine eigene Entscheidung.

**Optional, nur mit Änderung an `sshd_config`:** Passwort-Anmeldung für `cta-test` ganz
abschalten (`Match User cta-test` → `PasswordAuthentication no`, danach `sshd` neu starten). Das
betrifft nicht den Runner, ist aber eine Änderung an der SSH-Konfiguration. Daher nicht Teil
dieses Vorschlags.

## 7. Vivaldi Standalone (genehmigt; nach Platzprüfung)

1. Platz prüfen (Schritt 0): Es sollen mindestens 5 GB frei sein. Vivaldi braucht etwa
   0,5–0,7 GB, ein Testprofil 50–150 MB.
2. Den Installer nur von `https://vivaldi.com/download/` (Windows x64) laden.
3. Signatur prüfen:
   `Get-AuthenticodeSignature .\Vivaldi.*.exe | Select-Object Status, @{n='Signer';e={$_.SignerCertificate.Subject}}`.
   Erwartet: `Valid` und ein Signer mit „Vivaldi Technologies“.
4. Den Installer starten → **Erweitert** → Installationsart **Standalone** → Ordner
   `C:\CTA\browsers\vivaldi`.
   - Keine Adminrechte nötig, kein Update-Dienst.
   - Nicht als Standardbrowser setzen.
5. Test in der RDP-Sitzung, wie in `VM-SMOKE.md` Teil 2, mit
   `$Vivaldi = 'C:\CTA\browsers\vivaldi\Application\vivaldi.exe'`.
6. Entfernen: Vivaldi schließen, dann den Ordner nach Pfadprüfung löschen:
   `if ((Test-Path 'C:\CTA\browsers\vivaldi')) { Remove-Item -LiteralPath 'C:\CTA\browsers\vivaldi' -Recurse -Force }`.

## Rückbau von `cta-test` (falls gewünscht)

Reihenfolge beachten: Das Verbot muss vor dem Löschen des Benutzers entfernt werden, solange der
Name noch auflösbar ist. `cta-test` darf dabei nicht angemeldet sein.

```powershell
icacls $Runner /remove:d 'cta-test'      # das Verbot wieder entfernen
Get-CimInstance Win32_UserProfile | Where-Object LocalPath -eq 'C:\Users\cta-test' | Remove-CimInstance
Remove-LocalUser -Name 'cta-test'
if (Test-Path 'C:\CTA') { Remove-Item -LiteralPath 'C:\CTA' -Recurse -Force }
```
