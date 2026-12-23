/**
 * Module: who paid, as a colour (coppia)
 * Purpose: In the simple view the dot of a shared expense is the payer's colour, the same as in
 *          the calendar; the name stands beside it. Off: null, the author's category dot.
 * Dependencies: utils/color.ts.
 */
import { html } from 'lit-html';
import { safeHexColor } from '/utils/color.ts';
import type { Markup } from '/utils/lit-draw.ts';
import { vistaSemplice } from './vista.ts';

export function puntoPersona(spesa: { payer_id?: number }, membri: { user_id?: number; avatar_color?: string | null }[]): Markup | null {
  const chi = vistaSemplice() && membri.find((m) => m.user_id === spesa.payer_id);
  return chi ? html`<span class="budget-entry__indicator budget-entry__indicator--expenses split-expense__dot" aria-hidden="true" style=${`--entry-color:${safeHexColor(chi.avatar_color)}`}></span>` : null;
}
