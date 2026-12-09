try { require('../fb-meter'); } catch (e) {} // Firebase usage meter (counts only)
// tools/amazon-cancel.js — cancels BUYER-REQUESTED cancellations on Amazon (owner 9 Dec 2026).
// Started ONLY by the "Cancel on Amazon (robot)" button in Self-Ship -> Cancel requests (after a confirm box). Never scheduled.
//
// How: Amazon Feeds API, feed type POST_FLAT_FILE_ORDER_ACKNOWLEDGEMENT_DATA (the "Order cancellation" flat file that is
// uploaded by hand in Seller Central), reason BuyerCanceled. Role needed: Inventory and Order Tracking.
// Safety, per order, before anything is sent:
//   - Amazon status must be Unshipped / PartiallyShipped (Shipped / Canceled / Pending -> skipped)
//   - no live ProShip AWB (cancel that shipment first)
//   - max 100 orders per run
// Input (env): ORDERS = "orderId:account,orderId:account"  DRY=true -> check only, sends nothing.
// Results: main Firestore aikm_admin/amazonCancel { live:{state,step,at,by}, r:{ orderId:{st,msg,a,at,feed} } } (console shows them).
// Firebase: 2 reads (proshipIndex + result doc) + ~4 writes per run.

const SellingPartnerAPI = require('amazon-sp-api');
const admin = require('firebase-admin');
const { accountOf } = require('../refund-accounts');

const MARKETPLACE_ID = 'A21TJRUUN4KGV';
const DRY = String(process.env.DRY || '').toLowerCase() === 'true';
const BY = String(process.env.REQUESTED_BY || 'console').slice(0, 60);
const REASON = 'BuyerCanceled';
const MAX = 100;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = admin.firestore();
db.settings({ ignoreUndefinedProperties: true });
const resRef = db.collection('aikm_admin').doc('amazonCancel');

const client = (token) => new SellingPartnerAPI({
  region: 'eu', refresh_token: token,
  credentials: { SELLING_PARTNER_APP_CLIENT_ID: process.env.SPAPI_CLIENT_ID, SELLING_PARTNER_APP_CLIENT_SECRET: process.env.SPAPI_CLIENT_SECRET },
});
async function call(sp, args) {
  for (let t = 0; t < 6; t++) {
    try { return await sp.callAPI(args); }
    catch (e) { if (/throttl|QuotaExceeded|429/i.test(String(e.code || e.message))) { await sleep(2500 * (t + 1)); continue; } throw e; }
  }
  throw new Error('Amazon kept saying too many requests');
}
const results = {};
const put = (id, a, st, msg, extra) => { results[id] = Object.assign({ st, msg: String(msg || '').slice(0, 300), a, at: Date.now() }, extra || {}); console.log(`${st.padEnd(8)} ${id} ${a} ${msg}`); };
async function live(state, step) {
  console.log(`[${state}] ${step}`);
  await resRef.set({ live: { state, step, at: Date.now(), by: BY, dry: DRY } }, { merge: true }).catch(() => {});
}
async function saveResults() {
  if (!Object.keys(results).length) return;
  const cur = (await resRef.get()).data() || {};
  const r = Object.assign({}, cur.r || {});
  const cut = Date.now() - 30 * 864e5; // keep 30 days
  Object.keys(r).forEach((k) => { if (!r[k] || r[k].at < cut) delete r[k]; });
  Object.keys(results).forEach((k) => { if (!(DRY && r[k] && r[k].st === 'done')) r[k] = Object.assign({ dry: DRY ? 1 : undefined }, results[k]); });
  await resRef.set(Object.assign({}, cur, { r }));
}

