/**
 * Module: the page "Importazione" (coppia)
 * Purpose: Choose files, check the list, save, see where everything went, take it back. The state
 *          lives in this module: an import goes on, and a list waits, while another page is open.
 * Dependencies: ./trova.ts (reading), ./salva.ts (saving), ../pezzi.ts, ../zona.ts (frame).
 */
import { html, nothing } from 'lit-html';
import { api } from '/api.js';
import { getNumberFormat } from '/i18n.js';
import { closeModal, confirmModal, openModal } from '/components/modal/index.ts';
import { MODULE_ICON, moduleIconEl } from '/nav-icons.ts';
import { goTo } from '/settings/shell/common.ts';
import { isModuleDisabled } from '/shell/router/nav-items.ts';
import { dateText } from '/utils/date-format.ts';
import { errorSentence } from '/utils/friendly-error.ts';
import { draw, elementsOf } from '/utils/lit-draw.ts';
import type { Markup } from '/utils/lit-draw.ts';
import { mayWritePath } from '/utils/module-access.ts';
import { showToast } from '/utils/toast-show.ts';
import { maxUploadBytes, maxUploadMb } from '/utils/upload-limit.ts';
import { contenutoDi, leggi, peso } from '../finanze/scontrini.ts';
import { dire } from '../parole.ts';
import type { Voce } from '../parole.ts';
import { gruppo } from '../pezzi.ts';
import { telaio } from '../zona.ts';
import { separaFoto } from './foto.ts';
import { annulla, Interrotta, leggiRegistro, modificati, noteDi, sessione, staInAttivita } from './salva.ts';
import type { Registro, Sessione } from './salva.ts';
import { articoli, chiaveContatto, CONDIVISE, corpo, eFoto, leggiFile, MOBILI, segnaPresenti } from './trova.ts';
import type { Allegato, Dove, Elemento, Escluso, Esistenti, Motivo } from './trova.ts';

const DOVE: Record<Dove, { nome: Voce; modulo: string; vai: string; scrive: () => boolean }> = {
  note: { nome: 'impNote', modulo: 'notes', vai: '/notes', scrive: () => mayWritePath('/notes') },
  attivita: { nome: 'attivita', modulo: 'tasks', vai: '/tasks', scrive: () => mayWritePath('/tasks') },
  spesa: { nome: 'impSpesa', modulo: 'shopping', vai: '/shopping', scrive: () => mayWritePath('/shopping') },
  documenti: { nome: 'documenti', modulo: 'documents', vai: '/documents', scrive: () => mayWritePath('/documents') },
  calendario: { nome: 'calendario', modulo: 'calendar', vai: '/calendar', scrive: () => mayWritePath('/calendar') },
  contatti: { nome: 'contatti', modulo: 'contacts', vai: '/contacts', scrive: () => mayWritePath('/contacts') },
};
const TUTTE = Object.keys(DOVE) as Dove[];
const PAROLA: Record<Motivo, Voce> = {
  zipRotto: 'impZipRotto', zipBrowser: 'impZipBrowser', formato: 'impFormato', peso: 'impPeso', illeggibile: 'impIlleggibile',
  vuoto: 'impVuoto', manca: 'impManca', permesso: 'impPermesso', rifiutato: 'impRifiutato',
};
/** A Takeout with other products can hold thousands of files we do not take. */
const ESCLUSI_VISTI = 20;

interface Stato {
  utente: number;
  scena: 'inizio' | 'lettura' | 'elenco' | 'corso' | 'riepilogo' | 'annullamento';
  elementi: Elemento[];
  esclusi: Escluso[];
  letti: number;
  ci: Esistenti;
  aperti: Set<Dove>;
  /** The import of this visit; the one before the last reload is only its written record. */
  sessione: Sessione | null;
  registro: Registro | null;
  mancati: { e: Elemento; frase: string }[];
  fatti: number;
  totale: number;
  ferma: boolean;
}

let s: Stato | null = null;
let corpoPagina: HTMLElement | null = null;

