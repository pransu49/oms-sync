// READ-ONLY (owner 20 Dec 2026, "check the reasons where we do not have Buy Box + how much we can drop to get it, never in loss -
// last week Buy Box count was above 500"). For EVERY in-stock listing of each account where we are NOT a Buy Box winner:
// reason + the cut needed + profit after the cut (robot maths: price + our shipping - cost - courier - Amazon fees; listingIndex c / k / fp,
// self-ship courier Rs 40). Prints one BBL JSON line per listing + a summary per account + the daily held trend (bbDaily).
// Firebase: per account 1 meta + ~3 pricing chunks (SP-API) + 1 listingIndex (main); + 2 shared docs. ~25 reads. No writes.
const admin = require('firebase-admin');
const sp = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_SPAPI)) }, 'sp').firestore();
const main = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }, 'main').firestore();
const COL = sp.collection('spapiSnapshots');
const ACCTS = String(process.env.ACCTS || 'sastastore,munda,vishal,praso,aikm').split(',').map((x) => x.trim()).filter(Boolean);
const MIN = +(process.env.MIN_PROFIT || 15);
const SELF_SHIP = new Set(['sastastore']);
const r0 = (n) => Math.round(n);
(async () => {
  const os = await COL.doc('ourSellers').get(), ours = (os.exists && os.data().ids) || {};
  const who = {}; Object.entries(ours).forEach(([k, v]) => { who[v] = k; });
  const bbd = (await main.collection('aikm_admin').doc('bbDaily').get()).data() || {};
  for (const A of ACCTS) {
    const meta = (await COL.doc(`${A}_meta`).get()).data() || {}, n = (meta.chunks || {}).pricing || 0, refs = [];
    for (let i = 0; i < n; i++) refs.push(COL.doc(`${A}_pricing_${meta.run}_${i}`));
    const pr = []; (refs.length ? await sp.getAll(...refs) : []).forEach((c) => (c.exists ? c.data().items || [] : []).forEach((it) => it && it.asin && pr.push(it)));
    const li = (await main.collection('listingIndex').doc(A).get()).data() || {}, skus = li.skus || {};
    let nx = {}, ax = {}; try { nx = JSON.parse(li.nx || '{}'); } catch (e) {} try { ax = JSON.parse(li.ax || '{}'); } catch (e) {}
    const byAsin = {}; Object.entries(skus).forEach(([s, v]) => { if (!v || !v.a) return; const a = String(v.a).toUpperCase(); (byAsin[a] = byAsin[a] || []).push([s, v]); });
    const C = {}, add = (k) => { C[k] = (C[k] || 0) + 1; };
    let held = 0, sharedOther = 0;
    pr.forEach((it) => {
      const asin = it.asin, list = byAsin[asin] || [], inStock = list.filter(([, v]) => (v.q || 0) > 0);
      if (!inStock.length) return;                                                      // out of stock / not ours
      const pick = inStock.find(([, v]) => v.c != null) || inStock[0], sku = pick[0], L = pick[1];
      if ((nx[sku] || [])[3] === 1) return;                                             // FBA - Amazon's stock, skip
      const o = it.offers || [], isMe = (x) => x.isMine || who[x.sellerId] === A;
      const mine = o.find(isMe), wins = o.filter((x) => x.isBuyBoxWinner);
      if (wins.some(isMe)) { held++; return; }
      if (wins.some((x) => who[x.sellerId] && who[x.sellerId] !== A)) { sharedOther++; return; }   // our other account holds it
      const w = wins[0] || null, u30 = ((ax[asin] || [])[4]) || 0;
      const S = mine ? +mine.shipping || 0 : (SELF_SHIP.has(A) ? 74 : 80), cur = mine ? +mine.price : +L.p;
      const myL = cur + S, wL = w ? (+w.price || 0) + (+w.shipping || 0) : null;
      const prof = (p) => (L.c == null ? null : r0(p + S - L.c - (SELF_SHIP.has(A) ? 40 : (+L.k || 55)) - (L.fp != null ? +L.fp : 2)));
      const row = { a: A, asin, sku, t: String(it.name || (nx[sku] || [])[2] || '').slice(0, 60), u30, cur, S, myL: r0(myL), wL: wL != null ? r0(wL) : null,
        wTag: w ? (w.fba ? 'FBA' : w.prime ? 'Prime' : 'self-ship') : '', wH: w && w.shipH, myH: mine && mine.shipH, wFb: w && w.fb, myFb: mine && mine.fb, mrp: +L.m || null,
        nowP: prof(cur) };
      if (!mine) { row.k = 'hidden'; row.why = 'Your offer is not showing on Amazon (suppressed / stranded) - relist'; }
      else if (!w) { row.k = 'nobb'; row.why = 'Amazon shows NO Buy Box for anyone - all prices look too high to Amazon'; }
      else if (myL <= wL) {
        row.k = 'tie';
        const r = [];
        if (w.fba || w.prime) r.push('winner is ' + (w.fba ? 'FBA' : 'Prime') + ' (faster delivery)');
        if (w.shipH != null && mine.shipH != null && w.shipH < mine.shipH) r.push('winner ships in ' + w.shipH + 'h, you ' + mine.shipH + 'h');
        if (w.fb != null && mine.fb != null && w.fb > mine.fb) r.push('winner rating ' + w.fb + '% vs yours ' + mine.fb + '%');
        row.why = (myL === r0(wL) ? 'Same total price' : 'You are ₹' + r0(wL - myL) + ' cheaper') + ' - lost on ' + (r.length ? r.join(', ') : 'delivery speed / seller rating');
        const p1 = Math.floor(wL - 1 - S); row.newP = p1; row.drop = cur - p1; row.pAt = prof(p1);
      } else {
        const p1 = Math.floor(wL - 1 - S); row.newP = p1; row.drop = r0(cur - p1); row.pAt = prof(p1);
        row.why = 'You are ₹' + r0(myL - wL) + ' higher (incl. shipping)';
        row.k = row.pAt == null ? 'nocost' : (row.mrp && p1 > row.mrp) ? 'mrp' : row.pAt >= MIN ? 'win' : row.pAt >= 0 ? 'low' : 'loss';
      }
      add(row.k);
      console.log('BBL ' + JSON.stringify(row));
    });
    console.log(`SUMMARY ${A} held=${held} ourOther=${sharedOther} ` + Object.entries(C).map(([k, v]) => k + '=' + v).join(' '));
    const days = bbd[A] || {}; console.log(`TREND ${A} ` + Object.keys(days).sort().slice(-14).map((d) => d.slice(5) + ':' + (days[d].kh != null ? days[d].kh : days[d].held)).join(' '));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
