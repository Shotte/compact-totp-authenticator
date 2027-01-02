# AMO copy for the next version (eight languages)

Status: **copy approved by the owner on 2027-01-02 at `c5cbfeb`; not submitted.** For the version that introduces the shared vault in Chrome and Edge; its number is open.
Assembled from the public 1.3.0 listing and the approved blocks in [AMO-SYNC-DRAFT.md](AMO-SYNC-DRAFT.md). Summary, images and captions stay as they are on
AMO. The submission sends [amo-metadata-next.json](amo-metadata-next.json) (release notes and reviewer notes); the descriptions and the privacy policy
([en-US](PRIVACY.md), [de](PRIVACY.de.md)) are separate steps. The translations are not reviewed by native speakers.

## English (en-US)

**Summary (unchanged):** Compact 2FA codes for Firefox, also offline. Click or tap to copy, add accounts via QR code, store them encrypted. Optional shared vault through a Nextcloud or WebDAV server you choose.

**Description**

```text
Compact TOTP Authenticator shows your one-time codes (TOTP) in a compact popup. On desktop, you can switch to two columns to see more accounts at once and adjust the height of the popup. Click any code to copy it to your clipboard.

Features

- Encrypted local storage using AES-256-GCM and your local CTA password (PBKDF2-SHA-256, 600,000 iterations).
- Automatic vault locking after a configurable period of inactivity and when the browser restarts.
- Add accounts by scanning a QR code from a screen region or an image, or by pasting an otpauth:// link. QR codes are decoded locally. You can preview entries with their secrets masked, and CTA detects duplicates.
- QR scans reuse an open settings tab when it has no unsaved changes and no operation in progress. Otherwise, a new tab opens and the existing tab stays as it is.
- Highlight matching accounts based on the address of the active browser tab. Processing takes place locally.
- SHA-1, SHA-256 and SHA-512, 6–8 digits, with configurable time periods (RFC 6238).
- Encrypted backup and restoration with a preview.
- Eight interface languages with manual or automatic language selection.
- Search for accounts directly in the popup and pin favorites to the top of the list.
- On desktop, customize the popup under Settings → Appearance. Choose one or two columns, and drag the grip below the footer to adjust the height. Your chosen height is saved. The popup uses one column temporarily if there is not enough room for two.
- Show or hide what you type in every password field.

Shared vault (optional)

Use the same accounts on several devices: in Firefox on desktop and Android, and in CTA for Chrome and Edge. CTA stores one encrypted file on a Nextcloud or WebDAV server you choose. Changes sync automatically while the vault is unlocked with the local CTA password, and your codes keep working offline. If the same account was changed differently on two devices, or deleted on one and changed on another, the second version is kept until you decide. The shared vault has a password of its own; every device keeps its local CTA password.

Privacy and security

CTA uses no telemetry, analytics or tracking. Without a shared vault, CTA works entirely offline and makes no network requests. With one, it connects only to the server you enter. Your TOTP secrets are encrypted in the vault on your device and in the file on the server.

If you forget your local CTA password, you cannot unlock the vault on that device. You can get your accounts back from an encrypted backup if you have the file and its export password, or from the shared vault if you use one and know its password. CTA has no recovery key, and nobody can reset any of these passwords.

Open source under the MIT license. Based on the interface concept of Rayquaza01/authenticator. Compact TOTP Authenticator is an independent project with no affiliation to the original author.

Source code and support:
https://github.com/Shotte/compact-totp-authenticator

Available for Firefox on desktop and Android. The two-column layout and adjustable popup height are available on desktop.
```

**Release notes**

```text
- New: the shared vault is now also available in CTA for Chrome and Edge. Devices with different browsers can use the same vault.
- New: before a shared vault is set up, CTA names the server and explains what it sends. It starts only after you agree. Firefox's own prompt still follows.
- Changed: if you withdraw the access to your server in Firefox, sync stays paused until you allow it again under Settings → Vault or in Firefox's settings. Codes keep working, and changes wait on the device.
- Existing connections keep working after the update without a new prompt.
```

## Deutsch (de)

**Summary (unchanged):** Kompakte 2FA-Codes in Firefox, auch offline. Per Klick oder Tippen kopieren, per QR-Code hinzufügen, verschlüsselt speichern. Auf Wunsch gemeinsamer Tresor über einen Nextcloud- oder WebDAV-Server deiner Wahl.

**Description**

