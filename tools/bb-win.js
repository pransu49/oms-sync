// Buy Box win list (owner 19 Dec 2026, "list top lost products with the price needed to win + profit at that price").
// Per account: ASINs that sold in the 14 days before (dash top-40 lists) and are now LOST / NOT SELLING / no winner.
// Win price = winner's landed price (price + shipping) - Rs 1 - OUR shipping charge. Profit at that price = same maths as
// the price robot: price + our shipping - cost - courier - Amazon fees (listingIndex c / k / fp; self-ship courier Rs 40).
// Prints a table. WRITE=on + PICK="acct:asin,..." (or PICK=all-ok) queues spapiPriceUpdates (source bb-win) for those rows only.
// Firebase: ~2 + pricing chunks per account (SP-API) + 1 main read per account. Writes only with WRITE=on.
const admin = require('firebase-admin');
const sp = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_SPAPI)) }, 'sp').firestore();
const main = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }, 'main').firestore();
const COL = sp.collection('spapiSnapshots');
const ACCTS = String(process.env.ACCTS || 'sastastore,munda,vishal,praso,aikm').split(',').map((x) => x.trim()).filter(Boolean);
const TOP = +(process.env.TOP || 20), MIN_PROFIT = +(process.env.MIN_PROFIT || 15);
const WRITE = process.env.WRITE === 'on', PICK = String(process.env.PICK || '').trim();
const SELF_SHIP = new Set(['sastastore']);
const sidSafe = (s) => String(s).replace(/\//g, '%2F');
const r0 = (n) => Math.round(n);
(async () => {
  const os = await COL.doc('ourSellers').get(), ours = (os.exists && os.data().ids) || {};
  const who = {}; Object.entries(ours).forEach(([k, v]) => { who[v] = k; });
  const rows = [];
  for (const A of ACCTS) {
    const d = await COL.doc(`${A}_dash`).get(); if (!d.exists) continue;
    const D = d.data(), days = D.days || D.d || {}, names = D.names || {};
    const keys = Object.keys(days).sort().slice(-14), units = {};
    keys.forEach((k) => Object.entries((days[k] || {}).p || {}).forEach(([as, v]) => { units[as] = (units[as] || 0) + (+(Array.isArray(v) ? v[0] : v) || 0); }));
    const meta = (await COL.doc(`${A}_meta`).get()).data() || {}, n = (meta.chunks || {}).pricing || 0, refs = [];
    for (let i = 0; i < n; i++) refs.push(COL.doc(`${A}_pricing_${meta.run}_${i}`));
    const pr = {}; (refs.length ? await sp.getAll(...refs) : []).forEach((c) => (c.exists ? c.data().items || [] : []).forEach((it) => { if (it && it.asin) pr[it.asin] = it; }));
    const li = (await main.collection('listingIndex').doc(A).get()).data() || {}, skus = li.skus || {};
    let nx = {}; try { nx = JSON.parse(li.nx || '{}'); } catch (e) {}
    const bySku = (asin) => { const c = Object.entries(skus).filter(([, v]) => v && String(v.a || '').toUpperCase() === asin);
      return (c.find(([, v]) => v.q > 0 && v.c != null) || c.find(([, v]) => v.c != null) || c[0] || [])[0]; };
    Object.keys(units).forEach((asin) => {
      const it = pr[asin]; if (!it) return; const o = it.offers || [], w = o.find((x) => x.isBuyBoxWinner);
      if (w && (w.isMine || who[w.sellerId] === A)) return;          // held
      if (w && who[w.sellerId]) return;                               // our other account holds it - fine
      const mine = o.find((x) => x.isMine || who[x.sellerId] === A);
      const sku = bySku(asin), L = sku ? skus[sku] : null;
      const S = mine ? +mine.shipping || 0 : (SELF_SHIP.has(A) ? 74 : 80);
      const landW = w ? (+w.price || 0) + (+w.shipping || 0) : null;
      const cur = mine ? +mine.price : (L ? +L.p : null);
      const tag = w ? (w.fba ? 'FBA' : w.prime ? 'Prime' : 'MFN') + (w.shipH != null ? ' ' + w.shipH + 'h' : '') : '';
      let win = landW != null ? Math.floor(landW - 1 - S) : null, profit = null, note = '';
      const prof = (p) => { if (!L || L.c == null) return null; const cour = SELF_SHIP.has(A) ? 40 : (+L.k || 55); return r0(p + S - L.c - cour - (L.fp != null ? +L.fp : 2)); };
      if (!mine) note = 'no live offer - relist';
      else if (!w) note = 'no Buy Box winner - Amazon thinks all prices too high';
      if (win != null && cur != null && win >= cur) note = 'already cheaper - lost on delivery speed / FBA';
      if (win != null) profit = prof(win);
      const nowP = cur != null ? prof(cur) : null;
      const mrp = L ? +L.m || null : null;
      let verdict = profit == null ? (L && L.c == null ? 'NO COST' : 'CHECK') : profit >= MIN_PROFIT ? 'OK' : profit >= 0 ? 'LOW' : 'LOSS';
      if (win != null && win <= 0) verdict = 'LOSS';
      rows.push({ A, asin, sku, title: String(names[asin] || (nx[sku] || [])[2] || '').slice(0, 44), u: units[asin], cur, S, landW, tag, win, profit, nowP, verdict, note, mrp, cost: L && L.c });
    });
  }
  rows.sort((a, b) => b.u - a.u);
  const top = rows.slice(0, TOP * ACCTS.length).filter((r, i, a) => a.filter((x) => x.A === r.A).indexOf(r) < TOP);
  console.log('ACCT       ASIN        UNITS14  NOW(price+ship)  WINNER(landed)      WIN PRICE  PROFIT@WIN  PROFIT NOW  VERDICT  SKU | TITLE | NOTE');
  top.forEach((r) => console.log(`ROW ${r.A.padEnd(10)} ${r.asin}  ${String(r.u).padStart(5)}   ${r.cur != null ? '₹' + r.cur + '+' + r.S : '-'}`.padEnd(58) +
    `${r.landW != null ? '₹' + r0(r.landW) + ' ' + r.tag : '-'}`.padEnd(20) + `${r.win != null ? '₹' + r.win : '-'}`.padEnd(11) +
    `${r.profit != null ? '₹' + r.profit : '-'}`.padEnd(12) + `${r.nowP != null ? '₹' + r.nowP : '-'}`.padEnd(12) + `${r.verdict.padEnd(8)} ${r.sku || ''} | ${r.title} | ${r.note}`));
  const ok = top.filter((r) => r.verdict === 'OK' && r.sku && r.win != null && r.cur != null && r.win < r.cur);
  console.log(`\nSUMMARY rows=${top.length} pushable OK=${ok.length} (profit >= ₹${MIN_PROFIT} at the win price, lower than now)`);
  if (WRITE) {
    const want = PICK === 'all-ok' ? ok : ok.filter((r) => PICK.split(/[\s,]+/).includes(r.A + ':' + r.asin));
    const b = sp.batch();
    want.forEach((r) => b.set(sp.collection('spapiPriceUpdates').doc(`${r.A}_${sidSafe(r.sku)}`), { account: r.A, sku: r.sku, asin: r.asin,
      oldPrice: r.cur, newPrice: r.win, status: 'pending', source: 'bb-win', note: `Buy Box: winner ₹${r0(r.landW)} landed, profit ₹${r.profit}`,
      requestedAt: admin.firestore.FieldValue.serverTimestamp() }));
    if (want.length) await b.commit();
    console.log(`QUEUED ${want.length} price change(s): ` + want.map((r) => `${r.A}:${r.asin} ₹${r.cur}->₹${r.win}`).join(', '));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
