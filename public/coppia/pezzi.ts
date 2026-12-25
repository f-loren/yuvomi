/**
 * Module: the shared pieces of the simple view (coppia)
 * Purpose: One card of rows (used by Altro, Soldi and the settings) and a keeper that puts an
 *          element back when the author's page redraws the list it stands in.
 * Dependencies: lit-html, /utils/lit-draw.ts, /nav-icons.ts.
 */
import { html, nothing } from 'lit-html';
import { elementsOf } from '/utils/lit-draw.ts';
import { moduleIconEl } from '/nav-icons.ts';
import { navigate } from '/shell/navigation.ts';
import { safeUrl } from '/utils/safe-url.ts';
import { vistaNuova } from './vista.ts';

export interface Riga {
  titolo: string;
  frase?: string;
  icona: string;
  /** An address makes a real link (long press, new tab); without one the row is a button. */
  vai?: string;
  tocca?: () => unknown;
  id?: string;
}

/** The new interface draws the row of PindotUI, the simple view its own. */
function rigaMarkup({ titolo, frase, icona, vai, tocca, id }: Riga) {
  const nuova = vistaNuova();
  const dentro = nuova
    ? html`<span class="trow-ic" aria-hidden="true">${moduleIconEl(icona, 'coppia-riga__glifo')}</span
      ><span class="trow-tx"><span class="trow-t">${titolo}</span
      >${frase ? html`<span class="trow-s">${frase}</span>` : nothing}</span
      ><span class="chev" aria-hidden="true"><i data-lucide="chevron-right"></i></span>`
    : html`<span class="coppia-riga__icona" aria-hidden="true">${moduleIconEl(icona, 'coppia-riga__glifo')}</span
      ><span class="coppia-riga__testo"><span class="coppia-riga__titolo">${titolo}</span
      >${frase ? html`<span class="coppia-riga__frase">${frase}</span>` : nothing}</span
      ><i class="coppia-riga__freccia" data-lucide="chevron-right" aria-hidden="true"></i>`;
  const classe = nuova ? 'trow' : 'coppia-riga';
  const clic = (event: Event) => {
    if (vai) {
      const m = event as MouseEvent;
      if (m.metaKey || m.ctrlKey || m.shiftKey || m.altKey) return;
      event.preventDefault();
    }
    if (tocca) tocca();
    else if (vai) navigate(vai);
  };
  return vai
    ? html`<a class="${classe}" href=${safeUrl(vai)} data-coppia=${id ?? nothing} @click=${clic}>${dentro}</a>`
    : html`<button type="button" class="${classe}" data-coppia=${id ?? nothing} @click=${clic}>${dentro}</button>`;
}

let contatore = 0;

/** A card of rows, with a visible heading when there is one; `livello` where it stands inside a section. */
export function gruppo(titolo: string, righe: Riga[], livello: 2 | 4 = 2): HTMLElement {
  const id = `coppia-gruppo-${++contatore}`;
  const testa = livello === 2
    ? html`<h2 class="coppia-gruppo__titolo" id="${id}">${titolo}</h2>`
    : html`<h4 class="coppia-gruppo__titolo" id="${id}">${titolo}</h4>`;
  const nuova = vistaNuova();
  return elementsOf(html`<section class="${nuova ? 'coppia-gruppo pz' : 'coppia-gruppo'}" aria-labelledby=${titolo ? id : nothing}
    >${titolo ? testa : nothing
    }<div class="${nuova ? 'card' : 'coppia-gruppo__carta'}">${righe.map(rigaMarkup)}</div
  ></section>`)[0];
}

/** Keeps `el` right after `dove()`, also after a redraw, as long as the page lives. */
export function tieni(el: HTMLElement, radice: HTMLElement, dove: () => Element | null): () => void {
  const metti = () => {
    const prima = dove();
    if (prima && prima !== el && el.previousElementSibling !== prima) prima.after(el);
  };
  metti();
  const guarda = new MutationObserver(() => {
    if (!radice.isConnected) guarda.disconnect();
    else metti();
  });
  guarda.observe(radice, { childList: true, subtree: true });
  return () => { guarda.disconnect(); el.remove(); };
}
