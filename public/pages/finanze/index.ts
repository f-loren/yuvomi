/**
 * Module: the page "Finanze" of the new interface (coppia)
 * Purpose: The balance, the expenses with their reimbursements, the way to the author's pages.
 * Dependencies: coppia/finanze/ (sums, data, dialogs, receipts, series), coppia/zona.ts (frame).
 */
import { html, nothing } from 'lit-html';
import { initials } from '/utils/initials.ts';
import { isNavModuleReadOnly } from '/permissions.ts';
import { navigate } from '/shell/navigation.ts';
import { dateText } from '/utils/date-format.ts';
import { errorSentence } from '/utils/friendly-error.ts';
import { draw } from '/utils/lit-draw.ts';
import type { Markup } from '/utils/lit-draw.ts';
import { redrawList } from '/utils/list-motion.ts';
import { isLargeTextOn } from '/utils/large-text.ts';
import { formatMoney } from '/utils/money.ts';
import { showToast } from '/utils/toast-show.ts';
import { bilancia, cronologia, debitiMiei, parti, righeSaldo, tinta } from '/coppia/finanze/conto.ts';
import type { Debito, Voce } from '/coppia/finanze/conto.ts';
import { giornoDi, leggi, leggiGruppi, leggiOpzioni } from '/coppia/finanze/dati.ts';
import type { Dati, Opzioni } from '/coppia/finanze/dati.ts';
import { apriDettaglio, apriSalda, apriSpesa, apriVoceRimborso, apriVoceSpesa, parolaDivisione } from '/coppia/finanze/finestre.ts';
import type { Contesto } from '/coppia/finanze/finestre.ts';
import { fisseMarkup } from '/coppia/finanze/fisse.ts';
import { dire } from '/coppia/parole.ts';
import { gruppo as carta, telaio } from '/coppia/zona.ts';
import { PAGINA_GRUPPI } from '/coppia/sezioni.ts';

/** The group chosen last, for the visits without ?group= in the address. */
const GRUPPO_KEY = 'yuvomi-coppia-gruppo';

/** What the last visit showed, in memory only: the next one starts from it while the server answers. */
let ultimi: { utente: number; dati: Dati } | null = null;

function frase(d: Debito, io: number): Markup {
  const importo = html`<strong class="cifra">${formatMoney(d.amount, d.currency)}</strong>`;
  if (d.to_user_id === io) return html`<p class="coppia-saldo__voce"><span>${dire('credito', { nome: d.from_name })}</span>${importo}</p>`;
  if (d.from_user_id === io) return html`<p class="coppia-saldo__voce"><span>${dire('debito', { nome: d.to_name })}</span>${importo}</p>`;
  return html`<p class="coppia-saldo__voce coppia-saldo__voce--altri"><span>${dire('altri', { da: d.from_name, a: d.to_name })}</span>${importo}</p>`;
}

// The first colour stands at the start on both phones, whoever reads.
const righeDue = ({ saldi, membri, gruppo }: Dati) => righeSaldo(saldi, [...membri].sort((x, y) => x.user_id - y.user_id), gruppo.default_currency);

function barra(dati: Dati): Markup | typeof nothing {
  const { saldi, membri, gruppo } = dati;
  const valuta = gruppo.default_currency;
  const righe = righeDue(dati);
  const b = bilancia(righe);
  if (!b) return nothing;
  const nome = (id: number) => membri.find((m) => m.user_id === id)!.display_name;
  const euro = (minori: number) => formatMoney(minori / parti(saldi, valuta), valuta);
  return html`<figure class="coppia-bilancia">
    <div class="coppia-bilancia__asta" aria-hidden="true"><span data-tinta="a" style="inline-size:${(b.versato[0] * 100).toFixed(2)}%"></span
      ><span data-tinta="b" style="inline-size:${(b.versato[1] * 100).toFixed(2)}%"></span><b style="inset-inline-start:${(b.quota * 100).toFixed(2)}%"></b></div>
    <figcaption>${righe.map((r, i) => html`<div><span class="av coppia-sigla" data-tinta=${i ? 'b' : 'a'} aria-hidden="true">${initials(nome(r.user_id))}</span>
      <dl><dt class="coppia-nome">${nome(r.user_id)}</dt><dd>${dire('versato')} <b>${euro(r.netto + r.quota)}</b></dd><dd>${dire('quota')} ${euro(r.quota)}</dd></dl></div>`)}</figcaption>
  </figure>`;
}

