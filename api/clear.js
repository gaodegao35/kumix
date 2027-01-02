// Redis log maintenance:
//   ?purge=old              → delete every log:* key that isn't a current beatroad or my1pick log
//   ?src=<key>&delete=<id>  → wipe one option's history; it restarts from the next poll
const { config, redis } = require('../lib/redis');
const { SOURCES, pick } = require('../lib/sources');

module.exports = async (req, res) => {
  const cfg = config();
  if (!cfg) { res.status(500).json({ error: 'Redis not configured' }); return; }
  try {
    if (req.query.delete) {
      const { KEYS } = SOURCES[pick(req.query.src)];
      const id = String(req.query.delete);
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) { res.status(400).json({ error: 'invalid option id' }); return; }
      await redis(cfg, ['DEL', KEYS.logPrefix + id]);
      await redis(cfg, ['HDEL', KEYS.lastKey, id]);
      res.status(200).json({ ok: true, deleted: KEYS.logPrefix + id });
      return;
    }
    if (req.query.purge !== 'old') { res.status(400).json({ error: 'use ?purge=old or ?src=<key>&delete=<id>' }); return; }
    const keep = Object.values(SOURCES).map(s => s.KEYS.logPrefix);
    const result = await redis(cfg, ['KEYS', 'log:*']);
    const keys = (result.result || []).filter(k => !keep.some(p => k.startsWith(p)));
    for (const k of keys) await redis(cfg, ['DEL', k]);
    res.status(200).json({ ok: true, deleted: keys });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
