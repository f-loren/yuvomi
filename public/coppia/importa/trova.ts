/**
 * Module: what stands in the chosen files (coppia)
 * Purpose: Reads zips, Keep and Tasks of Google Takeout, photos, PDF, .ics and .vcf, and proposes a
 *          place for each item. Nothing is sent from here: see ./salva.ts.
 * Dependencies: ./zip.ts, /utils/vcard.ts.
 */
import { parseVCards } from '/utils/vcard.ts';
import { apriZip, ErroreZip } from './zip.ts';
import type { Guasto } from './zip.ts';

type Contatto = ReturnType<typeof parseVCards>[number];

export type Dove = 'note' | 'attivita' | 'spesa' | 'documenti' | 'calendario' | 'contatti';
/** What can still change its place in the list. */
export const MOBILI: readonly Dove[] = ['note', 'attivita', 'spesa'];
/** Yuvomi has no visibility here: everyone at home sees them. */
export const CONDIVISE: readonly Dove[] = ['spesa', 'calendario', 'contatti'];

export type Motivo = Guasto | 'formato' | 'peso' | 'illeggibile' | 'vuoto' | 'manca' | 'permesso' | 'rifiutato';
export interface Escluso { nome: string; motivo: Motivo }
export interface Allegato { nome: string; peso: number; file: () => Promise<File> }

export interface Elemento {
  id: number;
  titolo: string;
  dove: Dove;
  scelto: boolean;
  /** Only for who imports; without effect where everyone sees everything. */
  solo: boolean;
  testo: string;
  lista: { testo: string; fatto: boolean }[];
  foto: Allegato[];
  etichette: string[];
  colore?: string;
  fissata?: boolean;
  scadenza?: string;
  segno?: 'cestino' | 'completata' | 'archiviata' | 'verificare';
  presente?: boolean;
  /** A photo or a PDF of its own; `ridotta` is the size it is stored with, once made smaller. */
  file?: Allegato;
  ridotta?: number;
  ics?: string;
  contatti?: Contatto[];
  /** Events of an .ics, contacts of a .vcf, otherwise 1. */
  n: number;
  /** Contacts already in Yuvomi, left out of `contatti`. */
  noti?: number;
}

interface Fonte extends Allegato { zip?: string }

/** The limit of a note, and of the description of a task. */
export const MAX_TESTO = 5000;
const MAX_TITOLO = 200;
/** Above it a single file of a zip is not unpacked: no server accepts it anyway. */
const MAX_VOCE = 200 * 1024 * 1024;

const TIPI: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf',
  zip: 'application/zip', json: 'application/json', ics: 'text/calendar', vcf: 'text/vcard',
};
const base = (percorso: string) => percorso.slice(percorso.lastIndexOf('/') + 1);
const cartella = (percorso: string) => percorso.slice(0, percorso.lastIndexOf('/') + 1);
const estensione = (nome: string) => /\.([a-z0-9]+)$/i.exec(nome)?.[1].toLowerCase() ?? '';
const senzaEstensione = (percorso: string) => percorso.replace(/\.[^./]*$/, '');
const tipoDi = (nome: string, dichiarato = '') => TIPI[estensione(nome)] ?? dichiarato;
export const eFoto = (nome: string, dichiarato = '') => /^image\/(jpeg|png|webp)$/.test(tipoDi(nome, dichiarato));

/** The colours of Keep on the palette of the notes page (notes/common.ts). */
const COLORI: Record<string, string> = {
  YELLOW: '#EFE3BE', BROWN: '#E7D2A9', GREEN: '#D2DEC6', TEAL: '#C7DED9', BLUE: '#CAD8E4', CERULEAN: '#CAD8E4',
  PURPLE: '#D8D0E2', PINK: '#D8D0E2', RED: '#EBD1C2', ORANGE: '#EBD1C2',
};
// Not "spese", which are expenses: a shopping list is visible to everyone at home.
const SPESA = /(^|[^\p{L}])(spesa|shopping|grocer(y|ies)|покупк\p{L}*)(?=$|[^\p{L}])/iu;

const testoDi = (x: unknown): string => (typeof x === 'string' ? x : '');
const righe = (x: unknown): Record<string, unknown>[] => (Array.isArray(x) ? x.filter((y) => y && typeof y === 'object') : []);

type Bozza = Omit<Elemento, 'id'>;
const bozza = (dove: Dove, titolo: string, altro: Partial<Bozza> = {}): Bozza => {
  const pulito = titolo.replace(/\s+/g, ' ').trim();
  const lungo = pulito.length > MAX_TITOLO;
  const x: Bozza = { dove, titolo: lungo ? `${pulito.slice(0, MAX_TITOLO - 3).trimEnd()}...` : pulito, scelto: true, solo: true, testo: '', lista: [], foto: [], etichette: [], n: 1, ...altro };
  // Yuvomi allows 200 characters in a title: the whole one stays at the top of the text.
  if (lungo && MOBILI.includes(dove)) x.testo = [pulito, x.testo].filter(Boolean).join('\n\n');
  return x;
};

