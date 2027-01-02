try { require('./fb-meter'); } catch (e) {} // Firebase usage meter (counts only)
// OMS Guru -> Firebase Firestore sync
// Pulls "Export Data" (last N days of orders) from client.omsguru.com and
// writes them into the same Firestore project the Dalbhaat Admin Console reads from.
// Runs via plain HTTP (no browser) so it's fast and cheap enough for a 15-min cron.
//
// FREE-TIER FIX: only rewrites a chunk if its contents actually changed
// (compared by hash), instead of deleting and rewriting everything every run.

const AdmZip = require('adm-zip');
const { parse } = require('csv-parse/sync');
const admin = require('firebase-admin');
const crypto = require('crypto');

const EMAIL = process.env.OMS_EMAIL;
const PASSWORD = process.env.OMS_PASSWORD;
const DAYS_BACK = parseInt(process.env.OMS_DAYS_BACK || '15', 10);
// Archive mode (oms-archive.yml): saves a longer window of SHIPPED orders to aikm_admin/<OMS_ARCHIVE_DOC>
// for Auto sale bills. It never touches the live omsOrders data or any other job.
const ARCHIVE_DOC = (process.env.OMS_ARCHIVE_DOC || '').trim();
// Returns only (oms-returns.yml): reads just the returns accepted in the last days, any order age. 'check' = prints counts, saves nothing.
const RETURNS_ONLY = (process.env.OMS_RETURNS_ONLY || '').trim();
const BASE = 'https://client.omsguru.com';

// Reduces the chance of being flagged as a bot and served a different/degraded
// page (which looks exactly like "the form keeps changing" but really means the
// site quietly detected automated traffic). Applied to every request below.
const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
};

if (!EMAIL || !PASSWORD) {
  console.error('Missing OMS_EMAIL / OMS_PASSWORD env vars.');
  process.exit(1);
}

// ---------- tiny cookie jar ----------
let cookieJar = {};
function updateCookies(res) {
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const sc of setCookies) {
    const [pair] = sc.split(';');
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    cookieJar[pair.slice(0, idx).trim()] = pair.slice(idx + 1);
  }
}
function cookieHeader() {
  return Object.entries(cookieJar).map(([k, v]) => `${k}=${v}`).join('; ');
}

function fmtDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function login() {
  let res = await fetch(BASE + '/login', { redirect: 'manual', headers: { ...BROWSER_HEADERS } });
  updateCookies(res);

  const body = new URLSearchParams({
    '_method': 'POST',
    'data[Client][email]': EMAIL,
    'data[Client][password]': PASSWORD,
    'data[Client][otp]': '',
    'data[Client][remember_me]': '0',
  });

  res = await fetch(BASE + '/login', {
    method: 'POST',
    headers: {
      ...BROWSER_HEADERS,
      'Content-Type': 'application/x-www-form-urlencoded',
      'Cookie': cookieHeader(),
      'Referer': BASE + '/login',
    },
    body: body.toString(),
    redirect: 'manual',
  });
  updateCookies(res);

  if (res.status !== 302) {
    throw new Error(`Login did not redirect as expected (status ${res.status}). Credentials may be wrong, or OMS Guru added an OTP/captcha step.`);
  }
}

async function requestExport(daysBack, endDaysAgo = 0) {
  let res = await fetch(BASE + '/reports/export_data', { headers: { ...BROWSER_HEADERS, 'Cookie': cookieHeader() } });
  updateCookies(res);
  let html = await res.text();
  let csrf = html.match(/name="data\[Invoice\]\[oms_token\]" value="([^"]+)"/)?.[1];
  // Fallback: OMS Guru's export form markup may have changed — look for ANY hidden
  // input whose name mentions "token", regardless of the exact field name used.
  if (!csrf) {
    csrf = html.match(/name="([^"]*[Tt]oken[^"]*)"\s+value="([^"]+)"/)?.[2];
  }
  if (!csrf) {
    // Still nothing — print the part of the page around "token" so we can see
    // exactly what changed and fix the pattern precisely next time.
    const idx = html.toLowerCase().indexOf('token');
    const snippet = idx !== -1 ? html.slice(Math.max(0, idx - 200), idx + 400) : html.slice(0, 600);
    console.log('DEBUG — could not find CSRF token. Nearby HTML:\n' + snippet);
    throw new Error('Could not find CSRF token on export page — OMS Guru may have changed its form.');
  }

  const end = new Date();
  end.setDate(end.getDate() - endDaysAgo);
  const start = new Date(end);
  start.setDate(start.getDate() - daysBack);

  const body = new URLSearchParams({
    '_method': 'POST',
    'data[Invoice][oms_token]': csrf,
    'data[Invoice][order_date_start]': fmtDate(start),
    'data[Invoice][order_date_end]': fmtDate(end),
    'data[Invoice][invoice_date_start]': '',
    'data[Invoice][invoice_date_end]': '',
    'data[Invoice][return_date_start]': '',
    'data[Invoice][return_date_end]': '',
    'data[Invoice][company_id]': '0',
    'data[Invoice][channel_company_id]': '0',
    'data[Invoice][warehouse_id]': '0',
    'data[Invoice][product_category_id]': '0',
  });

  res = await fetch(BASE + '/reports/export_data', {
    method: 'POST',
    headers: {
      ...BROWSER_HEADERS,
      'Content-Type': 'application/x-www-form-urlencoded',
      'Cookie': cookieHeader(),
      'Referer': BASE + '/reports/export_data',
    },
    body: body.toString(),
  });
  updateCookies(res);
  html = await res.text();

  if (!html.includes('queued successfully')) {
    // Fallback: OMS Guru may have reworded the confirmation message — try a couple
    // of other likely phrasings before giving up.
    const altPhrases = ['queued', 'export request', 'has been generated', 'will be emailed', 'processing your request'];
    const foundAlt = altPhrases.some(p => html.toLowerCase().includes(p));
    if (!foundAlt) {
      const idx = html.toLowerCase().indexOf('export');
      const snippet = idx !== -1 ? html.slice(Math.max(0, idx - 200), idx + 500) : html.slice(0, 700);
      console.log('DEBUG — export confirmation not recognized. Nearby HTML:\n' + snippet);
      throw new Error('Export was not queued — OMS Guru may have changed the export form.');
    }
    console.log('NOTE: exact phrase "queued successfully" not found, but a similar confirmation phrase was — continuing.');
  }

  // Try the exact match first (in case it still works).
  let m = html.match(
    /href="(https:\/\/client\.omsguru\.com\/orders\/download\/\d+)"[^>]*>\s*<i[^>]*><\/i>\s*<span class="content"><strong>Click to download the exported orders/
  );
  // Fallback: OMS Guru's page markup may have changed slightly — just look for ANY
  // link to the download endpoint, regardless of the surrounding icon/span structure.
  if (!m) {
    m = html.match(/href="(https:\/\/client\.omsguru\.com\/orders\/download\/\d+)"/);
  }
  if (!m) {
    // Still nothing — print the part of the page around "download" so we can see
    // exactly what changed and fix the pattern precisely next time.
    const idx = html.toLowerCase().indexOf('download');
    const snippet = idx !== -1 ? html.slice(Math.max(0, idx - 200), idx + 400) : html.slice(0, 600);
    console.log('DEBUG — could not find download link. Nearby HTML:\n' + snippet);
    throw new Error('Could not find the export download link in the response.');
  }
  return m[1];
}

