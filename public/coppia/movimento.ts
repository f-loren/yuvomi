/**
 * Module: the entrance of a page (coppia)
 * Purpose: A page comes in from the side it stands on: sections in the order of the bar, a page
 *          inside a section from further away, the way back from the other side. It is readable and
 *          answers taps from its first frame; no View Transition (see render-page.ts).
 * Dependencies: ./sezioni.ts, ../utils/motion-tokens.ts, ../utils/kitchen-tabs.ts.
 */
import { durationToken, easingToken } from '../utils/motion-tokens.ts';
import { isKitchenRoute } from '../utils/kitchen-tabs.ts';
import { sezioneDi } from './sezioni.ts';

const RADICI = { oggi: '/', calendario: '/calendar', casa: '/casa', finanze: '/finanze', impostazioni: '/settings' };
const ORDINE = Object.keys(RADICI);

/** Share of the width a page travels: next to it in the bar, or (as inside the settings) one level in or out. */
const ACCANTO = 8;
const LIVELLO = 24;

type Rotta = { path: string; module?: string | null };

/** Where `a` comes from, in % of the width: positive from the end side, negative from the start side. */
export function lato(da: Rotta, a: Rotta): number {
  const posto = ({ path, module }: Rotta) => {
    const sezione = sezioneDi(module ?? '');
    return { indice: ORDINE.indexOf(sezione), dentro: path !== RADICI[sezione] };
  };
  const [prima, dopo] = [posto(da), posto(a)];
  if (prima.indice !== dopo.indice) return Math.sign(dopo.indice - prima.indice) * ACCANTO;
  return (Number(dopo.dentro) - Number(prima.dentro)) * LIVELLO;
}

let ultima: Rotta | null = null;
/** The address a gesture of the system has already animated: iPhone and Android draw their own way back. */
let gesto = '';
globalThis.window?.addEventListener('popstate', (e) => { gesto = e.hasUAVisualTransition ? location.pathname : ''; });

/** `rotta` is null for a page without the bar: what follows it has nowhere to come from. */
export function entra(pagina: HTMLElement, rotta: Rotta | null): void {
  const prima = ultima;
  const giaMossa = gesto === location.pathname;
  ultima = rotta;
  gesto = '';
  if (!prima || !rotta || giaMossa || (isKitchenRoute(prima.path) && isKitchenRoute(rotta.path))) return;
  const da: Keyframe = { opacity: 0.4 };
  // On a computer the sections stand one above the other: no side to come from.
  const fermo = matchMedia('(prefers-reduced-motion: reduce)').matches || matchMedia('(min-width: 1024px)').matches;
  const passo = fermo ? 0 : lato(prima, rotta) * (document.documentElement.dir === 'rtl' ? -1 : 1);
  if (passo) da.transform = `translateX(${passo}%)`;
  void pagina.animate([da, {}], { duration: durationToken('--duration-lg', 250), easing: easingToken('--ease-out') }).finished.then(() => {
    // Placeholders still standing: the rows that replace them may come in on their own (utils/stagger.ts).
    if (pagina.querySelector('.skeleton')) pagina.dataset.attesa = '';
  }, () => {});
}
