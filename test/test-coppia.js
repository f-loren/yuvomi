/**
 * Tests: the simple view of the fork (public/coppia/).
 * With the switch off the author's lists come back untouched; on, the few rules that are ours.
 * The real modules, not the stubs of test-browser-loader.mjs: the navigation is what is tested.
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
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
const sezioni = await import('../public/coppia/sezioni.ts');
const { FONDO } = await import('../public/coppia/tema.ts');
const conto = await import('../public/coppia/finanze/conto.ts');
const { buildSplits } = await import('../server/services/split-expenses.js');
const { tentativo } = await import('../public/coppia/finanze/tentativo.ts');
const { schedeSoldi } = await import('../public/coppia/soldi.ts');
const { puntoPersona } = await import('../public/coppia/punto.ts');
const { isKitchenRoute, getLastKitchenRoute } = await import('../public/utils/kitchen-tabs.ts');
const { navCatalog } = await import('../public/shell/router/nav-items.ts');
const { routerState, shellState } = await import('../public/shell/router/state.ts');

const accendi = (/** @type {boolean | 'nuova'} */ on) => { if (on) document.documentElement.dataset.vista = on === 'nuova' ? 'nuova' : 'semplice'; else delete document.documentElement.dataset.vista; };
const file = (/** @type {string} */ nome) => readFileSync(new URL(nome, PUBLIC), 'utf8');
const voce = (/** @type {string} */ module, extra = {}) => ({ path: module === 'dashboard' ? '/' : `/${module}`, label: module, icon: module, module, ...extra });
const nomi = (/** @type {{ navId?: string, module: string }[]} */ items) => items.map((x) => x.navId ?? x.module);
const TAB = [['budget', 'B'], ['accounts', 'A'], ['plan', 'P'], ['subscriptions', 'S'], ['loans', 'L'], ['reports', 'R'], ['split-expenses', 'T']];

beforeEach(() => { accendi(false); routerState._disabledModules = new Set(); shellState._hiddenModules = new Set(); });

