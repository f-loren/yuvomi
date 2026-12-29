/**
 * Test: encrypted cloud backup (server/services/backup-recovery.js, server/services/backup-google-drive.js)
 * Purpose: What the household relies on after losing the server: a sealed copy opens with the recovery
 *          key alone on an installation with another database key, and with nothing else. Around it:
 *          nothing leaves without a recovery key, the upload is compared with what was sent, the 30
 *          newest copies stay, a failure reaches the administrators, a restore keeps this installation's
 *          recovery key. Real routes and a real encrypted database; Google and WebDAV are stand-ins.
 * Run: node --test test/test-backup-cloud.js
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test, { after, beforeEach } from 'node:test';
// @ts-expect-error express 5 ships no type declarations (TS7016)
import express from 'express';
import { tempDir } from './tmp-dir.js';

const ROOT = tempDir('yuvomi-backup-cloud-');
process.env.DB_PATH = path.join(ROOT, 'here.db');
Object.assign(process.env, {
  SESSION_SECRET: 'backup-cloud-test-secret',
  BACKUP_DIR: path.join(ROOT, 'backups'),
  DB_ENCRYPTION_KEY: 'key of this installation',
  BACKUP_ENABLED: 'false',
  GOOGLE_DRIVE_CLIENT_ID: 'drive-client',
  GOOGLE_DRIVE_CLIENT_SECRET: 'drive-secret',
  GOOGLE_DRIVE_REDIRECT_URI: 'https://example.test/callback',
});
for (const name of Object.keys(process.env)) if (name.startsWith('WEBDAV_BACKUP_')) delete process.env[name];

const dbmod = await import('../server/db.js');
const drive = await import('../server/services/google-drive-storage.js');
const cloud = await import('../server/services/backup-google-drive.js');
const recovery = await import('../server/services/backup-recovery.js');
const webdav = await import('../server/services/backup-webdav.js');
const scheduler = await import('../server/services/backup-scheduler.js');
const { default: cloudRouter } = await import('../server/routes/backup-cloud.ts');
const { default: backupRouter } = await import('../server/routes/backup.js');
const { createErrorHandler } = await import('../server/middleware/error-handler.js');
const { resolveRequestModuleAccess } = await import('../server/authorize/index.ts');

const cfg = (/** @type {string} */ key) => /** @type {any} */ (dbmod.get().prepare('SELECT value FROM sync_config WHERE key = ?').get(key))?.value ?? null;
const setCfg = (/** @type {string} */ key, /** @type {string} */ value) => dbmod.get().prepare('INSERT OR REPLACE INTO sync_config (key, value) VALUES (?, ?)').run(key, value);
const FOLDER = 'application/vnd.google-apps.folder';

/** Google Drive as far as the backup uses it. @type {{ files: Map<string, any>, corrupt: boolean, refuse: Error | null, silent: boolean }} */
const google = { files: new Map(), corrupt: false, refuse: null, silent: false };
drive.__setGoogleApiFactoryForTests({
  createOAuth2: () => ({ setCredentials() {}, on() {} }),
  createDrive: () => ({
    files: {
      async list(/** @type {any} */ { q }) {
        if (google.silent) return new Promise(() => {});
        const name = q.match(/name = '([^']+)'/)?.[1];
        const parent = q.match(/'([^']+)' in parents/)?.[1];
        return { data: { files: [...google.files.values()].filter((f) => (!name || f.name === name) && (!parent || f.parents?.includes(parent))) } };
      },
      async create(/** @type {any} */ { requestBody, media }) {
        if (google.refuse && media) throw google.refuse;
        const chunks = [];
        if (media) for await (const chunk of media.body) chunks.push(chunk);
        const content = Buffer.concat(chunks);
        const id = `id-${google.files.size + 1}-${requestBody.name}`;
        google.files.set(id, { id, ...requestBody, content });
        return { data: { id, name: requestBody.name, md5Checksum: createHash('md5').update(google.corrupt ? 'x' : content).digest('hex') } };
      },
      async delete(/** @type {any} */ { fileId }) { google.files.delete(fileId); },
    },
  }),
});
const copies = () => [...google.files.values()].filter((f) => f.mimeType !== FOLDER);

let actor = { id: 1, role: 'admin' };
const app = express();
app.use((/** @type {any} */ req, /** @type {any} */ _res, /** @type {any} */ next) => {
  req.authUserId = actor.id; req.authRole = actor.role; req.session = { userId: actor.id, role: actor.role };
  // As requireAuth does: a browser session, unless the test asks as an API token.
  req.authMethod = req.get('x-test-token') ? 'api_token' : 'session';
  req.sessionModuleAccess = resolveRequestModuleAccess(/** @type {any} */ ({ prepare: () => ({ get: () => undefined }) }), req);
  next();
});
app.use(express.json());
app.use('/api/v1/backup/cloud', cloudRouter);
app.use('/api/v1/backup', backupRouter);
app.use(createErrorHandler({ warn() {}, error() {} }));
const server = app.listen(0, '127.0.0.1');
await new Promise((done) => server.on('listening', done));
after(() => server.close());

