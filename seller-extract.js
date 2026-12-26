try { require('./fb-meter'); } catch (e) {} // Firebase usage meter (counts only)
// seller-extract.js - "Seller ASINs" on dalbhaat.in/pages/amazon (owner 23 Dec 2026, "create a tool to extract a seller's ASINs with complete details").
// Started only by that screen (workflow seller-extract.yml). Read-only on Amazon: official SP-API only, never the amazon.in website.
// Amazon has NO API that lists another seller's store, so ASINs come from 3 places, each one CONFIRMED by a live offers check:
//   1. our 5 accounts' saved offers (pricing snapshot)   2. ASINs pasted on the page   3. wider search = Amazon catalogue search by brand
// In:  SELLER, ASINS (pasted), DEEP on|off, REQ_ID.
// Out (SP-API project, spapiSnapshots): sellerx_job_<REQ_ID> {status, step, pct, ...} (page watches it), sellerx_<SELLER>_<i> {j: JSON rows piece},
//   sellerx_<SELLER> {parts, run, n, at, stats}, sellerx_index {s: {<SELLER>: {n, at}}}.
const SP = require('amazon-sp-api'), admin = require('firebase-admin');
const { readSnapKind } = require('./snap-cache');
const M = 'A21TJRUUN4KGV', ACCTS = ['sastastore', 'praso', 'vishal', 'munda', 'aikm'];
/* BRAND MODE (owner 26 Dec 2026, "option for brand name fetch details as well"): BRAND = a brand name instead of a seller. Every ASIN of that brand
   from Amazon's catalogue search (up to BRAND_PAGES x 20) + our own listings of the brand + the earlier list, each checked live; products with at
   least one seller are kept, with all sellers. Saved under the key B_<BRAND> in the same sellerx_ docs, so the page treats it like a seller list. */
const BRAND = String(process.env.BRAND || '').replace(/[^\p{L}\p{N}&'+. -]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 60);
const bkey = (b) => String(b || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const SELLER = BRAND ? 'B_' + bkey(BRAND).toUpperCase().slice(0, 30) : String(process.env.SELLER || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const BRAND_PAGES = 40;   // 40 x 20 = up to 800 catalogue results per brand
const PASTED = [...new Set(String(process.env.ASINS || '').toUpperCase().split(/[^A-Z0-9]+/).filter((a) => /^[A-Z0-9]{10}$/.test(a)))].slice(0, 3000);
const DEEP = String(process.env.DEEP || 'on') === 'on';
const REQ = String(process.env.REQ_ID || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) || 'r' + Date.now();
const MAX_NEW = 3000, MAX_BRANDS = 80, PAGES = 5, PIECE = 850000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now(), DEADLINE = T0 + 40 * 60e3;      // stop looking for more after 40 min, save what is found

/* ---------- pure helpers ---------- */
function offersOf(p) {   // one entry per seller = its cheapest total; Buy Box flag kept from any of its offers
  const by = {};
  (p.Offers || []).forEach((o) => {
    const s = o.SellerId; if (!s) return;
    const price = Number((o.ListingPrice || {}).Amount) || 0, ship = Number((o.Shipping || {}).Amount) || 0, t = Math.round((price + ship) * 100) / 100;
    const bb = o.IsBuyBoxWinner ? 1 : 0, old = by[s];
    if (!old || t < old[3]) by[s] = [s, price, ship, t, bb || (old ? old[4] : 0), o.IsFulfilledByAmazon ? 1 : 0, Number((o.ShippingTime || {}).maximumHours) || 0];
    else if (bb) old[4] = 1;
  });
  return Object.values(by).sort((a, b) => a[3] - b[3]);
}
function catOf(x) {
  const s = (x.summaries || [])[0] || {}, k = (x.salesRanks || [])[0] || {}, r = (k.displayGroupRanks || [])[0] || {}, c = (k.classificationRanks || [])[0] || {};
  const at = x.attributes || {}, lp = (at.list_price || [])[0] || {}, mrp = Number(lp.value_with_tax || lp.value) || Number((((at.maximum_retail_price || [])[0]) || {}).value) || null;
  const img = (((x.images || [])[0] || {}).images || []).filter((i) => i.variant === 'MAIN').sort((a, b) => (a.width || 0) - (b.width || 0)).find((i) => (i.width || 0) >= 75) || {};
  const id = (((x.identifiers || [])[0] || {}).identifiers || []).find((i) => /EAN|GTIN|UPC/.test(i.identifierType)) || {};
  const d = (x.dimensions || [])[0] || {}, w = (d.package || {}).weight || (d.item || {}).weight || {};
  const f = { grams: 1, kilograms: 1000, pounds: 453.592, ounces: 28.3495 }[w.unit] || 0;
  return { t: String(s.itemName || '').slice(0, 220), b: s.brand || '', r: r.rank || null, rc: r.title || '', k: c.rank || null, kc: c.title || '',
    m: mrp, i: img.link || '', e: id.identifier || '', g: f && w.value ? Math.round(w.value * f) : null };
}
module.exports = { offersOf, catOf };
if (require.main !== module) return;

const app = (k, n) => admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env[k])) }, n).firestore();
const db = app('FIREBASE_SERVICE_ACCOUNT_SPAPI', 's'), COL = db.collection('spapiSnapshots'), JOB = COL.doc('sellerx_job_' + REQ);
let lastJob = 0;
async function job(o, force) { if (!force && Date.now() - lastJob < 12000) return; lastJob = Date.now(); await JOB.set({ ...o, seller: SELLER, at: Date.now() }, { merge: true }).catch((e) => console.warn('job note', e.message)); }

