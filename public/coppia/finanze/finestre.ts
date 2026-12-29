/**
 * Module: the dialogs of Finanze (coppia)
 * Purpose: Expense, reimbursement, balance details, one entry of the list. Every booking goes
 *          through ./tentativo.ts, so neither a second tap nor a lost answer books twice.
 * Dependencies: /components/modal/index.ts, /components/form-feedback.ts, /components/detail-view/index.ts , ./conto.ts, ./dati.ts, ./tentativo.ts.
 */
import { html, nothing } from 'lit-html';
import { getNumberFormat, t } from '/i18n.js';
import { attachmentLinksNode } from '/components/document-attach.ts';
import { closeDetailView, openDetailView } from '/components/detail-view/index.ts';
import { constraintErrors, reportFieldErrors } from '/components/form-feedback.ts';
import { closeModal, confirmModal, openModal } from '/components/modal/index.ts';
import { isNavModuleReadOnly } from '/permissions.ts';
import { todayKey } from '/shared/date.ts';
import { amountFieldError, amountFieldHtml, setAmountUnit } from '/utils/amount-field.ts';
import { budgetCategoryLabel } from '/utils/category-labels.ts';
import { dateText } from '/utils/date-format.ts';
import { advancedSectionMarkup } from '/utils/fold-markup.ts';
import { errorSentence } from '/utils/friendly-error.ts';
import { draw, elementsOf, fieldDefault, foreign } from '/utils/lit-draw.ts';
import type { Markup } from '/utils/lit-draw.ts';
import { amountToInput, formatMoney, toAmountDecimalString } from '/utils/money.ts';
import { withBusy } from '/utils/tactile.ts';
import { showToast } from '/utils/toast-show.ts';
import { dire } from '../parole.ts';
import { corpoSpesa, debitiMiei, divisione, parti, predefinitaSuperata, quotePredefinite, righeSaldo, sceltaDi, tinta, valoriAttuali } from './conto.ts';
import type { Campi, Debito, Membro, Rimborso, Scelta, Spesa } from './conto.ts';
import { annullaRimborso, cambiaSpesa, creaRimborso, creaSpesa, giornoDi, leggiSaldi, togliSpesa } from './dati.ts';
import type { Dati, Opzioni } from './dati.ts';
import { scontrini } from './scontrini.ts';
import { tentativo } from './tentativo.ts';

export interface Contesto { dati: Dati; opzioni: Opzioni; io: { id: number; role?: string }; ricarica: () => Promise<void> }

const nomeDi = (membri: Membro[], id: number, altrimenti = '') => membri.find((m) => m.user_id === id)?.display_name ?? altrimenti;

export function parolaDivisione(spesa: Spesa, membri: Membro[]): string {
  const { modo, chi } = divisione(spesa);
  return chi === undefined ? dire(modo) : dire('carico', { nome: nomeDi(membri, chi, (spesa.splits[0] as { display_name?: string }).display_name ?? '?') });
}

export const categoriaDi = (chiave: string, opzioni: Opzioni) => budgetCategoryLabel(chiave, opzioni.categorie.find((c) => c.key === chiave)?.name ?? chiave, t);

/** One choice among a few, every one visible. */
export const pillole = (nome: string, titolo: string, voci: [string, string][], scelta: string): Markup => html`<fieldset class="coppia-pillole">
  <legend class="form-label">${titolo}</legend>
  ${voci.map(([valore, testo]) => html`<label class="coppia-pillola"><input type="radio" name="${nome}" .value=${valore} ?checked=${valore === scelta}><span>${testo}</span></label>`)}
</fieldset>`;

interface Modulo {
  titolo: string;
  campi: Markup;
  conferma: string;
  modifica?: boolean;
  /** Wires the fields; `avvisa` writes the line above the buttons. */
  pronto?: (form: HTMLFormElement, avvisa: (testo: string) => void) => void;
  /** Checks the fields and builds the body; null when something was reported at a field. */
  corpo: (form: HTMLFormElement, avvisa: (testo: string) => void) => unknown | null | Promise<unknown | null>;
  invia: (corpo: unknown, chiave: string) => Promise<{ data?: unknown } | null>;
  /** The words for a refusal of the server that has some of ours. */
  rifiuto?: (errore: unknown) => string | null;
  fatto: string;
  ricarica: () => Promise<void>;
}

