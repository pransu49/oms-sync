try { require('./fb-meter'); } catch (e) {} // Firebase usage meter (counts only)
// proship.js — ProShip (Prozo, proship.in) courier robot for Amazon self-ship orders (owner 13 Nov 2026).
//
// Started by the console (Self-Ship -> ProShip) through GitHub Actions (workflow proship.yml). MODE =
//   check  : sign in + read live rates for a few routes. Creates NOTHING. -> aikm_admin/proshipCheck
//   ship   : JOB_ID = proshipJobs/<id> { ids:{orderId:weightKg}, box:{l,b,h}, pickup:{...} } -> creates the shipments
//   sync   : refresh the status of live ProShip AWBs (delivered / RTO / cancelled)
//   cancel : AWBS = "awb1,awb2" -> cancels those shipments
//   selftest : ONLY on ProShip's sandbox (proshipdev.prozo.com, secrets PROSHIP_SANDBOX_*): creates ONE dummy order (made-up buyer),
//              reads its label + tracking, cancels it and prints ProShip's real answers. Touches no Firebase data and no real order.
//
// Auth: PROSHIP_USERNAME + PROSHIP_PASSWORD (GitHub secrets) — an API user made in ProShip -> Settings -> Manage Users.
// API docs: https://documenter.getpostman.com/view/27749698/2s93mBwyZ1
//
// Safety:
//   - order details are read FRESH from OMS Guru data here (not from the browser): cancelled orders, orders that
//     already have an AWB (OMS / NimbusPost / Zippy / ProShip) are skipped, so nothing ships twice.
//   - ProShip "reference" = Amazon order id (must be unique in ProShip) — a repeat is rejected by ProShip itself.
//
// Firebase (main project): 1 doc aikm_admin/proshipIndex { data: JSON {orderId:{a,c,s,st,t}} } — same shape as zippyIndex,
// read by oms-push-tracking.js + amazon-confirm.js + the console. ship: ~4 reads + OMS chunks, ~3 + N/10 writes per job.

const https = require('https');
const admin = require('firebase-admin');
const LG = require('./lorrigo-api');   // Lorrigo = 2nd aggregator (owner 22 Dec 2026), same index, marked g:'L'

const BASE = (process.env.PROSHIP_BASE || 'https://proship.prozo.com').replace(/\/+$/, '');
const USER = (process.env.PROSHIP_USERNAME || '').trim();
const PASS = process.env.PROSHIP_PASSWORD || '';
const MODE = (process.env.MODE || 'check').trim().toLowerCase();
const JOB_ID = (process.env.JOB_ID || '').trim();
const KEEP_DAYS = 15;
// proshipIndex is ONE Firestore doc (1 MB max, ~120 bytes per AWB). At ~1,500 orders/day keep only the newest MAX_IDX AWBs.
const MAX_IDX = 6500;
const SHIP_PARALLEL = 4;
let VIA = 'proship';   // ship job: proship | lorrigo | cheapest (console "Ship via")   // shipments created at the same time (owner 13 Nov 2026: 1,500 orders in one go)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const nid = (v) => String(v || '').replace(/^`+/, '').replace(/^#/, '').replace(/\s+/g, '').trim();
const num = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(/[^\d.\-]/g, '')); return isNaN(n) ? 0 : n; };
const r2 = (n) => Math.round(n * 100) / 100;
const phone10 = (p) => { let d = String(p || '').replace(/\D/g, ''); if (d.length > 10) d = d.slice(-10); return d; };
const account = (ch) => String(ch || '').replace(/\s*-\s*(Amazon|Meesho|Flipkart|Snapdeal|Shopify).*$/i, '').trim();
const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);

/* ---------------------------------------------------------------- ProShip API */
let token = '';
async function signin() {
  if (!USER || !PASS) throw new Error('Missing PROSHIP_USERNAME / PROSHIP_PASSWORD — add both in GitHub -> Settings -> Secrets and variables -> Actions.');
  const res = await fetch(BASE + '/api/auth/signin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: USER, password: PASS }) });
  const text = await res.text(); let j = {}; try { j = JSON.parse(text); } catch (e) {}
  if (!j.accessToken && /mfa|otp/i.test(j.message || text)) throw new Error('ProShip login needs an OTP (MFA is on for this user) — a robot cannot enter OTPs. Ask ProShip to switch off MFA / OTP for the API user. ProShip said: ' + clip(j.message || text, 160));
  if (!j.accessToken) throw new Error(`ProShip login failed (status ${res.status}): ${clip(j.message || text, 200)}`);
  if (j.status && String(j.status).toUpperCase() !== 'ACTIVE') throw new Error(`ProShip user is ${j.status} — only ACTIVE users can use the API.`);
  token = j.accessToken;
  return j;
}
// retry: only on "too fast" / server busy. A repeated create is safe — ProShip rejects a reference it already has.
async function api(method, path, body) {
  let last = '';
  for (let attempt = 0; attempt < 4; attempt++) {
    let res, text;
    try {
      res = await fetch(BASE + path, { method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Accept: 'application/json' }, body: body == null ? undefined : JSON.stringify(body) });
      text = await res.text();
    } catch (e) { last = e.message; await sleep(2000 * (attempt + 1)); continue; }
    if (res.status === 401 && attempt === 0) { await signin(); continue; }
    if (res.status === 429 || res.status >= 502) { last = `status ${res.status}`; await sleep(2000 * (attempt + 1)); continue; }
    let j = null; try { j = JSON.parse(text); } catch (e) {}
    return { status: res.status, json: j, text };
  }
  throw new Error('ProShip did not respond (' + last + ')');
}
const apiMsg = (r) => clip((r.json && ((r.json.meta && r.json.meta.message) || r.json.message || r.json.error)) || r.text || ('status ' + r.status), 220);
const apiOk = (r) => r.status >= 200 && r.status < 300 && r.json && (!r.json.meta || r.json.meta.success !== false) && !r.json.subCode;

// ProShip's order list is a GET that takes its filters in the BODY — fetch() cannot send that, plain https can.
// ProShip sometimes answers 502/503/504 or an HTML error page for a moment (27 Nov 2026) - try again up to 4 times
async function getWithBody(path, body) {
  let last;
  for (let i = 0; i < 4; i++) {
    try { return await getWithBodyOnce(path, body); }
    catch (e) {
      last = e;
      if (e.status === 401) { try { await signin(); } catch (_) {} }
      else if (e.status && e.status < 500 && e.status !== 429) throw e;
      if (i < 3) { const w = 2000 * Math.pow(2, i); console.log('  ' + e.message + ' - retry in ' + (w / 1000) + ' s'); await new Promise((r) => setTimeout(r, w)); }
    }
  }
  throw last;
}
function getWithBodyOnce(path, body) {
  return new Promise((resolve, reject) => {
    const u = new URL(BASE + path), data = JSON.stringify(body);
    const req = https.request({ method: 'GET', hostname: u.hostname, path: u.pathname, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }, timeout: 60000 }, (res) => {
      let t = ''; res.on('data', (c) => (t += c)); res.on('end', () => { try { resolve(JSON.parse(t)); } catch (e) { const er = new Error('order list: not JSON (status ' + res.statusCode + ')'); er.status = res.statusCode; reject(er); } });
    });
    req.on('error', reject); req.on('timeout', () => req.destroy(new Error('order list timed out')));
    req.write(data); req.end();
  });
}
// used only when a create answer was unclear: find today's order by its reference (= Amazon order id)
async function findByReference(ref) {
  const d = (off) => new Date(Date.now() + 5.5 * 3600e3 + off * 864e5).toISOString().slice(0, 10);
  for (let offset = 0; offset < 500; offset += 50) {
    const j = await getWithBody('/api/order/external/details', { created_from: d(-2), created_to: d(1), offset, limit: 50 });
    const rows = (j && j.data) || [];
    const hit = rows.find((o) => nid(o.reference || o.referenceNumber) === ref && o.awbNumber && !/cancel/i.test(o.orderStatus || ''));
    if (hit) return hit;
    if (rows.length < 50) break;
  }
  return null;
}

const courierOf = (c) => clip((c && (c.parent || c.name || c.cpAccountCode)) || '', 40);
// ProShip status code -> our short status
function bucket(code, name) {
  code = Number(code); const s = String(name || '').toUpperCase();
  if (code === 10 || /CANCEL/.test(s)) return 'cancelled';
  if (code === 14 || s === 'RTO_DELIVERED') return 'rto_delivered';
  if ((code >= 11 && code <= 15) || /^RTO/.test(s)) return 'rto';
  if (code === 8 || s === 'DELIVERED') return 'delivered';
  if (code === 16 || code === 17 || /^(LOST|DAMAGED)$/.test(s)) return 'lost';
  return 'ok';
}
const DONE = { cancelled: 1, rto_delivered: 1, delivered: 1, lost: 1 };

// ATS rule (owner 13 Nov 2026): an order that goes by ATS (Amazon Shipping) is sent at 450 g, every other courier gets the real weight.
// ProShip picks the courier itself, so we ask ProShip's rates first (with the real weight): if the cheapest courier is ATS -> 450 g.
const ATS_GRAMS = 450;
const ATS_HOLD = 'ATS not available - waiting for your OK to ship by another courier';
const isAts = (name) => /amazon|\bats\b/i.test(String(name || ''));
async function cheapestCourier(body) {
  const sd = body.shipment_detail[0];
  const r = await api('POST', '/api/tools/list/ext/pricing', { from: Number(body.pickup_details.from_pincode), to: Number(body.delivery_details.to_pincode),
    paymentType: body.payment_mode, length: sd.item_length, breadth: sd.item_breadth, height: sd.item_height, weight: String(sd.item_weight),
    dispatchMode: 'SURFACE', codAmount: body.cod_amount, orderType: 'FORWARD' });
  const rows = Array.isArray(r.json) ? r.json : (r.json && (r.json.result || r.json.data)) || [];
  if (!Array.isArray(rows) || !rows.length) return null;
  rows.sort((a, b) => num(a.priceAfterTax) - num(b.priceAfterTax));
  const p = rows[0].provider || {};
  return { name: String(p.parent || p.id || ''), price: r2(num(rows[0].priceAfterTax)) };
}

