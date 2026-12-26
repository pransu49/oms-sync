// tools/cleanup-scan.js - READ ONLY (owner 26 Dec 2026, "deep query and cleanup, no functionality breakdown").
// For every Firebase project: each top-level collection + its document COUNT (count() = 1 read per 1,000 docs),
// and the document ids of the small "settings" collections (aikm_admin, spapiSnapshots grouped by name pattern).
// Prints SCAN lines. Changes nothing. Cost: ~1-3k reads in total.
require('../fb-meter');
const admin = require('firebase-admin');

function app(envName, name) {
  const raw = process.env[envName];
  if (!raw) return null;
  try { return admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) }, name).firestore(); }
  catch (e) { console.log(`skip ${name}: ${e.message}`); return null; }
}
const PROJ = [['main', 'FIREBASE_SERVICE_ACCOUNT'], ['oms', 'FIREBASE_SERVICE_ACCOUNT_OMS'], ['spapi', 'FIREBASE_SERVICE_ACCOUNT_SPAPI']];
const LIST_IDS = new Set(['aikm_admin', 'spapiSnapshots']);

// group ids like "sastastore_orders_s_12" -> "*_orders_s_#" so the list stays short
const pat = (id) => id.replace(/^(praso|sastastore|vishal|munda|aikm)_/, '*_').replace(/\d+/g, '#').replace(/[A-Z0-9]{10,}/g, '@');

async function scan(label, db) {
  const cols = await db.listCollections();
  console.log(`SCAN ${label} | ${cols.length} collections`);
  for (const c of cols) {
    let n = '?';
    try { n = (await c.count().get()).data().count; } catch (e) { n = 'err ' + e.message; }
    console.log(`SCAN ${label} | COL ${c.id} | docs ${n}`);
    if (LIST_IDS.has(c.id)) {
      const refs = await c.listDocuments();
      const g = {};
      refs.forEach((r) => { const k = pat(r.id); g[k] = (g[k] || 0) + 1; });
      Object.keys(g).sort().forEach((k) => console.log(`SCAN ${label} | ID ${c.id}/${k} x${g[k]}`));
      for (const r of refs) {
        const subs = await r.listCollections();
        for (const s of subs) {
          let m = '?';
          try { m = (await s.count().get()).data().count; } catch (e) {}
          console.log(`SCAN ${label} | SUB ${c.id}/${r.id}/${s.id} | docs ${m}`);
        }
      }
    }
  }
}

(async () => {
  for (const [label, env] of PROJ) {
    const db = app(env, label);
    if (!db) continue;
    try { await scan(label, db); } catch (e) { console.log(`SCAN ${label} | failed: ${e.message}`); }
  }
  process.exit(0);
})();