const eKeep = (o: Record<string, unknown>) => typeof o.isTrashed === 'boolean' && ('textContent' in o || 'listContent' in o || 'title' in o);
const eTasks = (o: Record<string, unknown>) => o.kind === 'tasks#taskLists';

function daKeep(o: Record<string, unknown>, foto: Allegato[]): Bozza | null {
  const titolo = testoDi(o.title);
  const lista = righe(o.listContent).map((r) => ({ testo: testoDi(r.text).replace(/\s+/g, ' ').trim(), fatto: r.isChecked === true })).filter((r) => r.testo);
  let testo = testoDi(o.textContent).trimEnd();
  // A link Keep shows below the note, when the text does not have it.
  for (const a of righe(o.annotations)) {
    const url = testoDi(a.url);
    if (url && !testo.includes(url) && !lista.some((r) => r.testo.includes(url))) testo = [testo, url].filter(Boolean).join('\n');
  }
  if (!titolo.trim() && !testo.trim() && !lista.length && !foto.length) return null;
  const etichette = righe(o.labels).map((l) => testoDi(l.name).trim()).filter(Boolean);
  const spesa = lista.some((r) => !r.fatto) && (SPESA.test(titolo) || etichette.some((e) => SPESA.test(e)));
  // Short entries, none ticked: a shopping list without the word, perhaps.
  const dubbia = !spesa && lista.length > 0 && lista.every((r) => !r.fatto && r.testo.split(' ').length <= 4);
  return bozza(spesa ? 'spesa' : 'note', titolo, {
    testo, lista, foto, etichette, scelto: o.isTrashed !== true,
    colore: COLORI[testoDi(o.color)], fissata: o.isPinned === true,
    segno: o.isTrashed === true ? 'cestino' : o.isArchived === true ? 'archiviata' : dubbia ? 'verificare' : undefined,
  });
}

function daTasks(o: Record<string, unknown>): Bozza[] {
  const out: Bozza[] = [];
  for (const elenco of righe(o.items)) {
    for (const a of righe(elenco.items)) {
      if (a.deleted === true) continue;
      const note = testoDi(a.notes).trim();
      const titolo = testoDi(a.title).trim() || note.split('\n')[0];
      if (!titolo) continue;
      const quando = testoDi(a.due) || testoDi(righe(a.scheduled_time).at(-1)?.start);
      const fatta = a.status === 'completed';
      const b = bozza('attivita', titolo, {
        testo: note, scelto: !fatta, segno: fatta ? 'completata' : undefined,
        // The day as it stands: Tasks keeps it at midnight UTC, whatever the time zone.
        scadenza: /^\d{4}-\d{2}-\d{2}/.exec(quando)?.[0],
      });
      // Tasks takes longer notes than a task of Yuvomi: as a note they can be divided.
      out.push(b.testo.length > MAX_TESTO ? { ...b, dove: 'note' } : b);
    }
  }
  return out;
}