// Amazon's processing report -> { summary, errors: { rowNumber: message } }
function parseReport(text) {
  const lines = String(text || '').split(/\r?\n/);
  const summary = lines.filter((l) => /processed|successful|error|warning/i.test(l)).slice(0, 6).join(' | ').replace(/\t+/g, ' ');
  const errors = {};
  const hi = lines.findIndex((l) => /original-record-number/i.test(l));
  if (hi >= 0) {
    const cols = lines[hi].split('\t').map((c) => c.trim().toLowerCase());
    const cRow = cols.indexOf('original-record-number'), cType = cols.findIndex((c) => /error-type/.test(c)), cMsg = cols.findIndex((c) => /error-message/.test(c));
    lines.slice(hi + 1).forEach((l) => {
      const p = l.split('\t'); if (p.length < 2) return;
      const row = parseInt(p[cRow], 10); if (!row) return;
      if (!/error/i.test(cType >= 0 ? p[cType] : 'Error')) return;
      errors[row] = ((errors[row] ? errors[row] + ' / ' : '') + (cMsg >= 0 ? p[cMsg] : l)).slice(0, 300);
    });
  }
  return { summary, errors };
}
async function sendFeed(sp, rows) {
  // one line per order item; row number in Amazon's report = line number after the header (1-based)
  const tsv = ['order-id\tcancellation-reason-code\tamazon-order-item-code'].concat(rows.map((x) => [x.o, REASON, x.i].join('\t'))).join('\r\n') + '\r\n';
  const contentType = 'text/tab-separated-values; charset=UTF-8';
  const doc = await call(sp, { operation: 'createFeedDocument', endpoint: 'feeds', body: { contentType } });
  await sp.upload(doc, { content: tsv, contentType });
  const feed = await call(sp, { operation: 'createFeed', endpoint: 'feeds',
    body: { feedType: 'POST_FLAT_FILE_ORDER_ACKNOWLEDGEMENT_DATA', marketplaceIds: [MARKETPLACE_ID], inputFeedDocumentId: doc.feedDocumentId } });
  console.log(`Feed ${feed.feedId} submitted (${rows.length} line(s)).`);
  let info = null;
  for (let i = 0; i < 80; i++) { // up to ~35 min
    await sleep(i < 6 ? 15000 : 30000);
    info = await call(sp, { operation: 'getFeed', endpoint: 'feeds', path: { feedId: feed.feedId } });
    console.log(`  feed ${feed.feedId}: ${info.processingStatus}`);
    if (['DONE', 'FATAL', 'CANCELLED'].includes(info.processingStatus)) break;
  }
  let report = '';
  if (info && info.resultFeedDocumentId) {
    const rd = await call(sp, { operation: 'getFeedDocument', endpoint: 'feeds', path: { feedDocumentId: info.resultFeedDocumentId } });
    report = String(await sp.download(rd));
  }
  return { feedId: feed.feedId, status: info ? info.processingStatus : 'UNKNOWN', report };
}

