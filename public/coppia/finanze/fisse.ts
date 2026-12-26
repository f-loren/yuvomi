/**
 * Module: the fixed expenses of Finanze (coppia)
 * Purpose: List, entry, pause and resume of the series that the server books by itself.
 * Dependencies: ./finestre.ts (frame and fields of the dialogs), ./conto.ts, ./dati.ts.
 */
import { html, nothing } from 'lit-html';
import { getNumberFormat } from '/i18n.js';
import { closeDetailView, openDetailView } from '/components/detail-view/index.ts';
import { isNavModuleReadOnly } from '/permissions.ts';
import { todayKey } from '/shared/date.ts';
import { nextRunNotBefore } from '/shared/interval-date.ts';
import { expandIn } from '/utils/collapse.ts';
import { dateText } from '/utils/date-format.ts';
import { errorSentence } from '/utils/friendly-error.ts';
import { draw } from '/utils/lit-draw.ts';
import type { Markup } from '/utils/lit-draw.ts';
import { randomIdempotencyKey } from '/utils/health-meds.ts';
import { formatMoney } from '/utils/money.ts';
import { withBusy } from '/utils/tactile.ts';
import { showToast } from '/utils/toast-show.ts';
import { dire } from '../parole.ts';
import { comeSpesa, corpoFissa, FREQUENZE, sceltaDi, tinta } from './conto.ts';
import type { Fissa, Frequenza, Membro } from './conto.ts';
import { cambiaFissa, creaFissa, leggiFisse, sospendi, togliFissa } from './dati.ts';
import { apriModulo, campiVoce, categoriaDi, conferma, leggiVoce, parolaDivisione, pillole } from './finestre.ts';
import type { Contesto } from './finestre.ts';

/** Why the series does not book, in words; empty when it does. */
function guasto(f: Fissa): string {
  if (f.blocked_reason) return dire(f.blocked_reason === 'not_a_member' ? 'fissaMembro' : 'fissaDivisione');
  return f.failed_at && !f.paused_at ? dire('fissaFallita') : '';
}

const quando = (f: Fissa) => (f.paused_at ? dire('sospesa') : dateText(f.next_run_date, { year: f.next_run_date.slice(0, 4) !== todayKey().slice(0, 4) }));

/** Percentages, shares or amounts as they were typed, with whose they are; empty for equal parts. */
function valori(f: Fissa, membri: Membro[]): string {
  const numero = getNumberFormat({ maximumFractionDigits: 2 });
  if (f.participants.length === 1) return '';
  return f.splits.map((q) => {
    const quanto = q.shares ?? (q.percentage === undefined ? formatMoney(q.amount ?? 0, f.currency) : `${numero.format(Number(q.percentage))}%`);
    return `${membri.find((m) => m.user_id === q.user_id)?.display_name ?? '?'} ${quanto}`;
  }).join(', ');
}

/** The closed fold says how many are active and the next date; it opens by itself on a fault, until it is closed by hand. */
export function fisseMarkup(contesto: Contesto, aperta: boolean | null, segna: (aperta: boolean) => void): Markup {
  const { fisse, membri } = contesto.dati;
  const attive = (fisse ?? []).filter((f) => !f.paused_at);
  const prossima = attive.map((f) => f.next_run_date).sort()[0];
  const guasta = (fisse ?? []).some(guasto);
  const stato = !fisse ? dire('errore') : !fisse.length ? dire('nessunaFissa')
    : [guasta ? dire('daVerificare') : '', dire('attive', { n: String(attive.length) }), prossima ? dire('prossima', { data: dateText(prossima) }) : ''].filter(Boolean).join(', ');
  // Guarded to user activation so redraws never replay the opening animation.
  let daAprire = false;
  const tocca = (e: Event) => {
    daAprire = !((e.currentTarget as HTMLElement).parentElement as HTMLDetailsElement).open;
  };
  const cambia = (e: Event) => {
    const dettagli = e.currentTarget as HTMLDetailsElement;
    segna(dettagli.open);
    if (daAprire && dettagli.open) {
      daAprire = false;
      const corpo = dettagli.querySelector('.coppia-fisse__corpo');
      if (corpo?.childElementCount) void expandIn(corpo);
    } else {
      daAprire = false;
    }
  };
  return html`<details class="sezione coppia-fisse" ?open=${aperta ?? guasta} @toggle=${cambia}>
    <summary data-fuoco="fisse" @click=${tocca}><span><b>${dire('fisse')}</b><small ?data-guasto=${guasta}>${stato}</small></span><i data-lucide="chevron-down" class="ic ic-media chev" aria-hidden="true"></i></summary>
    <div class="coppia-fisse__corpo">
    ${fisse?.length ? html`<ul>${fisse.map((f) => html`<li><button type="button" class="coppia-mov" data-fuoco="f${f.id}" @click=${() => apriVoceFissa(contesto, f)}>
      <span class="coppia-mov__cosa"><b>${f.title}</b><small>${f.paused_at ? dire('sospesa') : `${dire(f.frequency)}, ${quando(f)}`}</small>
        <small class="sr-only">${dire('da')}: ${f.payer_name ?? '?'}</small>
        ${guasto(f) ? html`<small data-guasto>${guasto(f)}</small>` : nothing}</span>
      <span class="pill coppia-mov__importo" data-tinta=${f.paused_at ? nothing : tinta(membri, f.payer_id)}>${formatMoney(f.amount, f.currency)}</span></button></li>`)}</ul>` : nothing}
    ${fisse && !isNavModuleReadOnly('budget') ? html`<div class="coppia-fisse__nuova"><button type="button" class="btn btn--secondary" data-fuoco="nuovaFissa" @click=${() => apriFissa(contesto)}>${dire('nuovaFissa')}</button></div>` : nothing}
    </div>
  </details>`;
}

