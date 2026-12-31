# AMO copy for 1.3.0: French, Italian, Dutch, Polish, Brazilian Portuguese, Spanish

Status: **translated on 2026-12-28, public on AMO since the same day.** Source: the German and English copy in [AMO-LISTING-1.3.0.md](AMO-LISTING-1.3.0.md),
approved by the owner at `c281738` as the source for these six languages. Base: the descriptions published for 1.2.2, changed only where
the source changed. Names of settings and passwords are those of the extension's own interface in each language.
No native speaker has reviewed these texts.

The AMO locale codes are `fr`, `it`, `nl`, `pl`, `pt-BR` and `es-ES`. Caption numbers are those of the AMO table in
[SCREENSHOTS-1.3.0.md](SCREENSHOTS-1.3.0.md); the images are the English ones.

## Français (fr)

**Summary:** Codes 2FA compacts pour Firefox, même hors ligne. Copiez d’un clic ou d’un appui, ajoutez des comptes par code QR, stockez-les chiffrés. En option : un coffre partagé via le serveur Nextcloud ou WebDAV de votre choix.

### Description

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

Utilisez les mêmes comptes dans Firefox sur ordinateur et sur Android. Pour cela, CTA enregistre un fichier chiffré sur le serveur Nextcloud ou WebDAV de votre choix. Les modifications se synchronisent automatiquement et vos codes continuent de fonctionner hors ligne. Si un même compte a été modifié différemment sur deux appareils, ou supprimé sur l’un et modifié sur l’autre, la seconde version est conservée jusqu’à votre décision. Le coffre partagé a son propre mot de passe ; chaque appareil garde son mot de passe local de CTA. CTA pour Chrome et Edge ne propose pas cette fonction.

Confidentialité et sécurité

CTA n’utilise ni télémétrie, ni analyse d’utilisation, ni traçage. Sans coffre partagé, CTA fonctionne entièrement hors ligne et n’envoie aucune requête réseau. Avec un coffre partagé, il se connecte uniquement au serveur que vous indiquez. Vos clés secrètes TOTP sont chiffrées dans le coffre sur votre appareil et dans le fichier sur le serveur.

Si vous oubliez votre mot de passe local de CTA, vous ne pourrez plus déverrouiller le coffre sur cet appareil. Vous pouvez récupérer vos comptes depuis une sauvegarde chiffrée si vous avez le fichier et son mot de passe d’export, ou depuis le coffre partagé si vous en utilisez un et connaissez son mot de passe. CTA n’a pas de clé de récupération et personne ne peut réinitialiser l’un de ces mots de passe.

Code source ouvert sous licence MIT. L’interface s’inspire du concept de Rayquaza01/authenticator. Compact TOTP Authenticator est un projet indépendant, sans affiliation avec l’auteur d’origine.

Code source et assistance
https://github.com/Shotte/compact-totp-authenticator

