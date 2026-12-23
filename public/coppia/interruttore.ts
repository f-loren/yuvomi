/**
 * Module: the switch of the simple view (coppia)
 * Purpose: One card in Settings, This device: the only way in and out.
 * Dependencies: components/toggle-row.ts, ./vista.ts.
 */
import { html } from 'lit-html';
import { formSwitchRowHtml } from '/components/toggle-row.ts';
import { elementsOf, foreign } from '/utils/lit-draw.ts';
import { impostaVista, parola, vistaSemplice } from './vista.ts';

export function interruttore(): HTMLElement {
  const [sezione] = elementsOf(html`<section class="settings-section">
    <h2 class="settings-section__title">${parola('vista')}</h2>
    <div class="settings-card">${foreign(formSwitchRowHtml({
      label: parola('vista'), checked: vistaSemplice(), hint: parola('vistaS'), hintId: 'coppia-vista-hint', attrs: { id: 'coppia-vista' },
    }))}</div>
  </section>`);
  sezione.querySelector<HTMLInputElement>('#coppia-vista')!.addEventListener('change', (event) => impostaVista((event.target as HTMLInputElement).checked));
  return sezione;
}
