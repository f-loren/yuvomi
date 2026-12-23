/**
 * Module: the page "Altro" of the simple view (coppia)
 * Purpose: One place for everything that is not in the bar: the spaces in use, what could be
 *          useful, the settings. It replaces the sheet, so Back works like on every page.
 * Dependencies: coppia/barra.ts (which spaces), coppia/pezzi.ts (rows), coppia/scoprire.ts (switching on).
 */
import { html } from 'lit-html';
import { t } from '/i18n.js';
import { draw } from '/utils/lit-draw.ts';
import { navItems } from '/shell/router/nav-items.ts';
import { openSearch } from '/shell/navigation.ts';
import { confirmAndLogout } from '/shell/router/ports.ts';
import { daScoprire, vociSpazi } from '/coppia/barra.ts';
import type { DaScoprire } from '/coppia/barra.ts';
import { gruppo } from '/coppia/pezzi.ts';
import { frase, offri } from '/coppia/scoprire.ts';
import { parola } from '/coppia/vista.ts';

export function render(container: HTMLElement): void {
  const items = navItems();
  const spazi = vociSpazi(items);
  const scoperte = daScoprire(items);
  const riga = (x: DaScoprire) => ({ titolo: x.voce.label, frase: frase(x), icona: x.voce.icon!, tocca: () => offri(x), id: x.voce.navId ?? x.voce.module });
  const vicini = scoperte.filter((x) => x.vicino);
  const altri = scoperte.filter((x) => !x.vicino);
  draw(container, html`
    <div class="app-page app-page--reading page-measure--narrow coppia-altro" data-composition="reading">
      <div class="page-toolbar page-toolbar--narrow">
        <h1 class="page-toolbar__title">${t('nav.more')}</h1>
      </div>
      <div class="coppia-altro__corpo">
        <button type="button" class="coppia-cerca" @click=${() => openSearch()}>
          <i data-lucide="search" aria-hidden="true"></i><span>${parola('cerca')}</span>
        </button>
      </div>
    </div>`);
  container.querySelector('.coppia-altro__corpo')!.append(
    ...(spazi.length ? [gruppo(parola('spazi'), spazi.map((item) => ({ titolo: item.label, icona: item.icon!, vai: item.path, id: item.navId ?? item.module })))] : []),
    ...(vicini.length ? [gruppo(parola('vicini'), vicini.map(riga))] : []),
    ...(altri.length ? [gruppo(parola('altri'), altri.map(riga))] : []),
    gruppo(parola('app'), [
      { titolo: t('nav.settings'), icona: 'settings', vai: '/settings?view=domains', id: 'settings' },
      { titolo: parola('scegli'), frase: parola('scegliS'), icona: 'sliders-horizontal', vai: '/settings/modules/navigation', id: 'scegli' },
      { titolo: t('settings.logout'), icona: 'log-out', tocca: confirmAndLogout, id: 'esci' },
    ]),
  );
}
