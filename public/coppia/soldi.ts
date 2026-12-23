/**
 * Module: money in three tabs (coppia)
 * Purpose: The seven tabs of the budget become "Tra noi", "Movimenti", "Andamento"; accounts, plan,
 *          subscriptions and loans become rows under "Gestione". Only the way there changes: the
 *          tabs stay in the page (hidden), so addresses, panels and calculations are the author's.
 * Dependencies: ./pezzi.ts, ./suggerimento.ts.
 */
import { gruppo, tieni } from './pezzi.ts';
import { suggerimento } from './suggerimento.ts';
import { parola, vistaSemplice } from './vista.ts';
import type { Parola } from './vista.ts';

const TRE: [string, Parola][] = [['split-expenses', 'traNoi'], ['budget', 'movimenti'], ['reports', 'andamento']];
const GESTIONE: [string, string][] = [['accounts', 'landmark'], ['plan', 'target'], ['subscriptions', 'refresh-cw'], ['loans', 'hand-coins']];

/** Off: the author's list as it is. On: three first, the others behind them and hidden (third field). */
export function schedeSoldi(schede: string[][]): string[][] {
  if (!vistaSemplice() || schede.length < 2) return schede;
  return [
    ...TRE.map(([id, nome]) => [id, parola(nome)]),
    ...schede.filter(([id]) => !TRE.some(([tre]) => tre === id)).map(([id, label]) => [id, label, 'via']),
  ];
}

const scheda = (pagina: Element, id: string) => pagina.querySelector<HTMLElement>(`#budget-tab-${id}`);

/** One of the four rows is open: its name is the title, and the way back stands before it. */
export function testataSoldi(pagina: HTMLElement, attiva: string): void {
  if (!vistaSemplice() || !scheda(pagina, 'budget')) return;
  const titolo = pagina.querySelector('.budget-nav .page-toolbar__title')!;
  const sotto = GESTIONE.some(([id]) => id === attiva);
  titolo.textContent = sotto ? scheda(pagina, attiva)?.textContent?.trim() ?? '' : parola('soldi');
  pagina.querySelector<HTMLElement>('.budget-tabs')!.hidden = sotto;
  let indietro = pagina.querySelector<HTMLButtonElement>('.coppia-indietro');
  if (!indietro) {
    indietro = document.createElement('button');
    indietro.type = 'button';
    indietro.className = 'btn btn--ghost coppia-indietro';
    indietro.addEventListener('click', () => scheda(pagina, 'split-expenses')?.click());
    const freccia = document.createElement('i');
    freccia.dataset.lucide = 'chevron-left';
    freccia.className = 'icon-lg';
    freccia.setAttribute('aria-hidden', 'true');
    indietro.append(freccia, parola('soldi'));
    titolo.parentElement!.prepend(indietro);
    window.lucide?.createIcons({ el: indietro });
  }
  indietro.hidden = !sotto;
}

/** Right below the recent shared expenses: the hint and the four rows. */
export function sottoTraNoi(pagina: HTMLElement, pannello: HTMLElement): void {
  if (!vistaSemplice() || !scheda(pagina, 'accounts')) return;
  const coda = document.createElement('div');
  coda.className = 'coppia-coda';
  const el = suggerimento('soldi', () => el?.remove());
  coda.append(...(el ? [el] : []), gruppo(parola('gestione'), GESTIONE.map(([id, icona]) => ({
    titolo: scheda(pagina, id)?.textContent?.trim() ?? '', frase: parola(id as Parola), icona, tocca: () => scheda(pagina, id)?.click(), id,
  }))));
  tieni(coda, pannello, () => pannello.querySelector('.split-section--expenses') ?? pannello.lastElementChild);
}
