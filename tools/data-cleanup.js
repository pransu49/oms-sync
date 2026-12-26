// tools/data-cleanup.js - DELETES dead Firebase data (owner 26 Dec 2026: "yes delete", after the cleanup scan).
// Only the fixed list below - nothing else is ever touched:
//   main  : spapiKpiHistory (unused), old copies spapiInventory / spapiOrders / spapiCompetitivePricing (not written since 12 Nov,
//           nothing reads them), spapiRelistLog records older than KEEP_DAYS (60), spapiMrpUpdates / spapiHsnUpdates
//           FINISHED records (applied / stale) not changed for 60 days (pending + failed are never touched).
//   spapi : spapiMeta (unused), spapiSnapshots test/debug docs (*_debug, omsInventoryTest*, sellerx_job_test* / claudetest*),
//           old copies spapiInventory / spapiOrders / spapiCompetitivePricing.
// Daily budget so the free quota is never crossed: main MAX_MAIN deletes (+ same reads), spapi MAX_SPAPI deletes, and the SP-API
// part also stays under the quota brake (spapiSnapshots/_quota, deletes < 12,000 a day incl. robots).
// WRITE=on deletes; anything else = DRY RUN (only counts, ~30 reads). Progress in main aikm_admin/dataCleanup.
require('../fb-meter');
const admin = require('firebase-admin');

const WRITE = String(process.env.WRITE || '').toLowerCase() === 'on';
const KEEP_DAYS = 60;
const MAX_MAIN = Number(process.env.MAX_MAIN || 8000);
const MAX_SPAPI = Number(process.env.MAX_SPAPI || 8000);
const CUT = Date.now() - KEEP_DAYS * 864e5;
const LEGACY = ['spapiInventory', 'spapiOrders', 'spapiCompetitivePricing'];
const TEST_SNAP = /(^|_)debug$|^omsInventoryTest|^sellerx_job_(test|claudetest)/;

const app = (env, name) => admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env[env])) }, name).firestore();
const main = app('FIREBASE_SERVICE_ACCOUNT', 'main');
const sp = app('FIREBASE_SERVICE_ACCOUNT_SPAPI', 'spapi');
const cnt = async (q) => { try { return (await q.count().get()).data().count; } catch (e) { return 'err ' + e.message; } };

// delete docs of a query page by page, max `left` docs; returns number deleted
async function wipe(db, q, budget, keep) {
  let done = 0, last = null;
  while (budget.left > 0) {
    let qq = q.select().limit(Math.min(400, budget.left));
    if (last) qq = qq.startAfter(last);
    const s = await qq.get();
    budget.left -= s.size;            // each doc read counts against the day
    if (!s.size) break;
    last = s.docs[s.docs.length - 1];
    const del = keep ? s.docs.filter((d) => !keep(d)) : s.docs;
    if (del.length) { const b = db.batch(); del.forEach((d) => b.delete(d.ref)); await b.commit(); done += del.length; budget.left -= del.length; }
    if (s.size < 400) break;
  }
  return done;
}

