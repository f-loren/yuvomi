/**
 * Module: the calendar as it was left (coppia)
 * Purpose: A visit starts with what the last one showed, for the same account, day, view and
 *          language, instead of the placeholder. In memory only, and nothing in it answers a tap:
 *          the author's first drawing replaces it as it replaces the placeholder.
 * Dependencies: ../utils/scroll-restore.ts, ./vista.ts.
 */
import { isRestoringScroll } from '../utils/scroll-restore.ts';
import { vistaNuova } from './vista.ts';

let ultima: { chiave: string; vista: HTMLElement; classi: string } | null = null;

/** True when the last view stands in `corpo`. `chiave` answers for the moment it is asked; empty: nothing to keep. */
export function ultimaVista(corpo: HTMLElement, chiave: () => string, signal?: AbortSignal): boolean {
  if (!vistaNuova()) return false;
  const pagina = corpo.closest('.app-page')!;
  signal?.addEventListener('abort', () => {
    ultima = corpo.hasAttribute('aria-busy') || !chiave() ? null : { chiave: chiave(), vista: corpo.cloneNode(true) as HTMLElement, classi: pagina.className };
  }, { once: true });
  // An address that asks for an entry or a day shows something else; Back returns to a place in the list.
  if (ultima?.chiave !== chiave() || location.search || isRestoringScroll()) return false;
  const copia = ultima.vista.cloneNode(true) as HTMLElement;
  for (const nodo of [...copia.children]) (nodo as HTMLElement).inert = true;
  corpo.append(...copia.childNodes);
  pagina.className = ultima.classi; // the view decides the width of the page
  return true;
}