export const chiaveContatto = (nome: unknown) => String(nome ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
const cifre = (x: unknown) => String(x ?? '').replace(/\D/g, '').slice(-9);
type Recapiti = { name?: string | null; phone?: string | null; email?: string | null; phones?: { value: string }[]; emails?: { value: string }[] };

/** All the numbers or addresses of a contact; one read from a list of Yuvomi carries only the first. */
const valori = (tutti: { value: string }[] | undefined, primo: unknown, come: (x: unknown) => string): string[] => (tutti?.length ? tutti.map((v) => v.value) : [primo]).map(come).filter(Boolean);

/** Whether `nuovo` says nothing that `noto` does not: a second number or address is never dropped. */
function stessoContatto(noto: Recapiti, nuovo: Recapiti): boolean {
  const [telefoni, email] = [valori(noto.phones, noto.phone, cifre), valori(noto.emails, noto.email, chiaveContatto)];
  return chiaveContatto(noto.name) === chiaveContatto(nuovo.name)
    && valori(nuovo.phones, nuovo.phone, cifre).every((x) => telefoni.includes(x))
    && valori(nuovo.emails, nuovo.email, chiaveContatto).every((x) => email.includes(x));
}

/** Reads the chosen files; `maxPeso` is the upload limit of the server. */
export async function leggiFile(file: File[], maxPeso: number): Promise<{ elementi: Elemento[]; esclusi: Escluso[] }> {
  const fonti: Fonte[] = [];
  const esclusi: Escluso[] = [];
  const elementi: Elemento[] = [];
  const aggiungi = (b: Bozza | null, nome: string) => {
    if (b) elementi.push({ id: elementi.length, ...b });
    else esclusi.push({ nome, motivo: 'vuoto' });
  };

  for (const f of file) {
    if (tipoDi(f.name, f.type) !== TIPI.zip) { fonti.push({ nome: f.name, peso: f.size, file: async () => f }); continue; }
    try {
      for (const v of await apriZip(f)) {
        const nome = base(v.nome);
        // Finder leaves its own files in a zip; Keep writes every note a second time as a page.
        if (v.nome.startsWith('__MACOSX/') || nome.startsWith('.') || estensione(nome) === 'html') continue;
        fonti.push({ nome: `${f.name}/${v.nome}`, zip: f.name, peso: v.peso, file: async () => new File([await v.leggi()], nome, { type: tipoDi(nome) }) });
      }
    } catch (errore) {
      esclusi.push({ nome: f.name, motivo: errore instanceof ErroreZip ? errore.motivo : 'zipRotto' });
    }
  }

  const perPercorso = new Map(fonti.map((f) => [f.nome, f]));
  // The name in the note and the file itself can end differently (.jpeg and .jpg).
  const perNome = new Map(fonti.filter((f) => eFoto(f.nome)).map((f) => [senzaEstensione(f.nome), f]));
  // An export in several parts: the note in one zip, its photo in another.
  const altrove = new Map(fonti.filter((f) => f.zip && eFoto(f.nome)).map((f) => [senzaEstensione(f.nome.slice(f.zip!.length)), f]));
  const usate = new Set<Fonte>();
  const rubriche = new Set(fonti.filter((f) => f.zip && f.nome.includes('/Takeout/') && estensione(f.nome) === 'vcf').map((f) => cartella(f.nome)));
  const contatti: Contatto[] = [];

  const uno = async (f: Fonte): Promise<void> => {
    const nome = base(f.nome);
    const escludi = (motivo: Motivo) => { esclusi.push({ nome, motivo }); };
    if (f.peso > MAX_VOCE) return escludi('peso');
    const tipo = tipoDi(nome, f.zip ? '' : (await f.file()).type);
    if (tipo === TIPI.json) {
      let o: Record<string, unknown>;
      try { o = JSON.parse(await (await f.file()).text()); } catch { return escludi('illeggibile'); }
      if (o && typeof o === 'object' && eTasks(o)) { for (const b of daTasks(o)) aggiungi(b, nome); return; }
      if (!o || typeof o !== 'object' || !eKeep(o)) return escludi('formato');
      const foto: Allegato[] = [];
      for (const a of righe(o.attachments)) {
        const percorso = cartella(f.nome) + testoDi(a.filePath);
        const trovata = perPercorso.get(percorso) ?? perNome.get(senzaEstensione(percorso)) ?? altrove.get(senzaEstensione(percorso.slice(f.zip?.length ?? 0)));
        if (!trovata) { esclusi.push({ nome: base(percorso) || nome, motivo: 'manca' }); continue; }
        // A voice memo is listed on its own, as a format Yuvomi does not take.
        if (!eFoto(trovata.nome)) continue;
        usate.add(trovata);
        foto.push({ nome: base(trovata.nome), peso: trovata.peso, file: trovata.file });
      }
      return aggiungi(daKeep(o, foto), testoDi(o.title) || nome);
    }
    if (usate.has(f)) return;
    if (tipo === TIPI.pdf) return f.peso > maxPeso ? escludi('peso') : aggiungi(bozza('documenti', nome, { file: { ...f, nome } }), nome);
    if (eFoto(nome, tipo)) {
      // The portraits Google Contacts puts beside its address book are not photos to keep.
      if (rubriche.has(cartella(f.nome))) return;
      return aggiungi(bozza('documenti', nome, { file: { ...f, nome } }), nome);
    }
    if (tipo === TIPI.ics) {
      if (f.peso > maxPeso) return escludi('peso');
      const ics = await (await f.file()).text();
      const n = ics.match(/^BEGIN:VEVENT\s*$/gim)?.length ?? 0;
      return n ? aggiungi(bozza('calendario', nome, { ics, n }), nome) : escludi('vuoto');
    }
    if (tipo === TIPI.vcf) {
      // Takeout writes one address book for each group, with the same people in it.
      const nuovi: Contatto[] = [];
      const letti = parseVCards(await (await f.file()).text()).map((c) => ({ ...c, name: c.name || c.phone || c.email })).filter((c) => c.name);
      for (const c of letti) {
        if (contatti.some((x) => stessoContatto(x, c))) continue;
        contatti.push(c); nuovi.push(c);
      }
      if (nuovi.length) return aggiungi(bozza('contatti', nome, { contatti: nuovi, n: nuovi.length }), nome);
      if (!letti.length) escludi('vuoto');
      return;
    }
    escludi('formato');
  };

  // The notes first: they say which photos are theirs.
  const json = (f: Fonte) => tipoDi(f.nome) === TIPI.json;
  for (const f of [...fonti.filter(json), ...fonti.filter((x) => !json(x))]) {
    try { await uno(f); } catch { esclusi.push({ nome: base(f.nome), motivo: 'illeggibile' }); }
  }
  return { elementi, esclusi };
}

/** The entries that go to a shopping list: what is still to buy. */
export function articoli(e: Elemento): string[] {
  if (e.lista.length) return e.lista.filter((r) => !r.fatto).map((r) => r.testo);
  const daTesto = e.testo.split('\n').map((r) => r.replace(/^\s*[-*+•]\s+/, '').trim()).filter(Boolean);
  return daTesto.length ? daTesto : [e.titolo].filter(Boolean);
}

/** The text of a note or of a task, without the photos. */
export const corpo = (e: Elemento): string => [e.testo, e.lista.map((r) => `- [${r.fatto ? 'x' : ' '}] ${r.testo}`).join('\n')].filter((x) => x.trim()).join('\n\n');

/** Cuts a text at a line, or at a space, into pieces that fit; the last one leaves room for `coda`. */
export function dividi(testo: string, coda = 0, max = MAX_TESTO): string[] {
  const out: string[] = [];
  let resto = testo;
  while (resto.length > max) {
    const riga = resto.lastIndexOf('\n', max);
    const spazio = resto.lastIndexOf(' ', max);
    // A cut in the first half would leave a stump: better in the middle of a line, or of a word.
    let taglio = riga > max / 2 ? riga : spazio > max / 2 ? spazio : max;
    // Never between the two halves of an emoji.
    if (taglio === max && /[\uD800-\uDBFF]/.test(resto[taglio - 1])) taglio -= 1;
    out.push(resto.slice(0, taglio).trimEnd());
    resto = resto.slice(taglio).replace(/^[ \n]/, '');
  }
  if (!coda || resto.length + coda <= max) out.push(resto);
  else out.push(resto, '');
  return out;
}

/** What Yuvomi already has, for the comparison. */
export interface Esistenti {
  note?: { title?: string | null; content?: string | null }[];
  attivita?: { title: string; description?: string | null }[];
  /** The lists with the same name as one of ours, with their entries. */
  spesa?: { name: string; items: string[] }[];
  documenti?: { original_name?: string | null; file_size?: number | null }[];
  contatti?: Recapiti[];
}

const piatto = (x: unknown) => String(x ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * Marks and deselects what is there already. `testoNota` is the text the note gets when it is saved,
 * `senzaFoto` takes the links to the photos off a stored one.
 */
export function segnaPresenti(elementi: Elemento[], ci: Esistenti, testoNota: (e: Elemento) => { titolo: string; testo: string }, senzaFoto: (testo: string) => string): void {
  const note = new Set((ci.note ?? []).map((n) => `${piatto(n.title)}\n${piatto(senzaFoto(n.content ?? ''))}`));
  const attivita = new Set((ci.attivita ?? []).map((a) => `${piatto(a.title)}\n${piatto(a.description)}`));
  const documenti = new Set((ci.documenti ?? []).map((d) => `${piatto(senzaEstensione(d.original_name ?? ''))}\n${d.file_size}`));
  for (const e of elementi) {
    if (e.contatti) {
      const nuovi = e.contatti.filter((c) => !(ci.contatti ?? []).some((x) => stessoContatto(x, c)));
      e.noti = e.contatti.length - nuovi.length;
      e.presente = !nuovi.length;
      if (nuovi.length) { e.contatti = nuovi; e.n = nuovi.length; }
    } else if (MOBILI.includes(e.dove)) {
      // Wherever it was sent the last time: a list moved to the shopping is not a new note.
      const { titolo, testo } = testoNota(e);
      const compra = articoli(e).map((a) => piatto(a.slice(0, MAX_TITOLO)));
      // Photos without a word have nothing to compare.
      e.presente = (!!(titolo || testo) && note.has(`${piatto(titolo)}\n${piatto(testo)}`))
        || attivita.has(`${piatto(e.titolo)}\n${piatto(corpo(e))}`)
        || ((e.dove === 'spesa' || compra.length > 0) && (ci.spesa ?? []).some((l) => {
          const dentro = new Set(l.items.map(piatto));
          return piatto(l.name) === piatto(e.titolo) && compra.every((a) => dentro.has(a));
        }));
    } else if (e.file) {
      e.presente = documenti.has(`${piatto(senzaEstensione(e.file.nome))}\n${e.ridotta ?? e.file.peso}`);
    }
    if (e.presente) e.scelto = false;
  }
}
