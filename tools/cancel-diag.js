// READ-ONLY (owner 22 Dec 2026, "this week cancelled orders ratio is too high, this is the reason of low sell"): per account + IST day
// orders vs cancelled (SP-API order snapshot), and for every cancelled order of the last 14 days: Easy Ship / self-ship, COD / prepaid,
// hours from order to cancel, cancelled after the ship-by time, our AWB booked, cancelled by our robot (buyer request), top products.
const admin = require('firebase-admin');
const main = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }, 'main').firestore();
const sp = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_SPAPI)) }, 'sp').firestore();
const ACCTS = ['sastastore', 'praso', 'vishal', 'munda', 'aikm'];
const ist = (t) => new Date(Date.parse(t) + 19800000).toISOString().slice(0, 10);
(async () => {
  let px = {}; try { px = JSON.parse(((await main.collection('aikm_admin').doc('proshipIndex').get()).data() || {}).data || '{}'); } catch (e) {}
  let rc = {}; try { rc = ((await main.collection('aikm_admin').doc('amazonCancel').get()).data() || {}).r || {}; } catch (e) {}
  const since = Date.now() - 21 * 864e5, wk = Date.now() - 14 * 864e5;
  for (const A of ACCTS) {
    const m = await sp.collection('spapiSnapshots').doc(A + '_meta').get(); if (!m.exists) continue;
    const orders = (await require('../snap-cache').readSnapKind(sp, A, 'orders', m.data())).filter((o) => o && o.purchaseDate && Date.parse(o.purchaseDate) >= since && o.fulfillmentChannel !== 'AFN');
    const day = {}; orders.forEach((o) => { const d = ist(o.purchaseDate), x = day[d] = day[d] || { o: 0, c: 0, es: 0, esc: 0 }; x.o++; if (o.isEasyShip) x.es++;
      if (o.status === 'Canceled') { x.c++; if (o.isEasyShip) x.esc++; } });
    console.log(`\n======== ${A} ========  day: orders / cancelled (rate) · EasyShip cancelled`);
    Object.keys(day).sort().forEach((d) => { const x = day[d]; console.log(`DAY ${A} ${d}  ${String(x.o).padStart(4)} / ${String(x.c).padStart(3)}  (${(100 * x.c / Math.max(1, x.o)).toFixed(1)}%)  ES ${x.esc}/${x.es}`); });
    const C = orders.filter((o) => o.status === 'Canceled' && Date.parse(o.purchaseDate) >= wk);
    const G = {}, add = (k) => G[k] = (G[k] || 0) + 1, P = {};
    C.forEach((o) => {
      const h = o.lu ? (Date.parse(o.lu) - Date.parse(o.purchaseDate)) / 36e5 : null;
      add(o.isEasyShip ? 'type: Easy Ship' : 'type: Self-ship'); add(o.pay === 'COD' ? 'pay: COD' : 'pay: prepaid');
      add(h == null ? 'time: unknown' : h < 0.5 ? 'time: < 30 min (payment / buyer at once)' : h < 6 ? 'time: 30 min - 6 h' : h < 24 ? 'time: 6 - 24 h' : h < 48 ? 'time: 1 - 2 days' : 'time: 2+ days');
      if (o.latestShipDate && o.lu && Date.parse(o.lu) > Date.parse(o.latestShipDate)) add('AFTER ship-by time (late)');
      const p = px[o.orderId] || px['#' + o.orderId]; if (p && p.a) add('our AWB was booked (' + (p.s || '') + ')');
      if (rc[o.orderId]) add('cancelled by our robot (buyer request)');
      (o.items || []).forEach((i) => { const k = (i.asin || '') + ' ' + String(i.title || i.name || '').slice(0, 50); P[k] = (P[k] || 0) + 1; });
    });
    console.log(`CANCELLED last 14 days: ${C.length} of ${orders.filter((o) => Date.parse(o.purchaseDate) >= wk).length}`);
    Object.entries(G).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(`WHY ${A} ${k} = ${v}`));
    Object.entries(P).sort((a, b) => b[1] - a[1]).slice(0, 12).forEach(([k, v]) => console.log(`TOP ${A} ${v}x ${k}`));
  }
  try {
    const oms = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_OMS)) }, 'oms').firestore();
    const h = ((await oms.collection('aikm_admin').doc('complaintsIndex').get()).data() || {}).health || {};
    Object.entries(h).forEach(([k, v]) => console.log('HEALTH', k, 'seller-cancel', JSON.stringify((v || {}).cancel), 'late', JSON.stringify((v || {}).late), 'ontime', JSON.stringify((v || {}).ontime)));
  } catch (e) { console.log('HEALTH error', e.message || e); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
