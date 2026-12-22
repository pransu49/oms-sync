// READ-ONLY (owner 22 Dec 2026 "if relisting deletes the old listing, how do duplicates come?"): per account, ASINs with 2+ live non-FBA SKUs
// in listingIndex; prints their SKUs + listing dates, the Add ASIN request doc and every robot action-log line for that ASIN (7 days).
const admin = require('firebase-admin');
const main = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }, 'm').firestore();
const sp = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_SPAPI)) }, 's').firestore();
const ACCTS = ['sastastore', 'praso', 'vishal', 'munda', 'aikm'];
(async () => {
  const SRC = {};
  for (const a of ACCTS) {
    const d = (await main.collection('listingIndex').doc(a).get()).data() || {}; let nx = {}; try { nx = JSON.parse(d.nx || '{}'); } catch (e) {}
    const by = {}; Object.entries(d.skus || {}).forEach(([sku, v]) => { if (!v || !v.a || (nx[sku] || [])[3] === 1) return; (by[v.a] = by[v.a] || []).push({ sku, q: v.q || 0, p: v.p, od: (nx[sku] || [])[1] || '' }); });
    const dups = Object.entries(by).filter(([, l]) => l.length > 1);
    let log = []; try { log = JSON.parse(((await sp.collection('spapiSnapshots').doc(`${a}_actLog`).get()).data() || {}).j || '[]'); } catch (e) {}
    const pat = {}; let shown = 0;
    for (const [asin, l] of dups) {
      const kinds = l.map((x) => /^N-.*-R[0-9A-Z]{6,}$/.test(x.sku) ? 'addasin-replace' : /^N-/.test(x.sku) ? 'addasin-new' : /-R\d+$/.test(x.sku) ? 'relist-robot' : 'other').sort().join('+');
      pat[kinds] = (pat[kinds] || 0) + 1;
      const r = (await sp.collection('spapiAddAsin').doc(`${a}_${asin}`).get()).data();
      if (r) { const s = r.source || 'page'; SRC[s] = (SRC[s] || 0) + 1; }
      if (shown++ < 12) {
        console.log(`DUP ${a} ${asin} | ` + l.map((x) => `${x.sku} q${x.q} ₹${x.p} ${x.od}`).join(' , '));
        if (r) console.log(`   REQ src=${r.source || 'page'} status=${r.status} sku=${r.sku || ''} req=${new Date(+r.requestedAt || 0).toISOString()} done=${new Date(+r.doneAt || 0).toISOString()} replaced=${JSON.stringify(r.replaced || [])} notDel=${JSON.stringify(r.notDeleted || [])}`);
        log.filter((x) => String(x[2]).includes(asin)).slice(-8).forEach((x) => console.log(`   LOG ${new Date(x[0]).toISOString()} ${x[1]} ${x[2]} ${x[3]} ${String(x[4] || '').slice(0, 90)} ${JSON.stringify(x[5] || '').slice(0, 160)}`));
      }
    }
    console.log(`SUMMARY ${a} dupASINs=${dups.length} patterns=${JSON.stringify(pat)}`);
  }
  console.log('REQUEST SOURCES of duplicate ASINs: ' + JSON.stringify(SRC));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
