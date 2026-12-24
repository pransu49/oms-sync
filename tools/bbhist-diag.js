// READ-ONLY (owner 24 Dec 2026 "Buy Box gained / lost always the same"): size + age of main aikm_admin/spapiBuyboxHistory (page's gained/lost memory).
const admin = require('firebase-admin');
const main = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }, 'm').firestore();
(async () => {
  const d = await main.collection('aikm_admin').doc('spapiBuyboxHistory').get();
  if (!d.exists) { console.log('DOC MISSING'); process.exit(0); }
  const x = d.data(), h = x.history || {}; let entries = 0;
  console.log('savedAt', x.savedAt, 'updateTime', d.updateTime && d.updateTime.toDate().toISOString(), 'bytes~', JSON.stringify(x).length);
  for (const [a, m] of Object.entries(h)) {
    const v = Object.values(m || {}); entries += 1 + v.length * 3;
    const ch = v.filter((s) => s && s.since > 0), last = ch.reduce((t, s) => Math.max(t, s.since), 0);
    const in6 = ch.filter((s) => Date.now() - s.since < 6 * 3600e3);
    console.log(`ACCT ${a} asins=${v.length} changedEver=${ch.length} lastChange=${last ? new Date(last).toISOString() : '-'} in6h gained=${in6.filter((s) => s.has).length} lost=${in6.filter((s) => !s.has).length}`);
  }
  console.log('INDEX ENTRIES ~', entries, '(Firestore limit 40,000 per doc)');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
