# Stato del fork

Storia fino al 26/12/2026: `coppia/_archivio/STATO-2026-12-26.md`.

## Consegna 2026-12-29 (thread «Velocizzare e ripulire il codice di Yuvomi»)
- Stato: versione 2.104.0 dell'autore, database allo schema 334 (una versione più vecchia non lo riapre: per tornare indietro serve una copia dei dati di prima).
- Checklist:
  - [x] 2.104.0 unita (9 conflitti) e interfaccia adattata: sezioni nuove nelle Impostazioni (feed del piano pasti, ordine dei nomi dei contatti, testo più grande, riepilogo del giorno), testo più grande anche nelle pagine del fork, entrata di budget collegata a un rimborso, numeri e indirizzi multipli nell'importazione
  - [x] aggiornamento 300 → 334 su un database cifrato finto: dati invariati, la versione vecchia rifiuta di aprirlo
  - [x] revisione in contesto pulito (Opus): solo punti minori, corretti
  - [x] unione in `vista-semplice` (PR 21) e installazione
  - [ ] prova sui telefoni veri (Android e iPhone): tastiera aperta, gesto Indietro, margine in basso, scorrimento delle Note, foto di uno scontrino, tema scuro
  - [x] riquadri bianchi al cambio di sezione, risposta della barra, Calendario (PR 22, 29/12)
  - [ ] prova sul telefono Android di PR 22 e PR 18: niente riquadri bianchi, scorrimento fluido in Finanze
  - [x] Finanze con l'aspetto «Luce» (scelta del proprietario, 29/12), PR 18, riallineata alla 2.104.0: una macchia azzurra e una viola dietro le schede, grandi quanto il versato; barre trasparenti; comandi in riga; voci della barra larghe quanto la scritta. Testo di Finanze alle misure delle altre sezioni (richiesta del proprietario, 29/12). Catena intera nel cloud 827 su 828 (rossa `test:system-diagnostics`, nome corto della macchina); WebKit e Chrome sul Mac mini prima del riallineamento. Unita con il sì del proprietario (29/12), dopo la PR 22
  - [x] animazioni (PR 23), unite con il sì del proprietario (29/12)
  - [ ] prova delle animazioni sui telefoni; WebKit non provato
  - [ ] importazione unica (PR 19, unita il 29/12): prova con l'esportazione vera del proprietario, solo sulla sua installazione
  - [ ] proposta del backup cifrato all'autore (decisione 12): solo con il sì del proprietario; prima leggere perché l'autore ha chiuso le issue 2518 e 2522
  - [ ] Finanze, passi con un sì ancora da avere: resoconto del mese, movimenti della banca (l'autore ha ora l'importazione di un file della banca, da guardare prima), risparmi; poi Oggi, Calendario e Profilo
- Già verificato (non rifare): ripristino vero del backup cifrato da Google Drive (28/12); catena intera sulla 2.104.0 (828 passi: `test:system-diagnostics` rossa per il nome corto della macchina di prova, altre quattro corrette e rifatte da sole) e prove nel browser del 29/12, senza rossi nuovi dovuti all'unione (sotto, «Prove dell'autore»); PindotUI 2026.12.14 in `coppia/pindot`.
- Prossimo passo: una sola installazione (PR 18, 20, 22 e 23) e la prova sui telefoni.

## Come è fatto e limiti noti

### Prove dell'autore
- Due righe nostre nelle sue prove: `test-health-fasting-nav.js` salta i fogli `/coppia/` di `index.html`; `test-large-text.js` esegue `theme-init.js` senza il blocco coppia, che ridipinge la barra di stato.
- Prove nel browser rosse anche sull'app dell'autore senza modifiche (ambiente di prova): `budget-series-edit`, `metric-tile-fit`, `schedule-field-row`, `shopping-ticked`, `page-fab-docked`, `kitchen-tabs-fit`, tre casi di `dashboard-surface`.
- Rosse per l'interfaccia del fork, uguali prima della 2.104.0: `toast-dialog`, `dialog-a11y`, `budget-head-fit` e un caso di `dashboard-surface` (`/budget` porta a Finanze), `ko-layout`, `router-shell`, il secondo tocco di `document-guards`; in `paperless-folders` cambia l'indirizzo delle impostazioni (con `?voce=cartelle-dinamiche` passa).
- Prove nuove della 2.104.0 che cercano voci assenti dalla barra a cinque sezioni: un caso di `router-shell` (foglio «Altro»), uno di `live-updates` (voce Note; navigando dal codice passa).
- Difetto di contrasto precedente, non corretto: in tema chiaro «accesso completo» in `settings/admin-permissions` è a 3,78:1.

