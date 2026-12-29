/**
 * Module: the settings tree UI of the new interface (coppia)
 * Purpose: Renders the root, branches, headers and derived single-voice leaves under /settings.
 * Dependencies: lit-html, /i18n.js, /settings/registry.ts, /settings/shell/common.ts,
 *               /shell/navigation.ts, ./albero.ts, ./parole.ts, ./pezzi.ts.
 */
import { html } from 'lit-html';
import { t } from '/i18n.js';
import {
  SETTINGS_STORAGE_KEY,
  findSettingsLeaf,
  movedSettingsUrl,
  settingsLeafDescription,
  settingsLeafLabel,
  settingsSheetSections,
  settingsSheetsForDomain,
  type SettingsLeaf,
  type SettingsSection,
  type SettingsUser,
} from '/settings/registry.ts';
import { goTo, hydrateIcons } from '/settings/shell/common.ts';
import { openSearch } from '/shell/navigation.ts';
import { prefersInkText } from '/utils/contrast.ts';
import { initials } from '/utils/initials.ts';
import { draw, elementsOf, lazyImage } from '/utils/lit-draw.ts';
import { safeUrl } from '/utils/safe-url.ts';
import {
  destinazioneRamo,
  extensionLeafById,
  indirizzoImpostazioni,
  indirizzoVoce,
  percorsoDiRamo,
  percorsoDiVoce,
  ramoDiretto,
  ramoVisibile,
  scopeDiVoce,
  sezioniDiVoce,
  trovaRamo,
  trovaVoce,
  voceVisibile,
  vociVisibili,
  type RamoAlbero,
  type VoceAlbero,
} from './albero.ts';
import { dire, type Voce } from './parole.ts';
import { gruppo, riquadri, type Riga } from './pezzi.ts';

const GRUPPI_RADICE: readonly { titolo: Voce; voci: readonly string[] }[] = Object.freeze([
  { titolo: 'sezioni', voci: ['oggi', 'calendario', 'casa', 'finanze'] },
  { titolo: 'applicazione', voci: ['dispositivo', 'famiglia', 'funzioni', 'sistema'] },
]);

export function profonditaAlbero(activeLeaf: SettingsLeaf | null, query: URLSearchParams | undefined, user: SettingsUser | null | undefined): number {
  const voceId = query?.get('voce');
  if (activeLeaf && voceId) {
    if (voceId.startsWith('extension-')) return 2;
    const voce = trovaVoce(voceId);
    if (!voce) return 0;
    const ramo = trovaRamo(voce.ramo);
    if (!ramo) return 1;
    const diretta = Boolean(ramoDiretto(ramo.id, user));
    if (ramo.padre) return diretta ? 2 : 3;
    return diretta ? 1 : 2;
  }
  const ramoId = query?.get('ramo');
  if (ramoId) {
    const ramo = trovaRamo(ramoId);
    if (!ramo) return 0;
    return ramo.padre ? 2 : 1;
  }
  return 0;
}

function infoTestata(activeLeaf: SettingsLeaf | null, query: URLSearchParams | undefined, user: SettingsUser | null | undefined): { indietro: string; percorso: string; titolo: string } | null {
  const voceId = query?.get('voce');
  if (activeLeaf && voceId) {
    if (voceId.startsWith('extension-')) {
      return {
        indietro: '/settings?ramo=funzioni',
        percorso: `${dire('impostazioni')} › ${dire('funzioni')}`,
        titolo: settingsLeafLabel(activeLeaf, t),
      };
    }
    const voce = trovaVoce(voceId);
    if (voce) return percorsoDiVoce(voce, user);
  }
  const ramoId = query?.get('ramo');
  if (ramoId && trovaRamo(ramoId)) return percorsoDiRamo(ramoId);
  return null;
}

