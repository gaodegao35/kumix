// Redis log maintenance:
//   ?purge=old                → delete every log:* key that isn't a current my1pick or HK ticket log
//   ?delete=<id>&src=pick|mao → wipe one tier's history; it restarts from the next poll
const { config, redis } = require('../lib/redis');
const KEYS = { pick: require('../lib/pick').KEYS, mao: require('../lib/mao').KEYS };

module.exports = async (req, res) => {
  const cfg = config();
  if (!cfg) { res.status(500).json({ error: 'Redis not configured' }); return; }
  try {
    if (req.query.delete) {
      const id = String(req.query.delete), k = KEYS[req.query.src];
      if (!k || !/^\d+$/.test(id)) { res.status(400).json({ error: 'use ?delete=<id>&src=pick|mao' }); return; }
      await redis(cfg, ['DEL', k.logPrefix + id]);
      await redis(cfg, ['HDEL', k.lastKey, id]);
      if (k.firstKey) await redis(cfg, ['HDEL', k.firstKey, id]);
      res.status(200).json({ ok: true, deleted: k.logPrefix + id });
      return;
    }
    if (req.query.purge !== 'old') { res.status(400).json({ error: 'use ?purge=old or ?delete=<id>&src=pick|mao' }); return; }
    const keep = Object.values(KEYS).map(k => k.logPrefix);
    const result = await redis(cfg, ['KEYS', 'log:*']);
    const keys = (result.result || []).filter(k => !keep.some(p => k.startsWith(p)));
    for (const k of keys) await redis(cfg, ['DEL', k]);
    res.status(200).json({ ok: true, deleted: keys });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
