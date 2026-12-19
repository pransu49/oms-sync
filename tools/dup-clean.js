// One ASIN = one account cleanup (owner 19 Dec 2026: "yes, ensure delete which one is not getting sale or old listed").
// Cross-account (ASIN in stock on 2+ of our accounts): KEEP the account with the most units sold in 30 days (listingIndex ax u30);
// if equal (e.g. none sold) keep the NEWEST listing. Every non-FBA SKU of that ASIN on the other accounts is deleted.
// Inside one account (2+ SKUs of one ASIN): KEEP the newest in-stock SKU (relists leave the OLD SKU behind), delete the rest.
// FBA never touched. WRITE=on queues main spapiListingDeletions/<acct>_<sku %2F> (source one-asin-one-account); the sync deletes max 200/run/account.
// Firebase: 5 main reads + 1 query; with WRITE=on 1 write per SKU.
const admin = require('firebase-admin');
const main = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }).firestore();
const ACCTS = ['sastastore', 'praso', 'vishal', 'munda', 'aikm'], WRITE = process.env.WRITE === 'on';
const sid = (s) => String(s).replace(/\//g, '%2F');
(async () => {
  const by = {}, AX = {};
  for (const a of ACCTS) {
    const d = (await main.collection('listingIndex').doc(a).get()).data() || {};
    let nx = {}, ax = {}; try { nx = JSON.parse(d.nx || '{}'); } catch (e) {} try { ax = JSON.parse(d.ax || '{}'); } catch (e) {}
    AX[a] = ax;
    Object.entries(d.skus || {}).forEach(([sku, v]) => { if (!v || !v.a) return; const x = nx[sku] || [];
      (by[v.a] = by[v.a] || []).push({ a, sku, q: v.q || 0, od: x[1] || '', name: x[2] || '', fba: !!x[3] }); });
  }
  const pend = new Set(); (await main.collection('spapiListingDeletions').where('status', '==', 'pending').get()).forEach((d) => { const x = d.data(); pend.add(x.account + '|' + x.sku); });
  const del = [], why = { cross: 0, same: 0 }, keepWhy = { sales: 0, newest: 0 };
  const u30 = (a, asin) => ((AX[a][asin] || [])[4] || 0);
  Object.entries(by).forEach(([asin, L0]) => {
    const L = L0.filter((x) => !x.fba);
    const acc = [...new Set(L.filter((x) => x.q > 0).map((x) => x.a))];
    let keepAcc = null;
    if (acc.length > 1) {
      const newest = (a) => L.filter((x) => x.a === a && x.q > 0).map((x) => x.od).sort().pop() || '';
      keepAcc = acc.slice().sort((x, y) => u30(y, asin) - u30(x, asin) || (newest(y) > newest(x) ? 1 : newest(y) < newest(x) ? -1 : 0))[0];
      keepWhy[u30(keepAcc, asin) > Math.max(...acc.filter((a) => a !== keepAcc).map((a) => u30(a, asin))) ? 'sales' : 'newest']++;
      L.filter((x) => x.a !== keepAcc).forEach((x) => { del.push({ ...x, asin, r: `cross: kept on ${keepAcc} (${u30(keepAcc, asin)} sold 30d), here ${u30(x.a, asin)}` }); why.cross++; });
    }
    ACCTS.forEach((a) => { if (keepAcc && a !== keepAcc) return;
      const m = L.filter((x) => x.a === a); if (m.length < 2) return;
      const keep = m.slice().sort((x, y) => (y.q > 0) - (x.q > 0) || (y.od > x.od ? 1 : y.od < x.od ? -1 : 0))[0];
      m.filter((x) => x !== keep).forEach((x) => { del.push({ ...x, asin, r: `same account: kept newer SKU ${keep.sku} (${keep.od})` }); why.same++; }); });
  });
  const todo = del.filter((x) => !pend.has(x.a + '|' + x.sku)), per = {};
  todo.forEach((x) => { per[x.a] = (per[x.a] || 0) + 1; });
  console.log(`To delete: ${todo.length} (cross-account ${why.cross}, same-account ${why.same}; already queued ${del.length - todo.length})`);
  console.log('Kept account chosen by: sales', keepWhy.sales, '/ newest listing (no sales difference)', keepWhy.newest);
  console.log('Per account:', JSON.stringify(per));
  todo.slice(0, 30).forEach((x) => console.log(`  DEL ${x.a.padEnd(10)} ${x.asin} ${x.sku.padEnd(30)} listed ${x.od || '?'} stock ${x.q} | ${x.r} | ${x.name.slice(0, 40)}`));
  if (!WRITE) { console.log('DRY RUN - nothing queued.'); return; }
  for (let i = 0; i < todo.length; i += 400) { const b = main.batch();
    todo.slice(i, i + 400).forEach((x) => b.set(main.collection('spapiListingDeletions').doc(`${x.a}_${sid(x.sku)}`), { account: x.a, sku: x.sku, name: x.name || null, asin: x.asin,
      status: 'pending', source: 'one-asin-one-account', note: x.r, requestedAt: admin.firestore.FieldValue.serverTimestamp() }));
    await b.commit(); }
  console.log(`QUEUED ${todo.length} deletions.`);
})().catch((e) => { console.error(e); process.exit(1); });
