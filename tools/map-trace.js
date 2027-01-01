// Read-only trace (owner 1 Jan 2027, "Knorr sweet corn soup 10gm pack of 12 mapped correctly, but the tool adds Knorr soup 44 gm to the LOTS cart"):
// for products matching WORDS prints LOTS catalogue items, Amazon ASIN mappings, Order Mapper saved name mappings, OMS order names -> ASIN,
// and recent LOTS cart lines. Product names / codes / ASINs only (no buyer data). Output = GitHub notices (readable on the run page).
// Reads: main ~25 LOTS chunks + 2 map + 5 listingIndex + ~150 masterMapping + 15 cart docs; OMS ~45 chunks. One-off.
const admin = require('firebase-admin');
const main = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }, 'main').firestore();
const oms = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_OMS)) }, 'oms').firestore();
const WORDS = String(process.env.WORDS || 'knorr,corn').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
const hit = (t) => { t = String(t || '').toLowerCase(); return WORDS.every((w) => t.includes(w)); };
const out = {}; const add = (k, s) => (out[k] = out[k] || []).push(s);
const norm = (c) => String(c == null ? '' : c).trim().replace(/^0+(?=\d)/, '');
(async () => {
  const A = main.collection('aikm_admin');
  const lots = {}; (await A.doc('lotsCatalog').collection('chunks').get()).forEach((d) => (d.data().products || []).forEach((p) => { lots[norm(p.code)] = p; }));
  Object.values(lots).filter((p) => hit(p.name) || /knorr/i.test(p.name || '')).forEach((p) => add('1 LOTS', `${p.code} ${p.name} · stock ${p.qty} · barcode ${p.barcode || '-'}`));
  const [m1, m2] = await Promise.all([A.doc('spapiAsinLotsMap').get(), A.doc('spapiAsinLotsMap2').get()]);
  const map = Object.assign({}, (m1.exists && m1.data().map) || {}, (m2.exists && m2.data().map) || {});
  const titles = {};
  for (const acc of ['sastastore', 'praso', 'vishal', 'munda', 'aikm']) {
    const d = (await main.collection('listingIndex').doc(acc).get()).data() || {}; let nx = {}; try { nx = JSON.parse(d.nx || '{}'); } catch (e) {}
    Object.entries(d.skus || {}).forEach(([sku, s]) => { if (s && s.a && nx[sku]) titles[s.a] = titles[s.a] || `${acc}: ${nx[sku][2]}`; });
  }
  const lname = (c) => (lots[norm(c)] ? lots[norm(c)].name : 'NOT IN LOTS');
  Object.entries(map).forEach(([asin, r]) => {
    const parts = Array.isArray(r.parts) && r.parts.length ? r.parts : [{ code: r.code, qty: r.qty }];
    const txt = [titles[asin], r.name, r.vendorName, ...parts.map((p) => lname(p.code))].join(' ');
    if (!hit(txt)) return;
    add('2 AMAZON MAP', `${asin} [${titles[asin] || 'no title'}] -> ${r.vendorName && String(r.vendorName).toUpperCase() !== 'LOTS' ? 'VENDOR ' + r.vendorName + ' ' + (r.name || '') : parts.map((p) => `${p.code} x${p.qty || 1}${p.lotsPack ? ' lotsPack ' + p.lotsPack : ''} (${lname(p.code)})`).join(' + ')} · saved ${r.savedAt || '?'} · src ${r.source || '-'}`);
  });
  const mm = {}; (await A.doc('masterMapping').collection('chunks').get()).forEach((d) => Object.assign(mm, d.data().map || {}));
  Object.entries(mm).forEach(([k, r]) => { const t = k + ' ' + JSON.stringify(r || {}).slice(0, 400); if (hit(t)) add('3 ORDER MAPPER SAVED', `${k} -> ${JSON.stringify(r).slice(0, 300)}`); });
  const seen = {};
  (await oms.collection('aikm_admin').doc('omsOrders').collection('chunks').get()).forEach((d) => (d.get('orders') || []).forEach((o) => {
    if (!o || !hit(o.productName)) return; const k = `${o.productName} | asin ${o.asin || '-'} | sku ${o.sku || '-'} | ${o.channel || ''}`; seen[k] = (seen[k] || 0) + Number(o.qty || o.quantity || 1);
  }));
  Object.entries(seen).forEach(([k, n]) => add('4 OMS ORDERS', `${n} units ${k} -> map ${(() => { const a = (k.match(/asin (\S+)/) || [])[1]; const r = map[a]; return r ? (r.code || (r.parts || []).map((p) => p.code + 'x' + (p.qty || 1)).join('+')) : 'none'; })()}`));
  const q = await main.collection('lotsCartQueue').orderBy('createdAtMs', 'desc').limit(15).get();
  q.docs.forEach((d) => { const r = d.data(); (r.items || []).concat(r.cartLines || []).forEach((i) => { if (/knorr/i.test((i.name || '') + ' ' + lname(i.code))) add('5 CART', `${new Date(r.createdAtMs).toISOString().slice(0, 16)} ${d.id.slice(0, 8)} ${r.type || 'push'} ${r.store || 'lots'} ${r.status || ''}: ${i.code} ${i.name || lname(i.code)} qty ${i.qty}${i.from ? ' from ' + JSON.stringify(i.from).slice(0, 150) : ''}`); }); });
  const esc = (s) => s.replace(/%/g, '%25').replace(/\r/g, '').replace(/\n/g, '%0A');
  Object.keys(out).sort().forEach((k) => { const L = out[k]; for (let i = 0; i < L.length; i += 25) console.log(`::notice title=${k} (${i + 1}-${Math.min(L.length, i + 25)} of ${L.length})::${esc(L.slice(i, i + 25).join('\n'))}`); });
  if (!Object.keys(out).length) console.log('::notice title=nothing::no match for ' + WORDS.join(','));
})().catch((e) => { console.log('::error::' + (e.message || e)); process.exit(1); });