const comando = (fuoco: string, icona: string, testo: string, tocca: () => void): Markup => html`<button type="button" class="coppia-comando" data-fuoco=${fuoco} @click=${tocca}>
  <i data-lucide="${icona}" class="icon-md" aria-hidden="true"></i>${testo}</button>`;

/** Wider than its column: "12.345,67 €" still fits. */
const lungo = (v: Voce) => { const x = v.tipo === 'spesa' ? v.spesa : v.rimborso; return formatMoney(x.amount, x.currency).length > 11; };

function voceMarkup(v: Voce, contesto: Contesto): Markup {
  const { membri } = contesto.dati;
  const due = membri.length === 2;
  if (v.tipo === 'rimborso') {
    const r = v.rimborso;
    return html`<li><button type="button" class="coppia-mov" data-fuoco="r${r.id}" ?data-annullato=${Boolean(r.reversed_at)} @click=${() => apriVoceRimborso(contesto, r)}>
      <span class="coppia-mov__cosa"><b>${dire('rimborso', { da: r.payer_name, a: r.payee_name })}</b><small>${r.reversed_at ? `${dire('annullato')}, ` : ''}${dateText(v.giorno)}</small></span>
      <span class="pill coppia-mov__importo" data-tinta="n">${formatMoney(r.amount, r.currency)}</span></button></li>`;
  }
  const s = v.spesa;
  return html`<li><button type="button" class="coppia-mov" data-fuoco="s${s.id}" @click=${() => apriVoceSpesa(contesto, s)}>
    <span class="coppia-mov__cosa"><b>${s.title}${s.attachments?.length ? html`<i data-lucide="paperclip" class="icon-sm" aria-hidden="true"></i><span class="sr-only">${dire('conAllegato')}</span>` : nothing}</b><small>${parolaDivisione(s, membri)}, ${dateText(v.giorno)}</small
      ><small class=${due ? 'sr-only' : nothing}>${dire('da')}: ${s.payer_name ?? '?'}</small></span>
    <span class="pill coppia-mov__importo" data-tinta=${tinta(membri, s.payer_id)}>${formatMoney(s.amount, s.currency)}</span></button></li>`;
}

const funzioni = () => carta(dire('altreFunzioni'), [
  { titolo: dire('movimenti'), icona: 'arrow-left-right', vai: '/budget?tab=budget' },
  { titolo: dire('conti'), icona: 'landmark', vai: '/budget?tab=accounts' },
  { titolo: dire('budgetMese'), icona: 'target', vai: '/budget?tab=plan' },
  { titolo: dire('abbonamenti'), icona: 'repeat', vai: '/budget?tab=subscriptions' },
  { titolo: dire('prestiti'), icona: 'hand-coins', vai: '/budget?tab=loans' },
  { titolo: dire('resoconti'), icona: 'chart-pie', vai: '/budget?tab=reports' },
  { titolo: dire('gruppi'), frase: dire('gruppiS'), icona: 'users', vai: PAGINA_GRUPPI },
]);

