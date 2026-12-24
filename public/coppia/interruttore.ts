/**
 * Module: the choice of the interface (coppia)
 * Purpose: One card in Settings, This device: the author's app, the simple view, the new interface.
 *          The only way in and out.
 * Dependencies: lit-html, ./vista.ts, ./parole.ts.
 */
import { html } from 'lit-html';
import { elementsOf } from '/utils/lit-draw.ts';
import { dire } from './parole.ts';
import { impostaVista, vista } from './vista.ts';
import type { Vista } from './vista.ts';

export function interruttore(): HTMLElement {
  const scelte: [Vista, string, string][] = [
    ['', dire('originale'), dire('originaleS')],
    ['semplice', dire('semplice'), dire('sempliceS')],
    ['nuova', dire('nuova'), dire('nuovaS')],
  ];
  return elementsOf(html`<section class="settings-section">
    <h2 class="settings-section__title" id="coppia-vista-titolo">${dire('vista')}</h2>
    <div class="settings-card coppia-scelte" role="radiogroup" aria-labelledby="coppia-vista-titolo" aria-describedby="coppia-vista-hint">
      ${scelte.map(([valore, nome, frase]) => html`<label class="coppia-scelta">
        <input type="radio" name="coppia-vista" .value=${valore} ?checked=${valore === vista()} @change=${() => impostaVista(valore)}>
        <span class="coppia-riga__testo"><span class="coppia-riga__titolo">${nome}</span><span class="coppia-riga__frase">${frase}</span></span>
      </label>`)}
      <p class="form-hint" id="coppia-vista-hint">${dire('vistaS')}</p>
    </div>
  </section>`)[0];
}
