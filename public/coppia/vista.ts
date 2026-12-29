/**
 * Module: the interface of the fork (coppia)
 * Purpose: theme-init.js marks the page before the first paint; the fork's code asks here. Without
 *          the mark (the author's Node tests) every hook answers as the author wrote it.
 *          Everything the fork adds lives in public/coppia/; the author's files carry only short
 *          hooks marked "coppia".
 * Dependencies: none.
 */
export const vistaNuova = (): boolean => globalThis.document?.documentElement?.dataset?.vista === 'nuova';

/** The five sections stand for someone who has settings: not a guest, not a wall display. */
export const conSezioni = (items: { module: string }[]): boolean => vistaNuova() && items.some((item) => item.module === 'settings');

/** "New entry" of the search means the ledger: the bare money address opens Finanze. */
export const rottaNuova = (rotta: string): string => (vistaNuova() && rotta === '/budget' ? '/budget?tab=budget' : rotta);
