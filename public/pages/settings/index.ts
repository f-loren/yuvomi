/**
 * Module: Settings - controller
 * Purpose: Thin controller for the settings section. Resolves auth refresh,
 *          state migration, role guards and the choice of the target sheet and
 *          delegates all rendering to the settings shell. Every page-specific
 *          logic (including API endpoints) lives in the sheet modules.
 * Dependencies: /api.js, /settings/registry.ts, /settings/shell/index.ts
 */

import { auth } from '/api.js';
import { getLocale } from '/i18n.js';
import {
  SETTINGS_STORAGE_KEY,
  filterSettingsDomains,
  findSettingsLeaf,
  movedSettingsUrl,
  readStoredSettingsDestination, settingsOverviewShown, markSettingsOverviewEntry, type SettingsUser,
} from '/settings/registry.ts';
import { renderSettingsShell } from '/settings/shell/index.ts';
import { navigate } from '/shell/navigation.ts';
import { destinazioneRamo, indirizzoImpostazioni, ramoVisibile, voceEsistente } from '/coppia/impostazioni.ts'; // coppia
import { vistaNuova } from '/coppia/vista.ts'; // coppia

const SETTINGS_ROOT = '/settings';
const ACCOUNT_LEAF = '/settings/personal/account';
const SYNC_CALENDAR_LEAF = '/settings/modules/calendar-sync';
const SYNC_CALENDAR_SECTION = 'sync-calendar'; // since R23 its own sheet (D14)
const OVERVIEW_VIEWS = new Set<string | null>(['domains', 'domain']);

// Container of the last mounted shell - the basis for the soft update (update()).
let mountedContainer: HTMLElement | null = null;
// Language of the last rendered shell; a change forces a full re-render.
let renderedLocale: string | null = null;

async function refreshUser(user: SettingsUser | null | undefined): Promise<SettingsUser | null | undefined> {
  if (user) return user;

  try {
    const me = await auth.me();
    if (me?.user) return me.user;
  } catch {
    // Non-critical: the router owns the auth redirect if no user is available.
  }
  return user;
}

// Called from render() while the router is still inside navigate(), where a direct navigate()
// would be a no-op: correct the history at once, navigate in the next macrotask.
function redirectTo(target: string): void {
  history.replaceState({ path: target }, '', target);
  setTimeout(() => {
    void navigate(target, false);
  }, 0);
}

export async function render(container: HTMLElement, { user }: { user?: SettingsUser | null } = {}): Promise<void> {
  try {
    mountedContainer = container;
    renderedLocale = getLocale();
    const currentUser = await refreshUser(user);

    const path = window.location.pathname;
    const query = new URLSearchParams(window.location.search);
    const view = query.get('view');

    // OAuth callback (?sync_ok / ?sync_error) lands on /settings and belongs in the
    // calendar sync sheet, which renders the banner from the query.
    const hasOAuthResult = query.has('sync_ok') || query.has('sync_error');

    if (path === SETTINGS_ROOT) {
      if (hasOAuthResult) {
        const target = vistaNuova()
          ? indirizzoImpostazioni(`${SETTINGS_ROOT}?${query.toString()}`, currentUser) // coppia
          : `${SYNC_CALENDAR_LEAF}?section=${SYNC_CALENDAR_SECTION}&${query.toString()}`;
        if (target !== SETTINGS_ROOT && findSettingsLeaf(SYNC_CALENDAR_LEAF, currentUser)) {
          await redirectTo(target);
          return;
        }
      }

      if (vistaNuova()) { // coppia: root never restores the last visited sheet
        if (query.has('view')) { await redirectTo(SETTINGS_ROOT); return; }
        const ramoId = query.get('ramo');
        if (ramoId) {
          if (!ramoVisibile(ramoId, currentUser)) { await redirectTo(SETTINGS_ROOT); return; }
          const dest = destinazioneRamo(ramoId, currentUser);
          if (dest !== `${SETTINGS_ROOT}?ramo=${encodeURIComponent(ramoId)}`) { await redirectTo(dest); return; }
        }
        await renderSettingsShell(container, { user: currentUser, view: 'domains', domainId: null, query });
        return;
      }

      // Restore the last visited sheet; without a stored target it stays on the
      // overview, instead of letting the first visit silently land in a form
      // (Critique 2026-07-27).
      const destination = OVERVIEW_VIEWS.has(view) || settingsOverviewShown(history.state)
        ? null
        : readStoredSettingsDestination(currentUser);
      if (destination) { await redirectTo(destination); return; }

      const domainId = view === 'domain' ? query.get('domain') : null;
      const known = filterSettingsDomains(currentUser).some((d) => d.id === domainId);
      await renderSettingsShell(container, {
        user: currentUser,
        view: known ? 'domain' : 'domains',
        domainId: known ? domainId : null,
        query,
      });
      markSettingsOverviewEntry();
      return;
    }

    // Direct call of a sheet: role guard + persistence.
    const leaf = findSettingsLeaf(path, currentUser);
    if (!leaf) {
      if (vistaNuova()) { await redirectTo(SETTINGS_ROOT); return; } // coppia
      sessionStorage.setItem('yuvomi:settings:notice', 'accessRedirected');
      await redirectTo(ACCOUNT_LEAF);
      return;
    }
    const voceParam = query.get('voce');
    if (vistaNuova()) { // coppia
      if (!voceParam) {
        const target = indirizzoImpostazioni(path + window.location.search, currentUser);
        if (target !== path + window.location.search) { await redirectTo(target); return; }
      } else if (!voceEsistente(voceParam, currentUser)) {
        await redirectTo(SETTINGS_ROOT);
        return;
      }
    }
    // Moved sheet or retired option: to today's sheet with its section (S2); the
    // other parameters (OAuth result) travel along.
    const moved = movedSettingsUrl(path, window.location.search);
    if (leaf.path !== path || moved) { await redirectTo(moved ?? leaf.path); return; }

    try {
      sessionStorage.setItem(SETTINGS_STORAGE_KEY, leaf.path);
    } catch {
      // Persistence is optional; a failing storage must not block anything.
    }

    await renderSettingsShell(container, { user: currentUser, leaf, query });
  } catch (error) {
    container.replaceChildren();
    throw error;
  }
}

