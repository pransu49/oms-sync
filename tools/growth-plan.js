try { require('../fb-meter'); } catch (e) {} // Firebase usage meter (counts only)
// TODAY'S PLAN (owner 26 Dec 2026, "make a tool for this, easily understandable, less human intervention").
// Works out the few actions that raise sales or profit on all 5 Amazon accounts and saves them in ONE doc (SP-API spapiSnapshots/growthPlan {j, at}).
// Screen = console/growth-plan.js. Input = data the sync robots already saved: main listingIndex/<acct> (price, cost, profit, sales) + pricing snapshot.
// It changes nothing on Amazon unless the owner switched "Do safe actions by itself" on (main aikm_admin/growthPlan.auto === true).
// THE REPO AND ITS LOGS ARE PUBLIC: print counts only - never products, costs, prices or profit.
const ACCTS = ['sastastore', 'munda', 'vishal', 'praso', 'aikm'];
const DAY = 864e5, MIN = 15, TEST_KEEP = 20, WAIT = 7, MAX_TOP = 10, MAX_AUTO = 10;
const r0 = Math.round;
const selfClose = (p) => (p <= 250 ? 20 : p <= 500 ? 26 : p <= 1000 ? 51 : 61);
const easyClose = (p) => (p <= 250 ? 2 : p <= 500 ? 23 : p <= 1000 ? 48 : 79);   // Rs 251-300 counted at the higher fee (tables disagree, so the safe side)
const landed = (o) => (+o.price || 0) + (+o.shipping || 0);

// Profit per order at price n. Starts from the robot's own profit `e` at today's price, moves it by the price and the closing-fee step.
// Munda / Vishal / Praso / AIKM ship BOTH ways, so the dearer of Easy Ship and self-ship (Rs 40 courier + self-ship closing fee) is counted.
function profitAt(L, acct, n, extra) {
  if (L.e == null || L.c == null || !(L.p > 0) || !(n > 0)) return null;
  const self = acct === 'sastastore', close = self ? selfClose : easyClose;
  let base = L.e;
  if (!self) {
    if (L.p > 250 && L.p <= 300) base -= 21 * 1.18;
    base -= Math.max(0, 40 + selfClose(L.p) * 1.18 - ((+L.k || 55) + close(L.p) * 1.18));
  }
  const ref = (p) => (p > 1000 ? p * 0.08 : 0);
  return Math.round((base + (n - L.p) - (close(n) - close(L.p) + ref(n) - ref(L.p)) * 1.18 - (extra || 0)) * 10) / 10;
}

