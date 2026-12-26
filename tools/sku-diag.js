// READ-ONLY (owner 26 Dec 2026 "out of stock + deleted, still in Buy Box lost"): where an ASIN / SKU still lives per account:
// inventory snapshot rows, listingIndex, deletion queue, userDeleted memory, central inventory plan. Input ASINS (comma list).
const admin = require('firebase-admin');
const main = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }, 'm').firestore();
const sp = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_SPAPI)) }, 's').firestore();
const ACCTS = ['sastastore', 'praso', 'vishal', 'munda', 'aikm'], Q = String(process.env.ASINS || '').toUpperCase().split(/[\s,]+/).filter(Boolean);
const COL = sp.collection('spapiSnapshots');
(async () => {
  for (const A of ACCTS) {
    const meta = (await COL.doc(`${A}_meta`).get()).data() || {}, n = (meta.chunks || {}).inventory || 0, refs = [];
    for (let i = 0; i < n; i++) refs.push(COL.doc(`${A}_inventory_${meta.run}_${i}`));
    const inv = []; (refs.length ? await sp.getAll(...refs) : []).forEach((c) => (c.exists ? c.data().items || [] : []).forEach((x) => x && inv.push(x)));
    const hit = inv.filter((x) => Q.includes(String(x.asin || '').toUpperCase()) || Q.includes(String(x.sku || '').toUpperCase()));
    const ud = (await COL.doc(`${A}_userDeleted`).get()).data() || {};
    const li = (await main.collection('listingIndex').doc(A).get()).data() || {};
    console.log(`== ${A} inventory rows=${inv.length} snapshot=${meta.syncedAt || ''} invAt=${meta.inventoryAt || meta.invAt || ''}`);
    for (const x of hit) {
      const del = (await main.collection('spapiListingDeletions').doc(`${A}_${String(x.sku).replace(/\//g, '%2F')}`).get()).data();
      console.log(`  ROW sku=${x.sku} asin=${x.asin} qty=${x.quantity} status=${x.status || ''} price=${x.price} open=${x.openDate || ''} fc=${x.fulfillmentChannel || ''} lastStockPush=${JSON.stringify(x.lastStockPush || null)}`);
      console.log(`     deletion=${del ? JSON.stringify({ st: del.status, src: del.source, err: del.error, at: del.requestedAt && del.requestedAt.toDate ? del.requestedAt.toDate().toISOString() : del.requestedAt, done: del.doneAt }) : 'none'} userDeleted=${JSON.stringify((ud.s || {})[x.sku] || null)} listingIndex=${JSON.stringify((li.skus || {})[x.sku] || null)}`);
    }
    Object.entries(ud.s || {}).filter(([s, v]) => Q.includes(String(v && v.a || '').toUpperCase()) || Q.includes(s.toUpperCase())).forEach(([s, v]) => console.log(`  USERDELETED ${s} ${JSON.stringify(v)}`));
    const ds = await main.collection('spapiListingDeletions').where('account', '==', A).where('asin', 'in', Q.slice(0, 10)).get().catch(() => null);
    ds && ds.forEach((d) => { const x = d.data(); console.log(`  DELQ ${d.id} st=${x.status} src=${x.source || ''} err=${String(x.error || '').slice(0, 120)}`); });
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
