/**
 * Module: the entries of a zip file (coppia)
 * Purpose: Lists a zip from its central directory and inflates one entry at a time, so that a large
 *          Takeout never stands in memory as a whole. The browser does the inflating.
 * Dependencies: none (DecompressionStream).
 */
export type Guasto = 'zipRotto' | 'zipBrowser';

/** A zip that cannot be read; `motivo` is the word the page shows. */
export class ErroreZip extends Error {
  readonly motivo: Guasto;
  constructor(motivo: Guasto) { super(motivo); this.motivo = motivo; }
}

export interface VoceZip { nome: string; peso: number; leggi: () => Promise<Uint8Array<ArrayBuffer>> }

const FINE = 0x06054b50;
const FINE64 = 0x07064b50;
const CENTRALE = 0x02014b50;
const LOCALE = 0x04034b50;
const PIENO = 0xffffffff;

const pezzo = async (file: Blob, da: number, a: number) => {
  if (da < 0 || a > file.size || a < da) throw new ErroreZip('zipRotto');
  return new DataView(await file.slice(da, a).arrayBuffer());
};
const grande = (v: DataView, i: number) => Number(v.getBigUint64(i, true));

/** Where the list of entries stands: { da, lungo, voci }. */
async function indice(file: Blob) {
  // The closing record is the last thing in the file, behind it only a comment of 64 KiB at most.
  const inizio = Math.max(0, file.size - 65557);
  const coda = await pezzo(file, inizio, file.size);
  let i = coda.byteLength - 22;
  while (i >= 0 && coda.getUint32(i, true) !== FINE) i -= 1;
  if (i < 0) throw new ErroreZip('zipRotto');
  let voci = coda.getUint16(i + 10, true);
  let lungo = coda.getUint32(i + 12, true);
  let da = coda.getUint32(i + 16, true);
  if (i >= 20 && coda.getUint32(i - 20, true) === FINE64) {
    const qui = grande(coda, i - 20 + 8);
    const largo = await pezzo(file, qui, qui + 56);
    voci = grande(largo, 32); lungo = grande(largo, 40); da = grande(largo, 48);
  }
  return { da, lungo, voci };
}

async function gonfia(file: Blob, metodo: number, da: number, compresso: number, peso: number): Promise<Uint8Array<ArrayBuffer>> {
  const testa = await pezzo(file, da, da + 30);
  if (testa.getUint32(0, true) !== LOCALE) throw new ErroreZip('zipRotto');
  const inizio = da + 30 + testa.getUint16(26, true) + testa.getUint16(28, true);
  if (inizio + compresso > file.size) throw new ErroreZip('zipRotto');
  const corpo = file.slice(inizio, inizio + compresso);
  if (metodo === 0) return new Uint8Array(await corpo.arrayBuffer());
  if (metodo !== 8) throw new ErroreZip('zipRotto');
  // Never more than the size the list declares: a crafted entry cannot fill the memory.
  const tutto = new Uint8Array(peso);
  let fatti = 0;
  try {
    const flusso = corpo.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    for (let r = await flusso.read(); !r.done; r = await flusso.read()) {
      tutto.set(r.value, fatti);
      fatti += r.value.length;
    }
  } catch {
    throw new ErroreZip('zipRotto');
  }
  if (fatti !== peso) throw new ErroreZip('zipRotto');
  return tutto;
}

export async function apriZip(file: Blob): Promise<VoceZip[]> {
  try { new DecompressionStream('deflate-raw'); } catch { throw new ErroreZip('zipBrowser'); }
  const { da, lungo, voci } = await indice(file);
  const v = await pezzo(file, da, da + lungo);
  const out: VoceZip[] = [];
  let i = 0;
  for (let n = 0; n < voci; n += 1) {
    if (i + 46 > v.byteLength || v.getUint32(i, true) !== CENTRALE) throw new ErroreZip('zipRotto');
    const cifrato = v.getUint16(i + 8, true) & 1;
    const metodo = v.getUint16(i + 10, true);
    let compresso = v.getUint32(i + 20, true);
    let peso = v.getUint32(i + 24, true);
    const [nomeL, extraL, notaL] = [28, 30, 32].map((x) => v.getUint16(i + x, true));
    let dove = v.getUint32(i + 42, true);
    const extraDa = i + 46 + nomeL;
    if (extraDa + extraL + notaL > v.byteLength) throw new ErroreZip('zipRotto');
    const nome = new TextDecoder().decode(new Uint8Array(v.buffer, i + 46, nomeL));
    // Zip64: the fields that did not fit stand in the extra field, in this order.
    for (let x = extraDa; x + 4 <= extraDa + extraL; x += 4 + v.getUint16(x + 2, true)) {
      if (v.getUint16(x, true) !== 1) continue;
      let y = x + 4;
      if (peso === PIENO) { peso = grande(v, y); y += 8; }
      if (compresso === PIENO) { compresso = grande(v, y); y += 8; }
      if (dove === PIENO) dove = grande(v, y);
    }
    i = extraDa + extraL + notaL;
    if (nome.endsWith('/')) continue;
    out.push({ nome, peso, leggi: () => (cifrato ? Promise.reject(new ErroreZip('zipRotto')) : gonfia(file, metodo, dove, compresso, peso)) });
  }
  return out;
}