Disponible pour Firefox sur ordinateur et Android. L’affichage sur deux colonnes et le réglage de la hauteur sont disponibles sur ordinateur.
```

### Release notes

```text
- Nouveau, facultatif : un coffre partagé pour Firefox sur ordinateur et Android, au moyen d’un fichier chiffré sur le serveur Nextcloud ou WebDAV de votre choix (Paramètres → Coffre). La synchronisation est automatique et les codes fonctionnent aussi hors ligne. CTA pour Chrome et Edge ne propose pas cette fonction.
- Nouveau : si une même entrée a été modifiée différemment sur deux appareils, ou supprimée sur l’un et modifiée sur l’autre, la fenêtre vous le signale. Vous voyez les deux états côte à côte et vous décidez.
- Nouveau : l’ordre manuel des comptes est aussi synchronisé. Les nouvelles entrées s’ajoutent à la fin, les favoris restent en haut.
- Nouveau : le coffre partagé a son propre mot de passe, indépendant du mot de passe local de CTA de chaque appareil. Avec le mot de passe actuel, vous pouvez le modifier sur n’importe quel appareil connecté ; les autres demandent le nouveau une seule fois.
- L’ancien « mot de passe principal » s’appelle désormais « mot de passe local de CTA ». Il reste valable sans changement.
- Nouveau : un onglet « Coffre » avec l’import, l’export et la sauvegarde.
- Amélioré : chaque champ de mot de passe peut être affiché ; les messages apparaissent au niveau du champ et votre saisie reste en place pour être corrigée. Après une modification, le résultat s’affiche près de l’entrée.
- Corrigé : les sauvegardes de plus de 1 000 entrées peuvent être restaurées.
- Pour le coffre partagé, Firefox demande lors de la configuration l’accès à votre serveur et votre accord pour l’envoi des informations de connexion. La mise à jour elle-même ne demande aucune nouvelle autorisation et vos données sont conservées.
```

### Captions

1. Une ligne compacte par compte ; un clic copie le code.
2. Deux colonnes sur ordinateur, si vous le souhaitez.
3. Coffre partagé via le serveur Nextcloud ou WebDAV de votre choix (Firefox sur ordinateur et Android).
4. La fenêtre vous signale quand une entrée attend votre décision.
5. Modifiée à deux endroits ? Comparez les deux versions et choisissez.
6. Gérez, modifiez et réorganisez vos entrées.
7. Thème sombre.
8. Firefox pour Android : grandes lignes, un appui copie le code.
9. Le même coffre partagé sur votre téléphone ; l’appareil garde son mot de passe local de CTA.

## Italiano (it)

**Summary:** Codici 2FA compatti per Firefox, anche offline. Copia con un clic o un tocco, aggiungi account con un codice QR, conservali crittografati. Se vuoi, una cassaforte condivisa tramite un server Nextcloud o WebDAV a tua scelta.

### Description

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

Usa gli stessi account in Firefox su computer e Android. CTA salva un file crittografato su un server Nextcloud o WebDAV a tua scelta. Le modifiche si sincronizzano automaticamente e i codici continuano a funzionare offline. Se lo stesso account è stato modificato in modo diverso su due dispositivi, oppure eliminato su uno e modificato sull’altro, la seconda versione viene conservata finché non decidi. La cassaforte condivisa ha una propria password; ogni dispositivo mantiene la sua password locale di CTA. CTA per Chrome ed Edge non offre questa funzione.

Privacy e sicurezza

CTA non usa telemetria, analisi o tracciamento. Senza una cassaforte condivisa, CTA funziona completamente offline e non invia richieste di rete. Con una cassaforte condivisa, si collega solo al server che indichi. Le tue chiavi segrete TOTP sono crittografate nella cassaforte sul dispositivo e nel file sul server.

Se dimentichi la password locale di CTA, non potrai più sbloccare la cassaforte su quel dispositivo. Puoi recuperare gli account da un backup crittografato, se hai il file e la relativa password di esportazione, oppure dalla cassaforte condivisa, se ne usi una e ne conosci la password. CTA non ha una chiave di recupero e nessuno può reimpostare queste password.

Codice sorgente aperto con licenza MIT. L’interfaccia si ispira al progetto Rayquaza01/authenticator. Compact TOTP Authenticator è un progetto indipendente, senza affiliazione con l’autore originale.

Codice sorgente e assistenza
https://github.com/Shotte/compact-totp-authenticator

Disponibile per Firefox su computer e Android. Il layout a due colonne e l’altezza regolabile del popup sono disponibili su computer.
```

### Release notes

