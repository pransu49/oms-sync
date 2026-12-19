// Owner 19 Dec 2026 "safe": cancel queued one-asin-one-account deletions of any listing whose ASIN SOLD in 30 days on that account
// (listingIndex ax u30 > 0). Pending only -> status 'cancelled' (the robot only deletes 'pending'). ~6 reads + 1 write per cancel.
const admin = require('firebase-admin');
const main = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }).firestore();
const ACCTS = ['sastastore', 'praso', 'vishal', 'munda', 'aikm'];
(async () => {
  const AX = {}; for (const a of ACCTS) { const d = (await main.collection('listingIndex').doc(a).get()).data() || {}; try { AX[a] = JSON.parse(d.ax || '{}'); } catch (e) { AX[a] = {}; } }
  const q = await main.collection('spapiListingDeletions').where('source', '==', 'one-asin-one-account').get();
  const st = {}, per = {}; let cancel = [];
  q.forEach((d) => { const x = d.data(); st[x.status] = (st[x.status] || 0) + 1;
    if (x.status !== 'pending') return;
    const u = ((AX[x.account] || {})[x.asin] || [])[4] || 0;
    if (u > 0) { cancel.push(d.ref); per[x.account] = (per[x.account] || 0) + 1; } });
  for (let i = 0; i < cancel.length; i += 400) { const b = main.batch();
    cancel.slice(i, i + 400).forEach((r) => b.set(r, { status: 'cancelled', cancelledAt: Date.now(), cancelNote: 'owner safe mode: listing sold in 30 days' }, { merge: true })); await b.commit(); }
  const gone = {}; let gu = 0, gn = 0; q.forEach((d) => { const x = d.data(); if (x.status !== 'applied') return; const u = ((AX[x.account] || {})[x.asin] || [])[4] || 0;
    if (u > 0) { gn++; gu += u; gone[x.account] = (gone[x.account] || 0) + 1; } });
  console.log(`ALREADY DELETED that sold in 30d: ${gn} listings, ${gu} units, ${JSON.stringify(gone)}`);
  console.log(`Before: ${JSON.stringify(st)}`);
  console.log(`CANCELLED ${cancel.length} (sold in 30d): ${JSON.stringify(per)}. Still to delete (no sale): ${(st.pending || 0) - cancel.length}`);
})().catch((e) => { console.error(e); process.exit(1); });
