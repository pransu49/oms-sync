// Read-only (owner 10 Dec 2026): why did GST/HSN pushes fail? Reads the account's inventory SNAPSHOT (SP-API project only,
// ~30 reads) and groups lastTaxPush failures by Amazon's error. Prints no buyer data.
const admin = require('firebase-admin');
const sp = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_SPAPI)) }).firestore();
(async () => {
  for (const acct of String(process.env.ACCTS || 'sastastore').split(',')) {
    const inv = await require('../snap-cache').readSnapKind(sp, acct.trim(), 'inventory');
    const st = {}, groups = {};
    inv.forEach((x) => {
      const p = x && x.lastTaxPush; if (!p) return;
      st[p.status] = (st[p.status] || 0) + 1;
      if (p.status !== 'failed') return;
      const key = String(p.error || '').replace(/[A-Z0-9]{10}/g, '<ASIN>').replace(/\d{4,}/g, '<n>').replace(/SKU \S+/g, 'SKU <sku>').slice(0, 160);
      (groups[key] = groups[key] || []).push([x.sku, x.asin, p.taxCode || '', p.hsnCode || '', x.gst != null ? x.gst : '', x.hsn || '', x.productType || '', String(x.title || x.name || '').slice(0, 40)]);
    });
    console.log(`\n##### ${acct}: ${inv.length} listings · push status`, JSON.stringify(st));
    Object.entries(groups).sort((a, b) => b[1].length - a[1].length).forEach(([k, l]) => {
      console.log(`\n=== ${l.length} x ${k}`);
      l.slice(0, 6).forEach((r) => console.log('   ', r.join(' | ')));
    });
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
