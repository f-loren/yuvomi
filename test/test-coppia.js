/**
 * Tests: the interface of the fork (public/coppia/).
 * theme-init.js always marks the page; without the mark, as in the author's Node tests, the hooks
 * answer as the author wrote them.
 * The real modules, not the stubs of test-browser-loader.mjs: the navigation is what is tested.
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from './read-source.js';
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
const sezioni = await import('../public/coppia/sezioni.ts');
const { daScoprire } = await import('../public/coppia/scoprire.ts');
const { FONDO } = await import('../public/coppia/tema.ts');
const conto = await import('../public/coppia/finanze/conto.ts');
const { buildSplits } = await import('../server/services/split-expenses.js');
const { tentativo } = await import('../public/coppia/finanze/tentativo.ts');
const { navCatalog } = await import('../public/shell/router/nav-items.ts');
const { routerState, shellState } = await import('../public/shell/router/state.ts');
const { SETTINGS_SECTIONS, RENAMED_SETTINGS_SOURCE_PATHS } = await import('../public/settings/registry.ts');
const impostazioni = await import('../public/coppia/albero.ts');

const accendi = (/** @type {boolean} */ on) => { if (on) document.documentElement.dataset.vista = 'nuova'; else delete document.documentElement.dataset.vista; };
const file = (/** @type {string} */ nome) => readFileSync(new URL(nome, PUBLIC), 'utf8');
const voce = (/** @type {string} */ module, extra = {}) => ({ path: module === 'dashboard' ? '/' : `/${module}`, label: module, icon: module, module, ...extra });
const nomi = (/** @type {{ navId?: string, module: string }[]} */ items) => items.map((x) => x.navId ?? x.module);

beforeEach(() => { accendi(false); routerState._disabledModules = new Set(); shellState._hiddenModules = new Set(); });

