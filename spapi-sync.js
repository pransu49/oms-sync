process.env.FBMETER_NOJSONL = '1'; require('./fb-meter');   // FBBYTES download sizes only - this file keeps its own quota counter
const SellingPartnerAPI = require('amazon-sp-api');
const admin = require('firebase-admin');

const spaApp = admin.initializeApp(
  { credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_SPAPI)) },
  'spaApp'
);
const db = spaApp.firestore();
db.settings({ ignoreUndefinedProperties: true });

const mainApp = admin.initializeApp(
  { credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) },
  'mainApp'
);
const dbMain = mainApp.firestore();
// ── Firebase usage meter (owner 12 Nov 2026: "ensure all syncs stay under free limits") ──
// Counts reads / writes / deletes per Firebase project in this run and prints one line at the end:
// "FIREBASE OPS spapi r=.. w=.. d=.. | main r=.. w=.. d=..". Counting only - nothing extra is read or written.
const FB_OPS = { spapi: { r: 0, w: 0, d: 0 }, main: { r: 0, w: 0, d: 0 } }, FB_COL = {};
(function meter() {
  const F = admin.firestore, isMain = (fs) => fs === dbMain;
  const tally = (fs, col, op, n = 1) => { const p = isMain(fs) ? 'main' : 'spapi'; FB_OPS[p][op] += n; const k = `${p}:${col}:${op}`; FB_COL[k] = (FB_COL[k] || 0) + n; };
  const colOf = (ref) => { try { return String(ref.path || '').split('/')[0] || (ref._queryOptions && ref._queryOptions.collectionId) || '?'; } catch (e) { return '?'; } };
  const DR = F.DocumentReference.prototype, Q = F.Query.prototype, WB = F.WriteBatch.prototype;
  const wrap = (proto, name, fn) => { const o = proto[name]; proto[name] = function (...a) { try { fn(this, a); } catch (e) {} return o.apply(this, a); }; };
  ['set', 'update', 'create'].forEach((m) => wrap(DR, m, (ref) => tally(ref.firestore, colOf(ref), 'w')));
  wrap(DR, 'delete', (ref) => tally(ref.firestore, colOf(ref), 'd'));
  const oQ = Q.get; Q.get = function (...a) { const q = this; return oQ.apply(this, a).then((snap) => { try { tally(q.firestore, (q._queryOptions && q._queryOptions.collectionId) || '?', 'r', Math.max(1, snap.size)); } catch (e) {} return snap; }); };
  ['set', 'update', 'create'].forEach((m) => wrap(WB, m, (b, a) => tally(a[0].firestore, colOf(a[0]), 'w')));
  wrap(WB, 'delete', (b, a) => tally(a[0].firestore, colOf(a[0]), 'd'));
  const oGetAll = F.Firestore.prototype.getAll;
  if (oGetAll) F.Firestore.prototype.getAll = function (...a) { const fs = this; a.filter((x) => x && x.path).forEach((x) => tally(fs, colOf(x), 'r')); return oGetAll.apply(this, a); };
  process.on('exit', () => {
    try { require('fs').appendFileSync('.fbmeter.jsonl', JSON.stringify({ p: 'spapi', r: FB_OPS.spapi.r, w: FB_OPS.spapi.w, d: FB_OPS.spapi.d }) + '\n'); } catch (e) {}   // free-quota counter (quota.js)
    console.log(`FIREBASE OPS ${process.env.ACCOUNT_LABEL || 'praso'} ${process.env.SYNC_MODE || 'full'} | spapi r=${FB_OPS.spapi.r} w=${FB_OPS.spapi.w} d=${FB_OPS.spapi.d} | main r=${FB_OPS.main.r} w=${FB_OPS.main.w} d=${FB_OPS.main.d}`);
    console.log('FIREBASE OPS BY COLLECTION ' + Object.entries(FB_COL).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${k}=${n}`).join(' '));
  });
})();

// ── Robot status log (owner 8 Dec 2026, "show what was sent to the robot and what the robot updated - exact status") ──
// Every status the robot writes on a request (price / MRP / GST-HSN / stock / max qty / delete / Add ASIN / new listing) is noted here
// and saved at the end of the run in ONE doc per account: spapiSnapshots/<acct>_actLog {j: JSON [[t, type, id, status, error, detail], ...]}
// (last 7 days, max 800). Shown by the "Robot status" button on the Amazon page. Firebase: +1 read + 1 write per run, ONLY when something happened.
const ACT_LOG = [], ACT_SEEN = new Map();
const ACT_TYPES = { spapiPriceUpdates: 'price', spapiMrpUpdates: 'mrp', spapiHsnUpdates: 'gst', spapiStockUpdates: 'stock', spapiMaxQtyUpdates: 'maxqty',
  spapiListingDeletions: 'delete', spapiAddAsin: 'addasin', spapiNewListingRequests: 'newlisting' };
const ACT_KEYS = ['sku', 'asin', 'barcode', 'name', 'title', 'source', 'oldPrice', 'newPrice', 'livePrice', 'wantPrice', 'mrp', 'newMrp', 'oldMrp', 'seenMrp',
  'taxCode', 'hsnCode', 'hsn', 'gst', 'qty', 'maxQty', 'newSku', 'requestedAt'];
(function actTrack() {
  try {
    const F = admin.firestore, DR = F.DocumentReference.prototype, Q = F.Query.prototype, WB = F.WriteBatch.prototype;
    const typeOf = (ref) => { try { const parts = String(ref.path || '').split('/'); return parts.length === 2 ? ACT_TYPES[parts[0]] : null; } catch (e) { return null; } };
    const ms = (v) => (v && v.toMillis ? v.toMillis() : typeof v === 'number' ? v : v instanceof Date ? v.getTime() : null);
    const remember = (d) => { try { if (d && d.exists && typeOf(d.ref)) ACT_SEEN.set(d.ref.path, d.data()); } catch (e) {} };
    const oQ = Q.get; Q.get = function (...a) { return oQ.apply(this, a).then((snap) => { try { (snap.docs || []).forEach(remember); } catch (e) {} return snap; }); };
    const oD = DR.get; DR.get = function (...a) { return oD.apply(this, a).then((d) => { remember(d); return d; }); };
    const note = (ref, data) => {
      const type = typeOf(ref); if (!type || !data || typeof data !== 'object') return;
      if (type === 'price' && /^robot_/.test(ref.id)) return;   // the robot's own price moves are in "Robot changes"
      let st = typeof data.status === 'string' ? data.status : null;
      if (data.verified === true || data.verified === 'live') st = 'live';
      else if (data.verified === 'not-live') st = 'not_live';
      if (!st) return;
      const prev = ACT_SEEN.get(ref.path);   // same status + same reason as before = nothing new (e.g. "needs cost" re-saved every run)
      if (prev && data.verified === undefined && prev.status === data.status && String(prev.error || '') === String(data.error || '')) return;
      const all = Object.assign({}, prev || {}, data), det = {};
      ACT_KEYS.forEach((k) => { const v = all[k]; if (v == null || v === '') return; det[k] = k === 'requestedAt' ? ms(v) : (typeof v === 'string' ? v.slice(0, 80) : v); });
      const err = data.error && typeof data.error === 'string' ? data.error.slice(0, 240) : '';
      ACT_LOG.push([Date.now(), type, ref.id, st, err, det]);
      ACT_SEEN.set(ref.path, all);
    };
    ['set', 'update'].forEach((m) => { const o = DR[m]; DR[m] = function (...a) { try { note(this, a[0]); } catch (e) {} return o.apply(this, a); }; });
    ['set', 'update'].forEach((m) => { const o = WB[m]; WB[m] = function (...a) { try { note(a[0], a[1]); } catch (e) {} return o.apply(this, a); }; });
  } catch (e) { console.log('Robot status log off:', e.message || e); }
})();
async function flushActLog() {
  if (!ACT_LOG.length) return;
  try {
    const ref = db.collection('spapiSnapshots').doc(`${ACCOUNT_LABEL}_actLog`), cur = await ref.get();
    let old = []; try { old = JSON.parse((cur.exists && cur.get('j')) || '[]'); } catch (e) { old = []; }
    const cut = Date.now() - 7 * 864e5, all = old.concat(ACT_LOG).filter((x) => x[0] >= cut).slice(-800);
    await ref.set({ j: JSON.stringify(all), at: Date.now(), account: ACCOUNT_LABEL });
    console.log(`Robot status log: ${ACT_LOG.length} new step(s) saved (${all.length} kept).`);
  } catch (e) { console.log('Robot status log not saved:', e.message || e); }
}

// ── Quota saver (owner 12 Nov 2026: "ensure all syncs work under free limits") ──
// The page and every robot read the SNAPSHOT (spapiSnapshots), not the old per-item collections spapiInventory /
// spapiOrders / spapiCompetitivePricing. Writing one record per SKU there was pure cost (a bulk price change on Sasta
// = ~1,100 writes per run). Those writes are now skipped; set SPAPI_LEGACY_MIRROR=on in a workflow to bring them back.
const LEGACY_MIRROR = (process.env.SPAPI_LEGACY_MIRROR || 'off').toLowerCase() === 'on';
let LEGACY_SKIPPED = 0;
if (!LEGACY_MIRROR) (function legacyOff() {
  const F = admin.firestore, LEG = /^(spapiInventory|spapiOrders|spapiCompetitivePricing)\//;
  const skip = (ref) => { try { return ref && ref.firestore !== dbMain && LEG.test(ref.path); } catch (e) { return false; } };
  const DR = F.DocumentReference.prototype, WB = F.WriteBatch.prototype;
  ['set', 'update', 'create'].forEach((m) => { const o = DR[m]; DR[m] = function (...a) { if (skip(this)) { LEGACY_SKIPPED++; return Promise.resolve(); } return o.apply(this, a); }; });
  ['set', 'update', 'create'].forEach((m) => { const o = WB[m]; WB[m] = function (ref, ...a) { if (skip(ref)) { LEGACY_SKIPPED++; return this; } return o.call(this, ref, ...a); }; });
  process.on('exit', () => { if (LEGACY_SKIPPED) console.log(`Quota saver: ${LEGACY_SKIPPED} old per-item record write(s) skipped (snapshot has the data).`); });
})();

const MARKETPLACE_ID = 'A21TJRUUN4KGV';

const spClient = new SellingPartnerAPI({
  region: 'eu',
  refresh_token: process.env.SPAPI_REFRESH_TOKEN,
  credentials: {
    SELLING_PARTNER_APP_CLIENT_ID: process.env.SPAPI_CLIENT_ID,
    SELLING_PARTNER_APP_CLIENT_SECRET: process.env.SPAPI_CLIENT_SECRET,
  },
  // "Too fast" retries are done by sp-guard.js (it slows down instead of hammering Amazon).
  options: { auto_request_throttled: false },
});

const ACCOUNT_LABEL = process.env.ACCOUNT_LABEL || 'account1';
// API guard (28 Oct 2026): pauses APIs with no permission, slows down on "too fast", skips SKUs Amazon
// said do not exist, and counts every call. See sp-guard.js. State: spapiSnapshots/<account>_guard.
const apiGuard = require('./sp-guard').createGuard({
  db, docId: `${ACCOUNT_LABEL}_guard`, account: ACCOUNT_LABEL,
  notify: (t) => require('./telegram').notify(t, { html: true, cat: 'system' }),
  isLive: (sku) => inventoryFresh && reportSkus.has(sku),
  tokenTag: require('crypto').createHash('sha256').update(String(process.env.SPAPI_REFRESH_TOKEN || '')).digest('hex').slice(0, 12),
});
apiGuard.wrap(spClient);
// QUICK vs FULL sync
//   quick (every 15 min): write-backs, orders changed since last sync, stock/price/MRP report.
//   full  (hourly Praso / 2-hourly Sasta Store): everything, incl. competitor prices & buy box.
let SYNC_MODE = String(process.env.SYNC_MODE || 'full').toLowerCase() === 'fast' ? 'fast' : 'full';
// A queued full sync is often cancelled by the next quick sync (GitHub keeps only one waiting run), so the
// robot silently skipped hours (21 Oct 2026). Any quick sync now upgrades itself to FULL when the last
// full sync is older than this - the robot can no longer be skipped.
// Firestore record names cannot contain "/" (owner 12 Nov 2026: Munda SKU "MRP-120 Wala/Old-108" crashed the sync).
// "/" -> "%2F" in record names only; SKUs without "/" keep exactly the same record names as before.
const sidSafe = (x) => String(x == null ? '' : x).replace(/\//g, '%2F');
const FULL_DUE_MS = { praso: 55 * 60e3, sastastore: 55 * 60e3, vishal: 55 * 60e3, munda: 55 * 60e3, aikm: 55 * 60e3 };   // owner 21 Oct: robot every hour on both accounts
const RUN_STARTED = Date.now();
let ordersSyncedOk = false;
let deliveryBackfillRun = false;
const skuToAsinMap = {};
const productTypeCache = {};
const changedSkus = new Set();
const pushedTaxSkus = new Map(); // sku -> values we just pushed this run
let inventoryFresh = false;          // true once this run's listings report has been read
const reportSkus = new Set();        // SKUs present in this run's listings report

// ── QUOTA SAVER: compact snapshot ─────────────────────────────────────────────
// Instead of reading every inventory/pricing/order document on every run (and on every
// page open), the full data is kept in a few large "snapshot" documents:
//   spapiSnapshots/<account>_meta              -> which chunks are current
//   spapiSnapshots/<account>_<kind>_<run>_<n>  -> the data (kind = inventory/pricing/orders)
// One sync run now costs ~10 reads instead of thousands; one page open ~10 reads.
// The individual documents are still written (only when changed) so nothing else breaks.
const SNAP = { inventory: {}, pricing: {}, orders: {} };
const SNAP_KINDS = ['inventory', 'pricing', 'orders'];
const SNAP_COL = 'spapiSnapshots';
const ORDERS_WINDOW_DAYS = 90;
const CHUNK_BYTES = 700 * 1024; // Firestore max is 1 MiB per document - stay well under
const SNAP_CACHE_FILE = '.cache/snapshot-copy.json';
let prevSnapMeta = null;
let mrpCheckedAt = null;
// Old FAILED MRP / GST-HSN requests are re-read for a retry at most once a day (owner 10 Dec 2026: Sasta had ~1,475 failed
// GST/HSN requests and every full sync re-read all of them = ~18,000 main-project reads a day -> "Quota exceeded").
let failRetryAt = null, USER_REQ_FIRST = false;
function failRetryDue() {
  if (SYNC_MODE !== 'full' || !USER_REQ_FIRST) return false;
  const last = failRetryAt || (prevSnapMeta && prevSnapMeta.failRetryAt) || 0;
  return Date.now() - last > 24 * 3600e3;
}
let feesPostedAt = null;           // Finance API: fees read up to this time (kept in the snapshot meta doc)            // when verifyMrpPushes last ran (kept in the snapshot meta doc)

function plain(data) {
  const out = {};
  for (const [k, v] of Object.entries(data || {})) {
    out[k] = v && typeof v.toMillis === 'function' ? v.toMillis() : v;
  }
  return out;
}

async function loadSnapshot() {
  const metaDoc = await db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_meta`).get();
  if (metaDoc.exists && metaDoc.data().run) {
    prevSnapMeta = metaDoc.data();
    // Download saver (15 Nov 2026): Google bills Firestore DOWNLOADS. The snapshot is several MB and every run
    // (~380/day over 4 accounts) used to download all of it. Now a copy is kept in a file between runs
    // (GitHub cache, see workflows); it is used only when its run id equals the meta doc's run id (= identical data).
    try {
      const c = JSON.parse(require('fs').readFileSync(SNAP_CACHE_FILE, 'utf8'));
      if (c && c.run === (prevSnapMeta.rev || prevSnapMeta.run) && c.account === ACCOUNT_LABEL && c.snap) {
        SNAP_KINDS.forEach((k) => { Object.assign(SNAP[k], c.snap[k] || {}); });
        console.log(`Snapshot loaded from saved copy (1 read, 0 chunk downloads): inventory ${Object.keys(SNAP.inventory).length}, pricing ${Object.keys(SNAP.pricing).length}, orders ${Object.keys(SNAP.orders).length}`);
        return;
      }
    } catch (e) { /* no saved copy yet */ }
    const refs = [];
    for (const kind of SNAP_KINDS) {
      const n = (prevSnapMeta.chunks || {})[kind] || 0;
      for (let i = 0; i < n; i++) refs.push(db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_${sidSafe(kind)}_${prevSnapMeta.run}_${i}`));
    }
    const docs = refs.length ? await db.getAll(...refs) : [];
    docs.forEach((d) => {
      if (!d.exists) return;
      const { kind, items } = d.data();
      (items || []).forEach((it) => { if (it && it._id) SNAP[kind][it._id] = it; });
    });
    console.log(`Snapshot loaded (${1 + refs.length} reads): inventory ${Object.keys(SNAP.inventory).length}, pricing ${Object.keys(SNAP.pricing).length}, orders ${Object.keys(SNAP.orders).length}`);
  } else {
    // First run only: build the snapshot from the existing collections (one-time full read).
    console.log('No snapshot yet - one-time bootstrap from existing collections...');
    const cutoff = new Date(Date.now() - ORDERS_WINDOW_DAYS * 864e5).toISOString();
    const [inv, pr, ord] = await Promise.all([
      db.collection('spapiInventory').where('account', '==', ACCOUNT_LABEL).get(),
      db.collection('spapiCompetitivePricing').where('account', '==', ACCOUNT_LABEL).get(),
      db.collection('spapiOrders').where('account', '==', ACCOUNT_LABEL).where('purchaseDate', '>=', cutoff).get(),
    ]);
    inv.forEach((d) => { SNAP.inventory[d.id] = { ...plain(d.data()), _id: d.id }; });
    pr.forEach((d) => { SNAP.pricing[d.id] = { ...plain(d.data()), _id: d.id }; });
    ord.forEach((d) => { SNAP.orders[d.id] = { ...plain(d.data()), _id: d.id }; });
    console.log(`Bootstrap done: inventory ${inv.size}, pricing ${pr.size}, orders ${ord.size}`);
  }
}

function snapPatch(kind, docId, patch) {
  if (!SNAP[kind][docId] && !patch.account) return; // write-back for an item we don't track
  SNAP[kind][docId] = { ...(SNAP[kind][docId] || {}), ...patch, _id: docId, updatedAt: Date.now() };
}

function chunkItems(items) {
  const chunks = [];
  let cur = [], size = 0;
  for (const it of items) {
    const b = Buffer.byteLength(JSON.stringify(it)) + 16;
    if (cur.length && size + b > CHUNK_BYTES) { chunks.push(cur); cur = []; size = 0; }
    cur.push(it); size += b;
  }
  if (cur.length) chunks.push(cur);
  return chunks;
}

async function writeSnapshot() {
  const cutoff = new Date(Date.now() - ORDERS_WINDOW_DAYS * 864e5).toISOString();
  for (const [id, o] of Object.entries(SNAP.orders)) {
    if (!o.purchaseDate || o.purchaseDate < cutoff) delete SNAP.orders[id];
  }
  // Download saver #3 (27 Nov 2026): chunk documents now keep the SAME names every run (run id 's') and a chunk is only rewritten when its
  // content changed, so a page / robot that keeps a copy (Firestore cache) downloads only the changed chunks instead of the whole snapshot
  // (Sasta Store alone is ~20 MB; every Amazon page open used to download all of it because every run created brand-new documents).
  // Orders sit in a fixed slot per purchase DAY (day number mod 90) so a new order only changes its own day's chunk. `rev` = unique id of this run.
  const run = 's', rev = Date.now().toString(36);
  const crypto = require('crypto');
  const prevHashes = JSON.parse(JSON.stringify((prevSnapMeta && prevSnapMeta.run === run && prevSnapMeta.hashes) || {}));
  // Self-heal (owner 8 Dec 2026: 11 empty order-day chunks of Sasta Store had gone missing; the page showed NO data at all). Once a day
  // check that every "unchanged" chunk really exists; a missing one is written again. ~95 reads per account per day.
  let chunksCheckedAt = (prevSnapMeta && prevSnapMeta.chunksCheckedAt) || 0;
  if (prevSnapMeta && prevSnapMeta.run === run && Date.now() - chunksCheckedAt > 864e5) {
    try {
      const refs = [], keys = [];
      for (const kind of SNAP_KINDS) (prevHashes[kind] || []).forEach((h, i) => { refs.push(db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_${sidSafe(kind)}_${run}_${i}`)); keys.push([kind, i]); });
      const got = refs.length ? await db.getAll(...refs) : []; let miss = 0;
      got.forEach((d, j) => { if (!d.exists) { const [k, i] = keys[j]; prevHashes[k][i] = null; miss++; } });
      chunksCheckedAt = Date.now();
      console.log(`Snapshot chunk check: ${refs.length} checked, ${miss} missing (rewritten now)`);
    } catch (e) { console.log('Snapshot chunk check skipped:', e.message || e); }
  }
  const chunks = {}, counts = {}, hashes = {}, writes = [];
  const byId = (a, b) => (String(a._id) < String(b._id) ? -1 : String(a._id) > String(b._id) ? 1 : 0);
  for (const kind of SNAP_KINDS) {
    const items = Object.values(SNAP[kind]).sort(byId);
    counts[kind] = items.length;
    let parts;
    if (kind === 'orders') {
      const SLOTS = 90, slots = Array.from({ length: SLOTS }, () => []), extra = [];
      for (const it of items) { const t = Date.parse(it.purchaseDate); const d = Number.isFinite(t) ? Math.floor(t / 864e5) : 0; slots[((d % SLOTS) + SLOTS) % SLOTS].push(it); }
      parts = slots.map((list) => { const sub = chunkItems(list); for (let j = 1; j < sub.length; j++) extra.push(sub[j]); return sub[0] || []; }).concat(extra);
    } else parts = chunkItems(items);
    chunks[kind] = parts.length;
    hashes[kind] = parts.map((p) => crypto.createHash('md5').update(JSON.stringify(p)).digest('hex').slice(0, 12));
    parts.forEach((p, i) => {
      if ((prevHashes[kind] || [])[i] === hashes[kind][i]) return;   // unchanged -> not rewritten, not downloaded again by anyone
      writes.push({ id: `${ACCOUNT_LABEL}_${sidSafe(kind)}_${run}_${i}`, data: { account: ACCOUNT_LABEL, kind, run, index: i, items: p } });
    });
  }
  // speed (8 Nov 2026): 4 chunk writes at a time instead of one by one
  for (let i = 0; i < writes.length; i += 4) await Promise.all(writes.slice(i, i + 4).map((w) => db.collection(SNAP_COL).doc(w.id).set(w.data)));
  console.log(`Snapshot chunks: ${writes.length} written, ${Object.values(hashes).reduce((a, h) => a + h.length, 0) - writes.length} unchanged (not rewritten)`);
  // Switch the page over to the new chunks only after all of them are written.
  await db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_meta`).set({
    account: ACCOUNT_LABEL, run, rev, chunks, hashes, counts, syncedAt: Date.now(), mode: SYNC_MODE,
    ordersSyncedAt: ordersSyncedOk ? RUN_STARTED : ((prevSnapMeta && prevSnapMeta.ordersSyncedAt) || null),
    deliveryBackfilled: !!((prevSnapMeta && prevSnapMeta.deliveryBackfilled) || (deliveryBackfillRun && ordersSyncedOk)),
    fullSyncedAt: SYNC_MODE === 'full' ? Date.now() : ((prevSnapMeta && prevSnapMeta.fullSyncedAt) || null),
    mrpCheckedAt: mrpCheckedAt || (prevSnapMeta && prevSnapMeta.mrpCheckedAt) || null,
    failRetryAt: failRetryAt || (prevSnapMeta && prevSnapMeta.failRetryAt) || null,
    feesPostedAt: feesPostedAt || (prevSnapMeta && prevSnapMeta.feesPostedAt) || null,
    shipAvg: (prevSnapMeta && prevSnapMeta.shipAvg) || null,
    chunksCheckedAt,
  });
  // Remove chunks that are no longer used: the old per-run names (first run after this change) or indexes beyond the new count.
  if (prevSnapMeta && prevSnapMeta.run) {
    const batch = db.batch(); let n = 0;
    for (const kind of SNAP_KINDS) {
      const was = (prevSnapMeta.chunks || {})[kind] || 0;
      const from = prevSnapMeta.run === run ? chunks[kind] : 0;
      for (let i = from; i < was; i++) { batch.delete(db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_${sidSafe(kind)}_${prevSnapMeta.run}_${i}`)); n++; }
    }
    if (n) { await new Promise((r) => setTimeout(r, 20000)   /* owner 8 Dec 2026: a page reading the old list of chunks must still find them (was 0 s -> 'chunk changed', empty page) */); await batch.commit(); }
  }
  try {
    const fs = require('fs'); fs.mkdirSync('.cache', { recursive: true });
    fs.writeFileSync(SNAP_CACHE_FILE, JSON.stringify({ run: rev, account: ACCOUNT_LABEL, snap: SNAP }));
  } catch (e) { console.log('Could not save snapshot copy:', e.message); }
  console.log(`Snapshot written: ${JSON.stringify(counts)} in ${JSON.stringify(chunks)} chunk(s)`);
}

// ── AIKM dashboard summary (owner 13 Nov 2026: dashboard shows Amazon orders from SP-API, not OMS Guru) ──
// ONE small doc per account, spapiSnapshots/<account>_dash, rewritten each run (1 write/run, ~384 writes/day for 4 accounts).
// The dashboard (/pages/aikm) reads only these 4 docs (4 reads per open) instead of the big order chunks.
//   days.<YYYY-MM-DD IST> = { o: orders, r: revenue (₹, cancelled excluded), u: units, c: cancelled, s: {status group: n}, p: {ASIN: [units, revenue]} }
//   names.<ASIN> = product title · open = { toShip, late, pending } for self-ship / Easy Ship orders still to be shipped
// PII CHECK (owner 17 Nov 2026: "process orders from our tool, OMS will stop"): can this app get buyer name / address / phone
// (restricted role "Direct-to-Consumer Shipping")? Once a day per account: asks Amazon for a Restricted Data Token for ONE
// unshipped order's address + buyer info and reads it. Saves only yes/no + Amazon's message (no buyer data) in
// spapiSnapshots/<acct>_piiCheck. 1 read + 1 write per day.
async function checkPiiAccess() {
  const ref = db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_piiCheck`), prev = await ref.get().catch(() => null);
  if (prev && prev.exists && Date.now() - (prev.get('at') || 0) < 20 * 3600e3 && !process.env.PII_CHECK_NOW) return;
  const o = Object.values(SNAP.orders || {}).find((x) => x && x.account === ACCOUNT_LABEL && /unshipped/i.test(x.status || '') && !/^AFN$/i.test(x.fulfillmentChannel || ''));
  if (!o) return;
  const out = { at: Date.now(), order: o.orderId.replace(/\d(?=\d{4})/g, 'x') };
  try {
    const tok = await spClient.callAPI({ operation: 'createRestrictedDataToken', endpoint: 'tokens', body: { restrictedResources: [
      { method: 'GET', path: `/orders/v0/orders/${o.orderId}/address` }, { method: 'GET', path: `/orders/v0/orders/${o.orderId}/buyerInfo` }] } });
    out.token = !!(tok && tok.restrictedDataToken);
    if (out.token) {
      const a = await spClient.callAPI({ operation: 'getOrderAddress', endpoint: 'orders', path: { orderId: o.orderId }, restricted_data_token: tok.restrictedDataToken });
      const sa = (a && a.ShippingAddress) || {};
      out.address = { name: !!sa.Name, line1: !!sa.AddressLine1, phone: !!sa.Phone, pincode: !!sa.PostalCode, city: !!sa.City };
    }
    out.ok = !!(out.address && out.address.name && out.address.line1);
  } catch (e) { out.ok = false; out.error = String(e.message || e).slice(0, 300); }
  await ref.set(out);
  console.log(`PII check (buyer address access): ${out.ok ? 'YES - full address available' : 'NO'}${out.error ? ' - ' + out.error : ''}`);
}
// ── Amazon balance (owner 8 Dec 2026, "fetch available balance from Seller Central", shown on the AIKM dashboard) ──
// Finance API listFinancialEventGroups (1 call per run, 0 Firebase): OPEN groups = money Amazon holds now (Seller Central "Total balance");
// last CLOSED group with a transfer = last payout. The reserve Amazon keeps back is NOT in any API, so "available" can't be exact.
// Saved as `bal` in spapiSnapshots/<acct>_dash (the doc the dashboard already reads): {t total, cur, start, next, last:{a,d,st}, at}.
async function fetchBalance() {
  // Amazon balance for the AIKM dashboard (owner 8 Dec 2026, "payment data is wrong" -> rewritten same day).
  // Amazon keeps SEPARATE payout series per account (Sasta: a daily one + a weekly one): each series = one OPEN group + closed groups
  // chained end -> start. Per series: balance = open group's OriginalTotal, payout rhythm = median length of its last closed groups,
  // next payout ~ open start + rhythm. "On the way to bank" = closed groups whose transfer is still Processing / Initiated.
  // "Last payout" = newest closed group with a Succeeded transfer and an amount > 0 (Unknown / negative groups are carried forward, not paid).
  try {
    if (apiGuard.isBlocked('finances', 'listFinancialEventGroups')) return null;
    const list = []; let tok = null, calls = 0;
    do {
      const q = tok ? { NextToken: tok } : { FinancialEventGroupStartedAfter: new Date(Date.now() - 60 * 864e5).toISOString(), MaxResultsPerPage: 100 };
      const res = await spClient.callAPI({ operation: 'listFinancialEventGroups', endpoint: 'finances', query: q });
      const p = res.payload || res; (p.FinancialEventGroupList || []).forEach((g) => list.push(g)); tok = p.NextToken || null; calls++;
    } while (tok && calls < 4);
    const amt = (m) => Number(m && (m.CurrencyAmount != null ? m.CurrencyAmount : m.Amount)) || 0;
    const T = (x) => { const t = Date.parse(x || ''); return Number.isFinite(t) ? t : null; };
    const r2b = (n) => Math.round(n * 100) / 100;
    const byStart = {}; list.forEach((g) => { const t = T(g.FinancialEventGroupStart); if (t != null) (byStart[t] = byStart[t] || []).push(g); });
    const used = new Set(), series = [];
    list.filter((g) => /open/i.test(g.ProcessingStatus || '')).forEach((o) => {
      const chain = [o]; used.add(o); let cur = o;
      for (let i = 0; i < 200; i++) {   // walk back: the group that ENDED when this one started
        const st = T(cur.FinancialEventGroupStart);
        const prev = list.find((g) => !used.has(g) && /closed/i.test(g.ProcessingStatus || '') && Math.abs((T(g.FinancialEventGroupEnd) || 0) - st) < 5000);
        if (!prev) break; used.add(prev); chain.push(prev); cur = prev;
      }
      series.push(chain);
    });
    const now = Date.now(), DAYMS = 864e5, out = [];
    let total = 0, transit = 0, paid30 = 0, last = null, cur = 'INR';
    series.forEach((ch) => {
      const o = ch[0], closed = ch.slice(1);
      const lens = closed.slice(0, 6).map((g) => (T(g.FinancialEventGroupEnd) - T(g.FinancialEventGroupStart)) / DAYMS).filter((x) => x > 0).sort((a, b) => a - b);
      const cad = lens.length ? lens[Math.floor(lens.length / 2)] : 7;
      const start = T(o.FinancialEventGroupStart), bal = amt(o.OriginalTotal);
      cur = (o.OriginalTotal || {}).CurrencyCode || cur; total += bal;
      out.push({ t: r2b(bal), start, cad: Math.round(cad * 10) / 10, next: start ? start + Math.max(1, Math.round(cad)) * DAYMS : null });
    });
    list.filter((g) => /closed/i.test(g.ProcessingStatus || '')).forEach((g) => {
      const a = amt(g.ConvertedTotal || g.OriginalTotal), d = T(g.FundTransferDate) || T(g.FinancialEventGroupEnd), fs = String(g.FundTransferStatus || '');
      if (/processing|initiated|pending|in ?progress/i.test(fs) && a > 0) transit += a;
      if (/succe/i.test(fs) && a > 0) { if (d && now - d < 30 * DAYMS) paid30 += a; if (!last || d > last.d) last = { a: r2b(a), d, st: fs }; }
    });
    const nexts = out.map((x) => x.next).filter(Boolean).sort((a, b) => a - b);
    const bal = { v: 2, t: r2b(total), cur, n: out.length, s: out, next: nexts[0] || null, tr: r2b(transit), paid30: r2b(paid30), last, at: now,
      start: out.map((x) => x.start).filter(Boolean).sort((a, b) => a - b)[0] || null };
    console.log(`Amazon balance: ₹${bal.t} in ${out.length} payout series (${out.map((x) => '₹' + x.t + ' every ~' + x.cad + ' d').join(', ')}) · on the way to bank ₹${bal.tr}` +
      (last ? ` · last payout ₹${last.a} on ${new Date(last.d).toISOString().slice(0, 10)}` : '') + ` · paid 30 d ₹${bal.paid30}`);
    return bal;
  } catch (e) { console.log('Amazon balance not read:', e.message || e); return null; }
}

// DEFERRED money (owner 9 Dec 2026, Seller Central "Total balance" Rs 11,17,433 for Sasta = exactly the sum of DEFERRED transactions):
// Amazon India holds every order's money until Delivery Date + 7 days (DD7, B2B), then releases it into the open settlement group.
// Seller Central total balance = deferred + open groups. Finances 2024-06-19 listTransactions(status DEFERRED), max 30 pages,
// refreshed at most once per 55 min (kept in <acct>_meta.defBal; +1 meta write per hour). Release schedule by IST maturity day.
async function fetchDeferred() {
  const prev = (prevSnapMeta && prevSnapMeta.defBal) || null, now = Date.now();
  if (prev && now - (prev.at || 0) < 55 * 6e4) return prev;
  try {
    if (apiGuard.isBlocked('finances', 'listTransactions')) return prev;
    let nt = null, pages = 0, t = 0, n = 0, rf = 0, b2b = 0; const byDay = {};
    do {
      const q = nt ? { nextToken: nt } : { postedAfter: new Date(now - 90 * 864e5).toISOString(), marketplaceId: MARKETPLACE_ID, transactionStatus: 'DEFERRED' };
      const res = await spClient.callAPI({ operation: 'listTransactions', endpoint: 'finances', query: q, options: { version: '2024-06-19' } });
      const p = res.payload || res;
      (p.transactions || []).forEach((x) => {
        const a = Number(x.totalAmount && x.totalAmount.currencyAmount) || 0; n++; t += a; if (a < 0) rf += a;
        const dc = (x.contexts || []).find((c) => c.maturityDate || c.deferralReason) || {};
        if (/b2b/i.test(dc.deferralReason || '')) b2b += a;
        const m = Date.parse(dc.maturityDate || ''); const d = Number.isFinite(m) ? new Date(m + 5.5 * 3600e3).toISOString().slice(0, 10) : 'x';
        byDay[d] = (byDay[d] || 0) + a;
      });
      nt = p.nextToken || null; pages++;
      if (nt) await new Promise((r) => setTimeout(r, 2100));
    } while (nt && pages < 30);
    const r2 = (v) => Math.round(v * 100) / 100;
    const rel = Object.keys(byDay).sort().map((d) => [d, r2(byDay[d])]);
    const def = { t: r2(t), n, rf: r2(rf), b2b: r2(b2b), rel, part: !!nt, at: now };
    await db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_meta`).set({ defBal: def }, { merge: true }).catch(() => {});
    console.log(`Deferred by Amazon (DD+7): ₹${def.t} in ${n} transactions${def.part ? ' (partial)' : ''} · next release ${rel[0] ? rel[0][0] + ' ₹' + rel[0][1] : '-'}`);
    return def;
  } catch (e) { console.log('Deferred money not read:', e.message || e); return prev; }
}

// Why a product that sold well stopped selling (owner 9 Dec 2026): [reason text, fix text, suggested price or null].
// Uses today's offers on the ASIN (landed price = price + shipping, FBA / Prime, delivery time) and the price it used to sell at.
function stopReason(p, bb, myPrice, soldAt) {
  const offs = Array.isArray(p.offers) ? p.offers : [], mine = offs.find((o) => o.isMine), win = offs.find((o) => o.isBuyBoxWinner);
  const L = (o) => (Number(o.price) || 0) + (Number(o.shipping) || 0), r0 = (n) => Math.round(n);
  const raised = soldAt && myPrice && myPrice > soldAt * 1.05 ? `Price raised: it sold at ~₹${r0(soldAt)}, now ₹${r0(myPrice)}.` : '';
  const days = (h) => (h ? Math.max(1, Math.round(h / 24)) : null);
  if (bb === 'blocked') return ['No seller is live on this product - our offer is hidden.', 'The relist robot relists it (max 2 a week); if it stays hidden, check Seller Central -> Fix your products.', null];
  if (bb === 'ours') return ['Our other account has the Buy Box - the sales moved there.', 'Nothing lost. Delete this duplicate if you want one listing.', null];
  if (bb === 'notsell') return [mine ? 'Our offer is not live.' : 'Our offer is not live on Amazon (inactive, suppressed or price alert).', 'Seller Central → Inventory → fix the listing, or relist it.', null];
  if (bb === 'lost' && mine && win) {
    const ml = L(mine), wl = L(win);
    if (ml > wl + 0.5) {
      const sug = Math.floor(wl - (Number(mine.shipping) || 0) - 1);
      return [`Our price + shipping ₹${r0(ml)} is higher than the Buy Box ₹${r0(wl)}${mine.shipping ? ` (we charge ₹${r0(mine.shipping)} shipping)` : ''}. ${raised}`.trim(),
        sug > 0 ? `Lower our price to ₹${sug} - check profit first.` : 'Lower our shipping charge.', sug > 0 ? sug : null];
    }
    if ((win.fba || win.prime) && !(mine.fba || mine.prime)) return [`Buy Box went to a ${win.fba ? 'Fulfilled by Amazon' : 'Prime'} seller at ₹${r0(wl)} - Amazon prefers faster Prime delivery even when we are cheaper.`, 'Go below their price by 3-5% or send stock to FBA / Easy Ship Prime.', null];
    if (win.shipH && mine.shipH && mine.shipH > win.shipH + 12) return [`Slower delivery: ours up to ${days(mine.shipH)} days, Buy Box seller ${days(win.shipH)} days.`, 'Reduce handling time in Seller Central (shipping settings).', null];
    return [`Amazon picked another seller at ₹${r0(wl)} although we are not dearer${win.fb ? ` (their rating ${win.fb}%)` : ''} - usually seller rating, stock or delivery promise.`, 'Check account health + order defect rate; lower price by ₹1-2 to test.', null];
  }
  if (bb === 'lost') return [`Buy Box lost${p.buyBoxWinnerPrice ? ` - Buy Box at ₹${r0(p.buyBoxWinnerPrice)}` : ''}. ${raised}`.trim(), 'Open the product on Amazon and compare offers.', null];
  if (bb === 'held') return [raised || 'We hold the Buy Box but nobody buys - listing may be hidden in search (suppressed / low traffic) or demand dropped.', raised ? 'Bring the price back near the old selling price.' : 'Check the listing is searchable on Amazon; consider ads.', null];
  return [raised || 'No Buy Box data yet.', 'Check the listing in Seller Central.', null];
}

async function writeDashSummary() {
  const IST = 5.5 * 3600e3, now = Date.now(), dk = (ms) => new Date(ms + IST).toISOString().slice(0, 10);
  const from = dk(now - 91 * 864e5), days = {}, names = {}, open = { toShip: 0, late: 0, pending: 0 };
  const grp = (st) => /cancel/i.test(st) ? 'Cancelled' : /^shipped$/i.test(st) ? 'Shipped' : /unshipped|partially/i.test(st) ? 'To ship'
    : /pending|invoiceunconfirmed/i.test(st) ? 'Pending' : 'Other';
  // NET PROFIT per day (owner 26 Nov 2026, dashboard "Net profit" card + breakdown). Same maths as the Orders tab (order-fees.js):
  // order total - refund - product cost - referral - closing - other Amazon fees - Easy Ship fee / Amazon shipping fees - courier
  // - 18% GST on ESTIMATED Amazon fees (real Finance fees already include it). Orders without a known cost are only counted (m).
  // Courier for self-ship = this account's average ProShip charge (proshipIndex, read on FULL runs only, kept in <acct>_meta.shipAvg).
  let shipAvg = (prevSnapMeta && prevSnapMeta.shipAvg) || null;
  let codShp = (prevSnapMeta && prevSnapMeta.codShp) || {}, codShpNew = null;   // self-ship COD order -> ProShip state (full runs)
  if (SYNC_MODE === 'full') try {
    const d = await dbMain.collection('aikm_admin').doc('proshipIndex').get();
    const idx = d.exists ? JSON.parse(d.data().data || '{}') : {}, norm = (x) => String(x || '').toLowerCase().replace(/[^a-z]/g, '');
    const pres = [norm(ACCOUNT_LABEL).slice(0, 5), norm(process.env.ACCOUNT_NAME).slice(0, 5)].filter(Boolean), l = [];
    const lg = [];   // owner 1 Jan 2027: Lorrigo is the courier now -> its average first (5+ shipments), else all
    Object.values(idx).forEach((x) => { const ac = norm(x && x.ac); if (x && x.r > 0 && x.s !== 'cancelled' && pres.some((p) => ac.startsWith(p) || ac.includes(p))) { l.push(+x.r); if (x.g === 'L') lg.push(+x.r); } });
    const use = lg.length >= 5 ? lg : l;
    if (use.length >= 5) shipAvg = { v: r2(use.reduce((a, b) => a + b, 0) / use.length), n: use.length, at: now, via: use === lg ? 'L' : 'all' };
    codShpNew = {};
    Object.values(SNAP.orders).forEach((o) => { if (o && o.account === ACCOUNT_LABEL && o.pay === 'COD' && !o.isEasyShip && idx[o.orderId]) codShpNew[o.orderId] = idx[o.orderId].s || 'ok'; });
    Object.keys(codShp).forEach((k) => { if (!codShpNew[k] && /delivered|rto|cancel|lost/.test(codShp[k]) && SNAP.orders[`${ACCOUNT_LABEL}_${sidSafe(k)}`]) codShpNew[k] = codShp[k]; }); // dropped from the 15-day index
    codShp = codShpNew;
    await db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_meta`).set({ shipAvg, codShp }, { merge: true });
  } catch (e) { console.warn('ProShip average not read:', e.message || e); }
  const inv = {}; Object.values(SNAP.inventory).forEach((i) => { if (i && i.account === ACCOUNT_LABEL && i.sku) inv[i.sku] = i; });
  try { await loadCostData(); } catch (e) { console.warn('Costs not loaded for the dashboard:', e.message || e); }
  const F0 = () => ({ n: 0, m: 0, rv: 0, cost: 0, ref: 0, close: 0, es: 0, sf: 0, cour: 0, oth: 0, rf: 0, gst: 0, net: 0 });
  async function profitOf(o) {
    const items = Array.isArray(o.items) ? o.items : []; if (!items.length) return null;
    let cost = 0, kg = 0, eRef = 0, eClose = 0;
    for (const it of items) {
      const q = Number(it.qty) || 1, i = inv[it.sku] || { sku: it.sku, asin: it.asin, weightKg: 0.5 };
      const kc = costData ? await knownCost({ sku: it.sku, asin: it.asin || i.asin }).catch(() => null) : null;
      if (!kc) return null;
      cost += kc.cost * q; kg += (Number(i.weightKg) || 0.5) * q;
      const unit = (Number(it.price) || 0) / q, fp = feeParts(i, unit); eRef += fp.ref * q; eClose += fp.close * q;
    }
    const total = parseFloat(o.total) || items.reduce((a, it) => a + (Number(it.price) || 0), 0);
    const ev = o.fees && o.fees.ev && Object.keys(o.fees.ev).length ? orderFeesFrom(o.fees.ev) : null;
    const x = { rv: total, cost, ref: 0, close: 0, es: 0, sf: 0, cour: 0, oth: 0, rf: 0, gst: 0 };
    if (ev) { x.ref = ev.ref; x.close = ev.close; x.oth = ev.other; x.rf = ev.refundAmt; if (o.isEasyShip) x.es = ev.ship; else x.sf = ev.ship; }
    else { x.ref = eRef; x.close = eClose; x.gst = (eRef + eClose) * 0.18; }
    if (o.isEasyShip) { if (!(ev && ev.ship)) { const f = easyShipFee(kg); x.es = f; x.gst += f * 0.18; } }
    else if (o.fulfillmentChannel !== 'AFN') x.cour = shipAvg && shipAvg.v > 0 ? shipAvg.v : courierCost(kg);
    x.net = x.rv - x.rf - x.cost - x.ref - x.close - x.oth - x.es - x.sf - x.cour - x.gst - RETURN_BUF;
    return x;
  }
  // COD still to come: COD orders of the last 30 days not yet delivered / returned / cancelled.
  // Easy Ship -> Amazon's EasyShipShipmentStatus (money comes through the Amazon payout); self-ship -> ProShip status (cash goes to the courier).
  const cod = { n: 0, a: 0, es: [0, 0], ss: [0, 0], unk: 0 }, codFrom = now - 30 * 864e5, codPayFrom = now - 20 * 864e5;
  for (const o of Object.values(SNAP.orders)) {
    if (!o || o.account !== ACCOUNT_LABEL || o.isCanceled || o.fulfillmentChannel === 'AFN') continue;
    const t = Date.parse(o.purchaseDate); if (isNaN(t) || t < codFrom) continue;
    if (o.pay === undefined) { if (t >= codPayFrom) cod.unk++; continue; }
    if (o.pay !== 'COD' || /^pending/i.test(o.status || '')) continue;
    const amt = parseFloat(o.total) || 0;
    if (o.isEasyShip) { if (ES_DONE.test(o.esSt || '')) continue; cod.es[0]++; cod.es[1] += amt; }
    else { if (/delivered|rto|cancel|lost/.test(codShp[o.orderId] || '')) continue; cod.ss[0]++; cod.ss[1] += amt; }
    cod.n++; cod.a += amt;
  }
  cod.a = Math.round(cod.a); cod.es[1] = Math.round(cod.es[1]); cod.ss[1] = Math.round(cod.ss[1]); cod.at = now;
  for (const o of Object.values(SNAP.orders)) {
    const t = Date.parse(o.purchaseDate); if (isNaN(t)) continue;
    const st = String(o.status || ''), g = o.isCanceled ? 'Cancelled' : grp(st);
    if (g === 'To ship' && o.fulfillmentChannel !== 'AFN') { open.toShip++; const ls = Date.parse(o.latestShipDate); if (!isNaN(ls) && ls < now) open.late++; }
    if (g === 'Pending') open.pending++;
    const k = dk(t); if (k < from) continue;
    const d = days[k] || (days[k] = { o: 0, r: 0, u: 0, c: 0, s: {}, p: {} });
    d.s[g] = (d.s[g] || 0) + 1;
    if (g === 'Cancelled') { d.c++; continue; }
    const items = Array.isArray(o.items) ? o.items : [];
    const itemSum = items.reduce((a, it) => a + (Number(it.price) || 0), 0);
    const rev = parseFloat(o.total) || itemSum;
    d.o++; d.r += rev;
    const f = d.f || (d.f = F0()), pr = await profitOf(o).catch(() => null);
    if (!pr) f.m++; else { f.n++; Object.keys(pr).forEach((k) => { f[k] += pr[k]; }); }
    items.forEach((it) => {
      const key = it.asin || it.sku || it.title; if (!key) return;
      const q = Number(it.qty) || 1; d.u += q;
      const pr = d.p[key] || (d.p[key] = [0, 0]); pr[0] += q; pr[1] += Number(it.price) || (itemSum ? 0 : rev / items.length);
      if (!names[key] && it.title) names[key] = String(it.title).slice(0, 90);
    });
  }
  Object.values(days).forEach((d) => {   // keep the doc small: top 40 products per day
    d.r = Math.round(d.r);
    if (d.f) Object.keys(d.f).forEach((k) => { d.f[k] = Math.round(d.f[k]); });
    const keep = Object.entries(d.p).sort((a, b) => b[1][0] - a[1][0]).slice(0, 40);
    d.p = {}; keep.forEach(([k, v]) => { d.p[k] = [v[0], Math.round(v[1])]; });
  });
  const used = new Set(); Object.values(days).forEach((d) => Object.keys(d.p).forEach((k) => used.add(k)));
  Object.keys(names).forEach((k) => { if (!used.has(k)) delete names[k]; });
  // SALES STOPPED (owner 8 Dec 2026, dashboard card): products with NO sale in the last 7 days that sold well in the 30 days before
  // (>= 5 units), still IN STOCK on this account (Amazon qty > 0; out of stock is skipped). With today's Buy Box state as the likely reason.
  const stop = [];
  try {
    const u7 = {}, up = {}, rp = {}, last = {}, ttl = {}, c7 = now - 7 * 864e5, c37 = now - 37 * 864e5;
    for (const o of Object.values(SNAP.orders)) {
      if (!o || (o.account && o.account !== ACCOUNT_LABEL) || o.isCanceled || /^cancel/i.test(o.status || '')) continue;
      const t = Date.parse(o.purchaseDate); if (isNaN(t) || t < c37) continue;
      (Array.isArray(o.items) ? o.items : []).forEach((it) => {
        const a = it.asin; if (!a) return; const q = Number(it.qty) || 1;
        if (!last[a] || t > last[a]) last[a] = t; if (it.title && !ttl[a]) ttl[a] = String(it.title);
        if (t >= c7) u7[a] = (u7[a] || 0) + q; else { up[a] = (up[a] || 0) + q; rp[a] = (rp[a] || 0) + (Number(it.price) || 0); }
      });
    }
    const stock = {}, price = {}, nm = {};
    Object.values(SNAP.inventory).forEach((i) => { if (!i || i.account !== ACCOUNT_LABEL || !i.asin) return;
      stock[i.asin] = (stock[i.asin] || 0) + (Number(i.quantity) || 0); if (Number(i.quantity) > 0 && i.price) price[i.asin] = i.price; if (i.name && !nm[i.asin]) nm[i.asin] = i.name; });
    Object.keys(up).forEach((a) => {
      if (u7[a] || up[a] < 5 || !(stock[a] > 0)) return;
      const p = SNAP.pricing[`${ACCOUNT_LABEL}_${sidSafe(a)}`] || {}, bw = p.buyBoxWinnerSellerId;
      const bb = p.buyBoxStatus === 'held' ? 'held' : p.buyBoxStatus === 'lost' ? (bw && OUR_SELLER_IDS.has(bw) ? 'ours' : 'lost')
        : p.buyBoxStatus === 'no_buyable' ? 'blocked' : p.buyBoxStatus === 'no_offer' ? 'notsell' : '';
      const why = stopReason(p, bb, price[a] || p.myPrice || null, up[a] ? rp[a] / up[a] : null);
      stop.push([a, String(ttl[a] || nm[a] || a).slice(0, 70), up[a], Math.round(rp[a]), dk(last[a]), stock[a], price[a] || p.myPrice || null, bb, p.buyBoxWinnerPrice || null, why[0], why[1], why[2]]);
    });
    stop.sort((x, y) => y[2] - x[2]); stop.splice(30);
    // owner 9 Dec 2026 (bulk price / relist from the dashboard): [12] SKU (in-stock one, most stock), [13] lowest safe price (Rs 15 / 10% rule),
    // [14] profit now, [15] profit at the suggested price - same maths as the price robot. Costs only for these <=30 rows.
    try { await loadCostData(); } catch (e) {}
    for (const r of stop) {
      const inv = Object.values(SNAP.inventory).filter((i) => i && i.account === ACCOUNT_LABEL && i.asin === r[0] && Number(i.quantity) > 0)
        .sort((x, y) => (Number(y.quantity) || 0) - (Number(x.quantity) || 0))[0];
      r[12] = inv ? inv.sku : null; r[13] = null; r[14] = null; r[15] = null;
      if (!inv || !(inv.price > 0)) continue;
      try {
        const kc = await knownCost(inv); if (!kc) continue;
        const lim = Math.floor(Math.max(Number(inv.mrp) || 0, inv.price * 1.5));
        for (let pz = 1; pz <= lim; pz++) if (profitOk(inv, kc.cost, pz)) { r[13] = pz; break; }
        r[14] = Math.round(orderProfit(inv, kc.cost, inv.price));
        if (r[11]) r[15] = Math.round(orderProfit(inv, kc.cost, r[11]));
        r[16] = Math.round(kc.cost * 100) / 100;
        if (r[11] && r[13] && r[11] < r[13]) {   // matching the Buy Box would be a loss - never suggest it
          r[10] = `Matching the Buy Box needs ₹${r[11]}, but our lowest safe price is ₹${r[13]} - not profitable. Leave it, or relist to test.`; r[11] = null; r[15] = null;
        }
      } catch (e) {}
    }
  } catch (e) { console.warn('Sales-stopped list skipped:', e.message || e); }
  const bal = await fetchBalance();
  let prevDashBal = null;
  if (!bal) { try { const pd = await db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_dash`).get(); prevDashBal = pd.exists ? pd.get('bal') || null : null; } catch (e) {} }
  const def = await fetchDeferred();
  const B = bal || prevDashBal; if (B && def) { B.def = def; B.total = Math.round(((Number(B.t) || 0) + (Number(def.t) || 0)) * 100) / 100; }
  await db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_dash`).set({
    account: ACCOUNT_LABEL, name: process.env.ACCOUNT_NAME || ACCOUNT_LABEL, at: now,
    ordersSyncedAt: ordersSyncedOk ? RUN_STARTED : ((prevSnapMeta && prevSnapMeta.ordersSyncedAt) || null),
    days, names, open, cod, stop, shipAvg: shipAvg ? shipAvg.v : null,
    ...(bal ? { bal } : { bal: (prevDashBal || null) }),
  });
  console.log(`Dashboard summary written (~${Math.round(JSON.stringify({ days, names }).length / 1024)} KB): ${Object.keys(days).length} days, ${used.size} products, open ${JSON.stringify(open)}, COD to come ${JSON.stringify(cod)}, sales stopped ${stop.length}`);
}

async function loadProductTypeCache() {
  await loadSnapshot();
  Object.values(SNAP.inventory).forEach((data) => {
    if (data.sku && data.amazonProductType) productTypeCache[data.sku] = data.amazonProductType;
    if (data.sku && data.asin) skuToAsinMap[data.sku] = data.asin;
  });
  console.log(`productTypeCache loaded: ${Object.keys(productTypeCache).length} SKUs`);
}

function getProductTypeForSku(sku) {
  return productTypeCache[sku] || null;
}

// Amazon needs the listing's product type for every update. The category lookup is per ASIN, so a
// second SKU on the same ASIN (or a failed lookup) could stay without one forever and every push
// failed with "No known product type". Ask Amazon for this SKU's own product type when missing.
async function productTypeFor(sellerId, sku) {
  const known = productTypeCache[sku];
  if (known && !/_display_on_website$/i.test(known)) return known;
  try {
    const res = await spClient.callAPI({ operation: 'getListingsItem', endpoint: 'listingsItems', path: { sellerId, sku },
      query: { marketplaceIds: [MARKETPLACE_ID], includedData: ['summaries'] } });
    const pt = ((res.summaries || [])[0] || {}).productType || null;
    if (pt) {
      productTypeCache[sku] = pt;
      snapPatch('inventory', `${ACCOUNT_LABEL}_${sidSafe(sku)}`, { amazonProductType: pt });
      await db.collection('spapiInventory').doc(`${ACCOUNT_LABEL}_${sidSafe(sku)}`).set({ amazonProductType: pt }, { merge: true }).catch(() => {});
      console.log(`Product type for ${sku}: ${pt} (read from the listing)`);
    }
    return pt || known || null;
  } catch (e) { console.warn(`Product type lookup failed for ${sku}:`, e.message || e); return known || null; }
}

// Amazon's Listings API often answers "INVALID" with a list of issues instead of throwing an
// error, so a "successful" call can still mean nothing changed. Treat that as a failure and keep
// Amazon's own reason, so the page can show exactly why.
function assertListingsOk(res) {
  const r = res && (res.payload || res);
  const issues = (r && r.issues) || [];
  const errors = issues.filter((i) => (i.severity || '').toUpperCase() === 'ERROR');
  // "VALID" is Amazon's success answer for a VALIDATION_PREVIEW (dry run)
  if ((r && r.status && r.status !== 'ACCEPTED' && r.status !== 'VALID') || errors.length) {
    const msg = (errors.length ? errors : issues).map((i) => i.message || i.code).filter(Boolean).join(' | ');
    throw new Error(`Amazon rejected the change (${(r && r.status) || 'ERROR'})${msg ? ': ' + msg : ''}`);
  }
  return r;
}

// Amazon India tax codes (PTC) for each GST rate, as published for the 22-Sep-2025 GST change.
const TAX_CODE_RATE = {
  A_GEN_EXEMPT: 0, A_GEN_STANDARDtoEXEMPT2025: 0, A_GEN_SUPERREDUCEDtoEXEMPT2025: 0, A_GEN_REDUCEDtoEXEMPT2025: 0,
  A_GEN_MINIMUM: 0.25, A_GEN_JEWELLERY: 3, A_GEN_SUPERREDUCED: 5, A_GEN_REDUCED: 5, A_GEN_STANDARDtoREDUCED2025: 5,
  A_GEN_STANDARD: 18, A_GEN_PEAK: 18, A_GEN_REDUCEDtoSTANDARD2025: 18,
  A_GEN_PEAK_CESS12: 40, A_GEN_STANDARDtoHIGHPEAK2025: 40, A_GEN_HIGHPEAK: 40,
};

// ── NIGHTLY MRP + GST/HSN AUTO-FIX (owner 5 Dec 2026, "automatic MRP & HSN update daily at 2 AM if any mismatch, all accounts").
// Runs ONCE per IST day per account, on the first FULL sync at/after 2 AM IST. Same safety rules as the Amazon page's
// "Fix N MRP / GST-HSN from LOTS" buttons, but stricter: only SAVED ASIN mappings to LOTS (single item, pack, combo) - no name guesses,
// no vendor mappings. It only QUEUES requests (spapiMrpUpdates / spapiHsnUpdates, source 'nightly'); the normal Step 0 of the
// next sync sends them to Amazon. A target that Amazon did not take after 2 nights is not queued again (state doc).
// MRP rules: listing in stock-or-not, Amazon MRP missing or within 0.65-1.35x of LOTS, no "Pack of N" title on a single-item mapping,
// sale price not above the LOTS MRP. GST: LOTS rate must be a current slab (0/0.25/3/5/18/40). HSN: Amazon missing or different
// (Amazon's longer code that starts with the LOTS code counts as a match). Max 250 MRP + 250 GST/HSN per account per night.
// Firebase: per account per night 1 read + 1 write (state doc spapiSnapshots/<acct>_autoFix) + 1 write per queued fix.
// ── Brands live on Amazon per account (owner 15 Dec 2026, "fetch already approved brand list from Amazon") ──
// Amazon has NO API for the Seller Central "Selling application status" (approved brands) page, so the robot uses what Amazon itself
// accepted: the Amazon catalogue brand of every ASIN this account has a listing for (searchCatalogItems, 20 ASINs per call).
// Brand per ASIN is remembered in spapiSnapshots/<acct>_brands {b: JSON {asin: brand}} - only NEW ASINs are looked up (max 80 calls/run).
// Result: main aikm_admin/brandApproval  amz.<acct> = JSON [[brand, listings, in stock]], amzAt.<acct>. Shown in the page's
// Approved brands pop-up ("Brands live on Amazon" + "Approve all"). Full runs only. Firebase: 1 read per full run, writes only when changed.
async function syncAmazonBrands() {
  if (SYNC_MODE !== 'full' || String(process.env.BRAND_SYNC || 'on') === 'off') return;
  const ref = db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_brands`), d0 = await ref.get();
  let known = {}; try { known = JSON.parse((d0.exists && d0.data().b) || '{}') || {}; } catch (e) { known = {}; }
  // v2 (15 Dec 2026, auto-mapping): each ASIN = [brand, barcode (EAN/UPC/GTIN from Amazon's catalogue)]; old string entries are re-read once
  // v3 (owner 23 Dec 2026, "share the weight available in the Amazon listing"): [brand, barcode, grams] - grams = Amazon's PACKAGE weight
  // (catalogue dimensions; item weight when no package weight; 0 = Amazon has none). v2 entries are re-read once.
  Object.keys(known).forEach((a) => { if (!Array.isArray(known[a]) || known[a].length < 3) delete known[a]; });
  const inv = Object.values(SNAP.inventory || {}).filter((x) => x && x.account === ACCOUNT_LABEL && /^[A-Z0-9]{10}$/.test(String(x.asin || '')));
  const asins = [...new Set(inv.map((x) => String(x.asin)))];
  const need = asins.filter((a) => known[a] == null);
  let calls = 0, added = 0;
  for (let i = 0; i < need.length && calls < 80; i += 20, calls++) {
    const chunk = need.slice(i, i + 20);
    try {
      const res = await spClient.callAPI({ operation: 'searchCatalogItems', endpoint: 'catalogItems', options: { version: '2022-04-01' },
        query: { marketplaceIds: [MARKETPLACE_ID], identifiers: chunk, identifiersType: 'ASIN', includedData: ['summaries', 'identifiers', 'dimensions'], pageSize: 20 } });
      const items = res.items || res.payload?.items || [];
      const got = {};
      items.forEach((it) => { const sm = (it.summaries || []).find((x) => x.marketplaceId === MARKETPLACE_ID) || (it.summaries || [])[0] || {};
        const ids = ((it.identifiers || []).find((x) => x.marketplaceId === MARKETPLACE_ID) || (it.identifiers || [])[0] || {}).identifiers || [];
        const bc = (ids.find((x) => /EAN|GTIN|UPC/i.test(x.identifierType || '')) || {}).identifier || '';
        const dm = (it.dimensions || []).find((x) => x.marketplaceId === MARKETPLACE_ID) || (it.dimensions || [])[0] || {};
        const w = (dm.package && dm.package.weight) || (dm.item && dm.item.weight) || null;
        const g = !w || !(+w.value > 0) ? 0 : Math.round(+w.value * (/pound/i.test(w.unit) ? 453.592 : /kilo/i.test(w.unit) ? 1000 : /ounce/i.test(w.unit) ? 28.3495 : 1));
        got[it.asin] = [String(sm.brand || sm.brandName || '').replace(/\s+/g, ' ').trim(), String(bc).replace(/\D/g, ''), g]; });
      chunk.forEach((a) => { known[a] = got[a] || ['', '', 0]; if (got[a] && got[a][0]) added++; });
    } catch (e) { console.warn('Brand lookup failed (next run retries):', e.message || e); break; }
    await new Promise((r) => setTimeout(r, 600));
  }
  // forget ASINs we no longer list (keeps the doc small)
  const live = new Set(asins); Object.keys(known).forEach((a) => { if (!live.has(a)) delete known[a]; });
  const json = JSON.stringify(known);
  if (!d0.exists || d0.data().b !== json) await ref.set({ b: json, v: 3, at: Date.now() });
  // brand -> [listings, in stock]
  const agg = {};
  inv.forEach((x) => { const b = (known[x.asin] || [])[0]; if (!b) return; const k = b.toLowerCase().replace(/[^a-z0-9]/g, ''); if (!k) return;
    const g = agg[k] || (agg[k] = [b, 0, 0]); g[1]++; if (Number(x.quantity) > 0) g[2]++; });
  const list = Object.values(agg).sort((a, b) => b[1] - a[1]), out = JSON.stringify(list);
  // brandApproval write removed (owner 15 Dec 2026, Approved brands option removed) - brands are still read for Auto map barcodes
  console.log(`Brands on Amazon: ${list.length} brands across ${asins.length} ASINs (${added} new ASIN brands read, ${Math.max(0, need.length - calls * 20)} left for later runs).`);
  await autoMapExact(inv, known).catch((e) => console.warn('Auto-mapping skipped (sync continues):', e.message || e));
}

// ── Amazon Best Seller Rank per listing (owner 27 Dec 2026, "show sales rank as well in listing") ──
// searchCatalogItems includedData salesRanks, 20 ASINs per call, each ASIN re-read once per IST day (max RANK_CALLS calls per full run,
// default 40 = 800 ASINs; Sasta ~1,500 ASINs done in 2 full runs). Saved in spapiSnapshots/<acct>_ranks
// {r: JSON {asin: [main rank, main category, sub rank, sub category, IST day]}, at}. Page: Inventory tab (amazon-name-search.js
// block "Sales rank + newest listing first"). Firebase: 1 SP-API read + <=1 write per full run. Env RANK_SYNC=off stops it.
async function syncSalesRanks() {
  if (SYNC_MODE !== 'full' || String(process.env.RANK_SYNC || 'on') === 'off') return;
  const ref = db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_ranks`), d0 = await ref.get();
  let known = {}; try { known = JSON.parse((d0.exists && d0.data().r) || '{}') || {}; } catch (e) { known = {}; }
  const day = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  const asins = [...new Set(Object.values(SNAP.inventory || {}).filter((x) => x && x.account === ACCOUNT_LABEL && /^[A-Z0-9]{10}$/.test(String(x.asin || ''))).map((x) => String(x.asin)))];
  const need = asins.filter((a) => !known[a] || known[a][4] !== day);
  const MAX = Math.max(0, Number(process.env.RANK_CALLS || 40));
  let calls = 0, got = 0;
  for (let i = 0; i < need.length && calls < MAX; i += 20, calls++) {
    const chunk = need.slice(i, i + 20);
    try {
      const res = await spClient.callAPI({ operation: 'searchCatalogItems', endpoint: 'catalogItems', options: { version: '2022-04-01' },
        query: { marketplaceIds: [MARKETPLACE_ID], identifiers: chunk, identifiersType: 'ASIN', includedData: ['salesRanks'], pageSize: 20 } });
      const out = {};
      (res.items || res.payload?.items || []).forEach((it) => {
        const sr = (it.salesRanks || []).find((x) => x.marketplaceId === MARKETPLACE_ID) || (it.salesRanks || [])[0] || {};
        const dg = (sr.displayGroupRanks || []).filter((x) => +x.rank > 0).sort((a, b) => a.rank - b.rank)[0];
        const cl = (sr.classificationRanks || []).filter((x) => +x.rank > 0).sort((a, b) => a.rank - b.rank)[0];
        if (dg || cl) out[it.asin] = [dg ? +dg.rank : 0, dg ? String(dg.title || dg.websiteDisplayGroup || '') : '', cl ? +cl.rank : 0, cl ? String(cl.title || '') : '', day];
      });
      chunk.forEach((a) => { known[a] = out[a] || [0, '', 0, '', day]; if (out[a]) got++; });
    } catch (e) { console.warn('Sales rank lookup failed (next run retries):', e.message || e); break; }
    await new Promise((r) => setTimeout(r, 600));
  }
  const live = new Set(asins); Object.keys(known).forEach((a) => { if (!live.has(a)) delete known[a]; });
  const json = JSON.stringify(known);
  if (!d0.exists || d0.data().r !== json) await ref.set({ r: json, at: Date.now() });
  console.log(`Sales ranks: ${got} read now, ${Math.max(0, need.length - calls * 20)} left for later runs, ${asins.length} ASINs listed.`);
}

// ── Auto-mapping, EXACT matches only (owner 15 Dec 2026, "auto map with LOTS and vendor which has exact match, suggested match where applicable") ──
// A listing with NO saved mapping is mapped to a LOTS product when (a) the LOTS product carries this ASIN, or (b) Amazon's barcode of the
// ASIN = the LOTS barcode - and the Amazon title is NOT a pack / set / combo and the LOTS name is not a pack (those go to the page's
// "check pack" list). Vendor (purchase-bill) exact matches + name suggestions are done on the Amazon page (console/auto-map.js),
// which has the purchase bills. Record source 'auto-lots-asin' / 'auto-barcode'. Never overwrites a saved mapping. 0 extra reads (cost data
// is already loaded), 1 write per run only when something new was mapped. Env AUTO_MAP=off stops it.
let NAME_MAP_FOR_AUTO = null;
// owner 27 Dec 2026: NOT live yet - the Add ASIN + Order Mapper name auto-map runs only with env AUTO_MAP_MORE=on (owner switches it on)
const AUTO_MAP_MORE = String(process.env.AUTO_MAP_MORE || 'off') === 'on';
async function autoMapExact(inv, known) {
  if (String(process.env.AUTO_MAP || 'on') === 'off') return;
  if (AUTO_MAP_MORE) try { NAME_MAP_FOR_AUTO = await loadNameMap(); } catch (e) { NAME_MAP_FOR_AUTO = null; }
  const c = await loadCostData(), strip = (x) => String(x || '').replace(/\D/g, '').replace(/^0+/, '');
  const packOf = (t) => { const r = /pack\s*of\s*(\d{1,2})|set\s*of\s*(\d{1,2})|combo\s*of\s*(\d{1,2})|\b(\d{1,2})\s*-?\s*(?:pack|pcs|pieces|units)\b|\bpk\s*-?\s*(\d{1,2})\b|\(\s*(\d{1,2})\s*[x×]\s*/i.exec(String(t || '')); const n = r ? +(r[1] || r[2] || r[3] || r[4] || r[5] || r[6]) : 1; return n >= 1 && n <= 50 ? n : 1; };
  const byAsin = {}, byBc = {};
  Object.values(c.lots).forEach((p) => { if (!p || bestSlab(p) == null) return;
    if (p.asin) byAsin[String(p.asin).trim().toUpperCase()] = p;
    const b = strip(p.barcode); if (b.length >= 8) (byBc[b] = byBc[b] || []).push(p); });
  const add = {}, now = new Date().toISOString(); let n = 0;
  for (const x of inv) {
    const A = String(x.asin).toUpperCase(); if (c.map[A] || add[A]) continue;
    if (packOf(x.name) > 1) continue;                                  // pack listing -> page "check pack"
    let p = byAsin[A], src = 'auto-lots-asin';
    if (!p) { const bc = strip((known[A] || [])[1]); const hits = bc.length >= 8 ? (byBc[bc] || []) : []; if (hits.length === 1) { p = hits[0]; src = 'auto-barcode'; } }
    if (!p && AUTO_MAP_MORE && NAME_MAP_FOR_AUTO) { const nm = NAME_MAP_FOR_AUTO[normalizeName(x.name)];   // owner 26 Dec 2026: names staff confirmed in the Order Mapper / order scanner
      if (nm && nm.code && nm.vendorName === 'LOTS' && c.lots[String(nm.code)] && bestSlab(c.lots[String(nm.code)]) != null) { p = c.lots[String(nm.code)]; src = 'auto-namemap'; } }
    if (!p || packOf(p.name) > 1) continue;
    add[A] = { code: String(p.code), name: p.name || '', vendorName: 'LOTS', parts: [{ code: String(p.code), name: p.name || '', qty: 1 }], savedAt: now, source: src };
    n++;
  }
  if (!n) { console.log('Auto-mapping: no new exact LOTS match.'); return; }
  const A0 = dbMain.collection('aikm_admin');
  await A0.doc('spapiAsinLotsMap').set({ map: add, savedAt: now }, { merge: true }).catch(() => A0.doc('spapiAsinLotsMap2').set({ map: add, savedAt: now }, { merge: true }));
  Object.assign(c.map, add);
  console.log(`Auto-mapping: ${n} listing(s) mapped to LOTS by exact ASIN / barcode / confirmed order-mapper name: ${Object.keys(add).slice(0, 15).join(', ')}${n > 15 ? ' ...' : ''}`);
}

async function runNightlyTaxMrpFix() {
  if (SYNC_MODE !== 'full' || String(process.env.NIGHTLY_FIX || 'on') === 'off') return;
  const IST = 5.5 * 3600e3, ist = new Date(Date.now() + IST), day = ist.toISOString().slice(0, 10), hr = ist.getUTCHours();
  const live = hr >= 2 && hr < 9;   // window 2 AM - 9 AM IST (full runs every 2 h, so at least 3 chances); outside it: preview in the log only, 0 writes
  const ref = db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_autoFix`), st0 = live ? await ref.get() : null, st = st0 && st0.exists ? st0.data() : {};
  if (live && st.day === day) return;
  const { lots, map } = await loadCostData();
  const tries = st.tries || {}, newTries = {}, now = Date.now();
  const num = (x) => { const n = parseFloat(x); return isNaN(n) ? null : n; };
  const hsnN = (h) => { const d = String(h == null ? '' : h).replace(/\D/g, ''); return d || null; };
  const packOf = (t) => { const r = /pack\s*of\s*(\d{1,2})|set\s*of\s*(\d{1,2})|combo\s*of\s*(\d{1,2})|\b(\d{1,2})\s*-?\s*(?:pack|pcs|pieces|units)\b/i.exec(String(t || '')); const n = r ? +(r[1] || r[2] || r[3] || r[4]) : 1; return n >= 1 && n <= 50 ? n : 1; };
  // owner 27 Dec 2026 "if it is mapped with vendors then also update the same": vendor (purchase-bill) mappings use the MRP / GST / HSN saved
  // with the mapping (from the vendor's latest bill at mapping time; MRP already x pack qty). Metro Wholesale is skipped (owner: Metro data not reliable).
  // Mixed combos (LOTS + vendor items): MRP = sum, GST = highest, HSN of the highest-GST item. Missing values are simply not pushed.
  const gstOk = (g) => g != null && g >= 0 && g <= 40, hsnOk = (h) => !!h && h.length >= 4 && h.length <= 8;
  function vendorFor(m) {
    if (/metro/i.test(String(m.vendorName || '') + ' ' + String((m.vendor || {}).vendorFull || ''))) return null;
    const v = m.vendor || {}, q = Math.max(1, +v.qty || 1), mrp = num(v.mrp), g = num(v.gst), h = hsnN(v.hsn);
    return { mrp: mrp && mrp > 0 ? Math.round(mrp * 100) / 100 : null, gst: gstOk(g) ? g : null, hsn: hsnOk(h) ? h : null, single: q === 1, vend: 1 };
  }
  function lotsFor(asin) {
    const m = map[asin]; if (!m) return null;
    if (m.vendorName && m.vendorName !== 'LOTS') return m.vendor ? vendorFor(m) : null;
    const L = lotsFor0(asin); if (!L || !(Array.isArray(m.extra) && m.extra.length)) return L;
    let mrp = L.mrp, gst = L.gst, hsn = L.hsn;   // mixed combo: add the vendor parts
    for (const e of m.extra) {
      if (/metro/i.test(String(e.vendorName || '') + ' ' + String(e.vendorFull || ''))) return null;
      const em = num(e.mrp), eg = num(e.gst);
      mrp = mrp != null && em && em > 0 ? Math.round((mrp + em) * 100) / 100 : null;
      if (!gstOk(eg)) gst = null; else if (gst != null && eg > gst) { gst = eg; hsn = hsnN(e.hsn); }
    }
    return { mrp, gst, hsn: hsnOk(hsn) ? hsn : null, single: false, vend: 1 };
  }
  function lotsFor0(asin) {   // LOTS product (or a pack / combo built from LOTS items) for a SAVED mapping
    const m = map[asin]; if (!m || (m.vendorName && m.vendorName !== 'LOTS')) return null;
    const parts = Array.isArray(m.parts) && m.parts.length ? m.parts : (m.code ? [{ code: m.code, qty: 1 }] : []);
    if (!parts.length) return null;
    let mrp = 0, mrpOk = true, gst = null, hsn = null, gOk = true;
    for (const x of parts) {
      const p = lots[String(x.code)]; if (!p) return null;
      const u = Math.max(1, +x.qty || 1) / Math.max(1, parseInt(x.lotsPack) || 1), pm = num(p.mrp), g = num(p.gst);
      pm && pm > 0 ? mrp += pm * u : mrpOk = false;
      if (g == null) gOk = false; else if (gst == null || g > gst) { gst = g; hsn = p.hsn || null; }
    }
    const single = parts.length === 1 && (+parts[0].qty || 1) === 1 && !(parseInt(parts[0].lotsPack) > 1);
    return { mrp: mrpOk ? Math.round(mrp * 100) / 100 : null, gst: gOk ? gst : null, hsn: hsnN(hsn), single };
  }
  const mrpQ = [], taxQ = [];
  Object.values(SNAP.inventory).forEach((i) => {
    if (!i || i.account !== ACCOUNT_LABEL || !i.sku || !i.asin) return;
    if (i.fulfillmentChannel && i.fulfillmentChannel !== 'DEFAULT') return;   // FBA listings: leave alone
    const L = lotsFor(i.asin); if (!L) return;
    // MRP
    if (L.mrp != null && mrpQ.length < 250) {
      const am = num(i.mrp), price = num(i.price);
      const differs = am == null || Math.abs(am - L.mrp) >= 0.5, ratioOk = am == null || (am / L.mrp > 0.65 && am / L.mrp < 1.35);
      const packTitle = L.single && packOf(i.name) > 1, priceOver = price != null && price > L.mrp;
      const key = 'm|' + i.sku + '|' + L.mrp, t = tries[key] || 0;
      if (differs && ratioOk && !packTitle && !priceOver && t < 2) { mrpQ.push([i, L.mrp]); newTries[key] = t + 1; }
    }
    // GST + HSN
    if (taxQ.length < 250) {
      const fix = {}, amzG = i.taxCode && i.taxCode in TAX_CODE_RATE ? TAX_CODE_RATE[i.taxCode] : null, amzH = hsnN(i.hsnCode);
      if (L.gst != null && L.gst in GST_CODE && amzG !== L.gst) fix.taxCode = GST_CODE[L.gst];
      if (L.hsn && (!amzH || (amzH !== L.hsn && !amzH.startsWith(L.hsn)))) fix.hsnCode = L.hsn;
      const l = i.lastTaxPush;
      const recent = l && ((l.status === 'failed' && now - l.at < 3 * 864e5) ||
        (l.status === 'applied' && now - l.at < 864e5 && (!fix.taxCode || l.taxCode === fix.taxCode) && (!fix.hsnCode || l.hsnCode === fix.hsnCode)));
      const key = 't|' + i.sku + '|' + (fix.taxCode || '') + '|' + (fix.hsnCode || ''), t = tries[key] || 0;
      if ((fix.taxCode || fix.hsnCode) && !recent && t < 2) { taxQ.push([i, fix]); newTries[key] = t + 1; }
    }
  });
  const nV = mrpQ.concat(taxQ).filter(([i]) => (lotsFor(i.asin) || {}).vend).length;
  if (!live) {
    console.log(`Nightly MRP + GST/HSN fix PREVIEW (runs for real 2-9 AM IST): would queue ${mrpQ.length} MRP and ${taxQ.length} GST/HSN update(s).`);
    mrpQ.slice(0, 5).forEach(([i, v]) => console.log(`  MRP ${i.sku}: ${i.mrp ?? 'not set'} -> ${v}`));
    taxQ.slice(0, 5).forEach(([i, f]) => console.log(`  GST/HSN ${i.sku}: ${i.taxCode || '-'} / ${i.hsnCode || '-'} -> ${f.taxCode || 'same'} / ${f.hsnCode || 'same'}`));
    return;
  }
  const W = []; const ts = admin.firestore.FieldValue.serverTimestamp();
  mrpQ.forEach(([i, v]) => W.push([dbMain.collection('spapiMrpUpdates').doc(`${ACCOUNT_LABEL}_${i.sku}`),
    { account: ACCOUNT_LABEL, sku: i.sku, oldMrp: i.mrp ?? null, newMrp: v, status: 'pending', source: 'nightly', requestedAt: ts }, false]));
  taxQ.forEach(([i, f]) => { const d = { account: ACCOUNT_LABEL, sku: i.sku, status: 'pending', source: 'nightly', requestedAt: ts };
    if (f.taxCode) d.newTaxCode = f.taxCode; if (f.hsnCode) d.newHsnCode = f.hsnCode;
    W.push([dbMain.collection('spapiHsnUpdates').doc(`${ACCOUNT_LABEL}_${i.sku}`), d, true]); });
  for (let k = 0; k < W.length; k += 400) { const b = dbMain.batch(); W.slice(k, k + 400).forEach(([r, d, merge]) => merge ? b.set(r, d, { merge: true }) : b.set(r, d)); await b.commit(); }
  // keep only the tries of targets still open (others are fixed or changed)
  const keep = {}; Object.keys(newTries).forEach((k) => { keep[k] = newTries[k]; });
  await ref.set({ day, at: now, mrp: mrpQ.length, tax: taxQ.length, tries: keep });
  console.log(`Nightly MRP + GST/HSN fix: queued ${mrpQ.length} MRP and ${taxQ.length} GST/HSN update(s) from LOTS + vendor bills (${nV} vendor-mapped; sent at the next sync).`);
  if (mrpQ.length || taxQ.length) try {
    const { notify } = require('./telegram');
    await notify(`🌙 <b>Nightly MRP / GST-HSN fix · ${ACCOUNT_LABEL}</b>\nQueued ${mrpQ.length} MRP + ${taxQ.length} GST/HSN update(s) from LOTS + vendor bills (${nV} vendor-mapped). Amazon is updated at the next sync.`, { html: true, cat: 'system' });
  } catch (e) { /* Telegram optional */ }
}

async function syncOrders() {
  // Orders changed since the last sync (new orders AND status changes like cancellations),
  // with a 10-minute overlap. First run / no history: orders created in the last 24 hours.
  const lastOk = prevSnapMeta && prevSnapMeta.ordersSyncedAt;
  const query = { MarketplaceIds: [MARKETPLACE_ID] };
  if (lastOk && RUN_STARTED - lastOk < 3 * 864e5) query.LastUpdatedAfter = new Date(lastOk - 10 * 60 * 1000).toISOString();
  else query.CreatedAfter = new Date(RUN_STARTED - 24 * 60 * 60 * 1000).toISOString();
  // One-time backfill: only for orders ALREADY in the snapshot that lack the deliver-by date.
  // Re-read from the oldest such order onwards; orders we never had are skipped (no item calls).
  const needDates = Object.values(SNAP.orders).filter((o) => o.account === ACCOUNT_LABEL && !o.latestDeliveryDate && o.purchaseDate);
  if (!(prevSnapMeta && prevSnapMeta.deliveryBackfilled) && needDates.length) {
    const oldest = needDates.reduce((m, o) => (o.purchaseDate < m ? o.purchaseDate : m), needDates[0].purchaseDate);
    delete query.LastUpdatedAfter;
    query.CreatedAfter = new Date(new Date(oldest).getTime() - 60 * 60 * 1000).toISOString();
    deliveryBackfillRun = true;
    console.log(`Orders: one-time deliver-by backfill for ${needDates.length} existing orders (from ${oldest})`);
  } else if (!(prevSnapMeta && prevSnapMeta.deliveryBackfilled)) deliveryBackfillRun = true;
  const orders = [];
  let nextToken = null, pages = 0;
  do {
    const res = await spClient.callAPI({ operation: 'getOrders', endpoint: 'orders',
      query: nextToken ? { MarketplaceIds: [MARKETPLACE_ID], NextToken: nextToken } : query });
    orders.push(...(res.Orders || res.payload?.Orders || []));
    nextToken = res.NextToken || res.payload?.NextToken || null;
    if (nextToken) await new Promise((r) => setTimeout(r, 1000));
  } while (nextToken && ++pages < 40);
  console.log(`Orders: ${orders.length} changed since ${query.LastUpdatedAfter || query.CreatedAfter}`);

  let batch = db.batch();
  let financeFailCount = 0, written = 0, unchanged = 0;

  let pending = 0;
  const flush = async () => { if (pending) { await batch.commit(); batch = db.batch(); pending = 0; } };
  for (const order of orders) {
    const existing = SNAP.orders[`${ACCOUNT_LABEL}_${sidSafe(order.AmazonOrderId)}`];
    // During the backfill, skip old orders we never tracked (and are not recently updated).
    if (deliveryBackfillRun && !existing && order.LastUpdateDate && (lastOk ? new Date(order.LastUpdateDate).getTime() < lastOk - 10 * 60 * 1000 : new Date(order.PurchaseDate).getTime() < RUN_STARTED - 864e5)) continue;
    let items = existing && Array.isArray(existing.items) && existing.items.length ? existing.items : [];
    // Buyer cancel request (owner 9 Dec 2026): Amazon flags it on the order ITEMS (IsBuyerRequestedCancel) and bumps
    // LastUpdateDate. Items are cached, so an Unshipped self-ship order that changed is asked again (Amazon API only, 0 Firebase).
    let bcr = existing ? existing.bcr || null : null;
    const recheckCancel = existing && items.length && order.OrderStatus === 'Unshipped' && order.FulfillmentChannel === 'MFN'
      && order.LastUpdateDate && order.LastUpdateDate !== existing.lu;
    if (recheckCancel) items = [];
    if (!items.length) try {
      const itemsRes = await spClient.callAPI({
        operation: 'getOrderItems',
        endpoint: 'orders',
        path: { orderId: order.AmazonOrderId },
      });
      const bc = (itemsRes.OrderItems || []).find((li) => li.BuyerRequestedCancel && String(li.BuyerRequestedCancel.IsBuyerRequestedCancel) === 'true');
      bcr = bc ? String(bc.BuyerRequestedCancel.BuyerCancelReason || 'Buyer asked to cancel').slice(0, 80) : null;
      items = (itemsRes.OrderItems || []).map((li) => {
        const price = parseFloat(li.ItemPrice?.Amount) || 0;
        const tax = parseFloat(li.ItemTax?.Amount) || 0;
        const exclTaxPrice = price - tax;
        return {
          title: li.Title || '',
          asin: li.ASIN || '',
          sku: li.SellerSKU || '',
          qty: li.QuantityOrdered || 0,
          price, tax,
          taxPercent: exclTaxPrice > 0 ? Math.round((tax / exclTaxPrice) * 1000) / 10 : 0,
        };
      });
    } catch (e) {
      console.warn(`getOrderItems failed for ${order.AmazonOrderId}:`, e.message || e);
      if (recheckCancel) items = existing.items; // keep the cached items
    }
    if (!(existing && existing.items && existing.items.length) || recheckCancel) await new Promise((r) => setTimeout(r, 600));

    let amazonFees = existing && existing.amazonFees != null ? existing.amazonFees : null;
    // Finance API paused by the guard (no permission yet) -> do not even try, no waiting.
    if (amazonFees == null && (!existing || SYNC_MODE === 'full') && !apiGuard.isBlocked('finances', 'listFinancialEventsByOrderId')) try {
      const finRes = await spClient.callAPI({
        operation: 'listFinancialEventsByOrderId',
        endpoint: 'finances',
        path: { orderId: order.AmazonOrderId },
      });
      const shipmentEvents = finRes.payload?.FinancialEvents?.ShipmentEventList
        || finRes.FinancialEvents?.ShipmentEventList || [];
      let feeTotal = 0, hasFeeData = false;
      shipmentEvents.forEach((se) => {
        (se.ShipmentItemList || []).forEach((item) => {
          (item.ItemFeeList || []).forEach((fee) => {
            const amt = parseFloat(fee.FeeAmount?.CurrencyAmount ?? fee.FeeAmount?.Amount);
            if (!isNaN(amt)) { feeTotal += amt; hasFeeData = true; }
          });
        });
      });
      if (hasFeeData) amazonFees = Math.abs(feeTotal);
      await new Promise((r) => setTimeout(r, 600));
    } catch (e) { financeFailCount++; if (!e.guardSkipped) await new Promise((r) => setTimeout(r, 600)); }

    const ref = db.collection('spapiOrders').doc(`${ACCOUNT_LABEL}_${sidSafe(order.AmazonOrderId)}`);
    const orderData = {
      account: ACCOUNT_LABEL,
      orderId: order.AmazonOrderId,
      status: order.OrderStatus,
      isCanceled: order.OrderStatus === 'Canceled',
      total: order.OrderTotal?.Amount || null,
      purchaseDate: order.PurchaseDate,
      fulfillmentChannel: order.FulfillmentChannel,
      isEasyShip: !!order.EasyShipShipmentStatus,
      pay: order.PaymentMethod || null,             // 'COD' / 'Other' (prepaid) - dashboard "COD still to come" (owner 8 Dec 2026)
      esSt: order.EasyShipShipmentStatus || null,   // Easy Ship delivery status (Delivered / ReturnedToSeller ...)
      // when esSt took its current value (owner 11 Dec 2026, "Return not received" - SAFE-T window counts from "returned to seller")
      esAt: !order.EasyShipShipmentStatus ? null : (existing && existing.esSt === order.EasyShipShipmentStatus && existing.esAt) ? existing.esAt : (order.LastUpdateDate || new Date().toISOString()),
      shipServiceLevel: order.ShipServiceLevel || null,
      earliestShipDate: order.EarliestShipDate || null,
      latestShipDate: order.LatestShipDate || null,
      earliestDeliveryDate: order.EarliestDeliveryDate || null,
      latestDeliveryDate: order.LatestDeliveryDate || null, // Amazon's "deliver by" date
      items, amazonFees,
      lu: order.LastUpdateDate || null,   // Amazon's last change - a new value on an Unshipped order = re-check the cancel flag
      bcr: order.OrderStatus === 'Unshipped' || order.OrderStatus === 'PartiallyShipped' ? bcr : null, // buyer's cancel reason
    };
    const same = existing && ['status', 'total', 'isEasyShip', 'pay', 'esSt', 'latestShipDate', 'latestDeliveryDate', 'amazonFees', 'lu', 'bcr'].every((k) => String(existing[k] ?? '') === String(orderData[k] ?? ''))
      && (existing.items || []).length === items.length;
    if (same) { unchanged++; continue; }
    batch.set(ref, { ...orderData, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
    snapPatch('orders', ref.id, orderData);
    written++;
    if (++pending >= 400) await flush(); // Firestore allows max 500 writes per batch
  }

  await flush();
  ordersSyncedOk = true;
  console.log(`Orders synced: ${written} saved, ${unchanged} unchanged`);
  if (financeFailCount > 0) console.log(`Finances API still blocked (${financeFailCount}/${orders.length} orders)`);
  await fillMissingDeliveryDates().catch((e) => console.warn('Deliver-by refresh skipped:', e.message || e));
  await refreshCodOrders().catch((e) => console.warn('COD refresh skipped:', e.message || e));
  await refreshEasyShip().catch((e) => console.warn('Easy Ship status check skipped:', e.message || e));
  return orders;
}

// ── Real Amazon fees per order (Finance API, owner 6 Nov 2026) ──
// One listFinancialEvents call returns up to 100 orders' fees, so this is far cheaper than one call per order.
// Reads the fees Amazon POSTED since the last run (2-day overlap for late postings), 15 days per run until it has
// caught up with the 90-day order window. Saved on each order in the snapshot only (0 extra Firebase reads/writes):
//   order.fees = { ref, close, ship, other, total, shipCharge, refunded, types: { FeeType: amount }, ev: { <event>: [...] } }
// ref = referral fee (Commission), close = closing fee, ship = Easy Ship / weight-handling fees. Amounts are what
// Amazon charged (positive = charged to you); refund events reverse part of them, so the totals are net.
const FEE_KEYS = (t) => /commission|referral/i.test(t) ? 'r' : /closing/i.test(t) ? 'c' : /ship|weight|handl|pick/i.test(t) ? 's' : 'o';
const money = (x) => { const v = parseFloat(x && (x.CurrencyAmount ?? x.Amount)); return isNaN(v) ? 0 : v; };
const r2 = (v) => Math.round(v * 100) / 100;
function orderFeesFrom(ev) {
  const o = { ref: 0, close: 0, ship: 0, other: 0, shipCharge: 0, refundAmt: 0, refunded: false, types: {} };
  Object.entries(ev).forEach(([k, e]) => {
    if (k.startsWith('R')) o.refunded = true;
    o.ref -= e[0]; o.close -= e[1]; o.ship -= e[2]; o.other -= e[3]; o.shipCharge += e[4];
    o.refundAmt -= e[6] || 0;
    Object.entries(e[5] || {}).forEach(([t, v]) => { o.types[t] = r2((o.types[t] || 0) - v); });
  });
  ['ref', 'close', 'ship', 'other', 'shipCharge', 'refundAmt'].forEach((k) => { o[k] = r2(o[k]); });
  o.total = r2(o.ref + o.close + o.ship + o.other);
  return o;
}
async function syncOrderFees() {
  if (apiGuard.isBlocked('finances', 'listFinancialEvents')) { console.log('Order fees: Finance API paused by the guard (no permission) - skipped.'); return; }
  const now = Date.now(), last = prevSnapMeta && prevSnapMeta.feesPostedAt;
  const from = last ? Math.max(last - 2 * 864e5, now - 89 * 864e5) : now - 89 * 864e5;
  const to = Math.min(from + 15 * 864e5, now - 5 * 60e3);
  let token = null, pages = 0, events = 0, hit = 0;
  const touched = new Set();
  const take = (kind, list, itemsKey, chargesKey, feesKey) => (list || []).forEach((se) => {
    const id = se.AmazonOrderId, docId = `${ACCOUNT_LABEL}_${sidSafe(id)}`, o = id && SNAP.orders[docId];
    events++;
    if (!o) return;
    const e = [0, 0, 0, 0, 0, {}];   // referral, closing, ship fees, other fees, shipping charged, {fee types}, [refund]
    (se[itemsKey] || []).forEach((it) => {
      (it[feesKey] || []).forEach((f) => { const v = money(f.FeeAmount), t = f.FeeType || 'Fee'; if (!v) return;
        e['rcso'.indexOf(FEE_KEYS(t))] += v; e[5][t] = r2((e[5][t] || 0) + v); });
      (it[chargesKey] || []).forEach((c) => { const v = money(c.ChargeAmount);
        if (/shipping/i.test(c.ChargeType || '') && !/tax|discount/i.test(c.ChargeType)) e[4] += v;
        if (kind === 'R') e[6] = (e[6] || 0) + v; });   // money given back to the buyer (incl. GST), negative
    });
    for (let i = 0; i < 5; i++) e[i] = r2(e[i]);
    if (e[6] != null) e[6] = r2(e[6]);
    const ev = { ...((o.fees && o.fees.ev) || {}) };
    ev[`${kind}${se.PostedDate || ''}`] = e;   // same event read twice (overlap) just overwrites itself
    // size (8 Nov 2026): only the raw events are saved; the page adds them up (console/order-fees.js feesOf)
    Object.values(ev).forEach((x) => { if (x[5] && !Object.keys(x[5]).length) x.length = 5; });
    snapPatch('orders', docId, { fees: { ev } });
    touched.add(docId); hit++;
  });
  do {
    const res = await spClient.callAPI({ operation: 'listFinancialEvents', endpoint: 'finances',
      query: token ? { NextToken: token } : { PostedAfter: new Date(from).toISOString(), PostedBefore: new Date(to).toISOString(), MaxResultsPerPage: 100 } });
    const p = res.payload || res, fe = p.FinancialEvents || {};
    take('S', fe.ShipmentEventList, 'ShipmentItemList', 'ItemChargeList', 'ItemFeeList');
    take('R', fe.RefundEventList, 'ShipmentItemAdjustmentList', 'ItemChargeAdjustmentList', 'ItemFeeAdjustmentList');
    token = p.NextToken || null;
  } while (token && ++pages < 120);
  if (token) { console.log(`Order fees: stopped after ${pages} pages - continues from the same date next run.`); return; }
  feesPostedAt = to;
  console.log(`Order fees: ${new Date(from).toISOString().slice(0, 10)} → ${new Date(to).toISOString().slice(0, 16)} · ${events} Amazon events · fees saved on ${touched.size} orders${to < now - 864e5 ? ' (still catching up - next window next run)' : ''}.`);
}

// Amazon often adds the "deliver by" date a little after the order arrives, without changing
// LastUpdateDate — so the normal "changed since" read never sees it. Re-ask Amazon for those
// orders directly, 50 order IDs per call (a few calls per run, unshipped & newest first).
// ── COD still to come (owner 8 Dec 2026, dashboard Amazon balance band) ──
// Payment method + Easy Ship delivery status per order (snapshot only, 0 Firebase). Fills orders of the last 20 days that were saved
// before `pay` existed (newest first), and re-checks open Easy Ship COD orders every 4 h. Max 4 getOrders calls (50 ids each) per run.
const ES_DONE = /^(Delivered|RejectedByBuyer|Undeliverable|ReturningToSeller|ReturnedToSeller|Lost|Damaged|LabelCanceled)$/i;
async function refreshCodOrders() {
  const now = Date.now(), from = now - 20 * 864e5;
  const due = Object.values(SNAP.orders).filter((o) => {
    if (o.account !== ACCOUNT_LABEL || o.isCanceled || !o.orderId || o.fulfillmentChannel === 'AFN') return false;
    const t = Date.parse(o.purchaseDate); if (isNaN(t) || t < from) return false;
    if (o.pay === undefined) return !o.payCheckedAt || now - o.payCheckedAt > 864e5;
    return o.pay === 'COD' && o.isEasyShip && !ES_DONE.test(o.esSt || '') && now - (o.payCheckedAt || 0) > 4 * 3600e3;
  }).sort((a, b) => String(b.purchaseDate).localeCompare(String(a.purchaseDate)));
  if (!due.length) return;
  let checked = 0, cod = 0;
  for (let i = 0; i < due.length && i / 50 < 4; i += 50) {
    const ids = due.slice(i, i + 50).map((o) => o.orderId);
    const res = await spClient.callAPI({ operation: 'getOrders', endpoint: 'orders', query: { MarketplaceIds: [MARKETPLACE_ID], AmazonOrderIds: ids } });
    const byId = {}; (res.Orders || res.payload?.Orders || []).forEach((o) => { byId[o.AmazonOrderId] = o; });
    for (const id of ids) {
      const a = byId[id], patch = { payCheckedAt: now };
      if (a) {
        patch.pay = a.PaymentMethod || null; patch.esSt = a.EasyShipShipmentStatus || null;
        const cur = SNAP.orders[`${ACCOUNT_LABEL}_${sidSafe(id)}`] || {};
        if (patch.esSt && patch.esSt !== cur.esSt) patch.esAt = a.LastUpdateDate || new Date(now).toISOString();
        if (a.OrderStatus) { patch.status = a.OrderStatus; patch.isCanceled = a.OrderStatus === 'Canceled'; }
        if (patch.pay === 'COD') cod++;
      }
      snapPatch('orders', `${ACCOUNT_LABEL}_${sidSafe(id)}`, patch); checked++;
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  console.log(`COD refresh: ${checked} orders checked (${cod} COD), ${Math.max(0, due.length - checked)} left for next runs`);
}

// EASY SHIP STATUS CATCH-UP (owner 31 Dec 2026, RTO by courier): esSt is saved only since 8 Dec 2026 and refreshCodOrders re-checks COD orders of 20 days
// only, so ~1,000+ older / prepaid Easy Ship orders per account had NO delivery status. FULL runs: asks Amazon for shipped Easy Ship orders of 90 days
// without a status (once a week per order) or still open / on the way back (every 2 days). Max 6 getOrders calls (50 ids each) per run, newest first. 0 Firebase reads.
async function refreshEasyShip() {
  if (SYNC_MODE !== 'full') return;
  const now = Date.now(), MAX_CALLS = 6;
  const due = Object.values(SNAP.orders).filter((o) => {
    if (o.account !== ACCOUNT_LABEL || !o.isEasyShip || o.isCanceled || !o.orderId || o.fulfillmentChannel === 'AFN' || !/^shipped/i.test(o.status || '')) return false;
    const t = Date.parse(o.purchaseDate); if (isNaN(t) || t < now - 90 * 864e5 || t > now - 2 * 864e5) return false;
    if (/^(Delivered|ReturnedToSeller|Lost|Damaged|LabelCanceled)$/i.test(o.esSt || '')) return false;
    return now - (o.esChk || 0) > (o.esSt ? 2 : 7) * 864e5;
  }).sort((a, b) => String(b.purchaseDate).localeCompare(String(a.purchaseDate)));
  if (!due.length) return;
  let n = 0; const got = {};
  for (let i = 0; i < due.length && i / 50 < MAX_CALLS; i += 50) {
    const ids = due.slice(i, i + 50).map((o) => o.orderId);
    const res = await spClient.callAPI({ operation: 'getOrders', endpoint: 'orders', query: { MarketplaceIds: [MARKETPLACE_ID], AmazonOrderIds: ids } });
    const byId = {}; (res.Orders || res.payload?.Orders || []).forEach((o) => { byId[o.AmazonOrderId] = o; });
    for (const id of ids) {
      const a = byId[id], key = `${ACCOUNT_LABEL}_${sidSafe(id)}`, patch = { esChk: now }, st = a && a.EasyShipShipmentStatus;
      if (st && st !== (SNAP.orders[key] || {}).esSt) { patch.esSt = st; patch.esAt = a.LastUpdateDate || new Date(now).toISOString(); }
      got[st || 'none'] = (got[st || 'none'] || 0) + 1; snapPatch('orders', key, patch); n++;
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  console.log(`Easy Ship status: ${n} orders checked (${Object.keys(got).map((k) => k + ' ' + got[k]).join(', ')}), ${due.length - n} left for next runs`);
}

async function fillMissingDeliveryDates() {
  const now = Date.now();
  const due = Object.values(SNAP.orders).filter((o) => {
    if (o.account !== ACCOUNT_LABEL || o.latestDeliveryDate || o.isCanceled || !o.orderId) return false;
    if (/^pending|cancel/i.test(o.status || '')) return false;
    const open = /unshipped|partially/i.test(o.status || '');
    if (!o.dlvCheckedAt) return true;                          // never re-checked
    return open && now - o.dlvCheckedAt > 3 * 3600e3;          // open orders: retry every 3 h
  }).sort((a, b) => (/unshipped|partially/i.test(b.status || '') - /unshipped|partially/i.test(a.status || '')) || String(b.purchaseDate).localeCompare(String(a.purchaseDate)));
  if (!due.length) return;
  const MAX_CALLS = 8;
  let found = 0, checked = 0, batch = db.batch(), pending = 0;
  for (let i = 0; i < due.length && i / 50 < MAX_CALLS; i += 50) {
    const ids = due.slice(i, i + 50).map((o) => o.orderId);
    const res = await spClient.callAPI({ operation: 'getOrders', endpoint: 'orders',
      query: { MarketplaceIds: [MARKETPLACE_ID], AmazonOrderIds: ids } });
    const byId = {};
    (res.Orders || res.payload?.Orders || []).forEach((o) => { byId[o.AmazonOrderId] = o; });
    for (const id of ids) {
      const a = byId[id], docId = `${ACCOUNT_LABEL}_${sidSafe(id)}`;
      const patch = { dlvCheckedAt: now };
      if (a && a.LatestDeliveryDate) {
        patch.latestDeliveryDate = a.LatestDeliveryDate;
        patch.earliestDeliveryDate = a.EarliestDeliveryDate || null;
        found++;
        batch.set(db.collection('spapiOrders').doc(docId), { latestDeliveryDate: patch.latestDeliveryDate, earliestDeliveryDate: patch.earliestDeliveryDate }, { merge: true });
        if (++pending >= 400) { await batch.commit(); batch = db.batch(); pending = 0; }
      }
      if (a && a.OrderStatus) { patch.status = a.OrderStatus; patch.isCanceled = a.OrderStatus === 'Canceled'; }
      snapPatch('orders', docId, patch);
      checked++;
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  if (pending) await batch.commit();
  console.log(`Deliver-by refresh: ${found} dates found in ${checked} orders (${Math.max(0, due.length - checked)} left for next runs)`);
}

function extractWeightKg(name) {
  if (!name) return null;
  const m = name.match(/(\d+\.?\d*)\s?(kg|kgs|g|gm|gms|grams?|ml|mls?|l|litre|liter|litres|liters)\b/i);
  if (!m) return null;
  const num = parseFloat(m[1]), unit = m[2].toLowerCase();
  if (unit.startsWith('kg')) return num;
  if (unit.startsWith('g')) return num / 1000;
  if (unit.startsWith('ml')) return num / 1000;
  if (unit.startsWith('l')) return num;
  return null;
}

// Speed (8 Nov 2026): the listings report takes Amazon ~3-4 min to build. It is now requested at the very start
// of the run (earlyInventoryReport), so Amazon builds it while Steps 0-1 run; Step 2 only collects it.
let earlyReport = null;
function requestInventoryReport() {
  if (!earlyReport) {
    earlyReport = spClient.callAPI({ operation: 'createReport', endpoint: 'reports',
      body: { reportType: 'GET_MERCHANT_LISTINGS_ALL_DATA', marketplaceIds: [MARKETPLACE_ID] } })
      .then((r) => ({ id: r.reportId, at: Date.now() }));
    earlyReport.catch(() => {});
  }
  return earlyReport;
}
async function syncInventory() {
  console.log('Collecting merchant listings report...');
  const { id: reportId, at: askedAt } = await requestInventoryReport();
  console.log(`Report requested, id: ${reportId} (${Math.round((Date.now() - askedAt) / 1000)} s ago)`);

  let reportDocumentId;
  for (let attempt = 0; attempt < 40; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 10000));
    const status = await spClient.callAPI({ operation: 'getReport', endpoint: 'reports', path: { reportId } });
    console.log(`Poll ${attempt + 1}: status = ${status.processingStatus}`);
    if (status.processingStatus === 'DONE') { reportDocumentId = status.reportDocumentId; break; }
    if (status.processingStatus === 'FATAL' || status.processingStatus === 'CANCELLED')
      throw new Error(`Report generation failed: ${status.processingStatus}`);
  }

  if (!reportDocumentId) { console.log('Report not ready - will retry next run.'); return []; }

  const doc = await spClient.callAPI({ operation: 'getReportDocument', endpoint: 'reports', path: { reportDocumentId } });
  console.log('Report doc type:', typeof doc, Buffer.isBuffer(doc) ? '(Buffer)' : JSON.stringify(Object.keys(doc || {})));

  let docText;
  if (Buffer.isBuffer(doc)) { docText = doc.toString('utf-8'); }
  else if (typeof doc === 'string') { docText = doc; }
  else if (doc && doc.url) {
    const zlib = require('zlib'), https = require('https');
    const rawBuffer = await new Promise((resolve, reject) => {
      https.get(doc.url, (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve(Buffer.concat(chunks)));
        res.on('error', reject);
      }).on('error', reject);
    });
    const isGzip = (doc.compressionAlgorithm || '').toUpperCase() === 'GZIP';
    docText = isGzip ? zlib.gunzipSync(rawBuffer).toString('utf-8') : rawBuffer.toString('utf-8');
  } else { console.log('Unrecognized report shape:', JSON.stringify(doc).slice(0, 300)); return []; }

  const lines = docText.split('\n').filter(Boolean);
  const headers = lines[0].split('\t').map(h => h.replace(/^\uFEFF/, '').trim());
  console.log('Report headers:', JSON.stringify(headers));
  const skuIdx = headers.indexOf('seller-sku'), qtyIdx = headers.indexOf('quantity'),
    priceIdx = headers.indexOf('price'), asinIdx = headers.indexOf('asin1'),
    nameIdx = headers.indexOf('item-name'), categoryIdx = headers.indexOf('zshop-category1'),
    mrpIdx = headers.indexOf('maximum-retail-price'), fcIdx = headers.indexOf('fulfillment-channel'),
    openIdx = headers.indexOf('open-date');   // when the listing was created (owner 12 Nov 2026: shown on the Amazon page)
  console.log('Column indexes - sku:', skuIdx, 'name:', nameIdx, 'asin:', asinIdx, 'category:', categoryIdx, 'mrp:', mrpIdx);

  // Compare against the snapshot (0 reads) instead of reading every inventory doc.
  const existingBySku = SNAP.inventory;
  // Price just pushed by us wins over the listings report for 12 h (owner 8 Dec 2026: Savlon pushed at 117 - live on Amazon - but the
  // tool kept showing 118 because Amazon's listings report still had the old price). Uses the saved manual-price list (1 read per run).
  const keepPrice = {};
  try {
    const hd = await db.collection('spapiSnapshots').doc(`manualHold_${ACCOUNT_LABEL}`).get();
    Object.entries((hd.exists && hd.get('map')) || {}).forEach(([k, v]) => { if (v && v.price && Date.now() - (v.at || 0) < 12 * 36e5) keepPrice[k] = Number(v.price); });
  } catch (e) { /* no list - report price is used */ }
  Object.entries(RECENT_PUSH).forEach(([k, v]) => { keepPrice[k] = v; });

  const batch = db.batch();
  let changedCount = 0, skippedCount = 0;
  const asins = [];
  inventoryFresh = true; // the report arrived - safe to act on these stock numbers this run

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split('\t');
    const sku = cols[skuIdx];
    if (!sku) continue;
    if (isUserDeleted(sku)) continue;   // deleted by the owner from the tool - Amazon's report can still list it for a few hours

    const asin = cols[asinIdx] || null;
    if (asin) { asins.push(asin); skuToAsinMap[sku] = asin; }

    const docId = `${ACCOUNT_LABEL}_${sidSafe(sku)}`;
    const fc = fcIdx >= 0 ? (cols[fcIdx] || '').trim() : '';
    reportSkus.add(sku);
    if (SNAP.inventory[docId]) SNAP.inventory[docId].fulfillmentChannel = fc || 'DEFAULT';
    const openDate = openIdx >= 0 ? (cols[openIdx] || '').trim() || null : null;
    if (openDate && SNAP.inventory[docId] && SNAP.inventory[docId].openDate !== openDate) snapPatch('inventory', docId, { openDate });   // snapshot only - 0 extra writes
    const newData = {
      account: ACCOUNT_LABEL, sku,
      name: cols[nameIdx] || '',
      asin, category: cols[categoryIdx] || '',
      weightKg: extractWeightKg(cols[nameIdx] || ''),
      quantity: parseInt(cols[qtyIdx], 10) || 0,
      price: parseFloat(cols[priceIdx]) || null,
      mrp: mrpIdx >= 0 ? (parseFloat(cols[mrpIdx]) || null) : null,
    };
    if (keepPrice[sku] && newData.price && Math.abs(newData.price - keepPrice[sku]) >= 0.01) newData.price = keepPrice[sku];
    const old = existingBySku[docId];
    const changed = !old || old.quantity !== newData.quantity || old.price !== newData.price
      || old.mrp !== newData.mrp || old.name !== newData.name
      || old.asin !== newData.asin || old.category !== newData.category;
    const hsnMissing = !old || (old.hsnCode == null && old.taxCode == null);
    // Owner 9 Dec 2026 ("tool slow - robot adding"): GST/HSN does not change when stock or price moves. Before, every full run re-read
    // GST/HSN from Amazon for ~300 SKUs whose STOCK changed (central inventory pushes) = ~7 min + 300 writes per full run. Now only new
    // listings, renamed / re-ASINed / re-categorised listings and ones without GST/HSN are re-read.
    const listingChanged = !old || old.name !== newData.name || old.asin !== newData.asin || old.category !== newData.category;
    if (SYNC_MODE === 'full' ? (listingChanged || hsnMissing) : listingChanged) changedSkus.add(sku);

    if (changed) {
      batch.set(db.collection('spapiInventory').doc(docId),
        { ...newData, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
      snapPatch('inventory', docId, { ...newData, fulfillmentChannel: fc || 'DEFAULT', ...(openDate ? { openDate } : {}) });
      changedCount++;
    } else { skippedCount++; }
  }

  if (changedCount > 0) await batch.commit();
  console.log(`Inventory synced: ${changedCount} changed, ${skippedCount} unchanged (skipped write)`);
  console.log('Unique categories found:', JSON.stringify([...new Set(lines.slice(1).map(l => l.split('\t')[categoryIdx]).filter(Boolean))]));
  return [...new Set(asins)];
}

async function fetchProductCategories(asinList) {
  const categories = {};
  let firstLogged = false, failCount = 0;
  for (const asin of asinList) {
    try {
      const res = await spClient.callAPI({
        operation: 'getCatalogItem', endpoint: 'catalogItems', path: { asin },
        query: { marketplaceIds: [MARKETPLACE_ID], includedData: ['productTypes', 'summaries'] },
      });
      if (!firstLogged) { console.log('Sample getCatalogItem for', asin, ':', JSON.stringify(res).slice(0, 800)); firstLogged = true; }
      const productTypes = res.productTypes || res.payload?.productTypes;
      const summaries = res.summaries || res.payload?.summaries;
      const cat = productTypes?.[0]?.productType || summaries?.[0]?.websiteDisplayGroup || null;
      if (cat) categories[asin] = cat;
    } catch (e) { failCount++; }
    // speed (8 Nov 2026): no extra pause - sp-guard.js already spaces listings calls 250 ms apart (Amazon allows 5/s)
  }
  if (failCount > 0) console.log(`Category fetch failed for ${failCount}/${asinList.length} ASINs`);
  return categories;
}

// Product images from Amazon's catalogue (Catalog Items API, 20 ASINs per call). Kept in the
// snapshot only (no extra Firestore docs). Asked once per ASIN; quick syncs only do a few calls.
async function fetchProductImages() {
  const need = new Map();
  Object.values(SNAP.inventory).forEach((i) => {
    if (i && i.account === ACCOUNT_LABEL && i.asin && !i.img && !(i.imgCheckedAt && Date.now() - i.imgCheckedAt < 7 * 864e5)) {
      (need.get(i.asin) || need.set(i.asin, []).get(i.asin)).push(i._id || `${ACCOUNT_LABEL}_${sidSafe(i.sku)}`);
    }
  });
  const asins = [...need.keys()];
  if (!asins.length) { console.log('Images: all listings already have one.'); return; }
  const maxCalls = SYNC_MODE === 'full' ? 40 : 4;
  let found = 0, calls = 0, logged = false;
  for (let i = 0; i < asins.length && calls < maxCalls; i += 20, calls++) {
    const chunk = asins.slice(i, i + 20), got = {};
    try {
      const res = await spClient.callAPI({
        operation: 'searchCatalogItems', endpoint: 'catalogItems',
        query: { marketplaceIds: [MARKETPLACE_ID], identifiers: chunk, identifiersType: 'ASIN', includedData: ['images'], pageSize: 20 },
        options: { version: '2022-04-01' },
      });
      const items = res.items || res.payload?.items || [];
      if (!logged) { console.log('Sample catalog images:', JSON.stringify(items[0] || res).slice(0, 500)); logged = true; }
      items.forEach((it) => {
        const set = (it.images || []).find((x) => x.marketplaceId === MARKETPLACE_ID) || (it.images || [])[0];
        const list = (set && set.images) || [];
        const pick = list.find((x) => x.variant === 'MAIN') || list[0];
        if (pick && pick.link) got[it.asin] = pick.link.replace(/\._[^.\/]+_(\.[a-z]+)$/i, '$1'); // plain image, sized in the page
      });
    } catch (e) { console.warn('Image lookup failed:', e.message || e); }
    chunk.forEach((a) => (need.get(a) || []).forEach((docId) => {
      if (got[a]) { snapPatch('inventory', docId, { img: got[a] }); found++; } else snapPatch('inventory', docId, { imgCheckedAt: Date.now() });
    }));
    await new Promise((r) => setTimeout(r, 700));
  }
  console.log(`Images: ${found} added (${Math.max(0, asins.length - calls * 20)} ASINs left for later runs).`);
}

async function fetchHsnTaxData(sellerId, skuList) {
  const results = {};
  let firstLogged = false, failCount = 0;
  for (const sku of skuList) {
    try {
      const res = await spClient.callAPI({
        operation: 'getListingsItem', endpoint: 'listingsItems', path: { sellerId, sku },
        query: { marketplaceIds: [MARKETPLACE_ID], includedData: ['attributes'] },
      });
      if (!firstLogged) { console.log('Sample getListingsItem (HSN/tax) for', sku, ':', JSON.stringify(res).slice(0, 1200)); firstLogged = true; }
      const attrs = res.attributes || res.payload?.attributes || {};
      const externalInfo = attrs.external_product_information || [];
      const hsnEntry = externalInfo.find(e => (e.entity || '').toLowerCase().includes('hsn'));
      const hsnCode = hsnEntry ? hsnEntry.value : null;
      const taxCode = attrs.product_tax_code?.[0]?.value ?? null;
      if (hsnCode || taxCode) results[sku] = { hsnCode, taxCode };
    } catch (e) { failCount++; }
    await new Promise((r) => setTimeout(r, 800));
  }
  if (failCount > 0) console.log(`HSN/tax fetch failed for ${failCount}/${skuList.length} SKUs`);
  return results;
}

// Amazon's batch call returns offers for up to 20 ASINs at once (rate: 1 call / 10 s), which is
// ~3x faster than one-by-one. Any ASIN the batch doesn't return falls back to the single call.
// Owner 7 Dec 2026 ("Not selling - after relisting it always shows the same ASIN"): Amazon answers "NoBuyableOffers" (0 offers from
// ANY seller) for products it has blocked / brand-gated / merged (Tata Tea 500g, Saffola Gold, Nescafe 24g ...). Our own listing still
// looks BUYABLE, so the sales rules kept relisting them every 2-3 days for nothing. Such ASINs are marked 'no_buyable' and never relisted.
const NO_BUYABLE = new Set();
const isNoBuyable = (p) => !!p && (p.status === 'NoBuyableOffers' || (!(p.Offers || []).length && p.Summary && Number(p.Summary.TotalOfferCount) === 0));
// ── Requests sent from the tool (price, stock, max qty, MRP, GST/HSN, Add ASIN, new listing, delete) ──
// Owner 9 Dec 2026 ("robot adding is slow"): a full run spends ~15-20 min on competitor prices. Requests sent during that time used
// to wait for the NEXT run (up to ~50 min). Now the same request steps also run every ~3 min DURING the competitor-price step and once
// more after it, so a request is picked up within a few minutes. ~9 small queries each time (1 read each when nothing is waiting).
let USER_REQ_SELLER = null, USER_REQ_LAST = 0, USER_REQ_BUSY = false;
async function applyUserRequests(sellerId, first, light) {
  if (!sellerId || USER_REQ_BUSY) return;
  USER_REQ_BUSY = true; USER_REQ_SELLER = sellerId; USER_REQ_LAST = Date.now(); USER_REQ_FIRST = !!first;
  const retryFailed = failRetryDue();
  try {
      console.log('Step 0b: applying any pending price updates...');
      await applyPendingPriceUpdates(sellerId).catch((e) => console.warn('Skipped applyPendingPriceUpdates (sync continues):', e.message || e));
      if (first) await verifyPricePushes(sellerId).catch((e) => console.warn('Skipped verifyPricePushes (sync continues):', e.message || e));
      await applyPendingMaxQty(sellerId).catch((e) => console.warn('Skipped applyPendingMaxQty (sync continues):', e.message || e));
      await applyPendingStockUpdates(sellerId).catch((e) => console.warn('Skipped applyPendingStockUpdates (sync continues):', e.message || e));
      // light = the every-3-min check during a long step: only what the owner just pressed in the tool
      // (price / max qty / stock). The bulk robot queues below are re-read once per run, not every 3 min
      // (owner 10 Dec 2026: re-reading them mid-run cost ~780 main reads in ONE Sasta run).
      if (!light) {
      console.log('Step 0c: applying any pending MRP updates...');
      await applyPendingMrpUpdates(sellerId).catch((e) => console.warn('Skipped applyPendingMrpUpdates (sync continues):', e.message || e));
      console.log('Step 0d: applying any pending HSN/tax code updates...');
      await applyPendingHsnUpdates(sellerId).catch((e) => console.warn('Skipped applyPendingHsnUpdates (sync continues):', e.message || e));
      console.log('Step 0e: applying any pending new-listing requests...');
      await applyAddAsinRequests(sellerId).catch((e) => console.warn('Skipped Add ASIN (sync continues):', e.message || e));
      await applyPendingNewListings(sellerId).catch((e) => console.warn('Skipped applyPendingNewListings (sync continues):', e.message || e));
      console.log('Step 0f: applying any pending listing deletions...');
      await applyPendingListingDeletions(sellerId).catch((e) => console.warn('Skipped applyPendingListingDeletions (sync continues):', e.message || e));
      if (retryFailed) failRetryAt = Date.now();
      }
  } finally { USER_REQ_BUSY = false; USER_REQ_FIRST = false; }
}
async function maybeUserRequests() {
  if (USER_REQ_SELLER && Date.now() - USER_REQ_LAST > 3 * 60e3) {
    console.log('… checking for new requests from the tool (during a long step)');
    await applyUserRequests(USER_REQ_SELLER, false, true);
  }
}

async function prefetchOffersBatch(asinList) {
  const out = new Map();
  let ok = 0, fail = 0;
  for (let i = 0; i < asinList.length; i += 20) {
    const group = asinList.slice(i, i + 20);
    try {
      const res = await spClient.callAPI({
        operation: 'getItemOffersBatch', endpoint: 'productPricing',
        body: { requests: group.map((a) => ({ uri: `/products/pricing/v0/items/${a}/offers`, method: 'GET', MarketplaceId: MARKETPLACE_ID, ItemCondition: 'New' })) },
      });
      const list = res.responses || (res.payload && res.payload.responses) || [];
      list.forEach((r, idx) => {
        const code = r.status && r.status.statusCode;
        const p = (r.body && (r.body.payload || r.body)) || null;
        const asin = (p && p.ASIN) || (r.request && (r.request.Asin || r.request.ASIN)) || group[idx];
        if (code === 200 && p && asin) { out.set(asin, p.Offers || []); if (isNoBuyable(p)) NO_BUYABLE.add(asin); }
      });
      ok++;
    } catch (e) {
      fail++;
      if (fail === 1) console.warn('getItemOffersBatch failed - those ASINs fall back to one-by-one:', e.message || e);
      if (fail >= 3 && ok === 0) { console.warn('Batch competitor pricing not available - using one-by-one for all.'); break; }
    }
    const t0 = Date.now(); await maybeUserRequests().catch(() => {});
    const left = 10500 - (Date.now() - t0); if (left > 0) await new Promise((r) => setTimeout(r, left));
  }
  console.log(`Competitor prices via batch: ${out.size} of ${asinList.length} ASINs`);
  return out;
}

async function syncCompetitivePricing(asinList) {
  if (!asinList.length) return;
  const prefetched = await prefetchOffersBatch(asinList);

  const asinToSkus = {};
  for (const [sku, asin] of Object.entries(skuToAsinMap)) {
    if (!asinToSkus[asin]) asinToSkus[asin] = [];
    asinToSkus[asin].push(sku);
  }

  const mySellerId = process.env.SPAPI_SELLER_ID || null;
  // Compare against the snapshot (0 reads) instead of reading every pricing doc.
  const existingByAsin = SNAP.pricing;

  const batch = db.batch();
  let firstLogged = false, changedCount = 0, skippedCount = 0;
  let buyBoxHeld = 0, buyBoxLost = 0, buyBoxNone = 0, duplicatesFound = 0;

  for (const asin of asinList) {
    let offers = [];
    const fromBatch = prefetched.has(asin);
    try {
      let rawOffers;
      if (fromBatch) rawOffers = prefetched.get(asin);
      else {
        const res = await spClient.callAPI({
          operation: 'getItemOffers', endpoint: 'productPricing', path: { Asin: asin },
          query: { MarketplaceId: MARKETPLACE_ID, ItemCondition: 'New' },
        });
        if (!firstLogged) { console.log('Sample getItemOffers for', asin, ':', JSON.stringify(res).slice(0, 500)); firstLogged = true; }
        rawOffers = res.Offers || res.payload?.Offers || [];
        if (isNoBuyable(res.payload || res)) NO_BUYABLE.add(asin);
      }
      offers = rawOffers.map((o) => ({
        sellerId: o.SellerId || '',
        price: parseFloat(o.ListingPrice?.Amount) || null,
        shipping: parseFloat(o.Shipping?.Amount) || 0,
        landedPrice: parseFloat(o.LandedPrice?.Amount) || null,
        isBuyBoxWinner: !!o.IsBuyBoxWinner,
        isFeatured: !!o.IsFeaturedMerchant,
        // Buy Box reasons (owner 9 Dec 2026, dashboard "Sales stopped" - why no Buy Box / not selling)
        fba: !!o.IsFulfilledByAmazon, prime: !!(o.PrimeInformation && o.PrimeInformation.IsPrime),
        shipH: Number(o.ShippingTime && o.ShippingTime.maximumHours) || null,
        fb: Number(o.SellerFeedbackRating && o.SellerFeedbackRating.SellerPositiveFeedbackRating) || null,
        isMine: mySellerId ? (o.SellerId === mySellerId) : false,
        condition: o.SubCondition || 'New',
      })).sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
      // SHARED BUY BOX (owner 20 Dec 2026, "our price is lower, still no Buy Box"): Amazon India marks SEVERAL offers IsBuyBoxWinner
      // (rotating / shared Buy Box - live check: Odomos, Colgate, Kissan Jam, Whisper had us AND another seller as winner). Everything
      // (robot + page) took the FIRST winner, so a shared Buy Box often counted as LOST. Our winning offer now goes first, so every
      // offers.find(isBuyBoxWinner) sees us; other winners keep their flag + get bbShared.
      { const mineWin = offers.find((o) => o.isMine && o.isBuyBoxWinner);
        if (mineWin) { offers.forEach((o) => { if (o !== mineWin && o.isBuyBoxWinner) o.bbShared = true; }); offers.splice(offers.indexOf(mineWin), 1); offers.unshift(mineWin); } }
      relistFresh.set(asin, offers);
    } catch (e) { console.warn(`getItemOffers failed for ${asin}:`, e.message || e); }
    if (!fromBatch) await new Promise((r) => setTimeout(r, 1200));

    const lowest = offers.reduce((m, o) => (o.price != null && (m == null || o.price < m) ? o.price : m), null);
    const buyBoxWinner = offers.find(o => o.isBuyBoxWinner) || null;
    const myOffer = mySellerId ? offers.find(o => o.isMine) : null;
    const iHoldBuyBox = !!buyBoxWinner?.isMine;
    const myPrice = myOffer?.price ?? null;
    const myLandedPrice = myOffer?.landedPrice ?? null;

    let buyBoxStatus = NO_BUYABLE.has(asin) ? 'no_buyable' : 'no_offer';
    if (myOffer) buyBoxStatus = iHoldBuyBox ? 'held' : 'lost';
    if (buyBoxStatus === 'held') buyBoxHeld++;
    else if (buyBoxStatus === 'lost') buyBoxLost++;
    else buyBoxNone++;

    const mySkusForAsin = asinToSkus[asin] || [];
    const isDuplicate = mySkusForAsin.length > 1;
    if (isDuplicate) duplicatesFound++;

    const priceGapVsBuyBox = (myPrice != null && buyBoxWinner?.price != null)
      ? Math.round((myPrice - buyBoxWinner.price) * 100) / 100 : null;

    const docId = `${ACCOUNT_LABEL}_${sidSafe(asin)}`;
    const old = existingByAsin[docId];
    const changed = !old || old.lowestCompetitorPrice !== lowest || old.rawOffers !== offers.length
      || old.buyBoxStatus !== buyBoxStatus || old.myPrice !== myPrice
      || old.iHoldBuyBox !== iHoldBuyBox || old.isDuplicate !== isDuplicate
      // owner 20 Dec 2026 ("Buy Box count same as yesterday - data issue?"): the Buy Box winner's price / seller and our landed price
      // were never compared, so a winner changing price (not the lowest) left the OLD Buy Box price on the page.
      || (old.buyBoxWinnerPrice ?? null) !== (buyBoxWinner?.price ?? null)
      || (old.buyBoxWinnerSellerId ?? null) !== (buyBoxWinner?.sellerId ?? null)
      || (old.myLandedPrice ?? null) !== myLandedPrice
      || (Array.isArray(old.offers) && old.offers.length && old.offers[0].fba === undefined);   // one-time refill with the new offer fields

    if (changed) {
      const pricingData = {
        account: ACCOUNT_LABEL, asin,
        mySkus: mySkusForAsin, isDuplicate, duplicateSkuCount: mySkusForAsin.length,
        myPrice, myLandedPrice, lowestCompetitorPrice: lowest,
        priceGapVsBuyBox, buyBoxStatus, iHoldBuyBox,
        buyBoxWinnerPrice: buyBoxWinner?.price ?? null,
        buyBoxWinnerSellerId: buyBoxWinner?.sellerId ?? null,
        rawOffers: offers.length, offers,
      };
      batch.set(db.collection('spapiCompetitivePricing').doc(docId),
        { ...pricingData, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
      snapPatch('pricing', docId, pricingData);
      changedCount++;
    } else { skippedCount++; }
  }

  if (changedCount > 0) await batch.commit();
  console.log(`Competitive pricing synced: ${changedCount} changed, ${skippedCount} unchanged of ${asinList.length} ASINs`);
  console.log(`Buy box summary — Held: ${buyBoxHeld} | Lost: ${buyBoxLost} | No offer: ${buyBoxNone} | Duplicates: ${duplicatesFound}`);
  // Daily numbers for the 9 pm Telegram summary (owner, 24 Oct 2026): latest Buy Box counts + today's orders (IST)
  try {
    const ist = (t) => new Date(t + 5.5 * 3600e3).toISOString().slice(0, 10), today = ist(Date.now());
    const orders = Object.values(SNAP.orders).filter((o) => o && (!o.account || o.account === ACCOUNT_LABEL) && !o.isCanceled
      && !/^cancel/i.test(o.status || '') && o.purchaseDate && ist(Date.parse(o.purchaseDate)) === today).length;
    // Buy Box % (owner 5 Dec 2026 KPI card "Buy Box % + increase/decrease"): same rule as the page's tiles = held / (held + not held),
    // "ours" = any of our accounts (ourSellers). Saved with the daily numbers (no extra write); the page compares with yesterday.
    let kh = 0, kn = 0;
    Object.values(SNAP.pricing || {}).forEach((e) => { if (!e || (e.account && e.account !== ACCOUNT_LABEL)) return;
      const offs = e.offers || [], mine = (o) => o && o.sellerId && (OUR_SELLER_IDS.has(o.sellerId) || o.isMine);
      if (offs.some((o) => o.isBuyBoxWinner && mine(o))) kh++; else if (offs.some(mine)) kn++; });
    const pct = kh + kn ? Math.round(kh / (kh + kn) * 1000) / 10 : null;
    await dbMain.collection('aikm_admin').doc('bbDaily').set({ [ACCOUNT_LABEL]: { [today]: { held: buyBoxHeld, lost: buyBoxLost, none: buyBoxNone, orders, kh, kn, pct, at: Date.now() } } }, { merge: true });
  } catch (e) { console.warn('Daily Buy Box numbers not saved:', e.message || e); }
  // Buy Box GAINED / LOST memory (owner 24 Dec 2026, "Buy Box gained and lost count always the same"): the page used to work these out itself
  // from aikm_admin/spapiBuyboxHistory, so a change was only noticed when somebody opened the page, and its save often never reached Firebase
  // (Sasta's last saved change was 15 Dec) -> every page open re-found the same ASINs "changed just now" = same numbers every time.
  // Now the robot keeps ONE small doc spapiSnapshots/<acct>_bbState {s: JSON {asin: [held 1/0, changed-at ms (0 = never seen change)]}}
  // and stamps the time IT saw the change. 1 read + at most 1 write per run (only when something changed).
  try {
    const ref = db.collection('spapiSnapshots').doc(`${ACCOUNT_LABEL}_bbState`);
    let st = {}; try { st = JSON.parse(((await ref.get()).data() || {}).s || '{}'); } catch (e) { st = {}; }
    const first = !Object.keys(st).length, now = Date.now(), seen = {}; let gained = 0, lostN = 0, dirty = false;
    const mine = (o) => o && o.sellerId && (OUR_SELLER_IDS.has(o.sellerId) || o.isMine);
    Object.values(SNAP.pricing || {}).forEach((e) => { if (!e || !e.asin || (e.account && e.account !== ACCOUNT_LABEL)) return;
      const offs = e.offers || []; if (!offs.some(mine) && !st[e.asin]) return;   // ASINs we sell (or sold: offer gone = lost)
      const h = offs.some((o) => o.isBuyBoxWinner && mine(o)) ? 1 : 0, old = st[e.asin]; seen[e.asin] = 1;
      if (!old) { st[e.asin] = [h, 0]; dirty = true; }
      else if (old[0] !== h) { st[e.asin] = [h, first ? 0 : now]; dirty = true; if (h) gained++; else lostN++; } });
    Object.keys(st).forEach((a) => { if (!seen[a] && now - (st[a][1] || 0) > 7 * 864e5) { delete st[a]; dirty = true; } });
    if (dirty) await ref.set({ s: JSON.stringify(st), at: now, v: 1 });
    console.log(`Buy Box changes this run: gained ${gained}, lost ${lostN} (memory ${Object.keys(st).length} ASINs)`);
  } catch (e) { console.warn('Buy Box gained/lost memory not saved:', e.message || e); }
}

// ── RELIST ROBOT: "Not selling" listings are relisted under a new SKU ────────────────────
// Asked for by the owner: if an in-stock self-ship listing is "Not selling" (Amazon shows other
// offers on the ASIN but not ours), create a fresh offer on the same ASIN with a new SKU
// (OLDSKU-R1, -R2 …) at the SAME price, MRP and stock as before, then delete the old SKU.
// Safety:
//   • Out-of-stock listings (quantity 0) and FBA listings are never touched.
//   • Only uses competitor offers fetched in THIS run, and only after "Not selling" was seen in
//     RELIST_STREAK full syncs in a row.
//   • Skips when Amazon still says the old listing is BUYABLE and the ASIN has 20+ offers
//     (Amazon only returns the top 20 offers, so ours may simply be hidden).
//   • The new SKU is checked with Amazon's VALIDATION_PREVIEW first; the old SKU is deleted only
//     after the new one is ACCEPTED.
//   • Circuit breaker: if 30%+ of checked listings look "Not selling" (account / API problem),
//     nothing is changed. Max RELIST_MAX_PER_RUN per run; each ASIN rests 3 days after a relist.
//   • Turn off any time with the repo variable/secret RELIST_ROBOT=off.
// RELIST_SALES_RULES: 7-day / 30-day no-sale relists - switched OFF 21 Oct 2026 (same-price relists did not win sales; price does).
const RELIST_SALES_RULES = false;
const RELIST_MAX_PER_RUN = 20, RELIST_SALES_MAX_PER_RUN = 20, RELIST_STREAK = 1, RELIST_BREAKER = 0.3;
// Owner 21 Oct 2026: "any ASIN not selling must be relisted again" - zero not-selling target. Short rests only:
// a new offer needs ~2 h to go live, so every listing is re-checked after 3 h and relisted again if still hidden.
const RELIST_COOLDOWN_OK = 3 * 3600e3, RELIST_COOLDOWN_FAIL = 3 * 3600e3, RELIST_COOLDOWN_BLOCKED = 24 * 3600e3, RELIST_CAP_WEEK = 2;
const relistFresh = new Map();   // asin -> offers fetched this run
const RELIST_OFFER_ATTRS = ['condition_type', 'condition_note', 'list_price', 'merchant_shipping_group', 'product_tax_code',
  'max_order_quantity', 'gift_options', 'country_of_origin', 'item_package_quantity', 'batteries_required',
  'supplier_declared_dg_hz_regulation', 'externally_assigned_product_identifier', 'manufacturer', 'packer_contact_information',
  'importer_contact_information', 'manufacturer_contact_information', 'item_weight', 'unit_count', 'item_package_weight'];
// ── PRICE FIX for listings Amazon suppressed for their price ─────────────────────────────
// Asked for by the owner (20 Oct 2026): instead of relisting at the same price, move the price to
// just under the Buy Box (or the lowest other seller if nobody holds it) - never below LOTS cost
// + PRICE_FIX_MARGIN and never above MRP. Changes the price on the SAME SKU (no new SKU).
// Cost comes only from CONFIRMED mappings (Amazon page ASIN mapping incl. packs/combos/split packs,
// other-vendor bill cost, or a hand-entered cost) - never a name guess. No cost known = no change.
const PRICE_FIX_MARGIN = 5;
let costData = null;
// Read saver (24 Oct 2026): the LOTS catalogue (~25 documents) only changes when the LOTS price sync
// or a manual upload saves it, so it is kept in a file between runs (GitHub cache, see the workflow)
// and re-read only when its "savedAt" stamp changed, or at least every 3 hours as a safety net.
// Each run now costs 1 read for the stamp instead of ~25 for the whole catalogue.

// DOC CACHE (owner 27 Dec 2026, "why billing amount is high": Google bills the DOWNLOAD, and every run downloaded the same big
// records again - spapiAsinLotsMap 577 KB, omsManagedSkus 341 KB). Such docs are kept in .cache/doc-cache.json (GitHub cache,
// shared by all accounts) and downloaded again only when Firestore's updateTime changed. The check is a select() query that
// returns only the doc name + time (same 1 read, ~0 KB). Docs holding Firestore Timestamps are never cached (JSON would change them).
const DOC_CACHE_FILE = '.cache/doc-cache.json';
let DOC_CACHE = null;
function hasTs(v, d = 0) { if (!v || typeof v !== 'object' || d > 6) return false; if (typeof v.toDate === 'function') return true; return Object.values(v).some((x) => hasTs(x, d + 1)); }
async function cachedGet(ref, key) {
  const fs = require('fs');
  try {
    if (!DOC_CACHE) { try { DOC_CACHE = JSON.parse(fs.readFileSync(DOC_CACHE_FILE, 'utf8')) || {}; } catch (e) { DOC_CACHE = {}; } }
    const q = await ref.parent.where(admin.firestore.FieldPath.documentId(), '==', ref).select().get();
    if (q.empty) return { exists: false, data: () => undefined, get: () => undefined };
    const ut = q.docs[0].updateTime.toMillis(), c = DOC_CACHE[key];
    if (c && c.ut === ut) { FB_DOC_HITS++; console.log(`doc cache: ${key} unchanged - not downloaded`); return { exists: true, data: () => c.d, get: (f) => c.d[f] }; }
    const d = await ref.get();
    if (d.exists && !hasTs(d.data())) {
      DOC_CACHE[key] = { ut: d.updateTime.toMillis(), d: d.data() };
      try { fs.mkdirSync('.cache', { recursive: true }); fs.writeFileSync(DOC_CACHE_FILE, JSON.stringify(DOC_CACHE)); } catch (e) {}
    }
    return d;
  } catch (e) { console.warn('doc cache skipped for', key, e.message || e); return ref.get(); }
}
let FB_DOC_HITS = 0;
const LOTS_CACHE_FILE = '.cache/lots-catalog.json';
let LOTS_META = { stamp: null, complete: false };
/* REMOVED FROM LOTS (owner 1 Jan 2027, "some LOTS mapped products have been deleted from LOTS side, but they are showing"): a mapped LOTS code
   missing from the LOTS catalogue was simply skipped, so its Amazon listing kept its old stock for ever. A code counts as REMOVED only when it
   is missing from a COMPLETE catalogue (lots-price-sync sets lotsCatalog.complete when every category loaded) on two different catalogue saves
   at least 12 h apart (memory `gone` in the LOTS cache file). Then the out-of-stock rule treats it as LOTS stock 0. Live / Stop marks, typed
   stock (hold) and vendor mappings still win. 0 extra Firebase. */
const LOTS_GONE_MS = 12 * 3600e3;
function lotsGoneCodes(lots, asinMap) {
  const fs = require('fs');
  let cur = {}; try { cur = JSON.parse(fs.readFileSync(LOTS_CACHE_FILE, 'utf8')) || {}; } catch (e) {}
  const mem = cur.gone || {}, out = new Set();
  if (!LOTS_META.complete || Object.keys(lots).length < 3000) { console.log('LOTS removed products: check skipped (LOTS catalogue not marked complete).'); return out; }
  const codes = new Set();
  Object.values(asinMap || {}).forEach((m) => { if (!m || (m.vendorName && String(m.vendorName).toUpperCase() !== 'LOTS')) return;
    (Array.isArray(m.parts) && m.parts.length ? m.parts : [{ code: m.code }]).forEach((x) => { if (x && x.code) codes.add(String(x.code)); }); });
  codes.forEach((c) => {
    if (lots[c]) { delete mem[c]; return; }
    const r = mem[c]; if (!r) { mem[c] = [LOTS_META.stamp, Date.now()]; return; }
    if (r[0] !== LOTS_META.stamp && Date.now() - r[1] >= LOTS_GONE_MS) out.add(c);
  });
  Object.keys(mem).forEach((c) => { if (!codes.has(c) || lots[c]) delete mem[c]; });
  try { fs.mkdirSync('.cache', { recursive: true }); cur.gone = mem; fs.writeFileSync(LOTS_CACHE_FILE, JSON.stringify(cur)); } catch (e) {}
  console.log(`LOTS removed products: ${out.size} mapped LOTS code(s) removed from LOTS, ${Object.keys(mem).length - out.size} waiting for a 2nd check.`);
  return out;
}
const LOTS_CACHE_MAX_AGE = 3 * 3600e3;
async function loadLotsCatalog(A) {
  const fs = require('fs');
  const parent = await A.doc('lotsCatalog').get();
  const stamp = parent.exists ? JSON.stringify(parent.get('savedAt') ?? null) : null;
  LOTS_META = { stamp, complete: parent.exists && parent.get('complete') === true };
  let cached = null;
  try { cached = JSON.parse(fs.readFileSync(LOTS_CACHE_FILE, 'utf8')); } catch (e) { /* no cache yet */ }
  if (cached && stamp && stamp !== 'null' && cached.stamp === stamp && Date.now() - (cached.readAt || 0) < LOTS_CACHE_MAX_AGE && cached.lots) {
    console.log(`LOTS catalogue: unchanged since last read - used saved copy (${Object.keys(cached.lots).length} products, 1 read).`);
    return cached.lots;
  }
  const chunks = await A.doc('lotsCatalog').collection('chunks').get();
  const lots = {};
  chunks.docs.forEach((d) => (d.data().products || []).forEach((p) => { if (p && p.code) lots[String(p.code)] = p; }));
  console.log(`LOTS catalogue: read fresh (${chunks.size} document(s), ${Object.keys(lots).length} products).`);
  try { fs.mkdirSync('.cache', { recursive: true }); let cur = {}; try { cur = JSON.parse(fs.readFileSync(LOTS_CACHE_FILE, 'utf8')) || {}; } catch (e) {} fs.writeFileSync(LOTS_CACHE_FILE, JSON.stringify({ ...(cur.mm ? { mm: cur.mm, mmAt: cur.mmAt } : {}), ...(cur.gone ? { gone: cur.gone } : {}), stamp, readAt: Date.now(), lots })); } catch (e) { console.warn('LOTS cache not saved:', e.message || e); }
  return lots;
}
async function loadCostData() {
  if (costData) return costData;
  const A = dbMain.collection('aikm_admin');
  const [lots, map, map2, man] = await Promise.all([loadLotsCatalog(A), cachedGet(A.doc('spapiAsinLotsMap'), 'main/spapiAsinLotsMap'), cachedGet(A.doc('spapiAsinLotsMap2'), 'main/spapiAsinLotsMap2').catch(() => null), A.doc('spapiManualCosts').get()]);
  // Owner, 24 Oct 2026: mappings were "not getting saved" - spapiAsinLotsMap is one Firestore document (1 MB limit).
  // The Amazon page now writes to spapiAsinLotsMap2 when the main one is full; the newer record of an ASIN wins.
  const m1 = (map.exists && map.data().map) || {}, m2 = (map2 && map2.exists && map2.data().map) || {};
  const merged = { ...m1 };
  Object.entries(m2).forEach(([a, r]) => { if (!merged[a] || String((r && r.savedAt) || '') >= String((merged[a] && merged[a].savedAt) || '')) merged[a] = r; });
  const kb = Math.round(JSON.stringify(m1).length / 1024);
  console.log(`ASIN mappings: ${Object.keys(m1).length} in the main record (~${kb} KB of 1024 KB)${Object.keys(m2).length ? `, ${Object.keys(m2).length} in the overflow record` : ''}.`);
  costData = { lots, map: merged, manual: (man.exists && man.data().costs) || {} };
  return costData;
}
// MIXED COMBO (owner 5 Dec 2026, "one listing = LOTS item + vendor item"): a LOTS mapping may carry `extra` =
// [{vendorName, vendorFull, key, item, qty, unitCost, cost, gst, hsn, mrp}] = purchase-bill items bought from other vendors.
// Their cost (incl. GST, x qty) is ADDED to the LOTS cost; stock comes from LOTS (+ own stock A:<ASIN> in Central if typed).
const extraOf = (m) => (m && Array.isArray(m.extra) ? m.extra.filter((e) => e && Number(e.cost) > 0) : []);
const extraCost = (m) => extraOf(m).reduce((s, e) => s + Number(e.cost), 0);
function bestSlab(p) { const s = (p && p.slabs) || []; let b = null; s.forEach((x) => { const v = Number(x.price); if (v > 0 && (b == null || v < b)) b = v; }); return b; }
async function knownMrp(i) {
  const c = await loadCostData(), m = c.map[i.asin] || c.map[String(i.asin).toUpperCase()];
  if (!m) return null;
  if (m.vendorName && String(m.vendorName).toUpperCase() !== 'LOTS') { const v = Number(m.vendor && m.vendor.mrp); return v > 0 ? v : null; }
  const parts = Array.isArray(m.parts) && m.parts.length ? m.parts : (m.code ? [{ code: m.code, qty: 1 }] : []);
  let t = 0;
  for (const x of parts) { const p = c.lots[String(x.code)], v = Number(p && p.mrp); if (!(v > 0)) return null; t += v * Math.max(1, Number(x.qty) || 1) / Math.max(1, parseInt(x.lotsPack) || 1); }
  for (const e of (Array.isArray(m.extra) ? m.extra : [])) { const v = Number(e && e.mrp); if (!(v > 0)) return null; t += v; }
  return t > 0 ? Math.round(t * 100) / 100 : null;
}
async function knownCost(i) {
  const c = await loadCostData();
  const man = Number(c.manual[i.sku]); if (man > 0) return { cost: man, src: 'manual cost' };
  const m = c.map[i.asin] || c.map[String(i.asin).toUpperCase()];
  if (!m) return null;
  if (m.vendorName && String(m.vendorName).toUpperCase() !== 'LOTS') { const v = Number(m.vendor && m.vendor.cost); return v > 0 ? { cost: v, src: m.vendorName + ' bill' } : null; }
  const parts = Array.isArray(m.parts) && m.parts.length ? m.parts : (m.code ? [{ code: m.code, qty: 1 }] : []);
  if (!parts.length) return null;
  let cost = 0;
  for (const x of parts) {
    const p = c.lots[String(x.code)], b = bestSlab(p); if (b == null) return null;
    cost += b * Math.max(1, Number(x.qty) || 1) / Math.max(1, parseInt(x.lotsPack) || 1);
  }
  const ex = extraCost(m);
  return { cost: Math.round((cost + ex) * 100) / 100, src: ex ? 'LOTS + ' + extraOf(m).map((e) => e.vendorName).join(' + ') : 'LOTS' };
}
// Amazon lists at most 20 offers. When all 20 are cheaper than us our offer is simply not in the list:
// that is a price problem (the Buy Box pricer handles it), not a listing to relist.
function pricedOut(i, o) {
  if (o.length < 20) return false;
  const L = (x) => (x.price || 0) + (x.shipping || 0), mine = (i.price || 0) + myShipCharge(i);
  return mine > Math.max(...o.map(L));
}
async function fixSuppressedPrice(sellerId, i, old, productType, why) {
  // Owner, 21 Oct 2026: blocked listings must come back live at a profitable price.
  // Target = ₹1 under the Buy Box (landed, incl. shipping). If that earns under the rule (₹15 or 10%), go live at the lowest
  // price that meets it instead (listed and earning beats suppressed). The listing's own min/max price limits are
  // moved to fit (Amazon error 18155 "below your minimum price threshold" was blocking 4 listings).
  const L = (o) => (o.price || 0) + (o.shipping || 0);
  const offers = (relistFresh.get(i.asin) || []).filter((o) => !o.isMine && o.price > 0).sort((x, y) => L(x) - L(y));
  const bb = offers.find((o) => o.isBuyBoxWinner), ref = bb || offers[0];
  const kc = await knownCost(i);
  if (!kc) return { done: false, note: 'No confirmed cost (map it on the Amazon page) - price not changed.' };
  if (!productType) return { done: false, note: 'Product type unknown - price not changed.' };
  const ship = myShipCharge(i), mrp = Number(i.mrp) || null;
  const floor = Math.ceil(noLossFloor(i, kc.cost, i.price, ship));
  let target = ref ? Math.floor(L(ref) - 1 - ship) : Math.max(i.price, floor);
  let basis = ref ? `${bb ? 'Buy Box' : 'lowest seller'} ₹${Math.round(L(ref))} incl. shipping − ₹1` : 'no other seller';
  if (!priceOk(i, kc.cost, target, ship)) { target = floor; basis = `lowest price that earns ${RULE_TXT}/order (Buy Box too cheap to match)`; }
  if (/low pricing error/i.test(why || '') && target <= i.price) { target = Math.ceil(i.price) + 1; basis = 'Amazon flagged the price as too low - re-submitted ₹1 higher'; }
  if (mrp && target > mrp) {
    if (floor > mrp) return { done: false, note: `Earning ${RULE_TXT}/order needs ₹${floor}, above MRP ₹${mrp} - check the cost (${kc.src} ₹${kc.cost}).` };
    target = Math.floor(mrp);
  }
  SUGGEST_KIND = 'blocked'; SUGGEST_WHY = `Amazon blocked it for its price (${String(why || '').slice(0, 80)}) · ${basis}`;
  await setOfferPrice(sellerId, i, old, productType, target);   // also moves min/max limits so the price fits
  const profit = orderProfit(i, kc.cost, target, ship);
  basis += ` · profit ₹${Math.round(profit)}/order`;
  console.log(`Price fix ${i.sku}: ₹${i.price} -> ₹${target} (${basis})`);
  return { done: true, price: target, basis, floor, profit };
}

// New offer = the old listing's own offer block (Amazon India keeps MRP inside purchasable_offer as
// maximum_retail_price), with the same selling price, stock and GST code as before.
function relistAttributes(oa, i) {
  const attributes = {};
  RELIST_OFFER_ATTRS.forEach((k) => { if (oa[k]) attributes[k] = oa[k]; });
  ['skip_offer', 'external_product_information'].forEach((k) => { if (oa[k]) attributes[k] = oa[k]; });
  attributes.merchant_suggested_asin = [{ value: i.asin, marketplace_id: MARKETPLACE_ID }];
  if (!attributes.condition_type) attributes.condition_type = [{ value: 'new_new', marketplace_id: MARKETPLACE_ID }];
  const po = JSON.parse(JSON.stringify((oa.purchasable_offer || [])[0] || {}));
  delete po.start_at; delete po.end_at;
  Object.assign(po, { marketplace_id: MARKETPLACE_ID, currency: po.currency || 'INR', audience: po.audience || 'ALL',
    our_price: [{ schedule: [{ value_with_tax: i.price }] }] });
  if (!po.maximum_retail_price && i.mrp) po.maximum_retail_price = [{ schedule: [{ value_with_tax: i.mrp }] }];
  ['maximum_seller_allowed_price', 'minimum_seller_allowed_price', 'discounted_price', 'quantity_discount_plan'].forEach((k) => delete po[k]);
  attributes.purchasable_offer = [po];
  if (!attributes.product_tax_code && i.taxCode) attributes.product_tax_code = [{ value: i.taxCode, marketplace_id: MARKETPLACE_ID }];
  attributes.skip_offer = [{ value: false, marketplace_id: MARKETPLACE_ID }];
  attributes.fulfillment_availability = [{ fulfillment_channel_code: 'DEFAULT', quantity: i.quantity }];
  return attributes;
}
// Dry run for one SKU (mode "relistpreview:<SKU>"): builds the relist exactly like the robot and asks
// Amazon to VALIDATE it. Nothing is created or deleted. Result in spapiSnapshots/<account>_debug.
async function relistPreview(sku) {
  const sellerId = process.env.SPAPI_SELLER_ID;
  await loadSnapshot();
  const i = SNAP.inventory[`${ACCOUNT_LABEL}_${sidSafe(sku)}`];
  if (!i) throw new Error('SKU not in the snapshot: ' + sku);
  const old = await spClient.callAPI({ operation: 'getListingsItem', endpoint: 'listingsItems', path: { sellerId, sku },
    query: { marketplaceIds: [MARKETPLACE_ID], includedData: ['attributes', 'summaries', 'issues'] } });
  const sum = (old.summaries || [])[0] || {}, newSku = relistNewSku(sku) || sku + '-R1';
  const attributes = relistAttributes(old.attributes || {}, i);
  const pre = await spClient.callAPI({ operation: 'putListingsItem', endpoint: 'listingsItems', options: { version: '2021-08-01' }, path: { sellerId, sku: newSku },
    query: { marketplaceIds: [MARKETPLACE_ID], mode: 'VALIDATION_PREVIEW' }, body: { productType: sum.productType, requirements: 'LISTING_OFFER_ONLY', attributes } });
  console.log('Relist preview', sku, '->', newSku, JSON.stringify(pre).slice(0, 2000));
  await db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_debug`).set({ sku, at: Date.now(), preview: JSON.stringify(pre).slice(0, 5000), sent: JSON.stringify(attributes).slice(0, 5000),
    oldStatus: JSON.stringify(sum.status || []), oldIssues: JSON.stringify(old.issues || []).slice(0, 3000) });
}
function relistNewSku(sku) {
  const m = /^(.*)-R(\d{1,3})$/.exec(sku), base = (m ? m[1] : sku), n0 = m ? +m[2] : 0;
  for (let n = n0 + 1; n < n0 + 50; n++) {
    const suf = `-R${n}`, cand = base.slice(0, 40 - suf.length) + suf;
    if (!reportSkus.has(cand)) return cand;
  }
  return null;
}
async function runRelistRobot(sellerId) {
  // Note: Amazon takes ~2 hours to make a new offer live (shows "Missing Offer" until then) - the 3-day rest covers it.
  if (String(process.env.RELIST_ROBOT || '').toLowerCase() === 'off') { console.log('Relist robot: switched off (RELIST_ROBOT=off).'); return; }
  if (!sellerId) { console.log('Relist robot skipped: SPAPI_SELLER_ID not set.'); return; }
  if (!inventoryFresh || !relistFresh.size) { console.log('Relist robot skipped: listings report or competitor offers not read this run.'); return; }
  // quota (12 Nov 2026): the relist log is shared by all accounts and grows every day - read only THIS account's
  // records (document-id range "<label>_...") instead of every account's records of the last 7 days (was ~40,000 reads).
  const relistLogMine = async (since) => {
    const F = admin.firestore.FieldPath.documentId(), out = [];
    const q = await dbMain.collection('spapiRelistLog').orderBy(F).startAt(`${ACCOUNT_LABEL}_`).endAt(`${ACCOUNT_LABEL}_\uf8ff`).get();
    q.forEach((d) => { if ((d.data().at || 0) > since) out.push(d); });
    return { forEach: (fn) => out.forEach(fn), size: out.length };
  };
  const stRef = db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_relistState`);
  const st = Object.assign({ streak: {}, cool: {} }, (await stRef.get()).data() || {});
  if (st.ver !== 9) { st.cool = {}; st.ver = 9; }   // v9 (21 Oct 2026): price-blocked listings now relisted - re-check all now   // v7 (21 Oct 2026): hidden-but-buyable listings relisted, blocked prices fixed with min limit - re-check all now   // v6 (20 Oct 2026): live-but-not-selling listings are now relisted too - re-check them
  const now = Date.now();
  if (!st.rel) {    // first run with the relist cap: count this week's relists from the log
    st.rel = {};
    try {
      const q = await relistLogMine(now - 7 * 864e5);
      q.forEach((d) => { const x = d.data(); if (x.account === ACCOUNT_LABEL && /^relisted/.test(x.status || '') && x.asin) (st.rel[x.asin] = st.rel[x.asin] || []).push(x.at); });
    } catch (e) { console.warn('relist history not loaded:', e.message || e); }
  }
  if (!st.pfix) {   // first run with this rule: price fixes already done in the last 24 h count as tried
    st.pfix = {};
    try {
      const q = await relistLogMine(now - 864e5);
      q.forEach((d) => { const x = d.data(); if (x.account === ACCOUNT_LABEL && x.status === 'price_fixed' && x.asin) st.pfix[x.asin] = Math.min(st.pfix[x.asin] || Infinity, x.at); });
      console.log(`Relist robot: ${Object.keys(st.pfix).length} listing(s) already had a price fix today.`);
    } catch (e) { console.warn('price-fix history not loaded:', e.message || e); }
  }
  const inv = Object.values(SNAP.inventory).filter((i) => i && i.account === ACCOUNT_LABEL && i.sku && i.asin && reportSkus.has(i.sku) && !isUserDeleted(i.sku));
  const eligible = inv.filter((i) => (i.fulfillmentChannel || 'DEFAULT') === 'DEFAULT' && (i.quantity || 0) > 0 && i.price > 0);
  const checked = eligible.filter((i) => relistFresh.has(i.asin));
  // ONE ASIN = ONE ACCOUNT (owner 19 Dec 2026, "1 listing to 1 of our account only - prices chase"): if another of OUR accounts has a
  // live offer on the ASIN, this account is the duplicate - never relist it (Amazon hides our 2nd offer, so it looked "not selling"
  // and was relisted again and again; sales rules saw no sales here because the other account got them). 0 extra reads.
  const otherOurs = (asin) => { const o = (relistFresh.get(asin) || []).find((x) => !x.isMine && x.sellerId && OUR_SELLER_IDS.has(x.sellerId)); return o ? o.sellerId : null; };
  const dupSkip = [];
  const isNot = (i) => { const o = relistFresh.get(i.asin) || []; if (otherOurs(i.asin)) { dupSkip.push(i); return false; } return o.length > 0 && !o.some((x) => x.isMine) && !pricedOut(i, o); };
  const notSelling = checked.filter(isNot);
  // NO BUYABLE OFFER = OUR OFFER HIDDEN (owner 26 Dec 2026, "not blocked by Amazon - relisting will work"; live check: Parle Monaco B07HZKRCLD,
  // Maggi Coconut Milk B09QM9SX6M = 0 offers, we are the ONLY seller and in stock). Before, 0 offers was read as "Amazon blocked" and never relisted.
  // Now an in-stock listing with 0 buyable offers is relisted like any not-selling one. Real blocks are still caught before relisting
  // (getListingsRestrictions = brand / category approval -> 'blocked'), and the 2-relists-per-week cap stops endless tries. Kept OUT of the
  // 30% breaker (it watches listings that other sellers still sell). Env RELIST_NOBUY=off = old behaviour. Max 10 per run.
  const nbAll = String(process.env.RELIST_NOBUY || 'on') === 'off' ? [] : checked.filter((i) => NO_BUYABLE.has(i.asin) && !(relistFresh.get(i.asin) || []).length && !otherOurs(i.asin));
  console.log(`Relist robot: ${eligible.length} in-stock self-ship listings, ${checked.length} with fresh offers, ${notSelling.length} not selling, ${nbAll.length} with NO live offer at all.`);
  const breaker = checked.length >= 10 && notSelling.length / checked.length >= RELIST_BREAKER;
  if (breaker) console.warn(`Relist robot: "Not selling" relists STOPPED - ${notSelling.length} of ${checked.length} look not selling (account or Amazon problem).`);
  const streak = {};
  notSelling.forEach((i) => { streak[i.sku] = (st.streak[i.sku] || 0) + 1; });
  const resting = (i) => st.cool[i.asin] && now < st.cool[i.asin];
  const ready = (breaker ? [] : notSelling.filter((i) => streak[i.sku] >= RELIST_STREAK && !resting(i)))
    .slice(0, RELIST_MAX_PER_RUN).map((i) => ({ i, reason: 'not_selling', minAge: 3 / 24 }));   // a SKU under 3 h old is still going live - not judged yet
  nbAll.filter((i) => !resting(i)).slice(0, 10).forEach((i) => ready.push({ i, reason: 'not_selling', minAge: 3 / 24, noOffer: true }));
  // Sales rules (owner, 20 Oct 2026), from this account's orders of the last 90 days:
  //   Rule 1: sold regularly (4+ orders in days 7-37) but no order in the last 7 days -> relist (listing must be 7+ days old)
  //   Rule 3: no order in the last 30 days -> relist with the same price (listing must be 30+ days old)
  const sales = salesByAsin(), taken = new Set(ready.map((x) => x.i.asin));
  const rule1 = [], rule3 = [];
  const noBuy = [];
  if (RELIST_SALES_RULES) eligible.forEach((i) => {
    if (taken.has(i.asin) || resting(i)) return;
    if (NO_BUYABLE.has(i.asin)) { if (!nbAll.includes(i)) noBuy.push(i); return; }   // handled by the no-offer relist above
    if (otherOurs(i.asin)) { if (!dupSkip.includes(i)) dupSkip.push(i); return; }   // sold by our other account - not a reason to relist here
    const s2 = sales[i.asin] || { last: Infinity, mid: 0 };
    if (s2.last >= 7 && s2.mid >= 4) rule1.push({ i, reason: 'sales_stopped_7d', minAge: 7, last: s2.last });
    else if (s2.last >= 30) rule3.push({ i, reason: 'no_sales_30d', minAge: 30, last: s2.last });
  });
  rule3.sort((a, b) => b.last - a.last);
  const salesReady = rule1.concat(rule3).slice(0, RELIST_SALES_MAX_PER_RUN);
  ready.push(...salesReady);
  if (noBuy.length) console.log(`Relist robot: ${noBuy.length} listing(s) skipped - Amazon shows NO buyable offer from any seller (blocked / gated product).`);
  if (dupSkip.length) console.log(`Relist robot: ${dupSkip.length} listing(s) NOT relisted - the same ASIN is live on another of our accounts (1 ASIN = 1 account).`);
  console.log(`Relist robot: ${ready.length - salesReady.length} not-selling ready; sales rules: ${rule1.length} stopped selling (7 days), ${rule3.length} no sale 30+ days -> ${salesReady.length} this run.`);
  // quota (12 Nov 2026): the same "still stuck" note (no price, blocked, skipped...) for the same ASIN is saved to the
  // log at most once a day - the page still shows the latest one from the snapshot. Real actions are always logged.
  st.logged = st.logged || {};
  Object.keys(st.logged).forEach((k) => { if (now - st.logged[k] > 864e5) delete st.logged[k]; });
  const REPEAT = /^(price_issue|blocked|buyable|failed|gone|bb_skip|learn_war|no_buyable|other_account)$/;
  const log = (i, rec) => {
    const doc = { account: ACCOUNT_LABEL, asin: i.asin, name: i.name || '', oldSku: i.sku, price: i.price, mrp: i.mrp || null, qty: i.quantity, at: Date.now(), ...rec };
    snapPatch('pricing', `${ACCOUNT_LABEL}_${sidSafe(i.asin)}`, { relist: doc });
    const lk = `${i.asin}|${rec.status}`;
    if (REPEAT.test(rec.status || '') && st.logged[lk] && doc.at - st.logged[lk] < 864e5) return Promise.resolve();
    if (REPEAT.test(rec.status || '')) st.logged[lk] = doc.at;
    return dbMain.collection('spapiRelistLog').doc(`${ACCOUNT_LABEL}_${sidSafe(i.asin)}_${doc.at}`).set(doc).catch((e) => console.warn('relist log', e.message || e));
  };
  for (const i of noBuy.slice(0, 60)) await log(i, { status: 'no_buyable', why: 'Amazon shows NO seller on this product (0 buyable offers from anyone) - it is blocked, brand-gated or merged by Amazon. Relisting cannot fix it.', fixNote: 'Check the product page on Amazon; if it says "Currently unavailable", ask Seller Support or delete this listing.' });
  for (const job of ready) {
    const i = job.i, oldSku = i.sku, asin = i.asin, reason = job.reason;
    // owner 22 Dec 2026: the Add ASIN robot listed this ASIN in the last 24 h - the listings report has not caught up yet, so relisting the old
    // SKU would make a 2nd live listing. Skip it.
    if (((await addMemLoad())[asin] || []).some((x) => x[1] > Date.now() - 864e5)) { console.log(`Relist ${oldSku}: ASIN ${asin} was listed by Add ASIN in the last 24 h - not relisted.`); continue; }
    let oldWhy = null;
    try {
      const old = await spClient.callAPI({ operation: 'getListingsItem', endpoint: 'listingsItems', path: { sellerId, sku: oldSku },
        query: { marketplaceIds: [MARKETPLACE_ID], includedData: ['attributes', 'summaries', 'issues'] } });
      const sum = (old.summaries || [])[0] || {}, status = (sum.status || []).map(String);
      if (job.minAge && sum.createdDate && now - Date.parse(sum.createdDate) < job.minAge * 864e5) {
        // too new to judge by sales (e.g. a SKU the robot created) - check again once it is old enough
        st.cool[asin] = Date.parse(sum.createdDate) + job.minAge * 864e5; continue;
      }
      oldWhy = (old.issues || []).filter((x) => (x.severity || '').toUpperCase() === 'ERROR').map((x) => x.message).filter(Boolean).join(' | ').slice(0, 400) || null;
      // Fix (owner, 12 Nov 2026: 12 relisted SKUs were live with NO price, so they never sold): the listings report leaves
      // the price blank for inactive SKUs, and the relist copied that blank. Use the price on the old offer, else the
      // price from the last relist record; with no known price at all, do not relist (a priceless listing can't sell).
      if (!(Number(i.price) > 0)) {
        const offerP = Number((((((old.attributes || {}).purchasable_offer || [])[0] || {}).our_price || [])[0] || {}).schedule?.[0]?.value_with_tax) || null;
        const prevP = Number(((SNAP.pricing[`${ACCOUNT_LABEL}_${sidSafe(asin)}`] || {}).relist || {}).price) || null;
        const known = offerP || prevP;
        if (!known) {
          console.log(`Relist ${oldSku}: no selling price known - not relisted (set the price on the Amazon page).`);
          st.cool[asin] = now + RELIST_COOLDOWN_FAIL; delete streak[oldSku];
          await log(i, { status: 'price_issue', why: 'This listing has no selling price on Amazon', fixNote: 'Set a price for this SKU (Inventory tab → Price → Push) - the robot relists only with a price.' });
          continue;
        }
        console.log(`Relist ${oldSku}: Amazon report had no price - using Rs ${known} (${offerP ? 'old offer' : 'last relist'}).`);
        i.price = known;
      }
      // Suppressed by Amazon for its price: a relist at the same price is suppressed again - show the reason instead.
      // 21 Oct 2026: price fixes did NOT clear "below your minimum price threshold" (18155) even after 5+ h with no
      // min price left on the listing, while relists came back live ~90% of the time. So: fix the price once; if the
      // listing is still blocked at the next check, relist it as a new SKU at the fixed price (no old price limits).
      st.pfix = st.pfix || {};
      const priceBlocked = (old.issues || []).some((x) => (x.severity || '').toUpperCase() === 'ERROR' && (x.categories || []).includes('INVALID_PRICE'));
      const fixTriedAt = st.pfix[asin];
      // 12 Nov 2026: in suggest-only mode the price fix never runs, so "below your minimum price threshold" listings stayed
      // hidden for good. That block comes from the OLD listing's own min-price limit - a new SKU at the SAME price has no
      // limit and came back live ~90% of the time (21 Oct). Same price = no price change, so this is allowed in suggest-only mode.
      const minLimitBlock = priceBlocked && /minimum price threshold/i.test(oldWhy || '');
      if (minLimitBlock && !PRICE_AUTO) {
        console.log(`Relist ${oldSku}: blocked by the listing's own minimum-price limit - relisting as a new SKU at the same price Rs ${i.price}.`);
      } else if (priceBlocked && fixTriedAt && now - fixTriedAt > 2 * 3600e3) {
        console.log(`Relist ${oldSku}: still blocked for its price ${Math.round((now - fixTriedAt) / 36e5)} h after the price fix - relisting as a new SKU at Rs ${i.price}.`);
        delete st.pfix[asin];
      } else if (priceBlocked) {
        console.log(`Relist ${oldSku}: Amazon suppressed it for its price (${oldWhy}) - not relisted at the same price.`);
        st.cool[asin] = now + RELIST_COOLDOWN_FAIL; delete streak[oldSku];
        const fx = await fixSuppressedPrice(sellerId, i, old, sum.productType || await productTypeFor(sellerId, oldSku), oldWhy).catch((e) => ({ done: false, note: (e.suggested ? '' : 'Price change failed: ') + (e.message || e) }));
        if (fx.done) { st.pfix[asin] = now; i.price = fx.price; }
        await log(i, fx.done ? { status: 'price_fixed', reason, why: oldWhy, newPrice: fx.price, basis: fx.basis, floor: fx.floor }
          : { status: 'price_issue', why: oldWhy, fixNote: fx.note || null });
        continue;
      }
      // Only skip what a new SKU can never fix: brand/category approval needed, or Transparency-protected.
      // (Catalogue warnings like "Search Terms occurs 5 times" did NOT stop new offers going live - seen 20 Oct 2026.)
      let restricted = null;
      try {
        const rr = await spClient.callAPI({ operation: 'getListingsRestrictions', endpoint: 'listingsRestrictions',
          query: { asin, sellerId, marketplaceIds: [MARKETPLACE_ID], conditionType: 'new_new' } });
        restricted = (rr.restrictions || []).flatMap((x) => (x.reasons || []).map((y) => y.message || y.reasonCode)).filter(Boolean).join(' | ') || null;
      } catch (e) { console.warn(`Restriction check failed for ${asin}:`, e.message || e); }
      const transparency = (old.issues || []).find((x) => /transparency/i.test(x.message || ''));
      if (restricted || transparency) {
        oldWhy = restricted || transparency.message.slice(0, 300);
        console.log(`Relist ${oldSku}: cannot sell this ASIN (${oldWhy}) - not relisted.`);
        st.cool[asin] = now + RELIST_COOLDOWN_BLOCKED; delete streak[oldSku];
        await log(i, { status: 'blocked', why: oldWhy });
        continue;
      }
      const soldToday = ((salesByAsin()[asin] || {}).last ?? Infinity) < 1;   // 21 Oct: was 7 days - kept 8 hidden listings unsold; relists came back live 75 of 83 times
      if (reason === 'not_selling' && status.includes('BUYABLE') && soldToday) {
        // Amazon says it is live AND it had an order in the last 24 hours - it is selling, keep it (re-check in 3 h).
        console.log(`Relist ${oldSku}: Amazon says BUYABLE and it sold in the last 24 hours - not relisted.`);
        st.cool[asin] = now + RELIST_COOLDOWN_OK; delete streak[oldSku];   // re-check in 3 h
        await log(i, { status: 'buyable', why: 'Amazon shows this listing as buyable and it sold in the last 24 hours; your offer is just not among the offers Amazon lists (cheaper sellers ahead).' });
        continue;
      }
      // Account safety (owner, 21 Oct 2026): at most RELIST_CAP_WEEK relists per ASIN in 7 days. Endless
      // delete-and-relist churn on one ASIN can look like listing manipulation to Amazon - hand it to the owner instead.
      st.rel = st.rel || {};
      const recent = (st.rel[asin] || []).filter((t) => now - t < 7 * 864e5);
      if (recent.length >= RELIST_CAP_WEEK) {
        console.log(`Relist ${oldSku}: already relisted ${recent.length} times in 7 days - not relisted again (needs a manual check).`);
        st.cool[asin] = now + RELIST_COOLDOWN_BLOCKED; delete streak[oldSku];
        await log(i, { status: 'failed', reason, error: `Relisted ${recent.length} times this week and still hidden. The robot stops here to keep the account safe - check this listing in Seller Central (Inventory → Fix stranded / suppressed).` });
        continue;
      }
      const productType = sum.productType || await productTypeFor(sellerId, oldSku);
      if (!productType) throw new Error('Product type unknown for the old SKU.');
      const newSku = relistNewSku(oldSku);
      if (!newSku) throw new Error('Could not make a free new SKU name.');
      if (!i.mrp && !(((old.attributes || {}).purchasable_offer || [])[0] || {}).maximum_retail_price) {
        const mm = await knownMrp(i);   // Amazon India rejects an offer without MRP (33-5PE9, 21 Oct 2026)
        if (mm) i.mrp = mm;
        else { st.cool[asin] = now + RELIST_COOLDOWN_FAIL; await log(i, { status: 'failed', reason, error: 'No MRP on this listing and none in LOTS / vendor mapping. Add the MRP on the Amazon page (MRP box → Push), then the robot relists it.' }); continue; }
      }
      const oa = old.attributes || {}, attributes = relistAttributes(oa, i);
      const why = (old.issues || []).filter((x) => (x.severity || '').toUpperCase() === 'ERROR').map((x) => x.message).filter(Boolean).join(' | ').slice(0, 400);
      const put = (mode) => spClient.callAPI({ operation: 'putListingsItem', endpoint: 'listingsItems', options: { version: '2021-08-01' }, path: { sellerId, sku: newSku },
        query: Object.assign({ marketplaceIds: [MARKETPLACE_ID] }, mode ? { mode } : {}),
        body: { productType, requirements: 'LISTING_OFFER_ONLY', attributes } });
      // 1) dry run: Amazon checks everything, nothing is created
      let pre = await put('VALIDATION_PREVIEW');
      const missing = ((pre.issues || []).filter((x) => (x.severity || '').toUpperCase() === 'ERROR').flatMap((x) => x.attributeNames || []))
        .filter((k) => oa[k] && !attributes[k]);
      if (missing.length) { missing.forEach((k) => { attributes[k] = oa[k]; }); pre = await put('VALIDATION_PREVIEW'); }
      assertListingsOk(pre);
      // 2) real listing
      assertListingsOk(await put(null));
      console.log(`Relist [${reason}] ${oldSku} -> ${newSku} (ASIN ${asin}) at Rs ${i.price}, MRP ${i.mrp || '-'}, qty ${i.quantity}: ACCEPTED`);
      try { const m = await addMemLoad(); m[asin] = (m[asin] || []).filter((x) => x[0] !== oldSku).concat([[newSku, Date.now()]]);
        await db.collection('spapiSnapshots').doc(`${ACCOUNT_LABEL}_addMem`).set({ m, at: Date.now() }); } catch (e) {}   // owner 22 Dec 2026: Add ASIN must see this new SKU
      // 3) delete the old SKU only now
      let delErr = null;
      try {
        await spClient.callAPI({ operation: 'deleteListingsItem', endpoint: 'listingsItems', path: { sellerId, sku: oldSku }, query: { marketplaceIds: [MARKETPLACE_ID] } });
        await db.collection('spapiDeletedListings').doc(`${ACCOUNT_LABEL}_${sidSafe(oldSku)}_${Date.now()}`).set({ account: ACCOUNT_LABEL, sku: oldSku, name: i.name || null, asin,
          price: i.price, quantity: i.quantity, reason: 'relist', newSku, deletedAt: admin.firestore.FieldValue.serverTimestamp() });
      } catch (e) { delErr = e.message || String(e); console.warn(`Relist: old SKU ${oldSku} NOT deleted:`, delErr); }
      // 4) keep a hand-entered cost on the new SKU
      try {
        const mc = await dbMain.collection('aikm_admin').doc('spapiManualCosts').get(), c = mc.exists && (mc.data().costs || {})[oldSku];
        if (c != null) await dbMain.collection('aikm_admin').doc('spapiManualCosts').set({ costs: { [newSku]: c } }, { merge: true });
      } catch (e) { console.warn('relist manual cost copy', e.message || e); }
      st.cool[asin] = now + RELIST_COOLDOWN_OK; delete streak[oldSku];
      st.rel = st.rel || {}; st.rel[asin] = (st.rel[asin] || []).filter((t) => now - t < 7 * 864e5).concat([now]);
      await log(i, { status: delErr ? 'relisted_old_not_deleted' : 'relisted', reason, newSku, error: delErr, why });
    } catch (e) {
      const error = e.message || String(e);
      if (/not found/i.test(error) && !oldWhy) {
        // The SKU was removed on Amazon (Seller Central / another tool); the listings report can lag a few hours.
        // 12 Nov 2026: these stayed "Not selling" forever. If the SKU is still in stock in the report, hand the ASIN to the
        // Add ASIN robot (it lists it fresh under a new SKU, checks brand approval + profit) at the last known price - once a day max.
        st.gone = st.gone || {};
        const lastP = Number(i.price) > 0 ? Number(i.price) : Number(((SNAP.pricing[`${ACCOUNT_LABEL}_${sidSafe(asin)}`] || {}).relist || {}).price) || null;
        if ((i.quantity || 0) > 0 && !(st.gone[asin] && now - st.gone[asin] < 864e5)) {
          st.gone[asin] = now;
          await db.collection('spapiAddAsin').doc(`${ACCOUNT_LABEL}_${sidSafe(asin)}`).set({ account: ACCOUNT_LABEL, asin, barcode: null, qty: i.quantity || 10,
            wantPrice: lastP, cost: null, mrp: Number(i.mrp) || null, gst: null, status: 'pending', source: 'relist-gone', requestedAt: Date.now(),
            error: null, price: null, profit: null }).catch((e) => console.warn('gone -> add asin', e.message || e));
          console.log(`Relist ${oldSku}: SKU no longer exists on Amazon - sent ASIN ${asin} to Add ASIN at Rs ${lastP || 'auto'} (lists it as a new SKU).`);
          st.cool[asin] = now + RELIST_COOLDOWN_BLOCKED; delete streak[oldSku];
          await log(i, { status: 'gone', error, why: `Old SKU missing on Amazon - sent to Add ASIN to list it again${lastP ? ' at ₹' + lastP : ''}` });
          continue;
        }
        console.log(`Relist ${oldSku}: SKU no longer exists on Amazon - nothing to relist.`);
        st.cool[asin] = now + RELIST_COOLDOWN_OK; delete streak[oldSku];
        await log(i, { status: 'gone', error });
        continue;
      }
      console.warn(`Relist FAILED for ${oldSku} (ASIN ${asin}):`, error);
      st.cool[asin] = now + RELIST_COOLDOWN_FAIL; delete streak[oldSku];
      await log(i, { status: 'failed', reason, error, why: oldWhy });
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  // Buy Box pricer: lower to win (any gap, Rs 5+ profit) and raise when we hold the Buy Box
  st.bbCool = st.bbCool || {}; st.learn = st.learn || {};
  await runBuyBoxPricer(sellerId, eligible, st, log).catch((e) => console.warn('Buy Box pricer skipped:', e.message || e));
  Object.keys(st.cool).forEach((a) => { if (st.cool[a] < now) delete st.cool[a]; });
  Object.keys(st.bbCool).forEach((a) => { if (st.bbCool[a] < now) delete st.bbCool[a]; });
  pruneLearn(st.learn);
  Object.keys(st.pfix || {}).forEach((a) => { if (now - st.pfix[a] > 3 * 864e5) delete st.pfix[a]; });
  await stRef.set({ streak, cool: st.cool, bbCool: st.bbCool, learn: st.learn, pfix: st.pfix || {}, rel: st.rel || {}, logged: st.logged || {}, ver: 9, lastRun: now, stopped: breaker ? `${notSelling.length}/${checked.length} not selling` : null });
}

// Orders per ASIN for this account (snapshot, last 90 days): days since the last order, and orders in days 7-37.
function salesByAsin() {
  const out = {}, now = Date.now();
  Object.values(SNAP.orders).forEach((o) => {
    if (!o || o.isCanceled || /^(pending|cancel)/i.test(o.status || '') || !o.purchaseDate) return;
    const age = (now - Date.parse(o.purchaseDate)) / 864e5;
    (o.items || []).forEach((it) => {
      if (!it || !it.asin) return;
      const s = out[it.asin] || (out[it.asin] = { last: Infinity, mid: 0 });
      s.last = Math.min(s.last, age);
      if (age >= 7 && age < 37) s.mid++;
    });
  });
  return out;
}

// ── No-loss floor: cost + Amazon fees + shipping + Rs 1 (same fee rules as the profit column on the Amazon page) ──
const REF_FEE = { LAUNDRY_DETERGENT: 8, CLEANING_AGENT: 8, TOOTH_CLEANING_AGENT: 8, MOUTHWASH: 8, DEODORANT: 7, SHAMPOO: 8, BODY_WASH: 8,
  HAIR_CONDITIONER: 8, AIR_FRESHENER: 8, CONDOM: 2, SQUEEGEE: 12, DEFAULT: 8 };   // % above Rs 1000, 0% below
function easyShipFee(kg) { const n = Math.max(Number(kg) || 0.5, 0.5); return n <= 0.5 ? 55 : n <= 1 ? 75 : n <= 2 ? 112 : n <= 5 ? 112 + 34 * Math.ceil(n - 2) : 214 + 18 * Math.ceil(n - 5); }
function closingFee(p) { return p <= 300 ? 2 : p <= 500 ? 23 : p <= 1000 ? 48 : 79; }
// TRUE profit per order (21 Oct 2026, from live data):
//   customer pays a shipping charge (~Rs 74-80) on top of the price -> we count 85% of it as income;
//   Sasta Store ships itself via NimbusPost (real cost ~Rs 33, Rs 40 used, +Rs 30 per extra kg);
//   Praso ships mostly Easy Ship -> Amazon's Easy Ship weight fee. Rs 3 per order kept aside for returns (RTO ~3%).
const SELF_SHIP_ACCOUNTS = new Set(['sastastore']);
// Owner, 21 Oct 2026: reseller of branded goods - margin comes mostly from the shipping charge.
// (21 Oct: Rs 15 minimum / Rs 20 target; 24 Oct: Rs 5; 24 Oct later: Rs 15 OR 10% of price - see profitOk.)
// Owner, 24 Oct 2026: "maximum Buy Box with profit, never a loss - more Buy Boxes bring more sales".
// TARGET_PROFIT is only a label now (was the loss-guard target).
const MIN_PROFIT = 5, TARGET_PROFIT = 20;
// Owner, 24 Oct 2026 (later the same day): "minimum 15 per order or 10% profit per order".
// An order price is OK when its profit is at least Rs 15 OR at least 10% of the order value (price + the shipping
// charge the buyer pays) - whichever is lower, so cheap items can still win the Buy Box at 10%, never at a loss.
// Also never below the product's own cost (owner sees that as a loss even when the shipping charge covers it).
// (MIN_PROFIT above is no longer the floor; it stays only for old log wording.)
const FLOOR_RS = 10, FLOOR_PCT = 0.10;   // owner 28 Dec 2026: minimum Rs 10 per order (was 15); target stays Rs 20
const RULE_TXT = `₹${FLOOR_RS} or ${FLOOR_PCT * 100}%`;
function minProfitAt(price, ship) { return Math.min(FLOOR_RS, FLOOR_PCT * ((Number(price) || 0) + (Number(ship) || 0))); }
function profitOk(i, cost, price, ship) {
  const sh = ship == null ? myShipCharge(i) : ship;
  return orderProfit(i, cost, price, sh) >= minProfitAt(price, sh) - 1e-9;
}
// lowest price whose profit meets the rule (null if none up to the limit) - never below the product's own cost
function floorPrice(i, cost, ship, limit) {
  const lim = limit || cost * 4 + 500;
  for (let p = Math.max(1, Math.ceil(cost)); p <= lim; p++) if (profitOk(i, cost, p, ship)) return p;
  return null;
}
function priceOk(i, cost, price, ship) { return price >= cost && profitOk(i, cost, price, ship); }
function courierCost(kg) { const n = Math.max(Number(kg) || 0.5, 0.5); return n <= 1 ? 40 : 40 + 30 * Math.ceil(n - 1); }
function shipCostFor(i) { return SELF_SHIP_ACCOUNTS.has(ACCOUNT_LABEL) ? courierCost(i.weightKg) : Math.max(easyShipFee(i.weightKg), 45); }
function myShipCharge(i) { const m = (relistFresh.get(i.asin) || []).find((o) => o.isMine); return m && m.shipping != null ? Number(m.shipping) : (SELF_SHIP_ACCOUNTS.has(ACCOUNT_LABEL) ? 74 : 80); }
// Amazon's OWN fee estimate per SKU (Product Fees API, refreshed weekly) beats our fee tables: the 0% referral
// fee under Rs 1000 covers most categories but not all, and closing fees changed on 7 Sep 2026.
// FEES[sku] = { p: price estimated at, r: referral %, c: closing fee, at }
let FEES = {};
function feeFor(i, price) { const x = feeParts(i, price); return (x.ref + x.close) * 1.18; }
// Same fee maths split in referral / closing (before 18% GST) - used by the dashboard profit summary.
function feeParts(i, price) {
  const f = FEES[i.sku];
  const slab = (x) => (x <= 300 ? 0 : x <= 500 ? 1 : x <= 1000 ? 2 : 3);
  const ref = f && f.r != null ? price * f.r / 100 : (price > 1000 ? price * (REF_FEE[i.amazonProductType] || REF_FEE.DEFAULT) / 100 : 0);
  // Fix 17 Nov 2026 (owner, order 408-3117078-5273165: tool said profit, OMS said less): Amazon's fee ESTIMATE returns closing fee 0
  // for every self-ship SKU up to Rs 300, but the Finance API shows Amazon really charges Rs 20 + 18% GST (Rs 23.60) on them.
  // So the estimate's closing fee is used only when it is above the real rate card; and GST on Amazon fees is counted
  // (owner 13 Nov 2026: that GST is NOT claimed back - a real cost).
  const card = SELF_SHIP_ACCOUNTS.has(ACCOUNT_LABEL) ? selfShipClosing(price) : closingFee(price);
  const est = f && f.c != null && slab(f.p) === slab(price) ? f.c : 0;
  return { ref, close: Math.max(est, card) };
}
// Self-ship (MFN, not Easy Ship) closing fee per unit - matches what Amazon charges in the Finance API (before GST).
function selfShipClosing(p) { return p <= 250 ? 20 : p <= 500 ? 26 : p <= 1000 ? 51 : 61; }
// GST (owner, 21 Oct 2026): the selling price includes GST; with input credit on the purchase, the GST we pay
// is on the margin only = rate/(1+rate) x (price - cost). The 85% on the shipping charge already leaves out its GST.
function gstRate(i) { const r = TAX_CODE_RATE[i.taxCode]; return r != null ? r : (Number(i.taxPercent) > 0 ? Number(i.taxPercent) : 5); }
// owner 17 Nov 2026: GST is never paid in cash - input credit (purchase, Amazon fees, courier) is bigger than the GST on sales, so the GST on a sale is paid from credit that would otherwise sit idle -> it is NOT a cost per order. Costs are counted incl. their GST. Set back by GST_CASH=on (robot) / window.AIKM_GST_CASH=true (console) if cash GST starts being paid.
const RETURN_BUF = 0; /* return buffer (Rs 3 per order for RTO) REMOVED by owner 17 Nov 2026 - 'will add later': set RETURN_BUF back to 3 */
const GST_CASH = String(process.env.GST_CASH || '').toLowerCase() === 'on';
function gstOnMargin(i, cost, price) { if (!GST_CASH) return 0; const r = gstRate(i) / 100; return r > 0 ? (price - cost) * r / (1 + r) : 0; }
function orderProfit(i, cost, price, ship = myShipCharge(i)) {
  return Math.round((price + (GST_CASH ? 0.85 : 1) * (ship || 0) - cost - shipCostFor(i) - feeFor(i, price) - gstOnMargin(i, cost, price) - RETURN_BUF) * 100) / 100;
}
async function loadFees() {
  try { const d = await dbMain.collection('aikm_admin').doc(`spapiFees_${ACCOUNT_LABEL}`).get(); FEES = (d.exists && d.data().fees) || {}; }
  catch (e) { FEES = {}; console.warn('Fee estimates not loaded:', e.message || e); }
  console.log(`Amazon fee estimates loaded for ${Object.keys(FEES).length} SKUs.`);
}
// Ask Amazon for its fee estimate (20 SKUs per call, ~200 per full sync); refresh after 7 days or a 15%+ price move.
async function refreshFeeEstimates() {
  const now = Date.now();
  const todo = Object.values(SNAP.inventory).filter((i) => i && i.account === ACCOUNT_LABEL && i.sku && i.price > 0 && (i.quantity || 0) > 0
    && (i.fulfillmentChannel || 'DEFAULT') === 'DEFAULT')
    .filter((i) => { const f = FEES[i.sku]; return !f || now - (f.at || 0) > 7 * 864e5 || Math.abs(i.price - f.p) / f.p > 0.15; })
    .slice(0, 200);
  if (!todo.length) { console.log('Fee estimates: all fresh.'); return; }
  let got = 0;
  for (let k = 0; k < todo.length; k += 20) {
    const part = todo.slice(k, k + 20);
    try {
      const res = await spClient.callAPI({ operation: 'getMyFeesEstimates', endpoint: 'productFees',
        body: part.map((i) => ({ IdType: 'SellerSKU', IdValue: i.sku, FeesEstimateRequest: { MarketplaceId: MARKETPLACE_ID, IsAmazonFulfilled: false,
          Identifier: i.sku, PriceToEstimateFees: { ListingPrice: { CurrencyCode: 'INR', Amount: i.price } } } })) });
      (Array.isArray(res) ? res : (res.payload || [])).forEach((r) => {
        const sku = r.FeesEstimateIdentifier && r.FeesEstimateIdentifier.IdValue, list = r.FeesEstimate && r.FeesEstimate.FeeDetailList;
        if (!sku || r.Status !== 'Success' || !list) return;
        const it = part.find((x) => x.sku === sku); if (!it) return;
        const amt = (t) => list.filter((x) => t.test(x.FeeType || '')).reduce((a, x) => a + (Number(x.FeeAmount && x.FeeAmount.Amount) || 0), 0);
        FEES[sku] = { p: it.price, r: Math.round(amt(/Referral/i) / it.price * 10000) / 100, c: Math.round(amt(/Closing/i) * 100) / 100, at: now };
        got++;
      });
      if (!k) console.log('Sample fee estimate:', JSON.stringify(res).slice(0, 600));
    } catch (e) { console.warn('Fee estimate call failed:', e.message || e); }
    await new Promise((r) => setTimeout(r, 2200));
  }
  Object.keys(FEES).forEach((sku) => { if (now - (FEES[sku].at || 0) > 60 * 864e5) delete FEES[sku]; });
  await dbMain.collection('aikm_admin').doc(`spapiFees_${ACCOUNT_LABEL}`).set({ fees: FEES, updatedAt: now });
  console.log(`Fee estimates: ${got} of ${todo.length} refreshed from Amazon (${Object.keys(FEES).length} stored).`);
}
// lowest price that meets the profit rule (Rs 15 or 10% of price)
function noLossFloor(i, cost, price, ship = myShipCharge(i)) {
  return floorPrice(i, cost, ship, Math.max(price * 4, cost * 4) + 500) || Math.ceil(price - orderProfit(i, cost, price, ship) + FLOOR_RS);
}
const OUR_SELLER_IDS = new Set(['AI66SST976WPS', 'A1KF1CBHR5UA1W', process.env.SPAPI_SELLER_ID].filter(Boolean));
const BB_MAX_PER_RUN = 80, BB_MAX_RAISE_PER_RUN = 30, BB_MAX_CUT = 0.3, BB_MAX_RAISE = 0.2, BB_COOL_MS = 2 * 3600e3;   // re-check each price every 2 h for maximum Buy Box
// Owner, 24 Oct 2026: sales dipped after the robot started raising prices while holding the Buy Box (20 Oct evening:
// ~30 raises per run, up to +20% each; Sasta Store Buy Boxes 306 -> 241). Raising while holding is now OFF unless
// the workflow sets BB_RAISE=on. Raised listings that then lost the Buy Box go back to their price before the raise.
const BB_RAISE_ON = String(process.env.BB_RAISE || '').toLowerCase() === 'on';
const RAISE_UNDO_FROM = Date.parse('2026-10-20T12:00:00Z'), RAISE_UNDO_PER_RUN = 40;
// Owner, 27 Oct 2026: "I want the robot to stop changing prices, just share the changes - I will implement myself."
// SUGGEST-ONLY is the default: the robot works out the same prices but saves them as suggestions (spapiPriceSuggestions,
// shown on the Amazon page + Telegram) instead of changing Amazon. Set PRICE_AUTO=on in the workflow to let it change prices again.
// Your own pushes (Amazon page / Loss Orders) and Add ASIN still go to Amazon as before.
const PRICE_AUTO = String(process.env.PRICE_AUTO || '').toLowerCase() === 'on';
let SUGGEST_WHY = '', SUGGEST_KIND = '';
const SUGGESTED = [];
async function suggestPrice(i, price) {
  SUGGESTED.push({ sku: i.sku, asin: i.asin || null, name: String(i.name || '').slice(0, 120), oldPrice: i.price ?? null, newPrice: price,
    mrp: i.mrp || null, kind: SUGGEST_KIND || (price < (i.price || 0) ? 'lower' : 'raise'), why: SUGGEST_WHY || '', status: 'open', at: Date.now() });
  console.log(`SUGGEST ${i.sku}: Rs ${i.price} -> Rs ${price} ${SUGGEST_KIND} ${SUGGEST_WHY}`);
  SUGGEST_WHY = ''; SUGGEST_KIND = '';
  const e = new Error(`Suggested only - you change it (₹${i.price} → ₹${price})`); e.suggested = true; throw e;
}
// After a full run: ONE doc per account holds all suggestions (1 read + at most 1 write per run - Firebase free quota).
// Your Dismiss / Apply on the same price is kept; suggestions not found again this run are dropped.
async function finishSuggestions() {
  const ref = db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_priceSuggest`), cur = (await ref.get()).data() || {}, prevItems = cur.items || {};
  const items = {};
  for (const r of SUGGESTED) {
    const p = prevItems[r.sku];
    if (p && Math.abs((p.appliedPrice ?? p.newPrice) - r.newPrice) < 1) items[r.sku] = { ...r, status: p.status, at: p.status === 'open' ? r.at : p.at, appliedPrice: p.appliedPrice ?? null };
    else items[r.sku] = r;
  }
  const sig = (o) => Object.keys(o).sort().map((k) => `${k}@${o[k].newPrice}@${o[k].status}`).join('|');
  if (sig(items) !== sig(prevItems)) await ref.set({ account: ACCOUNT_LABEL, at: Date.now(), items });
  const openS = Object.values(items).filter((x) => x.status === 'open');
  console.log(`Price suggestions: ${SUGGESTED.length} this run, ${openS.length} open (robot did NOT change Amazon prices).`);
  if (!openS.length) return;
  const seen = new Set(String(cur.told || '').split('\n')), newOnes = openS.filter((x) => !seen.has(x.sku + '@' + x.newPrice));
  if (!newOnes.length && Date.now() - (cur.toldAt || 0) < 12 * 3600e3) return;
  const u30 = unitsByAsin(30), label = ACCOUNT_LABEL === 'praso' ? 'Praso' : 'Sasta Store';
  const K = { lower: '⬇️', raise: '⬆️', loss_guard: '⬆️', undo: '↩️', blocked: '🛠' };
  const list = (newOnes.length ? newOnes : openS).slice().sort((a, b) => (u30[b.asin] || 0) - (u30[a.asin] || 0));
  const { notify, esc } = require('./telegram');
  await notify(`💡 <b>${label} · ${list.length} new price suggestion${list.length > 1 ? 's' : ''}</b> (robot did not change anything)\n` +
    list.slice(0, 12).map((x) => `${K[x.kind] || '•'} ${esc(String(x.name || x.sku).slice(0, 36))} — ₹${x.oldPrice} → <b>₹${x.newPrice}</b> · sold ${u30[x.asin] || 0}/30d\n   <i>${esc(String(x.why).slice(0, 110))}</i>`).join('\n') +
    (list.length > 12 ? `\n+${list.length - 12} more` : '') + `\nApply on the Amazon page → 💡 Price suggestions.`, { html: true, cat: 'pricing' });
  await ref.set({ told: openS.map((x) => x.sku + '@' + x.newPrice).join('\n'), toldAt: Date.now() }, { merge: true });
}
async function setOfferPrice(sellerId, i, old, productType, price) {
  if (!PRICE_AUTO) return suggestPrice(i, price);
  const po = JSON.parse(JSON.stringify(((old.attributes || {}).purchasable_offer || [])[0] || {}));
  delete po.start_at; delete po.end_at;
  ['discounted_price', 'quantity_discount_plan'].forEach((k) => delete po[k]);
  fitPriceLimits(po, price, Number(i.mrp) || null);
  Object.assign(po, { marketplace_id: MARKETPLACE_ID, currency: po.currency || 'INR', audience: po.audience || 'ALL', our_price: [{ schedule: [{ value_with_tax: price }] }] });
  if (!po.maximum_retail_price && i.mrp) po.maximum_retail_price = [{ schedule: [{ value_with_tax: Number(i.mrp) }] }];
  const call = (mode) => spClient.callAPI({ operation: 'patchListingsItem', endpoint: 'listingsItems', options: { version: '2021-08-01' }, path: { sellerId, sku: i.sku },
    query: Object.assign({ marketplaceIds: [MARKETPLACE_ID] }, mode ? { mode } : {}),
    body: { productType, patches: [{ op: 'replace', path: '/attributes/purchasable_offer', value: [po] }] } });
  assertListingsOk(await call('VALIDATION_PREVIEW'));
  assertListingsOk(await call(null));
  snapPatch('inventory', `${ACCOUNT_LABEL}_${sidSafe(i.sku)}`, { price });
  // Amazon decides later - record it so verifyPricePushes confirms it went live (or shows Amazon's reason).
  // Robot records live in the SP-API Firebase (not the console's) - the console never shows them, and keeping
  // them out of the console database saves its free daily reads (they were re-read on every sync).
  await db.collection('spapiPriceUpdates').doc(`robot_${ACCOUNT_LABEL}_${sidSafe(i.sku)}`).set({ account: ACCOUNT_LABEL, sku: i.sku, asin: i.asin || null,
    oldPrice: i.price ?? null, newPrice: price, status: 'applied', verified: false, checks: 0, source: 'robot',
    appliedAt: admin.firestore.FieldValue.serverTimestamp() }).catch(() => {});
}
// Amazon refuses a selling price outside the listing's own min / max price setting (error 19038) and keeps the
// old price. Widen the limits so the new price fits: max -> MRP (or the new price), min -> the new price.
function fitPriceLimits(po, price, mrp) {
  const sv = (k) => Number((((po[k] || [])[0] || {}).schedule || [])[0]?.value_with_tax) || null;
  const curMax = sv('maximum_seller_allowed_price'), curMin = sv('minimum_seller_allowed_price');
  if (curMax && price > curMax) po.maximum_seller_allowed_price = [{ schedule: [{ value_with_tax: mrp && mrp >= price ? mrp : price }] }];
  if (curMin && price < curMin) po.minimum_seller_allowed_price = [{ schedule: [{ value_with_tax: price }] }];
}
// Prices you set yourself (Loss Orders / Self-Ship / Amazon page) in the last 7 days - the robot never lowers these.
const MANUAL_HOLD_MS = 7 * 864e5;
const RECENT_PUSH = {};   // sku -> price pushed in THIS run (the listings report can still show the old one)
async function loadManualPrices() {
  // Read saver (7 Nov 2026): a bulk price drop queues 1,000+ requests, and reading every one on every sync cost
  // ~1,400 reads per run. Now a small saved list (spapiSnapshots/manualHold_<account>) keeps the prices you set
  // in the last 7 days, and each sync reads only the requests made since the previous sync.
  const col = (d) => d.collection('spapiPriceUpdates'), FP = admin.firestore.FieldPath.documentId();
  const holdRef = db.collection('spapiSnapshots').doc(`manualHold_${ACCOUNT_LABEL}`);
  const tOf = (x) => ['appliedAt', 'requestedAt'].map((k) => (x[k] && x[k].toMillis ? x[k].toMillis() : 0)).reduce((a, b) => Math.max(a, b), 0);
  const now = Date.now(), hd = await holdRef.get();
  let map = {}, snaps;
  if (hd.exists && hd.get('last')) {
    map = hd.get('map') || {};
    const since = admin.firestore.Timestamp.fromMillis(hd.get('last') - 30 * 60e3);   // 30 min overlap
    snaps = await Promise.all([db, dbMain].map((d) => col(d).where('requestedAt', '>=', since).get().catch((e) => { console.warn('Manual prices: new requests not read:', e.message || e); return null; })));
  } else {   // first run: read the full list once (same short read as before)
    snaps = (await Promise.all([db, dbMain].map((d) => Promise.all([
      col(d).where('account', '==', ACCOUNT_LABEL).where(FP, '<', 'robot_').get(),
      col(d).where('account', '==', ACCOUNT_LABEL).where(FP, '>=', 'robot`').get(),
    ]).catch(() => col(d).where('account', '==', ACCOUNT_LABEL).get().then((q) => [q]).catch(() => []))))).flat();
  }
  snaps.forEach((sn) => sn && sn.docs.forEach((d) => {
    const x = d.data(); if (x.account !== ACCOUNT_LABEL || x.source === 'robot' || !x.sku) return;
    const t = tOf(x), cur = map[x.sku];
    if (x.status === 'applied' || x.status === 'pending') { if (!cur || t >= cur.at) map[x.sku] = { price: x.newPrice, at: t, id: d.id }; }
    else if (cur && cur.id === d.id) delete map[x.sku];   // that request failed - no hold
  }));
  Object.keys(map).forEach((k) => { if (now - map[k].at >= MANUAL_HOLD_MS) delete map[k]; });
  await holdRef.set({ map, last: now, account: ACCOUNT_LABEL }).catch((e) => console.warn('Manual price list not saved:', e.message || e));
  const out = new Map(); Object.entries(map).forEach(([sku, v]) => out.set(sku, { price: v.price, at: v.at }));
  return out;
}
async function runBuyBoxPricer(sellerId, eligible, st, log) {
  // Owner, 24 Oct 2026: win the Buy Box at ANY gap as long as each order still earns Rs 15 or 10% of the price,
  // never lower a price the owner set himself in the last 7 days, and lift prices under that rule just up to it.
  // and raise the price when we hold the Buy Box and the next seller is Rs 3+ above us.
  const now = Date.now(), L = (o) => (o.price || 0) + (o.shipping || 0), lower = [], raise = [];
  for (const i of eligible) {
    if (st.bbCool[i.sku] > now) continue;
    const offers = relistFresh.get(i.asin) || [], win = offers.find((o) => o.isBuyBoxWinner);
    let mine = offers.find((o) => o.isMine);
    if (!mine && pricedOut(i, offers)) mine = { price: i.price, shipping: myShipCharge(i), isMine: true };   // hidden behind 20 cheaper offers
    if (!mine || !win) continue;
    if (win.isMine) {
      const next = offers.filter((o) => !o.isMine && !OUR_SELLER_IDS.has(o.sellerId) && o.price > 0).sort((x, y) => L(x) - L(y))[0];
      if (next) raise.push({ i, mine, next });
    } else if (!OUR_SELLER_IDS.has(win.sellerId)) {
      const gap = Math.round((L(mine) - L(win)) * 100) / 100;
      if (gap > 0) lower.push({ i, mine, win, gap });
    }
  }
  const mem = (sku) => st.learn[sku] || {};
  const units30 = unitsByAsin(30);
  // most-selling products first (runs are capped)
  lower.sort((a, b) => (units30[b.i.asin] || 0) - (units30[a.i.asin] || 0));
  raise.sort((a, b) => (units30[b.i.asin] || 0) - (units30[a.i.asin] || 0));
  console.log(`Buy Box pricer: ${lower.length} lost on price, ${raise.length} held (raise check).`);
  let lowered = 0, raised = 0, skipped = 0, guarded = 0;
  const manual = await loadManualPrices().catch(() => new Map());
  // ── FORECAST (owner, 24 Oct 2026: "how many Buy Boxes will I get"): every listing that lost on price, sorted by why ──
  try {
    const fc = { win: 0, rule: 0, costOnly: 0, cut: 0, nocost: 0, owner: 0 };
    for (const { i, mine, win } of lower) {
      if (manual.has(i.sku)) { fc.owner++; continue; }
      const kc = await knownCost(i).catch(() => null); if (!kc) { fc.nocost++; continue; }
      const ship = Number(mine.shipping) || 0, target = Math.floor(L(win) - 1 - ship);
      if (!priceOk(i, kc.cost, target, ship)) { fc.rule++; if (profitOk(i, kc.cost, target, ship)) fc.costOnly++; }
      else if (target < i.price * (1 - BB_MAX_CUT)) fc.cut++;
      else fc.win++;
    }
    const msg = `Buy Box forecast (listings checked this run): holding ${raise.length} · ${lower.length} lost on price -> ${fc.win} can be won within ${RULE_TXT} (robot cuts up to ${BB_MAX_PER_RUN} per run), ` +
      `${fc.rule} only below ${RULE_TXT} / cost (kept; ${fc.costOnly} of them meet the profit rule but would sell under cost), ${fc.cut} need a cut over ${BB_MAX_CUT * 100}% (check cost), ${fc.nocost} have no cost (map them), ${fc.owner} your own price · possible ${raise.length + fc.win}.`;
    console.log(msg);
    const att = await buildAttentionLists(units30).catch((e) => { console.warn('Attention lists skipped:', e.message || e); return null; });
    await db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_bbForecast`).set({ at: Date.now(), held: raise.length, lostOnPrice: lower.length, ...fc, possible: raise.length + fc.win, ruleText: RULE_TXT,
      ...(att || {}) }).catch((e) => console.warn('Forecast not saved:', e.message || e));
  } catch (e) { console.warn('Buy Box forecast skipped:', e.message || e); }
  const patchPrice = async (i, target) => {
    if (!PRICE_AUTO) return suggestPrice(i, target);   // suggest-only: no Amazon calls at all
    const old = await spClient.callAPI({ operation: 'getListingsItem', endpoint: 'listingsItems', path: { sellerId, sku: i.sku },
      query: { marketplaceIds: [MARKETPLACE_ID], includedData: ['attributes', 'summaries'] } });
    const productType = ((old.summaries || [])[0] || {}).productType || await productTypeFor(sellerId, i.sku);
    await setOfferPrice(sellerId, i, old, productType, target);
  };
  // ── UNDO: robot raises (since 20 Oct) that lost the Buy Box go back to the price before the raise ──
  await undoLostRaises(eligible, st, log, patchPrice, manual).catch((e) => console.warn('Raise undo skipped:', e.message || e));
  // ── LEARNING: judge earlier price changes on real sales before making new ones ──
  await learnFromChanges(sellerId, eligible, st, log, patchPrice).catch((e) => console.warn('Robot learning skipped:', e.message || e));

  // LOSS GUARD (owner, 21 Oct 2026: "make the business profitable"): a listing whose current price earns under
  // the rule (Rs 15 or 10%) is moved up to the lowest price that meets it - never above MRP, never more than +30% in one step.
  const guardDone = new Set();
  for (const i of eligible) {
    if (guarded >= BB_MAX_RAISE_PER_RUN) break;
    if (st.bbCool[i.sku] > now || manual.has(i.sku)) continue;
    const kc = await knownCost(i).catch(() => null); if (!kc) continue;
    const ship = myShipCharge(i), profit = orderProfit(i, kc.cost, i.price, ship);
    if (profitOk(i, kc.cost, i.price, ship)) continue;   // profit rule met - never raise just because the price is under cost (shipping charge covers it)
    guardDone.add(i.sku); st.bbCool[i.sku] = now + BB_COOL_MS;
    // Search the real price (fees and GST change with price: closing fee jumps at Rs 300 / 500 / 1000).
    const mrp = Number(i.mrp) || Infinity, cap = Math.floor(Math.min(mrp, i.price * 1.3));
    let target = null, okMin = null;
    for (let pz = Math.ceil(i.price) + 1; pz <= cap; pz++) {
      const pf = orderProfit(i, kc.cost, pz, ship);
      if (pf >= minProfitAt(pz, ship)) { okMin = pz; break; }   // smallest raise that stops the loss - keeps the Buy Box chance
    }
    target = okMin;
    if (!target) { await log(i, { status: 'bb_skip', fixNote: `Sells at ₹${profit}/order. No price up to ₹${cap} (${cap === Math.floor(mrp) ? 'MRP' : '+30%'}) earns ${RULE_TXT}. Check the cost (${kc.src} ₹${kc.cost}) or stop selling it.` }); continue; }
    try {
      SUGGEST_KIND = 'loss_guard'; SUGGEST_WHY = `Earns ₹${profit}/order now, under the ${RULE_TXT} minimum · cost ₹${kc.cost} (${kc.src})`; const was = i.price; await patchPrice(i, target); guarded++; noteChange(st, i, 'raise', target, was);
      const np = orderProfit(i, kc.cost, target, ship);
      console.log(`Loss guard RAISE ${i.sku}: Rs ${was} -> Rs ${target} (was Rs ${profit}/order, now Rs ${np})`);
      await log(i, { status: 'bb_raise', change: 'loss_guard', oldPrice: was, newPrice: target, profit: np, basis: `Was earning ₹${profit}/order (under the ${RULE_TXT} minimum) · cost ₹${kc.cost} (${kc.src}) · now ₹${np}/order` });
    } catch (e) { if (e.suggested) continue; console.warn(`Loss guard FAILED for ${i.sku}:`, e.message || e); }
    await new Promise((r) => setTimeout(r, 800));
  }
  // Go through ALL listings that lost on price (best sellers first) and stop after BB_MAX_PER_RUN real price cuts -
  // before, only the first 80 were looked at, and when all 80 were unwinnable nothing was cut (24 Oct 2026).
  let examined = 0; const logSkip = (i, rec) => (examined <= BB_MAX_PER_RUN ? log(i, rec) : null);   // same number of log writes as before
  for (const { i, mine, win, gap } of lower.filter((x) => !guardDone.has(x.i.sku))) {
    if (lowered >= BB_MAX_PER_RUN) break;
    examined++;
    if (manual.has(i.sku)) { skipped++; await logSkip(i, { status: 'bb_skip', fixNote: `Buy Box lost by ₹${gap}. You set ₹${manual.get(i.sku).price} yourself - the robot leaves it for 7 days.` }); continue; }
    st.bbCool[i.sku] = now + BB_COOL_MS;
    try {
      const m = mem(i.sku);
      if (m.noLowerUntil > now) { skipped++; continue; }   // learned: cutting this one did not pay - resting
      if (m.warUntil > now) { skipped++; continue; }       // learned: price war - resting
      const kc = await knownCost(i), ship = Number(mine.shipping) || 0;
      if (!kc) { skipped++; await logSkip(i, { status: 'bb_skip', fixNote: `Buy Box lost by ₹${gap} - no cost known. Map it on the Amazon page so the robot can price it.` }); continue; }
      const target = Math.floor(L(win) - 1 - ship), profit = orderProfit(i, kc.cost, target, ship), floor = noLossFloor(i, kc.cost, target, ship);
      if (!priceOk(i, kc.cost, target, ship)) { skipped++; await logSkip(i, { status: 'bb_skip', fixNote: `Buy Box lost by ₹${gap}. Winning needs ₹${target}, which earns only ₹${profit} per order (minimum ${RULE_TXT}, lowest price allowed ₹${floor}). Price kept.` }); continue; }
      if (target < i.price * (1 - BB_MAX_CUT)) { skipped++; await logSkip(i, { status: 'bb_skip', fixNote: `Winning needs ₹${target}, a cut of over ${BB_MAX_CUT * 100}% from ₹${i.price}. Check the cost / competitor, then change it yourself.` }); continue; }
      SUGGEST_KIND = 'lower'; SUGGEST_WHY = `Win Buy Box: Buy Box ₹${Math.round(L(win))} incl. shipping, you are ₹${gap} higher · profit after cut ₹${profit}/order`; const was = i.price; await patchPrice(i, target); lowered++; noteChange(st, i, 'lower', target, was);
      console.log(`Buy Box pricer LOWER ${i.sku}: Rs ${was} -> Rs ${target} (lost by Rs ${gap}, profit Rs ${profit}/order)`);
      await log(i, { status: 'bb_price', change: 'lower', oldPrice: was, newPrice: target, profit, floor, basis: `Buy Box ₹${Math.round(L(win))} incl. shipping · you were ₹${gap} higher · now ₹1 below · profit ₹${profit}/order${profit < TARGET_PROFIT ? ` (under ₹${TARGET_PROFIT} target, meets the ${RULE_TXT} minimum)` : ''}` });
    } catch (e) { if (e.suggested) continue; console.warn(`Buy Box pricer FAILED for ${i.sku}:`, e.message || e); await logSkip(i, { status: 'bb_skip', fixNote: 'Price change failed: ' + (e.message || e) }); }
    await new Promise((r) => setTimeout(r, 800));
  }
  if (!BB_RAISE_ON && raise.length) console.log(`Buy Box pricer: raising while holding the Buy Box is OFF (${raise.length} held listings keep their price).`);
  for (const { i, mine, next } of (BB_RAISE_ON ? raise : [])) {
    if (raised >= BB_MAX_RAISE_PER_RUN) break;
    if (guardDone.has(i.sku)) continue;
    const ship = Number(mine.shipping) || 0, mrp = Number(i.mrp) || Infinity;
    let target = Math.floor(L(next) - 1 - ship);
    target = Math.min(target, Math.floor(mrp), Math.floor(i.price * (1 + BB_MAX_RAISE)));
    const m = mem(i.sku);
    if (m.ceilUntil > now && m.ceil) target = Math.min(target, Math.floor(m.ceil));   // learned: above this price sales dropped
    if (!(target - i.price >= 3)) continue;
    const tr = trend(i.asin);
    if (tr.prev >= 3 && tr.last < tr.prev * 0.6) continue;   // sales falling fast - protect volume, don't raise now
    st.bbCool[i.sku] = now + BB_COOL_MS;
    try {
      const kc = await knownCost(i);
      if (!kc) continue;   // unknown cost: leave alone
      SUGGEST_KIND = 'raise'; SUGGEST_WHY = `You hold the Buy Box · next seller ₹${Math.round(L(next))} incl. shipping`; const was = i.price; await patchPrice(i, target); raised++; noteChange(st, i, 'raise', target, was);
      const profit = orderProfit(i, kc.cost, target, ship);
      console.log(`Buy Box pricer RAISE ${i.sku}: Rs ${was} -> Rs ${target} (next seller Rs ${L(next)} incl. shipping, profit Rs ${profit}/order)`);
      await log(i, { status: 'bb_raise', change: 'raise', oldPrice: was, newPrice: target, profit, basis: `You held the Buy Box · next seller ₹${Math.round(L(next))} incl. shipping · now ₹1 below them · profit ₹${profit}/order` });
    } catch (e) { console.warn(`Buy Box pricer RAISE failed for ${i.sku}:`, e.message || e); }
    await new Promise((r) => setTimeout(r, 800));
  }
  console.log(`Buy Box pricer: ${guarded} loss-guard raises, ${lowered} lowered, ${raised} raised, ${skipped} kept (loss / no cost / big cut / your own price).`);
}


// ── ATTENTION LISTS for the Amazon page (owner, 24 Oct 2026: "more sales with profit") ─────────
// noCost : in-stock self-ship listings the robot cannot price because no cost is known (Map them on the page).
// noOffer: listings with no live offer from us, with the reason:
//   restock_lots - Amazon stock 0 but LOTS has 10+ in stock -> update stock in OMS Guru (easy sale)
//   not_selling  - in stock but Amazon hides the offer (the relist robot works on these)
//   hidden_price - in stock, behind 20 cheaper offers (price problem)
//   no_sellers   - nobody has a live offer (listing inactive / suppressed - check Seller Central)
//   out_of_stock - Amazon stock 0 and LOTS low / unknown
//   fba          - Amazon-fulfilled (Amazon controls it)
// Uses data already loaded this run (no extra reads).
async function buildAttentionLists(units30) {
  const c = await loadCostData();
  const lotsQ = (asin) => { const m = c.map[asin]; if (!m || (m.vendorName && String(m.vendorName).toUpperCase() !== 'LOTS')) return null;
    const code = m.code || (Array.isArray(m.parts) && m.parts[0] && m.parts[0].code); const p = code && c.lots[String(code)];
    const q = p ? parseFloat(p.qty) : NaN; return isNaN(q) ? null : q; };
  const statusOf = (offers) => { const w = offers.find((o) => o.isBuyBoxWinner), mine = offers.find((o) => o.isMine); return w && w.isMine ? 'held' : mine ? 'lost' : 'none'; };
  const inv = Object.values(SNAP.inventory).filter((i) => i && i.account === ACCOUNT_LABEL && i.sku && i.asin && reportSkus.has(i.sku));
  const noCost = [], noOffer = [];
  for (const i of inv) {
    const offers = relistFresh.get(i.asin); if (!offers) continue;
    const fba = (i.fulfillmentChannel || 'DEFAULT') !== 'DEFAULT', qty = Number(i.quantity) || 0, u30 = units30[i.asin] || 0;
    const base = { sku: i.sku, asin: i.asin, name: String(i.name || '').slice(0, 90), price: i.price || null, qty, u30 };
    if (!fba && qty > 0 && !(await knownCost(i).catch(() => null))) noCost.push({ ...base, st: statusOf(offers) });
    if (offers.some((o) => o.isMine)) continue;
    const lq = lotsQ(i.asin);
    const r = fba ? 'fba' : qty <= 0 ? (lq != null && lq >= STOCK_GUARD_MIN ? 'restock_lots' : 'out_of_stock')
      : pricedOut(i, offers) ? 'hidden_price' : !offers.length ? 'no_sellers' : 'not_selling';
    noOffer.push({ ...base, r, lq });
  }
  const stRank = { lost: 0, none: 1, held: 2 }, rRank = { restock_lots: 0, not_selling: 1, hidden_price: 2, no_sellers: 3, out_of_stock: 4, fba: 5 };
  noCost.sort((a, b) => (stRank[a.st] - stRank[b.st]) || (b.u30 - a.u30));
  noOffer.sort((a, b) => (rRank[a.r] - rRank[b.r]) || (b.u30 - a.u30));
  const counts = {}; noOffer.forEach((x) => { counts[x.r] = (counts[x.r] || 0) + 1; });
  console.log(`Attention: ${noCost.length} in-stock listings have no cost (map them) · no offer ${noOffer.length}: ` +
    Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(', '));
  return { noCostCount: noCost.length, noCost: noCost.slice(0, 500), noOfferCount: noOffer.length, noOfferBy: counts, noOffer: noOffer.slice(0, 600) };
}

// ── RAISE UNDO (owner, 24 Oct 2026: "sales dipped since the robot") ─────────────────────────
// For each listing whose latest robot change is a Buy Box raise made since 20 Oct:
//   • still holding the Buy Box at the higher price      -> keep (it works)
//   • lost the Buy Box                                     -> back to the price before the raise(s), no raises for 14 days
// Never touched: prices changed since (by hand or the page), owner-set prices (7-day rule), and loss-guard raises
// (the old price earned under the rule Rs 15 or 10% - the owner's minimum stays).
async function undoLostRaises(eligible, st, log, patchPrice, manual) {
  const now = Date.now();
  let undone = 0, kept = 0, skipped = 0;
  for (const i of eligible) {
    if (undone >= RAISE_UNDO_PER_RUN) break;
    const m = st.learn[i.sku]; if (!m || !m.ch || !m.ch.length || (m.raiseUndo && m.raiseUndo !== 'loss_guard')) continue;
    const ch = m.ch, last = ch[ch.length - 1];
    if (last.kind !== 'raise' || last.at < RAISE_UNDO_FROM) continue;
    let k = ch.length - 1; while (k > 0 && ch[k - 1].kind === 'raise' && ch[k - 1].at >= RAISE_UNDO_FROM) k--;
    if (Math.abs(i.price - last.to) >= 1) { m.raiseUndo = 'changed'; skipped++; continue; }   // changed since - leave it
    if (manual.has(i.sku)) { m.raiseUndo = 'owner'; skipped++; continue; }
    const offers = relistFresh.get(i.asin) || [], win = offers.find((o) => o.isBuyBoxWinner);
    if (win && win.isMine) { kept++; continue; }   // still winning at the higher price - check again next run
    // Go back to the earliest price in this run of raises that still earns the minimum (skips loss-guard steps)
    const kc = await knownCost(i).catch(() => null);
    let orig = null;
    for (let j = k; j < ch.length; j++) { const f = Number(ch[j].from); if (f > 0 && (!kc || profitOk(i, kc.cost, f))) { orig = f; break; } }
    if (!orig || orig >= last.to) { m.raiseUndo = 'loss_guard'; skipped++; continue; }
    try {
      SUGGEST_KIND = 'undo'; SUGGEST_WHY = 'An earlier robot raise lost the Buy Box - go back to the old price'; await patchPrice(i, orig); undone++;
      m.raiseUndo = 'undone'; m.ceil = orig; m.ceilUntil = now + LEARN_REST_MS;
      m.ch.push({ at: now, kind: 'revert', from: last.to, to: orig, judged: 'revert' });
      st.bbCool[i.sku] = now + BB_COOL_MS;
      console.log(`Raise undo ${i.sku}: Rs ${last.to} -> Rs ${orig} (robot raise lost the Buy Box)`);
      await log(i, { status: 'learn_revert', oldPrice: last.to, newPrice: orig, profit: kc ? Math.round(orderProfit(i, kc.cost, orig)) : null,
        basis: `Robot raised the price to ₹${last.to} and the Buy Box was lost - back to ₹${orig}. Raising while holding the Buy Box is now off.` });
    } catch (e) { console.warn(`Raise undo failed for ${i.sku}:`, e.message || e); }
    await new Promise((r) => setTimeout(r, 800));
  }
  console.log(`Raise undo: ${undone} put back to the price before the raise, ${kept} still winning at the higher price (kept), ${skipped} left alone (changed since / your price / ${RULE_TXT} minimum).`);
}

// ── ROBOT LEARNING (owner, 21 Oct 2026: "check trends and learn") ─────────────────────────
// Every price change is remembered per SKU. 3 days later the robot compares real sales and profit
// per day before vs after the change, then:
//   lowered & profit/day went up (or held)      -> keep            (learn_keep)
//   lowered & profit/day went down              -> back to old price, no more cuts for 14 days (learn_revert)
//   raised  & profit/day held or went up        -> keep            (learn_keep)
//   raised  & sales fell >30% and profit/day down-> back to old price, that price becomes a ceiling for 14 days
//   lowered 3+ times in 3 days (competitor keeps undercutting) -> price war: stop cutting for 3 days (learn_war)
// Raises are skipped while a product's sales are falling fast (last 7 days < 60% of the 7 days before).
const LEARN_AFTER_MS = 72 * 3600e3, LEARN_REST_MS = 14 * 864e5, WAR_REST_MS = 72 * 3600e3;
function myOrders() { return Object.values(SNAP.orders).filter((o) => o && (!o.account || o.account === ACCOUNT_LABEL) && !o.isCanceled && !/^(pending|cancel)/i.test(o.status || '') && o.purchaseDate); }
function unitsBetween(asin, from, to) {
  let n = 0;
  myOrders().forEach((o) => { const t = Date.parse(o.purchaseDate); if (t < from || t >= to) return;
    (o.items || []).forEach((it) => { if (it && it.asin === asin) n += Number(it.qty) || 1; }); });
  return n;
}
function unitsByAsin(days) {
  const out = {}, from = Date.now() - days * 864e5;
  myOrders().forEach((o) => { if (Date.parse(o.purchaseDate) < from) return; (o.items || []).forEach((it) => { if (it && it.asin) out[it.asin] = (out[it.asin] || 0) + (Number(it.qty) || 1); }); });
  return out;
}
function trend(asin) { const now = Date.now(); return { last: unitsBetween(asin, now - 7 * 864e5, now), prev: unitsBetween(asin, now - 14 * 864e5, now - 7 * 864e5) }; }
function noteChange(st, i, kind, to, from) {
  const m = st.learn[i.sku] || (st.learn[i.sku] = {}), now = Date.now();
  m.ch = (m.ch || []).concat([{ at: now, kind, from, to }]).slice(-6);
  if (kind === 'lower' && m.ch.filter((c) => c.kind === 'lower' && now - c.at < 72 * 3600e3).length >= 3) m.warPending = true;
}
function pruneLearn(L) {
  const now = Date.now();
  Object.keys(L).forEach((k) => { const m = L[k];
    m.ch = (m.ch || []).filter((c) => now - c.at < 30 * 864e5);
    ['noLowerUntil', 'warUntil', 'ceilUntil'].forEach((f) => { if (m[f] && m[f] < now) delete m[f]; });
    if (!m.ceilUntil) delete m.ceil;
    if (!m.ch.length && !m.noLowerUntil && !m.warUntil && !m.ceilUntil) delete L[k]; });
}
async function learnFromChanges(sellerId, eligible, st, log, patchPrice) {
  const now = Date.now(), bySku = new Map(eligible.map((i) => [i.sku, i]));
  let judged = 0, kept = 0, reverted = 0, wars = 0;
  for (const [sku, m] of Object.entries(st.learn)) {
    const i = bySku.get(sku); if (!i) continue;
    if (m.warPending) {
      delete m.warPending; m.warUntil = now + WAR_REST_MS; wars++;
      await log(i, { status: 'learn_war', basis: `Price cut 3 times in 3 days - a competitor keeps undercutting. Robot stops cutting this one for 3 days to protect your margin.` });
    }
    const c = (m.ch || []).slice().reverse().find((x) => !x.judged && now - x.at >= LEARN_AFTER_MS);
    if (!c) continue;
    const latest = m.ch[m.ch.length - 1];
    if (latest !== c) { c.judged = 'superseded'; continue; }   // a newer change happened - judge that one later
    c.judged = 'yes'; judged++;
    const kc = await knownCost(i); if (!kc) continue;
    const span = Math.min(7 * 864e5, now - c.at), days = span / 864e5;
    const before = unitsBetween(i.asin, c.at - 7 * 864e5, c.at) / 7, after = unitsBetween(i.asin, c.at, c.at + span) / days;
    const pB = orderProfit(i, kc.cost, c.from), pA = orderProfit(i, kc.cost, c.to);
    const dayB = Math.round(before * pB), dayA = Math.round(after * pA);
    const r1 = (x) => Math.round(x * 10) / 10;
    const facts = `Sales ${r1(before)}/day → ${r1(after)}/day · profit ₹${dayB}/day → ₹${dayA}/day (₹${Math.round(pB)} → ₹${Math.round(pA)} per order)`;
    const worse = c.kind === 'lower' ? dayA < dayB : (after < before * 0.7 && dayA < dayB);
    if (Math.abs(i.price - c.to) >= 1) continue;   // price changed since (by hand) - leave it
    if (!worse) {
      kept++;
      await log(i, { status: 'learn_keep', oldPrice: c.from, newPrice: c.to, profit: pA, basis: `${c.kind === 'lower' ? 'Price cut' : 'Price rise'} worked - keeping ₹${c.to}. ${facts}` });
      continue;
    }
    try {
      SUGGEST_KIND = 'undo'; SUGGEST_WHY = `Earlier change did not pay - go back. ${facts}`; await patchPrice(i, c.from); reverted++;
      if (c.kind === 'lower') m.noLowerUntil = now + LEARN_REST_MS; else { m.ceil = c.from; m.ceilUntil = now + LEARN_REST_MS; }
      m.ch.push({ at: now, kind: 'revert', from: c.to, to: c.from, judged: 'revert' });
      console.log(`Robot learning REVERT ${sku}: Rs ${c.to} -> Rs ${c.from} (${facts})`);
      await log(i, { status: 'learn_revert', oldPrice: c.to, newPrice: c.from, profit: pB, basis: `${c.kind === 'lower' ? 'Price cut did not pay' : 'Price rise lost sales'} - back to ₹${c.from}${c.kind === 'lower' ? ', no more cuts for 14 days' : `, robot won't go above ₹${c.from} for 14 days`}. ${facts}` });
    } catch (e) { console.warn(`Robot learning revert failed for ${sku}:`, e.message || e); }
    await new Promise((r) => setTimeout(r, 800));
  }
  console.log(`Robot learning: ${judged} change(s) judged - ${kept} kept, ${reverted} reverted, ${wars} price war(s) paused.`);
}

// ── Write-back functions ──────────────────────────────────────────────────────────

async function applyPendingPriceUpdates(sellerId) {
  // Requests come from the Amazon page (SP-API Firebase) and from the Admin Console (main Firebase)
  const snaps = await Promise.all([db, dbMain].map((d) => d.collection('spapiPriceUpdates')
    .where('account', '==', ACCOUNT_LABEL).where('status', '==', 'pending').get()));
  const all = snaps.flatMap((s) => s.docs), tms = (d) => { const x = d.data().requestedAt; return x && x.toMillis ? x.toMillis() : 0; };
  if (!all.length) { console.log('No pending price updates.'); return; }
  // Bulk drops from the Amazon page can queue hundreds at once - send the oldest 150 per run so a sync never runs
  // for half an hour; the rest stay "pending" and go at the next sync (every 15 min).
  const PER_RUN = 150, docs = all.sort((a, b) => tms(a) - tms(b)).slice(0, PER_RUN);
  console.log(`Applying ${docs.length} pending price update(s)${all.length > docs.length ? ` (${all.length - docs.length} more wait for the next sync)` : ''}...`);

  for (const doc of docs) {
    const { sku } = doc.data(); const newPrice = Math.round(Number(doc.data().newPrice) * 100) / 100;
    try {
      if (!(newPrice > 0)) throw new Error('Price must be more than 0.');
      // Start from the listing's own offer so MRP and other offer details are kept (Amazon India needs MRP).
      const cur = await spClient.callAPI({ operation: 'getListingsItem', endpoint: 'listingsItems', path: { sellerId, sku },
        query: { marketplaceIds: [MARKETPLACE_ID], includedData: ['attributes', 'summaries'] } });
      const productType = ((cur.summaries || [])[0] || {}).productType || await productTypeFor(sellerId, sku);
      if (!productType) throw new Error('No known product type for this SKU yet.');
      const po = JSON.parse(JSON.stringify((((cur.attributes || {}).purchasable_offer) || [])[0] || {}));
      const mrpVal = Number((((po.maximum_retail_price || [])[0] || {}).schedule || [])[0]?.value_with_tax) || Number(SNAP.inventory[`${ACCOUNT_LABEL}_${sidSafe(sku)}`]?.mrp) || null;
      if (mrpVal && newPrice > mrpVal) throw new Error(`New price ₹${newPrice} is above MRP ₹${mrpVal}.`);
      delete po.start_at; delete po.end_at;
      ['discounted_price', 'quantity_discount_plan'].forEach((k) => delete po[k]);
      fitPriceLimits(po, newPrice, mrpVal);
      Object.assign(po, { marketplace_id: MARKETPLACE_ID, currency: po.currency || 'INR', audience: po.audience || 'ALL', our_price: [{ schedule: [{ value_with_tax: newPrice }] }] });
      if (!po.maximum_retail_price && mrpVal) po.maximum_retail_price = [{ schedule: [{ value_with_tax: mrpVal }] }];
      const call = (mode) => spClient.callAPI({ operation: 'patchListingsItem', endpoint: 'listingsItems', options: { version: '2021-08-01' },
        path: { sellerId, sku }, query: Object.assign({ marketplaceIds: [MARKETPLACE_ID] }, mode ? { mode } : {}),
        body: { productType, patches: [{ op: 'replace', path: '/attributes/purchasable_offer', value: [po] }] } });
      assertListingsOk(await call('VALIDATION_PREVIEW')); // dry run first - nothing changes if Amazon would refuse
      assertListingsOk(await call(null));
      await doc.ref.update({ status: 'applied', verified: false, checks: 0, appliedAt: admin.firestore.FieldValue.serverTimestamp(), error: admin.firestore.FieldValue.delete() });
      // Write new price directly to inventory so UI stays in sync
      await db.collection('spapiInventory').doc(`${ACCOUNT_LABEL}_${sidSafe(sku)}`).set({ price: newPrice }, { merge: true });
      snapPatch('inventory', `${ACCOUNT_LABEL}_${sidSafe(sku)}`, { price: newPrice });
      RECENT_PUSH[sku] = Number(newPrice);
      console.log(`Price updated for SKU ${sku}: now ${newPrice}`);
    } catch (e) {
      await doc.ref.update({ status: 'failed', error: e.message || String(e), failedAt: admin.firestore.FieldValue.serverTimestamp() });
      console.warn(`Price update FAILED for SKU ${sku}:`, e.message || e);
    }
    await new Promise((r) => setTimeout(r, 800));
  }
}


// ── MAX ORDER QUANTITY (owner 1 Dec 2026, "min and max order quantity"): Amazon only supports a MAXIMUM per order
// (offer attribute max_order_quantity); a minimum is not possible on Amazon (use a "Pack of N" listing). Requests come from the
// Amazon page (SP-API Firebase spapiMaxQtyUpdates/<acct>_<sku>, {sku, maxQty (0 = remove the limit), status 'pending'}).
// What was set is kept in ONE doc spapiSnapshots/<acct>_maxQty {m:{sku:n}} for the page. Firebase: 1 query per run (+1 write when something changed).
async function applyPendingMaxQty(sellerId) {
  const snap = await db.collection('spapiMaxQtyUpdates').where('account', '==', ACCOUNT_LABEL).where('status', '==', 'pending').limit(100).get();
  if (snap.empty) { console.log('No pending max-order-quantity updates.'); return; }
  console.log(`Applying ${snap.size} max-order-quantity update(s)...`);
  const done = {};
  for (const doc of snap.docs) {
    const { sku } = doc.data(), n = Math.max(0, Math.min(999, Math.floor(Number(doc.data().maxQty) || 0)));
    try {
      const cur = await spClient.callAPI({ operation: 'getListingsItem', endpoint: 'listingsItems', path: { sellerId, sku },
        query: { marketplaceIds: [MARKETPLACE_ID], includedData: ['summaries'] } });
      const productType = ((cur.summaries || [])[0] || {}).productType || await productTypeFor(sellerId, sku);
      if (!productType) throw new Error('No known product type for this SKU yet.');
      const patch = n > 0 ? { op: 'replace', path: '/attributes/max_order_quantity', value: [{ value: n, marketplace_id: MARKETPLACE_ID }] }
        : { op: 'delete', path: '/attributes/max_order_quantity', value: [{ marketplace_id: MARKETPLACE_ID }] };
      const call = (mode) => spClient.callAPI({ operation: 'patchListingsItem', endpoint: 'listingsItems', options: { version: '2021-08-01' },
        path: { sellerId, sku }, query: Object.assign({ marketplaceIds: [MARKETPLACE_ID] }, mode ? { mode } : {}), body: { productType, patches: [patch] } });
      assertListingsOk(await call('VALIDATION_PREVIEW'));
      assertListingsOk(await call(null));
      await doc.ref.update({ status: 'applied', appliedAt: admin.firestore.FieldValue.serverTimestamp(), error: admin.firestore.FieldValue.delete() });
      done[sku] = n;
      console.log(`Max order quantity for SKU ${sku}: ${n > 0 ? n : 'limit removed'}`);
    } catch (e) {
      await doc.ref.update({ status: 'failed', error: e.message || String(e), failedAt: admin.firestore.FieldValue.serverTimestamp() });
      console.warn(`Max order quantity FAILED for SKU ${sku}:`, e.message || e);
    }
    await new Promise((r) => setTimeout(r, 800));
  }
  const keys = Object.keys(done); if (!keys.length) return;
  const m = {}; keys.forEach((k) => { m[k] = done[k] > 0 ? done[k] : admin.firestore.FieldValue.delete(); });
  await db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_maxQty`).set({ m, at: Date.now() }, { merge: true }).catch((e) => console.warn('maxQty summary not saved:', e.message || e));
}

// Amazon answers "ACCEPTED" first and decides later. Check each sent price on later syncs:
// live at the new price -> verified; refused (price error) -> failed with Amazon's own reason.
const VERIFY_MAX = 150;   // sent prices checked per sync (oldest waiting ones get their turn as others settle)
async function verifyPricePushes(sellerId) {
  // One-time move (21 Oct 2026): robot records saved in the console's Firebase go to the SP-API Firebase.
  try {
    const old = await dbMain.collection('spapiPriceUpdates').where('source', '==', 'robot').where('account', '==', ACCOUNT_LABEL).get();
    if (!old.empty) {
      for (let k = 0; k < old.docs.length; k += 200) {
        const part = old.docs.slice(k, k + 200), b1 = db.batch(), b2 = dbMain.batch();
        part.forEach((d) => { b1.set(db.collection('spapiPriceUpdates').doc(d.id), d.data()); b2.delete(d.ref); });
        await b1.commit(); await b2.commit();
      }
      console.log(`Moved ${old.size} robot price record(s) to the SP-API Firebase.`);
    }
  } catch (e) { console.warn('Robot record move skipped:', e.message || e); }
  // Only prices still waiting for Amazon (verified == false) are read - not every price ever sent.
  const snaps = await Promise.all([db, dbMain].map((d) => d.collection('spapiPriceUpdates')
    .where('account', '==', ACCOUNT_LABEL).where('status', '==', 'applied').where('verified', '==', false).limit(VERIFY_MAX).get()));
  const cut = Date.now() - 3 * 864e5;
  const docs = snaps.flatMap((s) => s.docs).filter((d) => { const x = d.data(); const t = x.appliedAt && x.appliedAt.toMillis ? x.appliedAt.toMillis() : 0;
    return x.verified === false && t > cut && Date.now() - t > 4 * 60000; });
  // Prices sent 3+ days ago are no longer checked: mark them so they stop being read on every sync (read saver).
  const stale = snaps.flatMap((s) => s.docs).filter((d) => { const x = d.data(); const t = x.appliedAt && x.appliedAt.toMillis ? x.appliedAt.toMillis() : 0; return t && t <= cut; });
  for (let k = 0; k < stale.length; k += 50) await Promise.all(stale.slice(k, k + 50).map((d) => d.ref.update({ verified: 'expired' }).catch(() => {})));
  if (stale.length) console.log(`${stale.length} old unchecked price(s) retired from the check.`);
  if (!docs.length) { console.log('No sent prices waiting for Amazon.'); return; }
  console.log(`Checking ${docs.length} sent price(s) on Amazon...`);
  // quota (12 Nov 2026): the check count lives in ONE state doc, so a price still waiting costs no write per sync
  // (a bulk price change on Sasta was ~730 writes per run). The price record itself is written only when it is settled.
  const vRef = db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_priceVerify`);
  const vSt = ((await vRef.get().catch(() => null)) || { data: () => null }).data() || {}, vChecks = {};
  try { for (const doc of docs) {
    const { sku, newPrice } = doc.data(), checks = Math.max(doc.data().checks || 0, vSt.checks && vSt.checks[doc.id] || 0) + 1;
    try {
      const r = await spClient.callAPI({ operation: 'getListingsItem', endpoint: 'listingsItems', path: { sellerId, sku },
        query: { marketplaceIds: [MARKETPLACE_ID], includedData: ['offers', 'issues'] } });
      const offer = (r.offers || []).find((o) => (o.audience && o.audience.value) !== 'B2B') || (r.offers || [])[0];
      const live = offer ? Number(offer.price && offer.price.amount) : null;
      const priceErr = (r.issues || []).filter((i) => (i.severity || '').toUpperCase() === 'ERROR' && (i.categories || []).includes('INVALID_PRICE'));
      if (live != null && Math.abs(live - Number(newPrice)) < 0.01) {
        await doc.ref.update({ verified: true, verifiedAt: admin.firestore.FieldValue.serverTimestamp(), checks });
        console.log(`Price live on Amazon: ${sku} = ${live}`);
      } else if (priceErr.length) {
        const why = priceErr.map((i) => i.message).filter(Boolean).join(' | ').slice(0, 400);
        await doc.ref.update({ status: 'failed', failedAt: admin.firestore.FieldValue.serverTimestamp(), checks, livePrice: live,
          error: `Amazon kept ₹${live} - ${why}` });
        console.warn(`Price NOT live for ${sku} (still ${live}): ${why}`);
      } else if (checks >= 8) {
        await doc.ref.update({ status: 'failed', failedAt: admin.firestore.FieldValue.serverTimestamp(), checks, livePrice: live,
          error: `Amazon still shows ₹${live} after ${checks} checks.` });
      } else vChecks[doc.id] = checks;   // still waiting: counted in the state doc only
    } catch (e) { console.warn(`Price check failed for ${sku}:`, e.message || e); if (vSt.checks && vSt.checks[doc.id]) vChecks[doc.id] = vSt.checks[doc.id]; }
    await new Promise((res) => setTimeout(res, 500));
  } } finally {
    await vRef.set({ checks: vChecks, at: Date.now() }).catch(() => {});
  }
}

async function applyPendingMrpUpdates(sellerId) {
  const pendingSnap = await dbMain.collection('spapiMrpUpdates')
    .where('account', '==', ACCOUNT_LABEL).where('status', 'in', failRetryDue() ? ['pending', 'failed'] : ['pending']).get();
  // (old failed requests are only re-checked on full syncs - saves ~20 reads on every quick sync)
  // Retry requests that only failed because of the old MRP field format (fixed 7 Oct 2026)
  const docs = pendingSnap.docs.filter((d) => d.data().status === 'pending'
    || (/value_with_tax|does not belong/.test(d.data().error || '') && !d.data().retriedFormat)
    || (/No known product type/.test(d.data().error || '') && !d.data().retriedType)   // fixed 20 Oct 2026
    || (/no longer applicable|does not belong/.test(d.data().error || '') && !d.data().retriedOffer));   // fixed 21 Oct 2026: MRP inside the offer
  if (!docs.length) { console.log('No pending MRP updates.'); return; }
  console.log(`Applying ${docs.length} pending MRP update(s)...`);

  for (const doc of docs) {
    const { sku, newMrp } = doc.data();
    try {
      const productType = await productTypeFor(sellerId, sku);
      if (!productType) throw new Error('No known product type for this SKU yet.');
      // Where Amazon keeps the MRP depends on the product type: most use "List Price with Tax",
      // some only "Maximum Retail Price". Try them in order; move on only when Amazon says the
      // attribute/field doesn't apply to this product type.
      // 21 Oct 2026: Amazon India now keeps MRP INSIDE the offer (purchasable_offer.maximum_retail_price) and rejects
      // the old top-level fields ("no longer applicable", 29 SKUs). Write it there first, keeping the current price.
      let usedField = null, lastErr = null;
      try {
        const cur = await spClient.callAPI({ operation: 'getListingsItem', endpoint: 'listingsItems', path: { sellerId, sku },
          query: { marketplaceIds: [MARKETPLACE_ID], includedData: ['attributes'] } });
        const po = JSON.parse(JSON.stringify((((cur.attributes || {}).purchasable_offer) || [])[0] || {}));
        const price = Number(((((po.our_price || [])[0] || {}).schedule || [])[0] || {}).value_with_tax) || null;
        if (price && price > newMrp) throw new Error(`Your selling price ₹${price} is above the new MRP ₹${newMrp} - lower the price first.`);
        delete po.start_at; delete po.end_at;
        Object.assign(po, { marketplace_id: MARKETPLACE_ID, currency: po.currency || 'INR', audience: po.audience || 'ALL',
          maximum_retail_price: [{ schedule: [{ value_with_tax: newMrp }] }] });
        assertListingsOk(await spClient.callAPI({ operation: 'patchListingsItem', endpoint: 'listingsItems', options: { version: '2021-08-01' },
          path: { sellerId, sku }, query: { marketplaceIds: [MARKETPLACE_ID] },
          body: { productType, patches: [{ op: 'replace', path: '/attributes/purchasable_offer', value: [po] }] } }));
        usedField = 'purchasable_offer.maximum_retail_price';
      } catch (e) { lastErr = e; if (/above the new MRP/.test(e.message || '')) throw e; }
      const tries = usedField ? [] : [
        ['list_price', { value_with_tax: newMrp }],
        ['maximum_retail_price', { value: newMrp }],
        ['maximum_retail_price', { value_with_tax: newMrp }],
      ];
      for (const [attr, v] of tries) {
        try {
          assertListingsOk(await spClient.callAPI({
            operation: 'patchListingsItem', endpoint: 'listingsItems',
            path: { sellerId, sku }, query: { marketplaceIds: [MARKETPLACE_ID] },
            body: { productType, patches: [{ op: 'replace', path: `/attributes/${attr}`,
              value: [{ marketplace_id: MARKETPLACE_ID, currency: 'INR', ...v }] }] },
          }));
          usedField = `${attr}.${Object.keys(v)[0]}`; break;
        } catch (e) {
          lastErr = e;
          if (!/does not belong|no longer applicable|not have enough values|not allowed|is not valid|unknown|not.*part of/i.test(e.message || '')) break;
          await new Promise((r) => setTimeout(r, 600));
        }
      }
      if (!usedField) throw lastErr || new Error('MRP update failed');
      await doc.ref.update({ status: 'applied', field: usedField, appliedAt: admin.firestore.FieldValue.serverTimestamp() });
      // Write new MRP directly to inventory so UI stays in sync
      await db.collection('spapiInventory').doc(`${ACCOUNT_LABEL}_${sidSafe(sku)}`).update({ mrp: newMrp });
      snapPatch('inventory', `${ACCOUNT_LABEL}_${sidSafe(sku)}`, { mrp: newMrp });
      console.log(`MRP updated for SKU ${sku}: now ${newMrp}`);
    } catch (e) {
      await doc.ref.update({ status: 'failed', retriedFormat: true, retriedType: true, retriedOffer: true, error: e.message || String(e), failedAt: admin.firestore.FieldValue.serverTimestamp() });
      console.warn(`MRP update FAILED for SKU ${sku}:`, e.message || e);
    }
    await new Promise((r) => setTimeout(r, 800));
  }
}

// Check MRP pushes against Amazon's own listings report. Amazon often "accepts" an MRP change
// but keeps the catalogue MRP (offer-only listings can't change it) - mark those not-live.
async function verifyMrpPushes() {
  // At most once every 2 hours — this reads every "applied" MRP request (300+ documents), and running
  // it on every sync (every ~12 min) was costing ~1,500 Firebase reads an hour.
  if (!inventoryFresh) return;
  const lastCheck = (prevSnapMeta && prevSnapMeta.mrpCheckedAt) || 0;
  if (Date.now() - lastCheck < 2 * 3600e3) { mrpCheckedAt = lastCheck; console.log('MRP push check: skipped (runs every 2 hours).'); return; }
  mrpCheckedAt = Date.now();
  const snap = await dbMain.collection('spapiMrpUpdates').where('account', '==', ACCOUNT_LABEL).where('status', '==', 'applied').get();
  let live = 0, notLive = 0;
  const batch = dbMain.batch();
  snap.docs.forEach((d) => {
    const x = d.data();
    if (x.verified) return;
    const at = x.appliedAt && x.appliedAt.toMillis ? x.appliedAt.toMillis() : 0;
    if (!at || Date.now() - at < 90 * 60 * 1000) return;           // give Amazon time to update
    const it = SNAP.inventory[`${ACCOUNT_LABEL}_${sidSafe(x.sku)}`];
    if (!it || it.mrp == null) return;
    const ok = Math.abs(Number(it.mrp) - Number(x.newMrp)) < 0.5;
    batch.update(d.ref, { verified: ok ? 'live' : 'not-live', seenMrp: it.mrp, checkedAt: admin.firestore.FieldValue.serverTimestamp() });
    ok ? live++ : notLive++;
  });
  if (live + notLive) await batch.commit();
  console.log(`MRP push check: ${live} live on Amazon, ${notLive} NOT changed by Amazon.`);
}

async function applyPendingHsnUpdates(sellerId) {
  // One request doc per SKU (spapiHsnUpdates/<account>_<sku>). It can carry a new GST tax code,
  // a new HSN code, or both:  { newTaxCode: 'A_GEN_SUPERREDUCED', newHsnCode: '21069099' }.
  // Older requests only had "newHsn" - those are read as a tax code if they start with A_GEN,
  // otherwise as an HSN code (the old code wrongly sent HSN numbers into the tax-code field).
  const pendingSnap0 = await dbMain.collection('spapiHsnUpdates')
    .where('account', '==', ACCOUNT_LABEL).where('status', 'in', failRetryDue() ? ['pending', 'failed'] : ['pending']).get();
  // also retry, once, requests that only failed because the product type was missing (fixed 20 Oct 2026)
  // Old failed requests whose SKU is no longer a listing (relisted / deleted) can never be applied -> closed as 'stale' once
  // (owner 10 Dec 2026: Sasta had ~1,475 of these and every full sync re-read them). Uses the listings saved by the last run.
  if (Object.keys(SNAP.inventory || {}).length > 50) {   // last run's listings (Step 0 runs before this run's report)
    const gone = pendingSnap0.docs.filter((d) => d.data().status === 'failed' && !SNAP.inventory[`${ACCOUNT_LABEL}_${sidSafe(d.data().sku || '')}`]);
    for (let i = 0; i < gone.length; i += 400) {
      const b = dbMain.batch(); gone.slice(i, i + 400).forEach((d) => b.update(d.ref, { status: 'stale', staleAt: Date.now() })); await b.commit();
    }
    if (gone.length) console.log(`GST/HSN: ${gone.length} old failed request(s) for SKUs no longer listed closed as stale.`);
  }
  const hsnDocs = pendingSnap0.docs.filter((d) => d.data().status === 'pending' || (/No known product type/.test(d.data().error || '') && !d.data().retriedType));
  const pendingSnap = { empty: !hsnDocs.length, size: hsnDocs.length, docs: hsnDocs };
  if (pendingSnap.empty) { console.log('No pending GST/HSN updates.'); return; }
  console.log(`Applying ${pendingSnap.size} pending GST/HSN update(s)...`);

  for (const doc of pendingSnap.docs) {
    const d = doc.data();
    const sku = d.sku;
    const legacy = d.newHsn != null ? String(d.newHsn).trim() : '';
    const taxCode = d.newTaxCode || (/^A_GEN/i.test(legacy) ? legacy : null);
    const hsn = d.newHsnCode ? String(d.newHsnCode).trim() : (/^\d{4,8}$/.test(legacy) ? legacy : null);
    const invId = `${ACCOUNT_LABEL}_${sidSafe(sku)}`;
    try {
      if (!taxCode && !hsn) throw new Error('Nothing to update - no valid GST tax code or HSN code in the request.');
      if (taxCode && !(taxCode in TAX_CODE_RATE)) throw new Error(`Unknown GST tax code "${taxCode}".`);
      if (hsn && !/^\d{4,8}$/.test(hsn)) throw new Error(`HSN "${hsn}" must be 4 to 8 digits.`);
      const productType = await productTypeFor(sellerId, sku);
      if (!productType) throw new Error('No known product type for this SKU yet - wait for the next sync.');

      const patches = [];
      if (taxCode) patches.push({ op: 'replace', path: '/attributes/product_tax_code',
        value: [{ value: taxCode, marketplace_id: MARKETPLACE_ID }] });
      if (hsn) patches.push({ op: 'replace', path: '/attributes/external_product_information',
        value: [{ entity: 'HSN Code', value: hsn, marketplace_id: MARKETPLACE_ID }] });

      assertListingsOk(await spClient.callAPI({
        operation: 'patchListingsItem', endpoint: 'listingsItems',
        path: { sellerId, sku }, query: { marketplaceIds: [MARKETPLACE_ID] },
        body: { productType, patches },
      }));

      const now = Date.now();
      const invPatch = { lastTaxPush: { status: 'applied', at: now, taxCode: taxCode || null, hsnCode: hsn || null } };
      if (taxCode) invPatch.taxCode = taxCode;
      if (hsn) invPatch.hsnCode = hsn;
      await doc.ref.update({ status: 'applied', appliedAt: admin.firestore.FieldValue.serverTimestamp(), appliedTaxCode: taxCode || null, appliedHsnCode: hsn || null });
      await db.collection('spapiInventory').doc(invId).set(invPatch, { merge: true });
      snapPatch('inventory', invId, invPatch);
      pushedTaxSkus.set(sku, invPatch); // keep our values even if Amazon's read-back lags behind
      // not re-read now (speed, 8 Nov 2026): Step 2c's verify re-reads every push once, 30+ min later
      console.log(`GST/HSN updated for SKU ${sku}:${taxCode ? ' tax ' + taxCode : ''}${hsn ? ' HSN ' + hsn : ''}`);
    } catch (e) {
      const error = e.message || String(e);
      await doc.ref.update({ status: 'failed', retriedType: true, error, failedAt: admin.firestore.FieldValue.serverTimestamp() });
      snapPatch('inventory', invId, { lastTaxPush: { status: 'failed', at: Date.now(), error, taxCode: taxCode || null, hsnCode: hsn || null } });
      console.warn(`GST/HSN update FAILED for SKU ${sku}:`, error);
    }
  }
}


// ── ADD ASIN (owner, 21 Oct 2026: "if we add an ASIN in the robot it should list on Amazon, making profit") ──
// The Amazon page writes spapiAddAsin/{account_asin} = { account, asin, qty, cost?, mrp?, gst?, status:'pending' }.
// Every sync (quick or full): check the ASIN, cost and competition, pick a PROFITABLE price, list it as a new offer.
//   price = ₹1 under the Buy Box (incl. shipping) if that still earns ₹15 or 10%, else the lowest price that does;
//           no other seller -> MRP. Never above MRP. No cost known -> waits for a cost (Map it on the page).
// Result statuses: listed | exists | needs_cost | needs_mrp | blocked | loss | failed  (the page shows each, with Retry).
const GST_CODE = { 0: 'A_GEN_EXEMPT', 0.25: 'A_GEN_MINIMUM', 3: 'A_GEN_JEWELLERY', 5: 'A_GEN_SUPERREDUCED', 18: 'A_GEN_STANDARD', 40: 'A_GEN_HIGHPEAK' };
function myUsualShip() {
  const v = Object.values(SNAP.pricing).filter((p) => p && p.account === ACCOUNT_LABEL).map((p) => ((p.offers || []).find((o) => o.isMine) || {}).shipping)
    .filter((x) => x != null && x > 0).sort((a, b) => a - b);
  return v.length ? v[Math.floor(v.length / 2)] : (SELF_SHIP_ACCOUNTS.has(ACCOUNT_LABEL) ? 74 : 80);
}
function priceForProfit(i, cost, ship, want) {
  for (let p = Math.max(1, Math.floor(cost)); p < cost * 4 + 500; p++) if (orderProfit(i, cost, p, ship) >= want) return p;
  return null;
}

// Barcode -> ASIN(s) via the Catalog API (tries EAN, UPC, GTIN). Returns [{ asin, name }].
async function asinsForBarcode(code) {
  const types = code.length === 12 ? ['UPC', 'EAN', 'GTIN'] : code.length === 14 ? ['GTIN', 'EAN'] : ['EAN', 'GTIN', 'UPC'];
  for (const t of types) {
    try {
      const res = await spClient.callAPI({ operation: 'searchCatalogItems', endpoint: 'catalogItems', options: { version: '2022-04-01' },
        query: { marketplaceIds: [MARKETPLACE_ID], identifiers: [code], identifiersType: t, includedData: ['summaries'], pageSize: 10 } });
      const items = res.items || res.payload?.items || [];
      if (items.length) return items.map((x) => ({ asin: x.asin, name: (((x.summaries || [])[0] || {}).itemName) || '' }));
    } catch (e) { console.warn(`Barcode lookup (${t}) failed for ${code}:`, e.message || e); }
    await new Promise((res) => setTimeout(res, 600));
  }
  return [];
}
// Same barcode in the LOTS catalogue -> save the ASIN's LOTS mapping (cost, MRP, GST then come from LOTS).
async function mapByBarcode(asin, code) {
  const c = await loadCostData(), strip = (x) => String(x || '').replace(/\D/g, '').replace(/^0+/, '');
  if (c.map[asin]) return null;   // already mapped - keep the owner's mapping
  const p = Object.values(c.lots).find((x) => x && x.barcode && strip(x.barcode) === strip(code));
  if (!p) return null;
  const rec = { code: String(p.code), name: p.name || '', vendorName: 'LOTS', parts: [{ code: String(p.code), name: p.name || '', qty: 1 }], savedAt: new Date().toISOString(), source: 'barcode' };
  await dbMain.collection('aikm_admin').doc('spapiAsinLotsMap').set({ map: { [asin]: rec } }, { merge: true })
    .catch(() => dbMain.collection('aikm_admin').doc('spapiAsinLotsMap2').set({ map: { [asin]: rec } }, { merge: true }));   // main record full -> overflow
  c.map[asin] = rec;
  console.log(`Add ASIN: barcode ${code} = LOTS ${p.code} (${p.name}) - mapped to ${asin}.`);
  return p;
}
// LOTS catalogue products can carry an ASIN; if exactly that ASIN has no mapping yet, map it to that LOTS product.
async function mapByLotsAsin(asin) {
  const c = await loadCostData(), A = String(asin || '').toUpperCase();
  if (!A || c.map[A]) return null;
  const p = Object.values(c.lots).find((x) => x && x.asin && String(x.asin).trim().toUpperCase() === A && bestSlab(x) != null);
  if (!p) return null;
  const rec = { code: String(p.code), name: p.name || '', vendorName: 'LOTS', parts: [{ code: String(p.code), name: p.name || '', qty: 1 }], savedAt: new Date().toISOString(), source: 'lots-asin' };
  await dbMain.collection('aikm_admin').doc('spapiAsinLotsMap').set({ map: { [A]: rec } }, { merge: true })
    .catch(() => dbMain.collection('aikm_admin').doc('spapiAsinLotsMap2').set({ map: { [A]: rec } }, { merge: true }));
  c.map[A] = rec;
  console.log(`Add ASIN: ${A} = LOTS ${p.code} (${p.name}) from the LOTS catalogue ASIN - mapped.`);
  return p;
}
// ── Approved brands per account (owner 15 Dec 2026: "push only approved products for listing in that account") ──
// main aikm_admin/brandApproval { a: { <acct>: { <key>: { n, at } } } } - set on the Amazon page (console/brand-approval.js).
// An account WITH a list lists only those brands; an empty list = every brand. Same match rule as the page: equal, or one starts with
// the other (4+ letters). 1 main read per run, only when there are Add ASIN / new-listing requests.
let BRAND_CACHE = null;
async function brandList() {
  if (BRAND_CACHE) return BRAND_CACHE;
  try { const d = await dbMain.collection('aikm_admin').doc('brandApproval').get(); const m = ((d.exists && d.data().a) || {})[ACCOUNT_LABEL] || {};
    BRAND_CACHE = Object.keys(m); } catch (e) { console.warn('Approved brands not read (all brands allowed this run):', e.message || e); BRAND_CACHE = []; }
  return BRAND_CACHE;
}
const brandKey = (b) => String(b || '').toLowerCase().replace(/[^a-z0-9]/g, '');
async function brandApproved(brand) {
  return true;   // owner 15 Dec 2026: Approved brands REMOVED from the tool - every brand is listed again (old check kept below, unused)
  const l = await brandList(); if (!l.length) return true;
  const b = brandKey(brand); if (!b) return false;
  return l.some((k) => k === b || (k.length >= 4 && b.startsWith(k)) || (b.length >= 4 && k.startsWith(b)));
}

// In-stock ASINs of our OTHER accounts (main listingIndex skus {a, q}); read once per run, only when Add ASIN requests wait (4 main reads).
let OTHER_ACC_ASINS = null;
async function otherAccountsWith(asin) {
  if (!OTHER_ACC_ASINS) {
    OTHER_ACC_ASINS = {};
    try {
      const accs = ['sastastore', 'praso', 'vishal', 'munda', 'aikm'].filter((a) => a !== ACCOUNT_LABEL);
      const docs = await dbMain.getAll(...accs.map((a) => dbMain.collection('listingIndex').doc(a)), { fieldMask: ['skus'] });
      docs.forEach((d, k) => { Object.values((d.exists && d.data().skus) || {}).forEach((v) => { if (v && v.a && (v.q || 0) > 0) (OTHER_ACC_ASINS[v.a] = OTHER_ACC_ASINS[v.a] || new Set()).add(accs[k]); }); });
    } catch (e) { console.warn('Add ASIN: other-account check skipped:', e.message || e); }
  }
  return [...(OTHER_ACC_ASINS[asin] || [])];
}
// Memory of SKUs the Add ASIN robot created (owner 22 Dec 2026, duplicate listings) - see applyAddAsinRequests. Loaded once per run.
let ADD_MEM = null;
async function addMemLoad() {
  if (ADD_MEM) return ADD_MEM;
  let m = {}; try { m = ((await db.collection('spapiSnapshots').doc(`${ACCOUNT_LABEL}_addMem`).get()).data() || {}).m || {}; } catch (e) {}
  const cut = Date.now() - 5 * 864e5;
  Object.keys(m).forEach((k) => { m[k] = (m[k] || []).filter((x) => Array.isArray(x) && x[1] > cut); if (!m[k].length) delete m[k]; });
  return (ADD_MEM = m);
}
async function applyAddAsinRequests(sellerId) {
  // owner 15 Dec 2026: Approved brands removed - requests the robot stopped as "brand_not_approved" go back to waiting.
  // Runs only until 18 Dec 2026 (1-2 reads per run, then never again).
  if (Date.now() < Date.UTC(2026, 11, 18)) for (const col of ['spapiAddAsin', 'spapiNewListingRequests']) {
    try { const bn = await db.collection(col).where('account', '==', ACCOUNT_LABEL).where('status', '==', 'brand_not_approved').limit(100).get();
      for (const d of bn.docs) await d.ref.set({ status: 'pending', error: null }, { merge: true });
      if (bn.size) console.log(`Approved brands removed: ${bn.size} ${col} request(s) put back to waiting.`);
    } catch (e) { console.warn('Brand requeue skipped:', e.message || e); }
  }
  // owner 21 Dec 2026: one-ASIN-one-account block switched off - requests stopped as "other_account" go back to waiting (until 28 Dec 2026).
  if (Date.now() < Date.UTC(2026, 11, 28) && process.env.ONE_ASIN_BLOCK !== 'on') {
    try { const oa = await db.collection('spapiAddAsin').where('account', '==', ACCOUNT_LABEL).where('status', '==', 'other_account').limit(100).get();
      for (const d of oa.docs) await d.ref.set({ status: 'pending', error: null, otherAccount: null }, { merge: true });
      if (oa.size) console.log(`One-ASIN block off: ${oa.size} request(s) put back to waiting.`);
    } catch (e) { console.warn('Other-account requeue skipped:', e.message || e); }
  }
  const snap = await db.collection('spapiAddAsin').where('account', '==', ACCOUNT_LABEL).where('status', '==', 'pending').limit(15).get();
  // Owner, 24 Oct 2026: a "Needs cost" row whose ASIN has been mapped since is retried automatically (no Retry click needed)
  let mappedNow = [];
  try {
    const nc = await db.collection('spapiAddAsin').where('account', '==', ACCOUNT_LABEL).where('status', '==', 'needs_cost').limit(60).get();
    if (!nc.empty) { const c = await loadCostData(); mappedNow = nc.docs.filter((d) => { const a = String(d.data().asin || '').toUpperCase(); return a && (c.map[a] || Number(d.data().cost) > 0 || Object.values(c.lots).some((x) => x && x.asin && String(x.asin).trim().toUpperCase() === a)); }).slice(0, 15); }
  } catch (e) { console.warn('Add ASIN: needs-cost check skipped:', e.message || e); }
  if (snap.empty && !mappedNow.length) { console.log('Add ASIN: nothing pending.'); return; }
  /* owner 22 Dec 2026 "if relisting deletes the old listing, how do duplicates come?": Amazon's listings report lags hours, so a SKU this robot
     created 20 min ago was NOT in SNAP.inventory - a 2nd request for the same ASIN deleted only the older SKU and left two live listings
     (20 Dec: 44 Sasta ASINs, 3 Praso, 2 Munda). Memory of the SKUs we created (5 days) in spapiSnapshots/<acct>_addMem {m:{asin:[[sku,t]]}};
     they count as "old" listings to replace. +1 read per run only when requests wait, 1 write when something was listed. */
  const memRef = db.collection('spapiSnapshots').doc(`${ACCOUNT_LABEL}_addMem`);
  const addMem = await addMemLoad(); let memDirty = false;
  console.log(`Add ASIN: ${snap.size} request(s)${mappedNow.length ? ` + ${mappedNow.length} mapped since "Needs cost" (retried)` : ''}.`);
  for (const d of snap.docs.concat(mappedNow)) {
    const r = d.data();
    let asin = String(r.asin || '').trim().toUpperCase();
    const done = (patch) => d.ref.set({ ...patch, doneAt: Date.now() }, { merge: true });
    try {
      // Barcode printed on the product (EAN/UPC/GTIN) -> find the ASIN, and the LOTS item with the same barcode
      const barcode = String(r.barcode || (/^\d{8}$|^\d{12,14}$/.test(asin) ? asin : '')).replace(/\D/g, '');
      let lotsHit = null;
      if (barcode) {
        const found = await asinsForBarcode(barcode);
        if (!found.length) { await done({ status: 'failed', barcode, error: `No Amazon product found for barcode ${barcode}. Check the number, or add it by ASIN.` }); continue; }
        const own = found.find((a) => Object.values(SNAP.inventory).some((x) => x && x.account === ACCOUNT_LABEL && x.asin === a.asin));
        asin = (own || found[0]).asin;
        await d.ref.set({ asin, barcode, alsoAsins: found.slice(0, 5).map((x) => x.asin) }, { merge: true });
        lotsHit = await mapByBarcode(asin, barcode);
      }
      if (!/^[A-Z0-9]{10}$/.test(asin)) { await done({ status: 'failed', error: 'Not a valid ASIN (10 letters/digits) or barcode (8, 12, 13 or 14 digits).' }); continue; }
      // ONE ASIN = ONE ACCOUNT (owner 19 Dec 2026): never list an ASIN that is in stock on another of our accounts.
      // 'safe-restore' (owner 19 Dec 2026 "safe"): a listing that SOLD, deleted by the duplicate cleanup, is put back on its own account.
      // owner 21 Dec 2026 "allow listing, later we will delete": the block is OFF (ONE_ASIN_BLOCK=on brings it back).
      if (process.env.ONE_ASIN_BLOCK === 'on' && r.source !== 'safe-restore') { const on = await otherAccountsWith(asin);
        if (on.length) { await done({ status: 'other_account', otherAccount: on.join(', '), error: `Already in stock on our ${on.join(' + ')} account - one ASIN is listed on one account only (stops our accounts chasing each other's price). Delete it there first if this account should sell it.` }); continue; } }
      // Already listed (self-ship)? Owner's rule: RELIST - create a fresh listing under a new SKU, then delete the old one(s).
      // FBA listings are never touched (Amazon holds that stock).
      const mine = Object.values(SNAP.inventory).filter((x) => x && x.account === ACCOUNT_LABEL && x.asin === asin && x.sku);
      const oldOnes = mine.filter((x) => (x.fulfillmentChannel || 'DEFAULT') === 'DEFAULT');
      (addMem[asin] || []).forEach(([s0]) => { if (!mine.some((x) => x.sku === s0)) oldOnes.push({ sku: s0, asin, fromMem: true }); });
      const fbaOnes = mine.filter((x) => (x.fulfillmentChannel || 'DEFAULT') !== 'DEFAULT');
      // 1) catalogue: name, product type, MRP hint
      const cat = await spClient.callAPI({ operation: 'getCatalogItem', endpoint: 'catalogItems', path: { asin }, options: { version: '2022-04-01' },
        query: { marketplaceIds: [MARKETPLACE_ID], includedData: ['summaries', 'productTypes', 'attributes', 'images'] } });
      const sm = (cat.summaries || [])[0] || {}, ca = cat.attributes || {};
      const productType = ((cat.productTypes || [])[0] || {}).productType;
      const name = sm.itemName || r.name || asin;
      const imgSet = (cat.images || [])[0], img = imgSet && (imgSet.images || []).find((x) => x.variant === 'MAIN');
      if (!productType) { await done({ status: 'failed', name, error: 'Amazon has no product type for this ASIN - it may not be sellable in India.' }); continue; }
      // our own approved-brand list for this account (relists of a product already listed here are not stopped)
      const brand = String(sm.brand || ((ca.brand || [])[0] || {}).value || '').trim();
      if (!oldOnes.length && !fbaOnes.length && !['relist-gone', 'dash-relist'].includes(r.source) && !(await brandApproved(brand))) {
        await done({ status: 'brand_not_approved', name, brand: brand || null, img: img ? img.link : null, error: `Brand "${brand || 'unknown'}" is not in this account's approved brands. Approve it in Approved brands (Amazon page) and press Retry.` }); continue; }
      // 2) can we sell it?
      let restricted = null;
      try {
        const rr = await spClient.callAPI({ operation: 'getListingsRestrictions', endpoint: 'listingsRestrictions', query: { asin, sellerId, marketplaceIds: [MARKETPLACE_ID], conditionType: 'new_new' } });
        restricted = (rr.restrictions || []).flatMap((x) => (x.reasons || []).map((y) => y.message || y.reasonCode)).filter(Boolean).join(' | ') || null;
      } catch (e) { console.warn(`Add ASIN restriction check failed for ${asin}:`, e.message || e); }
      if (restricted) { await done({ status: 'blocked', name, img: img ? img.link : null, error: restricted.slice(0, 300) }); continue; }
      // Owner 23 Nov 2026 ("listing has been created in loss"): the sale price must be typed by hand - no auto price for Add ASIN.
      // Robot-made requests (relist-gone, new-listing) carry their own wantPrice.
      if (!(Number(r.wantPrice) > 0)) { await done({ status: 'needs_price', name, img: img ? img.link : null, error: 'Type your sale price (Add ASIN -> Set price), then it is listed at the next sync. The robot no longer picks a price itself.' }); continue; }
      // 3) cost (typed on the page, or the ASIN's LOTS / vendor mapping) and MRP
      let sku = 'N-' + asin; for (let n = 2; SNAP.inventory[`${ACCOUNT_LABEL}_${sidSafe(sku)}`]; n++) sku = `N-${asin}-${n}`;
      // Relist: a time-based SKU, so it can never clash with an old SKU the listings report still shows.
      if (oldOnes.length) sku = `N-${asin}-R${Date.now().toString(36).toUpperCase()}`;
      const i = { sku, asin, name, account: ACCOUNT_LABEL, amazonProductType: productType, weightKg: 0.5, price: 0, taxCode: null };
      let kc = Number(r.cost) > 0 ? { cost: Number(r.cost), src: 'typed' } : await knownCost(i);
      for (const o of oldOnes) { if (kc) break; kc = await knownCost({ ...i, sku: o.sku }); if (kc) kc.src += ' (old SKU)'; }
      if (kc && lotsHit && !(Number(r.cost) > 0)) kc.src = 'LOTS barcode match';
      if (!kc) {   // 25 Oct 2026: a LOTS product that lists this ASIN in the catalogue maps itself (no Map click needed)
        const auto = await mapByLotsAsin(asin);
        if (auto) { const k2 = await knownCost(i); if (k2) { kc = k2; kc.src = 'LOTS (catalogue ASIN)'; } }
      }
      if (!kc) { await done({ status: 'needs_cost', name, img: img ? img.link : null, error: 'No cost known. Click Map (or type the cost) and press Retry.' }); continue; }
      const mrpCat = Number(((((ca.maximum_retail_price || [])[0] || {}).value) ?? (((ca.list_price || [])[0] || {}).value)) || 0) || null;
      const oldMrp = (oldOnes.find((o) => Number(o.mrp) > 0) || {}).mrp;
      const mrp = Number(r.mrp) > 0 ? Number(r.mrp) : (await knownMrp(i)) || mrpCat || (Number(oldMrp) > 0 ? Number(oldMrp) : null);
      if (!mrp) { await done({ status: 'needs_mrp', name, img: img ? img.link : null, error: 'No MRP found. Type the MRP and press Retry.' }); continue; }
      let gst = Number.isFinite(Number(r.gst)) && r.gst !== '' && r.gst != null ? Number(r.gst) : null;
      if (gst == null) { const c = await loadCostData(), m = c.map[asin]; const p = m && m.code && c.lots[String(m.code)]; const g = p ? Number(p.gst) : (m && m.vendor ? Number(m.vendor.gst) : NaN); if (Number.isFinite(g)) gst = g; }
      i.taxCode = gst != null && GST_CODE[gst] ? GST_CODE[gst] : null; i.mrp = mrp;
      // 4) competition -> profitable price
      let offers = [];
      try {
        const res = await spClient.callAPI({ operation: 'getItemOffers', endpoint: 'productPricing', path: { Asin: asin }, query: { MarketplaceId: MARKETPLACE_ID, ItemCondition: 'New' } });
        offers = (res.Offers || res.payload?.Offers || []).map((o) => ({ sellerId: o.SellerId, price: parseFloat(o.ListingPrice?.Amount) || 0, shipping: parseFloat(o.Shipping?.Amount) || 0, bb: !!o.IsBuyBoxWinner }))
          .filter((o) => o.price > 0 && !OUR_SELLER_IDS.has(o.sellerId));
      } catch (e) { console.warn(`Add ASIN offers failed for ${asin}:`, e.message || e); }
      const L = (o) => o.price + o.shipping, ship = myUsualShip();
      const ref = offers.find((o) => o.bb) || offers.slice().sort((a, b) => L(a) - L(b))[0];
      const p15 = floorPrice(i, kc.cost, ship);
      if (p15 == null || p15 > mrp) { await done({ status: 'loss', name, img: img ? img.link : null, cost: kc.cost, mrp, error: `Earning ${RULE_TXT}/order needs ₹${p15 || '?'}, above MRP ₹${mrp} (cost ₹${kc.cost}). Not listed.` }); continue; }
      let price, basis;
      if (!ref) { price = Math.floor(mrp); basis = 'No other seller - listed at MRP'; }
      else {
        const win = Math.floor(L(ref) - 1 - ship);
        if (priceOk(i, kc.cost, win, ship)) { price = win; basis = `${ref.bb ? 'Buy Box' : 'Lowest seller'} ₹${Math.round(L(ref))} incl. shipping − ₹1`; }
        else { price = p15; basis = `${ref.bb ? 'Buy Box' : 'Lowest seller'} ₹${Math.round(L(ref))} is too cheap to match without loss - listed at the lowest price that earns ${RULE_TXT}/order`; }
      }
      price = Math.min(price, Math.floor(mrp));
      // Owner's own price from the page (name search "Your price"): used as is (capped at MRP), but never below the rule (Rs 15 or 10%).
      const want = Number(r.wantPrice);
      if (want > 0) {
        const wp = Math.min(Math.floor(want), Math.floor(mrp)), wpProfit = Math.round(orderProfit(i, kc.cost, wp, ship));
        if (!priceOk(i, kc.cost, wp, ship)) { await done({ status: 'loss', name, img: img ? img.link : null, cost: kc.cost, mrp, error: `Your price ₹${wp} earns only ₹${wpProfit}/order (minimum ${RULE_TXT}, needs ₹${p15}+). Change the price or clear it for auto price, then Retry.` }); continue; }
        basis = `Your price ₹${wp}${wp < want ? ` (capped at MRP)` : ''} · robot's auto price would be ₹${price}`; price = wp;
      }
      const profit = Math.round(orderProfit(i, kc.cost, price, ship));
      // 5) list it (dry run first)
      let qty = Math.max(1, Math.min(999, parseInt(r.qty) || 10));
      if (r.source === 'move') qty = Math.max(0, Math.min(999, parseInt(r.qty) || 0));   // moved listing keeps its own stock (0 stays 0)
      // Owner, 24 Oct 2026: a NEW listing whose LOTS-GN stock is under 12 goes live with stock 0 (OMS Guru can add stock later)
      const lm = (await loadCostData()).map[asin], lcode = lm && (!lm.vendorName || String(lm.vendorName).toUpperCase() === 'LOTS') && (lm.code || (Array.isArray(lm.parts) && lm.parts[0] && lm.parts[0].code));
      const lp = lcode ? (await loadCostData()).lots[String(lcode)] : null, lotsGn = lp ? parseFloat(lp.qty) : NaN;
      let stockNote = '';
      if (!isNaN(lotsGn) && lotsGn < NEW_LISTING_MIN_LOTS) { qty = 0; stockNote = `LOTS-GN stock ${lotsGn} is under ${NEW_LISTING_MIN_LOTS} - listed with stock 0`; }
      const attributes = {
        condition_type: [{ value: 'new_new', marketplace_id: MARKETPLACE_ID }],
        merchant_suggested_asin: [{ value: asin, marketplace_id: MARKETPLACE_ID }],
        purchasable_offer: [{ marketplace_id: MARKETPLACE_ID, currency: 'INR', audience: 'ALL', our_price: [{ schedule: [{ value_with_tax: price }] }], maximum_retail_price: [{ schedule: [{ value_with_tax: mrp }] }] }],
        fulfillment_availability: [{ fulfillment_channel_code: 'DEFAULT', quantity: qty }],
        skip_offer: [{ value: false, marketplace_id: MARKETPLACE_ID }],
      };
      if (i.taxCode) attributes.product_tax_code = [{ value: i.taxCode, marketplace_id: MARKETPLACE_ID }];
      const maxQ = Math.floor(Number(r.maxQty) || 0);   // owner 1 Dec 2026: max units one buyer can order (typed in Add ASIN)
      if (maxQ >= 1) attributes.max_order_quantity = [{ value: Math.min(999, maxQ), marketplace_id: MARKETPLACE_ID }];
      const put = (mode) => spClient.callAPI({ operation: 'putListingsItem', endpoint: 'listingsItems', options: { version: '2021-08-01' }, path: { sellerId, sku },
        query: Object.assign({ marketplaceIds: [MARKETPLACE_ID] }, mode ? { mode } : {}), body: { productType, requirements: 'LISTING_OFFER_ONLY', attributes } });
      let pre = await put('VALIDATION_PREVIEW');
      const missing = (pre.issues || []).filter((x) => (x.severity || '').toUpperCase() === 'ERROR').flatMap((x) => x.attributeNames || []).filter((k) => ca[k] && !attributes[k]);
      if (missing.length) { missing.forEach((k) => { attributes[k] = ca[k]; }); pre = await put('VALIDATION_PREVIEW'); }
      assertListingsOk(pre);
      assertListingsOk(await put(null));
      const costToKeep = Number(r.cost) > 0 ? Number(r.cost) : (/old SKU|manual/.test(kc.src) ? kc.cost : null);
      if (costToKeep) await dbMain.collection('aikm_admin').doc('spapiManualCosts').set({ costs: { [sku]: costToKeep } }, { merge: true }).catch(() => {});
      console.log(`Relist [${oldOnes.length ? 'replace' : 'new ASIN'}] ${sku} (ASIN ${asin}) at Rs ${price}, MRP ${mrp}, qty ${qty}, profit Rs ${profit}/order: ACCEPTED`);
      // New listing is accepted - now delete the old SKU(s). A failed delete never undoes the new listing.
      const replaced = [], notDeleted = [];
      for (const o of oldOnes) {
        try {
          await spClient.callAPI({ operation: 'deleteListingsItem', endpoint: 'listingsItems', path: { sellerId, sku: o.sku }, query: { marketplaceIds: [MARKETPLACE_ID] } });
        } catch (e) {
          if (!/not found/i.test(e.message || '')) { notDeleted.push(o.sku); console.warn(`Relist: old SKU ${o.sku} NOT deleted:`, e.message || e); continue; }
        }
        replaced.push(o.sku);
        console.log(`Relist: old SKU ${o.sku} deleted (replaced by ${sku}).`);
        await db.collection('spapiDeletedListings').doc(`${ACCOUNT_LABEL}_${sidSafe(o.sku)}_${Date.now()}`).set({ account: ACCOUNT_LABEL, sku: o.sku, name: o.name || name, asin,
          price: o.price || null, quantity: o.quantity || null, reason: 'relist (Add ASIN)', newSku: sku, deletedAt: admin.firestore.FieldValue.serverTimestamp() }).catch(() => {});
        await new Promise((res) => setTimeout(res, 800));
      }
      if (replaced.length) basis = `Relisted - old ${replaced.join(', ')} deleted · ${basis}`;
      if (notDeleted.length) basis = `⚠ Old ${notDeleted.join(', ')} could NOT be deleted - delete it in Seller Central · ${basis}`;
      if (fbaOnes.length) basis += ` · FBA listing ${fbaOnes.map((x) => x.sku).join(', ')} left as is`;
      if (stockNote) { basis = `${stockNote} · ${basis}`; console.log(`Add ASIN ${sku}: ${stockNote}.`); }
      addMem[asin] = (addMem[asin] || []).filter((x) => !replaced.includes(x[0]) && x[0] !== sku).concat([[sku, Date.now()]]); memDirty = true;
      // AUTO-MAP (owner 26 Dec 2026, "auto map wherever it happens - relisting, new listing creation"): a product listed from the LOTS
      // name search carries lotsCode (+ lotsPk pack size); an ASIN with no saved mapping gets it now (never overwrites one). 1 write.
      try {
        const cm = await loadCostData(), A = String(asin).toUpperCase(), lc = r.lotsCode && String(r.lotsCode), pk = Math.max(1, parseInt(r.lotsPk) || 1);
        if (AUTO_MAP_MORE && lc && cm.lots[lc] && !cm.map[A] && !cm.map[asin]) {
          const lp = cm.lots[lc], rec = { code: lc, name: lp.name || '', vendorName: 'LOTS', parts: [{ code: lc, name: lp.name || '', qty: pk }], savedAt: new Date().toISOString(), source: 'auto-addasin' };
          if (pk > 1) rec.qty = pk;
          const A0 = dbMain.collection('aikm_admin');
          await A0.doc('spapiAsinLotsMap').set({ map: { [A]: rec }, savedAt: rec.savedAt }, { merge: true }).catch(() => A0.doc('spapiAsinLotsMap2').set({ map: { [A]: rec }, savedAt: rec.savedAt }, { merge: true }));
          cm.map[A] = rec; console.log(`Add ASIN ${sku}: auto-mapped ${A} to LOTS ${lc}${pk > 1 ? ' x' + pk : ''}.`);
        }
      } catch (e) { console.warn('Add ASIN auto-map skipped:', e.message || e); }
      /* MOVE TO ANOTHER ACCOUNT (owner 1 Jan 2027, "move any ASIN from one account to another, listing deleted from the previous one"): the new
         listing is live here, so NOW the old one is queued for deletion on its own account (its robot deletes it at its next sync). A move that
         fails (loss / blocked / needs cost) never reaches this line - the old listing stays. 1 write. */
      let moveDel = null;
      if (r.source === 'move' && r.moveFrom && r.moveFrom.a && r.moveFrom.sku && r.moveFrom.a !== ACCOUNT_LABEL) {
        try {
          const fa = String(r.moveFrom.a), fs = String(r.moveFrom.sku);
          await dbMain.collection('spapiListingDeletions').doc(`${fa}_${sidSafe(fs)}`).set({ account: fa, sku: fs, asin, name, status: 'pending', source: 'move',
            movedTo: ACCOUNT_LABEL, newSku: sku, requestedAt: admin.firestore.FieldValue.serverTimestamp() });
          moveDel = 'queued'; basis = `Moved from ${fa} - old listing ${fs} is deleted there at its next sync · ${basis}`;
          console.log(`Move: ${asin} listed here as ${sku}; old ${fa} listing ${fs} queued for deletion.`);
        } catch (e) { moveDel = 'failed'; basis = `⚠ Moved, but the old ${r.moveFrom.a} listing could NOT be queued for deletion - delete it by hand · ${basis}`; console.warn('Move: old listing delete not queued:', e.message || e); }
      }
      await done({ status: 'listed', sku, name, img: img ? img.link : null, price, mrp, qty, cost: kc.cost, costSrc: kc.src, profit, basis, ship, replaced, notDeleted, moveDel });
      const at = Date.now();
      await dbMain.collection('spapiRelistLog').doc(`${ACCOUNT_LABEL}_${sidSafe(asin)}_${at}`).set({ account: ACCOUNT_LABEL, asin, name, oldSku: replaced[0] || sku, newSku: sku, price, mrp, qty, at,
        status: replaced.length ? 'relisted' : 'new_listing', profit, basis: `${basis} · profit ₹${profit}/order · live in ~2 h · link ${sku} in OMS Guru` }).catch(() => {});
    } catch (e) {
      const error = (e.message || String(e)).slice(0, 400);
      console.warn(`Add ASIN FAILED for ${asin}:`, error);
      await done({ status: 'failed', error });
    }
    await new Promise((res) => setTimeout(res, 1200));
  }
  if (memDirty) await memRef.set({ m: addMem, at: Date.now() }).catch((e) => console.warn('addMem save failed:', e.message || e));
}

// ── New product on Amazon (owner 13 Nov 2026: "create new listing in Seller Central if not available on Amazon") ──
// Page form (console/new-listing.js) writes spapiNewListingRequests/<acct>_<id> { v:2, account, title, brand, barcode, mrp, price, cost,
// lotsCode, gst, hsn, qty, image, bullets[], description, productType?, extra{attr:value}, create:bool, status:'pending' }.
// Robot: barcode already on Amazon -> handed to Add ASIN (offer on the existing ASIN). Otherwise: product type (Amazon's
// recommendation for the title), full LISTING attributes, VALIDATION_PREVIEW first. Errors -> 'needs_info' with Amazon's list
// (the page asks for those fields). OK + create -> sent; later runs read the new ASIN, map it to the LOTS item -> 'live'.
// Firebase: 1 query per run (only this account's open requests) + 1-2 writes per request handled.
const NL_TEXT = (v) => [{ value: String(v), language_tag: 'en_IN', marketplace_id: MARKETPLACE_ID }];
const NL_VAL = (v) => [{ value: v, marketplace_id: MARKETPLACE_ID }];
async function nlProductType(title) {
  const words = String(title || '').replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 2).slice(0, 6);
  for (const query of [{ itemName: String(title).slice(0, 200), locale: 'en_IN' }, { keywords: words }]) {
    try {
      const r = await spClient.callAPI({ operation: 'searchDefinitionsProductTypes', endpoint: 'productTypeDefinitions', query: Object.assign({ marketplaceIds: [MARKETPLACE_ID] }, query) });
      const pt = ((r.productTypes || [])[0] || {}).name; if (pt) return pt;
    } catch (e) { console.warn('New listing: product type search failed:', e.message || e); }
  }
  return null;
}
async function applyPendingNewListings(sellerId) {
  const snap = await db.collection('spapiNewListingRequests').where('account', '==', ACCOUNT_LABEL).where('status', 'in', ['pending', 'submitted']).limit(20).get();
  if (snap.empty) { console.log('No pending new-listing requests.'); return; }
  console.log(`New listing: ${snap.size} open request(s).`);
  for (const d of snap.docs) {
    const r = d.data(), done = (patch) => d.ref.set({ ...patch, doneAt: Date.now() }, { merge: true });
    try {
      // A) sent earlier: has Amazon made the product (ASIN) yet?
      if (r.status === 'submitted') {
        if (Date.now() - (r.submittedAt || 0) < 10 * 60e3) continue;
        const li = await spClient.callAPI({ operation: 'getListingsItem', endpoint: 'listingsItems', path: { sellerId, sku: r.sku },
          query: { marketplaceIds: [MARKETPLACE_ID], includedData: ['summaries', 'issues'] } }).catch((e) => ({ err: e.message || String(e) }));
        const asin = ((li.summaries || [])[0] || {}).asin || null;
        const errs = (li.issues || []).filter((x) => (x.severity || '').toUpperCase() === 'ERROR');
        if (asin) {
          if (r.lotsCode) {
            const rec = { code: String(r.lotsCode), name: r.title || '', vendorName: 'LOTS', parts: [{ code: String(r.lotsCode), name: r.title || '', qty: 1 }], savedAt: new Date().toISOString(), source: 'new-listing' };
            await dbMain.collection('aikm_admin').doc('spapiAsinLotsMap').set({ map: { [asin]: rec } }, { merge: true }).catch(() => {});
          }
          await done({ status: 'live', asin, error: null, issues: errs.map((x) => ({ attr: (x.attributeNames || []).join(', '), msg: x.message })).slice(0, 20) });
          console.log(`New listing ${r.sku}: Amazon created ASIN ${asin}${r.lotsCode ? ` (mapped to LOTS ${r.lotsCode})` : ''}.`);
        } else if (errs.length) {
          await done({ status: 'needs_info', issues: errs.map((x) => ({ attr: (x.attributeNames || []).join(', '), msg: x.message })).slice(0, 25), error: 'Amazon rejected the product - fill what it asks and send again.' });
        } else if (Date.now() - (r.submittedAt || 0) > 3 * 864e5) {
          await done({ status: 'failed', error: 'Amazon has not created the product in 3 days. Check Seller Central → Inventory → Fix incomplete listings.' });
        }
        continue;
      }
      if (r.v !== 2) {   // old-style request (kept for old records)
        await done({ status: 'failed', error: 'Old request format - please create it again from the New listing button.' }); continue;
      }
      const title = String(r.title || '').trim(), brand = String(r.brand || '').trim();
      const mrp = Number(r.mrp) || 0, price = Number(r.price) || 0, qty0 = Math.max(0, Math.min(999, parseInt(r.qty, 10) || 0));
      if (!title || !brand || !mrp || !price) { await done({ status: 'needs_info', error: 'Name, brand, MRP and selling price are needed.', issues: [] }); continue; }
      if (!(await brandApproved(brand))) { await done({ status: 'brand_not_approved', error: `Brand "${brand}" is not in this account's approved brands. Approve it in Approved brands (Amazon page), then send again.`, issues: [] }); continue; }
      if (price > mrp) { await done({ status: 'needs_info', error: `Selling price ₹${price} is above MRP ₹${mrp}.`, issues: [] }); continue; }
      const barcode = String(r.barcode || '').replace(/\D/g, '');
      // 1) already on Amazon? -> just add our offer to that ASIN (Add ASIN robot), no new product
      if (barcode) {
        const found = await asinsForBarcode(barcode).catch(() => []);
        if (found.length) {
          const asin = found[0].asin;
          if (!r.create) { await done({ status: 'exists', asin, handedOff: false, error: null, issues: [], note: `Already on Amazon as ${asin} - no new product needed. Press "List my offer on it" to sell it (Add ASIN robot).` }); continue; }
          await db.collection('spapiAddAsin').doc(`${ACCOUNT_LABEL}_${sidSafe(asin)}`).set({ account: ACCOUNT_LABEL, asin, barcode, name: title, qty: qty0 || 10,
            mrp, wantPrice: price, cost: Number(r.cost) > 0 ? Number(r.cost) : null, gst: r.gst != null && r.gst !== '' ? Number(r.gst) : null,
            status: 'pending', source: 'new-listing', requestedAt: Date.now() }, { merge: true });
          await done({ status: 'exists', asin, handedOff: true, error: null, issues: [], note: `Already on Amazon as ${asin} - sent to Add ASIN to list your offer on it (no new product needed). Check the Add ASIN window for the result.` });
          console.log(`New listing: barcode ${barcode} already on Amazon (${asin}) - sent to Add ASIN.`);
          continue;
        }
      }
      // 2) profit rule (same as Add ASIN)
      let cost = Number(r.cost) > 0 ? Number(r.cost) : null;
      if (!cost && r.lotsCode) { const c = await loadCostData(); cost = bestSlab(c.lots[String(r.lotsCode)]); }
      const productType = r.productType || await nlProductType(title);
      if (!productType) { await done({ status: 'needs_info', error: 'Amazon could not suggest a category for this name. Type the product type (e.g. GROCERY, SKIN_CLEANING_AGENT).', issues: [] }); continue; }
      const gst = r.gst != null && r.gst !== '' && Number.isFinite(Number(r.gst)) ? Number(r.gst) : null;
      const taxCode = gst != null && GST_CODE[gst] ? GST_CODE[gst] : null;
      let sku = r.sku || `NL-${String(r.lotsCode || barcode || Date.now().toString(36)).toUpperCase().replace(/[^A-Z0-9-]/g, '')}`;
      for (let n = 2; SNAP.inventory[`${ACCOUNT_LABEL}_${sidSafe(sku)}`]; n++) sku = `${r.sku || sku.replace(/-\d+$/, '')}-${n}`;
      const ship = myUsualShip(), i = { sku, asin: null, name: title, account: ACCOUNT_LABEL, amazonProductType: productType, weightKg: Number(r.weightKg) || 0.5, price, taxCode, mrp };
      let profit = null;
      if (cost) {
        profit = Math.round(orderProfit(i, cost, price, ship));
        if (!priceOk(i, cost, price, ship)) { const fl = floorPrice(i, cost, ship); await done({ status: 'needs_info', productType, sku, cost, profit, error: `Price ₹${price} earns ₹${profit}/order - minimum ${RULE_TXT}${fl ? `, needs ₹${fl}+` : ''} (cost ₹${cost}). Change the price.`, issues: [] }); continue; }
      }
      let qty = qty0;
      if (r.lotsCode) { const c = await loadCostData(), lp = c.lots[String(r.lotsCode)], lq = lp ? parseFloat(lp.qty) : NaN; if (!isNaN(lq) && lq < NEW_LISTING_MIN_LOTS) qty = 0; }
      // 3) full product details
      const bullets = (Array.isArray(r.bullets) ? r.bullets : String(r.bullets || '').split('\n')).map((x) => String(x).trim()).filter(Boolean).slice(0, 5);
      const attributes = {
        item_name: NL_TEXT(title), brand: NL_TEXT(brand), manufacturer: NL_TEXT(r.manufacturer || brand),
        bullet_point: (bullets.length ? bullets : [title]).map((x) => ({ value: x, language_tag: 'en_IN', marketplace_id: MARKETPLACE_ID })),
        product_description: NL_TEXT(r.description || title),
        country_of_origin: NL_VAL('IN'), item_package_quantity: NL_VAL(1),
        condition_type: NL_VAL('new_new'),
        purchasable_offer: [{ marketplace_id: MARKETPLACE_ID, currency: 'INR', audience: 'ALL', our_price: [{ schedule: [{ value_with_tax: price }] }], maximum_retail_price: [{ schedule: [{ value_with_tax: mrp }] }] }],
        list_price: [{ marketplace_id: MARKETPLACE_ID, currency: 'INR', value_with_tax: mrp }],
        fulfillment_availability: [{ fulfillment_channel_code: 'DEFAULT', quantity: qty }],
      };
      if (barcode) attributes.externally_assigned_product_identifier = [{ type: barcode.length === 12 ? 'upc' : 'ean', value: barcode, marketplace_id: MARKETPLACE_ID }];
      else attributes.supplier_declared_has_product_identifier_exemption = NL_VAL(true);
      if (r.image) attributes.main_product_image_locator = [{ media_location: String(r.image), marketplace_id: MARKETPLACE_ID }];
      if (taxCode) attributes.product_tax_code = NL_VAL(taxCode);
      if (r.hsn) attributes.hsn_code = NL_VAL(String(r.hsn).replace(/\D/g, ''));
      // details Amazon asks for on most product types - filled automatically (owner types only what the robot cannot know)
      const grams = Math.round((Number(r.weightKg) || 0.25) * 1000);
      Object.assign(attributes, {
        number_of_items: NL_VAL(1), unit_count: [{ value: 1, type: { value: 'count', language_tag: 'en_IN' }, marketplace_id: MARKETPLACE_ID }],
        part_number: NL_VAL(sku), model_number: NL_VAL(sku), model_name: NL_TEXT(title.slice(0, 60)),
        supplier_declared_dg_hz_regulation: NL_VAL('not_applicable'),
        item_type_name: NL_TEXT(productType.toLowerCase().replace(/_/g, ' ')),
        item_weight: [{ value: grams, unit: 'grams', marketplace_id: MARKETPLACE_ID }],
        item_package_weight: [{ value: grams, unit: 'grams', marketplace_id: MARKETPLACE_ID }],
      });
      if (r.hsn) attributes.external_product_information = [{ entity: 'HSN Code', value: String(r.hsn).replace(/\D/g, ''), marketplace_id: MARKETPLACE_ID }];
      // saved answers of this account (manufacturer / packer address, …) + this request's answers
      let defs = {}; try { const dd = await db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_nlDefaults`).get(); defs = (dd.exists && dd.data().extra) || {}; } catch (e) {}
      const extra = { ...defs, ...(r.extra || {}) };
      const dims = (v) => { const n = String(v).match(/[\d.]+/g) || []; return n.length >= 3 ? n.slice(0, 3).map(Number) : null; };
      Object.entries(extra).forEach(([k, v]) => {
        if (!k || v === '' || v == null) return;
        const t = String(v).trim();
        if (/^[\[{]/.test(t)) { try { const j = JSON.parse(t); attributes[k] = Array.isArray(j) ? j : [{ ...j, marketplace_id: MARKETPLACE_ID }]; return; } catch (e) {} }
        if (/length_width|dimensions/.test(k) && dims(t)) { const [l, w, h] = dims(t); attributes[k] = [{ length: { value: l, unit: 'centimeters' }, width: { value: w, unit: 'centimeters' }, [/thickness/.test(k) ? 'thickness' : 'height']: { value: h, unit: 'centimeters' }, marketplace_id: MARKETPLACE_ID }]; return; }
        if (/weight/.test(k) && /^[\d.]+$/.test(t)) { attributes[k] = [{ value: Number(t), unit: 'grams', marketplace_id: MARKETPLACE_ID }]; return; }
        attributes[k] = NL_TEXT(t);
      });
      if (r.extra && Object.keys(r.extra).length) {   // remember contact / address answers for this account's next products
        const keep = {}; Object.entries(r.extra).forEach(([k, v]) => { if (/contact|address|manufacturer|packer|importer/.test(k) && v) keep[k] = v; });
        if (Object.keys(keep).length) await db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_nlDefaults`).set({ extra: keep, at: Date.now() }, { merge: true }).catch(() => {});
      }
      const put = (mode) => spClient.callAPI({ operation: 'putListingsItem', endpoint: 'listingsItems', options: { version: '2021-08-01' }, path: { sellerId, sku },
        query: Object.assign({ marketplaceIds: [MARKETPLACE_ID], issueLocale: 'en_US' }, mode ? { mode } : {}), body: { productType, requirements: 'LISTING', attributes } });
      // drop attributes this product type does not know, then check again
      let pre = await put('VALIDATION_PREVIEW');
      const unknown = (pre.issues || []).filter((x) => /not (?:a )?valid|not allowed|unknown|not applicable|does not (?:belong|exist)/i.test(x.message || '')).flatMap((x) => x.attributeNames || []).filter((k) => attributes[k] && !['item_name', 'brand', 'purchasable_offer', 'fulfillment_availability'].includes(k));
      if (unknown.length) { unknown.forEach((k) => delete attributes[k]); pre = await put('VALIDATION_PREVIEW'); }
      const errs = (pre.issues || []).filter((x) => (x.severity || '').toUpperCase() === 'ERROR');
      if (errs.length) {
        await done({ status: 'needs_info', productType, sku, cost, profit, qtySent: qty, error: `Amazon needs ${errs.length} more detail${errs.length > 1 ? 's' : ''} before it can create this product.`,
          issues: errs.map((x) => ({ attr: (x.attributeNames || []).join(', '), msg: x.message })).slice(0, 25) });
        console.log(`New listing ${sku}: ${errs.length} issue(s) - asked the owner.`);
        continue;
      }
      if (!r.create) { await done({ status: 'checked', productType, sku, cost, profit, qtySent: qty, error: null, issues: [], note: 'Amazon accepts these details. Press Create to list it.' }); continue; }
      const res = await put(null);
      assertListingsOk(res);
      if (cost) await dbMain.collection('aikm_admin').doc('spapiManualCosts').set({ costs: { [sku]: cost } }, { merge: true }).catch(() => {});
      await done({ status: 'submitted', productType, sku, cost, profit, qtySent: qty, submittedAt: Date.now(), submissionId: res.submissionId || null, error: null, issues: [],
        note: 'Sent to Amazon. Amazon usually creates the product (ASIN) in 15 min - a few hours.' });
      console.log(`New listing ${sku} (${productType}) sent to Amazon at ₹${price}, MRP ₹${mrp}, qty ${qty}.`);
    } catch (e) {
      const error = (e.message || String(e)).slice(0, 400);
      console.warn(`New listing FAILED for ${r.sku || r.title}:`, error);
      await done({ status: 'failed', error });
    }
    await new Promise((res) => setTimeout(res, 1200));
  }
}

async function flagPendingRefundRequests() {
  const pendingSnap = await db.collection('spapiRefundRequests')
    .where('account', '==', ACCOUNT_LABEL).where('status', '==', 'pending').get();
  if (pendingSnap.empty) { console.log('No pending refund requests.'); return; }
  console.log(`Flagging ${pendingSnap.size} refund request(s) for manual action...`);
  const batch = db.batch();
  pendingSnap.docs.forEach((doc) => {
    batch.update(doc.ref, {
      status: 'flagged_for_manual_action',
      flaggedAt: admin.firestore.FieldValue.serverTimestamp(),
      note: 'Process manually in Seller Central > Manage Returns/Refunds.',
    });
  });
  await batch.commit();
}

// Owner 5 Dec 2026 ("delete listing from the tool and Amazon both"): SKUs deleted by the owner are remembered 14 days in ONE doc
// spapiSnapshots/<acct>_userDeleted {s:{sku:{t,a}}} so the relist robot never brings them back while Amazon's listings report still shows them.
let USER_DELETED = {};
const isUserDeleted = (sku) => { const x = USER_DELETED[sku]; return !!(x && Date.now() - x.t < 14 * 864e5); };
async function applyPendingListingDeletions(sellerId) {
  const udRef = db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_userDeleted`);
  try { const u = await udRef.get(); USER_DELETED = (u.exists && u.data().s) || {}; } catch (e) { USER_DELETED = {}; }
  const pendingSnap = await dbMain.collection('spapiListingDeletions')
    .where('account', '==', ACCOUNT_LABEL).where('status', '==', 'pending').get();
  if (pendingSnap.empty) { console.log(`No pending listing deletions (${Object.keys(USER_DELETED).length} remembered).`); return; }
  const udAdd = {};
  const docs = pendingSnap.docs.slice(0, 200);   // bulk duplicate delete (12 Nov 2026): max 200 per run, rest next run
  console.log(`Applying ${docs.length} of ${pendingSnap.size} pending listing deletion(s)...`);

  for (const doc of docs) {
    const { sku } = doc.data();
    try {
      const asin = skuToAsinMap[sku] || null;
      const invData = SNAP.inventory[`${ACCOUNT_LABEL}_${sidSafe(sku)}`] || null; // from snapshot - no read
      await spClient.callAPI({
        operation: 'deleteListingsItem', endpoint: 'listingsItems',
        path: { sellerId, sku }, query: { marketplaceIds: [MARKETPLACE_ID] },
      });
      await db.collection('spapiDeletedListings').doc(`${ACCOUNT_LABEL}_${sidSafe(sku)}_${Date.now()}`).set({
        account: ACCOUNT_LABEL, sku,
        name: invData?.name || null, asin: invData?.asin || asin || null,
        price: invData?.price || null, quantity: invData?.quantity || null,
        deletedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      await doc.ref.update({ status: 'applied', appliedAt: admin.firestore.FieldValue.serverTimestamp() });
      USER_DELETED[sku] = udAdd[sku] = { t: Date.now(), a: invData?.asin || asin || null };
      delete SNAP.inventory[`${ACCOUNT_LABEL}_${sidSafe(sku)}`];   // gone from the tool at once (the listings report can lag a few hours)
      console.log(`Listing deleted for SKU ${sku}`);
    } catch (e) {
      await doc.ref.update({ status: 'failed', error: e.message || String(e), failedAt: admin.firestore.FieldValue.serverTimestamp() });
      console.warn(`Listing deletion FAILED for SKU ${sku}:`, e.message || e);
    }
  }
  if (Object.keys(udAdd).length) {
    const keep = {}; Object.entries(USER_DELETED).forEach(([k, v]) => { if (v && Date.now() - v.t < 14 * 864e5) keep[k] = v; });
    await udRef.set({ s: keep, at: Date.now() }).catch((e) => console.warn('userDeleted not saved:', e.message || e));
  }
}


// ── STOCK GUARD: follow LOTS stock on Amazon ────────────────────────────────────
// Rule (asked for by the owner):
//   • LOTS-GN stock below STOCK_GUARD_MIN (12) → set the Amazon listing to 0 (out of stock),
//     remembering the Amazon stock it had.
//   • LOTS-GN stock back at 12 or more         → put that remembered Amazon stock back (only if Amazon is still 0).
// Safety:
//   • Only listings whose LOTS link is CONFIRMED (saved ASIN mapping or saved name mapping) -
//     never on a name guess, so a wrong match can't switch off a good product.
//   • Only self-ship / Easy Ship listings (FBA stock is controlled by Amazon, not us).
//   • Only when this run's Amazon listings report was read (never on stale numbers).
//   • Circuit breaker: if LOTS looks broken (catalogue missing, or 60%+ of linked in-stock listings would go
//     to 0) nothing is changed and the reason is logged; at most STOCK_GUARD_MAX_ZERO changes per run.
// State lives in spapiStockGuard/<account> (1 read + 1 write per run).
// SWITCHED OFF (owner decision, 1 Oct 2026): OMS Guru also pushes stock to Amazon, so two systems
// were fighting. OMS Guru owns Amazon stock. This tool now only reads LOTS stock for the page, and
// one time puts back any listing it had set to 0 earlier. Set to true only if OMS Guru's Amazon
// inventory sync is turned off.
// OFF again (owner, 24 Oct 2026, same day): the "LOTS-GN under 12 -> stock 0" rule is wanted ONLY for new listings the
// robot creates (Add ASIN - see NEW_LISTING_MIN_LOTS), not for existing listings. While off, any listing this guard set
// to 0 gets its previous Amazon stock put back (undo below). STOCK_GUARD=on in the workflow switches it on.
const STOCK_GUARD_ENABLED = String(process.env.STOCK_GUARD || 'off').toLowerCase() === 'on';
const STOCK_GUARD_MIN = 12;
const NEW_LISTING_MIN_LOTS = 12;   // Add ASIN: LOTS-GN stock under this -> the new listing goes live with stock 0
const STOCK_GUARD_MAX_ZERO = 100;          // most listings set to 0 in one run (the rest follow next run)
const STOCK_GUARD_BROKEN_SHARE = 0.6;      // if 60%+ of LOTS-linked in-stock listings would go to 0, LOTS data looks broken - stop
function normalizeName(e) { return String(e).toLowerCase().replace(/[|/,_\-()]/g, ' ').replace(/[^a-z0-9. ]/g, ' ').replace(/\s+/g, ' ').trim(); }

// LOTS-62 stock counts for this account too (owner 13 Nov 2026: "for Sasta Store, if LOTS-62 has stock it should not go out of
// stock"). Workflow env LOTS62_STOCK=on. The LOTS-62 price list (aikm_admin/lots62Catalog, daily sync) is read only when its
// savedAt changed (saved copy in .cache/lots62-catalog.json, kept by the workflow) — ~1 read per run, 19 when it changed.
const LOTS62_STOCK = String(process.env.LOTS62_STOCK || 'off').toLowerCase() === 'on';
const LOTS62_CACHE_FILE = '.cache/lots62-catalog.json';
async function loadLots62() {
  const fs = require('fs'), A = dbMain.collection('aikm_admin');
  const parent = await A.doc('lots62Catalog').get();
  const stamp = parent.exists ? JSON.stringify(parent.get('savedAt') ?? null) : null;
  let cached = null; try { cached = JSON.parse(fs.readFileSync(LOTS62_CACHE_FILE, 'utf8')); } catch (e) {}
  if (cached && stamp && stamp !== 'null' && cached.stamp === stamp && cached.qty) { console.log(`LOTS-62: unchanged - saved copy used (${Object.keys(cached.qty).length} products).`); return cached.qty; }
  const chunks = await A.doc('lots62Catalog').collection('chunks').get(), qty = {};
  chunks.docs.forEach((d) => (d.data().products || []).forEach((p) => { if (p && p.code != null) qty[String(p.code)] = parseFloat(p.qty); }));
  console.log(`LOTS-62: read fresh (${chunks.size} document(s), ${Object.keys(qty).length} products).`);
  try { fs.mkdirSync('.cache', { recursive: true }); fs.writeFileSync(LOTS62_CACHE_FILE, JSON.stringify({ stamp, qty })); } catch (e) {}
  return qty;
}
// QUOTA FIX (owner 26 Dec 2026, main project "Quota exceeded" before noon IST): masterMapping/chunks has grown to 100+ documents
// (the Amazon page saves one "__spapi_live_" document per confirmed name) and EVERY sync run of every account read all of them
// (~120 main reads x ~240 runs/day). The name map is now kept in the same saved file as the LOTS catalogue and re-read at most
// every 6 hours. ASIN mappings (spapiAsinLotsMap) are still read fresh every run, so new mappings work at once.
const NAME_MAP_MAX_AGE = 6 * 3600e3;
async function loadNameMap() {
  const fs = require('fs');
  let file = {}; try { file = JSON.parse(fs.readFileSync(LOTS_CACHE_FILE, 'utf8')) || {}; } catch (e) { file = {}; }
  if (file.mm && Date.now() - (file.mmAt || 0) < NAME_MAP_MAX_AGE) {
    console.log(`Name mappings: saved copy used (${Object.keys(file.mm).length} names, 0 reads).`);
    return file.mm;
  }
  const snap = await dbMain.collection('aikm_admin').doc('masterMapping').collection('chunks').get(), mm = {};
  snap.forEach((d) => Object.assign(mm, d.data().map || {}));
  console.log(`Name mappings: read fresh (${snap.size} document(s), ${Object.keys(mm).length} names).`);
  try { let cur = {}; try { cur = JSON.parse(fs.readFileSync(LOTS_CACHE_FILE, 'utf8')) || {}; } catch (e) {}
    fs.mkdirSync('.cache', { recursive: true }); fs.writeFileSync(LOTS_CACHE_FILE, JSON.stringify({ ...cur, mm, mmAt: Date.now() })); } catch (e) { console.warn('Name map cache not saved:', e.message || e); }
  return mm;
}
async function loadLotsForGuard() {
  // quota (13 Nov 2026): the LOTS catalogue comes from the cached copy (loadCostData) instead of ~25 fresh reads every run
  const [cd, nameMap] = await Promise.all([loadCostData(), loadNameMap()]);
  let lotsByCode = cd.lots;
  if (LOTS62_STOCK) {
    try {
      const q62 = await loadLots62(); let raised = 0;
      lotsByCode = {};
      Object.entries(cd.lots).forEach(([code, p]) => {
        const gn = parseFloat(p.qty), x = q62[code];
        if (Number.isFinite(x) && x > (Number.isFinite(gn) ? gn : -1)) { lotsByCode[code] = { ...p, qty: x, qtyGN: Number.isFinite(gn) ? gn : null, qty62: x, from62: true }; raised++; }
        else lotsByCode[code] = p;
      });
      console.log(`LOTS-62 stock rule on: ${raised} products use LOTS-62 stock (more than LOTS-GN).`);
    } catch (e) { console.warn('LOTS-62 stock not read - LOTS-GN only this run:', e.message || e); lotsByCode = cd.lots; }
  }
  const asinMap = (await loadCostData()).map;   // main + overflow mapping records (same as the price robot)
  return { lotsByCode, nameMap, asinMap };
}

function confirmedLotsFor(item, L) {
  const a = item.asin && L.asinMap[item.asin];
  if (a && a.code && (a.vendorName || 'LOTS') === 'LOTS') return L.lotsByCode[String(a.code)] || null;
  const n = item.name && L.nameMap[normalizeName(item.name)];
  if (n && n.code && n.vendorName === 'LOTS') return L.lotsByCode[String(n.code)] || null;
  return null;
}

// MANUAL STOCK from the Inventory tab (owner 5 Dec 2026, "option to update inventory, that will update on Amazon too").
// Page queues SP-API spapiStockUpdates/<acct>_<sku %2F> {account, sku, qty, hold:true|false, status:'pending'}.
// Each sync sends them (max 150), then the SKU is HELD for 7 days in spapiSnapshots/<acct>_stockHold {h:{sku:{q,at,until}}}:
// central inventory push + out-of-stock rule + restocks leave held SKUs alone (no robot fights). qty -1 = "Auto" = remove the hold.
// Firebase: 1 query + 1 hold read per run, 1 write per update.
const STOCK_HOLD_MS = 7 * 864e5;
let MANUAL_HOLD = {}, CENTRAL_LIVE_MAP = null;
const isHeld = (sku) => { const h = MANUAL_HOLD[sku]; return !!(h && h.until > Date.now()); };
async function applyPendingStockUpdates(sellerId) {
  const hRef = db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_stockHold`);
  const hd = await hRef.get().catch(() => null);
  MANUAL_HOLD = (hd && hd.exists && hd.data().h) || {};
  const snap = await db.collection('spapiStockUpdates').where('account', '==', ACCOUNT_LABEL).where('status', '==', 'pending').limit(150).get();
  const upd = {}; let changed = false;
  Object.keys(MANUAL_HOLD).forEach((s) => { if (!(MANUAL_HOLD[s].until > Date.now())) { upd[s] = admin.firestore.FieldValue.delete(); delete MANUAL_HOLD[s]; changed = true; } });
  if (snap.empty) console.log(`No pending manual stock updates (${Object.keys(MANUAL_HOLD).length} SKU(s) on manual hold).`);
  else console.log(`Applying ${snap.size} manual stock update(s)...`);
  for (const doc of snap.docs) {
    const x = doc.data(), sku = x.sku, q = Math.floor(Number(x.qty));
    const docId = `${ACCOUNT_LABEL}_${sidSafe(sku)}`;
    try {
      if (q < 0) {   // "Auto": robots take over again
        upd[sku] = admin.firestore.FieldValue.delete(); delete MANUAL_HOLD[sku]; changed = true;
        await doc.ref.update({ status: 'applied', appliedAt: admin.firestore.FieldValue.serverTimestamp() });
        console.log(`Manual stock hold removed for ${sku} - robots manage it again.`); continue;
      }
      const it = SNAP.inventory[docId];
      if (it && (it.fulfillmentChannel || 'DEFAULT') !== 'DEFAULT') throw new Error('FBA listing - Amazon controls its stock.');
      const n = Math.max(0, Math.min(9999, q));
      // owner 5 Dec 2026 "update this inventory to central inventory as well": the typed number = OWN godown stock of the product
      // in Central inventory (main aikm_admin/invCentral own[key]). Key = LOTS code (units x pack size) or A:<ASIN> for vendor products.
      // Account on "AIKM tool": Central inventory pushes LOTS + own - pending to every listing this run -> no direct push, no hold.
      // Otherwise (OMS Guru account / combo / not mapped): direct push + 7-day hold as before.
      let note = '';
      if (x.central !== false && it && it.asin) {
        const m = ((await loadCostData()).map || {})[it.asin];
        const vend = m && m.vendorName && String(m.vendorName).toUpperCase() !== 'LOTS';
        const ps = !m ? [] : vend ? [{ k: 'A:' + it.asin, need: 1 }] : (Array.isArray(m.parts) && m.parts.length ? m.parts : (m.code ? [{ code: m.code, qty: 1 }] : []))
          .map((p) => ({ k: String(p.k || p.code), need: p.need || Math.max(1, Number(p.qty) || 1) / Math.max(1, parseInt(p.lotsPack) || 1) }));
        const mixed = !vend && m && Array.isArray(m.extra) && m.extra.length;
        if (mixed) ps.splice(0, ps.length, { k: 'A:' + it.asin, need: 1 });   // mixed combo: typed stock = own stock of the vendor part (caps the combo)
        if (ps.length === 1) {
          const k = ps[0].k, units = Math.round(n * ps[0].need);
          const cRef = dbMain.collection('aikm_admin').doc('invCentral');
          if (CENTRAL_LIVE_MAP == null) { const cd = await cRef.get().catch(() => null); CENTRAL_LIVE_MAP = (cd && cd.exists && cd.data().live) || {}; }
          await cRef.set({ own: { [k]: { q: units, n: String(it.name || '').slice(0, 80), at: Date.now(), from: 'inventory-tab' } }, ownAt: Date.now() }, { merge: true });
          note = `own stock ${units} saved in Central inventory (${k})`;
          if (CENTRAL_LIVE_MAP[ACCOUNT_LABEL]) {
            if (MANUAL_HOLD[sku]) { upd[sku] = admin.firestore.FieldValue.delete(); delete MANUAL_HOLD[sku]; changed = true; }
            await doc.ref.update({ status: 'applied', appliedAt: admin.firestore.FieldValue.serverTimestamp(), note: note + ' - Central inventory sets Amazon', error: admin.firestore.FieldValue.delete() });
            console.log(`Manual stock ${sku}: ${note}; Central inventory pushes it to Amazon.`); continue;
          }
        } else note = ps.length ? 'combo product - Central own stock not changed' : 'not mapped - Central own stock not changed';
      }
      await setAmazonQuantity(sellerId, sku, n);
      snapPatch('inventory', docId, { quantity: n, lastStockPush: { status: 'applied', at: Date.now(), qty: n, reason: 'Manual stock from the Inventory tab' } });
      await doc.ref.update({ status: 'applied', appliedAt: admin.firestore.FieldValue.serverTimestamp(), note: note || null, error: admin.firestore.FieldValue.delete() });
      if (x.hold !== false) { MANUAL_HOLD[sku] = { q: n, at: Date.now(), until: Date.now() + STOCK_HOLD_MS }; upd[sku] = MANUAL_HOLD[sku]; changed = true; }
      console.log(`Manual stock ${sku}: ${n}${note ? ' (' + note + ')' : ''}`);
    } catch (e) {
      await doc.ref.update({ status: 'failed', error: e.message || String(e), failedAt: admin.firestore.FieldValue.serverTimestamp() });
      console.warn(`Manual stock FAILED for ${sku}:`, e.message || e);
    }
    await new Promise((r) => setTimeout(r, 600));
  }
  if (changed) await hRef.set({ h: upd, at: Date.now() }, { merge: true }).catch((e) => console.warn('stockHold not saved:', e.message || e));
}

async function setAmazonQuantity(sellerId, sku, qty) {
  const productType = await productTypeFor(sellerId, sku);
  if (!productType) throw new Error('No known product type for this SKU yet.');
  assertListingsOk(await spClient.callAPI({
    operation: 'patchListingsItem', endpoint: 'listingsItems',
    path: { sellerId, sku }, query: { marketplaceIds: [MARKETPLACE_ID] },
    body: { productType, patches: [{ op: 'replace', path: '/attributes/fulfillment_availability',
      value: [{ fulfillment_channel_code: 'DEFAULT', quantity: qty }] }] },
  }));
}

// ── CENTRAL INVENTORY (owner 17 Nov 2026: "combined inventory like OMS, from where stock gets distributed - OMS will be stopped") ──
// ONE stock per product = LOTS-GN (+ LOTS-62 where this account may sell it, higher of the two) + OWN stock typed on the
// Inventory screen (/pages/amazon?app=inventory), minus units in PENDING orders of ALL 4 Amazon accounts. Every listing of the
// product gets that same full stock (owner's choice); below 10 free -> 0 (old rule). Products not in LOTS (vendor-mapped) use own stock only.
// Each run: publishes this account's pending units (spapiSnapshots/<acct>_pending), reads the 4 pending docs + main
// aikm_admin/invCentral {own:{<LOTS code | A:<ASIN>>:{q,n}}, live:{<acct>:true}} and writes the plan spapiSnapshots/<acct>_invPlan
// (rows shown on the Inventory screen). It CHANGES Amazon stock only for accounts switched to "AIKM tool" (live) on that screen;
// then the old out-of-stock rule + restock steps are skipped for that account (no fights). Firebase per run: ~6 reads, 2-3 writes.
const INV_ACCOUNTS = ['praso', 'sastastore', 'vishal', 'munda', 'aikm'];   // aikm = 5th account (owner 19 Nov 2026)
const INV_CAP = 500, INV_MAX_PUSH = 300;
let CENTRAL_LIVE = false;
/* VENDOR STOCK (owner 26 Dec 2026, "some products are OOS in LOTS but other vendors can supply them - when we update stock from OMS the robot
   marks them OOS again"): main aikm_admin/vendorStock {s:{ASIN:{at,by,n}}} = products marked "Vendor has stock" in the tool (console/vendor-stock.js).
   The out-of-stock rule, Central inventory and the OMS stock robot (oms-inventory-push.js) never change their stock - staff set it by hand
   (OMS Guru or Manual stock). 1 main read per run. */
let VENDOR_STOCK = null, VENDOR_RAW = {};
async function loadVendorStock() {
  if (VENDOR_STOCK) return VENDOR_STOCK;
  // STOP SELLING (owner 26 Dec 2026, simple stock control): field x {ASIN:{at,by,n}} = "Stop selling"; enforced ONLY when stopLive is true
  // (owner switches it on). Stop ASINs are added here with stop:1, so every LOTS rule / restock / Central push leaves them alone too.
  try { const d = await dbMain.collection('aikm_admin').doc('vendorStock').get(), dd = (d.exists && d.data()) || {};
    VENDOR_RAW = dd; VENDOR_STOCK = Object.assign({}, dd.s || {});
    if (dd.stopLive) Object.entries(dd.x || {}).forEach(([a, v]) => { VENDOR_STOCK[a] = Object.assign({}, v, { stop: 1 }); }); }
  catch (e) { console.warn('Vendor stock list not read:', e.message || e); VENDOR_STOCK = {}; }
  console.log(`Vendor stock list: ${Object.keys(VENDOR_STOCK).length} ASIN(s) kept out of the LOTS stock rules.`);
  return VENDOR_STOCK;
}
// VENDOR STOCK = ALWAYS LIVE (owner 26 Dec 2026, "if any ASIN is marked Vendor has stock, ensure it always has stock live across all
// seller accounts, don't consider SKU codes"): every run (quick + full), on EVERY account, each live self-ship listing of a marked ASIN
// (any SKU - relisted / new SKUs too) whose Amazon stock is below VENDOR_KEEP_MIN gets VENDOR_KEEP_QTY. A manual stock typed in the tool
// (7-day hold) wins, also a typed 0. To stop: remove the "Vendor has stock" mark. 0 extra Firebase reads (vendorStock is read anyway).
const VENDOR_KEEP_QTY = Math.max(1, parseInt(process.env.VENDOR_KEEP_QTY || '50', 10) || 50);
const VENDOR_KEEP_MIN = 5;
async function keepVendorStockLive(sellerId) {
  if (process.env.VENDOR_KEEP === 'off') { console.log('Vendor-stock keep-alive: off (VENDOR_KEEP=off).'); return; }
  if (!sellerId || !inventoryFresh) { console.log('Vendor-stock keep-alive skipped: listings report not read this run.'); return; }
  const VS = await loadVendorStock(); if (!Object.keys(VS).length) return;
  /* LIVE QUANTITY = SHARED STOCK (owner 29 Dec 2026, "inventory should be deducted from this available quantity, we have this quantity only"):
     a Live mark with q is the product's real stock, shared by ALL accounts. Each account saves the units it sold of each marked ASIN since the
     mark was set in main vendorStock u.<acct> = {ASIN:[units, mark at]} (written only when changed); left = q - sold on all accounts (x pack size,
     mark pk), every listing gets floor(left / its pack) - 0 when sold out. A new quantity typed in the Stock view = new stock, count starts again. */
  const sold = {};
  Object.values(SNAP.orders || {}).forEach((o) => {
    if (!o || o.account !== ACCOUNT_LABEL || o.isCanceled || /cancel/i.test(o.status || '') || /^AFN$/i.test(o.fulfillmentChannel || '')) return;
    const t = Date.parse(o.purchaseDate || '') || 0;
    (o.items || []).forEach((it) => { const m = it && VS[it.asin]; if (!m || !m.q || m.stop || t < (+m.at || 0)) return;
      sold[it.asin] = sold[it.asin] || [0, +m.at || 0]; sold[it.asin][0] += Math.max(0, Number(it.qty) || 1); });
  });
  const U = Object.assign({}, VENDOR_RAW.u || {}); U[ACCOUNT_LABEL] = sold;
  if (JSON.stringify((VENDOR_RAW.u || {})[ACCOUNT_LABEL] || {}) !== JSON.stringify(sold)) {
    try { await dbMain.collection('aikm_admin').doc('vendorStock').update({ [`u.${ACCOUNT_LABEL}`]: sold }); }
    catch (e) { console.warn('Vendor stock: sold count not saved:', e.message || e); } }
  const groupOf = (a) => (VS[a] && VS[a].g) || (VS[a] && VS[a].q ? `t${VS[a].at}|${VS[a].q}` : a), packOfM = (a) => Math.max(0.01, Number(VS[a] && VS[a].pk) || 1);
  const soldG = {};
  Object.values(U).forEach((acc) => Object.entries(acc || {}).forEach(([a, v]) => { const m = VS[a]; if (!m || !m.q || !Array.isArray(v) || +v[1] !== (+m.at || 0)) return;
    const g = groupOf(a); soldG[g] = (soldG[g] || 0) + (+v[0] || 0) * packOfM(a); }));
  const leftFor = (a) => { const m = VS[a], q = Math.max(1, parseInt(m.q, 10) || VENDOR_KEEP_QTY), left = Math.max(0, q - (soldG[groupOf(a)] || 0));
    return Math.max(0, Math.floor(left / packOfM(a) + 1e-9)); };
  const todo = [];
  for (const item of Object.values(SNAP.inventory)) {
    if (!item || !item.sku || !item.asin || item.account !== ACCOUNT_LABEL || !reportSkus.has(item.sku)) continue;
    if (!VS[item.asin] || isUserDeleted(item.sku)) continue;
    if ((item.fulfillmentChannel || 'DEFAULT') !== 'DEFAULT') continue;      // FBA - Amazon controls its stock
    if (isHeld(item.sku)) continue;                                          // staff typed a number - theirs wins
    const q0 = parseInt(item.quantity, 10) || 0;
    if (VS[item.asin].stop) { if (q0 > 0) todo.push(Object.assign({}, item, { __stop: 1 })); continue; }   // Stop selling -> 0
    // owner 29 Dec 2026 "option to mention quantity that we make it live": the mark's own q (typed in the Stock view), else VENDOR_KEEP_QTY.
    // Topped up when it falls below min(5, q); a quantity typed AFTER the last push is applied once even if stock is still above that.
    if (VS[item.asin].q) { const tq = leftFor(item.asin); if (q0 === tq) continue;      // shared stock: every listing = what is left
      todo.push(Object.assign({}, item, tq ? { __tq: tq } : { __stop: 1, __out: 1 })); continue; }
    const tq = VENDOR_KEEP_QTY;                                              // old marks without a typed quantity: kept at 50
    if (q0 >= VENDOR_KEEP_MIN) continue;
    todo.push(Object.assign({}, item, { __tq: tq }));
  }
  if (!todo.length) { console.log('Vendor-stock keep-alive: all marked listings have stock.'); return; }
  let ok = 0, bad = 0;
  for (const item of todo.slice(0, 60)) {
    const docId = `${ACCOUNT_LABEL}_${sidSafe(item.sku)}`, was = parseInt(item.quantity, 10) || 0;
    try {
      const tq = item.__stop ? 0 : (item.__tq || VENDOR_KEEP_QTY);
      await setAmazonQuantity(sellerId, item.sku, tq);
      snapPatch('inventory', docId, { quantity: tq, lastStockPush: { status: 'applied', at: Date.now(), qty: tq,
        reason: item.__out ? `Live stock sold out on our accounts - set to 0 (Amazon had ${was}).` : item.__stop ? `Marked "Stop selling" - set to 0 on every account (Amazon had ${was}).` : `Live stock - ${tq} left after sales on all accounts (Amazon had ${was}).` } });
      ok++;
    } catch (e) {
      bad++;
      snapPatch('inventory', docId, { lastStockPush: { status: 'failed', at: Date.now(), qty: item.__stop ? 0 : (item.__tq || VENDOR_KEEP_QTY), error: e.message || String(e) } });
      console.warn(`Vendor-stock keep-alive: could not set ${item.sku}:`, e.message || e);
    }
    await new Promise((r) => setTimeout(r, 700));
  }
  console.log(`Vendor-stock keep-alive / stop selling: ${ok} listing(s) changed${bad ? `, ${bad} failed` : ''}${todo.length > 60 ? `, ${todo.length - 60} left for next run` : ''}.`);
}

async function runCentralInventory(sellerId) {
  if (!inventoryFresh) { console.log('Central inventory skipped: listings report not read this run.'); return; }
  const cd = await loadCostData(), lots = cd.lots || {}, amap = cd.map || {};
  if (Object.keys(lots).length < 500) { console.warn('Central inventory STOPPED: LOTS catalogue looks incomplete.'); return; }
  let q62 = null; if (LOTS62_STOCK) { try { q62 = await loadLots62(); } catch (e) { console.warn('Central inventory: LOTS-62 not read -', e.message || e); } }
  // 1. this account's pending orders (unshipped / partly shipped / payment pending, last 30 days) -> units per ASIN
  const cut = Date.now() - 30 * 864e5, mine = {};
  Object.values(SNAP.orders || {}).forEach((o) => {
    if (!o || o.account !== ACCOUNT_LABEL || o.isCanceled || !/unshipped|partially|pending/i.test(o.status || '') || (o.purchaseDate && Date.parse(o.purchaseDate) < cut)) return;
    if (/^AFN$/i.test(o.fulfillmentChannel || '')) return;
    (o.items || []).forEach((it) => { if (it.asin) mine[it.asin] = (mine[it.asin] || 0) + (Math.max(0, (Number(it.qty) || 1) - (Number(it.qtyShipped) || 0))); });
  });
  const P = db.collection(SNAP_COL);
  await P.doc(`${ACCOUNT_LABEL}_pending`).set({ u: mine, at: Date.now() });
  const [pend, ctl] = await Promise.all([Promise.all(INV_ACCOUNTS.map((a) => (a === ACCOUNT_LABEL ? null : P.doc(`${a}_pending`).get().catch(() => null)))),
    dbMain.collection('aikm_admin').doc('invCentral').get().catch(() => null)]);
  const C = (ctl && ctl.exists && ctl.data()) || {}, own = C.own || {}, live = !!(C.live && C.live[ACCOUNT_LABEL]);
  const allPend = [mine]; pend.forEach((d) => { if (d && d.exists && Date.now() - (d.get('at') || 0) < 6 * 3600e3) allPend.push(d.get('u') || {}); });
  // 2. pending units per stock key (LOTS code, or A:<ASIN> for products not in LOTS)
  const partsOf = (asin) => { const m = amap[asin]; if (!m) return null;
    if (m.vendorName && String(m.vendorName).toUpperCase() !== 'LOTS') return [{ k: 'A:' + asin, need: 1, own: true }];
    const ps = Array.isArray(m.parts) && m.parts.length ? m.parts : (m.code ? [{ code: m.code, qty: 1 }] : []);
    if (!ps.length) return null;
    const out = ps.map((x) => ({ k: String(x.code), need: Math.max(1, Number(x.qty) || 1) / Math.max(1, parseInt(x.lotsPack) || 1) }));
    if (Array.isArray(m.extra) && m.extra.length) out.push({ k: 'A:' + asin, need: 1, own: true, opt: true });   // vendor part of a mixed combo: counts only once own stock is typed
    return out; };
  const pendK = {};
  allPend.forEach((u) => Object.entries(u).forEach(([asin, q]) => { const ps = partsOf(asin); if (ps) ps.forEach((x) => { pendK[x.k] = (pendK[x.k] || 0) + q * x.need; }); }));
  const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
  const keyInfo = {};
  const info = (k, ownOnly) => { if (keyInfo[k]) return keyInfo[k];
    const gn = ownOnly ? null : num(lots[k] && lots[k].qty), s62 = ownOnly || !q62 ? null : num(q62[k]), o = Math.max(0, Number(own[k] && own[k].q) || 0);
    const lotsQ = Math.max(gn || 0, s62 || 0), avail = lotsQ + o, pd = Math.round((pendK[k] || 0) * 100) / 100;
    // vendor products (not in LOTS): managed only once own stock has been typed for them - never zeroed just because none was entered
    return (keyInfo[k] = { gn, s62, o, pd, avail, free: avail - pd, known: ownOnly ? own[k] != null : (gn != null || s62 != null || o > 0) }); };
  // 3. target per listing
  const rows = []; let inStock = 0, toZero = 0;
  for (const it of Object.values(SNAP.inventory)) {
    if (!it || it.account !== ACCOUNT_LABEL || !it.sku || !reportSkus.has(it.sku) || (it.fulfillmentChannel || 'DEFAULT') !== 'DEFAULT') continue;
    const amz = parseInt(it.quantity, 10) || 0, ps = it.asin ? partsOf(it.asin) : null;
    if (amz > 0) inStock++;
    // not-linked rows also carry the Amazon title + photo [6, 7] so the Central inventory tab can show them for mapping (owner 20 Nov 2026)
    const nmImg = () => [String(it.name || '').slice(0, 140), it.img || ''];
    if (!ps) { rows.push([it.sku, it.asin || '', '', null, amz, 'unlinked', ...nmImg()]); continue; }
    let units = Infinity, low = Infinity, ok = true, ownOnly = ps.every((x) => x.own && !x.opt);
    for (const x of ps) { const I = info(x.k, x.own); if (!I.known && x.opt) continue; if (!I.known) { ok = false; break; } units = Math.min(units, Math.floor(Math.max(0, I.free) / x.need)); if (!x.opt) low = Math.min(low, I.free); }
    if (!ok) { rows.push([it.sku, it.asin, ps.map((x) => x.k + '*' + x.need).join('+'), null, amz, 'nostock', ...nmImg()]); continue; }
    const min = ownOnly ? 1 : OOS_LOTS_BELOW, target = low < min || units < 1 ? 0 : Math.min(units, INV_CAP);
    if (target === 0 && amz > 0) toZero++;
    // small moves are left to the next real change (Amazon already takes its own orders off) - fewer API calls
    // Tolerance only when Amazon shows LESS than we have (fewer pushes, no harm). Amazon showing MORE than the stock is
    // always corrected (owner 20 Nov 2026: watchdog found ~300 Sasta listings 10-25% above real stock = oversell risk).
    const near = target > 0 && amz > 0 && ((amz <= target && target - amz < Math.max(5, amz * 0.25)) || (amz > target && amz - target <= 2) || (target >= INV_CAP && amz >= INV_CAP && amz <= units));  // above the 500 cap: left alone only while Amazon is not above the real stock
    // order of fixing: zeros first, then the biggest over-shown amounts
    // [8] = when the robot set this listing to 0 on Amazon (lastStockPush), so the Central inventory tab can show the newest
    // out-of-stock first (owner 20 Nov 2026). 0 = in stock / not set to 0 by the robot.
    const lp = it.lastStockPush, oosAt = amz === 0 && lp && lp.status === 'applied' && lp.qty === 0 ? lp.at || 0 : 0;
    rows.push([it.sku, it.asin, ps.map((x) => x.k + '*' + x.need).join('+'), target, amz, target === amz || near ? 'ok' : 'diff', '', '', oosAt]);
  }
  const keys = {}; Object.entries(keyInfo).forEach(([k, I]) => { keys[k] = [I.gn, I.s62, I.o, I.pd]; });
  const broken = toZero >= 20 && toZero > inStock * 0.6;
  // 4. push (only when this account is switched to the AIKM tool)
  let pushed = 0, failed = 0; const errs = [];
  CENTRAL_LIVE = live && !broken;
  if (live && broken) console.warn(`Central inventory: ${toZero} of ${inStock} in-stock listings would go to 0 - stock data looks broken, NOTHING pushed.`);
  if (CENTRAL_LIVE && sellerId) {
    const VS = await loadVendorStock();
    const todo = rows.filter((r) => r[3] != null && r[5] === 'diff' && !isHeld(r[0]) && !(r[1] && VS[r[1]]))
      .sort((a, b) => ((a[3] === 0 ? 0 : 1) - (b[3] === 0 ? 0 : 1)) || ((b[4] - b[3]) - (a[4] - a[3]))).slice(0, INV_MAX_PUSH);
    for (const r of todo) {
      const docId = `${ACCOUNT_LABEL}_${sidSafe(r[0])}`;
      try { await setAmazonQuantity(sellerId, r[0], r[3]); r[4] = r[3]; r[5] = 'ok'; pushed++; r[8] = r[3] === 0 ? Date.now() : 0;
        snapPatch('inventory', docId, { quantity: r[3], lastStockPush: { status: 'applied', at: Date.now(), qty: r[3], reason: 'Central inventory (AIKM tool): LOTS + own stock - pending orders' } });
      } catch (e) { failed++; r[5] = 'fail'; if (errs.length < 20) errs.push([r[0], String(e.message || e).slice(0, 140)]);
        snapPatch('inventory', docId, { lastStockPush: { status: 'failed', at: Date.now(), qty: r[3], error: e.message || String(e) } }); }
    }
  }
  const st = { listings: rows.length, linked: rows.filter((r) => r[3] != null).length, unlinked: rows.filter((r) => r[5] === 'unlinked').length,
    diff: rows.filter((r) => r[5] === 'diff').length, zero: rows.filter((r) => r[3] === 0).length, pendingUnits: Object.values(mine).reduce((a, b) => a + b, 0), pushed, failed };
  await P.doc(`${ACCOUNT_LABEL}_invPlan`).set({ at: Date.now(), live, broken, lots62: !!q62, stats: st, errs, rows: JSON.stringify(rows), keys: JSON.stringify(keys) });
  console.log(`Central inventory: ${live ? 'LIVE' : 'preview (OMS Guru still owns stock)'} - ${st.linked} linked listings, ${st.diff} differ, ${st.unlinked} not linked, pending units ${st.pendingUnits}${live ? `, pushed ${pushed}, failed ${failed}` : ''}.`);
}

// ── ONE-TIME REPAIR (25 Oct 2026) ─────────────────────────────────────────────────────────────
// On 24 Oct 07:3x-08:0x UTC the stock rule was on for ALL listings for ~30 min and set up to 100 listings per account
// to 0; the undo then skipped them (stale listings report) and forgot them. Each such listing still carries
// lastStockPush {qty: 0, reason: "LOTS stock N is below 12"} from that window. If it is STILL 0 on Amazon, put back
// stock = its current LOTS-GN stock (max 50), so it sells again. Listings already restocked (OMS Guru) or relisted
// under a new SKU are left alone. Up to 150 per run; each repaired listing gets a new lastStockPush, so it runs once.
async function repairStockRule24(sellerId) {
  if (!sellerId || !inventoryFresh) return;
  const from = Date.parse('2026-10-24T07:20:00Z'), to = Date.parse('2026-10-24T08:30:00Z');
  const hit = Object.values(SNAP.inventory).filter((it) => it && it.account === ACCOUNT_LABEL && it.sku && reportSkus.has(it.sku)
    && (it.fulfillmentChannel || 'DEFAULT') === 'DEFAULT' && it.lastStockPush && it.lastStockPush.qty === 0
    && /^LOTS stock .* below/.test(it.lastStockPush.reason || '') && it.lastStockPush.at >= from && it.lastStockPush.at <= to);
  if (!hit.length) { console.log('Stock repair (24 Oct): nothing left to repair.'); return; }
  const L = await loadLotsForGuard();
  let fixed = 0, skipped = 0, failed = 0;
  for (const it of hit.slice(0, 150)) {
    const docId = `${ACCOUNT_LABEL}_${sidSafe(it.sku)}`, amz = parseInt(it.quantity, 10) || 0;
    const lots = confirmedLotsFor(it, L), lq = lots ? Math.floor(parseFloat(lots.qty)) : NaN;
    const mark = (rec) => snapPatch('inventory', docId, { lastStockPush: { ...rec, at: Date.now() } });
    if (amz > 0) { mark({ status: 'applied', qty: amz, reason: 'Repair 24 Oct: already back in stock - left alone' }); skipped++; continue; }
    if (!(lq > 0)) { mark({ status: 'applied', qty: 0, reason: `Repair 24 Oct: LOTS-GN stock ${isNaN(lq) ? 'unknown' : lq} - left at 0` }); skipped++; continue; }
    const q = Math.min(lq, 50);
    try {
      await setAmazonQuantity(sellerId, it.sku, q);
      await db.collection('spapiInventory').doc(docId).set({ quantity: q }, { merge: true });
      snapPatch('inventory', docId, { quantity: q, stockGuard: null });
      mark({ status: 'applied', qty: q, reason: `Repair 24 Oct: stock rule set this to 0 by mistake - put back to LOTS-GN stock ${lq}` });
      fixed++;
    } catch (e) { failed++; console.warn(`Stock repair: could not set ${it.sku} to ${q}:`, e.message || e); }
    await new Promise((r) => setTimeout(r, 800));
  }
  console.log(`Stock repair (24 Oct): ${fixed} put back in stock, ${skipped} left alone (already in stock / no LOTS-GN stock), ${failed} failed, ${Math.max(0, hit.length - 150)} left for next run.`);
}

// OWNER RULE (25 Oct 2026): "Inventory is managed by OMS Guru. The robot only marks out of stock the products that
// have NO stock in LOTS." Then (same day): "change zero to below 10". So: a LOTS-linked self-ship listing whose LOTS-GN stock is below 10 and still shows stock
// on Amazon is set to 0. The robot NEVER puts stock back and never sets any other number - OMS Guru does that when
// LOTS has stock again. Old "put back" memory from earlier rules is simply dropped (no stock pushes).
// Safety: confirmed LOTS link only; FBA untouched; only on a fresh listings report; stops if the LOTS catalogue looks
// incomplete or 60%+ of linked in-stock listings would go to 0 (broken LOTS upload); at most 100 per run.
// STOCK_GUARD=off in the workflow switches it off.
const OOS_RULE_ON = String(process.env.STOCK_GUARD || 'on').toLowerCase() !== 'off';
const OOS_LOTS_BELOW = 10;   // owner, 25 Oct 2026: LOTS stock below 10 -> Amazon out of stock
async function runStockGuard(sellerId) {
  if (!OOS_RULE_ON) { console.log('Out-of-stock rule: off (STOCK_GUARD=off).'); return; }
  if (!sellerId) { console.log('Out-of-stock rule skipped: SPAPI_SELLER_ID not set.'); return; }
  if (!inventoryFresh) { console.log('Out-of-stock rule skipped: Amazon listings report not read this run.'); return; }
  const guardRef = db.collection('spapiStockGuard').doc(ACCOUNT_LABEL);
  const L = await loadLotsForGuard();
  const lotsCount = Object.keys(L.lotsByCode).length;
  if (lotsCount < 500) { console.warn(`Out-of-stock rule STOPPED: LOTS catalogue has only ${lotsCount} products - looks incomplete.`); return; }

  const toZero = [], VS = await loadVendorStock(), GONE = lotsGoneCodes(L.lotsByCode, L.asinMap);
  let linkedInStock = 0, vendorKept = 0, goneN = 0;
  for (const item of Object.values(SNAP.inventory)) {
    if (!item || !item.sku || item.account !== ACCOUNT_LABEL || !reportSkus.has(item.sku)) continue; // live listings only
    if ((item.fulfillmentChannel || 'DEFAULT') !== 'DEFAULT') continue;                            // FBA - Amazon controls stock
    const docId = `${ACCOUNT_LABEL}_${sidSafe(item.sku)}`;
    const am = item.asin && L.asinMap[item.asin], amParts = am && (am.vendorName || 'LOTS') === 'LOTS' ? (Array.isArray(am.parts) && am.parts.length ? am.parts : [{ code: am.code }]) : [];
    const gone = GONE.size > 0 && amParts.some((x) => x && x.code && GONE.has(String(x.code)));
    const lots = gone ? { qty: 0 } : confirmedLotsFor(item, L), lotsQty = lots ? parseFloat(lots.qty) : NaN;
    const amzQty = parseInt(item.quantity, 10) || 0;
    SNAP.inventory[docId].lotsQty = isNaN(lotsQty) ? null : lotsQty;
    SNAP.inventory[docId].stockGuard = null;
    if (isNaN(lotsQty) || amzQty <= 0 || isHeld(item.sku)) continue;
    if (item.asin && VS[item.asin]) { if (lotsQty < OOS_LOTS_BELOW) vendorKept++; continue; }   // another vendor supplies it
    linkedInStock++;
    if (lotsQty < OOS_LOTS_BELOW) { toZero.push({ item, lotsQty, amzQty, gone }); if (gone) goneN++; }
  }
  if (toZero.length >= 20 && toZero.length > linkedInStock * 0.6) {
    console.warn(`Out-of-stock rule STOPPED: ${toZero.length} of ${linkedInStock} LOTS-linked listings are below ${OOS_LOTS_BELOW} in LOTS - LOTS stock looks broken. Nothing changed.`);
    await guardRef.set({ items: {}, blocked: { at: Date.now(), wouldZero: toZero.length, of: linkedInStock }, rule: 'lots_zero', updatedAt: Date.now() });
    return;
  }
  if (goneN) console.log(`Out-of-stock rule: ${goneN} listing(s) mapped to a product LOTS removed - set to 0.`);
  if (vendorKept) console.log(`Out-of-stock rule: ${vendorKept} listing(s) low in LOTS kept in stock - marked "Vendor has stock".`);
  if (toZero.length > 100) console.log(`Out-of-stock rule: ${toZero.length} to mark - doing 100 now, the rest next run.`);
  toZero.splice(100);
  let zeroed = 0, failed = 0;
  for (const z of toZero) {
    const docId = `${ACCOUNT_LABEL}_${sidSafe(z.item.sku)}`;
    try {
      await setAmazonQuantity(sellerId, z.item.sku, 0);
      snapPatch('inventory', docId, { quantity: 0, lastStockPush: { status: 'applied', at: Date.now(), qty: 0,
        reason: z.gone ? `LOTS no longer sells this product (removed from LOTS) - marked out of stock (Amazon had ${z.amzQty}). Map it to another supplier or set Live in the Stock view.` : `LOTS stock ${z.lotsQty}${LOTS62_STOCK ? ' (LOTS-GN and LOTS-62)' : ''} is below ${OOS_LOTS_BELOW} - marked out of stock (Amazon had ${z.amzQty}). OMS Guru restocks it.` } });
      await db.collection('spapiInventory').doc(docId).set({ quantity: 0 }, { merge: true });
      zeroed++;
    } catch (e) {
      failed++;
      snapPatch('inventory', docId, { lastStockPush: { status: 'failed', at: Date.now(), qty: 0, error: e.message || String(e) } });
      console.warn(`Out-of-stock rule: could not set ${z.item.sku} to 0:`, e.message || e);
    }
    await new Promise((r) => setTimeout(r, 800));
  }
  // RESTOCK (owner, 25 Oct 2026: "LOTS has stock, why OOS"): a listing THIS rule set to 0 whose LOTS stock is back to 10+
  // and that OMS Guru does NOT manage (e.g. a new N-/R1 SKU not yet in OMS) gets stock = free LOTS units (max 50).
  // OMS-managed SKUs are left to OMS Guru (it knows the blocked orders). Only on a fresh OMS SKU list (< 3 h old).
  let restocked = 0;
  try {
    const od = await cachedGet(db.collection('spapiSnapshots').doc('omsManagedSkus'), 'spapi/omsManagedSkus');
    const odd = od.exists ? od.data() : {};
    const om = od.exists && Date.now() - (odd.at || 0) < 3 * 3600e3 ? new Set(String(odd.skus || '').split('\n')) : null;
    // Fix 15 Nov 2026: listings the OMS stock robot really manages. OMS Guru maps more SKUs than the robot updates (combos,
    // no-ASIN listings, products missing from its stock export) - those stayed at 0 for ever, so they are restocked here too.
    const robot = odd.robotSkus && Date.now() - (odd.robotAt || 0) < 3 * 3600e3 ? new Set(String(odd.robotSkus).split('\n')) : null;
    const managed = robot && robot.size >= 300 ? robot : om;
    if (!om || om.size < 1000) console.log('Restock skipped: OMS Guru SKU list missing or old.');
    else {
      if (managed === om) console.log('Restock: robot SKU list missing - only SKUs OMS Guru does not map are restocked.');
      const back = Object.values(SNAP.inventory).filter((it) => it && it.account === ACCOUNT_LABEL && it.sku && reportSkus.has(it.sku) && !managed.has(it.sku) && !isHeld(it.sku) && !(it.asin && VS[it.asin])
        && (it.fulfillmentChannel || 'DEFAULT') === 'DEFAULT' && (parseInt(it.quantity, 10) || 0) <= 0
        // robot-set 0 (any age), or any 0 on a listing OMS Guru maps but the stock robot does not manage
        && ((it.lastStockPush && it.lastStockPush.qty === 0 && /marked out of stock|No stock in LOTS/.test(it.lastStockPush.reason || '')) || (managed !== om && om.has(it.sku))));
      for (const it of back.slice(0, 60)) {
        const m = L.asinMap[it.asin];
        if (!m || (m.vendorName && String(m.vendorName).toUpperCase() !== 'LOTS')) continue;          // only confirmed ASIN links
        const parts = Array.isArray(m.parts) && m.parts.length ? m.parts : [{ code: m.code, qty: 1 }];
        let units = Infinity, low = Infinity;
        for (const x of parts) { const p = L.lotsByCode[String(x.code)], q = p ? parseFloat(p.qty) : NaN; if (isNaN(q)) { units = 0; break; }
          const need = Math.max(1, Number(x.qty) || 1) / Math.max(1, parseInt(x.lotsPack) || 1); units = Math.min(units, Math.floor(q / need)); low = Math.min(low, q); }
        if (!(low >= OOS_LOTS_BELOW) || !(units >= 1)) continue;
        const q = Math.min(units, 50), docId = `${ACCOUNT_LABEL}_${sidSafe(it.sku)}`;
        try {
          await setAmazonQuantity(sellerId, it.sku, q);
          snapPatch('inventory', docId, { quantity: q, lastStockPush: { status: 'applied', at: Date.now(), qty: q, reason: `LOTS back to ${low} - restocked (not managed by OMS Guru)` } });
          await db.collection('spapiInventory').doc(docId).set({ quantity: q }, { merge: true });
          restocked++; console.log(`Restock ${it.sku}: 0 -> ${q} (LOTS ${low})`);
        } catch (e) { console.warn(`Restock ${it.sku} failed:`, e.message || e); }
        await new Promise((r) => setTimeout(r, 800));
      }
    }
  } catch (e) { console.warn('Restock skipped:', e.message || e); }
  // LOTS-62 RESTOCK (owner 13/15 Nov 2026, Sasta Store: "if LOTS-62 has stock it should not go out of stock"): a self-ship listing
  // at 0 whose LOTS-GN stock is low but LOTS-62 has 10+ gets stock = what LOTS-62 can cover (max 50) - also OMS-managed SKUs,
  // because OMS Guru's stock only counts LOTS-GN (it does not push again while its own number stays the same). Max 60 per run.
  let restocked62 = 0;
  if (LOTS62_STOCK) {
    try {
      const done = new Set();
      const back = Object.values(SNAP.inventory).filter((it) => it && it.account === ACCOUNT_LABEL && it.sku && it.asin && reportSkus.has(it.sku) && !isHeld(it.sku) && !VS[it.asin]
        && (it.fulfillmentChannel || 'DEFAULT') === 'DEFAULT' && (parseInt(it.quantity, 10) || 0) <= 0
        && !(it.lastStockPush && it.lastStockPush.status === 'applied' && it.lastStockPush.qty > 0 && Date.now() - (it.lastStockPush.at || 0) < 6 * 3600e3));
      for (const it of back) {
        if (restocked62 >= 60) break;
        const m = L.asinMap[it.asin];
        if (!m || (m.vendorName && String(m.vendorName).toUpperCase() !== 'LOTS')) continue;
        const parts = Array.isArray(m.parts) && m.parts.length ? m.parts : [{ code: m.code, qty: 1 }];
        let units = Infinity, low = Infinity, from62 = false;
        for (const x of parts) { const p = L.lotsByCode[String(x.code)], q = p ? parseFloat(p.qty) : NaN; if (isNaN(q)) { units = 0; break; }
          if (p.from62) from62 = true;
          const need = Math.max(1, Number(x.qty) || 1) / Math.max(1, parseInt(x.lotsPack) || 1); units = Math.min(units, Math.floor(q / need)); low = Math.min(low, q); }
        if (!from62 || !(low >= OOS_LOTS_BELOW) || !(units >= 1) || done.has(it.sku)) continue;
        done.add(it.sku);
        const q = Math.min(units, 50), docId = `${ACCOUNT_LABEL}_${sidSafe(it.sku)}`;
        try {
          await setAmazonQuantity(sellerId, it.sku, q);
          snapPatch('inventory', docId, { quantity: q, lastStockPush: { status: 'applied', at: Date.now(), qty: q, reason: `LOTS-62 has ${low} - restocked (LOTS-GN low)` } });
          restocked62++; console.log(`LOTS-62 restock ${it.sku}: 0 -> ${q} (LOTS-62 ${low})`);
        } catch (e) { console.warn(`LOTS-62 restock ${it.sku} failed:`, e.message || e); }
      }
      console.log(`LOTS-62 restock: ${restocked62} listing(s) put back in stock from LOTS-62.`);
    } catch (e) { console.warn('LOTS-62 restock skipped:', e.message || e); }
  }
  await guardRef.set({ items: {}, blocked: null, rule: 'lots_zero', updatedAt: Date.now() });
  console.log(`Out-of-stock rule (LOTS stock below ${OOS_LOTS_BELOW} -> Amazon 0): ${zeroed} marked out of stock, ${restocked} restocked (LOTS back, not in OMS Guru), ${failed} failed, ${linkedInStock} LOTS-linked in-stock listings checked.`);
}

// Listings deleted/replaced on Amazon disappear from the listings report. Drop them from the
// page snapshot (so they stop showing as stock or "duplicate ASIN") and flag the old doc.
// Safety: only when this run's report was read, and never if the report looks truncated.
async function pruneRemovedListings(liveAsins) {
  if (!inventoryFresh || !reportSkus.size) { console.log('Prune skipped: listings report not read this run.'); return; }
  const mine = Object.entries(SNAP.inventory).filter(([, it]) => it.account === ACCOUNT_LABEL);
  if (reportSkus.size < mine.length * 0.5) { console.warn(`Prune STOPPED: report has ${reportSkus.size} SKUs vs ${mine.length} known - looks incomplete.`); return; }
  const gone = mine.filter(([, it]) => it.sku && !reportSkus.has(it.sku));
  const batch = db.batch();
  for (const [docId, it] of gone) {
    delete SNAP.inventory[docId];
    batch.set(db.collection('spapiInventory').doc(docId), { removedFromAmazon: true, removedAt: Date.now() }, { merge: true });
  }
  if (gone.length) await batch.commit();
  const live = new Set(liveAsins || []);
  let prunedPricing = 0;
  if (live.size) for (const [docId, p] of Object.entries(SNAP.pricing)) {
    if (p.account === ACCOUNT_LABEL && p.asin && !live.has(p.asin)) { delete SNAP.pricing[docId]; prunedPricing++; }
  }
  console.log(`Prune: ${gone.length} listing(s) no longer on Amazon removed${gone.length ? ' (' + gone.map(([, it]) => it.sku).slice(0, 20).join(', ') + ')' : ''}; ${prunedPricing} competitor-price row(s) removed.`);
}

// Deliver-by index for the Admin Console's Order/AWB Scanner: one small document per
// seller account in the MAIN console Firebase (deliverByIndex/<account>), mapping
// Amazon order id -> "deliver by" date (India date, YYYY-MM-DD). Written only when
// something changed, so it costs 1 read (+ at most 1 write) per run.
async function publishDeliverByIndex() {
  const map = {};
  Object.values(SNAP.orders).forEach((o) => {
    if (!o || o.account !== ACCOUNT_LABEL || !o.orderId || !o.latestDeliveryDate) return;
    const t = new Date(o.latestDeliveryDate).getTime();
    if (isNaN(t)) return;
    map[o.orderId] = new Date(t + 330 * 60000).toISOString().slice(0, 10);
  });
  // owner 22 Dec 2026 (Deliver-by date missing on labels): Sasta's ~20,000 orders broke Firestore's 40,000 index entries per
  // document ("too many index entries", index stuck since 14 Dec). Keep only the newest 12,000 deliver-by dates (~60 days on Sasta).
  const CAP = 12000;
  const all = Object.keys(map);
  if (all.length > CAP) all.sort((a, b) => (map[b] > map[a] ? 1 : map[b] < map[a] ? -1 : 0)).slice(CAP).forEach((k) => delete map[k]);
  const ref = dbMain.collection('deliverByIndex').doc(ACCOUNT_LABEL);
  const prev = await ref.get();
  const old = (prev.exists && prev.data().orders) || {};
  const keys = Object.keys(map);
  if (keys.length === Object.keys(old).length && keys.every((k) => old[k] === map[k])) {
    console.log(`Deliver-by index unchanged (${keys.length} orders).`);
    return;
  }
  await ref.set({ account: ACCOUNT_LABEL, orders: map, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
  console.log(`Deliver-by index published: ${keys.length} orders.`);
}

// Listing index for the Admin Console (MAIN Firebase, listingIndex/<account>): SKU -> ASIN,
// Amazon selling price and MRP, plus open order id -> Amazon SKUs. One small document,
// written only when something changed.
// LOW STOCK POP-UP (owner 29 Dec 2026, "pop up notification when inventory goes below 5"): self-ship ASINs of this account with stock 1-4, or 0 when
// sold in the last 30 days (LOTS below 10 sets 0 directly, so 0 must count). Row = [asin, qty, sku, since, u7, u30, title]; since = when it went
// below 5 (or sold out), 0 = already low before. prev = this account's listingIndex doc data (its `lw` + `ax` = last run's stock).
function lowStockRows(items, sold, prev, stopped, now) {
  const by = {}, was = {}; let ax0 = {};
  try { JSON.parse((prev && prev.lw) || '[]').forEach((x) => { was[x[0]] = x; }); } catch (e) {}
  try { ax0 = JSON.parse((prev && prev.ax) || '{}') || {}; } catch (e) {}
  items.forEach((i) => { if (!i.asin || (i.fulfillmentChannel || 'DEFAULT') !== 'DEFAULT' || (stopped || {})[i.asin]) return;
    const q = Math.max(0, Number(i.quantity) || 0), r = by[i.asin] || (by[i.asin] = { q: 0, sku: '', name: '' });
    r.q += q; if (!r.sku || q > 0) r.sku = i.sku; r.name = r.name || String(i.name || '').slice(0, 70); });
  const out = [];
  Object.keys(by).forEach((a) => { const r = by[a], u = (sold || {})[a] || [0, 0, 0, 0]; if (r.q >= 5 || (r.q === 0 && !(u[3] > 0))) return;
    const w = was[a], b = ax0[a] ? Number(ax0[a][5]) || 0 : null;
    const since = w ? (r.q === 0 && w[1] > 0 ? now : w[3]) : b != null && b < 5 && !(r.q === 0 && b > 0) ? 0 : (prev && prev.lw) || b != null ? now : 0;
    out.push([a, r.q, r.sku, since, u[0], u[3], r.name]); });
  return out.sort((x, y) => y[5] - x[5] || (x[0] < y[0] ? -1 : 1)).slice(0, 400);
}

// RTO BY COURIER (owner 31 Dec 2026, "also deploy for Amazon Easy Ship"): this account's orders of 90 days for proship.js mode rtoreport ->
// main aikm_admin/rtoSrc_<acct> { gz: gzip JSON { es: [[order, order day, result code, day of that result, time, Amazon's status word]], ss: [self-ship order ids],
// ea / sa: order values in Rs, same order as es / ss (owner 31 Dec 2026 "add order value amount") } }.
// Full runs only: 0 reads, 1 write. Order ids + status only, no buyer data. A separate small doc so no page or other robot downloads it.
async function writeRtoSource() {
  if (SYNC_MODE !== 'full') return;
  const { codeEs } = require('./rto-report'), es = [], ss = [], ea = [], sa = [], from = Date.now() - 90 * 864e5, open = {};
  const ist = (x) => { const t = Date.parse(x || ''); return isNaN(t) ? '' : new Date(t + 5.5 * 3600e3).toISOString().slice(0, 10); };
  const hm = (x) => { const t = Date.parse(x || ''); return isNaN(t) ? '' : new Date(t + 5.5 * 3600e3).toISOString().slice(11, 16); };
  Object.values(SNAP.orders).forEach((o) => { if (!o || o.account !== ACCOUNT_LABEL || !o.orderId || o.isCanceled || o.fulfillmentChannel === 'AFN') return;
    const t = Date.parse(o.purchaseDate || ''); if (!(t > from)) return;
    const am = Math.round(parseFloat(o.total) || (o.items || []).reduce((a, it) => a + (Number(it && it.price) || 0), 0)) || 0;
    if (!o.isEasyShip) { ss.push(o.orderId); sa.push(am); return; } ea.push(am);
    const k = codeEs(o.esSt); es.push([o.orderId, ist(o.purchaseDate), k, ...(k === 'W' || k === 'B' || k === 'D' ? [ist(o.esAt), hm(o.esAt), String(o.esSt || '').slice(0, 30)] : [''])]);
    if (k === 'O' && Date.now() - t > 15 * 864e5) open[o.esSt] = (open[o.esSt] || 0) + 1; });
  const zip = (x) => require('zlib').gzipSync(JSON.stringify(x), { level: 9 }); let gz = zip({ es, ss, ea, sa });
  if (gz.length > 950000) gz = zip({ es, ss });                       // too big for one record: leave the order values out, never the orders
  if (gz.length > 950000) { console.warn('RTO source too big, not saved:', gz.length); return; }
  await dbMain.collection('aikm_admin').doc(`rtoSrc_${ACCOUNT_LABEL}`).set({ gz, at: Date.now() });
  console.log(`RTO source: ${es.length} Easy Ship + ${ss.length} self-ship orders, with an order value ${ea.concat(sa).filter((x) => x > 0).length} (${Math.round(gz.length / 1024)} KB); Easy Ship 15+ days old still open: ${JSON.stringify(open)}`);
}

async function publishListingIndex() {
  const skus = {}, orders = {}, nx = {};
  // owner 26 Nov 2026 "see ASINs with no orders in the last 15 days, all accounts": lo = last order day of the ASIN on THIS account
  // (from the 90-day order snapshot; '' = none in 90 days), od = listing date, n = short title (other accounts' names for the page).
  const lastOrd = {};
  myOrders().forEach((o) => { const d = String(o.purchaseDate || '').slice(0, 10); if (!d) return;
    (o.items || []).forEach((it) => { if (it && it.asin && (!lastOrd[it.asin] || d > lastOrd[it.asin])) lastOrd[it.asin] = d; }); });
  Object.values(SNAP.inventory).forEach((i) => {
    if (!i || i.account !== ACCOUNT_LABEL || !i.sku) return;
    skus[i.sku] = { a: i.asin || '', p: i.price ?? null, m: i.mrp ?? null, q: i.quantity ?? null, i: i.img || '' };
    // packed in ONE string field `nx` (JSON {sku:[lo,od,n,fc]}): as map fields they pushed Sasta (~1,500 SKUs) over Firestore's
    // 40,000 index entries per document ("too many index entries", 26 Nov 2026) and the whole index stopped updating.
    nx[i.sku] = [(i.asin && lastOrd[i.asin]) || '', String(i.openDate || '').slice(0, 10), String(i.name || '').slice(0, 70),
      (i.fulfillmentChannel || 'DEFAULT') === 'DEFAULT' ? 0 : 1];
  });
  // f = lowest price that meets the rule (Rs 15 or 10%), t = price that earns TARGET_PROFIT (same maths as the robot)
  try {
    await loadCostData();
    for (const i of Object.values(SNAP.inventory)) {
      if (!i || i.account !== ACCOUNT_LABEL || !skus[i.sku] || !(i.price > 0)) continue;
      const kc = await knownCost(i).catch(() => null); if (!kc) continue;
      const pr = orderProfit(i, kc.cost, i.price);
      const lim = Math.floor(Math.max(Number(i.mrp) || 0, i.price * 1.5));
      const first = (goal) => { for (let pz = 1; pz <= lim; pz++) if (orderProfit(i, kc.cost, pz) >= goal) return pz; return Math.ceil(i.price - pr + goal); };
      skus[i.sku].f = (() => { for (let pz = 1; pz <= lim; pz++) if (profitOk(i, kc.cost, pz)) return pz; return first(FLOOR_RS); })(); skus[i.sku].t = first(TARGET_PROFIT); skus[i.sku].e = Math.round(pr);
      // per-unit numbers so the console can work out each ORDER's profit with the same maths
      skus[i.sku].c = Math.round(kc.cost * 100) / 100; skus[i.sku].k = shipCostFor(i); skus[i.sku].g = gstRate(i);
      skus[i.sku].fp = Math.round(feeFor(i, i.price) * 100) / 100;
    }
  } catch (e) { console.warn('Listing index safe prices skipped:', e.message || e); }
  Object.values(SNAP.orders).forEach((o) => {
    if (!o || o.account !== ACCOUNT_LABEL || !o.orderId || !/unshipped|partially|pending/i.test(o.status || '')) return;
    orders[o.orderId] = (o.items || []).map((it) => ({ s: it.sku || '', a: it.asin || '', t: String(it.title || '').slice(0, 70) })); // Firestore allows no nested arrays
  });
  // owner 9 Dec 2026 (Add ASIN search, "show buy box held / lost / not selling / our other account + sales 7/14/21/30 days, helps relisting"):
  // ONE string field `ax` = JSON {ASIN:[bb, u7, u14, u21, u30, stock, price, lowest landed, buy box landed]}. bb: H held, L lost, O our other account holds it,
  // N not selling (in stock, no offer), B blocked by Amazon, S out of stock, '' unknown. Units = shipped/unshipped orders, cancelled left out.
  const ax = {}, nowD = Date.now(), sold = {};
  myOrders().forEach((o) => {
    if (!o || o.isCanceled || /cancel/i.test(o.status || '')) return;
    const age = (nowD - Date.parse(o.purchaseDate || '')) / 864e5; if (!(age >= 0) || age > 30) return;
    (o.items || []).forEach((it) => { if (!it || !it.asin) return; const u = sold[it.asin] || (sold[it.asin] = [0, 0, 0, 0]), q = Number(it.qty || it.quantity || 1) || 1;
      if (age <= 7) u[0] += q; if (age <= 14) u[1] += q; if (age <= 21) u[2] += q; u[3] += q; });
  });
  Object.values(SNAP.inventory).forEach((i) => {
    if (!i || i.account !== ACCOUNT_LABEL || !i.asin) return;
    const a = i.asin, cur = ax[a] || (ax[a] = ['', 0, 0, 0, 0, 0, null]);
    cur[5] += Number(i.quantity) || 0; if (Number(i.quantity) > 0 && i.price) cur[6] = i.price; else if (cur[6] == null && i.price) cur[6] = i.price;
  });
  Object.keys(ax).forEach((a) => {
    const p = SNAP.pricing[`${ACCOUNT_LABEL}_${sidSafe(a)}`] || {}, bw = p.buyBoxWinnerSellerId, u = sold[a] || [0, 0, 0, 0];
    ax[a][0] = !(ax[a][5] > 0) ? 'S' : p.buyBoxStatus === 'held' ? 'H' : p.buyBoxStatus === 'lost' ? (bw && OUR_SELLER_IDS.has(bw) ? 'O' : 'L')
      : p.buyBoxStatus === 'no_buyable' ? 'B' : p.buyBoxStatus === 'no_offer' ? 'N' : '';
    ax[a][1] = u[0]; ax[a][2] = u[1]; ax[a][3] = u[2]; ax[a][4] = u[3];
    // owner 18 Dec 2026 (Add ASIN search): [7] lowest price of ALL sellers incl. shipping (landed), [8] Buy Box landed price - from the last offers read
    const lp = (p.offers || []).map((o) => Number(o.landedPrice) || ((Number(o.price) || 0) + (Number(o.shipping) || 0))).filter((x) => x > 0);
    const bbo = (p.offers || []).find((o) => o.isBuyBoxWinner);
    ax[a][7] = lp.length ? Math.round(Math.min(...lp) * 100) / 100 : null;
    ax[a][8] = bbo ? (Math.round((Number(bbo.landedPrice) || ((Number(bbo.price) || 0) + (Number(bbo.shipping) || 0))) * 100) / 100 || null) : null;
  });
  const ref = dbMain.collection('listingIndex').doc(ACCOUNT_LABEL);
  const prev = await ref.get();
  const nxs = JSON.stringify(nx), axs = JSON.stringify(ax);
  const pd = (prev.exists && prev.data()) || {};
  let lw = pd.lw || null;
  try {   // never stops the listing index itself
    await loadVendorStock();
    const nw = JSON.stringify(lowStockRows(Object.values(SNAP.inventory).filter((i) => i && i.account === ACCOUNT_LABEL), sold, pd, VENDOR_RAW.x, Date.now()));
    if (nw !== pd.lw) await dbMain.collection('aikm_admin').doc('lowStock').set({ a: { [ACCOUNT_LABEL]: nw }, at: Date.now() }, { merge: true });
    lw = nw; console.log(`Low stock: ${JSON.parse(lw).length} product(s) below 5.`);
  } catch (e) { console.warn('Low stock list not saved (next run tries again):', e.message || e); }
  const same = prev.exists && (pd.lw || null) === lw && JSON.stringify(prev.data().skus || {}) === JSON.stringify(skus) && JSON.stringify(prev.data().orders || {}) === JSON.stringify(orders) && prev.data().nx === nxs && prev.data().ax === axs;
  if (same) { console.log(`Listing index unchanged (${Object.keys(skus).length} SKUs).`); return; }
  await ref.set({ account: ACCOUNT_LABEL, skus, orders, nx: nxs, ax: axs, lw, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
  console.log(`Listing index published: ${Object.keys(skus).length} SKUs, ${Object.keys(orders).length} open orders.`);
}

async function run() {
  // Free-quota brake (owner 25 Dec 2026, quota.js): near the SP-API project's free daily limit the syncs slow down instead of
  // running into "Quota exceeded" (which stopped ALL accounts for hours, incl. the stock push).
  const Q = await require('./quota').spapiQuota(db), minute = new Date().getUTCMinutes();
  if (Q.level === 'stop') {
    if (minute >= 15) { console.log('Free quota nearly used up - this run is SKIPPED (one sync per account per hour until 1:30 PM IST).'); return; }
    if (SYNC_MODE === 'full') { SYNC_MODE = 'fast'; process.env.QUOTA_NOFULL = '1'; }
    console.log('Free quota nearly used up - QUICK sync only (stock + orders), full sync waits until the quota resets.');
  } else if (Q.level === 'save') {
    if (SYNC_MODE === 'fast' && minute % 30 >= 15) { console.log('Free quota saver: this quick sync is SKIPPED (every 30 min in saver mode).'); return; }
    FULL_DUE_MS[ACCOUNT_LABEL] = 2 * (FULL_DUE_MS[ACCOUNT_LABEL] || 55 * 60e3);
  }
  await apiGuard.load();
  try { await runSync(); } finally { await apiGuard.save(); await flushActLog(); }
}

async function runSync() {
  if (SYNC_MODE === 'fast' && !process.env.QUOTA_NOFULL) {
    try {
      const m = (await db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_meta`).get()).data() || {};
      const due = FULL_DUE_MS[ACCOUNT_LABEL] || 65 * 60e3, age = m.fullSyncedAt ? Date.now() - m.fullSyncedAt : Infinity;
      if (age > due) { SYNC_MODE = 'full'; console.log(`Last full sync ${Math.round(age / 60e3)} min ago (due every ${due / 60e3} min) - running FULL now.`); }
    } catch (e) { console.warn('Full-sync due check skipped:', e.message || e); }
  }
  console.log(`=== ${SYNC_MODE === 'fast' ? 'QUICK' : 'FULL'} sync for ${ACCOUNT_LABEL} ===`);
  console.log('Step 0: testing basic connectivity (getMarketplaceParticipations)...');
  const test = await spClient.callAPI({ operation: 'getMarketplaceParticipations', endpoint: 'sellers' });
  console.log('Step 0 result:', JSON.stringify(test));
  requestInventoryReport();   // speed: Amazon starts building the listings report now; Step 2 collects it
  // Own seller IDs of ALL accounts (owner 12 Nov 2026, 3rd account Vishal E-Commerce): one shared doc, each account adds itself.
  // Our other accounts are never treated as competitors. 1 read per run (+1 write only when an ID is new).
  try {
    const ref = db.collection(SNAP_COL).doc('ourSellers'), d = await ref.get(), ids = (d.exists && d.data().ids) || {};
    Object.values(ids).forEach((x) => x && OUR_SELLER_IDS.add(x));
    if (process.env.SPAPI_SELLER_ID && ids[ACCOUNT_LABEL] !== process.env.SPAPI_SELLER_ID) {
      await ref.set({ ids: { [ACCOUNT_LABEL]: process.env.SPAPI_SELLER_ID }, names: { [ACCOUNT_LABEL]: process.env.ACCOUNT_NAME || ACCOUNT_LABEL }, at: Date.now() }, { merge: true });
    }
  } catch (e) { console.warn('ourSellers', e.message || e); }

  console.log('Step 0a: loading product-type cache...');
  await loadProductTypeCache();
  await loadFees();

  const sellerId = process.env.SPAPI_SELLER_ID;
  if (sellerId) {
    await applyUserRequests(sellerId, true);
  } else {
    console.log('Step 0b-0f: SPAPI_SELLER_ID not set - skipping all listing write-backs this run.');
  }

  console.log('Step 0g: flagging any pending refund requests for manual action...');
  await flagPendingRefundRequests().catch((e) => console.warn('Skipped flagPendingRefundRequests (sync continues):', e.message || e));

  console.log('Step 1: syncing orders...');
  const orders = await syncOrders();
  if (SYNC_MODE === 'full') await syncOrderFees().catch((e) => console.warn('Order fees skipped (sync continues):', e.message || e));

  console.log('Step 2: syncing inventory...');
  const asinsFromInventory = await syncInventory();

  await verifyMrpPushes().catch((e) => console.warn('MRP check skipped (sync continues):', e.message || e));

  console.log('Step 2b: fetching real product categories for referral fee calc...');
  // Speed-up: category rarely changes - only ask Amazon for ASINs we don't know yet
  // (saves ~0.8 sec per product on every run).
  const knownAsins = new Set(Object.values(skuToAsinMap));
  Object.entries(skuToAsinMap).forEach(([sku, asin]) => { if (!productTypeCache[sku]) knownAsins.delete(asin); });
  const asinsNeedingCategory = asinsFromInventory.filter((a) => !knownAsins.has(a));
  console.log(`Category lookup needed for ${asinsNeedingCategory.length} of ${asinsFromInventory.length} ASINs (rest already known).`);
  const categoriesByAsin = await fetchProductCategories(asinsNeedingCategory);
  console.log('Sample categories:', JSON.stringify(Object.entries(categoriesByAsin).slice(0, 10)));

  const asinToSku = {};
  for (const [sku, asin] of Object.entries(skuToAsinMap)) { asinToSku[asin] = sku; }
  const catBatch = db.batch();
  let catWrites = 0, catSkipped = 0;
  for (const [asin, category] of Object.entries(categoriesByAsin)) {
    for (const sku of Object.keys(skuToAsinMap).filter((k) => skuToAsinMap[k] === asin)) {
      if (productTypeCache[sku] === category) { catSkipped++; continue; }
      catBatch.update(db.collection('spapiInventory').doc(`${ACCOUNT_LABEL}_${sidSafe(sku)}`), { amazonProductType: category });
      snapPatch('inventory', `${ACCOUNT_LABEL}_${sidSafe(sku)}`, { amazonProductType: category });
      productTypeCache[sku] = category;
      catWrites++;
    }
  }
  if (catWrites > 0) await catBatch.commit();
  console.log(`Step 2b done: ${catWrites} category update(s) written, ${catSkipped} unchanged (skipped).`);

  await fetchProductImages().catch((e) => console.warn('Images skipped (sync continues):', e.message || e));

  console.log('Step 2c: checking HSN/tax for changed/new SKUs...');
  // Verify earlier GST/HSN pushes: re-read them from Amazon once (at least 30 min after the push)
  // and mark each as live on Amazon or not.
  const verifySkus = new Set();
  for (const it of Object.values(SNAP.inventory)) {
    const l = it.lastTaxPush;
    if (it.sku && l && l.status === 'applied' && !l.checkedAt && Date.now() - l.at > 30 * 60 * 1000 && !pushedTaxSkus.has(it.sku)) {
      verifySkus.add(it.sku); changedSkus.add(it.sku);
    }
  }
  if (verifySkus.size) console.log(`Step 2c: verifying ${verifySkus.size} earlier GST/HSN push(es) against Amazon...`);
  if (sellerId) {
    const skusNeedingHsn = [...changedSkus];
    if (skusNeedingHsn.length === 0) {
      console.log('Step 2c skipped: no SKU changes detected, HSN/tax data is up to date.');
    } else {
      console.log(`Step 2c running: ${skusNeedingHsn.length} SKU(s) changed or missing HSN — fetching...`);
      const hsnData = await fetchHsnTaxData(sellerId, skusNeedingHsn);
      const hsnBatch = db.batch();
      let hsnWrites = 0;
      for (const [sku, data] of Object.entries(hsnData)) {
        // Amazon can take a few minutes to show a change we just pushed - keep our pushed values for now.
        const pushed = pushedTaxSkus.get(sku);
        const hsnCode = pushed && pushed.hsnCode ? pushed.hsnCode : data.hsnCode;
        const taxCode = pushed && pushed.taxCode ? pushed.taxCode : data.taxCode;
        const cur = SNAP.inventory[`${ACCOUNT_LABEL}_${sidSafe(sku)}`] || {};
        if (cur.hsnCode === hsnCode && cur.taxCode === taxCode) continue;   // nothing new - no write
        if (LEGACY_MIRROR) hsnBatch.set(db.collection('spapiInventory').doc(`${ACCOUNT_LABEL}_${sidSafe(sku)}`), { hsnCode, taxCode }, { merge: true });
        snapPatch('inventory', `${ACCOUNT_LABEL}_${sidSafe(sku)}`, { hsnCode, taxCode });
        hsnWrites++;
      }
      if (hsnWrites > 0 && LEGACY_MIRROR) await hsnBatch.commit();
      let live = 0, notLive = 0;
      for (const sku of verifySkus) {
        const docId = `${ACCOUNT_LABEL}_${sidSafe(sku)}`, it = SNAP.inventory[docId], l = it && it.lastTaxPush;
        if (!l) continue;
        const got = hsnData[sku] || {};
        const okTax = !l.taxCode || got.taxCode === l.taxCode;
        const okHsn = !l.hsnCode || String(got.hsnCode || '').replace(/\D/g, '') === String(l.hsnCode);
        const verified = okTax && okHsn ? 'live' : 'not-live';
        verified === 'live' ? live++ : notLive++;
        snapPatch('inventory', docId, { lastTaxPush: { ...l, checkedAt: Date.now(), verified, seenTaxCode: got.taxCode || null, seenHsnCode: got.hsnCode || null } });
        if (got.taxCode || got.hsnCode) snapPatch('inventory', docId, { taxCode: got.taxCode || null, hsnCode: got.hsnCode || null });
        console.log(`Verify ${sku}: ${verified} (Amazon now tax ${got.taxCode || '-'}, HSN ${got.hsnCode || '-'})`);
      }
      if (verifySkus.size) console.log(`Step 2c: GST/HSN pushes verified - ${live} live on Amazon, ${notLive} not showing.`);
      console.log(`Step 2c done: ${hsnWrites} HSN/tax update(s) written for ${skusNeedingHsn.length} changed SKU(s).`);
    }
  } else {
    console.log('Step 2c skipped: SPAPI_SELLER_ID not set.');
  }

  if (SYNC_MODE === 'full') {
    console.log('Step 3: syncing competitive pricing...');
    await syncCompetitivePricing(asinsFromInventory);
    await maybeUserRequests().catch(() => {});
    // Competitor sales ESTIMATE (owner 26 Dec 2026) - comp-sales.js, 2 reads + 2 writes per full run
    await require('./comp-sales').runCompSales({ db, spClient, SNAP, ACCOUNT_LABEL, SNAP_COL, MARKETPLACE_ID, OUR_SELLER_IDS, myOrders })
      .catch((e) => console.warn('Competitor sales estimate skipped (sync continues):', e.message || e));
  } else console.log('Step 3: quick sync - competitor prices skipped (done in the full sync).');

  console.log('Step 3a: out-of-stock rule (LOTS stock below 10 -> Amazon 0; OMS Guru owns all other stock)...');
  await runCentralInventory(sellerId).catch((e) => console.warn('Central inventory skipped (sync continues):', e.message || e));
  if (CENTRAL_LIVE) console.log('Out-of-stock rule + restock skipped: this account\'s stock is run by the central inventory.');
  else if (SYNC_MODE === 'full') await runStockGuard(sellerId).catch((e) => console.warn('Stock guard skipped (sync continues):', e.message || e));
  await keepVendorStockLive(sellerId).catch((e) => console.warn('Vendor-stock keep-alive skipped (sync continues):', e.message || e));

  console.log('Step 3a1: relist robot ("Not selling" -> new SKU, old SKU deleted)...');
  if (SYNC_MODE === 'full') await refreshFeeEstimates().catch((e) => console.warn('Fee estimates skipped (sync continues):', e.message || e));
  if (SYNC_MODE === 'full') await runRelistRobot(sellerId).catch((e) => console.warn('Relist robot skipped (sync continues):', e.message || e));
  if (SYNC_MODE === 'full' && !PRICE_AUTO) await finishSuggestions().catch((e) => console.warn('Price suggestions summary skipped:', e.message || e));

  console.log('Step 3a2: removing listings that no longer exist on Amazon...');
  await pruneRemovedListings(asinsFromInventory).catch((e) => console.warn('Prune skipped (sync continues):', e.message || e));
  await runNightlyTaxMrpFix().catch((e) => console.warn('Nightly MRP/GST fix skipped (sync continues):', e.message || e));
  await syncAmazonBrands().catch((e) => console.warn('Brands on Amazon skipped (sync continues):', e.message || e));
  await syncSalesRanks().catch((e) => console.warn('Sales ranks skipped (sync continues):', e.message || e));

  console.log('Step 3b: saving compact snapshot for the Amazon page...');
  await writeSnapshot();
  await writeDashSummary().catch((e) => console.warn('Dashboard summary skipped (sync continues):', e.message || e));
  // Payments & Claims (owner 11 Dec 2026): settlement reports -> paid / late / SAFE-T claim per order. Full runs, once a day (pay-recon.js).
  await require('./pay-recon').runPaymentRecon({ spClient, db, dbMain, SNAP, ACCOUNT_LABEL, SNAP_COL, SYNC_MODE, apiGuard })
    .catch((e) => console.warn('Payments & Claims skipped (sync continues):', e.message || e));
  await checkPiiAccess().catch((e) => console.warn('PII check skipped:', e.message || e));
  await publishDeliverByIndex().catch((e) => console.warn('Deliver-by index skipped (sync continues):', e.message || e));
  await writeRtoSource().catch((e) => console.warn('RTO source skipped (sync continues):', e.message || e));
  await publishListingIndex().catch((e) => console.warn('Listing index skipped (sync continues):', e.message || e));

  if (SYNC_MODE === 'fast') { console.log(`Quick sync complete in ${Math.round((Date.now() - RUN_STARTED) / 1000)}s.`); return; }
  // Step 4 (shipping-label API test) runs only on request: it failed 1.2K times (no permission) - owner 28 Oct 2026.
  if (String(process.env.SPAPI_MFN_TEST || '') !== 'on') { console.log('SP-API sync complete.'); return; }
  console.log('Step 4: testing Merchant Fulfillment API access (shipping labels)...');
  try {
    const mfnTest = await spClient.callAPI({
      operation: 'getEligibleShipmentServices', endpoint: 'merchantFulfillment',
      body: {
        ShipmentRequestDetails: {
          AmazonOrderId: orders[0] ? orders[0].AmazonOrderId : '000-0000000-0000000',
          ItemList: [{ OrderItemId: 'TEST', Quantity: 1 }],
          ShipFromAddress: { Name: 'Praso Enterprises', AddressLine1: 'Test Address Line 1', City: 'Delhi', StateOrRegion: 'Delhi', PostalCode: '110001', CountryCode: 'IN', Phone: '9999999999' },
          PackageDimensions: { Length: 10, Width: 10, Height: 10, Unit: 'centimeters' },
          Weight: { Value: 200, Unit: 'grams' },
          ShippingServiceOptions: { DeliveryExperience: 'NoTracking', CarrierWillPickUp: false },
        },
      },
    });
    console.log('Merchant Fulfillment test SUCCESS:', JSON.stringify(mfnTest).slice(0, 500));
  } catch (e) {
    console.warn('Merchant Fulfillment test FAILED:', e.message || e, JSON.stringify(e, Object.getOwnPropertyNames(e)).slice(0, 500));
  }

  console.log('SP-API sync complete.');
}

// Diagnostic: run with mode "debug:<orderId>" to print what Amazon returns for one order (no writes).
async function debugOrder(id) {
  const pick = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => /date|ship|deliver|promise|status|channel|prime|business|replacement|iba|ispu|transparency/i.test(k)));
  const one = await spClient.callAPI({ operation: 'getOrder', endpoint: 'orders', path: { orderId: id } });
  const o = one.payload || one;
  console.log('getOrder keys:', Object.keys(o).join(', '));
  console.log('getOrder dates:', JSON.stringify(pick(o), null, 1));
  const list = await spClient.callAPI({ operation: 'getOrders', endpoint: 'orders', query: { MarketplaceIds: [MARKETPLACE_ID], AmazonOrderIds: [id] } });
  const l = (list.Orders || list.payload?.Orders || [])[0];
  console.log('getOrders keys:', l ? Object.keys(l).join(', ') : 'not found');
  console.log('getOrders dates:', JSON.stringify(pick(l), null, 1));
  await db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_debug`).set({ id, at: Date.now(), getOrderKeys: Object.keys(o), getOrder: JSON.stringify(pick(o)), getOrdersKeys: l ? Object.keys(l) : [], getOrders: JSON.stringify(pick(l)) });
}
async function debugSku(sku) {
  const res = await spClient.callAPI({ operation: 'getListingsItem', endpoint: 'listingsItems', path: { sellerId: process.env.SPAPI_SELLER_ID, sku },
    query: { marketplaceIds: [MARKETPLACE_ID], includedData: ['attributes', 'summaries', 'offers', 'issues'] } });
  const a = res.attributes || {};
  const pick = Object.fromEntries(Object.entries(a).filter(([k]) => /price|mrp|retail|list|offer|skip|tax|fulfil|shipping|condition/i.test(k)));
  console.log('attribute keys:', Object.keys(a).join(', '));
  console.log('price attrs:', JSON.stringify(pick));
  await db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_debug`).set({ sku, at: Date.now(), keys: Object.keys(a), price: JSON.stringify(pick), summaries: JSON.stringify(res.summaries || []).slice(0, 2000), offers: JSON.stringify(res.offers || []).slice(0, 2000), issues: JSON.stringify(res.issues || []).slice(0, 4000) });
}
async function listingCheck(list) {
  const out = {};
  for (const sku of list.split(',').map((x) => x.trim()).filter(Boolean)) {
    try {
      const r = await spClient.callAPI({ operation: 'getListingsItem', endpoint: 'listingsItems', path: { sellerId: process.env.SPAPI_SELLER_ID, sku },
        query: { marketplaceIds: [MARKETPLACE_ID], includedData: ['summaries', 'offers', 'issues'] } });
      const sm = (r.summaries || [])[0] || {};
      out[sku] = { status: sm.status || [], offers: (r.offers || []).length, errors: (r.issues || []).filter((x) => (x.severity || '').toUpperCase() === 'ERROR').map((x) => x.message) };
    } catch (e) { out[sku] = { error: e.message || String(e) }; }
  }
  console.log('Listing check:', JSON.stringify(out));
  await db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_debug`).set({ sku: 'check', at: Date.now(), check: JSON.stringify(out).slice(0, 9000) });
}
// owner 22 Dec 2026 "show minimum order quantity if applied on any ASIN": read-only - is MOQ visible in the Listings API?
// Prints every attribute / offer field mentioning order / quantity / minimum, and the product type's schema properties that do.
async function moqCheck(list) {
  const seen = {};
  for (let sku of list.split(',').map((x) => x.trim()).filter(Boolean)) {
    if (/^B0[A-Z0-9]{8}$/.test(sku)) {   // an ASIN: our SKU for it + Amazon's offers / catalogue, raw
      const asin = sku;
      try { const o = await spClient.callAPI({ operation: 'getItemOffers', endpoint: 'productPricing', path: { Asin: asin }, query: { MarketplaceId: MARKETPLACE_ID, ItemCondition: 'New' } });
        const t = JSON.stringify(o); console.log('MOQ', asin, 'OFFERS-RAW', t.slice(0, 3000)); console.log('MOQ', asin, 'offers mention min/quantity:', (t.match(/"[A-Za-z]*(Minimum|Quantity|minimum|quantity)[A-Za-z]*"\s*:\s*[^,}]*/g) || []).join(' | ')); } catch (e) { console.log('MOQ', asin, 'offers error', e.message || e); }
      try { const c = await spClient.callAPI({ operation: 'getCatalogItem', endpoint: 'catalogItems', options: { version: '2022-04-01' }, path: { asin }, query: { marketplaceIds: [MARKETPLACE_ID], includedData: ['attributes', 'summaries', 'dimensions'] } });
        Object.entries(c.attributes || {}).filter(([k]) => /weight/i.test(k)).forEach(([k, v]) => console.log('MOQ', asin, 'WEIGHT', k, JSON.stringify(v).slice(0, 300)));
        console.log('MOQ', asin, 'DIMENSIONS', JSON.stringify(c.dimensions || []).slice(0, 700));
        const ca = c.attributes || {}; console.log('MOQ', asin, 'CATALOG keys', Object.keys(ca).join(','));
        Object.entries(ca).filter(([k]) => /order|quant|minim|moq/i.test(k)).forEach(([k, v]) => console.log('MOQ', asin, 'CAT', k, JSON.stringify(v).slice(0, 300))); } catch (e) { console.log('MOQ', asin, 'catalog error', e.message || e); }
      try { const sr = await spClient.callAPI({ operation: 'searchListingsItems', endpoint: 'listingsItems', path: { sellerId: process.env.SPAPI_SELLER_ID },
          query: { marketplaceIds: [MARKETPLACE_ID], identifiers: [asin], identifiersType: 'ASIN', includedData: ['summaries'] } });
        const it = (sr.items || [])[0]; if (!it) { console.log('MOQ', asin, 'no SKU of ours'); continue; } sku = it.sku; console.log('MOQ', asin, 'our SKU', sku); } catch (e) { console.log('MOQ', asin, 'search error', e.message || e); continue; }
    }
    try {
      const r = await spClient.callAPI({ operation: 'getListingsItem', endpoint: 'listingsItems', path: { sellerId: process.env.SPAPI_SELLER_ID, sku },
        query: { marketplaceIds: [MARKETPLACE_ID], includedData: ['summaries', 'attributes', 'offers', 'fulfillmentAvailability'] } });
      const at = r.attributes || {}, pt = ((r.summaries || [])[0] || {}).productType;
      console.log('MOQ', sku, 'type', pt, 'attrKeys', Object.keys(at).join(','));
      Object.entries(at).filter(([k]) => /order|quant|minim|moq|pack/i.test(k)).forEach(([k, v]) => console.log('MOQ', sku, 'ATTR', k, JSON.stringify(v).slice(0, 400)));
      console.log('MOQ', sku, 'OFFERS', JSON.stringify(r.offers || []).slice(0, 600), 'FA', JSON.stringify(r.fulfillmentAvailability || []).slice(0, 300));
      if (pt && !seen[pt]) { seen[pt] = 1;
        const d = await spClient.callAPI({ operation: 'getDefinitionsProductType', endpoint: 'productTypeDefinitions', path: { productType: pt },
          query: { marketplaceIds: [MARKETPLACE_ID], sellerId: process.env.SPAPI_SELLER_ID, requirements: 'LISTING_OFFER_ONLY', locale: 'en_IN' } });
        const url = d.schema && d.schema.link && d.schema.link.resource; let props = [];
        if (url) { const j = await (await fetch(url)).json(); props = Object.keys(j.properties || {}); }
        console.log('MOQ SCHEMA', pt, props.filter((k) => /order|quant|minim|moq/i.test(k)).join(','), '| all', props.length);
      }
    } catch (e) { console.log('MOQ', sku, 'error', e.message || e); }
  }
}
async function restrictionCheck(list) {
  const out = {};
  for (const asin of list.split(',').map((x) => x.trim()).filter(Boolean)) {
    try {
      const r = await spClient.callAPI({ operation: 'getListingsRestrictions', endpoint: 'listingsRestrictions',
        query: { asin, sellerId: process.env.SPAPI_SELLER_ID, marketplaceIds: [MARKETPLACE_ID], conditionType: 'new_new' } });
      out[asin] = (r.restrictions || []).map((x) => (x.reasons || []).map((y) => y.reasonCode + ': ' + (y.message || '')).join(' / ') || 'restricted');
    } catch (e) { out[asin] = 'error: ' + (e.message || e); }
    await new Promise((r) => setTimeout(r, 1200));
  }
  console.log('Restriction check:', JSON.stringify(out));
  await db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_debug`).set({ sku: 'restrictions', at: Date.now(), check: JSON.stringify(out).slice(0, 9000) });
}
// Test for one SKU: "setprice:SKU=PRICE" - sends the price the same way as the page's price push, waits,
// then reads the listing back (status / offers / errors) into spapiSnapshots/<account>_debug.
async function setPriceTest(arg) {
  const [sku, p] = arg.split('='); const price = Number(p), sellerId = process.env.SPAPI_SELLER_ID;
  const productType = await productTypeFor(sellerId, sku.trim());
  const res = await spClient.callAPI({ operation: 'patchListingsItem', endpoint: 'listingsItems', options: { version: '2021-08-01' }, path: { sellerId, sku: sku.trim() },
    query: { marketplaceIds: [MARKETPLACE_ID] },
    body: { productType, patches: [{ op: 'replace', path: '/attributes/purchasable_offer',
      value: [{ marketplace_id: MARKETPLACE_ID, currency: 'INR', audience: 'ALL', our_price: [{ schedule: [{ value_with_tax: price }] }] }] }] } });
  console.log('Price patch:', JSON.stringify(res).slice(0, 800));
  await new Promise((r) => setTimeout(r, 120000));
  const r = await spClient.callAPI({ operation: 'getListingsItem', endpoint: 'listingsItems', path: { sellerId, sku: sku.trim() },
    query: { marketplaceIds: [MARKETPLACE_ID], includedData: ['summaries', 'offers', 'issues'] } });
  const out = { patch: res, status: ((r.summaries || [])[0] || {}).status, offers: r.offers, issues: r.issues };
  console.log('After 2 min:', JSON.stringify(out).slice(0, 2000));
  await db.collection(SNAP_COL).doc(`${ACCOUNT_LABEL}_debug`).set({ sku: 'setprice', at: Date.now(), check: JSON.stringify(out).slice(0, 9000) });
}
// Read-only (owner 7 Dec 2026, "Not selling - after relisting it always shows the same ASIN"): what Amazon's offer + catalog APIs say per ASIN.
async function offersCheck(list) {
  for (const asin of String(list).split(',').map((s) => s.trim()).filter(Boolean)) {
    const out = { asin };
    try { const r = await spClient.callAPI({ operation: 'getItemOffers', endpoint: 'productPricing', path: { Asin: asin }, query: { MarketplaceId: MARKETPLACE_ID, ItemCondition: 'New' } });
      const p = r.payload || r; out.status = p.status; out.summary = p.Summary && { total: p.Summary.TotalOfferCount, n: p.Summary.NumberOfOffers, bb: p.Summary.BuyBoxPrices };
      out.offers = (p.Offers || []).map((o) => [o.SellerId === process.env.SPAPI_SELLER_ID ? 'US' : 'other', o.ListingPrice && o.ListingPrice.Amount, o.IsBuyBoxWinner ? 'BB' : '', o.IsFulfilledByAmazon ? 'FBA' : '']);
    } catch (e) { out.offersErr = e.message || String(e); }
    try { const c = await spClient.callAPI({ operation: 'getCatalogItem', endpoint: 'catalogItems', path: { asin }, query: { marketplaceIds: [MARKETPLACE_ID], includedData: ['summaries', 'relationships'] }, options: { version: '2022-04-01' } });
      out.catalog = { title: (((c.summaries || [])[0] || {}).itemName || '').slice(0, 60), rel: JSON.stringify(c.relationships || []).slice(0, 300) };
    } catch (e) { out.catalogErr = e.message || String(e); }
    console.log('OFFERSCHECK', JSON.stringify(out));
    await new Promise((r) => setTimeout(r, 2500));
  }
}
// Read-only: print every Finance event group of the last 90 days (amounts + dates only) to compare with Seller Central's Payments page.
async function balanceCheck() {
  let tok = null, n = 0;
  do {
    const q = tok ? { NextToken: tok } : { FinancialEventGroupStartedAfter: new Date(Date.now() - 90 * 864e5).toISOString(), MaxResultsPerPage: 100 };
    const res = await spClient.callAPI({ operation: 'listFinancialEventGroups', endpoint: 'finances', query: q });
    const p = res.payload || res;
    (p.FinancialEventGroupList || []).forEach((g) => { n++; console.log('BALGROUP', JSON.stringify({ st: g.ProcessingStatus, fts: g.FundTransferStatus, start: g.FinancialEventGroupStart, end: g.FinancialEventGroupEnd,
      ftd: g.FundTransferDate, orig: g.OriginalTotal, conv: g.ConvertedTotal, beg: g.BeginningBalance, tail: g.AccountTail ? 'yes' : '', trace: g.TraceId ? 'yes' : '' })); });
    tok = p.NextToken || null;
  } while (tok && n < 500);
  console.log('BALGROUPS', n);
  // Deferred money (owner 9 Dec 2026: Seller Central total balance Rs 11.17 lakh vs open groups ~0) - Finances 2024-06-19 listTransactions.
  for (const status of ['DEFERRED', 'DEFERRED_RELEASED']) {
    let nt = null, pages = 0, cnt = 0, sum = 0; const byType = {}, byReason = {}, byMat = {};
    try {
      do {
        const q = nt ? { nextToken: nt } : { postedAfter: new Date(Date.now() - 90 * 864e5).toISOString(), marketplaceId: MARKETPLACE_ID, transactionStatus: status };
        const res = await spClient.callAPI({ operation: 'listTransactions', endpoint: 'finances', path: {}, query: q, options: { version: '2024-06-19' } });
        const p = res.payload || res;
        (p.transactions || []).forEach((t) => {
          cnt++; const a = Number(t.totalAmount && t.totalAmount.currencyAmount) || 0; sum += a;
          byType[t.transactionType] = Math.round(((byType[t.transactionType] || 0) + a) * 100) / 100;
          const dc = (t.contexts || []).find((c) => c.deferralReason || c.maturityDate) || {};
          const r = dc.deferralReason || '-'; byReason[r] = Math.round(((byReason[r] || 0) + a) * 100) / 100;
          const m = String(dc.maturityDate || '').slice(0, 10) || '-'; byMat[m] = Math.round(((byMat[m] || 0) + a) * 100) / 100;
          if (cnt <= 2) console.log('TXSAMPLE', status, JSON.stringify({ type: t.transactionType, status: t.transactionStatus, posted: t.postedDate, amt: t.totalAmount, desc: t.description, ctx: (t.contexts || []).map((c) => ({ k: c.contextType, r: c.deferralReason, m: c.maturityDate })) }));
        });
        nt = p.nextToken || null; pages++;
        await new Promise((r) => setTimeout(r, 2100));
      } while (nt && pages < 60);
      console.log('TXSUM', status, JSON.stringify({ cnt, sum: Math.round(sum * 100) / 100, pages, more: !!nt, byType, byReason, byMat }));
    } catch (e) { console.log('TXSUM', status, 'error', e.message || e); }
  }
}
if (/^balancecheck$/i.test(process.env.SYNC_MODE || '')) { balanceCheck().then(() => process.exit(0)).catch((e) => { console.error('check failed:', e.message || e); process.exit(1); }); }
else if (/^offerscheck:/i.test(process.env.SYNC_MODE || '')) { offersCheck(process.env.SYNC_MODE.slice(12)).then(() => process.exit(0)).catch((e) => { console.error('check failed:', e.message || e); process.exit(1); }); }
else if (/^setprice:/i.test(process.env.SYNC_MODE || '')) { setPriceTest(process.env.SYNC_MODE.slice(9)).then(() => process.exit(0)).catch((e) => { console.error('setprice failed:', e.message || e); process.exit(1); }); }
else if (/^moqcheck:/i.test(process.env.SYNC_MODE || '')) { moqCheck(process.env.SYNC_MODE.slice(9)).then(() => process.exit(0)).catch((e) => { console.error('check failed:', e.message || e); process.exit(1); }); }
else if (/^restrictions:/i.test(process.env.SYNC_MODE || '')) { restrictionCheck(process.env.SYNC_MODE.slice(13)).then(() => process.exit(0)).catch((e) => { console.error('check failed:', e.message || e); process.exit(1); }); }
else if (/^listingcheck:/i.test(process.env.SYNC_MODE || '')) { listingCheck(process.env.SYNC_MODE.slice(13)).then(() => process.exit(0)).catch((e) => { console.error('check failed:', e.message || e); process.exit(1); }); }
else if (/^relistpreview:/i.test(process.env.SYNC_MODE || '')) { relistPreview(process.env.SYNC_MODE.slice(14).trim()).then(() => process.exit(0)).catch((e) => { console.error('relist preview failed:', e.message || e); process.exit(1); }); }
else if (/^debugsku:/i.test(process.env.SYNC_MODE || '')) { debugSku(process.env.SYNC_MODE.slice(9).trim()).then(() => process.exit(0)).catch((e) => { console.error('debug failed:', e.message || e); process.exit(1); }); }
else {
const DEBUG_ID = /^debug:/i.test(process.env.SYNC_MODE || '') ? process.env.SYNC_MODE.slice(6).trim() : null;
if (DEBUG_ID) debugOrder(DEBUG_ID).then(() => process.exit(0)).catch((e) => { console.error('debug failed:', e.message || e); process.exit(1); });
else run().catch((err) => {
  console.error('spapi-sync failed:', err.message || err);
  console.error('Full error details:', JSON.stringify(err, Object.getOwnPropertyNames(err), 2));
  process.exit(1);
});
}
