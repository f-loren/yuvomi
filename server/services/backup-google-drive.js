/**
 * Module: Google Drive backup target
 * Purpose: Upload each backup, sealed with the recovery key, to the folder
 *          Yuvomi/Backups of the Google account connected for documents.
 *          Never without a recovery key.
 * Dependencies: server/services/google-drive-storage.js (connection),
 *               server/services/backup-recovery.js (encryption)
 */

import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { createLogger } from '../logger.js';
import { BACKUP_DRIVE_ENABLED_KEY } from '../utils/backup-status.js';
import { remoteFailure } from '../utils/http.js';
import { getRecipient, sealBackup } from './backup-recovery.js';
import * as googleDrive from './google-drive-storage.js';

const log = createLogger('BackupGoogleDrive');

const LAST_UPLOAD = 'backup_drive_last_upload';
const LAST_ERROR = 'backup_drive_last_error';
/** Copies kept in Drive, about a month of nightly backups. */
export const KEEP = 30;
const BACKUP_NAME_RE = /^yuvomi-backup-\d{4}-\d{2}-\d{2}T[\d-]+Z\.db\.age$/;
// A call that never answers would hide the failure and hold up every later restore.
const CALL_MS = 60_000;
/** For the whole file, so that a slow home line still gets through. */
const UPLOAD_MS = 30 * 60_000;

/**
 * @template T
 * @param {number} ms
 * @param {(signal: AbortSignal) => Promise<T>} work
 * @returns {Promise<T>}
 */
async function within(ms, work) {
  const stop = new AbortController();
  /** @type {NodeJS.Timeout | undefined} */
  let timer;
  try {
    return await Promise.race([work(stop.signal), new Promise((_resolve, reject) => {
      timer = setTimeout(() => {
        const late = new DOMException('Google Drive did not answer in time.', 'TimeoutError');
        reject(late);
        stop.abort(late);
      }, ms);
    })]);
  } finally {
    clearTimeout(timer);
  }
}

/** The push text for a failed upload; the local backup exists, so the scheduler's own sentence would be wrong. */
const PUSH_BODY = {
  it: 'Il backup su Google Drive non è riuscito; la copia sul server è stata creata. Il motivo è in {path}.',
  ru: 'Резервная копия в Google Drive не загружена; копия на сервере создана. Причина указана в разделе {path}.',
  en: 'The backup to Google Drive failed; the copy on the server was created. The reason is in {path}.',
};

/** @param {string} locale @param {string} path */
export function failurePushBody(locale, path) {
  const language = /** @type {keyof typeof PUSH_BODY} */ (locale.split('-')[0]);
  return (PUSH_BODY[language] ?? PUSH_BODY.en).replace('{path}', path);
}

/** @param {import('../authorize/index.ts').Database} db @param {string} key */
function cfgGet(db, key) {
  return /** @type {{ value: string } | undefined} */ (
    db.prepare('SELECT value FROM sync_config WHERE key = ?').get(key))?.value ?? null;
}

/** @param {import('../authorize/index.ts').Database} db @param {string} key @param {string} value */
function cfgSet(db, key, value) {
  db.prepare(`
    INSERT INTO sync_config (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value,
                                   updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  `).run(key, value);
}

/** @param {import('../authorize/index.ts').Database} db */
export function isEnabled(db) {
  return cfgGet(db, BACKUP_DRIVE_ENABLED_KEY) === '1';
}

/** @param {import('../authorize/index.ts').Database} db @param {boolean} enabled */
export function setEnabled(db, enabled) {
  if (enabled) assertReady(db);
  cfgSet(db, BACKUP_DRIVE_ENABLED_KEY, enabled ? '1' : '0');
}

/** @param {import('../authorize/index.ts').Database} db */
export function getStatus(db) {
  const { configured, connected, account_email } = googleDrive.getStatus(db);
  return {
    recovery_key: getRecipient(db) !== null,
    configured,
    connected,
    account_email,
    enabled: isEnabled(db),
    keep: KEEP,
    last_upload: cfgGet(db, LAST_UPLOAD),
    last_error: cfgGet(db, LAST_ERROR) || null,
  };
}

/** @param {import('../authorize/index.ts').Database} db */
function assertReady(db) {
  if (getRecipient(db) && googleDrive.getStatus(db).connected) return;
  throw Object.assign(new Error('The Drive backup needs a recovery key and a connected Google account.'),
    { reason: 'cloud_backup_not_ready' });
}

/**
 * Upload a local backup and delete the oldest copies beyond KEEP.
 * @param {import('../authorize/index.ts').Database} db
 * @param {string} filePath
 */
export async function uploadBackup(db, filePath) {
  try {
    assertReady(db);
    const sealed = /** @type {{ name: string, buffer: Buffer }} */ (await sealBackup(db, filePath));
    const { drive } = googleDrive.openUploadConnection(db);
    const folder = await within(CALL_MS, () => googleDrive.ensureFolder(drive, 'Backups'));
    const { data } = await within(UPLOAD_MS, (signal) => drive.files.create({
      requestBody: { name: sealed.name, parents: [folder.id] },
      media: { mimeType: 'application/octet-stream', body: Readable.from([sealed.buffer]) },
      fields: 'id,md5Checksum',
    }, { signal }));
    if (data.md5Checksum !== createHash('md5').update(sealed.buffer).digest('hex')) {
      throw new Error('Google Drive stored a different file than the one sent.');
    }
    cfgSet(db, LAST_UPLOAD, new Date().toISOString());
    cfgSet(db, LAST_ERROR, '');
    log.info(`Backup uploaded to Google Drive: ${sealed.name}`);
    await rotate(drive, folder.id, data.id);
  } catch (err) {
    log.error('Google Drive backup failed (the local backup is intact):', err);
    // The class only, never Google's text (Phase 0 section H).
    const reason = /** @type {{ reason?: string }} */ (err)?.reason;
    cfgSet(db, LAST_ERROR, reason ?? remoteFailure(err)?.detail ?? 'upload_failed');
    throw err;
  }
}

/** A failed rotation leaves a copy too many, never an error: the upload has succeeded. */
async function rotate(/** @type {any} */ drive, /** @type {string} */ folderId, /** @type {string | null | undefined} */ freshId) {
  try {
    const { data } = await within(CALL_MS, (signal) => drive.files.list({
      q: `'${folderId}' in parents and trashed = false`,
      spaces: 'drive',
      fields: 'files(id,name)',
      orderBy: 'name desc',
      pageSize: 1000,
    }, { signal }));
    const old = (data.files ?? [])
      .filter((/** @type {{ name: string }} */ f) => BACKUP_NAME_RE.test(f.name))
      .sort((/** @type {{ name: string }} */ a, /** @type {{ name: string }} */ b) => (a.name < b.name ? 1 : -1))
      .slice(KEEP)
      .filter((/** @type {{ id: string }} */ f) => f.id !== freshId);
    for (const file of old) await within(CALL_MS, (signal) => drive.files.delete({ fileId: file.id }, { signal }));
  } catch (err) {
    log.warn('Could not remove old backups from Google Drive:', err);
  }
}
