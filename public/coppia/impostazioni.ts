/**
 * Module: the settings of the simple view (coppia)
 * Purpose: The start of the settings shows the few sheets that are really used; the author's full
 *          list opens below, and the search always covers all of it.
 * Dependencies: ./pezzi.ts, router help and changelog.
 */
import { gruppo } from './pezzi.ts';
import type { Riga } from './pezzi.ts';
import { parola, vistaSemplice } from './vista.ts';
import type { Parola } from './vista.ts';

const CORTO = 'coppia-corto';
/** Opened once by hand, the full list stays open until the app is loaded again. */
let aperte = false;
const FOGLI: [string, Parola, Parola][] = [
  ['personal-account', 'profilo', 'profiloS'],
  ['personal-appearance', 'aspetto', 'aspettoS'],
  ['personal-notifications', 'notifiche', 'notificheS'],
  ['admin-family', 'noi', 'noiS'],
  ['admin-backup', 'dati', 'datiS'],
];

/** `fogli`: what this person may open - a sheet that is not in it gets no row. */
export function accorcia(elenco: HTMLElement, fogli: { id: string; path: string; icon: string }[]): void {
  if (!vistaSemplice()) return;
  const righe = FOGLI.flatMap(([id, titolo, frase]): Riga[] => {
    const foglio = fogli.find((x) => x.id === id);
    return foglio ? [{ titolo: parola(titolo), frase: parola(frase), icona: foglio.icon, vai: foglio.path, id }] : [];
  });
  const inizio = document.createElement('div');
  inizio.className = 'coppia-impostazioni';
  inizio.append(
    gruppo('', righe),
    gruppo('', [
      { titolo: parola('aiuto'), frase: parola('aiutoS'), icona: 'circle-help', tocca: () => import('/shell/router/ports.ts').then((m) => m.showHelpModal()), id: 'aiuto' },
      { titolo: parola('novita'), frase: parola('novitaS'), icona: 'history', tocca: () => import('/shell/router/changelog.ts').then((m) => m.showChangelogModal()), id: 'novita' },
    ]),
    gruppo('', [{ titolo: parola('tutte'), frase: parola('tutteS'), icona: 'settings', id: 'tutte', tocca: () => {
      aperte = true;
      mostraTutte(elenco);
      const primo = elenco.querySelector<HTMLElement>('.settings-overview__section:not([hidden]) a');
      primo?.focus();
    } }]),
  );
  elenco.prepend(inizio);
  if (aperte) mostraTutte(elenco);
  else elenco.classList.add(CORTO);
}

export function mostraTutte(elenco: Element | null): void {
  elenco?.classList.remove(CORTO);
  elenco?.querySelector('[data-coppia="tutte"]')?.closest('.coppia-gruppo')?.remove();
}

/** While searching, the full list answers; without a query the short start is back. */
export function durante(elenco: HTMLElement, cerca: string): void {
  const inizio = elenco.querySelector<HTMLElement>('.coppia-impostazioni');
  if (!inizio) return;
  inizio.hidden = Boolean(cerca);
  const chiuso = Boolean(inizio.querySelector('[data-coppia="tutte"]'));
  elenco.classList.toggle(CORTO, chiuso && !cerca);
}