const num = (n: number) => getNumberFormat({ maximumFractionDigits: 1 }).format(n);
const mega = (byte: number) => num(Math.max(0.1, byte / 1024 / 1024));
const motivo = (m: Motivo) => dire(PAROLA[m], { mb: String(maxUploadMb()) });
const puo = (d: Dove) => !isModuleDisabled(DOVE[d].modulo) && DOVE[d].scrive();
const icona = (nome: string) => html`<i data-lucide=${nome} class="ic" aria-hidden="true"></i>`;
const glifo = (nome: string) => html`<span class="trow-ic" aria-hidden="true">${moduleIconEl(nome, 'coppia-riga__glifo')}</span>`;
const nomeDi = (e: Elemento) => e.titolo || dire('impSenzaTitolo');
const scelti = () => s!.elementi.filter((e) => e.scelto);
const quanti = (r: Registro | null) => TUTTE.reduce((n, d) => n + (r?.conti[d] ?? 0), 0);
const conta = (l: Elemento[]) => l.reduce((n, e) => n + e.n, 0);

const riga = (nome: string, titolo: string, frase: string): Markup => html`<div class="trow">${glifo(nome)}<span class="trow-tx"><span class="trow-t">${titolo}</span><span class="trow-s">${frase}</span></span></div>`;
const carta = (titolo: string, dentro: unknown): Markup => html`<section class="coppia-gruppo" aria-label=${titolo}><h2 class="coppia-gruppo__titolo">${titolo}</h2><div class="card">${dentro}</div></section>`;
const messaggio = (tinta: string, segno: string, titolo: string, righe: string[], azione: unknown = nothing): Markup => html`<div class="messaggio tinta-${tinta}" role=${tinta === 'verde' ? 'status' : 'alert'}>
  ${icona(segno)}<div class="messaggio-t"><strong>${titolo}</strong>${righe.map((r) => html`<p>${r}</p>`)}</div>${azione}</div>`;
const righeEsclusi = (l: Escluso[]): string[] => [
  ...l.slice(0, ESCLUSI_VISTI).map((x) => `${x.nome}: ${motivo(x.motivo)}`),
  ...(l.length > ESCLUSI_VISTI ? [dire('impAltriEsclusi', { n: num(l.length - ESCLUSI_VISTI) })] : []),
];

function frase(e: Elemento): string {
  const fatte = e.lista.filter((r) => r.fatto).length;
  if (e.ics) return dire('impEventiN', { n: num(e.n) });
  if (e.contatti) return dire('impContattiN', { n: num(e.presente ? 0 : e.n), noti: num(e.noti ?? 0) });
  if (e.file) {
    if (!eFoto(e.file.nome)) return dire('impPdf', { mb: mega(e.file.peso) });
    const ora = e.ridotta ?? e.file.peso;
    return ora < e.file.peso * 0.95 ? dire('impRidotta', { da: mega(e.file.peso), mb: mega(ora) }) : dire('impFotoMb', { mb: mega(ora) });
  }
  if (e.dove === 'spesa') return dire('impArticoli', { n: num(articoli(e).length), fatti: num(fatte) });
  if (e.dove === 'attivita') return e.scadenza ? dire('impScadenza', { data: dateText(e.scadenza) }) : dire('impSenzaScadenza');
  if (e.lista.length) return dire('impVoci', { n: num(e.lista.length), fatte: num(fatte) });
  return e.testo.slice(0, 160).replace(/\s+/g, ' ');
}

function segni(e: Elemento): Markup {
  const pillola = (testo: string, tinta = '') => html`<span class="pill ${tinta}">${testo}</span>`;
  const parti = e.dove === 'note' ? noteDi(e).length : 1;
  return html`<span class="coppia-importa__segni">
    ${e.foto.length ? html`<span class="coppia-importa__segno">${icona('image')}${dire('impFotoN', { n: num(e.foto.length) })}</span>` : nothing}
    ${CONDIVISE.includes(e.dove) ? nothing : html`<span class="coppia-importa__segno">${icona(e.solo ? 'eye-off' : 'users')}${dire(e.solo ? 'impSolo' : 'impTutti')}</span>`}
    ${e.presente ? pillola(dire('impPresente'), 'tinta-arancio') : nothing}
    ${e.segno === 'verificare' ? pillola(dire('daVerificare'), 'tinta-arancio') : nothing}
    ${e.segno === 'cestino' ? pillola(dire('impCestino')) : e.segno === 'completata' ? pillola(dire('impCompletata')) : e.segno === 'archiviata' ? pillola(dire('impArchiviata')) : nothing}
    ${parti > 1 ? pillola(dire('impDivisa', { n: num(parti) })) : nothing}</span>`;
}

