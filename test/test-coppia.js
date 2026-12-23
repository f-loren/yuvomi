/**
 * Tests: the simple view of the fork (public/coppia/).
 * With the switch off the author's lists come back untouched; on, the few rules that are ours.
 * The real modules, not the stubs of test-browser-loader.mjs: the navigation is what is tested.
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

const PUBLIC = new URL('../public/', import.meta.url);
registerHooks({ resolve: (spec, ctx, next) => next(spec.startsWith('/') && !spec.startsWith(PUBLIC.pathname) ? new URL(`.${spec}`, PUBLIC).href : spec, ctx) });

/* The DOM and storage of Node are stand-ins, named once here. */
/** @type {any} */
const g = globalThis;
const memory = () => {
  /** @type {Record<string, string>} */
  const d = {};
  return { getItem: (/** @type {string} */ k) => d[k] ?? null, setItem: (/** @type {string} */ k, /** @type {string} */ v) => { d[k] = v; }, removeItem: (/** @type {string} */ k) => { delete d[k]; } };
};
const el = () => ({ className: '', dataset: {}, style: { setProperty() {} }, setAttribute() {}, appendChild() {}, append() {}, addEventListener() {}, insertAdjacentElement() {}, classList: { add() {}, toggle() {}, remove() {} } });
g.localStorage = memory();
g.sessionStorage = memory();
g.window = Object.assign(g.window ?? {}, { yuvomi: null, addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) });
g.document = { documentElement: { dataset: {}, lang: 'it' }, createElement: el, createTreeWalker: () => ({}), createComment: el, importNode: (/** @type {unknown} */ n) => n, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] };

const vista = await import('../public/coppia/vista.ts');
const barra = await import('../public/coppia/barra.ts');
const { schedeSoldi } = await import('../public/coppia/soldi.ts');
const { puntoPersona } = await import('../public/coppia/punto.ts');
const { isKitchenRoute, getLastKitchenRoute } = await import('../public/utils/kitchen-tabs.ts');
const { routerState, shellState } = await import('../public/shell/router/state.ts');

const accendi = (/** @type {boolean} */ on) => { if (on) document.documentElement.dataset.vista = 'semplice'; else delete document.documentElement.dataset.vista; };
const voce = (/** @type {string} */ module, extra = {}) => ({ path: module === 'dashboard' ? '/' : `/${module}`, label: module, icon: module, module, ...extra });
const nomi = (/** @type {{ navId?: string, module: string }[]} */ items) => items.map((x) => x.navId ?? x.module);
const TAB = [['budget', 'B'], ['accounts', 'A'], ['plan', 'P'], ['subscriptions', 'S'], ['loans', 'L'], ['reports', 'R'], ['split-expenses', 'T']];

beforeEach(() => { accendi(false); routerState._disabledModules = new Set(); shellState._hiddenModules = new Set(); });

test('every language has the same words and the same placeholders', () => {
  const testo = readFileSync(new URL('coppia/vista.ts', PUBLIC), 'utf8');
  const lingue = ['it', 'ru', 'en'].map((l) => testo.split(`\n  ${l}: {`)[1].split('\n  },')[0].replace(/\\'/g, ''));
  const parole = lingue.map((l) => [...l.matchAll(/(\w+): '([^']*)'/g)].map(([, k, v]) => `${k}${v.includes('{nome}') ? ' nome' : ''}`));
  assert.ok(parole[0].length > 60);
  assert.deepEqual(parole[1], parole[0]);
  assert.deepEqual(parole[2], parole[0]);
});

test('off: tabs, first tab, payer dot and kitchen are the author\'s', () => {
  assert.equal(schedeSoldi(TAB), TAB);
  assert.equal(vista.primaScheda(), 'budget');
  assert.equal(vista.rottaNuova('/budget'), '/budget');
  assert.equal(puntoPersona({ payer_id: 1 }, [{ user_id: 1, avatar_color: '#112233' }]), null);
  assert.equal(isKitchenRoute('/shopping'), true);
});

test('on: three tabs show, the other four stay in the page but hidden', () => {
  accendi(true);
  const out = schedeSoldi(TAB);
  assert.deepEqual(out.filter((x) => !x[2]).map(([id]) => id), ['split-expenses', 'budget', 'reports']);
  assert.deepEqual(out.filter((x) => x[2]).map(([id]) => id), ['accounts', 'plan', 'subscriptions', 'loans']);
  assert.equal(vista.primaScheda(), 'split-expenses');
  assert.equal(vista.rottaNuova('/budget'), '/budget?tab=budget', 'a new entry of the search is one of the ledger');
  const ospite = [['split-expenses', 'T']];
  assert.equal(schedeSoldi(ospite), ospite, 'a guest has one tab and keeps it');
});

test('on: shopping belongs to the lists, not to the kitchen', () => {
  accendi(true);
  assert.equal(isKitchenRoute('/shopping'), false);
  assert.equal(isKitchenRoute('/pantry'), true);
  sessionStorage.setItem('yuvomi-kitchen-tab', '/shopping');
  assert.notEqual(getLastKitchenRoute(), '/shopping');
});

test('the bar: one entry for all lists, and what is off leaves no hole', () => {
  const tutte = ['dashboard', 'calendar', 'tasks', 'budget', 'shopping', 'notes', 'contacts', 'settings'].map((m) => voce(m));
  assert.deepEqual(nomi(barra.vociBarra(tutte)), ['dashboard', 'calendar', 'liste', 'budget']);
  assert.deepEqual(barra.vociListe(tutte).map((x) => x.path), ['/shopping', '/tasks', '/notes']);
  const liste = barra.vociBarra(tutte)[2];
  assert.deepEqual([liste.path, liste.navHref], ['/liste', '/shopping'], 'counts are painted by path: the entry carries none');
  const una = barra.vociBarra([voce('dashboard'), voce('shopping')]);
  assert.deepEqual(una.map((x) => x.label).slice(1), ['shopping'], 'a single list carries its own name');
  assert.deepEqual(nomi(barra.vociBarra([voce('dashboard'), voce('contacts')])), ['dashboard']);
});

test('your spaces: what is on and not in the bar, the kitchen once', () => {
  const items = [voce('dashboard'), voce('contacts'), voce('meals', { kitchenGroup: true }), voce('recipes', { kitchenGroup: true }), voce('settings')];
  assert.deepEqual(nomi(barra.vociSpazi(items)), ['contacts', 'kitchen']);
});

test('to discover: hidden for me or off at home, what works with ours first, the kitchen only when all of it is off', () => {
  shellState._hiddenModules = new Set(['notes', 'contacts', 'recipes', 'pantry']);
  routerState._disabledModules = new Set(['meals']);
  const senza = barra.daScoprire([voce('dashboard')]);
  assert.deepEqual(nomi(senza.map((x) => x.voce)), ['notes', 'kitchen', 'contacts']);
  assert.deepEqual(senza[1].moduli.sort(), ['meals', 'pantry', 'recipes']);
  assert.deepEqual(nomi(barra.daScoprire([voce('pantry')]).map((x) => x.voce)), ['notes', 'contacts']);
});

test('the stylesheet does nothing while the switch is off', () => {
  const css = readFileSync(new URL('../public/coppia/coppia.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [, testa] of css.matchAll(/(?:^|[{}])\s*([^{}@]+)\{/g)) {
    for (const s of testa.split(/,\s*\n/)) assert.match(s.trim(), /^(html\[data-vista="semplice"\]|(\[dir="rtl"\] )?\.coppia-)/, s.trim());
  }
});
