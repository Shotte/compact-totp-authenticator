# Edge Add-ons descriptions 1.1.0 (eight languages)

Derived on 2026-12-09 from [STORE-DESCRIPTIONS-1.1.md](STORE-DESCRIPTIONS-1.1.md). Only one line per language changes,
the platform line, because Microsoft's porting guide requires "Chrome" in a listing to be replaced
with "Microsoft Edge" for certification. Everything else is the same text as for the other stores.
- fr, es, it, pt-BR, nl and pl are machine-drafted. The changed line was translated with AI
  assistance; no native-speaker review (owner localization policy, DEVELOPMENT.md).
- Partner Center takes the name and the short description from the package (`_locales`). Only
  the description below is entered per language. It must be 250 to 10,000 characters.

## en

```text
Compact TOTP Authenticator shows your one-time codes (TOTP) in a very compact popup: one row per account, name on the left, code on the right. One click (or tap) copies the code.

- Encrypted storage (AES-256-GCM) under your master password (PBKDF2-SHA-256, 600,000 iterations).
- Automatic lock after a configurable time and on browser restart.
- Add accounts from a QR code: capture a region of the current tab, choose an image, take a photo or paste an otpauth:// link. Decoding happens on your device; you confirm a preview before anything is stored. Accounts that are already stored are not added twice.
- CTA can highlight matching accounts using the address of the active browser tab. Processing takes place locally in your browser.
- No network access, no data collection, no telemetry.
- SHA-1, SHA-256 and SHA-512, 6–8 digits, custom periods (RFC 6238).
- Encrypted export and restore with a preview; the previous state stays as an encrypted copy.
- Microsoft Edge; also available for Firefox (desktop and Android). Eight languages, selectable in the settings.

Important: if you forget the master password, your accounts can only be restored from an export you made before.

Open source (MIT). Based on the interface concept of Rayquaza01/authenticator (MIT); independent project.
```

(1291 characters)

## de

```text
Compact TOTP Authenticator zeigt deine Einmalcodes (TOTP) in einem sehr kompakten Popup: eine Zeile pro Konto, links der Name, rechts der Code. Ein Klick (oder Tippen) kopiert den Code.

- Verschlüsselte Speicherung (AES-256-GCM) unter deinem Master-Passwort (PBKDF2-SHA-256, 600.000 Iterationen).
- Automatische Sperre nach einstellbarer Zeit und beim Neustart des Browsers.
- Konten per QR-Code hinzufügen: Ausschnitt des aktuellen Tabs aufnehmen, Bild wählen, Foto aufnehmen oder otpauth://-Link einfügen. Die Erkennung läuft auf deinem Gerät; du bestätigst eine Vorschau, bevor etwas gespeichert wird. Bereits gespeicherte Konten werden nicht doppelt angelegt.
- CTA kann passende Konten anhand der Adresse des aktiven Browser-Tabs hervorheben. Die Verarbeitung erfolgt lokal in deinem Browser.
- Kein Netzwerkzugriff, keine Datenerhebung, keine Telemetrie.
- SHA-1, SHA-256 und SHA-512, 6–8 Stellen, eigene Intervalle (RFC 6238).
- Verschlüsselter Export und Wiederherstellung mit Vorschau; der vorherige Stand bleibt als verschlüsselte Kopie erhalten.
- Microsoft Edge; auch für Firefox (Desktop und Android) erhältlich. Acht Sprachen, in den Einstellungen wählbar.

Wichtig: Wenn du das Master-Passwort vergisst, lassen sich deine Konten nur aus einem vorher erstellten Export wiederherstellen.

Open Source (MIT). Basiert auf dem Bedienkonzept von Rayquaza01/authenticator (MIT); eigenständiges Projekt.
```

(1411 characters)

## fr

