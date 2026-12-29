/**
 * The public address of an ICS feed: BASE_URL when set, else the address the
 * request came in on.
 * @param {any} req
 * @param {string} kind  the path segment below /feed/
 * @param {string} token
 */
export function feedUrl(req, kind, token) {
  const base = process.env.BASE_URL?.replace(/\/+$/, '') || `${req.protocol}://${req.get('host')}`;
  return `${base}/feed/${kind}/${token}.ics`;
}