/** The frame of both booking dialogs: lock, uncertain answer, refusal, success. */
export function apriModulo({ titolo, campi, conferma, modifica = false, pronto, corpo, invia, rifiuto, fatto, ricarica }: Modulo): void {
  const una = tentativo(invia);
  const frase = (errore: unknown) => rifiuto?.(errore) ?? errorSentence(errore);
  let preparo = false;
  const finestra = openModal({
    title: titolo,
    initialFocus: modifica ? 'edit' : 'first-field',
    mount: (body: HTMLElement) => draw(body, html`<form class="coppia-modulo" novalidate>
      <fieldset class="coppia-modulo__campi">${campi}</fieldset>
      <p class="coppia-avviso" role="alert" hidden></p>
      <div class="modal-panel__footer modal-panel__footer--plain">
        <button class="btn btn--secondary" type="button" data-chiudi>${dire('chiudi')}</button>
        <button class="btn btn--primary" type="submit">${conferma}</button>
      </div>
    </form>`),
    // Closed while nobody knows whether the server booked: the list shows it.
    onClose: () => { if (una.inSospeso()) void ricarica(); },
    onSave(panel: HTMLElement) {
      const form = panel.querySelector<HTMLFormElement>('.coppia-modulo')!;
      const blocco = form.querySelector<HTMLFieldSetElement>('.coppia-modulo__campi')!;
      const riga = form.querySelector<HTMLElement>('.coppia-avviso')!;
      const bottone = panel.querySelector<HTMLButtonElement>('[type="submit"]')!;
      const avvisa = (testo: string) => { riga.textContent = testo; riga.hidden = !testo; };
      panel.querySelector('[data-chiudi]')!.addEventListener('click', () => closeModal());
      pronto?.(form, avvisa);
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (preparo) return;
        if (!una.inSospeso()) {
          avvisa('');
          if (reportFieldErrors(constraintErrors(form))) return;
        }
        preparo = true;
        try {
          const campoFuoco = await withBusy(bottone, async (): Promise<HTMLElement | null> => {
            try {
              let dati: unknown = null;
              if (!una.inSospeso()) {
                dati = await corpo(form, avvisa);
                // Closed while the fields were being prepared: nothing was asked for any more.
                if (dati === null || !form.isConnected) {
                  return form.isConnected && form.contains(document.activeElement) && document.activeElement !== bottone
                    ? document.activeElement as HTMLElement
                    : null;
                }
              }
              const esito = await una.manda(dati);
              if (esito.stato === 'fatto') {
                await finestra.close({ force: true });
                showToast(fatto, 'success');
                await ricarica();
              } else if (esito.stato !== 'occupato') {
                const incerto = esito.stato === 'incerto';
                if (!form.isConnected) {
                  // Closed while the answer was on its way: the form can no longer say it.
                  showToast(incerto ? dire('incertoChiuso') : frase(esito.errore), 'danger');
                  await ricarica();
                  return null;
                }
                blocco.disabled = incerto;
                bottone.textContent = incerto ? dire('riprova') : conferma;
                avvisa(incerto ? dire('incerto') : frase(esito.errore));
              }
            } catch (errore) {
              avvisa(errorSentence(errore));
            }
            return null;
          }, { loadingClass: 'btn--loading' });
          campoFuoco?.focus();
        } finally {
          preparo = false;
        }
      });
    },
  });
}

interface Voce { voce: Spesa | null; scelta: Scelta; valori: string; etichettaData: string; dopoData?: Markup; allegati?: Markup | typeof nothing }

