/**
 * Module: the card of rows (coppia)
 * Purpose: Casa, Profilo and Finanze draw their lists with it.
 * Dependencies: lit-html, /utils/lit-draw.ts, /nav-icons.ts.
 */
import { html, nothing } from 'lit-html';
import { elementsOf } from '/utils/lit-draw.ts';
import { moduleIconEl } from '/nav-icons.ts';
import { navigate } from '/shell/navigation.ts';
import { safeUrl } from '/utils/safe-url.ts';

export interface Riga {
  titolo: string;
  frase?: string;
  icona: string;
  /** An address makes a real link (long press, new tab); without one the row is a button. */
  vai?: string;
  tocca?: () => unknown;
  id?: string;
}

function rigaMarkup({ titolo, frase, icona, vai, tocca, id }: Riga) {
  const dentro = html`<span class="trow-ic" aria-hidden="true">${moduleIconEl(icona, 'coppia-riga__glifo')}</span
    ><span class="trow-tx"><span class="trow-t">${titolo}</span
    >${frase ? html`<span class="trow-s">${frase}</span>` : nothing}</span
    ><span class="chev" aria-hidden="true"><i data-lucide="chevron-right"></i></span>`;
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
    ? html`<a class="trow" href=${safeUrl(vai)} data-coppia=${id ?? nothing} @click=${clic}>${dentro}</a>`
    : html`<button type="button" class="trow" data-coppia=${id ?? nothing} @click=${clic}>${dentro}</button>`;
}

let contatore = 0;

/** A card of rows, with a visible heading when there is one; `livello` where it stands inside a section. */
export function gruppo(titolo: string, righe: Riga[], livello: 2 | 4 = 2): HTMLElement {
  const id = `coppia-gruppo-${++contatore}`;
  const testa = livello === 2
    ? html`<h2 class="coppia-gruppo__titolo" id="${id}">${titolo}</h2>`
    : html`<h4 class="coppia-gruppo__titolo" id="${id}">${titolo}</h4>`;
  return elementsOf(html`<section class="coppia-gruppo pz" aria-labelledby=${titolo ? id : nothing}
    >${titolo ? testa : nothing
    }<div class="card">${righe.map(rigaMarkup)}</div
  ></section>`)[0];
}

function riquadroMarkup({ titolo, icona, vai, tocca, id }: Riga) {
  const dentro = html`<span class="trow-ic coppia-riquadro__ic" aria-hidden="true">${moduleIconEl(icona, 'coppia-riga__glifo')}</span
    ><span class="coppia-riquadro__titolo">${titolo}</span>`;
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
    ? html`<a class="scheda coppia-riquadro" href=${safeUrl(vai)} data-coppia=${id ?? nothing} @click=${clic}>${dentro}</a>`
    : html`<button type="button" class="scheda coppia-riquadro" data-coppia=${id ?? nothing} @click=${clic}>${dentro}</button>`;
}

/** A 2-column grid of compact icon+title tiles, with an optional heading. */
export function riquadri(titolo: string, righe: Riga[]): HTMLElement {
  const id = `coppia-gruppo-${++contatore}`;
  return elementsOf(html`<section class="coppia-gruppo pz" aria-labelledby=${titolo ? id : nothing}
    >${titolo ? html`<h2 class="coppia-gruppo__titolo" id="${id}">${titolo}</h2>` : nothing
    }<div class="coppia-riquadri">${righe.map(riquadroMarkup)}</div
  ></section>`)[0];
}