```text
Compact TOTP Authenticator affiche vos codes à usage unique (TOTP) dans une fenêtre très compacte : une ligne par compte, le nom à gauche, le code à droite. Un clic (ou un appui) copie le code.

- Stockage chiffré (AES-256-GCM) protégé par votre mot de passe principal (PBKDF2-SHA-256, 600 000 itérations).
- Verrouillage automatique après un délai configurable et au redémarrage du navigateur.
- Ajout de comptes à partir d'un code QR : capturez une zone de l'onglet actuel, choisissez une image, prenez une photo ou collez un lien otpauth://. Le décodage a lieu sur votre appareil ; vous confirmez un aperçu avant tout enregistrement. Les comptes déjà enregistrés ne sont pas ajoutés deux fois.
- CTA peut mettre en évidence les comptes correspondants à l'aide de l'adresse de l'onglet actif du navigateur. Le traitement s'effectue localement dans votre navigateur.
- Aucun accès réseau, aucune collecte de données, aucune télémétrie.
- SHA-1, SHA-256 et SHA-512, 6 à 8 chiffres, périodes personnalisées (RFC 6238).
- Export chiffré et restauration avec aperçu ; l'état précédent est conservé sous forme de copie chiffrée.
- Microsoft Edge ; également disponible pour Firefox (ordinateur et Android). Huit langues, à choisir dans les paramètres.

Important : si vous oubliez le mot de passe principal, vos comptes ne peuvent être restaurés qu'à partir d'un export effectué auparavant.

Open source (MIT). Basé sur le concept d'interface de Rayquaza01/authenticator (MIT) ; projet indépendant.
```

(1494 characters)

## es

```text
Compact TOTP Authenticator muestra sus códigos de un solo uso (TOTP) en una ventana emergente muy compacta: una fila por cuenta, el nombre a la izquierda y el código a la derecha. Un clic (o un toque) copia el código.

- Almacenamiento cifrado (AES-256-GCM) protegido por su contraseña maestra (PBKDF2-SHA-256, 600.000 iteraciones).
- Bloqueo automático tras un tiempo configurable y al reiniciar el navegador.
- Añada cuentas desde un código QR: capture una zona de la pestaña actual, elija una imagen, haga una foto o pegue un enlace otpauth://. La descodificación se realiza en su dispositivo; usted confirma una vista previa antes de que se guarde nada. Las cuentas ya guardadas no se añaden dos veces.
- CTA puede resaltar las cuentas correspondientes a partir de la dirección de la pestaña activa del navegador. El procesamiento se realiza localmente en su navegador.
- Sin acceso a la red, sin recopilación de datos, sin telemetría.
- SHA-1, SHA-256 y SHA-512, de 6 a 8 dígitos, intervalos personalizados (RFC 6238).
- Exportación cifrada y restauración con vista previa; el estado anterior se conserva como copia cifrada.
- Microsoft Edge; también disponible para Firefox (escritorio y Android). Ocho idiomas, seleccionables en los ajustes.

Importante: si olvida la contraseña maestra, sus cuentas solo podrán restaurarse a partir de una exportación hecha previamente.

Código abierto (MIT). Basado en el concepto de interfaz de Rayquaza01/authenticator (MIT); proyecto independiente.
```

(1493 characters)

## it

```text
Compact TOTP Authenticator mostra i codici monouso (TOTP) in un popup molto compatto: una riga per account, il nome a sinistra, il codice a destra. Un clic (o un tocco) copia il codice.

- Archiviazione crittografata (AES-256-GCM) protetta dalla password principale (PBKDF2-SHA-256, 600.000 iterazioni).
- Blocco automatico dopo un tempo configurabile e al riavvio del browser.
- Aggiunta di account da un codice QR: catturare un'area della scheda corrente, scegliere un'immagine, scattare una foto o incollare un link otpauth://. La decodifica avviene sul dispositivo; prima di salvare qualsiasi cosa si conferma un'anteprima. Gli account già salvati non vengono aggiunti due volte.
- CTA può evidenziare gli account corrispondenti in base all'indirizzo della scheda attiva del browser. L'elaborazione avviene localmente nel browser.
- Nessun accesso alla rete, nessuna raccolta di dati, nessuna telemetria.
- SHA-1, SHA-256 e SHA-512, da 6 a 8 cifre, intervalli personalizzati (RFC 6238).
- Esportazione crittografata e ripristino con anteprima; lo stato precedente resta disponibile come copia crittografata.
- Microsoft Edge; disponibile anche per Firefox (desktop e Android). Otto lingue, selezionabili nelle impostazioni.

Importante: se si dimentica la password principale, gli account possono essere ripristinati solo da un'esportazione creata in precedenza.

Open source (MIT). Basato sul concetto di interfaccia di Rayquaza01/authenticator (MIT); progetto indipendente.
```

(1479 characters)

## pt-BR