/** The fields that an expense and a series have in common. */
export function campiVoce({ dati, opzioni, io }: Contesto, { voce, scelta, valori, etichettaData, dopoData, allegati }: Voce): Markup {
  const { gruppo, membri } = dati;
  const valuta = voce?.currency ?? gruppo.default_currency;
  const divisioni: [string, string][] = [
    ...(scelta === 'attuale' ? [['attuale', `${dire('attuale')}: ${parolaDivisione(voce!, membri)} ${valori}`.trim()] as [string, string]] : []),
    ...(quotePredefinite(gruppo, membri).length ? [['predefinita', dire('predefinita')] as [string, string]] : []),
    ['parti', dire(membri.length === 2 ? 'meta' : 'parti')],
    ...membri.map((m): [string, string] => [`u${m.user_id}`, dire('carico', { nome: m.display_name })]),
  ];
  // Someone who paid and has left the group stays the payer until another is chosen.
  const paganti: [string, string][] = membri.map((m) => [String(m.user_id), m.display_name]);
  if (voce && !membri.some((m) => m.user_id === voce.payer_id)) paganti.unshift([String(voce.payer_id), voce.payer_name ?? '?']);
  const categorie = opzioni.categorie.map((c) => c.key);
  if (voce?.budget_category && !categorie.includes(voce.budget_category)) categorie.unshift(voce.budget_category);
  const valute = [...new Set([valuta, gruppo.default_currency, ...opzioni.valute])];
  const unita = (e: Event) => { const s = e.target as HTMLSelectElement; setAmountUnit(s.form!.querySelector('#coppia-importo'), s.value); };
  return html`
      <div class="form-field"><label class="form-label" for="coppia-importo">${dire('importo')}</label>
        ${foreign(amountFieldHtml({ id: 'coppia-importo', name: 'amount', currency: valuta, value: voce?.amount ?? '' }))}</div>
      <label class="form-field"><span class="form-label">${dire('descrizione')}</span>
        <input class="form-input" name="title" required maxlength="200" autocomplete="off" ${fieldDefault(voce?.title ?? '')}></label>
      ${pillole('payer', dire('da'), paganti, String(voce?.payer_id ?? io.id))}
      ${pillole('split', dire('ripartizione'), divisioni, scelta)}
      ${!voce && predefinitaSuperata(gruppo, membri) ? html`<p class="form-hint">${dire('predefinitaNo')}</p>` : nothing}
      <label class="form-field"><span class="form-label">${etichettaData}</span>
        <yuvomi-datepicker name="date" type="date" value="${voce?.expense_date ?? todayKey()}"></yuvomi-datepicker></label>
      ${dopoData ?? nothing}
      ${allegati ?? nothing}
      ${advancedSectionMarkup(html`
        <label class="form-field"><span class="form-label">${dire('categoria')}</span><select class="form-input" name="category">
          <option value="">${dire('senzaCategoria')}</option>
          ${categorie.map((c) => html`<option value="${c}" ?selected=${c === voce?.budget_category}>${categoriaDi(c, opzioni)}</option>`)}</select></label>
        <label class="form-field"><span class="form-label">${dire('valuta')}</span><select class="form-input" name="currency" @change=${unita}>
          ${valute.map((v) => html`<option value="${v}" ?selected=${v === valuta}>${v}</option>`)}</select></label>
        <label class="form-field"><span class="form-label">${dire('nota')}</span>
          <textarea class="form-input" name="note" rows="3" maxlength="5000" .defaultValue=${voce?.description ?? ''}></textarea></label>
      `, { label: dire('altriDati'), open: Boolean(voce?.budget_category || voce?.description) })}`;
}

/** What campiVoce() asked for; null when the amount was reported at its field. */
export function leggiVoce(form: HTMLFormElement, voce: Spesa | null): Campi | null {
  const campi = Object.fromEntries(new FormData(form)) as Record<string, string>;
  const errore = amountFieldError(form.querySelector('#coppia-importo'), campi.currency, { required: true, original: voce?.amount ?? null, originalCurrency: voce?.currency ?? null });
  if (errore) { reportFieldErrors([errore]); return null; }
  return {
    titolo: campi.title.trim(), importo: toAmountDecimalString(campi.amount), valuta: campi.currency, pagatore: Number(campi.payer),
    data: campi.date, categoria: campi.category, nota: campi.note, scelta: campi.split as Scelta,
  };
}