/* data = { <acct>: { li: listingIndex doc, pricing: [items] } }, ours = {acct: sellerId}, S = settings {extra, done:{key:{t,st,k,from,to,u7,pf}}} */
function plan(data, ours, S, now) {
  const who = {}; Object.entries(ours || {}).forEach(([k, v]) => { who[v] = k; });
  const done = (S && S.done) || {}, extra = Math.max(0, +(S && S.extra) || 0), rows = [], sum = { u7: 0, p7: 0, byAcct: {} };
  for (const A of ACCTS) {
    const D = data[A]; if (!D || !D.li) continue;
    let nx = {}, ax = {}; try { nx = JSON.parse(D.li.nx || '{}'); } catch (e) {} try { ax = JSON.parse(D.li.ax || '{}'); } catch (e) {}
    const by = {}; Object.entries(D.li.skus || {}).forEach(([sku, L]) => { if (L && L.a) (by[String(L.a).toUpperCase()] = by[String(L.a).toUpperCase()] || []).push([sku, L]); });
    const pr = {}; (D.pricing || []).forEach((x) => { if (x && x.asin) pr[x.asin] = x; });
    const t = sum.byAcct[A] = { u7: 0, p7: 0 };
    Object.keys(by).forEach((asin) => {
      const x = ax[asin] || [], u7 = +x[1] || 0, p7 = Math.max(0, (+x[2] || 0) - u7), u30 = +x[4] || 0;
      t.u7 += u7; t.p7 += p7;
      const live = by[asin].filter(([, L]) => (+L.q || 0) > 0), pick = (live.length ? live : by[asin]).sort((a, b) => (b[1].c != null) - (a[1].c != null) || (+b[1].q || 0) - (+a[1].q || 0))[0];
      const sku = pick[0], L = pick[1], n = nx[sku] || [], P = pr[asin] || {}, o = P.offers || [], isUs = (y) => y.isMine || !!who[y.sellerId], isMe = (y) => y.isMine || who[y.sellerId] === A;
      const mine = o.find(isMe), wins = o.filter((y) => y.isBuyBoxWinner), others = o.filter((y) => !isUs(y));
      const w = wins.find((y) => !isUs(y)) || null, ship = mine ? +mine.shipping || 0 : null;
      const st = !live.length ? 'stock' : P.buyBoxStatus === 'no_buyable' ? 'blocked' : wins.some(isMe) ? 'held' : wins.some(isUs) ? 'ours' : !P.asin ? 'unknown' : !mine ? 'hidden' : w ? 'lost' : 'nobox';
      rows.push({ A, asin, sku, L, name: String(n[2] || P.name || asin).slice(0, 70), img: L.i || '', fba: n[3] === 1, u7, p7, u30, st, mine, w, ship, others, solo: wins.length === 1, cur: +L.p || null, mrp: +L.m || null });
    });
    sum.u7 += t.u7; sum.p7 += t.p7;
  }
  const acts = [], you = [], key = (r) => r.A + '|' + r.asin;
  const held = new Set(rows.filter((r) => r.st === 'held').map((r) => r.asin));
  const P = (r, n) => profitAt(r.L, r.A, n, extra);
  const add = (r, k, to, why, score) => { const pf0 = r.cur ? P(r, r.cur) : null; acts.push({ k, a: r.A, asin: r.asin, sku: r.sku, n: r.name, i: r.img, from: r.cur, to, pf0, pf1: to ? P(r, to) : pf0, u7: r.u7, p7: r.p7, u30: r.u30, q: +r.L.q || 0, why, score }); };
  const ask = (r, k, why, more) => you.push({ k, a: r.A, asin: r.asin, sku: r.sku, n: r.name, i: r.img, u30: r.u30, why, ...more });
  const results = { ok: 0, bad: 0, wait: 0 };
  for (const r of rows) {
    const d = done[key(r)], age = d ? (now - d.t) / DAY : Infinity;
    if (d && d.st === 'done' && age < WAIT) { results.wait++; continue; }
    if (d && d.st === 'skip' && age < WAIT) continue;
    // 7 full days after a price change: did it earn more than before? No -> offer the old price back.
    if (d && d.st === 'done' && (d.k === 'cut' || d.k === 'test' || d.k === 'raise') && age < 21 && d.pf != null && r.cur && Math.abs(r.cur - d.to) < 1) {
      const pNow = P(r, r.cur), was = (+d.u7 || 0) * d.pf, is = r.u7 * (pNow || 0);
      if (is >= was) { results.ok++; continue; }
      results.bad++;
      if (d.from > 0 && !(r.mrp && d.from > r.mrp)) add(r, 'undo', d.from, `The last price change did not help: ${d.u7} sold in the 7 days before it, ${r.u7} in the last 7 days.`, 5000 + r.u30);
      continue;
    }
    if (r.fba || r.st === 'stock' || r.st === 'blocked' || r.st === 'unknown') continue;
    if (r.L.c == null) { if (r.u30 >= 3) ask(r, 'cost', 'No purchase cost saved, so profit is not known.'); continue; }
    const now0 = r.cur ? P(r, r.cur) : null; if (now0 == null) continue;
    const okMrp = (p) => !r.mrp || p <= r.mrp;
    if (now0 < 0 && r.L.e - extra < 0 && r.u30 >= 3) {                                          // a loss by BOTH ways of counting shipping
      let p = Math.ceil(r.cur); while (P(r, p) < MIN && p < r.cur * 1.6) p++;
      if (okMrp(p) && P(r, p) >= MIN) add(r, 'loss', p, 'Every order loses money at today\'s price.', r.u30 * -now0 + 50);
      else ask(r, 'stop', `Loses ₹${r0(-now0)} an order and MRP leaves no room to raise the price. Buy cheaper or stop selling.`, { cost: r.L.c });
      continue;
    }
    if (r.st === 'hidden') { const wl = r.w ? landed(r.w) : null, ourL = r.cur + (r.A === 'sastastore' ? 74 : 80);   // far dearer than the winner = showing it again will not sell it
      if (r.u30 >= 5 && now0 >= MIN && !held.has(r.asin) && (!wl || ourL <= wl * 1.1)) add(r, 'relist', r.cur, 'In stock, but buyers cannot see your offer on Amazon.', r.u30 * now0 * 1.2); continue; }
    if (r.st === 'held') {                                                                     // room to earn more, only when we hold it alone
      const next = r.others.map(landed).filter((v) => v > 0).sort((a, b) => a - b)[0], myL = r.mine ? landed(r.mine) : null;
      if (r.solo && next && myL && next - myL >= 8 && r.u7 >= 2) {
        const p = Math.floor(Math.min(r.cur * 1.05, r.cur + next - myL - 2, r.mrp || Infinity));
        if (p > r.cur && P(r, p) >= now0 + 2) add(r, 'raise', p, `You have the Buy Box. The next seller is ₹${r0(next - myL)} dearer, so there is room.`, r.u30 * (P(r, p) - now0) * 0.8);
      }
      continue;
    }
    if (r.st === 'lost') {
      if (held.has(r.asin)) continue;
      const myL = landed(r.mine), wL = landed(r.w), p = Math.floor(wL - 1 - r.ship), pf = p > 0 ? P(r, p) : null;
      if (myL > wL && pf != null && p < r.cur) {
        if (pf >= MIN && p >= r.cur * 0.85 && okMrp(p) && r.u30 >= 1) add(r, 'cut', p, `The Buy Box seller is ₹${Math.max(1, r0(myL - wL))} cheaper, with shipping.`, r.u30 * pf);
        else if (pf < MIN && r.u30 >= 20) { const need = Math.floor(r.L.c - (MIN - pf)); if (need > 0) ask(r, 'buy', 'A price cut would lose money. Ask suppliers for this rate.', { cost: r.L.c, need }); }
      }
      continue;
    }
    if (r.st === 'nobox' && r.u30 >= 20 && now0 >= 28) {                                       // Amazon shows no Buy Box for anyone: small TEST only
      const p = Math.max(1, Math.floor(r.cur - Math.max(3, Math.min(15, r.cur * 0.08)))), pf = P(r, p);
      if (pf >= TEST_KEEP && p < r.cur) add(r, 'test', p, `No seller has the Buy Box. Test a small cut for 7 days. It must sell ${(now0 / pf).toFixed(1)} times as many to earn the same.`, r.u30 * pf * 0.35);
    }
  }
  // one account per ASIN (never let our own accounts chase each other), mixed kinds, best first
  const seen = new Set(), cnt = {}, cap = { relist: 4, cut: 5, raise: 3, test: 2, loss: 4, undo: 5 }, top = [];
  acts.sort((a, b) => b.score - a.score).forEach((a) => { if (seen.has(a.asin) || (cnt[a.k] || 0) >= cap[a.k] || top.length >= MAX_TOP) return; seen.add(a.asin); cnt[a.k] = (cnt[a.k] || 0) + 1; delete a.score; top.push(a); });
  const pickYou = (k, n) => { const had = new Set(); return you.filter((y) => y.k === k).sort((a, b) => b.u30 - a.u30).filter((y) => !had.has(y.asin) && had.add(y.asin)).slice(0, n); };
  // products that lost the most units, all accounts together, with only the reason the data proves
  const F = {}; rows.forEach((r) => { const f = F[r.asin] || (F[r.asin] = { asin: r.asin, n: r.name, i: r.img, u7: 0, p7: 0, best: null }); f.u7 += r.u7; f.p7 += r.p7; if (!f.best || r.p7 > f.best.p7) f.best = r; });
  const whyFell = (r) => {
    if (r.st === 'ours' || (held.has(r.asin) && r.st !== 'held')) return 'Another of our accounts has the Buy Box now.';
    if (r.st === 'stock') return 'Out of stock on Amazon.'; if (r.st === 'hidden') return 'Offer is not showing on Amazon.'; if (r.st === 'blocked') return 'Amazon has blocked this product for all sellers.';
    if (r.st === 'nobox') return 'No seller has the Buy Box. Amazon gives no reason.';
    if (r.st === 'lost') { const g = r0(landed(r.mine) - landed(r.w)), f = r.w.fba ? ' (ships from Amazon warehouse)' : r.w.prime ? ' (Prime)' : '';
      return g > 0 ? `Buy Box lost. Winner is ₹${g} cheaper${f}.` : `Buy Box lost, but your total price is not higher than the winner${f}.`; }
    return r.st === 'held' ? 'You have the Buy Box. Reason not known.' : 'Reason not known.'; };
  const fall = Object.values(F).filter((f) => f.p7 >= 4 && f.u7 < f.p7).sort((a, b) => (b.p7 - b.u7) - (a.p7 - a.u7)).slice(0, 20).map((f) => ({ asin: f.asin, n: f.n, i: f.i, a: f.best.A, u7: f.u7, p7: f.p7, why: whyFell(f.best) }));
  return { v: 1, at: now, extra, sum, top, you: [...pickYou('stop', 5), ...pickYou('buy', 10), ...pickYou('cost', 10)], fall, results, found: acts.length };
}
// what the robot may do alone once the owner switched it on: never tests or raises; cuts of max 5% that keep Rs 15 profit
const isSafe = (a) => a.k === 'relist' || a.k === 'undo' || a.k === 'loss' || (a.k === 'cut' && a.to >= a.from * 0.95 && a.pf1 >= MIN);
module.exports = { plan, profitAt, isSafe };
if (require.main !== module) return;