const visibilita = (nome: string, titolo: string, valore: boolean | null, cambia: ((solo: boolean) => void) | null, nota: unknown): Markup => html`<fieldset class="fld coppia-importa__vis"><legend class="fld-l">${titolo}</legend>
  <div class="choice">${([true, false] as const).map((solo) => html`<label><input type="radio" name=${nome} .value=${solo ? 'solo' : 'tutti'} data-fuoco="${nome}-${solo ? 'solo' : 'tutti'}" ?checked=${valore === solo}
    @change=${() => cambia?.(solo)}><span>${dire(solo ? 'impSolo' : 'impTutti')}</span></label>`)}</div>${nota}</fieldset>`;

/* ---- The four scenes ---- */

function inizio(): Markup {
  const ultima = s!.registro;
  const scelta = (e: Event) => {
    const campo = e.target as HTMLInputElement;
    const file = [...campo.files ?? []];
    campo.value = '';
    if (file.length) void leggiTutto(file);
  };
  return html`${s!.esclusi.length ? messaggio('rosa', 'triangle-alert', dire('impNiente'), righeEsclusi(s!.esclusi)) : nothing}
    <section class="coppia-gruppo"><div class="card pieno coppia-importa__scelta">
      ${glifo('file-up')}<p class="coppia-importa__forte" id="importa-scegli">${dire('impScegliT')}</p>
      <button type="button" class="btn pri ampio" data-fuoco="scegli" @click=${(e: Event) => (e.currentTarget as HTMLElement).parentElement!.querySelector('input')!.click()}>${dire('impScegli')}</button>
      <input type="file" class="sr-only" multiple tabindex="-1" aria-labelledby="importa-scegli" accept=".zip,.json,.pdf,.ics,.vcf,.jpg,.jpeg,.png,.webp,application/zip,application/pdf,text/calendar,text/vcard,image/*" @change=${scelta}>
      <p class="hint">${dire('impScegliS')}</p></div></section>
    ${carta(dire('impAccettati'), html`${riga('file-archive', 'Google Takeout', dire('impTakeoutS'))}${riga('image', dire('impFotoPdf'), dire('impFotoPdfS', { mb: String(maxUploadMb()) }))
      }${riga('calendar', dire('impCalendari'), dire('impIcsS'))}${riga('contact', dire('contatti'), dire('impVcfS'))}`)}
    ${ultima ? gruppo(dire('impUltima'), [{ titolo: dateText(ultima.quando, { year: true }), frase: dire('impElementi', { n: num(quanti(ultima)) }), icona: 'history', id: 'ultima', tocca: () => vai('riepilogo') }])
      : carta(dire('impUltima'), riga('history', dire('impUltimaNo'), dire('impUltimaNoS')))}`;
}

const attesa = (parola: Voce) => (): Markup => html`<section class="coppia-gruppo"><div class="card pieno"><div class="avanzamento" role="status"><div class="avanzamento-t"><strong>${dire(parola)}</strong></div><progress aria-label=${dire(parola)}></progress></div></div></section>`;

function rigaElemento(e: Elemento): Markup {
  return html`<li class="coppia-importa__riga" ?data-no=${!e.scelto}><label class="coppia-importa__spunta"><input type="checkbox" data-fuoco="si-${e.id}" ?checked=${e.scelto}
      aria-label=${dire('impImportaX', { nome: nomeDi(e) })} @change=${(ev: Event) => { e.scelto = (ev.target as HTMLInputElement).checked; disegna(); }}></label>
    <button type="button" class="coppia-importa__apri" data-fuoco="apri-${e.id}" @click=${() => dettaglio(e)}><span class="trow-t">${nomeDi(e)}</span><span class="trow-s">${frase(e)}</span>${segni(e)}</button>
    <span class="chev" aria-hidden="true">${icona('chevron-right')}</span></li>`;
}