const clients = ACCTS.map((a) => { const tok = process.env['SPAPI_REFRESH_TOKEN_' + a.toUpperCase()]; if (!tok) return null;
  // AIKM has almost no listings = its Amazon limit is free; the others run at half speed so the live sync robots keep their share
  return { a, gap: a === 'aikm' ? 10600 : 21500, c: new SP({ region: 'eu', refresh_token: tok, options: { auto_request_throttled: true },
    credentials: { SELLING_PARTNER_APP_CLIENT_ID: process.env.SPAPI_CLIENT_ID, SELLING_PARTNER_APP_CLIENT_SECRET: process.env.SPAPI_CLIENT_SECRET } }) }; }).filter(Boolean);
const chunk = (L, n) => { const o = []; for (let i = 0; i < L.length; i += n) o.push(L.slice(i, i + n)); return o; };

const OFF = {};      // asin -> { n total offers, o: offersOf }
let failed = 0;
async function checkOffers(list, step, p0, p1) {
  const Q = chunk(list.filter((a) => !OFF[a]), 20).map((g) => ({ g, tries: 0 })), total = Q.length; let done = 0, active = 0;
  const note = () => job({ step: `${step}: ${Math.min(list.length, done * 20)} of ${list.length} checked`, pct: Math.round(p0 + (p1 - p0) * (total ? done / total : 1)), found: Object.keys(OFF).filter(sells).length });
  await Promise.all(clients.map(async (w) => {
    while ((Q.length || active) && Date.now() < DEADLINE) {
      const it = Q.shift(); if (!it) { await sleep(1000); continue; }
      const t = Date.now(); active++;
      try {
        const r = await w.c.callAPI({ operation: 'getItemOffersBatch', endpoint: 'productPricing',
          body: { requests: it.g.map((a) => ({ uri: `/products/pricing/v0/items/${a}/offers`, method: 'GET', MarketplaceId: M, ItemCondition: 'New' })) } });
        const again = [];
        (r.responses || []).forEach((x, j) => { const p = (x.body && (x.body.payload || x.body)) || {}, a = p.ASIN || (x.request || {}).Asin || it.g[j], code = (x.status || {}).statusCode;
          if (code === 200) OFF[a] = { n: (p.Summary || {}).TotalOfferCount || 0, o: offersOf(p) };
          else if (code === 429 || code >= 500) again.push(a); });
        if (again.length) { if (it.tries < 3) Q.push({ g: again, tries: it.tries + 1 }); else failed += again.length; }
        done++;
      } catch (e) { console.warn(`offers (${w.a}):`, e.code || '', e.message || e); if (it.tries < 3) Q.push({ g: it.g, tries: it.tries + 1 }); else { failed += it.g.length; done++; } }
      active--; await note();
      if (Q.length || active) await sleep(Math.max(0, w.gap - (Date.now() - t)));
    }
  }));
  if (Q.length) failed += Q.reduce((s, x) => s + x.g.length, 0);
}
const SB = {};   // asin -> brand from the catalogue search (brand mode)
const brandOk = (b) => { const x = bkey(b), y = bkey(BRAND); return !!x && (x === y || (y.length >= 4 && x.startsWith(y)) || (x.length >= 4 && y.startsWith(x))); };
const CATREF = {};
const sells = (a) => !!(OFF[a] && (BRAND ? OFF[a].o.length && brandOk((CATREF[a] || {}).b || SB[a]) : OFF[a].o.some((o) => o[0] === SELLER)));

