// Duplicate listings check (read-only, owner 19 Dec 2026 "why so many duplicate listings - 1 ASIN on 1 account only, prices chase").
// Main listingIndex/<acct> (skus {a, q}, nx {sku:[lo, od, title, fba]}, ax {asin:[bb,u7,u14,u21,u30,stock,price]}). 5 main reads. Prints only.
const admin = require('firebase-admin');
const main = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }).firestore();
const ACCTS = ['sastastore', 'praso', 'vishal', 'munda', 'aikm'];
const src = (s) => /-R\d+$|-R[A-Z0-9]{6,}$/.test(s) ? 'relist' : /^N-B0/.test(s) ? 'robot Add ASIN' : 'own/old';
(async () => {
  const by = {}, A = {}, now = Date.now();
  for (const a of ACCTS) {
    const d = (await main.collection('listingIndex').doc(a).get()).data() || {};
    let nx = {}, ax = {}; try { nx = JSON.parse(d.nx || '{}'); } catch (e) {} try { ax = JSON.parse(d.ax || '{}'); } catch (e) {}
    A[a] = { ax, n: 0, inst: 0 };
    Object.entries(d.skus || {}).forEach(([sku, v]) => { if (!v || !v.a) return; const fba = nx[sku] && nx[sku][3];
      A[a].n++; if ((v.q || 0) > 0) A[a].inst++;
      (by[v.a] = by[v.a] || []).push({ a, sku, q: v.q || 0, p: v.p, od: nx[sku] ? nx[sku][1] : '', fba, s: src(sku) }); });
  }
  console.log('Account     listings  in stock');
  ACCTS.forEach((a) => console.log(`${a.padEnd(11)} ${String(A[a].n).padStart(8)} ${String(A[a].inst).padStart(9)}`));
  // within-account duplicates
  console.log('\nSAME ASIN, 2+ SKUs IN THE SAME ACCOUNT');
  const wSrc = {};
  ACCTS.forEach((a) => { let g = 0, extra = 0, gi = 0;
    Object.values(by).forEach((L) => { const m = L.filter((x) => x.a === a && !x.fba); if (m.length > 1) { g++; extra += m.length - 1;
      if (m.filter((x) => x.q > 0).length > 1) gi++; m.forEach((x) => { wSrc[x.s] = (wSrc[x.s] || 0) + 1; }); } });
    console.log(`  ${a.padEnd(11)} ASINs ${String(g).padStart(5)}  extra SKUs ${String(extra).padStart(5)}  (both in stock: ${gi})`); });
  console.log('  SKU types inside these groups:', JSON.stringify(wSrc));
  // cross-account
  console.log('\nSAME ASIN IN STOCK ON 2+ OF OUR ACCOUNTS (non-FBA)');
  const cross = [], pair = {}; let extraX = 0;
  Object.entries(by).forEach(([asin, L]) => { const acc = [...new Set(L.filter((x) => x.q > 0 && !x.fba).map((x) => x.a))];
    if (acc.length < 2) return; extraX += acc.length - 1; pair[acc.length] = (pair[acc.length] || 0) + 1;
    const u = (a) => ((A[a].ax[asin] || [])[4] || 0), bb = (a) => (A[a].ax[asin] || [])[0];
    const keep = acc.slice().sort((x, y) => (bb(y) === 'H') - (bb(x) === 'H') || u(y) - u(x))[0];
    cross.push({ asin, acc, keep, u: acc.map((a) => `${a}:${u(a)}${bb(a) === 'H' ? '*' : ''}`).join(' '), tot: acc.reduce((s, a) => s + u(a), 0) }); });
  console.log(`  ASINs: ${cross.length}   extra listings to remove: ${extraX}   by no. of accounts: ${JSON.stringify(pair)}`);
  const per = {}; cross.forEach((c) => c.acc.forEach((a) => { if (a !== c.keep) per[a] = (per[a] || 0) + 1; }));
  console.log('  would be removed per account (keep = Buy Box holder, else most sold 30d):', JSON.stringify(per));
  const sold = cross.filter((c) => c.tot > 0).length; console.log(`  of these, sold in 30d on any account: ${sold}`);
  console.log('  top 25 by 30-day units (* = holds Buy Box):');
  cross.sort((x, y) => y.tot - x.tot).slice(0, 25).forEach((c) => console.log(`   ${c.asin} keep ${c.keep.padEnd(10)} ${c.u}`));
  // new listings last 14 days that duplicated another account
  const since = new Date(now - 14 * 864e5).toISOString().slice(0, 10), newDup = {};
  Object.values(by).forEach((L) => { const acc = new Set(L.filter((x) => x.q > 0).map((x) => x.a)); if (acc.size < 2) return;
    L.filter((x) => x.od >= since && x.q > 0).forEach((x) => { const k = x.a + ' ' + x.s; newDup[k] = (newDup[k] || 0) + 1; }); });
  console.log(`\nLISTINGS CREATED SINCE ${since} THAT ARE ALSO ON ANOTHER OF OUR ACCOUNTS (account + type):`, JSON.stringify(newDup, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
