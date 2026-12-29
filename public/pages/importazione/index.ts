/**
 * Module: the page "Importazione" of the new interface (coppia)
 * Purpose: One place for files of every kind, reached from Impostazioni.
 * Dependencies: coppia/importa/ (reading, saving, the page itself).
 */
import { pagina } from '/coppia/importa/pagina.ts';

export function render(container: HTMLElement, { user }: { user?: { id: number } | null } = {}): void {
  pagina(container, user, { mode: 'reading' });
}
