// Live my1pick stock, with any change logged to Redis: /api/stock
// Called by the GitHub Actions poller (every 15s, every 5s in the last hour) and whenever the page refreshes.
const { tsNow, logTiers, errorText } = require('../lib/stocklog');
const { PRODUCT_IDS, KEYS, fetchProduct } = require('../lib/pick');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const ts = tsNow();
  let products;
  try {
    products = await Promise.all(PRODUCT_IDS.map(fetchProduct));
  } catch (e) {
    res.status(502).json({ error: 'my1pick: ' + errorText(e), ts });
    return;
  }
  const { changes, redisError } = await logTiers(products.flatMap(p => p.tiers), KEYS, ts);
  res.status(200).json({ ok: true, ts, changes, redisError, products });
};
