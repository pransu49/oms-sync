// READ-ONLY (owner 26 Dec 2026 "show me count that need mapping"): per account, live self-ship listings by mapping state.
// Reads main listingIndex x5 + spapiAsinLotsMap(+2) + vendorStock = 8 reads. Prints counts only.
const admin = require('firebase-admin');
const db = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }).firestore();
const ACCTS = ['sastastore', 'praso', 'vishal', 'munda', 'aikm'];
(async () => {
  const A = db.collection('aikm_admin');
  const [m1, m2, vs] = await Promise.all([A.doc('spapiAsinLotsMap').get(), A.doc('spapiAsinLotsMap2').get(), A.doc('vendorStock').get()]);
  const map = Object.assign({}, (m1.exists && m1.data().map) || {}, (m2.exists && m2.data().map) || {});
  const V = (vs.exists && vs.data().s) || {};
  const tot = {};
  for (const acc of ACCTS) {
    const d = (await db.collection('listingIndex').doc(acc).get()).data() || {};
    let nx = {}, ax = {}; try { nx = JSON.parse(d.nx || '{}'); } catch (e) {} try { ax = JSON.parse(d.ax || '{}'); } catch (e) {}
    const r = { live: 0, single: 0, pack: 0, vendor: 0, none: 0, noneSold30: 0, noneUnits30: 0, noneStock: 0, vendorMark: 0, fba: 0 };
    const seen = new Set();
    for (const [sku, s] of Object.entries(d.skus || {})) {
      const a = s && s.a; if (!a) continue;
      if (nx[sku] && nx[sku][3]) { r.fba++; continue; }
      r.live++;
      const m = map[a] || map[String(a).toUpperCase()];
      if (V[a]) r.vendorMark++;
      if (!m) {
        r.none++; if ((Number(s.q) || 0) > 0) r.noneStock++;
        const u = ax[a] ? Number(ax[a][4]) || 0 : 0;
        if (!seen.has(a)) { seen.add(a); if (u > 0) { r.noneSold30++; r.noneUnits30 += u; } }
      } else if (m.vendorName && String(m.vendorName).toUpperCase() !== 'LOTS') r.vendor++;
      else if (m.code && !(Array.isArray(m.parts) && m.parts.length > 1) && !(Number(m.qty) > 1)) r.single++;
      else r.pack++;
    }
    console.log(`MAPCOUNT ${acc} ${JSON.stringify(r)}`);
    Object.entries(r).forEach(([k, v]) => { tot[k] = (tot[k] || 0) + v; });
  }
  console.log(`MAPCOUNT TOTAL ${JSON.stringify(tot)}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
