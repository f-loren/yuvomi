# Animazioni: qualità e coerenza

25/12/2026, versione unita con la PR 5 (7443b393). Analisi in sola lettura: nessuna correzione fatta. Codice letto e app misurata in un browser da telefono simulato (412 px), anche con processore rallentato di quattro volte.

## In breve

Barra, cambio di sezione, finestre e avvisi si muovono allo stesso modo ovunque. I difetti stanno quasi tutti nelle pagine nuove: Finanze al caricamento e i controlli che non reagiscono al tocco.

## Da correggere nelle pagine nuove

| | Gravità | Che cosa si nota | Dove | Correzione |
|---|---|---|---|---|
| 1 | Alta | Finanze con rete lenta: «Altre funzioni» compare in alto e poi viene spinta fuori schermo quando arriva il saldo. Si può toccare la riga sbagliata. Riprodotto 6 volte su 6, spostamento 0,64 | `public/pages/finanze/index.ts:92, 185` | Mostrare «Altre funzioni» insieme ai dati; leggere opzioni e dati in parallelo |
| 2 | Alta | «Salva» non mostra l'attesa. Con la foto di uno scontrino sembra bloccato | `public/coppia/finanze/finestre.ts:93`, `fisse.ts:150` | Rotella dell'autore (`btnLoading`), restituendo il fuoco al pulsante; sfondo giallo anche durante l'attesa |
| 3 | Media | «Spese fisse» si apre di colpo: l'elenco sotto salta di 280 px con tre voci | `public/coppia/finanze/fisse.ts:52` | Stessa apertura dei gruppi dell'autore (`expandIn`), solo al tocco |
| 4 | Media | Nessuna reazione alla pressione: Ricerca in Casa e Profilo, pillole «Chi ha pagato» e «Ripartizione», «Altri dati» (senza freccia) | `public/coppia/nuova.css:49, 863, 906` | Scala dell'autore 0,95 e 0,98; per «Altri dati» il componente dell'autore, con la freccia |
| 5 | Media | Con «riduci movimento» attivo, i pulsanti di Finanze non reagiscono | `public/coppia/pindot-pagine.css:383` | Sfondo premuto in `nuova.css` |
| 6 | Media | Tornando all'app, Finanze si ricostruisce per intero; se la rete manca in quel momento, saldo ed elenco spariscono | `public/pages/finanze/index.ts:178` | Tenere i dati già visibili e avvisare |
| 7 | Media | Profilo e Casa verso una pagina: cambio netto. Impostazioni: scivolamento di 250 ms | navigazione | L'albero delle impostazioni usa lo scivolamento per tutti i livelli |
| 8 | Bassa | Righe delle spese a scatto, pulsanti con tempi appena diversi (0,97 e 160 ms contro 0,98 e 150 ms), pillola scelta che si allarga | `nuova.css:635, 893` | Tempi e curve dell'autore ovunque |

## Già a posto

- L'indicatore della barra cambia posto insieme al contenuto; il taglio netto fra sezioni è una scelta documentata.
- Nessuno spostamento durante il cambio di sezione con rete veloce.
- Le finestre di Finanze hanno lo stesso movimento di quelle dell'autore.
- Tornando indietro si ritrova la posizione di prima.
- «Riduci movimento» trasforma finestre e menu in dissolvenze.
- La prova `test:motion` passa (111 su 111), ma non legge il CSS del fork.

## Limiti

Nulla è stato provato su un telefono vero. Il browser simulato non riproduce la scheda grafica né la pressione col dito: i punti 4 e 5 vengono dal codice e dal mouse. Su iPhone va controllato che i pulsanti reagiscano. Tema scuro e computer non misurati.