/* ---------------------------------------------------------------- Firebase */
let db = null, omsDb = null;
function fb() {
  if (db) return;
  const main = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }, 'main');
  db = main.firestore();
  if (process.env.FIREBASE_SERVICE_ACCOUNT_OMS) omsDb = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_OMS)) }, 'oms').firestore();
}
const now = () => admin.firestore.FieldValue.serverTimestamp();
const idxRef = () => db.collection('aikm_admin').doc('proshipIndex');
async function readIndex() {
  const d = await idxRef().get();
  try { return d.exists && d.get('data') ? JSON.parse(d.get('data')) : {}; } catch (e) { return {}; }
}
// Delayed shipments (owner 6 Dec 2026, "late / not delivered after 15, 21, 30 days - raise with courier"): delivered / cancelled /
// RTO-delivered / lost shipments stay KEEP_DAYS (15), shipments still OPEN stay up to KEEP_OPEN_DAYS (60) so the console can age them.
// No buyer data in the index, so 60 days is inside the 90-day Amazon PII limit anyway.
const KEEP_OPEN_DAYS = 60;
function keepIdx(idx) {
  const now = Date.now(), cut = now - KEEP_DAYS * 864e5, cutOpen = now - KEEP_OPEN_DAYS * 864e5, next = {};
  const keys = Object.keys(idx).filter((k) => { const v = idx[k]; if (!v || !v.a) return false; const t = v.t || 0;
    return t > cut || ((!DONE[v.s] || v.s === 'lost') && t > cutOpen); });   // lost/damaged kept too (claims)
  // old OPEN shipments first (they are what the delayed view is for, few of them), then newest first
  const old = (k) => ((idx[k].t || 0) <= cut ? 1 : 0);
  keys.sort((a, b) => (old(b) - old(a)) || ((idx[b].t || 0) - (idx[a].t || 0)));
  const oldN = keys.filter(old).length, lim = Math.min(oldN, 2000);
  keys.filter((k, i) => !old(k) || i < lim).slice(0, MAX_IDX).forEach((k) => { next[k] = idx[k]; });
  return next;
}
async function writeIndex(idx) {
  const next = keepIdx(idx);
  await idxRef().set({ data: JSON.stringify(next), count: Object.keys(next).length, updatedAt: now() });
  return next;
}
// Change the index in a transaction on the FRESH copy, so a ship job, the 30-min status refresh and a cancel
// running at the same time never overwrite each other's AWBs / statuses (owner 13 Nov 2026).
async function mergeIndex(fn) {
  let out = null;
  await db.runTransaction(async (tx) => {
    const d = await tx.get(idxRef());
    let cur = {}; try { cur = d.exists && d.get('data') ? JSON.parse(d.get('data')) : {}; } catch (e) { cur = {}; }
    fn(cur);
    const next = keepIdx(cur);
    tx.set(idxRef(), { data: JSON.stringify(next), count: Object.keys(next).length, updatedAt: now() });
    out = next;
  });
  try { await require('./pack-cancel').saveCourier(db, out); } catch (e) { console.log('Pack cancel list skipped:', e.message); }   // Packing Scan page: cancelled AWBs
  return out;
}
// LAST SCAN (owner 26 Dec 2026, "highlight the last scan details"): newest courier scan of every OPEN shipment, kept in its OWN small doc
// main aikm_admin/lastScan {s: JSON {AWB: [time ms, location, remark]}, wideAt} - NOT in proshipIndex (that doc is near 1 MB and every open
// console tab re-downloads it on each change). The console reads lastScan only on the Shipment Tracking screen. 1 read + <=1 write per sync.
const scanRef = () => db.collection('aikm_admin').doc('lastScan');
let SCAN = null, SCAN0 = '', SCAN_WIDE_AT = 0;
async function readScan() { if (SCAN) return SCAN; try { const d = await scanRef().get(); SCAN0 = d.exists ? String(d.get('s') || '{}') : '{}'; SCAN = JSON.parse(SCAN0); SCAN_WIDE_AT = (d.exists && d.get('wideAt')) || 0; } catch (e) { SCAN = {}; SCAN0 = '{}'; } return SCAN; }
function noteScan(awb, t, loc, rem) { if (!SCAN || !awb || !(t > 0)) return; const p = SCAN[awb]; if (p && p[0] > t) return; SCAN[awb] = [t, clip(loc || '', 50), clip(rem || '', 70)]; }
async function writeScan(idx, wide) {
  if (!SCAN) return; const open = {}; Object.keys(idx).forEach((k) => { const v = idx[k]; if (v && v.a && (!DONE[v.s] || v.s === 'lost')) open[String(v.a)] = 1; });
  Object.keys(SCAN).forEach((a) => { if (!open[a]) delete SCAN[a]; });
  const js = JSON.stringify(SCAN); if (js === SCAN0 && !wide) return;
  const doc = { s: js, n: Object.keys(SCAN).length, at: now() }; if (wide) doc.wideAt = Date.now();
  await scanRef().set(doc, { merge: true }); SCAN0 = js; console.log(`LAST SCAN saved for ${doc.n} open shipments (${Math.round(js.length / 1024)} KB)`);
}
// Newest event of ProShip's order_history: [time, location, remark]
function psLastScan(o) { let ev = null; (o.order_history || []).forEach((h) => { const t = Date.parse(h && (h.timestamp || h.creationDate)); if (!isNaN(t) && (!ev || t >= ev[0])) ev = [t, h.currentLocation || '', h.remark || h.orderStatusDescription || '']; });
  if (!ev) { const t = Date.parse(o.lastStatusUpdateTime); if (!isNaN(t)) ev = [t, '', String(o.orderStatus || '')]; } return ev; }

// COMING TODAY (owner 1 Jan 2027, "track how many shipments will be RTO delivered today, from which account"): the 30-min sync saves the live state of every parcel on its
// way back in ONE small doc main aikm_admin/rtoToday {j: JSON {awb: [order, account, courier, via P|L, booked ms, W|B, time ms, out-for-delivery scan ms, 1 = at our city hub, status word]}, at}.
// Parcels that came back stay 2 days. Checked on 342 past returns: Xpressbees / Delhivery came back the SAME day as their "out for delivery for RTO" scan 84 of 88 times; Amazon Shipping
// only 35 of 254 (it waits at Noida for a bulk drop). No buyer data, no remarks. 1 read + <=1 write per sync.
const HUB = /noida/i, RLIVE = {};
function rtoLeg(o) { const E = (o.order_history || []).map((h) => [Date.parse(h && (h.timestamp || h.creationDate)), String((h && (h.orderStatus || h.status || h.orderStatusDescription)) || ''), String((h && h.currentLocation) || '')]).filter((e) => !isNaN(e[0])).sort((a, b) => a[0] - b[0]);
  const i = E.findIndex((e) => /^(rto|marked.as.return)/i.test(e[1].trim())); if (i < 0) return { of: 0, hb: 0 }; let of = 0, pl = ''; E.slice(i).forEach((e) => { if (/out.?for.?del/i.test(e[1]) && /rto/i.test(e[1])) of = e[0]; if (e[2].trim()) pl = e[2]; }); return { of, hb: HUB.test(pl) ? 1 : 0 }; }
const acKey = (n) => (/sasta/i.test(n) ? 'sastastore' : /praso/i.test(n) ? 'praso' : /vishal/i.test(n) ? 'vishal' : /munda/i.test(n) ? 'munda' : /aikm/i.test(n) ? 'aikm' : '?');
async function writeRtoToday(idx) {
  const ref = db.collection('aikm_admin').doc('rtoToday'), d = await ref.get(), old = d.exists ? String(d.get('j') || '{}') : '{}', prev = JSON.parse(old), by = {}, out = {}, cut = Date.now() - 2 * 864e5;
  Object.keys(idx).forEach((k) => { const v = idx[k]; if (v && v.a) by[String(v.a)] = k; });
  Object.keys(prev).forEach((a) => { const p = prev[a], v = idx[by[a]]; if (p[5] === 'B' ? p[6] > cut : v && !DONE[v.s]) out[a] = p; });
  Object.keys(RLIVE).forEach((a) => { const r = RLIVE[a], k = by[a], v = idx[k]; if (!v || v.s === 'cancelled') return; if (r[3] === 'B' && r[4] <= cut) return; out[a] = [k, acKey(String(v.ac || '')), r[0], r[1], v.t || 0, r[3], r[4], r[5], r[6], r[7]]; });
  const js = JSON.stringify(Object.keys(out).sort().reduce((m, a) => { m[a] = out[a]; return m; }, {})), L = Object.values(out), ist = (ms) => new Date(ms + 5.5 * 3600e3).toISOString().slice(0, 10), t0 = ist(Date.now());
  console.log(`RTO TODAY - on the way ${L.filter((x) => x[5] === 'W').length}: out for delivery to us today ${L.filter((x) => x[5] === 'W' && x[7] && ist(x[7]) === t0).length}, at the Noida hub ${L.filter((x) => x[5] === 'W' && x[8]).length}; came back today ${L.filter((x) => x[5] === 'B' && ist(x[6]) === t0).length}; Lorrigo failed tries ${L.filter((x) => /NDR/i.test(x[9])).length}, of them at Noida ${L.filter((x) => /NDR/i.test(x[9]) && x[8]).length}; ${Math.round(js.length / 1024)} KB`);
  { const c = {}; L.forEach((x) => { const t = c[x[1]] || (c[x[1]] = [0, 0, 0, 0]), ats = /amazon|\bats\b|\bamz\b/i.test(x[2]); if (x[5] === 'B') { if (ist(x[6]) === t0) t[2]++; } else if (x[7] && !ats && ist(x[7]) === t0) t[0]++; else if (x[7] || x[8]) t[1]++; else t[3]++; }); console.log('RTO TODAY by account [coming today, in Noida, came back today, still on the way]: ' + Object.keys(c).map((k) => k + ' ' + c[k].join('/')).join(' · ')); }
  await ref.set(js === old ? { at: Date.now() } : { j: js, at: Date.now() }, { merge: true });
}

