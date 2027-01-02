// Live stock for one shop, with any change logged to Redis: /api/stock?src=beatroad (default) | my1pick
// The GitHub Actions poller calls it with &poll=1 (Beatroad every 5 min).
// For shops with a tight API limit (Cafe24), page visits get the poller's latest snapshot from Redis
// instead of calling the shop, so viewers never add requests.
const { config, redis } = require('../lib/redis');
const { tsNow, logTiers, errorText } = require('../lib/stocklog');
const { SOURCES, pick } = require('../lib/sources');

const SNAPSHOT_MAX_AGE = 10 * 60 * 1000;   // older than this → fetch live instead

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const src = pick(req.query.src);
  const source = SOURCES[src];
  const snapKey = src + ':snapshot';
  const cfg = config();

  if (source.snapshotForPage && !req.query.poll && cfg) {
    try {
      const snap = JSON.parse((await redis(cfg, ['GET', snapKey])).result || 'null');
      if (snap && Date.now() - snap.at < SNAPSHOT_MAX_AGE) { res.status(200).json(snap.body); return; }
    } catch { /* fall through to a live fetch */ }
  }

  const ts = tsNow();
  let products;
  try {
    if (source.sequential) {
      products = [];
      for (const id of source.PRODUCT_IDS) products.push(await source.fetchProduct(id));
    } else {
      products = await Promise.all(source.PRODUCT_IDS.map(source.fetchProduct));
    }
  } catch (e) {
    res.status(502).json({ error: src + ': ' + errorText(e), ts });
    return;
  }
  const { changes, redisError } = await logTiers(products.flatMap(p => p.tiers), source.KEYS, ts);
  const body = { ok: true, src, ts, changes, redisError, products };
  if (source.snapshotForPage && cfg) {
    try { await redis(cfg, ['SET', snapKey, JSON.stringify({ at: Date.now(), body })]); } catch { /* best effort */ }
  }
  res.status(200).json(body);
};