/** @param {string} method @param {string} route @param {{ body?: unknown, raw?: Buffer, key?: string, token?: boolean }} [options] @returns {Promise<{ status: number, headers: Headers, body: any }>} */
async function call(method, route, { body, raw, key, token } = {}) {
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/backup${route}`, {
    method,
    headers: { 'Content-Type': raw ? 'application/octet-stream' : 'application/json', ...(key && { 'X-Backup-Key': Buffer.from(key).toString('base64') }), ...(token && { 'X-Test-Token': '1' }) },
    body: raw ? new Uint8Array(raw) : body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, headers: res.headers, body: await res.json() };
}
const newKey = async () => (await call('GET', '/cloud/recovery-key/new')).body.data.key;
async function ready() {
  setCfg('document_storage_google_drive_refresh_token', 'refresh');
  setCfg('document_storage_google_drive_account_id', 'account');
  setCfg('document_storage_google_drive_folder_id', 'folder');
  const key = await newKey();
  assert.equal((await call('PUT', '/cloud/recovery-key', { body: { key } })).status, 200);
  return key;
}

beforeEach(() => {
  actor = { id: 1, role: 'admin' };
  google.files.clear();
  google.corrupt = false;
  google.refuse = null;
  google.silent = false;
  dbmod.get().prepare("DELETE FROM sync_config WHERE key LIKE 'backup_%' OR key LIKE 'document_storage_%'").run();
});

test('every cloud route is for administrators', async () => {
  actor = { id: 2, role: 'member' };
  for (const [method, route, body] of /** @type {[string, string, object?][]} */ ([['GET', '/cloud'], ['GET', '/cloud/recovery-key/new'], ['PUT', '/cloud/recovery-key', { key: 'x' }],
    ['PUT', '/cloud/google-drive', { enabled: true }], ['POST', '/cloud/google-drive/trigger']])) {
    assert.equal((await call(method, route, { body })).status, 403, `${method} ${route}`);
  }
});

test('the recovery key and the Drive switch are set from a signed-in browser only', async () => {
  for (const [route, body] of /** @type {[string, object][]} */ ([['/cloud/recovery-key', { key: await newKey() }], ['/cloud/google-drive', { enabled: false }]])) {
    const res = await call('PUT', route, { body, token: true });
    assert.deepEqual([res.status, res.body.reason], [403, 'browser_session_required'], route);
  }
});

test('the recovery key is post-quantum, never cached and never on the server', async () => {
  const made = await call('GET', '/cloud/recovery-key/new');
  assert.match(made.body.data.key, /^AGE-SECRET-KEY-PQ-1/);
  assert.equal(made.headers.get('cache-control'), 'no-store');
  assert.equal((await call('GET', '/cloud')).body.data.recovery_key, false, 'made is not saved');

  const key = made.body.data.key;
  const saved = await call('PUT', '/cloud/recovery-key', { body: { key: `  ${key.toLowerCase()}\n` } });
  assert.equal(saved.body.data.recovery_key, true, 'spaces and case from a paste do not matter');
  assert.match(cfg('backup_recovery_recipient'), /^age1pq1/);
  const everything = JSON.stringify(dbmod.get().prepare('SELECT * FROM sync_config').all()).toUpperCase();
  assert.ok(!everything.includes(key), 'the private half is not in the database');
});

test('what is not a complete recovery key is refused and leaves the old one in place', async () => {
  const key = await ready();
  const before = cfg('backup_recovery_recipient');
  const classic = 'AGE-SECRET-KEY-1GFPYYSJZGFPYYSJZGFPYYSJZGFPYYSJZGFPYYSJZGFPYYSJZGFPQ4EGAEX';
  for (const wrong of ['', 'hello', key.slice(0, -1), before, classic]) {
    const res = await call('PUT', '/cloud/recovery-key', { body: { key: wrong } });
    assert.deepEqual([res.status, res.body.reason], [400, 'recovery_key_invalid'], wrong);
  }
  assert.equal((await call('PUT', '/cloud/recovery-key', { body: {} })).status, 400);
  assert.equal(cfg('backup_recovery_recipient'), before);
});

test('nothing goes to Drive before there is a recovery key and an account', async () => {
  const on = () => call('PUT', '/cloud/google-drive', { body: { enabled: true } });
  assert.equal((await on()).body.reason, 'cloud_backup_not_ready');
  setCfg('document_storage_google_drive_refresh_token', 'refresh');
  assert.equal((await on()).body.reason, 'cloud_backup_not_ready', 'an account alone is not enough');
  assert.equal((await call('POST', '/cloud/google-drive/trigger')).body.reason, 'cloud_backup_not_ready');
  assert.equal(google.files.size, 0);
  await ready();
  assert.equal((await on()).body.data.enabled, true);
  assert.equal((await call('PUT', '/cloud/google-drive', { body: { enabled: false } })).body.data.enabled, false);
});

test('a copy from Drive restores with the recovery key, and only with it', async () => {
  const key = await ready();
  setCfg('marker', 'before the backup');
  const sent = await call('POST', '/cloud/google-drive/trigger');
  assert.equal(sent.status, 200, JSON.stringify(sent.body));
  const [copy] = copies();
  assert.equal(copy.name, sent.body.data.file);
  assert.match(copy.content.toString('latin1', 0, 200), /^age-encryption\.org\/v1\n-> mlkem768x25519 /);
  assert.ok(!copy.content.includes('key of this installation'));
  const { last_upload, scheduled } = (await call('GET', '/cloud')).body.data;
  assert.ok(last_upload);
  assert.equal(scheduled, false, 'the page can say that this server makes no automatic backups');
  setCfg('marker', 'after the backup');

  const restore = (/** @type {string | undefined} */ k = undefined, raw = copy.content) => call('POST', '/restore', { raw, key: k });
  assert.equal((await restore()).body.reason, 'recovery_key_required');
  assert.equal((await restore('key of this installation')).body.reason, 'recovery_key_wrong');
  assert.equal((await restore(await newKey())).body.reason, 'recovery_key_wrong');
  const damaged = Buffer.from(copy.content);
  damaged[damaged.length - 100] ^= 1;
  assert.equal((await restore(key, damaged)).body.reason, 'backup_corrupt');
  assert.equal((await restore(key, copy.content.subarray(0, 5000))).body.reason, 'backup_corrupt');
  assert.equal(cfg('marker'), 'after the backup', 'a refused restore changes nothing');

  const done = await restore(key);
  assert.equal(done.status, 200, JSON.stringify(done.body));
  assert.equal(cfg('marker'), 'before the backup');
});

test('the server is lost: the copy opens on an installation with another database key', async () => {
  await ready();
  const here = cfg('backup_recovery_recipient');
  const file = path.join(ROOT, 'elsewhere.age');
  const old = spawnSync(process.execPath, ['--input-type=module', '-e', `
    const db = await import('./server/db.js');
    const { createRecoveryKey, saveRecoveryKey, sealBackup } = await import('./server/services/backup-recovery.js');
    const { createLocalBackup } = await import('./server/services/backup-scheduler.js');
    const { writeFileSync } = await import('node:fs');
    db.get().prepare("INSERT INTO sync_config (key, value) VALUES ('marker', 'the lost server')").run();
    const key = await createRecoveryKey();
    await saveRecoveryKey(db.get(), key);
    writeFileSync(process.env.OUT, (await sealBackup(db.get(), await createLocalBackup())).buffer);
    console.log('KEY=' + key);
    process.exit(0);
  `], { encoding: 'utf8', env: { ...process.env, DB_PATH: path.join(ROOT, 'elsewhere.db'), BACKUP_DIR: path.join(ROOT, 'elsewhere'), DB_ENCRYPTION_KEY: 'key of the lost server', OUT: file } });
  const key = old.stdout.match(/KEY=(\S+)/)?.[1];
  assert.ok(key, old.stderr);

  const done = await call('POST', '/restore', { raw: fs.readFileSync(file), key });
  assert.equal(done.status, 200, JSON.stringify(done.body));
  assert.equal(cfg('marker'), 'the lost server');
  assert.equal(cfg('backup_recovery_recipient'), here, 'this installation keeps its own recovery key');
});

test('an age file that is not one of our backups is refused by name', async () => {
  const { Encrypter } = await import('age-encryption');
  const key = await ready();
  const other = new Encrypter();
  other.addRecipient(cfg('backup_recovery_recipient'));
  const raw = Buffer.from(await other.encrypt('a letter\nwith two lines'));
  assert.equal((await call('POST', '/restore', { raw, key })).body.reason, 'backup_not_yuvomi');
});

test('the 30 newest copies stay, and foreign files are left alone', async () => {
  await ready();
  await call('POST', '/cloud/google-drive/trigger');
  const { parents } = copies()[0];
  const add = (/** @type {string} */ name) => google.files.set(name, { id: name, name, parents });
  for (let day = 1; day <= 31; day += 1) add(`yuvomi-backup-2020-01-${String(day).padStart(2, '0')}T02-00-00-000Z.db.age`);
  add('photo.jpg');
  await call('POST', '/cloud/google-drive/trigger');
  const names = copies().map((f) => f.name).sort();
  assert.equal(names.filter((n) => n.endsWith('.age')).length, cloud.KEEP);
  assert.ok(names.includes('photo.jpg'));
  assert.ok(names.includes('yuvomi-backup-2020-01-31T02-00-00-000Z.db.age'));
  assert.ok(!names.includes('yuvomi-backup-2020-01-03T02-00-00-000Z.db.age'));
});

test('a copy that arrived different, or a refusal of Google, is a failure with its class', async () => {
  await ready();
  google.corrupt = true;
  assert.equal((await call('POST', '/cloud/google-drive/trigger')).status, 502);
  assert.equal((await call('GET', '/cloud')).body.data.last_upload, null);
  google.corrupt = false;
  google.refuse = Object.assign(new Error('private text of Google'), { status: 401 });
  const refused = await call('POST', '/cloud/google-drive/trigger');
  assert.deepEqual([refused.status, refused.body.detail], [502, 'HTTP 401']);
  assert.ok(!JSON.stringify(refused.body).includes('private text'));
  assert.equal((await call('GET', '/cloud')).body.data.last_error, 'HTTP 401');
  google.refuse = null;
  await call('POST', '/cloud/google-drive/trigger');
  assert.equal((await call('GET', '/cloud')).body.data.last_error, null, 'the next success clears it');
});

test('a Google that never answers is a failure too, and does not hold the run', async (t) => {
  await ready();
  const file = await scheduler.createLocalBackup();
  google.silent = true;
  t.mock.timers.enable({ apis: ['setTimeout'] });
  /** @type {any} */
  let outcome;
  const run = cloud.uploadBackup(dbmod.get(), file).catch((err) => { outcome = err; });
  const start = Date.now();
  while (!outcome && Date.now() - start < 5000) {
    t.mock.timers.tick(60_000);
    await new Promise((next) => setImmediate(next));
  }
  assert.equal(outcome?.name, 'TimeoutError');
  await run;
  assert.equal(cfg('backup_drive_last_error'), 'timeout');
});

test('the nightly run uploads, and a failed upload reaches the administrators while the local copy counts', async () => {
  await ready();
  const { lastInsertRowid } = dbmod.get().prepare("INSERT INTO users (username, display_name, password_hash, role) VALUES ('admin', 'Admin', 'x', 'admin')").run();
  /** @type {any[]} */
  const sent = [];
  const pushService = { sendPushToUser: async (/** @type {any} */ _db, /** @type {any} */ id, /** @type {any} */ payload) => { sent.push([id, payload]); return 1; } };
  const run = () => scheduler.triggerBackup(dbmod.get(), { pushService, notify: true });
  await run();
  assert.equal(copies().length, 0, 'off until it is switched on');
  await call('PUT', '/cloud/google-drive', { body: { enabled: true } });
  assert.equal((await run())?.success, true);
  assert.equal(copies().length, 1);
  assert.equal(sent.length, 0);
  google.refuse = Object.assign(new Error('no'), { status: 403 });
  assert.equal((await run())?.success, true, 'the local backup is there');
  assert.equal(sent.length, 1);
  assert.equal(Number(sent[0][0]), Number(lastInsertRowid));
  assert.match(sent[0][1].body, /Google Drive/);
  for (const [language, word] of [['it', 'Il backup su'], ['ru', 'Резервная'], ['de', 'The backup to']]) assert.ok(cloud.failurePushBody(language, 'X > Y').startsWith(word));
});

test('WebDAV gets the sealed copy too, once there is a recovery key', async () => {
  /** @type {[string, Buffer][]} */
  const puts = [];
  const dav = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    if (req.method === 'PUT') puts.push([String(req.url), Buffer.concat(chunks)]);
    res.writeHead(req.method === 'PROPFIND' ? 207 : 201);
    res.end(req.method === 'PROPFIND' ? '<D:multistatus xmlns:D="DAV:"></D:multistatus>' : '');
  });
  await new Promise((done) => dav.listen(0, '127.0.0.1', () => done(null)));
  try {
    const body = { enabled: true, url: `http://127.0.0.1:${/** @type {import('node:net').AddressInfo} */ (dav.address()).port}`, username: 'u', password: 'p', remotePath: '/b/', keep: 3 };
    assert.equal((await call('PUT', '/webdav/config', { body })).status, 200);
    const file = await scheduler.createLocalBackup();
    await webdav.uploadBackup(dbmod.get(), file);
    assert.match(puts[0][0], /\.db$/);
    const key = await ready();
    await webdav.uploadBackup(dbmod.get(), file);
    assert.match(puts[1][0], /\.db\.age$/);
    assert.deepEqual((await recovery.openSealedBackup(puts[1][1], key)).database, fs.readFileSync(file));
  } finally {
    dav.close();
  }
});