```text
Compact TOTP Authenticator zeigt deine Einmalcodes (TOTP) in einem kompakten Popup an. Am Computer kannst du auf zwei Spalten umstellen, um mehr Konten gleichzeitig zu sehen, und die Höhe des Popups anpassen. Ein Klick auf einen Code kopiert ihn in die Zwischenablage.

Funktionen

- Verschlüsselte lokale Speicherung mit AES-256-GCM und deinem lokalen CTA-Passwort (PBKDF2-SHA-256, 600.000 Iterationen).
- Der Tresor wird nach einer einstellbaren Zeit ohne Aktivität und beim Neustart des Browsers automatisch gesperrt.
- Füge Konten hinzu, indem du einen QR-Code aus einem Bildschirmbereich oder einer Bilddatei scannst oder einen otpauth://-Link einfügst. QR-Codes werden lokal ausgewertet. In der Vorschau sind die geheimen Schlüssel verdeckt, und CTA erkennt doppelte Einträge.
- QR-Scans nutzen einen offenen Einstellungs-Tab erneut, wenn dort weder ungespeicherte Änderungen vorliegen noch ein Vorgang läuft. Andernfalls öffnet sich ein neuer Tab, und der vorhandene Tab bleibt unverändert.
- CTA hebt passende Konten anhand der Adresse des aktiven Browser-Tabs hervor. Die Verarbeitung erfolgt lokal.
- SHA-1, SHA-256 und SHA-512, 6 bis 8 Stellen und einstellbare Zeitintervalle (RFC 6238).
- Verschlüsselte Sicherung und Wiederherstellung mit Vorschau.
- Acht Oberflächensprachen mit manueller oder automatischer Sprachauswahl.
- Suche direkt im Popup nach Konten und hefte Favoriten oben in der Liste an.
- Passe das Popup am Computer unter Einstellungen → Darstellung an. Wähle eine oder zwei Spalten und ziehe am Griff unter der Fußleiste, um die Höhe zu ändern. Die gewählte Höhe wird gespeichert. Reicht der Platz für zwei Spalten nicht aus, zeigt das Popup vorübergehend eine Spalte.
- Jedes Passwortfeld lässt sich beim Eingeben anzeigen oder ausblenden.

Gemeinsamer Tresor (freiwillig)

Nutze dieselben Konten auf mehreren Geräten: in Firefox am Computer und unter Android sowie in CTA für Chrome und Edge. CTA speichert dafür eine verschlüsselte Datei auf einem Nextcloud- oder WebDAV-Server deiner Wahl. Änderungen werden automatisch abgeglichen, solange der Tresor mit dem lokalen CTA-Passwort entsperrt ist, und deine Codes funktionieren auch offline. Wurde dasselbe Konto auf zwei Geräten unterschiedlich geändert oder auf einem gelöscht und auf dem anderen geändert, bleibt die zweite Version erhalten, bis du entscheidest. Der gemeinsame Tresor hat ein eigenes Passwort; jedes Gerät behält sein lokales CTA-Passwort.

Datenschutz und Sicherheit

CTA verwendet keine Telemetrie, Analysedienste oder Tracking. Ohne gemeinsamen Tresor funktioniert CTA vollständig offline und sendet keine Netzwerkanfragen. Mit ihm nimmt CTA nur Verbindung zu dem Server auf, den du einträgst. Im Tresor auf deinem Gerät und in der Datei auf dem Server sind deine geheimen TOTP-Schlüssel verschlüsselt.

Wenn du dein lokales CTA-Passwort vergisst, kannst du den Tresor auf diesem Gerät nicht mehr entsperren. Deine Konten bekommst du aus einer verschlüsselten Sicherung zurück, wenn du die Datei und ihr Export-Passwort hast, oder aus dem gemeinsamen Tresor, wenn du ihn nutzt und sein Passwort kennst. CTA hat keinen Wiederherstellungsschlüssel, und niemand kann eines dieser Passwörter zurücksetzen.

Quelloffen unter der MIT-Lizenz. Die Oberfläche basiert auf dem Konzept von Rayquaza01/authenticator. Compact TOTP Authenticator ist ein eigenständiges Projekt ohne Verbindung zum ursprünglichen Autor.

Quellcode und Support
https://github.com/Shotte/compact-totp-authenticator

Verfügbar für Firefox am Computer und auf Android. Zwei Spalten und eine einstellbare Popup-Höhe gibt es am Computer.
```

**Release notes**

```text
- Neu: Den gemeinsamen Tresor gibt es jetzt auch in CTA für Chrome und Edge. Geräte mit verschiedenen Browsern können denselben Tresor nutzen.
- Neu: Vor der Einrichtung eines gemeinsamen Tresors nennt CTA den Server und erklärt, welche Daten gesendet werden. Erst nach deiner Zustimmung geht es los. Die Abfrage von Firefox folgt weiterhin.
- Geändert: Entziehst du in Firefox den Zugriff auf deinen Server, bleibt der Abgleich angehalten, bis du ihn unter Einstellungen → Tresor oder in den Firefox-Einstellungen wieder erlaubst. Codes funktionieren weiter, und Änderungen warten auf dem Gerät.
- Bestehende Verbindungen funktionieren nach dem Update ohne neue Abfrage weiter.
```

## Français (fr)

**Summary (unchanged):** Codes 2FA compacts pour Firefox, même hors ligne. Copiez d’un clic ou d’un appui, ajoutez des comptes par code QR, stockez-les chiffrés. En option : un coffre partagé via le serveur Nextcloud ou WebDAV de votre choix.

**Description**

