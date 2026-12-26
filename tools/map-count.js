// (owner 26 Dec 2026 "show me count that need mapping"): per account, live self-ship listings by mapping state.
// AUTO GO-LIVE (owner 27 Dec 2026, "when all listings get mapped then make it live"): with env GO_LIVE=on (daily schedule) it sends a
// Telegram progress line and, once NO live self-ship listing is left without a mapping or a Live / Stop choice, switches stock control
// live ONCE: aikm_admin/vendorStock {ctlLive:true, stopLive:true, liveAt, liveBy:'auto-all-mapped'}. Hand run = counts only.
// Reads main listingIndex x5 + spapiAsinLotsMap(+2) + vendorStock = 8 reads. Prints counts only.
const admin = require('firebase-admin');
const db = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }).firestore();
const ACCTS = ['sastastore', 'praso', 'vishal', 'munda', 'aikm'];
(async () => {
  const A = db.collection('aikm_admin');
  const [m1, m2, vs] = await Promise.all([A.doc('spapiAsinLotsMap').get(), A.doc('spapiAsinLotsMap2').get(), A.doc('vendorStock').get()]);
  const map = Object.assign({}, (m1.exists && m1.data().map) || {}, (m2.exists && m2.data().map) || {});
  const VD = (vs.exists && vs.data()) || {}, V = VD.s || {}, X = VD.x || {};
  const tot = {};
  for (const acc of ACCTS) {
    const d = (await db.collection('listingIndex').doc(acc).get()).data() || {};
    let nx = {}, ax = {}; try { nx = JSON.parse(d.nx || '{}'); } catch (e) {} try { ax = JSON.parse(d.ax || '{}'); } catch (e) {}
    const r = { todo: 0, live: 0, single: 0, pack: 0, vendor: 0, none: 0, noneSold30: 0, noneUnits30: 0, noneStock: 0, vendorMark: 0, fba: 0 };
    const seen = new Set();
    for (const [sku, s] of Object.entries(d.skus || {})) {
      const a = s && s.a; if (!a) continue;
      if (nx[sku] && nx[sku][3]) { r.fba++; continue; }
      r.live++;
      const m = map[a] || map[String(a).toUpperCase()];
      if (V[a]) r.vendorMark++;
      if (!m) {
        r.none++; if ((Number(s.q) || 0) > 0) r.noneStock++; if (!V[a] && !X[a]) r.todo++;
        const u = ax[a] ? Number(ax[a][4]) || 0 : 0;
        if (!seen.has(a)) { seen.add(a); if (u > 0) { r.noneSold30++; r.noneUnits30 += u; } }
      } else if (m.vendorName && String(m.vendorName).toUpperCase() !== 'LOTS') r.vendor++;
      else if (m.code && !(Array.isArray(m.parts) && m.parts.length > 1) && !(Number(m.qty) > 1)) r.single++;
      else r.pack++;
    }
    console.log(`MAPCOUNT ${acc} ${JSON.stringify(r)}`);
    Object.entries(r).forEach(([k, v]) => { tot[k] = (tot[k] || 0) + v; });
  }
  console.log(`MAPCOUNT TOTAL ${JSON.stringify(tot)}`);
  if (process.env.GO_LIVE === 'on') {
    const tg = (t) => process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID ? fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text: t }) }).catch(() => {}) : Promise.resolve();
    if (VD.ctlLive && VD.stopLive) { console.log('GOLIVE already live'); }
    else if ((tot.live || 0) > 100 && (tot.todo || 0) === 0) {
      await A.doc('vendorStock').set({ ctlLive: true, stopLive: true, liveAt: Date.now(), liveBy: 'auto-all-mapped' }, { merge: true });
      console.log('GOLIVE switched ON');
      await tg(`✅ Stock control is LIVE - all ${tot.live} self-ship listings are linked. Staff now see Auto / Live / Stop in the Inventory tab, and Stop sets 0 on every account.`);
    } else {
      console.log(`GOLIVE waiting - ${tot.todo} listings still to link`);
      await tg(`🔗 Stock control: ${tot.todo} of ${tot.live} self-ship listings still need linking (or a Live / Stop choice). It goes live by itself at 0. Link them on /pages/amazon?stockctl=1 → Inventory → Not linked.`);
    }
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
