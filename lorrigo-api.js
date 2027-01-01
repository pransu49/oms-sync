// lorrigo-api.js — Lorrigo (app.lorrigo.com) courier aggregator, used by proship.js NEXT TO ProShip (owner 22 Dec 2026:
// "deploy Lorrigo in our tool, everywhere ProShip is available").
//
// Lorrigo shipments live in the SAME index as ProShip (main aikm_admin/proshipIndex), marked g:'L' (+ lo = Lorrigo order id),
// so Self-Ship, Shipment Tracking, delayed shipments, Amazon confirm, OMS tracking push, payments, refunds and profit all see them
// with no change. Only the calls that talk to the aggregator itself (book / status / cancel / label) are routed here.
//
// API: Postman "Lorrigo Public API (v2)", base https://app.lorrigo.com/api/v2, header Authorization: Bearer <LORRIGO_API_KEY>.
// LIVE account only (no sandbox for our key): One Click debits the wallet, cancel before pickup refunds it.
// Prices are incl. GST (checked 22 Dec 2026: identical to ProShip's GST-included ATS rates).

const BASE = 'https://app.lorrigo.com/api/v2';
const KEY = () => (process.env.LORRIGO_API_KEY || '').trim();
const has = () => !!KEY();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const num = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(/[^\d.\-]/g, '')); return isNaN(n) ? 0 : n; };
const r2 = (n) => Math.round(n * 100) / 100;
const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);

async function api(method, path, body, raw) {
  if (!has()) throw new Error('Missing LORRIGO_API_KEY — add it in GitHub -> Settings -> Secrets and variables -> Actions.');
  let last = '';
  for (let i = 0; i < 4; i++) {
    let res;
    try {
      res = await fetch(BASE + path, { method, headers: { Authorization: 'Bearer ' + KEY(), 'Content-Type': 'application/json', Accept: raw ? 'application/pdf' : 'application/json' },
        body: body == null ? undefined : JSON.stringify(body) });
    } catch (e) { last = e.message; await sleep(2000 * (i + 1)); continue; }
    if (res.status === 429) { last = 'status 429'; await sleep(1000 * Math.min(60, num(res.headers.get('retry-after')) || 10)); continue; }
    if (res.status >= 500 && res.status !== 500) { last = 'status ' + res.status; await sleep(2000 * (i + 1)); continue; }
    if (raw && res.status === 200) return { status: 200, buf: Buffer.from(await res.arrayBuffer()) };
    const text = await res.text(); let j = null; try { j = JSON.parse(text); } catch (e) {}
    if (res.status === 500 && i < 2 && /busy|timeout|try again/i.test(text)) { last = 'status 500'; await sleep(3000); continue; }
    return { status: res.status, json: j, text };
  }
  throw new Error('Lorrigo did not respond (' + last + ')');
}
const msg = (r) => clip((r.json && (r.json.error || r.json.message)) || r.text || ('status ' + r.status), 220);

// Lorrigo status words -> the words the console / robots already group (ProShip's vocabulary)
function stWord(s) {
  const u = String(s || '').toUpperCase().replace(/[\s-]+/g, '_');
  if (!u || u === 'NEW' || u === 'COURIER_ASSIGNED') return 'PICKUP_PENDING';
  if (u === 'PICKUP_ERROR') return 'PICKUP_FAIL';
  return u;
}
// -> the short status every robot uses (same as proship.js bucket())
function bucket(s) {
  const u = String(s || '').toUpperCase();
  if (/CANCEL/.test(u)) return 'cancelled';
  if (u === 'RTO_DELIVERED') return 'rto_delivered';
  if (/^RTO/.test(u)) return 'rto';
  if (u === 'DELIVERED') return 'delivered';
  if (/^(LOST|DAMAGED)$/.test(u)) return 'lost';
  return 'ok';
}

/* pickup address: the active one with the same pincode (cached per run) */
let hubs = null;
async function hubFor(pin) {
  if (!hubs) {
    const r = await api('GET', '/pickup-address?page=1&limit=100');
    if (r.status !== 200) throw new Error('Lorrigo pickup addresses: ' + msg(r));
    hubs = (r.json && r.json.hubs) || [];
  }
  const h = hubs.find((x) => x.is_active && String((x.address || {}).pincode) === String(pin).trim()) || null;
  if (!h) throw new Error('No ACTIVE Lorrigo pickup address with pincode ' + pin + ' — add it in Lorrigo -> Pickup addresses.');
  return h;
}

