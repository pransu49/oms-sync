try { require('./fb-meter'); } catch (e) {} // Firebase usage meter (counts only)
// packing-alerts.js - Telegram updates for the packing team (page /pages/packing), 3 times a day:
// parcels packed by each packer, and Amazon parcels that have an AWB but were not scanned yet.
// Group: make a Telegram group with "Packing" in its name and add the bot AIKM_OPS_ALERTS_bot. This robot finds the group
// by itself (within 24 h of adding the bot) and remembers it in main aikm_admin/packAlerts. No group yet = the owner's own chat.
// Started by the OMS sync (every ~10 min) because GitHub's own timer often skips; the workflow gate lets only the 3 time slots through and
// packAlerts.sent makes sure each slot is sent once. Firebase: ~45 main reads + 3 writes + 3 OMS reads a day. No buyer names, phones or addresses are read or sent.
const ymd = (d) => d.replace(/-/g, '');
const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

// logs: [{ date, entries: { awb: {a,p,s,t} } }], ready: [{ awb }], packers: names, tables: {1:name}
function build({ today, hour, logs, ready, packers, tables, esc, LINE }) {
  const all = {}, now = {};
  logs.forEach((l) => Object.values(l.entries).forEach((x) => {
    if (!all[x.a] || x.t < all[x.a].t) all[x.a] = x;
  }));
  logs.filter((l) => l.date === today).forEach((l) => Object.values(l.entries).forEach((x) => { if (all[x.a] === x) now[x.a] = x; }));
  const list = Object.values(now), by = {};
  Object.values(tables || {}).concat(packers || []).forEach((n) => { if (n) by[n] = 0; });
  list.forEach((x) => { by[x.p] = (by[x.p] || 0) + 1; });
  const left = [...new Set((ready || []).map((o) => String(o.awb || '').trim().toUpperCase().replace(/\s+/g, '')).filter(Boolean))].filter((a) => !all[a]);
  if (!list.length) return null; // nobody scanned today (holiday, or the page is not in use): stay quiet
  const last = Math.max(...list.map((x) => x.t));
  const time = new Date(last).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });
  const out = [hour >= 18 ? '📦 <b>Packing - day end</b>' : '📦 <b>Packing update</b>', LINE, `Packed today: <b>${list.length}</b>`];
  Object.entries(by).sort((a, b) => b[1] - a[1]).forEach(([n, c]) => out.push(`   ${esc(n)}: <b>${c}</b>`));
  out.push(`Last scan: ${time}`);
  if (left.length) {
    out.push('', `⚠️ <b>${left.length} Amazon parcel${left.length > 1 ? 's' : ''} not scanned yet</b>`);
    left.slice(0, 10).forEach((a) => out.push(`   ${esc(a)}`));
    if (left.length > 10) out.push(`   and ${left.length - 10} more`);
    out.push(hour >= 18 ? 'Please check these parcels before you leave.' : 'Please pack and scan these today.');
  } else out.push('', '✅ All Amazon parcels with a label are scanned.');
  return out.join('\n');
}

async function findGroup(token) {
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/getUpdates?limit=100&allowed_updates=${encodeURIComponent('["message","my_chat_member","channel_post"]')}`);
    const j = await r.json(); let id = '';
    for (const u of j.result || []) {
      const c = (u.message || u.channel_post || u.my_chat_member || {}).chat;
      if (c && c.type !== 'private' && /packing/i.test(c.title || '')) id = String(c.id);
    }
    return id;
  } catch (e) { console.log('Group search failed:', e.message); return ''; }
}

async function main() {
  const admin = require('firebase-admin');
  const routes = require('./telegram-routes.json'); // same object telegram.js uses
  const { notify, istNow, esc, LINE } = require('./telegram');
  const app = (env, name) => admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env[env])) }, name).firestore();
  const db = app('FIREBASE_SERVICE_ACCOUNT', 'main'), oms = app('FIREBASE_SERVICE_ACCOUNT_OMS', 'oms');
  const col = db.collection('aikm_admin'), { date: today, hour } = istNow();
  const force = process.env.FORCE === 'true', slot = slotOf(new Date(Date.now() + 5.5 * 3600e3));
  if (!force && !slot) { console.log('Not a message time.'); return; }
  const state = await col.doc('packAlerts').get(), key = `${today}-${slot}`;
  if (!force && (state.data() || {}).sent === key) { console.log('Already sent for this time.'); return; }
  const refs = [col.doc('packSettings')];
  const days = [0, 1, 2, 3].map((n) => addDays(today, -n));
  days.forEach((d) => [1, 2, 3].forEach((s) => refs.push(col.doc(`packLog_${ymd(d)}_S${s}`))));
  const [set, ...docs] = await db.getAll(...refs);
  const logs = docs.filter((d) => d.exists).map((d) => {
    const entries = {};
    Object.entries(d.data().e || {}).forEach(([k, v]) => { try { entries[k] = JSON.parse(v); } catch (e) { /* skip a broken row */ } });
    return { date: d.data().d, entries };
  });
  const ready = ((await oms.collection('aikm_admin').doc('omsReadyToConfirm').get()).data() || {}).orders || [];
  const old = (state.data() || {}).chat || '', chat = (await findGroup(process.env.TELEGRAM_BOT_TOKEN)) || old;
  if (chat) routes.packing = chat;
  if (chat && chat !== old) {
    await state.ref.set({ chat }, { merge: true });
    await notify('✅ <b>Connected</b>\nPacking updates will come to this group.', { html: true, cat: 'packing' });
  }
  const text = build({ today, hour, logs, ready, packers: (set.data() || {}).packers, tables: (set.data() || {}).tables, esc, LINE });
  if (!text) { console.log('No scans today - nothing sent.'); return; }
  if (!(await notify(text, { html: true, cat: 'packing' }))) throw new Error('Telegram message was not sent');
  if (!force) await state.ref.set({ sent: key }, { merge: true });
}

// the 3 messages of the day (IST): from 1 pm, 4 pm and 7:30 pm
function slotOf(d) {
  const h = d.getUTCHours(), m = d.getUTCMinutes(); // d is already shifted to IST
  return h === 13 || h === 16 ? String(h) : h === 19 && m >= 30 ? '19' : '';
}

module.exports = { build, slotOf };
if (require.main === module) main().then(() => process.exit(0)).catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
