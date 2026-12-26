/**
 * Module: a section page made of rows (coppia)
 * Purpose: Shared frame, search bar and feature rows for section pages (Casa, Finanze) and the
 *          inactive-features list shown in Settings › Funzioni.
 * Dependencies: ./sezioni.ts, ./pezzi.ts, ./scoprire.ts.
 */
import { html, nothing } from 'lit-html';
import { openSearch } from '/shell/navigation.ts';
import { navItems } from '/shell/router/nav-items.ts';
import { draw } from '/utils/lit-draw.ts';
import { dire } from './parole.ts';
import type { Voce } from './parole.ts';
import { gruppo } from './pezzi.ts';
import type { Riga } from './pezzi.ts';
import { daScoprire, frase, offri } from './scoprire.ts';
import { funzioni } from './sezioni.ts';
import type { Sezione } from './sezioni.ts';

/** The frame every page of the new interface stands in. */
export function telaio(container: HTMLElement, titolo: string, { mode, corpo = nothing }: { mode: 'reading'; corpo?: unknown }): HTMLElement {
  draw(container, html`
    <div class="app-page app-page--${mode} page-measure--narrow coppia-altro coppia-nuova pz" data-composition="${mode}">
      <div class="page-toolbar page-toolbar--narrow"><h1 class="page-toolbar__title">${titolo}</h1></div>
      <div class="coppia-altro__corpo">${corpo}</div>
    </div>`);
  return container.querySelector<HTMLElement>('.coppia-altro__corpo')!;
}

export const cerca = () => html`<button type="button" class="coppia-cerca inp" @click=${() => openSearch()}>
  <i data-lucide="search" aria-hidden="true"></i><span>${dire('cerca')}</span></button>`;

export function righeFunzioni(sezione: Sezione): Riga[] {
  return funzioni(navItems(), sezione).map((item) => {
    const id = item.navId ?? item.module;
    // An extension brings its own name; ours describe the author's modules.
    return { titolo: item.label, frase: id.startsWith('third-party-') ? undefined : dire(id as Voce), icona: item.icon!, vai: item.path, id };
  });
}

/** What is off or hidden, of every section: one list, in Settings › Funzioni. */
export function righeDisponibili(): Riga[] {
  return daScoprire(navItems()).map((x) => ({ titolo: x.voce.label, frase: frase(x), icona: x.voce.icon!, tocca: () => offri(x), id: x.voce.navId ?? x.voce.module }));
}

export { gruppo };
