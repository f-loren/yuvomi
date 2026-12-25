# Compito 2: impostazioni ad albero

Repository `f-loren/yuvomi`. Parti da `vista-semplice` aggiornato, che deve contenere `coppia/compiti/` (se manca, parti da `claude/project-thread-hoin8q`), e crea il ramo `impostazioni-albero`. Non partire dal ramo del compito 1. Alla fine invia il ramo su GitHub. Non aprire la PR e non unire.

Immagini in questa cartella: `A-impostazioni.png` (schermate approvate), `B-albero.png` (assegnazione), `C-pagina-casa.png` (pagina Casa). Dove testo e immagini non coincidono, vale questo testo; segnala la differenza.

**Risultato:** le circa quaranta pagine di impostazioni diventano un albero, un livello per volta, nella quinta voce della barra, «Impostazioni», che sostituisce «Profilo». Ogni impostazione compare in un solo posto e nessuna sparisce.

## Regole

- Leggi prima `CLAUDE.md` nel repository: vale tutto. In particolare il repository è **pubblico**: niente nomi, dati, indirizzi o dettagli del server, nemmeno nei commit.
- Non toccare server, database, dipendenze, `public/settings/registry.ts`, `public/pages/budget/tabs.ts`, gli indirizzi `?tab=`, i file di `coppia/pindot/` e `public/coppia/pindot-pagine.css` (generato).
- Il codice nostro sta in `public/coppia/`. Nei file dell'autore solo agganci di poche righe con il commento `coppia`, attivi solo con `vistaNuova()`: senza il segno sulla pagina tutto risponde come l'autore.
- CSS nostro in `public/coppia/nuova.css`, dentro `@layer extensions`, sotto `html[data-vista="nuova"]` o con classi `.coppia-*`. Solo token esistenti, niente durate, curve o colori scritti a mano.
- Parole in `public/coppia/parole.ts`, stesse chiavi in italiano, russo e inglese. Registro neutro, etichette nominali, mai testi colloquiali. Trattini semplici, mai quelli lunghi.
- Codice, commenti e commit in inglese, Conventional Commits. Nessun nome di modello nei commit.
- La modifica più piccola che risolve per intero il compito: niente opzioni, astrazioni o rifiniture non richieste.
- Se un punto di questo testo non corrisponde al codice, fermati su quel punto, scrivilo nel resoconto e prosegui con gli altri.

## Avvio e prove

Serve Node 24. `npm ci && npm run build && bash coppia/prova/avvia.sh` avvia l'app con dati finti (utente `luca`, amministratore, e `anna`; password `demo1234`; l'indirizzo lo stampa il comando). Dopo ogni modifica in `public/` va rifatta `npm run build`.

Prima di finire: `npm run typecheck`, `npm run lint`, `npm run test:coppia`, `npm run test:motion`, `npm run test:frontend-audit`, `npm run test:settings-navigation`, `npm run test:settings-registry`. Nessuna prova va saltata, disattivata o resa più debole. Se una è rossa, rifalla sul ramo `vista-semplice` pulito: se è rossa anche lì, scrivilo e basta.

Guarda il risultato nel browser a 412 x 915 e a 360 x 740, chiaro e scuro, e a 1440 px.

## Com'è fatto oggi

- `public/settings/registry.ts` ha i fogli (`SETTINGS_LEAVES`) e le sezioni (`SETTINGS_SECTIONS`). `settingsSheetSections(foglio, utente)` dà le sezioni visibili, `findSettingsLeaf` il foglio se la persona può vederlo, `movedSettingsUrl` traduce i vecchi indirizzi.
- `public/pages/settings/index.ts` sceglie che cosa mostrare; `public/settings/shell/index.ts` (`renderSettingsShell`) disegna; `shell/leaf.ts` (`renderLeafContent`) disegna un foglio con tutte le sue sezioni; `shell/leaf-header.ts` la testata. Fra elenco e foglio c'è già lo scorrimento di 250 ms (`swapRegion`).
- `public/coppia/sezioni.ts`: voci della barra, sezione di ogni funzione, `deviato()` che cambia gli indirizzi. `zona.ts` e `pezzi.ts`: testata, ricerca, carte di righe. `public/pages/profilo/` è la pagina da togliere.

## Impostazione

Tutto resta nella pagina `/settings` dell'autore, così lo scorrimento e l'aggiornamento senza ricarica valgono per tutti i livelli:

| Livello | Indirizzo |
|---|---|
| Radice | `/settings` |
| Ramo | `/settings?ramo=calendario` |
| Voce | `<indirizzo del foglio dell'autore>?voce=nuovi-eventi` |

