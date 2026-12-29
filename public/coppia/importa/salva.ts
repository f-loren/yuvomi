/**
 * Module: saving an import, and taking it back (coppia)
 * Purpose: One item at a time, every request with a key of its own (../finanze/tentativo.ts): a retry
 *          goes on where the item stopped and stores nothing twice. What was created is written down
 *          on this device at once, so that the last import can be undone.
 * Dependencies: /api.js, ./trova.ts, ./foto.ts, ../finanze/scontrini.ts (photos made smaller).
 */
import { api } from '/api.js';
import { categoryNameKey } from '/shared/note-category-name.ts';
import { dateText } from '/utils/date-format.ts';
import { maxUploadBytes } from '/utils/upload-limit.ts';
import { contenutoDi, nomeFile, peso } from '../finanze/scontrini.ts';
import { tentativo } from '../finanze/tentativo.ts';
import { dire } from '../parole.ts';
import { collegamento } from './foto.ts';
import { articoli, corpo, dividi, MAX_TESTO } from './trova.ts';
import type { Allegato, Dove, Elemento, Escluso } from './trova.ts';

/** One thing of the import: its address, and how it was when it was created. */
interface Creato { p: string; v?: string }
export interface Registro {
  utente: number;
  quando: string;
  creati: Creato[];
  conti: Partial<Record<Dove, number>>;
  /** Photos of notes, among the documents but not in their count. */
  foto: number;
  /** Events the server had already. */
  noti: number;
  /** Folder or categories made on the way: they stay. */
  resta: boolean;
}

const CHIAVE = 'yuvomi-coppia-importazione';

export function leggiRegistro(utente: number): Registro | null {
  try {
    const r = JSON.parse(localStorage.getItem(CHIAVE) ?? 'null') as Registro | null;
    return r?.utente === utente && Array.isArray(r.creati) ? r : null;
  } catch { return null; }
}

/** Where the device does not keep it (private window, full storage) it can be undone only until a reload. */
function scriviRegistro(r: Registro | null): void {
  try {
    if (r) localStorage.setItem(CHIAVE, JSON.stringify(r)); else localStorage.removeItem(CHIAVE);
  } catch { /* The page keeps it until it is reloaded. */ }
}

/** The longest line a link to a photo can take, so that the list and the saving cut a note alike. */
const codaDi = (n: number) => (n ? 1 + n * (collegamento(99, 9_999_999_999).length + 1) : 0);

function testoConScadenza(e: Elemento): string {
  // A task moved to the notes keeps its day in words.
  return [corpo(e), e.dove !== 'attivita' && e.scadenza ? dire('impScadenza', { data: dateText(e.scadenza, { year: true }) }) : ''].filter(Boolean).join('\n\n');
}

/** The notes an item becomes: one, or as many as its text needs. */
export function noteDi(e: Elemento): { titolo: string; testo: string }[] {
  // Yuvomi has no note without a text: a title alone is the text.
  const testo = testoConScadenza(e) || (e.foto.length ? '' : e.titolo);
  const parti = dividi(testo, codaDi(e.foto.length));
  if (parti.length === 1) return [{ titolo: testo === e.titolo ? '' : e.titolo, testo }];
  return parti.map((parte, i) => ({ titolo: `${(e.titolo || dire('impNota')).slice(0, 180)} (${i + 1}/${parti.length})`, testo: parte }));
}

/** A task takes 5000 characters and cannot be divided. */
export const staInAttivita = (e: Elemento): boolean => corpo(e).length + codaDi(e.foto.length) <= MAX_TESTO;

type Errore = { status?: number; retryAfter?: string | null };
const attesa = (ms: number) => new Promise((fatto) => { setTimeout(fatto, ms); });

/** Thrown between two requests when the person stops the import. */
export class Interrotta extends Error {}

/** Repeats what the server puts off (300 requests a minute), until `ferma` says to stop. */
async function conPazienza<T>(prova: () => Promise<T>, ferma: () => boolean): Promise<T> {
  for (let volte = 0; ; volte += 1) {
    if (ferma()) throw new Interrotta();
    try { return await prova(); } catch (errore) {
      if ((errore as Errore).status !== 429 || volte >= 5) throw errore;
      const fino = Date.now() + Math.min(60, Number((errore as Errore).retryAfter) || 10) * 1000;
      while (Date.now() < fino && !ferma()) await attesa(250);
    }
  }
}

type Passo = { una: ReturnType<typeof tentativo<Record<string, any>>>; dato?: Record<string, any> };

export interface Sessione {
  registro: Registro;
  /** Photos left out of a note that was saved without them, and other partial results. */
  avvisi: Escluso[];
  salva: (e: Elemento, ferma: () => boolean) => Promise<void>;
}

