/**
 * Module: the sums of Finanze (coppia)
 * Purpose: Pure rules over the answers of /split-expenses: whose debt, who carries what, the bar of
 *          the balance, the body of an expense. No sum is made here that the server did not send,
 *          except the comparison in minor units.
 * Dependencies: /utils/split-conversion.ts (what a PUT has to send back).
 */
import { keptConversion } from '/utils/split-conversion.ts';

type Metodo = 'equal' | 'percentage' | 'exact' | 'shares';
export interface Gruppo { id: number; name: string; default_currency: string; member_role?: string | null; default_split_method?: Metodo | null; default_split_config?: string | Quota[] | null }
export interface Membro { user_id: number; display_name: string }
export interface Quota { user_id: number; percentage?: string | number; amount?: string; amount_minor?: number; shares?: number }
export interface Spesa {
  id: number; title: string; description?: string | null; amount: string; currency: string; expense_date: string; created_at: string; created_by?: number;
  payer_id: number; payer_name?: string | null; split_method: Metodo; splits: Quota[]; budget_category?: string | null; attachments?: Allegato[] | null;
  converted_amount?: string | null; converted_currency?: string | null; exchange_snapshot?: unknown;
}
export interface Allegato { document_id: number; name?: string | null; original_name?: string | null; mime_type?: string | null }
export const FREQUENZE = ['weekly', 'monthly', 'yearly'] as const;
export type Frequenza = typeof FREQUENZE[number];
/** A series of the server: unlike an expense it keeps the split as it was typed. */
export interface Fissa {
  id: number; title: string; description?: string | null; amount: string; currency: string; payer_id: number; payer_name?: string | null;
  split_method: Metodo; participants: number[]; splits: Quota[]; budget_category?: string | null; frequency: Frequenza; next_run_date: string;
  paused_at?: string | null; blocked_reason?: string | null; failed_at?: string | null; can_edit?: boolean; missed_count?: number; resume_date?: string | null;
}
export interface Rimborso { id: number; payer_id: number; payer_name: string; payee_id: number; payee_name: string; amount: string; currency: string; reversed_at: string | null; can_reverse: boolean; quando: string; budget_income?: { can_remove?: boolean }; budget_income_recorded?: boolean }
export interface Debito { from_user_id: number; from_name: string; to_user_id: number; to_name: string; amount: string; amount_minor: number; currency: string }
export interface Saldi {
  balances: { user_id: number; currency: string; net_minor: number; net?: string }[];
  simplified_debts: Debito[];
  member_totals?: { user_id: number; currency: string; paid_minor: number; share_minor: number; paid?: string }[];
}

/**
 * How many minor units make one unit, read off the server's own text ("12.30" is hundredths): its
 * table and that of the browser differ (HUF, IDR), so a list of ours could only drift.
 */
export function parti(saldi: Saldi, valuta: string): number {
  const testo = saldi.balances.find((r) => r.currency === valuta)?.net ?? saldi.member_totals?.find((r) => r.currency === valuta)?.paid ?? '0.00';
  return 10 ** (testo.split('.')[1]?.length ?? 0);
}

/** One person, one colour, the same on both phones: the lower account id is the first. */
export function tinta(membri: Membro[], id: number): 'a' | 'b' | 'c' {
  const posto = membri.map((m) => m.user_id).sort((x, y) => x - y).indexOf(id);
  return posto === 0 ? 'a' : posto === 1 ? 'b' : 'c';
}

/** The debts I am part of come first, then those between others. */
export const debitiMiei = (saldi: Saldi, io: number): Debito[] => {
  const mio = (d: Debito) => (d.from_user_id === io || d.to_user_id === io ? 0 : 1);
  return [...saldi.simplified_debts].sort((x, y) => mio(x) - mio(y));
};

export interface Riga { user_id: number; pagato: number; quota: number; rimborsi: number; netto: number }

