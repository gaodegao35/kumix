// Change log for one option: /api/history?src=beatroad&id=P0000SCP000A  (src defaults to beatroad)
const { config, redis } = require('../lib/redis');
const { MAX_ENTRIES } = require('../lib/stocklog');
const { SOURCES, pick } = require('../lib/sources');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const { KEYS } = SOURCES[pick(req.query.src)];
  const id = String(req.query.id || '');
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) { res.status(400).json({ error: 'option id required' }); return; }
  const cfg = config();
  if (!cfg) { res.status(500).json({ error: 'Redis not configured' }); return; }
  try {
    const result = await redis(cfg, ['LRANGE', KEYS.logPrefix + id, 0, MAX_ENTRIES - 1]);
    res.status(200).json((result.result || []).map(e => JSON.parse(e)));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
