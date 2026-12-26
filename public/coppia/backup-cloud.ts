/**
 * Module: the encrypted backup to Google Drive (coppia)
 * Purpose: The card in Backup and restore: recovery key, connection, switch and upload. The sentences
 *          of a restore refused for its recovery key are here too.
 * Dependencies: ./parole.ts, /settings/components.ts, /api.js.
 */
import { html, nothing } from 'lit-html';
import { api } from '/api.js';
import { t } from '/i18n.js';
import { bindInstantSwitch, createInfoRow, createRetryState, settingRowTemplate, settingSwitchRowTemplate } from '/settings/components.ts';
import { dateTimeText } from '/utils/date-format.ts';
import { errorSentence, errorSentenceWithDetail, loadErrorSentence } from '/utils/friendly-error.ts';
import { draw, type Markup } from '/utils/lit-draw.ts';
import { safeUrl } from '/utils/safe-url.ts';
import { showToast } from '/utils/toast-show.ts';
import { dire } from './parole.ts';

interface Stato {
  recovery_key: boolean;
  configured: boolean;
  connected: boolean;
  account_email: string | null;
  enabled: boolean;
  scheduled: boolean;
  keep: number;
  last_upload: string | null;
  last_error: string | null;
}

/** Draws a key with its copy button, as the card of the database key does. */
type CampoChiave = (key: string, path: string | null, labelledBy: string) => Markup;

const DRIVE = '/settings/modules/documents?section=documents-storage';