```text
- Novità, facoltativa: una cassaforte condivisa per Firefox su computer e Android, tramite un file crittografato su un server Nextcloud o WebDAV a tua scelta (Impostazioni → Cassaforte). La sincronizzazione è automatica e i codici funzionano anche offline. CTA per Chrome ed Edge non offre questa funzione.
- Novità: se la stessa voce è stata modificata in modo diverso su due dispositivi, oppure eliminata su uno e modificata sull’altro, il popup ti avvisa. Vedi i due stati affiancati e decidi tu.
- Novità: viene sincronizzato anche l’ordine manuale degli account. Le nuove voci vanno in fondo, i preferiti restano in alto.
- Novità: la cassaforte condivisa ha una propria password, indipendente dalla password locale di CTA di ogni dispositivo. Con la password attuale puoi cambiarla su qualsiasi dispositivo collegato; gli altri chiedono quella nuova una sola volta.
- La precedente “password principale” ora si chiama “password locale di CTA”. Resta valida senza modifiche.
- Novità: una scheda “Cassaforte” con importazione, esportazione e backup.
- Migliorato: ogni campo password può essere mostrato; i messaggi compaiono accanto al campo e ciò che hai inserito resta, così puoi correggerlo. Dopo una modifica, il risultato compare accanto alla voce.
- Corretto: i backup con più di 1.000 voci possono essere ripristinati.
- Per la cassaforte condivisa, durante la configurazione Firefox chiede l’accesso al tuo server e il consenso all’invio dei dati di accesso. L’aggiornamento in sé non richiede nuovi permessi e i tuoi dati vengono conservati.
```

### Captions

1. Una riga compatta per account; un clic copia il codice.
2. Due colonne su computer, se vuoi.
3. Cassaforte condivisa tramite un server Nextcloud o WebDAV a tua scelta (Firefox su computer e Android).
4. Il popup ti avvisa quando una voce richiede la tua decisione.
5. Modificata in due posti? Confronta le due versioni e scegli.
6. Gestisci, modifica e riordina le tue voci.
7. Tema scuro.
8. Firefox per Android: righe grandi, un tocco copia il codice.
9. La stessa cassaforte condivisa sul telefono; il dispositivo mantiene la sua password locale di CTA.

## Nederlands (nl)

**Summary:** Compacte 2FA-codes voor Firefox, ook offline. Kopieer met een klik of tik, voeg accounts toe via QR-code en bewaar ze versleuteld. Optioneel: een gedeelde kluis via een Nextcloud- of WebDAV-server naar keuze.

### Description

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

Gebruik dezelfde accounts in Firefox op de computer en op Android. CTA bewaart daarvoor één versleuteld bestand op een Nextcloud- of WebDAV-server naar keuze. Wijzigingen worden automatisch gesynchroniseerd en je codes blijven offline werken. Is hetzelfde account op twee apparaten verschillend gewijzigd, of op het ene verwijderd en op het andere gewijzigd, dan blijft de tweede versie bewaard tot je een keuze maakt. De gedeelde kluis heeft een eigen wachtwoord; elk apparaat behoudt zijn lokale CTA-wachtwoord. CTA voor Chrome en Edge heeft deze functie niet.

Privacy en beveiliging

CTA gebruikt geen telemetrie, analyse of tracking. Zonder gedeelde kluis werkt CTA volledig offline en verstuurt het geen netwerkverzoeken. Met een gedeelde kluis maakt CTA alleen verbinding met de server die je invoert. Je geheime TOTP-sleutels zijn versleuteld in de kluis op je apparaat en in het bestand op de server.

Als je je lokale CTA-wachtwoord vergeet, kun je de kluis op dat apparaat niet meer ontgrendelen. Je krijgt je accounts terug uit een versleutelde back-up als je het bestand en het bijbehorende exportwachtwoord hebt, of uit de gedeelde kluis als je die gebruikt en het wachtwoord ervan kent. CTA heeft geen herstelsleutel en niemand kan een van deze wachtwoorden opnieuw instellen.

Open source onder de MIT-licentie. De interface is gebaseerd op het ontwerp van Rayquaza01/authenticator. Compact TOTP Authenticator is een onafhankelijk project zonder banden met de oorspronkelijke auteur.

Broncode en ondersteuning
https://github.com/Shotte/compact-totp-authenticator

