/**
 * Module: the navigation of the simple view (coppia)
 * Purpose: Which entries the bar and the sidebar show, and which one is the current place.
 *          Pure lists plus one pass over the drawn entries; nav-elements.ts draws them.
 * Dependencies: ./vista.ts, /nav-icons.ts, /i18n.js, router/nav-items.ts.
 */
import { t } from '/i18n.js';
import { MODULE_ICON } from '/nav-icons.ts';
import { currentKitchenDestination, navCatalog } from '/shell/router/nav-items.ts';
import { routerState, shellState } from '/shell/router/state.ts';
import type { NavItem } from '/shell/router/state.ts';
import { canAccessNavModule } from '/permissions.ts';
import { notaListe, parola, vistaSemplice } from './vista.ts';

const LISTE = ['shopping', 'tasks', 'notes'];
const POSTI = ['dashboard', 'calendar', ...LISTE, 'budget', 'settings'];
const CUCINA = ['meals', 'recipes', 'pantry'];
/** What works with calendar, lists and money comes first. */
const VICINI = ['tasks', 'notes', 'kitchen', 'birthdays', 'documents'];
const LISTA_KEY = 'yuvomi-lista';

function ultimaLista(): string | null {
  try { return sessionStorage.getItem(LISTA_KEY); } catch { return null; }
}

/** The modules behind "Liste", in the order of the selector. */
export function vociListe(items: NavItem[]): NavItem[] {
  return LISTE.map((mod) => items.find((item) => item.module === mod)).filter((item) => item !== undefined);
}

/** One entry for three lists; with a single list it carries that list's name. */
function voceListe(items: NavItem[]): NavItem | null {
  const liste = vociListe(items);
  const qui = liste.find((item) => item.path === ultimaLista()) ?? liste[0];
  if (!qui) return null;
  // An address of its own: counts are painted by address, and one entry for three lists carries none.
  return { ...qui, path: '/liste', navHref: qui.path, module: 'shopping', navId: 'liste', label: liste.length > 1 ? parola('liste') : qui.label, icon: MODULE_ICON.shopping };
}

/** Oggi, Calendario, Liste, Soldi - what is switched off leaves its place free. */
export function vociBarra(items: NavItem[]): NavItem[] {
  const modulo = (mod: string) => items.find((item) => item.module === mod);
  const oggi = modulo('dashboard');
  const soldi = modulo('budget');
  return [
    oggi && { ...oggi, label: parola('oggi') },
    modulo('calendar'),
    voceListe(items),
    soldi && { ...soldi, navHref: '/budget?tab=split-expenses', label: parola('soldi') },
  ].filter((item) => !!item);
}

export function voceAltro(label = t('nav.more'), icon = 'more-horizontal'): NavItem {
  return { path: '/altro', label, icon, module: 'altro', navId: 'altro' };
}

/** What is switched on besides the bar. The kitchen is one space: meals, recipes, pantry. */
export function vociSpazi(items: NavItem[]): NavItem[] {
  const out: NavItem[] = [];
  for (const item of items) {
    if (POSTI.includes(item.module)) continue;
    if (!item.kitchenGroup) out.push(item);
    else if (!out.some((x) => x.navId === 'kitchen')) {
      out.push({ ...(currentKitchenDestination() ?? item), navId: 'kitchen', label: t('nav.kitchen'), icon: MODULE_ICON.kitchen });
    }
  }
  return out;
}

export interface DaScoprire { voce: NavItem; moduli: string[]; vicino: boolean }

/** What this person could use and does not: hidden for themselves, or off for the household. */
export function daScoprire(items: NavItem[]): DaScoprire[] {
  const spento = (mod: string) => routerState._disabledModules.has(mod) || shellState._hiddenModules.has(mod);
  const catalogo = navCatalog().filter((item) => item.module !== 'settings' && item.module !== 'dashboard'
    && !item.module.startsWith('third-party-') && canAccessNavModule(item.module));
  const out: DaScoprire[] = catalogo
    .filter((item) => !item.kitchenGroup && spento(item.module))
    .map((voce) => ({ voce, moduli: [voce.module], vicino: VICINI.includes(voce.module) }));
  // The kitchen is offered only while all three parts are off; single parts: Settings, Active modules.
  if (!items.some((item) => CUCINA.includes(item.module))) {
    const parti = catalogo.filter((item) => CUCINA.includes(item.module));
    if (parti.length) {
      out.push({
        voce: { ...parti[0], navId: 'kitchen', label: t('nav.kitchen'), icon: MODULE_ICON.kitchen },
        moduli: parti.map((item) => item.module),
        vicino: true,
      });
    }
  }
  const posto = ({ voce }: DaScoprire) => (VICINI.indexOf(voce.navId ?? voce.module) + 1) || VICINI.length + 1;
  return out.sort((a, b) => posto(a) - posto(b));
}

/** The sidebar: the places of the bar, the spaces, the way to the rest, the settings. */
export function colonna(items: NavItem[], voceEl: (item: NavItem) => HTMLElement, cucinaEl: () => HTMLElement): HTMLElement[] {
  const out = vociBarra(items).map(voceEl);
  const spazi = vociSpazi(items);
  if (spazi.length) {
    const gruppo = document.createElement('div');
    gruppo.className = 'nav-sidebar__group';
    gruppo.setAttribute('role', 'group');
    gruppo.setAttribute('aria-labelledby', 'nav-section-spazi');
    const titolo = document.createElement('div');
    titolo.className = 'nav-section-label';
    titolo.id = 'nav-section-spazi';
    titolo.textContent = parola('spazi');
    gruppo.append(titolo, ...spazi.map((item) => (item.navId === 'kitchen' ? cucinaEl() : voceEl(item))));
    out.push(gruppo);
  }
  if (daScoprire(items).length) out.push(voceEl(voceAltro(parola('scoprire'), 'compass')));
  return out;
}

/** After updateNav() has marked the entries by address: "Liste" stands for three, "Altro" for the rest. */
export function segnaVoci(path: string, items: NavItem[]): void {
  if (!vistaSemplice()) return;
  const liste = vociListe(items);
  notaListe(liste.map((item) => item.path));
  const lista = liste.find((item) => item.path === path);
  if (lista) {
    try { sessionStorage.setItem(LISTA_KEY, path); } catch { /* private mode: the first list opens */ }
    document.querySelectorAll<HTMLAnchorElement>('[data-nav-id="liste"]').forEach((el) => {
      el.dataset.navHref = path;
      el.href = path;
      el.setAttribute('aria-current', 'page');
    });
  }
  const altro = document.querySelector('.nav-bottom [data-nav-id="altro"]');
  if (altro && !document.querySelector('.nav-bottom [aria-current="page"]')) altro.setAttribute('aria-current', 'page');
}
