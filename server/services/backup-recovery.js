/**
 * Module: Backup recovery key
 * Purpose: Seal a backup for a cloud target with age (post-quantum hybrid
 *          ML-KEM-768 + X25519 recipient) and open it again for a restore.
 *          The server stores the public recipient only: whoever has the server
 *          or the cloud account cannot open the copies, the recovery key can.
 *
 *          Inside the age file: one line of JSON (`format`, `databaseKey`),
 *          then the database file as it is. So the recovery key alone is enough
 *          on a new server, and without Yuvomi
 *          `age -d -i key.txt FILE | tail -n +2` returns the database.
 * Dependencies: age-encryption, server/utils/backup-status.js
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { Decrypter, Encrypter, generateIdentity, identityToRecipient } from 'age-encryption';
import { BACKUP_RECIPIENT_KEY } from '../utils/backup-status.js';

const FORMAT = 'yuvomi-backup-1';
const AGE_MAGIC = Buffer.from('age-encryption.org/v1\n');
// Only the post-quantum identity: age also reads the older X25519 one.
const RECOVERY_KEY_RE = /^AGE-SECRET-KEY-PQ-1[A-Z0-9]+$/;

/** @param {string} message @param {string} reason @param {unknown} [cause] */
function reasoned(message, reason, cause) {
  return Object.assign(new Error(message, { cause }), { reason });
}

/** @param {string} text */
const cleanKey = (text) => text.trim().toUpperCase();

/**
 * The public half stored on this server, or null.
 * @param {import('../authorize/index.ts').Database} db
 * @returns {string | null}
 */
export function getRecipient(db) {
  const row = /** @type {{ value: string } | undefined} */ (
    db.prepare('SELECT value FROM sync_config WHERE key = ?').get(BACKUP_RECIPIENT_KEY));
  return row?.value || null;
}

/** A fresh recovery key. It is not stored: it counts once it comes back through saveRecoveryKey(). */
export function createRecoveryKey() {
  return generateIdentity();
}

/**
 * Store the public half of a recovery key. The key itself is asked for, so
 * that a copy lost on the way shows now and not at the restore.
 * @param {import('../authorize/index.ts').Database} db
 * @param {string} key
 */
export async function saveRecoveryKey(db, key) {
  const identity = cleanKey(key);
  let recipient;
  try {
    if (!RECOVERY_KEY_RE.test(identity)) throw new Error('not a post-quantum age identity');
    recipient = await identityToRecipient(identity);
  } catch (cause) {
    throw reasoned('This is not a recovery key.', 'recovery_key_invalid', cause);
  }
  db.prepare(`
    INSERT INTO sync_config (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value,
                                   updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  `).run(BACKUP_RECIPIENT_KEY, recipient);
}

/**
 * A backup file as it goes to a cloud target, or null without a recovery key.
 * @param {import('../authorize/index.ts').Database} db
 * @param {string} filePath
 * @returns {Promise<{ name: string, buffer: Buffer } | null>}
 */
export async function sealBackup(db, filePath) {
  const recipient = getRecipient(db);
  if (!recipient) return null;
  const head = JSON.stringify({ format: FORMAT, databaseKey: process.env.DB_ENCRYPTION_KEY || '' });
  const encrypter = new Encrypter();
  encrypter.addRecipient(recipient);
  const sealed = await encrypter.encrypt(Buffer.concat([Buffer.from(`${head}\n`), await fs.readFile(filePath)]));
  return { name: `${path.basename(filePath)}.age`, buffer: Buffer.from(sealed) };
}

/** @param {Buffer} file */
export function isSealedBackup(file) {
  return file.subarray(0, AGE_MAGIC.length).equals(AGE_MAGIC);
}

/**
 * Open a sealed backup: the database file and the key it is encrypted with
 * (null for a plain one). Every refusal carries a `reason` for the restore dialog.
 * @param {Buffer} file
 * @param {string | null} key
 * @returns {Promise<{ database: Buffer, databaseKey: Buffer | null }>}
 */
export async function openSealedBackup(file, key) {
  if (!key) throw reasoned('This backup needs its recovery key (X-Backup-Key).', 'recovery_key_required');
  const wrong = 'The recovery key does not open this backup.';
  const decrypter = new Decrypter();
  try {
    decrypter.addIdentity(cleanKey(key));
  } catch (cause) {
    throw reasoned(wrong, 'recovery_key_wrong', cause);
  }
  let content;
  try {
    content = Buffer.from(await decrypter.decrypt(file));
  } catch (cause) {
    if (/no identity matched/.test(String(/** @type {Error} */ (cause)?.message))) {
      throw reasoned(wrong, 'recovery_key_wrong', cause);
    }
    throw reasoned('The backup file is damaged or incomplete.', 'backup_corrupt', cause);
  }
  const end = content.indexOf(0x0a);
  let head;
  try {
    head = JSON.parse(content.toString('utf8', 0, end));
  } catch { /* not ours, answered below */ }
  if (head?.format !== FORMAT || typeof head.databaseKey !== 'string') {
    throw reasoned('The encrypted file is not a Yuvomi backup.', 'backup_not_yuvomi');
  }
  return {
    database: content.subarray(end + 1),
    databaseKey: head.databaseKey ? Buffer.from(head.databaseKey, 'utf8') : null,
  };
}
