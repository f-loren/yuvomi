/**
 * Tests: the page Importazione of the fork (public/coppia/importa/): what is found in the files, what
 * is there already, what is sent, a retry after a break, and the way back. All data is invented.
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { crc32, deflateRawSync } from 'node:zlib';

const PUBLIC = new URL('../public/', import.meta.url);
const API = 'data:text/javascript,export const api = globalThis.apiFinta;';
registerHooks({ resolve: (spec, ctx, next) => (spec === '/api.js' ? { url: API, shortCircuit: true } : next(spec.startsWith('/') && !spec.startsWith(PUBLIC.pathname) ? new URL(`.${spec}`, PUBLIC).href : spec, ctx)) });

/** @type {any} */
const g = globalThis;
/** @type {Record<string, string>} */
let deposito = {};
g.localStorage = g.sessionStorage = { getItem: (/** @type {string} */ k) => deposito[k] ?? null, setItem: (/** @type {string} */ k, /** @type {string} */ v) => { deposito[k] = v; }, removeItem: (/** @type {string} */ k) => { delete deposito[k]; } };
const el = () => ({ dataset: {}, style: {}, setAttribute() {}, append() {}, addEventListener() {} });
g.window = Object.assign(g.window ?? {}, { addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) });
g.document = { documentElement: { dataset: { vista: 'nuova' }, lang: 'it' }, createElement: el, createTreeWalker: () => ({}), createComment: el, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] };
g.location = { origin: 'https://casa.example' };

/** @type {{ metodo: string, p: string, dati?: any, chiave?: string }[]} */
let chiamate = [];
/** @type {(c: { metodo: string, p: string, dati?: any, chiave?: string }) => any} */
let risposta;
const chiama = (/** @type {string} */ metodo) => async (/** @type {string} */ p, /** @type {any} */ dati, /** @type {any} */ o) => {
  const c = { metodo, p, dati: metodo === 'post' ? dati : undefined, chiave: o?.headers?.['Idempotency-Key'] };
  chiamate.push(c);
  return risposta(c);
};
g.apiFinta = { get: chiama('get'), post: chiama('post'), delete: chiama('delete') };

const { leggiFile, segnaPresenti, dividi, articoli } = await import('../public/coppia/importa/trova.ts');
const { apriZip } = await import('../public/coppia/importa/zip.ts');
const { separaFoto, collegamento } = await import('../public/coppia/importa/foto.ts');
const { sessione, noteDi, annulla, modificati, leggiRegistro } = await import('../public/coppia/importa/salva.ts');

/** @param {Record<string, string | Buffer>} voci @param {{ lungo?: number, metodo?: number }} [o] */
function zip(voci, { lungo, metodo = 8 } = {}) {
  /** @type {Buffer[]} */ const corpi = [];
  /** @type {Buffer[]} */ const indice = [];
  let dove = 0;
  for (const [nome, dati] of Object.entries(voci)) {
    const [n, d] = [Buffer.from(nome), Buffer.from(/** @type {any} */ (dati))];
    const c = metodo === 8 ? deflateRawSync(d) : d;
    const campi = Buffer.alloc(26);
    campi.writeUInt16LE(20, 0); campi.writeUInt16LE(0x800, 2); campi.writeUInt16LE(metodo, 4);
    campi.writeUInt32LE(crc32(d), 10); campi.writeUInt32LE(c.length, 14); campi.writeUInt32LE(lungo ?? d.length, 18); campi.writeUInt16LE(n.length, 22);
    const cent = Buffer.alloc(14); cent.writeUInt32LE(dove, 10);
    indice.push(Buffer.from('504b01021400', 'hex'), campi, cent, n);
    const pezzo = Buffer.concat([Buffer.from('504b0304', 'hex'), campi, n, c]);
    corpi.push(pezzo); dove += pezzo.length;
  }
  const centrale = Buffer.concat(indice);
  const fine = Buffer.alloc(22);
  fine.write('504b0506', 0, 'hex'); fine.writeUInt16LE(Object.keys(voci).length, 8); fine.writeUInt16LE(Object.keys(voci).length, 10);
  fine.writeUInt32LE(centrale.length, 12); fine.writeUInt32LE(dove, 16);
  return Buffer.concat([...corpi, centrale, fine]);
}
const file = (/** @type {string} */ nome, /** @type {any} */ dati) => new File([dati], nome);
const keep = (/** @type {object} */ o) => JSON.stringify({ color: 'DEFAULT', isTrashed: false, isPinned: false, isArchived: false, title: '', ...o });
const voci = (/** @type {string[]} */ l, fatte = false) => l.map((text) => ({ text, isChecked: fatte }));
const MAX = 10 * 1024 * 1024;
const K = 'Takeout/Keep/';
const takeout = () => file('takeout.zip', zip({
  [`${K}Gita.json`]: keep({ title: 'Gita al lago', textContent: 'Partenza alle otto', labels: [{ name: 'Viaggi' }], color: 'BLUE', isPinned: true, attachments: [{ filePath: 'uno.jpeg', mimetype: 'image/jpeg' }, { filePath: 'persa.png', mimetype: 'image/png' }] }),
  [`${K}Gita.html`]: '<p>Gita</p>',
  [`${K}uno.jpg`]: 'foto-uno',
  [`${K}Spesa.json`]: keep({ title: 'Lista della spesa', listContent: [...voci(['Pane', 'Latte']), ...voci(['Uova'], true)] }),
  [`${K}Film.json`]: keep({ title: 'Film', listContent: voci(['Il viaggio', 'La notte']) }),
  [`${K}Vecchia.json`]: keep({ title: 'Vecchia', textContent: 'x', isTrashed: true }),
  [`${K}Labels.txt`]: 'Viaggi',
  'Takeout/Tasks/Tasks.json': JSON.stringify({ kind: 'tasks#taskLists', items: [{ title: 'Le mie attivita', items: [{ title: 'Pagare', due: '2027-01-15T00:00:00Z', status: 'needsAction' }, { title: 'Fatta', status: 'completed' }] }] }),
  '__MACOSX/x.json': '{}',
}));