```text
Compact TOTP Authenticator affiche vos codes à usage unique (TOTP) dans une fenêtre compacte. Sur ordinateur, vous pouvez passer à deux colonnes pour voir davantage de comptes à la fois et régler la hauteur de la fenêtre. Cliquez sur un code pour le copier dans le presse-papiers.

Fonctionnalités

- Stockage local chiffré avec AES-256-GCM et votre mot de passe local de CTA (PBKDF2-SHA-256, 600 000 itérations).
- Verrouillage automatique du coffre après une durée d’inactivité réglable et au redémarrage du navigateur.
- Ajoutez des comptes en scannant un code QR dans une zone de l’écran ou dans une image, ou en collant un lien otpauth://. Les codes QR sont décodés localement. Un aperçu masque les clés secrètes et CTA détecte les doublons.
- Lors d’un scan de code QR, CTA réutilise un onglet de paramètres déjà ouvert s’il ne contient aucune modification non enregistrée et qu’aucune opération n’est en cours. Sinon, un nouvel onglet s’ouvre et l’onglet existant reste inchangé.
- Mise en évidence des comptes correspondant à l’adresse de l’onglet actif du navigateur. Le traitement s’effectue localement.
- SHA-1, SHA-256 et SHA-512, codes de 6 à 8 chiffres et périodes configurables (RFC 6238).
- Sauvegarde chiffrée et restauration avec aperçu.
- Interface disponible en huit langues, avec sélection manuelle ou automatique.
- Recherchez des comptes directement dans la fenêtre et épinglez vos favoris en haut de la liste.
- Sur ordinateur, personnalisez la fenêtre dans Paramètres → Apparence. Choisissez une ou deux colonnes, puis faites glisser la poignée sous la barre inférieure pour régler la hauteur. La hauteur choisie est enregistrée. Si deux colonnes ne tiennent pas, la fenêtre revient temporairement à une seule colonne.
- Affichez ou masquez votre saisie dans chaque champ de mot de passe.

Coffre partagé (facultatif)

Utilisez les mêmes comptes sur plusieurs appareils : dans Firefox sur ordinateur et sur Android, ainsi que dans CTA pour Chrome et Edge. Pour cela, CTA enregistre un fichier chiffré sur le serveur Nextcloud ou WebDAV de votre choix. Les modifications se synchronisent automatiquement tant que le coffre est déverrouillé avec le mot de passe local de CTA, et vos codes continuent de fonctionner hors ligne. Si un même compte a été modifié différemment sur deux appareils, ou supprimé sur l’un et modifié sur l’autre, la seconde version est conservée jusqu’à votre décision. Le coffre partagé a son propre mot de passe ; chaque appareil garde son mot de passe local de CTA.

Confidentialité et sécurité

CTA n’utilise ni télémétrie, ni analyse d’utilisation, ni traçage. Sans coffre partagé, CTA fonctionne entièrement hors ligne et n’envoie aucune requête réseau. Avec un coffre partagé, il se connecte uniquement au serveur que vous indiquez. Vos clés secrètes TOTP sont chiffrées dans le coffre sur votre appareil et dans le fichier sur le serveur.

Si vous oubliez votre mot de passe local de CTA, vous ne pourrez plus déverrouiller le coffre sur cet appareil. Vous pouvez récupérer vos comptes depuis une sauvegarde chiffrée si vous avez le fichier et son mot de passe d’export, ou depuis le coffre partagé si vous en utilisez un et connaissez son mot de passe. CTA n’a pas de clé de récupération et personne ne peut réinitialiser l’un de ces mots de passe.

Code source ouvert sous licence MIT. L’interface s’inspire du concept de Rayquaza01/authenticator. Compact TOTP Authenticator est un projet indépendant, sans affiliation avec l’auteur d’origine.

Code source et assistance
https://github.com/Shotte/compact-totp-authenticator

Disponible pour Firefox sur ordinateur et Android. L’affichage sur deux colonnes et le réglage de la hauteur sont disponibles sur ordinateur.
```

**Release notes**

```text
- Nouveau : le coffre partagé est désormais aussi disponible dans CTA pour Chrome et Edge. Des appareils équipés de navigateurs différents peuvent utiliser le même coffre.
- Nouveau : avant la configuration d’un coffre partagé, CTA indique le serveur et explique quelles données sont envoyées. Rien ne commence sans votre accord. La demande de Firefox s’affiche toujours ensuite.
- Modifié : si vous retirez l’accès à votre serveur dans Firefox, la synchronisation reste suspendue jusqu’à ce que vous l’autorisiez de nouveau dans Paramètres → Coffre ou dans les paramètres de Firefox. Les codes continuent de fonctionner et les modifications restent en attente sur l’appareil.
- Les connexions existantes continuent de fonctionner après la mise à jour, sans nouvelle demande.
```

## Español (es-ES)

**Summary (unchanged):** Códigos 2FA compactos en Firefox, también sin conexión. Copia con un clic o un toque, añade cuentas por código QR y guárdalas cifradas. Opcional: bóveda compartida en el servidor Nextcloud o WebDAV que elijas.

**Description**

