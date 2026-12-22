// tools/rate-compare.js — READ-ONLY full rate matrix: ProShip vs Lorrigo (owner 22 Dec 2026, "have you checked all slabs and all zones?").
// Asks both aggregators' live price APIs for every zone x weight slab x payment mode from the pickup pincode. Books nothing,
// touches no Firebase. Prints a table per lane + a summary by zone and by weight. Workflow: rate-compare.yml (by hand).
// Also prints the raw price fields of one Lorrigo rate, to see whether its total includes GST.

const FROM = String(process.env.FROM_PIN || '201301').trim();
const PS_BASE = 'https://proship.prozo.com';
const LG_BASE = 'https://app.lorrigo.com/api/v2';
const LG_KEY = (process.env.LORRIGO_API_KEY || '').trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const num = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(/[^\d.\-]/g, '')); return isNaN(n) ? 0 : n; };
const r2 = (n) => Math.round(n * 100) / 100;

// one or more pincodes per zone (zone names are rough; each aggregator prints its own zone)
const LANES = [
  ['Local', 'Noida', '201301'], ['Local', 'Delhi', '110001'], ['Local', 'Ghaziabad', '201001'],
  ['Regional', 'Lucknow', '226001'], ['Regional', 'Etawah', '206001'], ['Regional', 'Jaipur', '302001'], ['Regional', 'Chandigarh', '160017'], ['Regional', 'Dehradun', '248001'],
  ['Metro', 'Mumbai', '400001'], ['Metro', 'Bengaluru', '560001'], ['Metro', 'Chennai', '600001'], ['Metro', 'Kolkata', '700001'], ['Metro', 'Hyderabad', '500001'], ['Metro', 'Pune', '411001'],
  ['Rest of India', 'Patna', '800001'], ['Rest of India', 'Ahmedabad', '380001'], ['Rest of India', 'Indore', '452001'], ['Rest of India', 'Bhubaneswar', '751001'], ['Rest of India', 'Kochi', '682001'], ['Rest of India', 'Raipur', '492001'],
  ['Special', 'Guwahati', '781001'], ['Special', 'Imphal', '795001'], ['Special', 'Srinagar', '190001'], ['Special', 'Shimla', '171001'], ['Special', 'Port Blair', '744101'],
];
const WEIGHTS = (process.env.WEIGHTS || '0.5,1,1.5,2,3,5').split(',').map(Number).filter((x) => x > 0);
const MODES = ['PREPAID', 'COD'];
const COD_AMT = 300;
// small box so the DEAD weight decides the slab (15x10x5 cm = 0.15 kg volumetric)
const BOX = { l: 15, b: 10, h: 5 };

/* ProShip */
let psToken = '';
async function psSignin() {
  const r = await fetch(PS_BASE + '/api/auth/signin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: process.env.PROSHIP_USERNAME, password: process.env.PROSHIP_PASSWORD }) });
  const j = await r.json().catch(() => ({})); if (!j.accessToken) throw new Error('ProShip login failed: ' + (j.message || r.status)); psToken = j.accessToken;
}
async function psRate(to, kg, mode) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(PS_BASE + '/api/tools/list/ext/pricing', { method: 'POST', headers: { Authorization: 'Bearer ' + psToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: Number(FROM), to: Number(to), paymentType: mode, length: BOX.l, breadth: BOX.b, height: BOX.h, weight: String(Math.round(kg * 1000)), dispatchMode: 'SURFACE', codAmount: mode === 'COD' ? COD_AMT : 0, orderType: 'FORWARD' }) });
      if (r.status === 401) { await psSignin(); continue; }
      if (r.status === 429 || r.status >= 500) { await sleep(2000 * (i + 1)); continue; }
      const j = await r.json().catch(() => null);
      const rows = Array.isArray(j) ? j : (j && (j.result || j.data)) || [];
      if (!Array.isArray(rows) || !rows.length) return null;
      rows.sort((a, b) => num(a.priceAfterTax) - num(b.priceAfterTax));
      const p = rows[0].provider || {};
      return { p: r2(num(rows[0].priceAfterTax)), c: String(p.parent || p.id || '').slice(0, 14) };
    } catch (e) { await sleep(2000); }
  }
  return null;
}

