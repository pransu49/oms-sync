// Meesho Supplier Panel robot — runs on the office Windows PC (self-hosted Windows runner DESKTOP-7C3H54H, C:\aikm-runner).
// Meesho blocks cloud servers, so this must run on a normal Indian internet connection.
// MODE=login : opens a visible Chrome window; owner signs in once (OTP if asked). Login is kept in the profile folder.
// MODE=check : reads the panel home (pending orders, labels to download, stock alerts) and sends it to Telegram. Changes nothing.
// MODE=process: accepts pending orders (LIMIT, 0 = all) and downloads their labels -> one PDF (Telegram + console).
// MODE=labels : downloads (again) the labels of the order IDs in ORDERS (Ready to ship, one or many) -> one PDF. Accepts nothing.
// Console tab "Meesho" (console/meesho-direct.js) starts these runs and reads ONE main-Firebase doc aikm_admin/meeshoDirect
//   {a:{<acct>:{live{st,mode,msg,run,at}, check{pending,labels,oos,low,name,at}, lists{j: JSON {pending:[[oid,prod,sku,qty,dispatch,sla,label,courier]], rts:[...]}, pendTotal, rtsTotal, at}, run{at,accepted[],labels[[oid,prod]],failed[],file,name}, login{ok,at}}}, at}
// Label PDF = labelFiles/meesho_<run>_<i> {b bytes, i, n, name, job, at} (same pieces as the ProShip labels; old ones deleted after 2 days).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ACCT = (process.env.ACCOUNT || 'noworry').toLowerCase();
const MODE = (process.env.MODE || 'check').toLowerCase();
const PROFILE = path.join(process.env.AIKM_DIR || 'C:\\aikm-robot', 'meesho-' + ACCT);
const HOME = 'https://supplier.meesho.com/panel/v3/new/root/login';