```text
Compact TOTP Authenticator muestra tus códigos de un solo uso (TOTP) en una ventana emergente compacta. En el ordenador puedes cambiar a dos columnas para ver más cuentas a la vez y ajustar la altura de la ventana. Haz clic en un código para copiarlo al portapapeles.

Funciones

- Almacenamiento local cifrado con AES-256-GCM y tu contraseña local de CTA (PBKDF2-SHA-256, 600 000 iteraciones).
- Bloqueo automático de la bóveda tras un periodo de inactividad configurable y cuando se reinicia el navegador.
- Añade cuentas escaneando un código QR de una región de la pantalla o de una imagen, o pegando un enlace otpauth://. Los códigos QR se decodifican en el dispositivo. La vista previa oculta las claves secretas y CTA detecta las entradas duplicadas.
- Al escanear un código QR, CTA reutiliza una pestaña de ajustes abierta si no tiene cambios sin guardar y no hay ninguna operación en curso. De lo contrario, se abre una pestaña nueva y la existente queda tal como está.
- Las cuentas que coinciden con la dirección de la pestaña activa del navegador se resaltan. El procesamiento se realiza en el dispositivo.
- SHA-1, SHA-256 y SHA-512, códigos de 6 a 8 dígitos e intervalos de tiempo configurables (RFC 6238).
- Copia de seguridad cifrada y restauración con vista previa.
- Interfaz en ocho idiomas, con selección manual o automática.
- Busca cuentas directamente en la ventana emergente y fija tus favoritas al principio de la lista.
- En el ordenador, personaliza la ventana emergente en Ajustes → Apariencia. Elige una o dos columnas y arrastra el tirador situado debajo de la barra inferior para ajustar la altura. La altura elegida se guarda. Si no hay espacio para dos columnas, la ventana muestra temporalmente una sola.
- Muestra u oculta lo que escribes en cada campo de contraseña.

Bóveda compartida (opcional)

Usa las mismas cuentas en varios dispositivos: en Firefox en el ordenador y en Android, y en CTA para Chrome y Edge. Para ello, CTA guarda un archivo cifrado en el servidor Nextcloud o WebDAV que elijas. Los cambios se sincronizan automáticamente mientras la bóveda esté desbloqueada con la contraseña local de CTA, y tus códigos siguen funcionando sin conexión. Si la misma cuenta se modificó de forma distinta en dos dispositivos, o se eliminó en uno y se modificó en el otro, la segunda versión se conserva hasta que decidas. La bóveda compartida tiene su propia contraseña; cada dispositivo mantiene su contraseña local de CTA.

Privacidad y seguridad

CTA no utiliza telemetría, análisis de uso ni seguimiento. Sin una bóveda compartida, CTA funciona completamente sin conexión y no realiza solicitudes de red. Con una bóveda compartida, se conecta únicamente al servidor que indiques. Tus claves secretas TOTP están cifradas en la bóveda de tu dispositivo y en el archivo del servidor.

Si olvidas tu contraseña local de CTA, no podrás desbloquear la bóveda en ese dispositivo. Puedes recuperar tus cuentas desde una copia de seguridad cifrada, si tienes el archivo y su contraseña de exportación, o desde la bóveda compartida, si usas una y conoces su contraseña. CTA no tiene clave de recuperación y nadie puede restablecer ninguna de estas contraseñas.

Código abierto bajo la licencia MIT. La interfaz se basa en el concepto de Rayquaza01/authenticator. Compact TOTP Authenticator es un proyecto independiente sin afiliación con el autor original.

Código fuente y soporte
https://github.com/Shotte/compact-totp-authenticator

Disponible para Firefox en ordenador y Android. Las dos columnas y la altura ajustable de la ventana emergente están disponibles en ordenador.
```

**Release notes**

```text
- Nuevo: la bóveda compartida ya está disponible también en CTA para Chrome y Edge. Los dispositivos con navegadores distintos pueden usar la misma bóveda.
- Nuevo: antes de configurar una bóveda compartida, CTA indica el servidor y explica qué datos envía. Solo empieza cuando das tu consentimiento. Después sigue apareciendo la solicitud de Firefox.
- Cambio: si retiras en Firefox el acceso a tu servidor, la sincronización queda en pausa hasta que lo permitas de nuevo en Ajustes → Bóveda o en los ajustes de Firefox. Los códigos siguen funcionando y los cambios esperan en el dispositivo.
- Las conexiones existentes siguen funcionando tras la actualización sin una nueva solicitud.
```

## Italiano (it)

**Summary (unchanged):** Codici 2FA compatti per Firefox, anche offline. Copia con un clic o un tocco, aggiungi account con un codice QR, conservali crittografati. Se vuoi, una cassaforte condivisa tramite un server Nextcloud o WebDAV a tua scelta.

**Description**