/** Per person, in minor units: paid - share + reimbursements = net. */
export function righeSaldo(saldi: Saldi, membri: Membro[], valuta: string): Riga[] {
  return membri.map(({ user_id }) => {
    const tot = saldi.member_totals?.find((r) => r.user_id === user_id && r.currency === valuta);
    const netto = saldi.balances.find((r) => r.user_id === user_id && r.currency === valuta)?.net_minor ?? 0;
    const pagato = tot?.paid_minor ?? 0;
    const quota = tot?.share_minor ?? 0;
    return { user_id, pagato, quota, rimborsi: netto - (pagato - quota), netto };
  });
}

/** The two-colour bar: what each has put in, the mark at the fair share. Only for two people. */
export function bilancia(righe: Riga[]): { versato: [number, number]; quota: number } | null {
  // A former member with an open balance: the two do not cancel out, and no mark would be fair.
  if (righe.length !== 2 || righe[0].netto + righe[1].netto !== 0) return null;
  const versato = righe.map((r) => r.netto + r.quota) as [number, number];
  const totale = versato[0] + versato[1];
  if (totale <= 0 || versato.some((v) => v < 0)) return null;
  // Under two hundredths the difference is narrower than the mark: the figures say it better.
  if (Math.abs(righe[0].netto) / totale < 0.02) return null;
  return { versato: [versato[0] / totale, versato[1] / totale], quota: righe[0].quota / totale };
}

/** How a split is named; `chi` is the one person who carries it all. */
export function divisione(spesa: Spesa): { modo: 'meta' | 'parti' | 'carico' | 'percento' | 'importi' | 'perQuote'; chi?: number } {
  if (spesa.splits.length === 1) return { modo: 'carico', chi: spesa.splits[0].user_id };
  if (spesa.split_method === 'percentage') return { modo: 'percento' };
  if (spesa.split_method === 'exact') return { modo: 'importi' };
  if (spesa.split_method === 'shares') return { modo: 'perQuote' };
  return { modo: spesa.splits.length === 2 ? 'meta' : 'parti' };
}

/** `parti` all in equal parts, `predefinita` the group's own, `attuale` as stored, `u<id>` one person. */
export type Scelta = 'parti' | 'predefinita' | 'attuale' | `u${number}`;

const aQuote = (gruppo: Gruppo) => gruppo.default_split_method === 'percentage' || gruppo.default_split_method === 'shares';

/** The group's own split, only while it fits: every member of now, nobody else, 100 percent. */
export function quotePredefinite(gruppo: Gruppo, membri: Membro[]): Quota[] {
  if (!aQuote(gruppo)) return [];
  try {
    const lette = typeof gruppo.default_split_config === 'string' ? JSON.parse(gruppo.default_split_config) : gruppo.default_split_config;
    if (!Array.isArray(lette) || lette.length !== membri.length || !membri.every((m) => lette.some((q) => Number(q.user_id) === m.user_id))) return [];
    const giuste = gruppo.default_split_method === 'shares'
      ? lette.every((q) => Number.isInteger(Number(q.shares)) && Number(q.shares) > 0)
      : lette.reduce((somma, q) => somma + Math.round(Number(q.percentage) * 100), 0) === 10000;
    return giuste ? lette : [];
  } catch { return []; }
}

/** The group has a split of its own that no longer fits its members. */
export const predefinitaSuperata = (gruppo: Gruppo, membri: Membro[]): boolean => aQuote(gruppo) && !quotePredefinite(gruppo, membri).length;

export function sceltaDi(spesa: Spesa | null, gruppo: Gruppo, membri: Membro[]): Scelta {
  if (!spesa) return quotePredefinite(gruppo, membri).length ? 'predefinita' : 'parti';
  if (spesa.splits.length === 1 && membri.some((m) => m.user_id === spesa.splits[0].user_id)) return `u${spesa.splits[0].user_id}`;
  const tutti = membri.length === spesa.splits.length && membri.every((m) => spesa.splits.some((q) => q.user_id === m.user_id));
  return spesa.split_method === 'equal' && tutti ? 'parti' : 'attuale';
}