export function disegnaTestata(toolbar: HTMLElement, {
  activeLeaf,
  query,
  user,
}: {
  activeLeaf: SettingsLeaf | null;
  query: URLSearchParams | undefined;
  user: SettingsUser | null | undefined;
}): void {
  const info = infoTestata(activeLeaf, query, user);
  toolbar.classList.remove('page-toolbar--title-tools');
  if (!info) {
    toolbar.dataset.mode = 'coppia-radice';
    toolbar.classList.add('page-toolbar--narrow');
    draw(toolbar, html`<h1 class="page-toolbar__title">${dire('impostazioni')}</h1>`);
    return;
  }
  toolbar.dataset.mode = 'coppia-livello';
  toolbar.classList.add('page-toolbar--narrow');
  draw(toolbar, html`<a class="coppia-testata__indietro" href=${safeUrl(info.indietro)} aria-label="${dire('indietro')}" @click=${goTo(info.indietro)}
    ><i data-lucide="chevron-left" aria-hidden="true"></i
  ></a><div class="coppia-testata__testo"
    ><p class="coppia-testata__percorso">${info.percorso}</p
    ><h1 class="coppia-testata__titolo">${info.titolo}</h1>
  </div>`);
  hydrateIcons(toolbar);
}

function rigaPersona(user: SettingsUser | null | undefined): HTMLElement {
  const nome = user?.display_name || user?.username || dire('account');
  const sfondo = user?.avatar_color || 'var(--color-accent)';
  const scuro = prefersInkText(user?.avatar_color) ? ' coppia-persona__avatar--ink' : '';
  const href = '/settings?ramo=account';
  return elementsOf(html`<section class="coppia-gruppo pz" aria-label="${dire('account')}"
    ><div class="card"
      ><a class="trow coppia-persona" href=${safeUrl(href)} data-coppia="account" @click=${goTo(href)}
        ><span class="coppia-persona__avatar${scuro}" style="background:${sfondo}" aria-hidden="true"
          >${user?.avatar_data ? lazyImage(user.avatar_data, nome) : initials(nome, '?')}</span
        ><span class="trow-tx"
          ><span class="trow-t">${nome}</span
          ><span class="trow-s">${dire('accountRiga')}</span
        ></span
        ><span class="chev" aria-hidden="true"><i data-lucide="chevron-right"></i></span>
      </a>
    </div>
  </section>`)[0];
}

function rigaRamo(ramoId: string, user: SettingsUser | null | undefined): Riga | null {
  const ramo = trovaRamo(ramoId);
  if (!ramo || !ramoVisibile(ramoId, user)) return null;
  return {
    titolo: dire(ramo.titolo),
    icona: ramo.icona,
    vai: destinazioneRamo(ramoId, user),
    id: ramoId,
  };
}

function disegnaRadice(content: HTMLElement, user: SettingsUser | null | undefined): void {
  const [cercaWrap] = elementsOf(html`<div class="pz"><button type="button" class="coppia-cerca inp" @click=${() => openSearch()}
    ><i data-lucide="search" aria-hidden="true"></i><span>${dire('cerca')}</span></button></div>`);
  const parti: HTMLElement[] = [
    cercaWrap,
    rigaPersona(user),
  ];
  for (const g of GRUPPI_RADICE) {
    const tiles = g.voci.map((id) => rigaRamo(id, user)).filter((x): x is Riga => x !== null);
    if (g.titolo === 'applicazione') tiles.push({ titolo: dire('importazione'), icona: 'file-up', vai: '/importazione', id: 'importazione' });
    if (tiles.length) parti.push(riquadri(dire(g.titolo), tiles));
  }
  parti.push(riquadri(dire('assistenza'), [
    { titolo: dire('aiuto'), icona: 'circle-help', id: 'aiuto', tocca: () => void import('/shell/router/ports.ts').then((m) => m.showHelpModal()) },
    { titolo: dire('novita'), icona: 'history', id: 'novita', tocca: () => void import('/shell/router/changelog.ts').then((m) => m.showChangelogModal()) },
    { titolo: dire('esci'), icona: 'log-out', id: 'esci', tocca: () => void import('/shell/router/ports.ts').then((m) => m.confirmAndLogout()) },
  ]));
  const [wrap] = elementsOf(html`<div class="coppia-impostazioni coppia-nuova"></div>`);
  wrap.append(...parti);
  content.replaceChildren(wrap);
  hydrateIcons(content);
}