```text
Compact TOTP Authenticator mostra i tuoi codici monouso (TOTP) in un popup compatto. Su computer puoi passare a due colonne per vedere più account contemporaneamente e regolare l’altezza del popup. Fai clic su un codice per copiarlo negli appunti.

Funzionalità

- Archiviazione locale crittografata con AES-256-GCM e la tua password locale di CTA (PBKDF2-SHA-256, 600.000 iterazioni).
- Blocco automatico della cassaforte dopo un periodo di inattività configurabile e al riavvio del browser.
- Aggiungi account scansionando un codice QR da un’area dello schermo o da un’immagine, oppure incollando un link otpauth://. I codici QR vengono decodificati localmente. Puoi vedere un’anteprima con le chiavi segrete nascoste e CTA rileva i duplicati.
- Durante la scansione di un codice QR, CTA riutilizza una scheda delle impostazioni già aperta se non contiene modifiche non salvate e non ci sono operazioni in corso. Altrimenti si apre una nuova scheda e quella esistente resta com’è.
- Gli account corrispondenti all’indirizzo della scheda attiva del browser vengono evidenziati. L’elaborazione avviene localmente.
- SHA-1, SHA-256 e SHA-512, codici da 6 a 8 cifre e intervalli di tempo configurabili (RFC 6238).
- Backup crittografato e ripristino con anteprima.
- Interfaccia in otto lingue, con selezione manuale o automatica.
- Cerca gli account direttamente nel popup e fissa i preferiti in cima all’elenco.
- Su computer, personalizza il popup in Impostazioni → Aspetto. Scegli una o due colonne e trascina la maniglia sotto la barra inferiore per regolare l’altezza. L’altezza scelta viene salvata. Se non c’è spazio per due colonne, il popup ne mostra temporaneamente una sola.
- Mostra o nascondi ciò che digiti in ogni campo password.

Cassaforte condivisa (facoltativa)

Usa gli stessi account su più dispositivi: in Firefox su computer e Android e in CTA per Chrome ed Edge. CTA salva un file crittografato su un server Nextcloud o WebDAV a tua scelta. Le modifiche si sincronizzano automaticamente finché la cassaforte è sbloccata con la password locale di CTA e i codici continuano a funzionare offline. Se lo stesso account è stato modificato in modo diverso su due dispositivi, oppure eliminato su uno e modificato sull’altro, la seconda versione viene conservata finché non decidi. La cassaforte condivisa ha una propria password; ogni dispositivo mantiene la sua password locale di CTA.

Privacy e sicurezza

CTA non usa telemetria, analisi o tracciamento. Senza una cassaforte condivisa, CTA funziona completamente offline e non invia richieste di rete. Con una cassaforte condivisa, si collega solo al server che indichi. Le tue chiavi segrete TOTP sono crittografate nella cassaforte sul dispositivo e nel file sul server.

Se dimentichi la password locale di CTA, non potrai più sbloccare la cassaforte su quel dispositivo. Puoi recuperare gli account da un backup crittografato, se hai il file e la relativa password di esportazione, oppure dalla cassaforte condivisa, se ne usi una e ne conosci la password. CTA non ha una chiave di recupero e nessuno può reimpostare queste password.

Codice sorgente aperto con licenza MIT. L’interfaccia si ispira al progetto Rayquaza01/authenticator. Compact TOTP Authenticator è un progetto indipendente, senza affiliazione con l’autore originale.

Codice sorgente e assistenza
https://github.com/Shotte/compact-totp-authenticator

Disponibile per Firefox su computer e Android. Il layout a due colonne e l’altezza regolabile del popup sono disponibili su computer.
```

**Release notes**

```text
- Novità: la cassaforte condivisa è ora disponibile anche in CTA per Chrome ed Edge. Dispositivi con browser diversi possono usare la stessa cassaforte.
- Novità: prima di configurare una cassaforte condivisa, CTA indica il server e spiega quali dati invia. Inizia solo dopo il tuo consenso. La richiesta di Firefox compare comunque in seguito.
- Modifica: se revochi in Firefox l’accesso al tuo server, la sincronizzazione resta sospesa finché non lo consenti di nuovo in Impostazioni → Cassaforte o nelle impostazioni di Firefox. I codici continuano a funzionare e le modifiche restano in attesa sul dispositivo.
- I collegamenti esistenti continuano a funzionare dopo l’aggiornamento senza una nuova richiesta.
```

## Nederlands (nl)

**Summary (unchanged):** Compacte 2FA-codes voor Firefox, ook offline. Kopieer met een klik of tik, voeg accounts toe via QR-code en bewaar ze versleuteld. Optioneel: een gedeelde kluis via een Nextcloud- of WebDAV-server naar keuze.

**Description**

