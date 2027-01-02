// Beatroad (Cafe24) — NouerA mini album [TOAST] fan events (sale 2027-01-02 15:00 ~ 2027-01-04 23:59 KST).
// These products don't track stock: each option's Cafe24 inventory drops by one per order. Its starting
// value isn't a real sales total, so we count sales from the first reading (2027-01-02 18:57 KST):
// sold = reading at 18:57 − current quantity. Read from Cafe24's public storefront API with the app id
// the shop's own pages use.
const { getJson } = require('./stocklog');

const PRODUCT_IDS = [12235, 12234, 12233];   // 1:1 video call, 1:1 special, fan sign
const SALE = { start: '2027-01-02T15:00:00', end: '2027-01-04T23:59:00' };   // KST, from the product page
const KEYS = { logPrefix: 'log:br:', lastKey: 'br:last' };
const TRACK_START = '2027-01-02 18:57';
// Cafe24 quantity of each option at TRACK_START (the first entry in each change log)
const BASELINE = {
  P0000SCP000A: -321, P0000SCP000B: -429, P0000SCP000C: -110, P0000SCP000D: -26,
  P0000SCP000E: -304, P0000SCP000F: -826, P0000SCP000G: -183,
  P0000SCO000A: -1564, P0000SCO000B: -1561, P0000SCO000C: -799, P0000SCO000D: -467,
  P0000SCO000E: -1861, P0000SCO000F: -2792, P0000SCO000G: -1046,
  P0000SCN000A: -4611,
};

const API = 'https://beatroad.cafe24api.com/api/v2/products/';
const HEADERS = { 'X-Cafe24-Client-Id': 'A8RQp67UIt9nBlqvThz2jC' };
const hm = s => s.replace('T', ' ').slice(5, 16);

// Names are fixed here so each poll needs one request per product (Cafe24 allows only a few at a time)
const NAMES = { 12235: '1:1 VIDEO CALL EVENT 응모 (TOAST ver.)', 12234: '1:1 SPECIAL EVENT 응모 (TOAST ver.)', 12233: 'FAN SIGN EVENT 응모 (TOAST ver.)' };
const PRICE = 11000;

async function fetchProduct(id) {
  let data = await getJson(API + id + '/variants', HEADERS);
  if (data.error && data.error.code === 429) {   // over Cafe24's limit: wait and try once more
    await new Promise(r => setTimeout(r, 1500));
    data = await getJson(API + id + '/variants', HEADERS);
  }
  if (!Array.isArray(data.variants)) throw new Error('variants for ' + id + ' not found' + (data.error ? ': ' + data.error.message : ''));
  return {
    id, name: NAMES[id], saleEnd: SALE.end,
    meta: '#' + id + ' · ₩' + PRICE.toLocaleString() + ' · 销售 ' + hm(SALE.start) + ' ~ ' + hm(SALE.end) + ' KST',
    tiers: data.variants.map(v => ({
      id: v.variant_code,
      // fan sign has no member option, just a shipping note: one option for everyone
      name: v.options.find(o => /member/i.test(o.name))?.value ?? '全部（不分成员）',
      left: v.quantity, base: BASELINE[v.variant_code] ?? null, soldOut: v.selling !== 'T',
    })),
  };
}

module.exports = { PRODUCT_IDS, SALE, KEYS, TRACK_START, fetchProduct, sequential: true, snapshotForPage: true };
