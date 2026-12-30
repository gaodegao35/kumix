// Change log for one tier: /api/history?src=pick&id=1113 (src: pick | mao)
const { config, redis } = require('../lib/redis');
const { MAX_ENTRIES } = require('../lib/stocklog');
const PREFIX = { pick: require('../lib/pick').KEYS.logPrefix, mao: require('../lib/mao').KEYS.logPrefix };

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const prefix = PREFIX[req.query.src];
  const id = String(req.query.id || '');
  if (!prefix || !/^\d+$/.test(id)) { res.status(400).json({ error: 'src (pick|mao) and numeric id required' }); return; }
  const cfg = config();
  if (!cfg) { res.status(500).json({ error: 'Redis not configured' }); return; }
  try {
    const result = await redis(cfg, ['LRANGE', prefix + id, 0, MAX_ENTRIES - 1]);
    res.status(200).json((result.result || []).map(e => JSON.parse(e)));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