Beschikbaar voor Firefox op de computer en op Android. Twee kolommen en een instelbare pop-uphoogte zijn beschikbaar op de computer.
```

### Release notes

```text
- Nieuw, optioneel: een gedeelde kluis voor Firefox op de computer en op Android, via één versleuteld bestand op een Nextcloud- of WebDAV-server naar keuze (Instellingen → Kluis). Synchroniseren gaat automatisch en codes werken ook offline. CTA voor Chrome en Edge heeft deze functie niet.
- Nieuw: is hetzelfde item op twee apparaten verschillend gewijzigd, of op het ene verwijderd en op het andere gewijzigd, dan meldt de pop-up dat. Je ziet beide versies naast elkaar en kiest zelf.
- Nieuw: ook de handmatige volgorde van je accounts wordt gesynchroniseerd. Nieuwe items komen onderaan, favorieten blijven bovenaan.
- Nieuw: de gedeelde kluis heeft een eigen wachtwoord, los van het lokale CTA-wachtwoord van elk apparaat. Met het huidige wachtwoord kun je het op elk verbonden apparaat wijzigen; de andere vragen één keer om het nieuwe.
- Het vroegere ‘hoofdwachtwoord’ heet nu ‘lokaal CTA-wachtwoord’. Het blijft ongewijzigd geldig.
- Nieuw: een tabblad ‘Kluis’ met import, export en back-up.
- Verbeterd: elk wachtwoordveld kan zichtbaar worden gemaakt; meldingen staan bij het veld en je invoer blijft staan zodat je die kunt corrigeren. Na het bewerken staat het resultaat bij het item.
- Opgelost: back-ups met meer dan 1.000 items kunnen worden hersteld.
- Voor de gedeelde kluis vraagt Firefox bij het instellen om toegang tot je server en om toestemming voor het verzenden van je aanmeldgegevens. De update zelf vraagt geen nieuwe rechten en je gegevens blijven behouden.
```

### Captions

1. Eén compacte rij per account; een klik kopieert de code.
2. Twee kolommen op de computer, als je dat wilt.
3. Gedeelde kluis via een Nextcloud- of WebDAV-server naar keuze (Firefox op de computer en op Android).
4. De pop-up laat zien wanneer een item je keuze nodig heeft.
5. Op twee plaatsen gewijzigd? Vergelijk beide versies en kies.
6. Beheer, bewerk en sorteer je items.
7. Donker thema.
8. Firefox voor Android: grote rijen, tikken kopieert de code.
9. Dezelfde gedeelde kluis op je telefoon; het apparaat behoudt zijn lokale CTA-wachtwoord.

## Polski (pl)

**Summary:** Kompaktowe kody 2FA w Firefoksie, także offline. Kopiuj kliknięciem lub dotknięciem, dodawaj konta kodem QR, przechowuj je zaszyfrowane. Opcjonalnie wspólny sejf na wybranym serwerze Nextcloud lub WebDAV.

### Description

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

Używaj tych samych kont w Firefoksie na komputerze i na Androidzie. CTA zapisuje w tym celu jeden zaszyfrowany plik na wybranym przez Ciebie serwerze Nextcloud lub WebDAV. Zmiany synchronizują się automatycznie, a kody działają także offline. Jeśli to samo konto zostało różnie zmienione na dwóch urządzeniach albo usunięte na jednym i zmienione na drugim, druga wersja zostaje zachowana do czasu Twojej decyzji. Wspólny sejf ma własne hasło, a każde urządzenie zachowuje swoje lokalne hasło CTA. CTA dla Chrome i Edge nie ma tej funkcji.

Prywatność i bezpieczeństwo

CTA nie korzysta z telemetrii, analityki ani śledzenia. Bez wspólnego sejfu CTA działa całkowicie offline i nie wysyła żadnych żądań sieciowych. Ze wspólnym sejfem łączy się tylko z podanym przez Ciebie serwerem. Klucze tajne TOTP są zaszyfrowane w sejfie na urządzeniu i w pliku na serwerze.

Jeśli zapomnisz lokalnego hasła CTA, nie będzie można odblokować sejfu na tym urządzeniu. Konta możesz odzyskać z zaszyfrowanej kopii zapasowej, jeśli masz jej plik i hasło eksportu, albo ze wspólnego sejfu, jeśli go używasz i znasz jego hasło. CTA nie ma klucza odzyskiwania i nikt nie może zresetować żadnego z tych haseł.

Otwarty kod źródłowy na licencji MIT. Interfejs opiera się na koncepcji projektu Rayquaza01/authenticator. Compact TOTP Authenticator to niezależny projekt, niepowiązany z pierwotnym autorem.

Kod źródłowy i pomoc
https://github.com/Shotte/compact-totp-authenticator

Dostępne w Firefoksie na komputerze i na Androidzie. Dwie kolumny i regulacja wysokości okna są dostępne na komputerze.
```

