// ── Competitor sales ESTIMATE (owner 26 Dec 2026, "can you show sale amount of my competitive seller daily") ──────────────
// Amazon gives NO seller's real sales (not even by API). This works out an ESTIMATE per competitor per day, only on products we also list:
//   1. Buy Box share  - every full sync (every 2 h) notes who holds the Buy Box on each ASIN (shared Buy Box = split).
//   2. Product demand - units/day of the ASIN:
//        a) where WE hold the Buy Box often (share >= 30%, >= 3 units in 14 days): our units/day ÷ our Buy Box share (real data);
//        b) else from Amazon's Best Seller Rank (catalogue salesRanks, read once a day per ASIN), converted with a curve fitted on (a).
//   3. Seller units = demand × their Buy Box share today; revenue = units × their price (incl. shipping) when they held it.
// Robot memory (robot only): spapiSnapshots/<acct>_compObs {o today's obs, d day, r BSR, e our Buy Box share EMA}.
// Page doc: spapiSnapshots/<acct>_compSales {days: JSON {day:{seller:[units, revenue, products]}}, det: JSON {seller:[[asin,u,rev,share%]]}, fit, at}.
// Firebase (SP-API project): 2 reads + 2 writes per FULL run (~12 a day per account). Env COMP_SALES=off stops it.
'use strict';

const DAY_KEEP = 30, BSR_CALLS = 40, EMA_A = 1 / 84;

