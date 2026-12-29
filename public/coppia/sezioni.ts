/**
 * Module: the five sections of the new interface (coppia)
 * Purpose: Which section a module belongs to, the entries of bar and sidebar, the current one, and
 *          where the author's addresses of the shared balance lead.
 * Dependencies: ./vista.ts, ./parole.ts, /nav-icons.ts, router/nav-items.ts.
 */
import { t } from '/i18n.js';
import { MODULE_ICON } from '/nav-icons.ts';
import { currentKitchenDestination, navCatalog } from '/shell/router/nav-items.ts';
import type { Navigate } from '/shell/navigation.ts';
import { routerState, type NavItem } from '/shell/router/state.ts';
import { indirizzoImpostazioni } from './albero.ts';
import { dire } from './parole.ts';
import { vistaNuova } from './vista.ts';

export type Sezione = 'oggi' | 'calendario' | 'casa' | 'finanze' | 'impostazioni';

const SEZIONI: Record<string, Sezione> = {
  dashboard: 'oggi', calendar: 'calendario', budget: 'finanze',
  settings: 'impostazioni', casa: 'casa',
};

/** What has no section of its own, extensions included, is in Casa: nothing can get lost. */
export const sezioneDi = (modulo: string): Sezione => SEZIONI[modulo] ?? 'casa';

/** The pages of the fork, added to the author's table. */
export function rotteNuove() {
  if (!vistaNuova()) return [];
  const rotta = (path: Sezione | 'importazione', module: string) => ({
    path: `/${path}`, page: `/pages/${path}/index.ts`, requiresAuth: true, module, style: '/coppia/nuova.css',
    // The table takes a key of the locale files; ours are words, and t() returns an unknown key as it is.
    titleKey: dire(path),
  });
  // Finanze carries the module of the author: switched off, no right and read only apply to it too.
  return [rotta('casa', 'casa'), rotta('finanze', 'budget'), rotta('importazione', 'settings')];
}

/** Guests and wall displays have a fixed list without settings: they keep the author's navigation. */
export const conSezioni = (items: NavItem[]): boolean => vistaNuova() && items.some((item) => item.module === 'settings');

export function vociSezioni(items: NavItem[]): NavItem[] {
  const modulo = (mod: string) => items.find((item) => item.module === mod);
  const oggi = modulo('dashboard');
  const calendario = modulo('calendar');
  const finanze = modulo('budget');
  return [
    oggi && { ...oggi, label: dire('oggi'), navId: 'oggi' },
    calendario && { ...calendario, label: dire('calendario'), navId: 'calendario' },
    { path: '/casa', module: 'casa', navId: 'casa', label: dire('casa'), icon: 'house', accent: 'var(--module-settings)' /* no module, no colour: the neutral one */ },
    finanze && { ...finanze, path: '/finanze', navHref: '/finanze', label: dire('finanze'), navId: 'finanze' },
    { path: '/settings', module: 'settings', navId: 'impostazioni', label: dire('impostazioni'), icon: 'settings' },
  ].filter((item) => !!item);
}

/** The rows of a hub page; the kitchen is one row, with the tab opened last. */
export function funzioni(items: NavItem[], sezione: Sezione): NavItem[] {
  const out: NavItem[] = [];
  for (const item of items) {
    if (item.module === 'settings' || sezioneDi(item.module) !== sezione) continue;
    if (!item.kitchenGroup || item.module === 'shopping') out.push(item);
    else if (!out.some((x) => x.navId === 'kitchen')) {
      const qui = currentKitchenDestination();
      out.push({ ...(qui && qui.module !== 'shopping' ? qui : item), navId: 'kitchen', label: t('nav.kitchen'), icon: MODULE_ICON.kitchen });
    }
  }
  return out;
}

/** After updateNav() has marked the entries by address: a page inside a section marks the section. */
export function segnaSezione(path: string): void {
  if (!vistaNuova()) return;
  // Importazione has no entry of its own: it is a page of the settings.
  const voce = navCatalog().find((item) => item.path === (path === '/importazione' ? '/settings' : path));
  if (!voce) return;
  document.querySelectorAll(`[data-nav-id="${sezioneDi(voce.module)}"]`).forEach((el) => el.setAttribute('aria-current', 'page'));
}

const COMPLETA = 'completa';
/** The author's group page, for what Finanze does not have yet. */
export const PAGINA_GRUPPI = `/budget?tab=split-expenses&${COMPLETA}=1`;

/**
 * The balance has one page: tiles, notifications and old links that name the author's page open
 * Finanze. Any other tab, and any other parameter than the group, stays where it points.
 */
export function deviato(path: string, user = routerState.currentUser): string {
  const [base, query = ''] = path.split('?');
  if (!vistaNuova()) return path;
  if (base === '/profilo' || base === '/settings' || base.startsWith('/settings/')) {
    return indirizzoImpostazioni(path, user);
  }
  if (base !== '/budget') return path;
  const q = new URLSearchParams(query);
  const altro = [...q.keys()].some((k) => k !== 'tab' && k !== 'group');
  if (altro || (q.get('tab') ?? 'split-expenses') !== 'split-expenses') return path;
  return q.get('group') ? `/finanze?group=${q.get('group')}` : '/finanze';
}

/** Wraps the author's navigate(). The start and the Back key pass `false`: no new entry in the history. */
export const conDeviazioni = (navigate: Navigate): Navigate => (path, ...resto) => {
  const senzaVoce = resto[0] === false;
  // At the start the author passes the bare path; the query stands in the address.
  const intero = senzaVoce && !path.includes('?') ? path + location.search : path;
  const meta = !routerState.currentUser && senzaVoce && intero.startsWith('/settings')
    ? intero
    : deviato(intero);
  if (meta === intero) {
    if (vistaNuova() && senzaVoce && intero.startsWith('/settings') && !path.includes('?') && location.search) {
      return navigate(intero, ...resto);
    }
    return navigate(path, ...resto);
  }
  if (senzaVoce) history.replaceState({ path: meta }, '', meta);
  return navigate(meta, ...resto);
};
