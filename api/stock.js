// Live stock for one shop, with any change logged to Redis: /api/stock?src=pick | /api/stock?src=mao
// Called every minute by the GitHub Actions poller and whenever a page loads or refreshes.
const { tsNow, logTiers, errorText } = require('../lib/stocklog');
const SOURCES = {
  pick: { lib: require('../lib/pick'), ids: 'PRODUCT_IDS', label: 'my1pick' },
  mao:  { lib: require('../lib/mao'),  ids: 'NFT_IDS',     label: 'maonft' },
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const src = SOURCES[req.query.src || 'pick'];
  if (!src) { res.status(400).json({ error: 'src must be pick or mao' }); return; }
  const ts = tsNow();

  let products;
  try {
    products = await Promise.all(src.lib[src.ids].map(src.lib.fetchProduct));
  } catch (e) {
    res.status(502).json({ error: src.label + ': ' + errorText(e), ts });
    return;
  }
  const { changes, redisError } = await logTiers(products.flatMap(p => p.tiers), src.lib.KEYS, ts);
  res.status(200).json({ ok: true, ts, changes, redisError, products });
};
