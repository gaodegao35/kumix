// my1pick — YUHZ 1st EP [B] 1:1 events (sale 2026-12-30 14:00 ~ 2027-01-01 23:59 KST).
// Every member option started at 999, so sold = 999 − current stock.
const { getJson } = require('./stocklog');

const PRODUCT_IDS = [544, 543, 542];   // 1:1 video call, 1:1 DIY, 1:1 polaroid photo
const BASE = 999;
const KEYS = { logPrefix: 'log:pick:', lastKey: 'pick:last' };

const productUrl = id => `https://shop.my1pick.com/api/v1/common/products/${id}?displayChannel=WEB`;
const hm = s => (s || '').replace('T', ' ').slice(5, 16);

async function fetchProduct(id) {
  const data = await getJson(productUrl(id));
  if (data.id !== id || !Array.isArray(data.options)) throw new Error('product ' + id + ' not found');
  const name = data.name.trim().replace(/^유어즈 \(YUHZ\) /, '');
  return {
    id, name, saleEnd: data.saleEndAt,   // KST, e.g. 2027-01-01T23:59:00
    meta: '#' + id + ' · ₩' + data.discountPrice.toLocaleString() + ' · 销售 ' + hm(data.saleStartAt) + ' ~ ' + hm(data.saleEndAt) + ' KST',
    tiers: data.options.map(o => ({ id: o.id, name: o.optionValue1, left: o.stock, base: BASE, soldOut: o.stock === 0 })),
  };
}

module.exports = { PRODUCT_IDS, KEYS, fetchProduct };