/** The wholes to try, the roundest first: a tenth, a hundredth, ... or the fewest shares. */
const INTERI: Record<Metodo, (persone: number) => number[]> = {
  equal: (persone) => [persone], exact: () => [], percentage: () => [2, 4, 10, 20, 100, 1000, 10000],
  shares: (persone) => Array.from({ length: 1000 - persone + 1 }, (_, i) => persone + i),
};

/**
 * The server keeps the cents of a split, not what was typed. This finds the roundest input that gives
 * the same cents under its rule (server/services/split-expenses.js: cut to whole cents, the leftover
 * ones to the first participants), with the participants in the order that gives them to the same people.
 */
function pesiAttuali(spesa: Spesa): { user_id: number; peso: number; intero: number }[] | null {
  const minori = spesa.splits.map((q) => Number(q.amount_minor ?? 0));
  const totale = minori.reduce((a, b) => a + b, 0);
  if (totale <= 0) return null;
  for (const intero of INTERI[spesa.split_method](minori.length)) {
    const pesi = minori.map((m) => (spesa.split_method === 'equal' ? 1 : Math.floor((m * intero) / totale)));
    const resti = minori.map((m, i) => ({ i, resto: (m * intero) / totale - pesi[i] })).sort((x, y) => y.resto - x.resto);
    for (let manca = intero - pesi.reduce((a, b) => a + b, 0), n = 0; manca > 0; manca -= 1, n += 1) pesi[resti[n].i] += 1;
    const avanzo = minori.map((m, i) => m - Math.floor((totale * pesi[i]) / intero));
    if (avanzo.some((c) => c !== 0 && c !== 1) || (spesa.split_method === 'shares' && pesi.includes(0))) continue;
    return spesa.splits.map((q, i) => ({ user_id: q.user_id, peso: pesi[i], intero, avanzo: avanzo[i] }))
      .sort((x, y) => y.avanzo - x.avanzo).map(({ user_id, peso }) => ({ user_id, peso, intero }));
  }
  return null;
}

/** "60% / 40%" or "2 : 1", in the order of the stored rows; empty when the method has no figures. */
export function valoriAttuali(spesa: Spesa, numero: (n: number) => string): string {
  const pesi = spesa.split_method === 'percentage' || spesa.split_method === 'shares' ? pesiAttuali(spesa) : null;
  const di = (q: Quota) => pesi!.find((p) => p.user_id === q.user_id)!;
  if (!pesi) return '';
  return spesa.split_method === 'shares' ? spesa.splits.map((q) => di(q).peso).join(' : ')
    : spesa.splits.map((q) => `${numero((di(q).peso * 100) / di(q).intero)}%`).join(' / ');
}

export interface Campi { titolo: string; importo: string; valuta: string; pagatore: number; data: string; categoria: string; nota: string; scelta: Scelta }

