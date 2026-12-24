// metro-sync.js - Metro Wholesale (metrorrl.com, now "JioMart B2B") prices + slabs + stock of ONE store -> console tab "Metro Products".
// No login / OTP: the shop's own public product feed (same calls the website makes). READ-ONLY, never touches a cart.
//   full  (once a day)  : whole catalogue -> which products the store has -> price, stock, slabs
//   quick (other runs)  : only the products already known for the store
// Saved in ONE small zipped record: main aikm_admin/metroCatalog {gz}, plus aikm_admin/metroState {gz} (robot only).
// Firebase per run: 2 reads + 2 writes.
const zlib = require('zlib');
const BASE = 'https://www.metrorrl.com';
const STORE = Number(process.env.METRO_STORE_ID || 455);       // 455 = Ghaziabad UP (serves Noida)
const STORE_NAME = process.env.METRO_STORE_NAME || 'Ghaziabad';
const PIN = process.env.METRO_PIN || '201301';                 // slab offers are given per PIN
const KEEP_OOS_DAYS = 14, PAGE = 200, PRICE_BATCH = 40, SLAB_BATCH = 100, PAUSE = 250;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const r2 = (n) => Math.round(Number(n) * 100) / 100;

let H = null;
async function call(path, body, tries = 5) {
  for (let t = 1; ; t++) {
    let why;
    try {
      const r = await fetch(BASE + path, { method: body ? 'POST' : 'GET', headers: { ...H, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(45000) });
      const text = await r.text();
      if (text[0] === '{') { await sleep(PAUSE); return JSON.parse(text); }
      why = `HTTP ${r.status}, not a data answer`;
      if (r.status === 401 || r.status === 403) t = Math.max(t, tries - 1);   // refused: do not keep knocking
    } catch (e) { why = e.message; }
    if (t >= tries) throw new Error(`Metro website did not answer (${path.split('?')[0]}): ${why}`);
    await sleep(3000 * t);
  }
}
// the shop's public app id + key are printed in its own home page
async function open() {
  const r = await fetch(BASE + '/', { signal: AbortSignal.timeout(45000) });
  const html = await r.text();
  const token = (html.match(/"token"\s*:\s*"([^"]+)"/) || [])[1];
  const ids = [...new Set([...html.matchAll(/"_id"\s*:\s*"([0-9a-f]{24})"/g)].map((m) => m[1]))];
  if (!r.ok || !token || !ids.length) throw new Error(`Metro website changed or blocked the robot (HTTP ${r.status})`);
  for (const id of ids.slice(0, 8)) {
    H = { Authorization: 'Bearer ' + Buffer.from(`${id}:${token}`).toString('base64'), 'x-location-detail': JSON.stringify({ pincode: PIN, country_iso_code: 'IN', country: 'INDIA' }), 'x-currency-code': 'INR' };
    try { const j = await call(listPath(1, 1), null, 1); if (j.items) return; } catch (e) { /* next id */ }
  }
  throw new Error('Metro website changed: its product feed did not accept the public key');
}
const listPath = (page, size) => `/api/service/application/catalog/v1.0/products/?page_size=${size}&page_no=${page}&page_type=number&f=${encodeURIComponent('is_available:true')}`;

// GST, HSN, barcode ... come inside the same product list (owner 23 Dec 2026) - no extra calls
const DET = ['gt', 'cs', 'hs', 'ea', 'pk', 'sh', 'fd', 'co'];
function details(i) {
  const c = i._custom_json || {}, t = c.tax || {}, a = i.attributes || {}, e = (c.external_ids || {}).EANs || {};
  const ean = [...new Set([e.primary, ...(e.values || [])].map((x) => String(x || '').trim()).filter((x) => /^\d{8,14}$/.test(x)))].slice(0, 4);
  const months = Number(a['shelf-life-in-months']), food = String(a['food-type'] || '').toLowerCase();
  const pct = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
  return {
    gt: pct(t.igst), cs: pct(t.cess) || 0, hs: String(t.hsn || c.hsnCode || '').trim(), ea: ean.join(','),
    pk: String(a['pack-size'] || '').trim().slice(0, 24), sh: months >= 0.5 ? Math.round(months) || 1 : 0,          // 0.03 months = not filled in by Metro
    fd: /non.?veg|red.?dot|brown.?dot/.test(food) ? 'n' : /veg|green.?dot/.test(food) ? 'v' : '',
    co: String(i.country_of_origin || '').trim().slice(0, 24),
  };
}
const detOf = (x) => { const o = {}; DET.forEach((k) => { if (x[k] !== undefined) o[k] = x[k]; }); return o; };

async function listAll() {
  const out = new Map();
  for (let p = 1; p < 400; p++) {
    const j = await call(listPath(p, PAGE));
    if (!Array.isArray(j.items)) throw new Error('Metro website changed: no product list');
    for (const i of j.items) {
      if (out.has(i.uid)) continue;
      out.set(i.uid, { u: i.uid, s: i.slug, z: (i.sizes || [])[0] || 'OS', c: String(i.item_code || i.uid), n: i.name || '', b: (i.brand || {}).name || '', k: ((i.categories || [])[0] || {}).name || 'Others', g: ((i.medias || [])[0] || {}).url || '', ...details(i) });
    }
    if (p % 25 === 0) log(`  list page ${p}: ${out.size} of ${j.page.item_total}`);
    if (!j.page || !j.page.has_next) break;
  }
  return [...out.values()];
}
// What metrorrl.com really SELLS at the PIN (owner 24 Dec 2026, 491538329: feed said 768 in stock, website search found nothing, page "Sold Out").
// The website's own search list = the only products that can be ordered. -> Map item code -> true (can order) | false (listed, sold out); null = no clear list
async function orderable() {
  const out = new Map(); let nx = '', got = 0, tot = 0;
  try {
    for (let p = 1; p < 80; p++) {
      const j = await call(`/ext/catalogueDiscovery/api/search/v1.0/products/?page_size=100&page_type=cursor${nx ? '&page_id=' + encodeURIComponent(nx) : ''}`);
      if (!Array.isArray(j.items) || !j.page) throw new Error('no product list');
      tot = j.page.item_total; got += j.items.length;
      for (const i of j.items) {
        const c = i._custom_json || {}, st = (c.network || {}).storeId;
        if (st && Number(st) !== STORE) continue;
        const code = String(i.item_code || ''); if (code && !out.has(code)) out.set(code, !!i.sellable);
        for (const v of c.variants || []) for (const x of v.items || []) if (x.item && x.item.item_code) out.set(String(x.item.item_code), !!x.item.inventory);   // other sizes sit inside one item
      }
      nx = j.page.next_id; if (!j.page.has_next || !nx) break;
    }
  } catch (e) { log(`Website list not readable (${e.message}) - keeping the earlier answer`); return null; }
  const can = [...out.values()].filter(Boolean).length;
  log(`Metro website sells at PIN ${PIN}: ${out.size} products, ${can} can be ordered now`);
  if (got < tot * 0.95 || can < 200) { log(`Website list looks incomplete (${got} of ${tot}) - keeping the earlier answer`); return null; }
  return out;
}
// y: 1 = sold on the website at our PIN, 0 = only in the store's stock feed (cannot be ordered). Listed but sold out, or gone from the website = out of stock.
function markOnline(old, base, pr, web) {
  const prev = new Map(old.map((x) => [x.u, x])), y = new Map();
  base.forEach((x) => {
    const o = prev.get(x.u), was = o ? o.y : undefined;
    if (!web) { if (was !== undefined) y.set(x.u, was); return; }
    const w = web.get(x.c);
    if (w === true) y.set(x.u, 1);
    else if (w === false || was === 1) { y.set(x.u, 1); pr.set(x.u, null); }
    else y.set(x.u, 0);
  });
  return y;
}
// -> Map uid -> {m mrp, p price, q stock} | null (not in this store now). A product whose answer was an unknown error is left out of the Map.
// Metro randomly answers "not serviceable" for ~5% of products that ARE in stock (23 Dec 2026): those are asked again up to 3 times.
async function prices(items) {
  const out = new Map();
  let again = await priceRound(items, out);
  for (let t = 1; t <= 3 && again.length; t++) { log(`  asking again for ${again.length} products with an unclear answer (${t} of 3)`); await sleep(3000); again = await priceRound(again, out); }
  again.forEach((x) => { if (x.ns) out.set(x.u, null); });   // same "not serviceable" 4 times = really not sold there
  items.forEach((x) => { delete x.ns; });
  return out;
}
async function priceRound(items, out) {
  const again = [];
  for (let i = 0; i < items.length; i += PRICE_BATCH) {
    const part = items.slice(i, i + PRICE_BATCH);
    const j = await call('/api/service/application/graphql', { query: '{' + part.map((x, n) => `p${n}:productPrice(slug:${JSON.stringify(x.s)},size:${JSON.stringify(x.z)},storeId:${STORE}){price{effective marked} quantity store{uid}}`).join(' ') + '}' });
    const err = {}; (j.errors || []).forEach((e) => { if (e.path) err[e.path[0]] = e.message || 'error'; });
    if (!j.data) throw new Error('Metro website changed: price call refused - ' + JSON.stringify(j.errors || j).slice(0, 200));
    part.forEach((x, n) => {
      const v = j.data['p' + n], e = err['p' + n];
      if (v && v.price && v.store && v.store.uid === STORE) out.set(x.u, { m: v.price.marked, p: v.price.effective, q: v.quantity });
      else if (/out of stock|not found/i.test(e || '')) out.set(x.u, null);
      else { x.ns = /not serviceable/i.test(e || ''); again.push(x); }
    });
    if ((i / PRICE_BATCH) % 100 === 99) log(`  prices ${i + part.length} of ${items.length}`);
  }
  return again;
}
async function slabs(rows) {
  const out = new Map();
  for (let i = 0; i < rows.length; i += SLAB_BATCH) {
    const part = rows.slice(i, i + SLAB_BATCH);
    const j = await call('/ext/bff/application/api/v1.0/check-ladders', { pincode: PIN, items: part.map((x) => ({ uid: x.u, item_id: x.u, item_code: x.c, article_type: 'M', marked_price: { min: x.m, max: x.m }, effective_price: { min: x.p, max: x.p }, store_id: STORE, size: x.z })) });
    if (!j.available_ladders) throw new Error('Metro website changed: slab call refused - ' + JSON.stringify(j).slice(0, 200));
    part.forEach((x) => {
      const l = (j.available_ladders[x.u] || []).map((a) => [a.min_quantity, a.max_quantity, r2((a.price || {}).offer_price)]).filter((a) => a[0] > 0 && a[2] > 0).sort((a, b) => a[0] - b[0]);
      if (l.length) out.set(x.u, l);
    });
  }
  return out;
}
const best = (x) => Math.min(x.p, ...(x.l || []).map((a) => a[2]));

// daily stock alerts, same rules as LOTS (owner 24 Dec 2026): went out of stock / back in stock / changed by 50+ -> v [type o|b|u|d, from, to, when]
const BIG = 50, KEEP_EV = 2 * 864e5;
function stockEvent(o, q, now) {
  const was = Number(o.q) || 0; q = Number(q) || 0;
  if (was > 0 && q <= 0) return ['o', was, 0, now];
  if (was <= 0 && q > 0) return ['b', 0, q, now];
  if (Math.abs(q - was) >= BIG) return [q > was ? 'u' : 'd', was, q, now];
  return o.v && now - o.v[3] < KEEP_EV ? o.v : null;
}
const withEvent = (n, ev) => { delete n.v; if (ev) n.v = ev; return n; };
// products whose price moved or that vanished since the last run: Metro sometimes gives a different answer a minute later, so ask again
function suspects(old, base, pr, sl) {
  const prev = new Map(old.map((x) => [x.u, x]));
  return base.filter((x) => {
    const o = prev.get(x.u), v = pr.get(x.u); if (!o || !(o.q > 0) || v === undefined) return false;
    return v === null || !(v.q > 0) || Math.abs(best({ ...v, l: sl.get(x.u) }) - best(o)) >= 0.1;
  });
}

// old rows + this run's answers -> new rows (exported for the test)
function merge(old, base, pr, sl, now) {
  const prev = new Map(old.map((x) => [x.u, x])), out = [];
  for (const x of base) {
    const o = prev.get(x.u), v = pr.get(x.u);
    if (v === undefined) { if (o) out.push({ ...o, ...detOf(x) }); continue; }                      // no clear answer: keep what we had
    if (v === null) {
      if (!o) continue;
      const oos = o.o || now;
      if (now - oos < KEEP_OOS_DAYS * 864e5) out.push(withEvent({ ...o, ...detOf(x), q: 0, o: oos }, stockEvent(o, 0, now)));
      continue;
    }
    const n = { ...x, m: v.m, p: v.p, q: v.q, l: sl.get(x.u) || null, f: o ? o.f : now };
    delete n.o; delete n.w; delete n.t;
    if (o) { const a = best(o), b = best(n); /* Metro's slab prices flip by 1-2 paise between calls: under 10 paise = no change */ if (Math.abs(a - b) >= 0.1) { n.w = a; n.t = now; } else if (o.w && Math.abs(o.w - b) >= 0.1 && now - o.t < 7 * 864e5) { n.w = o.w; n.t = o.t; } }
    out.push(withEvent(n, o ? stockEvent(o, v.q, now) : null));
  }
  return out;
}

async function main() {
  const dry = process.env.DRY === 'on', now = Date.now();
  const admin = require('firebase-admin');
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  const col = admin.firestore().collection('aikm_admin');
  const snap = await col.doc('metroState').get(), st = snap.exists ? snap.data() : {};
  const same = st.store === STORE;
  const old = same && st.gz ? JSON.parse(zlib.gunzipSync(st.gz)) : [];
  const full = process.env.MODE === 'full' || !old.length || now - (st.fullAt || 0) > 20 * 3600e3;
  await open();
  log(`${full ? 'FULL' : 'QUICK'} run, store ${STORE} ${STORE_NAME}, PIN ${PIN}, ${old.length} products known`);
  let base = old;
  if (full) {
    base = await listAll();
    log(`Metro catalogue: ${base.length} products across India`);
    if (base.length < 5000) throw new Error(`Only ${base.length} products in the Metro list - not saving, to keep the good data`);
    const seen = new Set(base.map((x) => x.u)); base = base.concat(old.filter((x) => !seen.has(x.u)));
  }
  const pr = await prices(base);
  const live = base.filter((x) => pr.get(x.u)).map((x) => ({ ...x, ...pr.get(x.u) }));
  const wasLive = old.filter((x) => x.q > 0).length;
  log(`In stock at ${STORE_NAME}: ${live.length} (before: ${wasLive})`);
  if (live.length < 300 || live.length < wasLive * 0.5) throw new Error(`Only ${live.length} products in stock (before ${wasLive}) - not saving, to keep the good data`);
  const sl = await slabs(live);
  const sus = suspects(old, base, pr, sl);
  if (sus.length && sus.length < 1500) {
    await sleep(60000);
    const p2 = await prices(sus), s2 = await slabs(sus.filter((x) => p2.get(x.u)).map((x) => ({ ...x, ...p2.get(x.u) })));
    sus.forEach((x) => { if (!p2.has(x.u)) return; pr.set(x.u, p2.get(x.u)); sl.delete(x.u); if (s2.has(x.u)) sl.set(x.u, s2.get(x.u)); });
    log(`Checked ${sus.length} changed products a second time: ${suspects(old, sus, pr, sl).length} real changes`);
  }
  const web = await orderable();
  const y = markOnline(old, base, pr, web);
  const rows = merge(old, base, pr, sl, now);
  rows.forEach((x) => { delete x.y; if (y.has(x.u)) x.y = y.get(x.u); });
  { const on = rows.filter((x) => x.y === 1), off = rows.filter((x) => x.y === 0); log(`Can be ordered: ${on.filter((x) => x.q > 0).length} in stock, ${on.filter((x) => !(x.q > 0)).length} out of stock; not sold on the website: ${off.length}`);
    if (web) { const have = new Set(rows.map((x) => x.c)), miss = [...web].filter(([c, v]) => v && !have.has(c)); log(`Sold on the website but not in our list: ${miss.length} ${miss.slice(0, 8).map((m) => m[0]).join(' ')}`); } }
  // first full run: everything is "new" - do not show 4,000 new products
  if (!old.length) rows.forEach((x) => { x.f = 0; });
  // page copy: no web address parts, no robot fields
  const G = 'https://cdn.jiomartpartner.in/v2/jiomart-partner/jmp-pr/wrkr/products/pictures/item/free/original/';
  const page = rows.map((x) => [x.c, x.n, x.b, x.k, x.m, x.p, x.q, x.l, x.g.startsWith(G) ? x.g.slice(G.length) : x.g, x.s, x.w || 0, x.t || 0, x.f || 0, x.o || 0, x.gt === undefined ? null : x.gt, x.cs || 0, x.hs || '', x.ea || '', x.pk || '', x.sh || 0, x.fd || '', x.co || '', x.v || 0, x.y === undefined ? null : x.y]);
  const gzP = zlib.gzipSync(JSON.stringify(page), { level: 9 }), gzS = zlib.gzipSync(JSON.stringify(rows), { level: 9 });
  { const ev = rows.filter((x) => x.v && x.v[3] === now).map((x) => x.v[0]), c = (t) => ev.filter((e) => e === t).length, up = rows.filter((x) => x.t === now && best(x) > x.w).length;
    log(`Changes: price up ${up}, down ${rows.filter((x) => x.t === now).length - up}; out of stock ${c('o')}, back ${c('b')}, stock +/-50 ${c('u') + c('d')}; new ${rows.filter((x) => x.f === now).length}`); }
  log(`Details: GST ${rows.filter((x) => x.gt != null).length}, HSN ${rows.filter((x) => x.hs).length}, barcode ${rows.filter((x) => x.ea).length} of ${rows.length}`);
  log(`${rows.length} products, ${sl.size} with slabs, ${rows.filter((x) => x.t === now).length} price changes, page record ${Math.round(gzP.length / 1024)} KB, robot record ${Math.round(gzS.length / 1024)} KB`);
  if (Math.max(gzP.length, gzS.length) > 1000000) throw new Error('Metro list is too large for one Firebase record');
  if (dry) { log('DRY run - nothing saved'); return; }
  await col.doc('metroCatalog').set({ gz: gzP, n: rows.length, at: now, fullAt: full ? now : st.fullAt || 0, store: STORE, storeName: STORE_NAME, pin: PIN, img: G });
  await col.doc('metroState').set({ gz: gzS, store: STORE, fullAt: full ? now : st.fullAt || 0, at: now });
  log('Saved to aikm_admin/metroCatalog');
}
module.exports = { merge, best, details, suspects, markOnline };
if (require.main === module) main().then(() => process.exit(0)).catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
