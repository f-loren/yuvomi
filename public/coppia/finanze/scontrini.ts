/**
 * Module: the receipts of an expense (coppia)
 * Purpose: Photo or PDF chosen in the dialog, sent to Documents when the expense is saved. Each file is
 *          a booking of its own (./tentativo.ts), so a retry stores it once; the author's field sends
 *          it without a key. A photo is made smaller first: phones exceed the limit of the server.
 * Dependencies: /api.js, /utils/module-access.ts (the right to Documents), ./tentativo.ts.
 */
import { html, nothing } from 'lit-html';
import { api } from '/api.js';
import { t } from '/i18n.js';
import { draw } from '/utils/lit-draw.ts';
import type { Markup } from '/utils/lit-draw.ts';
import { mayWritePath, pathAccess } from '/utils/module-access.ts';
import { maxUploadBytes, maxUploadMb } from '/utils/upload-limit.ts';
import { dire } from '../parole.ts';
import type { Allegato } from './conto.ts';
import { tentativo } from './tentativo.ts';

const TIPI = 'image/jpeg,image/png,image/webp,application/pdf';
/** Enough to read the small print of a long receipt. */
const LATO = 2400;

interface Scelto { nome: string; id?: number; contenuto?: string; una?: ReturnType<typeof tentativo<{ id: number }>> }

export const leggi = (file: Blob): Promise<string> => new Promise((si, no) => {
  const lettore = new FileReader();
  lettore.onload = () => si(String(lettore.result));
  lettore.onerror = () => no(lettore.error);
  lettore.readAsDataURL(file);
});

/** A photo as JPEG within LATO; anything else, and what the browser cannot decode, as it is. */
export async function contenutoDi(file: File): Promise<string> {
  const foto = file.type.startsWith('image/') ? await createImageBitmap(file).catch(() => null) : null;
  if (!foto) return leggi(file);
  const scala = Math.min(1, LATO / Math.max(foto.width, foto.height));
  const tela = document.createElement('canvas');
  tela.width = Math.round(foto.width * scala);
  tela.height = Math.round(foto.height * scala);
  const mano = tela.getContext('2d')!;
  // A transparent PNG would turn black in a JPEG.
  mano.fillStyle = 'white';
  mano.fillRect(0, 0, tela.width, tela.height);
  mano.drawImage(foto, 0, 0, tela.width, tela.height);
  foto.close();
  const piccola = tela.toDataURL('image/jpeg', 0.85);
  return piccola.length < file.size * 4 / 3 || file.size > maxUploadBytes() ? piccola : leggi(file);
}

export const peso = (dati: string) => (dati.length - dati.indexOf(',') - 1) * 3 / 4 - (/=*$/.exec(dati.slice(-2))![0].length);

/** A photo sent as JPEG is called one. */
export const nomeFile = (nome: string, contenuto: string) => (contenuto.startsWith('data:image/jpeg') ? nome.replace(/\.(png|webp|jpeg)$/i, '.jpg') : nome).slice(-200);

export function scontrini(presenti: Allegato[] | null | undefined) {
  const scelti: Scelto[] = (presenti ?? []).map((a) => ({ nome: a.name || a.original_name || '?', id: a.document_id }));
  const scrive = mayWritePath('/documents');
  const campo: Markup | typeof nothing = pathAccess('/documents') === 'none' || !(scrive || scelti.length) ? nothing : html`<div class="coppia-scontrini">
    <span class="form-label" id="coppia-allegati">${dire('allegati')}</span>
    <ul aria-labelledby="coppia-allegati"></ul>
    <input type="hidden" name="receipts">
    ${scrive ? html`<button type="button" class="btn btn--secondary">${dire('allega')}</button>
      <input type="file" class="sr-only" accept="${TIPI}" multiple aria-labelledby="coppia-allegati" tabindex="-1">
      <p class="form-hint">${dire('allegaS', { mb: String(maxUploadMb()) })}</p>` : nothing}
  </div>`;
  let cambiati = false;
  /** The photos still being made smaller, and how many files have been refused. */
  let pronti: Promise<void> = Promise.resolve();
  let rifiutati = 0;
  return {
    campo: campo as Markup | typeof nothing,
    pronto(form: HTMLFormElement, avvisa: (testo: string) => void): void {
      const elenco = form.querySelector<HTMLElement>('.coppia-scontrini ul');
      const scelta = form.querySelector<HTMLInputElement>('.coppia-scontrini [type="file"]');
      const bottone = form.querySelector<HTMLElement>('.coppia-scontrini > .btn');
      if (!elenco) return;
      // Counted by the dialog as a field: closing asks before a receipt is lost.
      const segno = form.querySelector<HTMLInputElement>('.coppia-scontrini [name="receipts"]')!;
      const mostra = () => {
        segno.value = scelti.map((s) => s.id ?? s.nome).join('|');
        elenco.hidden = !scelti.length;
        draw(elenco, html`${scelti.map((s) => html`<li><span>${s.nome}</span><button type="button" class="btn btn--ghost" aria-label="${dire('togli', { nome: s.nome })}"
          @click=${() => { scelti.splice(scelti.indexOf(s), 1); cambiati = true; mostra(); (bottone ?? form.querySelector<HTMLElement>('[name="title"]'))?.focus(); }}><i data-lucide="x" class="icon-md" aria-hidden="true"></i></button></li>`)}`);
      };
      bottone?.addEventListener('click', () => scelta!.click());
      // The picker closed without a choice: its `cancel` would reach the dialog and close it.
      scelta?.addEventListener('cancel', (e) => e.stopPropagation());
      scelta?.addEventListener('change', () => {
        const file = [...scelta.files ?? []];
        scelta.value = '';
        avvisa('');
        pronti = pronti.then(async () => {
          const rifiuti: string[] = [];
          for (const f of file) {
            const contenuto = TIPI.includes(f.type || '?') ? await contenutoDi(f).catch(() => '') : '';
            if (!contenuto) rifiuti.push(dire('nonLeggibile', { nome: f.name }));
            else if (peso(contenuto) > maxUploadBytes()) rifiuti.push(dire('troppoGrande', { nome: f.name, mb: String(maxUploadMb()) }));
            else { scelti.push({ nome: f.name, contenuto }); cambiati = true; }
          }
          rifiutati += rifiuti.length;
          if (rifiuti.length) avvisa(rifiuti.join(' '));
          mostra();
        });
      });
      mostra();
    },
    /** Sends what is new; the ids for the expense, undefined when nothing was touched, null when a file was refused while waiting. Throws at the first refusal. */
    async carica(titolo: string, form: HTMLFormElement): Promise<number[] | undefined | null> {
      const prima = rifiutati;
      await pronti;
      if (rifiutati !== prima) return null;
      if (!cambiati) return undefined;
      for (const s of scelti) {
        // Closed meanwhile: what is left would only fill Documents.
        if (!form.isConnected) return null;
        if (s.id) continue;
        s.una ??= tentativo<{ id: number }>((corpo, chiave) => api.post('/documents', corpo, { headers: { 'Idempotency-Key': chiave } }));
        const esito = await s.una.manda({
          name: titolo, original_name: nomeFile(s.nome, s.contenuto!), description: '',
          category: 'finance', visibility: 'family', status: 'active', allowed_member_ids: [], content_data: s.contenuto,
          folder_key: 'splitExpenses', folder_name: t('documents.splitExpensesFolder'),
        });
        if (esito.stato === 'fatto') { s.id = esito.dato.id; delete s.contenuto; }
        else if ('errore' in esito) throw esito.errore;
      }
      return scelti.map((s) => s.id!);
    },
  };
}
