# Fork di Yuvomi: come si lavora qui

Fork personale di [ulsklyc/yuvomi](https://github.com/ulsklyc/yuvomi). Ha una sola interfaccia, a cinque sezioni, con l'aspetto di PindotUI, sopra l'app dell'autore. Il 25/12/2026 il proprietario ha tolto l'interruttore per telefono e la Vista semplice. Con il proprietario si parla in italiano; codice, commit e testi per l'autore sono in inglese.

**Questo repository è pubblico**: niente nomi, dati, indirizzi o dettagli del server su cui gira l'app. Quelli stanno nei file del progetto Claude.

## Progetto
- Skill: secondo la carta (plugin carta-skill) · Stato, decisioni e consegna: `coppia/STATO.md`
- Sessioni: chiudere verso 200k con consegna; dopo un'ora di pausa, sopra 150k sessione nuova
- Stack: web, JS/TS senza framework, Vite, lit-html, Node 24 · Uso: telefono (Android e iPhone) e computer
- Avvio: `npm ci && npm run build && bash coppia/prova/avvia.sh` · Test veloce: `npm run test:coppia` · Ultimo tagliando: 2026-12-26

## Rami
- `vista-semplice`: il ramo del fork. Qui stanno l'interfaccia, questo file e `coppia/`. Le sessioni partono da qui.
- `main`: copia del main dell'autore, senza commit nostri.
- Una correzione per l'autore nasce da `main` dell'autore aggiornato, mai da `vista-semplice`: un ramo, un difetto, un test. Questo file e `coppia/` non devono mai finire in una PR.

## Regole del fork
- `theme-init.js` segna ogni pagina con `data-vista="nuova"`. Senza il segno, come nelle prove Node dell'autore, ogni aggancio risponde come l'autore e quelle prove passano senza cambiarle.
- Il codice nostro sta in `public/coppia/`; le pagine nostre sono file sottili in `public/pages/<nome>/index.ts` (casa, profilo, finanze) con una riga in `DESIGN.md`. Nei file dell'autore solo agganci di poche righe, con il commento «coppia» (`grep -rn coppia public`).
- Mai toccare server, database, dipendenze, `budget/tabs.ts`, `settings/registry.ts` o gli indirizzi `?tab=`. Unica eccezione: il backup cifrato (decisione 12).
- Il CSS nostro sta in `@layer extensions`, sotto `html[data-vista="nuova"]` (in `nuova.css`) o con classi `.coppia-*`. Le parole stanno in `public/coppia/parole.ts`, in italiano, russo e inglese. PindotUI: la copia sta in `coppia/pindot/` (AGPL-3.0, mai in una proposta all'autore con la licenza così com'è), `node coppia/pindot-pagine.mjs` ne ricava il foglio servito.
- Testi in registro neutro: etichette nominali (Saldo, Registra spesa), mai frasi colloquiali.
- Soldi: ogni registrazione passa da `finanze/tentativo.ts`; chi tocca `corpoSpesa` tiene verde la prova dei centesimi con `buildSplits` del server.
- Le pagine non importano il router in modo statico: si usa `import()`.
- Una suite nuova va in `package.json`, `docs/test-suites.md` e `test/text-reader-inventory.json`. Alcune prove leggono il testo dei file: `kitchenGroup: true` in `nav-items.ts` resta scritto così.
- Nei testi trattini semplici, mai quelli lunghi (regola dell'autore). Commit in stile Conventional Commits.

## Verso l'autore
- Le migliorie utili a tutti si propongono prima a lui; il resto rimane qui.
- Niente parte senza il sì del proprietario. Le PR si aprono a mano da un link già compilato, e anche le risposte su GitHub restano al proprietario.
- Leggere `CONTRIBUTING.md`: issue prima dei lavori non banali, e una riga che dica che il testo o il codice è scritto con Claude Code.

## Prove
- `npm run test-parallel -- --jobs 3`: tutta la catena, circa 25 minuti. Conta l'elenco «Rot» alla fine, non il codice d'uscita. `test:system-diagnostics` è rosso se il nome della macchina è troppo corto.
- Le prove nel browser (`test:document-guards` e le altre `*-browser`) usano un'altra compilazione, `npm run build:browser-tests`: mai insieme a quelle che usano `npm run build`. Dopo, rifare `npm run build`.
- Se una prova è rossa, rifarla da sola e poi sul codice pulito dell'autore prima di cercare il difetto da noi.
- `test:page-golden`: le istantanee degli stili sono quelle dell'aspetto dell'autore, quindi con la nuova interfaccia risultano diverse e non si riscrivono; contano le istantanee del markup. Le altre prove nel browser dell'autore vedono la nuova interfaccia: una rossa va confrontata con ciò che cambia l'aspetto.

## Installare
- Una versione più vecchia non riapre un database aggiornato: lo script tiene una copia dei dati finché la versione nuova non risponde.
- L'immagine la pubblica GitHub Actions a ogni unione in `vista-semplice` che cambia l'app (`.github/workflows/coppia-image.yml`): `ghcr.io/f-loren/yuvomi-vista-semplice:<versione>-<data>-<ora UTC>`, più `stabile` sull'ultima. Quindi si unisce solo ciò che può essere installato.
- Nessuna sessione di codice, di qualunque assistente, installa sul server: a immagine pubblicata si avvisa chi lo gestisce, che usa il suo script di aggiornamento. Ogni altro comando con sudo lo lancia il proprietario.
