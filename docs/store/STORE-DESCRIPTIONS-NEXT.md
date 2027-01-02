# Chrome Web Store and Edge Add-ons descriptions for the next version (eight languages)

Status: **copy approved by the owner on 2027-01-02 at `c5cbfeb`; not submitted.** For the version that introduces the shared vault in Chrome and Edge; its number is open.
Assembled from the public 1.3.0 text ([STORE-DESCRIPTIONS-1.3.md](STORE-DESCRIPTIONS-1.3.md)) and the approved blocks in
[CHROMIUM-SYNC-DRAFT.md](CHROMIUM-SYNC-DRAFT.md); `test/store-release.test.mjs` checks that nothing else changed. Both stores use the same text: it
names no browser. The translations are not reviewed by native speakers.

## en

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
- Optional shared vault: use the same accounts on several devices through one encrypted file on a Nextcloud or WebDAV server you choose. Changes sync automatically while the vault is unlocked with the local CTA password. If the same account was changed differently on two devices, CTA keeps both versions until you decide.

Privacy and security

CTA works offline, with no telemetry, analytics or tracking. Your TOTP secrets are stored encrypted on your device. Without a shared vault, CTA makes no network requests.

If you set up a shared vault, CTA first names the server, explains what it sends, and waits for your consent. It then sends your user name and app password for that server and the encrypted vault file over HTTPS, only to this server. Your local CTA password and the shared vault password never leave your device. You can disconnect at any time. The developer receives no data.

Nobody can reset the shared vault password. Keep it in a safe place.

If you forget your local CTA password, you cannot unlock your existing vault. To recover your accounts from an encrypted backup, you need the backup file and its export password. CTA has no recovery key, and nobody can reset the password.

Open source under the MIT license. Based on the interface concept of Rayquaza01/authenticator. Compact TOTP Authenticator is an independent project with no affiliation to the original author.

Source code and support:
https://github.com/Shotte/compact-totp-authenticator
```

## de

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
- Freiwilliger gemeinsamer Tresor: Nutze dieselben Konten auf mehreren Geräten über eine verschlüsselte Datei auf einem Nextcloud- oder WebDAV-Server deiner Wahl. Änderungen werden automatisch abgeglichen, solange der Tresor mit dem lokalen CTA-Passwort entsperrt ist. Wurde dasselbe Konto auf zwei Geräten unterschiedlich geändert, behält CTA beide Fassungen, bis du entscheidest.

Datenschutz und Sicherheit

CTA funktioniert offline, ohne Telemetrie, Analysedienste oder Tracking. Deine geheimen TOTP-Schlüssel sind verschlüsselt auf deinem Gerät gespeichert. Ohne gemeinsamen Tresor sendet CTA keine Netzwerkanfragen.

Wenn du einen gemeinsamen Tresor einrichtest, nennt CTA zuerst den Server, erklärt, welche Daten gesendet werden, und wartet auf deine Zustimmung. Danach sendet CTA deinen Benutzernamen und das App-Passwort für diesen Server sowie die verschlüsselte Tresordatei über HTTPS, und zwar nur an diesen Server. Dein lokales CTA-Passwort und das Passwort des gemeinsamen Tresors verlassen dein Gerät nicht. Du kannst die Verbindung jederzeit trennen. Der Entwickler erhält keine Daten.

Das Passwort des gemeinsamen Tresors kann niemand zurücksetzen. Bewahre es sicher auf.

Wenn du dein lokales CTA-Passwort vergisst, kannst du deinen bestehenden Tresor nicht mehr entsperren. Um deine Konten aus einer verschlüsselten Sicherung wiederherzustellen, brauchst du die Sicherungsdatei und ihr Export-Passwort. CTA hat keinen Wiederherstellungsschlüssel, und niemand kann das Passwort zurücksetzen.

Quelloffen unter der MIT-Lizenz. Die Oberfläche basiert auf dem Konzept von Rayquaza01/authenticator. Compact TOTP Authenticator ist ein eigenständiges Projekt ohne Verbindung zum ursprünglichen Autor.

Quellcode und Support
https://github.com/Shotte/compact-totp-authenticator
```

