// Owner 19 Dec 2026 "safe": put back listings the one-asin-one-account cleanup ALREADY deleted although they sold in 30 days
// (dup-clean note "here N" = units of the deleted account at queue time). Queues SP-API spapiAddAsin/<acct>_<ASIN> {wantPrice = deleted price,
// source safe-restore} - the Add ASIN robot relists it (profit rule still applies). WRITE=on to queue, else prints only.
const admin = require('firebase-admin');
const main = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }, 'm').firestore();
const sp = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_SPAPI)) }, 's').firestore();
const WRITE = process.env.WRITE === 'on';
(async () => {
  const q = await main.collection('spapiListingDeletions').where('source', '==', 'one-asin-one-account').where('status', '==', 'applied').get();
  const want = [];
  q.forEach((d) => { const x = d.data(), m = /here (\d+)/.exec(x.note || ''); if (m && +m[1] > 0) want.push({ ...x, u: +m[1] }); });
  const by = {}; want.forEach((x) => { const k = x.account + '|' + x.asin; if (!by[k] || by[k].u < x.u) by[k] = x; });
  const rows = Object.values(by); let units = 0, ok = 0, noP = 0; const per = {};
  for (const x of rows) {
    units += x.u;
    const dl = await sp.collection('spapiDeletedListings').where('account', '==', x.account).where('sku', '==', x.sku).limit(1).get();
    const price = dl.empty ? null : Number(dl.docs[0].data().price) || null, qty = dl.empty ? null : Number(dl.docs[0].data().quantity) || null;
    if (!price) { noP++; console.log(`  NO PRICE ${x.account} ${x.asin} ${x.sku}`); continue; }
    per[x.account] = (per[x.account] || 0) + 1; ok++;
    console.log(`  ${x.account.padEnd(10)} ${x.asin} ${String(x.u).padStart(3)} units  Rs ${price}  ${(x.name || '').slice(0, 40)}`);
    if (WRITE) await sp.collection('spapiAddAsin').doc(`${x.account}_${x.asin}`).set({ account: x.account, asin: x.asin, barcode: null, qty: Math.max(1, Math.min(50, qty || 10)),
      cost: null, mrp: null, gst: null, wantPrice: price, status: 'pending', source: 'safe-restore', requestedAt: Date.now(), error: null, price: null, profit: null });
  }
  console.log(`Deleted listings that had sales: ${rows.length} (${units} units/30d). ${WRITE ? 'QUEUED' : 'would queue'} ${ok}, no price ${noP}. Per account ${JSON.stringify(per)}`);
})().catch((e) => { console.error(e); process.exit(1); });