```text
Compact TOTP Authenticator toont je eenmalige codes (TOTP) in een compacte pop-up. Op de computer kun je overschakelen naar twee kolommen om meer accounts tegelijk te zien en de hoogte van de pop-up aanpassen. Klik op een code om deze naar het klembord te kopiëren.

Functies

- Versleutelde lokale opslag met AES-256-GCM en je lokale CTA-wachtwoord (PBKDF2-SHA-256, 600.000 iteraties).
- De kluis wordt automatisch vergrendeld na een instelbare periode van inactiviteit en wanneer de browser opnieuw wordt gestart.
- Voeg accounts toe door een QR-code uit een schermgebied of afbeelding te scannen, of door een otpauth://-link te plakken. QR-codes worden lokaal gedecodeerd. In het voorbeeld zijn geheime sleutels afgeschermd en CTA herkent dubbele vermeldingen.
- Bij het scannen van een QR-code gebruikt CTA een geopend tabblad met instellingen opnieuw als er geen niet-opgeslagen wijzigingen zijn en er geen bewerking bezig is. Anders wordt een nieuw tabblad geopend en blijft het bestaande tabblad ongewijzigd.
- CTA markeert accounts die overeenkomen met het adres van het actieve browsertabblad. De verwerking gebeurt lokaal.
- SHA-1, SHA-256 en SHA-512, codes van 6 tot 8 cijfers en instelbare tijdsintervallen (RFC 6238).
- Versleutelde back-up en herstel met een voorbeeldweergave.
- Acht interfacetalen met handmatige of automatische taalkeuze.
- Zoek rechtstreeks in de pop-up naar accounts en zet favorieten bovenaan de lijst vast.
- Pas de pop-up op de computer aan via Instellingen → Weergave. Kies één of twee kolommen en sleep de greep onder de onderste balk om de hoogte aan te passen. De gekozen hoogte wordt opgeslagen. Is er niet genoeg ruimte voor twee kolommen, dan toont de pop-up tijdelijk één kolom.
- Toon of verberg wat je typt in elk wachtwoordveld.

Gedeelde kluis (optioneel)

Gebruik dezelfde accounts op meerdere apparaten: in Firefox op de computer en op Android, en in CTA voor Chrome en Edge. CTA bewaart daarvoor één versleuteld bestand op een Nextcloud- of WebDAV-server naar keuze. Wijzigingen worden automatisch gesynchroniseerd zolang de kluis met het lokale CTA-wachtwoord is ontgrendeld, en je codes blijven offline werken. Is hetzelfde account op twee apparaten verschillend gewijzigd, of op het ene verwijderd en op het andere gewijzigd, dan blijft de tweede versie bewaard tot je een keuze maakt. De gedeelde kluis heeft een eigen wachtwoord; elk apparaat behoudt zijn lokale CTA-wachtwoord.

Privacy en beveiliging

CTA gebruikt geen telemetrie, analyse of tracking. Zonder gedeelde kluis werkt CTA volledig offline en verstuurt het geen netwerkverzoeken. Met een gedeelde kluis maakt CTA alleen verbinding met de server die je invoert. Je geheime TOTP-sleutels zijn versleuteld in de kluis op je apparaat en in het bestand op de server.

Als je je lokale CTA-wachtwoord vergeet, kun je de kluis op dat apparaat niet meer ontgrendelen. Je krijgt je accounts terug uit een versleutelde back-up als je het bestand en het bijbehorende exportwachtwoord hebt, of uit de gedeelde kluis als je die gebruikt en het wachtwoord ervan kent. CTA heeft geen herstelsleutel en niemand kan een van deze wachtwoorden opnieuw instellen.

Open source onder de MIT-licentie. De interface is gebaseerd op het ontwerp van Rayquaza01/authenticator. Compact TOTP Authenticator is een onafhankelijk project zonder banden met de oorspronkelijke auteur.

Broncode en ondersteuning
https://github.com/Shotte/compact-totp-authenticator

Beschikbaar voor Firefox op de computer en op Android. Twee kolommen en een instelbare pop-uphoogte zijn beschikbaar op de computer.
```

**Release notes**

```text
- Nieuw: de gedeelde kluis is nu ook beschikbaar in CTA voor Chrome en Edge. Apparaten met verschillende browsers kunnen dezelfde kluis gebruiken.
- Nieuw: voordat een gedeelde kluis wordt ingesteld, noemt CTA de server en legt het uit welke gegevens worden verzonden. Het begint pas nadat je toestemming geeft. De vraag van Firefox volgt nog steeds.
- Gewijzigd: trek je in Firefox de toegang tot je server in, dan blijft de synchronisatie gepauzeerd tot je die weer toestaat via Instellingen → Kluis of in de instellingen van Firefox. Codes blijven werken en wijzigingen wachten op het apparaat.
- Bestaande verbindingen blijven na de update werken zonder nieuwe vraag.
```

## Polski (pl)

**Summary (unchanged):** Kompaktowe kody 2FA w Firefoksie, także offline. Kopiuj kliknięciem lub dotknięciem, dodawaj konta kodem QR, przechowuj je zaszyfrowane. Opcjonalnie wspólny sejf na wybranym serwerze Nextcloud lub WebDAV.

**Description**

