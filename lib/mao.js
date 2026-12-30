// maonft (offgrid) — YUHZ in Hong Kong (sales closed 2026-12-06). Listed on the /hk page in this order:
// PART2 fan benefits (#359), PART2 4-cut photo (#358), PART3 video call (#357), LIVE & MEET (#353), PART1 cafe (#360), HK photocard (#362), 1:1 fan benefits (#352).
// The API exposes remaining stock per tier (seat.value) but no starting stock,
// so we log remaining counts and count sales from when tracking began.
const { getJson } = require('./stocklog');

const NFT_IDS = [359, 358, 357, 353, 360, 362, 352];
const KEYS = { logPrefix: 'log:mao:', lastKey: 'mao:last', firstKey: 'mao:first' };

const detailUrl = nftId => 'https://pro-server-admin.maonft.com.cn/order/nfts/getTicketDetail?nftId=' + nftId;

async function fetchProduct(nftId) {
  // The API rejects requests without a language ("语言类型为空")
  const json = await getJson(detailUrl(nftId), { 'Accept-Language': 'zh-CN' });
  if (json.code !== 200 || !json.data || !Array.isArray(json.data.seat)) {
    throw new Error('nft ' + nftId + ': ' + (json.message || 'bad response'));
  }
  const { ticket, schedule, seat } = json.data;
  const timeLabel = Object.fromEntries(schedule.flatMap(s => s.times).map(t => [t.scheduleId, t.showDate + ' ' + t.showTime.slice(0, 5)]));
  return {
    id: nftId, name: ticket.name, meta: '#' + nftId + ' · ' + ticket.theaterName + ' · 每人限购 ' + ticket.limitedNum + ' 张',
    tiers: seat.map(s => ({
      id: s.ticketId, name: s.name, show: timeLabel[s.scheduleId] || null,
      price: 'HK$' + s.price, left: s.value, soldOut: s.status === 1,
    })),
  };
}

module.exports = { NFT_IDS, KEYS, fetchProduct };