(async () => {
  const list = String(process.env.ORDERS || '').split(/[,\n]+/).map((x) => x.trim()).filter(Boolean).map((x) => {
    const i = x.indexOf(':'); return { o: (i > 0 ? x.slice(0, i) : x).replace(/[^0-9-]/g, ''), acct: i > 0 ? x.slice(i + 1).trim() : '' };
  }).filter((x) => /^\d{3}-\d{7}-\d{7}$/.test(x.o));
  if (!list.length) throw new Error('No valid Amazon order IDs received.');
  if (list.length > MAX) throw new Error(`Too many orders in one go (${list.length}) - max ${MAX}.`);
  await live('running', `${DRY ? 'Checking' : 'Cancelling'} ${list.length} order(s)…`);

  let px = {};
  try { const d = await db.collection('aikm_admin').doc('proshipIndex').get(); px = d.exists && d.get('data') ? JSON.parse(d.get('data')) : {}; } catch (e) {}

  const byAcct = {};
  list.forEach((x) => {
    const A = accountOf(x.acct);
    if (!A) return put(x.o, x.acct, 'error', 'Account not known or its Amazon key is missing - cancel in Seller Central');
    (byAcct[A.key] = byAcct[A.key] || { A, orders: [] }).orders.push(x.o);
  });

  for (const { A, orders } of Object.values(byAcct)) {
    const sp = client(A.token), rows = [];
    for (const o of orders) {
      const p = px[o] || px['#' + o];
      if (p && p.a && p.s !== 'cancelled') { put(o, A.name, 'skipped', `ProShip shipment ${p.a} is live - cancel that shipment first`); continue; }
      try {
        const ord = await call(sp, { operation: 'getOrder', endpoint: 'orders', path: { orderId: o } }); await sleep(1100);
        const st = ord.OrderStatus || '';
        if (/^canceled$/i.test(st)) { put(o, A.name, 'done', 'Already cancelled on Amazon'); continue; }
        if (!/^(unshipped|partiallyshipped)$/i.test(st)) { put(o, A.name, 'skipped', `Amazon status is ${st} - cannot be cancelled by the robot`); continue; }
        let items = [], next = null;
        do {
          const r = await call(sp, { operation: 'getOrderItems', endpoint: 'orders', path: { orderId: o }, query: next ? { NextToken: next } : {} });
          items = items.concat(r.OrderItems || []); next = r.NextToken; await sleep(1100);
        } while (next);
        const asked = items.find((it) => it.BuyerRequestedCancel && String(it.BuyerRequestedCancel.IsBuyerRequestedCancel) === 'true');
        const why = asked ? (asked.BuyerRequestedCancel.BuyerCancelReason || 'buyer asked') : 'no buyer request flag on Amazon (OMS said Cancel Init)';
        const open = items.filter((it) => Number(it.QuantityOrdered || 0) > Number(it.QuantityShipped || 0));
        if (!open.length) { put(o, A.name, 'skipped', 'Nothing left to cancel (all items shipped)'); continue; }
        if (DRY) { put(o, A.name, 'ok', `Check only: can be cancelled (${open.length} item line(s), ${why})`); continue; }
        open.forEach((it) => rows.push({ o, i: String(it.OrderItemId), why }));
      } catch (e) { put(o, A.name, 'error', `Could not read the order from Amazon: ${e.code || e.message || e}`); }
    }
    if (!rows.length) continue;
    await live('running', `${A.name}: sending ${new Set(rows.map((x) => x.o)).size} cancellation(s) to Amazon…`);
    try {
      const f = await sendFeed(sp, rows);
      const { summary, errors } = parseReport(f.report);
      console.log('Amazon report:', summary || '(none)');
      const bad = {};
      rows.forEach((x, k) => { if (errors[k + 1]) bad[x.o] = (bad[x.o] ? bad[x.o] + ' / ' : '') + errors[k + 1]; });
      const orderIds = [...new Set(rows.map((x) => x.o))];
      for (const o of orderIds) {
        const why = rows.find((x) => x.o === o).why;
        if (bad[o]) { put(o, A.name, 'error', `Amazon refused: ${bad[o]}`, { feed: f.feedId }); continue; }
        if (f.status !== 'DONE') { put(o, A.name, 'error', `Amazon feed ended ${f.status} - check Seller Central`, { feed: f.feedId }); continue; }
        // read back the real status
        let st = '';
        try { st = (await call(sp, { operation: 'getOrder', endpoint: 'orders', path: { orderId: o } })).OrderStatus || ''; await sleep(1100); } catch (e) {}
        put(o, A.name, /canceled/i.test(st) ? 'done' : 'sent', /canceled/i.test(st) ? `Cancelled on Amazon (reason Buyer cancelled · ${why})`
          : `Accepted by Amazon, status still ${st || 'unknown'} - shows Canceled within minutes`, { feed: f.feedId });
      }
    } catch (e) {
      const msg = String(e.code || e.message || e);
      const perm = /unauthori|access.?denied|403/i.test(msg);
      [...new Set(rows.map((x) => x.o))].forEach((o) => put(o, A.name, 'error', perm ? 'Amazon says no permission for cancelling (role "Inventory and Order Tracking" needed) - cancel in Seller Central' : `Feed failed: ${msg}`));
    }
  }
  await saveResults();
  const n = (s) => Object.values(results).filter((x) => x.st === s).length;
  await live('done', `${DRY ? 'Check' : 'Cancel'} finished · done ${n('done') + n('sent')} · ok ${n('ok')} · skipped ${n('skipped')} · failed ${n('error')}`);
  process.exit(n('error') && !n('done') && !n('sent') && !n('ok') ? 1 : 0);
})().catch(async (e) => { console.error(e); await saveResults().catch(() => {}); await live('failed', String(e.message || e)); process.exit(1); });
