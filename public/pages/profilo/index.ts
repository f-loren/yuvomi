/**
 * Module: the page "Profilo" of the new interface (coppia)
 * Purpose: Health and rewards, the settings in use, what is not active, help and sign out.
 * Dependencies: coppia/zona.ts, settings registry (which sheets this person may open).
 */
import { confirmAndLogout, showHelpModal } from '/shell/router/ports.ts';
import { showChangelogModal } from '/shell/router/changelog.ts';
import { routerState } from '/shell/router/state.ts';
import { filterSettingsDomains, settingsSheetsForDomain } from '/settings/registry.ts';
import { dire } from '/coppia/parole.ts';
import type { Voce } from '/coppia/parole.ts';
import { cerca, gruppo, righeDisponibili, righeFunzioni, telaio } from '/coppia/zona.ts';

const FOGLI: [string, Voce, Voce][] = [
  ['personal-account', 'account', 'accountS'],
  ['personal-appearance', 'aspetto', 'aspettoS'],
  ['personal-device', 'dispositivo', 'dispositivoS'],
  ['personal-notifications', 'notifiche', 'notificheS'],
  ['modules-navigation', 'ordine', 'ordineS'],
  ['admin-family', 'membri', 'membriS'],
  ['admin-backup', 'dati', 'datiS'],
];

export function render(container: HTMLElement): void {
  const user = routerState.currentUser;
  const fogli = filterSettingsDomains(user).flatMap((domain) => settingsSheetsForDomain(domain.id, user));
  const persona = righeFunzioni('profilo');
  const spente = righeDisponibili();
  telaio(container, dire('profilo'), { mode: 'reading', corpo: cerca() }).append(
    ...(persona.length ? [gruppo(dire('persona'), persona)] : []),
    gruppo(dire('impostazioni'), [
      ...FOGLI.flatMap(([id, titolo, frase]) => {
        const foglio = fogli.find((x) => x.id === id);
        return foglio ? [{ titolo: dire(titolo), frase: dire(frase), icona: foglio.icon, vai: foglio.path, id }] : [];
      }),
      { titolo: dire('tutte'), frase: dire('tutteS'), icona: 'settings', vai: '/settings?view=domains', id: 'tutte' },
    ]),
    ...(spente.length ? [gruppo(dire('disponibili'), spente)] : []),
    gruppo(dire('assistenza'), [
      { titolo: dire('aiuto'), icona: 'circle-help', tocca: showHelpModal, id: 'aiuto' },
      { titolo: dire('novita'), icona: 'history', tocca: showChangelogModal, id: 'novita' },
      { titolo: dire('esci'), icona: 'log-out', tocca: confirmAndLogout, id: 'esci' },
    ]),
  );
}
