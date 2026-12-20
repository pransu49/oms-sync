// READ-ONLY: duplicate cleanup (source one-asin-one-account, 19 Dec 2026) vs Buy Box now. ~700 main reads once + pricing chunks.
const admin = require('firebase-admin');
const sp = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_SPAPI)) }, 'sp').firestore();
const main = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }, 'main').firestore();
const COL = sp.collection('spapiSnapshots'), ACCTS = ['sastastore', 'munda', 'vishal', 'praso', 'aikm'];
(async () => {
  const os = (await COL.doc('ourSellers').get()).data().ids || {}, who = {}; Object.entries(os).forEach(([k, v]) => { who[v] = k; });
  const PR = {};
  for (const A of ACCTS) { const m = (await COL.doc(`${A}_meta`).get()).data() || {}, n = (m.chunks || {}).pricing || 0, refs = [];
    for (let i = 0; i < n; i++) refs.push(COL.doc(`${A}_pricing_${m.run}_${i}`));
    (refs.length ? await sp.getAll(...refs) : []).forEach((c) => (c.exists ? c.data().items || [] : []).forEach((it) => { if (it && it.asin) (PR[it.asin] = PR[it.asin] || {})[A] = it; })); }
  const q = await main.collection('spapiListingDeletions').where('source', '==', 'one-asin-one-account').get();
  const st = {}, out = [];
  q.forEach((d) => { const x = d.data(), asin = String(x.asin || '').toUpperCase(); st[x.status] = (st[x.status] || 0) + 1;
    if (x.status !== 'applied' && x.status !== 'done' && x.status !== 'deleted') return;
    const m = PR[asin] || {}; let anyWin = null, anyOffer = false;
    Object.values(m).forEach((it) => (it.offers || []).forEach((o) => { if (who[o.sellerId] || o.isMine) { anyOffer = true; if (o.isBuyBoxWinner) anyWin = who[o.sellerId] || 'me'; } }));
    out.push([x.account, asin, anyWin ? 'HELD by ' + anyWin : anyOffer ? 'NOT held (we still sell it)' : 'we no longer sell it']); });
  console.log('STATUS', JSON.stringify(st));
  const c = {}; out.forEach((r) => { const k = r[2].replace(/ by .*/, ''); c[k] = (c[k] || 0) + 1; }); console.log('RESULT', JSON.stringify(c));
  out.filter((r) => /NOT held|no longer/.test(r[2])).slice(0, 400).forEach((r) => console.log('DUP ' + r.join(' | ')));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
