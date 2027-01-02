// Cancelled AWBs for the Packing Scan page (owner 2 Jan 2027, "it is scanning cancelled shipments").
// ONE small doc main aikm_admin/packCancel { o: JSON [AWB] = order cancelled in OMS Guru, c: JSON {AWB: first seen ms} = booking cancelled at the courier }.
// The packing page listens to it, so a cancellation reaches the packers as soon as a robot sees it. AWB numbers only, no buyer data.
// Firebase (main): sync.js 1 read per run + a write only when the list changed; proship.js 1 read per run that changes proshipIndex + a write only when changed.
const KEEP = 20 * 864e5;
const norm = (s) => String(s || '').trim().toUpperCase().replace(/\s+/g, '');
const ref = (db) => db.collection('aikm_admin').doc('packCancel');
const parse = (s, d) => { try { return JSON.parse(s) || d; } catch (e) { return d; } };

function omsList(orders) { const m = {}; orders.forEach((o) => { const a = norm(o.awb); if (a && /cancel/i.test(o.status || '')) m[a] = 1; }); return Object.keys(m).sort(); }
// old = earlier list (an order booked again overwrites its cancelled AWB in proshipIndex, so it is remembered here)
function courList(idx, old, now) {
  const live = {}, next = {};
  Object.values(idx).forEach((v) => { if (v && v.a && v.s !== 'cancelled') live[norm(v.a)] = 1; });
  Object.keys(old).forEach((a) => { if (!live[a] && old[a] > now - KEEP) next[a] = old[a]; });
  Object.values(idx).forEach((v) => { const a = v && v.a && norm(v.a); if (a && v.s === 'cancelled' && !live[a] && !next[a] && (v.t || 0) > now - KEEP) next[a] = now; });
  return Object.keys(next).sort().reduce((m, a) => { m[a] = next[a]; return m; }, {});
}
async function saveOms(db, orders) {
  const d = await ref(db).get(), list = omsList(orders), js = JSON.stringify(list);
  if ((d.exists && d.get('o')) === js) return console.log(`PACK CANCEL - OMS: ${list.length} cancelled AWBs, no change.`);
  await ref(db).set({ o: js, oAt: Date.now() }, { merge: true }); console.log(`PACK CANCEL - OMS: ${list.length} cancelled AWBs saved.`);
}
let last = null;
async function saveCourier(db, idx) {
  if (last === null) { const d = await ref(db).get(); last = (d.exists && d.get('c')) || ''; }
  const m = courList(idx, parse(last || '{}', {}), Date.now()), js = JSON.stringify(m);
  if (js === last) return;
  await ref(db).set({ c: js, cAt: Date.now() }, { merge: true }); last = js; console.log(`PACK CANCEL - courier: ${Object.keys(m).length} cancelled AWBs saved.`);
}
module.exports = { saveOms, saveCourier, omsList, courList };