/** `prepara` is the browser's part (a canvas): the tests bring their own. */
export function sessione(utente: number, prepara: (file: File) => Promise<string> = contenutoDi): Sessione {
  const registro: Registro = { utente, quando: new Date().toISOString(), creati: [], conti: {}, foto: 0, noti: 0, resta: false };
  const avvisi: Escluso[] = [];
  const fatti = new Map<Elemento, Map<string, Passo>>();
  let categorie: { id: number; name: string }[] | null = null;

  const segna = (creato: Creato | null, e?: Elemento, n = 0) => {
    if (creato) registro.creati.push(creato);
    if (e) registro.conti[e.dove] = (registro.conti[e.dove] ?? 0) + n;
    scriviRegistro(registro);
  };

  /** One request of an item, sent once: the answer is kept for a retry of the whole item. */
  async function passo(e: Elemento, nome: string, percorso: string, dati: unknown, ferma: () => boolean, poi: (dato: Record<string, any>) => void): Promise<Record<string, any>> {
    const passi = fatti.get(e) ?? new Map<string, Passo>();
    fatti.set(e, passi);
    const p: Passo = passi.get(nome) ?? { una: tentativo((c, chiave) => api.post(percorso, c, { headers: { 'Idempotency-Key': chiave } })) };
    passi.set(nome, p);
    if (p.dato) return p.dato;
    p.dato = await conPazienza(async () => {
      const esito = await p.una.manda(dati);
      if (esito.stato === 'fatto') return esito.dato;
      throw 'errore' in esito ? esito.errore : new Error('busy');
    }, ferma);
    poi(p.dato!);
    return p.dato!;
  }

  /** Sends a file to Documents; null when the file itself is no good. */
  async function documento(e: Elemento, nome: string, a: Allegato, dati: Record<string, unknown>, ferma: () => boolean, conta: number): Promise<number | null> {
    const gia = fatti.get(e)?.get(nome)?.dato;
    if (gia) return gia.id;
    const contenuto = await a.file().then(prepara).catch(() => '');
    const quanto = contenuto ? peso(contenuto) : 0;
    if (quanto <= 0 || quanto > maxUploadBytes()) {
      avvisi.push({ nome: a.nome, motivo: quanto > 0 ? 'peso' : 'illeggibile' });
      return null;
    }
    const dato = await passo(e, nome, '/documents', {
      name: a.nome.slice(-200), original_name: nomeFile(a.nome, contenuto), description: '', category: 'other',
      visibility: e.solo ? 'private' : 'family', status: 'active', allowed_member_ids: [], content_data: contenuto, ...dati,
    }, ferma, (d) => {
      if (!conta) registro.foto += 1;
      segna({ p: `/documents/${d.id}`, v: d.updated_at }, conta ? e : undefined, conta);
    }).catch((errore: Errore) => {
      // The server refuses the file itself: a retry gets the same answer, and the note goes in without it.
      if (![400, 413, 415, 422].includes(errore.status ?? 0)) throw errore;
      avvisi.push({ nome: a.nome, motivo: 'rifiutato' });
      return null;
    });
    return dato?.id ?? null;
  }

  async function idCategorie(e: Elemento, ferma: () => boolean): Promise<number[]> {
    const ids: number[] = [];
    for (const nome of new Set(e.etichette.map((x) => x.slice(0, 80)))) {
      categorie ??= ((await api.get('/notes/categories')) as { data: { id: number; name: string }[] }).data;
      let c = categorie.find((x) => categoryNameKey(x.name) === categoryNameKey(nome));
      if (!c) {
        c = await passo(e, `categoria ${nome}`, '/notes/categories', { name: nome, scope: 'personal' }, ferma, () => { registro.resta = true; }) as { id: number; name: string };
        categorie.push(c);
      }
      ids.push(c.id);
    }
    return ids.slice(0, 50);
  }

  async function salva(e: Elemento, ferma: () => boolean): Promise<void> {
    if (e.file) {
      // Without an id the file itself is no good: it stands among `avvisi`, a retry would not help.
      await documento(e, 'file', e.file, {}, ferma, 1);
      return;
    }
    if (e.ics) {
      await passo(e, 'ics', '/calendar/import', { ics: e.ics }, ferma, (d) => { registro.noti += d.skipped ?? 0; segna(null, e, d.imported ?? 0); });
      return;
    }
    if (e.contatti) return contatti(e, ferma);

    const link: string[] = [];
    for (const [i, a] of e.foto.entries()) {
      const id = await documento(e, `foto ${i}`, a, { folder_name: dire('impNote') }, ferma, 0);
      registro.resta ||= id !== null;
      if (id) link.push(collegamento(link.length + 1, id));
    }
    const coda = (testo: string) => [testo, link.join('\n')].filter(Boolean).join('\n\n');

    if (e.dove === 'spesa') {
      const lista = await passo(e, 'lista', '/shopping', { name: e.titolo || dire('impLista') }, ferma, (d) => segna({ p: `/shopping/${d.id}` }, e, 1));
      for (const [i, a] of articoli(e).entries()) {
        await passo(e, `articolo ${i}`, `/shopping/${lista.id}/items`, { name: a.slice(0, 200), ...(a.length > 200 ? { notes: a.slice(0, MAX_TESTO) } : {}) }, ferma, () => {});
      }
      // The count of its changes, to know later whether somebody has used the list.
      const versioni = await api.get('/shopping/versions').catch(() => null) as { data: { list_id: number; version: number }[] } | null;
      const creato = registro.creati.find((c) => c.p === `/shopping/${lista.id}`);
      const v = versioni?.data.find((x) => x.list_id === lista.id)?.version;
      if (creato && v !== undefined) { creato.v = String(v); scriviRegistro(registro); }
      return;
    }
    if (e.dove === 'attivita') {
      // No points of the house rewards for what was done before.
      await passo(e, 'attivita', '/tasks', {
        title: e.titolo || corpo(e).split('\n')[0].slice(0, 200) || dire('impFoto', { n: '1' }), description: coda(corpo(e)) || null,
        visibility: e.solo ? 'private' : 'all', ...(e.scadenza ? { due_date: e.scadenza } : {}), ...(e.segno === 'completata' ? { status: 'done', points: 0 } : {}),
      }, ferma, (d) => segna({ p: `/tasks/${d.id}`, v: d.updated_at }, e, 1));
      return;
    }
    const category_ids = await idCategorie(e, ferma);
    const note = noteDi(e);
    for (const [i, nota] of note.entries()) {
      const testo = i === note.length - 1 ? coda(nota.testo) : nota.testo;
      await passo(e, `nota ${i}`, '/notes', {
        // Every photo refused, and nothing else in the note: the title stands for it.
        title: testo ? nota.titolo : '', content: testo || nota.titolo || dire('impNota'), category_ids, visibility: e.solo ? 'private' : 'all',
        ...(e.colore ? { color: e.colore } : {}), ...(e.fissata && !i ? { pinned: 1 } : {}),
      }, ferma, (d) => segna({ p: `/notes/${d.id}`, v: d.updated_at }, e, 1));
    }
  }

  async function contatti(e: Elemento, ferma: () => boolean): Promise<void> {
    // 200 in one request at most; a contact with a long note weighs up to 5 KB.
    const TANTI = 100;
    for (let da = 0; da < e.contatti!.length; da += TANTI) {
      const gruppo = e.contatti!.slice(da, da + TANTI);
      await passo(e, `contatti ${da}`, '/contacts/import', {
        contacts: gruppo.map(({ birthdayYearUnknown, ...c }) => ({ ...c, birthday_year_unknown: !!c.birthday && birthdayYearUnknown })),
      }, ferma, (d) => {
        const { created, failed } = d as { created: { id: number; updated_at?: string }[]; failed: { index: number }[] };
        registro.creati.push(...created.map((c) => ({ p: `/contacts/${c.id}`, v: c.updated_at })));
        segna(null, e, created.length);
        avvisi.push(...failed.map((f) => ({ nome: gruppo[f.index]?.name ?? e.titolo, motivo: 'rifiutato' as const })));
      });
    }
  }

  return { registro, avvisi, salva };
}

