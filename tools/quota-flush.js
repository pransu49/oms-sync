// Adds this workflow run's Firestore use (from .fbmeter.jsonl, written by fb-meter.js / spapi-sync.js) to the daily free-quota counter
// spapiSnapshots/_quota (see quota.js). Runs as the LAST step of every workflow that uses the SP-API project. 1 read + 1 write per run.
const fs = require('fs');
const admin = require('firebase-admin');
const { dayKey } = require('../quota');
(async () => {
  let r = 0, w = 0, d = 0;
  try {
    fs.readFileSync('.fbmeter.jsonl', 'utf8').split('\n').forEach((l) => {
      if (!l.trim()) return; const x = JSON.parse(l);
      if (x.p === 'noworry-b7d56' || x.p === 'spapi') { r += x.r || 0; w += x.w || 0; d += x.d || 0; }
    });
  } catch (e) { /* nothing counted */ }
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_SPAPI) return console.log('quota-flush: no SP-API key');
  const db = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_SPAPI)) }).firestore();
  r += 1; w += 1;   // this step's own read + write
  const ref = db.collection('spapiSnapshots').doc('_quota'), day = dayKey();
  try {
    const out = await db.runTransaction(async (t) => {
      const s = await t.get(ref), q = s.exists && s.data().day === day ? s.data() : { day, r: 0, w: 0, d: 0, runs: 0 };
      const n = { day, r: (q.r || 0) + r, w: (q.w || 0) + w, d: (q.d || 0) + d, runs: (q.runs || 0) + 1, at: Date.now() };
      t.set(ref, n); return n;
    });
    console.log(`Free quota counter (${day}, US Pacific day): this run +${r} reads +${w} writes +${d} deletes -> today ${out.r} reads · ${out.w} writes · ${out.d} deletes`);
  } catch (e) { console.warn('quota-flush failed:', e.message || e); }
  try { fs.unlinkSync('.fbmeter.jsonl'); } catch (e) {}
})();