/** How many dates before today a series from `data` has; the server counts with the same file. */
const arretrate = (data: string, frequenza: string) => nextRunNotBefore(data, frequenza, todayKey(), Number(data.slice(8, 10))).skipped;

const sceltaArretrati = (n: number, scelta = 'skip'): Markup => pillole('missed', dire('arretrati', { n: String(n) }), [['skip', dire('nonRegistrare')], ['book', dire('registraTutte')]], scelta);

function apriFissa(contesto: Contesto, fissa: Fissa | null = null): void {
  if (isNavModuleReadOnly('budget')) return;
  const { dati: { gruppo, membri }, ricarica } = contesto;
  const spesa = fissa && comeSpesa(fissa);
  const scelta = sceltaDi(spesa, gruppo, membri);
  // A paused series asks about its past dates when it is resumed.
  const passate = (campi: { date: string; frequency: string }) => (fissa && (fissa.paused_at || campi.date === fissa.next_run_date) ? 0 : arretrate(campi.date, campi.frequency));
  const lettura = (form: HTMLFormElement) => Object.fromEntries(new FormData(form)) as { date: string; frequency: Frequenza; missed?: string };
  let contate = 0;
  let risposta: string | undefined;
  /** Draws the question when the number changes; an answer already given stays. */
  const chiedi = (form: HTMLFormElement): number => {
    const posto = form.querySelector<HTMLElement>('.coppia-arretrati')!;
    const campi = lettura(form);
    const n = passate(campi);
    risposta = campi.missed ?? risposta;
    if (n !== contate) {
      contate = n;
      posto.hidden = !n;
      draw(posto, n ? sceltaArretrati(n, risposta) : nothing);
    }
    return n;
  };
  apriModulo({
    titolo: dire(fissa ? 'modificaFissa' : 'nuovaFissa'),
    conferma: dire('salva'),
    modifica: Boolean(fissa),
    fatto: dire(fissa ? 'fissaMod' : 'fissaOk'),
    ricarica,
    campi: campiVoce(contesto, {
      voce: spesa, scelta, valori: fissa ? valori(fissa, membri) : '', etichettaData: dire('scadenza'),
      dopoData: html`<div class="coppia-arretrati" role="status" hidden></div>
        ${pillole('frequency', dire('frequenza'), FREQUENZE.map((f): [string, string] => [f, dire(f)]), fissa?.frequency ?? 'monthly')}
        <p class="form-hint">${dire('scadenzaS')}</p>`,
    }),
    pronto(form) {
      form.addEventListener('change', (e) => {
        if (['date', 'frequency'].includes((e.target as HTMLElement).getAttribute('name') ?? '')) chiedi(form);
      });
    },
    corpo(form, avvisa) {
      const campi = leggiVoce(form, spesa);
      if (!campi) return null;
      const { frequency, missed } = lettura(form);
      const corpo = corpoFissa(campi, frequency, gruppo, membri, fissa);
      if (!corpo) { avvisa(dire('esatti')); return null; }
      const chi = [campi.pagatore, ...(corpo.participants ?? fissa?.participants ?? []) as number[]];
      if (chi.some((id) => !membri.some((m) => m.user_id === id))) { avvisa(dire('exMembro')); return null; }
      const n = chiedi(form);
      if (!n) return corpo;
      // Midnight passed with the dialog open: the date is of yesterday and nobody has been asked.
      if (!missed) {
        avvisa(dire('arretrati', { n: String(n) }));
        form.querySelector<HTMLElement>('[name="missed"]')?.focus();
        return null;
      }
      return { ...corpo, missed };
    },
    rifiuto: (errore) => {
      const { reason, last_booked } = (errore as { data?: { reason?: string; last_booked?: string } }).data ?? {};
      return reason === 'next_run_not_after_last_booking' ? dire('giaRegistrata', { data: dateText(last_booked, { year: true }) }) : null;
    },
    invia: fissa ? cambiaFissa(fissa) : creaFissa(gruppo.id),
  });
}

