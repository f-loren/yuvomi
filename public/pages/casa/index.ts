/**
 * Module: the page "Casa" of the new interface (coppia)
 * Purpose: The features of the home as grouped two-column tiles, respecting the family module order.
 * Dependencies: coppia/zona.ts, coppia/pezzi.ts, coppia/parole.ts, /shell/modules.ts.
 */
import { html } from 'lit-html';
import { dire, type Voce } from '/coppia/parole.ts';
import { riquadri, type Riga } from '/coppia/pezzi.ts';
import { cerca, righeFunzioni, telaio } from '/coppia/zona.ts';
import { moduleOrder } from '/shell/modules.ts';

const CUCINA_KEYS = ['kitchen', 'meals', 'recipes', 'pantry'];

const GRUPPI: readonly { titolo: Voce; id: readonly string[] }[] = [
  { titolo: 'organizzazione', id: ['tasks', 'notes', 'schedule', 'documents'] },
  { titolo: 'cucinaSpesa', id: ['kitchen', 'shopping'] },
  { titolo: 'abitazione', id: ['housekeeping', 'waste', 'inventory'] },
  { titolo: 'persone', id: ['contacts', 'birthdays', 'health', 'rewards'] },
];

function rankInOrder(id: string, order: string[]): number {
  const keys = id === 'kitchen' ? CUCINA_KEYS : [id];
  const hits = keys.map((k) => order.indexOf(k)).filter((i) => i >= 0);
  return hits.length ? Math.min(...hits) : Number.MAX_SAFE_INTEGER;
}

export function render(container: HTMLElement): void {
  const righe = righeFunzioni('casa');
  const corpo = telaio(container, dire('casa'), {
    mode: 'reading',
    corpo: html`${cerca()}${righe.length ? '' : html`<div class="card"><div class="empty"><p class="empty-t">${dire('nessuna')}</p></div></div>`}`,
  });
  if (!righe.length) return;

  const order = moduleOrder();
  const byId = new Map(righe.map((r) => [r.id ?? '', r]));
  const usati = new Set<string>();
  const parti: HTMLElement[] = [];

  for (const g of GRUPPI) {
    const items = g.id
      .map((id) => byId.get(id))
      .filter((r): r is Riga => Boolean(r));
    if (!items.length) continue;
    for (const item of items) usati.add(item.id ?? '');
    if (order.length) {
      items.sort((a, b) => rankInOrder(a.id ?? '', order) - rankInOrder(b.id ?? '', order));
    }
    parti.push(riquadri(dire(g.titolo), items));
  }

  const altri = righe.filter((r) => !usati.has(r.id ?? ''));
  if (altri.length) {
    if (order.length) {
      altri.sort((a, b) => rankInOrder(a.id ?? '', order) - rankInOrder(b.id ?? '', order));
    }
    parti.push(riquadri(dire('altreFunzioni'), altri));
  }

  corpo.append(...parti);
  window.lucide?.createIcons({ el: corpo });
}
