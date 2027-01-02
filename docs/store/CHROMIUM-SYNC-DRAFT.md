# Chrome Web Store and Edge Add-ons: draft for the version with the shared vault (#193)

Status: **copy approved by the owner on 2027-01-02 at `c5cbfeb` (all eight languages); not submitted.** The data usage category stays open.
Assembled: [STORE-DESCRIPTIONS-NEXT.md](STORE-DESCRIPTIONS-NEXT.md). Nothing here changes a live listing. It applies to the version that introduces
the shared vault in Chrome and Edge. The version number is open.

Base: the public 1.3.0 text, [STORE-DESCRIPTIONS-1.3.md](STORE-DESCRIPTIONS-1.3.md). Only the parts below change. They name no browser, so both
stores can use the same text and the separate Edge file is no longer needed.

## 1. Description

In each language, the first block is a new line at the end of the feature list. The second block replaces the two paragraphs "CTA works
offline …" and "This version does not sync …". The six translations follow the corrected English and German text. They are not reviewed by native speakers.

### en

```text
- Optional shared vault: use the same accounts on several devices through one encrypted file on a Nextcloud or WebDAV server you choose. Changes sync automatically while the vault is unlocked with the local CTA password. If the same account was changed differently on two devices, CTA keeps both versions until you decide.
```

```text
CTA works offline, with no telemetry, analytics or tracking. Your TOTP secrets are stored encrypted on your device. Without a shared vault, CTA makes no network requests.

If you set up a shared vault, CTA first names the server, explains what it sends, and waits for your consent. It then sends your user name and app password for that server and the encrypted vault file over HTTPS, only to this server. Your local CTA password and the shared vault password never leave your device. You can disconnect at any time. The developer receives no data.

Nobody can reset the shared vault password. Keep it in a safe place.
```

### de

```text
- Freiwilliger gemeinsamer Tresor: Nutze dieselben Konten auf mehreren Geräten über eine verschlüsselte Datei auf einem Nextcloud- oder WebDAV-Server deiner Wahl. Änderungen werden automatisch abgeglichen, solange der Tresor mit dem lokalen CTA-Passwort entsperrt ist. Wurde dasselbe Konto auf zwei Geräten unterschiedlich geändert, behält CTA beide Fassungen, bis du entscheidest.
```

```text
CTA funktioniert offline, ohne Telemetrie, Analysedienste oder Tracking. Deine geheimen TOTP-Schlüssel sind verschlüsselt auf deinem Gerät gespeichert. Ohne gemeinsamen Tresor sendet CTA keine Netzwerkanfragen.

Wenn du einen gemeinsamen Tresor einrichtest, nennt CTA zuerst den Server, erklärt, welche Daten gesendet werden, und wartet auf deine Zustimmung. Danach sendet CTA deinen Benutzernamen und das App-Passwort für diesen Server sowie die verschlüsselte Tresordatei über HTTPS, und zwar nur an diesen Server. Dein lokales CTA-Passwort und das Passwort des gemeinsamen Tresors verlassen dein Gerät nicht. Du kannst die Verbindung jederzeit trennen. Der Entwickler erhält keine Daten.

Das Passwort des gemeinsamen Tresors kann niemand zurücksetzen. Bewahre es sicher auf.
```

### fr

```text
- Coffre partagé facultatif : utilisez les mêmes comptes sur plusieurs appareils au moyen d’un fichier chiffré sur le serveur Nextcloud ou WebDAV de votre choix. Les modifications se synchronisent automatiquement tant que le coffre est déverrouillé avec le mot de passe local de CTA. Si un même compte a été modifié différemment sur deux appareils, CTA conserve les deux versions jusqu’à votre décision.
```

```text
CTA fonctionne hors ligne, sans télémétrie, analyse d’utilisation ni traçage. Vos clés secrètes TOTP sont stockées chiffrées sur votre appareil. Sans coffre partagé, CTA n’envoie aucune requête réseau.

Si vous configurez un coffre partagé, CTA indique d’abord le serveur, explique quelles données sont envoyées et attend votre accord. Il envoie ensuite votre nom d’utilisateur et le mot de passe d’application pour ce serveur, ainsi que le fichier de coffre chiffré, via HTTPS et uniquement à ce serveur. Votre mot de passe local de CTA et le mot de passe du coffre partagé ne quittent jamais votre appareil. Vous pouvez vous déconnecter à tout moment. Le développeur ne reçoit aucune donnée.

Personne ne peut réinitialiser le mot de passe du coffre partagé. Conservez-le en lieu sûr.
```

### es