```text
Compact TOTP Authenticator wyświetla kody jednorazowe (TOTP) w niewielkim wyskakującym oknie. Na komputerze możesz przełączyć widok na dwie kolumny, aby zobaczyć więcej kont naraz, i dostosować wysokość okna. Kliknij kod, aby skopiować go do schowka.

Funkcje

- Szyfrowane przechowywanie danych lokalnie z użyciem AES-256-GCM i lokalnego hasła CTA (PBKDF2-SHA-256, 600 000 iteracji).
- Automatyczne blokowanie sejfu po ustawionym czasie bezczynności oraz po ponownym uruchomieniu przeglądarki.
- Dodawaj konta, skanując kod QR z obszaru ekranu lub obrazu albo wklejając link otpauth://. Kody QR są odczytywane lokalnie. Podgląd ukrywa klucze tajne, a CTA wykrywa duplikaty.
- Podczas skanowania kodu QR CTA korzysta z otwartej karty ustawień, jeśli nie ma na niej niezapisanych zmian i nie trwa żadna operacja. W przeciwnym razie otwiera nową kartę, a dotychczasowa pozostaje bez zmian.
- CTA wyróżnia konta pasujące do adresu aktywnej karty przeglądarki. Dane są przetwarzane lokalnie.
- SHA-1, SHA-256 i SHA-512, kody od 6 do 8 cyfr oraz konfigurowalne przedziały czasowe (RFC 6238).
- Szyfrowana kopia zapasowa i przywracanie z podglądem.
- Interfejs w ośmiu językach z ręcznym lub automatycznym wyborem języka.
- Wyszukuj konta bezpośrednio w wyskakującym oknie i przypinaj ulubione u góry listy.
- Na komputerze dostosuj wyskakujące okno w menu Ustawienia → Wygląd. Wybierz jedną lub dwie kolumny i przeciągnij uchwyt pod dolnym paskiem, aby zmienić wysokość. Wybrana wysokość jest zapisywana. Jeśli brakuje miejsca na dwie kolumny, okno tymczasowo wyświetla jedną kolumnę.
- W każdym polu hasła możesz pokazać lub ukryć wpisywany tekst.

Wspólny sejf (opcjonalnie)

Używaj tych samych kont na kilku urządzeniach: w Firefoksie na komputerze i na Androidzie oraz w CTA dla Chrome i Edge. CTA zapisuje w tym celu jeden zaszyfrowany plik na wybranym przez Ciebie serwerze Nextcloud lub WebDAV. Zmiany synchronizują się automatycznie, dopóki sejf jest odblokowany lokalnym hasłem CTA, a kody działają także offline. Jeśli to samo konto zostało różnie zmienione na dwóch urządzeniach albo usunięte na jednym i zmienione na drugim, druga wersja zostaje zachowana do czasu Twojej decyzji. Wspólny sejf ma własne hasło, a każde urządzenie zachowuje swoje lokalne hasło CTA.

Prywatność i bezpieczeństwo

CTA nie korzysta z telemetrii, analityki ani śledzenia. Bez wspólnego sejfu CTA działa całkowicie offline i nie wysyła żadnych żądań sieciowych. Ze wspólnym sejfem łączy się tylko z podanym przez Ciebie serwerem. Klucze tajne TOTP są zaszyfrowane w sejfie na urządzeniu i w pliku na serwerze.

Jeśli zapomnisz lokalnego hasła CTA, nie będzie można odblokować sejfu na tym urządzeniu. Konta możesz odzyskać z zaszyfrowanej kopii zapasowej, jeśli masz jej plik i hasło eksportu, albo ze wspólnego sejfu, jeśli go używasz i znasz jego hasło. CTA nie ma klucza odzyskiwania i nikt nie może zresetować żadnego z tych haseł.

Otwarty kod źródłowy na licencji MIT. Interfejs opiera się na koncepcji projektu Rayquaza01/authenticator. Compact TOTP Authenticator to niezależny projekt, niepowiązany z pierwotnym autorem.

Kod źródłowy i pomoc
https://github.com/Shotte/compact-totp-authenticator

Dostępne w Firefoksie na komputerze i na Androidzie. Dwie kolumny i regulacja wysokości okna są dostępne na komputerze.
```

**Release notes**

```text
- Nowość: wspólny sejf jest teraz dostępny także w CTA dla Chrome i Edge. Urządzenia z różnymi przeglądarkami mogą korzystać z tego samego sejfu.
- Nowość: przed skonfigurowaniem wspólnego sejfu CTA podaje serwer i wyjaśnia, jakie dane wysyła. Zaczyna dopiero po Twojej zgodzie. Pytanie Firefoksa nadal pojawia się później.
- Zmiana: jeśli cofniesz w Firefoksie dostęp do swojego serwera, synchronizacja pozostaje wstrzymana, dopóki nie zezwolisz na niego ponownie w Ustawienia → Sejf lub w ustawieniach Firefoksa. Kody nadal działają, a zmiany czekają na urządzeniu.
- Istniejące połączenia działają po aktualizacji bez nowego pytania.
```

## Português do Brasil (pt-BR)

**Summary (unchanged):** Códigos 2FA compactos no Firefox, também offline. Copie com um clique ou toque, adicione contas por código QR e guarde tudo criptografado. Opcional: cofre compartilhado em um servidor Nextcloud ou WebDAV à sua escolha.

**Description**

