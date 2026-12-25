/**
 * Module: one booking, sent once (coppia)
 * Purpose: A second tap does nothing while the first runs. When the answer is lost nobody knows
 *          whether the server has booked: the same key and the same body go out again, and the server
 *          (server/middleware/idempotency.js) answers with the first booking instead of a second one.
 *          The form stays locked until then, so that body and key cannot part.
 * Dependencies: /utils/health-meds.ts (the key and which failures are uncertain).
 */
import { doseOutcomeUnknown, randomIdempotencyKey } from '/utils/health-meds.ts';

export type Esito<T> = { stato: 'fatto'; dato: T } | { stato: 'occupato' } | { stato: 'incerto'; errore: unknown } | { stato: 'rifiutato'; errore: unknown };

export function tentativo<T>(invia: (corpo: unknown, chiave: string) => Promise<{ data?: T } | null>) {
  let occupato = false;
  let aperto: { chiave: string; corpo: unknown } | null = null;
  return {
    /** An uncertain attempt is waiting: only the same one may go out. */
    inSospeso: () => aperto !== null,
    async manda(corpo: unknown): Promise<Esito<T>> {
      if (occupato) return { stato: 'occupato' };
      occupato = true;
      const questo = aperto ?? { chiave: randomIdempotencyKey(), corpo };
      try {
        const risposta = await invia(questo.corpo, questo.chiave);
        // A 200 whose body broke off arrives as null: booked perhaps, read nothing.
        if (!risposta?.data) throw Object.assign(new Error('The booking answered without a readable body.'), { status: 0 });
        aperto = null;
        return { stato: 'fatto', dato: risposta.data };
      } catch (errore) {
        const { status } = (errore ?? {}) as { status?: number };
        // Signed out on the retry: that says nothing about the first attempt.
        const incerto = status === undefined || doseOutcomeUnknown({ status, data: (errore as { data?: { reason?: string } }).data })
          || (aperto !== null && (status === 401 || status === 403));
        aperto = incerto ? questo : null;
        return { stato: incerto ? 'incerto' : 'rifiutato', errore };
      } finally {
        occupato = false;
      }
    },
  };
}
