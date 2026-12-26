// READ-ONLY: 1 read per Firebase project, prints which one answers "Quota exceeded".
const admin = require('firebase-admin');
const P = { main: 'FIREBASE_SERVICE_ACCOUNT', spapi: 'FIREBASE_SERVICE_ACCOUNT_SPAPI', oms: 'FIREBASE_SERVICE_ACCOUNT_OMS' };
(async () => { for (const [k, env] of Object.entries(P)) { try { const db = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env[env])) }, k).firestore();
  const t = Date.now(); await db.collection('aikm_admin').doc('__probe').get(); console.log(`PROBE ${k} OK ${Date.now() - t} ms`); } catch (e) { console.log(`PROBE ${k} FAIL ${String(e.message || e).slice(0, 120)}`); } }
  process.exit(0); })();