export function apriSpesa(contesto: Contesto, spesa: Spesa | null = null): void {
  if (isNavModuleReadOnly('budget')) return;
  const { dati: { gruppo, membri }, ricarica } = contesto;
  const scelta = sceltaDi(spesa, gruppo, membri);
  const allegati = scontrini(spesa?.attachments);
  apriModulo({
    titolo: dire(spesa ? 'modificaSpesa' : 'nuovaSpesa'),
    conferma: dire('salva'),
    modifica: Boolean(spesa),
    fatto: dire(spesa ? 'modificaOk' : 'spesaOk'),
    ricarica,
    campi: campiVoce(contesto, {
      voce: spesa, scelta, etichettaData: dire('data'), allegati: allegati.campo,
      valori: scelta === 'attuale' ? valoriAttuali(spesa!, (n) => getNumberFormat({ maximumFractionDigits: 2 }).format(n)) : '',
    }),
    pronto: allegati.pronto,
    async corpo(form, avvisa) {
      const campi = leggiVoce(form, spesa);
      if (!campi) return null;
      const corpo = corpoSpesa(campi, gruppo, membri, spesa);
      if (!corpo) { avvisa(dire('esatti')); return null; }
      // The server takes no booking with someone who has left: say which choice is missing.
      const persone = [corpo.payer_id, ...corpo.participants as number[]];
      if (persone.some((id) => !membri.some((m) => m.user_id === id))) { avvisa(dire('exMembro')); return null; }
      // The fields are read: what is typed while the photo is on its way would be lost.
      const blocco = form.querySelector<HTMLElement>('.coppia-modulo__campi')!;
      const attivo = document.activeElement as HTMLElement | null;
      blocco.inert = true;
      try {
        const ids = await allegati.carica(campi.titolo, form);
        if (ids === null) return null;
        return ids ? { ...corpo, attachment_document_ids: ids } : corpo;
      } finally {
        blocco.inert = false;
        if (document.activeElement === document.body) attivo?.focus();
      }
    },
    invia: spesa ? cambiaSpesa(spesa.id) : creaSpesa(gruppo.id),
  });
}

const chiave = (d: Debito) => `${d.from_user_id}-${d.to_user_id}-${d.currency}`;

export function apriSalda({ dati, io, ricarica }: Contesto): void {
  let debiti = debitiMiei(dati.saldi, io.id);
  if (isNavModuleReadOnly('budget') || !debiti.length) return;
  const frase = (d: Debito) => `${dire('altri', { da: d.from_name, a: d.to_name })}: ${formatMoney(d.amount, d.currency)}`;
  const primo = debiti[0];
  apriModulo({
    titolo: dire('saldaT'),
    conferma: dire('saldaT'),
    fatto: dire('saldaOk'),
    ricarica,
    campi: html`
      ${debiti.length > 1
        ? html`<label class="form-field"><span class="form-label">${dire('saldo')}</span><select class="form-input" name="debt">${debiti.map((d) => html`<option value="${chiave(d)}">${frase(d)}</option>`)}</select></label>`
        : html`<p class="coppia-modulo__frase">${dire('altri', { da: primo.from_name, a: primo.to_name })}</p>`}
      <div class="form-field"><label class="form-label" for="coppia-importo">${dire('importo')}</label>
        ${foreign(amountFieldHtml({ id: 'coppia-importo', name: 'amount', currency: primo.currency, value: primo.amount }))}</div>
      <p class="form-hint">${dire('saldaS')}</p>`,
    pronto(form) {
      const scelte = form.querySelector<HTMLSelectElement>('[name="debt"]');
      scelte?.addEventListener('change', () => {
        const d = debiti.find((x) => chiave(x) === scelte.value);
        const campo = form.querySelector<HTMLInputElement>('#coppia-importo')!;
        if (!d) return;
        setAmountUnit(campo, d.currency);
        campo.value = amountToInput(d.amount, d.currency);
      });
    },
    async corpo(form, avvisa) {
      const campo = form.querySelector<HTMLInputElement>('#coppia-importo')!;
      const quale = form.querySelector<HTMLSelectElement>('[name="debt"]')?.value ?? chiave(primo);
      const visto = debiti.find((d) => chiave(d) === quale)!;
      const errore = amountFieldError(campo, visto.currency, { required: true, original: visto.amount, originalCurrency: visto.currency });
      if (errore) { reportFieldErrors([errore]); return null; }
      // The other phone may have booked meanwhile: what counts is the balance of the server, now.
      const { saldi, salvati } = await leggiSaldi(dati.gruppo.id);
      if (salvati) { avvisa(dire('connessione')); return null; }
      const ora = debitiMiei(saldi, io.id).find((d) => chiave(d) === quale);
      if (!ora) { avvisa(dire('giaPari')); return null; }
      if (ora.amount_minor !== visto.amount_minor) {
        debiti = debiti.map((d) => (d === visto ? ora : d));
        campo.value = amountToInput(ora.amount, ora.currency);
        avvisa(dire('cambiato', { importo: formatMoney(ora.amount, ora.currency) }));
        return null;
      }
      const importo = toAmountDecimalString(campo.value);
      if (Number(importo) > Number(ora.amount)) { avvisa(dire('oltre', { importo: formatMoney(ora.amount, ora.currency) })); return null; }
      return { payer_id: ora.from_user_id, payee_id: ora.to_user_id, amount: importo, currency: ora.currency };
    },
    invia: creaRimborso(dati.gruppo.id),
  });
}