### Release notes

```text
- Nowość, opcjonalnie: wspólny sejf dla Firefoksa na komputerze i na Androidzie, oparty na jednym zaszyfrowanym pliku na wybranym serwerze Nextcloud lub WebDAV (Ustawienia → Sejf). Synchronizacja działa automatycznie, a kody także offline. CTA dla Chrome i Edge nie ma tej funkcji.
- Nowość: jeśli ten sam wpis został różnie zmieniony na dwóch urządzeniach albo usunięty na jednym i zmieniony na drugim, wyskakujące okno o tym informuje. Widzisz oba stany obok siebie i decydujesz.
- Nowość: synchronizowana jest także ręczna kolejność kont. Nowe wpisy trafiają na koniec, ulubione pozostają u góry.
- Nowość: wspólny sejf ma własne hasło, niezależne od lokalnego hasła CTA na każdym urządzeniu. Znając bieżące hasło, możesz je zmienić na dowolnym połączonym urządzeniu; pozostałe jeden raz poproszą o nowe.
- Dotychczasowe „hasło główne” nazywa się teraz „lokalne hasło CTA”. Pozostaje ważne bez zmian.
- Nowość: karta „Sejf” z importem, eksportem i kopią zapasową.
- Ulepszenie: zawartość każdego pola hasła można pokazać, komunikaty pojawiają się przy polu, a wpisany tekst pozostaje do poprawienia. Po edycji wynik widać przy wpisie.
- Poprawka: można przywracać kopie zapasowe zawierające ponad 1 000 wpisów.
- Na potrzeby wspólnego sejfu Firefox podczas konfiguracji pyta o dostęp do Twojego serwera i o zgodę na wysyłanie danych logowania. Sama aktualizacja nie wymaga nowych uprawnień, a Twoje dane zostają zachowane.
```

### Captions

1. Jeden niewielki wiersz na konto; kliknięcie kopiuje kod.
2. Dwie kolumny na komputerze, jeśli chcesz.
3. Wspólny sejf na wybranym serwerze Nextcloud lub WebDAV (Firefox na komputerze i na Androidzie).
4. Wyskakujące okno informuje, gdy wpis wymaga Twojej decyzji.
5. Zmiany w dwóch miejscach? Porównaj obie wersje i wybierz.
6. Zarządzaj wpisami, edytuj je i zmieniaj ich kolejność.
7. Ciemny motyw.
8. Firefox na Androida: duże wiersze, dotknięcie kopiuje kod.
9. Ten sam wspólny sejf na telefonie; urządzenie zachowuje swoje lokalne hasło CTA.

## Português do Brasil (pt-BR)

**Summary:** Códigos 2FA compactos no Firefox, também offline. Copie com um clique ou toque, adicione contas por código QR e guarde tudo criptografado. Opcional: cofre compartilhado em um servidor Nextcloud ou WebDAV à sua escolha.

### Description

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