/** How many of the created things have changed since. Throws when the server does not answer. */
export async function modificati(r: Registro): Promise<number> {
  const di = (sezione: string) => r.creati.filter((c) => c.v && c.p.startsWith(`${sezione}/`));
  let n = 0;
  // What was archived meanwhile was changed too.
  const elenchi = { '/notes': ['/notes'], '/tasks': ['/tasks?archived=1&include_future=1'], '/documents': ['/documents', '/documents?status=archived'], '/contacts': ['/contacts'] };
  for (const [sezione, percorsi] of Object.entries(elenchi)) {
    if (!di(sezione).length) continue;
    const risposte = await Promise.all(percorsi.map((p) => api.get(p) as Promise<{ data: { id: number; updated_at?: string }[] }>));
    const ora = new Map(risposte.flatMap((r) => r.data).map((x) => [`${sezione}/${x.id}`, x.updated_at]));
    n += di(sezione).filter((c) => ora.has(c.p) && ora.get(c.p) !== c.v).length;
  }
  if (di('/shopping').length) {
    const { data } = await api.get('/shopping/versions') as { data: { list_id: number; version: number }[] };
    const ora = new Map(data.map((x) => [`/shopping/${x.list_id}`, String(x.version)]));
    n += di('/shopping').filter((c) => ora.has(c.p) && ora.get(c.p) !== c.v).length;
  }
  return n;
}

/** Deletes what the import created, the last first. What does not go stays written down; returns how many. */
export async function annulla(r: Registro): Promise<number> {
  for (const c of [...r.creati].reverse()) {
    try {
      await conPazienza(() => api.delete(c.p), () => false);
    } catch (errore) {
      const { status } = errore as Errore;
      // No connection: the rest would only wait for the same answer.
      if (!status) break;
      if (status !== 404) continue;
    }
    r.creati = r.creati.filter((x) => x !== c);
    scriviRegistro(r);
  }
  if (!r.creati.length) scriviRegistro(null);
  return r.creati.length;
}
