try { require('./fb-meter'); } catch (e) {} // Firebase usage meter (counts only)
// lorrigo.js — Lorrigo (app.lorrigo.com) courier aggregator, 2nd aggregator next to ProShip (owner 18 Dec 2026).
//
// STEP 1 (this file): connection + live rate comparison with ProShip. Creates NOTHING, books NOTHING, debits nothing.
//   MODE check : 1) lists the pickup addresses in the Lorrigo account (proves the API key works)
//                2) asks Lorrigo's live serviceability + price for the same routes / weights the ProShip check uses
//                3) puts ProShip's last check (aikm_admin/proshipCheck) next to it -> cheaper aggregator per route
//                -> main aikm_admin/lorrigoCheck {ok, from, hub, rates:[{city,to,g,c,nick,p,tat,ps,psc}], wins, note, at}
// Shipping (One Click), labels, tracking and cancel come in step 2, once the rates show Lorrigo is worth it.
//
// Auth: GitHub secret LORRIGO_API_KEY (Lorrigo -> Settings -> API -> Create Key, starts lor_sk_), sent as "Authorization: Bearer".
// API docs: Postman workspace "Lorrigo ( app.lorrigo.com )" -> collection "Lorrigo Public API (v2)". Base https://app.lorrigo.com/api/v2
// Every call runs on the LIVE account. Serviceability is read-only.
// Firebase (main project): 1 read (proshipCheck) + 1 write (lorrigoCheck) per run. Runs only by hand.

const admin = require('firebase-admin');

const BASE = 'https://app.lorrigo.com/api/v2';
const KEY = (process.env.LORRIGO_API_KEY || '').trim();
const MODE = (process.env.MODE || 'check').trim().toLowerCase();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const num = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(/[^\d.\-]/g, '')); return isNaN(n) ? 0 : n; };
const r2 = (n) => Math.round(n * 100) / 100;
const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);

/* ---------------------------------------------------------------- Lorrigo API */
async function api(method, path, body) {
  let last = '';
  for (let attempt = 0; attempt < 4; attempt++) {
    let res, text;
    try {
      res = await fetch(BASE + path, { method, headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json', Accept: 'application/json' }, body: body == null ? undefined : JSON.stringify(body) });
      text = await res.text();
    } catch (e) { last = e.message; await sleep(2000 * (attempt + 1)); continue; }
    if (res.status === 429) { const w = Math.min(60, num(res.headers.get('retry-after')) || 10); last = 'status 429'; await sleep(w * 1000); continue; }
    if (res.status >= 500) { last = `status ${res.status}`; await sleep(2000 * (attempt + 1)); continue; }
    let j = null; try { j = JSON.parse(text); } catch (e) {}
    return { status: res.status, json: j, text };
  }
  throw new Error('Lorrigo did not respond (' + last + ')');
}
const apiMsg = (r) => clip((r.json && (r.json.message || r.json.error)) || r.text || ('status ' + r.status), 220);

/* ---------------------------------------------------------------- Firebase */
let db = null;
function fb() {
  if (db || !process.env.FIREBASE_SERVICE_ACCOUNT) return;
  db = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }, 'main').firestore();
}
const now = () => admin.firestore.FieldValue.serverTimestamp();
async function save(doc) { if (db) await db.collection('aikm_admin').doc('lorrigoCheck').set(Object.assign({ at: now() }, doc)); }

/* ---------------------------------------------------------------- check */
// same routes + weights as proship.js modeCheck, so the two can be compared line by line
const ROUTES = [['Delhi', '110001'], ['Lucknow', '226001'], ['Mumbai', '400001'], ['Bengaluru', '560001'], ['Kolkata', '700001'], ['Patna', '800001']];
const WEIGHTS = [500, 1000];

