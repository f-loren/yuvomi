/**
 * Module: the photos of a note (coppia)
 * Purpose: An imported photo stands in Documents, and the note ends with a link to it. The notes page
 *          shows those links as pictures; everywhere else they stay links that work.
 * Dependencies: /utils/lit-draw.ts, ../parole.ts, ../vista.ts.
 */
import { html, nothing } from 'lit-html';
import type { Markup } from '/utils/lit-draw.ts';
import { elementsOf } from '/utils/lit-draw.ts';
import { attachOverlay } from '/utils/overlay-history.ts';
import { safeUrl } from '/utils/safe-url.ts';
import { dire } from '../parole.ts';
import { vistaNuova } from '../vista.ts';

// Only our own words, in the three languages: a link written by hand stays a link. Whatever the
// host: the address of the installation can change.
const RIGA = /^\[(?:Foto|Фото|Photo) \d+\]\((?:https?:\/\/[^\s)/]+)?\/documents\?open=(\d+)\)$/;

export const collegamento = (n: number, id: number): string => `[${dire('impFoto', { n: String(n) })}](${location.origin}/documents?open=${id})`;

/** The text without the links to photos at its end, and the documents they name. The lines before keep their numbers. */
export function separaFoto(testo: string | null | undefined): { testo: string; foto: number[] } {
  const righe = String(testo ?? '').split('\n');
  const foto: number[] = [];
  let fine = righe.length;
  for (; fine > 0; fine -= 1) {
    const riga = righe[fine - 1].trim();
    const id = RIGA.exec(riga)?.[1];
    if (id) foto.unshift(Number(id));
    else if (riga) break;
  }
  return foto.length ? { testo: righe.slice(0, fine).join('\n'), foto } : { testo: String(testo ?? ''), foto };
}

/** For the pages of the author: without the new interface the note stays as it is. */
export const notaSenzaFoto = (testo: string | null | undefined) => (vistaNuova() ? separaFoto(testo) : { testo: String(testo ?? ''), foto: [] });

export const contaFoto = (n: number): Markup => (n ? html`<p class="coppia-conta"><i data-lucide="image" aria-hidden="true"></i>${dire('impFotoN', { n: String(n) })}</p>` : nothing);

function apri(id: number, nome: string): void {
  const [f] = elementsOf(html`<dialog class="coppia-visore" aria-label=${nome}>
    <button type="button" aria-label=${dire('impChiudi')}><i data-lucide="x" aria-hidden="true"></i></button>
    <img src=${safeUrl(indirizzo(id))} alt=${nome}></dialog>`) as [HTMLDialogElement];
  document.body.append(f);
  attachOverlay(f, () => f.close());
  // The note below listens for Escape too: this one closes only the photo.
  f.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); f.close(); } });
  f.addEventListener('click', () => f.close());
  f.addEventListener('close', () => f.remove());
  f.showModal();
}

const indirizzo = (id: number) => `/api/v1/documents/${id}/preview`;

/** The pictures under an open note. */
// shortcut: each picture loads the whole stored file (2400 px at most), upgrade when the server has thumbnails.
export function miniature(foto: number[]): Markup {
  if (!foto.length) return nothing;
  const nome = (i: number) => dire('impFotoDi', { n: String(i + 1), tot: String(foto.length) });
  return html`<div class="pz"><div class="miniature piena coppia-miniature">${foto.map((id, i) => html`<button type="button" class="miniatura" aria-label=${nome(i)}
    @click=${() => apri(id, nome(i))}><img src=${safeUrl(indirizzo(id))} alt="" loading="lazy" decoding="async" @error=${(e: Event) => {
      // Deleted, or not shared with who reads: no broken picture, nothing to open.
      const img = e.target as HTMLElement;
      img.closest('button')!.disabled = true;
      img.replaceWith(...elementsOf(html`<span class="miniatura-vuota">${dire('impFotoNo')}</span>`));
    }}></button>`)}</div></div>`;
}
