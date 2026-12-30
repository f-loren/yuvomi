/**
 * Module: switching a space on (coppia)
 * Purpose: Which spaces are off, and one small dialog that says what a space is for and turns it
 *          on, from Profilo. What is hidden is a personal choice; what is off for the household only an
 *          admin can turn on, exactly as in Settings (Navigation, Active modules).
 * Dependencies: modal.js, preferences-cache.ts, router state.
 */
import { html } from 'lit-html';
import { closeModal, confirmModal, openModal } from '/components/modal/index.ts';
import { getPreferences, resetPreferencesCache, savePreferences } from '/settings/preferences-cache.ts';
import { setDisabledModules, setHiddenModules } from '/shell/modules.ts';
import { navigate } from '/shell/navigation.ts';
import { navCatalog } from '/shell/router/nav-items.ts';
import { routerState, shellState } from '/shell/router/state.ts';
import type { NavItem } from '/shell/router/state.ts';
import { canAccessNavModule } from '/permissions.ts';
import { MODULE_ICON } from '/nav-icons.ts';
import { t } from '/i18n.js';
import { elementsOf } from '/utils/lit-draw.ts';
import { showToast } from '/utils/toast-show.ts';
import { dire } from './parole.ts';
import type { Voce } from './parole.ts';

const CUCINA = ['meals', 'recipes', 'pantry'];
/** What works with calendar, lists and money comes first. */
const VICINI = ['tasks', 'notes', 'kitchen', 'birthdays', 'documents'];

export interface DaScoprire { voce: NavItem; moduli: string[]; vicino: boolean }

/** What this person could use and does not: hidden for themselves, or off for the household. */
export function daScoprire(items: NavItem[]): DaScoprire[] {
  const spento = (mod: string) => routerState._disabledModules.has(mod) || shellState._hiddenModules.has(mod);
  const catalogo = navCatalog().filter((item) => item.module !== 'settings' && item.module !== 'dashboard'
    && !item.module.startsWith('third-party-') && canAccessNavModule(item.module));
  const out: DaScoprire[] = catalogo
    .filter((item) => !CUCINA.includes(item.module) && spento(item.module))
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

export const frase = (x: DaScoprire) => dire((x.voce.navId ?? x.voce.module) as Voce);

/** Fresh from the server: the other one may have changed the list in the meantime. */
function fresche() {
  resetPreferencesCache();
  return getPreferences();
}

async function accendi(moduli: string[], admin: boolean): Promise<void> {
  const preferenze = await fresche();
  const senza = (lista: string[] | undefined) => (lista ?? []).filter((mod) => !moduli.includes(mod));
  const nascosti = senza(preferenze.hidden_modules);
  const spenti = senza(preferenze.disabled_modules);
  const patch: Record<string, string[]> = {};
  if (nascosti.length !== (preferenze.hidden_modules ?? []).length) patch.hidden_modules = nascosti;
  if (admin && spenti.length !== (preferenze.disabled_modules ?? []).length) patch.disabled_modules = spenti;
  if (Object.keys(patch).length) await savePreferences(patch);
  setHiddenModules(nascosti);
  setDisabledModules(patch.disabled_modules ?? preferenze.disabled_modules ?? []);
}

export async function offri(x: DaScoprire): Promise<void> {
  const nome = x.voce.label;
  const usalo = async (mod: string) => {
    await navigate(`/${mod}`);
    showToast(dire('fatto', { nome }), 'success');
  };
  let acceso: string | undefined;
  const qui = location.pathname;
  try {
    const { hidden_modules: nascosti = [], disabled_modules: spenti = [] } = await Promise.race([
      fresche(), new Promise<never>((_, basta) => { setTimeout(basta, 1500); }),
    ]);
    setHiddenModules(nascosti);
    setDisabledModules(spenti);
    acceso = x.moduli.find((mod) => !nascosti.includes(mod) && !spenti.includes(mod));
  } catch { /* no or slow connection: go on with what is known; switching on reports its own error */ }
  if (location.pathname !== qui) return; // gone elsewhere in the meantime
  if (acceso) return usalo(acceso);
  const admin = routerState.currentUser?.role === 'admin';
  const moduli = admin ? x.moduli : x.moduli.filter((mod) => !routerState._disabledModules.has(mod));
  if (!moduli.length) {
    openModal({
      title: nome,
      size: 'sm',
      content: '',
      onSave(panel: HTMLElement) {
        panel.querySelector('.modal-panel__body')?.replaceChildren(...elementsOf(html`<p class="modal-confirm__detail">${frase(x)}.</p>
          <p class="modal-confirm__detail">${dire('chiedi')}</p>
          <div class="modal-panel__footer"><button type="button" class="btn btn--primary" @click=${() => closeModal({ force: true })}>${dire('capito')}</button></div>`));
      },
    });
    return;
  }
  const usa = await confirmModal(nome, {
    detail: `${frase(x)}.`,
    confirmLabel: dire('usa', { nome }),
    onConfirm: () => accendi(moduli, admin),
  });
  if (usa) await usalo(moduli[0]);
}