async function modeCheck() {
  fb();
  if (!KEY) throw new Error('Missing LORRIGO_API_KEY — add it in GitHub -> Settings -> Secrets and variables -> Actions.');

  // 1. connection: pickup addresses
  const pr = await api('GET', '/pickup-address?page=1&limit=50');
  if (pr.status === 401 || pr.status === 403) { await save({ ok: false, note: 'Lorrigo refused the API key: ' + apiMsg(pr), rates: [] }); throw new Error('Lorrigo refused the API key (' + pr.status + '): ' + apiMsg(pr) + ' — create a new key in Lorrigo -> Settings -> API and update the GitHub secret LORRIGO_API_KEY.'); }
  if (pr.status !== 200) { await save({ ok: false, note: 'Pickup address list failed: ' + apiMsg(pr), rates: [] }); throw new Error('Pickup address list failed (' + pr.status + '): ' + apiMsg(pr)); }
  const hubs = (pr.json && pr.json.hubs) || [];
  console.log(`1. CONNECTED to Lorrigo — ${hubs.length} pickup address(es):`);
  hubs.forEach((h) => { const a = h.address || {}; console.log(`   - ${clip(h.name, 40)} · pincode ${a.pincode || '?'} · ${h.is_active ? 'active' : 'NOT active'}${h.is_primary ? ' · primary' : ''}${h.is_pickup_enabled === false ? ' · pickup OFF' : ''}`); });

  // pickup pincode: typed in the run > ProShip settings pincode > Lorrigo primary address > 201301
  let psSet = null, psCheck = null;
  if (db) { try { const [a, b] = await Promise.all([db.collection('aikm_admin').doc('proshipSettings').get(), db.collection('aikm_admin').doc('proshipCheck').get()]); psSet = a.exists ? a.data() : null; psCheck = b.exists ? b.data() : null; } catch (e) { console.log('   (could not read ProShip data: ' + e.message + ')'); } }
  const primary = hubs.find((h) => h.is_primary && h.is_active) || hubs.find((h) => h.is_active) || null;
  const from = String(process.env.FROM_PIN || (psSet && psSet.pin) || (primary && primary.address && primary.address.pincode) || '201301').trim();
  const hub = hubs.find((h) => h.is_active && String((h.address || {}).pincode) === from) || null;
  let note = '';
  if (!hubs.length) note = 'No pickup address in Lorrigo yet — add the warehouse (pincode ' + from + ') in Lorrigo before shipping.';
  else if (!hub) note = 'No ACTIVE Lorrigo pickup address with pincode ' + from + ' — add / activate it in Lorrigo before shipping.';
  if (note) console.log('   ⚠ ' + note);

  // 2. live rates (read-only)
  console.log(`2. LIVE RATES from ${from} (prepaid, box 20x15x10 cm):`);
  const rates = []; let err = '';
  for (const [city, to] of ROUTES) {
    for (const g of WEIGHTS) {
      const body = { pickupPincode: from, deliveryPincode: to, weight: g / 1000, weightUnit: 'kg', boxLength: 20, boxWidth: 15, boxHeight: 10, sizeUnit: 'cm', paymentType: 0, collectableAmount: 0, orderValue: 300, isReversedOrder: false };
      if (hub && hub.id) body.hubId = hub.id;
      const r = await api('POST', '/shipments/serviceable-couriers', body);
      const list = (r.json && Array.isArray(r.json.rates)) ? r.json.rates.filter((x) => !x.is_reversed_courier) : [];
      if (!list.length) { err = err || apiMsg(r); console.log(`   ${city} ${g} g: no courier (${apiMsg(r)})`); await sleep(200); continue; }
      list.sort((a, b) => num(a.total_price) - num(b.total_price));
      list.slice(0, 4).forEach((x, i) => {
        const tat = clip(x.estimated_delivery_days, 12);
        if (i === 0) rates.push({ city, to, g, c: clip(x.name, 50), nick: clip(x.nickname, 12), p: r2(num(x.total_price)), tat, zone: clip(x.zone, 12), pick: clip(x.expected_pickup, 12) });
        console.log(`   ${city} ${g} g · ${clip(x.name, 40)} [${x.nickname || '-'}] · ₹${r2(num(x.total_price))} · ${x.zone || '-'} · ${tat || '?'} days · pickup ${x.expected_pickup || '?'}${i === 0 ? '  <- cheapest' : ''}`);
      });
      await sleep(200);
    }
  }

  // 3. compare with ProShip's last check (same routes; ProShip price is incl. GST)
  const psRates = (psCheck && Array.isArray(psCheck.rates)) ? psCheck.rates : [];
  const psFrom = psCheck && psCheck.from ? String(psCheck.from) : '';
  let lWin = 0, pWin = 0, same = 0, saved = 0;
  console.log(`3. LORRIGO vs PROSHIP (ProShip from its last check${psFrom ? ', pickup ' + psFrom : ''}):`);
  rates.forEach((x) => {
    const p = psRates.find((y) => String(y.to) === x.to && Number(y.g) === x.g);
    if (!p) { console.log(`   ${x.city} ${x.g} g: Lorrigo ₹${x.p} (${x.nick || x.c}) · ProShip: no rate`); return; }
    x.ps = r2(num(p.p)); x.psc = clip(p.c, 30);
    const d = r2(x.ps - x.p);
    if (Math.abs(d) < 0.5) same++; else if (d > 0) { lWin++; saved += d; } else pWin++;
    console.log(`   ${x.city} ${x.g} g: Lorrigo ₹${x.p} (${x.nick || x.c}) · ProShip ₹${x.ps} (${x.psc}) -> ${Math.abs(d) < 0.5 ? 'same' : d > 0 ? 'Lorrigo cheaper by ₹' + d : 'ProShip cheaper by ₹' + r2(-d)}`);
  });
  if (psFrom && psFrom !== from) console.log(`   ⚠ ProShip's last check used pickup ${psFrom}, Lorrigo used ${from} — run ProShip's check from ${from} too for a fair compare.`);
  // Amazon Shipping (ATS) in Lorrigo? Our 450 g rule depends on it.
  const amz = rates.filter((x) => /amazon|\bamz\b|\bats\b/i.test(x.c + ' ' + x.nick)).length;
  console.log(`   Amazon Shipping (ATS) cheapest on ${amz} of ${rates.length} Lorrigo routes.`);

  if (!rates.length && !note) note = 'Connected, but no courier rates came back: ' + err;
  await save({ ok: true, from, hub: hub ? { id: hub.id, name: clip(hub.name, 60) } : null, hubs: hubs.length, rates, wins: { lorrigo: lWin, proship: pWin, same, saved: r2(saved) }, note });
  console.log(`CHECK OK — connected, ${rates.length} route rates read · Lorrigo cheaper on ${lWin}, ProShip cheaper on ${pWin}, same ${same}. Nothing was booked.`);
}

if (require.main === module) {
  ({ check: modeCheck }[MODE] || (async () => { throw new Error('Unknown MODE ' + MODE + ' (only "check" in step 1)'); }))()
    .then(() => process.exit(process.exitCode || 0))
    .catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
}
