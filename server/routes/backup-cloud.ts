/**
 * Module: Encrypted cloud backup routes
 * Purpose: Admin-only recovery key and Google Drive backup target.
 * Dependencies: server/services/backup-recovery.js, server/services/backup-google-drive.js
 */

// @ts-expect-error express 5 ships no type declarations (TS7016)
import express from 'express';
import path from 'node:path';
import { validateRequest } from '../api/validate-request.ts';
import { requireAdmin } from '../auth.js';
import { requireAppoint } from '../middleware/require-admin.js';
import { get as getDb } from '../db.js';
import { createLocalBackup, getStatus as getSchedulerStatus } from '../services/backup-scheduler.js';
import * as driveBackup from '../services/backup-google-drive.js';
import { createRecoveryKey, saveRecoveryKey } from '../services/backup-recovery.js';
import { HttpError } from '../utils/http-error.js';
import { isLocalFailure, remoteFailure } from '../utils/http.js';

const router = express.Router();

/** A refusal with a `reason` is a 400 with that reason; anything else goes on unchanged. */
function refusal(cause: unknown) {
  const err = cause as (Error & { reason?: string }) | null;
  return err?.reason ? new HttpError(400, err.message, { reason: err.reason, cause: err }) : err;
}

/** `scheduled`: without the server's schedule the switch alone uploads nothing. */
const status = (db: ReturnType<typeof getDb>) => ({ ...driveBackup.getStatus(db), scheduled: getSchedulerStatus(db).running });

router.get('/', requireAdmin, validateRequest(), (_req: any, res: any) => {
  res.json({ data: status(getDb()) });
});

// GET on purpose: a POST answer can be kept for a day under its Idempotency-Key, and this one holds a private key.
router.get('/recovery-key/new', requireAdmin, validateRequest(), async (_req: any, res: any) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ data: { key: await createRecoveryKey() } });
});

router.put('/recovery-key', requireAdmin, requireAppoint, validateRequest(), async (req: any, res: any) => {
  const db = getDb();
  try {
    await saveRecoveryKey(db, req.body.key);
  } catch (err) {
    throw refusal(err);
  }
  res.json({ data: status(db) });
});

router.put('/google-drive', requireAdmin, requireAppoint, validateRequest(), (req: any, res: any) => {
  const db = getDb();
  try {
    driveBackup.setEnabled(db, req.body.enabled);
  } catch (err) {
    throw refusal(err);
  }
  res.json({ data: status(db) });
});

router.post('/google-drive/trigger', requireAdmin, validateRequest(), async (_req: any, res: any) => {
  const db = getDb();
  let filePath: string;
  try {
    filePath = await createLocalBackup();
  } catch (cause) {
    throw new HttpError(500, 'The local backup could not be created.', { reason: 'backup_local_failed', cause });
  }
  try {
    await driveBackup.uploadBackup(db, filePath);
  } catch (err) {
    if ((err as { reason?: string } | null)?.reason) throw refusal(err);
    const failure = isLocalFailure(err) ? null : remoteFailure(err);
    if (!failure) throw new HttpError(500, 'Google Drive upload failed.', { reason: 'backup_local_failed', cause: err });
    return res.status(502).json({ error: 'Google Drive refused the request or could not be reached.', code: 502, ...failure });
  }
  res.json({ data: { file: `${path.basename(filePath)}.age` } });
});

export default router;