/** Per person: paid, share, reimbursements, balance; the four figures add up. */
export function apriDettaglio({ dati }: Contesto): void {
  const valute = [...new Set([dati.gruppo.default_currency, ...dati.saldi.balances.map((b) => b.currency), ...(dati.saldi.member_totals ?? []).map((m) => m.currency)])];
  openModal({
    title: dire('dettaglioT'),
    size: 'sm',
    initialFocus: 'none',
    dirtyGuard: false,
    mount: (body: HTMLElement) => draw(body, html`${valute.map((valuta) => righeSaldo(dati.saldi, dati.membri, valuta)
      .filter((r) => r.pagato || r.quota || r.netto || r.rimborsi || valute.length === 1)
      .map((r) => {
        const euro = (minori: number) => formatMoney(minori / parti(dati.saldi, valuta), valuta);
        return html`<section class="coppia-dettaglio"><h3>${nomeDi(dati.membri, r.user_id)}${valute.length > 1 ? ` (${valuta})` : ''}</h3><dl>
          <div><dt>${dire('pagato')}</dt><dd>${euro(r.pagato)}</dd></div>
          <div><dt>${dire('quote')}</dt><dd>${euro(-r.quota)}</dd></div>
          <div><dt>${dire('rimborsi')}</dt><dd>${euro(r.rimborsi)}</dd></div>
          <div class="coppia-dettaglio__finale"><dt>${dire('finale')}</dt><dd>${euro(r.netto)}</dd></div></dl></section>`;
      }))}`),
  });
}

interface Rifiuto { status?: number; data?: { reason?: string } }

interface Conferma {
  domanda: string; detail: string; bottone: string;
  /** Only a deletion is final: a reversed reimbursement stays in the list and can be entered again. */
  danger: boolean;
  invia: () => Promise<unknown>; giaFatto: (errore: Rifiuto) => boolean; fatto: string; ricarica: () => Promise<void>;
}

/** Delete and reverse: asked once, sent once, and an answer that never came is not taken for a no. */
export async function conferma({ domanda, detail, bottone, danger, invia, giaFatto, fatto, ricarica }: Conferma): Promise<void> {
  let incerta = false;
  const ok = await confirmModal(domanda, {
    detail, confirmLabel: bottone, cancelLabel: dire('capito'), danger,
    onConfirm: async () => {
      try { await invia(); } catch (errore) { if (!giaFatto(errore as Rifiuto)) { incerta = true; throw errore; } }
    },
  });
  // Given up after a failure: only the list knows whether it went through.
  if (!ok) return incerta ? ricarica() : undefined;
  showToast(fatto, 'success');
  await ricarica();
}