test('every language has the same words and the same placeholders', () => {
  const testo = file('coppia/parole.ts');
  const lingue = ['it', 'ru', 'en'].map((l) => testo.split(`\n  ${l}: {`)[1].split('\n  },')[0].replace(/\\'/g, ''));
  const parole = lingue.map((l) => [...l.matchAll(/(\w+): '([^']*)'/g)].map(([, k, v]) => `${k}${(v.match(/\{\w+\}/g) ?? []).sort().join('')}`));
  assert.ok(parole[0].length > 60);
  assert.deepEqual(parole[1], parole[0]);
  assert.deepEqual(parole[2], parole[0]);
  assert.doesNotMatch(lingue.join(''), /[\u2013\u2014]/, 'plain hyphens only');
});

test('to discover: hidden for me or off at home, what works with ours first, the kitchen only when all of it is off', () => {
  shellState._hiddenModules = new Set(['notes', 'contacts', 'recipes', 'pantry']);
  routerState._disabledModules = new Set(['meals']);
  const senza = daScoprire([voce('dashboard')]);
  assert.deepEqual(nomi(senza.map((x) => x.voce)), ['notes', 'kitchen', 'contacts']);
  assert.deepEqual(senza[1].moduli.sort(), ['meals', 'pantry', 'recipes']);
  assert.deepEqual(nomi(daScoprire([voce('pantry')]).map((x) => x.voce)), ['notes', 'contacts']);
  // Shopping sits in the kitchen group of the author but stands on its own here.
  shellState._hiddenModules = new Set(['shopping']);
  assert.deepEqual(nomi(daScoprire([voce('pantry')]).map((x) => x.voce)), ['shopping']);
});

test('our stylesheet reaches only the marked page and our own classes', () => {
  const css = file('coppia/nuova.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const ammesso = /^(html\[data-vista="nuova"\]|(\[dir="rtl"\] )?\.coppia-)/;
  for (const [, testa] of css.matchAll(/(?:^|[{}])\s*([^{}@]+)\{/g)) {
    for (const s of testa.split(/,\s*\n/)) assert.match(s.trim(), ammesso, s.trim());
  }
});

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

test('one interface: every page is marked before the first paint, whatever a phone had chosen', () => {
  const avvio = file('theme-init.js');
  assert.match(avvio, /setAttribute\('data-vista', 'nuova'\)/);
  assert.doesNotMatch(avvio, /yuvomi-vista/);
});

test('the installed app: the author\'s manifest without fixed colours, linked from the page and fetched network-first', () => {
  const autore = JSON.parse(file('manifest.json'));
  delete autore.theme_color;
  delete autore.background_color;
  delete autore.color_scheme_dark;
  assert.deepEqual(JSON.parse(file('coppia/manifest.webmanifest')), autore);
  assert.match(file('index.html'), /rel="manifest" href="\/coppia\/manifest\.webmanifest"/);
  const fnSrc = file('sw.js').match(/function isMutableAppResource\(pathname\)\s*\{[\s\S]*?\n\}/)?.[0];
  assert.ok(fnSrc, 'isMutableAppResource missing from sw.js');
  const isMutable = new Function('pathname', `${fnSrc}\nreturn isMutableAppResource(pathname);`);
  assert.equal(isMutable('/coppia/manifest.webmanifest'), true);
  assert.equal(isMutable('/icons/icon-192.png'), false);
});

test('the bottom bar clips the sliding indicator horizontally so landscape-to-portrait rotation keeps scale 1', () => {
  assert.match(file('coppia/nuova.css'), /html\[data-vista="nuova"\] \.nav-bottom\s*\{[^}]*overflow-x:\s*clip\b/);
});

test('the light of Finanze: only the marked bar keeps its blur inside the scroller', () => {
  assert.match(file('styles/glass.css'), /\.app-content \*:not\(\[data-vetro\]\),/);
  assert.match(file('pages/finanze/index.ts'), /previousElementSibling!\.toggleAttribute\('data-vetro'/);
});

test('a new entry still means the ledger', () => {
  assert.equal(vista.rottaNuova('/budget'), '/budget', 'unmarked: the author\'s');
  accendi(true);
  assert.equal(vista.rottaNuova('/budget'), '/budget?tab=budget');
});

test('new interface: five sections, nothing lost, what is off leaves no hole', () => {
  const tutte = ['dashboard', 'calendar', 'tasks', 'budget', 'health', 'contacts', 'third-party-x', 'settings'].map((m) => voce(m));
  assert.equal(sezioni.conSezioni(tutte), false, 'off: the author\'s navigation');
  assert.deepEqual(sezioni.rotteNuove(), []);
  accendi(true);
  assert.equal(sezioni.conSezioni(tutte), true);
  assert.equal(sezioni.conSezioni(tutte.slice(0, -1)), false, 'a guest or a wall display has no settings and keeps its list');
  assert.deepEqual(nomi(sezioni.vociSezioni(tutte)), ['oggi', 'calendario', 'casa', 'finanze', 'impostazioni']);
  assert.deepEqual(nomi(sezioni.vociSezioni([voce('settings')])), ['casa', 'impostazioni']);
  assert.deepEqual(nomi(sezioni.funzioni(tutte, 'casa')), ['tasks', 'health', 'contacts', 'third-party-x']);
  const cucina = [voce('shopping', { kitchenGroup: true }), voce('meals', { kitchenGroup: true }), voce('pantry', { kitchenGroup: true })];
  assert.deepEqual(nomi(sezioni.funzioni(cucina, 'casa')), ['shopping', 'kitchen'], 'the kitchen once, shopping on its own');
  assert.equal(sezioni.rotteNuove().find((r) => r.path === '/finanze')?.module, 'budget', 'the rights of the budget apply');
});

test('new interface: a change of page takes no pictures of the bar, and the bar answers before the page', () => {
  // The white boxes of Chrome on Android were the View Transition; a phone shows them, this can only keep it out.
  const sorgente = readFileSync(new URL('../public/shell/router/render-page.ts', import.meta.url), 'utf8');
  assert.match(sorgente, /const shouldAnimate = Boolean\(previousPath\) && !vistaNuova\(\);/);
  const risposta = sorgente.indexOf('(onSwap(), afterNextPaint())');
  assert.ok(risposta > 0 && risposta < sorgente.indexOf('const swap = () =>'), 'the bar first');
});

test('new interface: a page comes in from the side it stands on', async () => {
  const { lato } = await import('../public/coppia/movimento.ts');
  const oggi = { path: '/', module: 'dashboard' }, casa = { path: '/casa', module: 'casa' }, note = { path: '/notes', module: 'notes' };
  const attivita = { path: '/tasks', module: 'tasks' }, finanze = { path: '/finanze', module: 'budget' }, conti = { path: '/budget', module: 'budget' };
  assert.ok(lato(oggi, casa) > 0, 'to the right in the bar');
  assert.equal(lato(casa, oggi), -lato(oggi, casa));
  assert.ok(lato(casa, note) > lato(oggi, casa), 'one level in comes from further away');
  assert.equal(lato(note, casa), -lato(casa, note), 'the way back from the other side');
  assert.equal(lato(finanze, conti), lato(casa, note));
  assert.equal(lato(note, attivita), 0, 'side by side: no side');
  assert.equal(lato(note, finanze), lato(oggi, casa), 'another section counts by the bar');
});

test('new interface: every module of the author has its section', () => {
  const dove = Object.fromEntries(navCatalog().map((x) => [x.module, sezioni.sezioneDi(x.module)]));
  assert.deepEqual(dove, {
    dashboard: 'oggi', calendar: 'calendario', budget: 'finanze', settings: 'impostazioni',
    ...Object.fromEntries(['tasks', 'notes', 'schedule', 'meals', 'recipes', 'shopping', 'pantry', 'housekeeping', 'waste', 'documents', 'inventory', 'contacts', 'birthdays', 'health', 'rewards'].map((x) => [x, 'casa'])),
  }, 'a new module of the author needs a place and a phrase in parole.ts');
});

test('new interface: only the bare address of the balance leads to Finanze', () => {
  assert.equal(sezioni.deviato('/budget'), '/budget', 'unmarked: the author\'s');
  accendi(true);
  const via = [['/budget', '/finanze'], ['/budget?tab=split-expenses', '/finanze'], ['/budget?tab=split-expenses&group=4', '/finanze?group=4'],
    ['/budget?tab=budget', '/budget?tab=budget'], ['/budget?tab=accounts', '/budget?tab=accounts'], ['/budget?month=2026-12', '/budget?month=2026-12'],
    [sezioni.PAGINA_GRUPPI, sezioni.PAGINA_GRUPPI], ['/budgets', '/budgets'], ['/', '/']];
  for (const [da, a] of via) assert.equal(sezioni.deviato(da), a, da);
});

test('new interface: at the start the tab in the address counts, and the address follows the page', async () => {
  accendi(true);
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

test('settings tree: every section is assigned, unsplit sections appear once, unknown sections fail', () => {
  const checkCoverage = (/** @type {readonly { id: string }[]} */ sections) => {
    const missing = [];
    const duplicated = [];
    for (const section of sections) {
      const owners = impostazioni.VOCI.filter((v) => v.sezioni.includes(section.id));
      if (!owners.length) missing.push(section.id);
      if (!impostazioni.SEZIONI_DIVISE.has(section.id) && owners.length > 1) duplicated.push(section.id);
    }
    return { missing, duplicated };
  };
  assert.deepEqual(checkCoverage(SETTINGS_SECTIONS), { missing: [], duplicated: [] });
  assert.deepEqual(
    checkCoverage([...SETTINGS_SECTIONS, { id: 'author-new-section' }]).missing,
    ['author-new-section'],
  );
  // Every voice section references a real section in SETTINGS_SECTIONS.
  const known = new Set(SETTINGS_SECTIONS.map((s) => s.id));
  for (const v of impostazioni.VOCI) {
    for (const id of v.sezioni) assert.ok(known.has(id), `${v.id} -> ${id}`);
  }
});

test('settings tree: every option maps to one voice containing its section', () => {
  const admin = { role: 'admin' };
  const member = { role: 'member' };
  for (const section of SETTINGS_SECTIONS) {
    for (const entry of section.options ?? []) {
      const key = typeof entry === 'string' ? entry : entry.key;
      for (const user of [admin, member]) {
        const target = impostazioni.vocePerOpzione(section.id, key, user);
        assert.ok(target, `${section.id}:${key} (${user.role})`);
        assert.ok(target.sezioni.includes(section.id), `${section.id}:${key} -> ${target.id}`);
      }
    }
  }
  assert.equal(impostazioni.vocePerOpzione('personal-account', 'settings.twoFactorTitle', admin)?.id, 'password-accesso');
  assert.equal(impostazioni.vocePerOpzione('admin-family', 'settings.twoFactorTitle', admin)?.id, 'membri');
  assert.equal(impostazioni.vocePerOpzione('personal-appearance', 'settings.currencyLabel', admin)?.id, 'finanze');
  assert.equal(impostazioni.vocePerOpzione('personal-appearance', 'settings.currencyLabel', member)?.id, 'regione');
});

test('settings tree: non-admins do not see admin-only voices, branches or tiles', () => {
  const admin = { role: 'admin' };
  const member = { role: 'member' };
  assert.equal(impostazioni.ramoVisibile('finanze', admin), true);
  assert.equal(impostazioni.ramoVisibile('finanze', member), false);
  assert.equal(impostazioni.ramoVisibile('sistema', member), false);
  assert.equal(impostazioni.voceVisibile('canali-notifica', member), false);
  assert.equal(impostazioni.voceVisibile('scadenze', member), false);
  for (const hidden of ['pulizie', 'ricompense']) {
    assert.equal(impostazioni.ramoVisibile(hidden, member), false, hidden);
  }
  // Open to every member since 2.104.0: the meal plan feed and the order of contact names.
  assert.deepEqual(impostazioni.sezioniDiVoce(/** @type {any} */ (impostazioni.trovaVoce('cucina')), member).map((s) => s.id), ['feed-meals']);
  assert.equal(impostazioni.destinazioneRamo('contatti', member), '/settings/modules/contacts?voce=contatti');
  assert.equal(impostazioni.destinazioneRamo('oggi', member), '/settings/personal/weather?voce=meteo');
  assert.equal(impostazioni.destinazioneRamo('famiglia', member), '/settings/personal/appearance?voce=regione');
  assert.equal(impostazioni.destinazioneRamo('attivita', member), '/settings/modules/tasks?voce=nuove-attivita');
  assert.equal(impostazioni.destinazioneRamo('documenti', member), '/settings/modules/documents?voce=cartelle-dinamiche');
  assert.equal(impostazioni.destinazioneRamo('calendario', member), '/settings?ramo=calendario');
  assert.equal(impostazioni.destinazioneRamo('finanze', admin), '/settings/modules/budget?voce=finanze');
  for (const v of impostazioni.VOCI) {
    if (impostazioni.voceVisibile(v, member)) {
      assert.ok(impostazioni.sezioniDiVoce(v, member).every((s) => !s.adminOnly), v.id);
    }
  }
  for (const g of impostazioni.RAMI.find((r) => r.id === 'casa')?.gruppi ?? []) {
    const visibleTiles = g.voci.filter((id) => impostazioni.ramoVisibile(id, member));
    if (g.titolo === 'cucinaSpesa') assert.deepEqual(visibleTiles, ['cucina']);
  }
});

test('settings tree: old and direct URLs resolve cleanly with no cycles', () => {
  const admin = { role: 'admin' };
  const member = { role: 'member' };
  accendi(true);
  const cases = [
    ['/profilo', admin, '/settings'],
    ['/settings?view=domains', admin, '/settings'],
    ['/settings?view=domain&domain=modules', admin, '/settings'],
    ['/settings?sync_ok=google', admin, '/settings/modules/calendar-sync?sync_ok=google&section=sync-calendar&voce=account-collegati'],
    ['/settings?sync_error=denied', admin, '/settings/modules/calendar-sync?sync_error=denied&section=sync-calendar&voce=account-collegati'],
    ['/settings?sync_ok=google', member, '/settings'],
    ['/settings/modules/calendar?option=settings.calendarAssignMeLabel', member, '/settings/modules/calendar?option=settings.calendarAssignMeLabel&voce=nuovi-eventi'],
    ['/settings/personal/appearance?option=settings.currencyLabel', admin, '/settings/modules/budget?option=settings.currencyLabel&voce=finanze'],
    ['/settings/personal/appearance?option=settings.currencyLabel', member, '/settings/personal/appearance?option=settings.currencyLabel&voce=regione'],
    ['/settings/modules/budget', admin, '/settings/modules/budget?voce=finanze'],
    ['/settings/modules/budget', member, '/settings'],
    ['/settings/personal/feeds?option=settings.cycleFeedTitle', member, '/settings/modules/health?section=feed-cycle&option=settings.cycleFeedTitle&voce=esportazione-salute'],
    ['/settings/modules/options?option=settings.rewardsEnableLabel', admin, '/settings/modules/active?section=modules-active&voce=funzioni-attive'],
    ['/settings/modules/calendar', admin, '/settings?ramo=calendario'],
    ['/settings/modules/tasks', member, '/settings/modules/tasks?voce=nuove-attivita'],
    ['/settings/modules/tasks', admin, '/settings?ramo=attivita'],
  ];
  for (const [input, user, expected] of cases) {
    assert.equal(impostazioni.indirizzoImpostazioni(/** @type {string} */ (input), /** @type {any} */ (user)), expected, `${input} (${/** @type {any} */ (user).role})`);
  }
  for (const oldPath of RENAMED_SETTINGS_SOURCE_PATHS) {
    const resolved = impostazioni.indirizzoImpostazioni(oldPath, admin);
    assert.ok(resolved.startsWith('/settings'), `${oldPath} -> ${resolved}`);
    if (resolved.includes('voce=')) {
      assert.equal(impostazioni.indirizzoImpostazioni(resolved, admin), resolved, `cycle on ${resolved}`);
    }
  }
  // Any URL with voce= is never redirected.
  for (const v of impostazioni.VOCI) {
    const direct = impostazioni.indirizzoVoce(v);
    assert.equal(impostazioni.indirizzoImpostazioni(direct, admin), direct);
    assert.equal(impostazioni.indirizzoImpostazioni(direct, member), direct);
  }
});

test('settings tree: without the new interface mark, URLs stay unchanged', () => {
  accendi(false);
  for (const url of ['/profilo', '/settings?view=domains', '/settings/modules/calendar', '/settings?sync_ok=1']) {
    assert.equal(impostazioni.indirizzoImpostazioni(url, { role: 'admin' }), url);
  }
});

test('first rows and empty states come in with the page, without a fade of their own', async () => {
  const { stagger } = await import('../public/utils/stagger.ts');
  const finestra = globalThis.window;
  let mosse = 0;
  const riga = /** @type {any} */ ({ animate: () => { mosse += 1; } });
  Object.defineProperty(globalThis, 'window', { value: { matchMedia: () => ({ matches: false }) }, configurable: true, writable: true });
  try {
    accendi(true);
    stagger([riga], { host: /** @type {any} */ ({}) });
    assert.equal(mosse, 0);
    accendi(false);
    stagger([riga], { host: /** @type {any} */ ({}) });
    assert.equal(mosse, 1, 'without the mark, as before');
  } finally {
    Object.defineProperty(globalThis, 'window', { value: finestra, configurable: true, writable: true });
  }
});

test('calendar: the last view comes back only for the same account, day and view, and answers no tap', async () => {
  const { noteRestoringScroll } = await import('../public/utils/scroll-restore.ts');
  const { ultimaVista } = await import('../public/coppia/calendario.ts');
  /** @param {string[]} testi @returns {any} */
  const corpo = (testi, busy = false) => {
    /** @type {any} */
    const c = { children: testi.map((x) => ({ x })), hasAttribute: () => busy, closest: () => c.pagina, pagina: { className: testi.join() }, append: (/** @type {any[]} */ ...n) => c.children.push(...n), cloneNode: () => corpo(c.children.map((/** @type {any} */ n) => n.x)) };
    Object.defineProperty(c, 'childNodes', { get: () => c.children });
    return c;
  };
  /** @param {any} c @param {string} chiave */
  const visita = (c, chiave) => { const via = new AbortController(); return { torna: ultimaVista(c, () => chiave, via.signal), via: () => via.abort() }; };
  const luogo = globalThis.location;
  Object.defineProperty(globalThis, 'location', { value: { search: '' }, configurable: true, writable: true });
  try {
    accendi(true);
    const prima = visita(corpo(['mese']), 'a|oggi');
    assert.equal(prima.torna, false);
    prima.via();
    assert.equal(visita(corpo([]), 'b|oggi').torna, false, 'another account');
    const nuova = corpo([]);
    const seconda = visita(nuova, 'a|oggi');
    assert.deepEqual([seconda.torna, nuova.children, nuova.pagina.className], [true, [{ x: 'mese', inert: true }], 'mese']);
    globalThis.location.search = '?open=3';
    assert.equal(visita(corpo([]), 'a|oggi').torna, false, 'an address with its own place');
    globalThis.location.search = '';
    noteRestoringScroll(true);
    assert.equal(visita(corpo([]), 'a|oggi').torna, false, 'Back, with a place to return to');
    noteRestoringScroll(false);
    visita(corpo(['settimana']), '').via();
    assert.equal(visita(corpo([]), '').torna, false, 'a view that is not kept');
    visita(corpo(['mese']), 'a|oggi').via();
    visita(corpo(['a metà'], true), 'a|oggi').via();
    assert.equal(visita(corpo([]), 'a|oggi').torna, false, 'left before the data: nothing to keep');
    accendi(false);
    assert.equal(visita(corpo([]), 'a|oggi').torna, false);
  } finally {
    Object.defineProperty(globalThis, 'location', { value: luogo, configurable: true, writable: true });
  }
});

test('a page sheet already loaded comes back without a request; without the mark the router removes it as before', async () => {
  const { loadPageStyle } = await import('../public/shell/router/page-style.ts');
  /** @type {any[]} */
  const head = [];
  const link = () => {
    /** @type {any} */
    const l = { getAttribute: (/** @type {string} */ k) => l[k] ?? null, setAttribute() {}, remove: () => { head.splice(head.indexOf(l), 1); l.isConnected = false; } };
    return l;
  };
  const prima = { createElement: document.createElement, head: document.head };
  Object.assign(document, { createElement: link, head: { appendChild: (/** @type {any} */ l) => { if (l.rel !== 'stylesheet') return; head.push(l); l.isConnected = true; } } });
  const accesi = () => head.filter((l) => !l.sheet?.disabled).map((l) => l.href);
  /** @param {string} nome */
  const visita = (nome, carica = true) => {
    const quanti = head.length;
    const stile = loadPageStyle(null, nome);
    const nuovo = head.length > quanti;
    // A link that failed has a sheet too, as in the browsers.
    if (nuovo) { const l = head[head.length - 1]; l.sheet = { disabled: false }; if (carica) l.onload(); }
    return { stile, nuovo };
  };
  const vai = (/** @type {string} */ nome, carica = true) => { const { stile, nuovo } = visita(nome, carica); stile.cleanup(); return nuovo; };
  try {
    accendi(true);
    assert.deepEqual([vai('/a.css'), vai('/b.css'), accesi()], [true, true, ['/b.css']]);
    assert.deepEqual([vai('/a.css'), accesi(), head.length], [false, ['/a.css'], 2], 'back to a page: its sheet, no request');
    // Our own pages: their sheet is in index.html.
    assert.deepEqual([vai('/coppia/nuova.css'), accesi()], [false, []]);
    assert.deepEqual([vai('/a.css'), accesi()], [false, ['/a.css']]);
    // A page overtaken while it loads leaves the one on screen as it was.
    visita('/b.css').stile.abandon();
    visita('/coppia/nuova.css').stile.abandon();
    assert.deepEqual(accesi(), ['/a.css']);
    // One that did not load is asked for again.
    vai('/c.css', false);
    vai('/a.css');
    assert.equal(vai('/c.css'), true);
    // One left while its imports were on their way, too.
    visita('/f.css', false).stile.abandon();
    assert.equal(vai('/f.css'), true);
    accendi(false);
    vai('/d.css');
    assert.deepEqual([vai('/e.css'), head.some((l) => l.href === '/d.css')], [true, false]);
  } finally {
    Object.assign(document, prima);
  }
});
