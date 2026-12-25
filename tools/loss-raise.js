try { require('../fb-meter'); } catch (e) {} // Firebase usage meter (counts only)
// LOSS ORDER -> RAISE PRICE robot (owner 18 Dec 2026: "for all accounts, where any order is loss making, increase the sale price of that
// ASIN and show me the details on the tool. Loss calculated from OMS and our tool both"; rule: self-ship profit below Rs 40, Easy Ship /
// other below Rs 15; new price = the Rs 20 profit price).
//
// Runs as a step of overdue-check.yml (same cached OMS chunks + snapshot copies -> almost no extra downloads), once an hour.
// For every Amazon order of the last 2 days (OMS Guru, all 5 accounts):
//   OMS profit  = sum of OMS line "profit"
//   our profit  = same maths as Self-Ship (console/proship-tab.js lineProfit): price x qty + buyer shipping x qty - cost - Amazon fees,
//                 minus shipping once per order (owner 18 Dec 2026): SELF-SHIP = Rs 40 per shipment (average);
//                 EASY SHIP = the fee Amazon really charged (Finance API events on the order), else Amazon's Easy Ship fee estimate
//   loss        = BOTH below the limit (40 self-ship, 15 Easy Ship / other); if only one can be worked out, that one decides.
// Single-product orders only (in a mixed order we can't say which product lost). FBA orders skipped.
// New price = listingIndex t (price that earns Rs 20, robot maths), only if HIGHER than the current price and not above MRP.
// Queued in SP-API spapiPriceUpdates/<acct>_<sku %2F> (source loss-raise) -> the sync sends it. Same SKU raised at most once per 24 h.
// Log for the page: main aikm_admin/lossRaise {j: JSON [[t, acct, orderId, sku, asin, title, our, oms, limit, type, from, to, status]], at, limits}
// (7 days, max 800); judged order ids in aikm_admin/lossRaiseSeen {s: JSON {orderId: t}} (4 days).
// Firebase per run: ~5 main listingIndex + 3 main docs + OMS chunk heads + snapshot metas (cached chunks); writes only when something new.
const admin = require('firebase-admin');
const main = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }, 'main').firestore();
const oms = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_OMS)) }, 'oms').firestore();
const sp = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_SPAPI)) }, 'sp').firestore();
const ACCTS = ['praso', 'sastastore', 'vishal', 'munda', 'aikm'];
const SELF_LIMIT = +(process.env.LOSS_SELF || 40), OTHER_LIMIT = +(process.env.LOSS_OTHER || 15);
const DAYS = +(process.env.LOSS_DAYS || 2), MAX_RAISE = 60, KEEP_DAYS = 7;
const WRITE = process.env.WRITE === 'on';
const nid = (v) => String(v || '').replace(/^`+/, '').replace(/^#/, '').replace(/\s+/g, '').trim();
const num = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, '')); return isNaN(n) ? 0 : n; };
const r2 = (n) => Math.round(n * 100) / 100;
const sidSafe = (s) => String(s).replace(/\//g, '%2F');
const dayOf = (v) => { const s = String(v || '').trim(); let m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const d = new Date(s.replace(/ (\d+):(\d+):(\d+) (AM|PM)$/, '')); return isNaN(d) ? '' : d.toISOString().slice(0, 10); };
function acctOf(ch) { const n = String(ch || '').replace(/\s*-\s*(Amazon).*$/i, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return ACCTS.find((k) => n === k) || ACCTS.find((k) => n.indexOf(k) === 0 || k.indexOf(n) === 0) || ''; }

(async () => {
  // Free-quota brake (owner 25 Dec 2026, quota.js): this is a check only - skip it when the SP-API project is close to its free daily limit
  { const Q = await require('../quota').spapiQuota(sp); if (Q.level !== 'ok' && process.env.GITHUB_EVENT_NAME !== 'workflow_dispatch') { console.log('Skipped to save the free Firebase quota (' + Q.level + ' mode).'); return; } }
  // once an hour: the workflow runs every 30 min (slots :10-:19 and :40-:49 UTC) - take only the :10 one, unless started by hand
  const m = new Date().getUTCMinutes();
  if (process.env.GITHUB_EVENT_NAME !== 'workflow_dispatch' && process.env.FORCE !== 'on' && m >= 30) { console.log('loss-raise: runs once an hour - skipped this slot'); process.exit(0); }
  const from = new Date(Date.now() + 5.5 * 36e5 - DAYS * 864e5).toISOString().slice(0, 10);

  // 1. OMS Amazon orders of the last DAYS days, grouped by order
  const orders = {};
  (await require('../oms-chunks').cachedChunks(oms.collection('aikm_admin').doc('omsOrders').collection('chunks'))).forEach((d) => (d.get('orders') || []).forEach((o) => {
    if (!/amazon/i.test(o.channel || '') || /cancel/i.test(o.status || '')) return;
    const day = dayOf(o.orderDate || o.slaDate); if (!day || day < from) return;
    const k = nid(o.channelOrderId); if (!k) return;
    (orders[k] = orders[k] || { ch: o.channel, day, lines: [] }).lines.push(o);
  }));
  const ids = Object.keys(orders);
  console.log(`OMS Amazon orders since ${from}: ${ids.length}`);
  if (!ids.length) process.exit(0);

  // 2. state + indexes
  const ref = main.collection('aikm_admin').doc('lossRaise');
  const sref = main.collection('aikm_admin').doc('lossRaiseSeen');   // judged order ids kept apart, so the page only downloads the small log
  const st = (await ref.get()).data() || {};
  let log = []; try { log = JSON.parse(st.j || '[]') || []; } catch (e) { log = []; }
  let seen = {}; try { seen = JSON.parse(((await sref.get()).data() || {}).s || '{}') || {}; } catch (e) { seen = {}; }
  const cutT = Date.now() - KEEP_DAYS * 864e5, cutS = Date.now() - (DAYS + 2) * 864e5;
  // seen[k] < 0 = 'no cost mapped' - re-checked every run until it is mapped (or 4 days old)
  Object.keys(seen).forEach((k) => { if (Math.abs(seen[k]) < cutS) delete seen[k]; });
  log = log.filter((x) => x[0] >= cutT);
  log.forEach((x) => { if (/^no cost mapped/.test(x[12]) && seen[x[2]] > 0) seen[x[2]] = -seen[x[2]]; });   // older rows wait for mapping too
  const lastRaise = {}; log.forEach((x) => { if (x[12] === 'raised') lastRaise[x[1] + '|' + x[3]] = Math.max(lastRaise[x[1] + '|' + x[3]] || 0, x[0]); });

  const LIX = {};
  for (const a of ACCTS) { const d = await main.collection('listingIndex').doc(a).get(); if (d.exists) LIX[a] = d.data(); }

  // Amazon's own order data: Easy Ship / FBA (only for the orders we look at)
  const amz = {};
  for (const a of ACCTS) {
    const md = await sp.collection('spapiSnapshots').doc(a + '_meta').get(); if (!md.exists) continue;
    (await require('../snap-cache').readSnapKind(sp, a, 'orders', md.data())).forEach((o) => { if (o && orders[o.orderId]) {
      // Easy Ship fee Amazon really charged (Finance events, incl. GST): column 2 of every non-refund event = shipping fees (negative)
      let esf = 0; const ev = (o.fees && o.fees.ev) || {}; Object.keys(ev).forEach((n) => { if (n.charAt(0) !== 'R') esf -= Number((ev[n] || [])[2]) || 0; });
      amz[o.orderId] = { acct: a, es: !!o.isEasyShip, fba: /afn|amazon/i.test(o.fulfillmentChannel || ''), esf: esf > 0 ? Math.round(esf * 100) / 100 : null }; } });
  }

  // 3. judge every order not judged before
  const raises = [], newLog = [];
  let judged = 0, losses = 0, remapped = 0;
  ids.forEach((k) => {
    if (seen[k] > 0) return;
    const retry = seen[k] < 0;
    const O = orders[k], a = (amz[k] && amz[k].acct) || acctOf(O.ch); if (!a || !LIX[a]) return;
    if (amz[k] && amz[k].fba) { seen[k] = Date.now(); return; }
    const ix = LIX[a], skus = ix.skus || {};
    const lines = O.lines, skuSet = new Set(lines.map((x) => x.sku || x.productName));
    if (!retry) judged++; seen[k] = Date.now();
    const self = !(amz[k] && amz[k].es) && !/easy/i.test(String(O.lines[0].orderType || ''));
    const limit = self ? SELF_LIMIT : OTHER_LIMIT;
    // OMS profit
    const omsHas = lines.some((x) => String(x.profit == null ? '' : x.profit).trim() !== '');
    const omsP = omsHas ? r2(lines.reduce((s, x) => s + num(x.profit), 0)) : null;
    // our profit
    let our = 0, ok = true, L0 = null;
    lines.forEach((x) => {
      let sku = x.sku; if (!skus[sku]) { const ol = (ix.orders || {})[k] || []; if (ol.length === 1) sku = ol[0].s; }
      let L = skus[sku]; const asin = String((L && L.a) || x.asin || '').toUpperCase();
      if ((!L || L.c == null) && asin) { const s2 = Object.entries(skus).find(([, v]) => v && v.c != null && String(v.a || '').toUpperCase() === asin); if (s2) L = Object.assign({}, s2[1], L || {}, { c: s2[1].c, k: s2[1].k, g: s2[1].g, fp: s2[1].fp }); }
      if (!L || L.c == null) { ok = false; return; }
      if (!L0) L0 = Object.assign({ sku }, L);
      const price = num(x.price), q = Math.max(1, num(x.qty) || 1);
      our += price * q + num(x.shippingCharge) * q - L.c * q - (L.fp != null ? L.fp : 2) * q;
    });
    // Shipping per order (owner 18 Dec 2026): self-ship = Rs 40 per shipment; Easy Ship = Amazon's real charge, else estimate
    // (listingIndex k = Easy Ship fee estimate on every account except Sasta Store, whose k is its self-ship courier -> + the gap).
    const SELF_SHIP_RS = 40, kk = L0 ? num(L0.k) : 0, real = amz[k] && amz[k].esf;
    const ship = self ? SELF_SHIP_RS : (real != null ? real : (a === 'sastastore' ? Math.max(kk + 15, 55) : Math.max(kk, 45)));
    const shipTxt = self ? 'ship ₹40' : (real != null ? 'Easy Ship fee ₹' + real + ' (Amazon)' : 'Easy Ship fee ≈₹' + ship);
    // the Rs 20 price t was worked out with k -> move it by the same difference
    const esGap = L0 ? ship - kk : 0;
    let ourP = null;
    if (ok && L0) ourP = r2(our - ship);
    const lossOur = ourP != null && ourP < limit, lossOms = omsP != null && omsP < limit;
    const loss = ourP != null && omsP != null ? (lossOur && lossOms) : (lossOur || lossOms);
    if (!loss) { if (retry && L0) { remapped++; log.forEach((x) => { if (x[2] === k && /^no cost mapped/.test(x[12])) x[12] = `mapped - profit now ₹${ourP}, no rise needed`; }); } return; }
    losses++;
    const x0 = lines[0], title = String(x0.productName || '').slice(0, 70);
    const row = (status, to, from2, sku, asin) => [Date.now(), a, k, sku || x0.sku || '', asin || '', title, ourP, omsP, limit, self ? 'self' : 'easy', from2 == null ? null : from2, to == null ? null : to, status, shipTxt];
    if (skuSet.size > 1) { newLog.push(row('mixed order - not raised')); return; }
    if (!L0) { if (retry) { seen[k] = -Math.abs(seen[k]); return; }   // still not mapped - no new row
      newLog.push(row('no cost mapped - map the product', null, null, x0.sku, x0.asin)); seen[k] = -Date.now(); return; }
    if (retry) { remapped++; log.forEach((x) => { if (x[2] === k && /^no cost mapped/.test(x[12])) x[12] = 'mapped - re-checked (see newer row)'; }); }
    const cur = num(L0.p), t = num(L0.t) > 0 ? Math.ceil(num(L0.t) + esGap) : 0, mrp = num(L0.m), asin = String(L0.a || '').toUpperCase();
    if (!(t > 0)) { newLog.push(row('no target price yet', null, cur, L0.sku, asin)); return; }
    if (mrp > 0 && t > mrp) { newLog.push(row(`₹20 profit needs ₹${t}, above MRP ₹${mrp}`, t, cur, L0.sku, asin)); return; }
    if (cur > 0 && t <= cur) { newLog.push(row('price already at / above the ₹20 profit price', t, cur, L0.sku, asin)); return; }
    const key = a + '|' + L0.sku;
    if (lastRaise[key] && Date.now() - lastRaise[key] < 864e5) { newLog.push(row('raised in the last 24 h', t, cur, L0.sku, asin)); return; }
    if (raises.length >= MAX_RAISE) { newLog.push(row('too many this run - next hour', t, cur, L0.sku, asin)); delete seen[k]; return; }
    lastRaise[key] = Date.now();
    raises.push({ a, sku: L0.sku, asin, from: cur || null, to: t, k });
    newLog.push(row('raised', t, cur, L0.sku, asin));
  });
  console.log(`Judged ${judged} new order(s) · ${losses} below the limit (self-ship ₹${SELF_LIMIT}, Easy Ship / other ₹${OTHER_LIMIT}) · ${raises.length} price rise(s)`);
  newLog.forEach((x) => console.log(`  ${x[1]} ${x[2]} ${x[3]} our=${x[6]} oms=${x[7]} limit=${x[8]} ${x[9]} ₹${x[10]} -> ₹${x[11]} : ${x[12]}`));

  if (!WRITE) { console.log('WRITE off - nothing saved.'); process.exit(0); }
  // 4. queue the price rises (same queue as the Amazon page Push button)
  for (let i = 0; i < raises.length; i += 400) {
    const b = sp.batch();
    raises.slice(i, i + 400).forEach((r) => b.set(sp.collection('spapiPriceUpdates').doc(`${r.a}_${sidSafe(r.sku)}`), {
      account: r.a, sku: r.sku, asin: r.asin || null, oldPrice: r.from, newPrice: r.to, status: 'pending', source: 'loss-raise',
      note: `Loss order ${r.k}`, requestedAt: admin.firestore.FieldValue.serverTimestamp() }));
    await b.commit();
  }
  if (judged || newLog.length || remapped) {
    log = log.concat(newLog).slice(-800);
    await sref.set({ s: JSON.stringify(seen), at: Date.now() });
    if (newLog.length || remapped || !st.at) await ref.set({ j: JSON.stringify(log), at: Date.now(), limits: { self: SELF_LIMIT, other: OTHER_LIMIT } });
    console.log('saved aikm_admin/lossRaise');
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
