// Change log for one my1pick option: /api/history?id=1113
const { config, redis } = require('../lib/redis');
const { MAX_ENTRIES } = require('../lib/stocklog');
const { KEYS } = require('../lib/pick');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const id = String(req.query.id || '');
  if (!/^\d+$/.test(id)) { res.status(400).json({ error: 'numeric id required' }); return; }
  const cfg = config();
  if (!cfg) { res.status(500).json({ error: 'Redis not configured' }); return; }
  try {
    const result = await redis(cfg, ['LRANGE', KEYS.logPrefix + id, 0, MAX_ENTRIES - 1]);
    res.status(200).json((result.result || []).map(e => JSON.parse(e)));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
