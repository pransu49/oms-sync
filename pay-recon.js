// pay-recon.js — Payments & Claims (owner 11 Dec 2026: "order payment reconciliation — days to payment, payment not
// received, raise SAFE-T claim"). Called from spapi-sync.js on FULL runs (after the dashboard summary), so the orders
// are already in memory (SNAP) — 0 extra snapshot reads.
//
// What it does, per account:
//  1. Downloads Amazon's SETTLEMENT reports (Amazon makes them by itself for every payout — we never request them).
//     Each one lists, per order, the money Amazon paid and the bank deposit date. Max 12 new reports per run
//     (Amazon's download limit is ~1 per minute after a burst of 15), newest first; older ones follow next runs.
//  2. Puts every self-ship / Easy Ship order of the last 60 days into ONE status:
//       paid    money in the bank (days = deposit date - delivery date)
//       due     waiting, still inside the normal cycle (delivery + 7 days hold + payout)
//       late    PAY_LATE_DAYS+ days after delivery, no money, no refund  -> Seller Support case
//       short   paid, but Amazon took an extra deduction on the order      -> dispute
//       claim   refund given / parcel lost and the item did not come back  -> SAFE-T claim (deadline from `cb`)
//       won     SAFE-T reimbursement found in a settlement
//       back    refund given, item came back (RTO delivered / returned)     -> nothing to do (staff may mark damaged)
//       cod     self-ship COD: money comes from the courier, not Amazon
//  3. Saves it as JSON in spapiSnapshots/<acct>_pay_<run>_<i> (900 KB pieces) + spapiSnapshots/<acct>_payMeta.
//     The page (console/pay-claims.js) reads meta + pieces; staff actions (filed, rejected, item back, assigned)
//     live in main Firebase aikm_admin/payClaims, never here.
//
// Runs once per IST day (first full run after 5 AM IST); while old settlement reports are still waiting it runs on
// every full run until caught up. Firebase per run: reads 1 meta + previous pieces (~2-4) + 1 (proshipIndex, main);
// writes ~3-5; deletes the previous pieces. ~5 accounts x 1 run/day = ~40 reads + ~30 writes/day.
// Telegram (cat 'refunds'): claims with <= 5 days left + late payments, once a day per account.

const IST = 5.5 * 3600e3, DAY = 864e5;
const WINDOW_DAYS = Number(process.env.SAFE_T_DAYS || 30);        // SAFE-T filing window (owner can change it on the page too)
const AUTO_REIMB_DAYS = Number(process.env.AUTO_REIMB_DAYS || 50);   // Amazon proactive reimbursement window after a refund
const NORMAL_FEE = /easy\s*ship|weight\s*handling|shipping\s*(services|charges?|fee)|shippingservices|delivery\s*services|postage|closing\s*fee|commission|referral|technology\s*fee|fixed\s*closing|base\s*fee|tax\s*on\s*fee|[ics]gst|fee\s*tax/i;   // 'Base fee' + 'Tax on fee - IGST' = Easy Ship fee lines (owner 19 Dec 2026)
const EXTRA_FEE = /adjust|charge\s*back|chargeback|reversal|penalt|claim|a-?to-?z|guarantee/i;
const PAY_LATE_DAYS = Number(process.env.PAY_LATE_DAYS || 14);    // delivery + 7 days hold + up to 7 days payout cycle
const RETURN_WAIT_DAYS = 14;                                      // refund given, no item back after this -> claim
const ORDER_DAYS = 60, KEEP_SET_DAYS = 100, MAX_REPORTS = 12, PIECE = 900000;
const SETTLE_TYPE = 'GET_V2_SETTLEMENT_REPORT_DATA_FLAT_FILE_V2';
// "Return not received · Easy Ship" (owner 11 Dec 2026): Amazon marked an Easy Ship order RTO / returned / lost / refunded,
// but the return was NOT accepted in OMS Guru (where the warehouse accepts returns). Each Easy Ship row gets
//   et  'rto' returned to seller · 'lost' lost/damaged · 'way' on the way back (returning / undeliverable / rejected) · 'ret' customer return refunded
//   ea  when Amazon marked it (esAt = time esSt changed, else Amazon's LastUpdateDate; refund date for 'ret')
//   om  OMS Guru status (main aikm_admin/omsReturnStatus, written by sync.js) · ok 1 = return accepted in OMS / received in RTO Check
// The page (console/return-not-received.js) builds the list; settings rnWin / rnWait live in main aikm_admin/payClaims.
const RN_WIN = 15, RN_WAIT = 5;
const LIABLE = /^CR-(SWITCHEROO|MISSING_PARTS|DEFECTIVE|DAMAGED_BY_CARRIER)|wrong product|defective|incomplete|broken|damaged/i;                                    // defaults: SAFE-T window from "returned", wait before "claim now"
const OMS_ACCEPTED = /(return|rto)\w*[\s_-]*(received|recieved|complete|completed|delivered|accepted|done)|^returned$|returned to (seller|warehouse|origin)/i;   // owner 13 Dec 2026: also RTO Delivered etc.

