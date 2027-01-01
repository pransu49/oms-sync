// Read-only (owner 1 Jan 2027): why is "Not handed to courier" low? Counts every kind of never-handed-over order. Counts only, no buyer data.
const admin = require('firebase-admin');
const cert = (v) => admin.credential.cert(JSON.parse(process.env[v]));
const main = admin.initializeApp({ credential: cert('FIREBASE_SERVICE_ACCOUNT') }, 'main').firestore();
const oms = admin.initializeApp({ credential: cert('FIREBASE_SERVICE_ACCOUNT_OMS') }, 'oms').firestore();
const PICKUP = /ORDER_PLACED|PICKUP_PENDING|OUT_FOR_PICKUP|AWB_REGISTERED|MANIFEST|BOOKED|PICKUP_SCHEDULED|READY_TO_SHIP|PICKUP_FAIL|NOT_PICKED|PICKUP_EXCEPTION|^PENDING|COURIER_ASSIGNED|^NEW$/;
const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const iso = (d) => { d = String(d || ''); if (/^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10); let m = d.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; const t = Date.parse(d + ' UTC'); return t ? new Date(t).toISOString().slice(0, 10) : ''; };
const inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
(async () => {
  const idx = JSON.parse((await main.collection('aikm_admin').doc('proshipIndex').get()).get('data') || '{}');
  const db = {}; (await main.collection('deliverByIndex').get()).forEach((d) => Object.assign(db, (d.data() || {}).orders || {}));
  const ref = new Set(((await oms.collection('aikm_admin').doc('omsRefundOrders').get()).data() || {}).orders?.map((o) => o.o) || []);
  const A = {};
  Object.entries(idx).forEach(([id, v]) => {
    if (!/^\d{3}-\d{7}-\d{7}$/.test(id) || !v) return;
    const st = String(v.st || '').toUpperCase().replace(/[\s-]+/g, '_');
    if (v.s === 'cancelled') { inc(A, 'AWB cancelled (booking cancelled)'); return; }
    if (v.s === 'ok' && PICKUP.test(st)) {
      const d = db[id]; const via = v.g === 'L' ? 'Lorrigo' : 'ProShip';
      if (!d) inc(A, `pickup pending - NO Deliver By date (${via})`);
      else if (today > d) inc(A, `pickup pending - Deliver By PASSED (${via})` + (ref.has(id) ? ' [on refund list]' : ' [NOT on list]'));
      else inc(A, `pickup pending - Deliver By not passed yet (${via})`);
      inc(A, 'status word: ' + st);
    }
  });
  // OMS: Amazon self-ship lines still New / Ready to ship, no AWB, SLA passed
  const O = {}, seen = {};
  (await oms.collection('aikm_admin').doc('omsOrders').collection('chunks').get()).forEach((d) => (d.data().orders || []).forEach((o) => {
    const id = String(o.channelOrderId || '').replace(/^[`'\s]+/, ''); if (!/amazon/i.test(o.channel || '') || /fba/i.test(o.channel) || seen[id]) return; seen[id] = 1;
    const st = String(o.status || '').trim(), sla = iso(o.slaDate), aw = String(o.awb || '').trim(), pi = idx[id];
    const live = pi && pi.s !== 'cancelled';
    inc(O, 'OMS status ' + st);
    if (!live && !aw && /^(new|ready to ship|packed|pending|confirmed)$/i.test(st)) inc(O, sla && sla < today ? 'NEVER BOOKED, SLA passed' : 'never booked, SLA not passed / none');
    if (pi && pi.s === 'cancelled' && !aw) inc(O, 'AWB cancelled & no other AWB - OMS ' + st);
  }));
  console.log('IDX', JSON.stringify(A, null, 0));
  console.log('OMS', JSON.stringify(O, null, 0));
  console.log('DB orders', Object.keys(db).length, 'refund list orders', ref.size);
})().catch((e) => { console.error(e.message); process.exit(1); });
