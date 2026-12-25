# Compito 1: correzioni del movimento nelle pagine nuove

Repository `f-loren/yuvomi`. Parti da `vista-semplice` aggiornato, che deve contenere `coppia/compiti/` (se manca, parti da `claude/project-thread-hoin8q`), e crea il ramo `correzioni-movimento`. Alla fine invia il ramo su GitHub. Non aprire la PR e non unire.

Le pagine nuove (`/casa`, `/profilo`, `/finanze`) si muovono in modo diverso da quelle dell'autore e in alcuni punti non rispondono. Obiettivo: stesso gesto, stesso movimento, con i token dell'autore (`--duration-*`, `--ease-*`, `--transition-fast`, `--press-scale-sm` 0.95, `--press-scale-lg` 0.98). I numeri di riga sono indicativi.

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

## Correzioni

1. **Finanze: «Altre funzioni» viene spinta via dal saldo.** `public/pages/finanze/index.ts`. La carta `altre` è in pagina mentre c'è solo «Caricamento». Aggiungila quando i dati, il messaggio di nessun gruppo o l'errore sono disegnati, una volta sola. Leggi opzioni e dati in parallelo invece che in fila; il primo disegno deve comunque avere le opzioni.
   *Verifica:* con le risposte `/api` ritardate di 300 ms, nessun evento `layout-shift` sulla carta.
2. **«Salva» non mostra l'attesa.** `public/coppia/finanze/finestre.ts` (invio del modulo) e `fisse.ts` (`sospendiRiprendi`). Oggi c'è solo `aria-busy`, che fuori da `.pz` non ha aspetto. Usa `withBusy(bottone, ..., { loadingClass: 'btn--loading' })` di `public/utils/tactile.ts`, che restituisce anche il fuoco. Devono restare identici: blocco del doppio invio, `una.inSospeso()`, il caso `incerto` con «Riprova», i campi bloccati, gli errori. In `nuova.css` (circa riga 352) il pulsante principale resta giallo anche con `.btn--loading`, con la rotella nera leggibile in chiaro e in scuro; vale anche per le pagine dell'autore.
3. **«Spese fisse» si apre di colpo.** `fisse.ts`, `fisseMarkup`. Al tocco che apre, usa `expandIn` di `public/utils/collapse.ts` sul contenuto sotto il `summary`, come i gruppi dell'autore; freccia con `--duration-lg` e `--ease-in-out`. Solo al tocco: `draw()` ricrea i nodi e l'animazione non deve ripartire a ogni aggiornamento dei dati. La chiusura può restare immediata se `collapseOut` richiede di cambiare il `<details>`.
4. **Nessuna risposta alla pressione.** In `nuova.css`:
   - `.coppia-cerca`: scala `--press-scale-lg`;
   - `.coppia-pillola`: sullo `span` `transition` di `transform`, `background-color`, `box-shadow` con `--transition-fast`; premuta `--press-scale-sm` con entrata `--duration-2xs`; togliere `font-weight: 500` dalla scelta, che allarga la pillola e sposta le vicine;
   - `.pz .coppia-mov`: sfondo con `--transition-fast`, entrata `--duration-2xs`.
5. **«Altri dati» non ha la freccia.** `finestre.ts`, `campiVoce`: sostituisci `<details class="coppia-altri">` con `advancedSectionMarkup()` di `public/utils/fold-markup.ts` e togli il CSS `.coppia-altri`. I nomi dei campi (`category`, `currency`, `note`) e l'apertura quando c'è già un valore non cambiano. Attenzione: l'unità dell'importo si aggiorna al cambio di valuta.
6. **Movimento ridotto: i pulsanti di Finanze non reagiscono.** Con `prefers-reduced-motion: reduce` la scala è spenta: in `nuova.css` aggiungi uno sfondo premuto per `.pz .btn` e `.pz .btn.pri`.
7. **Ritorno all'app.** `finanze/index.ts`, `visibilitychange`: se la rilettura fallisce e i dati sono già a schermo, tenerli e avvisare con `showToast`, invece di sostituirli con la carta d'errore. Se i dati riletti sono uguali, non ridisegnare. Al primo caricamento, al cambio di gruppo e dopo «Riprova» l'errore resta come oggi. Dopo una registrazione il ridisegno avviene sempre.
8. **Tempi uguali.** In `nuova.css`, per `.pz`: `--durata-rapida: var(--duration-sm)` e `--movimento-curva: var(--ease-out)`; `.pz .btn:active` con `--press-scale-lg`, solo con `prefers-reduced-motion: no-preference`.

Per i punti 1 e 7 aggiungi una prova piccola in `test/test-coppia.js` se la logica si può isolare senza strutture nuove; altrimenti descrivi nel resoconto come l'hai verificata nel browser.

**Fuori dal compito:** cambio netto fra le sezioni della barra (scelta dell'autore), finestre, animazioni nelle pagine dell'autore, impostazioni.

## Resoconto finale

Per ogni punto: file cambiati, come è stato verificato, che cosa non è stato verificato. Poi esito delle prove (numeri) e commit inviato.
