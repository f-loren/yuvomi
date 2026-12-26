# Stato del fork

## Consegna 2026-12-26 (thread «Unire le novità della versione 2.102.0») · IN CORSO
- Stato: ramo `claude/project-thread-72z270` sopra `vista-semplice` (`4d2009f52`), con il tag `v2.102.0` dell'autore unito. Database dallo schema 297 al 300: dopo l'installazione la 2.101.1 non riapre più quel database.
- Lavoro di Gemini del 26/12, già in `vista-semplice`: PR 8 (impostazioni ad albero, Casa a riquadri), 9 (animazioni e comandi di Finanze), 10 (rotazione del telefono, manifesto sempre aggiornato), 11 (barra dei gesti di Android secondo il tema).
- Checklist:
  - [x] unione: 8 conflitti; gli agganci del backup cifrato sono passati in `admin-backup/{database-key,restore,scheduler}.ts`, il dettaglio di Finanze in `/components/detail-view/index.ts`
  - [x] compilazione, typecheck, lint, `test:coppia`, `test:backup-cloud`
  - [x] schermate prima e dopo, 32 pagine sul telefono e 16 sul computer e nel tema scuro: uguali, tranne Impostazioni › Finanze, che ha la voce nuova «Giorno di inizio del mese di bilancio»
  - [x] aggiornamento 297 → 300 su un database cifrato finto: stesso numero di righe in ogni tabella; ripristino dall'app di una copia `.age` presa dalla 2.101.1
  - [x] catena intera, 773 passi: 772 verdi, uno rosso (`test:mobile-chrome`, già rosso con la PR 8 perché allora la catena non era stata eseguita) corretto e rifatto da solo
  - [ ] unione con il sì del proprietario, poi avviso a FrameClub tecnico
- Non incluso: le quattro modifiche dell'autore successive al tag (fra cui la passkey al posto del codice all'accesso).
- Dopo: PindotUI dalla 2026.12.7 alla 2026.12.9, con la procedura della consegna «Rifare l'interfaccia con PindotUI».

## Consegna 2026-12-25, sera (impostazioni ad albero e animazioni) · CHIUSA
- Il lavoro prosegue con Gemini in Antigravity; regole in `CLAUDE.md` (`GEMINI.md` vi rimanda).
- Già in `vista-semplice`: PR 1-6 del fork (aggiornamenti automatici, nuova interfaccia unica con PindotUI, backup cifrato). Le voci «IN CORSO» più sotto precedono queste unioni.
- Checklist:
  - [x] albero, schermate e aspetto approvati dal proprietario; analisi delle animazioni: `coppia/compiti/animazioni-resoconto.md`
  - [x] compito 1, ramo `correzioni-movimento`: `coppia/compiti/1-animazioni.md` (PR 9)
  - [x] compito 2, ramo `impostazioni-albero`: albero completo in `/settings` (quinta voce «Impostazioni» al posto di «Profilo»), parti divise, redirect e ricerca globale con percorso, pagina Casa a riquadri per gruppi, testata e spazi allineati; unito con la PR 8.
  - [ ] dopo i due compiti: PindotUI dalla 2026.12.7 alla 2026.12.9 (`4fb163f`), con la procedura della consegna «Rifare l'interfaccia con PindotUI» più sotto
- Un compito alla volta, ciascuno in un ramo da `vista-semplice`. Ogni ramo va rivisto e provato prima della PR; si unisce solo con il sì del proprietario, perché l'unione pubblica l'immagine.
- Non verificato: prove sui telefoni veri.

## Consegna 2026-12-25 (thread «Aggiungere il backup cifrato su cloud») · IN CORSO
- Stato: ramo `claude/project-thread-w2anxa`. In «Backup e ripristino» una scheda nuova: chiave di recupero, copia cifrata su Google Drive dopo ogni backup automatico (30 copie), ripristino dall'app con la sola chiave di recupero. Tocca il server e aggiunge la dipendenza `age-encryption`: eccezione scelta dal proprietario (decisione 12).
- Come è fatto: `server/services/backup-recovery.js` cifra e apre (age, ML-KEM-768 + X25519; sul server resta solo la chiave pubblica, la chiave del database viaggia nel file); `backup-google-drive.js` carica, confronta l'MD5 e toglie le copie oltre la trentesima; indirizzi in `server/routes/backup-cloud.ts`; schermata in `public/coppia/backup-cloud.ts`. Con una chiave di recupero anche le copie WebDAV partono cifrate. L'accesso a Google è quello dei Documenti.
- Aprire una copia senza Yuvomi: `age -d -i chiave.txt FILE.db.age | tail -n +2 > yuvomi.db` (age 1.3 o più recente); la prima riga del file aperto porta la chiave del database (`databaseKey`).
- Per accenderlo: `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`, `GOOGLE_DRIVE_REDIRECT_URI` sul server, senza `BACKUP_ENABLED=false`; l'app Google va messa «In produzione», in «Testing» l'accesso scade dopo 7 giorni.
- Limiti: una copia oltre `BACKUP_UPLOAD_LIMIT` (100 MB se non impostato) si carica ma per ripristinarla va alzato quel limite; il ripristino parte da un file scaricato da Drive, non direttamente da Drive; `server/check-backup.js` e il ripristino da riga di comando non leggono i `.age`; una copia precedente alla sostituzione della chiave vuole la chiave precedente. ATTENZIONE: una copia ripristinata su un'installazione di prova porta con sé l'accesso a Drive e l'interruttore acceso; se lì ci sono le credenziali Google, spegnerlo subito o carica nella stessa cartella.
- Prossimo passo: unione, installazione con FrameClub tecnico, collegamento a Google e un ripristino vero su un'installazione di prova; la proposta all'autore solo con il sì del proprietario.