async function readJsonDoc(col, id) {
  const d = await db.collection(col).doc(id).get(); if (!d.exists) return {};
  try { return d.get('data') ? JSON.parse(d.get('data')) : (d.get('orders') || {}); } catch (e) { return d.get('orders') || {}; }
}
function out(k, v) { try { if (process.env.GITHUB_OUTPUT) require('fs').appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`); } catch (e) {} }

/* ---------------------------------------------------------------- order -> ProShip request */
// Product title sent to ProShip WITHOUT weight / volume words (owner 18 Dec 2026, written agreement with ProShip: couriers raised
// weight disputes by reading "1 L" / "1 kg" in the title). The product itself is still named (e.g. "Harpic Toilet Cleaner").
// Our own label stamp (nimbus_labels.py) keeps the FULL OMS name + qty for the packers - it does not use this.
const SIZE_UNIT = '(?:kgs?|kilo(?:gram)?s?|g|gms?|grams?|gm|mg|ml|mls|l|ltrs?|lit(?:er|re)s?|lt|ltr)';
function noSize(name) {
  let t = String(name || '');
  t = t.replace(new RegExp('\\(?\\s*\\d+(?:[.,]\\d+)?\\s*(?:x|\\*)?\\s*\\d*(?:[.,]\\d+)?\\s*' + SIZE_UNIT + '\\b\\.?\\s*\\)?', 'gi'), ' ');
  t = t.replace(/\s*\+\s*(?=$|[,|)])/g, " ").replace(/\(\s*[,-]?\s*\)/g, ' ').replace(/\s*[,|/-]\s*(?=[,|/-]|$)/g, ' ').replace(/\s{2,}/g, ' ').replace(/^[\s,|/-]+|[\s,|/-]+$/g, '').trim();
  return t || 'Item';
}
function buildOrder(id, lines, weightKg, box, pk) {
  const o = lines[0], items = {}, order = [];
  lines.forEach((x) => {
    const key = x.sku || x.productName;
    if (!items[key]) { items[key] = { sku: x.sku || '', name: x.productName || x.sku || 'Item', qty: 0, price: num(x.price), ship: 0, hsn: String(x.hsn || '').replace(/\D/g, ''), tax: num(x.taxRate) }; order.push(key); }
    const q = num(x.qty) || 1; items[key].qty += q; items[key].ship += num(x.shippingCharge) * q;
  });
  const list = order.map((k) => items[k]);
  const cod = lines.reduce((s, x) => s + num(x.codCollectible), 0);
  const isCod = cod > 0 || /^cod$/i.test(String(o.orderType || '').trim());
  const total = r2(list.reduce((s, it) => s + it.price * it.qty + it.ship, 0));
  const a1 = clip(o.buyerAddress1, 200), a2 = clip(o.buyerAddress2, 200);
  const addr = [a1, a2].filter(Boolean).join(', ');
  const miss = [];
  if (!addr || /^unknown(\s+unknown)?$/i.test(addr.trim())) miss.push('address (OMS shows Unknown)');
  if (!/^\d{6}$/.test(String(o.buyerPincode || '').trim())) miss.push('pincode');
  if (!o.buyerCity) miss.push('city'); if (!o.buyerState) miss.push('state');
  if (phone10(o.buyerPhone).length !== 10) miss.push('phone');
  if (!(weightKg > 0)) miss.push('weight');
  if (miss.length) return { error: 'Missing ' + miss.join(', ') };
  const email = String(o.buyerEmail || '').trim();
  const body = {
    reverse: false, is_reverse: false,
    order_type: 'Forward Shipment',
    item_list: list.map((it) => {
      const row = { units: it.qty, tax: it.tax, item_name: clip(noSize(it.name), 180), sku_id: clip(it.sku || noSize(it.name), 100), item_url: 'NA', selling_price: r2(it.price) };
      if (it.hsn) row.hsn = it.hsn;
      return row;
    }),
    pickup_details: {
      from_name: pk.name, from_phone_number: phone10(pk.phone), from_address: pk.address, from_country: 'IN', from_email: pk.email,
      from_pincode: String(pk.pin).trim(), from_city: pk.city, from_state: pk.state, gstin: String(pk.gstin || '').trim(),
    },
    delivery_details: {
      to_name: clip(o.buyerName, 100) || 'Customer', to_phone_number: phone10(o.buyerPhone), to_address: addr, to_country: 'IN',
      to_email: /@/.test(email) ? email : pk.email, to_pincode: String(o.buyerPincode).trim(), to_city: clip(o.buyerCity, 60), to_state: clip(o.buyerState, 60),
    },
    shipment_detail: [{ item_breadth: num(box.b) || 15, item_length: num(box.l) || 20, item_height: num(box.h) || 10, item_weight: Math.round(weightKg * 1000) }],
    invoice_value: total,
    cod_amount: isCod ? r2(cod > 0 ? cod : total) : 0,
    payment_mode: isCod ? 'COD' : 'PREPAID',
    client_order_id: id, invoice_number: id, shipping_label_id: id, reference: id,
    transaction_charge: 0, giftwrap_charge: 0,
    channel_name: 'AMAZON',
  };
  return { body, acct: account(o.channel) };
}
function checkPickup(pk) {
  const miss = [];
  if (!pk.name) miss.push('name'); if (phone10(pk.phone).length !== 10) miss.push('10-digit phone'); if (!/@/.test(pk.email || '')) miss.push('email');
  if (!pk.address) miss.push('address'); if (!pk.city) miss.push('city'); if (!pk.state) miss.push('state');
  if (!/^\d{6}$/.test(String(pk.pin || '').trim())) miss.push('6-digit pincode');
  return miss;
}

/* ---------------------------------------------------------------- modes */
async function modeCheck() {
  let me;
  try { me = await signin(); } catch (e) {
    // tell the console why (shown on the ProShip panel) — then fail the run as usual
    try { fb(); await db.collection('aikm_admin').doc('proshipCheck').set({ ok: false, note: clip(e.message, 300), rates: [], at: now() }); } catch (_) {}
    throw e;
  }
  console.log(`Signed in to ProShip (user status: ${me.status || 'ok'})`);
  fb();
  const set = await db.collection('aikm_admin').doc('proshipSettings').get();
  const from = String((process.env.FROM_PIN || (set.exists && set.get('pin')) || '206001')).trim();
  const routes = [['Delhi', '110001'], ['Lucknow', '226001'], ['Mumbai', '400001'], ['Bengaluru', '560001'], ['Kolkata', '700001'], ['Patna', '800001']];
  const rates = []; let err = '';
  for (const [city, to] of routes) {
    for (const g of [500, 1000]) {
      const r = await api('POST', '/api/tools/list/ext/pricing', { from: Number(from), to: Number(to), paymentType: 'PREPAID', length: 20, breadth: 15, height: 10, weight: String(g), dispatchMode: 'SURFACE', codAmount: 0, orderType: 'FORWARD' });
      const rows = Array.isArray(r.json) ? r.json : (r.json && (r.json.result || r.json.data)) || [];
      if (!Array.isArray(rows) || !rows.length) { err = err || apiMsg(r); console.log(`  ${from} -> ${city} ${g} g: no rate (${apiMsg(r)})`); continue; }
      rows.sort((a, b) => num(a.priceAfterTax) - num(b.priceAfterTax));
      rows.slice(0, 4).forEach((x, i) => {
        const c = (x.provider && (x.provider.parent || x.provider.id)) || '';
        if (i === 0) rates.push({ city, to, g, zone: x.zone || '', c, p: r2(num(x.priceAfterTax)), tat: [x.providerMinTatDays, x.providerMaxTatDays].filter((v) => v != null).join('-') });
        console.log(`  ${from} -> ${city} ${g} g · ${c} · ₹${r2(num(x.priceAfterTax))} incl. GST · zone ${x.zone || '-'} · ${x.providerMinTatDays || '?'}-${x.providerMaxTatDays || '?'} days${i === 0 ? '  <- cheapest' : ''}`);
      });
      await sleep(250);
    }
  }
  await db.collection('aikm_admin').doc('proshipCheck').set({ ok: true, from, rates, note: rates.length ? '' : ('Signed in, but no rates came back: ' + err), at: now() });
  console.log(`CHECK OK — signed in, ${rates.length} route rates read. Nothing was created.`);
}

async function modeShip() {
  fb();
  if (!JOB_ID) throw new Error('No JOB_ID');
  if (!omsDb) throw new Error('Missing FIREBASE_SERVICE_ACCOUNT_OMS');
  const jobRef = db.collection('proshipJobs').doc(JOB_ID);
  const note = (status, kw) => jobRef.set(Object.assign({ status, updatedAt: now() }, kw || {}), { merge: true });
  try {
    const job = (await jobRef.get()).data();
    if (!job) throw new Error('Job not found');
    if (job.status && job.status !== 'queued') { console.log('Job already handled:', job.status); return; }
    VIA = /^(lorrigo|cheapest)$/.test(String(job.via || '')) ? job.via : 'proship';
    // PROSHIP BOOKING OFF (owner 1 Jan 2027, orders were shipped by ProShip by mistake): every ship job books on Lorrigo ONLY,
    // whatever the job says (console, ship-pickup, ship-ids). No ProShip fallback. Sync / labels / cancel of old ProShip AWBs still work.
    // Env PROSHIP_SHIP=on brings ProShip booking back.
    if (process.env.PROSHIP_SHIP !== 'on' && VIA !== 'lorrigo') { console.log('ProShip booking is OFF - job asked "' + VIA + '", shipping via Lorrigo only.'); VIA = 'lorrigo'; }
    if (VIA !== 'proship' && !LG.has()) throw new Error('Ship via ' + VIA + ' needs the GitHub secret LORRIGO_API_KEY');
    console.log('Ship via: ' + VIA);
    const want = {}; Object.keys(job.ids || {}).forEach((k) => { if (nid(k)) want[nid(k)] = job.ids[k]; });
    const ids = Object.keys(want);
    const pk = job.pickup || {}, box = job.box || {};
    const pm = checkPickup(pk);
    if (pm.length) throw new Error('Pickup address incomplete: ' + pm.join(', '));
    if (!ids.length) throw new Error('No orders in this job');
    await note('running', { step: VIA === 'lorrigo' ? 'Connecting to Lorrigo…' : 'Signing in to ProShip…', total: ids.length, done: 0, via: VIA });
    if (VIA !== 'lorrigo') await signin();

    await note('running', { step: 'Reading fresh order details…' });
    const chunks = await require('./oms-chunks').cachedChunks(omsDb.collection('aikm_admin').doc('omsOrders').collection('chunks'));
    const by = {}; const wanted = new Set(ids);
    chunks.forEach((d) => (d.get('orders') || []).forEach((o) => { const k = nid(o.channelOrderId); if (wanted.has(k)) (by[k] = by[k] || []).push(o); }));
    const [idx, nimbus, zippy] = [await readIndex(), {}, {}];   // NimbusPost + Zippy data removed (owner 27 Dec 2026)
    const live = (m, id) => { const v = m[id] || m['#' + id]; return v && v.a && v.s !== 'cancelled' ? v : null; };
    // buyer phones saved from the owner's OMS file (aikm_admin/proshipPhones, owner 19 Nov 2026) — used when OMS has none
    let savedPh = {}; try { const sp = await db.collection('aikm_admin').doc('proshipPhones').get(); savedPh = (sp.exists && sp.get('p')) || {}; } catch (e) {}

    const results = {}; let made = 0, failed = 0, skipped = 0, lgN = 0, n = 0, unsaved = 0, saving = Promise.resolve();
    // save new AWBs every 50 so a stopped run never loses them (a re-run then skips them instead of shipping twice)
    const fresh = {}; // AWBs made by THIS job — only these are added to the index
    const saveIdx = () => {
      unsaved = 0;
      const add = Object.assign({}, fresh);
      saving = saving.then(() => mergeIndex((cur) => { Object.keys(add).forEach((k) => { if (!cur[k] || cur[k].t < add[k].t) cur[k] = add[k]; }); }))
        .catch((e) => { unsaved = 1; console.log('  index save failed (retried later):', e.message); });
      return saving;
    };
    async function one(id) {
      let lines = by[id] || [];
      // phone typed in the console for orders OMS no longer has a phone for (fake-shipped earlier, owner 18 Nov 2026)
      const p10 = (v) => String(v || '').replace(/\D/g, '').slice(-10);
      let ph = p10((job.phones || {})[id]);
      if (lines.length && p10(lines[0].buyerPhone).length !== 10) {
        if (ph.length !== 10) ph = p10(savedPh[id] && savedPh[id].p);
        if (ph.length !== 10) ph = p10(pk.phone); // last resort: our pickup number (courier still has the address)
      }
      if (ph.length === 10) lines = lines.map((l) => Object.assign({}, l, { buyerPhone: ph }));
      // OMS shows buyer "Unknown" once an order is marked Shipped: use the address saved from the owner's OMS file
      const sb = savedPh[id] && savedPh[id].b;
      if (sb && lines.length && (/^unknown$/i.test(String(lines[0].buyerAddress1 || '').trim()) || !String(lines[0].buyerAddress1 || '').trim()))
        lines = lines.map((l) => Object.assign({}, l, { buyerName: sb.n || l.buyerName, buyerAddress1: sb.a1 || '', buyerAddress2: sb.a2 || '',
          buyerCity: sb.c || l.buyerCity, buyerState: sb.s || l.buyerState, buyerPincode: String(sb.z || l.buyerPincode || '') }));
      let res;
      if (!lines.length) res = { e: 'Not found in OMS Guru data' };
      else if (!/amazon/i.test(lines[0].channel || '')) res = { e: 'Not an Amazon order' };
      else if (lines.some((l) => /cancel/i.test(l.status || ''))) res = { e: 'Cancelled on Amazon — not shipped' };
      else if (lines.some((l) => String(l.awb || '').trim())) res = { e: 'Already has an AWB in OMS Guru' };
      else if (live(idx, id)) res = { a: live(idx, id).a, c: live(idx, id).c || '', old: 1 };
      else if (live(nimbus, id)) res = { e: 'Already shipped in NimbusPost (' + live(nimbus, id).a + ')' };
      else if (live(zippy, id)) res = { e: 'Already shipped in Zippy (' + live(zippy, id).a + ')' };
      else {
        const b = buildOrder(id, lines, num(want[id]), box, pk);
        if (b.error) res = { e: b.error };
        else {
          const realG = b.body.shipment_detail[0].item_weight; let atsSent = false, guess = null;
          // LORRIGO (owner 22 Dec 2026): job.via = proship (default) | lorrigo | cheapest. Same ATS rule: Amazon cheapest -> 450 g.
          let lgPick = null, lgWhy = '';
          if (VIA !== 'proship') {
            try {
              let q = await LG.rates(b.body, realG), g = realG;
              // ATS FIRST (owner 2 Jan 2027, "if ATS is not working it must take my confirmation first"): book ATS whenever Lorrigo offers it
              // (450 g rule), any other courier ONLY for orders the owner OK'd in the console (job.okNonAts {id:1}). Env ATS_ONLY=off = old cheapest pick.
              const atsOnly = process.env.ATS_ONLY !== 'off';
              let ats = q.list.find(LG.isAmz);
              if (ats) { const q2 = await LG.rates(b.body, ATS_GRAMS); const a2 = q2.list.find(LG.isAmz); if (a2) { ats = a2; g = ATS_GRAMS; } }
              if (ats && (atsOnly || ats === q.list[0])) lgPick = { courier: ats, grams: g };
              else if (q.list[0] && (!atsOnly || (job.okNonAts || {})[id])) lgPick = { courier: q.list[0], grams: realG };
              else if (q.list[0]) { lgWhy = ATS_HOLD; }
              else lgWhy = q.why || 'no courier for this pincode';
            } catch (e) { lgWhy = clip(e.message, 160); }
          }
          // ATS rule: ask ProShip's cheapest courier with the real weight; ATS -> send 450 g
          if (VIA !== 'lorrigo') {
            try { guess = await cheapestCourier(b.body); } catch (e) { console.log('  rate check failed, real weight kept:', e.message); }
            if (guess && isAts(guess.name)) {
              b.body.shipment_detail[0].item_weight = ATS_GRAMS; atsSent = true;
              // real freight at the weight we send (owner 14 Nov 2026: profit must use ProShip's actual shipping charge)
              try { const g2 = await cheapestCourier(b.body); if (g2 && isAts(g2.name)) guess = g2; } catch (e) {}
            }
          }
          // cheapest: Lorrigo only when it is cheaper than ProShip's rate for the same parcel (a tie stays with ProShip)
          const useLg = lgPick && (VIA === 'lorrigo' || !guess || !(guess.price > 0) || lgPick.courier.p < guess.price - 0.009);
          if (VIA === 'lorrigo' && !lgPick) res = lgWhy === ATS_HOLD ? { e: ATS_HOLD, hold: 1 } : { e: 'Lorrigo: ' + (lgWhy || 'no courier') };
          else if (useLg) {
            try {
              const k = await LG.book(b.body, lgPick.courier, lgPick.grams);
              if (k.a) {
                res = { a: k.a, c: k.c, g: lgPick.grams, via: 'L' };
                if (lgPick.grams === ATS_GRAMS) res.ats = 1;
                if (k.old) res.note = 'already booked in Lorrigo';
                idx[id] = fresh[id] = { a: k.a, c: k.c, s: 'ok', st: k.st, t: Date.now(), ac: b.acct, g: 'L', lo: k.lo || '' };
                if (k.r > 0) idx[id].r = fresh[id].r = k.r;
                if (k.rq > 0) idx[id].rq = fresh[id].rq = k.rq;
                if (guess && guess.price > 0 && VIA === 'cheapest') res.saved = r2(guess.price - k.r);
              } else res = { e: k.e };
            } catch (e) { res = { e: 'Lorrigo: ' + clip(e.message, 180) }; }
            // cheapest: if Lorrigo could not book it, ProShip still ships it below
            if (res && res.e && VIA === 'cheapest' && guess) { console.log('  ' + id + ' Lorrigo failed (' + res.e + ') -> ProShip'); res = null; }
          }
          if (!res && VIA === 'lorrigo') res = { e: 'Lorrigo: not booked (ProShip booking is off)' };   // never reach ProShip create
          if (!res) try {
            const r = await api('POST', '/api/order/create', b.body);
            const x = (r.json && r.json.result) || {};
            let awb = String(x.awb_number || x.awbNumber || '').trim(), courier = courierOf(x.courier_id || x.courierDetail);
            if (!awb && (apiOk(r) || /already|duplicate|exist/i.test(apiMsg(r)))) { // created but no AWB in the answer (or made by an earlier try): look it up
              try { const f = await findByReference(id); if (f) { awb = String(f.awbNumber); courier = courierOf(f.courierDetail) || courier; } } catch (e) { console.log('  lookup failed:', e.message); }
            }
            if (awb) {
              res = { a: awb, c: courier, g: b.body.shipment_detail[0].item_weight };
              if (atsSent) res.ats = 1;
              // ProShip chose differently from its own cheapest rate: flag it (weight may be wrong for that courier)
              if (courier && atsSent && !isAts(courier)) res.warn = `Sent at ${ATS_GRAMS} g for ATS, but ProShip gave ${courier} — real weight ${realG} g`;
              if (courier && !atsSent && isAts(courier)) res.warn = `ProShip gave ATS but the real weight ${realG} g was sent (not ${ATS_GRAMS} g)`;
              idx[id] = fresh[id] = { a: awb, c: courier, s: 'ok', st: clip(x.orderStatus || 'ORDER_PLACED', 40), t: Date.now(), ac: b.acct };
              // r = ProShip freight incl. GST for the courier it assigned (only when it is the courier we priced)
              if (guess && guess.price > 0 && (!courier || isAts(courier) === isAts(guess.name))) idx[id].r = fresh[id].r = guess.price;
            }
            else res = { e: apiOk(r) ? 'ProShip accepted the order but gave no AWB yet — check ProShip → Unprocessed Shipments' : apiMsg(r) };
          } catch (e) { res = { e: clip(e.message, 200) }; }
          await sleep(150);
        }
      }
      results[id] = res;
      n++;
      if (res.a && !res.old) { made++; if (res.via === 'L') lgN++; if (++unsaved >= 50) saveIdx(); } else if (res.a) skipped++; else failed++;
      console.log(`  ${n}/${ids.length} ${id} -> ${res.a ? res.a + ' (' + (res.c || '?') + ')' + (res.g ? ' ' + res.g + ' g' + (res.ats ? ' [ATS]' : '') : '') + (res.via === 'L' ? ' [Lorrigo]' : '') + (res.old ? ' [already shipped]' : '') : 'NOT SHIPPED: ' + res.e}${res.warn ? '  ⚠ ' + res.warn : ''}`);
      if (n % 25 === 0 && n < ids.length) await note('running', { step: `Creating shipments… ${n} of ${ids.length}`, done: n, results });
    }
    let next = 0;
    const worker = async () => { while (next < ids.length) { const id = ids[next++]; await one(id); } };
    try { await Promise.all(Array.from({ length: Math.min(SHIP_PARALLEL, ids.length) }, worker)); }
    finally { await saving; if (unsaved) await saveIdx(); }
    await note('done', { step: `${made} shipped${lgN ? ' (' + lgN + ' via Lorrigo)' : ''}${skipped ? ' · ' + skipped + ' already shipped before' : ''}${failed ? ' · ' + failed + ' not shipped' : ''}`, done: ids.length, made, failed, results, pickup: admin.firestore.FieldValue.delete() });
    console.log(`SHIP DONE — ${made} shipped (${lgN} via Lorrigo), ${skipped} already shipped, ${failed} not shipped.`);
    const held = Object.keys(results).filter((k) => results[k] && results[k].hold);
    if (held.length) {
      console.log(`ATS HOLD — ${held.length} order(s) not booked: Lorrigo offers no ATS for them. Waiting for the owner's OK in Self-Ship > Failed.`);
      const tok = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID;
      if (tok && chat) try {
        await fetch(`https://api.telegram.org/bot${tok}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: chat, disable_web_page_preview: true, text: `⚠ ATS not available for ${held.length} order(s) - NOT shipped.\n\nOpen Self-Ship > Failed, tick them and press Ship to send them by another courier (Shadowfax / Delhivery), or wait for ATS.` }) });
      } catch (e) { console.log('Telegram failed:', e.message); }
    }
    out('shipped', made);
  } catch (e) {
    await note('failed', { step: clip(e.message, 300) }).catch(() => {});
    throw e;
  }
}

// Status refresh from ProShip's order list (orders UPDATED in the last 6 days). Runs every 30 min (proship.yml schedule). Not from /api/order/track_waybill:
// that call answered 404 on ProShip's sandbox (13 Nov 2026), the order list is proven there.
// read-only (owner 22 Dec 2026, "average shipping incl. weight dispute + RTO"): prints which charge fields ProShip's order list carries
async function modeFeediag() {
  await signin();
  const day = (off) => new Date(Date.now() + 5.5 * 3600e3 + off * 864e5).toISOString().slice(0, 10);
  const seen = {}; let n = 0; const ex = {};
  for (let offset = 0; offset < 3000; offset += 50) {
    const j = await getWithBody('/api/order/external/details', { updated_from: day(-30), updated_to: day(1), offset, limit: 50 });
    const rows = (j && j.data) || []; if (!rows.length) break;
    rows.forEach((o) => { n++; const walk = (x, pre) => { if (!x || typeof x !== 'object') return; Object.keys(x).forEach((k) => { const v = x[k], key = pre + k;
      if (v && typeof v === 'object' && !Array.isArray(v)) return walk(v, key + '.');
      if (/price|charge|freight|rto|weight|discrep|disput|amount|cod|tax|bill|wallet|deduct|excess|appl/i.test(key) && typeof v !== 'object') {
        const s = seen[key] || (seen[key] = { nz: 0, ex: [] }); if (Number(v)) { s.nz++; if (s.ex.length < 4) s.ex.push(String(v).slice(0, 30) + '@' + String(o.orderStatus || o.status || '').slice(0, 20)); } } }); };
      walk(o, ''); const st = String(o.orderStatus || o.status || ''); if (/RTO/i.test(st) && !ex.rto) ex.rto = o.merchantPricing; if (/DELIVERED/.test(st) && !/RTO/.test(st) && !ex.del) ex.del = o.merchantPricing; });
    if (rows.length < 50) break;
  }
  console.log('FEEDIAG orders', n);
  Object.keys(seen).sort().forEach((k) => console.log('FIELD', k, 'nonzero', seen[k].nz, JSON.stringify(seen[k].ex)));
  console.log('MP-RTO', JSON.stringify(ex.rto)); console.log('MP-DEL', JSON.stringify(ex.del));
  const lg = require('./lorrigo-api'); if (lg.has()) { const r = await lg.api('GET', '/orders?page=1&limit=5'); const o = ((r.json || {}).orders || [])[0]; console.log('LORRIGO-ORDER-KEYS', o ? Object.keys(o).join(',') : 'none', o && o.shipment ? JSON.stringify(o.shipment).slice(0, 600) : ''); }
}

// Read-only (owner 26 Dec 2026, "highlight last scan details"): which last-scan fields ProShip's order list and Lorrigo give.
// Prints field NAMES everywhere; values only for scan/status/time fields; any buyer field (name, phone, address, pin...) is never printed.
const PII = /customer|buyer|consignee|recipient|receiver|deliver(y)?_?(name|address|phone|pin)|drop|shipping_?address|billing|name|phone|mobile|email|address|addr|line\d|pincode|zip|landmark|gst/i;
// Read-only check of the END dates used by "RTO by courier" (owner 31 Dec 2026): prints day histograms + courier scan words, no order ids, no buyer data.
async function modeRtodates() {
  const zlib = require('zlib'), R = require('./rto-report'); fb(); const ist = (ms) => new Date(ms + 5.5 * 3600e3).toISOString().slice(0, 10);
  const top = (h, n = 16) => Object.keys(h).sort((a, b) => h[b] - h[a]).slice(0, n).map((k) => `${k}: ${h[k]}`).join(' | ');
  for (const ac of ['praso', 'vishal', 'munda']) { const d = await db.collection('aikm_admin').doc('rtoSrc_' + ac).get(); if (!d.exists) continue; const j = JSON.parse(zlib.gunzipSync(d.get('gz')).toString());
    for (const k of ['B', 'D', 'W']) { const h = {}; j.es.filter((r) => r[2] === k).forEach((r) => { h[r[3] || 'none'] = (h[r[3] || 'none'] || 0) + 1; }); console.log(`ES ${ac} ${k}:`, top(h)); } }
  await signin(); const last = {}, first = {}, lastW = {}, lag = {}, seq = [], dl = {}, dw = {};
  for (let ms = Date.parse('2026-11-14T06:30:00Z'); ms < Date.now() - 6 * 864e5; ms += 2 * 864e5) for (let offset = 0; offset < 3000; offset += 50) {
    const j = await getWithBody('/api/order/external/details', { created_from: ist(ms), created_to: ist(ms), offset, limit: 50 }), rows = (j && j.data) || [];
    rows.forEach((o) => { const k = R.codeOf(o.orderStatus); if (k !== 'B' && k !== 'D') return;
      const ev = (o.order_history || []).map((h) => [Date.parse(h.timestamp || h.creationDate), String(h.orderStatus || h.status || h.orderStatusDescription || '').slice(0, 40), String(h.remark || '').slice(0, 40), Date.parse(h.creationDate || '') || 0]).filter((e) => !isNaN(e[0])).sort((a, b) => a[0] - b[0]);
      if (!ev.length) { last[k + ' none'] = (last[k + ' none'] || 0) + 1; return; } const L = ev[ev.length - 1];
      if (k === 'D') { dl[ist(L[0])] = (dl[ist(L[0])] || 0) + 1; dw[L[1]] = (dw[L[1]] || 0) + 1; return; }
      const f = ev.find((e) => /rto.?_?.*deliver|return.*deliver|deliver.*(origin|seller|return)/i.test(e[1] + ' ' + e[2])) || null;
      last[ist(L[0])] = (last[ist(L[0])] || 0) + 1; lastW[L[1] + ' / ' + L[2]] = (lastW[L[1] + ' / ' + L[2]] || 0) + 1; if (f) { first[ist(f[0])] = (first[ist(f[0])] || 0) + 1; const g = Math.round((L[0] - f[0]) / 864e5); lag[g] = (lag[g] || 0) + 1; } else first.none = (first.none || 0) + 1;
      if (seq.length < 6 && ist(L[0]) === ist(Date.now() - 864e5)) seq.push(ev.slice(-7).map((e) => ist(e[0]).slice(5) + ' ' + e[1] + (e[3] ? ' (added ' + ist(e[3]).slice(5) + ')' : '')).join(' > ')); });
    if (rows.length < 50) break; await sleep(150); }
  console.log('PS RTO last scan day:', top(last, 40)); console.log('PS RTO first rto-delivered scan day:', top(first, 40)); console.log('PS RTO lag days first->last:', top(lag)); console.log('PS RTO last words:', top(lastW)); console.log('PS delivered last day:', top(dl)); console.log('PS delivered last word:', top(dw)); seq.forEach((x) => console.log('PS SEQ', x));
}

async function modeScandiag() {
  await signin();
  const day = (off) => new Date(Date.now() + 5.5 * 3600e3 + off * 864e5).toISOString().slice(0, 10);
  const want = /scan|track|locat|remark|event|last|updat|edd|ndr|reason|status|date|time|activity/i;
  const scan = (list, tag) => { const seen = {};
    const walk = (x, pre, d) => { if (!x || typeof x !== 'object' || d > 5) return; Object.keys(x).forEach((k) => { const v = x[k], key = pre + k;
      if (PII.test(k) && !want.test(k)) return;
      if (Array.isArray(v)) { const s = seen[key + '[]'] || (seen[key + '[]'] = { n: 0, ex: [] }); s.n++; if (v.length && typeof v[0] === 'object') walk(v[v.length - 1], key + '[last].', d + 1); return; }
      if (v && typeof v === 'object') return walk(v, key + '.', d + 1);
      const s = seen[key] || (seen[key] = { n: 0, ex: [] }); if (v !== null && v !== '') { s.n++; if (want.test(k) && !PII.test(k) && s.ex.length < 3) s.ex.push(String(v).slice(0, 50)); } }); };
    list.forEach((o) => walk(o, '', 0));
    Object.keys(seen).sort().forEach((k) => console.log(tag, k, seen[k].n, seen[k].ex.length ? JSON.stringify(seen[k].ex) : '')); };
  const j = await getWithBody('/api/order/external/details', { updated_from: day(-5), updated_to: day(1), offset: 0, limit: 50 });
  const rows = (j && j.data) || []; console.log('SCANDIAG proship rows', rows.length); scan(rows, 'PSFIELD');
  const lg = require('./lorrigo-api'); if (!lg.has()) return;
  const r = await lg.api('GET', '/orders?page=1&limit=20&date_field=updated_at&sort=updated_at&sort_order=desc');
  const lo = (r.json || {}).orders || []; console.log('SCANDIAG lorrigo orders', lo.length); scan(lo, 'LGFIELD');
  const o = lo.find((x) => x.awb);
  if (o) for (const path of ['/shipments/' + o.awb + '/track', '/shipments/track/' + o.awb, '/tracking/' + o.awb, '/shipments/' + o.awb, '/orders/' + o.id]) {
    const t = await lg.api('GET', path); console.log('LGPATH', path, t.status); if (t.status === 200 && t.json) scan([t.json], 'LGTRK' + path.split('/')[1]); }
}

// One-off (owner 22 Dec 2026): RTO charge (rc) for ProShip shipments already RTO-delivered before rc was saved. Read 30 days of ProShip's list once.
async function modeRcfill() {
  fb(); await signin();
  const idx = await readIndex(), byAwb = {};
  Object.keys(idx).forEach((k) => { const v = idx[k]; if (v && v.a && v.g !== 'L' && !(v.rc > 0)) byAwb[String(v.a)] = k; });
  const day = (off) => new Date(Date.now() + 5.5 * 3600e3 + off * 864e5).toISOString().slice(0, 10);
  const add = {};
  for (let offset = 0; offset < 40000; offset += 50) {
    const j = await getWithBody('/api/order/external/details', { updated_from: day(-30), updated_to: day(1), offset, limit: 50 });
    const rows = (j && j.data) || []; if (!rows.length) break;
    rows.forEach((o) => { const k = byAwb[String(o.awbNumber || '')]; const rc = r2(num((o.merchantPricing || {}).rtoCharge || 0)); if (k && rc > 0) add[k] = rc; });
    if (rows.length < 50) break; await sleep(150);
  }
  if (Object.keys(add).length) await mergeIndex((cur) => { Object.keys(add).forEach((k) => { if (cur[k] && !(cur[k].rc > 0)) cur[k].rc = add[k]; }); });
  console.log('RCFILL — RTO charge saved on', Object.keys(add).length, 'shipments');
}

async function modeSync() {
  fb();
  const idx = await readIndex();
  // Lorrigo AWBs (g:'L', owner 22 Dec 2026) are refreshed from Lorrigo's own order list - never looked for in ProShip's list
  await readScan();
  // once a day, when open parcels have no last scan yet (stuck longer than the normal 6-day window), read 30 days instead of 6
  const noScan = Object.keys(idx).filter((k) => idx[k] && idx[k].a && !DONE[idx[k].s] && !SCAN[String(idx[k].a)]).length;
  const wide = noScan > 0 && Date.now() - SCAN_WIDE_AT > 20 * 3600e3, WIN = wide ? 30 : 6;
  if (wide) console.log(`LAST SCAN: ${noScan} open shipments without a scan yet - reading ${WIN} days this run`);
  try { await syncLorrigo(idx, WIN); } catch (e) { console.log('LORRIGO SYNC failed (ProShip sync goes on):', e.message); }
  const open = Object.keys(idx).filter((k) => idx[k] && idx[k].a && !DONE[idx[k].s] && idx[k].g !== 'L');
  if (!open.length) { console.log('SYNC — no live ProShip shipments (nothing to check, 0 ProShip calls).'); try { await writeRtoToday(idx); } catch (e) { console.log('RTO TODAY save failed:', e.message); } try { await writeScan(idx, wide); } catch (e) { console.log('LAST SCAN save failed:', e.message); } return; }
  await signin();
  const byAwb = {}; open.forEach((k) => { byAwb[String(idx[k].a)] = k; });
  const day = (off) => new Date(Date.now() + 5.5 * 3600e3 + off * 864e5).toISOString().slice(0, 10);
  let changed = 0, seen = 0; const upd = {};
  // ~1,500 shipments a day: up to 20,000 rows (400 pages). Stops early once every open AWB has been seen.
  for (let offset = 0; offset < 20000; offset += 50) {
    const j = await getWithBody('/api/order/external/details', { updated_from: day(-WIN), updated_to: day(1), offset, limit: 50 });
    const rows = (j && j.data) || [];
    if (!rows.length && offset === 0 && j && j.message) throw new Error('ProShip order list: ' + clip(j.message, 200));
    if (offset === 0 && rows[0] && process.env.PS_DEBUG_KEYS) { // one-off: which fields hold the freight charge
      const flat = (o, p = '', out = {}) => { Object.keys(o || {}).forEach((k) => { const v = o[k]; if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, p + k + '.', out); else if (/charge|price|amount|freight|cost|rate|weight/i.test(k)) out[p + k] = v; }); return out; };
      console.log('ROWKEYS', JSON.stringify(Object.keys(rows[0]))); console.log('ROWMONEY', JSON.stringify(flat(rows[0])).slice(0, 3000));
    }
    rows.forEach((o) => {
      const k = byAwb[String(o.awbNumber || '')]; if (!k) return; seen++;
      const ls = psLastScan(o); if (ls) noteScan(String(o.awbNumber), ls[0], ls[1], ls[2]);
      { const rk = require('./rto-report').codeOf(o.orderStatus); if (rk === 'W' || rk === 'B') { const g = rtoLeg(o), t = (rk === 'B' && rtoBack(o)) || ls; if (t) RLIVE[String(o.awbNumber)] = [clip(courierOf(o.courierDetail) || '', 30), 'P', 0, rk, t[0], g.of, g.hb, clip(o.orderStatus || '', 40)]; } }
      const st = clip(o.orderStatus || '', 40), s = bucket(NaN, st), c = courierOf(o.courierDetail);
      // real freight ProShip charged (merchantPricing.price = freight incl. GST), kept as r for the console's profit + average
      const mp = o.merchantPricing || {}, fr = r2(num(mp.price || mp.freightTotalWithTax || 0));
      // rc = RTO charge ProShip adds when a parcel comes back (merchantPricing.rtoCharge, incl. GST) - owner 22 Dec 2026, all-in average shipping cost
      const rc = r2(num(mp.rtoCharge || 0)), rcCh = rc > 0 && idx[k].rc !== rc;
      const stCh = st && (idx[k].s !== s || idx[k].st !== st), frCh = fr > 0 && idx[k].r !== fr;
      if (stCh || frCh || rcCh) { upd[k] = { a: String(idx[k].a), s: stCh ? s : idx[k].s, st: stCh ? st : idx[k].st, c, r: fr > 0 ? fr : undefined, rc: rc > 0 ? rc : undefined }; changed++; }
    });
    if (rows.length < 50 || seen >= open.length) break;
    await sleep(200);
  }
  if (changed) await mergeIndex((cur) => {
    Object.keys(upd).forEach((k) => { const v = cur[k], u = upd[k]; if (!v || String(v.a) !== u.a) return; // AWB replaced meanwhile: leave it
      if (v.s === 'cancelled' && u.s !== 'cancelled') return;                                              // our own cancel wins
      if (v.st !== u.st || v.s !== u.s) v.u = Date.now(); v.s = u.s; v.st = u.st; if (u.c && !v.c) v.c = u.c; if (u.r > 0) v.r = u.r; if (u.rc > 0) v.rc = u.rc; });
  });
  console.log(`SYNC DONE — ${open.length} live AWBs, ${seen} found in ProShip's list, ${changed} changed.`);
  try { await writeRtoToday(idx); } catch (e) { console.log('RTO TODAY save failed:', e.message); }
  Object.keys(upd).forEach((k) => { idx[k].s = upd[k].s; });
  try { await writeScan(idx, wide); } catch (e) { console.log('LAST SCAN save failed:', e.message); }
  const stc = {}; Object.keys(idx).forEach((k) => { const v = idx[k], st = (upd[k] && upd[k].st) || v.st || '?'; const key = (v.s === 'cancelled' ? 'CANCELLED/' : '') + st; stc[key] = (stc[key] || 0) + 1; }); console.log('STATUS COUNTS', JSON.stringify(stc));
  const fa = {}; Object.keys(idx).forEach((k) => { const v = idx[k], r = (upd[k] && upd[k].r) || v.r; if (r > 0) (fa[v.ac || '?'] = fa[v.ac || '?'] || []).push(r); });
  Object.keys(fa).forEach((a) => console.log(`AVG FREIGHT ${a}: Rs ${r2(fa[a].reduce((x, y) => x + y, 0) / fa[a].length)} over ${fa[a].length} shipments (min ${Math.min(...fa[a])}, max ${Math.max(...fa[a])})`));
}

// Lorrigo status refresh: its order list, orders UPDATED in the last 6 days (100 per call), matched by AWB. 0 extra Firebase reads.
async function syncLorrigo(idx, win) {
  const open = Object.keys(idx).filter((k) => idx[k] && idx[k].a && idx[k].g === 'L' && !DONE[idx[k].s]);
  if (!open.length) { console.log('LORRIGO SYNC — no live Lorrigo shipments.'); return; }
  if (!LG.has()) { console.log('LORRIGO SYNC — ' + open.length + ' live Lorrigo AWBs but no LORRIGO_API_KEY: skipped'); return; }
  const live = await LG.updatedSince(win || 6, win > 6 ? 400 : 150);
  Object.keys(live).forEach((a) => { const e = live[a].ev; if (e) noteScan(a, e[0], e[1], e[2]); const x = live[a], rk = require('./rto-report').codeOf(x.status); if ((rk === 'W' || rk === 'B') && e) RLIVE[a] = [clip(x.courier || '', 30), 'L', 0, rk, e[0], x.ofd || 0, HUB.test(x.evLoc) ? 1 : 0, clip(x.status || '', 40)]; });
  const upd = {}; let seen = 0;
  open.forEach((k) => { const o = live[String(idx[k].a)]; if (!o) return; seen++;
    const st = clip(LG.stWord(o.status), 40), s = LG.bucket(o.status);
    if (st !== idx[k].st || s !== idx[k].s) upd[k] = { a: String(idx[k].a), s, st, c: clip(o.courier || '', 40) }; });
  if (Object.keys(upd).length) await mergeIndex((cur) => {
    Object.keys(upd).forEach((k) => { const v = cur[k], u = upd[k]; if (!v || String(v.a) !== u.a) return;
      if (v.s === 'cancelled' && u.s !== 'cancelled') return;
      v.u = Date.now(); v.s = u.s; v.st = u.st; if (u.c && !v.c) v.c = u.c;
      if ((u.s === 'rto' || u.s === 'rto_delivered') && !(v.rc > 0)) v.rc = v.rq > 0 ? v.rq : (v.r > 0 ? v.r : 0); });
  });
  Object.keys(upd).forEach((k) => { idx[k].s = upd[k].s; idx[k].st = upd[k].st; });
  console.log(`LORRIGO SYNC — ${open.length} live Lorrigo AWBs, ${seen} in Lorrigo's list (updated last ${win || 6} days), ${Object.keys(upd).length} changed.`);
}

// One-off (owner 6 Dec 2026): put back shipments booked 15-60 days ago that are still NOT delivered (the index used to drop
// everything after 15 days). Reads ProShip's order list day by day (created date), adds only open AWBs the index does not have.
// Firebase: 1 read + 1 write. ProShip: ~1 call per 50 shipments booked in that window.
async function modeBackfill() {
  fb(); await signin();
  const idx = await readIndex(), haveAwb = {}; Object.keys(idx).forEach((k) => { haveAwb[String(idx[k].a)] = 1; });
  const ist = (ms) => new Date(ms + 5.5 * 3600e3).toISOString().slice(0, 10);
  const add = {}; let rowsN = 0, dateKey = '';
  const rowTime = (o, fallback) => {
    if (!dateKey) dateKey = Object.keys(o).find((k) => /creat|booked|order_?date|orderdate/i.test(k) && typeof o[k] !== 'object' && !isNaN(Date.parse(o[k]))) || '-';
    const t = dateKey !== '-' ? Date.parse(o[dateKey]) : NaN; return isNaN(t) ? fallback : t;
  };
  for (let back = KEEP_OPEN_DAYS; back >= KEEP_DAYS - 1; back--) {
    const dayMs = Date.now() - back * 864e5, d = ist(dayMs), noon = Date.parse(d + 'T06:30:00Z');
    let dayN = 0;
    for (let offset = 0; offset < 5000; offset += 50) {
      const j = await getWithBody('/api/order/external/details', { created_from: d, created_to: d, offset, limit: 50 });
      const rows = (j && j.data) || []; rowsN += rows.length; dayN += rows.length;
      rows.forEach((o) => {
        const awb = String(o.awbNumber || ''), ref = String(o.reference || o.referenceNumber || '').replace(/^[`#]+/, '').trim();
        if (!awb || !ref || haveAwb[awb]) return;
        const st = clip(o.orderStatus || '', 40), b = bucket(NaN, st); if (DONE[b] && b !== 'lost') return;
        const fr = r2(num((o.merchantPricing || {}).price || 0));
        add[ref] = { a: awb, c: courierOf(o.courierDetail), s: b, st, t: rowTime(o, noon), bf: 1 }; if (fr > 0) add[ref].r = fr; haveAwb[awb] = 1;
      });
      if (rows.length < 50) break; await sleep(200);
    }
    console.log(`  ${d}: ${dayN} shipments in ProShip`);
  }
  console.log(`BACKFILL — ${rowsN} ProShip rows read (date field: ${dateKey || '-'}), ${Object.keys(add).length} open shipments to add back.`);
  const ages = {}; Object.keys(add).forEach((k) => { const a = Math.floor((Date.now() - add[k].t) / 864e5), b = a >= 30 ? '30+' : a >= 21 ? '21-29' : '15-20'; ages[b + ' ' + (add[k].c || '?') + ' ' + add[k].st] = (ages[b + ' ' + (add[k].c || '?') + ' ' + add[k].st] || 0) + 1; });
  Object.keys(ages).sort().forEach((k) => console.log('  ' + k + ': ' + ages[k]));
  if (Object.keys(add).length) await mergeIndex((cur) => { Object.keys(add).forEach((k) => { if (!cur[k] || !cur[k].a) cur[k] = add[k]; }); });
}

// RTO BY COURIER (owner 31 Dec 2026): once / twice a day, own workflow rto-report.yml. Reads the last 90 days from ProShip's order list (by booking day) and
// Lorrigo's order list + Easy Ship orders saved by spapi-sync.js (main aikm_admin/rtoSrc_<acct>) -> ONE gzip doc main aikm_admin/rtoReport.
// "Accepted back" = OMS return log / OMS return status / RTO Check / Bulk Refund scan. DRY=on prints counts only, saves nothing. No buyer data.
// day an RTO really came back = FIRST "RTO Delivered" scan (couriers add "RETURN Accepted" up to 16 days later)
function rtoBack(o) { let t0 = 0; (o.order_history || []).forEach((h) => { const t = Date.parse(h && (h.timestamp || h.creationDate)); if (!isNaN(t) && /^rto.?delivered/i.test(String(h.orderStatus || h.status || h.orderStatusDescription || '')) && (!t0 || t < t0)) t0 = t; }); return t0 ? [t0] : null; }
// newest scan that HAS a place (the final RTO Delivered scan often has none)
function scanPlace(o) { let b = null; (o.order_history || []).forEach((h) => { const t = Date.parse(h && (h.timestamp || h.creationDate)), l = String((h && h.currentLocation) || '').trim(); if (l && !isNaN(t) && (!b || t >= b[0])) b = [t, l]; }); return b ? b[1] : ''; }
async function modeRtoreport() {
  const zlib = require('zlib'), R = require('./rto-report'), DAYS = 90;
  fb();
  const hm = (ms) => new Date(ms + 5.5 * 3600e3).toISOString().slice(11, 16), A = db.collection('aikm_admin'), ist = (ms) => new Date(ms + 5.5 * 3600e3).toISOString().slice(0, 10), today = ist(Date.now()), first = ist(Date.now() - DAYS * 864e5);
  const ACCTS = ['praso', 'sastastore', 'vishal', 'munda', 'aikm'];
  const js = (d, f) => { try { return d.exists ? JSON.parse(d.get(f) || '{}') : {}; } catch (e) { return {}; } };
  const [log, st, rec, idxD, ...src] = await Promise.all(['omsReturnLog', 'omsReturnStatus', 'rtoReceived', 'proshipIndex'].concat(ACCTS.map((a) => 'rtoSrc_' + a)).map((k) => A.doc(k).get()));
  const rlog = js(log, 's'), rst = js(st, 's'), rrec = (rec.exists && rec.get('m')) || {}, idx = js(idxD, 'data');
  let scans = {}; try { if (omsDb) { const d = await omsDb.collection('aikm_admin').doc('returnScans').get(); scans = (d.exists && d.get('s')) || {}; } } catch (e) { console.log('return scans not read:', e.message); }
  const OK = /(return|rto)\w*[\s_-]*(received|recieved|complete|completed|delivered|accepted|done)|^returned$|returned to (seller|warehouse|origin)/i;   // same rule as pay-recon.js
  const scanned = {}; Object.keys(scans).forEach((k) => { const x = scans[k] || {}; if (x.o) scanned[x.o] = 1; if (!/^AWB:/.test(k)) scanned[k] = 1; });
  const got = (o) => { const r = rrec[o] || {}; return !!(rlog[o] || scanned[o] || r.r || (r.oms && r.oms.s === 'done') || (rst[o] && OK.test(rst[o][0]))); };
  // which account an order belongs to + Easy Ship parcels
  let omsAwb = {}; try { const d = await A.doc('omsAwb').get(); if (d.exists && d.get('gz')) omsAwb = JSON.parse(zlib.gunzipSync(d.get('gz')).toString()); } catch (e) { console.log('OMS tracking IDs not read:', e.message); }   // Easy Ship AWBs (sync.js saveOmsAwb)
  const accOf = {}, amt = {}, parcels = [], miss = [];
  src.forEach((d, i) => { if (!d.exists || !d.get('gz')) { miss.push(ACCTS[i]); return; }
    const j = JSON.parse(zlib.gunzipSync(d.get('gz')).toString()); (j.ss || []).forEach((o, n) => { accOf[o] = ACCTS[i]; amt[o] = (j.sa || [])[n] || 0; });
    (j.es || []).forEach((r, n) => { accOf[r[0]] = ACCTS[i]; amt[r[0]] = (j.ea || [])[n] || 0; if (r[1] >= first) parcels.push({ o: r[0], a: (omsAwb[r[0]] || [''])[0], c: 'Easy Ship', ac: ACCTS[i], v: 'E', d: r[1], k: r[2], e: r[3] || '', tm: r[4] || '', st: r[5] || '', rc: 0 }); }); });
  if (miss.length) console.log('No Amazon order list yet for:', miss.join(', '));
  const byName = (n) => (/sasta/i.test(n) ? 'sastastore' : /praso/i.test(n) ? 'praso' : /vishal/i.test(n) ? 'vishal' : /munda/i.test(n) ? 'munda' : /aikm/i.test(n) ? 'aikm' : '');
  const acct = (o) => accOf[o] || byName(String((idx[o] || {}).ac || '')) || '?';
  // ProShip: 1 call per 50 parcels, day by day (first shipment 13 Nov 2026)
  await signin(); let psN = 0, rawT = ''; const have = {};
  for (let ms = Math.max(Date.parse('2026-11-12T06:30:00Z'), Date.now() - DAYS * 864e5); ist(ms) <= today; ms += 864e5) {
    const d = ist(ms);
    for (let offset = 0; offset < 6000; offset += 50) {
      const j = await getWithBody('/api/order/external/details', { created_from: d, created_to: d, offset, limit: 50 }), rows = (j && j.data) || [];
      if (!Array.isArray((j || {}).data) && j && j.message) throw new Error('ProShip order list: ' + clip(j.message, 160));
      rows.forEach((o) => { const awb = String(o.awbNumber || ''), ref = nid(o.reference || o.referenceNumber); if (!awb || !ref || have[awb]) return; if (!rawT && (o.order_history || []).length) rawT = o.order_history[0].timestamp; have[awb] = 1; psN++;
        const k = (idx[ref] && String(idx[ref].a) === awb && idx[ref].s === 'cancelled') ? 'P' : R.codeOf(o.orderStatus), ls = k === 'W' || k === 'B' || k === 'D' ? (k === 'B' && rtoBack(o)) || psLastScan(o) : null;
        parcels.push({ o: ref, a: awb, c: courierOf(o.courierDetail), ac: acct(ref), v: 'P', d, k, e: ls ? ist(ls[0]) : '', tm: ls ? hm(ls[0]) : '', lo: ls ? clip(scanPlace(o), 48) : '', st: clip(o.orderStatus || '', 40), ...(k === 'W' ? rtoLeg(o) : {}), rc: num((o.merchantPricing || {}).rtoCharge || 0) }); });
      if (rows.length < 50) break; await sleep(150);
    }
  }
  // Lorrigo
  let lgN = 0;
  if (LG.has()) { const live = await LG.updatedSince(DAYS, 400);
    Object.keys(live).forEach((awb) => { const x = live[awb], ref = nid(x.orderNumber), v = idx[ref] && String(idx[ref].a) === awb ? idx[ref] : null; if (have[awb]) return; have[awb] = 1; lgN++;
      const t = x.ca || (v && v.t) || x.ev0 || 0, k = R.codeOf(x.status);
      parcels.push({ o: ref, a: awb, c: x.courier, ac: acct(ref), v: 'L', d: t ? ist(t) : '', k, st: clip(x.status || '', 40), of: x.ofd || 0, hb: HUB.test(x.evLoc) ? 1 : 0, ...((k === 'W' || k === 'B' || k === 'D') && x.ev ? { e: ist(x.ev[0]), tm: hm(x.ev[0]), lo: clip(x.evLoc || x.ev[1] || '', 48) } : { e: '' }), rc: x.rc || (v && (v.rc || v.rq)) || 0 }); }); }
  parcels.forEach((p) => { p.am = amt[p.o] || 0; });
  const out1 = R.build(parcels.filter((p) => !p.d || p.d >= first), got, ist(Date.now() - 7 * 864e5));
  const noDay = parcels.filter((p) => !p.d && p.k !== 'P').length, noAcc = parcels.filter((p) => p.ac === '?' && p.k !== 'P').length;
  console.log(`RTO REPORT - ProShip ${psN}, Lorrigo ${lgN}, Easy Ship ${parcels.filter((p) => p.v === 'E').length} parcels read; no booking day ${noDay}, account not known ${noAcc}`);
  const T = {}; out1.agg.forEach((g) => { const n = out1.cour[g[2]] + ' / ' + R.VIA[g[3]], t = T[n] || (T[n] = [0, 0, 0, 0, 0]); for (let i = 0; i < 5; i++) t[i] += g[4 + i]; });
  Object.keys(T).sort().forEach((n) => console.log(`  ${n}: picked up ${T[n][0]} · delivered ${T[n][1]} · RTO on the way ${T[n][2]} · RTO delivered ${T[n][3]} · lost ${T[n][4]}`));
  { const e = out1.rows.filter((r) => r[4] === 'E'), f = ist(Date.now() - 45 * 864e5), y = e.filter((r) => r[5] >= f); console.log(`  Easy Ship RTO rows ${e.length}: with a tracking ID ${e.filter((r) => r[1]).length}; ordered in the last 45 days ${y.length}: with a tracking ID ${y.filter((r) => r[1]).length}; delivered list ${out1.del.filter((r) => r[4] === 'E').length}: ${out1.del.filter((r) => r[4] === 'E' && r[1]).length}`); }
  ['P', 'L', 'E'].forEach((v) => { const l = out1.rows.concat(out1.del).filter((r) => r[4] === v && r[7]); if (l.length) console.log(`  ${R.VIA[v]} listed parcels with an end day ${l.length}: with a time ${l.filter((r) => r[10]).length}, with a place ${l.filter((r) => r[11]).length}`); });
  { const h = {}; out1.rows.concat(out1.del).forEach((r) => { if (r[10]) { const k = R.VIA[r[4]], x = h[k] || (h[k] = Array(24).fill(0)); x[+r[10].slice(0, 2)]++; } }); Object.keys(h).forEach((k) => console.log(`  Hour of day (IST) ${k}: ${h[k].join(' ')}`)); if (rawT) console.log('  ProShip time looks like: ' + String(rawT).replace(/\d/g, '9')); }
  { const w = {}, nv = {}; out1.rows.forEach((r) => { const k = R.VIA[r[4]] + ' ' + (r[13] || '-'); w[k] = (w[k] || 0) + 1; const a = out1.acc[r[3]], x = nv[a] || (nv[a] = [0, 0]); x[0]++; if (r[12] > 0) x[1]++; }); console.log('  Courier status words: ' + JSON.stringify(w)); console.log('  RTO parcels with an order value: ' + Object.keys(nv).map((a) => a + ' ' + nv[a][1] + ' of ' + nv[a][0]).join(', ')); }
  const back = out1.rows.filter((r) => r[6] === 'B'); console.log(`  RTO delivered ${back.length}: accepted in our warehouse ${back.filter((r) => r[9]).length}, with a return date ${back.filter((r) => r[7]).length}, with a charge ${back.filter((r) => r[8] > 0).length}`);
  const esOld = parcels.filter((p) => p.v === 'E' && p.k === 'O' && p.d < ist(Date.now() - 15 * 864e5)).length; console.log(`  Easy Ship orders older than 15 days still "moving": ${esOld}`);
  ACCTS.forEach((ac) => { const l = parcels.filter((p) => p.v === 'E' && p.ac === ac), o = l.filter((p) => p.d < ist(Date.now() - 7 * 864e5)); if (l.length) console.log(`  Easy Ship ${ac}: ${l.length} orders, older than 7 days ${o.length}, status not read yet ${o.filter((p) => p.k === 'U').length}, label cancelled / not picked ${o.filter((p) => p.k === 'P').length}`); });
  const yd = ist(Date.now() - 864e5), yv = {}; out1.days.filter((g) => g[0] === yd).forEach((g) => { const n = out1.cour[g[2]] + ' / ' + R.VIA[g[3]], t = yv[n] || (yv[n] = [0, 0]); t[0] += g[4]; t[1] += g[5]; });
  console.log(`  Yesterday ${yd}: ` + (Object.keys(yv).map((n) => `${n} delivered ${yv[n][0]}, RTO delivered ${yv[n][1]}`).join(' · ') || 'nothing') + ` | delivered without a date ${parcels.filter((p) => p.k === 'D' && !p.e).length}`);
  { const l = out1.rows.filter((r) => r[6] === 'B' && r[7] === yd); console.log(`  Yesterday RTO delivered ${l.length}: accepted in our warehouse ${l.filter((r) => r[9]).length}`); }
  if (String(process.env.DRY || '') === 'on') { console.log('DRY - nothing saved.'); return; }
  const gz = zlib.gzipSync(JSON.stringify(out1), { level: 9 }); if (gz.length > 950000) throw new Error('report too big: ' + gz.length);
  await A.doc('rtoReport').set({ gz, at: Date.now(), from: first, n: out1.rows.length, miss });
  console.log(`Saved (${Math.round(gz.length / 1024)} KB).`);
}

// read-only: what do couriers say in the last hours before an RTO comes back? (owner 1 Jan 2027, "how many shipments will be RTO delivered today"). Counts only: status words + courier hub names seen 10+ times.
// Read-only (owner 1 Jan 2027, "return OTP that we need to share with the delivery boy"): does ProShip / Lorrigo give a return OTP? Prints FIELD NAMES, counts and shapes only - never a value (public log).
async function modeOtpdiag() {
  await signin();
  const hit = {}, words = {}, day = (off) => new Date(Date.now() + 5.5 * 3600e3 + off * 864e5).toISOString().slice(0, 10);
  const shape = (v) => String(v).slice(0, 14).replace(/[0-9]/g, '9').replace(/[A-Za-z]/g, 'a');
  const walk = (x, pre, tag, d) => { if (!x || typeof x !== 'object' || d > 7) return; Object.keys(x).forEach((k) => { const v = x[k], key = tag + ' ' + pre + (Array.isArray(x) ? '[]' : k);
    if (v && typeof v === 'object') { walk(v, pre + (Array.isArray(x) ? '[]' : k) + '.', tag, d + 1); }
    if (/otp|passcode|verif|secure|pin_?code$|deliver.*code/i.test(k) && !/pincode|pin_code|zip/i.test(k)) { const h = hit[key] || (hit[key] = { n: 0, set: 0, sh: {} }); h.n++; if (v !== null && v !== '' && v !== undefined) { h.set++; if (typeof v !== 'object') h.sh[shape(v)] = 1; } }
    if (typeof v === 'string' && /\botp\b|one.?time.?pass|verification code/i.test(v)) { const w = words[key] || (words[key] = { n: 0, dig: 0 }); w.n++; if (/\b\d{4,6}\b/.test(v)) w.dig++; } }); };
  let n = 0, rto = 0;
  for (let offset = 0; offset < 4000; offset += 50) { const j = await getWithBody('/api/order/external/details', { updated_from: day(-6), updated_to: day(1), offset, limit: 50 }); const r = (j && j.data) || []; if (!r.length) break;
    r.forEach((o) => { n++; if (/rto|return/i.test(String(o.orderStatus || ''))) rto++; walk(o, '', 'PROSHIP', 0); }); if (r.length < 50) break; }
  console.log('OTPDIAG proship rows', n, 'return rows', rto);
  const lg = require('./lorrigo-api');
  if (lg.has()) { let m = 0; for (let p = 1; p <= 15; p++) { const r = await lg.api('GET', '/orders?page=' + p + '&limit=100&date_field=updated_at&sort=updated_at&sort_order=desc'); const lo = (r.json || {}).orders || []; if (!lo.length) break; m += lo.length; lo.forEach((o) => walk(o, '', 'LORRIGO', 0)); } console.log('OTPDIAG lorrigo rows', m); }
  Object.keys(hit).sort().forEach((k) => console.log('OTPFIELD', k, 'rows', hit[k].n, 'filled', hit[k].set, 'shape', Object.keys(hit[k].sh).slice(0, 4).join(' ')));
  Object.keys(words).sort().forEach((k) => console.log('OTPWORD', k, words[k].n, 'with 4-6 digits', words[k].dig));
  if (!Object.keys(hit).length && !Object.keys(words).length) console.log('OTPDIAG nothing found');
}
async function modeRtosoon() {
  const R = require('./rto-report'), ist = (ms) => new Date(ms + 5.5 * 3600e3).toISOString().slice(0, 10), today = ist(Date.now()), have = {}, all = []; await signin(); const keys = {}, JS = (x) => JSON.stringify(x).replace(/[{}]/g, '');
  for (let ms = Date.parse('2026-11-12T06:30:00Z'); ist(ms) <= today; ms += 864e5) for (let offset = 0; offset < 6000; offset += 50) {
    const d = ist(ms), j = await getWithBody('/api/order/external/details', { created_from: d, created_to: d, offset, limit: 50 }), rows = (j && j.data) || [];
    rows.forEach((o) => { const a = String(o.awbNumber || ''), k = R.codeOf(o.orderStatus); if (!a || have[a] || (k !== 'W' && k !== 'B')) return; have[a] = 1; all.push([k, o]); Object.keys(o).forEach((x) => { if (/edd|expect|estimat|promise|eta|attempt/i.test(x)) { const t = keys[x] || (keys[x] = [0, 0]); t[0]++; if (o[x]) t[1]++; } }); });
    if (rows.length < 50) break; await sleep(150);
  }
  console.log('RTO parcels ' + all.length + ', date-like fields [present, filled]: ' + JS(keys));
  const evs = (o) => (o.order_history || []).map((h) => ({ t: Date.parse(h && (h.timestamp || h.creationDate)), s: String((h && (h.orderStatus || h.status || h.orderStatusDescription)) || '').toUpperCase().replace(/[\s-]+/g, '_'), l: String((h && h.currentLocation) || '').trim().toUpperCase(), r: String((h && (h.remark || h.orderStatusDescription)) || '') })).filter((e) => !isNaN(e.t)).sort((a, b) => a.t - b.t);
  ['ATS', 'OTHER'].forEach((g) => {
    const L = all.filter((x) => (/ats|amazon/i.test(courierOf(x[1].courierDetail)) ? 'ATS' : 'OTHER') === g), words = {}, lead = {}, prev = {}, hub = {}, wst = {}, whub = {}, span = []; let ofd = 0, ofdSame = 0, B = 0, ofdNo = 0;
    L.forEach(([k, o]) => { const E = evs(o), i0 = E.findIndex((e) => /^RTO/.test(e.s)); if (i0 < 0) return; const leg = E.slice(i0), bi = leg.findIndex((e) => /^RTO_?DELIVERED/.test(e.s)); const pre = bi >= 0 ? leg.slice(0, bi) : leg; new Set(pre.map((e) => e.s)).forEach((w) => { words[w] = (words[w] || 0) + 1; });
      const o1 = pre.find((e) => /OFD|OUT_FOR_DEL/.test(e.s) || /out for (rto|return|del)/i.test(e.r));
      if (k === 'B' && bi >= 0) { B++; const t = leg[bi].t; span.push((t - leg[0].t) / 864e5); if (o1) { ofd++; if (ist(o1.t) === ist(t)) ofdSame++; } const last = pre[pre.length - 1]; if (last) { const h = (t - last.t) / 36e5, b = h < 12 ? '<12h' : h < 24 ? '12-24h' : h < 48 ? '1-2d' : h < 96 ? '2-4d' : '4d+'; lead[b] = (lead[b] || 0) + 1; prev[last.s] = (prev[last.s] || 0) + 1; } const p = pre.filter((e) => e.l).pop(); if (p) { const x = hub[p.l] || (hub[p.l] = [0, 0, 0]); x[0]++; const h = (t - pre.find((e) => e.l === p.l).t) / 36e5; if (h < 24) x[1]++; if (h < 48) x[2]++; } }
      else if (k === 'W') { if (o1) ofdNo++; const last = leg[leg.length - 1]; const age = (Date.now() - last.t) / 864e5; const q = last.s + (age < 1 ? ' <1d' : age < 3 ? ' 1-3d' : ' 3d+'); wst[q] = (wst[q] || 0) + 1; const p = leg.filter((e) => e.l).pop(); if (p) whub[p.l] = (whub[p.l] || 0) + 1; } });
    span.sort((a, b) => a - b); const qn = (f) => span.length ? span[Math.floor(f * (span.length - 1))].toFixed(1) : '-';
    console.log(`${g}: came back ${B}; had an "out for delivery" scan first ${ofd}, same day ${ofdSame}; still on the way with that scan ${ofdNo}; days RTO start -> back 10% ${qn(.1)} 50% ${qn(.5)} 90% ${qn(.9)}`);
    console.log('  words on the way back ' + JS(words)); console.log('  last word before back ' + JS(prev)); console.log('  last scan before back ' + JS(lead));
    console.log('  last hub before back [parcels, back within 24h of reaching it, within 48h] ' + JSON.stringify(Object.keys(hub).filter((k) => hub[k][0] >= 10).sort((a, b) => hub[b][0] - hub[a][0]).slice(0, 12).map((k) => [k.slice(0, 30), ...hub[k]])));
    console.log('  now on the way: ' + JS(wst)); console.log('  at those hubs now ' + JSON.stringify(Object.keys(whub).filter((k) => hub[k] && hub[k][0] >= 10).map((k) => [k.slice(0, 30), whub[k]])));
  });
  if (LG.has()) { const live = await LG.updatedSince(90, 400), w = {}; Object.values(live).forEach((x) => { const k = R.codeOf(x.status); if (k === 'W' || k === 'B') { const age = x.ev ? (Date.now() - x.ev[0]) / 864e5 : 99, q = x.status + (age < 1 ? ' <1d' : age < 3 ? ' 1-3d' : ' 3d+'); w[q] = (w[q] || 0) + 1; } }); console.log('LORRIGO ' + JS(w)); }
}

// read-only health check of the ONE index doc the console reads (1 read): age, size, counts by status and by booking day (IST)
async function modeStat() {
  fb();
  const d = await idxRef().get(); const raw = (d.exists && d.get('data')) || '{}'; const idx = JSON.parse(raw);
  const up = d.exists && d.get('updatedAt') && d.get('updatedAt').toDate ? d.get('updatedAt').toDate() : null;
  console.log(`INDEX updatedAt ${up ? up.toISOString() : '-'} (${up ? Math.round((Date.now() - up) / 60000) + ' min ago' : '?'}), ${Object.keys(idx).length} AWBs, ${raw.length} bytes of 1,048,576`);
  const bySt = {}, byDay = {};
  Object.keys(idx).forEach((k) => { const v = idx[k]; const st = (v.s === 'cancelled' ? 'CANCELLED/' : '') + (v.st || '?'); bySt[st] = (bySt[st] || 0) + 1;
    const day = v.t ? new Date(v.t + 5.5 * 3600e3).toISOString().slice(0, 10) : '?'; const b = byDay[day] = byDay[day] || { n: 0, pend: 0, fail: 0, moved: 0, canc: 0 };
    b.n++; const u = String(v.st || '').toUpperCase();
    if (v.s === 'cancelled' || /CANCEL/.test(u)) b.canc++; else if (/PICKUP_FAIL|NOT_PICKED/.test(u)) b.fail++; else if (/ORDER_PLACED|PICKUP_PENDING|OUT_FOR_PICKUP|AWB_REGISTERED|BOOKED|MANIFEST/.test(u) || !u) b.pend++; else b.moved++; });
  console.log('BY STATUS', JSON.stringify(bySt));
  const fc = {}; Object.keys(idx).forEach((k) => { const v = idx[k]; if (/PICKUP_FAIL|NOT_PICKED/i.test(v.st || '') && v.s !== 'cancelled') { const day = v.t ? new Date(v.t + 5.5 * 3600e3).toISOString().slice(0, 10) : '?'; const key = (v.c || '?') + ' ' + day; fc[key] = (fc[key] || 0) + 1; } });
  console.log('PICKUP FAILED BY COURIER+DAY', JSON.stringify(fc));
  Object.keys(byDay).sort().forEach((k) => { const b = byDay[k]; console.log(`DAY ${k}: booked ${b.n} · picked/moving ${b.moved} · pickup pending ${b.pend} · pickup failed ${b.fail} · cancelled ${b.canc}`); });
}

// read-only look at the newest console ship jobs (to see why a job did not start): 6 reads
async function modeJobs() {
  fb();
  const q = await db.collection('proshipJobs').orderBy('createdAt', 'desc').limit(6).get();
  q.forEach((d) => { const j = d.data(), t = j.createdAt && j.createdAt.toDate ? j.createdAt.toDate().toISOString() : '-';
    console.log(`JOB ${d.id}  created ${t}  status ${j.status}  orders ${j.count || Object.keys(j.ids || {}).length}  step: ${clip(j.step, 160)}`); });
}

async function modeCancel() {
  fb();
  const awbs = String(process.env.AWBS || '').split(/[,\s]+/).map((x) => x.trim()).filter(Boolean);
  if (!awbs.length) throw new Error('No AWBs given');
  const idx = await readIndex(); let n = 0;
  const isLg = (awb) => { const k = Object.keys(idx).find((x) => String(idx[x].a) === awb); return !!(k && idx[k].g === 'L'); };
  if (awbs.some((a) => !isLg(a))) await signin();
  for (const awb of awbs) {
    let ok, why;
    if (isLg(awb)) { const c = await LG.cancel(awb); ok = c.ok; why = c.msg; }   // Lorrigo AWB -> Lorrigo (wallet refunded)
    else { const r = await api('POST', '/api/order/cancel_order', { waybill: awb }); ok = apiOk(r); why = apiMsg(r); }
    console.log(`  ${awb} -> ${ok ? 'cancelled' : 'NOT cancelled: ' + why}${isLg(awb) ? ' [Lorrigo]' : ''}`);
    if (ok) { const k = Object.keys(idx).find((x) => String(idx[x].a) === awb); if (k) { idx[k].s = 'cancelled'; idx[k].st = 'CANCELLED_ORDER'; n++; } }
    await sleep(200);
  }
  if (n) await mergeIndex((cur) => { awbs.forEach((awb) => { const k = Object.keys(idx).find((x) => String(idx[x].a) === awb && idx[x].s === 'cancelled');
    if (k && cur[k] && String(cur[k].a) === awb) { cur[k].s = 'cancelled'; cur[k].st = 'CANCELLED_ORDER'; } }); });
  console.log(`CANCEL DONE — ${n} of ${awbs.length} cancelled.`);
  if (n < awbs.length) process.exitCode = 1;
}

// practice run on ProShip's shared sandbox — dummy data only (never real buyers: other companies use the same test login)
async function modeSelftest() {
  const show = (label, r) => console.log(`${label}: status ${r.status} ${clip(r.text, 1400)}`);
  await signin();
  console.log('1. LOGIN ok');
  const pr = await api('POST', '/api/tools/list/ext/pricing', { from: 110001, to: 110009, paymentType: 'PREPAID', length: 20, breadth: 15, height: 10, weight: '500', dispatchMode: 'SURFACE', codAmount: 0, orderType: 'FORWARD' });
  show('2. PRICING', pr);
  const ref = 'AIKMTEST' + Date.now();
  const line = { channel: 'Test - Amazon', buyerName: 'Test Buyer', buyerPhone: '9999999999', buyerEmail: '', buyerAddress1: 'Test order - do not ship', buyerAddress2: 'Block A', buyerCity: 'Delhi', buyerState: 'Delhi', buyerPincode: '110009', sku: 'TEST-SKU', productName: 'Test item', qty: 1, price: 100, shippingCharge: 0, codCollectible: 0, orderType: 'Prepaid', hsn: '0713', taxRate: 5 };
  const b = buildOrder(ref, [line], 0.5, { l: 20, b: 15, h: 10 }, { name: 'AIKM Test Warehouse', phone: '9999999999', email: 'test@example.com', address: 'Test pickup address', city: 'Delhi', state: 'Delhi', pin: '110001', gstin: '' });
  if (b.error) throw new Error('test order could not be built: ' + b.error);
  const cr = await api('POST', '/api/order/create', b.body);
  show('3. CREATE', cr);
  const x = (cr.json && cr.json.result) || {};
  let awb = String(x.awb_number || x.awbNumber || '').trim();
  console.log(`   parsed -> ok=${apiOk(cr)} awb=${awb || '(none)'} courier=${courierOf(x.courier_id || x.courierDetail) || '(none)'} status=${x.orderStatus || ''} result keys: ${Object.keys(x).join(',')}`);
  try { const f = await findByReference(ref); console.log(`4. FIND BY REFERENCE: ${f ? 'found, awb ' + f.awbNumber + ', courier ' + courierOf(f.courierDetail) : 'not found'}`); if (f && !awb) awb = String(f.awbNumber || ''); } catch (e) { console.log('4. FIND BY REFERENCE failed:', e.message); }
  if (!awb) { console.log('SELFTEST STOPPED — no AWB came back, so label / tracking / cancel could not be tried.'); process.exitCode = 1; return; }
  const lb = await api('POST', '/api/tools/refresh/url', { awbNumber: awb, docType: 'LABEL' });
  const url = (lb.json && (lb.json.LABEL || (lb.json.result || {}).LABEL)) || '';
  console.log(`5. LABEL: status ${lb.status} keys ${lb.json ? Object.keys(lb.json).join(',') : '-'} link ${url ? 'yes' : 'NO — ' + clip(lb.text, 300)}`);
  if (url) console.log('   LABELURL ' + url); // sandbox dummy label only (selftest never runs on the live account)
  if (url) { try { const f = await fetch(url); const buf = Buffer.from(await f.arrayBuffer()); const txt = buf.toString('latin1'), mb = (txt.match(/\/MediaBox\s*\[([^\]]+)\]/) || [])[1] || '?', pages = (txt.match(/\/Type\s*\/Page[^s]/g) || []).length;
      console.log(`   label file: status ${f.status}, ${buf.length} bytes, ${buf.slice(0, 4).toString() === '%PDF' ? 'PDF' : 'NOT a PDF (' + (f.headers.get('content-type') || '') + ')'}, page box [${mb}] points, pages ${pages || '?'}`); } catch (e) { console.log('   label download failed:', e.message); } }
  const day = (off) => new Date(Date.now() + 5.5 * 3600e3 + off * 864e5).toISOString().slice(0, 10);
  let mine = null;
  try { const j = await getWithBody('/api/order/external/details', { updated_from: day(-1), updated_to: day(1), offset: 0, limit: 50 }); mine = ((j && j.data) || []).find((o) => String(o.awbNumber) === awb) || null; } catch (e) { console.log('   order list failed:', e.message); }
  console.log(`6. STATUS (order list): ${mine ? mine.orderStatus + ' -> ' + bucket(NaN, mine.orderStatus) : 'not found'}`);
  const w = mine;
  const cn = await api('POST', '/api/order/cancel_order', { waybill: awb });
  show('7. CANCEL', cn);
  console.log(`SELFTEST DONE — create ${awb ? 'OK' : 'FAILED'}, label ${url ? 'OK' : 'FAILED'}, status ${w ? 'OK' : 'FAILED'}, cancel ${apiOk(cn) ? 'OK' : 'FAILED'}.`);
  if (!url || !w || !apiOk(cn)) process.exitCode = 1;
}

if (require.main === module) {
  // the sandbox is for the practice run only: its fake AWBs must never reach the real index / OMS Guru / Amazon
  const prod = /^https:\/\/proship\.prozo\.com$/i.test(BASE), sandbox = /^https:\/\/proshipdev\.prozo\.com$/i.test(BASE);
  if (MODE === 'selftest' ? !sandbox : !prod) { console.error(`FAILED: mode "${MODE}" is not allowed on ${BASE}`); process.exit(1); }
  ({ check: modeCheck, ship: modeShip, sync: modeSync, jobs: modeJobs, cancel: modeCancel, stat: modeStat, rtoreport: modeRtoreport, rtodates: modeRtodates, rtosoon: modeRtosoon, otpdiag: modeOtpdiag, feediag: modeFeediag, scandiag: modeScandiag, rcfill: modeRcfill, backfill: modeBackfill, selftest: modeSelftest }[MODE] || (async () => { throw new Error('Unknown MODE ' + MODE); }))()
    .then(() => process.exit(process.exitCode || 0))
    .catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
}
module.exports = { buildOrder, bucket, courierOf, checkPickup, isAts };