(async () => {
  if (BRAND ? bkey(BRAND).length < 2 : !/^A[A-Z0-9]{9,15}$/.test(SELLER)) throw new Error(BRAND ? 'Brand name is too short' : 'Seller ID is not valid');
  await job({ status: 'running', step: 'Reading products your accounts already track', pct: 3, found: 0 }, true);
  const known = new Set(), ours = new Set(), ourIds = ((await COL.doc('ourSellers').get()).data() || {}).ids || {};
  for (const A of ACCTS) (await readSnapKind(db, A, 'pricing')).forEach((p) => { if (!p.asin) return; ours.add(p.asin); if (!BRAND && (p.offers || []).some((o) => o.sellerId === SELLER)) known.add(p.asin); });
  if (BRAND) {   // our own listings of this brand (catalogue brand saved by the sync robots, 1 read per account) + Amazon's catalogue search
    for (const A of ACCTS) { try { Object.entries(JSON.parse(((await COL.doc(A + '_brands').get()).data() || {}).b || '{}')).forEach(([a, v]) => { const b = Array.isArray(v) ? v[0] : v; if (brandOk(b)) { known.add(a); SB[a] = b; } }); } catch (e) {} }
    const cand = new Set(); let tok = null, pages = 0, errs = 0; const w = clients.find((c) => c.a === 'aikm') || clients[0];
    while (pages < BRAND_PAGES && errs < 4 && Date.now() < DEADLINE) { try {
      const q = { keywords: [BRAND], brandNames: [BRAND], marketplaceIds: [M], pageSize: 20, includedData: ['summaries'] }; if (tok) q.pageToken = tok;
      const r = await w.c.callAPI({ operation: 'searchCatalogItems', endpoint: 'catalogItems', options: { version: '2022-04-01' }, query: q });
      (r.items || []).forEach((x) => { const b = ((x.summaries || [])[0] || {}).brand || ''; if (brandOk(b)) { cand.add(x.asin); SB[x.asin] = b; } });
      pages++; tok = (r.pagination || {}).nextToken; await job({ step: `Searching Amazon's catalogue for ${BRAND}: ${cand.size} products found`, pct: Math.min(30, 4 + pages) });
      await sleep(1100); if (!tok) break;
    } catch (e) { errs++; console.warn('brand search', e.message || e); await sleep(3000); } }
    cand.forEach((a) => known.add(a));
    console.log('brand', BRAND, 'catalogue pages', pages, 'results', cand.size, 'with ours', known.size);
  }
  // products found in an earlier run are checked again, so the list only grows and gone ones drop out
  const meta = COL.doc('sellerx_' + SELLER), old = (await meta.get()).data(), before = [];
  if (old && old.run) for (let i = 0; i < (old.parts || 0); i++) { try { JSON.parse(((await COL.doc(`sellerx_${SELLER}_${old.run}_${i}`).get()).data() || {}).j || '[]').forEach((r) => before.push(r.a)); } catch (e) {} }
  console.log('tracked', ours.size, 'known', known.size, 'pasted', PASTED.length, 'earlier', before.length);
  await checkOffers([...new Set([...known, ...before, ...PASTED])], 'Checking live prices', BRAND ? 32 : 5, DEEP && !BRAND ? 30 : 80);

  // catalogue details (rank, brand, MRP, photo, barcode, weight)
  const CAT = CATREF;
  const details = async (list) => {
    const Q = chunk(list.filter((a) => !CAT[a]), 20);
    await Promise.all(clients.map(async (w) => { let g; while ((g = Q.shift())) { const t = Date.now();
      for (let k = 0; k < 3; k++) { try {
        const r = await w.c.callAPI({ operation: 'searchCatalogItems', endpoint: 'catalogItems', options: { version: '2022-04-01' },
          query: { identifiers: g, identifiersType: 'ASIN', marketplaceIds: [M], pageSize: 20, includedData: ['summaries', 'salesRanks', 'images', 'identifiers', 'dimensions', 'attributes'] } });
        (r.items || []).forEach((x) => { CAT[x.asin] = catOf(x); }); break;
      } catch (e) { console.warn('catalogue:', e.message || e); await sleep(3000); } }
      await sleep(Math.max(0, 1200 - (Date.now() - t))); } }));
  };
  await job({ step: 'Reading sales rank, MRP and photos', pct: DEEP ? 32 : 85 }, true);
  await details(BRAND ? Object.keys(OFF).filter((a) => OFF[a].o.length) : Object.keys(OFF).filter(sells));

  // wider search memory: ASINs checked in the last 14 days (seller not on them) are not checked again, so every run goes further
  let searched = 0, left = 0, brands = [], seen = {}; const SEEN = COL.doc(`sellerx_${SELLER}_seen`), today = Math.floor(Date.now() / 864e5);
  if (DEEP && !BRAND) {
    const cnt = {}; Object.values(CAT).forEach((c) => { if (c.b) { const k = c.b.trim().toLowerCase(); (cnt[k] = cnt[k] || { b: c.b, n: 0 }).n++; } });
    brands = Object.values(cnt).sort((a, b) => b.n - a.n).map((x) => x.b);
    if (brands.length < 10) {   // seller hardly known yet: look through the brands we sell ourselves
      const m = {}; try { Object.values(JSON.parse(((await COL.doc('sastastore_brands').get()).data() || {}).b || '{}')).forEach((v) => { const b = Array.isArray(v) ? v[0] : v; if (b) m[b] = (m[b] || 0) + 1; }); } catch (e) {}
      const have = new Set(brands.map((b) => b.toLowerCase())); Object.keys(m).sort((a, b) => m[b] - m[a]).forEach((b) => { if (!have.has(b.toLowerCase())) { have.add(b.toLowerCase()); brands.push(b); } });
    }
    brands = brands.filter((b) => !/^(generic|unbranded|unknown)$/i.test(b)).slice(0, MAX_BRANDS);
    try { seen = JSON.parse(((await SEEN.get()).data() || {}).j || '{}'); Object.keys(seen).forEach((a) => { if (today - seen[a] > 14) delete seen[a]; }); } catch (e) { seen = {}; }
    const cand = new Set(), BQ = brands.slice(); let bd = 0;
    await Promise.all(clients.map(async (w) => { let b; while ((b = BQ.shift())) {
      let tok = null;
      for (let p = 0; p < PAGES; p++) { try {
        const q = { keywords: [b], brandNames: [b], marketplaceIds: [M], pageSize: 20, includedData: ['summaries'] }; if (tok) q.pageToken = tok;
        const r = await w.c.callAPI({ operation: 'searchCatalogItems', endpoint: 'catalogItems', options: { version: '2022-04-01' }, query: q });
        (r.items || []).forEach((x) => { if (!OFF[x.asin] && !ours.has(x.asin) && !seen[x.asin]) cand.add(x.asin); });
        tok = (r.pagination || {}).nextToken; await sleep(1100); if (!tok) break;
      } catch (e) { console.warn('brand search', b, e.message || e); await sleep(2500); break; } }
      bd++; await job({ step: `Searching Amazon's catalogue by brand: ${bd} of ${brands.length} brands`, pct: Math.round(35 + 15 * bd / brands.length) });
    } }));
    const list = [...cand].slice(0, MAX_NEW); searched = list.length;
    console.log('brands', brands.length, 'candidates', cand.size, 'checking', list.length);
    await checkOffers(list, 'Wider search', 50, 92);
    left = cand.size - list.filter((a) => OFF[a]).length; list.forEach((a) => { if (OFF[a] && !sells(a)) seen[a] = today; });
    await SEEN.set({ j: JSON.stringify(Object.fromEntries(Object.entries(seen).slice(-30000))) });
    await job({ step: 'Reading details of the new products found', pct: 94 }, true);
    await details(Object.keys(OFF).filter(sells));
  }

  const rows = Object.keys(OFF).filter(sells).map((a) => ({ a, ...(CAT[a] || { t: '', b: '' }), n: OFF[a].n, o: OFF[a].o, s: known.has(a) ? 'k' : PASTED.includes(a) ? 'p' : 'w', u: ours.has(a) ? 1 : 0 }))
    .sort((x, y) => (x.r == null) - (y.r == null) || (x.r || 0) - (y.r || 0));
  const miss = PASTED.filter((a) => !sells(a));
  const parts = []; let cur = [], size = 2;
  rows.forEach((r) => { const b = Buffer.byteLength(JSON.stringify(r)) + 1; if (cur.length && size + b > PIECE) { parts.push(cur); cur = []; size = 2; } cur.push(r); size += b; }); if (cur.length) parts.push(cur);
  const run = Date.now().toString(36);
  for (let i = 0; i < parts.length; i++) await COL.doc(`sellerx_${SELLER}_${run}_${i}`).set({ j: JSON.stringify(parts[i]) });
  const stats = { known: rows.filter((r) => r.s === 'k').length, pasted: PASTED.length, pastedIn: PASTED.length - miss.length, wide: rows.filter((r) => r.s === 'w').length, searched, left, brands: brands.length, failed, late: Date.now() >= DEADLINE ? 1 : 0, sec: Math.round((Date.now() - T0) / 1000) };
  await meta.set({ seller: SELLER, brand: BRAND || null, run, parts: parts.length, n: rows.length, at: Date.now(), stats, miss: miss.slice(0, 500), ours: ourIds });
  await COL.doc('sellerx_index').set({ s: { [SELLER]: BRAND ? { n: rows.length, at: Date.now(), nm: BRAND } : { n: rows.length, at: Date.now() } } }, { merge: true });
  if (old && old.run) for (let i = 0; i < (old.parts || 0); i++) await COL.doc(`sellerx_${SELLER}_${old.run}_${i}`).delete().catch(() => {});
  await job({ status: 'done', step: 'Done', pct: 100, found: rows.length }, true);
  console.log('DONE', rows.length, JSON.stringify(stats));
  process.exit(0);
})().catch(async (e) => { console.error(e); await job({ status: 'failed', error: String(e.message || e).slice(0, 200) }, true); process.exit(1); });
