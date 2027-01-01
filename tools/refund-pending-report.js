// Read-only: refund pending orders that were NEVER handed to the courier + RTO / lost shipments, date-wise + summary
// (owner 1 Jan 2027). Same rules as the Bulk Refund screen (verdict() in console/refund-tab.js). ~5 OMS reads + 1 main read.
// Prints counts + amounts only (no buyer data, public repo).
const admin = require('firebase-admin');
const cert = (v) => admin.credential.cert(JSON.parse(process.env[v]));
const oms = admin.initializeApp({ credential: cert('FIREBASE_SERVICE_ACCOUNT_OMS') }, 'oms').firestore();
const main = admin.initializeApp({ credential: cert('FIREBASE_SERVICE_ACCOUNT') }, 'main').firestore();
const NOT_PICKED = /pickup|order[ _]placed|awb[ _]registered|manifest|booked|created|^new$|not[ _]picked|ready[ _]to[ _]ship/i;
const ACC = [[/sasta/i, 'Sasta Store'], [/praso/i, 'Praso'], [/vishal/i, 'Vishal'], [/munda/i, 'Munda'], [/aikm/i, 'AIKM Pharma']];
const acc = (a) => (ACC.find(([r]) => r.test(a || '')) || [0, a || '?'])[1];
const isoDay = (d) => { const t = Date.parse(String(d || '') + (/\d{4}$/.test(String(d || '')) ? ' UTC' : '')); return t ? new Date(t).toISOString().slice(0, 10) : String(d || '').slice(0, 10); };
const g = async (db, d) => { const x = await db.collection('aikm_admin').doc(d).get(); return x.exists ? x.data() : {}; };
(async () => {
  const [list, ver, chk, log, scan] = await Promise.all(['omsRefundOrders', 'refundVerify', 'refundChecks', 'refundLog', 'returnScans'].map((d) => g(oms, d)));
  let up = {}; try { up = await g(main, 'refundUpload'); } catch (e) {}
  const v = ver.v || {}, api = chk.orders || {}, scans = scan.s || {};
  const upRef = {}; Object.values(up.accts || {}).forEach((a) => Object.assign(upRef, a.orders || {}));
  const robotDone = new Set((log.entries || []).filter((e) => e.status === 'done' && !e.probe).map((e) => e.i));
  // one row per ORDER (lines summed)
  const ord = {};
  (list.orders || []).forEach((o) => {
    const x = ord[o.o] || (ord[o.o] = { o: o.o, a: acc(o.a), d: isoDay(o.d), nb: o.nb, amt: 0, lines: [], db: o.db || '', nd: o.nd || '' });
    x.amt += ((+o.p || 0) + (+o.s || 0)) * (+o.q || 1); x.lines.push(o.i);
  });
  const kind = (x) => {
    const w = v[x.o];
    if (x.lines.some((i) => robotDone.has(i)) || api[x.o] || upRef[x.o] || (w && w.rf > 0)) return 'refunded';
    if (w && w.az === 'Canceled') return 'cancelled';
    if (!w) return scans[x.o] ? 'rto_back' : x.nb === 'late' ? 'notpicked' : x.nb === 'rto_delivered' ? 'rto_back' : x.nb === 'rto' ? 'rto_way' : x.nb === 'lost' ? 'lost' : 'other';
    if (scans[x.o]) return 'rto_back';
    if (w.ps === 'ok' && NOT_PICKED.test(String(w.pst || ''))) return 'notpicked';
    return { rto_delivered: 'rto_back', rto: 'rto_way', lost: 'lost', delivered: 'delivered', ok: 'transit', cancelled: 'bookcancel', none: 'norecord', before: 'norecord' }[w.ps] || 'norecord';
  };
  const K = ['notpicked', 'bookcancel', 'rto_back', 'rto_way', 'lost', 'transit', 'norecord', 'delivered', 'refunded', 'cancelled', 'other'];
  const rows = Object.values(ord).map((x) => Object.assign(x, { k: kind(x) }));
  const add = (m, key, x) => { const r = m[key] || (m[key] = {}); r[x.k] = r[x.k] || [0, 0]; r[x.k][0]++; r[x.k][1] += x.amt; };
  const byDay = {}, byAcc = {}, tot = {};
  rows.forEach((x) => { add(byDay, x.d || 'no date', x); add(byAcc, x.a, x); add(tot, 'all', x); });
  console.log('LIST', JSON.stringify({ at: list.at && list.at.toDate ? list.at.toDate().toISOString() : '', verAt: (ver.live || {}).updatedAt || '', orders: rows.length, lines: (list.orders || []).length }));
  console.log('KEYS', K.join(','));
  const line = (tag, key, r) => console.log(tag, key, K.map((k) => (r[k] ? r[k][0] + ':' + Math.round(r[k][1]) : '0:0')).join(','));
  line('TOTAL', 'all', tot.all || {});
  Object.keys(byAcc).sort().forEach((k) => line('ACC', k.replace(/\s/g, '_'), byAcc[k]));
  Object.keys(byDay).sort().forEach((k) => line('DAY', k, byDay[k]));
  // also by RTO / status date for the RTO ones
  const byNd = {}; rows.filter((x) => /rto/.test(x.k)).forEach((x) => add(byNd, x.nd || 'no date', x));
  Object.keys(byNd).sort().forEach((k) => line('RTODAY', k, byNd[k]));
})().catch((e) => { console.error(e); process.exit(1); });
