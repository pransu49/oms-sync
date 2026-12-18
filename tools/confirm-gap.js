// Read-only (owner 18 Dec 2026, "shipped all AIKM Pharma orders from our tool but tracking not on Amazon"): per account, Amazon
// self-ship orders still Unshipped in the SP-API snapshot that HAVE a live ProShip AWB, and where each one is stuck:
// OMS status / AWB in OMS / confirm robot result. No buyer data printed. ~40-100 reads.
const admin = require('firebase-admin');
const main = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }, 'main').firestore();
const oms = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_OMS)) }, 'oms').firestore();
const sp = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_SPAPI)) }, 'sp').firestore();
const nid = (v) => String(v || '').replace(/^`+/, '').replace(/^#/, '').replace(/\s+/g, '').trim();
(async () => {
  const ps = JSON.parse(((await main.collection('aikm_admin').doc('proshipIndex').get()).get('data')) || '{}');
  const live = {}; Object.entries(ps).forEach(([k, v]) => { if (v && v.a && v.s !== 'cancelled') live[nid(k)] = v; });
  const cf = (await main.collection('aikm_admin').doc('amazonConfirm').get());
  let done = {}; try { done = JSON.parse(cf.get('idsJson') || '{}'); } catch (e) {}
  const omsBy = {};
  (await require('../oms-chunks').cachedChunks(oms.collection('aikm_admin').doc('omsOrders').collection('chunks'))).forEach((d) => (d.get('orders') || []).forEach((o) => {
    const k = nid(o.channelOrderId); if (k && /amazon/i.test(o.channel || '')) (omsBy[k] = omsBy[k] || []).push(o);
  }));
  const rdy = ((await oms.collection('aikm_admin').doc('omsReadyToConfirm').get()).get('orders')) || [];
  const chs = {}; rdy.forEach((o) => { chs[o.channel] = (chs[o.channel] || 0) + 1; });
  console.log('omsReadyToConfirm lines by channel:', JSON.stringify(chs));
  const chAll = {}; Object.values(omsBy).forEach((L) => { const c = L[0].channel; chAll[c] = (chAll[c] || 0) + 1; });
  console.log('OMS Amazon orders by channel:', JSON.stringify(chAll));
  for (const a of String(process.env.ACCTS || 'aikm,praso,sastastore,vishal,munda').split(',')) {
    const m = await sp.collection('spapiSnapshots').doc(a + '_meta').get(); if (!m.exists) continue;
    const orders = await require('../snap-cache').readSnapKind(sp, a, 'orders', m.data());
    const why = {}, ex = {};
    orders.forEach((o) => {
      if (!o || !/^(unshipped|partiallyshipped)$/i.test(o.status || '') || o.isEasyShip || o.fulfillmentChannel === 'AFN') return;
      const p = live[o.orderId]; if (!p) return;
      const L = omsBy[o.orderId] || [], st = L.map((x) => x.status).join('/'), awb = L.map((x) => x.awb).find(Boolean) || '';
      const dn = done[o.orderId];
      if (L.length && !ex.__ch) ex.__ch = 1, console.log('  sample OMS line', a, o.orderId, JSON.stringify({ch: L[0].channel, st: L[0].status, awb: !!L[0].awb, ph: String(L[0].buyerPhone||'').replace(/\\D/g,'').length}));
      const r = !L.length ? 'not in OMS (15-day export)' : !awb ? `OMS ${st || '?'} - AWB not in OMS yet` : awb !== p.a ? `OMS AWB ${awb} differs from ProShip ${p.a}` :
        dn && !dn.ok ? 'Amazon rejected: ' + String(dn.e || '').slice(0, 90) : dn && dn.ok ? 'robot confirmed - Amazon snapshot not refreshed yet' :
        !L.every((x) => /^(new|ready to ship|packed|pending|confirmed)$/i.test(String(x.status || '').trim())) ? `OMS status ${st} (robot only confirms New/Ready/Packed)` : 'waiting for next robot run';
      why[r] = (why[r] || 0) + 1; (ex[r] = ex[r] || []).push(o.orderId);
    });
    const n = Object.values(why).reduce((s, x) => s + x, 0);
    console.log(`\n##### ${a}: ${n} self-ship order(s) booked on ProShip but still Unshipped on Amazon (snapshot ${m.get('syncedAt') || ''})`);
    Object.entries(why).sort((x, y) => y[1] - x[1]).forEach(([r, c]) => console.log(`  ${c} x ${r}   e.g. ${ex[r].slice(0, 4).join(', ')}`));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