export function montaBackupCloud(container: ParentNode, campoChiave: CampoChiave): Promise<void> {
  const card = document.createElement('div');
  card.className = 'settings-card';
  card.id = 'coppia-backup-cloud';
  container.querySelector('#backup-webdav-card')?.before(card);

  /** The key on screen, until it is confirmed or cancelled: a redraw must not lose it. */
  let nuova: string | null = null;

  const fuoco = (sel: string) => card.querySelector<HTMLElement>(sel)?.focus();

  const errore = (guasto: string) => {
    if (guasto === 'cloud_backup_not_ready') return dire('bkNonPronto');
    return guasto === 'upload_failed' ? dire('bkNonRiuscito') : `${dire('bkNonRiuscito')} (${guasto})`;
  };

  function disegna(stato: Stato) {
    const pronto = stato.recovery_key && stato.connected;
    const collegamento = stato.connected ? stato.account_email ?? dire('bkCollegato') : dire(stato.configured ? 'bkNonCollegato' : 'bkNonConfigurato');
    draw(card, html`<h3 class="settings-card__title">${dire('bkTitolo')}</h3>
      <p class="form-hint">${dire('bkSpiega', { n: String(stato.keep) })}</p>
      <div class="settings-info-grid">
        ${createInfoRow({ label: dire('bkChiave'), value: dire(stato.recovery_key ? 'bkAttiva' : 'bkAssente'), tone: stato.recovery_key ? 'success' : null })}
        ${createInfoRow({ label: 'Google Drive', value: collegamento, tone: stato.connected ? 'success' : null })}
        ${createInfoRow({ label: t('settings.backupWebdavLastUpload'), value: stato.last_upload ? dateTimeText(stato.last_upload) : t('settings.backupWebdavNeverUploaded') })}
        ${stato.scheduled ? nothing : createInfoRow({ label: t('settings.backupSchedulerTitle'), value: dire('bkFermi'), tone: 'warning' })}
        ${stato.last_error ? createInfoRow({ label: t('settings.backupWebdavLastError'), value: errore(stato.last_error), tone: 'danger' }) : nothing}
      </div>
      <div class="row-carrier settings-group">${settingSwitchRowTemplate({
        label: dire('bkAutomatico'), checked: stato.enabled, disabled: !pronto && !stato.enabled,
        description: pronto ? '' : dire('bkServe'), descriptionId: 'coppia-backup-serve',
        attrs: { id: 'coppia-backup-attivo', 'data-instant-save': '' },
      })}</div>
      ${nuova === null ? html`<div class="settings-form-actions">
        <button type="button" class=${stato.recovery_key ? 'btn btn--secondary' : 'btn btn--primary'} id="coppia-backup-crea" @click=${(e: Event) => crea(stato, e.currentTarget as HTMLButtonElement)}>${dire(stato.recovery_key ? 'bkSostituisci' : 'bkCrea')}</button>
        ${stato.connected ? nothing : html`<a class="btn btn--secondary" href=${safeUrl(DRIVE)}>${dire('bkCollega')}</a>`}
        ${pronto ? html`<button type="button" class="btn btn--secondary" id="coppia-backup-carica" @click=${(e: Event) => carica(e.currentTarget as HTMLButtonElement)}>${t('settings.backupWebdavTriggerBtn')}</button>` : nothing}
      </div>` : pannello(stato, nuova)}`);
    bindInstantSwitch(card.querySelector<HTMLInputElement>('#coppia-backup-attivo'), {
      save: async (enabled) => { disegna((await api.put('/backup/cloud/google-drive', { enabled })).data); fuoco('#coppia-backup-attivo'); },
      savedMessage: t('settings.documentStorageSaved'),
    });
  }

  /** The key counts only once it has been pasted back: proof that a copy exists outside the server. */
  function pannello(stato: Stato, chiave: string) {
    return html`<form class="settings-form" novalidate @submit=${(e: Event) => { e.preventDefault(); void conferma(e.currentTarget as HTMLFormElement); }}>
      <h4 id="coppia-backup-nuova">${dire('bkNuova')}</h4>
      <p class="form-hint">${dire('bkConserva')}${stato.recovery_key ? ` ${dire('bkPrecedente')}` : ''}</p>
      <div class="settings-token-output">${campoChiave(chiave, null, 'coppia-backup-nuova')}</div>
      <div class="row-carrier settings-group">${settingRowTemplate({
        label: dire('bkVerifica'), labelFor: 'coppia-backup-verifica', field: true,
        control: html`<input class="form-input" type="text" id="coppia-backup-verifica" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done"
          aria-describedby="coppia-backup-verifica-s coppia-backup-errore" @input=${(e: Event) => (e.currentTarget as HTMLElement).removeAttribute('aria-invalid')} />`,
        extra: html`<p class="form-hint" id="coppia-backup-verifica-s">${dire('bkVerificaS')}</p>`,
      })}</div>
      <p class="form-error" id="coppia-backup-errore" role="alert" hidden></p>
      <div class="settings-form-actions">
        <button type="submit" class="btn btn--primary">${dire('bkConferma')}</button>
        <button type="button" class="btn btn--secondary" @click=${() => { nuova = null; disegna(stato); fuoco('#coppia-backup-crea'); }}>${dire('chiudi')}</button>
      </div>
    </form>`;
  }

  async function crea(stato: Stato, bottone: HTMLButtonElement) {
    bottone.disabled = true;
    try {
      nuova = (await api.get('/backup/cloud/recovery-key/new')).data.key;
      disegna(stato);
      fuoco('.settings-token-output button');
    } catch (err) {
      showToast(errorSentence(err), 'danger');
      bottone.disabled = false;
    }
  }

  async function conferma(form: HTMLFormElement) {
    const campo = form.querySelector<HTMLInputElement>('#coppia-backup-verifica')!;
    const avviso = form.querySelector<HTMLElement>('#coppia-backup-errore')!;
    const bottone = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    // Only the key on screen: a password manager offers the replaced one too.
    const uguale = campo.value.trim().toUpperCase() === nuova;
    avviso.hidden = true;
    bottone.disabled = true;
    try {
      if (!uguale) throw new Error('another key');
      const { data } = await api.put('/backup/cloud/recovery-key', { key: nuova });
      nuova = null;
      disegna(data);
      showToast(dire('bkSalvata'), 'success');
      fuoco('#coppia-backup-crea');
    } catch (err) {
      avviso.textContent = uguale ? errorSentence(err) : dire('bkNonValida');
      avviso.hidden = false;
      bottone.disabled = false;
      if (!uguale) campo.setAttribute('aria-invalid', 'true');
      campo.focus();
    }
  }

  async function carica(bottone: HTMLButtonElement) {
    bottone.disabled = true;
    bottone.textContent = t('settings.backupWebdavTriggering');
    try {
      await api.post('/backup/cloud/google-drive/trigger');
      showToast(dire('bkCaricato'), 'success');
    } catch (err) {
      showToast(errorSentenceWithDetail(err, 'settings.connectionFailedDetail'), 'danger');
    }
    await leggi();
    fuoco('#coppia-backup-carica');
  }

  async function leggi() {
    try {
      disegna((await api.get('/backup/cloud')).data);
    } catch (err) {
      card.replaceChildren(createRetryState({ message: loadErrorSentence(err) ?? t('settings.loadError'), onRetry: leggi }));
    }
  }

  card.parentElement?.addEventListener('coppia:backup', leggi);
  return leggi();
}

/** Why a cloud copy did not open, for the restore form; both ask for the recovery key. */
export const MOTIVI_RECUPERO: Readonly<Record<string, () => string>> = {
  recovery_key_required: () => dire('bkRichiesta'),
  recovery_key_wrong: () => dire('bkErrata'),
};

/** The hint under the key field: a cloud copy asks for another key than a foreign backup. */
export const indizioChiave = (reason: string | undefined): string | null => (reason && Object.hasOwn(MOTIVI_RECUPERO, reason) ? dire('bkIndizio') : null);
