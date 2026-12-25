/**
 * Module: switching a space on (coppia)
 * Purpose: One small dialog that says what a space is for and turns it on, from Altro and from
 *          the hints. What is hidden is a personal choice; what is off for the household only an
 *          admin can turn on, exactly as in Settings (Navigation, Active modules).
 * Dependencies: modal.js, preferences-cache.ts, router state.
 */
import { html } from 'lit-html';
import { closeModal, confirmModal, openModal } from '/components/modal.js';
import { getPreferences, resetPreferencesCache, savePreferences } from '/settings/preferences-cache.ts';
import { setDisabledModules, setHiddenModules } from '/shell/modules.ts';
import { navigate } from '/shell/navigation.ts';
import { routerState } from '/shell/router/state.ts';
import { elementsOf } from '/utils/lit-draw.ts';
import { showToast } from '/utils/toast-show.ts';
import { dire } from './parole.ts';
import type { Voce } from './parole.ts';
import { parola, vistaNuova } from './vista.ts';
import type { Parola } from './vista.ts';
import type { DaScoprire } from './barra.ts';

/** The words of the view that is on; both have these keys. */
const detto = (chiave: Parola & Voce, valori?: Record<string, string>) => (vistaNuova() ? dire : parola)(chiave, valori);

export const frase = (x: DaScoprire) => detto((x.voce.navId ?? x.voce.module) as Parola & Voce);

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
    showToast(detto('fatto', { nome }), 'success');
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
          <p class="modal-confirm__detail">${detto('chiedi')}</p>
          <div class="modal-panel__footer"><button type="button" class="btn btn--primary" @click=${() => closeModal({ force: true })}>${detto('capito')}</button></div>`));
      },
    });
    return;
  }
  const usa = await confirmModal(nome, {
    detail: `${frase(x)}.`,
    confirmLabel: detto('usa', { nome }),
    onConfirm: () => accendi(moduli, admin),
  });
  if (usa) await usalo(moduli[0]);
}
