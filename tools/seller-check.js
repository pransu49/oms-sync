// Read-only: every product where a given seller ID has an offer (from our 5 accounts' last offers check) + LIVE offers, sales rank. Writes nothing.
const admin = require('firebase-admin'), SP = require('amazon-sp-api');
const app = (k, n) => admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env[k])) }, n).firestore();
const sp = app('FIREBASE_SERVICE_ACCOUNT_SPAPI', 's'), main = app('FIREBASE_SERVICE_ACCOUNT', 'm');
const M = 'A21TJRUUN4KGV', T = process.env.SELLER, ACCTS = ['sastastore', 'praso', 'vishal', 'munda', 'aikm'];
const COL = sp.collection('spapiSnapshots'), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cl = new SP({ region: 'eu', refresh_token: process.env.SPAPI_REFRESH_TOKEN, options: { auto_request_throttled: true },
  credentials: { SELLING_PARTNER_APP_CLIENT_ID: process.env.SPAPI_CLIENT_ID, SELLING_PARTNER_APP_CLIENT_SECRET: process.env.SPAPI_CLIENT_SECRET } });
(async () => {
  const ours = ((await COL.doc('ourSellers').get()).data() || {}).ids || {};
  const own = Object.keys(ours).find((a) => ours[a] === T) || null;
  const names = ((await main.collection('aikm_admin').doc('spapiSellerNames').get()).data() || {}).names || {};
  const hit = new Set(), all = new Set(), stat = {};
  for (const A of ACCTS) {
    const m = (await COL.doc(`${A}_meta`).get()).data() || {}, n = (m.chunks || {}).pricing || 0, refs = [];
    for (let i = 0; i < n; i++) refs.push(COL.doc(`${A}_pricing_${m.run}_${i}`));
    let c = 0, h = 0;
    (refs.length ? await sp.getAll(...refs) : []).forEach((d) => { if (!d.exists) return; (d.data().items || []).forEach((p) => { if (!p.asin) return; c++; all.add(p.asin);
      if ((p.offers || []).some((o) => o.sellerId === T)) { h++; hit.add(p.asin); } }); });
    stat[A] = [c, h];
  }
  console.log('OWN', own, 'NAME', names[T] || '-', 'STAT', JSON.stringify(stat), 'ASINS', all.size, 'HIT', hit.size);
  const L = [...hit], off = {}, cat = {};
  for (let i = 0; i < L.length; i += 20) {
    const g = L.slice(i, i + 20);
    try { const r = await cl.callAPI({ operation: 'searchCatalogItems', endpoint: 'catalogItems', options: { version: '2022-04-01' }, query: { identifiers: g, identifiersType: 'ASIN', marketplaceIds: [M], includedData: ['summaries', 'salesRanks'], pageSize: 20 } });
      (r.items || []).forEach((x) => { const s = (x.summaries || [])[0] || {}, k = (x.salesRanks || [])[0] || {};
        cat[x.asin] = { t: s.itemName || '', b: s.brand || '', r: (k.displayGroupRanks || []).map((z) => [z.title, z.rank]), c: (k.classificationRanks || []).map((z) => [z.title, z.rank]) }; });
    } catch (e) { console.log('cat err', e.message); }
    try { const r = await cl.callAPI({ operation: 'getItemOffersBatch', endpoint: 'productPricing', body: { requests: g.map((a) => ({ uri: `/products/pricing/v0/items/${a}/offers`, method: 'GET', MarketplaceId: M, ItemCondition: 'New' })) } });
      (r.responses || []).forEach((x, j) => { const p = (x.body && (x.body.payload || x.body)) || {}, a = p.ASIN || g[j]; if (!x.status || x.status.statusCode !== 200) { console.log('offer err', a, x.status && x.status.statusCode); return; }
        off[a] = { n: (p.Summary || {}).TotalOfferCount, l: ((p.Summary || {}).ListPrice || {}).Amount || null, o: (p.Offers || []).map((o) => [o.SellerId, (o.ListingPrice || {}).Amount, (o.Shipping || {}).Amount || 0, o.IsBuyBoxWinner ? 1 : 0, o.IsFulfilledByAmazon ? 1 : 0, (o.ShippingTime || {}).maximumHours || null, (o.SellerFeedbackRating || {}).SellerPositiveFeedbackRating || null, (o.SellerFeedbackRating || {}).FeedbackCount || null]) }; });
    } catch (e) { console.log('offers err', e.message); }
    await sleep(11000);
  }
  require('fs').writeFileSync('seller-check.json', JSON.stringify({ seller: T, own, ours, names, stat, checked: all.size, at: new Date().toISOString(), asins: L, off, cat }));
  console.log('DONE catalog', Object.keys(cat).length, 'offers', Object.keys(off).length);
})().catch((e) => { console.error(e); process.exit(1); });