const rs0 = (v) => '₹' + Math.round(Number(v) || 0).toLocaleString('en-IN');
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const num = (x) => { const v = parseFloat(String(x == null ? '' : x).replace(/,/g, '')); return isNaN(v) ? 0 : v; };

// Settlement dates come as "2026-11-15 05:30:00 UTC", "15.11.2026 05:30:00 UTC" or ISO.
function parseDate(s) {
  s = String(s || '').trim(); if (!s) return null;
  let m = s.match(/^(\d{2})\.(\d{2})\.(\d{4})(?:[ T](\d{2}):(\d{2}):(\d{2}))?/);
  if (m) return Date.UTC(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}):(\d{2}))?/);
  if (m && !/[+-]\d{2}:?\d{2}$|Z$/.test(s)) return Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  const t = Date.parse(s); return Number.isFinite(t) ? t : null;
}

async function downloadReport(spClient, reportDocumentId) {
  const doc = await spClient.callAPI({ operation: 'getReportDocument', endpoint: 'reports', path: { reportDocumentId } });
  if (Buffer.isBuffer(doc)) return doc.toString('utf-8');
  if (typeof doc === 'string') return doc;
  if (!doc || !doc.url) throw new Error('report document has no url');
  const zlib = require('zlib'), https = require('https');
  const raw = await new Promise((ok, bad) => {
    https.get(doc.url, (res) => { const c = []; res.on('data', (x) => c.push(x)); res.on('end', () => ok(Buffer.concat(c))); res.on('error', bad); }).on('error', bad);
  });
  return (doc.compressionAlgorithm || '').toUpperCase() === 'GZIP' ? zlib.gunzipSync(raw).toString('utf-8') : raw.toString('utf-8');
}

// One settlement file -> per order {amt, ref, x extra, xd reasons, st SAFE-T reimbursement, dep, sid, pd posted}
function parseSettlement(text, set) {
  const lines = String(text || '').split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return { sid: null, dep: null, n: 0 };
  const H = lines[0].split('\t').map((h) => h.trim().toLowerCase());
  const col = (name) => H.indexOf(name);
  const C = { sid: col('settlement-id'), dep: col('deposit-date'), end: col('settlement-end-date'), type: col('transaction-type'), oid: col('order-id'),
    at: col('amount-type'), ad: col('amount-description'), amt: col('amount'), pd: col('posted-date'), pdt: col('posted-date-time') };
  let sid = null, dep = null, n = 0;
  for (let i = 1; i < lines.length; i++) {
    const f = lines[i].split('\t'), g = (k) => (C[k] >= 0 ? String(f[C[k]] || '').trim() : '');
    if (!sid && g('sid')) sid = g('sid');
    if (!dep && g('dep')) dep = parseDate(g('dep'));
    const oid = g('oid'); if (!oid || !/^\d{3}-\d{7}-\d{7}$/.test(oid)) continue;
    const type = g('type'), at = g('at'), ad = g('ad'), a = num(g('amt')), pd = parseDate(g('pdt') || g('pd'));
    const o = set[oid] || (set[oid] = { amt: 0, ref: 0, x: 0, xd: [], st: 0, dep: null, sid: null, pd: null });
    if (/safe-?t/i.test(ad) || /safe-?t/i.test(type) || (a > 0 && /reimburs/i.test(ad + ' ' + type))) o.st = r2(o.st + a);   // SAFE-T or Amazon's own (proactive) reimbursement
    else if (/refund/i.test(type)) o.ref = r2(o.ref + a);
    else if (/^order$/i.test(type)) o.amt = r2(o.amt + a);
    // Easy Ship / shipping charges are the NORMAL cost of the order (owner 19 Dec 2026, 407-7981649-6579533: "Amazon Easy Ship Charges -64.90"
    // is correct, tool said "extra deduction"). Only adjustments / chargebacks / penalties count as extra.
    else if (NORMAL_FEE.test(ad + ' ' + at + ' ' + type) && !EXTRA_FEE.test(ad + ' ' + at + ' ' + type)) o.fee = r2((o.fee || 0) + a);
    else { o.x = r2(o.x + a); const why = (ad || at || type).slice(0, 60); if (why && a < 0 && !o.xd.includes(why) && o.xd.length < 4) o.xd.push(why); }
    if (/^order$/i.test(type) || /safe-?t/i.test(ad)) { o.sid = sid; o.dep = dep; }
    if (pd && (!o.pd || pd > o.pd)) o.pd = pd;
    n++;
  }
  // deposit date sits on the first (summary) row only: give it to every order of this file
  Object.values(set).forEach((o) => { if (o.sid === sid && !o.dep) o.dep = dep; });
  return { sid, dep, n };
}

