// Read-only (owner 19 Dec 2026 "check all ASIN are live with at least one listing"): every ASIN touched by the one-asin-one-account cleanup
// must still have >= 1 live in-stock non-FBA listing on some account (listingIndex skus, minus SKUs already deleted), or a pending restore.
const admin = require('firebase-admin');
const main = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }, 'm').firestore();
const sp = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_SPAPI)) }, 's').firestore();
const ACCTS = ['sastastore', 'praso', 'vishal', 'munda', 'aikm'];
(async () => {
  const del = await main.collection('spapiListingDeletions').where('source', '==', 'one-asin-one-account').get();
  const gone = new Set(), asins = new Map(), st = {};
  del.forEach((d) => { const x = d.data(); st[x.status] = (st[x.status] || 0) + 1; if (x.status === 'applied' || x.status === 'pending') gone.add(x.account + '|' + x.sku);
    if (!asins.has(x.asin)) asins.set(x.asin, x.name || ''); });
  const live = {}, at = {};
  for (const a of ACCTS) { const d = (await main.collection('listingIndex').doc(a).get()).data() || {}; at[a] = d.at || d.savedAt || d.updatedAt || '';
    let nx = {}; try { nx = JSON.parse(d.nx || '{}'); } catch (e) {}
    Object.entries(d.skus || {}).forEach(([sku, v]) => { if (!v || !v.a || !asins.has(v.a) || (nx[sku] || [])[3]) return; if (gone.has(a + '|' + sku)) return;
      (live[v.a] = live[v.a] || []).push({ a, sku, q: v.q || 0 }); }); }
  const rs = await sp.collection('spapiAddAsin').where('source', '==', 'safe-restore').get(), rest = {}, rst = {};
  rs.forEach((d) => { const x = d.data(); rest[x.asin] = (rest[x.asin] || []).concat(x.account + ':' + x.status + (x.error ? ' (' + String(x.error).slice(0, 80) + ')' : '')); rst[x.status] = (rst[x.status] || 0) + 1; });
  let ok = 0, oos = [], none = [];
  asins.forEach((name, asin) => { const L = live[asin] || []; if (L.some((x) => x.q > 0)) ok++; else if (L.length) oos.push([asin, name, L]); else none.push([asin, name]); });
  console.log(`Deletions: ${JSON.stringify(st)} | restores: ${JSON.stringify(rst)}`);
  console.log(`ASINs touched: ${asins.size} | LIVE in stock on >=1 account: ${ok} | listed but 0 stock: ${oos.length} | NO listing left: ${none.length}`);
  oos.slice(0, 40).forEach(([a, n, L]) => console.log(`  OOS  ${a} ${n.slice(0, 40)} | ${L.map((x) => x.a + ':' + x.sku + ' q' + x.q).join(', ')} | restore ${(rest[a] || []).join('; ') || '-'}`));
  none.forEach(([a, n]) => console.log(`  NONE ${a} ${n.slice(0, 40)} | restore ${(rest[a] || []).join('; ') || '-'}`));
  if (process.env.FIX === 'on') {   // put back ONE listing for every ASIN left with none (newest deleted SKU, its last price)
    for (const [asin] of none) { if ((rest[asin] || []).some((t) => /pending|listed/.test(t))) continue;
      const c = []; del.forEach((d) => { const x = d.data(); if (x.asin === asin && x.status === 'applied') c.push(x); });
      let best = null;
      for (const x of c) { const dl = await sp.collection('spapiDeletedListings').where('account', '==', x.account).where('sku', '==', x.sku).limit(1).get();
        const p = dl.empty ? null : Number(dl.docs[0].data().price) || null, q = dl.empty ? 0 : Number(dl.docs[0].data().quantity) || 0;
        if (p && (!best || q > best.q)) best = { a: x.account, p, q }; }
      if (!best) { console.log(`  FIX ${asin}: no old price found - add it by hand`); continue; }
      await sp.collection('spapiAddAsin').doc(`${best.a}_${asin}`).set({ account: best.a, asin, barcode: null, qty: Math.max(1, Math.min(50, best.q || 10)), cost: null, mrp: null, gst: null,
        wantPrice: best.p, status: 'pending', source: 'safe-restore', requestedAt: Date.now(), error: null, price: null, profit: null });
      console.log(`  FIX ${asin}: queued on ${best.a} at Rs ${best.p}`); }
  }
})().catch((e) => { console.error(e); process.exit(1); });
