// Backup starter for ship jobs (owner 9 Dec 2026: 272-order job saved by the console at 17:22 IST, but the console's
// "start the robot" call to GitHub never arrived - the job sat in "Waiting for the server..." until started by hand).
// Every ProShip run started by the OMS sync (~every 10 min) runs this first: a console job still "queued" 2+ minutes after
// it was saved (and not older than 12 h) with NO ProShip ship run queued/running is started here. One job per run.
// Safe to repeat: proship.js ship handles a job only while it is "queued" and skips orders that already have an AWB.
// Firebase: 5 reads per run (~720/day main project), 1 write only when a job is started.
const admin = require('firebase-admin');
const db = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) }).firestore();
const gh = (p, o = {}) => fetch('https://api.github.com/repos/' + process.env.GITHUB_REPOSITORY + p,
  Object.assign({}, o, { headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' } }));
(async () => {
  const now = Date.now();
  const q = await db.collection('proshipJobs').orderBy('createdAt', 'desc').limit(5).get();
  const ms = (v) => (v && v.toMillis ? v.toMillis() : 0);
  const stuck = q.docs.filter((d) => { const j = d.data(), t = ms(j.createdAt);
    return j.status === 'queued' && t && now - t > 120000 && now - t < 12 * 3600e3 && !(ms(j.pickedAt) && now - ms(j.pickedAt) < 30 * 60e3); });
  if (!stuck.length) { console.log('PICKUP: no stuck ship jobs'); return; }
  for (const s of ['queued', 'in_progress', 'waiting', 'pending']) {
    const r = await (await gh(`/actions/workflows/proship.yml/runs?event=workflow_dispatch&status=${s}&per_page=5`)).json();
    if ((r.workflow_runs || []).length) { console.log(`PICKUP: ${stuck.length} job(s) waiting, but a ProShip run is ${s} - next time`); return; }
  }
  const d = stuck[stuck.length - 1];   // oldest stuck job first
  const r = await gh('/actions/workflows/proship.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: { mode: 'ship', job_id: d.id } }) });
  console.log(`PICKUP: started stuck job ${d.id} (${d.get('count')} orders, saved ${Math.round((now - ms(d.get('createdAt'))) / 60000)} min ago) -> GitHub ${r.status}`);
  if (r.status === 204) await d.ref.set({ pickedAt: admin.firestore.FieldValue.serverTimestamp(), step: 'Started by the backup robot (the console could not start it)' }, { merge: true });
})().catch((e) => { console.error(e); process.exit(1); });
