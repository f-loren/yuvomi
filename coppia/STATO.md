# Stato del fork

## Consegna 2026-12-24 (thread «Migliorare l'interfaccia di Yuvomi») · IN CORSO
- Stato: ramo `vista-semplice`, sopra `a67d12877` dell'autore, cioè la 2.101.1 più 27 modifiche non ancora uscite allora. La Vista semplice è finita e installata il 23/12 come 2.101.1-1 (commit `5b63ae038`, database allo schema 297).
- Checklist:
  - [x] Analisi, piano e mockup approvato → nei file del progetto Claude
  - [x] Vista semplice con interruttore → `public/coppia/`, `test/test-coppia.js`
  - [x] Sei correzioni proposte all'autore il 23/12 → tabella sotto
  - [~] Prova di qualche giorno su due telefoni veri → raccogliere che cosa non torna
  - [~] Risposte dell'autore alle sei PR → al 24/12 tutte aperte, senza commenti
  - [ ] Riallineare il ramo quando esce la prossima versione dell'autore
  - [ ] Seconda serie di correzioni per l'autore (sotto)
- Già verificato (non rifare):
  - Catena dell'autore, 757 passi: verde, tranne `system-diagnostics` per il nome della macchina.
  - Prove nel browser: rosse solo quelle rosse anche sul codice dell'autore nello stesso ambiente (`metric-tile-fit`, `schedule-field-row`, `shopping-ticked`, `page-fab-docked`, «Sonde 4 desktop»). `dashboard-surface` va e viene su entrambi.
  - Tutte le pagine a interruttore spento: uguali a quelle dell'autore, tranne «Questo dispositivo», che ha l'interruttore.
  - Aggiornamento da 2.99.0 e ritorno indietro, con dati finti.
- Decisioni nuove: nessuna oltre a quelle sotto
- Proposte aperte: nessuna
- Prossimo passo: sentire com'è andata sui telefoni, poi guardare le PR.

## La Vista semplice in breve
- Si accende in Impostazioni, Questo dispositivo. Vale per il singolo telefono (`localStorage`, chiave `yuvomi-vista`).
- Barra: Oggi, Calendario, Liste, Soldi, Altro. Liste tiene insieme Spesa, Attività e Note. Soldi ha Tra noi, Movimenti e Andamento, con Conti, Piano, Abbonamenti e Prestiti sotto «Gestione».
- Altro dice a che cosa serve ogni spazio, prima quelli legati a ciò che già si usa. Tre suggerimenti, ciascuno chiudibile per sempre.
- Da guardare sui telefoni veri: Note che scorrono su iPhone (l'autore usa `overflow: hidden` per un difetto di iOS, da noi è `visible`), campi visibili con la tastiera aperta, gesto Indietro su Android.

## Decisioni
| n | data | tema | decisione | nota |
|---|---|---|---|---|
| 1 | 2026-12-22 | direzione | Prima le migliorie all'autore, il resto nel fork | scelta del proprietario |
| 2 | 2026-12-22 | uso | Davanti calendario, soldi e spesa; l'interfaccia deve anche far scoprire il resto | parole del proprietario |
| 3 | 2026-12-22 | aspetto | Approvata la seconda versione del mockup | |
| 4 | 2026-12-23 | Vista semplice | Interruttore per telefono, spento di partenza, senza toccare server e database | |
| 5 | 2026-12-24 | progetto | Il fork ha un progetto Claude suo | |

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
Punti visti nella 2.101.0; ricontrollarli sul codice di oggi, perché l'autore sta riscrivendo molte parti.
- Dati aggiornati quando l'app torna in primo piano, sul modello di `dashboard/session/start.ts`.
- Gesto Indietro che chiude le finestre aperte (`pushOverlay`).
- Nomi lunghi nel budget (`budget.css`).
- Ordine dei moduli (`module-order.ts`).

Limiti noti dell'app: Divisione e Budget sono registri separati (issue 2593), i conti non hanno un proprietario (3169).

## Riallineare a una versione nuova
1. `git fetch https://github.com/ulsklyc/yuvomi.git tag <versione>` e unire il tag in `vista-semplice`. Il primo tag dopo la 2.101.1 dovrebbe contenere già la nostra base: controllare con `git merge-base --is-ancestor a67d12877 <versione>`.
2. Guardare gli agganci uno per uno: `grep -rn coppia public`.
3. `npm run build`, `npm run typecheck`, `npm run lint`, `npm run test:coppia`, `controllo.cjs`, poi la catena intera e le prove nel browser.
4. Solo dopo, preparare il pacchetto e provarlo su una copia finta prima di installarlo.
