// Read-only: Buy Box numbers saved per day (main aikm_admin/bbDaily) for every account. 1 main read.
const admin = require('firebase-admin');
const main = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }).firestore();
(async () => {
  const d = (await main.collection('aikm_admin').doc('bbDaily').get()).data() || {};
  Object.keys(d).forEach((a) => { const days = d[a] || {}; if (typeof days !== 'object') return;
    console.log('== ' + a);
    Object.keys(days).sort().slice(-12).forEach((k) => { const v = days[k] || {};
      console.log(`${k}  held ${v.held}  lost ${v.lost}  none ${v.none}  kh ${v.kh}  kn ${v.kn}  pct ${v.pct}  orders ${v.orders}  at ${v.at ? new Date(v.at + 19800e3).toISOString().slice(0, 16) : '-'}`); }); });
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