/* Lorrigo */
let shownRaw = false;
async function lgRate(to, kg, mode) {
  const body = { pickupPincode: FROM, deliveryPincode: to, weight: kg, weightUnit: 'kg', boxLength: BOX.l, boxWidth: BOX.b, boxHeight: BOX.h, sizeUnit: 'cm',
    paymentType: mode === 'COD' ? 1 : 0, collectableAmount: mode === 'COD' ? COD_AMT : 0, orderValue: COD_AMT, isReversedOrder: false };
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(LG_BASE + '/shipments/serviceable-couriers', { method: 'POST', headers: { Authorization: 'Bearer ' + LG_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (r.status === 429) { await sleep(1000 * (num(r.headers.get('retry-after')) || 10)); continue; }
      if (r.status >= 500) { await sleep(2000 * (i + 1)); continue; }
      const j = await r.json().catch(() => null);
      const rows = (j && Array.isArray(j.rates)) ? j.rates.filter((x) => !x.is_reversed_courier) : [];
      if (!rows.length) return null;
      rows.sort((a, b) => num(a.total_price) - num(b.total_price));
      if (!shownRaw) { shownRaw = true; const x = rows[0], keep = {}; Object.keys(x).forEach((k) => { if (/price|charge|gst|tax|weight|slab|total|amount/i.test(k)) keep[k] = x[k]; });
        console.log('LORRIGO RAW PRICE FIELDS (one rate, ' + to + ' ' + kg + ' kg ' + mode + '): ' + JSON.stringify(keep)); }
      return { p: r2(num(rows[0].total_price)), c: String(rows[0].nickname || rows[0].name || '').slice(0, 14) };
    } catch (e) { await sleep(2000); }
  }
  return null;
}

(async () => {
  if (!LG_KEY) throw new Error('Missing LORRIGO_API_KEY');
  await psSignin();
  console.log(`RATE MATRIX from ${FROM} · weights ${WEIGHTS.join(', ')} kg · prepaid + COD (₹${COD_AMT}) · box ${BOX.l}x${BOX.b}x${BOX.h} cm · ProShip = incl. GST`);
  const rows = [];
  for (const [zone, city, to] of LANES) {
    for (const mode of MODES) {
      for (const kg of WEIGHTS) {
        const [ps, lg] = await Promise.all([psRate(to, kg, mode), lgRate(to, kg, mode)]);
        rows.push({ zone, city, to, mode, kg, ps, lg });
        const d = ps && lg ? r2(ps.p - lg.p) : null;
        console.log(`ROW ${zone.padEnd(13)} ${city.padEnd(11)} ${mode.padEnd(7)} ${String(kg).padStart(4)} kg | ProShip ${ps ? ('₹' + ps.p).padStart(8) + ' ' + ps.c.padEnd(14) : '      --  not served  '} | Lorrigo ${lg ? ('₹' + lg.p).padStart(8) + ' ' + lg.c.padEnd(14) : '      --  not served  '} | ${d == null ? (ps ? 'only ProShip' : lg ? 'only Lorrigo' : 'neither') : Math.abs(d) < 0.5 ? 'same' : d > 0 ? 'Lorrigo -₹' + d : 'ProShip -₹' + r2(-d)}`);
        await sleep(150);
      }
    }
  }
  // summaries
  const sum = (key) => {
    const g = {};
    rows.forEach((r) => { const k = key(r); const s = g[k] = g[k] || { n: 0, lw: 0, pw: 0, eq: 0, onlyP: 0, onlyL: 0, none: 0, pSum: 0, lSum: 0, both: 0 };
      s.n++; if (r.ps && r.lg) { s.both++; s.pSum += r.ps.p; s.lSum += r.lg.p; const d = r.ps.p - r.lg.p; if (Math.abs(d) < 0.5) s.eq++; else if (d > 0) s.lw++; else s.pw++; }
      else if (r.ps) s.onlyP++; else if (r.lg) s.onlyL++; else s.none++; });
    Object.keys(g).forEach((k) => { const s = g[k];
      console.log(`  ${k.padEnd(22)} lanes ${String(s.n).padStart(3)} · Lorrigo cheaper ${String(s.lw).padStart(3)} · ProShip cheaper ${String(s.pw).padStart(3)} · same ${String(s.eq).padStart(3)} · only ProShip ${s.onlyP} · only Lorrigo ${s.onlyL} · neither ${s.none} · avg ProShip ₹${s.both ? r2(s.pSum / s.both) : '-'} vs Lorrigo ₹${s.both ? r2(s.lSum / s.both) : '-'}`); });
  };
  console.log('SUMMARY BY ZONE'); sum((r) => r.zone);
  console.log('SUMMARY BY WEIGHT'); sum((r) => r.kg + ' kg');
  console.log('SUMMARY BY PAYMENT'); sum((r) => r.mode);
  console.log('SUMMARY ALL'); sum(() => 'all');
  console.log('DONE — read-only, nothing booked.');
})().catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