function rigaVoce(voce: VoceAlbero): Riga {
  return {
    titolo: dire(voce.titolo),
    frase: voce.sottotitolo ? dire(voce.sottotitolo) : undefined,
    icona: voce.icona,
    vai: indirizzoVoce(voce),
    id: voce.id,
  };
}

function disegnaRamo(content: HTMLElement, ramo: RamoAlbero, user: SettingsUser | null | undefined): void {
  const parti: HTMLElement[] = [];
  if (ramo.gruppi) {
    for (const g of ramo.gruppi) {
      const tiles = g.voci.map((id) => rigaRamo(id, user)).filter((x): x is Riga => x !== null);
      if (tiles.length) parti.push(riquadri(dire(g.titolo), tiles));
    }
  } else {
    const voci = vociVisibili(ramo.id, user);
    if (ramo.raggruppa === false) {
      if (voci.length) parti.push(gruppo('', voci.map(rigaVoce)));
    } else {
      const mine = voci.filter((v) => scopeDiVoce(v, user) === 'mine');
      const household = voci.filter((v) => scopeDiVoce(v, user) === 'household');
      const both = mine.length > 0 && household.length > 0;
      if (mine.length) parti.push(gruppo(both ? dire('personali') : '', mine.map(rigaVoce)));
      if (household.length) parti.push(gruppo(both ? dire('perLaFamiglia') : '', household.map(rigaVoce)));
    }
    if (ramo.id === 'funzioni') {
      const estensioni = settingsSheetsForDomain('modules', user)
        .filter((l) => l.id.startsWith('extension-') && l.extensionModule)
        .map((l): Riga => ({
          titolo: settingsLeafLabel(l, t),
          frase: settingsLeafDescription(l, t) || undefined,
          icona: l.icon,
          vai: `${l.path}?voce=${encodeURIComponent(l.id)}`,
          id: l.id,
        }));
      if (estensioni.length) parti.push(gruppo(dire('estensioni'), estensioni));
    }
  }
  const [wrap] = elementsOf(html`<div class="coppia-impostazioni coppia-nuova"></div>`);
  wrap.append(...parti);
  content.replaceChildren(wrap);
  hydrateIcons(content);
  if (ramo.id === 'funzioni') {
    void import('./zona.ts').then(({ righeDisponibili }) => {
      if (!wrap.isConnected) return;
      const spente = righeDisponibili();
      if (!spente.length) return;
      const card = gruppo(dire('disponibili'), spente);
      wrap.append(card);
      hydrateIcons(card);
    });
  }
}

export function renderAlbero(content: HTMLElement, query: URLSearchParams | undefined, user: SettingsUser | null | undefined): void {
  const ramo = trovaRamo(query?.get('ramo'));
  if (ramo && ramoVisibile(ramo.id, user)) {
    disegnaRamo(content, ramo, user);
    return;
  }
  disegnaRadice(content, user);
}

function voceEsistente(voceId: string, user: SettingsUser | null | undefined): boolean {
  if (voceId.startsWith('extension-')) return Boolean(extensionLeafById(voceId, user));
  return voceVisibile(voceId, user);
}

type RenderShellFn = (
  container: HTMLElement,
  opts: { user: SettingsUser | null | undefined; view?: string | null; domainId?: string | null; leaf?: SettingsLeaf | null; query?: URLSearchParams; incremental?: boolean },
) => Promise<void>;