/* live rates for one parcel (cheapest first). ProShip body = proship.js buildOrder() output. */
async function rates(b, grams) {
  const sd = b.shipment_detail[0], cod = b.payment_mode === 'COD';
  const hub = await hubFor(b.pickup_details.from_pincode);
  const r = await api('POST', '/shipments/serviceable-couriers', {
    pickupPincode: String(b.pickup_details.from_pincode), deliveryPincode: String(b.delivery_details.to_pincode),
    weight: (grams || sd.item_weight) / 1000, weightUnit: 'kg', boxLength: sd.item_length, boxWidth: sd.item_breadth, boxHeight: sd.item_height, sizeUnit: 'cm',
    paymentType: cod ? 1 : 0, collectableAmount: cod ? b.cod_amount : 0, orderValue: b.invoice_value || 1, isReversedOrder: false, hubId: hub.id });
  const list = (r.json && Array.isArray(r.json.rates)) ? r.json.rates.filter((x) => !x.is_reversed_courier && x.id) : [];
  list.sort((a, c) => num(a.total_price) - num(c.total_price));
  return { list: list.map((x) => ({ id: x.id, name: clip(x.name, 60), nick: clip(x.nickname, 16), p: r2(num(x.total_price)) })), why: list.length ? '' : msg(r) };
}
const isAmz = (x) => /amazon|\bamz\b|\bats\b/i.test((x && (x.name + ' ' + x.nick)) || '');

/* book one order (One Click). Same orderId on a retry never books twice (Lorrigo answers "already created with AWB"). */
async function book(b, courier, grams) {
  const hub = await hubFor(b.pickup_details.from_pincode), cod = b.payment_mode === 'COD', sd = b.shipment_detail[0];
  const d = b.delivery_details, p = b.pickup_details;
  const body = {
    courier_id: courier.id, is_schedule_pickup: true, print_label: false, generate_manifest: false,
    order: {
      orderId: String(b.reference).slice(0, 50), orderChannel: 'CUSTOM', orderType: 'domestic', pickupAddressId: hub.id, is_reverse_order: false,
      paymentMethod: { paymentMethod: cod ? 'cod' : 'prepaid' }, amountToCollect: cod ? b.cod_amount : 0, order_invoice_number: String(b.invoice_number || b.reference).slice(0, 50),
      sellerDetails: { name: clip(p.from_name, 80), address: clip(p.from_address, 200), contactNumber: p.from_phone_number, pincode: String(p.from_pincode), city: p.from_city, state: p.from_state, gstNo: p.gstin || undefined },
      deliveryDetails: { fullName: clip(d.to_name, 100), mobileNumber: d.to_phone_number, completeAddress: clip(d.to_address, 400), pincode: String(d.to_pincode), city: d.to_city, state: d.to_state,
        email: /@/.test(d.to_email || '') && d.to_email !== p.from_email ? d.to_email : undefined },
      // Lorrigo wants the unit price BEFORE tax
      productDetails: { products: b.item_list.map((it) => ({ name: it.item_name, sku: it.sku_id, quantity: it.units, discount: 0, taxRate: num(it.tax),
        price: r2(num(it.selling_price) / (1 + num(it.tax) / 100)), hsnCode: it.hsn || undefined })) },
      packageDetails: { deadWeight: (grams || sd.item_weight) / 1000, length: sd.item_length, breadth: sd.item_breadth, height: sd.item_height },
    },
  };
  let r = await api('POST', '/shipments/one-click', body);
  if (r.status === 408 || (r.status >= 500)) { await sleep(3000); r = await api('POST', '/shipments/one-click', body); }   // safe: same orderId
  const j = r.json || {};
  let awb = String(j.awb || '').trim();
  const m = /already created with AWB:?\s*([A-Za-z0-9]+)/i.exec(msg(r));
  if (!awb && m) awb = m[1];
  if (!awb) return { e: 'Lorrigo: ' + msg(r) };
  const sh = j.shipment || {};
  let lo = (j.order && j.order.id) || '', name = sh.courier_name || courier.name, st = sh.status || 'PICKUP_SCHEDULED', charge = r2(num(sh.total_charge));
  if (m && !lo) {   // booked by an earlier try: read it back
    try { const f = await findOrder(b.reference); if (f) { lo = f.id || ''; name = f.courier || name; st = f.status || st; } } catch (e) {}
  }
  const rq = r2(num(sh.rto_charge));   // RTO charge quoted at booking - counted only if the parcel comes back (owner 22 Dec 2026)
  return { a: awb, c: clip(name, 40), st: stWord(st), lo, r: charge > 0 ? charge : courier.p, rq: rq > 0 ? rq : 0, old: m ? 1 : 0 };
}