1. **`public/coppia/impostazioni.ts` (nuovo)**: la tabella dell'albero qui sotto, le funzioni pure (voci visibili per una persona, voce di un indirizzo) e il disegno di radice e rami.
2. **Aggancio in `leaf.ts`**: con `?voce=` si disegnano solo le sezioni di quella voce, che possono venire da fogli diversi. Strada più corta: passare un foglio derivato `{ ...foglio, id, labelKey: <titolo>, descriptionKey: undefined, module: undefined }` (`t()` restituisce com'è una chiave che non conosce) e le sezioni della voce. Così spariscono da soli la riga di stato, i titoli «Per me / Per la famiglia» e i segnalibri interni. Ogni sezione va filtrata per foglio visibile e per `adminOnly`.
3. **Aggancio in `shell/index.ts`**: al posto dell'elenco dell'autore la nostra radice o il ramo; profondità radice 0, ramo 1, voce 2; `swapRegion` con direzione +1 scendendo e -1 risalendo, testata compresa. Nessun ripristino dell'ultimo foglio visitato: la voce della barra apre sempre la radice.
4. **Larghezza**: a ogni larghezza una sola colonna, senza la barra laterale delle impostazioni (nascosta con il CSS: `isSplit()` se ne accorge da solo). La barra laterale dell'app resta.
5. **Parti di una sezione**: tre sezioni dell'autore (`personal-account`, `personal-appearance`, `personal-notifications`) vanno divise fra più voci. Metti `data-voce="<id>"` sul contenitore e nascondi in `nuova.css`, con `:has()`, solo le parti elencate sotto. Non nascondere mai avvisi, errori e parti non elencate. I campi nascosti restano nel documento: la regione imposta anche valuta e formati e deve continuare a farlo.

## L'albero

`*` = solo amministratori (lo decide già `adminOnly`). Le sezioni sono gli `id` di `SETTINGS_SECTIONS`. Un ramo con una sola voce visibile si apre direttamente sulla voce; un ramo senza voci visibili non si mostra. Fra parentesi la riga secondaria.

**Radice**: ricerca (`cerca()`), riga della persona con avatar, nome e «Account, password e accessi» verso il ramo Account, poi riquadri su due colonne:
- *Sezioni*: Oggi, Calendario, Casa, Finanze
- *Applicazione*: Dispositivo, Famiglia, Funzioni, Sistema
- *Assistenza*: Guida, Novità, Esci (stesse azioni di `pages/profilo/index.ts`)

| Ramo | Voce (riga secondaria) | Sezioni |
|---|---|---|
| Account | Dati personali (Nome, foto, colore, contatti) | `personal-account`, parte |
| | Password e accesso (Password, due fattori, passkey, SSO) | `personal-account`, parte |
| | Altri dispositivi (Accessi attivi) | `personal-account`, parte |
| Oggi | Meteo (Posizione personale e della famiglia) | `personal-weather`, `admin-weather`* |
| | Scadenze* (Durata di quelle superate) | `modules-countdowns` |
| Calendario | Nuovi eventi (Assegnazione, calendario, promemoria) | `personal-calendar` |
| | Calendari in abbonamento (Iscrizioni ICS e importazione) | `personal-calendar-subscriptions` |
| | Esportazione (Eventi e compleanni in altre app) | `personal-feeds`, `feed-birthdays` |
| | Settimana e festività* (Primo giorno, durata, vacanze) | `modules-calendar` |
| | Account collegati* (Google, Apple, Outlook, CalDAV) | `sync-calendar` |
| Finanze | Finanze* (una pagina sola) | `personal-appearance` parte valuta, `options-budget` |
| Dispositivo | Tema (Sistema, chiaro o scuro) | `personal-appearance`, parte |
| | Lingua (Lingua dell'interfaccia) | `personal-appearance`, parte |
| | Notifiche (Avvisi su questo dispositivo) | `personal-notifications`, parte |
| | Installazione e schermo (App, modalità parete, salvaschermo) | `personal-device`, `device-display` |
| Famiglia | Membri* (Persone, inviti, due fattori) | `admin-family` |
| | Ruoli e autorizzazioni* (Accesso per ruolo e per persona) | `admin-permissions` |
| | Regione e formati (Fuso orario, date, lingua dei dati) | `personal-appearance`, parte |
| | Canali di notifica* (Canali esterni della famiglia) | `personal-notifications`, parte |
| | Tablet da parete* (Dispositivi associati) | `admin-displays` |
| Funzioni | Funzioni attive* (Attivazione per tutta la famiglia) | `modules-active` |
| | Ordine e visibilità (Funzioni visibili nelle sezioni) | `modules-navigation` |
| | Colori delle funzioni (Un colore per ogni funzione) | `personal-appearance`, parte |
| | Estensioni* (Aggiunta da GitHub o da file ZIP) | `modules-install` |
| Sistema | Backup e ripristino* (Copie manuali, automatiche e su cloud) | `admin-backup` |
| | Email* (Server di invio) | `admin-email` |
| | Immich* (Foto per il salvaschermo) | `admin-immich` |
| | Accesso API* (Token di accesso) | `admin-api` |
| | Versione e diagnostica* (Nome dell'app, versione, licenza) | `admin-system` |

Nel ramo **Funzioni**, sotto le voci: le impostazioni delle estensioni installate (fogli `extension-*`, una riga ciascuna) e il gruppo «Funzioni non attive» oggi in Profilo (`righeDisponibili()`). Il testo `chiedi` in `parole.ts` nomina «dalla sezione Profilo»: diventa «dalle Impostazioni».

**Casa** è un ramo con sottorami, a riquadri: *Organizzazione* (Attività, Turni, Documenti), *Cucina e spesa* (Cucina), *Abitazione* (Pulizie, Raccolta rifiuti, Inventario), *Persone* (Contatti, Salute, Ricompense).

| Sottoramo | Voce (riga secondaria) | Sezioni |
|---|---|---|
| Attività | Nuove attività (Visibilità, modifica, promemoria) | `personal-tasks` |
| | Elenco* (Sottoattività e autore) | `options-tasks` |
| | Promemoria CalDAV* (Elenchi collegati e assegnazioni) | `sync-reminders` |
| Turni | Promemoria e ore (Avvisi, straordinari, ore settimanali) | `personal-schedule` |
| | Esportazione (Turni in altre app) | `feed-schedule` |
| | Modelli* (Turni di avvio rapido) | `options-schedule` |
| Documenti | Cartelle dinamiche (Raccolte automatiche per etichetta) | `documents-live-folders` |
| | Archivio* (WebDAV e Google Drive) | `documents-storage` |
| | Gestione documentale* (Collegamento a Paperless) | `documents-dms` |
| Cucina | Cucina* | `modules-kitchen` |
| Pulizie | Pulizie* | `options-housekeeping` |
| Raccolta rifiuti | Raccolta rifiuti | `feed-waste` |
| Inventario | Inventario | `feed-inventory` |
| Contatti | Contatti* | `sync-contacts` |
| Salute | Viste e visibilità (Ciclo, prevenzione, condivisione) | `personal-health` |
| | Esportazione (Ciclo in altre app) | `feed-cycle` |
| | Ciclo per la famiglia* (Attivazione della vista) | `options-health` |
| | Tipi di prevenzione* (Elenco dei controlli) | `modules-health` |
| Ricompense | Ricompense* | `modules-rewards` |

Nei rami a righe le voci personali e quelle comuni stanno in due gruppi, «Personali» e «Per la famiglia», secondo `scope`; se ce n'è uno solo, nessun titolo. Meteo è personale; Regione e formati, dentro Famiglia, non richiede titoli.

**Che cosa mostra ogni parte** (il resto dell'elenco si nasconde):
- `personal-account`: *Dati personali* = carta con `#profile-form`. *Altri dispositivi* = carta dei dispositivi collegati e `#logout-others-btn`. *Password e accesso* = tutte le altre carte (password, passkey, due fattori, modifiche all'accesso, SSO). `#logout-btn` nascosto ovunque: «Esci» è nella radice.
- `personal-appearance`: *Tema* = sezione con `#theme-toggle`. *Lingua* = riga di `#locale-select`. *Regione e formati* = sezione della regione senza la riga di `#currency-select`, più la riga di `#data-language-select`; chi non è amministratore continua a vedere la valuta in sola lettura. *Finanze* = solo la riga di `#currency-select`. *Colori* = sezione con `#module-colors-group`.
- `personal-notifications`: *Notifiche* = sezione con `#push-toggle`. *Canali* = `#notification-channels-section`.

## Indirizzi e ricerca

- Ogni indirizzo di impostazioni senza `voce` porta alla voce giusta, in `deviato()` o accanto, valido anche per avvio, ricarica, Indietro e collegamenti interni: prima `movedSettingsUrl`; poi `section`; poi `option` (per le sezioni divise serve la tabella opzione, voce); se il foglio ha una sola voce visibile, quella; altrimenti il ramo. Gli altri parametri (`option`, `section`, `sync_ok`, `sync_error`) restano. Se la voce non è visibile per la persona: radice.
- `/settings?sync_ok` e `?sync_error` continuano ad aprire Account collegati con l'avviso. `/profilo` e `/settings?view=...` portano alla radice.
- La ricerca globale trova ancora ogni opzione, la apre nel suo unico posto e sotto il risultato mostra il percorso, per esempio «Calendario › Nuovi eventi» (`shell/router/search-palette.ts`, aggancio breve).
- Controlla uno per uno i collegamenti interni: `utils/first-steps.ts`, `pages/dashboard/tiles/family.ts`, `pages/calendar/local-calendars.ts`, `pages/health/views/cycle-history.ts`, `utils/health-person-switcher.ts`, `shell/router/nav-update.ts`, `shell/router/render-page.ts`, `personal-appearance/device-display.ts`.
- Indietro del telefono e freccia in testata risalgono di un livello. Aprendo una voce da un collegamento diretto, la freccia porta al ramo, o al livello sopra se il ramo si apre direttamente.

## Barra e pagina Casa

- In `sezioni.ts` la quinta voce diventa `{ path: '/settings', module: 'settings', navId: 'impostazioni', label: 'Impostazioni', icon: 'settings' }`. Salute (`health`) e Ricompense (`rewards`) passano a `casa`. Via la pagina `profilo`, la sua rotta e la riga in `DESIGN.md`; via da `parole.ts` le parole non più usate.
- A 360 px «Impostazioni» deve stare su una riga nella barra: riduci il corpo di tutte e cinque le etichette sotto i 400 px, non meno di 11 px. Se non basta, segnalalo.
- Pagina **Casa** (`public/pages/casa/index.ts`), come `C-pagina-casa.png`: riquadri su due colonne con icona e nome, in quattro gruppi: Organizzazione (Attività, Note, Turni, Documenti), Cucina e spesa (Cucina, Spesa), Abitazione (Pulizie, Raccolta rifiuti, Inventario), Persone (Contatti, Compleanni, Salute, Ricompense). Estensioni e funzioni senza gruppo in «Altre funzioni», in fondo. Dentro ogni gruppo vale l'ordine scelto dalla famiglia; un gruppo vuoto non si mostra.

## Aspetto (misure in px CSS)

- **Testata di rami e voci**: freccia di ritorno, percorso piccolo («Impostazioni › Casa»), titolo. Padding verticale `--space-4`; percorso `--type-secondary`, `--line-height-tight`, `--color-text-secondary`, su una riga con puntini; stacco percorso-titolo `--space-1`; titolo `--type-page-title-mobile` (30). Freccia: bersaglio `--target-lg` (48 x 48), icona `--icon-lg`, centrata sul blocco di testo, margine iniziale `calc(-1 * var(--space-4))`. Altezza circa 90. Fondo pieno `--color-bg`, nessun filo sotto. Carattere Jost come in Casa. Titoli lunghi su due righe, mai tagliati.
- **Testata della radice**: quella di `telaio()`, altezza 64, `h1` figlio diretto di `.page-toolbar`.
- Un solo `h1` per pagina, con il nome della voce; il titolo dell'autore non deve comparire due volte.
- Non aggiungere `env(safe-area-inset-top)`: nell'app installata lo mette già `.app-shell`.
- **Ritmo**: `--space-3` fra testata e contenuto; `--space-6` fra i gruppi; `--space-3` fra titolo del gruppo e scheda; `--space-3` fra i riquadri. Vale anche per la pagina Casa.
- **Riquadro**: altezza minima 56, padding 8 x 10, icona 36, nessuna seconda riga, icona e nome sempre affiancati (`flex-wrap: nowrap`); pressione come le altre schede.
- A 412 x 915 radice e pagina Casa stanno sopra la barra senza scorrere (fondo a circa 785 e 793, barra a 843).

## Prove da aggiungere in `test/test-coppia.js`

1. Ogni sezione di `SETTINGS_SECTIONS` è in almeno una voce; quelle non divise in una sola; una sezione nuova dell'autore fa fallire la prova.
2. Ogni opzione porta a una sola voce, che contiene la sua sezione.
3. Un membro non amministratore non vede voci, rami o riquadri riservati; i rami vuoti spariscono.
4. Tabella di indirizzi vecchi e nuovi, compresi `sync_ok`, `option`, `/profilo` e quelli in `MOVED_SETTINGS_PATHS`; un indirizzo con `voce` non viene deviato (nessun ciclo).
5. Senza il segno della vista nuova, tutto come l'autore.

Aggiorna le prove esistenti che nominano `profilo`. Le prove `test:settings-*-browser` dell'autore vedono la nuova interfaccia: elenca quali diventano rosse e perché, senza modificarle.

Nel browser, con `luca` e con `anna`: ogni voce si apre e salva; cambio di regione e poi di valuta; cambio di lingua; uscita con modifiche non salvate (l'avviso dell'autore deve comparire); ricarica su una voce; Indietro da ogni livello.

Aggiorna anche `coppia/STATO.md` con una consegna breve.

## Resoconto finale

Differenze rispetto a questo testo e perché; voci provate; che cosa non è stato verificato; esito delle prove (numeri); commit inviato; schermate a 412 px di radice, Casa, Calendario, Nuovi eventi, Finanze e della pagina Casa.
