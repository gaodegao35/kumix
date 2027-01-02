// Shared change log for every tracked shop: one Redis list per tier, plus a hash of last-seen stock.
//   <logPrefix><id>  → list of { ts, left, sold }, newest first (sold = stock drop since the previous entry)
//   <lastKey>        → hash id → last seen remaining stock
//   <firstKey>       → hash id → stock when tracking began (only for shops with no known starting stock)
const { config, pipeline } = require('./redis');

const MAX_ENTRIES = 2000;

// "YYYY-MM-DD HH:MM:SS" in KST, independent of the server's timezone
function tsNow() {
  return new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Seoul', hour12: false });
}

const toMap = flat => {
  const m = {};
  for (let i = 0; i < (flat || []).length; i += 2) m[flat[i]] = Number(flat[i + 1]);
  return m;
};

// tiers: [{ id, left, base? }]. Fills in firstLeft / soldSinceStart on each tier.
// Logging is best-effort: returns { changes, redisError } and never throws.
async function logTiers(tiers, { logPrefix, lastKey, firstKey }, ts) {
  const changes = [];
  let redisError = null, first = {};
  const cfg = config();
  if (!cfg) redisError = 'Redis not configured';
  else {
    try {
      const reads = [['HGETALL', lastKey]];
      if (firstKey) reads.push(['HGETALL', firstKey]);
      const [lastFlat, firstFlat] = await pipeline(cfg, reads);
      const last = toMap(lastFlat);
      first = toMap(firstFlat);
      const cmds = [], newFirst = [], newLast = [];
      for (const t of tiers) {
        const prev = last[t.id];
        if (prev === t.left) continue;
        const sold = prev === undefined ? null : prev - t.left;
        cmds.push(['LPUSH', logPrefix + t.id, JSON.stringify({ ts, left: t.left, sold })]);
        cmds.push(['LTRIM', logPrefix + t.id, 0, MAX_ENTRIES - 1]);
        newLast.push(t.id, t.left);
        if (firstKey && first[t.id] === undefined) { newFirst.push(t.id, t.left); first[t.id] = t.left; }
        changes.push(t.id + '=' + t.left);
      }
      if (newLast.length) cmds.push(['HSET', lastKey, ...newLast]);
      if (newFirst.length) cmds.push(['HSET', firstKey, ...newFirst]);
      await pipeline(cfg, cmds);
    } catch (e) { redisError = e.message; }
  }
  for (const t of tiers) {
    t.firstLeft = t.base ?? first[t.id] ?? null;   // base: null → unknown start, shows —
    t.soldSinceStart = t.firstLeft === null ? null : t.firstLeft - t.left;
  }
  return { changes, redisError };
}

// Node's fetch hides the network reason (timeout, reset, DNS…) in e.cause
const errorText = e => e.message + (e.cause ? ' (' + [e.cause.code, e.cause.message].filter(Boolean).join(': ') + ')' : '');

async function getJson(url, headers, retries = 1) {
  try {
    return await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0', ...headers }, signal: AbortSignal.timeout(8000) })
      .then(r => r.json());
  } catch (e) {
    // Shops drop connections now and then; one retry rides out a short blip
    if (retries > 0) { await new Promise(r => setTimeout(r, 1000)); return getJson(url, headers, retries - 1); }
    throw e;
  }
}

module.exports = { MAX_ENTRIES, tsNow, logTiers, errorText, getJson };