// OMS Guru's page shows the PREVIOUS export until the new one is ready. Every file has its own download number: note the numbers before asking, then
// wait for a new number (31 Dec 2026). PDFs (labels / picklists made by staff at the same moment) and files that fail ok(rows) are skipped. null = not ready in time.
const exportIds = (html) => [...new Set([...html.matchAll(/\/orders\/download\/(\d+)/g)].map((m) => m[1]))];
async function exportPageIds() {
  const res = await fetch(BASE + '/reports/export_data', { headers: { ...BROWSER_HEADERS, 'Cookie': cookieHeader() } }); updateCookies(res);
  return exportIds(await res.text());
}
async function freshExport(ask, ok, maxMs = 120000) {
  const skip = new Set(await exportPageIds()); await ask(); const t0 = Date.now(), seen = {};
  while (Date.now() - t0 < maxMs) {
    await new Promise((r) => setTimeout(r, 6000));
    for (const id of (await exportPageIds()).filter((x) => !skip.has(x))) {
      const res = await fetch(`${BASE}/orders/download/${id}`, { headers: { ...BROWSER_HEADERS, 'Cookie': cookieHeader() }, redirect: 'follow' });
      const ct = res.headers.get('content-type') || '';
      seen[id] = ct.split(';')[0]; if (ct.includes('html')) continue;                                  // not ready yet
      if (ct.includes('pdf')) { skip.add(id); continue; }
      let rows; try { rows = parseOrders(Buffer.from(await res.arrayBuffer())).map(slimOrder); } catch (e) { skip.add(id); continue; }
      if (ok(rows)) { console.log(`New export file after ${Math.round((Date.now() - t0) / 1000)} s (${rows.length} rows).`); return rows; }
      console.log(`Skipped another export file (${rows.length} rows, ${rows.filter((o) => toIso(o.returnDate)).length} with a return date, order days ${rows.map((o) => toIso(o.orderDate)).filter(Boolean).sort().filter((x, i, l) => !i || i === l.length - 1).join(' to ')}).`); skip.add(id);
    }
  }
  console.log(`No new export in ${Math.round(maxMs / 1000)} s. New files seen: ${Object.values(seen).join(', ') || 'none'}.`);
  return null;
}

async function pollAndDownload(url, tries = 30, delayMs = 6000) {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(url, { headers: { ...BROWSER_HEADERS, 'Cookie': cookieHeader() }, redirect: 'follow' });
    const ct = res.headers.get('content-type') || '';
    const cd = res.headers.get('content-disposition') || '';
    // Larger order volumes mean a bigger export file, which can take OMS Guru longer
    // to generate — wait up to 3 minutes (was 1 minute) before giving up. Also accept
    // a Content-Disposition: attachment header as a second sign the file is ready,
    // in case OMS Guru serves it with a content-type this check doesn't recognize.
    if (ct.includes('zip') || ct.includes('octet-stream') || cd.includes('attachment')) {
      return Buffer.from(await res.arrayBuffer());
    }
    if (i > 0 && i % 5 === 0) {
      console.log(`Still waiting for export file... (${i * delayMs / 1000}s elapsed, content-type so far: "${ct}")`);
    }
    await new Promise((r) => setTimeout(r, delayMs));
  }
  throw new Error('Export file never became ready for download (timed out after ' + (tries * delayMs / 1000) + 's).');
}

function parseOrders(buf) {
  const zip = new AdmZip(buf);
  const csvEntry = zip.getEntries().find((e) => e.entryName.toLowerCase().endsWith('.csv'));
  if (!csvEntry) throw new Error('No CSV file found inside the export zip.');
  const csvText = zip.readAsText(csvEntry);
  return parse(csvText, { columns: true, skip_empty_lines: true });
}

