// Read-only lookup of given Amazon order ids across OMS chunks, proshipIndex, last ProShip jobs, amazonConfirm, omsTrackingPush. ~40 reads.
const admin = require('firebase-admin');
const main = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }, 'main').firestore();
const oms = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_OMS)) }, 'oms').firestore();
const nid = (v) => String(v || '').replace(/^`+/, '').replace(/^#/, '').replace(/\s+/g, '').trim();
let ids = String(process.env.IDS || '').split(/[\s,]+/).map(nid).filter(Boolean);
// short entries (e.g. the last 7 digits shown on screen) match any order id ending with them
const tails = ids.filter((x) => x.length < 19); const want = (k) => ids.includes(k) || tails.some((t) => k.endsWith(t));
(async () => {
  const byId = {}; (await oms.collection('aikm_admin').doc('omsOrders').collection('chunks').get()).forEach((d) => (d.get('orders') || []).forEach((o) => { const k = nid(o.channelOrderId); if (want(k)) (byId[k] = byId[k] || []).push(o); }));
  let idx = {}; try { idx = JSON.parse((await main.collection('aikm_admin').doc('proshipIndex').get()).get('data') || '{}'); } catch (e) {}
  const jobs = (await main.collection('proshipJobs').orderBy('createdAt', 'desc').limit(8).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
  const get = async (col, doc) => { try { const d = await main.collection(col).doc(doc).get(); return d.exists ? d.data() : {}; } catch (e) { return {}; } };
  const conf = await get('aikm_admin', 'amazonConfirm'), push = await get('aikm_admin', 'omsTrackingPush');
  if (tails.length) ids = [...new Set(ids.filter((x) => x.length >= 19).concat(Object.keys(byId)))];
  // Amazon's own status from the SP-API snapshots (optional)
  const amz = {};
  if (process.env.FIREBASE_SERVICE_ACCOUNT_SPAPI) {
    const sp = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_SPAPI)) }, 'sp').firestore();
    for (const a of ['praso', 'sastastore', 'vishal', 'munda', 'aikm']) {
      const md = await sp.collection('spapiSnapshots').doc(a + '_meta').get(); if (!md.exists) continue;
      try { (await require('../snap-cache').readSnapKind(sp, a, 'orders', md.data())).forEach((o) => { if (o && want(nid(o.orderId))) amz[nid(o.orderId)] = { acct: a, st: o.orderStatus || o.status, es: o.isEasyShip, esSt: o.esSt, fc: o.fulfillmentChannel, upd: o.lastUpdateDate || o.lu, latestShip: o.latestShipDate }; }); } catch (e) { console.log('snap', a, e.message); }
    }
  }
  // deliver-by dates (labels) + last label jobs
  const ddIdx = {}; try { (await main.collection('deliverByIndex').get()).forEach((d) => { const m = (d.data() || {}).orders || {}; const u = d.get('updatedAt'); console.log('DELIVERBY', d.id, Object.keys(m).length, 'orders, updated', u && u.toDate ? u.toDate().toISOString() : ''); Object.assign(ddIdx, m); }); } catch (e) { console.log('deliverBy', e.message); }
  try { (await main.collection('labelJobs').orderBy('createdAt', 'desc').limit(5).get()).forEach((d) => { const j = d.data(); console.log('LABELJOB', d.id, j.createdAt && j.createdAt.toDate ? j.createdAt.toDate().toISOString() : '', j.status, (j.ids || []).slice(0, 10).map((x) => x + '=' + (ddIdx[x] || 'NO-DATE')).join(' ')); }); } catch (e) { console.log('labelJobs', e.message); }
  for (const k of ids) {
    console.log('DELIVERBY-ORDER', k, ddIdx[k] || 'none');
    const o = byId[k] || [];
    const jr = jobs.map((j) => { const r = (j.results || {})[k]; const inJob = j.ids && Object.prototype.hasOwnProperty.call(j.ids, k); return r || inJob ? { job: j.id, at: j.createdAt && j.createdAt.toDate ? j.createdAt.toDate().toISOString() : '', status: j.status, res: r || 'in job, no result' } : null; }).filter(Boolean);
    console.log('ORDER', k, JSON.stringify({
      oms: o.map((x) => ({ ch: x.channel, st: x.status, awb: x.awb, courier: x.courier, sla: x.slaDate, item: String(x.productName || '').slice(0, 50), qty: x.qty, price: x.price, profit: x.profit, pin: x.buyerPincode, city: x.buyerCity })),
      amazon: amz[k] || null, proship: idx[k] || null, jobs: jr,
      amazonConfirm: (conf.ids || {})[k] || null, omsPush: { failed: (push.failed || {})[k] || null, stuck: (push.stuck || {})[k] || null, sent: (push.ids || {})[k] || null },
    }));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