for (const nome of ['vista.ts', 'parole.ts']) {
  test(`every language has the same words and the same placeholders: ${nome}`, () => {
    const testo = file(`coppia/${nome}`);
    const lingue = ['it', 'ru', 'en'].map((l) => testo.split(`\n  ${l}: {`)[1].split('\n  },')[0].replace(/\\'/g, ''));
    const parole = lingue.map((l) => [...l.matchAll(/(\w+): '([^']*)'/g)].map(([, k, v]) => `${k}${(v.match(/\{\w+\}/g) ?? []).sort().join('')}`));
    assert.ok(parole[0].length > 60);
    assert.deepEqual(parole[1], parole[0]);
    assert.deepEqual(parole[2], parole[0]);
    assert.doesNotMatch(lingue.join(''), /[\u2013\u2014]/, 'plain hyphens only');
  });
}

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

for (const [nome, radice] of [['coppia.css', 'html\\[data-vista(="semplice")?\\]'], ['nuova.css', 'html\\[data-vista="nuova"\\]']]) {
  test(`the stylesheet does nothing while the switch is off: ${nome}`, () => {
    const css = file(`coppia/${nome}`).replace(/\/\*[\s\S]*?\*\//g, '');
    const ammesso = new RegExp(`^(${radice}|(\\[dir="rtl"\\] )?\\.coppia-)`);
    for (const [, testa] of css.matchAll(/(?:^|[{}])\s*([^{}@]+)\{/g)) {
      for (const s of testa.split(/,\s*\n/)) assert.match(s.trim(), ammesso, s.trim());
    }
  });
}

test('new interface: the pieces of PindotUI are generated from the untouched copy and stay on our pages', async () => {
  const { pagine, COPIATI } = await import('../coppia/pindot-pagine.mjs');
  const css = file('coppia/pindot-pagine.css');
  assert.equal(css, pagine(), 'run node coppia/pindot-pagine.mjs after a new copy');
  const nomi = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]+\{(?:[^{}]+\{[^{}]*\})+\s*\}/g, '');
  for (const [, testa] of nomi.matchAll(/(?:^|[{}])\s*([^{}@;]+)\{/g)) assert.match(testa.trim(), /^html\[data-vista="nuova"\]/, testa.trim());
  // A hand change in the copy would be lost at the next one.
  const copia = (/** @type {string} */ nome) => readFileSync(new URL(`../coppia/pindot/${nome}`, import.meta.url));
  for (const riga of String(copia('IMPRONTE')).trim().split('\n')) {
    const [impronta, nome] = riga.split('  ');
    assert.equal(createHash('sha256').update(copia(nome)).digest('hex'), impronta, nome);
  }
  for (const nome of COPIATI) assert.deepEqual(readFileSync(new URL(`coppia/pindot/${nome}`, PUBLIC)), copia(nome), nome);
});

test('new interface: the author\'s tabs and kitchen, and a new entry still means the ledger', () => {
  accendi('nuova');
  assert.equal(schedeSoldi(TAB), TAB);
  assert.equal(isKitchenRoute('/shopping'), true);
  assert.equal(vista.rottaNuova('/budget'), '/budget?tab=budget');
});

test('new interface: five sections, nothing lost, what is off leaves no hole', () => {
  const tutte = ['dashboard', 'calendar', 'tasks', 'budget', 'health', 'contacts', 'third-party-x', 'settings'].map((m) => voce(m));
  assert.equal(sezioni.conSezioni(tutte), false, 'off: the author\'s navigation');
  assert.deepEqual(sezioni.rotteNuove(), []);
  accendi('nuova');
  assert.equal(sezioni.conSezioni(tutte), true);
  assert.equal(sezioni.conSezioni(tutte.slice(0, -1)), false, 'a guest or a wall display has no settings and keeps its list');
  assert.deepEqual(nomi(sezioni.vociSezioni(tutte)), ['oggi', 'calendario', 'casa', 'finanze', 'profilo']);
  assert.deepEqual(nomi(sezioni.vociSezioni([voce('settings')])), ['casa', 'profilo']);
  assert.deepEqual(nomi(sezioni.funzioni(tutte, 'casa')), ['tasks', 'contacts', 'third-party-x']);
  assert.deepEqual(nomi(sezioni.funzioni(tutte, 'profilo')), ['health']);
  const cucina = [voce('shopping', { kitchenGroup: true }), voce('meals', { kitchenGroup: true }), voce('pantry', { kitchenGroup: true })];
  assert.deepEqual(nomi(sezioni.funzioni(cucina, 'casa')), ['shopping', 'kitchen'], 'the kitchen once, shopping on its own');
  assert.equal(sezioni.rotteNuove().find((r) => r.path === '/finanze')?.module, 'budget', 'the rights of the budget apply');
});

test('new interface: every module of the author has its section', () => {
  const dove = Object.fromEntries(navCatalog().map((x) => [x.module, sezioni.sezioneDi(x.module)]));
  assert.deepEqual(dove, {
    dashboard: 'oggi', calendar: 'calendario', budget: 'finanze', health: 'profilo', rewards: 'profilo', settings: 'profilo',
    ...Object.fromEntries(['tasks', 'notes', 'schedule', 'meals', 'recipes', 'shopping', 'pantry', 'housekeeping', 'waste', 'documents', 'inventory', 'contacts', 'birthdays'].map((x) => [x, 'casa'])),
  }, 'a new module of the author needs a place and a phrase in parole.ts');
});

test('new interface: only the bare address of the balance leads to Finanze', () => {
  assert.equal(sezioni.deviato('/budget'), '/budget');
  const spenta = [['/finanze', '/budget?tab=split-expenses'], ['/finanze?group=4', '/budget?tab=split-expenses&group=4'], ['/profilo', '/settings'], ['/casa', '/'], ['/tasks?x=1', '/tasks?x=1']];
  for (const [da, a] of spenta) assert.equal(sezioni.deviato(da), a, `off: ${da}`);
  accendi('nuova');
  const via = [['/budget', '/finanze'], ['/budget?tab=split-expenses', '/finanze'], ['/budget?tab=split-expenses&group=4', '/finanze?group=4'],
    ['/budget?tab=budget', '/budget?tab=budget'], ['/budget?tab=accounts', '/budget?tab=accounts'], ['/budget?month=2026-12', '/budget?month=2026-12'],
    [sezioni.PAGINA_GRUPPI, sezioni.PAGINA_GRUPPI], ['/budgets', '/budgets'], ['/', '/']];
  for (const [da, a] of via) assert.equal(sezioni.deviato(da), a, da);
});

test('new interface: at the start the tab in the address counts, and the address follows the page', async () => {
  accendi('nuova');
  /** @type {unknown[][]} */
  const andate = [];
  /** @type {string[]} */
  const scritti = [];
  g.location = { pathname: '/budget', search: '?tab=accounts' };
  g.history = { replaceState: (/** @type {unknown} */ _s, /** @type {string} */ _t, /** @type {string} */ url) => scritti.push(url) };
  const vai = sezioni.conDeviazioni(async (/** @type {unknown[]} */ ...x) => { andate.push(x); });
  await vai('/budget', false);
  await vai('/budget');
  g.location.search = '';
  await vai('/budget', false);
  assert.deepEqual(andate, [['/budget', false], ['/finanze'], ['/finanze', false]]);
  assert.deepEqual(scritti, ['/finanze']);
});

test('new interface: one background in the three places that need it, and two dark blocks alike', () => {
  const css = file('coppia/nuova.css');
  const fondi = [...css.matchAll(/--_neutral-100: (#\w+)/g)].map(([, x]) => x);
  assert.deepEqual(fondi, [FONDO[0], FONDO[1], FONDO[1]]);
  const avvio = file('theme-init.js');
  for (const colore of FONDO) assert.ok(avvio.toUpperCase().includes(colore), colore);
  const blocchi = css.split('@media screen').slice(1, 3).map((x) => [...x.split('}')[0].matchAll(/--[\w-]+: [^;]+/g)].map(String));
  assert.ok(blocchi[0].length > 40);
  assert.deepEqual(blocchi[0], blocchi[1]);
});

const LUI = { user_id: 2, display_name: 'Luca' };
const LEI = { user_id: 7, display_name: 'Anna' };
const GRUPPO = { id: 1, name: 'Casa', default_currency: 'EUR' };
/** @returns {any} */
const spesa = (extra = {}) => ({ id: 1, title: 'x', amount: '10.00', currency: 'EUR', expense_date: '2026-12-01', created_at: '2026-12-01T10:00:00Z', payer_id: 2, split_method: 'equal', splits: [{ user_id: 2, amount: '5.00', amount_minor: 500 }, { user_id: 7, amount: '5.00', amount_minor: 500 }], ...extra });
/** @returns {any} */
const campi = (extra = {}) => ({ titolo: 'x', importo: '10.00', valuta: 'EUR', pagatore: 2, data: '2026-12-01', categoria: '', nota: '', scelta: 'parti', ...extra });

test('balance: paid - share + reimbursements = net, and the bar only where it says something', () => {
  /** @type {any} */
  const saldi = { simplified_debts: [], balances: [{ user_id: 2, currency: 'EUR', net_minor: 2000, net: '20.00' }, { user_id: 7, currency: 'EUR', net_minor: -2000, net: '-20.00' }],
    member_totals: [{ user_id: 2, currency: 'EUR', paid_minor: 10000, share_minor: 5000 }, { user_id: 7, currency: 'EUR', paid_minor: 0, share_minor: 5000 }] };
  const righe = conto.righeSaldo(saldi, [LUI, LEI], 'EUR');
  assert.deepEqual(righe.map((r) => r.rimborsi), [-3000, 3000]);
  assert.deepEqual(conto.bilancia(righe), { versato: [0.7, 0.3], quota: 0.5 });
  const con = (/** @type {number} */ netto) => conto.bilancia([{ user_id: 2, pagato: 0, quota: 5000, rimborsi: 0, netto }, { user_id: 7, pagato: 0, quota: 5000, rimborsi: 0, netto: -netto }]);
  assert.equal(con(199), null, 'just under two hundredths');
  assert.ok(con(200));
  assert.equal(conto.bilancia(righe.slice(1)), null);
  assert.equal(conto.bilancia([{ ...righe[0], netto: 6000 }, { ...righe[1], netto: -3000 }]), null, 'a former member still owes');
  assert.equal(conto.parti(saldi, 'EUR'), 100);
  assert.equal(conto.parti({ ...saldi, balances: [{ user_id: 2, currency: 'JPY', net_minor: 5, net: '5' }] }, 'JPY'), 1);
});

test('one person, one colour, whoever reads; my debts first', () => {
  assert.deepEqual([conto.tinta([LEI, LUI], 2), conto.tinta([LUI, LEI], 7), conto.tinta([LUI, LEI], 99)], ['a', 'b', 'c']);
  const d = (/** @type {number} */ da, /** @type {number} */ a) => ({ from_user_id: da, to_user_id: a });
  /** @type {any} */
  const saldi = { simplified_debts: [d(3, 4), d(7, 2)], balances: [] };
  assert.equal(conto.debitiMiei(saldi, 2)[0].from_user_id, 7);
});

test('expense: the body of each choice', () => {
  const membri = [LUI, LEI];
  /** @returns {any} */
  const corpo = (/** @type {any} */ c, /** @type {any} */ s = null, gruppo = GRUPPO) => conto.corpoSpesa(campi(c), gruppo, membri, s);
  assert.deepEqual([corpo({}).split_method, corpo({}).participants, corpo({}).splits], ['equal', [2, 7], []]);
  assert.deepEqual(corpo({ scelta: 'u7' }).participants, [7]);
  assert.equal('converted_amount' in corpo({}), false, 'only a change sends the conversion back');
  /** @type {any} */
  const sessanta = { ...GRUPPO, default_split_method: 'percentage', default_split_config: '[{"user_id":2,"percentage":"60.00"},{"user_id":7,"percentage":"40.00"}]' };
  assert.equal(conto.sceltaDi(null, sessanta, membri), 'predefinita');
  assert.deepEqual(corpo({ scelta: 'predefinita' }, null, sessanta).splits, [{ user_id: 2, percentage: '60.00' }, { user_id: 7, percentage: '40.00' }]);
  // A default that no longer fits the members is neither chosen nor offered.
  const conEva = [...membri, { user_id: 9, display_name: 'Eva' }];
  const manca = { ...sessanta, default_split_config: '[{"user_id":2,"percentage":"60.00"},{"user_id":7,"percentage":"39.99"}]' };
  for (const [gruppo, chi] of /** @type {[any, any[]][]} */ ([[sessanta, conEva], [sessanta, [LUI]], [manca, membri]])) {
    assert.equal(conto.sceltaDi(null, gruppo, chi), 'parti');
    assert.equal(conto.predefinitaSuperata(gruppo, chi), true);
  }
  assert.equal(conto.predefinitaSuperata(sessanta, membri), false);
  assert.equal(conto.predefinitaSuperata(GRUPPO, conEva), false);
});

test('expense: saved again with the same amount, no cent moves under the rule of the server', () => {
  const persone = [LUI, LEI, { user_id: 9, display_name: 'Eva' }];
  /** @type {[string, Record<string, unknown>[]][]} */
  const casi = [['percentage', [{ percentage: '60' }, { percentage: '40' }]], ['percentage', [{ percentage: '33.34' }, { percentage: '33.33' }, { percentage: '33.33' }]], ['percentage', [{ percentage: '12.5' }, { percentage: '87.5' }]],
    ['shares', [{ shares: 2 }, { shares: 1 }]], ['shares', [{ shares: 3 }, { shares: 5 }, { shares: 7 }]], ['shares', [{ shares: 1 }, { shares: 997 }]], ['shares', [{ shares: 245 }, { shares: 181 }]], ['equal', [{}, {}]], ['equal', [{}, {}, {}]]];
  for (const [metodo, valori] of casi) {
    const chi = persone.slice(0, valori.length);
    for (const verso of [chi, [...chi].reverse()]) {
      /** @type {any} */
      const dati = verso.map((m, i) => ({ user_id: m.user_id, ...valori[i] }));
      for (let minori = 1; minori < 4000; minori += 7) {
        const salvate = buildSplits({ method: metodo, amountMinor: minori, currency: 'EUR', participants: verso.map((q) => q.user_id), splits: dati });
        const righe = chi.map((m) => salvate.find((/** @type {any} */ r) => r.user_id === m.user_id)).map((/** @type {any} */ r) => ({ ...r, amount: (r.amount_minor / 100).toFixed(2) }));
        // A share of nothing, on an expense of a few cents: the server refuses to take it back, nothing is booked.
        if (metodo === 'shares' && righe.some((/** @type {any} */ r) => r.amount_minor === 0)) continue;
        const importo = (minori / 100).toFixed(2);
        const s = spesa({ amount: importo, split_method: metodo, splits: righe });
        /** @type {any} */
        const corpo = conto.corpoSpesa(campi({ importo, scelta: conto.sceltaDi(s, GRUPPO, chi) }), GRUPPO, chi, s);
        assert.equal(corpo.split_method, metodo, `${metodo} ${JSON.stringify(dati)} ${importo}: the kind stays`);
        const dopo = buildSplits({ method: corpo.split_method, amountMinor: minori, currency: 'EUR', participants: corpo.participants, splits: corpo.splits });
        for (const r of righe) assert.equal(dopo.find((/** @type {any} */ x) => x.user_id === r.user_id).amount_minor, r.amount_minor, `${metodo} ${JSON.stringify(dati)} ${importo}`);
      }
    }
  }
});

test('expense: a corrected amount is split by what was meant, not by the rounded cents', () => {
  const quote = (/** @type {number} */ a, /** @type {number} */ b) => [{ user_id: 2, amount: '', amount_minor: a }, { user_id: 7, amount: '', amount_minor: b }];
  const nuovo = (/** @type {any} */ s) => /** @type {any} */ (conto.corpoSpesa(campi({ importo: '1000.00', scelta: 'attuale' }), GRUPPO, [LUI, LEI], s)).splits;
  const due = spesa({ split_method: 'shares', splits: quote(667, 333) });
  assert.deepEqual(nuovo(due), [{ user_id: 2, shares: 2 }, { user_id: 7, shares: 1 }]);
  assert.equal(conto.valoriAttuali(due, String), '2 : 1');
  const meta = spesa({ split_method: 'percentage', amount: '10.01', splits: quote(501, 500) });
  assert.deepEqual(nuovo(meta), [{ user_id: 2, percentage: '50.00' }, { user_id: 7, percentage: '50.00' }]);
  assert.equal(conto.valoriAttuali(meta, String), '50% / 50%');
  assert.equal(conto.valoriAttuali(spesa(), String), '');
});

test('expense: a change keeps the stored split, exact amounts only with the same sum', () => {
  const membri = [LUI, LEI];
  const quote = (/** @type {number} */ a, /** @type {number} */ b) => [{ user_id: 2, amount: (a / 100).toFixed(2), amount_minor: a }, { user_id: 7, amount: (b / 100).toFixed(2), amount_minor: b }];
  assert.equal(conto.sceltaDi(spesa(), GRUPPO, membri), 'parti');
  assert.equal(conto.sceltaDi(spesa({ splits: quote(1000, 0).slice(0, 1) }), GRUPPO, membri), 'u2');
  assert.equal(conto.sceltaDi(spesa({ splits: quote(1000, 0).slice(0, 1) }), GRUPPO, [LEI]), 'attuale', 'carried by someone who has left');
  assert.equal(conto.sceltaDi(spesa(), GRUPPO, [...membri, { user_id: 9, display_name: 'Eva' }]), 'attuale', 'who joined later is not added in silence');
  const perc = spesa({ split_method: 'percentage', splits: quote(333, 667) });
  assert.deepEqual(conto.corpoSpesa(campi({ scelta: 'attuale' }), GRUPPO, membri, perc)?.splits, [{ user_id: 2, percentage: '33.30' }, { user_id: 7, percentage: '66.70' }]);
  const parti = spesa({ split_method: 'shares', amount: '9.00', splits: quote(300, 600) });
  assert.deepEqual(conto.corpoSpesa(campi({ scelta: 'attuale', importo: '9.00' }), GRUPPO, membri, parti)?.splits, [{ user_id: 2, shares: 1 }, { user_id: 7, shares: 2 }]);
  const esatti = spesa({ split_method: 'exact', splits: quote(100, 900) });
  assert.deepEqual(conto.corpoSpesa(campi({ scelta: 'attuale' }), GRUPPO, membri, esatti)?.splits, [{ user_id: 2, amount: '1.00' }, { user_id: 7, amount: '9.00' }]);
  assert.equal(conto.corpoSpesa(campi({ scelta: 'attuale', importo: '10.01' }), GRUPPO, membri, esatti), null);
  assert.equal(conto.corpoSpesa(campi({ scelta: 'attuale', valuta: 'CHF' }), GRUPPO, membri, esatti), null);
});

test('a series: a change sends only what was changed, the date never on its own', () => {
  const gruppo = { id: 1, name: 'g', default_currency: 'EUR' };
  const membri = [{ user_id: 1, display_name: 'L' }, { user_id: 2, display_name: 'A' }];
  /** @type {any} */
  const fissa = { id: 5, title: 'Affitto', description: null, amount: '600.00', currency: 'EUR', payer_id: 1, split_method: 'percentage', participants: [2, 1], splits: [{ user_id: 2, percentage: '40.00' }, { user_id: 1, percentage: '60.00' }], budget_category: null, frequency: 'monthly', next_run_date: '2027-01-31' };
  const campi = { titolo: 'Affitto', importo: '600', valuta: 'EUR', pagatore: 1, data: '2027-01-31', categoria: '', nota: '', scelta: /** @type {const} */ ('attuale') };
  assert.equal(conto.sceltaDi(conto.comeSpesa(fissa), gruppo, membri), 'attuale');
  assert.deepEqual(conto.corpoFissa(campi, 'monthly', gruppo, membri, fissa), {});
  assert.deepEqual(conto.corpoFissa({ ...campi, titolo: 'Casa', importo: '650' }, 'monthly', gruppo, membri, fissa), { title: 'Casa', amount: '650', currency: 'EUR' });
  assert.deepEqual(conto.corpoFissa({ ...campi, scelta: 'parti' }, 'yearly', gruppo, membri, fissa), { split_method: 'equal', participants: [1, 2], splits: [], frequency: 'yearly' });
  const esatta = { ...fissa, split_method: 'exact', splits: [{ user_id: 2, amount: '200.00' }, { user_id: 1, amount: '400.00' }] };
  assert.equal(conto.corpoFissa({ ...campi, importo: '650' }, 'monthly', gruppo, membri, esatta), null, 'exact shares cannot follow a new amount');
  assert.deepEqual(conto.corpoFissa({ ...campi, nota: 'x' }, 'monthly', gruppo, membri, esatta), { description: 'x' });
  assert.deepEqual(conto.corpoFissa({ ...campi, scelta: 'u2' }, 'weekly', gruppo, membri, null), {
    title: 'Affitto', amount: '600', currency: 'EUR', payer_id: 1, participants: [2], splits: [], split_method: 'equal', budget_category: '', description: '', frequency: 'weekly', next_run_date: '2027-01-31',
  });
});

test('the list: newest first, and an old reimbursement waits for the expenses above it', () => {
  /** @type {any[]} */
  const spese = [spesa({ id: 3, expense_date: '2026-12-10' }), spesa({ id: 2, expense_date: '2026-12-05' })];
  /** @type {any[]} */
  const rimborsi = [{ id: 1, quando: '2026-12-07T09:00:00Z' }, { id: 0, quando: '2026-12-02T09:00:00Z' }];
  const giorni = (/** @type {boolean} */ altre) => conto.cronologia(spese, rimborsi, altre, (x) => x.slice(0, 10)).map((v) => v.giorno.slice(8));
  assert.deepEqual(giorni(false), ['10', '07', '05', '02']);
  assert.deepEqual(giorni(true), ['10', '07', '05']);
});

test('a booking: a second tap does nothing, a lost answer goes out again unchanged', async () => {
  /** @type {[unknown, string][]} */
  const partiti = [];
  /** @type {(() => any)[]} */
  const risposte = [];
  const una = tentativo(async (corpo, chiave) => { partiti.push([corpo, chiave]); await null; return risposte.shift()?.(); });
  const errore = (/** @type {number} */ status) => () => { throw Object.assign(new Error('x'), { status }); };
  risposte.push(errore(0));
  const [primo, secondo] = await Promise.all([una.manda({ a: 1 }), una.manda({ a: 1 })]);
  assert.deepEqual([primo.stato, secondo.stato, partiti.length], ['incerto', 'occupato', 1]);
  risposte.push(errore(503), errore(401), () => null, () => ({ data: 'ok' }), errore(400), () => ({ data: 'ok' }));
  for (const stato of ['incerto', 'incerto', 'incerto']) assert.equal((await una.manda({ a: 2 })).stato, stato);
  assert.equal(una.inSospeso(), true);
  assert.deepEqual(await una.manda({ a: 2 }), { stato: 'fatto', dato: 'ok' });
  assert.ok(partiti.every(([corpo, chiave]) => chiave === partiti[0][1] && /** @type {any} */ (corpo).a === 1), 'same key, same body');
  assert.equal((await una.manda({ a: 3 })).stato, 'rifiutato');
  await una.manda({ a: 4 });
  assert.equal(new Set(partiti.slice(-3).map(([, chiave]) => chiave)).size, 3, 'a refusal is over: the next one is a new booking');
});