let numero = 0;
beforeEach(() => {
  deposito = {}; chiamate = []; numero = 0;
  risposta = ({ metodo }) => {
    if (metodo === 'post') { numero += 1; return { data: { id: numero, updated_at: 'v1' } }; }
    return { data: [] };
  };
});
const posta = () => chiamate.filter((c) => c.metodo === 'post');
const prepara = async (/** @type {File} */ f) => `data:image/webp;base64,${Buffer.from(await f.arrayBuffer()).toString('base64')}`;
const mai = () => false;

test('zip: deflated and stored entries, and nothing out of a broken or lying one', async () => {
  for (const metodo of [0, 8]) {
    const [v] = await apriZip(new Blob([zip({ 'a/è.txt': 'ciao' }, { metodo })]));
    assert.equal(v.nome, 'a/è.txt');
    assert.equal(Buffer.from(await v.leggi()).toString(), 'ciao');
  }
  const buono = zip({ 'a.txt': 'ciao'.repeat(50) });
  await assert.rejects(apriZip(new Blob([buono.subarray(0, 60)])), { motivo: 'zipRotto' });
  const [corta] = await apriZip(new Blob([zip({ 'a.txt': 'ciao'.repeat(50) }, { lungo: 10 })]));
  await assert.rejects(corta.leggi(), { motivo: 'zipRotto' }, 'more than declared never fills the memory');
});

test('Takeout: every item has its place, the photos stay with their note, the doubts are said', async () => {
  const { elementi, esclusi } = await leggiFile([takeout()], MAX);
  assert.deepEqual(elementi.map((e) => [e.titolo, e.dove, e.scelto, e.segno]), [
    ['Gita al lago', 'note', true, undefined], ['Lista della spesa', 'spesa', true, undefined], ['Film', 'note', true, 'verificare'],
    ['Vecchia', 'note', false, 'cestino'], ['Pagare', 'attivita', true, undefined], ['Fatta', 'attivita', false, 'completata'],
  ]);
  assert.ok(elementi.every((e) => e.solo), 'private until somebody says otherwise');
  assert.deepEqual([elementi[0].foto.length, elementi[0].fissata, elementi[0].colore, elementi[0].etichette], [1, true, '#CAD8E4', ['Viaggi']]);
  assert.deepEqual(articoli(elementi[1]), ['Pane', 'Latte']);
  assert.equal(elementi[4].scadenza, '2027-01-15');
  assert.deepEqual(esclusi, [{ nome: 'persa.png', motivo: 'manca' }, { nome: 'Labels.txt', motivo: 'formato' }]);
});