function elenco(): Markup {
  const { elementi, esclusi, letti, aperti } = s!;
  const miei = elementi.filter((e) => !CONDIVISE.includes(e.dove));
  const uguale = miei.length && miei.every((e) => e.solo === miei[0].solo) ? miei[0].solo : null;
  const presi = conta(scelti());
  const dubbi = (l: Elemento[]) => l.filter((e) => e.segno === 'verificare').length;
  return html`<section class="coppia-gruppo"><div class="card pieno"><p class="coppia-importa__forte">${dire('impLetti', { n: num(letti) })}</p>
      ${visibilita('tutte', dire('impVisTutti'), uguale, (solo) => { for (const e of miei) e.solo = solo; disegna(); }, html`<p class="hint">${dire('impVisS')}</p>`)}</div></section>
    <section class="coppia-gruppo" aria-label=${dire('impTrovati')}><div class="card">${TUTTE.map((d) => {
      const l = elementi.filter((e) => e.dove === d);
      if (!l.length) return nothing;
      const [si, tot] = [conta(l.filter((e) => e.scelto)), conta(l)];
      return html`<details class="sezione" ?open=${aperti.has(d)} @toggle=${(e: Event) => { if ((e.currentTarget as HTMLDetailsElement).open) aperti.add(d); else aperti.delete(d); }}>
        <summary data-fuoco="sezione-${d}">${glifo(MODULE_ICON[DOVE[d].modulo])}<h2>${dire(DOVE[d].nome)}</h2>${dubbi(l) ? html`<span class="pill tinta-arancio">${dire('impVerificareN', { n: num(dubbi(l)) })}</span>` : nothing
        }<small>${si === tot ? num(tot) : dire('impSu', { n: num(si), tot: num(tot) })}</small><span class="chev" aria-hidden="true">${icona('chevron-down')}</span></summary>
        <ul class="coppia-importa__righe">${l.map(rigaElemento)}</ul></details>`;
    })}</div></section>
    ${esclusi.length ? carta(dire('impEsclusi'), html`${esclusi.slice(0, ESCLUSI_VISTI).map((x) => riga('ban', x.nome, motivo(x.motivo)))}${esclusi.length > ESCLUSI_VISTI ? html`<p class="hint coppia-importa__altri">${dire('impAltriEsclusi', { n: num(esclusi.length - ESCLUSI_VISTI) })}</p>` : nothing}`) : nothing}
    <div class="coppia-importa__barra"><p role="status">${presi ? html`<strong>${dire('impSelezionati', { n: num(presi) })}</strong>` : dire('impNessuno')}${dubbi(scelti()) ? html`<span>${dire('impVerificareN', { n: num(dubbi(scelti())) })}</span>` : nothing}</p>
      <button type="button" class="btn pri ampio" data-fuoco="importa" ?disabled=${!presi} @click=${() => void importa(scelti())}>${dire('impImporta')}</button></div>`;
}

const passi = () => dire('impSu', { n: num(s!.fatti), tot: num(s!.totale) });
const corso = (): Markup => html`<section class="coppia-gruppo"><div class="card pieno">
    <div class="avanzamento"><div class="avanzamento-t"><strong role="status">${dire('impCorso')}</strong><span data-passi>${passi()}</span></div><progress max=${s!.totale} value=${s!.fatti} aria-label=${dire('impCorso')}></progress></div>
    <p class="hint">${dire('impCorsoS')}</p>
    <div class="coppia-importa__azioni"><button type="button" class="btn" data-fuoco="ferma" ?disabled=${s!.ferma} @click=${() => { s!.ferma = true; disegna(); }}>${dire('impFerma')}</button></div></div></section>`;