## fr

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
- Coffre partagé facultatif : utilisez les mêmes comptes sur plusieurs appareils au moyen d’un fichier chiffré sur le serveur Nextcloud ou WebDAV de votre choix. Les modifications se synchronisent automatiquement tant que le coffre est déverrouillé avec le mot de passe local de CTA. Si un même compte a été modifié différemment sur deux appareils, CTA conserve les deux versions jusqu’à votre décision.

Confidentialité et sécurité

CTA fonctionne hors ligne, sans télémétrie, analyse d’utilisation ni traçage. Vos clés secrètes TOTP sont stockées chiffrées sur votre appareil. Sans coffre partagé, CTA n’envoie aucune requête réseau.

Si vous configurez un coffre partagé, CTA indique d’abord le serveur, explique quelles données sont envoyées et attend votre accord. Il envoie ensuite votre nom d’utilisateur et le mot de passe d’application pour ce serveur, ainsi que le fichier de coffre chiffré, via HTTPS et uniquement à ce serveur. Votre mot de passe local de CTA et le mot de passe du coffre partagé ne quittent jamais votre appareil. Vous pouvez vous déconnecter à tout moment. Le développeur ne reçoit aucune donnée.

Personne ne peut réinitialiser le mot de passe du coffre partagé. Conservez-le en lieu sûr.

Si vous oubliez votre mot de passe local de CTA, vous ne pourrez plus déverrouiller votre coffre actuel. Pour récupérer vos comptes depuis une sauvegarde chiffrée, vous devez disposer du fichier de sauvegarde et de son mot de passe d’export. CTA n’a pas de clé de récupération et personne ne peut réinitialiser le mot de passe.

Code source ouvert sous licence MIT. L’interface s’inspire du concept de Rayquaza01/authenticator. Compact TOTP Authenticator est un projet indépendant, sans affiliation avec l’auteur d’origine.

Code source et assistance
https://github.com/Shotte/compact-totp-authenticator
```

## es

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
- Bóveda compartida opcional: usa las mismas cuentas en varios dispositivos mediante un archivo cifrado en el servidor Nextcloud o WebDAV que elijas. Los cambios se sincronizan automáticamente mientras la bóveda esté desbloqueada con la contraseña local de CTA. Si la misma cuenta se modificó de forma distinta en dos dispositivos, CTA conserva ambas versiones hasta que decidas.

Privacidad y seguridad

CTA funciona sin conexión, sin telemetría, análisis de uso ni seguimiento. Tus claves secretas TOTP se guardan cifradas en tu dispositivo. Sin una bóveda compartida, CTA no realiza solicitudes de red.

Si configuras una bóveda compartida, CTA primero indica el servidor, explica qué datos envía y espera tu consentimiento. Después envía tu nombre de usuario y la contraseña de aplicación de ese servidor, junto con el archivo de bóveda cifrado, por HTTPS y únicamente a ese servidor. Tu contraseña local de CTA y la contraseña de la bóveda compartida nunca salen de tu dispositivo. Puedes desconectarte en cualquier momento. El desarrollador no recibe ningún dato.

Nadie puede restablecer la contraseña de la bóveda compartida. Guárdala en un lugar seguro.

Si olvidas tu contraseña local de CTA, no podrás desbloquear la bóveda existente. Para recuperar tus cuentas desde una copia de seguridad cifrada, necesitas el archivo de la copia y su contraseña de exportación. CTA no tiene clave de recuperación y nadie puede restablecer la contraseña.

Código abierto bajo la licencia MIT. La interfaz se basa en el concepto de Rayquaza01/authenticator. Compact TOTP Authenticator es un proyecto independiente sin afiliación con el autor original.

Código fuente y soporte
https://github.com/Shotte/compact-totp-authenticator
```