/** Handles the entire settings controller render() branch under vistaNuova(). */
export async function renderAlberoPagina(
  container: HTMLElement,
  path: string,
  query: URLSearchParams,
  user: SettingsUser | null | undefined,
  redirectTo: (target: string) => void,
  renderShell: RenderShellFn,
): Promise<void> {
  if (path === '/settings') {
    if (query.has('sync_ok') || query.has('sync_error')) {
      const target = indirizzoImpostazioni(`/settings?${query.toString()}`, user);
      if (target !== '/settings' && findSettingsLeaf('/settings/modules/calendar-sync', user)) {
        redirectTo(target);
        return;
      }
    }
    if (query.has('view')) { redirectTo('/settings'); return; }
    const ramoId = query.get('ramo');
    if (ramoId) {
      if (!ramoVisibile(ramoId, user)) { redirectTo('/settings'); return; }
      const dest = destinazioneRamo(ramoId, user);
      if (dest !== `/settings?ramo=${encodeURIComponent(ramoId)}`) { redirectTo(dest); return; }
    }
    await renderShell(container, { user, view: 'domains', domainId: null, query });
    return;
  }

  const leaf = findSettingsLeaf(path, user);
  if (!leaf) { redirectTo('/settings'); return; }
  const voceParam = query.get('voce');
  if (!voceParam) {
    const raw = path + window.location.search;
    const target = indirizzoImpostazioni(raw, user);
    if (target !== raw) { redirectTo(target); return; }
  } else if (!voceEsistente(voceParam, user)) {
    redirectTo('/settings');
    return;
  }
  const moved = movedSettingsUrl(path, window.location.search);
  if (leaf.path !== path || moved) { redirectTo(moved ?? leaf.path); return; }
  try { sessionStorage.setItem(SETTINGS_STORAGE_KEY, leaf.path); } catch { /* optional */ }
  await renderShell(container, { user, leaf, query });
}

/** Handles the entire settings controller update() branch under vistaNuova(). */
export async function aggiornaAlberoPagina(
  container: HTMLElement,
  path: string,
  search: URLSearchParams,
  user: SettingsUser | null | undefined,
  incremental: boolean,
  renderShell: RenderShellFn,
): Promise<boolean> {
  if (path === '/settings') {
    if (search.has('sync_ok') || search.has('sync_error') || search.has('view')) return false;
    const ramoId = search.get('ramo');
    if (ramoId && (!ramoVisibile(ramoId, user) || destinazioneRamo(ramoId, user) !== `/settings?ramo=${encodeURIComponent(ramoId)}`)) return false;
    await renderShell(container, { user, view: 'domains', domainId: null, query: search, incremental });
    return true;
  }
  const leaf = findSettingsLeaf(path, user);
  if (!leaf || leaf.path !== path || movedSettingsUrl(path, search)) return false;
  if (!search.has('voce') || !voceEsistente(search.get('voce')!, user)) return false;
  try { sessionStorage.setItem(SETTINGS_STORAGE_KEY, leaf.path); } catch { /* optional */ }
  await renderShell(container, { user, leaf, query: search, incremental });
  return true;
}

/** Builds a derived single-voice leaf and its visible sections for leaf.ts. */
export function voceFoglio(
  leaf: SettingsLeaf,
  user: SettingsUser | null | undefined,
  query: URLSearchParams | undefined,
): { id: string; leaf: SettingsLeaf; sections: SettingsSection[] } | null {
  const voceId = query?.get('voce');
  if (!voceId) return null;
  if (voceId.startsWith('extension-')) {
    const extLeaf = extensionLeafById(voceId, user);
    if (!extLeaf) return null;
    return {
      id: voceId,
      leaf: { ...leaf, id: voceId, labelKey: settingsLeafLabel(extLeaf, t), descriptionKey: undefined, module: undefined },
      sections: settingsSheetSections(extLeaf, user),
    };
  }
  const voce = trovaVoce(voceId);
  if (!voce) return null;
  const sections = sezioniDiVoce(voce, user);
  if (!sections.length) return null;
  return {
    id: voce.id,
    leaf: { ...leaf, id: voce.id, labelKey: dire(voce.titolo), descriptionKey: undefined, module: undefined },
    sections,
  };
}