Use as mesmas contas no Firefox no computador e no Android. Para isso, o CTA salva um arquivo criptografado em um servidor Nextcloud ou WebDAV à sua escolha. As alterações são sincronizadas automaticamente, e seus códigos continuam funcionando offline. Se a mesma conta foi alterada de formas diferentes em dois dispositivos, ou excluída em um e alterada no outro, a segunda versão é mantida até você decidir. O cofre compartilhado tem uma senha própria; cada dispositivo mantém sua senha local do CTA. O CTA para Chrome e Edge não tem esse recurso.

Privacidade e segurança

O CTA não usa telemetria, análise de uso nem rastreamento. Sem um cofre compartilhado, o CTA funciona totalmente offline e não faz solicitações de rede. Com um cofre compartilhado, ele se conecta apenas ao servidor que você informar. Suas chaves secretas TOTP ficam criptografadas no cofre do seu dispositivo e no arquivo do servidor.

Se você esquecer a senha local do CTA, não poderá desbloquear o cofre nesse dispositivo. Você pode recuperar suas contas de um backup criptografado, se tiver o arquivo e a senha de exportação dele, ou do cofre compartilhado, se usar um e souber a senha dele. O CTA não tem chave de recuperação, e ninguém pode redefinir nenhuma dessas senhas.

Código aberto sob a licença MIT. A interface se baseia no conceito do projeto Rayquaza01/authenticator. O Compact TOTP Authenticator é um projeto independente, sem vínculo com o autor original.

Código-fonte e suporte
https://github.com/Shotte/compact-totp-authenticator

Disponível para Firefox no computador e no Android. O layout de duas colunas e a altura ajustável do pop-up estão disponíveis no computador.
```

### Release notes

```text
- Novo, opcional: um cofre compartilhado para o Firefox no computador e no Android, por meio de um arquivo criptografado em um servidor Nextcloud ou WebDAV à sua escolha (Configurações → Cofre). A sincronização é automática, e os códigos também funcionam offline. O CTA para Chrome e Edge não tem esse recurso.
- Novo: se a mesma entrada foi alterada de formas diferentes em dois dispositivos, ou excluída em um e alterada no outro, o pop-up avisa. Você vê os dois estados lado a lado e decide.
- Novo: a ordem manual das contas também é sincronizada. Novas entradas vão para o final, e as favoritas continuam no topo.
- Novo: o cofre compartilhado tem uma senha própria, independente da senha local do CTA de cada dispositivo. Com a senha atual, você pode alterá-la em qualquer dispositivo conectado; os outros pedem a nova uma única vez.
- A antiga “senha mestra” agora se chama “senha local do CTA”. Ela continua válida, sem alterações.
- Novo: uma aba “Cofre” com importação, exportação e backup.
- Melhorado: é possível mostrar o conteúdo de cada campo de senha; as mensagens aparecem junto ao campo, e o que você digitou permanece para correção. Após a edição, o resultado aparece junto à entrada.
- Corrigido: backups com mais de 1.000 entradas podem ser restaurados.
- Para o cofre compartilhado, o Firefox pede, durante a configuração, acesso ao seu servidor e consentimento para enviar os dados de login. A atualização em si não exige novas permissões, e seus dados são mantidos.
```

### Captions

1. Uma linha compacta por conta; um clique copia o código.
2. Duas colunas no computador, se você quiser.
3. Cofre compartilhado em um servidor Nextcloud ou WebDAV à sua escolha (Firefox no computador e no Android).
4. O pop-up avisa quando uma entrada precisa da sua decisão.
5. Alterada em dois lugares? Compare as duas versões e escolha.
6. Gerencie, edite e reordene suas entradas.
7. Tema escuro.
8. Firefox para Android: linhas grandes, um toque copia o código.
9. O mesmo cofre compartilhado no seu celular; o dispositivo mantém sua senha local do CTA.

## Español (es-ES)

**Summary:** Códigos 2FA compactos en Firefox, también sin conexión. Copia con un clic o un toque, añade cuentas por código QR y guárdalas cifradas. Opcional: bóveda compartida en el servidor Nextcloud o WebDAV que elijas.

### Description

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

Usa las mismas cuentas en Firefox en el ordenador y en Android. Para ello, CTA guarda un archivo cifrado en el servidor Nextcloud o WebDAV que elijas. Los cambios se sincronizan automáticamente y tus códigos siguen funcionando sin conexión. Si la misma cuenta se modificó de forma distinta en dos dispositivos, o se eliminó en uno y se modificó en el otro, la segunda versión se conserva hasta que decidas. La bóveda compartida tiene su propia contraseña; cada dispositivo mantiene su contraseña local de CTA. CTA para Chrome y Edge no tiene esta función.

Privacidad y seguridad

CTA no utiliza telemetría, análisis de uso ni seguimiento. Sin una bóveda compartida, CTA funciona completamente sin conexión y no realiza solicitudes de red. Con una bóveda compartida, se conecta únicamente al servidor que indiques. Tus claves secretas TOTP están cifradas en la bóveda de tu dispositivo y en el archivo del servidor.

Si olvidas tu contraseña local de CTA, no podrás desbloquear la bóveda en ese dispositivo. Puedes recuperar tus cuentas desde una copia de seguridad cifrada, si tienes el archivo y su contraseña de exportación, o desde la bóveda compartida, si usas una y conoces su contraseña. CTA no tiene clave de recuperación y nadie puede restablecer ninguna de estas contraseñas.

Código abierto bajo la licencia MIT. La interfaz se basa en el concepto de Rayquaza01/authenticator. Compact TOTP Authenticator es un proyecto independiente sin afiliación con el autor original.

Código fuente y soporte
https://github.com/Shotte/compact-totp-authenticator

Disponible para Firefox en ordenador y Android. Las dos columnas y la altura ajustable de la ventana emergente están disponibles en ordenador.
```