```text
O Compact TOTP Authenticator mostra seus códigos de uso único (TOTP) em um pop-up muito compacto: uma linha por conta, o nome à esquerda e o código à direita. Um clique (ou toque) copia o código.

- Armazenamento criptografado (AES-256-GCM) protegido pela sua senha mestra (PBKDF2-SHA-256, 600.000 iterações).
- Bloqueio automático após um tempo configurável e ao reiniciar o navegador.
- Adicione contas a partir de um código QR: capture uma área da aba atual, escolha uma imagem, tire uma foto ou cole um link otpauth://. A decodificação acontece no seu dispositivo; você confirma uma prévia antes que qualquer coisa seja salva. Contas já salvas não são adicionadas duas vezes.
- O CTA pode destacar as contas correspondentes usando o endereço da aba ativa do navegador. O processamento ocorre localmente no seu navegador.
- Sem acesso à rede, sem coleta de dados, sem telemetria.
- SHA-1, SHA-256 e SHA-512, 6 a 8 dígitos, períodos personalizados (RFC 6238).
- Exportação criptografada e restauração com prévia; o estado anterior é mantido como cópia criptografada.
- Microsoft Edge; também disponível para Firefox (desktop e Android). Oito idiomas, selecionáveis nas configurações.

Importante: se você esquecer a senha mestra, suas contas só poderão ser restauradas a partir de uma exportação feita anteriormente.

Código aberto (MIT). Baseado no conceito de interface de Rayquaza01/authenticator (MIT); projeto independente.
```

(1430 characters)

## nl

```text
Compact TOTP Authenticator toont je eenmalige codes (TOTP) in een zeer compacte pop-up: één regel per account, de naam links, de code rechts. Eén klik (of tik) kopieert de code.

- Versleutelde opslag (AES-256-GCM) onder je hoofdwachtwoord (PBKDF2-SHA-256, 600.000 iteraties).
- Automatisch vergrendelen na een instelbare tijd en bij het herstarten van de browser.
- Accounts toevoegen via een QR-code: leg een gebied van het huidige tabblad vast, kies een afbeelding, maak een foto of plak een otpauth://-link. Het decoderen gebeurt op je apparaat; je bevestigt een voorbeeld voordat er iets wordt opgeslagen. Accounts die al zijn opgeslagen, worden niet dubbel toegevoegd.
- CTA kan overeenkomende accounts markeren aan de hand van het adres van het actieve browsertabblad. De verwerking vindt lokaal in je browser plaats.
- Geen netwerktoegang, geen gegevensverzameling, geen telemetrie.
- SHA-1, SHA-256 en SHA-512, 6–8 cijfers, eigen intervallen (RFC 6238).
- Versleutelde export en herstel met voorbeeld; de vorige versie blijft bewaard als versleutelde kopie.
- Microsoft Edge; ook beschikbaar voor Firefox (desktop en Android). Acht talen, te kiezen in de instellingen.

Belangrijk: als je het hoofdwachtwoord vergeet, kunnen je accounts alleen worden hersteld uit een export die je eerder hebt gemaakt.

Open source (MIT). Gebaseerd op het interfaceconcept van Rayquaza01/authenticator (MIT); onafhankelijk project.
```

(1424 characters)

## pl

```text
Compact TOTP Authenticator wyświetla Twoje kody jednorazowe (TOTP) w bardzo kompaktowym oknie: jeden wiersz na konto, nazwa po lewej, kod po prawej. Jedno kliknięcie (lub dotknięcie) kopiuje kod.

- Zaszyfrowane przechowywanie (AES-256-GCM) chronione Twoim hasłem głównym (PBKDF2-SHA-256, 600 000 iteracji).
- Automatyczna blokada po ustawionym czasie i przy ponownym uruchomieniu przeglądarki.
- Dodawanie kont z kodu QR: zaznacz obszar bieżącej karty, wybierz obraz, zrób zdjęcie lub wklej link otpauth://. Dekodowanie odbywa się na Twoim urządzeniu; przed zapisaniem czegokolwiek potwierdzasz podgląd. Konta już zapisane nie są dodawane drugi raz.
- CTA może wyróżniać pasujące konta na podstawie adresu aktywnej karty przeglądarki. Przetwarzanie odbywa się lokalnie w Twojej przeglądarce.
- Brak dostępu do sieci, brak zbierania danych, brak telemetrii.
- SHA-1, SHA-256 i SHA-512, 6–8 cyfr, własne okresy (RFC 6238).
- Zaszyfrowany eksport i przywracanie z podglądem; poprzedni stan zostaje zachowany jako zaszyfrowana kopia.
- Microsoft Edge; dostępne także dla Firefoksa (komputer i Android). Osiem języków do wyboru w ustawieniach.

Ważne: jeśli zapomnisz hasła głównego, Twoje konta można przywrócić tylko z eksportu utworzonego wcześniej.

Open source (MIT). Oparte na koncepcji interfejsu Rayquaza01/authenticator (MIT); niezależny projekt.
```

(1351 characters)