async function runCompSales(ctx) {
  const { db, spClient, SNAP, ACCOUNT_LABEL, SNAP_COL, MARKETPLACE_ID, OUR_SELLER_IDS, myOrders } = ctx;
  if (String(process.env.COMP_SALES || 'on') === 'off') return;
  const istDay = (t) => new Date(t + 5.5 * 3600e3).toISOString().slice(0, 10);
  const now = Date.now(), today = istDay(now);
  const C = db.collection(SNAP_COL), refO = C.doc(`${ACCOUNT_LABEL}_compObs`), refS = C.doc(`${ACCOUNT_LABEL}_compSales`);
  const [dO, dS] = await Promise.all([refO.get(), refS.get()]);
  const J = (s, d) => { try { return JSON.parse(s || '') || d; } catch (e) { return d; } };
  const mem = dO.exists ? dO.data() : {};
  let obs = mem.d === today ? J(mem.o, {}) : {};          // {asin: [n, {seller: [wins, priceSum]}]}
  const bsr = J(mem.r, {}), ema = J(mem.e, {});            // bsr {asin: [rank, group, day]}, ema {asin: [share, count]}
  const mine = (o) => o && o.sellerId && (OUR_SELLER_IDS.has(o.sellerId) || o.isMine);

  // 1. Buy Box observation of THIS run
  const pricing = Object.values(SNAP.pricing || {}).filter((e) => e && e.asin && (!e.account || e.account === ACCOUNT_LABEL));
  const live = new Set();
  pricing.forEach((e) => {
    const offs = e.offers || [], win = offs.filter((o) => o.isBuyBoxWinner && o.sellerId);
    if (!offs.length) return; live.add(e.asin);
    const ob = obs[e.asin] || (obs[e.asin] = [0, {}]); ob[0]++;
    const k = win.length, oursWin = win.some(mine);
    win.forEach((o) => { const id = mine(o) ? '_us' : o.sellerId, s = ob[1][id] || (ob[1][id] = [0, 0]);
      s[0] = Math.round((s[0] + 1 / k) * 1000) / 1000; s[1] = Math.round((s[1] + (Number(o.landedPrice) || (Number(o.price) || 0) + (Number(o.shipping) || 0)) / k) * 100) / 100; });
    const x = oursWin ? 1 / k : 0, m = ema[e.asin] || [x, 0];
    m[0] = Math.round((m[0] + EMA_A * (x - m[0])) * 1e4) / 1e4; m[1] = Math.min(9999, m[1] + 1); ema[e.asin] = m;
  });
  Object.keys(ema).forEach((a) => { if (!live.has(a)) delete ema[a]; });

  // 2. Best Seller Rank, once a day per ASIN (only ASINs with other sellers or our own sales), max BSR_CALLS calls per run
  const need = [...live].filter((a) => !bsr[a] || bsr[a][2] !== today);
  let calls = 0;
  for (let i = 0; i < need.length && calls < BSR_CALLS; i += 20, calls++) {
    const chunk = need.slice(i, i + 20);
    try {
      const res = await spClient.callAPI({ operation: 'searchCatalogItems', endpoint: 'catalogItems', options: { version: '2022-04-01' },
        query: { marketplaceIds: [MARKETPLACE_ID], identifiers: chunk, identifiersType: 'ASIN', includedData: ['salesRanks'], pageSize: 20 } });
      const got = {};
      (res.items || res.payload?.items || []).forEach((it) => {
        const sr = (it.salesRanks || []).find((x) => x.marketplaceId === MARKETPLACE_ID) || (it.salesRanks || [])[0] || {};
        const dg = (sr.displayGroupRanks || []).filter((x) => +x.rank > 0).sort((a, b) => a.rank - b.rank)[0];
        const cl = (sr.classificationRanks || []).filter((x) => +x.rank > 0).sort((a, b) => b.rank - a.rank)[0];
        if (dg) got[it.asin] = [+dg.rank, String(dg.websiteDisplayGroup || dg.title || '')];
        else if (cl) got[it.asin] = [+cl.rank, 'cls'];
      });
      chunk.forEach((a) => { bsr[a] = got[a] ? [got[a][0], got[a][1], today] : [0, '', today]; });
    } catch (e) { console.warn('Competitor sales: rank lookup failed (next run retries):', e.message || e); break; }
    await new Promise((r) => setTimeout(r, 600));
  }
  Object.keys(bsr).forEach((a) => { if (!live.has(a)) delete bsr[a]; });

  // 3. Demand per ASIN: our real sales where we hold the Buy Box often, else the rank curve fitted on those
  const units14 = {}, from = now - 14 * 864e5;
  (myOrders() || []).forEach((o) => { if (Date.parse(o.purchaseDate) < from) return;
    (o.items || []).forEach((it) => { if (it && it.asin) units14[it.asin] = (units14[it.asin] || 0) + (Number(it.qty) || 1); }); });
  const direct = {}, pts = {};
  Object.keys(ema).forEach((a) => { const [sh, n] = ema[a], u = units14[a] || 0;
    if (n >= 12 && sh >= 0.3 && u >= 3) { direct[a] = (u / 14) / sh;
      const b = bsr[a]; if (b && b[0] > 0) { (pts[b[1]] = pts[b[1]] || []).push([Math.log(b[0]), Math.log(direct[a])]); (pts._all = pts._all || []).push([Math.log(b[0]), Math.log(direct[a])]); } } });
  const fitOf = (P) => { if (!P || P.length < 8) return null;
    const n = P.length, mx = P.reduce((s, p) => s + p[0], 0) / n, my = P.reduce((s, p) => s + p[1], 0) / n;
    let sxy = 0, sxx = 0; P.forEach((p) => { sxy += (p[0] - mx) * (p[1] - my); sxx += (p[0] - mx) ** 2; });
    let b = sxx ? -sxy / sxx : 0.6; b = Math.min(1.2, Math.max(0.4, b)); return { a: my + b * mx, b, n }; };
  const fits = {}; Object.keys(pts).forEach((g) => { const f = fitOf(pts[g]); if (f) fits[g] = f; });
  const DEF = { a: Math.log(1500), b: 0.6, n: 0 };
  const demand = (a) => { if (direct[a] != null) return [direct[a], 'S'];
    const b = bsr[a]; if (!b || !(b[0] > 0)) return [null, ''];
    const f = fits[b[1]] || fits._all || DEF; return [Math.min(500, Math.exp(f.a - f.b * Math.log(b[0]))), fits[b[1]] ? 'R' : fits._all ? 'R' : 'D']; };

  // 4. Seller estimate for today
  const S = {}, det = {};
  Object.keys(obs).forEach((a) => { const [n, w] = obs[a]; if (!n) return; const [d, how] = demand(a); if (d == null) return;
    Object.keys(w).forEach((id) => { if (id === '_us') return; const [wins, ps] = w[id], sh = wins / n; if (sh <= 0) return;
      const u = d * sh, price = wins ? ps / wins : 0, rev = u * price;
      const s = S[id] || (S[id] = [0, 0, 0]); s[0] += u; s[1] += rev; s[2]++;
      (det[id] = det[id] || []).push([a, Math.round(u * 10) / 10, Math.round(rev), Math.round(sh * 100), how, Math.round(price)]); }); });
  const days = J(dS.exists ? dS.data().days : '', {});
  const top = Object.keys(S).filter((id) => S[id][0] >= 0.1).sort((x, y) => S[y][1] - S[x][1]).slice(0, 300);
  days[today] = {}; top.forEach((id) => { days[today][id] = [Math.round(S[id][0] * 10) / 10, Math.round(S[id][1]), S[id][2]]; });
  Object.keys(days).sort().reverse().slice(DAY_KEEP).forEach((k) => delete days[k]);
  const detOut = {}; top.slice(0, 200).forEach((id) => { detOut[id] = det[id].sort((x, y) => y[2] - x[2]).slice(0, 60); });
  const nDir = Object.keys(direct).length, nB = Object.values(bsr).filter((b) => b[0] > 0).length;

  await refO.set({ d: today, o: JSON.stringify(obs), r: JSON.stringify(bsr), e: JSON.stringify(ema), at: now, v: 1 });
  await refS.set({ days: JSON.stringify(days), det: JSON.stringify(detOut), day: today, at: now, v: 1,
    fit: { direct: nDir, ranks: nB, curves: Object.keys(fits).filter((g) => g !== '_all').length, all: fits._all ? fits._all.n : 0 } });
  console.log(`Competitor sales estimate: ${top.length} sellers today, demand from our sales on ${nDir} ASINs, ranks on ${nB} (${calls} rank calls, ${Math.max(0, need.length - calls * 20)} left).`);
}

module.exports = { runCompSales };