function riepilogo(): Markup {
  const { registro: r, mancati, sessione: qui } = s!;
  const conti = r?.conti ?? {};
  const fatti = quanti(r);
  const righe = TUTTE.filter((d) => conti[d] || (d === 'documenti' && r?.foto) || (d === 'calendario' && r?.noti)).map((d) => {
    const n = num(conti[d] ?? 0);
    const testo = d === 'documenti' && r!.foto ? dire('impFotoNote', { n, foto: num(r!.foto) }) : d === 'calendario' && r!.noti ? dire('impEventi', { n, noti: num(r!.noti) }) : dire('impImportati', { n });
    return { titolo: dire(DOVE[d].nome), frase: testo, icona: MODULE_ICON[DOVE[d].modulo], vai: DOVE[d].vai, id: d };
  });
  return html`<div class="coppia-importa__esito">
      ${fatti || !mancati.length ? messaggio('verde', 'circle-check', dire('impFatti', { n: num(fatti) }), []) : nothing}
      ${mancati.length ? messaggio('arancio', 'triangle-alert', dire('impMancati', { n: num(conta(mancati.map((x) => x.e))) }),
        [...mancati.slice(0, 5).map((x) => `${nomeDi(x.e).slice(0, 60)}: ${x.frase}`), ...(mancati.length > 5 ? ['...'] : [])],
        html`<div class="messaggio-az"><button type="button" class="btn" data-fuoco="riprova" @click=${() => void importa(mancati.map((x) => x.e))}>${dire('riprova')}</button></div>`) : nothing}
      ${qui?.avvisi.length ? messaggio('arancio', 'triangle-alert', dire('impParziali'), righeEsclusi(qui.avvisi)) : nothing}</div>
    ${righe.length ? gruppo(dire('impDove'), righe) : nothing}
    <div class="coppia-importa__azioni">${r?.creati.length ? html`<button type="button" class="btn pericolo" data-fuoco="annulla" @click=${chiediAnnulla}>${icona('undo-2')}${dire('impAnnulla')}</button>` : nothing}
      <button type="button" class="btn" data-fuoco="nuova" @click=${() => vai('inizio')}>${dire('impNuova')}</button></div>`;
}

const SCENE = { inizio, lettura: attesa('impLettura'), elenco, corso, riepilogo, annullamento: attesa('impAnnullaCorso') };

/** Fresh nodes at every draw (lit-draw.ts): the focus goes back to the same control. */
function disegna(): void {
  if (!corpoPagina?.isConnected) return;
  const fuoco = corpoPagina.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.fuoco : undefined;
  draw(corpoPagina, SCENE[s!.scena]());
  if (fuoco) corpoPagina.querySelector<HTMLElement>(`[data-fuoco="${fuoco}"]`)?.focus({ preventScroll: true });
}

function vai(scena: Stato['scena']): void {
  const st = s!;
  if (scena === 'inizio') { st.elementi = []; st.esclusi = []; st.mancati = []; st.sessione = null; }
  st.scena = scena;
  if (!corpoPagina?.isConnected) return;
  testata();
  disegna();
  corpoPagina.closest('main')?.scrollTo(0, 0);
  // The control that was pressed is gone: the title says where one is now.
  corpoPagina.parentElement!.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
}

function testata(): void {
  const dentro = s!.scena === 'elenco' || s!.scena === 'riepilogo';
  const indietro = goTo('/settings');
  draw(corpoPagina!.parentElement!.querySelector('.page-toolbar')!, html`<a class="coppia-testata__indietro" href="/settings" aria-label=${dire('indietro')}
      @click=${(e: MouseEvent) => { if (dentro) { e.preventDefault(); vai('inizio'); } else indietro(e); }}><i data-lucide="chevron-left" aria-hidden="true"></i></a>
    <div class="coppia-testata__testo"><p class="coppia-testata__percorso">${dire('impostazioni')}</p><h1 class="coppia-testata__titolo" tabindex="-1">${dire('importazione')}</h1></div>`);
}

/* ---- Reading ---- */

const lista = async <T>(percorso: string): Promise<T[]> => ((await api.get(percorso)) as { data: T[] }).data;