### PindotUI
- `coppia/pindot/` è la copia di `strumenti/copia.sh`, mai modificata a mano; `coppia/pindot-pagine.mjs` ne ricava `public/coppia/pindot-pagine.css` (pezzi solo dentro `.pz`) e copia caratteri e licenze in `public/coppia/pindot/`; `public/coppia/nuova.css` porta colori e forme sulle variabili dell'autore.
- Versione nuova: `copia.sh coppia`, poi `node coppia/pindot-pagine.mjs`, `git add -f coppia/pindot public/coppia/pindot` (il `.gitignore` dell'autore esclude i `.txt`, cioè le licenze), `npm run test:coppia`, `node --test test/test-old-browser-fallbacks.js test/test-frontend-audit.js`. Se quest'ultima segnala una variabile senza definizione, la libreria la definisce su `html`, che resta fuori: aggiungerla a `LASCIATI` in `pindot-pagine.mjs`.
- Tinte: verde fatto, arancio attenzione, rosa mancante, mai per una persona o una categoria; per quelle azzurro, giallo, viola, acqua. Le persone sono azzurro e viola (`--coppia-a`, `--coppia-b` in `nuova.css`).
- La sezione che si apre cresce in altezza solo dove c'è `interpolate-size`; altrove il contenuto entra in dissolvenza.
- Jost non ha il cirillico: il russo usa il carattere di sistema. Il tema scuro è ricavato dalla modalità «buio». La barra delle sezioni resta quella dell'autore ridisegnata, sempre intera (gancio in `shell/router/viewport.ts`).
- La barra laterale (da 1024 px) è quella dell'autore con righe da 40 px, testo da 16, icone da 20 e voce scelta piatta, in `nuova.css`; con più contrasto richiesto resta il bordo dell'autore. PindotUI non ha una barra laterale.
- `public/coppia/manifest.webmanifest` è il manifesto dell'autore senza colori: la barra dei gesti di Android segue il tema (PR 11).

### Attese (28/12/2026)
- Il router dell'autore chiedeva al server il foglio della pagina a ogni cambio di sezione e fino alla risposta teneva ferma la pagina di prima. `public/coppia/fogli.ts` tiene nel documento, spenti con `sheet.disabled`, i fogli già caricati. Chi cerca un foglio nel documento deve saltare quelli spenti: due agganci, in `component-style.ts` e `pages/tasks/index.ts`; riallineando, cercare usi nuovi di `styleSheets` e `link.sheet`.
- Finanze riparte da ciò che ha mostrato l'ultima visita, solo in memoria e per lo stesso utente; saldo, spese fisse ed elenco restano `inert` finché il server non risponde, così nessun pagamento parte da un saldo vecchio.
- Limite: la prima apertura di ogni pagina dopo l'avvio aspetta ancora la rete.
- 29/12: nella nuova interfaccia il cambio di sezione non passa più da una View Transition (`render-page.ts`, `!vistaNuova()`). In un video di Chrome su Android le immagini di barra, indicatore e pulsante apparivano bianche nel primo fotogramma; nel browser simulato non si riproduce, quindi la conferma è solo sul telefono. Restano con la transizione i passaggi fra i livelli delle Impostazioni (`content-swap.ts`): se lì torna il bianco, la causa è la stessa.
- La barra segna la sezione al fotogramma dopo il tocco, senza aspettare la pagina. Le prime righe entrano con la pagina; da sole soltanto se a fine entrata c'erano ancora i segnaposto (`data-attesa`, `stagger.ts`), mai sopra una vista già piena. Gli stati vuoti non hanno un'entrata propria (`empty-state.ts`).
- Il Calendario, in Mese e Agenda, riparte dalla vista lasciata (`public/coppia/calendario.ts`), solo in memoria e `inert` fino ai dati; non dopo Indietro, con un indirizzo che apre una voce, o con il mese chiuso su una settimana. Giorno e Settimana si aprono sull'ora e ne restano fuori. I segnaposto aspettano 200 ms.

### Movimento (29/12/2026)
- `public/coppia/movimento.ts`: la pagina nuova entra dal lato in cui sta, 8% della larghezza fra le sezioni della barra e 24% entrando in una pagina o tornando indietro, come nelle Impostazioni; 250 ms, da 0,4 di opacità, leggibile e toccabile dal primo fotogramma. Solo `element.animate` su opacità e spostamento: mai una View Transition né un `view-transition-name` (riquadri bianchi, sopra). La pagina di prima sparisce di netto.
- Da 1024 px, e con «riduci movimento», solo la dissolvenza. Nessuna entrata all'avvio, fra le schede della cucina, o se il gesto Indietro del sistema ha già mosso la pagina (`hasUAVisualTransition`).
- L'indicatore della barra scorre dal tocco (`nav-update.ts`): lo muove il compositore, quindi non si ferma mentre la pagina si costruisce.
- In Finanze la voce appena registrata entra e le altre le fanno posto (`redrawList`); non al ritorno nell'app né con «Mostra altre».

### Finanze
- `/budget` senza scheda apre Finanze, quindi anche il promemoria di un abbonamento; la scheda «Divisione» dell'autore, ricaricata, torna a Finanze.
- Uno scontrino tolto, o caricato e poi abbandonato, resta in Documenti; per allegare serve il permesso Documenti; un documento già presente si collega solo dalla pagina dell'autore.
- Una spesa fissa che scade oggi si registra al giro orario del server; due telefoni che sospendono nello stesso istante possono annullarsi a vicenda.

- Luce: le macchie sono lo sfondo di `.app-content` (`[data-luce]`, `--luce-a`, `--luce-b` da `accendi` in `pages/finanze/index.ts`), solo con due persone. L'autore vieta ogni sfocatura dentro la pagina che scorre (`glass.css`, schermo bianco su telefoni): eccezione unica, la barra in alto, con `data-vetro`. Se una pagina resta bianca scorrendo, togliere prima quella. Con meno trasparenza, più contrasto o senza `backdrop-filter` tutto torna pieno.
### Importazione
- `public/coppia/importa/`: `zip.ts` legge lo zip nel browser, `trova.ts` riconosce i file dal contenuto e propone la sezione, `salva.ts` manda un elemento alla volta con una chiave per richiesta e annulla, `foto.ts` mostra le foto nelle note, `pagina.ts` è la schermata. Nessuna aggiunta al server.
- Le foto di una nota stanno in Documenti, cartella «Note»; la nota finisce con un collegamento per foto (`/documents?open=ID`), che `foto.ts` toglie dal testo e mostra come miniatura. Nel modulo di modifica i collegamenti si vedono.
- L'ultima importazione è scritta in `localStorage`: si annulla solo dallo stesso dispositivo. Gli eventi `.ics` non si annullano, etichette e cartella restano.
- Limiti: spesa, calendario e contatti sono visibili a tutti; niente registrazioni vocali né disegni di Keep; una nota di sole foto non si riconosce come già presente; la miniatura carica la foto intera.

### Backup cifrato
- `server/services/backup-recovery.js` cifra e apre (age, ML-KEM-768 + X25519; sul server resta solo la chiave pubblica, la chiave del database viaggia nel file); `backup-google-drive.js` carica, confronta l'MD5 e tiene 30 copie; indirizzi in `server/routes/backup-cloud.ts`; schermata in `public/coppia/backup-cloud.ts`. Con una chiave di recupero anche le copie WebDAV partono cifrate. Prova: `npm run test:backup-cloud`.
- Aprire una copia senza Yuvomi: `age -d -i chiave.txt FILE.db.age | tail -n +2 > yuvomi.db` (age 1.3 o più recente); la prima riga del file aperto porta la chiave del database (`databaseKey`).
- Credenziali Google: progetto in modalità Personal (`console.cloud.google.com/auth/overview/personal`), client «Web application», Drive API attiva; niente scadenza dopo 7 giorni, si collega solo l'account che ha creato il progetto. Un indirizzo `ts.net` è accettato.
- Per accenderlo: `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`, `GOOGLE_DRIVE_REDIRECT_URI` sul server, senza `BACKUP_ENABLED=false`.
- Limiti: oltre `BACKUP_UPLOAD_LIMIT` (100 MB se non impostato) una copia si carica ma per ripristinarla va alzato quel limite; il ripristino parte da un file scaricato da Drive; `server/check-backup.js` e il ripristino da riga di comando non leggono i `.age`; una copia precedente alla sostituzione della chiave vuole la chiave precedente.
- ATTENZIONE: una copia ripristinata su un'installazione di prova porta con sé l'accesso a Drive e il caricamento acceso; se lì ci sono le credenziali Google, spegnerlo subito o carica nella stessa cartella.

## Decisioni
| n | data | tema | decisione | nota |
|---|---|---|---|---|
| 1 | 2026-12-22 | direzione | Prima le migliorie all'autore, il resto nel fork | scelta del proprietario |
| 2 | 2026-12-22 | uso | Davanti calendario, soldi e spesa; l'interfaccia deve anche far scoprire il resto | parole del proprietario |
| 3 | 2026-12-22 | aspetto | Approvata la seconda versione del mockup | |
| 4 | 2026-12-23 | Vista semplice | Interruttore per telefono, spento di partenza, senza toccare server e database | |
| 5 | 2026-12-24 | progetto | Il fork ha un progetto Claude suo | |
| 6 | 2026-12-24 | interfaccia | Si può ripensare del tutto; le funzioni si riordinano, non si tolgono | parole del proprietario |
| 7 | 2026-12-24 | aspetto | «Due colori»: un colore per persona, verde per il resto | |
| 8 | 2026-12-24 | testi | Mai colloquiali, registro neutro | |
| 9 | 2026-12-24 | ordine | Prima struttura e Finanze | |
| 10 | 2026-12-25 | aspetto | PindotUI al posto di «Due colori» | scelta del proprietario |
| 11 | 2026-12-25 | interfaccia | Una sola interfaccia, quella nuova, anche nel fork; proporla all'autore | parole del proprietario; supera la 4 per l'interruttore |
| 12 | 2026-12-25 | backup | Backup cifrato su cloud prima nel fork, poi proposta all'autore; Google Drive per primo | eccezione alla regola di non toccare server e dipendenze, solo per questa funzione |

## PR aperte all'autore
| PR | che cosa | ramo |
|---|---|---|
| [3615](https://github.com/ulsklyc/yuvomi/pull/3615) | il menu del gruppo di spese si apre sul telefono | `fix/split-menu-phone` |
| [3616](https://github.com/ulsklyc/yuvomi/pull/3616) | un messaggio d'errore non stringe più i campi accanto | `fix/form-error-layout` |
| [3617](https://github.com/ulsklyc/yuvomi/pull/3617) | toccare un promemoria apre la pagina giusta | `fix/reminder-tap-target` |
| [3618](https://github.com/ulsklyc/yuvomi/pull/3618) | parole italiane distinte per spesa, spese e aiuto in casa | `fix/i18n-italian-words` |
| [3619](https://github.com/ulsklyc/yuvomi/pull/3619) | il pulsante + offre solo i moduli accesi | `fix/fab-disabled-modules` |
| [3620](https://github.com/ulsklyc/yuvomi/pull/3620) | il saldo aperto si vede anche se è l'unico riquadro | `fix/dashboard-lone-balance` |

Già unita: [3303](https://github.com/ulsklyc/yuvomi/pull/3303), traduzioni in italiano e russo (14/12). Quando una di queste entra in una versione, il riallineamento la porta qui da solo.

Di altri, ma utili a noi: 3540 (colore e tema scuro nell'app Android) e 3517 (un segno per persona nel mese).

## Seconda serie, da proporre
- Doppio tocco su Salva in una spesa o in un pagamento: registra due volte. Correzione sul ramo `fix/split-double-submit`; la PR si apre a mano dal link compilato (file del progetto Claude).
- Riaprire una spesa a percentuale o a quote e salvarla senza cambiare nulla può spostare un centesimo: stessa formula nella finestra dell'autore, da riprodurre lì.
Punti visti nella 2.101.0; ricontrollarli sul codice di oggi, perché l'autore sta riscrivendo molte parti.
- Dati aggiornati quando l'app torna in primo piano, sul modello di `dashboard/session/start.ts`.
- Gesto Indietro che chiude le finestre aperte (`pushOverlay`).
- Nomi lunghi nel budget (`budget.css`).
- Ordine dei moduli (`module-order.ts`).

Limiti noti dell'app: Divisione e Budget sono registri separati (issue 2593), i conti non hanno un proprietario (3169).

## Riallineare a una versione nuova
1. `git fetch https://github.com/ulsklyc/yuvomi.git tag <versione>` e unire il tag in `vista-semplice`. L'ultimo unito è `v2.104.0`.
2. Guardare gli agganci uno per uno: `grep -rn coppia public`.
3. `npm run build`, `npm run typecheck`, `npm run lint`, `npm run test:coppia`, poi la catena intera e le prove nel browser.
4. Da guardare anche senza conflitti: sezioni nuove dentro un foglio di impostazioni diviso (`nuova.css` nasconde per sezione: così il riepilogo del giorno era sparito), regole nuove dell'autore che il CSS del fork scavalca, rotte nostre rispetto alle regole di accesso nuove (`requireAppoint` in `backup-cloud.ts`).
5. Solo dopo, unire: l'immagine si pubblica da sola. Se cambia lo schema del database, provarla prima su una copia finta.