export async function render(container: HTMLElement, { user }: { user?: { id: number; role?: string } | null } = {}): Promise<void> {
  const corpo = telaio(container, dire('finanze'), { mode: 'reading' });
  corpo.classList.add('coppia-finanze');
  const saldo = document.createElement('div');
  const fisse = document.createElement('div');
  const elenco = document.createElement('div');
  const altre = document.createElement('div');
  saldo.className = 'coppia-finanze__saldo';
  fisse.className = 'coppia-finanze__fisse';
  elenco.className = 'coppia-finanze__elenco';
  altre.className = 'coppia-finanze__altre';
  altre.append(funzioni());
  corpo.append(saldo, fisse, elenco);
  const io = { id: Number(user?.id), role: user?.role };
  let opzioni: Opzioni = { valute: [], categorie: [] };
  let scelto = Number(new URLSearchParams(location.search).get('group')) || Number(localStorage.getItem(GRUPPO_KEY));
  let quante = 1;
  let giro = 0;
  let registrato = false; // the list shows what this phone has just changed
  let fisseAperte: boolean | null = null;
  let mostrati: string | null = null;
  let altreAggiunte = false;
  /** The light behind the cards (nuova.css): one patch per person, as large as the part each one paid. */
  const accendi = (dati: Dati | null) => {
    const b = dati && bilancia(righeDue(dati));
    corpo.closest('.app-page')!.toggleAttribute('data-luce', Boolean(b));
    corpo.previousElementSibling!.toggleAttribute('data-vetro', Boolean(b)); // the bar on top, see glass.css
    const fondo = corpo.closest<HTMLElement>('.app-content');
    b?.versato.forEach((parte, i) => fondo?.style.setProperty(i ? '--luce-b' : '--luce-a', parte.toFixed(3)));
  };
  const mostraAltre = () => {
    if (altreAggiunte) return;
    altreAggiunte = true;
    corpo.append(altre);
  };

  function scegli(id: number): void {
    scelto = id;
    quante = 1;
    mostrati = null;
    localStorage.setItem(GRUPPO_KEY, String(id));
    // Back and reload read the address first: it names the group on screen.
    const qui = `/finanze?group=${id}`;
    history.replaceState({ ...history.state, path: qui }, '', qui);
    void ricarica();
  }

  function mostra(dati: Dati): void {
    mostrati = JSON.stringify(dati);
    const contesto: Contesto = { dati, opzioni, io, ricarica: () => { registrato = true; return ricarica(); } };
    const { gruppi, gruppo, membri } = dati;
    const debiti = debitiMiei(dati.saldi, io.id);
    const legge = isNavModuleReadOnly('budget');
    const salda = debiti.length > 0 && !legge;
    const dettaglio = dati.spese.length > 0 || dati.rimborsi.length > 0;
    // The drawing replaces every node: the focus goes to the same control, or to the first row that is new.
    const fuoco = corpo.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.fuoco : undefined;
    const righe = elenco.querySelectorAll('.coppia-mov').length;
    draw(saldo, html`
      ${gruppi.length > 1 ? html`<label class="form-field coppia-finanze__gruppo"><span class="form-label">${dire('gruppo')}</span>
        <select class="form-input" data-fuoco="gruppo" @change=${(e: Event) => scegli(Number((e.target as HTMLSelectElement).value))}>
          ${gruppi.map((g) => html`<option value="${g.id}" ?selected=${g.id === gruppo.id}>${g.name}</option>`)}</select></label>` : nothing}
      ${dati.salvati ? html`<div class="messaggio tinta-arancio" role="status"><i data-lucide="cloud-off" class="ic ic-media" aria-hidden="true"></i><div class="messaggio-t"><p>${dire('nonAggiornati')}</p></div></div>` : nothing}
      <section class="card pieno coppia-saldo" aria-label="${dire('saldo')}">
        ${debiti.length ? debiti.map((d) => frase(d, io.id)) : html`<p class="coppia-saldo__voce coppia-saldo__voce--pari"><strong class="cifra">${dire('pari')}</strong></p>`}
        ${barra(dati)}
        ${salda || dettaglio ? html`<div class="coppia-comandi">
          ${salda ? comando('salda', 'arrow-left-right', dire('salda'), () => apriSalda(contesto)) : nothing}
          ${dettaglio ? comando('dettaglio', 'file-text', dire('dettaglio'), () => apriDettaglio(contesto)) : nothing}</div>` : nothing}
      </section>
      ${legge ? html`<p class="coppia-nota">${dire('letturaS')}</p>` : html`<button type="button" class="btn pri ampio" data-fuoco="registra" @click=${() => apriSpesa(contesto)}><i data-lucide="plus" class="icon-md" aria-hidden="true"></i>${dire('registra')}</button>`}`);
    accendi(dati);
    draw(fisse, fisseMarkup(contesto, fisseAperte, (aperta) => { fisseAperte = aperta; }));
    const voci = cronologia(dati.spese, dati.rimborsi, dati.altre, giornoDi);
    const due = membri.length === 2 ? [...membri].sort((x, y) => x.user_id - y.user_id) : [];
    const ridisegna = () => draw(elenco, html`<section aria-labelledby="coppia-elenco"><h2 class="coppia-gruppo__titolo" id="coppia-elenco">${dire('spese')}</h2>
      ${voci.length ? html`<div class="card coppia-libro" ?data-due=${due.length === 2} ?data-largo=${due.length === 2 && (isLargeTextOn() || voci.some(lungo))}>
        ${due.length ? html`<div class="coppia-libro__testa" aria-hidden="true"><span></span>${due.map((m) => html`<span class="coppia-nome" data-tinta=${tinta(membri, m.user_id)}>${m.display_name}</span>`)}</div>` : nothing}
        <ul>${voci.map((v) => voceMarkup(v, contesto))}</ul></div>
        ${dati.altre ? html`<button type="button" class="btn coppia-mostra" data-fuoco="mostra" @click=${() => { quante = dati.spese.length + 1; void ricarica(); }}>${dire('mostra')}</button>` : nothing}`
        : html`<div class="card"><div class="empty"><p class="empty-t">${dire('nessunaSpesa')}</p></div></div>`}</section>`);
    if (registrato) redrawList(elenco, ridisegna, { selector: '.coppia-mov', keyAttr: 'data-fuoco' });
    else ridisegna();
    registrato = false;
    mostraAltre();
    if (!fuoco) return;
    const nuova = fuoco === 'mostra' ? elenco.querySelectorAll<HTMLElement>('.coppia-mov')[righe] : null;
    // The entry may be gone, deleted: then the control above its list.
    const stesso = corpo.querySelector<HTMLElement>(`[data-fuoco="${fuoco}"]`)
      ?? corpo.querySelector<HTMLElement>(`[data-fuoco="${/^f\d/.test(fuoco) ? 'fisse' : 'registra'}"]`);
    (nuova ?? stesso)?.focus({ preventScroll: !nuova });
  }

  /** Old figures are to be looked at, not acted upon: no payment starts from a balance of before. */
  const blocca = (si: boolean) => { for (const parte of [saldo, fisse, elenco]) parte.inert = si; };

  async function ricarica(alRitorno = false): Promise<void> {
    const mio = ++giro;
    // A later call, or a page that is gone, takes the answer's place.
    const vale = () => mio === giro && corpo.isConnected;
    try {
      const gruppi = await leggiGruppi();
      const gruppo = gruppi.find((g) => g.id === scelto) ?? gruppi[0];
      if (!gruppo) {
        if (vale()) {
          ultimi = null;
          mostrati = null;
          accendi(null);
          draw(fisse, nothing);
          draw(elenco, nothing);
          draw(saldo, html`<div class="card"><div class="empty"><p class="empty-t">${dire('nessunGruppo')}</p><p class="empty-s">${dire('nessunGruppoS')}</p>
            <button type="button" class="btn pri" @click=${() => navigate(PAGINA_GRUPPI)}>${dire('creaGruppo')}</button></div></div>`);
          mostraAltre();
        }
        return;
      }
      const [dati, opz] = await Promise.all([leggi(gruppi, gruppo, quante), caricaOpzioni]);
      if (!vale()) return;
      opzioni = opz;
      if (alRitorno && mostrati !== null && JSON.stringify(dati) === mostrati) return;
      ultimi = { utente: io.id, dati };
      mostra(dati);
    } catch (errore) {
      if (!vale()) return;
      if (alRitorno && mostrati !== null) {
        showToast(errorSentence(errore), 'danger');
        return;
      }
      mostrati = null;
      ultimi = null;
      accendi(null);
      draw(fisse, nothing);
      draw(elenco, nothing);
      draw(saldo, html`<div class="card"><div class="empty" role="alert"><p class="empty-t">${dire('errore')}</p><p class="empty-s">${errorSentence(errore)}</p>
        <button type="button" class="btn" @click=${() => void ricarica()}>${dire('riprova')}</button></div></div>`);
      mostraAltre();
    } finally {
      if (vale()) blocca(false);
    }
  }

  // The other phone books too: coming back to the app shows the balance of now.
  const torna = () => {
    if (!corpo.isConnected) document.removeEventListener('visibilitychange', torna);
    else if (document.visibilityState === 'visible') void ricarica(true);
  };
  document.addEventListener('visibilitychange', torna);

  const caricaOpzioni = leggiOpzioni();
  if (ultimi?.utente === io.id && (!scelto || ultimi.dati.gruppo.id === scelto)) {
    const { dati } = ultimi;
    // As many expenses as before: the list does not get shorter under the reader.
    quante = dati.spese.length || 1;
    mostra(dati);
    mostrati = null; // never taken for the answer of the server
    blocca(true);
    // Not awaited: the router would hold the page before this one until the answer.
    void ricarica();
    return;
  }
  draw(saldo, html`<div class="card"><p class="empty" role="status">${dire('caricamento')}</p></div>`);
  await ricarica();
}
