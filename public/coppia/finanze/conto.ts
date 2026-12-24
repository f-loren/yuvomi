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
  payer_id: number; payer_name?: string | null; split_method: Metodo; splits: Quota[]; budget_category?: string | null; attachments?: { id: number }[] | null;
  converted_amount?: string | null; converted_currency?: string | null; exchange_snapshot?: unknown;
}
export interface Rimborso { id: number; payer_id: number; payer_name: string; payee_id: number; payee_name: string; amount: string; currency: string; reversed_at: string | null; can_reverse: boolean; quando: string }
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
  if (righe.length !== 2) return null;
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

export function quotePredefinite(gruppo: Gruppo): Quota[] {
  if (gruppo.default_split_method !== 'percentage' && gruppo.default_split_method !== 'shares') return [];
  try {
    const lette = typeof gruppo.default_split_config === 'string' ? JSON.parse(gruppo.default_split_config) : gruppo.default_split_config;
    return Array.isArray(lette) ? lette : [];
  } catch { return []; }
}

export function sceltaDi(spesa: Spesa | null, gruppo: Gruppo, membri: Membro[]): Scelta {
  if (!spesa) return quotePredefinite(gruppo).length ? 'predefinita' : 'parti';
  if (spesa.splits.length === 1) return `u${spesa.splits[0].user_id}`;
  const tutti = membri.length === spesa.splits.length && membri.every((m) => spesa.splits.some((q) => q.user_id === m.user_id));
  return spesa.split_method === 'equal' && tutti ? 'parti' : 'attuale';
}

const mcd = (a: number, b: number): number => (b ? mcd(b, a % b) : a);

/** The stored shares as the input their method takes: the server keeps amounts only. */
function quoteAttuali(spesa: Spesa): Quota[] {
  const minori = spesa.splits.map((q) => Math.abs(Number(q.amount_minor ?? 0)));
  if (spesa.split_method === 'exact') return spesa.splits.map((q) => ({ user_id: q.user_id, amount: q.amount }));
  if (spesa.split_method === 'shares') {
    const d = minori.reduce(mcd, 0) || 1;
    return spesa.splits.map((q, i) => ({ user_id: q.user_id, shares: Math.max(1, Math.round(minori[i] / d)) }));
  }
  if (spesa.split_method !== 'percentage') return [];
  const totale = minori.reduce((a, b) => a + b, 0) || 1;
  let resto = 10000;
  return spesa.splits.map((q, i) => {
    const centesimi = i === spesa.splits.length - 1 ? resto : Math.round((minori[i] / totale) * 10000);
    resto -= centesimi;
    return { user_id: q.user_id, percentage: (centesimi / 100).toFixed(2) };
  });
}

export interface Campi { titolo: string; importo: string; valuta: string; pagatore: number; data: string; categoria: string; nota: string; scelta: Scelta }

/** The body of POST and PUT; null when exact amounts no longer add up and the split has to be chosen again. */
export function corpoSpesa(campi: Campi, gruppo: Gruppo, membri: Membro[], spesa: Spesa | null): Record<string, unknown> | null {
  const { scelta } = campi;
  let split_method: Metodo = 'equal';
  let participants = membri.map((m) => m.user_id);
  let splits: Quota[] = [];
  if (scelta === 'predefinita') {
    split_method = gruppo.default_split_method!;
    splits = quotePredefinite(gruppo).map((q) => (split_method === 'shares'
      ? { user_id: Number(q.user_id), shares: Number(q.shares) } : { user_id: Number(q.user_id), percentage: String(q.percentage) }));
    participants = splits.map((q) => q.user_id);
  } else if (scelta === 'attuale' && spesa) {
    split_method = spesa.split_method;
    const cambiato = Number(campi.importo) !== Number(spesa.amount) || campi.valuta !== spesa.currency;
    if (split_method === 'exact' && cambiato) return null;
    splits = quoteAttuali(spesa);
    participants = spesa.splits.map((q) => q.user_id);
  } else if (scelta.startsWith('u')) {
    participants = [Number(scelta.slice(1))];
  }
  const corpo = {
    title: campi.titolo, amount: campi.importo, currency: campi.valuta, payer_id: campi.pagatore, participants, splits, split_method,
    expense_date: campi.data, budget_category: campi.categoria || '', description: campi.nota,
  };
  return spesa ? { ...corpo, ...keptConversion(spesa, campi.importo, campi.valuta) } : corpo;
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