(async () => {
  const admin = require('firebase-admin'), { readSnapKind } = require('../snap-cache');
  const mk = (k, n) => admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env[k])) }, n).firestore();
  const sp = mk('FIREBASE_SERVICE_ACCOUNT_SPAPI', 'sp'), main = mk('FIREBASE_SERVICE_ACCOUNT', 'main'), COL = sp.collection('spapiSnapshots'), WRITE = process.env.WRITE === 'on';
  const Q = await require('../quota').spapiQuota(sp); if (Q.level === 'stop') { console.log('Free quota nearly used up - plan skipped.'); process.exit(0); }
  const ours = ((await COL.doc('ourSellers').get()).data() || {}).ids || {}, setRef = main.collection('aikm_admin').doc('growthPlan'), S = (await setRef.get()).data() || {}, data = {};
  for (const A of ACCTS) {
    const li = (await main.collection('listingIndex').doc(A).get()).data(); if (!li) continue;
    data[A] = { li, pricing: await readSnapKind(sp, A, 'pricing') };
  }
  const now = Date.now(), out = plan(data, ours, S, now), kinds = {}; out.top.forEach((a) => { kinds[a.k] = (kinds[a.k] || 0) + 1; });
  if (S.auto === true && WRITE) {
    const ist = (t) => new Date(t + 19800000).toISOString().slice(0, 10), used = Object.values(S.done || {}).filter((d) => d.by === 'robot' && ist(d.t) === ist(now)).length;
    const safe = out.top.filter(isSafe).slice(0, Math.max(0, MAX_AUTO - used));
    if (safe.length) {
      const b = sp.batch(), done = {}, ts = admin.firestore.FieldValue.serverTimestamp();
      safe.forEach((a) => {
        if (a.k === 'relist') b.set(sp.collection('spapiAddAsin').doc(`${a.a}_${a.asin}`), { account: a.a, asin: a.asin, barcode: null, name: a.n, qty: Math.max(1, Math.min(a.q || 10, 50)), cost: null, mrp: null, gst: null, wantPrice: a.to, status: 'pending', source: 'dash-relist', requestedAt: ts });
        else b.set(sp.collection('spapiPriceUpdates').doc(`${a.a}_${String(a.sku).replace(/\//g, '%2F')}`), { account: a.a, sku: a.sku, asin: a.asin, oldPrice: a.from, newPrice: a.to, status: 'pending', source: 'todays-plan', requestedAt: ts });
        done[a.a + '|' + a.asin] = { t: now, st: 'done', k: a.k, from: a.from, to: a.to, u7: a.u7, pf: a.pf0, by: 'robot' }; a.auto = 1;
      });
      await b.commit(); await setRef.set({ done }, { merge: true });
    }
    console.log(`Safe actions sent by the robot: ${safe.length}`);
  }
  const old = Object.keys(S.done || {}).filter((k) => now - S.done[k].t > 30 * DAY);   // forget marks older than 30 days
  if (WRITE && old.length) { const args = []; old.forEach((k) => args.push(new admin.firestore.FieldPath('done', k), admin.firestore.FieldValue.delete())); await setRef.update(...args); }
  const j = JSON.stringify(out);
  console.log(`Today's plan: ${out.top.length} actions ${JSON.stringify(kinds)} (of ${out.found}), ${out.you.length} for the owner, ${out.fall.length} falling, ${Math.round(j.length / 1024)} KB, write=${WRITE}`);
  if (WRITE) await COL.doc('growthPlan').set({ j, at: now });
  process.exit(0);
})().catch((e) => { console.error(e.message || e); process.exit(1); });
