/**
 * Module: page sheets that stay (coppia)
 * Purpose: The author's router fetches the sheet of a page at every visit and shows the page only
 *          after the answer of the server. Here a sheet already loaded stays in the document,
 *          switched off, and the next visit switches it on without a request.
 *          Through `sheet.disabled`: the `media` or `disabled` of the link may load it again.
 * Dependencies: ./vista.ts.
 */
import { vistaNuova } from './vista.ts';

type Foglio = HTMLLinkElement | HTMLStyleElement;

const riposti = new Map<string, HTMLLinkElement>();
/** Loaded with all its imports. `sheet` does not tell: a failed or half loaded link has one too. */
const caricati = new WeakSet<Foglio>();

export const foglioCaricato = (foglio: Foglio): void => { caricati.add(foglio); };

/** The page is gone: its sheet is put away, or leaves the document as the author does. */
export function togliFoglio(foglio: Foglio | null): void {
  const href = foglio?.getAttribute('href');
  // The sheet of an extension has no href: it is loaded again, like one that did not load.
  if (!vistaNuova() || !href || !foglio?.sheet || !caricati.has(foglio)) { foglio?.remove(); return; }
  foglio.sheet.disabled = true;
  riposti.set(href, foglio as HTMLLinkElement);
}

/** The sheet put away for this address, switched on again; null when it has to be loaded. */
export function riprendiFoglio(href: string): HTMLLinkElement | null {
  const foglio = riposti.get(href);
  riposti.delete(href);
  if (!foglio?.isConnected || !foglio.sheet) return null;
  foglio.sheet.disabled = false;
  return foglio;
}
