# AMO copy: draft for the version with the shared vault in Chrome and Edge (#193)

Status: **approved by the owner on 2027-01-02 at `c5cbfeb` (all eight languages); not submitted.** Assembled: [AMO-LISTING-NEXT.md](AMO-LISTING-NEXT.md). The public 1.3.0 texts ([en, de](AMO-LISTING-1.3.0.md),
[six translations](AMO-LISTING-1.3.0-TRANSLATIONS.md)) stay as they are until that version is released. Its number is open. The
translations are not reviewed by native speakers.

- **Summary, screenshots and captions:** no change.
- **Description:** only the paragraph under the heading for the shared vault changes. It now names the condition for automatic sync, and the sentence that CTA for
  Chrome and Edge does not have the feature is gone.
- **Release notes:** new, for that version only.
- **Privacy policy field:** the full text of [PRIVACY.md](PRIVACY.md) (en-US) and [PRIVACY.de.md](PRIVACY.de.md) (de).

## English (en-US)

**Description, paragraph on the shared vault**

```text
Use the same accounts on several devices: in Firefox on desktop and Android, and in CTA for Chrome and Edge. CTA stores one encrypted file on a Nextcloud or WebDAV server you choose. Changes sync automatically while the vault is unlocked with the local CTA password, and your codes keep working offline. If the same account was changed differently on two devices, or deleted on one and changed on another, the second version is kept until you decide. The shared vault has a password of its own; every device keeps its local CTA password.
```

**Release notes**

```text
- New: the shared vault is now also available in CTA for Chrome and Edge. Devices with different browsers can use the same vault.
- New: before a shared vault is set up, CTA names the server and explains what it sends. It starts only after you agree. Firefox's own prompt still follows.
- Changed: if you withdraw the access to your server in Firefox, sync stays paused until you allow it again under Settings → Vault or in Firefox's settings. Codes keep working, and changes wait on the device.
- Existing connections keep working after the update without a new prompt.
```

## Deutsch (de)

**Description, paragraph on the shared vault**

```text
Nutze dieselben Konten auf mehreren Geräten: in Firefox am Computer und unter Android sowie in CTA für Chrome und Edge. CTA speichert dafür eine verschlüsselte Datei auf einem Nextcloud- oder WebDAV-Server deiner Wahl. Änderungen werden automatisch abgeglichen, solange der Tresor mit dem lokalen CTA-Passwort entsperrt ist, und deine Codes funktionieren auch offline. Wurde dasselbe Konto auf zwei Geräten unterschiedlich geändert oder auf einem gelöscht und auf dem anderen geändert, bleibt die zweite Version erhalten, bis du entscheidest. Der gemeinsame Tresor hat ein eigenes Passwort; jedes Gerät behält sein lokales CTA-Passwort.
```

**Release notes**

```text
- Neu: Den gemeinsamen Tresor gibt es jetzt auch in CTA für Chrome und Edge. Geräte mit verschiedenen Browsern können denselben Tresor nutzen.
- Neu: Vor der Einrichtung eines gemeinsamen Tresors nennt CTA den Server und erklärt, welche Daten gesendet werden. Erst nach deiner Zustimmung geht es los. Die Abfrage von Firefox folgt weiterhin.
- Geändert: Entziehst du in Firefox den Zugriff auf deinen Server, bleibt der Abgleich angehalten, bis du ihn unter Einstellungen → Tresor oder in den Firefox-Einstellungen wieder erlaubst. Codes funktionieren weiter, und Änderungen warten auf dem Gerät.
- Bestehende Verbindungen funktionieren nach dem Update ohne neue Abfrage weiter.
```

## Français (fr)

**Description, paragraph on the shared vault**

```text
Utilisez les mêmes comptes sur plusieurs appareils : dans Firefox sur ordinateur et sur Android, ainsi que dans CTA pour Chrome et Edge. Pour cela, CTA enregistre un fichier chiffré sur le serveur Nextcloud ou WebDAV de votre choix. Les modifications se synchronisent automatiquement tant que le coffre est déverrouillé avec le mot de passe local de CTA, et vos codes continuent de fonctionner hors ligne. Si un même compte a été modifié différemment sur deux appareils, ou supprimé sur l’un et modifié sur l’autre, la seconde version est conservée jusqu’à votre décision. Le coffre partagé a son propre mot de passe ; chaque appareil garde son mot de passe local de CTA.
```

**Release notes**

