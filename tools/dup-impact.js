// Read-only (owner 19 Dec 2026 "hope my sale will not be impacted"): 30-day units of the listings queued by one-asin-one-account
// vs the account that keeps the ASIN. ~6 main reads + 1 query.
const admin = require('firebase-admin');
const main = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }).firestore();
const ACCTS = ['sastastore', 'praso', 'vishal', 'munda', 'aikm'];
(async () => {
  const AX = {}; for (const a of ACCTS) { const d = (await main.collection('listingIndex').doc(a).get()).data() || {}; try { AX[a] = JSON.parse(d.ax || '{}'); } catch (e) { AX[a] = {}; } }
  const q = await main.collection('spapiListingDeletions').where('source', '==', 'one-asin-one-account').get();
  const st = {}, seen = new Set(); let lostU = 0, keptU = 0, n = 0, asins = new Set(); const big = [];
  q.forEach((d) => { const x = d.data(); st[x.status] = (st[x.status] || 0) + 1; n++; asins.add(x.asin);
    const k = x.account + '|' + x.asin; if (seen.has(k)) return; seen.add(k);
    const u = ((AX[x.account] || {})[x.asin] || [])[4] || 0; const m = /kept on (\w+)/.exec(x.note || ''); const ka = m ? m[1] : x.account;
    const ku = ((AX[ka] || {})[x.asin] || [])[4] || 0;
    if (m) { lostU += u; if (u) big.push([u, ku, x.account, ka, x.asin, (x.name || '').slice(0, 40)]); } });
  asins.forEach((a) => { const m = Math.max(...ACCTS.map((c) => ((AX[c] || {})[a] || [])[4] || 0)); keptU += m; });
  const tot = ACCTS.reduce((s, c) => s + Object.values(AX[c]).reduce((t, r) => t + (r[4] || 0), 0), 0);
  console.log(`Queued ${n} | status ${JSON.stringify(st)}`);
  console.log(`All accounts units 30d: ${tot}. Units sold on the listings being DELETED (cross-account): ${lostU} (${(lostU / tot * 100).toFixed(1)}%). Units on the KEPT listings of the same ASINs: ${keptU}`);
  big.sort((a, b) => b[0] - a[0]).slice(0, 15).forEach((r) => console.log(`  ${r[2]} ${r[0]} units -> kept ${r[3]} ${r[1]} units | ${r[4]} ${r[5]}`));
})().catch((e) => { console.error(e); process.exit(1); });