/** The head of an entry: the figure first; its tint lights the sheet (nuova.css). */
export const scheda = (colore: string, importo: string, riga: string, resto: Markup = nothing) => elementsOf(html`<div class="coppia-scheda" data-tinta=${colore}>
  <p><strong class="cifra">${importo}</strong> <span>${riga}</span></p>${resto}</div>`)[0];

export function apriVoceSpesa(contesto: Contesto, spesa: Spesa): void {
  const { dati, opzioni, io, ricarica } = contesto;
  const gestisce = ['owner', 'admin'].includes(dati.gruppo.member_role ?? '') || io.role === 'admin';
  const puo = !isNavModuleReadOnly('budget') && (gestisce || spesa.created_by === io.id);
  // The first colour first, as in the list.
  const quote = [...spesa.splits].sort((x, y) => x.user_id - y.user_id).map((q) => html`<span>${nomeDi(dati.membri, q.user_id, (q as { display_name?: string }).display_name ?? '?')} ${formatMoney(q.amount, (q as { currency?: string }).currency ?? spesa.currency)}</span>`);
  const altri: [string, string][] = [
    [dire('ripartizione'), parolaDivisione(spesa, dati.membri)],
    [dire('categoria'), spesa.budget_category ? categoriaDi(spesa.budget_category, opzioni) : ''],
    [dire('nota'), spesa.description ?? ''],
  ];
  openDetailView({
    title: spesa.title,
    size: 'sm',
    sections: [
      { node: scheda(tinta(dati.membri, spesa.payer_id), formatMoney(spesa.amount, spesa.currency), `${dire('da')}: ${spesa.payer_name ?? '?'}, ${dateText(spesa.expense_date, { year: true })}`, html`<p class="coppia-scheda__quote">${quote}</p>`) },
      { icon: 'receipt', label: dire('allegati'), node: attachmentLinksNode(spesa.attachments as Parameters<typeof attachmentLinksNode>[0]) },
      { node: elementsOf(html`<div>${advancedSectionMarkup(html`<dl class="coppia-scheda__altri">${altri.filter(([, v]) => v).map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl>`, { label: dire('altriDati') })}</div>`)[0] },
    ],
    actions: puo ? [
      { id: 'coppia-modifica', label: dire('modifica'), icon: 'pencil', variant: 'secondary', onClick: async () => {
        await closeDetailView({ force: true });
        apriSpesa(contesto, spesa);
      } },
      { id: 'coppia-elimina', label: dire('elimina'), icon: 'trash-2', variant: 'danger-outline', onClick: async () => {
        await closeDetailView({ force: true });
        await conferma({ domanda: dire('eliminaT', { nome: spesa.title }), detail: dire('eliminaS'), bottone: dire('elimina'), danger: true, invia: () => togliSpesa(spesa.id), giaFatto: (e) => e.status === 404, fatto: dire('eliminaOk'), ricarica });
      } },
    ] : [],
  });
}

export function apriVoceRimborso({ dati, ricarica }: Contesto, r: Rimborso): void {
  openDetailView({
    title: dire('rimborso', { da: r.payer_name, a: r.payee_name }),
    size: 'sm',
    sections: [
      { node: scheda('n', formatMoney(r.amount, r.currency), dateText(giornoDi(r.quando), { year: true })) },
      { icon: 'undo-2', label: dire('annullato'), value: r.reversed_at ? dateText(giornoDi(r.reversed_at), { year: true }) : '' },
    ],
    actions: r.can_reverse && !isNavModuleReadOnly('budget') ? [
      { id: 'coppia-annulla', label: dire('annulla'), icon: 'undo-2', variant: 'secondary', onClick: async () => {
        await closeDetailView({ force: true });
        await conferma({ domanda: dire('annullaT'), detail: dire(r.budget_income?.can_remove ? 'annullaEntrataS' : r.budget_income || r.budget_income_recorded ? 'annullaEntrataRestaS' : 'annullaS'), bottone: dire('annulla'), danger: false, invia: () => annullaRimborso(dati.gruppo.id, r.id), giaFatto: (e) => e.status === 409 && !e.data?.reason, fatto: dire('annullatoOk'), ricarica });
      } },
    ] : [],
  });
}