## it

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
- Cassaforte condivisa facoltativa: usa gli stessi account su più dispositivi tramite un file crittografato su un server Nextcloud o WebDAV a tua scelta. Le modifiche si sincronizzano automaticamente finché la cassaforte è sbloccata con la password locale di CTA. Se lo stesso account è stato modificato in modo diverso su due dispositivi, CTA conserva entrambe le versioni finché non decidi.

Privacy e sicurezza

CTA funziona offline, senza telemetria, analisi o tracciamento. Le tue chiavi segrete TOTP sono conservate crittografate sul tuo dispositivo. Senza una cassaforte condivisa, CTA non invia richieste di rete.

Se configuri una cassaforte condivisa, CTA indica prima il server, spiega quali dati invia e attende il tuo consenso. Poi invia il tuo nome utente e la password dell’app per quel server, insieme al file crittografato della cassaforte, tramite HTTPS e solo a quel server. La password locale di CTA e la password della cassaforte condivisa non lasciano mai il tuo dispositivo. Puoi scollegarti in qualsiasi momento. Lo sviluppatore non riceve alcun dato.

Nessuno può reimpostare la password della cassaforte condivisa. Conservala in un luogo sicuro.

Se dimentichi la password locale di CTA, non potrai più sbloccare la cassaforte esistente. Per recuperare gli account da un backup crittografato, ti servono il file di backup e la relativa password di esportazione. CTA non ha una chiave di recupero e nessuno può reimpostare la password.

Codice sorgente aperto con licenza MIT. L’interfaccia si ispira al progetto Rayquaza01/authenticator. Compact TOTP Authenticator è un progetto indipendente, senza affiliazione con l’autore originale.

Codice sorgente e assistenza
https://github.com/Shotte/compact-totp-authenticator
```

## nl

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
- Optionele gedeelde kluis: gebruik dezelfde accounts op meerdere apparaten via één versleuteld bestand op een Nextcloud- of WebDAV-server naar keuze. Wijzigingen worden automatisch gesynchroniseerd zolang de kluis met het lokale CTA-wachtwoord is ontgrendeld. Is hetzelfde account op twee apparaten verschillend gewijzigd, dan bewaart CTA beide versies tot je een keuze maakt.

Privacy en beveiliging

CTA werkt offline, zonder telemetrie, analyse of tracking. Je geheime TOTP-sleutels worden versleuteld op je apparaat bewaard. Zonder gedeelde kluis verstuurt CTA geen netwerkverzoeken.

Als je een gedeelde kluis instelt, noemt CTA eerst de server, legt het uit welke gegevens worden verzonden en wacht het op je toestemming. Daarna verstuurt CTA je gebruikersnaam en het app-wachtwoord voor die server en het versleutelde kluisbestand via HTTPS, en alleen naar die server. Je lokale CTA-wachtwoord en het wachtwoord van de gedeelde kluis verlaten je apparaat nooit. Je kunt de verbinding op elk moment verbreken. De ontwikkelaar ontvangt geen gegevens.

Niemand kan het wachtwoord van de gedeelde kluis opnieuw instellen. Bewaar het op een veilige plek.

Als je je lokale CTA-wachtwoord vergeet, kun je je bestaande kluis niet meer ontgrendelen. Om je accounts uit een versleutelde back-up te herstellen, heb je het back-upbestand en het bijbehorende exportwachtwoord nodig. CTA heeft geen herstelsleutel en niemand kan het wachtwoord opnieuw instellen.

Open source onder de MIT-licentie. De interface is gebaseerd op het ontwerp van Rayquaza01/authenticator. Compact TOTP Authenticator is een onafhankelijk project zonder banden met de oorspronkelijke auteur.

Broncode en ondersteuning
https://github.com/Shotte/compact-totp-authenticator
```

