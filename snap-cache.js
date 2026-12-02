/**
 * Download saver (2 Dec 2026): robots that read the Amazon snapshot chunks (orders / inventory) used to download them ALL every run
 * (Sasta Store orders alone ~17 MB; tools/overdue-check.js did it hourly for 5 accounts = ~0.7 GB/day billed by Google).
 * readSnapKind(db, account, kind) reads the meta doc, then downloads only chunks whose hash (meta.hashes, written by spapi-sync since 27 Nov)
 * differs from the copy kept in .cache/snap-chunks.json (restored/saved by the workflow via GitHub cache). Returns the items array.
 */
const fs = require('fs');
const FILE = '.cache/snap-chunks.json';
let store = null;
function load() { if (!store) { try { store = JSON.parse(fs.readFileSync(FILE, 'utf8')) || {}; } catch (e) { store = {}; } } return store; }
function save() { try { fs.mkdirSync('.cache', { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(store)); } catch (e) { /* ignore */ } }
async function readSnapKind(db, acct, kind, metaData) {
  const col = db.collection('spapiSnapshots'), c = load();
  let md = metaData; if (!md) { const m = await col.doc(`${acct}_meta`).get(); md = m.exists ? m.data() : null; }
  if (!md || !md.run) return [];
  const n = (md.chunks || {})[kind] || 0, hashes = (md.hashes || {})[kind] || [], out = [];
  const need = [];
  for (let i = 0; i < n; i++) {
    const id = `${acct}_${kind}_${md.run}_${i}`, h = hashes[i];
    if (h && c[id] && c[id].h === h) out.push(...c[id].items); else need.push(i);
  }
  let down = 0;
  for (let k = 0; k < need.length; k += 25) {
    const refs = need.slice(k, k + 25).map((i) => col.doc(`${acct}_${kind}_${md.run}_${i}`));
    (await db.getAll(...refs)).forEach((d, j) => {
      if (!d.exists) return;
      const items = d.get('items') || [], i = need[k + j], h = hashes[i]; down++;
      out.push(...items);
      if (h) c[d.id] = { h, items };
    });
  }
  // drop cached chunks of this account/kind that are no longer in use
  const keep = new Set(Array.from({ length: n }, (_, i) => `${acct}_${kind}_${md.run}_${i}`));
  Object.keys(c).forEach((id) => { if (id.startsWith(`${acct}_${kind}_`) && !keep.has(id)) delete c[id]; });
  save();
  console.log(`snapshot ${acct}/${kind}: ${n} chunks, ${down} downloaded, ${n - down} from saved copy`);
  return out;
}
module.exports = { readSnapKind };