// IS THE PAYMENT CORRECT? (owner 26 Dec 2026, "track correct payment, and lost and damaged shipment"). Until now a paid order was "paid"
// whatever the amount. Two checks on every paid, not refunded order that has Amazon's own fee events (order.fees.ev "S"):
//   less  bank amount is below: order total - Amazon's own fees - tax (TCS 0.5% + TDS 0.1%)              row.g = missing Rs
//   fee   Amazon's fees are above the usual fees of the SAME product at the SAME order value (median of 5+ orders)  row.g = extra Rs
// Fees in ev are negative and already include GST.
// SAFETY: when more than 10% of an account's checked orders look wrong, our formula is missing something for that account ->
// nothing is flagged, stats.pcHold = 1 and the page says so. Never show staff a wall of false alarms.
const TAX_CUT = 0.006, PC_HOLD = 0.10;
const pcTol = (v) => Math.max(5, v * 0.02);
function checkAmounts(list) {   // list: [{row, ev, s}] of paid orders -> sets row.ck 1 ok / 'less' / 'fee', row.g, row.ex, row.fe
  const med = (a) => { const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  const C = [], usual = {};
  list.forEach(({ row, ev, s }) => {
    if (!(row.v > 0) || !(row.am > 0) || row.rf) return;
    const S = Object.entries(ev || {}).filter(([k]) => k[0] === 'S').map(([, e]) => e || []); if (!S.length) return;
    const sum = (i) => S.reduce((a, e) => a + (Number(e[i]) || 0), 0), fee = -(sum(0) + sum(1) + sum(3)), ship = -sum(2), tax = row.v * TAX_CUT;
    const x = { row, fee: r2(fee), ship: r2(ship), tax: r2(tax), ex: r2(row.v - fee - tax), key: row.a && !row.mi ? `${row.a}|${row.q}|${Math.round(row.v)}|${row.e}` : '' };
    C.push(x); if (x.key) (usual[x.key] = usual[x.key] || []).push(x.fee);
  });
  // Ship-type fees: inside the order's payment, or billed as separate settlement lines (Easy Ship "Base fee")? Work it out from the account's own
  // payments, Easy Ship and self-ship apart: take them off only when that makes the usual gap smaller (27 Dec 2026 - always taking them off hid
  // Easy Ship short payments up to ~Rs 65).
  const fit = {};
  [0, 1].forEach((e) => {
    const G = C.filter((x) => (x.row.e ? 1 : 0) === e); if (!G.length) return;
    const F = G.filter((x) => x.ship > 0), g = (L, w) => med(L.map((x) => Math.abs(x.ex - (w ? Math.max(0, x.ship) : 0) - x.row.am)));
    const inside = F.length ? g(F, 1) <= g(F, 0) : false;
    G.forEach((x) => { if (inside) x.ex = r2(x.ex - Math.max(0, x.ship)); else x.ship = 0; });
    fit[e ? 'easy' : 'self'] = { n: G.length, shipFees: F.length, inside, usualGap: r2(med(G.map((x) => x.ex - x.row.am))) };
  });
  const bad = [];
  C.forEach((x) => {
    const { row } = x, gap = r2(x.ex - row.am), u = x.key && usual[x.key].length >= 5 ? med(usual[x.key]) : null;
    if (gap > pcTol(row.v)) bad.push([x, 'less', gap, null]);
    else if (u != null && x.fee - u > Math.max(5, u * 0.15)) bad.push([x, 'fee', r2(x.fee - u), r2(u)]);
  });
  const hold = C.length >= 30 && bad.length > C.length * PC_HOLD;
  C.forEach((x) => { x.row.ck = 1; });
  if (!hold) bad.forEach(([x, k, g, u]) => { Object.assign(x.row, { ck: k, g, ex: x.ex, fe: [x.fee, Math.max(0, x.ship), x.tax] }); if (u != null) x.row.uf = u; });
  return { checked: C.length, less: bad.filter((b) => b[1] === 'less').length, fee: bad.filter((b) => b[1] === 'fee').length, amt: r2(bad.reduce((a, b) => a + b[2], 0)), hold: hold ? 1 : 0, fit };
}
// Self-ship parcel the courier has not delivered and not updated for a long time = "may be lost, ask the courier"
const ML_DAYS = 30, ML_STILL = 10, NOT_MOVED = /PICKUP|ORDER_PLACED|AWB_REGISTERED|MANIFEST|BOOKED|CREATED|NEW|COURIER_ASSIGNED/i;
function maybeLost(ps, now) {
  if (!ps || ps.mem || !ps.t || (ps.s !== 'ok' && ps.s !== 'rto') || NOT_MOVED.test(ps.st || '')) return false;
  return now - ps.t >= ML_DAYS * DAY && now - (ps.u || ps.t) >= ML_STILL * DAY;
}

async function readPieces(db, col, acct, meta) {
  if (!meta || !meta.run || !meta.n) return null;
  const docs = await Promise.all(Array.from({ length: meta.n }, (_, i) => db.collection(col).doc(`${acct}_pay_${meta.run}_${i}`).get()));
  if (docs.some((d) => !d.exists)) return null;
  try { return JSON.parse(docs.map((d) => d.data().d || '').join('')); } catch (e) { return null; }
}

// Orders whose money Amazon still HOLDS (DD+7 deferral). An order with a posted charge (fees.ev "S" event) that is NOT in this
// list has been RELEASED by Amazon (owner 19 Dec 2026, 407-6901982-8209109: Seller Central "Released ₹269.89", tool said not received -
// the settlement report only comes when the payout period closes). null = list not complete -> not used.
async function readDeferredIds(spClient, apiGuard, marketplaceId) {
  if (apiGuard && apiGuard.isBlocked && apiGuard.isBlocked('finances', 'listTransactions')) return null;
  const ids = new Set(); let nt = null, pages = 0, tx = 0;
  try {
    do {
      const q = nt ? { nextToken: nt } : { postedAfter: new Date(Date.now() - 90 * 864e5).toISOString(), marketplaceId, transactionStatus: 'DEFERRED' };
      const res = await spClient.callAPI({ operation: 'listTransactions', endpoint: 'finances', query: q, options: { version: '2024-06-19' } });
      const p = res.payload || res;
      (p.transactions || []).forEach((x) => {
        tx++;
        const add = (L) => (L || []).forEach((r) => { if (/order/i.test(r.relatedIdentifierName || '') && r.relatedIdentifierValue) ids.add(String(r.relatedIdentifierValue)); });
        add(x.relatedIdentifiers); (x.items || []).forEach((it) => add(it.relatedIdentifiers));
      });
      nt = p.nextToken || null; pages++;
      if (nt) await new Promise((r) => setTimeout(r, 2100));
    } while (nt && pages < 80);
    // safety: if Amazon's answer carries no order ids, a missing id would look 'released' for every order -> don't use it
    if (tx > 20 && ids.size < tx * 0.3) { console.log(`Payments: deferred list has ${tx} transactions but only ${ids.size} order ids - released check skipped`); return null; }
    if (nt) { console.log(`Payments: deferred list not complete after ${pages} pages - released check skipped`); return null; }
    console.log(`Payments: ${ids.size} orders still held by Amazon (DD+7), ${pages} page(s)`);
    return ids;
  } catch (e) { console.log('Payments: deferred list not read:', e.message || e); return null; }
}

async function runPaymentRecon(ctx) {
  const { spClient, db, dbMain, SNAP, ACCOUNT_LABEL: acct, SNAP_COL: col, SYNC_MODE, apiGuard } = ctx;
  if (SYNC_MODE !== 'full' || String(process.env.PAY_RECON || 'on') === 'off') return;
  const now = Date.now(), ist = new Date(now + IST), day = ist.toISOString().slice(0, 10), hr = ist.getUTCHours();
  const metaRef = db.collection(col).doc(`${acct}_payMeta`);
  const m0 = await metaRef.get(), meta = m0.exists ? m0.data() : {};
  const force = String(process.env.PAY_RECON || '') === 'now' || (m0.exists && meta.v !== 12);   // v5 (19 Dec 2026): SAFE-T only when a refund was debited from us   // manual run, or once after an upgrade (v3: OMS-accepted returns are never claims)
  if (!force && meta.day === day && !meta.backlog) return;        // done today, nothing waiting
  if (!force && meta.day !== day && hr < 5 && !meta.backlog) return;   // daily run after 5 AM IST
  if (apiGuard && apiGuard.isBlocked && apiGuard.isBlocked('reports', 'getReports')) { console.log('Payments: Reports API paused by the guard - skipped.'); return; }
  console.log('Payments & Claims: reconciling settlements...');

  const prev = (await readPieces(db, col, acct, meta)) || {};
  const set = prev.set || {};                                      // orderId -> compact settlement data [amt, ref, x, xd, st, dep, sid, pd]
  Object.keys(set).forEach((k) => { const a = set[k]; set[k] = { amt: a[0], ref: a[1], x: a[2], xd: a[3] || [], st: a[4], dep: a[5], sid: a[6], pd: a[7] }; });
  // settlements read before v9 counted Easy Ship / shipping charges as "extra": clear those (only when every reason is a normal fee)
  Object.values(set).forEach((o) => { if (o.x && o.xd.length && o.xd.every((d) => NORMAL_FEE.test(d) && !EXTRA_FEE.test(d))) { o.x = 0; o.xd = []; } });
  const done = new Set(meta.done || []);

  // 1. settlement reports of the last 90 days
  let reports = [], tok = null, pages = 0;
  try {
    do {
      const q = tok ? { nextToken: tok } : { reportTypes: [SETTLE_TYPE], createdSince: new Date(now - 90 * DAY).toISOString(), pageSize: 100 };
      const res = await spClient.callAPI({ operation: 'getReports', endpoint: 'reports', query: q });
      const p = res.payload || res; (p.reports || []).forEach((r) => reports.push(r)); tok = p.nextToken || null; pages++;
      if (tok) await new Promise((r) => setTimeout(r, 2500));
    } while (tok && pages < 5);
  } catch (e) { console.log('Payments: settlement list not read:', e.message || e); }
  const todo = reports.filter((r) => r.processingStatus === 'DONE' && r.reportDocumentId && !done.has(r.reportId))
    .sort((a, b) => String(b.createdTime).localeCompare(String(a.createdTime)));
  let got = 0, rows = 0;
  for (const r of todo.slice(0, MAX_REPORTS)) {
    try {
      const txt = await downloadReport(spClient, r.reportDocumentId);
      const res = parseSettlement(txt, set); rows += res.n; got++; done.add(r.reportId);
    } catch (e) {
      console.log(`Payments: settlement ${r.reportId} not read: ${e.message || e}`);
      if (/quota|throttl|429/i.test(String(e.message || e))) break;
    }
  }
  const backlog = Math.max(0, todo.length - got);
  console.log(`Payments: ${reports.length} settlement reports on Amazon, ${got} new read (${rows} order lines), ${backlog} waiting for next runs.`);

  // 2. ProShip status per order (one read, main project)
  let idx = {};
  try { const d = await dbMain.collection('aikm_admin').doc('proshipIndex').get(); idx = d.exists ? JSON.parse(d.data().data || '{}') : {}; }
  catch (e) { console.log('Payments: ProShip index not read:', e.message || e); }

  // 2b. OMS Guru return status + RTO Check receipts + page settings (3 reads, main project)
  let omsRet = {}, rtoRec = {}, pcl = {}, rlog = {};
  // OMS Guru Return Log, uploaded on the Payments & Claims tab (owner 13 Dec 2026) -> main aikm_admin/omsReturnLog (1 read)
  try { const d = await dbMain.collection('aikm_admin').doc('omsReturnLog').get(); rlog = d.exists ? JSON.parse(d.data().s || '{}') : {}; }
  catch (e) { console.log('Payments: OMS return log not read:', e.message || e); }
  try {
    const [a, b, c] = await Promise.all(['omsReturnStatus', 'rtoReceived', 'payClaims'].map((k) => dbMain.collection('aikm_admin').doc(k).get()));
    omsRet = a.exists ? JSON.parse(a.data().s || '{}') : {}; rtoRec = b.exists ? (b.data().m || {}) : {}; pcl = c.exists ? c.data() : {};
  } catch (e) { console.log('Payments: OMS return status not read:', e.message || e); }
  const rnWin = +pcl.rnWin || RN_WIN, rnWait = pcl.rnWait != null ? +pcl.rnWait : RN_WAIT;

  const heldIds = await readDeferredIds(spClient, apiGuard, process.env.MARKETPLACE_ID || 'A21TJRUUN4KGV');
  // 3. one status per order
  const from = now - ORDER_DAYS * DAY, out = [], cnt = {}, paidRows = [];
  // COURIER MEMORY (owner 19 Dec 2026, 403-6006914-6190722 "RTO delivered, not a SAFE-T case"): proshipIndex keeps finished shipments only
  // 15 days, so an RTO delivered earlier dropped out and the order looked "refund + item not back". Keep the last known courier status from
  // our previous rows when the index no longer has the order.
  const prevPs = {};
  (prev.rows || []).forEach((r) => { if (r && r.o && !r.e && r.ss && r.ss !== 'ok') prevPs[r.o] = { s: r.ss, a: r.aw || '', c: r.cr || '', u: r.ea || r.dv || 0, st: r.sx || '', g: r.ag || '', mem: 1 }; });
  Object.values(SNAP.orders || {}).forEach((o) => {
    if (!o || o.account !== acct || !o.orderId || o.isCanceled || o.fulfillmentChannel === 'AFN') return;
    const p = Date.parse(o.purchaseDate); if (!Number.isFinite(p) || p < from) return;
    if (!/shipped|delivered/i.test(o.status || '') || /unshipped|partially/i.test(o.status || '')) return;
    const id = o.orderId, s = set[id], ps = idx[id] ? (idx[id].s !== 'cancelled' ? idx[id] : null) : (prevPs[id] || null), es = !!o.isEasyShip;
    const items = o.items || [], it = items[0] || {};
    // refund: settlement first, else Finance events saved on the order (fees.ev keys "R<posted date>")
    let rf = s && s.ref ? s.ref : 0, rd = null;
    Object.entries((o.fees && o.fees.ev) || {}).forEach(([k, e]) => { if (k[0] === 'R') { const t = Date.parse(k.slice(1)); if (Number.isFinite(t) && (!rd || t > rd)) rd = t; if (!rf && e && e[6]) rf = e[6]; } });
    if (!rd && s && s.ref && s.pd) rd = s.pd;
    // delivery date: ProShip delivered stamp, else Amazon's deliver-by date once it has passed
    let dv = null;
    if (ps && ps.s === 'delivered') dv = ps.u || ps.t || null;
    else if (es && /^delivered$/i.test(o.esSt || '')) dv = Date.parse(o.latestDeliveryDate) || null;
    else if (!ps || ps.s === 'ok') { const ld = Date.parse(o.latestDeliveryDate); if (Number.isFinite(ld) && ld < now) dv = ld; }
    const base = dv || p, daysSince = Math.floor((now - base) / DAY);
    const row = { o: id, p, e: es ? 1 : 0, v: r2(o.total), n: String(it.title || '').slice(0, 70), a: it.asin || '', q: items.reduce((x, y) => x + (+y.qty || 1), 0) || 1,
      dv, cr: ps ? ps.c || '' : (es ? 'Amazon Easy Ship' : ''), aw: ps ? ps.a || '' : '', ss: ps ? ps.s : (es ? (o.esSt || '') : '') };
    if (s) { row.am = r2(s.amt); row.dep = s.dep || null; if (s.x) { row.x = s.x; row.xd = s.xd; } }
    if (rf) { row.rf = r2(Math.abs(rf)); row.rd = rd; }
    if (es) {                                                            // Return not received · Easy Ship
      const st = o.esSt || '', at = Date.parse(o.esAt || o.lu || '') || null;
      let et = '';
      if (/^ReturnedToSeller$/i.test(st)) et = 'rto';
      else if (/^(Lost|Damaged)$/i.test(st)) et = 'lost';
      else if (/^(ReturningToSeller|Undeliverable|RejectedByBuyer)$/i.test(st)) et = 'way';
      else if (rf) et = 'ret';
      if (et) {
        row.et = et; row.ea = et === 'ret' ? (rd || at || base) : (at || rd || base);
      }
    } else {                                                             // Return not received · SELF-SHIP (owner 19 Dec 2026, Sasta Store)
      let et = '';
      if (ps && ps.s === 'rto_delivered') et = 'rto';                    // courier says delivered back to us
      else if (ps && ps.s === 'lost') et = 'lost';
      else if (ps && ps.s === 'rto') et = 'way';                         // RTO on the way back
      else if (rf) et = 'ret';                                           // buyer refunded, item should come back
      if (et) { row.et = et; row.ea = et === 'ret' ? (rd || (ps && ps.u) || base) : ((ps && ps.u) || rd || base); }
    }
    // Item accepted back in OMS Guru / RTO Check (ANY order, not only Easy Ship - owner 13 Dec 2026, 408-1491716-3057130 was flagged
    // "raise claim" while OMS said Return Received). Such an order is never a claim.
    const om = omsRet[id], rr = rtoRec[id] || {};
    if (om) row.om = om[0];
    const L = rlog[id];                                                 // [received day, good, bad, reason, channel return delivered day]
    const accepted = !!(L || (om && OMS_ACCEPTED.test(om[0])) || rr.r || (rr.oms && rr.oms.s === 'done'));
    // Claim only where Amazon is liable: buyer return (not UND-* = RTO) with bad items / switcheroo / missing parts, or Easy Ship RTO damaged.
    let logClaim = '';
    if (L) {
      const rto = L[5] === 1 || /^UND/i.test(L[3] || ''), bad = +L[2] || 0;
      if (!rto && (bad > 0 || LIABLE.test(L[3] || ''))) logClaim = 'Buyer returned ' + (/SWITCHEROO|wrong/i.test(L[3]) ? 'a wrong item' : /MISSING|incomplete/i.test(L[3]) ? 'an incomplete item' : 'a damaged item') + ` (OMS: ${bad} bad · ${L[3] || 'no reason'})`;
      else if (rto && bad > 0 && es) logClaim = `Easy Ship RTO came back damaged (OMS: ${bad} bad)`;
      row.rl = L;
    }
    if (accepted) row.ok = 1;
    if (!es && ps) {                                                     // Lost & damaged view (owner 26 Dec 2026)
      if (ps.g === 'L') row.ag = 'L';                                    // booked through Lorrigo (else ProShip)
      if (ps.s === 'lost' && ps.st) row.sx = ps.st;                      // LOST or DAMAGED
      if (!accepted && maybeLost(ps, now)) { row.ml = 1; row.bk = ps.t; row.lu = ps.u || ps.t; }
    }
    if (items.length > 1) row.mi = 1;
    let k;
    const itemBack = accepted || (ps && ps.s === 'rto_delivered') || (es && /returnedtoseller/i.test(o.esSt || ''));
    const lost = !accepted && ((ps && ps.s === 'lost') || (es && /^(lost|damaged)$/i.test(o.esSt || '')));
    const released = !!heldIds && !rf && Object.keys((o.fees && o.fees.ev) || {}).some((x) => x[0] === 'S') && !heldIds.has(id);
    if (s && s.st > 0) { k = 'won'; row.am = r2(s.st); row.dep = s.dep || row.dep; }
    // SAFE-T pays back only money Amazon DEBITED from us (owner 19 Dec 2026, 407-6901982-8209109: Amazon rejected "seller not debited").
    // No refund on the order = nothing to claim on SAFE-T: a courier loss goes to the courier (ProShip), the order's money follows the normal payment rules.
    else if (logClaim && rf) { k = 'claim'; row.cw = logClaim; row.cb = Date.parse(L[4] || L[0]) || base; }
    else if (lost && rf) { k = 'claim'; row.cw = 'Lost / damaged by courier · refund debited'; row.cb = (ps && ps.u) || rd || base; }
    else if (rf) {
      const since = rd ? Math.floor((now - rd) / DAY) : daysSince;
      if (itemBack) k = 'back';
      else if (ps && ps.s === 'rto') { if (since >= RETURN_WAIT_DAYS + 7) { k = 'claim'; row.cw = 'Refund given · RTO parcel not back'; row.cb = rd || base; } else k = 'back'; }
      else if (since >= RETURN_WAIT_DAYS) { k = 'claim'; row.cw = 'Refund given · item not returned'; row.cb = rd || base; }
      else k = 'back';
      if (k === 'back' && !itemBack) row.bw = 'Return on the way';      // shown as "Waiting for return"
    }
    else if (accepted && !(s && s.amt > 0)) k = 'back';
    else if (lost && !(s && s.amt > 0)) { k = 'back'; row.cn = es ? 'Lost by Easy Ship - no refund debited, not a SAFE-T claim' : 'Lost by courier - no refund debited: raise a claim with the courier (ProShip), not SAFE-T'; }                // RTO came back, no money expected - not a late payment
    else if (o.pay === 'COD' && !es) k = 'cod';
    else if (s && s.amt > 0 && s.dep && s.dep <= now) k = s.x < -5 ? 'short' : 'paid';
    else if (s && s.amt > 0) k = 'due';
    else if (released) { k = 'due'; row.rel = 1; row.am = r2(o.total); }   // released by Amazon, not yet in a closed settlement                                   // released, deposit date still ahead
    else k = daysSince >= PAY_LATE_DAYS && (dv || daysSince >= PAY_LATE_DAYS + 7) ? 'late' : 'due';
    // Amazon's PROACTIVE REIMBURSEMENT (owner 19 Dec 2026, Seller Central: "you will receive a reimbursement within 50 days of refund date ...
    // not eligible for SAFE-T"): a refunded order whose item never came back is paid by Amazon itself within 50 days. Not a claim until then;
    // only if no reimbursement arrived after 50 days it becomes a claim (highlighted, `na`). Returned-but-damaged/wrong items (logClaim) are not covered.
    if (k === 'claim' && rf && row.cw !== logClaim) {
      const au = (rd || row.cb || base) + AUTO_REIMB_DAYS * DAY;
      if (now < au) { k = 'auto'; row.au = au; }
      else { row.cb = au; row.na = 1; row.cw = 'Not auto-reimbursed by Amazon in ' + AUTO_REIMB_DAYS + ' days · ' + row.cw; }
    }
    if (k === 'paid' || k === 'short') row.d = Math.max(0, Math.round((row.dep - base) / DAY));
    else row.d = daysSince;
    row.k = k; cnt[k] = (cnt[k] || 0) + 1; out.push(row);
    if (k === 'paid') paidRows.push({ row, ev: (o.fees && o.fees.ev) || null, s });
  });

  const pc = checkAmounts(paidRows);
  console.log(`Payment amounts: ${pc.checked} of ${paidRows.length} paid orders checked · less money ${pc.less} · fee too high ${pc.fee} · ${rs0(pc.amt)}${pc.hold ? ' · HELD BACK (over 10% look wrong - check the formula for this account)' : ''} · fit ${JSON.stringify(pc.fit)}`);
  out.forEach((r) => { delete r.mi; });

  // 4. save: compact settlement memory (orders of the last ~100 days) + rows
  const keepFrom = now - KEEP_SET_DAYS * DAY, setOut = {};
  Object.entries(set).forEach(([k, a]) => { if ((a.pd || a.dep || now) >= keepFrom) setOut[k] = [a.amt, a.ref, a.x, a.xd && a.xd.length ? a.xd : 0, a.st, a.dep, a.sid, a.pd]; });
  const json = JSON.stringify({ v: 1, rows: out, set: setOut }), run = now.toString(36), n = Math.ceil(json.length / PIECE) || 1;
  for (let i = 0; i < n; i += 4) {
    await Promise.all(Array.from({ length: Math.min(4, n - i) }, (_, j) => db.collection(col).doc(`${acct}_pay_${run}_${i + j}`).set({ d: json.slice((i + j) * PIECE, (i + j + 1) * PIECE) })));
  }
  const claims = out.filter((r) => r.k === 'claim'), urgent = claims.filter((r) => WINDOW_DAYS - Math.floor((now - r.cb) / DAY) <= 5 && WINDOW_DAYS - Math.floor((now - r.cb) / DAY) > 0);
  const stats = { ...cnt, n: out.length, claimAmt: r2(claims.reduce((a, r) => a + (r.rf || r.v), 0)), urgent: urgent.length,
    lateAmt: r2(out.filter((r) => r.k === 'late').reduce((a, r) => a + r.v, 0)), pcN: pc.checked, pcHold: pc.hold };
  await metaRef.set({ v: 12, run, n, at: now, day, backlog, done: [...done].slice(-400), stats, window: WINDOW_DAYS, lateDays: PAY_LATE_DAYS });
  if (meta.run && meta.run !== run) {
    await Promise.all(Array.from({ length: meta.n || 0 }, (_, i) => db.collection(col).doc(`${acct}_pay_${meta.run}_${i}`).delete().catch(() => {})));
  }
  console.log(`Payments: ${out.length} orders · paid ${cnt.paid || 0} · waiting ${cnt.due || 0} · late ${cnt.late || 0} · less money ${cnt.short || 0} · claim ${cnt.claim || 0} (${urgent.length} urgent) · won ${cnt.won || 0} · saved in ${n} piece(s).`);

  // Return not received · Easy Ship (same rules as the page)
  const rnDone = /^(back|skip|filed|rejected|won|dmgfiled)$/, rn = out.filter((r) => r.et && r.et !== 'way' && !r.ok && !rnDone.test(((pcl.c || {})[r.o] || {}).st || ''));
  const rnLeft = (r) => rnWin - Math.floor((now - r.ea) / DAY), rnAge = (r) => Math.floor((now - r.ea) / DAY);
  const rnOpen = rn.filter((r) => rnLeft(r) > 0), rnUrg = rnOpen.filter((r) => rnAge(r) >= rnWait && rnLeft(r) <= 3);
  const rnAmt = r2(rnOpen.reduce((a, r) => a + (r.rf || r.v || 0), 0));
  console.log(`Return not received (Easy Ship): ${rnOpen.length} open · ${rnUrg.length} with 3 days or less · ${rs0(rnAmt)} · ${out.filter((r) => r.et && r.ok).length} accepted in OMS.`);

  // Lost / damaged parcels nobody has raised a claim for yet (self-ship = courier; Easy Ship = only when a refund was debited)
  const pcMark = (r) => (pcl.c || {})[r.o] || {}, lostNow = out.filter((r) => r.et === 'lost' && !r.ok && (!r.e || r.rf) && !(r.am > 0 && !r.rf) && !pcMark(r).lc && !/^(filed|won|back|skip|rejected)$/.test(pcMark(r).st || ''));
  const less = pc.hold ? [] : out.filter((r) => (r.ck === 'less' || r.ck === 'fee') && !pcMark(r).pc);
  console.log(`Lost & damaged: ${lostNow.length} to claim · ${out.filter((r) => r.ml).length} may be lost (${ML_DAYS}+ days, no update ${ML_STILL}+ days).`);

  // 5. Telegram once a day
  // refunded, item not back, refund within 3 days = staff must check the SAFE-T page (some are eligible, file within 3 days of refund)
  const chk3 = out.filter((r) => r.rf && r.rd && !r.ok && now - r.rd < 3 * DAY && !/^(filed|back|skip|won)$/.test(((pcl.c || {})[r.o] || {}).st || '') && !((pcl.c || {})[r.o] || {}).sf);
  if (meta.day !== day && (urgent.length || cnt.late || rnOpen.length || chk3.length || lostNow.length || less.length)) {
    try {
      const { notify } = require('./telegram'), nm = process.env.ACCOUNT_NAME || acct, rs = (v) => '₹' + Math.round(v).toLocaleString('en-IN');
      const lines = [`<b>💰 Payments & Claims · ${nm}</b>`];
      if (urgent.length) lines.push(`🛡 <b>${urgent.length} SAFE-T claim${urgent.length > 1 ? 's' : ''} expire within 5 days</b> (${rs(urgent.reduce((a, r) => a + (r.rf || r.v), 0))})`);
      if (chk3.length) lines.push(`🔎 <b>${chk3.length} refund${chk3.length > 1 ? 's' : ''} to check on SAFE-T</b> (item not back · eligible ones must be filed within 3 days of the refund)`);
      if (claims.length) lines.push(`Claims to raise: ${claims.length} · ${rs(stats.claimAmt)}`);
      if (rnOpen.length) lines.push(`📦 <b>Easy Ship returns not received: ${rnOpen.length}</b> · ${rs(rnAmt)}${rnUrg.length ? ` — <b>${rnUrg.length} with 3 days or less to claim</b>` : ''}`);
      if (lostNow.length) lines.push(`📉 <b>Lost / damaged parcels to claim: ${lostNow.length}</b> · ${rs(lostNow.reduce((a, r) => a + (r.rf || r.v || 0), 0))}`);
      if (less.length) lines.push(`🧾 Paid less than correct: ${less.length} orders · ${rs(less.reduce((a, r) => a + r.g, 0))}`);
      if (cnt.late) lines.push(`⏳ Late payments: ${cnt.late} orders · ${rs(stats.lateAmt)} — raise a Seller Support case`);
      lines.push('Open: dalbhaat.in/pages/amazon?tab=paycl');
      await notify(lines.join('\n'), { html: true, cat: 'refunds' });
    } catch (e) { console.log('Payments: Telegram not sent:', e.message || e); }
  }
}

module.exports = { checkAmounts, maybeLost, runPaymentRecon, parseSettlement, parseDate };
