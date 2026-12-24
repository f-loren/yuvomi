/**
 * Module: what Finanze reads (coppia)
 * Purpose: One group with its balance, expenses and reimbursements, over the author's API.
 * Dependencies: /api.js, ./conto.ts.
 */
import { api } from '/api.js';
import { zonedDateKey } from '/shared/timezone.ts';
import type { Fissa, Gruppo, Membro, Rimborso, Saldi, Spesa } from './conto.ts';

export interface Dati {
  gruppi: Gruppo[];
  gruppo: Gruppo;
  membri: Membro[];
  saldi: Saldi;
  spese: Spesa[];
  rimborsi: Rimborso[];
  /** Null when only this list did not come: the balance shows all the same. */
  fisse: Fissa[] | null;
  altre: boolean;
  /** The balance came from the copy on the device, not from the server. */
  salvati: boolean;
}

export interface Opzioni { valute: string[]; categorie: { key: string; name?: string }[] }

const radice = '/split-expenses';
const base = (id: number) => `${radice}/groups/${id}`;

/** The household day of a server timestamp (UTC, "YYYY-MM-DD HH:MM:SS" or ISO). */
export const giornoDi = (istante: string): string => zonedDateKey(/[TZ]/.test(istante) ? istante : `${istante.replace(' ', 'T')}Z`);

export async function leggiGruppi(): Promise<Gruppo[]> {
  return (await api.get(`${radice}/groups?status=active`)).data ?? [];
}

/** Both are for the forms only: a failure must not keep the balance from showing. */
export async function leggiOpzioni(): Promise<Opzioni> {
  const [meta, budget] = await Promise.all([api.get(`${radice}/meta`).catch(() => null), api.get('/budget/meta').catch(() => null)]);
  return { valute: meta?.data?.currencies ?? [], categorie: budget?.data?.expenseCategories ?? [] };
}

export const leggiSaldi = async (gruppo: number): Promise<{ saldi: Saldi; salvati: boolean }> => {
  const { data, fromCache } = await api.getWithSource(`${base(gruppo)}/balances`);
  return { saldi: data.data, salvati: Boolean(fromCache) };
};

/** From the server only: a series of the past would be paused or resumed by mistake. */
export async function leggiFisse(gruppo: number): Promise<Fissa[]> {
  const { data, fromCache } = await api.getWithSource(`${base(gruppo)}/recurring`);
  if (fromCache) throw Object.assign(new Error('Only the copy on the device answered.'), { status: 0 });
  return data.data;
}

type Pagina = { data?: any[]; pagination?: { has_more?: boolean; next_cursor?: Record<string, unknown> | null } };

/** Page after page until `basta` holds or nothing is left. */
async function pagine(path: string, basta: (righe: any[]) => boolean): Promise<{ righe: any[]; altre: boolean }> {
  const righe: any[] = [];
  let cursore: Record<string, unknown> | null = null;
  do {
    const query = new URLSearchParams({ limit: '100' });
    for (const [nome, valore] of Object.entries(cursore ?? {})) query.set(nome, String(valore));
    const risposta: Pagina = await api.get(`${path}?${query}`);
    const visti = new Set(righe.map((r) => r.id));
    righe.push(...(risposta.data ?? []).filter((r) => !visti.has(r.id)));
    cursore = risposta.pagination?.has_more ? risposta.pagination.next_cursor ?? null : null;
  } while (cursore && !basta(righe));
  return { righe, altre: Boolean(cursore) };
}

export async function leggi(gruppi: Gruppo[], gruppo: Gruppo, quante = 1): Promise<Dati> {
  const [membri, { saldi, salvati }, spese, fisse] = await Promise.all([
    api.get(`${base(gruppo.id)}/members`).then((r: Pagina) => (r.data ?? []) as Membro[]),
    leggiSaldi(gruppo.id),
    pagine(`${base(gruppo.id)}/expenses`, (righe) => righe.length >= quante),
    leggiFisse(gruppo.id).catch(() => null),
  ]);
  const fondo = spese.altre ? spese.righe[spese.righe.length - 1].expense_date : '';
  // A reimbursement has no list of its own: the history carries it, with who may reverse it.
  const storia = await pagine(`${base(gruppo.id)}/activity`, (righe) => giornoDi(righe[righe.length - 1].created_at) < fondo);
  const rimborsi = storia.righe.filter((r) => r.type === 'payment_registered' && r.settlement)
    .map((r): Rimborso => ({ ...r.settlement, quando: r.created_at }));
  return { gruppi, gruppo, membri, saldi, spese: spese.righe, rimborsi, fisse, altre: spese.altre, salvati };
}

const conChiave = (chiave: string) => ({ headers: { 'Idempotency-Key': chiave } });
export const creaSpesa = (gruppo: number) => (corpo: unknown, chiave: string) => api.post(`${base(gruppo)}/expenses`, corpo, conChiave(chiave));
/** Same body, same result: a repeated PUT needs no key. */
export const cambiaSpesa = (id: number) => (corpo: unknown) => api.put(`${radice}/expenses/${id}`, corpo);
export const togliSpesa = (id: number) => api.delete(`${radice}/expenses/${id}`);
export const creaRimborso = (gruppo: number) => (corpo: unknown, chiave: string) => api.post(`${base(gruppo)}/settlements`, corpo, conChiave(chiave));
export const annullaRimborso = (gruppo: number, id: number) => api.post(`${base(gruppo)}/settlements/${id}/reverse`);
export const creaFissa = (gruppo: number) => (corpo: unknown, chiave: string) => api.post(`${base(gruppo)}/recurring`, corpo, conChiave(chiave));
/** Nothing changed, nothing sent. */
export const cambiaFissa = (fissa: Fissa) => async (corpo: unknown) => (Object.keys(corpo as object).length ? api.put(`${radice}/recurring/${fissa.id}`, corpo) : { data: fissa });
export const sospendi = (id: number) => (corpo: unknown, chiave: string) => api.post(`${radice}/recurring/${id}/pause`, corpo, conChiave(chiave));
export const togliFissa = (id: number) => api.delete(`${radice}/recurring/${id}`);
