try { require('./fb-meter'); } catch (e) {} // Firebase usage meter (counts only)
// refund-verify.js — "Check status" button in Bulk Refund → Review & tick (owner 5 Dec 2026:
// "how can I make sure the order is getting refunded correctly, as ProShip status is not fetched here").
// READ-ONLY on Amazon and ProShip. For every order the console sends it finds:
//   ps  = ProShip shipment status (proshipIndex, else ProShip's order list for orders shipped since 12 Nov 2026)
//   az  = Amazon order status (getOrders, 50 orders per call)
//   rf  = amount Amazon already refunded (Finances API) -> also saved into refundChecks, so the refund robot skips it
// Saves OMS aikm_admin/refundVerify { v: { orderId: { ps, pst, aw, c, az, rf, rfAt, at } }, live: { state, step, done, total, updatedAt } }.
// Firebase: main 1 read; OMS ~3 reads + ~1 write per 25 orders. Amazon Finances allows ~1 call / 2 s -> ~2 s per order.
const https = require('https');
const admin = require('firebase-admin');
const SellingPartnerAPI = require('amazon-sp-api');
const { accountOf } = require('./refund-accounts');
const { refundOf } = require('./refund-check');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const nowIso = () => new Date().toISOString();
const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
const day = (off) => new Date(Date.now() + 5.5 * 3600e3 + off * 864e5).toISOString().slice(0, 10);
const PROSHIP_START = '2026-11-12';
const BASE = 'https://proship.prozo.com';

const main = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }, 'main').firestore();
const oms = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_OMS)) }, 'oms').firestore();
oms.settings({ ignoreUndefinedProperties: true });
const verRef = oms.collection('aikm_admin').doc('refundVerify');

function bucket(name) {
  const s = String(name || '').toUpperCase();
  if (/CANCEL/.test(s)) return 'cancelled';
  if (s === 'RTO_DELIVERED') return 'rto_delivered';
  if (/^RTO/.test(s)) return 'rto';
  if (s === 'DELIVERED') return 'delivered';
  if (/^(LOST|DAMAGED)$/.test(s)) return 'lost';
  return 'ok';
}
let token = '';
async function signin() {
  const res = await fetch(BASE + '/api/auth/signin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: process.env.PROSHIP_USERNAME, password: process.env.PROSHIP_PASSWORD }) });
  const j = await res.json().catch(() => ({})); if (!j.accessToken) throw new Error('ProShip login failed: ' + clip(j.message, 120)); token = j.accessToken;
}
function list(body) {
  return new Promise((resolve, reject) => {
    const u = new URL(BASE + '/api/order/external/details'), data = JSON.stringify(body);
    const req = https.request({ method: 'GET', hostname: u.hostname, path: u.pathname, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }, timeout: 60000 }, (res) => {
      let t = ''; res.on('data', (c) => (t += c)); res.on('end', () => { try { resolve(JSON.parse(t)); } catch (e) { reject(new Error('ProShip list not JSON (' + res.statusCode + ')')); } });
    });
    req.on('error', reject); req.on('timeout', () => req.destroy(new Error('ProShip list timed out'))); req.write(data); req.end();
  });
}
async function listRetry(body) { for (let i = 0; i < 4; i++) { try { return await list(body); } catch (e) { if (i === 3) throw e; await sleep(2000 * Math.pow(2, i)); if (i === 1) await signin().catch(() => {}); } } }

async function call(sp, args) {
  for (let t = 0; t < 6; t++) {
    try { return await sp.callAPI(args); }
    catch (e) { if (/throttl|QuotaExceeded|429/i.test(String(e.code || e.message))) { await sleep(2500 * (t + 1)); continue; } throw e; }
  }
  throw new Error('Amazon kept saying too many requests');
}