function cleanId(v) {
  return (v || '').toString().replace(/^`+/, '').trim();
}
// Matches a column name loosely (ignoring case/extra spaces) in case OMS Guru's
// exact header text has slight variations from what's hardcoded below.
function findField(row, candidates) {
  const keys = Object.keys(row);
  for (const candidate of candidates) {
    const norm = candidate.trim().toLowerCase();
    const match = keys.find(k => k.trim().toLowerCase() === norm);
    if (match && row[match]) return row[match];
  }
  return '';
}

// Strips a trailing time component like " 3:12:28 PM" from OMS Guru's
// "August 18, 2026 3:12:28 PM" style dates, keeping just the date part.
function dateOnly(str) {
  if (!str) return '';
  return String(str).replace(/\s+\d{1,2}:\d{2}(:\d{2})?\s*[AP]M\s*$/i, '').trim();
}

function slimOrder(row) {
  return {
    orderDate: dateOnly(row['Order Date'] || ''),
    slaDate: dateOnly(findField(row, ['SLA Date', 'Sla Date', 'SLA', 'Delivery SLA', 'SLA Delivery Date'])),
    invoiceNumber: cleanId(row['Invoice Number']),
    channelOrderId: cleanId(row['Channel Order Id']),
    channelSubOrderId: cleanId(row['Channel Sub Order Id']),
    buyerName: row['Buyer Name'] || '',
    buyerCity: row['Buyer City'] || '',
    buyerState: row['Buyer State'] || '',
    buyerPincode: row['Buyer Pin Code'] || '',
    buyerPhone: row['Buyer Phone'] || '',
    sku: row['Product Sku Code'] || '',
    asin: findField(row, ['ASIN', 'Asin', 'Extra Field', 'Product Asin']),
    productName: row['Product Name'] || '',
    channel: row['Channel Name'] || '',
    channelId: String(row['Channel Id'] || '').trim(),
    category: row['Category Name'] || '',
    price: row['Selling Price Per Item'] || '',
    qty: row['Qty'] || '',
    total: row['Total'] || '',
    profit: row['Expected Profit'] || row['Exp. Profit'] || row['Net Profit'] || 0,
    cogs: row['Cost of Goods'] || row['Cost of Goods Unit'] || 0,
    mobile: row['Buyer Phone'] || '',
    orderType: row['Order Type'] || '',
    status: row['Order Status'] || '',
    awb: cleanId(row['Shipment Tracker']),
    courier: row['Shipping Company'] || '',
    deliveryDate: row['Delivery Date'] || '',
    shipmentDate: row['Shipment Date'] || '',
    paymentReceived: row['Payment Received'] || '',
    returnReason: row['Return Reason'] || '',
    returnDate: row['Return Date'] || '',
    warehouse: row['Warehouse Name'] || '',
    // Address + invoice details — used by the console's NimbusPost bulk-upload file
    buyerAddress1: row['Buyer Address1'] || '',
    buyerAddress2: row['Buyer Address2'] || '',
    buyerEmail: row['Buyer Email'] || '',
    codCollectible: row['COD Collectible'] || '',
    shippingCharge: row['Shipping Charge Per Item'] || '',
    hsn: row['Hsn Code'] || '',
    taxRate: row['Tax Rate'] || '',
  };
}

function hashChunk(chunk) {
  return crypto.createHash('md5').update(JSON.stringify(chunk)).digest('hex');
}

async function pushToFirestore(orders, docName = 'omsOrders') {
  const svcJson = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!svcJson) throw new Error('Missing FIREBASE_SERVICE_ACCOUNT env var (paste the service account JSON as a secret).');

  const svcAccount = JSON.parse(svcJson);
  if (!admin.apps.length) {
    admin.initializeApp({ credential: admin.credential.cert(svcAccount) });
  }
  const db = admin.firestore();

  const CHUNK_SIZE = docName === 'omsOrders' ? 400 : 1500;
  const chunksRef = db.collection('aikm_admin').doc(docName).collection('chunks');

  // Read existing chunk hashes so unchanged chunks aren't rewritten every run.
  // Download saver (15 Nov 2026): only the small 'hash' field is downloaded, not every order of every chunk (Google bills downloads).
  const existingSnap = await chunksRef.select('hash').get();
  const existingHashes = {};
  existingSnap.forEach((doc) => { existingHashes[doc.id] = doc.data().hash; });
  const existingIds = new Set(existingSnap.docs.map((d) => d.id));
  const usedIds = new Set();

  let chunkIndex = 0;
  let written = 0, unchanged = 0;

  // Download saver #2 (18 Nov 2026): chunks by ORDER DAY instead of by position. A new order used to shift every order after it into the
  // next chunk, so one new order rewrote ~all 22 chunks and every open Console tab / robot downloaded them all (~0.7 GB/day).
  // Now an order always lives in its own day's chunk(s), so a new order or a status change rewrites only small docs.
  // Download saver #3 (13 Dec 2026, Google billed ~0.45 GB/day on this project): inside a day the orders were SORTED and cut into
  // parts of 250 (~200 KB). A new order lands in the middle of that sort, so it shifted every later order into the next part and
  // rewrote several 200 KB docs - which every open Console tab then downloaded again, every 10 minutes.
  // Now each order goes into a FIXED bucket of its day (`d_<YYYYMMDD>_<bucket>`, bucket = hash of the order key % DAY_BUCKETS), so
  // one changed order rewrites exactly ONE small doc (~50 KB) and nothing else moves. Consumers just flatten all chunk docs.
  // 19 Dec 2026: 12 buckets x 16 days = ~192 docs, and every robot/tab that loads the orders reads them all,
  // which pushed the OMS project over its 50,000 free READS a day (billed 15-19 Dec). 6 buckets keeps most of
  // the download saving (one changed order rewrites ~90 KB, not 200 KB) at half the read count.
  const DAY_BUCKETS = 6;
  const chunkList = [];
  if (docName === 'omsOrders') {
    const key = (o) => `${o.channelOrderId || ''}|${o.channelSubOrderId || ''}|${o.sku || ''}|${o.invoiceNumber || ''}`;
    const bucketOf = (o) => parseInt(crypto.createHash('md5').update(key(o)).digest('hex').slice(0, 6), 16) % DAY_BUCKETS;
    const byDay = {};
    for (const o of orders) {
      const d = (toIso(o.orderDate) || '0000-00-00').replace(/-/g, '');
      const b = bucketOf(o);
      ((byDay[d] = byDay[d] || {})[b] = byDay[d][b] || []).push(o);
    }
    for (const d of Object.keys(byDay).sort()) {
      for (let b = 0; b < DAY_BUCKETS; b++) {
        const list = (byDay[d][b] || []).sort((a, b2) => (key(a) < key(b2) ? -1 : key(a) > key(b2) ? 1 : 0));
        if (list.length) chunkList.push({ id: `d_${d}_${b}`, chunk: list });
      }
    }
  } else {
    for (let i = 0; i < orders.length; i += CHUNK_SIZE) chunkList.push({ id: `chunk_${chunkList.length}`, chunk: orders.slice(i, i + CHUNK_SIZE) });
  }

  for (const { id, chunk } of chunkList) {
    usedIds.add(id);
    const hash = hashChunk(chunk);
    if (existingHashes[id] !== hash) {
      await chunksRef.doc(id).set({ orders: chunk, hash });
      written++;
    } else {
      unchanged++;
    }
    chunkIndex++;
  }

  // Remove leftover chunk docs from a previous run that are no longer needed
  // (e.g. order count shrank so there are fewer chunks now).
  const batchDelete = db.batch();
  let deletes = 0;
  existingIds.forEach((id) => {
    if (!usedIds.has(id)) {
      batchDelete.delete(chunksRef.doc(id));
      deletes++;
    }
  });
  if (deletes) await batchDelete.commit();

  await db.collection('aikm_admin').doc(docName).set({
    lastSynced: admin.firestore.FieldValue.serverTimestamp(),
    orderCount: orders.length,
    chunkCount: chunkIndex,
    daysBack: DAYS_BACK,
  });

  console.log(`Pushed: ${written} chunk(s) updated, ${unchanged} unchanged (skipped), ${deletes} stale chunk(s) removed.`);
}

// Small list for the Amazon-confirmation job: Amazon orders that already have an AWB in OMS
// but are still New / Ready to ship / Packed. The job reads this 1 record instead of all order chunks.
async function saveReadyToConfirm(orders) {
  const by = {};
  orders.forEach((o) => { if (/amazon/i.test(o.channel || '') && o.channelOrderId) (by[o.channelOrderId] = by[o.channelOrderId] || []).push(o); });
  const list = [];
  Object.values(by).forEach((lines) => {
    if (!lines.some((o) => String(o.awb || '').trim())) return;
    if (!lines.some((o) => /^(new|ready to ship|packed|pending|confirmed)$/i.test(String(o.status || '').trim()))) return;
    lines.forEach((o) => list.push({ channel: o.channel, channelOrderId: o.channelOrderId, channelSubOrderId: o.channelSubOrderId, status: o.status,
      buyerPhone: o.buyerPhone, awb: o.awb, courier: o.courier, qty: o.qty }));
  });
  await admin.firestore().collection('aikm_admin').doc('omsReadyToConfirm').set({ orders: list.slice(0, 3000), count: list.length, at: admin.firestore.FieldValue.serverTimestamp() });
  console.log(`Ready to confirm on Amazon (have AWB, not shipped): ${list.length} line(s).`);
}


// Prints SLA_ALERT / SLA_ITEM lines for orders due today (or overdue) that are not shipped yet.
// report-health.js turns them into a Telegram alert (max twice a day).
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function toIso(str) {
  const t = String(str || '').trim(); let m;
  if ((m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  if ((m = t.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/))) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  if ((m = t.match(/^(\d{1,2})[-\s]([A-Za-z]{3})[A-Za-z]*[-\s,]+(\d{4})/)) && MON[m[2].toLowerCase()]) return `${m[3]}-${String(MON[m[2].toLowerCase()]).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  if ((m = t.match(/^([A-Za-z]{3})[A-Za-z]*\s+(\d{1,2}),?\s+(\d{4})/)) && MON[m[1].toLowerCase()]) return `${m[3]}-${String(MON[m[1].toLowerCase()]).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  return '';
}
function slaCheck(orders) {
  try {
    const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
    const due = {};
    orders.forEach((o) => {
      if (!/^(new|ready to ship|packed|pending|confirmed)$/i.test(String(o.status || '').trim())) return;
      const d = toIso(o.slaDate); if (!d || d > today) return;
      const id = o.channelOrderId || o.invoiceNumber; if (!id || due[id]) return;
      due[id] = { id, d, lbl: !!String(o.awb || '').trim(), ch: String(o.channel || '').slice(0, 40), p: String(o.productName || '').slice(0, 35) };
    });
    const list = Object.values(due).sort((a, b) => a.d.localeCompare(b.d));
    if (!list.length) { console.log('SLA check: nothing due today that is unshipped.'); return; }
    const over = list.filter((x) => x.d < today).length;
    console.log(`SLA_ALERT: ${list.length} order(s) due to ship today are not shipped yet${over ? ` (${over} already overdue)` : ''}`);
    list.forEach((x) => console.log(`SLA_ITEM: ${x.d < today ? '⏰ OVERDUE ' : ''}${x.id} · ${x.ch} · ${x.p}${x.lbl ? ' · label ready' : ' · NO label'}`));
  } catch (e) { console.log('SLA check skipped:', e.message); }
}

async function main() {
  console.log(`Logging into OMS Guru as ${EMAIL}...`);
  await login();
  await new Promise(r => setTimeout(r, 1500 + Math.floor(Math.random() * 1500))); // brief pause, less bot-like than an instant next request
  if (ARCHIVE_DOC) return archiveMain();
  if (RETURNS_ONLY) return returnsMain();
  console.log(`Requesting export for last ${DAYS_BACK} days...`);
  const recent = new Date(Date.now() + 5.5 * 3600e3 - 2 * 864e5).toISOString().slice(0, 10), limit = new Date(Date.now() + 5.5 * 3600e3 - (DAYS_BACK + 2) * 864e5).toISOString().slice(0, 10);
  let link = '', orders = await freshExport(async () => { link = await requestExport(DAYS_BACK); }, (rows) => { const d = rows.map((o) => toIso(o.orderDate)).filter(Boolean); return d.some((x) => x >= recent) && d.filter((x) => x < limit).length <= d.length * 0.05 && new Set(d).size >= Math.min(8, DAYS_BACK); }, 60000);
  if (!orders) { console.log('Using the last export file.'); orders = parseOrders(await pollAndDownload(link, 15)).map(slimOrder); }
  console.log(`Parsed ${orders.length} rows.`);
  // Safety: OMS Guru sometimes hands back an older export file. Never overwrite live orders with it.
  const newest = orders.map((o) => toIso(o.orderDate)).filter(Boolean).sort().pop() || '';
  const oldestOk = new Date(Date.now() + 5.5 * 3600e3 - 3 * 864e5).toISOString().slice(0, 10);
  if (orders.length && newest && newest < oldestOk) throw new Error(`Export looks old (newest order ${newest}) — live orders NOT overwritten. Will retry next run.`);
  // Safety 2 (31 Dec 2026): OMS Guru hands back the PREVIOUS export, which can be another kind (returns / archive window): many orders older than asked, or far too few days.
  const isoDays = orders.map((o) => toIso(o.orderDate)).filter(Boolean), oldLimit = new Date(Date.now() + 5.5 * 3600e3 - (DAYS_BACK + 2) * 864e5).toISOString().slice(0, 10);
  const tooOld = isoDays.filter((d) => d < oldLimit).length;
  if (!isoDays.length || tooOld > isoDays.length * 0.05 || new Set(isoDays).size < Math.min(8, DAYS_BACK)) throw new Error(`Different export file (${isoDays.length} rows, ${tooOld} older than ${oldLimit}, ${new Set(isoDays).size} days) - live orders NOT overwritten. Will retry next run.`);
  if (ARCHIVE_DOC) {
    const shipped = orders.filter((o) => String(o.shipmentDate || '').trim());
    await pushToFirestore(shipped, ARCHIVE_DOC);
    console.log(`Archive saved: ${shipped.length} shipped order line(s) of ${orders.length}. Done.`);
    return;
  }
  await pushToFirestore(orders);
  await saveChannelDash(orders).catch((e) => console.log('Channel dashboard summary skipped:', e.message || e));
  await saveReadyToConfirm(orders);
  await saveReturnStatus(orders).catch((e) => console.log('OMS return status skipped:', e.message || e));
  if (mainDb()) await require('./pack-cancel').saveOms(mainDb(), orders).catch((e) => console.log('Pack cancel list skipped:', e.message || e));
  slaCheck(orders);
  const ist = new Date(Date.now() + 5.5 * 3600e3), hr = ist.getUTCHours();          // 7 AM - midnight IST, every 30 min: returns accepted for OLDER orders too
  if (hr >= 7 && ist.getUTCMinutes() % 30 < 10) await returnsMain().catch((e) => console.log('OMS accepted returns skipped (next run tries again):', e.message || e));
  console.log('Done.');
}

// ---- AIKM dashboard: Meesho / Snapdeal / Flipkart / Shopify sales per day (owner 8 Dec 2026) ----
// ONE small doc aikm_admin/channelDash in this (OMS) project, read once per dashboard open (instead of ~43 order chunks).
// days: { 'YYYY-MM-DD': { c: { <channel>: { o orders, r revenue, u units, x cancelled, l low-profit, s: { status group: orders } } }, p: { <marketplace>: { product: [units, revenue] } } } }
// The live export (15 days) replaces its own days; older days are kept (max 92). First run seeds older days from omsArchive (shipped orders only).
// Amazon channels are left out (the dashboard takes Amazon from SP-API). No buyer details are stored.
// Firebase: 1 read + 1 write per sync run, the write only when something changed (~144 reads + <=144 writes/day, OMS project).
const isAmz = (ch) => /amazon/i.test(String(ch || ''));
function stGroup(s) {
  s = String(s || '');
  if (/cancel/i.test(s)) return 'Cancelled'; if (/rto|return/i.test(s)) return 'Returns / RTO'; if (/deliver/i.test(s)) return 'Delivered';
  if (/^(new|ready to ship|packed|pending)$/i.test(s.trim())) return 'To ship'; if (/ship|transit|dispatch|pickup|out for/i.test(s)) return 'Shipped / in transit'; return 'Other';
}
const numv = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(/[,₹\s]/g, '')); return isFinite(n) ? n : 0; };
const mkOf = (ch) => { const m = String(ch || '').split(/\s+-\s+/).pop().trim(); return /meesho/i.test(m) ? 'Meesho' : /snapdeal/i.test(m) ? 'Snapdeal' : /flipkart/i.test(m) ? 'Flipkart' : /shopify|dal ?bhaat/i.test(m) ? 'Shopify' : (m || 'Other'); };
function dayStats(rows, totalOf) {
  const days = {}, seen = {};
  for (const o of rows) {
    if (isAmz(o.channel)) continue;
    const k = toIso(o.orderDate); if (!k) continue;
    const ch = String(o.channel || 'Other').trim() || 'Other';
    const d = days[k] = days[k] || { c: {}, p: {} }, c = d.c[ch] = d.c[ch] || { o: 0, r: 0, u: 0, x: 0, l: 0, s: {} };
    const id = ch + '|' + (o.channelOrderId || o.invoiceNumber || o.awb || o.channelSubOrderId), first = !seen[id]; seen[id] = 1;
    const g = stGroup(o.status);
    if (first) c.s[g] = (c.s[g] || 0) + 1;
    if (g === 'Cancelled') { if (first) c.x++; continue; }
    const q = numv(o.qty) || 1, t = totalOf(o, q);
    if (first) { c.o++; if (o.profit !== undefined && o.profit !== '' && numv(o.profit) < 20) c.l++; }
    c.r += t; c.u += q;
    const mk = mkOf(ch), pm = d.p[mk] = d.p[mk] || {}, n = String(o.productName || o.sku || '—').slice(0, 60), pp = pm[n] = pm[n] || [0, 0]; pp[0] += q; pp[1] += t;
  }
  Object.values(days).forEach((d) => {
    Object.values(d.c).forEach((c) => { c.r = Math.round(c.r); });
    Object.keys(d.p).forEach((mk) => { d.p[mk] = Object.fromEntries(Object.entries(d.p[mk]).sort((a, b) => b[1][0] - a[1][0]).slice(0, 12).map(([n, v]) => [n, [v[0], Math.round(v[1])]])); });
  });
  return days;
}
async function saveChannelDash(orders) {
  const db = admin.firestore(), ref = db.collection('aikm_admin').doc('channelDash');
  const prev = (await ref.get()).data() || {};
  let old = {};
  try { old = JSON.parse(prev.days || '{}'); } catch (e) {}
  if (prev.seeded !== 2) {   // once (v2 shape): older days from the 60-day archive (shipped orders only; revenue = price x qty + shipping x qty)
    try {
      const arc = [];
      (await db.collection('aikm_admin').doc('omsArchive').collection('chunks').get()).forEach((d) => (d.data().orders || []).forEach((o) => arc.push(o)));
      old = dayStats(arc, (o, q) => (numv(o.price) + numv(o.shippingCharge)) * q);   // older-shape days are dropped
      console.log(`Channel dashboard: seeded ${Object.keys(old).length} day(s) from the archive (${arc.length} lines).`);
    } catch (e) { old = {}; console.log('Archive seed skipped:', e.message || e); }
  }
  const live = dayStats(orders, (o, q) => numv(o.total) || (numv(o.price) + numv(o.shippingCharge)) * q);
  const lk = Object.keys(live).sort(), from = lk[0] || '9999';
  const cut = new Date(Date.now() + 5.5 * 3600e3 - 92 * 864e5).toISOString().slice(0, 10);
  const days = {};
  Object.keys(old).forEach((k) => { if (k < from && k >= cut) days[k] = old[k]; });
  Object.assign(days, live);
  // open work right now (Needs attention): to ship, past SLA, cancel requested, returns started - per channel
  const open = {}, ids = {}, today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10), wk = new Date(Date.now() + 5.5 * 3600e3 - 6 * 864e5).toISOString().slice(0, 10);
  for (const o of orders) {
    if (isAmz(o.channel)) continue;
    const ch = String(o.channel || 'Other').trim() || 'Other', id = ch + '|' + (o.channelOrderId || o.awb), st = String(o.status || '').trim();
    if (ids[id]) continue; ids[id] = 1;
    const x = open[ch] = open[ch] || { ship: 0, late: 0, can: 0, ret: 0 };
    if (/^(new|ready to ship|packed|pending)$/i.test(st)) { x.ship++; const sl = toIso(o.slaDate); if (sl && sl < today) x.late++; }
    if (st === 'Cancel Init' && toIso(o.orderDate) >= wk) x.can++;
    if (st === 'Return Init') x.ret++;
  }
  const body = JSON.stringify({ days, open });
  const hash = crypto.createHash('md5').update(body).digest('hex');
  if (hash === prev.hash && prev.seeded === 2) { console.log('Channel dashboard: unchanged.'); return; }
  await ref.set({ days: JSON.stringify(days), open, hash, seeded: 2, at: admin.firestore.FieldValue.serverTimestamp() });
  console.log(`Channel dashboard saved: ${Object.keys(days).length} day(s), ~${Math.round(body.length / 1024)} KB.`);
}

// OMS Guru exports at most ~15 days at a time, so the archive asks for 14-day windows and joins them.
async function archiveMain() {
  const all = [], seen = new Set();
  const keyOf = (o) => [o.channelSubOrderId || o.channelOrderId, o.sku, o.channel].join('|');
  for (let ago = 0; ago < DAYS_BACK; ago += 14) {
    const to = new Date(Date.now() + 5.5 * 3600e3 - ago * 864e5).toISOString().slice(0, 10);
    const from = new Date(Date.now() + 5.5 * 3600e3 - (ago + 15) * 864e5).toISOString().slice(0, 10);
    console.log(`Archive window ${from} .. ${to}`);
    let inWin = [];
    // OMS Guru can hand back the PREVIOUS export while the new one is still being made: check the dates, wait, try again.
    for (let attempt = 1; attempt <= 6 && !inWin.length; attempt++) {
      if (attempt === 1 || attempt === 4) var link = await requestExport(14, ago);
      const rows = parseOrders(await pollAndDownload(link)).map(slimOrder);
      const ok = rows.filter((o) => { const d = toIso(o.orderDate); return d && d >= from && d <= to; });
      if (rows.length && ok.length >= rows.length * 0.8) inWin = ok;
      else { console.log(`  attempt ${attempt}: got a different file (${ok.length}/${rows.length} rows in range) — waiting`); await new Promise(r => setTimeout(r, 20000)); }
    }
    let added = 0;
    inWin.forEach((o) => { const k = keyOf(o); if (seen.has(k)) return; seen.add(k); all.push(o); added++; });
    console.log(`  ${inWin.length} rows in range, ${added} new.`);
    await new Promise(r => setTimeout(r, 20000));
  }
  // keep every older row already in the archive (a bad export can never erase saved days)
  const svc = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  if (!admin.apps.length) admin.initializeApp({ credential: admin.credential.cert(svc) });
  const old = await admin.firestore().collection('aikm_admin').doc(ARCHIVE_DOC).collection('chunks').get();
  let kept = 0;
  old.forEach((d) => (d.data().orders || []).forEach((o) => { const k = keyOf(o); if (seen.has(k)) return; seen.add(k); all.push(o); kept++; }));
  console.log(`Kept ${kept} older archived row(s).`);
  // keep only what billing needs, so the archive stays small and quick to read
  const shipped = all.filter((o) => String(o.shipmentDate || '').trim()).map((o) => ({
    orderDate: o.orderDate, shipmentDate: o.shipmentDate, channel: o.channel, channelOrderId: o.channelOrderId, channelSubOrderId: o.channelSubOrderId,
    asin: o.asin || '', sku: o.sku, productName: o.productName, qty: o.qty, status: o.status,
    // Bulk Refund "Find orders" falls back to the archive for orders older than 15 days (owner 5 Dec 2026) -> it needs the amounts too
    price: o.price ?? '', shippingCharge: o.shippingCharge ?? '', taxRate: o.taxRate ?? '', orderType: o.orderType ?? '' }));
  await pushToFirestore(shipped, ARCHIVE_DOC);
  await saveReturnStatus(all).catch((e) => console.log('OMS return status skipped:', e.message || e));
  await saveOmsAwb(all).catch((e) => console.log('OMS tracking IDs skipped:', e.message || e));
  console.log(`Archive saved: ${shipped.length} shipped order line(s) of ${all.length}. Done.`);
}

// ---- Returns ACCEPTED in OMS Guru, by RETURN date (owner 31 Dec 2026: "accepted too many shipments in the last 1-2 hours, not showing accepted here") ----
// The live export has only orders of the last 15 days, but most RTOs are older: those were read only by the archive run (2x a day).
// OMS's return-date filter works on "Return Delivered Date", which is EMPTY for most RTOs (all Sasta self-ship ones), so it misses them: read the orders of day 15-60
// in 14-day windows instead (a new file is ready in ~10 s). Never ask by return date alone (the form refuses empty order dates).
async function fetchReturns() {
  const all = []; let got = 0;
  for (const ago of [14, 28, 42]) {
    const day = (n) => new Date(Date.now() + 5.5 * 3600e3 - n * 864e5).toISOString().slice(0, 10), from = day(ago + 15), to = day(ago - 1);
    const inWin = (o) => { const d = toIso(o.orderDate); return d && d >= from && d <= to; };
    const rows = await freshExport(() => requestExport(14, ago), (r) => r.length > 0 && r.filter(inWin).length >= r.length * 0.95, 75000);
    if (rows) { got++; all.push(...rows); } else console.log(`OMS orders ${from} to ${to}: not ready, next run tries again.`);
  }
  if (!got) throw new Error('no export file was ready in time');
  console.log(`OMS older orders read: ${all.length} rows, ${got} of 3 windows.`);
  return all;
}
async function returnsMain() {
  const rows = await fetchReturns();
  if (RETURNS_ONLY === 'check') return returnsCheck(rows);
  await saveReturnStatus(rows);                                          // also adds them to omsReturnLog
}
// main aikm_admin/omsAccepted { m: JSON {orderId: day first seen accepted}, at: last time OMS was read } - last 14 days only, small (~50 KB): the ATS RTO page reads it every
// 5 min while open, so an acceptance shows within ~10-15 min. Firebase (main): 1 read + 1 write per call (~290 + 290 a day). No buyer data.
async function saveAccepted(db, orders) {
  const ref = db.collection('aikm_admin').doc('omsAccepted'), d = await ref.get(), today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10), keep = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
  const old = d.exists ? JSON.parse(d.get('m') || '{}') : {}, m = {}; let add = 0; Object.keys(old).forEach((k) => { if (old[k] >= keep) m[k] = old[k]; });
  orders.forEach((o) => { const id = String(o.channelOrderId || '').replace(/^'/, '').trim(); if (!/amazon/i.test(o.channel || '') || !/^\d{3}-\d{7}-\d{7}$/.test(id) || !RECEIVED.test(String(o.status || '').trim()) || m[id]) return; m[id] = today; add++; });
  await ref.set({ m: JSON.stringify(m), n: Object.keys(m).length, at: Date.now() });
  console.log(`OMS accepted returns: ${add} new, ${Object.keys(m).length} in the last 14 days.`);
}
// read-only: counts per account, this export against the last ATS RTO report
async function returnsCheck(rows) {
  const n = (l, f) => { const m = {}; l.forEach((o) => { const k = f(o); m[k] = (m[k] || 0) + 1; }); return JSON.stringify(m); }, acc = new Set(rows.filter((o) => RECEIVED.test(String(o.status || '').trim())).map((o) => String(o.channelOrderId).trim()));
  console.log('RETCHECK by status', n(rows, (o) => o.status)); console.log('RETCHECK received by channel', n(rows.filter((o) => acc.has(String(o.channelOrderId).trim())), (o) => o.channel));
  const d = await mainDb().collection('aikm_admin').doc('rtoReport').get(), R = JSON.parse(require('zlib').gunzipSync(d.get('gz')).toString()), y = new Date(Date.now() + 5.5 * 3600e3 - 864e5).toISOString().slice(0, 10);
  const a = await mainDb().collection('aikm_admin').doc('omsAccepted').get(), am = a.exists ? JSON.parse(a.get('m') || '{}') : {}, st = {}; rows.forEach((o) => { st[String(o.channelOrderId).trim()] = o.status; });
  console.log('RETCHECK back yesterday, still not accepted anywhere: OMS status', n(R.rows.filter((r) => r[6] === 'B' && r[7] === y && !r[9] && !acc.has(r[0]) && !am[r[0]]), (r) => st[r[0]] || 'order newer than 15 days'));
  for (const [name, l] of [['back yesterday', R.rows.filter((r) => r[6] === 'B' && r[7] === y)], ['back, all 90 days', R.rows.filter((r) => r[6] === 'B')]])
    console.log('RETCHECK', name, n(l, (r) => R.acc[r[3]] + (r[4] === 'E' ? ' easy ship' : ' self-ship') + (r[9] ? ' accepted in report' : acc.has(r[0]) ? ' ACCEPTED NOW' : ' not accepted')));
}

// ---- Easy Ship tracking IDs for "RTO by courier" (owner 31 Dec 2026, "tracking IDs not visible"): Amazon's order API has none, OMS Guru has them ----
// Archive run only (2x a day): main aikm_admin/omsAwb { gz: gzip JSON {orderId: [AWB, order day]} }, Amazon accounts except Sasta Store (self-ship: ProShip / Lorrigo
// already give the AWB), 100 days. Read only by proship.js mode rtoreport. Firebase (main): 1 read + 1 write per archive run. No buyer data.
async function saveOmsAwb(orders) {
  const db = mainDb(); if (!db) return; const zlib = require('zlib');
  const ref = db.collection('aikm_admin').doc('omsAwb'), d = await ref.get(), m = {}, from = new Date(Date.now() - 100 * 864e5).toISOString().slice(0, 10);
  if (d.exists && d.get('gz')) { const old = JSON.parse(zlib.gunzipSync(d.get('gz')).toString()); Object.keys(old).forEach((k) => { if (old[k][1] >= from) m[k] = old[k]; }); }
  let n = 0; orders.forEach((o) => { const id = String(o.channelOrderId || '').trim(), a = String(o.awb || '').trim(), day = toIso(o.orderDate) || '';
    if (!/amazon/i.test(o.channel || '') || /sasta/i.test(o.channel || '') || !/^\d{3}-\d{7}-\d{7}$/.test(id) || !a || day < from) return; m[id] = [a, day]; n++; });
  const gz = zlib.gzipSync(JSON.stringify(m), { level: 9 }); if (gz.length > 950000) throw new Error('too big: ' + gz.length);
  await ref.set({ gz, n: Object.keys(m).length, at: Date.now() });
  console.log(`OMS tracking IDs saved: ${Object.keys(m).length} orders (${n} in this export, ${Math.round(gz.length / 1024)} KB).`);
}

// ---- "Return not received · Easy Ship" (owner 11 Dec 2026): which Amazon returns OMS Guru has ACCEPTED ----
// Returns are accepted in the warehouse in OMS Guru. ONE small doc in the MAIN project, aikm_admin/omsReturnStatus
// { s: JSON {orderId: [OMS status, first day seen with it]} }, only Amazon orders whose OMS status mentions return / RTO.
// pay-recon.js (Amazon robot) + console/return-not-received.js read it (1 read each). Needs env FIREBASE_SERVICE_ACCOUNT_MAIN
// (skipped quietly without it). Firebase (main): 1 read per run (~150/day), 1 write only when something changed.
let mainDbCache = null;
function mainDb() {
  if (mainDbCache) return mainDbCache;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_MAIN; if (!raw) return null;
  const app = admin.apps.find((a) => a.name === 'mainProject') || admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) }, 'mainProject');
  return (mainDbCache = app.firestore());
}
async function saveReturnStatus(orders) {
  const db = mainDb(); if (!db) { console.log('OMS return status: FIREBASE_SERVICE_ACCOUNT_MAIN not set - skipped.'); return; }
  const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10), keepFrom = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
  const seen = {};                                                     // orderId -> status in THIS export (any status)
  orders.forEach((o) => { if (/amazon/i.test(o.channel || '') && o.channelOrderId) { const st = String(o.status || '').trim(); if (!seen[o.channelOrderId] || /return|rto/i.test(st)) seen[o.channelOrderId] = st; } });
  const ref = db.collection('aikm_admin').doc('omsReturnStatus');
  const d = await ref.get(), old = d.exists ? JSON.parse(d.data().s || '{}') : {}, next = {};
  Object.entries(old).forEach(([id, v]) => { if (!(id in seen) && v[1] >= keepFrom) next[id] = v; });   // not in this export: keep
  Object.entries(seen).forEach(([id, st]) => { if (/return|rto/i.test(st)) next[id] = old[id] && old[id][0] === st ? old[id] : [st, today]; });
  const body = JSON.stringify(next);
  if (d.exists && d.data().s === body) console.log(`OMS return status: ${Object.keys(next).length} Amazon returns, no change.`);
  else {
    await ref.set({ s: body, n: Object.keys(next).length, at: admin.firestore.FieldValue.serverTimestamp() });
    console.log(`OMS return status saved: ${Object.keys(next).length} Amazon returns (${Math.round(body.length / 1024)} KB).`);
  }
  await saveAccepted(db, orders).catch((e) => console.log('OMS accepted returns not saved:', e.message || e));
  await saveAutoReturnLog(db, orders).catch((e) => console.log('OMS return log (auto) skipped:', e.message || e));
}

// ---- Automatic OMS return log (owner 13 Dec 2026: "I want that automatic, I don't want to upload it daily") ----
// Every received Amazon return in the OMS order export (status "Return Received" / "Cancelled Return Received" ...) is added to
// main aikm_admin/omsReturnLog in the SAME format as the uploaded Return Logs file: [received day, good, bad, reason, '', 1 = RTO, 1 = auto].
// The order export has Return Date + Return Reason but NO good / bad qty, so auto rows count all units as good (bad = 0) and carry [6] = 1.
// An uploaded file's row (real good / bad qty, no [6]) always wins and is never overwritten. Buyer returns with a CR- reason
// (switcheroo, missing parts, defective ...) still become SAFE-T claims from the reason alone. Read by pay-recon.js + console/pay-claims.js.
// Firebase (main): 1 read per sync run (~150/day), 1 write only when a new return appears.
const RECEIVED = /(return|rto)\w*[\s_-]*(received|recieved|complete|completed|delivered|accepted|done)|^returned$|returned to (seller|warehouse|origin)/i;
async function saveAutoReturnLog(db, orders) {
  const ref = db.collection('aikm_admin').doc('omsReturnLog');
  const d = await ref.get(), cur = d.exists ? d.data() : {}, all = (() => { try { return JSON.parse(cur.s || '{}'); } catch (e) { return {}; } })();
  const ymd = (s) => { const t = toIso(s); return t || ''; }, today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  const keep = new Date(Date.now() - 150 * 864e5).toISOString().slice(0, 10), add = {};
  orders.forEach((o) => {
    if (!/amazon/i.test(o.channel || '') || /fba/i.test(o.channel || '') || !o.channelOrderId) return;
    const st = String(o.status || '').trim(); if (!RECEIVED.test(st)) return;
    const id = String(o.channelOrderId).replace(/^'/, '').trim(); if (!/^\d{3}-\d{7}-\d{7}$/.test(id)) return;
    if (all[id] && all[id][6] !== 1) return;                         // uploaded Return Logs row: real qty, keep it
    const why = String(o.returnReason || '').trim().slice(0, 40), q = Math.max(1, parseInt(o.qty, 10) || 1);
    const a = add[id] || (add[id] = [ymd(o.returnDate) || (all[id] && all[id][0]) || today, 0, 0, why, '', 0, 1]);
    a[1] += q; if (!a[3] && why) a[3] = why;
    a[5] = /^UND/i.test(a[3]) || (/^cancelled/i.test(st) && !/^CR-/i.test(a[3])) ? 1 : 0;
  });
  let changed = 0;
  Object.entries(add).forEach(([id, v]) => { if (JSON.stringify(all[id]) !== JSON.stringify(v)) { all[id] = v; changed++; } });
  Object.keys(all).forEach((k) => { if (all[k][0] && all[k][0] < keep) { delete all[k]; changed++; } });
  if (!changed) { console.log(`OMS return log (auto): ${Object.keys(add).length} received returns in this export, nothing new.`); return; }
  const days = Object.values(all).map((v) => v[0]).filter(Boolean).sort();
  await ref.set({ ...cur, s: JSON.stringify(all), n: Object.keys(all).length, from: days[0] || '', to: days[days.length - 1] || '', autoAt: Date.now() });
  console.log(`OMS return log (auto): ${changed} order(s) added/updated · ${Object.keys(all).length} returns saved.`);
}

main().catch((e) => {
  console.error('SYNC FAILED:', e.message);
  process.exit(1);
});