/** What is there already, only where something would go. */
async function esistenti(elementi: Elemento[]): Promise<Esistenti> {
  const serve = (d: Dove) => puo(d) && elementi.some((e) => e.dove === d || (MOBILI.includes(d) && MOBILI.includes(e.dove)));
  const nomi = new Set(elementi.filter((e) => MOBILI.includes(e.dove)).map((e) => e.titolo.toLowerCase()));
  const spesa = async () => {
    const uguali = (await lista<{ id: number; name: string }>('/shopping')).filter((l) => nomi.has(l.name.toLowerCase()));
    return Promise.all(uguali.map(async (l) => ({ name: l.name, items: (await lista<{ name: string }>(`/shopping/${l.id}/items`)).map((i) => i.name) })));
  };
  // The list of contacts has only the first number and address: a card with more needs the whole one.
  const rubrica = async () => {
    const piu = new Set(elementi.flatMap((e) => e.contatti ?? []).filter((c) => c.phones.length > 1 || c.emails.length > 1).map((c) => chiaveContatto(c.name)));
    const tutti = await lista<NonNullable<Esistenti['contatti']>[0] & { id: number }>('/contacts');
    return Promise.all(tutti.map(async (x) => (piu.has(chiaveContatto(x.name)) ? ((await api.get(`/contacts/${x.id}`)) as { data: typeof x }).data : x)));
  };
  const [note, attivita, liste, documenti, contatti] = await Promise.all([
    serve('note') ? lista<NonNullable<Esistenti['note']>[0]>('/notes') : [],
    serve('attivita') ? lista<NonNullable<Esistenti['attivita']>[0]>('/tasks?archived=1&include_future=1') : [],
    serve('spesa') ? spesa() : [],
    serve('documenti') ? Promise.all(['/documents', '/documents?status=archived'].map((p) => lista<NonNullable<Esistenti['documenti']>[0]>(p))).then((l) => l.flat()) : [],
    serve('contatti') ? rubrica() : [],
  ]);
  return { note, attivita, spesa: liste, documenti, contatti };
}

const confronta = (elementi: Elemento[], ci: Esistenti) => segnaPresenti(elementi, ci, (e) => noteDi(e)[0], (testo) => separaFoto(testo).testo);

async function leggiTutto(file: File[]): Promise<void> {
  const st = s!;
  vai('lettura');
  try {
    const { elementi, esclusi } = await leggiFile(file, maxUploadBytes());
    const buoni: Elemento[] = [];
    for (const e of elementi) {
      if (!puo(e.dove)) { esclusi.push({ nome: nomeDi(e), motivo: 'permesso' }); continue; }
      if (e.foto.length && !puo('documenti')) { esclusi.push(...e.foto.map((f) => ({ nome: f.nome, motivo: 'permesso' as const }))); e.foto = []; }
      if (e.file && eFoto(e.file.nome)) {
        const ora = await e.file.file().then(contenutoDi).then(peso).catch(() => 0);
        if (!ora || ora > maxUploadBytes()) { esclusi.push({ nome: e.file.nome, motivo: ora ? 'peso' : 'illeggibile' }); continue; }
        e.ridotta = ora;
      }
      buoni.push(e);
    }
    const ci = await esistenti(buoni);
    confronta(buoni, ci);
    if (s !== st) return;
    Object.assign(st, { elementi: buoni, esclusi, letti: file.length, ci, aperti: new Set(buoni.length ? [TUTTE.find((d) => buoni.some((e) => e.dove === d))!] : []) });
    st.scena = buoni.length ? 'elenco' : 'inizio';
    if (buoni.length) vai('elenco');
    else if (corpoPagina?.isConnected) { testata(); disegna(); }
  } catch (errore) {
    // Without what is there already, everything would look new.
    if (s !== st) return;
    vai('inizio');
    showToast(errorSentence(errore), 'danger');
  }
}

/* ---- One item ---- */