(async () => {
  const stRef = main.collection('aikm_admin').doc('dataCleanup');
  const st = (await stRef.get()).data() || { total: {}, runs: [] };
  st.total = st.total || {};
  const out = {}, add = (k, n) => { out[k] = n; if (WRITE && typeof n === 'number') st.total[k] = (st.total[k] || 0) + n; };
  console.log(`DATA CLEANUP ${WRITE ? 'WRITE (deleting)' : 'DRY RUN (nothing deleted)'} - keep ${KEEP_DAYS} days, cut-off ${new Date(CUT).toISOString().slice(0, 10)}`);

  // ---------- what is left (cheap counts) ----------
  const left = {
    'main spapiKpiHistory': await cnt(main.collection('spapiKpiHistory')),
    'main spapiRelistLog older': await cnt(main.collection('spapiRelistLog').where('at', '<', CUT)),
    'main spapiRelistLog all': await cnt(main.collection('spapiRelistLog')),
    'main spapiMrpUpdates finished': await cnt(main.collection('spapiMrpUpdates').where('status', 'in', ['applied', 'stale'])),
    'main spapiHsnUpdates finished': await cnt(main.collection('spapiHsnUpdates').where('status', 'in', ['applied', 'stale'])),
    'spapi spapiMeta': await cnt(sp.collection('spapiMeta')),
  };
  for (const c of LEGACY) { left[`main ${c}`] = await cnt(main.collection(c)); left[`spapi ${c}`] = await cnt(sp.collection(c)); }
  const snapIds = (await sp.collection('spapiSnapshots').listDocuments()).map((r) => r.id).filter((id) => TEST_SNAP.test(id));
  left['spapi test docs'] = snapIds.length;
  Object.entries(left).forEach(([k, v]) => console.log(`LEFT ${k}: ${v}`));
  console.log(`TEST DOCS: ${snapIds.join(', ') || '-'}`);
  if (!WRITE) { console.log('DRY RUN done - run again with write=on to delete.'); process.exit(0); }

  // ---------- MAIN project ----------
  const bm = { left: MAX_MAIN };
  add('main spapiKpiHistory', await wipe(main, main.collection('spapiKpiHistory'), bm));
  for (const c of LEGACY) add(`main ${c}`, await wipe(main, main.collection(c), bm));
  add('main spapiRelistLog', await wipe(main, main.collection('spapiRelistLog').where('at', '<', CUT), bm));
  // finished MRP / GST-HSN requests: once every 30 days, only those not changed for 60 days (one doc per SKU, re-used)
  if (bm.left > 2000 && Date.now() - (st.reqAt || 0) > 30 * 864e5) {
    const old = (d) => (d.updateTime ? d.updateTime.toMillis() : Date.now()) > CUT;   // keep = changed in the last 60 days
    const m = await wipe(main, main.collection('spapiMrpUpdates').where('status', 'in', ['applied', 'stale']), bm, old);
    const h = await wipe(main, main.collection('spapiHsnUpdates').where('status', 'in', ['applied', 'stale']), bm, old);
    add('main spapiMrpUpdates', m); add('main spapiHsnUpdates', h);
    if (bm.left > 0) st.reqAt = Date.now();   // finished the whole list -> next check in 30 days
  }

  // ---------- SP-API project (respect the robots' quota brake) ----------
  let q = {};
  try { const s = await sp.collection('spapiSnapshots').doc('_quota').get(); q = s.exists ? s.data() : {}; } catch (e) {}
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
  const usedD = q.day === day ? (q.d || 0) : 0, usedR = q.day === day ? (q.r || 0) : 0;
  const bs = { left: Math.max(0, Math.min(MAX_SPAPI, 11000 - usedD, 25000 - usedR)) };
  console.log(`SP-API budget today: ${bs.left} (robots so far: ${usedR} reads, ${usedD} deletes)`);
  if (bs.left > 0) {
    if (snapIds.length) { const b = sp.batch(); snapIds.forEach((id) => b.delete(sp.collection('spapiSnapshots').doc(id))); await b.commit(); bs.left -= snapIds.length; }
    add('spapi test docs', snapIds.length);
    add('spapi spapiMeta', await wipe(sp, sp.collection('spapiMeta'), bs));
    for (const c of LEGACY) add(`spapi ${c}`, await wipe(sp, sp.collection(c), bs));
  }

  Object.entries(out).forEach(([k, v]) => console.log(`DELETED ${k}: ${v}`));
  const n = Object.values(out).reduce((a, v) => a + (Number(v) || 0), 0);
  st.runs = [[Date.now(), n], ...(st.runs || [])].slice(0, 30);
  st.at = Date.now();
  await stRef.set(st);
  console.log(`DATA CLEANUP done: ${n} deleted this run. Totals so far: ${JSON.stringify(st.total)}`);
  process.exit(0);
})().catch((e) => { console.error('DATA CLEANUP failed:', e.message || e); process.exit(1); });
