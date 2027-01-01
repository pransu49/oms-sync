// rto-report.js - "RTO by courier" (owner 31 Dec 2026, "how many shipments get RTO delivered from couriers ... also Amazon Easy Ship").
// Pure rules only (no network), used by proship.js mode `rtoreport` and spapi-sync.js writeRtoSource(). No buyer data anywhere.
// One parcel -> one result: P not picked up / cancelled (not counted) · O moving · D delivered · W RTO on the way back · B RTO delivered to us · L lost / damaged
const NOT_PICKED = /ORDER_PLACED|PICKUP_PENDING|OUT_FOR_PICKUP|AWB_REGISTERED|MANIFEST|BOOKED|PICKUP_SCHEDULED|PICKUP_FAIL|PICKUP_EXCEPTION|PICKUP_ERROR|NOT_PICKED|READY_TO_SHIP|COURIER_ASSIGNED|^PENDING|^NEW$|UNPROCESSED|^CREATED/;
function codeOf(status) {
  const u = String(status || '').toUpperCase().replace(/[\s-]+/g, '_');
  if (!u || /CANCEL/.test(u)) return 'P';
  if (/^RTO_?DELIVERED/.test(u)) return 'B';
  if (/^RTO/.test(u)) return 'W';
  if (/^(LOST|DAMAGED|DESTROYED)/.test(u)) return 'L';
  if (u === 'DELIVERED') return 'D';
  return NOT_PICKED.test(u) ? 'P' : 'O';
}
// Amazon Easy Ship status (EasyShipShipmentStatus)
function codeEs(status) {
  const u = String(status || '').toUpperCase().replace(/[\s_-]+/g, '');
  if (u === 'DELIVERED') return 'D';
  if (u === 'RETURNEDTOSELLER') return 'B';
  if (/^(RETURNINGTOSELLER|UNDELIVERABLE|REJECTEDBYBUYER)/.test(u)) return 'W';
  if (/^(LOST|DAMAGED)/.test(u)) return 'L';
  if (!u) return 'U';                                        // Amazon status not read yet (spapi-sync refreshEasyShip fills it)
  if (/^(PENDING|LABELCANCEL)/.test(u)) return 'P';
  return 'O';
}
function courierName(c) {
  const s = String(c || '').trim();
  if (/easy ?ship/i.test(s)) return 'Amazon Easy Ship';
  if (/amazon|\bats\b|\bamz\b/i.test(s)) return 'Amazon Shipping (ATS)';
  const known = [[/xpress ?bees/i, 'Xpressbees'], [/delhivery/i, 'Delhivery'], [/shadow ?fax/i, 'Shadowfax'], [/ekart/i, 'Ekart'], [/blue ?dart/i, 'Blue Dart'], [/dtdc/i, 'DTDC'], [/ecom/i, 'Ecom Express']];
  for (const [re, n] of known) if (re.test(s)) return n;
  return s.slice(0, 30) || 'Not known';
}
const VIA = { P: 'ProShip', L: 'Lorrigo', E: 'Easy Ship' };
// rows / del: [order, awb, courier, acc, via, booked day, code, end day, RTO charge, accepted, end time, last place, order value Rs, courier's own status word,
//              time of the last "out for delivery" scan on the way back (ms, 0 = none), 1 = reached our city hub]
// parcels: [{o order, a awb, c courier, ac account label, v via, d booked day, k code, e end day, rc charge}]; got(order) = accepted back in our warehouse
// days = per day the parcel ENDED: [day, acc, courier, via, delivered to buyer, RTO delivered]; del = parcels delivered to buyers since `delFrom` (7 days)
function build(parcels, got, delFrom) {
  const acc = [], cour = [], ix = (l, x) => { let i = l.indexOf(x); if (i < 0) i = l.push(x) - 1; return i; }, ag = {}, rows = [], unk = {}, dy = {}, del = [];
  parcels.forEach((p) => {
    if (p.k === 'P' || !p.d) return;
    const a = ix(acc, p.ac || '?'); if (p.k === 'U') { unk[p.ac] = (unk[p.ac] || 0) + 1; return; }
    const c = ix(cour, courierName(p.c)), key = [p.d, a, c, p.v].join('|');
    const g = ag[key] || (ag[key] = [p.d, a, c, p.v, 0, 0, 0, 0, 0]);          // [day, acc, courier, via, shipped, delivered, way, back, lost]
    g[4]++; if (p.k === 'D') g[5]++; else if (p.k === 'W') g[6]++; else if (p.k === 'B') g[7]++; else if (p.k === 'L') g[8]++;
    if ((p.k === 'D' || p.k === 'B') && p.e) { const dk = [p.e, a, c, p.v].join('|'), x = dy[dk] || (dy[dk] = [p.e, a, c, p.v, 0, 0]); x[p.k === 'D' ? 4 : 5]++;
      if (p.k === 'D' && delFrom && p.e >= delFrom) del.push([p.o, p.a || '', c, a, p.v, p.d, 'D', p.e, 0, 0, p.tm || '', p.lo || '', p.am || 0, p.st || '']); }
    if (p.k === 'W' || p.k === 'B') rows.push([p.o, p.a || '', c, a, p.v, p.d, p.k, p.e || '', p.rc > 0 ? Math.round(p.rc * 100) / 100 : 0, got(p.o) ? 1 : 0, p.tm || '', p.lo || '', p.am || 0, p.st || '', p.k === 'W' ? p.of || 0 : 0, p.k === 'W' && p.hb ? 1 : 0]);
  });
  rows.sort((x, y) => (x[5] < y[5] ? 1 : x[5] > y[5] ? -1 : 0));
  return { acc, cour, agg: Object.values(ag), rows, unk, days: Object.values(dy), del };
}
module.exports = { codeOf, codeEs, courierName, build, VIA };