test('single files: PDF, photo, calendar, address book, and why the others stay out', async () => {
  const vcf = (/** @type {string} */ n, /** @type {string} */ t) => `BEGIN:VCARD\r\nVERSION:3.0\r\nFN:${n}\r\nTEL:${t}\r\nEND:VCARD\r\n`;
  const { elementi, esclusi } = await leggiFile([
    file('polizza.pdf', '%PDF'), file('IMG.JPG', 'x'), file('corsi.ics', 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nEND:VEVENT\r\nEND:VCALENDAR'),
    file('rotto.zip', 'no'), file('x.json', '{'), file('foglio.xlsx', 'x'), file('grande.pdf', 'x'.repeat(30)), file('vuoto.ics', 'BEGIN:VCALENDAR'),
  ], 25);
  assert.deepEqual(elementi.map((e) => [e.titolo, e.dove, e.n]), [['polizza.pdf', 'documenti', 1], ['IMG.JPG', 'documenti', 1]]);
  assert.deepEqual(Object.fromEntries(esclusi.map((e) => [e.nome, e.motivo])), { 'x.json': 'illeggibile', 'rotto.zip': 'zipRotto', 'foglio.xlsx': 'formato', 'grande.pdf': 'peso', 'corsi.ics': 'peso', 'vuoto.ics': 'vuoto' });
  const largo = await leggiFile([file('corsi.ics', 'BEGIN:VEVENT\r\nBEGIN:VEVENT\r\n'), file('a.vcf', vcf('Ada Prova', '0123456789') + vcf('Bruno Prova', '222333444')), file('b.vcf', vcf('Ada Prova', '+39 0123456789'))], MAX);
  assert.deepEqual(largo.elementi.map((e) => [e.dove, e.n]), [['calendario', 2], ['contatti', 2]], 'the same person in two books comes once');
  const due = await leggiFile([file('a.vcf', vcf('Ada Prova', '0123456789')), file('b.vcf', vcf('Ada Prova', '0123456789\r\nTEL:0987654321'))], MAX);
  assert.deepEqual(due.elementi.map((e) => e.n), [1, 1], 'a second number is not dropped');
  segnaPresenti(due.elementi, { contatti: [{ name: 'Ada Prova', phone: '0123456789' }] }, (e) => noteDi(e)[0], (x) => x);
  assert.deepEqual(due.elementi.map((e) => e.presente), [true, false]);
});

test('a long text is cut at a line, loses nothing, and leaves room for its photos', () => {
  const testo = Array.from({ length: 900 }, (_, i) => `riga ${i}`).join('\n');
  const parti = dividi(testo);
  assert.ok(parti.length === 2 && parti.every((p) => p.length <= 5000));
  assert.equal(parti.join('\n'), testo);
  assert.deepEqual(dividi('x'.repeat(5000)).length, 1);
  assert.deepEqual(dividi('x'.repeat(5001)).map((p) => p.length), [5000, 1]);
  assert.deepEqual(dividi('x'.repeat(4990), 100).map((p) => p.length), [4990, 0]);
  assert.ok(dividi('😀'.repeat(2501)).every((p) => !/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/.test(p)));
});

test('the links of the photos come off the text, only as last lines and only ours', () => {
  const con = `Testo\n\n${collegamento(1, 7)}\n${collegamento(2, 9)}`;
  assert.deepEqual(separaFoto(con), { testo: 'Testo', foto: [7, 9] });
  assert.deepEqual(separaFoto('[Foto 1](https://altro.example/x?open=7)').foto, []);
  assert.deepEqual(separaFoto(`${collegamento(1, 7)}\npoi`).foto, []);
  assert.deepEqual(separaFoto('[Contratto](https://casa.example/documents?open=7)').foto, [], 'a link written by hand stays');
});

test('saving: photo first, then the note with its link; the list without what was ticked', async () => {
  const { elementi } = await leggiFile([takeout()], MAX);
  const s = sessione(3, prepara);
  for (const e of elementi.filter((x) => x.scelto)) await s.salva(e, mai);
  const p = posta();
  assert.deepEqual(p.map((c) => c.p), ['/documents', '/notes/categories', '/notes', '/shopping', '/shopping/4/items', '/shopping/4/items', '/notes', '/tasks']);
  assert.equal(p[0].dati.visibility, 'private');
  assert.equal(p[0].dati.folder_name, 'Notes');
  assert.deepEqual([p[2].dati.title, p[2].dati.pinned, p[2].dati.visibility], ['Gita al lago', 1, 'private']);
  assert.deepEqual(separaFoto(p[2].dati.content), { testo: 'Partenza alle otto', foto: [1] });
  assert.deepEqual(p.slice(4, 6).map((c) => c.dati.name), ['Pane', 'Latte']);
  assert.equal(p[6].dati.content, '- [ ] Il viaggio\n- [ ] La notte');
  assert.equal(p[7].dati.due_date, '2027-01-15');
  assert.equal(new Set(p.map((c) => c.chiave)).size, p.length, 'a key for each request');
  assert.deepEqual(s.registro.conti, { note: 2, spesa: 1, attivita: 1 });
  assert.equal(s.registro.foto, 1);
  assert.equal(leggiRegistro(3)?.creati.length, 5);
  assert.equal(leggiRegistro(4), null, 'not the import of somebody else');
});

test('a retry goes on where it stopped, with the same key for what had no answer', async () => {
  const { elementi } = await leggiFile([takeout()], MAX);
  const s = sessione(3, prepara);
  const buona = risposta;
  risposta = (c) => { if (c.dati?.name === 'Latte') throw Object.assign(new Error('rete'), {}); return buona(c); };
  await assert.rejects(s.salva(elementi[1], mai));
  risposta = buona;
  await s.salva(elementi[1], mai);
  const p = posta();
  assert.deepEqual(p.map((c) => c.dati.name), ['Lista della spesa', 'Pane', 'Latte', 'Latte']);
  assert.equal(p[2].chiave, p[3].chiave);
  assert.deepEqual(s.registro.conti, { spesa: 1 });
});

test('what is there already is left out, also when its photos are links', async () => {
  const { elementi } = await leggiFile([takeout(), file('polizza.pdf', '%PDF')], MAX);
  const ci = { note: [{ title: 'gita al lago', content: `Partenza alle otto\n\n${collegamento(1, 5)}` }], spesa: [{ name: 'Lista della spesa', items: ['pane', 'Latte', 'Riso'] }], documenti: [{ original_name: 'polizza.pdf', file_size: 4 }] };
  segnaPresenti(elementi, ci, (e) => noteDi(e)[0], (t) => separaFoto(t).testo);
  assert.deepEqual(elementi.filter((e) => e.presente).map((e) => e.titolo), ['Gita al lago', 'Lista della spesa', 'polizza.pdf']);
  assert.ok(elementi.filter((e) => e.presente).every((e) => !e.scelto));
});

test('taking back: the last first, what is gone counts as gone, a refusal stays written down', async () => {
  const { elementi } = await leggiFile([takeout()], MAX);
  const s = sessione(3, prepara);
  await s.salva(elementi[0], mai);
  await s.salva(elementi[4], mai);
  risposta = ({ metodo, p }) => {
    if (metodo === 'get') return { data: p === '/notes' ? [{ id: 3, updated_at: 'v2' }] : [{ id: 1, updated_at: 'v1' }] };
    if (p.startsWith('/notes')) throw Object.assign(new Error('no'), { status: 403 });
    if (p.startsWith('/documents')) throw Object.assign(new Error('via'), { status: 404 });
    return null;
  };
  assert.equal(await modificati(s.registro), 1);
  assert.equal(await annulla(s.registro), 1);
  assert.deepEqual(chiamate.filter((c) => c.metodo === 'delete').map((c) => c.p), ['/tasks/4', '/notes/3', '/documents/1']);
  assert.deepEqual(leggiRegistro(3)?.creati.map((c) => c.p), ['/notes/3']);
});

test('what the server refuses, or cannot be told, never takes something else with it', async () => {
  const vcf = (/** @type {string[]} */ ...r) => ['BEGIN:VCARD', 'VERSION:3.0', ...r, 'END:VCARD', ''].join('\r\n');
  const { elementi, esclusi } = await leggiFile([
    file('p1.zip', zip({ [`${K}a.json`]: keep({ title: 'A', textContent: 'testo', attachments: [{ filePath: 'x.jpg' }] }), [`${K}s.json`]: keep({ title: 'Spese mediche', listContent: voci(['Visita medica']) }) })),
    file('p2.zip', zip({ [`${K}x.jpg`]: 'x' })),
    file('mio.zip', zip({ 'r.vcf': vcf('FN:Ada', 'TEL:111222333') + vcf('FN:Ada', 'EMAIL:ada@example.org') + vcf('TEL:444555666') + vcf('FN:Ada'), 'mare.jpg': 'y' })),
    file('Tasks.json', JSON.stringify({ kind: 'tasks#taskLists', items: [{ items: [{ title: 'Lunga', notes: 'x'.repeat(5001) }, { title: 'Al limite', notes: 'x'.repeat(5000) }, { title: 't'.repeat(300), notes: 'x'.repeat(4699) }] }] })),
  ], MAX);
  assert.deepEqual(elementi.map((e) => [e.titolo, e.dove, e.foto.length, e.n]), [
    ['A', 'note', 1, 1], ['Spese mediche', 'note', 0, 1], ['Lunga', 'note', 0, 1], ['Al limite', 'attivita', 0, 1], [`${'t'.repeat(197)}...`, 'note', 0, 1], ['r.vcf', 'contatti', 0, 3], ['mare.jpg', 'documenti', 0, 1],
  ]);
  assert.deepEqual(esclusi, []);
  const s = sessione(3, prepara);
  const buona = risposta;
  risposta = (c) => { if (c.p === '/documents') throw Object.assign(new Error('no'), { status: 400 }); return buona(c); };
  await s.salva(elementi[0], mai);
  assert.equal(posta().at(-1)?.dati.content, 'testo');
  assert.deepEqual(s.avvisi, [{ nome: 'x.jpg', motivo: 'rifiutato' }]);
  risposta = () => { throw new Error('rete'); };
  await assert.rejects(s.salva(elementi[6], mai), 'without an answer it stays for a retry');
});