async function tg(text, photo) {
  const tok = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID;
  if (!tok || !chat) return;
  try {
    if (photo && fs.existsSync(photo)) {
      const fd = new FormData(); fd.append('chat_id', chat); fd.append('caption', text.slice(0, 1000));
      fd.append('photo', new Blob([fs.readFileSync(photo)]), path.basename(photo));
      await fetch(`https://api.telegram.org/bot${tok}/sendPhoto`, { method: 'POST', body: fd });
    } else {
      await fetch(`https://api.telegram.org/bot${tok}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text }) });
    }
  } catch (e) { console.log('telegram failed', e.message); }
}
let mdb = null;
function fb() {
  if (mdb !== null) return mdb;
  try {
    const sa = process.env.FIREBASE_SERVICE_ACCOUNT; if (!sa) { console.log('No FIREBASE_SERVICE_ACCOUNT - console status off'); return (mdb = false); }
    const admin = require('firebase-admin'); admin.initializeApp({ credential: admin.credential.cert(JSON.parse(sa)) }); mdb = admin.firestore();
  } catch (e) { console.log('firebase off:', e.message); mdb = false; }
  return mdb;
}
async function saveStatus(part) {
  const d = fb(); if (!d) return;
  try { await d.doc('aikm_admin/meeshoDirect').set({ a: { [ACCT]: part }, at: Date.now() }, { merge: true }); }
  catch (e) { console.log('status save failed:', e.message); }
}
const RUN = process.env.GITHUB_RUN_ID || String(Date.now());
const live = (st, msg) => saveStatus({ live: { st, mode: MODE, msg: msg || '', run: RUN, at: Date.now() } });
async function saveLabelPdf(files, name) {
  const d = fb(); if (!d || !files.length) return '';
  const { PDFDocument } = require('pdf-lib');
  const out = await PDFDocument.create();
  for (const f of files) {
    try { const src = await PDFDocument.load(fs.readFileSync(f), { ignoreEncryption: true }); (await out.copyPages(src, src.getPageIndices())).forEach(pg => out.addPage(pg)); }
    catch (e) { console.log('could not add', f, e.message); }
  }
  const data = Buffer.from(await out.save()); fs.writeFileSync('meesho-labels.pdf', data);
  const admin = require('firebase-admin'), job = 'meesho_' + RUN, size = 900000, parts = [];
  for (let i = 0; i < data.length; i += size) parts.push(data.subarray(i, i + size));
  try { // old pieces (> 2 days) first - buyer names/addresses are on labels
    const q = await d.collection('labelFiles').where('at', '<', new Date(Date.now() - 2 * 864e5)).limit(200).get();
    for (const x of q.docs) await x.ref.delete();
  } catch (e) { console.log('labelFiles clean-up skipped:', e.message); }
  for (let i = 0; i < parts.length; i++)
    await d.collection('labelFiles').doc(job + '_' + i).set({ b: parts[i], i, n: parts.length, name, job, at: admin.firestore.FieldValue.serverTimestamp() });
  console.log('Label PDF saved:', parts.length, 'piece(s),', Math.round(data.length / 1024), 'KB');
  return 'fs:' + job;
}
const LIMIT = +(process.env.LIMIT || 0);   // 0 = all
// Each Meesho account has its own supplier code in the panel address (Noworry = 1njbs); read from the address after sign-in (setBase).
let BASE = 'https://supplier.meesho.com/panel/v3/new/fulfillment/1njbs/orders/';
function setBase(u) { const m = String(u).match(/\/panel\/v3\/new\/[a-z-]+\/([a-z0-9]+)\//i); if (m) BASE = 'https://supplier.meesho.com/panel/v3/new/fulfillment/' + m[1] + '/orders/'; console.log('SUPPLIER CODE:', m ? m[1] : '(not found, using default)'); }
const ORDERS = (process.env.ORDERS || '').split(/[\s,]+/).map(x => x.trim()).filter(Boolean);
async function loadAllRows(p, want) {  // Meesho loads more rows while you scroll (23 Dec 2026: stopped at 15 of 20 after 3 quick rounds)
  let last = -1, still = 0;
  for (let i = 0; i < 60 && still < 5; i++) {
    const n = await (await rows(p)).count(); still = n === last ? still + 1 : 0; last = n;
    if (want && want.size) { const txt = await p.locator('body').innerText().catch(() => ''); if ([...want].every(o => txt.includes(o))) break; }
    await (await rows(p)).last().scrollIntoViewIfNeeded().catch(() => {}); await p.mouse.wheel(0, 3000); await p.waitForTimeout(1500);
  }
  return last;
}
async function rows(p) { return p.locator('tr').filter({ hasText: /Order ID:/ }); }
async function snap(p, n) { try { await p.screenshot({ path: n + '.png', fullPage: false }); } catch (_) {} return n + '.png'; }
async function closePopups(p) { for (const t of [/^Close$/i, /^Got it$/i, /^Skip$/i, /^Not now$/i]) { const b = p.getByRole('button', { name: t }); if (await b.count()) await b.first().click().catch(() => {}); } await p.keyboard.press('Escape').catch(() => {}); }
/* Read-only: the order rows of one Meesho Orders tab (pending / ready-to-ship). Columns after the sub-order ID:
   SKU, Meesho ID, Qty, Size, Dispatch date (+ SLA tag), Action (Accept / "Label Downloaded|Not Downloaded" + courier). */
async function readList(p, tab) {
  await p.goto(BASE + tab, { waitUntil: 'domcontentloaded' });
  await p.getByText(/Product Details/i).first().waitFor({ timeout: 45000 }).catch(() => {});
  await p.waitForTimeout(4000); await closePopups(p);
  const total = await p.locator('body').innerText().then(t => { const m = t.match(new RegExp((tab === 'pending' ? 'Pending' : 'Ready to Ship') + '\\s*\\((\\d+)\\)', 'i')); return m ? +m[1] : null; }).catch(() => null);
  const grab = () => p.$$eval('tr', trs => trs.filter(tr => /Order ID:/.test(tr.innerText)).map(tr => [...tr.querySelectorAll('td')].map(td => td.innerText.trim())));
  const seen = new Map(), add = (rs) => { let n = 0; for (const c of rs) { const k = (c.join('\n').match(/Order ID:\s*(\d+)/) || [])[1]; if (k && !seen.has(k)) { seen.set(k, c); n++; } } return n; };
  // ALL orders (owner 23 Dec 2026, "read all orders"): Meesho loads more rows while you scroll and/or has page buttons.
  for (let pg = 0; pg < 40; pg++) {
    let still = 0;
    for (let i = 0; i < 40 && still < 5; i++) {     // 5 empty rounds (Vishal 23 Dec: stopped at 19 of 21 after 3)      // scroll the LAST row into view until no new rows come
      still = add(await grab()) ? 0 : still + 1;
      if (total && seen.size >= total) break;
      await p.locator('tr').filter({ hasText: /Order ID:/ }).last().scrollIntoViewIfNeeded().catch(() => {});
      await p.mouse.wheel(0, 3000); await p.waitForTimeout(1500);
    }
    if (total && seen.size >= total) break;
    // next page (MUI "Go to next page" / aria-label next / "Next"); stop when missing or disabled
    const nx = p.locator('button[aria-label*="next" i], [role=button][aria-label*="next" i], button:has-text("Next")').first();
    if (!(await nx.count()) || await nx.isDisabled().catch(() => true)) {
      console.log('PAGER:', (await p.locator('[class*=agination], nav[aria-label*=agination]').allInnerTexts().catch(() => [])).join(' | ').slice(0, 300) || 'none found');
      break;
    }
    const before = seen.size; await nx.click().catch(() => {}); await p.waitForTimeout(3500); await closePopups(p);
    add(await grab()); if (seen.size === before) break;
  }
  const raw = [...seen.values()];
  const out = raw.map(c => {
    const all = c.join('\n'), oid = (all.match(/Order ID:\s*(\d+)/) || [])[1] || '';
    const pc = c.find(x => /Order ID:/.test(x)) || '', prod = pc.split(/\n?Order ID:/)[0].trim();
    const i = c.findIndex(x => /^\d+_\d+$/.test(x)), at = k => (i >= 0 ? (c[i + k] || '') : '');
    const disp = at(5), act = at(6);
    const dd = (disp.match(/\d{1,2} [A-Z][a-z]{2}/) || [''])[0], sla = disp.replace(dd, '').trim();
    const lbl = /Not Downloaded/i.test(act) ? 0 : /Downloaded/i.test(act) ? 1 : null;
    const cour = act.split('\n').map(x => x.trim()).filter(x => x && !/^(Label|Downloaded|Not Downloaded|Accept|Cancel)$/i.test(x)).join(' ');
    return [oid, prod, at(1), +at(3) || 1, dd, sla, lbl, cour];
  }).filter(r => r[0]);
  console.log('LIST', tab, 'rows', out.length, 'of', total);
  return { rows: out, total };
}
async function processOrders(p, ctx) {
  if (!loggedIn(p.url())) { await tg('⚠️ Meesho (' + ACCT + '): not signed in on the office PC. Run "Meesho login setup".'); throw new Error('not logged in'); }
  const done = { accepted: [], labels: [], failed: [] };
  // 1) Accept pending orders (not in MODE=labels: labels only for the order IDs sent from the console)
  if (MODE !== 'labels') {
  await p.goto(BASE + 'pending', { waitUntil: 'domcontentloaded' });
  await p.getByText(/Product Details/i).first().waitFor({ timeout: 45000 }).catch(() => {});
  await p.waitForTimeout(4000); await closePopups(p);
  let n = 0;
  while (!LIMIT || n < LIMIT) {
    const r = (await rows(p)).filter({ has: p.getByRole('button', { name: /^Accept$/i }) }).first();
    if (!(await r.count())) break;
    const oid = ((await r.innerText()).match(/Order ID:\s*(\d+)/) || [])[1] || '?';
    console.log('ACCEPT', oid);
    await r.getByRole('button', { name: /^Accept$/i }).click();
    await p.waitForTimeout(2500);
    console.log('AFTER ACCEPT CLICK:', (await p.locator('[role=dialog], .MuiDialog-root, .modal').allInnerTexts().catch(() => [])).join(' | ').slice(0, 400));
    const confirm = p.locator('[role=dialog], .MuiDialog-root, .modal').getByRole('button', { name: /^(Accept|Confirm|Yes|Accept Order|Accept order)$/i });
    if (await confirm.count()) { await confirm.first().click(); await p.waitForTimeout(3000); }
    await snap(p, 'after-accept-' + oid);
    done.accepted.push(oid); n++;
    await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(5000); await closePopups(p);
  }
  }
  // 2) Download labels for orders that are Ready to Ship and "Not Downloaded"
  await p.goto(BASE + 'ready-to-ship', { waitUntil: 'domcontentloaded' });
  await p.getByText(/Product Details/i).first().waitFor({ timeout: 45000 }).catch(() => {});
  await p.waitForTimeout(5000); await closePopups(p);
  const want = new Set(done.accepted.concat(ORDERS));
  await loadAllRows(p, MODE === 'labels' ? new Set(ORDERS) : null);
  const all = await rows(p); const cnt = await all.count();
  console.log('READY TO SHIP ROWS:', cnt);
  for (let i = 0; i < cnt; i++) {
    const r = all.nth(i); const t = await r.innerText();
    const oid = (t.match(/Order ID:\s*(\d+)/) || [])[1];
    if (/Auto-retrying/i.test(t)) continue;
    if (MODE === 'labels') { if (!want.has(oid)) continue; }          // chosen orders, downloaded before or not (re-download)
    else {
      if (!/Not Downloaded/i.test(t)) continue;
      if (LIMIT && !want.has(oid)) continue;   // test mode: only the orders accepted in this run
    }
    const prod = t.split('\n').map(x => x.trim()).filter(Boolean)[0];
    console.log('LABEL', oid, prod);
    try {
      // Meesho may (a) download a file, (b) open the PDF in a new tab, or (c) return a PDF/link from its server. Catch all three.
      const f = path.join(process.cwd(), 'meesho-label-' + oid + '.pdf');
      let got = null; const seen = [];
      const onResp = async (res) => {
        try {
          const u = res.url(), ct = (res.headers()['content-type'] || '');
          if (/label|pdf|manifest|invoice|download/i.test(u) || /pdf/i.test(ct)) seen.push(res.status() + ' ' + ct.split(';')[0] + ' ' + u.slice(0, 160));
          if (!got && /pdf/i.test(ct)) { const b = await res.body(); if (b.length > 500) { fs.writeFileSync(f, b); got = 'pdf-response'; } }
          else if (!got && /json/i.test(ct) && /label/i.test(u)) { const j = await res.text(); const m = j.match(/https?:[^"\\]+?\.pdf[^"\\]*/i) || j.match(/"(?:url|label_url|labelUrl|link|file_url)"\s*:\s*"(https?:[^"]+)"/i); if (m) { seen.push('LINK ' + (m[1] || m[0]).slice(0, 160)); got = got || ('link:' + (m[1] || m[0]).replace(/\\u0026/g, '&')); } }
        } catch (_) {}
      };
      ctx.on('response', onResp);
      const dl = p.waitForEvent('download', { timeout: 45000 }).then(async d => { await d.saveAs(f); got = got || 'download'; }).catch(() => {});
      const pop = ctx.waitForEvent('page', { timeout: 45000 }).then(async np => { await np.waitForLoadState('domcontentloaded').catch(() => {}); seen.push('NEW TAB ' + np.url().slice(0, 160)); if (!got && /^https?:/.test(np.url())) got = 'link:' + np.url(); }).catch(() => {});
      const btn = r.locator('button').filter({ hasText: /^\s*Label\s*$/i }).first();
      await btn.scrollIntoViewIfNeeded().catch(() => {});
      await btn.click({ timeout: 8000 }).catch(async () => { console.log('normal click blocked (popup on top?) - clicking directly'); await btn.evaluate(b => b.click()); });
      await p.waitForTimeout(2500);
      const modalBtn = p.locator('[role=dialog], .MuiDialog-root, .modal').getByRole('button', { name: /download/i });
      if (await modalBtn.count()) { console.log('LABEL DIALOG:', (await p.locator('[role=dialog], .MuiDialog-root, .modal').first().innerText()).slice(0, 300)); await modalBtn.first().click(); }
      for (let w = 0; w < 45 && !got; w++) await p.waitForTimeout(1000);
      ctx.off('response', onResp);
      console.log('LABEL NETWORK:\n  ' + seen.join('\n  '));
      if (got && got.startsWith('link:')) {
        const r2 = await ctx.request.get(got.slice(5)); const b = await r2.body();
        if (b.length > 500) fs.writeFileSync(f, b); else throw new Error('label link returned ' + r2.status());
        got = 'link';
      }
      if (!got || !fs.existsSync(f)) throw new Error('no label file seen in 45s');
      console.log('LABEL OK via', got, fs.statSync(f).size, 'bytes');
      done.labels.push({ oid, prod, f });
    } catch (e) { console.log('LABEL FAILED', oid, e.message.split('\n')[0]); done.failed.push(oid); await snap(p, 'label-fail-' + oid); await closePopups(p); }
  }
  if (MODE === 'labels') {   // asked for but not on the Ready to ship list -> say so (23 Dec 2026 a run ended with 0 labels and no reason)
    const got = new Set(done.labels.map(x => x.oid).concat(done.failed));
    for (const o of ORDERS) if (!got.has(o)) { console.log('NOT FOUND in Ready to ship:', o); done.failed.push(o); }
  }
  console.log('RESULT:', JSON.stringify({ accepted: done.accepted, labels: done.labels.map(x => x.oid), failed: done.failed }));
  const day = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const fname = 'Meesho labels ' + ACCT + ' ' + day + ' (' + done.labels.length + ').pdf';
  let file = ''; try { file = await saveLabelPdf(done.labels.map(x => x.f), fname); } catch (e) { console.log('label PDF save failed:', e.message); }
  await saveStatus({ run: { at: Date.now(), run: RUN, mode: MODE, asked: MODE === 'labels' ? ORDERS.length : 0, limit: LIMIT, accepted: done.accepted, labels: done.labels.map(x => [x.oid, x.prod]), failed: done.failed, file, name: fname } });
  await tg(`🟣 Meesho (${ACCT}) — office PC\nAccepted: ${done.accepted.length} ${done.accepted.join(', ')}\nLabels downloaded: ${done.labels.length}\nFailed: ${done.failed.length} ${done.failed.join(', ')}`);
  for (const x of done.labels) await tgDoc(x.f, `Meesho label · ${x.prod} · Qty 1 · ${x.oid}`);
  for (const f of fs.readdirSync('.').filter(f => /^(after-accept|label-fail)-.*\.png$/.test(f))) await tg('Meesho step: ' + f, f);
  await ctx.close();
}
async function tgDoc(file, caption) {
  const tok = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID; if (!tok || !chat) return;
  const fd = new FormData(); fd.append('chat_id', chat); fd.append('caption', caption.slice(0, 1000));
  fd.append('document', new Blob([fs.readFileSync(file)]), path.basename(file));
  await fetch(`https://api.telegram.org/bot${tok}/sendDocument`, { method: 'POST', body: fd }).catch(e => console.log('tg doc failed', e.message));
}
// MODE=inventory (read only, first step): open the Inventory page, log what Meesho shows and which data calls it makes
async function inventoryLook(p, ctx) {
  if (!loggedIn(p.url())) { await tg('⚠️ Meesho (' + ACCT + '): not signed in on the office PC. Run "Meesho login setup".'); throw new Error('not logged in'); }
  const calls = [];
  ctx.on('response', async (res) => { try { const u = res.url(), ct = res.headers()['content-type'] || '';
    if (/json/i.test(ct) && /inventor|catalog|stock|product|sku|listing/i.test(u) && calls.length < 40) { const t = await res.text(); calls.push(res.request().method() + ' ' + u.slice(0, 200) + '\n    ' + t.slice(0, 700).replace(/\s+/g, ' ')); } } catch (_) {} });
  await p.waitForTimeout(6000); await closePopups(p);
  const links = await p.locator('a, [role=menuitem], nav *').evaluateAll(els => [...new Set(els.map(e => (e.innerText || '').trim() + ' -> ' + (e.getAttribute('href') || '')).filter(t => /inventor|catalog|stock/i.test(t)))].slice(0, 30));
  console.log('NAV:\n  ' + links.join('\n  '));
  const nav = p.getByText(/^Inventory$/i).first();
  if (await nav.count()) { await nav.click().catch(() => {}); } else { const l = links.find(x => /inventor/i.test(x) && /->\s*\//.test(x)); if (l) await p.goto(new URL(l.split('->')[1].trim(), p.url()).href); }
  await p.waitForTimeout(9000); await closePopups(p);
  console.log('INVENTORY URL:', p.url());
  console.log('PAGE TEXT:\n' + (await p.locator('body').innerText()).slice(0, 5000));
  console.log('DATA CALLS:\n  ' + calls.join('\n  '));
  await p.screenshot({ path: 'meesho-inventory.png' });
  await tg('🟣 Meesho (' + ACCT + '): inventory page test (read only)', 'meesho-inventory.png');
  await ctx.close();
}
const loggedIn = (u) => /supplier\.meesho\.com\/panel/.test(u) && !/login/i.test(u);

(async () => {
  await live('running', MODE === 'process' ? 'Accepting orders + downloading labels' : MODE === 'labels' ? 'Downloading ' + ORDERS.length + ' label(s)' : MODE === 'login' ? 'Waiting for sign-in on the office PC' : 'Reading the Meesho panel');
  fs.mkdirSync(PROFILE, { recursive: true });
  const opts = { acceptDownloads: true, headless: false, // Meesho treats headless browsers as signed out; a window opens briefly on the PC
    viewport: { width: 1366, height: 860 }, locale: 'en-IN' };
  let ctx;
  try { ctx = await chromium.launchPersistentContext(PROFILE, { ...opts, channel: 'chrome' }); }
  catch (e) { console.log('Chrome not found, using built-in browser'); ctx = await chromium.launchPersistentContext(PROFILE, opts); }
  const p = ctx.pages()[0] || await ctx.newPage();
  await p.goto(HOME, { waitUntil: 'domcontentloaded', timeout: 60000 });
  for (let i = 0; i < 10 && !loggedIn(p.url()); i++) await p.waitForTimeout(2000); // give the panel time to redirect when signed in
  console.log('URL:', p.url(), 'TITLE:', await p.title());
  setBase(p.url());
  if (/access denied/i.test(await p.title())) { await tg('❌ Meesho (' + ACCT + '): Access Denied from this PC'); throw new Error('Access Denied'); }

  if (MODE === 'login') {
    if (!loggedIn(p.url())) {
      await tg('🔐 Meesho (' + ACCT + '): a Chrome window is open on the office PC — please sign in there (you have 10 minutes).');
      const end = Date.now() + 10 * 60 * 1000;
      while (Date.now() < end && !loggedIn(p.url())) await p.waitForTimeout(3000);
    }
    const ok = loggedIn(p.url());
    console.log('LOGIN:', ok ? 'OK' : 'NOT DONE');
    await saveStatus({ login: { ok, at: Date.now() } }); await live(ok ? 'done' : 'failed', ok ? 'Signed in and saved' : 'Sign-in not finished in 10 minutes');
    await tg(ok ? '✅ Meesho (' + ACCT + '): signed in and saved on the office PC. The robot can now run on its own.' : '⚠️ Meesho (' + ACCT + '): sign-in not finished in 10 minutes. Start "Meesho login setup" again.');
    await p.waitForTimeout(3000); await ctx.close(); process.exit(ok ? 0 : 1);
  }

  if (MODE === 'process' || MODE === 'labels') {
    if (MODE === 'labels' && !ORDERS.length) throw new Error('no order IDs sent for labels');
    await processOrders(p, ctx); await live('done', 'Finished'); return;
  }
  if (MODE === 'inventory') { await inventoryLook(p, ctx); await live('done', 'Finished'); return; }
  // MODE=check
  if (!loggedIn(p.url())) { await tg('⚠️ Meesho (' + ACCT + '): not signed in on the office PC. Run "Meesho login setup".'); throw new Error('not logged in'); }
  await p.getByText(/Pending Orders/i).first().waitFor({ timeout: 45000 }).catch(() => {});
  await p.waitForTimeout(4000);
  const txt = await p.locator('body').innerText();
  const grab = (label) => { const m = txt.match(new RegExp(label + '\\s*\\n+\\s*(\\d+)', 'i')); return m ? +m[1] : null; };
  const r = { pending: grab('Pending Orders'), labels: grab('Download Labels'), oos: grab('Out of Stock'), low: grab('Low Stock') };
  const name = (txt.match(/Welcome back,\s*([^!\n]+)/i) || [])[1] || ACCT;
  console.log('CHECK:', JSON.stringify(r), 'NAME:', name);
  await saveStatus({ check: { ...r, name: name.trim(), at: Date.now() }, login: { ok: true, at: Date.now() } });
  // order lists (read only): pending + ready to ship with label downloaded / not
  try {
    const pd = await readList(p, 'pending'), rt = await readList(p, 'ready-to-ship');
    await saveStatus({ lists: { j: JSON.stringify({ pending: pd.rows, rts: rt.rows }), pendTotal: pd.total, rtsTotal: rt.total, at: Date.now() } });
    r.rts = rt.rows.length; r.dl = rt.rows.filter(x => x[6] === 1).length;
  } catch (e) { console.log('order lists skipped:', e.message); }
  await p.screenshot({ path: 'meesho-home.png' });
  await tg(`🟣 Meesho test (${name}) — from office PC\nPending orders: ${r.pending ?? '?'}\nLabels to download: ${r.labels ?? '?'}\nOut of stock: ${r.oos ?? '?'} · Low stock: ${r.low ?? '?'}` + (r.rts != null ? `\nReady to ship: ${r.rts} (label downloaded ${r.dl}, not ${r.rts - r.dl})` : '') + `\n(Read only — nothing changed)`, 'meesho-home.png');
  await ctx.close();
  await live('done', 'Finished');
})().catch(async e => { console.log('ERROR', e.message);
  if (/not logged in/i.test(e.message)) await saveStatus({ login: { ok: false, at: Date.now() } });
  await live('failed', e.message.split('\n')[0].slice(0, 200));
  process.exit(1); });
