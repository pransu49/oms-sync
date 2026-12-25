/**
 * Free-quota brake for the SP-API Firebase project noworry-b7d56 (owner 25 Dec 2026: "fix it under free quota limit, and cut down
 * the reads when the quota is going to exceed"). Billing is OFF, so Google blocks the project for the rest of the day once it passes
 * 50,000 reads / 20,000 writes / 20,000 deletes ("RESOURCE_EXHAUSTED: Quota exceeded"; the day resets at midnight US Pacific = 1:30 PM IST).
 *
 * Every robot that uses this project adds its own count at the end of its run (fb-meter.js / spapi-sync.js write .fbmeter.jsonl,
 * the workflow's last step runs tools/quota-flush.js) into ONE doc spapiSnapshots/_quota {day, r, w, d, runs, at}.
 * Robots read that doc at the start (1 read) and slow down:
 *   save  (robot reads >= SAVE_R or writes/deletes >= SAVE_W): read-only checks skip, Amazon syncs run every 30 min, full sync every 2 h
 *   stop  (robot reads >= STOP_R or writes/deletes >= STOP_W): only one Amazon sync per account per hour (stock push), checks skip
 * Browser reads (Amazon page, dashboards) are NOT counted here, so the limits leave ~12,000 reads for them. QUOTA_GUARD=off disables it.
 */
const SAVE_R = 30000, STOP_R = 38000, SAVE_W = 13000, STOP_W = 16500;
const dayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
async function spapiQuota(db) {
  const off = { r: 0, w: 0, d: 0, level: 'ok', day: dayKey() };
  if (String(process.env.QUOTA_GUARD || 'on') === 'off') return off;
  try {
    const s = await db.collection('spapiSnapshots').doc('_quota').get();
    const q = s.exists ? s.data() : {};
    if (q.day !== dayKey()) return off;
    const r = q.r || 0, w = Math.max(q.w || 0, q.d || 0);
    const level = r >= STOP_R || w >= STOP_W ? 'stop' : r >= SAVE_R || w >= SAVE_W ? 'save' : 'ok';
    console.log(`Free quota today (robots, SP-API project): ${r} reads · ${q.w || 0} writes · ${q.d || 0} deletes -> ${level === 'ok' ? 'normal' : level.toUpperCase() + ' mode'}`);
    return { r, w: q.w || 0, d: q.d || 0, level, day: q.day };
  } catch (e) { console.warn('Quota check skipped:', e.message || e); return off; }
}
module.exports = { spapiQuota, dayKey, SAVE_R, STOP_R, SAVE_W, STOP_W };
