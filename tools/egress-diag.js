// tools/egress-diag.js - READ ONLY. Measures how many BYTES each part of the three
// databases holds, so we can see what the browsers / robots download (Google bills
// "Internet Data Transfer Out", not reads). Prints EGRESS lines; changes nothing.
require('../fb-meter');
const admin = require('firebase-admin');

const KB = (n) => (n / 1024).toFixed(0) + ' KB';
const MB = (n) => (n / 1048576).toFixed(2) + ' MB';
const size = (d) => Buffer.byteLength(JSON.stringify(d || {}), 'utf8');

function app(envName, name) {
  const raw = process.env[envName];
  if (!raw) return null;
  try { return admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) }, name).firestore(); }
  catch (e) { console.log(`skip ${name}: ${e.message}`); return null; }
}

async function sub(db, doc, col, label) {
  try {
    const snap = await db.collection('aikm_admin').doc(doc).collection(col).get();
    let tot = 0, big = 0, bigId = '';
    snap.forEach((d) => { const s = size(d.data()); tot += s; if (s > big) { big = s; bigId = d.id; } });
    console.log(`EGRESS ${label} | docs ${snap.size} | total ${MB(tot)} | biggest ${bigId} ${KB(big)}`);
    return tot;
  } catch (e) { console.log(`EGRESS ${label} | failed: ${e.message}`); return 0; }
}

async function topDocs(db, col, label, max) {
  try {
    const snap = await db.collection(col).get();
    const rows = [];
    let tot = 0;
    snap.forEach((d) => { const s = size(d.data()); tot += s; rows.push([d.id, s]); });
    rows.sort((a, b) => b[1] - a[1]);
    console.log(`EGRESS ${label} | docs ${snap.size} | total ${MB(tot)}`);
    rows.slice(0, max || 8).forEach(([id, s]) => console.log(`   ${label}/${id} ${KB(s)}`));
    return tot;
  } catch (e) { console.log(`EGRESS ${label} | failed: ${e.message}`); return 0; }
}

(async () => {
  const main = app('FIREBASE_SERVICE_ACCOUNT', 'main');
  const oms = app('FIREBASE_SERVICE_ACCOUNT_OMS', 'oms');
  const sp = app('FIREBASE_SERVICE_ACCOUNT_SPAPI', 'spapi');

  if (oms) {
    console.log('--- OMS project (aikm-oms-sync) ---');
    await sub(oms, 'omsOrders', 'chunks', 'oms:omsOrders/chunks');
    await sub(oms, 'omsArchive', 'chunks', 'oms:omsArchive/chunks');
    await topDocs(oms, 'aikm_admin', 'oms:aikm_admin', 10);
  }

  if (sp) {
    console.log('--- SP-API project (noworry-b7d56) ---');
    const snap = await sp.collection('spapiSnapshots').get();
    const byAcct = {}, byKind = {};
    let tot = 0;
    snap.forEach((d) => {
      const s = size(d.data()); tot += s;
      const a = d.id.split('_')[0];
      const m = d.id.match(/^[a-z]+_([a-z]+)_/i);
      byAcct[a] = (byAcct[a] || 0) + s;
      const k = m ? m[1] : d.id.replace(/^[a-z]+_/, '');
      byKind[k] = (byKind[k] || 0) + s;
    });
    console.log(`EGRESS spapi:spapiSnapshots | docs ${snap.size} | total ${MB(tot)}`);
    Object.entries(byAcct).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(`   account ${k} ${MB(v)}`));
    Object.entries(byKind).sort((a, b) => b[1] - a[1]).slice(0, 10).forEach(([k, v]) => console.log(`   kind ${k} ${MB(v)}`));
  }

  if (sp && process.env.FIELDS === 'on') {
    // What is INSIDE one orders chunk: which fields eat the bytes
    const metaD = await sp.collection('spapiSnapshots').doc('sastastore_meta').get();
    const meta = metaD.exists ? metaD.data() : {};
    const run = meta.rev || meta.run || 's';
    for (const kind of ['orders', 'inventory', 'pricing']) {
      const list = (meta.hashes && meta.hashes[kind]) || [];
      let found = null;
      for (let i = 0; i < list.length && !found; i++) {
        const d = await sp.collection('spapiSnapshots').doc(`sastastore_${kind}_s_${i}`).get();
        if (d.exists && size(d.data()) > 20000) found = d;
      }
      if (!found) { console.log(`EGRESS fields ${kind} | no chunk found (run ${run})`); continue; }
      const data = found.data();
      const items = data.items || data.data || data;
      const keys = typeof items === 'string' ? null : Object.keys(items);
      const tot = size(data);
      console.log(`EGRESS fields ${kind} | chunk ${found.id} ${KB(tot)} | ${keys ? keys.length : 'string'} entries`);
      if (!keys || !keys.length) continue;
      const by = {};
      keys.slice(0, 400).forEach((k) => {
        const row = items[k];
        if (!row || typeof row !== 'object') return;
        Object.keys(row).forEach((f) => { by[f] = (by[f] || 0) + size(row[f]); });
      });
      const sum = Object.values(by).reduce((a, b) => a + b, 0) || 1;
      Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 14)
        .forEach(([f, v]) => console.log(`   ${kind}.${f} ${KB(v)} (${Math.round(v / sum * 100)}%)`));
    }
  }

  if (main) {
    console.log('--- main project (aikm--order-file) ---');
    await topDocs(main, 'listingIndex', 'main:listingIndex', 8);
    await topDocs(main, 'aikm_admin', 'main:aikm_admin', 12);
  }
  process.exit(0);
})().catch((e) => { console.error('egress-diag failed:', e.message || e); process.exit(1); });