// Soft navigation inside the settings (called by the router): swaps only the detail
// area of the existing shell - the sidebar stays mounted, no slide transition, no new
// auth refresh. Returning false tells the router to render in full (root redirect,
// OAuth, unknown sheet).
export async function update({ user, path, query }: { user?: SettingsUser | null; path?: string; query?: URLSearchParams } = {}): Promise<boolean> {
  if (!mountedContainer?.isConnected) return false;

  // With a locale change an incremental update would leave sidebar and page header in the
  // old language - so a locale change forces a full re-render of the shell.
  const currentLocale = getLocale();
  const localeChanged = renderedLocale !== currentLocale;
  renderedLocale = currentLocale;

  const search = query ?? new URLSearchParams();
  const view = search.get('view');
  const hasOAuthResult = search.has('sync_ok') || search.has('sync_error');

  if (path === SETTINGS_ROOT) {
    if (hasOAuthResult) return false; // otherwise /settings follows the address (R22, D2)
    if (vistaNuova()) { // coppia
      if (search.has('view')) return false;
      const ramoId = search.get('ramo');
      if (ramoId && (!ramoVisibile(ramoId, user) || destinazioneRamo(ramoId, user) !== `${SETTINGS_ROOT}?ramo=${encodeURIComponent(ramoId)}`)) return false;
      await renderSettingsShell(mountedContainer, { user, view: 'domains', domainId: null, query: search, incremental: !localeChanged });
      return true;
    }
    const domainId = view === 'domain' ? search.get('domain') : null;
    const domains = filterSettingsDomains(user);
    const resolvedView = view === 'domain' && domains.some((domain) => domain.id === domainId)
      ? 'domain'
      : 'domains';
    await renderSettingsShell(mountedContainer, {
      user,
      view: resolvedView,
      domainId: resolvedView === 'domain' ? domainId : null,
      query: search,
      incremental: !localeChanged,
    });
    markSettingsOverviewEntry();
    return true;
  }

  const leaf = findSettingsLeaf(path, user);
  // Moved (sheet or option): not incremental; the regular path redirects.
  if (!leaf || leaf.path !== path || movedSettingsUrl(path as string, search)) return false;
  if (vistaNuova() && (!search.has('voce') || !voceEsistente(search.get('voce')!, user))) return false; // coppia

  try {
    sessionStorage.setItem(SETTINGS_STORAGE_KEY, leaf.path);
  } catch {
    // Persistence is optional; a failing storage must not block anything.
  }

  await renderSettingsShell(mountedContainer, { user, leaf, query: search, incremental: !localeChanged });
  return true;
}