```text
- Nouveau : le coffre partagé est désormais aussi disponible dans CTA pour Chrome et Edge. Des appareils équipés de navigateurs différents peuvent utiliser le même coffre.
- Nouveau : avant la configuration d’un coffre partagé, CTA indique le serveur et explique quelles données sont envoyées. Rien ne commence sans votre accord. La demande de Firefox s’affiche toujours ensuite.
- Modifié : si vous retirez l’accès à votre serveur dans Firefox, la synchronisation reste suspendue jusqu’à ce que vous l’autorisiez de nouveau dans Paramètres → Coffre ou dans les paramètres de Firefox. Les codes continuent de fonctionner et les modifications restent en attente sur l’appareil.
- Les connexions existantes continuent de fonctionner après la mise à jour, sans nouvelle demande.
```

## Español (es-ES)

**Description, paragraph on the shared vault**

```text
Usa las mismas cuentas en varios dispositivos: en Firefox en el ordenador y en Android, y en CTA para Chrome y Edge. Para ello, CTA guarda un archivo cifrado en el servidor Nextcloud o WebDAV que elijas. Los cambios se sincronizan automáticamente mientras la bóveda esté desbloqueada con la contraseña local de CTA, y tus códigos siguen funcionando sin conexión. Si la misma cuenta se modificó de forma distinta en dos dispositivos, o se eliminó en uno y se modificó en el otro, la segunda versión se conserva hasta que decidas. La bóveda compartida tiene su propia contraseña; cada dispositivo mantiene su contraseña local de CTA.
```

**Release notes**

```text
- Nuevo: la bóveda compartida ya está disponible también en CTA para Chrome y Edge. Los dispositivos con navegadores distintos pueden usar la misma bóveda.
- Nuevo: antes de configurar una bóveda compartida, CTA indica el servidor y explica qué datos envía. Solo empieza cuando das tu consentimiento. Después sigue apareciendo la solicitud de Firefox.
- Cambio: si retiras en Firefox el acceso a tu servidor, la sincronización queda en pausa hasta que lo permitas de nuevo en Ajustes → Bóveda o en los ajustes de Firefox. Los códigos siguen funcionando y los cambios esperan en el dispositivo.
- Las conexiones existentes siguen funcionando tras la actualización sin una nueva solicitud.
```

## Italiano (it)

**Description, paragraph on the shared vault**

```text
Usa gli stessi account su più dispositivi: in Firefox su computer e Android e in CTA per Chrome ed Edge. CTA salva un file crittografato su un server Nextcloud o WebDAV a tua scelta. Le modifiche si sincronizzano automaticamente finché la cassaforte è sbloccata con la password locale di CTA e i codici continuano a funzionare offline. Se lo stesso account è stato modificato in modo diverso su due dispositivi, oppure eliminato su uno e modificato sull’altro, la seconda versione viene conservata finché non decidi. La cassaforte condivisa ha una propria password; ogni dispositivo mantiene la sua password locale di CTA.
```

**Release notes**

```text
- Novità: la cassaforte condivisa è ora disponibile anche in CTA per Chrome ed Edge. Dispositivi con browser diversi possono usare la stessa cassaforte.
- Novità: prima di configurare una cassaforte condivisa, CTA indica il server e spiega quali dati invia. Inizia solo dopo il tuo consenso. La richiesta di Firefox compare comunque in seguito.
- Modifica: se revochi in Firefox l’accesso al tuo server, la sincronizzazione resta sospesa finché non lo consenti di nuovo in Impostazioni → Cassaforte o nelle impostazioni di Firefox. I codici continuano a funzionare e le modifiche restano in attesa sul dispositivo.
- I collegamenti esistenti continuano a funzionare dopo l’aggiornamento senza una nuova richiesta.
```

## Nederlands (nl)

**Description, paragraph on the shared vault**

```text
Gebruik dezelfde accounts op meerdere apparaten: in Firefox op de computer en op Android, en in CTA voor Chrome en Edge. CTA bewaart daarvoor één versleuteld bestand op een Nextcloud- of WebDAV-server naar keuze. Wijzigingen worden automatisch gesynchroniseerd zolang de kluis met het lokale CTA-wachtwoord is ontgrendeld, en je codes blijven offline werken. Is hetzelfde account op twee apparaten verschillend gewijzigd, of op het ene verwijderd en op het andere gewijzigd, dan blijft de tweede versie bewaard tot je een keuze maakt. De gedeelde kluis heeft een eigen wachtwoord; elk apparaat behoudt zijn lokale CTA-wachtwoord.
```

**Release notes**