async function anteprime(posto: HTMLElement, foto: Allegato[]): Promise<void> {
  for (const [i, a] of foto.entries()) {
    const src = await a.file().then(leggi).catch(() => '');
    if (!posto.isConnected) return;
    const vuota = html`<span class="miniatura-vuota">${motivo('illeggibile')}</span>`;
    draw(posto, html`<div class="miniatura">${src ? html`<img alt=${dire('impFotoDi', { n: String(i + 1), tot: String(foto.length) })} @error=${(e: Event) => (e.target as HTMLElement).replaceWith(...elementsOf(vuota))}>` : vuota}</div>`, 'beforeend');
    // Our own data URL, which safeUrl() refuses: the picture has not been sent anywhere yet.
    const img = posto.lastElementChild?.querySelector('img');
    if (img) img.src = src;
  }
}

function dettaglio(e: Elemento): void {
  const foto = e.file && eFoto(e.file.nome) ? [e.file] : e.foto;
  const posti = MOBILI.includes(e.dove) ? MOBILI.filter((d) => puo(d) && (d !== 'attivita' || staInAttivita(e))) : [e.dove];
  let [dove, solo] = [e.dove, e.solo];
  const VOCI_VISTE = 40;
  openModal({
    title: nomeDi(e), size: 'md', initialFocus: 'edit', dirtyGuard: false,
    mount: (body: HTMLElement) => draw(body, html`<form class="pz coppia-importa__finestra">
      ${e.segno === 'verificare' ? messaggio('arancio', 'triangle-alert', dire('daVerificare'), [dire('impDubbia')]) : nothing}
      ${e.testo ? html`<p class="coppia-importa__testo">${e.testo.length > 1200 ? `${e.testo.slice(0, 1200)}...` : e.testo}</p>` : nothing}
      ${e.lista.length ? html`<ul class="coppia-importa__voci">${e.lista.slice(0, VOCI_VISTE).map((r) => html`<li><i data-lucide=${r.fatto ? 'square-check' : 'square'} aria-hidden="true"></i>${r.testo}</li>`)}${e.lista.length > VOCI_VISTE ? html`<li>...</li>` : nothing}</ul>` : nothing}
      ${corpo(e) ? nothing : html`<p class="hint">${frase(e)}</p>`}
      ${foto.length ? html`<div class="miniature piena coppia-miniature" data-foto></div>` : nothing}
      <div class="fld"><label class="fld-l" for="importa-dove">${dire('impDest')}</label><select class="inp" id="importa-dove" ?disabled=${posti.length < 2}>${posti.map((d) => html`<option value=${d} ?selected=${d === e.dove}>${dire(DOVE[d].nome)}</option>`)}</select>
        <p class="hint" data-hint-foto></p></div>
      ${visibilita('importa-vis', dire('impVis'), solo, (v) => { solo = v; }, html`<p class="hint" data-hint-vis></p>`)}
      <div class="modal-panel__footer modal-panel__footer--plain"><button class="btn btn--secondary" type="button" data-chiudi>${dire('chiudi')}</button><button class="btn btn--primary" type="submit">${dire('salva')}</button></div></form>`),
    onSave(panel: HTMLElement) {
      const form = panel.querySelector<HTMLFormElement>('.coppia-importa__finestra')!;
      const regola = () => {
        const tutti = CONDIVISE.includes(dove);
        form.querySelectorAll<HTMLInputElement>('[name="importa-vis"]').forEach((r) => { r.disabled = tutti; r.checked = r.value === (!tutti && solo ? 'solo' : 'tutti'); });
        form.querySelector('[data-hint-vis]')!.textContent = tutti ? dire('impSempre', { dove: dire(DOVE[dove].nome) }) : '';
        form.querySelector('[data-hint-foto]')!.textContent = e.foto.length ? dire(dove === 'note' ? 'impDestFoto' : 'impFotoDoc') : '';
      };
      form.querySelector('select')!.addEventListener('change', (ev) => { dove = (ev.target as HTMLSelectElement).value as Dove; regola(); });
      regola();
      const posto = form.querySelector<HTMLElement>('[data-foto]');
      if (posto) void anteprime(posto, foto);
      // The dialog moves its foot out of the form.
      panel.querySelector('[data-chiudi]')!.addEventListener('click', () => closeModal());
      form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        e.scelto = true;
        e.solo = solo;
        if (e.segno === 'verificare') e.segno = undefined;
        // At its new place it may be there already: then it stays out, and says so.
        if (dove !== e.dove) { e.dove = dove; confronta([e], s!.ci); s!.aperti.add(dove); }
        closeModal({ force: true });
        disegna();
      });
    },
  });
}

