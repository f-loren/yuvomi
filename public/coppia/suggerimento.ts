/**
 * Module: one hint per place (coppia)
 * Purpose: At the end of the shopping list, the agenda and the shared expenses, one card names the
 *          space that works with it. Only while that space is not in use; closed once, it stays
 *          closed on this device.
 * Dependencies: ./barra.ts, ./scoprire.ts.
 */
import { html } from 'lit-html';
import { elementsOf } from '/utils/lit-draw.ts';
import { moduleIconEl } from '/nav-icons.ts';
import { navItems } from '/shell/router/nav-items.ts';
import { daScoprire } from './barra.ts';
import { offri } from './scoprire.ts';
import { parola } from './vista.ts';

const LUOGHI = {
  liste: { spazio: 'kitchen', titolo: 'suggListe', testo: 'suggListeS' },
  calendario: { spazio: 'birthdays', titolo: 'suggCalendario', testo: 'suggCalendarioS' },
  soldi: { spazio: 'documents', titolo: 'suggSoldi', testo: 'suggSoldiS' },
} as const;
const chiave = (luogo: string) => `yuvomi-suggerimento-${luogo}`;

export function suggerimento(luogo: keyof typeof LUOGHI, chiudi: () => void): HTMLElement | null {
  try { if (localStorage.getItem(chiave(luogo))) return null; } catch { return null; }
  const { spazio, titolo, testo } = LUOGHI[luogo];
  const x = daScoprire(navItems()).find(({ voce }) => (voce.navId ?? voce.module) === spazio);
  if (!x) return null;
  const via = () => {
    localStorage.setItem(chiave(luogo), '1');
    chiudi();
    document.getElementById('main-content')?.focus({ preventScroll: true }); // the button that had it is gone
  };
  return elementsOf(html`<aside class="coppia-suggerimento" aria-label="${parola(titolo)}">
    <span class="coppia-riga__icona" aria-hidden="true">${moduleIconEl(x.voce.icon!, 'coppia-riga__glifo')}</span>
    <div class="coppia-suggerimento__testo">
      <p class="coppia-riga__titolo">${parola(titolo)}</p>
      <p class="coppia-riga__frase">${parola(testo)}</p>
      <button type="button" class="btn btn--secondary" @click=${() => offri(x)}>${parola('guarda', { nome: x.voce.label })}</button>
    </div>
    <button type="button" class="btn btn--ghost btn--icon coppia-suggerimento__via" aria-label="${parola('via')}" @click=${via}><i data-lucide="x" class="icon-lg" aria-hidden="true"></i></button>
  </aside>`)[0];
}
