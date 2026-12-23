/**
 * Module: what the simple view adds to a page of the author (coppia)
 * Purpose: Called by the router right after a page has drawn: the selector of "Liste" above tasks
 *          and notes (the shopping page brings its own bar), the hint in shopping and calendar.
 * Dependencies: /utils/kitchen-tabs.ts, ./pezzi.ts, ./suggerimento.ts.
 */
import { renderKitchenTabsBar } from '/utils/kitchen-tabs.ts';
import { tieni } from './pezzi.ts';
import { suggerimento } from './suggerimento.ts';
import { listeVisibili, vistaSemplice } from './vista.ts';

export function dopoPagina(path: string, pagina: HTMLElement, pronta: unknown): void {
  if (!vistaSemplice()) return;
  if ((path === '/tasks' || path === '/notes') && listeVisibili().length > 1) renderKitchenTabsBar(pagina, path);
  if (path !== '/shopping' && path !== '/calendar') return;
  Promise.resolve(pronta).then(() => {
    if (!pagina.isConnected) return;
    let togli = () => {};
    const el = suggerimento(path === '/shopping' ? 'liste' : 'calendario', () => togli());
    if (el) togli = tieni(el, pagina, () => pagina.querySelector(path === '/shopping' ? '#items-list' : '#agenda-view')?.lastElementChild ?? null);
  }, () => { /* the router reports a page that failed */ });
}