```text
- Bóveda compartida opcional: usa las mismas cuentas en varios dispositivos mediante un archivo cifrado en el servidor Nextcloud o WebDAV que elijas. Los cambios se sincronizan automáticamente mientras la bóveda esté desbloqueada con la contraseña local de CTA. Si la misma cuenta se modificó de forma distinta en dos dispositivos, CTA conserva ambas versiones hasta que decidas.
```

```text
CTA funciona sin conexión, sin telemetría, análisis de uso ni seguimiento. Tus claves secretas TOTP se guardan cifradas en tu dispositivo. Sin una bóveda compartida, CTA no realiza solicitudes de red.

Si configuras una bóveda compartida, CTA primero indica el servidor, explica qué datos envía y espera tu consentimiento. Después envía tu nombre de usuario y la contraseña de aplicación de ese servidor, junto con el archivo de bóveda cifrado, por HTTPS y únicamente a ese servidor. Tu contraseña local de CTA y la contraseña de la bóveda compartida nunca salen de tu dispositivo. Puedes desconectarte en cualquier momento. El desarrollador no recibe ningún dato.

Nadie puede restablecer la contraseña de la bóveda compartida. Guárdala en un lugar seguro.
```

### it

```text
- Cassaforte condivisa facoltativa: usa gli stessi account su più dispositivi tramite un file crittografato su un server Nextcloud o WebDAV a tua scelta. Le modifiche si sincronizzano automaticamente finché la cassaforte è sbloccata con la password locale di CTA. Se lo stesso account è stato modificato in modo diverso su due dispositivi, CTA conserva entrambe le versioni finché non decidi.
```

```text
CTA funziona offline, senza telemetria, analisi o tracciamento. Le tue chiavi segrete TOTP sono conservate crittografate sul tuo dispositivo. Senza una cassaforte condivisa, CTA non invia richieste di rete.

Se configuri una cassaforte condivisa, CTA indica prima il server, spiega quali dati invia e attende il tuo consenso. Poi invia il tuo nome utente e la password dell’app per quel server, insieme al file crittografato della cassaforte, tramite HTTPS e solo a quel server. La password locale di CTA e la password della cassaforte condivisa non lasciano mai il tuo dispositivo. Puoi scollegarti in qualsiasi momento. Lo sviluppatore non riceve alcun dato.

Nessuno può reimpostare la password della cassaforte condivisa. Conservala in un luogo sicuro.
```

### nl

```text
- Optionele gedeelde kluis: gebruik dezelfde accounts op meerdere apparaten via één versleuteld bestand op een Nextcloud- of WebDAV-server naar keuze. Wijzigingen worden automatisch gesynchroniseerd zolang de kluis met het lokale CTA-wachtwoord is ontgrendeld. Is hetzelfde account op twee apparaten verschillend gewijzigd, dan bewaart CTA beide versies tot je een keuze maakt.
```

```text
CTA werkt offline, zonder telemetrie, analyse of tracking. Je geheime TOTP-sleutels worden versleuteld op je apparaat bewaard. Zonder gedeelde kluis verstuurt CTA geen netwerkverzoeken.

Als je een gedeelde kluis instelt, noemt CTA eerst de server, legt het uit welke gegevens worden verzonden en wacht het op je toestemming. Daarna verstuurt CTA je gebruikersnaam en het app-wachtwoord voor die server en het versleutelde kluisbestand via HTTPS, en alleen naar die server. Je lokale CTA-wachtwoord en het wachtwoord van de gedeelde kluis verlaten je apparaat nooit. Je kunt de verbinding op elk moment verbreken. De ontwikkelaar ontvangt geen gegevens.

Niemand kan het wachtwoord van de gedeelde kluis opnieuw instellen. Bewaar het op een veilige plek.
```

### pl

```text
- Opcjonalny wspólny sejf: używaj tych samych kont na kilku urządzeniach dzięki jednemu zaszyfrowanemu plikowi na wybranym serwerze Nextcloud lub WebDAV. Zmiany synchronizują się automatycznie, dopóki sejf jest odblokowany lokalnym hasłem CTA. Jeśli to samo konto zostało różnie zmienione na dwóch urządzeniach, CTA zachowuje obie wersje do czasu Twojej decyzji.
```

```text
CTA działa offline, bez telemetrii, analityki i śledzenia. Klucze tajne TOTP są przechowywane na urządzeniu w postaci zaszyfrowanej. Bez wspólnego sejfu CTA nie wysyła żadnych żądań sieciowych.

Gdy konfigurujesz wspólny sejf, CTA najpierw podaje serwer, wyjaśnia, jakie dane wysyła, i czeka na Twoją zgodę. Następnie wysyła nazwę użytkownika i hasło aplikacji do tego serwera oraz zaszyfrowany plik sejfu przez HTTPS, wyłącznie na ten serwer. Lokalne hasło CTA i hasło wspólnego sejfu nigdy nie opuszczają Twojego urządzenia. W każdej chwili możesz się rozłączyć. Twórca nie otrzymuje żadnych danych.

Nikt nie może zresetować hasła wspólnego sejfu. Przechowuj je w bezpiecznym miejscu.
```

