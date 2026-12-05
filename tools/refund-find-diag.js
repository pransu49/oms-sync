// Read-only: why does Bulk Refund "Find orders" say Not found? Looks for each id in every place the console searches
// (60-day refund list, uploaded OMS export, 15-day OMS) + OMS 60-day archive + Amazon SP-API order snapshots. ~60-120 reads.
const admin = require('firebase-admin');
const cert = (v) => admin.credential.cert(JSON.parse(process.env[v]));
const main = admin.initializeApp({ credential: cert('FIREBASE_SERVICE_ACCOUNT') }, 'main').firestore();
const oms = admin.initializeApp({ credential: cert('FIREBASE_SERVICE_ACCOUNT_OMS') }, 'oms').firestore();
const sp = admin.initializeApp({ credential: cert('FIREBASE_SERVICE_ACCOUNT_SPAPI') }, 'sp').firestore();
const ids = [...new Set((String(process.env.IDS || '').match(/\d{3}-\d{7}-\d{7}/g) || []))];
const cnt = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v}`).join(' · ');
(async () => {
  const want = new Set(ids); const where = {}; ids.forEach((i) => where[i] = {});
  console.log('Order ids given:', ids.length);
  // 1. 60-day refund list
  const rl = ((await oms.collection('aikm_admin').doc('omsRefundOrders').get()).data() || {});
  (rl.orders || []).forEach((o) => { if (want.has(o.o)) where[o.o].list = 1; });
  // 2. uploaded OMS export
  const meta = (await main.collection('aikm_admin').doc('omsUpload').get()).data();
  console.log('UPLOAD META', meta ? JSON.stringify(meta) : 'NONE - no OMS export is saved');
  const upDates = []; const upAcc = {}; let stale = 0, upLines = 0;
  if (meta) for (let k = 0; k < Math.max(meta.parts || 0, 30); k++) {
    const d = await main.collection('aikm_admin').doc('omsUpload_' + k).get(); if (!d.exists) { if (k >= (meta.parts || 0)) break; console.log('part', k, 'MISSING'); continue; }
    const x = d.data(), rows = JSON.parse(x.rows || '[]'), ok = x.stamp === meta.stamp;
    if (!ok) stale++;
    rows.forEach((o) => { if (ok) { upLines++; upAcc[o.a] = (upAcc[o.a] || 0) + 1; if (o.d) upDates.push(String(o.d)); } if (want.has(o.o)) where[o.o][ok ? 'upload' : 'oldUploadPart'] = o.a; });
  }
  upDates.sort(); console.log(`UPLOAD lines readable: ${upLines} · stale parts: ${stale} · accounts: ${cnt(upAcc)} · order dates ${upDates[0] || '-'} .. ${upDates[upDates.length - 1] || '-'}`);
  // 3. 15-day OMS + 4. 60-day archive
  const omsSeen = async (col, tag) => { const st = {}; (await oms.collection('aikm_admin').doc(col).collection('chunks').get()).forEach((d) => (d.data().orders || []).forEach((o) => { const id = String(o.channelOrderId || '').replace(/^[`'\s]+/, ''); if (want.has(id)) { where[id][tag] = `${o.channel} | ${o.status} | ${String(o.orderDate || "").slice(0, 10)} | price ${o.price === undefined || o.price === "" ? "NONE" : o.price}`; } })); };
  await omsSeen('omsOrders', 'oms15'); try { await omsSeen('omsArchive', 'archive'); } catch (e) { console.log('archive not read', e.message); }
  // 5. Amazon SP-API snapshots (all accounts)
  for (const a of ['sastastore', 'praso', 'vishal', 'munda', 'aikm']) {
    const m = await sp.collection('spapiSnapshots').doc(a + '_meta').get(); if (!m.exists) continue;
    try { (await require('../snap-cache').readSnapKind(sp, a, 'orders', m.data())).forEach((o) => { if (o && want.has(o.orderId)) where[o.orderId].amazon = `${a} | ${o.status} | ${o.isEasyShip ? 'EasyShip' : o.fulfillmentChannel} | ${String(o.purchaseDate || '').slice(0, 10)}`; }); } catch (e) { console.log('snapshot', a, e.message); }
  }
  // summary
  const sum = {}, byAmz = {}, months = {};
  ids.forEach((i) => { const w = where[i]; const k = w.list ? 'in 60-day refund list' : w.upload ? 'in uploaded export' : w.oldUploadPart ? 'only in an OLD upload part' : w.oms15 ? 'in 15-day OMS' : w.archive ? 'ONLY in OMS archive (tool does not search it)' : w.amazon ? 'ONLY on Amazon (not in any OMS data)' : 'NOWHERE';
    sum[k] = (sum[k] || 0) + 1; if (w.amazon) { const p = w.amazon.split(' | '); byAmz[p[0] + ' ' + p[1] + ' ' + p[2]] = (byAmz[p[0] + ' ' + p[1] + ' ' + p[2]] || 0) + 1; const mo = p[3].slice(0, 7); months[mo] = (months[mo] || 0) + 1; } });
  console.log('\nSUMMARY', cnt(sum)); console.log('AMAZON says:', cnt(byAmz)); console.log('AMAZON order months:', cnt(months));
  const pr = { withPrice: 0, noPrice: 0 }; ids.forEach((i) => { const w = where[i].archive; if (w) pr[/price NONE/.test(w) ? 'noPrice' : 'withPrice']++; }); console.log('ARCHIVE amounts:', JSON.stringify(pr));
  ids.slice(0, 15).forEach((i) => console.log('SAMPLE', i, JSON.stringify(where[i])));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
