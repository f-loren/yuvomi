/**
 * Module: the page "Casa" of the new interface (coppia)
 * Purpose: The features of the home, one row each.
 * Dependencies: coppia/zona.ts.
 */
import { html } from 'lit-html';
import { dire } from '/coppia/parole.ts';
import { cerca, gruppo, righeFunzioni, telaio } from '/coppia/zona.ts';

export function render(container: HTMLElement): void {
  const righe = righeFunzioni('casa');
  const corpo = telaio(container, dire('casa'), { mode: 'reading', corpo: html`${cerca()}${righe.length ? '' : html`<p class="coppia-vuoto">${dire('nessuna')}</p>`}` });
  if (righe.length) corpo.append(gruppo('', righe));
}