/** The body of POST and PUT; null when the stored split cannot follow a new amount and has to be chosen again. */
export function corpoSpesa(campi: Campi, gruppo: Gruppo, membri: Membro[], spesa: Spesa | null): Record<string, unknown> | null {
  const { scelta } = campi;
  let split_method: Metodo = 'equal';
  let participants = membri.map((m) => m.user_id);
  let splits: Quota[] = [];
  if (scelta === 'predefinita') {
    split_method = gruppo.default_split_method!;
    splits = quotePredefinite(gruppo, membri).map((q) => (split_method === 'shares'
      ? { user_id: Number(q.user_id), shares: Number(q.shares) } : { user_id: Number(q.user_id), percentage: String(q.percentage) }));
    participants = splits.map((q) => q.user_id);
  } else if (spesa && scelta === sceltaDi(spesa, gruppo, membri) && !scelta.startsWith('u')) {
    // The split was not touched: with the same amount every cent stays where it is.
    const pesi = pesiAttuali(spesa);
    split_method = spesa.split_method;
    participants = (pesi ?? spesa.splits).map((q) => q.user_id);
    if (pesi && split_method === 'shares') splits = pesi.map((p) => ({ user_id: p.user_id, shares: p.peso }));
    else if (pesi && split_method === 'percentage') splits = pesi.map((p) => ({ user_id: p.user_id, percentage: ((p.peso * 100) / p.intero).toFixed(2) }));
    else if (!pesi) {
      if (Number(campi.importo) !== Number(spesa.amount) || campi.valuta !== spesa.currency) return null;
      split_method = 'exact';
      splits = spesa.splits.map((q) => ({ user_id: q.user_id, amount: q.amount }));
    }
  } else if (scelta.startsWith('u')) {
    participants = [Number(scelta.slice(1))];
  }
  const corpo = {
    title: campi.titolo, amount: campi.importo, currency: campi.valuta, payer_id: campi.pagatore, participants, splits, split_method,
    expense_date: campi.data, budget_category: campi.categoria || '', description: campi.nota,
  };
  return spesa ? { ...corpo, ...keptConversion(spesa, campi.importo, campi.valuta) } : corpo;
}

/** A series seen as an expense of its next date, for the choice of the split and the fields in common. */
export const comeSpesa = (f: Fissa): Spesa => ({ ...f, expense_date: f.next_run_date, created_at: '', splits: f.participants.map((user_id) => ({ user_id })) });

/**
 * The body of a series: whole when new, otherwise only what was changed. The server moves the date on
 * by itself, and an old one sent back would book the same day again. Null as in corpoSpesa().
 */
export function corpoFissa(campi: Campi, frequency: Frequenza, gruppo: Gruppo, membri: Membro[], fissa: Fissa | null): Record<string, unknown> | null {
  const stessa = fissa !== null && campi.scelta === sceltaDi(comeSpesa(fissa), gruppo, membri);
  const { expense_date, ...resto } = corpoSpesa({ ...campi, scelta: campi.scelta === 'attuale' ? 'parti' : campi.scelta }, gruppo, membri, null)!;
  const corpo: Record<string, unknown> = { ...resto, frequency, next_run_date: expense_date };
  if (!fissa) return corpo;
  const somma = Number(campi.importo) !== Number(fissa.amount) || campi.valuta !== fissa.currency;
  if (stessa && fissa.split_method === 'exact' && somma) return null;
  const via = (chiavi: string[]) => chiavi.forEach((k) => delete corpo[k]);
  if (!somma) via(['amount', 'currency']);
  if (stessa) via(['split_method', 'participants', 'splits']);
  for (const k of ['title', 'payer_id', 'frequency', 'next_run_date', 'budget_category', 'description'] as const) if (corpo[k] === (fissa[k] ?? '')) delete corpo[k];
  return corpo;
}

export type Voce = { tipo: 'spesa'; giorno: string; quando: string; spesa: Spesa } | { tipo: 'rimborso'; giorno: string; quando: string; rimborso: Rimborso };

/**
 * One list, newest first. While older expenses are not loaded, reimbursements older than the last
 * loaded one wait: they would stand at the end, before expenses that belong above them.
 */
export function cronologia(spese: Spesa[], rimborsi: Rimborso[], altre: boolean, giornoDi: (istante: string) => string): Voce[] {
  const fondo = altre ? spese[spese.length - 1]?.expense_date ?? '' : '';
  const voci: Voce[] = [
    ...spese.map((spesa): Voce => ({ tipo: 'spesa', giorno: spesa.expense_date, quando: spesa.created_at, spesa })),
    ...rimborsi.map((rimborso): Voce => ({ tipo: 'rimborso', giorno: giornoDi(rimborso.quando), quando: rimborso.quando, rimborso })).filter((v) => v.giorno >= fondo),
  ];
  return voci.sort((x, y) => (y.giorno === x.giorno ? y.quando.localeCompare(x.quando) : y.giorno.localeCompare(x.giorno)));
}