async function findOrder(orderNo) {
  const r = await api('GET', '/orders?page=1&limit=5&search=' + encodeURIComponent(orderNo) + '&search_field=order_number');
  return ((r.json && r.json.orders) || []).find((o) => String(o.orderNumber) === String(orderNo)) || null;
}

/* every order updated in the last `days` days: {awb: {status, courier, orderNumber, id}} — 100 per page */
async function updatedSince(days, maxPages) {
  const day = (off) => new Date(Date.now() + 5.5 * 3600e3 + off * 864e5).toISOString().slice(0, 10);
  const out = {};
  for (let page = 1; page <= (maxPages || 200); page++) {
    const r = await api('GET', `/orders?page=${page}&limit=100&date_field=updated_at&from_date=${day(-days)}&to_date=${day(1)}&sort=updated_at&sort_order=desc`);
    if (r.status !== 200) throw new Error('Lorrigo order list: ' + msg(r));
    const rows = (r.json && r.json.orders) || [];
    rows.forEach((o) => { if (!o.awb) return;
      // newest tracking event = last scan (owner 26 Dec 2026): [time ms, location, description]
      let ev = null; (o.trackingEvents || []).forEach((e) => { const t = Date.parse(e && e.timestamp); if (!isNaN(t) && (!ev || t >= ev[0])) ev = [t, String(e.location || ''), String(e.description || e.status || '')]; });
      // ca booking time, ev0 first event, rc RTO charge (RTO by courier report, owner 31 Dec 2026)
      let el = null; (o.trackingEvents || []).forEach((e) => { const t = Date.parse(e && e.timestamp), l = String((e && e.location) || '').trim(); if (l && !isNaN(t) && (!el || t >= el[0])) el = [t, l]; });
      let ev0 = 0; (o.trackingEvents || []).forEach((e) => { const t = Date.parse(e && e.timestamp); if (!isNaN(t) && (!ev0 || t < ev0)) ev0 = t; });
      let ofd = 0; (o.trackingEvents || []).forEach((e) => { const t = Date.parse(e && e.timestamp), x = String((e && e.status) || '') + ' ' + String((e && e.description) || ''); if (!isNaN(t) && t > ofd && /out.?for.?(del|ret|rto)/i.test(x) && /rto|return/i.test(x)) ofd = t; });   // out for delivery back to US
      const ca = Date.parse(o.createdAt || o.created_at || o.orderDate || o.order_date || '') || 0;
      out[String(o.awb)] = { status: o.status, courier: o.courier, orderNumber: o.orderNumber, id: o.id, ev, evLoc: el ? el[1] : '', ev0, ca, ofd, rc: r2(num((o.shipment || {}).rto_charge || o.rto_charge || o.rtoCharge || 0)) }; });
    if (rows.length < 100 || page >= num(r.json.totalPages)) break;
    await sleep(150);
  }
  return out;
}

async function cancel(awbOrId) {
  const r = await api('POST', '/shipments/' + encodeURIComponent(awbOrId) + '/cancel', { reason: 'Cancelled by seller', cancelType: 'order' });
  return { ok: r.status === 200 && r.json && r.json.success !== false, msg: msg(r) };
}

/* one label PDF (bytes) per AWB */
async function label(awb) {
  const r = await api('POST', '/shipments/labels/bulk', { awbs: [String(awb)], format: 'THERMAL' }, true);
  return r.buf && r.buf.slice(0, 4).toString() === '%PDF' ? r.buf : null;
}

module.exports = { has, api, rates, book, cancel, label, updatedSince, findOrder, bucket, stWord, isAmz, hubFor };