```text
- Nieuw: de gedeelde kluis is nu ook beschikbaar in CTA voor Chrome en Edge. Apparaten met verschillende browsers kunnen dezelfde kluis gebruiken.
- Nieuw: voordat een gedeelde kluis wordt ingesteld, noemt CTA de server en legt het uit welke gegevens worden verzonden. Het begint pas nadat je toestemming geeft. De vraag van Firefox volgt nog steeds.
- Gewijzigd: trek je in Firefox de toegang tot je server in, dan blijft de synchronisatie gepauzeerd tot je die weer toestaat via Instellingen → Kluis of in de instellingen van Firefox. Codes blijven werken en wijzigingen wachten op het apparaat.
- Bestaande verbindingen blijven na de update werken zonder nieuwe vraag.
```

## Polski (pl)

**Description, paragraph on the shared vault**

```text
Używaj tych samych kont na kilku urządzeniach: w Firefoksie na komputerze i na Androidzie oraz w CTA dla Chrome i Edge. CTA zapisuje w tym celu jeden zaszyfrowany plik na wybranym przez Ciebie serwerze Nextcloud lub WebDAV. Zmiany synchronizują się automatycznie, dopóki sejf jest odblokowany lokalnym hasłem CTA, a kody działają także offline. Jeśli to samo konto zostało różnie zmienione na dwóch urządzeniach albo usunięte na jednym i zmienione na drugim, druga wersja zostaje zachowana do czasu Twojej decyzji. Wspólny sejf ma własne hasło, a każde urządzenie zachowuje swoje lokalne hasło CTA.
```

**Release notes**

```text
- Nowość: wspólny sejf jest teraz dostępny także w CTA dla Chrome i Edge. Urządzenia z różnymi przeglądarkami mogą korzystać z tego samego sejfu.
- Nowość: przed skonfigurowaniem wspólnego sejfu CTA podaje serwer i wyjaśnia, jakie dane wysyła. Zaczyna dopiero po Twojej zgodzie. Pytanie Firefoksa nadal pojawia się później.
- Zmiana: jeśli cofniesz w Firefoksie dostęp do swojego serwera, synchronizacja pozostaje wstrzymana, dopóki nie zezwolisz na niego ponownie w Ustawienia → Sejf lub w ustawieniach Firefoksa. Kody nadal działają, a zmiany czekają na urządzeniu.
- Istniejące połączenia działają po aktualizacji bez nowego pytania.
```

## Português do Brasil (pt-BR)

**Description, paragraph on the shared vault**

```text
Use as mesmas contas em vários dispositivos: no Firefox no computador e no Android e no CTA para Chrome e Edge. Para isso, o CTA salva um arquivo criptografado em um servidor Nextcloud ou WebDAV à sua escolha. As alterações são sincronizadas automaticamente enquanto o cofre estiver desbloqueado com a senha local do CTA, e seus códigos continuam funcionando offline. Se a mesma conta foi alterada de formas diferentes em dois dispositivos, ou excluída em um e alterada no outro, a segunda versão é mantida até você decidir. O cofre compartilhado tem uma senha própria; cada dispositivo mantém sua senha local do CTA.
```

**Release notes**

```text
- Novo: o cofre compartilhado agora também está disponível no CTA para Chrome e Edge. Dispositivos com navegadores diferentes podem usar o mesmo cofre.
- Novo: antes de configurar um cofre compartilhado, o CTA informa o servidor e explica quais dados envia. Ele só começa depois do seu consentimento. A solicitação do Firefox continua aparecendo em seguida.
- Alterado: se você retirar no Firefox o acesso ao seu servidor, a sincronização fica pausada até você permiti-lo de novo em Configurações → Cofre ou nas configurações do Firefox. Os códigos continuam funcionando, e as alterações aguardam no dispositivo.
- As conexões existentes continuam funcionando após a atualização, sem nova solicitação.
```

## Reviewer notes

Base: the notes of 1.3.0. Replace the paragraph "Why the optional host permission" with:

```text
Why the optional host permission https://*/*: the server is chosen by the user, so its address is not
known in advance. CTA first shows its own dialog with the server name and the data sent. Only the
click on "Agree and continue" requests https://<that host>/* together with the data permission
authenticationInfo. Cancelling this dialog or refusing Firefox's prompt sends nothing. When the user
joins an existing vault, a merge preview follows; by then CTA has contacted the server for the
connection test. Cancelling the preview merges no accounts and leaves the shared file unchanged. If
the setup fails or is cancelled, permissions newly granted for it are removed; "Disconnect" removes
them too. If the access is withdrawn in Firefox, sync pauses until the user allows it again.
```