### pt-BR

```text
- Cofre compartilhado opcional: use as mesmas contas em vários dispositivos por meio de um arquivo criptografado em um servidor Nextcloud ou WebDAV à sua escolha. As alterações são sincronizadas automaticamente enquanto o cofre estiver desbloqueado com a senha local do CTA. Se a mesma conta foi alterada de formas diferentes em dois dispositivos, o CTA mantém as duas versões até você decidir.
```

```text
O CTA funciona offline, sem telemetria, análise de uso nem rastreamento. Suas chaves secretas TOTP ficam armazenadas criptografadas no seu dispositivo. Sem um cofre compartilhado, o CTA não faz solicitações de rede.

Se você configurar um cofre compartilhado, o CTA primeiro informa o servidor, explica quais dados envia e aguarda seu consentimento. Depois, envia seu nome de usuário e a senha de aplicativo desse servidor, junto com o arquivo de cofre criptografado, por HTTPS e somente para esse servidor. Sua senha local do CTA e a senha do cofre compartilhado nunca saem do seu dispositivo. Você pode se desconectar a qualquer momento. O desenvolvedor não recebe nenhum dado.

Ninguém pode redefinir a senha do cofre compartilhado. Guarde-a em um lugar seguro.
```

## 2. Privacy forms

Everything in this section is `manual_review`: the owner compares it with the dashboard's own labels before saving.

| Field | 1.3.0 | New |
|---|---|---|
| Single purpose | Generate time-based one-time passwords … | add: "… An optional shared vault keeps these accounts in sync between the user's own devices." |
| Host permissions | none | `https://*/*`, optional only. Text below |
| Remote code | no | no |
| Data usage | no data collected | **open, see below** |
| Certifications | not sold, no unrelated use, no creditworthiness | unchanged |
| Privacy policy | `docs/PRIVACY.md` on `main` | same address, new text |

**Data usage stays open.** No category is chosen until each store's actual fields and definitions have been compared with what CTA sends:

- To the server the user enters, with every request, over HTTPS: user name and app password.
- To the same server: one file with the entries (names, websites, TOTP secrets, settings), encrypted on the device; during setup also a test
  file without user data.
- The server also sees the IP address and the usual browser details. The developer receives nothing.

To check in each dashboard: does "collect" include sending data to a server the user chose, and how does the form treat data the
receiver cannot read? Candidates are "Authentication information" and, for account names and websites inside the encrypted file, others.

Justification for the host permission:

```text
Optional, never requested at installation. The user can set up a shared vault on their own Nextcloud or WebDAV server. Its address is not known in advance, so the manifest lists https://*/* as optional. At setup CTA requests only the one server the user entered, after its own consent dialog. "Disconnect" gives the access back. CTA reads and writes one encrypted file there and never accesses web pages through this permission.
```

## 3. Note for reviewers

Replaces the paragraph "Network" in [REVIEWER-NOTE-1.3.txt](REVIEWER-NOTE-1.3.txt). The source links must name the release commit.

```text
Network: no requests unless the user sets up the optional shared vault (Settings, Vault). It reads and writes one encrypted file on a Nextcloud or WebDAV server the user enters. Before the first request, CTA shows its own dialog with the server name and the data sent, then calls permissions.request() for this one server. Cancelling this dialog or refusing the browser's prompt sends nothing. When the user joins an existing vault, a merge preview follows. By then CTA has contacted the server for the connection test (user name, app password, reading the shared file, a small test file that is deleted again). Cancelling the preview merges no accounts and leaves the shared file unchanged. If access is withdrawn in the browser, sync pauses until the user chooses "Allow server access again" or gives access that includes this server back in the browser's settings.

To see the dialog without a server: Settings, Vault, "Connect to an existing shared vault", enter any https address, user name and passwords, submit. Choose "Cancel".
```

The short Chrome note has little room. Replace "This build makes no network requests." with "No network requests unless the optional shared vault is set up (Settings, Vault)."

## 4. Open before a submission

- The data usage category in each store's privacy form (section 2).
- **The privacy policy on `main` is the page both live listings link to.** Merging this branch publishes the new text at once. It is written to
  be true for 1.3.0 and for later versions.
- Decide whether reviewers get a test account on a WebDAV server. Without one they can check the dialog but not a sync.
- Acceptance of the candidate and image selection: [RELEASE-CHECKLIST-NEXT.md](../RELEASE-CHECKLIST-NEXT.md).