### Release notes

```text
- Nuevo, opcional: una bóveda compartida para Firefox en ordenador y Android, mediante un archivo cifrado en el servidor Nextcloud o WebDAV que elijas (Ajustes → Bóveda). La sincronización es automática y los códigos también funcionan sin conexión. CTA para Chrome y Edge no tiene esta función.
- Nuevo: si la misma entrada se modificó de forma distinta en dos dispositivos, o se eliminó en uno y se modificó en el otro, la ventana emergente te avisa. Ves ambos estados uno al lado del otro y decides.
- Nuevo: también se sincroniza el orden manual de las cuentas. Las entradas nuevas van al final y las favoritas siguen arriba.
- Nuevo: la bóveda compartida tiene su propia contraseña, independiente de la contraseña local de CTA de cada dispositivo. Con la contraseña actual puedes cambiarla en cualquier dispositivo conectado; los demás piden la nueva una sola vez.
- La antigua «contraseña maestra» ahora se llama «contraseña local de CTA». Sigue siendo válida sin cambios.
- Nuevo: una pestaña «Bóveda» con importación, exportación y copia de seguridad.
- Mejorado: se puede mostrar el contenido de cada campo de contraseña; los mensajes aparecen junto al campo y lo que has escrito se conserva para corregirlo. Después de editar, el resultado aparece junto a la entrada.
- Corregido: las copias de seguridad con más de 1000 entradas se pueden restaurar.
- Para la bóveda compartida, Firefox pide durante la configuración acceso a tu servidor y consentimiento para enviar los datos de inicio de sesión. La actualización en sí no necesita permisos nuevos y tus datos se conservan.
```

### Captions

1. Una fila compacta por cuenta; un clic copia el código.
2. Dos columnas en el ordenador, si quieres.
3. Bóveda compartida en el servidor Nextcloud o WebDAV que elijas (Firefox en ordenador y Android).
4. La ventana emergente avisa cuando una entrada necesita tu decisión.
5. ¿Modificada en dos sitios? Compara ambas versiones y elige.
6. Gestiona, edita y ordena tus entradas.
7. Tema oscuro.
8. Firefox para Android: filas grandes, un toque copia el código.
9. La misma bóveda compartida en tu teléfono; el dispositivo mantiene su contraseña local de CTA.