/* ---- Saving and taking back ---- */

const avvertiChiusura = (e: BeforeUnloadEvent) => { e.preventDefault(); };

async function importa(quali: Elemento[]): Promise<void> {
  const st = s!;
  st.sessione ??= sessione(st.utente);
  Object.assign(st, { registro: st.sessione.registro, mancati: [], fatti: 0, totale: conta(quali), ferma: false });
  vai('corso');
  window.addEventListener('beforeunload', avvertiChiusura);
  try {
    let diFila = 0;
    for (const e of quali) {
      try {
        // Three in a row without an answer: the connection is gone, the rest waits for a retry.
        if (st.ferma || diFila >= 3 || s !== st) throw new Interrotta();
        await st.sessione.salva(e, () => st.ferma || s !== st);
        diFila = 0;
      } catch (errore) {
        const { status } = errore as { status?: number };
        diFila = errore instanceof Interrotta || status ? diFila : diFila + 1;
        st.mancati.push({ e, frase: errore instanceof Interrotta ? dire('impFermata') : errorSentence(errore) });
      }
      st.fatti += e.n;
      const barra = s === st && corpoPagina?.isConnected ? corpoPagina.querySelector('progress') : null;
      if (barra) { barra.value = st.fatti; corpoPagina!.querySelector('[data-passi]')!.textContent = passi(); }
    }
  } finally {
    window.removeEventListener('beforeunload', avvertiChiusura);
  }
  if (s === st) vai('riepilogo');
}

async function chiediAnnulla(): Promise<void> {
  const st = s!;
  const r = st.registro!;
  let toccati = 0;
  try { toccati = await modificati(r); } catch (errore) { showToast(errorSentence(errore), 'danger'); return; }
  const eventi = r.conti.calendario ?? 0;
  // As in finanze/finestre.ts: the author's check reads the consequences from t(), ours stand in parole.ts.
  const danger = true;
  const si = await confirmModal(dire('impAnnullaT'), {
    danger, confirmLabel: dire('elimina'),
    detail: [dire('impAnnullaS', { n: num(r.creati.length) }), toccati ? dire('impAnnullaMod', { n: num(toccati) }) : '', eventi ? dire('impAnnullaCal', { n: num(eventi) }) : '', r.resta ? dire('impAnnullaResta') : ''].filter(Boolean).join(' '),
  });
  if (!si || st.scena !== 'riepilogo') return;
  // Nothing else can start until it is done; and what was deleted is not there for a retry.
  Object.assign(st, { sessione: null, mancati: [] });
  vai('annullamento');
  window.addEventListener('beforeunload', avvertiChiusura);
  const restano = await annulla(r).finally(() => window.removeEventListener('beforeunload', avvertiChiusura));
  if (s !== st) return;
  if (restano) { vai('riepilogo'); showToast(dire('impAnnullaNo', { n: num(restano) }), 'danger'); return; }
  st.registro = null;
  showToast(dire('impAnnullaOk'), 'success');
  vai('inizio');
}

export function pagina(container: HTMLElement, user: { id: number } | null | undefined, opzioni: Parameters<typeof telaio>[2]): void {
  const utente = Number(user?.id);
  // Another person on the same device starts from nothing.
  if (s?.utente !== utente) {
    s = { utente, scena: 'inizio', elementi: [], esclusi: [], letti: 0, ci: {}, aperti: new Set(), sessione: null, registro: leggiRegistro(utente), mancati: [], fatti: 0, totale: 0, ferma: false };
  }
  corpoPagina = telaio(container, dire('importazione'), opzioni);
  corpoPagina.classList.add('coppia-importa');
  testata();
  disegna();
}