## pl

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
- Opcjonalny wspólny sejf: używaj tych samych kont na kilku urządzeniach dzięki jednemu zaszyfrowanemu plikowi na wybranym serwerze Nextcloud lub WebDAV. Zmiany synchronizują się automatycznie, dopóki sejf jest odblokowany lokalnym hasłem CTA. Jeśli to samo konto zostało różnie zmienione na dwóch urządzeniach, CTA zachowuje obie wersje do czasu Twojej decyzji.

Prywatność i bezpieczeństwo

CTA działa offline, bez telemetrii, analityki i śledzenia. Klucze tajne TOTP są przechowywane na urządzeniu w postaci zaszyfrowanej. Bez wspólnego sejfu CTA nie wysyła żadnych żądań sieciowych.

Gdy konfigurujesz wspólny sejf, CTA najpierw podaje serwer, wyjaśnia, jakie dane wysyła, i czeka na Twoją zgodę. Następnie wysyła nazwę użytkownika i hasło aplikacji do tego serwera oraz zaszyfrowany plik sejfu przez HTTPS, wyłącznie na ten serwer. Lokalne hasło CTA i hasło wspólnego sejfu nigdy nie opuszczają Twojego urządzenia. W każdej chwili możesz się rozłączyć. Twórca nie otrzymuje żadnych danych.

Nikt nie może zresetować hasła wspólnego sejfu. Przechowuj je w bezpiecznym miejscu.

Jeśli zapomnisz lokalnego hasła CTA, nie będzie można odblokować dotychczasowego sejfu. Do odzyskania kont z zaszyfrowanej kopii zapasowej potrzebujesz pliku kopii i jej hasła eksportu. CTA nie ma klucza odzyskiwania i nikt nie może zresetować hasła.

Otwarty kod źródłowy na licencji MIT. Interfejs opiera się na koncepcji projektu Rayquaza01/authenticator. Compact TOTP Authenticator to niezależny projekt, niepowiązany z pierwotnym autorem.

Kod źródłowy i pomoc
https://github.com/Shotte/compact-totp-authenticator
```

## pt-BR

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
- Cofre compartilhado opcional: use as mesmas contas em vários dispositivos por meio de um arquivo criptografado em um servidor Nextcloud ou WebDAV à sua escolha. As alterações são sincronizadas automaticamente enquanto o cofre estiver desbloqueado com a senha local do CTA. Se a mesma conta foi alterada de formas diferentes em dois dispositivos, o CTA mantém as duas versões até você decidir.

Privacidade e segurança

O CTA funciona offline, sem telemetria, análise de uso nem rastreamento. Suas chaves secretas TOTP ficam armazenadas criptografadas no seu dispositivo. Sem um cofre compartilhado, o CTA não faz solicitações de rede.

Se você configurar um cofre compartilhado, o CTA primeiro informa o servidor, explica quais dados envia e aguarda seu consentimento. Depois, envia seu nome de usuário e a senha de aplicativo desse servidor, junto com o arquivo de cofre criptografado, por HTTPS e somente para esse servidor. Sua senha local do CTA e a senha do cofre compartilhado nunca saem do seu dispositivo. Você pode se desconectar a qualquer momento. O desenvolvedor não recebe nenhum dado.

Ninguém pode redefinir a senha do cofre compartilhado. Guarde-a em um lugar seguro.

Se você esquecer a senha local do CTA, não poderá desbloquear o cofre existente. Para recuperar suas contas de um backup criptografado, você precisará do arquivo de backup e da senha de exportação dele. O CTA não tem chave de recuperação, e ninguém pode redefinir a senha.

Código aberto sob a licença MIT. A interface se baseia no conceito do projeto Rayquaza01/authenticator. O Compact TOTP Authenticator é um projeto independente, sem vínculo com o autor original.

Código-fonte e suporte
https://github.com/Shotte/compact-totp-authenticator
```
