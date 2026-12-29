import express from 'express';
import * as db from '../db.js';
import { refuseScopedCredential } from '../middleware/require-admin.js';
import * as feed from '../services/birthday-ics.js';
import { getUserId } from './calendar/helpers.js';
import { validateRequest } from '../api/validate-request.ts';
import { feedUrl } from '../utils/feed-url.js';

const router = express.Router();
// The address reads without the token that asked for it.
router.use(refuseScopedCredential);
router.get('/', validateRequest(), (req, res) => {
  const token = feed.getFeedToken(db.get(), getUserId(req));
  res.json({ data: token ? { token, url: feedUrl(req, 'birthdays', token) } : null });
});
router.post('/regenerate', validateRequest(), (req, res) => {
  const token = feed.regenerateFeedToken(db.get(), getUserId(req));
  res.json({ data: { token, url: feedUrl(req, 'birthdays', token) } });
});
router.delete('/', validateRequest(), (req, res) => {
  feed.clearFeedToken(db.get(), getUserId(req));
  res.json({ data: { token: null } });
});
export default router;