(async () => {
  let req = []; try { req = JSON.parse(process.env.REQ || '[]'); } catch (e) {}
  // AUTO (schedule, 3x a day - owner 6 Dec 2026): every order on the refund list, the Ready list and every scanned parcel
  // that is not refunded / cancelled yet. No need to press Check status for these.
  if (!req.length && process.env.AUTO === 'on') {
    const g = async (d) => { try { const x = await oms.collection('aikm_admin').doc(d).get(); return x.exists ? x.data() : {}; } catch (e) { return {}; } };
    const [list, prop, scan, prevV] = await Promise.all([g('omsRefundOrders'), g('refundProposals'), g('returnScans'), g('refundVerify')]);
    const seen = {}, pv = prevV.v || {};
    const add = (a, o, d) => { if (!/^\d{3}-\d{7}-\d{7}$/.test(o || '') || seen[o]) return; const v = pv[o]; if (v && (v.rf > 0 || v.az === 'Canceled')) return; seen[o] = 1; req.push({ a: a || '', o, d: d || '' }); };
    (list.orders || []).forEach((x) => add(x.a, x.o, String(x.d || '').slice(0, 10)));
    (prop.items || []).forEach((x) => add(x.a, x.o, ''));
    Object.values(scan.s || {}).forEach((x) => x && add(x.a, x.o, ''));
    console.log(`AUTO: ${req.length} order(s) to check (refund list + Ready list + scanned parcels, already refunded / cancelled skipped).`);
    if (!req.length) { console.log('Nothing to check.'); process.exit(0); }
  }
  req = req.filter((x) => x && /^\d{3}-\d{7}-\d{7}$/.test(x.o));
  const want = {}; req.forEach((x) => { want[x.o] = { a: x.a, d: String(x.d || '').slice(0, 10) }; });
  const ids = Object.keys(want); if (!ids.length) throw new Error('No orders received.');
  const total = ids.length, out = {}; ids.forEach((id) => (out[id] = { at: nowIso(), a: want[id].a || undefined }));
  const live = (step, done) => verRef.set({ live: { state: 'running', step, done: done || 0, total, by: process.env.REQUESTED_BY || 'console', updatedAt: nowIso() } }, { merge: true });
  console.log(`Checking ${total} order(s).`); await live('ProShip…');

  // 1. ProShip — the index (last 15 days), then ProShip's own list for older shipments since 12 Nov
  let idx = {}; try { idx = JSON.parse((await main.collection('aikm_admin').doc('proshipIndex').get()).get('data') || '{}'); } catch (e) {}
  ids.forEach((id) => { const v = idx[id]; if (v && v.a) Object.assign(out[id], { ps: v.s || 'ok', pst: clip(v.st, 30), aw: String(v.a), c: clip(v.c, 20) }); });
  const need = ids.filter((id) => !out[id].ps && (!want[id].d || want[id].d >= PROSHIP_START));
  if (need.length && process.env.PROSHIP_USERNAME) {
    try {
      await signin();
      const ds = need.map((id) => want[id].d).filter(Boolean).sort();
      const from = ds[0] && ds[0] > PROSHIP_START ? ds[0] : PROSHIP_START;
      const left = new Set(need); let rows = 0;
      for (let offset = 0; offset < 40000 && left.size; offset += 50) {
        const j = await listRetry({ created_from: from, created_to: day(1), offset, limit: 50 });
        const r = (j && j.data) || []; rows += r.length;
        r.forEach((o) => { const id = String(o.reference || o.referenceNumber || '').trim(); if (!left.has(id)) return;
          const s = bucket(o.orderStatus); if (s === 'cancelled' && out[id].ps) return; // a cancelled booking never hides a live one
          Object.assign(out[id], { ps: s, pst: clip(o.orderStatus, 30), aw: String(o.awbNumber || ''), c: clip(o.courierDetail && (o.courierDetail.parent || o.courierDetail.name), 20) });
          if (s !== 'cancelled') left.delete(id); });
        if (r.length < 50) break;
        if (offset % 1000 === 0) await live(`ProShip list… ${rows} shipments read`);
        await sleep(150);
      }
      console.log(`ProShip list: ${rows} rows read, ${need.length - left.size} of ${need.length} older orders found.`);
    } catch (e) { console.log('ProShip list skipped:', e.message); }
  }
  // 1b. NimbusPost — courier before ProShip (owner 6 Dec 2026: "check for NimbusPost as well"); only orders ProShip doesn't know
  const nNeed = ids.filter((id) => !out[id].ps || out[id].ps === 'cancelled');
  if (nNeed.length && process.env.NIMBUS_API_KEY) {
    try {
      await live('NimbusPost…');
      const left = new Set(nNeed), best = {};
      const ds = nNeed.map((id) => want[id].d).filter(Boolean).sort();
      const cutoff = new Date((ds[0] || day(-75)) + 'T00:00:00Z').getTime() - 3 * 864e5;
      const headers = { 'x-api-key': process.env.NIMBUS_API_KEY, 'x-api-secret': process.env.NIMBUS_API_SECRET, Accept: 'application/json' };
      let rows = 0;
      for (let page = 1; page <= 600; page++) {
        let j = null;
        for (let t = 0; t < 4 && !j; t++) { const r = await fetch(`https://api-v2.nimbuspost.com/v2/orders?limit=100&page=${page}`, { headers }); if (r.status === 429 || r.status >= 500) { await sleep(1500 * (t + 1)); continue; } j = await r.json().catch(() => ({})); }
        const data = (j && j.data) || []; rows += data.length;
        data.forEach((o) => {
          const id = String(o.order_number || '').replace(/^#/, '').trim(); if (!left.has(id)) return;
          const st = String(o.order_status || '').toLowerCase(), t = new Date(o.created_at || o.order_date).getTime() || 0;
          const cancelled = st.startsWith('cancel'), b = best[id];
          if (b && (!b.cancelled && cancelled || (b.cancelled === cancelled && b.t >= t))) return; // newest live shipment wins
          best[id] = { t, cancelled, st, o };
        });
        if (data.length < 100) break;
        const last = data[data.length - 1]; if (new Date(last.created_at || last.order_date).getTime() < cutoff) break;
        if (page % 20 === 0) await live(`NimbusPost… ${rows} shipments read`);
        await sleep(120);
      }
      let found = 0;
      Object.entries(best).forEach(([id, b]) => {
        const st = b.st, sh = b.o.shipment || {};
        const ps = b.cancelled ? 'cancelled' : st === 'rto_delivered' ? 'rto_delivered' : st.startsWith('rto') ? 'rto' : st === 'delivered' ? 'delivered' : /lost|damage|destroy|dispos|shortage|missing/.test(st) ? 'lost' : 'ok';
        if (out[id].ps && ps === 'cancelled') return;
        Object.assign(out[id], { ps, pst: clip(st.replace(/_/g, ' '), 30), aw: String(sh.awb || ''), c: clip(sh.courier_name, 20), src: 'nimbus' }); found++;
      });
      console.log(`NimbusPost: ${rows} shipments read, ${found} of ${nNeed.length} orders found.`);
    } catch (e) { console.log('NimbusPost skipped:', e.message); }
  }
  ids.forEach((id) => { if (!out[id].ps) out[id].ps = 'none'; });

  // 2. Amazon order status — 50 orders per call, per account
  await live('Amazon order status…');
  // orders without a known account (scanned by order ID): ask every account - only the owner account answers
  const noAcc = ids.filter((id) => !accountOf(want[id].a));
  const { connected } = require('./refund-accounts');
  if (noAcc.length) {
    for (const A of connected()) {
      const sp = new SellingPartnerAPI({ region: 'eu', refresh_token: A.token, credentials: { SELLING_PARTNER_APP_CLIENT_ID: process.env.SPAPI_CLIENT_ID, SELLING_PARTNER_APP_CLIENT_SECRET: process.env.SPAPI_CLIENT_SECRET } });
      const left = noAcc.filter((id) => !accountOf(want[id].a));
      for (let i = 0; i < left.length; i += 50) {
        try { const r = await call(sp, { operation: 'getOrders', endpoint: 'orders', query: { MarketplaceIds: ['A21TJRUUN4KGV'], AmazonOrderIds: left.slice(i, i + 50) } });
          ((r && r.Orders) || []).forEach((o) => { const id = o.AmazonOrderId; if (!want[id]) return; want[id].a = A.name; out[id].a = A.name; if (!want[id].d) want[id].d = String(o.PurchaseDate || '').slice(0, 10); }); } catch (e) {}
        await sleep(1100);
      }
    }
    console.log(`Account found for ${noAcc.filter((id) => accountOf(want[id].a)).length} of ${noAcc.length} order(s) without one.`);
  }
  const byAcc = {}; ids.forEach((id) => { const A = accountOf(want[id].a); if (A) (byAcc[A.key] = byAcc[A.key] || { A, ids: [] }).ids.push(id); });
  const sps = {};
  for (const { A, ids: list2 } of Object.values(byAcc)) {
    const sp = sps[A.key] = new SellingPartnerAPI({ region: 'eu', refresh_token: A.token, credentials: { SELLING_PARTNER_APP_CLIENT_ID: process.env.SPAPI_CLIENT_ID, SELLING_PARTNER_APP_CLIENT_SECRET: process.env.SPAPI_CLIENT_SECRET } });
    for (let i = 0; i < list2.length; i += 50) {
      try {
        const r = await call(sp, { operation: 'getOrders', endpoint: 'orders', query: { MarketplaceIds: ['A21TJRUUN4KGV'], AmazonOrderIds: list2.slice(i, i + 50) } });
        ((r && r.Orders) || []).forEach((o) => { if (out[o.AmazonOrderId]) out[o.AmazonOrderId].az = o.OrderStatus; });
      } catch (e) { console.log(`Amazon status ${A.name}: ${e.code || ''} ${clip(e.message, 120)}`); }
      await sleep(1100);
    }
  }

  // 3. Already refunded on Amazon (Finances API) — orders refundChecks does not know yet
  const chkRef = oms.collection('aikm_admin').doc('refundChecks');
  const known = ((await chkRef.get()).data() || {}).orders || {};
  const newly = {}; let n = 0, denied = {};
  for (const id of ids) {
    n++;
    if (known[id]) { out[id].rf = known[id].r; out[id].rfAt = known[id].at; continue; }
    if (out[id].az === 'Canceled' || denied[want[id].a]) continue;
    try { const r = await refundOf(want[id].a, id); if (r) { out[id].rf = r.refunded; out[id].rfAt = r.at; newly[id] = { r: r.refunded, at: r.at, a: want[id].a }; } }
    catch (e) { if (/unauthori|denied/i.test(String(e.code || '') + ' ' + String(e.message || ''))) denied[want[id].a] = 1; }
    if (n % 25 === 0) { await verRef.set({ v: Object.fromEntries(ids.slice(0, n).map((k) => [k, out[k]])) }, { merge: true }); await live('Amazon refunds…', n); }
    await sleep(2100);
  }
  if (Object.keys(newly).length) await chkRef.set({ orders: newly }, { merge: true });

  // 4. save — keep the newest 8,000 checked orders
  const cur = ((await verRef.get()).data() || {}).v || {};
  const merged = Object.assign({}, cur, out);
  const keep = Object.keys(merged).sort((a, b) => String(merged[b].at).localeCompare(String(merged[a].at))).slice(0, 8000);
  const v = {}; keep.forEach((k) => (v[k] = merged[k]));
  await verRef.set({ v, live: { state: 'done', step: 'Done', done: total, total, updatedAt: nowIso() } });
  const cnt = (f) => { const c = {}; ids.forEach((id) => { const k = f(out[id]); c[k] = (c[k] || 0) + 1; }); return JSON.stringify(c); };
  console.log('PROSHIP', cnt((x) => x.ps)); console.log('AMAZON', cnt((x) => x.az || '?')); console.log('REFUNDED', cnt((x) => (x.rf ? 'yes' : 'no')), 'new:', Object.keys(newly).length);
  process.exit(0);
})().catch(async (e) => {
  console.error('REFUND VERIFY FAILED:', e.message || e);
  try { await verRef.set({ live: { state: 'error', step: clip(e.message, 160), updatedAt: nowIso() } }, { merge: true }); } catch (_) {}
  process.exit(1);
});