## Consegna 2026-12-25 (thread «Rifare l'interfaccia con PindotUI») · IN CORSO
- Stato: ramo `claude/project-thread-inighy`, sopra `claude/project-thread-p25vi6` (`e65fb9a3`). La «Nuova interfaccia» usa PindotUI 2026.12.7 (`033704c`, prima 2026.12.6) al posto di «Due colori» ed è l'unica: il 25/12 il proprietario ha chiesto di togliere interruttore e Vista semplice (file dell'autore tornati com'erano dove servivano solo a quelli). PR 2 del fork verso `vista-semplice`: unendola l'immagine si pubblica da sola; poi si avvisa FrameClub tecnico con il numero di versione. Decisione del proprietario: cinque sezioni e barra rifatte, le pagine dell'autore con colori, carattere e forme, stessa struttura.
- Come è fatto: `coppia/pindot/` è la copia di `strumenti/copia.sh` (mai modificata a mano, fuori da `public/` perché le prove dell'autore non la accettano così com'è); `coppia/pindot-pagine.mjs` ne ricava `public/coppia/pindot-pagine.css`, valido solo con la vista nuova (pezzi solo dentro `.pz`), e copia caratteri e licenze in `public/coppia/pindot/`; `public/coppia/nuova.css` porta colori e forme sulle variabili dell'autore.
- Versione nuova di PindotUI: `copia.sh coppia`, poi `node coppia/pindot-pagine.mjs`, `git add -f coppia/pindot public/coppia/pindot` (il `.gitignore` dell'autore esclude i `.txt`, cioè le licenze), `npm run test:coppia`, `node --test test/test-old-browser-fallbacks.js test/test-frontend-audit.js`.
- Già verificato (non rifare): revisione indipendente, sei difetti corretti e controllati nel browser; catena intera il 25/12, 756 verdi su 757 dopo le correzioni (`system-diagnostics` rossa per il nome della macchina); le prove `*-browser` dell'autore non rifatte contro la nuova interfaccia: le istantanee degli stili di `test:page-golden` risultano diverse per costruzione.
- Limiti: in PindotUI Jost non ha il cirillico, il russo usa il carattere di sistema; il tema scuro è ricavato dalla modalità «buio», PindotUI non ne ha uno; PindotUI non ha un pezzo per la barra delle sezioni, la barra resta quella dell'autore ridisegnata; PindotUI è AGPL e Yuvomi MIT, quindi resta solo nel fork e in una proposta all'autore entra solo con una scelta del proprietario sulla licenza. Non provata su telefoni veri.
- Prima prova sul telefono Android (25/12): testata di Casa, Profilo e Finanze di nuovo piena (le righe ci passavano attraverso); barra in basso ora sempre intera (niente contrazione allo scorrimento, gancio in `shell/router/viewport.ts`); barra dei gesti scura con `public/coppia/manifest.webmanifest`, cioè il manifesto dell'autore con i due colori scuri (Android ne ha uno solo, non segue il tema), quindi l'app sul telefono va reinstallata sulla schermata Home e il nome dell'icona resta «Yuvomi».
- Prossimo passo: unione con il sì del proprietario, poi prova sui due telefoni; proposta all'autore (idea e schermate) dal link compilato.

## Consegna 2026-12-25 (thread «Automatizzare gli aggiornamenti sul Dell») · CHIUSA
- Stato: finito. Unito in `vista-semplice` con la PR 1 del fork, insieme ai passi 1, 2 e 3 della nuova interfaccia. Il server gira la 2.101.1-20261225-1333, installata il 25/12 con il metodo nuovo.
- Checklist:
  - [x] Pubblicazione dell'immagine a ogni unione → `.github/workflows/coppia-image.yml`
  - [x] Script di aggiornamento per il server → file del progetto Claude, privato
  - [x] Prima pubblicazione e primo aggiornamento del server, riusciti
- Limite: prima di pubblicare girano compilazione, typecheck, lint, `test:coppia` e un avvio dell'immagine, non la catena intera: quella resta da fare prima di unire.
- Prossimo passo: nessuno per il metodo; restano le prove sui telefoni.

## Consegna 2026-12-24 (thread «Ripensare l'interfaccia di Yuvomi») · IN CORSO
- Stato: ramo `claude/project-thread-p25vi6`, sopra `vista-semplice`. Passi 1, 2 e 3 di 7 scritti: struttura, Finanze, scontrini e spese fisse. Uniti in `vista-semplice` il 25/12. Installati il 25/12 come 2.101.1-3 (`e65fb9a3`).
- Checklist:
  - [x] 1. Struttura: interruttore a tre voci, sezioni Oggi, Calendario, Casa, Finanze, Profilo → `public/coppia/sezioni.ts`, `zona.ts`
  - [x] 2. Finanze: saldo, spese, rimborsi, dettaglio → `public/coppia/finanze/`, `public/pages/finanze/`
  - [x] 3. Scontrini e spese fisse → `public/coppia/finanze/scontrini.ts`, `fisse.ts`
  - [ ] 4. Resoconto del mese
  - [ ] 5. Movimenti della banca: serve un file di esempio della banca
  - [ ] 6. Risparmi
  - [ ] 7. Oggi, Casa, Calendario e Profilo rifatti
- Già verificato (non rifare): catena intera il 24/12 con il passo 3, 756 verdi su 757; `system-diagnostics` rossa per il nome della macchina. Dopo la catena è cambiato solo `fisse.ts` (`2fef37c3`): rifatte le prove collegate e quelle nel browser. Passo 3: due revisioni, 19 rilievi corretti. Vista semplice con `controllo.cjs`. Finanze nel browser a 320, 390 e 1440 px, tema scuro, russo, importi oltre il milione, 101 spese, risposta persa, due telefoni insieme.
- Limiti accettati: `/budget` senza scheda apre Finanze, quindi anche il promemoria di un abbonamento; la scheda «Divisione» dell'autore, ricaricata, torna a Finanze; con la tastiera l'interruttore cambia vista e ricarica alla prima freccia; gli arretrati non hanno un segno sulla barra; a 320 px «Calendario» va a capo nella barra.
- Limiti del passo 3: uno scontrino tolto, o caricato e poi abbandonato, resta in Documenti; per allegare serve il permesso Documenti; un documento già presente si collega solo dalla pagina dell'autore; una spesa fissa che scade oggi si registra al giro orario del server; due telefoni che sospendono nello stesso istante possono annullarsi a vicenda.
- Prossimo passo: prova sui telefoni.

## Consegna 2026-12-24 (thread «Migliorare l'interfaccia di Yuvomi») · IN CORSO
- Stato: ramo `vista-semplice`, sopra `a67d12877` dell'autore, cioè la 2.101.1 più 27 modifiche non ancora uscite allora. La Vista semplice è finita e installata il 23/12 come 2.101.1-1 (commit `5b63ae038`, database allo schema 297).
- Checklist:
  - [x] Analisi, piano e mockup approvato → nei file del progetto Claude
  - [x] Vista semplice con interruttore → `public/coppia/`, `test/test-coppia.js`
  - [x] Sei correzioni proposte all'autore il 23/12 → tabella sotto
  - [~] Prova di qualche giorno su due telefoni veri → raccogliere che cosa non torna
  - [~] Risposte dell'autore alle sei PR → al 24/12 tutte aperte, senza commenti
  - [~] Riallineare il ramo alla 2.102.0 → prima consegna di questa pagina
  - [ ] Seconda serie di correzioni per l'autore (sotto)
- Già verificato (non rifare):
  - Catena dell'autore, 757 passi: verde, tranne `system-diagnostics` per il nome della macchina.
  - Prove nel browser: rosse solo quelle rosse anche sul codice dell'autore nello stesso ambiente (`metric-tile-fit`, `schedule-field-row`, `shopping-ticked`, `page-fab-docked`, «Sonde 4 desktop»). `dashboard-surface` va e viene su entrambi.
  - Tutte le pagine a interruttore spento: uguali a quelle dell'autore, tranne «Questo dispositivo», che ha l'interruttore.
  - Aggiornamento da 2.99.0 e ritorno indietro, con dati finti.
- Decisioni nuove: nessuna oltre a quelle sotto
- Proposte aperte: nessuna
- Prossimo passo: sentire com'è andata sui telefoni, poi guardare le PR.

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
1. `git fetch https://github.com/ulsklyc/yuvomi.git tag <versione>` e unire il tag in `vista-semplice`. Il primo tag dopo la 2.101.1 dovrebbe contenere già la nostra base: controllare con `git merge-base --is-ancestor a67d12877 <versione>`.
2. Guardare gli agganci uno per uno: `grep -rn coppia public`.
3. `npm run build`, `npm run typecheck`, `npm run lint`, `npm run test:coppia`, poi la catena intera e le prove nel browser.
4. Solo dopo, unire: l'immagine si pubblica da sola. Se cambia lo schema del database, provarla prima su una copia finta.