```text
O Compact TOTP Authenticator mostra seus códigos de uso único (TOTP) em um pop-up compacto. No computador, você pode alternar para duas colunas para ver mais contas de uma vez e ajustar a altura do pop-up. Clique em um código para copiá-lo para a área de transferência.

Recursos

- Armazenamento local criptografado com AES-256-GCM e sua senha local do CTA (PBKDF2-SHA-256, 600.000 iterações).
- Bloqueio automático do cofre após um período configurável de inatividade e quando o navegador é reiniciado.
- Adicione contas lendo um código QR de uma região da tela ou de uma imagem, ou colando um link otpauth://. Os códigos QR são decodificados no dispositivo. A prévia oculta as chaves secretas, e o CTA detecta entradas duplicadas.
- Ao ler um código QR, o CTA reutiliza uma aba de configurações aberta se ela não tiver alterações não salvas e se nenhuma operação estiver em andamento. Caso contrário, uma nova aba é aberta, e a aba existente permanece como está.
- Destaque de contas correspondentes ao endereço da aba ativa do navegador. O processamento ocorre no dispositivo.
- SHA-1, SHA-256 e SHA-512, códigos de 6 a 8 dígitos e intervalos de tempo configuráveis (RFC 6238).
- Backup criptografado e restauração com prévia.
- Interface em oito idiomas, com seleção manual ou automática.
- Busque contas diretamente no pop-up e fixe as favoritas no topo da lista.
- No computador, personalize o pop-up em Configurações → Aparência. Escolha uma ou duas colunas e arraste a alça abaixo da barra inferior para ajustar a altura. A altura escolhida é salva. Se não houver espaço para duas colunas, o pop-up exibe temporariamente apenas uma.
- Mostre ou oculte o que você digita em cada campo de senha.

Cofre compartilhado (opcional)

Use as mesmas contas em vários dispositivos: no Firefox no computador e no Android e no CTA para Chrome e Edge. Para isso, o CTA salva um arquivo criptografado em um servidor Nextcloud ou WebDAV à sua escolha. As alterações são sincronizadas automaticamente enquanto o cofre estiver desbloqueado com a senha local do CTA, e seus códigos continuam funcionando offline. Se a mesma conta foi alterada de formas diferentes em dois dispositivos, ou excluída em um e alterada no outro, a segunda versão é mantida até você decidir. O cofre compartilhado tem uma senha própria; cada dispositivo mantém sua senha local do CTA.

Privacidade e segurança

O CTA não usa telemetria, análise de uso nem rastreamento. Sem um cofre compartilhado, o CTA funciona totalmente offline e não faz solicitações de rede. Com um cofre compartilhado, ele se conecta apenas ao servidor que você informar. Suas chaves secretas TOTP ficam criptografadas no cofre do seu dispositivo e no arquivo do servidor.

Se você esquecer a senha local do CTA, não poderá desbloquear o cofre nesse dispositivo. Você pode recuperar suas contas de um backup criptografado, se tiver o arquivo e a senha de exportação dele, ou do cofre compartilhado, se usar um e souber a senha dele. O CTA não tem chave de recuperação, e ninguém pode redefinir nenhuma dessas senhas.

Código aberto sob a licença MIT. A interface se baseia no conceito do projeto Rayquaza01/authenticator. O Compact TOTP Authenticator é um projeto independente, sem vínculo com o autor original.

Código-fonte e suporte
https://github.com/Shotte/compact-totp-authenticator

Disponível para Firefox no computador e no Android. O layout de duas colunas e a altura ajustável do pop-up estão disponíveis no computador.
```

**Release notes**

```text
- Novo: o cofre compartilhado agora também está disponível no CTA para Chrome e Edge. Dispositivos com navegadores diferentes podem usar o mesmo cofre.
- Novo: antes de configurar um cofre compartilhado, o CTA informa o servidor e explica quais dados envia. Ele só começa depois do seu consentimento. A solicitação do Firefox continua aparecendo em seguida.
- Alterado: se você retirar no Firefox o acesso ao seu servidor, a sincronização fica pausada até você permiti-lo de novo em Configurações → Cofre ou nas configurações do Firefox. Os códigos continuam funcionando, e as alterações aguardam no dispositivo.
- As conexões existentes continuam funcionando após a atualização, sem nova solicitação.
```

## Reviewer notes

```text
No build step and no remote code. CTA's own code is unminified; the submitted files are the
repository's src/ directory at the release commit (public repository, link in the listing).
Third-party file unchanged since 1.1.0: src/vendor/zxing/zxing.min.js (@zxing/library 0.23.0,
Apache-2.0, details in docs/THIRD-PARTY.md). Threat model and cryptography: docs/SECURITY.md
(shared vault: section 18).

Optional shared vault (since 1.3.0): the same entries on several devices through one encrypted file
on a Nextcloud or WebDAV server of the user's choice. New: CTA's own consent dialog before setup.

Network: without a shared vault CTA makes no network requests. The only fetch() is in
background.js and is used by lib/webdav.js. It uses HTTPS only, sends no cookies, follows no
redirects, and contacts only the server the user entered.
What is sent: user name and app password for that server (HTTP Basic), and the file
cta-shared-vault.json, encrypted on the device with AES-256-GCM. No password of the vault is sent.
Nothing is sent to the developer.
Setup also writes a temporary test file next to it, cta-shared-vault.json.test-<16 random hex
digits>. It holds a single digit and no user data. CTA overwrites it to prove that the server
honors If-Match and If-None-Match, then deletes it. If that DELETE fails, the file can stay there.

Why the optional host permission https://*/*: the server is chosen by the user, so its address is not
known in advance. CTA first shows its own dialog with the server name and the data sent. Only the
click on "Agree and continue" requests https://<that host>/* together with the data permission
authenticationInfo. Cancelling this dialog or refusing Firefox's prompt sends nothing. When the user
joins an existing vault, a merge preview follows; by then CTA has contacted the server for the
connection test. Cancelling the preview merges no accounts and leaves the shared file unchanged. If
the setup fails or is cancelled, permissions newly granted for it are removed; "Disconnect" removes
them too. If the access is withdrawn in Firefox, sync pauses until the user allows it again.

Extension ID and required permissions are unchanged.

To test without a server:
1. Install, open the options page and create a local CTA password (12+ characters).
2. Add an account with the synthetic secret JBSWY3DPEHPK3PXP.
3. Open the popup (toolbar button, or Ctrl+Shift+2) and click the code to copy it.

To test the shared vault you need a Nextcloud account with an app password, or a WebDAV folder
that honors If-Match and If-None-Match:
4. Options page -> Vault -> Shared vault: enter server, user name, app password and a new shared
   vault password, agree in CTA's dialog. Firefox then asks for the permissions.
5. In a second profile, connect to the same server with the same shared vault password. A preview
   shows what will be merged.
6. Change an entry in one profile. It appears in the other one while CTA is open and unlocked.
```
