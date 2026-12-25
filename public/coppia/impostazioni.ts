/**
 * Module: the settings tree of the new interface (coppia)
 * Purpose: Organises every section of SETTINGS_SECTIONS into branches, sub-branches and voices
 *          under /settings, with pure helpers for visibility, URL redirection and breadcrumbs.
 * Dependencies: /settings/registry.ts, /nav-icons.ts, ./parole.ts, ./vista.ts.
 */
import { html } from 'lit-html';
import { t } from '/i18n.js';
import { MODULE_ICON } from '/nav-icons.ts';
import {
  SETTINGS_LEAVES,
  SETTINGS_SECTIONS,
  extensionSettingsPaths,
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
import { dire, type Voce } from './parole.ts';
import { gruppo, riquadri, type Riga } from './pezzi.ts';
import { vistaNuova } from './vista.ts';

type ScopeRamo = 'mine' | 'household';

interface VoceAlbero {
  id: string;
  ramo: string;
  titolo: Voce;
  sottotitolo?: Voce;
  icona: string;
  percorso: string;
  sezioni: readonly string[];
  /** Overrides scope grouping when a voice combines personal and household sections (e.g. weather). */
  scope?: ScopeRamo;
  /** Needed for voices that isolate an admin-only part of a shared section. */
  adminOnly?: boolean;
}

interface GruppoRiquadri {
  titolo: Voce;
  voci: readonly string[];
}

interface RamoAlbero {
  id: string;
  titolo: Voce;
  icona: string;
  padre?: string;
  /** Set false when the branch mixes scopes without scope headings (Famiglia). */
  raggruppa?: boolean;
  /** Tile groups for branch views that show sub-branches (Casa). */
  gruppi?: readonly GruppoRiquadri[];
}

export const SEZIONI_DIVISE: ReadonlySet<string> = new Set([
  'personal-account',
  'personal-appearance',
  'personal-notifications',
]);

const GRUPPI_RADICE: readonly GruppoRiquadri[] = Object.freeze([
  { titolo: 'sezioni', voci: ['oggi', 'calendario', 'casa', 'finanze'] },
  { titolo: 'applicazione', voci: ['dispositivo', 'famiglia', 'funzioni', 'sistema'] },
]);

export const RAMI: readonly RamoAlbero[] = Object.freeze([
  { id: 'account', titolo: 'account', icona: 'circle-user' },
  { id: 'oggi', titolo: 'oggi', icona: MODULE_ICON.dashboard },
  { id: 'calendario', titolo: 'calendario', icona: MODULE_ICON.calendar },
  { id: 'finanze', titolo: 'finanze', icona: MODULE_ICON.budget },
  { id: 'dispositivo', titolo: 'dispositivoRamo', icona: 'smartphone' },
  { id: 'famiglia', titolo: 'famiglia', icona: 'users', raggruppa: false },
  { id: 'funzioni', titolo: 'funzioni', icona: 'layout-grid' },
  { id: 'sistema', titolo: 'sistema', icona: 'server' },
  {
    id: 'casa',
    titolo: 'casa',
    icona: 'house',
    gruppi: [
      { titolo: 'organizzazione', voci: ['attivita', 'turni', 'documenti'] },
      { titolo: 'cucinaSpesa', voci: ['cucina'] },
      { titolo: 'abitazione', voci: ['pulizie', 'rifiuti', 'inventario'] },
      { titolo: 'persone', voci: ['contatti', 'salute', 'ricompense'] },
    ],
  },
  { id: 'attivita', titolo: 'attivita', icona: MODULE_ICON.tasks, padre: 'casa' },
  { id: 'turni', titolo: 'turni', icona: MODULE_ICON.schedule, padre: 'casa' },
  { id: 'documenti', titolo: 'documenti', icona: MODULE_ICON.documents, padre: 'casa' },
  { id: 'cucina', titolo: 'cucina', icona: MODULE_ICON.kitchen, padre: 'casa' },
  { id: 'pulizie', titolo: 'pulizie', icona: MODULE_ICON.housekeeping, padre: 'casa' },
  { id: 'rifiuti', titolo: 'rifiuti', icona: MODULE_ICON.waste, padre: 'casa' },
  { id: 'inventario', titolo: 'inventario', icona: MODULE_ICON.inventory, padre: 'casa' },
  { id: 'contatti', titolo: 'contatti', icona: MODULE_ICON.contacts, padre: 'casa' },
  { id: 'salute', titolo: 'salute', icona: MODULE_ICON.health, padre: 'casa' },
  { id: 'ricompense', titolo: 'ricompense', icona: MODULE_ICON.rewards, padre: 'casa' },
]);

export const VOCI: readonly VoceAlbero[] = Object.freeze([
  // Account
  { id: 'dati-personali', ramo: 'account', titolo: 'datiPersonali', sottotitolo: 'datiPersonaliS', icona: 'circle-user', percorso: '/settings/personal/account', sezioni: ['personal-account'] },
  { id: 'password-accesso', ramo: 'account', titolo: 'passwordAccesso', sottotitolo: 'passwordAccessoS', icona: 'lock', percorso: '/settings/personal/account', sezioni: ['personal-account'] },
  { id: 'altri-dispositivi', ramo: 'account', titolo: 'altriDispositivi', sottotitolo: 'altriDispositiviS', icona: 'smartphone', percorso: '/settings/personal/account', sezioni: ['personal-account'] },
  // Oggi
  { id: 'meteo', ramo: 'oggi', titolo: 'meteo', sottotitolo: 'meteoS', icona: 'cloud-sun', percorso: '/settings/personal/weather', sezioni: ['personal-weather', 'admin-weather'], scope: 'mine' },
  { id: 'scadenze', ramo: 'oggi', titolo: 'scadenze', sottotitolo: 'scadenzeS', icona: 'hourglass', percorso: '/settings/modules/overview', sezioni: ['modules-countdowns'] },
  // Calendario
  { id: 'nuovi-eventi', ramo: 'calendario', titolo: 'nuoviEventi', sottotitolo: 'nuoviEventiS', icona: 'calendar-plus', percorso: '/settings/modules/calendar', sezioni: ['personal-calendar'] },
  { id: 'calendari-abbonamento', ramo: 'calendario', titolo: 'calendariAbbonamento', sottotitolo: 'calendariAbbonamentoS', icona: 'rss', percorso: '/settings/modules/calendar', sezioni: ['personal-calendar-subscriptions'] },
  { id: 'esportazione-calendario', ramo: 'calendario', titolo: 'esportazione', sottotitolo: 'esportazioneCalendarioS', icona: 'share-2', percorso: '/settings/modules/calendar', sezioni: ['personal-feeds', 'feed-birthdays'] },
  { id: 'settimana-festivita', ramo: 'calendario', titolo: 'settimanaFestivita', sottotitolo: 'settimanaFestivitaS', icona: 'calendar', percorso: '/settings/modules/calendar', sezioni: ['modules-calendar'] },
  { id: 'account-collegati', ramo: 'calendario', titolo: 'accountCollegati', sottotitolo: 'accountCollegatiS', icona: 'refresh-cw', percorso: '/settings/modules/calendar-sync', sezioni: ['sync-calendar'] },
  // Finanze
  { id: 'finanze', ramo: 'finanze', titolo: 'finanze', icona: MODULE_ICON.budget, percorso: '/settings/modules/budget', sezioni: ['personal-appearance', 'options-budget'], adminOnly: true },
  // Dispositivo
  { id: 'tema', ramo: 'dispositivo', titolo: 'tema', sottotitolo: 'temaS', icona: 'palette', percorso: '/settings/personal/appearance', sezioni: ['personal-appearance'] },
  { id: 'lingua', ramo: 'dispositivo', titolo: 'lingua', sottotitolo: 'linguaS', icona: 'globe', percorso: '/settings/personal/appearance', sezioni: ['personal-appearance'] },
  { id: 'notifiche', ramo: 'dispositivo', titolo: 'notifiche', sottotitolo: 'notificheVoceS', icona: 'bell', percorso: '/settings/personal/notifications', sezioni: ['personal-notifications'] },
  { id: 'installazione-schermo', ramo: 'dispositivo', titolo: 'installazioneSchermo', sottotitolo: 'installazioneSchermoS', icona: 'smartphone', percorso: '/settings/personal/device', sezioni: ['personal-device', 'device-display'] },
  // Famiglia
  { id: 'membri', ramo: 'famiglia', titolo: 'membri', sottotitolo: 'membriVoceS', icona: 'users', percorso: '/settings/admin/family', sezioni: ['admin-family'] },
  { id: 'ruoli-autorizzazioni', ramo: 'famiglia', titolo: 'ruoliAutorizzazioni', sottotitolo: 'ruoliAutorizzazioniS', icona: 'shield-check', percorso: '/settings/admin/permissions', sezioni: ['admin-permissions'] },
  { id: 'regione', ramo: 'famiglia', titolo: 'regioneFormati', sottotitolo: 'regioneFormatiS', icona: 'globe', percorso: '/settings/personal/appearance', sezioni: ['personal-appearance'] },
  { id: 'canali-notifica', ramo: 'famiglia', titolo: 'canaliNotifica', sottotitolo: 'canaliNotificaS', icona: 'bell-ring', percorso: '/settings/personal/notifications', sezioni: ['personal-notifications'], adminOnly: true },
  { id: 'tablet-parete', ramo: 'famiglia', titolo: 'tabletParete', sottotitolo: 'tabletPareteS', icona: 'tablet-smartphone', percorso: '/settings/admin/displays', sezioni: ['admin-displays'] },
  // Funzioni
  { id: 'funzioni-attive', ramo: 'funzioni', titolo: 'funzioniAttive', sottotitolo: 'funzioniAttiveS', icona: 'toggle-right', percorso: '/settings/modules/active', sezioni: ['modules-active'] },
  { id: 'ordine-visibilita', ramo: 'funzioni', titolo: 'ordine', sottotitolo: 'ordineS', icona: 'panel-left', percorso: '/settings/modules/navigation', sezioni: ['modules-navigation'] },
  { id: 'colori', ramo: 'funzioni', titolo: 'coloriFunzioni', sottotitolo: 'coloriFunzioniS', icona: 'palette', percorso: '/settings/personal/appearance', sezioni: ['personal-appearance'] },
  { id: 'estensioni', ramo: 'funzioni', titolo: 'estensioni', sottotitolo: 'estensioniS', icona: 'package-plus', percorso: '/settings/modules/install', sezioni: ['modules-install'] },
  // Sistema
  { id: 'backup', ramo: 'sistema', titolo: 'backupRipristino', sottotitolo: 'backupRipristinoS', icona: 'database-backup', percorso: '/settings/admin/backup', sezioni: ['admin-backup'] },
  { id: 'email', ramo: 'sistema', titolo: 'email', sottotitolo: 'emailS', icona: 'mail', percorso: '/settings/admin/email', sezioni: ['admin-email'] },
  { id: 'immich', ramo: 'sistema', titolo: 'immich', sottotitolo: 'immichS', icona: 'image', percorso: '/settings/admin/integrations', sezioni: ['admin-immich'] },
  { id: 'accesso-api', ramo: 'sistema', titolo: 'accessoApi', sottotitolo: 'accessoApiS', icona: 'key-round', percorso: '/settings/admin/api', sezioni: ['admin-api'] },
  { id: 'versione-diagnostica', ramo: 'sistema', titolo: 'versioneDiagnostica', sottotitolo: 'versioneDiagnosticaS', icona: 'info', percorso: '/settings/admin/system', sezioni: ['admin-system'] },
  // Casa > Attivita
  { id: 'nuove-attivita', ramo: 'attivita', titolo: 'nuoveAttivita', sottotitolo: 'nuoveAttivitaS', icona: 'list-plus', percorso: '/settings/modules/tasks', sezioni: ['personal-tasks'] },
  { id: 'elenco-attivita', ramo: 'attivita', titolo: 'elenco', sottotitolo: 'elencoS', icona: 'list-checks', percorso: '/settings/modules/tasks', sezioni: ['options-tasks'] },
  { id: 'promemoria-caldav', ramo: 'attivita', titolo: 'promemoriaCaldav', sottotitolo: 'promemoriaCaldavS', icona: 'refresh-cw', percorso: '/settings/modules/tasks', sezioni: ['sync-reminders'] },
  // Casa > Turni
  { id: 'promemoria-ore', ramo: 'turni', titolo: 'promemoriaOre', sottotitolo: 'promemoriaOreS', icona: 'clock', percorso: '/settings/modules/schedule', sezioni: ['personal-schedule'] },
  { id: 'esportazione-turni', ramo: 'turni', titolo: 'esportazione', sottotitolo: 'esportazioneTurniS', icona: 'share-2', percorso: '/settings/modules/schedule', sezioni: ['feed-schedule'] },
  { id: 'modelli-turni', ramo: 'turni', titolo: 'modelli', sottotitolo: 'modelliS', icona: 'layout-list', percorso: '/settings/modules/schedule', sezioni: ['options-schedule'] },
  // Casa > Documenti
  { id: 'cartelle-dinamiche', ramo: 'documenti', titolo: 'cartelleDinamiche', sottotitolo: 'cartelleDinamicheS', icona: 'folder-search', percorso: '/settings/modules/documents', sezioni: ['documents-live-folders'] },
  { id: 'archivio', ramo: 'documenti', titolo: 'archivio', sottotitolo: 'archivioS', icona: 'hard-drive', percorso: '/settings/modules/documents', sezioni: ['documents-storage'] },
  { id: 'gestione-documentale', ramo: 'documenti', titolo: 'gestioneDocumentale', sottotitolo: 'gestioneDocumentaleS', icona: 'file-text', percorso: '/settings/modules/documents', sezioni: ['documents-dms'] },
  // Casa > Cucina, Pulizie, Rifiuti, Inventario, Contatti
  { id: 'cucina', ramo: 'cucina', titolo: 'cucina', icona: MODULE_ICON.kitchen, percorso: '/settings/modules/kitchen', sezioni: ['modules-kitchen'] },
  { id: 'pulizie', ramo: 'pulizie', titolo: 'pulizie', icona: MODULE_ICON.housekeeping, percorso: '/settings/modules/housekeeping', sezioni: ['options-housekeeping'] },
  { id: 'rifiuti', ramo: 'rifiuti', titolo: 'rifiuti', icona: MODULE_ICON.waste, percorso: '/settings/modules/waste', sezioni: ['feed-waste'] },
  { id: 'inventario', ramo: 'inventario', titolo: 'inventario', icona: MODULE_ICON.inventory, percorso: '/settings/modules/inventory', sezioni: ['feed-inventory'] },
  { id: 'contatti', ramo: 'contatti', titolo: 'contatti', icona: MODULE_ICON.contacts, percorso: '/settings/modules/contacts', sezioni: ['sync-contacts'] },
  // Casa > Salute
  { id: 'viste-salute', ramo: 'salute', titolo: 'visteVisibilita', sottotitolo: 'visteVisibilitaS', icona: 'eye', percorso: '/settings/modules/health', sezioni: ['personal-health'] },
  { id: 'esportazione-salute', ramo: 'salute', titolo: 'esportazione', sottotitolo: 'esportazioneSaluteS', icona: 'share-2', percorso: '/settings/modules/health', sezioni: ['feed-cycle'] },
  { id: 'ciclo-famiglia', ramo: 'salute', titolo: 'cicloFamiglia', sottotitolo: 'cicloFamigliaS', icona: 'activity', percorso: '/settings/modules/health', sezioni: ['options-health'] },
  { id: 'tipi-prevenzione', ramo: 'salute', titolo: 'tipiPrevenzione', sottotitolo: 'tipiPrevenzioneS', icona: 'stethoscope', percorso: '/settings/modules/health', sezioni: ['modules-health'] },
  // Casa > Ricompense
  { id: 'ricompense', ramo: 'ricompense', titolo: 'ricompense', icona: MODULE_ICON.rewards, percorso: '/settings/modules/rewards', sezioni: ['modules-rewards'] },
]);

/** Maps `${sectionId}:${optionKey}` to its voice id for the three split sections. */
const OPZIONI_DIVISE: Readonly<Record<string, string>> = Object.freeze({
  'personal-account:settings.displayNameLabel': 'dati-personali',
  'personal-account:settings.colorLabel': 'dati-personali',
  'personal-account:settings.contactDetailsLegend': 'dati-personali',
  'personal-account:settings.changePassword': 'password-accesso',
  'personal-account:settings.twoFactorTitle': 'password-accesso',
  'personal-account:passkeys.title': 'password-accesso',
  'personal-account:settings.otherSessionsTitle': 'altri-dispositivi',
  'personal-account:settings.oidcLinkTitle': 'password-accesso',
  'personal-appearance:settings.sectionDesign': 'tema',
  'personal-appearance:settings.localeLabel': 'lingua',
  'personal-appearance:settings.dataLanguageLabel': 'regione',
  'personal-appearance:settings.regionLabel': 'regione',
  'personal-appearance:settings.currencyLabel': 'finanze',
  'personal-appearance:settings.timezoneLabel': 'regione',
  'personal-appearance:settings.dateFormatLabel': 'regione',
  'personal-appearance:settings.timeFormatLabel': 'regione',
  'personal-appearance:settings.sectionModuleColors': 'colori',
  'personal-notifications:settings.pushToggleTitle': 'notifiche',
  'personal-notifications:settings.notificationChannelsTitle': 'canali-notifica',
});

/** Fallback branch for sheets whose voices span more than one branch. */
const RAMO_DI_FOGLIO: Readonly<Record<string, string>> = Object.freeze({
  'personal-appearance': 'dispositivo',
  'personal-notifications': 'dispositivo',
  'admin-integrations': 'sistema',
});

const RAMI_BY_ID = new Map(RAMI.map((r) => [r.id, r]));
const VOCI_BY_ID = new Map(VOCI.map((v) => [v.id, v]));
const SEZIONI_BY_ID = new Map(SETTINGS_SECTIONS.map((s) => [s.id, s]));
const FOGLI_BY_ID = new Map(SETTINGS_LEAVES.map((l) => [l.id, l]));

const isAdmin = (user: SettingsUser | null | undefined): boolean => user?.role === 'admin';
const optionKeyOf = (entry: NonNullable<SettingsSection['options']>[number]): string => (typeof entry === 'string' ? entry : entry.key);

const trovaRamo = (id: string | null | undefined): RamoAlbero | null => (id ? RAMI_BY_ID.get(id) ?? null : null);
const trovaVoce = (id: string | null | undefined): VoceAlbero | null => (id ? VOCI_BY_ID.get(id) ?? null : null);

export function sezioniDiVoce(voce: VoceAlbero, user: SettingsUser | null | undefined): SettingsSection[] {
  if (voce.adminOnly && !isAdmin(user)) return [];
  const admin = isAdmin(user);
  const out: SettingsSection[] = [];
  for (const id of voce.sezioni) {
    const section = SEZIONI_BY_ID.get(id);
    if (!section) continue;
    if (section.adminOnly && !admin) continue;
    const sheet = FOGLI_BY_ID.get(section.sheetId);
    if (!sheet || !findSettingsLeaf(sheet.path, user)) continue;
    out.push(section);
  }
  return out;
}

export function voceVisibile(voceOrId: VoceAlbero | string | null | undefined, user: SettingsUser | null | undefined): boolean {
  const voce = typeof voceOrId === 'string' ? trovaVoce(voceOrId) : voceOrId;
  if (!voce) return false;
  return sezioniDiVoce(voce, user).length > 0;
}

function scopeDiVoce(voce: VoceAlbero, user: SettingsUser | null | undefined): ScopeRamo {
  if (voce.scope) return voce.scope;
  const first = sezioniDiVoce(voce, user)[0] ?? SEZIONI_BY_ID.get(voce.sezioni[0]);
  return first?.scope === 'household' ? 'household' : 'mine';
}

function vociVisibili(ramoId: string, user: SettingsUser | null | undefined): VoceAlbero[] {
  return VOCI.filter((v) => v.ramo === ramoId && voceVisibile(v, user));
}

function sottoramiVisibili(ramoId: string, user: SettingsUser | null | undefined): RamoAlbero[] {
  return RAMI.filter((r) => r.padre === ramoId && ramoVisibile(r.id, user));
}

export function ramoVisibile(ramoId: string, user: SettingsUser | null | undefined): boolean {
  const ramo = trovaRamo(ramoId);
  if (!ramo) return false;
  if (ramo.gruppi) return sottoramiVisibili(ramoId, user).length > 0;
  return vociVisibili(ramoId, user).length > 0;
}

/** True when a non-tile branch holds exactly one visible voice and therefore opens directly. */
function ramoDiretto(ramoId: string, user: SettingsUser | null | undefined): VoceAlbero | null {
  const ramo = trovaRamo(ramoId);
  if (!ramo || ramo.gruppi) return null;
  if (ramoId === 'funzioni') return null;
  const vis = vociVisibili(ramoId, user);
  return vis.length === 1 ? vis[0] : null;
}

export function indirizzoVoce(voce: VoceAlbero, extra?: URLSearchParams): string {
  const params = new URLSearchParams(extra);
  params.set('voce', voce.id);
  return `${voce.percorso}?${params.toString()}`;
}

export function destinazioneRamo(ramoId: string, user: SettingsUser | null | undefined): string {
  const diretta = ramoDiretto(ramoId, user);
  if (diretta) return indirizzoVoce(diretta);
  return `/settings?ramo=${encodeURIComponent(ramoId)}`;
}

export function vocePerOpzione(sectionId: string, optionKey: string, user?: SettingsUser | null): VoceAlbero | null {
  if (SEZIONI_DIVISE.has(sectionId)) {
    const mapped = OPZIONI_DIVISE[`${sectionId}:${optionKey}`];
    if (!mapped) return null;
    if (sectionId === 'personal-appearance' && optionKey === 'settings.currencyLabel' && user != null && !voceVisibile('finanze', user)) {
      return trovaVoce('regione');
    }
    return trovaVoce(mapped);
  }
  return VOCI.find((v) => v.sezioni.includes(sectionId)) ?? null;
}

function voceDiSezione(sectionId: string, optionKey?: string | null, user?: SettingsUser | null): VoceAlbero | null {
  if (optionKey) {
    const byOpt = vocePerOpzione(sectionId, optionKey, user);
    if (byOpt) return byOpt;
  }
  if (SEZIONI_DIVISE.has(sectionId)) return null;
  return VOCI.find((v) => v.sezioni.includes(sectionId)) ?? null;
}

function extensionLeafByPath(path: string, user: SettingsUser | null | undefined): SettingsLeaf | null {
  return settingsSheetsForDomain('modules', user).find((l) => l.path === path && l.extensionModule) ?? null;
}

function buildTargetUrl(voce: VoceAlbero, params: URLSearchParams, user?: SettingsUser | null): string {
  if (user != null && !voceVisibile(voce, user)) return '/settings';
  return indirizzoVoce(voce, params);
}

/** Resolves any settings URL (or /profilo) to its canonical tree URL. Never redirects a URL that already carries ?voce=. */
export function indirizzoImpostazioni(rawUrl: string, user?: SettingsUser | null): string {
  if (!vistaNuova()) return rawUrl;
  const [rawBase, rawQuery = ''] = rawUrl.split('?');
  if (rawBase === '/profilo') return '/settings';
  if (rawBase !== '/settings' && !rawBase.startsWith('/settings/')) return rawUrl;

  const params = new URLSearchParams(rawQuery);
  if (params.has('voce')) return rawUrl;

  if (rawBase === '/settings') {
    if (params.has('sync_ok') || params.has('sync_error')) {
      const target = trovaVoce('account-collegati')!;
      if (user != null && !voceVisibile(target, user)) return '/settings';
      params.set('section', 'sync-calendar');
      return indirizzoVoce(target, params);
    }
    if (params.has('ramo')) {
      const ramoId = params.get('ramo');
      if (!ramoId || !trovaRamo(ramoId)) return '/settings';
      if (user != null && !ramoVisibile(ramoId, user)) return '/settings';
      return rawUrl;
    }
    return '/settings';
  }

  let base = rawBase;
  const moved = movedSettingsUrl(base, params);
  if (moved) {
    const [movedBase, movedQuery = ''] = moved.split('?');
    base = movedBase;
    const movedParams = new URLSearchParams(movedQuery);
    params.delete('section');
    params.delete('option');
    for (const [k, v] of movedParams.entries()) params.set(k, v);
  }

  if (extensionSettingsPaths().includes(base)) {
    const extId = `extension-${base.slice(base.lastIndexOf('/') + 1)}`;
    if (user != null && !extensionLeafByPath(base, user)) return '/settings';
    params.set('voce', extId);
    return `${base}?${params.toString()}`;
  }

  const sectionParam = params.get('section');
  const optionParam = params.get('option');
  const sheet = SETTINGS_LEAVES.find((l) => l.path === base);

  if (sectionParam) {
    const bySection = voceDiSezione(sectionParam, optionParam, user);
    if (bySection) {
      if (user != null && !sezioniDiVoce(bySection, user).some((s) => s.id === sectionParam)) return '/settings';
      return buildTargetUrl(bySection, params, user);
    }
  }

  if (optionParam) {
    const candidates = SETTINGS_SECTIONS.filter((s) => (s.options ?? []).some((opt) => optionKeyOf(opt) === optionParam));
    const owner = (sheet && candidates.find((s) => s.sheetId === sheet.id)) ?? candidates[0];
    if (owner) {
      const byOpt = vocePerOpzione(owner.id, optionParam, user);
      if (byOpt) return buildTargetUrl(byOpt, params, user);
    }
  }

  if (!sheet) return '/settings';

  const sheetSectionIds = new Set(SETTINGS_SECTIONS.filter((s) => s.sheetId === sheet.id).map((s) => s.id));
  const matching = VOCI.filter((v) => v.sezioni.some((id) => sheetSectionIds.has(id)) && (user == null || voceVisibile(v, user)));
  if (matching.length === 0) return '/settings';
  if (matching.length === 1) return buildTargetUrl(matching[0], params, user);

  const fallbackBranch = RAMO_DI_FOGLIO[sheet.id] ?? matching[0].ramo;
  if (user != null && !ramoVisibile(fallbackBranch, user)) return '/settings';
  return `/settings?ramo=${encodeURIComponent(fallbackBranch)}`;
}

function titoloRamo(ramoId: string): string {
  const ramo = trovaRamo(ramoId);
  return ramo ? dire(ramo.titolo) : '';
}

function percorsoDiRamo(ramoId: string): { indietro: string; percorso: string; titolo: string } {
  const ramo = trovaRamo(ramoId);
  if (!ramo) return { indietro: '/settings', percorso: dire('impostazioni'), titolo: dire('impostazioni') };
  if (ramo.padre) {
    return {
      indietro: `/settings?ramo=${encodeURIComponent(ramo.padre)}`,
      percorso: `${dire('impostazioni')} › ${titoloRamo(ramo.padre)}`,
      titolo: dire(ramo.titolo),
    };
  }
  return { indietro: '/settings', percorso: dire('impostazioni'), titolo: dire(ramo.titolo) };
}

function percorsoDiVoce(voce: VoceAlbero, user: SettingsUser | null | undefined): { indietro: string; percorso: string; titolo: string } {
  const ramo = trovaRamo(voce.ramo);
  const diretta = ramo ? Boolean(ramoDiretto(ramo.id, user)) : false;
  if (ramo && !diretta) {
    const parts = [dire('impostazioni')];
    if (ramo.padre) parts.push(titoloRamo(ramo.padre));
    parts.push(dire(ramo.titolo));
    return {
      indietro: `/settings?ramo=${encodeURIComponent(ramo.id)}`,
      percorso: parts.join(' › '),
      titolo: dire(voce.titolo),
    };
  }
  if (ramo?.padre) {
    return {
      indietro: `/settings?ramo=${encodeURIComponent(ramo.padre)}`,
      percorso: `${dire('impostazioni')} › ${titoloRamo(ramo.padre)}`,
      titolo: dire(voce.titolo),
    };
  }
  return {
    indietro: '/settings',
    percorso: dire('impostazioni'),
    titolo: dire(voce.titolo),
  };
}

function extensionLeafById(extId: string, user: SettingsUser | null | undefined): SettingsLeaf | null {
  return settingsSheetsForDomain('modules', user).find((l) => l.id === extId && l.extensionModule) ?? null;
}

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
  const [cercaBtn] = elementsOf(html`<button type="button" class="coppia-cerca inp" @click=${() => openSearch()}
    ><i data-lucide="search" aria-hidden="true"></i><span>${dire('cerca')}</span></button>`);
  const parti: HTMLElement[] = [
    cercaBtn,
    rigaPersona(user),
  ];
  for (const g of GRUPPI_RADICE) {
    const tiles = g.voci.map((id) => rigaRamo(id, user)).filter((x): x is Riga => x !== null);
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

export function voceEsistente(voceId: string, user: SettingsUser | null | undefined): boolean {
  if (voceId.startsWith('extension-')) return Boolean(extensionLeafById(voceId, user));
  return voceVisibile(voceId, user);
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