/** Pause and resume are one request that turns the state around: what counts is the state of now. */
const cambiaStato = (contesto: Contesto, fissa: Fissa) => async (corpo: unknown, chiave: string): Promise<{ data?: unknown } | null> => {
  const ora = (await leggiFisse(contesto.dati.gruppo.id)).find((f) => f.id === fissa.id);
  if (!ora) throw Object.assign(new Error('The series is gone.'), { status: 404 });
  return Boolean(ora.paused_at) === Boolean(fissa.paused_at) ? sospendi(fissa.id)(corpo, chiave) : { data: ora };
};

/** The series with a request on its way: a second tap would turn the state back. */
const inCorso = new Set<number>();

async function sospendiRiprendi(contesto: Contesto, fissa: Fissa, bottone: HTMLButtonElement): Promise<void> {
  if (inCorso.has(fissa.id)) { await closeDetailView({ force: true }); return; }
  inCorso.add(fissa.id);
  try {
    await withBusy(bottone, async () => {
      // How many dates have passed is a matter of today, not of when the page was loaded. Read with the
      // entry still open: a dialog arriving late would close the one opened meanwhile.
      const ora = fissa.paused_at ? (await leggiFisse(contesto.dati.gruppo.id)).find((f) => f.id === fissa.id) : undefined;
      if (!bottone.isConnected) return;
      await closeDetailView({ force: true });
      await girare(contesto, fissa, ora);
    }, { loadingClass: 'btn--loading' });
  } catch (errore) {
    showToast(errorSentence(errore), 'danger');
    await contesto.ricarica();
  } finally {
    inCorso.delete(fissa.id);
  }
}

async function girare(contesto: Contesto, fissa: Fissa, ora: Fissa | undefined): Promise<void> {
  const { ricarica } = contesto;
  const invia = cambiaStato(contesto, fissa);
  const fatto = dire(fissa.paused_at ? 'ripresaOk' : 'sospesaOk');
  if (ora?.paused_at && ora.missed_count) {
    apriModulo({
      titolo: dire('riprendiT'), conferma: dire('riprendi'), fatto, ricarica, invia,
      campi: html`<p class="coppia-modulo__frase">${fissa.title}</p>${sceltaArretrati(ora.missed_count)}
        <p class="form-hint">${dire('riprendiS', { data: dateText(ora.resume_date, { year: true }) })}</p>`,
      corpo: (form) => ({ missed: new FormData(form).get('missed') }),
    });
    return;
  }
  await invia({}, randomIdempotencyKey());
  showToast(fatto, 'success');
  await ricarica();
}

function apriVoceFissa(contesto: Contesto, fissa: Fissa): void {
  const { dati, opzioni, ricarica } = contesto;
  const puo = !isNavModuleReadOnly('budget') && fissa.can_edit;
  const dopo = (fai: () => void | Promise<void>) => async () => { await closeDetailView({ force: true }); await fai(); };
  openDetailView({
    title: fissa.title,
    size: 'sm',
    sections: [
      { icon: 'alert-triangle', label: dire('daVerificare'), value: guasto(fissa) },
      { icon: 'banknote', label: dire('importo'), value: formatMoney(fissa.amount, fissa.currency) },
      { icon: 'user', label: dire('da'), value: fissa.payer_name ?? '' },
      { icon: 'repeat', label: dire('frequenza'), value: dire(fissa.frequency) },
      { icon: 'calendar', label: dire('scadenza'), value: quando(fissa) },
      { icon: 'split', label: dire('ripartizione'), value: `${parolaDivisione(comeSpesa(fissa), dati.membri)}\n${valori(fissa, dati.membri)}`.trim(), multiline: true },
      { icon: 'tag', label: dire('categoria'), value: fissa.budget_category ? categoriaDi(fissa.budget_category, opzioni) : '' },
      { icon: 'sticky-note', label: dire('nota'), value: fissa.description ?? '', multiline: true },
    ],
    actions: puo ? [
      { id: 'coppia-elimina', label: dire('elimina'), icon: 'trash-2', variant: 'danger-outline', onClick: dopo(() => conferma({
        domanda: dire('eliminaF', { nome: fissa.title }), detail: dire('eliminaFS'), bottone: dire('elimina'), danger: true,
        invia: () => togliFissa(fissa.id), giaFatto: (e) => e.status === 404, fatto: dire('eliminaFOk'), ricarica,
      })) },
      { id: 'coppia-stato', label: dire(fissa.paused_at ? 'riprendi' : 'sospendi'), icon: fissa.paused_at ? 'play' : 'pause', variant: 'secondary', onClick: ({ button }) => sospendiRiprendi(contesto, fissa, button) },
      { id: 'coppia-modifica', label: dire('modifica'), variant: 'primary', onClick: dopo(() => apriFissa(contesto, fissa)) },
    ] : [],
  });
}
