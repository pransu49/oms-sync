// One-off (owner 27 Dec 2026, "remove nimbus and zippy data from tool"): deletes every NimbusPost + Zippy record from the 3 Firebase
// projects - root collections and aikm_admin docs whose name contains "nimbus" or "zippy". Before deleting, the parcel weights learned in
// the NimbusPost / Zippy settings are copied into proshipSettings.skuWeights (only SKUs ProShip does not know yet), so ProShip keeps them.
// DRY RUN unless WRITE=on: prints what would go, deletes nothing.
require('../fb-meter');
const admin = require('firebase-admin');
const WRITE = process.env.WRITE === 'on', RE = /nimbus|zippy/i;
const P = [['main', process.env.FIREBASE_SERVICE_ACCOUNT], ['oms', process.env.FIREBASE_SERVICE_ACCOUNT_OMS], ['spapi', process.env.FIREBASE_SERVICE_ACCOUNT_SPAPI]];
const kb = (o) => Math.round(JSON.stringify(o || {}).length / 1024);
(async () => {
  console.log(WRITE ? '=== WRITE MODE: deleting ===' : '=== DRY RUN: nothing is deleted ===');
  let total = 0;
  for (const [k, sa] of P) {
    if (!sa) continue;
    const db = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(sa)) }, k).firestore();
    // 1. root collections
    for (const c of await db.listCollections()) {
      if (!RE.test(c.id)) continue;
      const refs = await c.listDocuments(); let n = 0, size = 0, subs = 0;
      for (const r of refs) { const d = await r.get(); if (d.exists) { n++; size += kb(d.data()); } subs += (await r.listCollections()).length; }
      console.log(`${k}: collection ${c.id} - ${refs.length} docs (${n} with data, ${size} KB, ${subs} sub-collections)`);
      total += refs.length;
      if (WRITE) { await db.recursiveDelete(c); console.log(`   deleted ${c.id}`); }
    }
    // 2. aikm_admin docs
    const A = db.collection('aikm_admin');
    const hit = (await A.listDocuments()).filter((r) => RE.test(r.id));
    if (k === 'main' && hit.length) {
      const ps = await A.doc('proshipSettings').get(), have = (ps.exists && ps.get('skuWeights')) || {}, add = {};
      for (const r of hit.filter((x) => /settings/i.test(x.id))) {
        const w = ((await r.get()).data() || {}).skuWeights || {};
        Object.entries(w).forEach(([sku, v]) => { if (v > 0 && !have[sku] && !add[sku]) add[sku] = v; });
      }
      console.log(`main: ${Object.keys(add).length} parcel weights from NimbusPost / Zippy settings ${WRITE ? 'copied into' : 'would be copied into'} proshipSettings`);
      if (WRITE && Object.keys(add).length) await A.doc('proshipSettings').set({ skuWeights: add }, { merge: true });
    }
    for (const r of hit) {
      const d = await r.get(), subs = await r.listCollections();
      console.log(`${k}: aikm_admin/${r.id} - ${d.exists ? kb(d.data()) + ' KB' : 'no fields'}${subs.length ? ', sub-collections ' + subs.map((s) => s.id).join(',') : ''}`);
      total++;
      if (WRITE) { await db.recursiveDelete(r); console.log(`   deleted aikm_admin/${r.id}`); }
    }
  }
  console.log(`${WRITE ? 'Deleted' : 'Would delete'}: ${total} NimbusPost / Zippy records (plus their sub-collections).`);
})().catch((e) => { console.error(e); process.exit(1); });
