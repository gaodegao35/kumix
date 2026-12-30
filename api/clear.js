// Redis log maintenance:
//   ?purge=old    → delete every log:* key that isn't a current my1pick log (e.g. old HK / maonft history)
//   ?delete=<id>  → wipe one option's history; it restarts from the next poll
const { config, redis } = require('../lib/redis');
const { KEYS } = require('../lib/pick');

module.exports = async (req, res) => {
  const cfg = config();
  if (!cfg) { res.status(500).json({ error: 'Redis not configured' }); return; }
  try {
    if (req.query.delete) {
      const id = String(req.query.delete);
      if (!/^\d+$/.test(id)) { res.status(400).json({ error: 'delete takes a numeric option id' }); return; }
      await redis(cfg, ['DEL', KEYS.logPrefix + id]);
      await redis(cfg, ['HDEL', KEYS.lastKey, id]);
      res.status(200).json({ ok: true, deleted: KEYS.logPrefix + id });
      return;
    }
    if (req.query.purge !== 'old') { res.status(400).json({ error: 'use ?purge=old or ?delete=<id>' }); return; }
    const result = await redis(cfg, ['KEYS', 'log:*']);
    const keys = (result.result || []).filter(k => !k.startsWith(KEYS.logPrefix));
    for (const k of keys) await redis(cfg, ['DEL', k]);
    res.status(200).json({ ok: true, deleted: keys });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
