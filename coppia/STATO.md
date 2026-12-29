# Stato del fork

Storia fino al 26/12/2026: `coppia/_archivio/STATO-2026-12-26.md`.

## Consegna 2026-12-29 (thread «Aggiornare PindotUI alla 2026.12.14»)
- Stato: versione 2.102.0 dell'autore, database allo schema 300 (la 2.101.1 non lo riapre). Dentro: interfaccia unica con PindotUI 2026.12.14, Impostazioni ad albero e Casa a riquadri, animazioni corrette, Finanze con saldo, scontrini e spese fisse, backup cifrato su Google Drive, immagine pubblicata a ogni unione.
- Checklist:
  - [x] 2.102.0 unita con la PR 12 e pubblicata; prove nell'archivio, prima consegna
  - [x] 2.102.0 installata il 26/12, schema 300, migrazioni senza errori
  - [x] backup cifrato: copie automatiche su Google Drive verificate il 26 e il 27/12; il 28/12 la copia del 27/12 si è ripristinata con la sola chiave di recupero su un'installazione separata, database integro, schema 300
  - [x] attese nel cambio di sezione e in Finanze tolte (28/12): PR 16, unita il 29/12; catena intera 773 su 773 e motore di Safari sul Mac mini, 29/12
  - [ ] proposta del backup cifrato all'autore (decisione 12): solo con il sì del proprietario; prima leggere perché l'autore ha chiuso le issue 2518 e 2522
  - [x] PindotUI dalla 2026.12.7 alla 2026.12.9 (`4fb163f`): nessun cambiamento visibile, i pezzi nuovi (miniature, ricerca con le parole, riepilogo) sono nel foglio ma nessuna pagina li usa
  - [x] PindotUI 2026.12.14 (`6b69157`): copia aggiornata; apertura delle Spese fisse affidata alla libreria; colore della seconda persona da arancio a viola (scelta del proprietario, 29/12), perché l'arancio ora vuol dire attenzione; PR 17, unita con il sì del proprietario (29/12). Catena sul Mac mini 772 su 773; `test:user-deactivation` rossa una volta con la macchina molto carica, verde rifatta da sola. WebKit 27.2 e Chrome 159: stesse schermate della base salvo il colore della seconda persona (provato in giallo, poi portato a viola), apertura e chiusura in altezza
  - [~] Finanze con l'aspetto «Luce» (scelta del proprietario, 29/12): una macchia azzurra e una viola dietro le schede, grandi quanto il versato; barre trasparenti; comandi in riga; voci della barra larghe quanto la scritta. PR nel fork, da unire con il sì del proprietario. Mancano la fluidità su un Android vero e la catena intera sul Mac mini
  - [~] Importazione unica (29/12): pagina in Impostazioni, gruppo Applicazione; scritta e provata in Chromium con dati inventati, telefono e computer. Mancano: sì del proprietario all'unione, prova con la sua esportazione sulla sua installazione
  - [~] prova sui telefoni veri, Android e iPhone: tastiera aperta, gesto Indietro, margine in basso su iPhone, scorrimento delle Note, foto di uno scontrino, tema scuro
  - [ ] Finanze, passi con un sì ancora da avere: resoconto del mese, movimenti della banca (serve un file di esempio), risparmi; poi Oggi, Calendario e Profilo
- Già verificato (non rifare): ripristino vero del backup cifrato da Google Drive (28/12); catena intera del 26/12 sulla 2.102.0, 773 passi, uno rosso corretto e rifatto; aggiornamento 297 → 300 su un database cifrato finto; ripristino di una copia `.age` della 2.101.1; PindotUI 2026.12.9 a confronto con la 2026.12.7 su undici schermate, telefono chiaro e scuro e computer, stesse misure e stessi stili per ogni elemento.
- Decisioni nuove: nessuna
- Proposte aperte: nessuna
- Prossimo passo: prove sui telefoni veri.

## Come è fatto e limiti noti

### PindotUI
- `coppia/pindot/` è la copia di `strumenti/copia.sh`, mai modificata a mano; `coppia/pindot-pagine.mjs` ne ricava `public/coppia/pindot-pagine.css` (pezzi solo dentro `.pz`) e copia caratteri e licenze in `public/coppia/pindot/`; `public/coppia/nuova.css` porta colori e forme sulle variabili dell'autore.
- Versione nuova: `copia.sh coppia`, poi `node coppia/pindot-pagine.mjs`, `git add -f coppia/pindot public/coppia/pindot` (il `.gitignore` dell'autore esclude i `.txt`, cioè le licenze), `npm run test:coppia`, `node --test test/test-old-browser-fallbacks.js test/test-frontend-audit.js`. Se quest'ultima segnala una variabile senza definizione, la libreria la definisce su `html`, che resta fuori: aggiungerla a `LASCIATI` in `pindot-pagine.mjs`.
- Tinte: verde fatto, arancio attenzione, rosa mancante, mai per una persona o una categoria; per quelle azzurro, giallo, viola, acqua. Le persone sono azzurro e viola (`--coppia-a`, `--coppia-b` in `nuova.css`).
- La sezione che si apre cresce in altezza solo dove c'è `interpolate-size`; altrove il contenuto entra in dissolvenza.
- Jost non ha il cirillico: il russo usa il carattere di sistema. Il tema scuro è ricavato dalla modalità «buio». La barra delle sezioni resta quella dell'autore ridisegnata, sempre intera (gancio in `shell/router/viewport.ts`).
- `public/coppia/manifest.webmanifest` è il manifesto dell'autore senza colori: la barra dei gesti di Android segue il tema (PR 11).

### Attese (28/12/2026)
- Il router dell'autore chiedeva al server il foglio della pagina a ogni cambio di sezione e fino alla risposta teneva ferma la pagina di prima. `public/coppia/fogli.ts` tiene nel documento, spenti con `sheet.disabled`, i fogli già caricati. Chi cerca un foglio nel documento deve saltare quelli spenti: due agganci, in `component-style.ts` e `pages/tasks/index.ts`; riallineando, cercare usi nuovi di `styleSheets` e `link.sheet`.
- Finanze riparte da ciò che ha mostrato l'ultima visita, solo in memoria e per lo stesso utente; saldo, spese fisse ed elenco restano `inert` finché il server non risponde, così nessun pagamento parte da un saldo vecchio.
- Limite: la prima apertura di ogni pagina dopo l'avvio aspetta ancora la rete.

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
1. `git fetch https://github.com/ulsklyc/yuvomi.git tag <versione>` e unire il tag in `vista-semplice`. L'ultimo unito è `v2.102.0`.
2. Guardare gli agganci uno per uno: `grep -rn coppia public`.
3. `npm run build`, `npm run typecheck`, `npm run lint`, `npm run test:coppia`, poi la catena intera e le prove nel browser.
4. Solo dopo, unire: l'immagine si pubblica da sola. Se cambia lo schema del database, provarla prima su una copia finta.
