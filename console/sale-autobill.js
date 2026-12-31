/* =====================================================================
   AIKM Purchase & Sales — AUTO SALE BILLS  (console/sale-autobill.js)
   Adds "⚡ Auto sale bills" to the Sales tab of dalbhaat.in/pages/purchase-bills.

   What it does
   - Reads OMS Guru orders (synced every 15 min into aikm-oms-sync) and takes the ones
     SHIPPED on a chosen date, for Praso Enterprises, Sasta Store, E Commerce Munda and
     Vishal E Commerce (all their marketplaces). AIKM's own channels are left out.
   - Finds each sold product in AIKM's purchase bills (via the Amazon page's ASIN map,
     then the Order Mapper's remembered matches, then barcode / name).
   - Sale rate = purchase cost (ex-GST, landed) + 20%. If that would go above MRP it is
     lowered to fit MRP, down to 15%. Below 15% only when MRP forces it (flagged).
   - Makes ONE draft bill per company per shipped date. Nothing is saved until
     "Approve & save" is pressed. Saved bills use the normal bill series and show in Sales.
   ===================================================================== */
(function () {
  "use strict";
  if (window.__aikmAutoBill) return;
  window.__aikmAutoBill = true;

  /* ---------- settings ---------- */
  const MAX_PCT = 20, MIN_PCT = 15;
  const COMPANIES = [
    { id: "praso", re: /^praso/i, gstin: "09CKOPP4345K1ZG", label: "Praso Enterprises" },
    { id: "sasta", re: /^sasta/i, gstin: "09AEWFS5594P1ZI", label: "Sasta Store", noCap: true },   // no ₹49,999 cap: one full bill a day + e-way bill when over ₹50,000
    { id: "munda", re: /^e[\s-]*commerce\s*munda/i, gstin: "09LNSPK8937N1ZI", label: "E Commerce Munda" },
    { id: "vishal", re: /^vishal/i, gstin: "09DHZPP6300R1Z6", label: "Vishal E Commerce" },
  ];
  const SB_URL = "https://cczwxitdzokdatblfhjv.supabase.co", SB_KEY = "sb_publishable_ylm4mT8duGpUm5CT24LLXw_FgICDvIB";
  const FS = {
    oms: { p: "aikm-oms-sync", k: "AIzaSyCKvAQr48JeVTJzvwcCg0YBNf7SBdaCVsk" },
    main: { p: "aikm--order-file", k: "AIzaSyDd_XzDHhHqKO9g9ff8k7O32Fs1GLNxhHU" },
  };

  /* ---------- small helpers ---------- */
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = v => { const x = parseFloat(String(v ?? "").replace(/[,₹\s]/g, "")); return isFinite(x) ? x : 0; };
  const money = v => { v = Number(v) || 0; return Math.round((v + (v >= 0 ? 1e-9 : -1e-9)) * 100) / 100; };
  const inr = (v, d = 0) => "₹" + Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });
  const normName = s => String(s || "").toLowerCase().replace(/[^a-z0-9.%]+/g, " ").trim();
  const normKey = s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const MON = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
  const isoOf = s => { const m = String(s || "").trim().match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})/); if (!m || !MON[m[1].toLowerCase()]) return ""; return `${m[3]}-${String(MON[m[1].toLowerCase()]).padStart(2, "0")}-${m[2].padStart(2, "0")}`; };
  const MONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const fmtD = s => { if (!s) return ""; const [y, m, d] = s.split("-"); return `${+d} ${MONS[+m - 1]}`; };
  const dayName = s => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(s + "T00:00:00").getDay()];
  const todayIso = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const addDays = (s, k) => { const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + k); return d.toISOString().slice(0, 10); };
  const fyOf = date => { const [y, m] = date.split("-").map(Number); const s = m >= 4 ? y : y - 1; return `${s}-${String((s + 1) % 100).padStart(2, "0")}`; };
  const fyShort = f => f.slice(2, 4) + "-" + f.slice(5, 7);
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
  const nowIso = () => new Date().toISOString();
  function toast(msg, ms = 3500) { const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; (document.getElementById("toastRoot") || document.body).append(t); setTimeout(() => t.remove(), ms); }

  /* In-page "Are you sure?" box. Chrome's own confirm() pop-up stops showing (and silently answers "No")
     once "Don't allow this site to prompt again" is ticked, so buttons looked dead. */
  function askYes(text, okLabel = "Yes") {
    return new Promise(res => {
      const o = document.createElement("div");
      o.style.cssText = "position:fixed;inset:0;z-index:2147483600;background:rgba(15,30,53,.45);display:flex;align-items:center;justify-content:center;padding:16px";
      o.innerHTML = `<div role="alertdialog" style="background:#fff;border-radius:14px;border-top:3px solid #C9A24B;max-width:520px;width:100%;box-shadow:0 24px 70px rgba(15,30,53,.3);font:14px/1.5 Inter,system-ui,sans-serif;color:#14213D">
        <div style="padding:18px 20px 6px;font:600 16px Lexend,Inter,sans-serif">Please check</div>
        <div style="padding:4px 20px 6px;white-space:pre-line;max-height:55vh;overflow:auto;color:#4A5468">${esc(text)}</div>
        <div style="display:flex;justify-content:flex-end;gap:8px;padding:14px 20px 18px">
          <button type="button" data-n style="cursor:pointer;border:1px solid #E7E1D3;background:#fff;color:#4A5468;border-radius:9px;padding:9px 16px;font-weight:600">Cancel</button>
          <button type="button" data-y style="cursor:pointer;border:0;background:#0F1E35;color:#fff;border-radius:9px;padding:9px 18px;font-weight:600">${esc(okLabel)}</button></div></div>`;
      const done = v => { document.removeEventListener("keydown", key, true); o.remove(); res(v); };
      const key = e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); done(false); } else if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); done(true); } };
      o.querySelector("[data-y]").onclick = () => done(true); o.querySelector("[data-n]").onclick = () => done(false);
      o.onclick = e => { if (e.target === o) done(false); };
      document.addEventListener("keydown", key, true); document.body.append(o); setTimeout(() => o.querySelector("[data-y]").focus(), 30);
    });
  }

  /* Product search box (replaces the browser list, which also matched vendor names) */
  function abSearch(box, opts) {
    const W = s => normName(s).split(" ").filter(Boolean);
    const idx = opts.map(p => ({ p, n: normName(p.name), w: W(p.name) }));
    let pop = document.getElementById("abAc");
    if (!pop) { pop = document.createElement("div"); pop.id = "abAc"; pop.style.cssText = "position:fixed;z-index:2147483500;background:#fff;border:1px solid #E7E1D3;border-radius:12px;box-shadow:0 16px 48px rgba(15,30,53,.18);max-height:340px;overflow:auto;display:none;font:13px/1.35 Inter,system-ui,sans-serif"; document.body.append(pop); }
    let cur = null, hits = [], hi = 0;
    const find = (q, sold) => {
      const qw = W(q);
      if (qw.length) return idx.filter(x => qw.every(t => x.w.some(w => w.startsWith(t)) || x.n.includes(t)))
        .sort((a, b) => (b.n.startsWith(qw[0]) - a.n.startsWith(qw[0])) || a.n.localeCompare(b.n)).slice(0, 25);
      const sw = new Set(W(sold).filter(t => t.length > 2 && !/^\d/.test(t)));   // nothing typed: best guesses from the sold name
      return idx.map(x => ({ x, s: x.w.filter(w => sw.has(w)).length })).filter(o => o.s >= 2).sort((a, b) => b.s - a.s).slice(0, 12).map(o => o.x);
    };
    const show = () => {
      if (!cur) return;
      hits = find(cur.value, cur.dataset.sold);
      if (!hits.length) { pop.innerHTML = `<div style="padding:12px 14px;color:#8B909B">${cur.value.trim() ? "No product with that name — try a shorter word" : "Type the product name"}</div>`; }
      else pop.innerHTML = (cur.value.trim() ? "" : `<div style="padding:8px 14px 4px;font-size:11px;color:#8B909B;text-transform:uppercase;letter-spacing:.06em">Suggested</div>`) +
        hits.map((x, i) => `<div data-i="${i}" style="padding:8px 14px;cursor:pointer;border-bottom:1px solid #F0ECE2;${i === hi ? "background:#F6EEDB" : ""}"><div style="font-weight:600;color:#14213D;font-family:Lexend,Inter,sans-serif">${esc(x.p.name)}</div><div style="font-size:11.5px;color:#8B909B">${esc(x.p.sup || "")}${x.p.cost != null ? " · " + inr(x.p.cost, 2) : ""}</div></div>`).join("");
      const r = cur.getBoundingClientRect(), w = Math.max(r.width, 420);
      pop.style.width = w + "px"; pop.style.left = Math.min(r.left, innerWidth - w - 8) + "px";
      const below = innerHeight - r.bottom > 260; pop.style.top = below ? r.bottom + 4 + "px" : ""; pop.style.bottom = below ? "" : innerHeight - r.top + 4 + "px";
      pop.style.display = "block";
      const h = pop.querySelector(`[data-i="${hi}"]`); h && h.scrollIntoView({ block: "nearest" });
    };
    const hide = () => { pop.style.display = "none"; cur = null; };
    const pick = i => { const x = hits[i]; if (!x || !cur) return; cur.value = x.p.name; const inp = cur; hide(); inp.dispatchEvent(new Event("change")); const s2 = inp.closest("tr").querySelector(".abMult"); s2 && s2.focus(); };
    pop.onmousedown = e => { const o = e.target.closest("[data-i]"); if (o) { e.preventDefault(); pick(+o.dataset.i); } };
    box.querySelectorAll(".abPick").forEach(inp => {
      inp.onfocus = () => { cur = inp; hi = 0; show(); };
      inp.oninput = () => { cur = inp; hi = 0; show(); };
      inp.onblur = () => setTimeout(() => { if (cur === inp) hide(); }, 150);
      inp.onkeydown = e => {
        if (pop.style.display !== "block") return;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); hi = Math.max(0, Math.min(hits.length - 1, hi + (e.key === "ArrowDown" ? 1 : -1))); show(); }
        else if (e.key === "Enter" && hits.length) { e.preventDefault(); pick(hi); }
        else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); hide(); }
      };
    });
    box.closest(".ab-body") && box.closest(".ab-body").addEventListener("scroll", () => cur && show(), { passive: true });
  }

  /* same product naming rules as the Purchase & Sales tool */
  function withSize(name, pack) {
    name = String(name || "").trim(); const pk = String(pack || "").trim();
    if (!pk || !/\d/.test(pk) || !/[a-z]/i.test(pk)) return name;
    const sq = x => normName(x).replace(/\s+/g, "");
    return sq(name).includes(sq(pk)) ? name : name + " " + pk;
  }
  const pkey = it => it.barcode ? "bc:" + it.barcode : normName(withSize(it.name, it.pack));

  /* ---------- Supabase ---------- */
  async function sb(method, path, body, prefer) {
    for (let i = 0; ; i++) {
      let r;
      try {
        r = await fetch(SB_URL + "/rest/v1/" + path, { method, headers: { apikey: SB_KEY, Authorization: "Bearer " + SB_KEY, "Content-Type": "application/json", ...(prefer ? { Prefer: prefer } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
      } catch (e) { if (i < 3) { await new Promise(r => setTimeout(r, 800 * (i + 1))); continue; } throw new Error("No internet connection."); }
      if ((r.status >= 500 || r.status === 429) && i < 3) { await new Promise(r => setTimeout(r, 800 * (i + 1))); continue; }
      const t = await r.text();
      if (!r.ok) throw new Error("Database error " + r.status + ". " + t.slice(0, 160));
      return t ? JSON.parse(t) : null;
    }
  }
  async function sbAll(query) {
    const out = [];
    for (let off = 0; ; off += 1000) { const rows = await sb("GET", `docs?${query}&order=kind.asc,id.asc&limit=1000&offset=${off}`); out.push(...rows); if (rows.length < 1000) break; }
    return out;
  }
  const sbPut = rows => sb("POST", "docs", rows.map(r => ({ kind: r.kind, id: String(r.id), fy: r.fy ?? null, data: r.data, updated_at: nowIso() })), "resolution=merge-duplicates,return=minimal");

  /* ---------- Firestore (read-only, REST) ---------- */
  function fv(v) {
    if (!v) return null;
    if ("stringValue" in v) return v.stringValue;
    if ("integerValue" in v) return Number(v.integerValue);
    if ("doubleValue" in v) return Number(v.doubleValue);
    if ("booleanValue" in v) return v.booleanValue;
    if ("nullValue" in v) return null;
    if ("mapValue" in v) { const o = {}; const f = v.mapValue.fields || {}; for (const k in f) o[k] = fv(f[k]); return o; }
    if ("arrayValue" in v) return (v.arrayValue.values || []).map(fv);
    if ("timestampValue" in v) return v.timestampValue;
    return null;
  }
  /* Signed-in staff token (console/aikm-auth.js, owner 17 Nov 2026): the databases only answer signed-in staff once the rules are locked. */
  const fsHdr = async (db) => { try { const t = window.aikmIdToken ? await window.aikmIdToken(FS[db].p) : null; return t ? { headers: { Authorization: "Bearer " + t } } : {}; } catch (e) { return {}; } };
  const fsBase = (db, path) => `https://firestore.googleapis.com/v1/projects/${(window.aikmProject ? window.aikmProject(FS[db].p) : FS[db].p)}/databases/(default)/documents/${path}`;
  async function fsDoc(db, path) {
    const r = await fetch(fsBase(db, path) + "?key=" + FS[db].k, await fsHdr(db));
    if (r.status === 404) return null;
    if (!r.ok) throw new Error("Could not read " + path + " (" + r.status + ")");
    const j = await r.json(); const o = {}; for (const k in (j.fields || {})) o[k] = fv(j.fields[k]); return o;
  }
  async function fsList(db, path, size = 50) {
    const out = []; let tok = "";
    for (let i = 0; i < 200; i++) {
      let r;
      for (let t = 0; t < 3; t++) {
        try { r = await fetch(fsBase(db, path) + `?pageSize=${size}&key=${FS[db].k}` + (tok ? "&pageToken=" + encodeURIComponent(tok) : ""), await fsHdr(db)); if (r.ok) break; } catch (e) { r = null; }
        await new Promise(res => setTimeout(res, 1500 * (t + 1)));
      }
      if (!r) throw new Error("No connection while reading " + path);
      if (!r.ok) throw new Error("Could not read " + path + " (" + r.status + ")");
      const j = await r.json();
      (j.documents || []).forEach(d => { const o = { _id: d.name.split("/").pop() }; for (const k in (d.fields || {})) o[k] = fv(d.fields[k]); out.push(o); });
      tok = j.nextPageToken; if (!tok) break;
    }
    return out;
  }

  /* =====================================================================
     DATA
     ===================================================================== */
  let D = null;          // loaded data
  let archFail = false;
  async function loadAll(progress) {
    archFail = false;
    progress("Loading orders…");
    const [omsChunks, archChunks, asinDoc, mmChunks, lotsChunks] = await Promise.all([
      fsList("oms", "aikm_admin/omsOrders/chunks"),
      fsList("oms", "aikm_admin/omsArchive/chunks", 5).catch(() => { archFail = true; return []; }),
      fsDoc("main", "aikm_admin/spapiAsinLotsMap").catch(() => null),
      fsList("main", "aikm_admin/masterMapping/chunks").catch(() => []),
      fsList("main", "aikm_admin/lotsCatalog/chunks").catch(() => []),
    ]);
    progress("Loading purchase bills…");
    const rows = await sbAll(`kind=in.(bill,customer,setting,product_hsn,autobill_map,autobill_done,stock_open,stock_adj)&select=kind,id,data`);
    const by = k => rows.filter(r => r.kind === k);

    // live data first (freshest status), then the archive for older shipped dates
    const orders = omsChunks.flatMap(c => c.orders || []).concat(archChunks.flatMap(c => c.orders || []));
    const asinMap = (asinDoc && asinDoc.map) || {};
    const mm = Object.assign({}, ...mmChunks.map(c => c.map || {}));
    const lots = {}; lotsChunks.forEach(c => (c.products || []).forEach(p => { if (p && p.code) lots[String(p.code)] = p; }));
    const settings = (by("setting").find(r => r.id === "company") || {}).data || {};
    const merge = (by("setting").find(r => r.id === "product_merge") || {}).data || {};
    const hsnOver = {}; by("product_hsn").forEach(r => { if (r.data && r.data.key && r.data.hsn) hsnOver[r.data.key] = String(r.data.hsn); });
    const userMap = {}; by("autobill_map").forEach(r => { userMap[r.id] = r.data; });
    const done = {}; by("autobill_done").forEach(r => { done[r.id] = r.data; });
    const customers = by("customer").map(r => r.data).filter(Boolean);
    const abSales = {}, otherSales = [];
    let lastInv = "";
    // numbers kept aside for back-dated auto bills: invoices numbered AFTER that range (e.g. today's manual bill) don't block older dates
    const rsv = ((await sb("GET", "docs?kind=eq.setting&id=eq.autobill_reserve&select=data"))[0] || {}).data || null;
    const allSales = await sbAll(`kind=eq.sale&select=kind,id,data`);
    const rsvLeft = rsv ? Array.from({ length: Math.max(0, num(rsv.to) - num(rsv.from) + 1) }, (_, i) => num(rsv.from) + i).filter(k => !allSales.some(r => r.data && num(r.data.seq) === k)).length : 0;
    const afterRsv = v => rsvLeft > 0 && num(v.seq) > num(rsv.to);
    allSales.forEach(r => { if (!r.data) return; if (r.data.status !== "Cancelled" && !afterRsv(r.data) && (r.data.invoiceDate || "") > lastInv) lastInv = r.data.invoiceDate; if (r.data.source === "autobill") abSales[r.id] = r.data; else otherSales.push(r.data); });

    /* product index from purchase bills (latest purchase wins) */
    const mergeTo = k => { const m = merge.map || {}; for (let i = 0; i < 6 && m[k] && m[k] !== k; i++) k = m[k]; return k; };
    const prods = new Map(), byCode = new Map(), byBc = new Map(), byName = new Map();
    for (const r of by("bill")) {
      const b = r.data; if (!b || !b.items || !b.items.length || b.docType === "credit") continue;
      const lines = b.items.map(it => {
        const qty = num(it.qty), free = num(it.free), rate = num(it.rate), disc = num(it.discPct), g = num(it.gstPct);
        let tx = num(it.taxable); if (!tx && qty && rate) tx = qty * rate * (1 - disc / 100);
        let tot = num(it.lineTotal); if (!tot) tot = tx * (1 + g / 100);
        if (!tx && tot) tx = tot / (1 + g / 100);
        return { tx, tot, units: qty + free };
      });
      const sumTot = lines.reduce((a, l) => a + l.tot, 0), extra = num(b.otherCharges) - num(b.billDiscount);
      const factor = sumTot ? (sumTot + extra) / sumTot : 1;
      b.items.forEach((it, i) => {
        const l = lines[i]; if (!it.name || !(l.units > 0) || !(l.tx > 0)) return;
        const raw = pkey(it), key = mergeTo(raw), cost = l.tx / l.units * factor;
        const p = prods.get(key) || { key, name: "", hsn: "", gst: 0, mrp: 0, barcode: "", cost: 0, date: "", sup: "", billNo: "" };
        if ((b.billDate || "") >= p.date) Object.assign(p, { name: withSize(it.name, it.pack), cost, gst: num(it.gstPct), mrp: num(it.mrp) || p.mrp, date: b.billDate || "", sup: b.supplier || "", billNo: b.billNo || "" });
        if (it.hsn && !p.hsn) p.hsn = String(it.hsn);
        if (it.barcode && !p.barcode) p.barcode = String(it.barcode);
        prods.set(key, p);
        if (it.code) byCode.set(String(it.code), key);
        if (it.barcode) byBc.set(String(it.barcode), key);
        byName.set(normName(withSize(it.name, it.pack)), key);
        if (raw !== key) byName.set(normName(raw.replace(/^bc:/, "")), key);
      });
    }
    for (const p of prods.values()) {
      const nm = (merge.names || {})[p.key]; if (nm) p.name = nm;
      const inf = (merge.info || {})[p.key] || {};
      if (num(inf.mrp)) p.mrp = num(inf.mrp);
      if (String(inf.gst || "") !== "") p.gst = num(inf.gst);
      if (hsnOver[p.key]) p.hsn = hsnOver[p.key];
    }
    /* STOCK = opening count + purchases − sales (other than auto bills, which the planner handles) ± adjustments.
       Each event has a date; the planner only bills what is in stock on the bill's date, so stock never goes negative. */
    const stockEv = [];
    const ev = (date, key, q) => { if (key && q) stockEv.push({ date: date || "0000-00-00", key, q }); };
    const op = (by("stock_open")[0] || {}).data;
    if (op && op.date) for (const [k, o] of Object.entries(op.items || {})) ev(op.date, mergeTo(k), num(o.qty));
    for (const r of by("bill")) {
      const b = r.data; if (!b || !b.items) continue;
      if (op && op.date && (b.billDate || "") < op.date) continue;          // before the opening count = already inside it
      b.items.forEach(it => { if (!it.name) return; const u = num(it.qty) + num(it.free); ev(b.billDate, mergeTo(pkey(it)), b.docType === "credit" ? -Math.abs(u) : u); });
    }
    for (const v of otherSales) {
      if (v.status === "Cancelled" || (op && op.date && (v.invoiceDate || "") < op.date)) continue;
      (v.items || []).forEach(it => { if (it.name) ev(v.invoiceDate, mergeTo(it.key || pkey(it)), -(num(it.qty) + num(it.free))); });
    }
    /* SAVED AUTO BILLS also come off stock here, under today's merged product (owner 8 Dec 2026, "billing in negative"):
       they used to be taken off only inside the planner under the key they were saved with — after a Duplicates merge that
       old key no longer held the purchases, so the merged product looked fuller than it was and got billed again. */
    for (const v of Object.values(abSales)) {
      if (v.status === "Cancelled" || (op && op.date && (v.invoiceDate || "") < op.date)) continue;
      (v.items || []).forEach(it => { if (it.name) ev(v.invoiceDate, mergeTo(it.key || pkey(it)), -(num(it.qty) + num(it.free))); });
    }
    by("stock_adj").forEach(r => { const a = r.data || {}; if (!(op && op.date && (a.date || "") < op.date)) ev(a.date, mergeTo(a.key), num(a.qty)); });
    stockEv.sort((a, b) => a.date.localeCompare(b.date));
    PLAN = null;
    D = { mergeTo, lastInv, stockEv, abSales, orders, asinMap, mm, lots, settings, merge, prods, byCode, byBc, byName, userMap, done, customers, loadedAt: Date.now() };
    return D;
  }

  /* =====================================================================
     MATCHING — one order line -> [{p (purchase product), units, via}]
     ===================================================================== */
  function prodForCode(code) {
    code = String(code || "").trim(); if (!code) return null;
    const k = D.byCode.get(code); if (k) return D.prods.get(k);
    const lp = D.lots[code];
    if (lp && lp.barcode && D.byBc.get(String(lp.barcode))) return D.prods.get(D.byBc.get(String(lp.barcode)));
    if (lp && D.byName.get(normName(lp.name))) return D.prods.get(D.byName.get(normName(lp.name)));
    return null;
  }
  /* LOTS item never billed to AIKM yet: use LOTS list price as the cost (flagged) */
  function lotsOnly(code) {
    const lp = D.lots[String(code || "").trim()]; if (!lp) return null;
    const slabs = lp.slabs || []; const last = slabs.length ? slabs[slabs.length - 1].price : 0;
    if (!num(last)) return null;
    const g = num(lp.gst);
    return { key: lp.barcode ? "bc:" + lp.barcode : normName(lp.name), name: lp.name, hsn: String(lp.hsn || ""), gst: g, mrp: num(lp.mrp), barcode: String(lp.barcode || ""), cost: num(last) / (1 + g / 100), date: "", sup: "LOTS price list", noBill: true };
  }
  const packMult = r => { const o = num(r.orderPackQty) || 1, v = num(r.vendorPackQty) || 1, m = o / v; return m > 0 && m <= 24 && Math.abs(m - Math.round(m)) < 0.01 ? Math.round(m) : 1; };
  /* a saved pick keeps working after its product is merged into another name */
  const mergedKey = k => { const m = (D.merge && D.merge.map) || {}; for (let i = 0; i < 20 && k && m[k] && m[k] !== k; i++) k = m[k]; return k; };
  /* pack sizes: "Pack of 5", "5 x 10g", "20 PCS", "x20", "20N" */
  function packOf(t) {
    const s = String(t || ""); let r;
    if ((r = /pack\s*of\s*(\d{1,3})|set\s*of\s*(\d{1,3})|combo\s*of\s*(\d{1,3})/i.exec(s))) return +(r[1] || r[2] || r[3]);
    if ((r = /\b(\d{1,3})\s*(?:pcs?|pieces|units|n|u|sachets?|nos)\b/i.exec(s))) return +r[1];
    if ((r = /(?:^|\s)(\d{1,2})\s*x\s*\d/i.exec(s)) || (r = /\bx\s*(\d{1,3})\b/i.exec(s))) return +r[1];
    return 1;
  }
  function fromRecord(r, via) {
    if (!r) return null;
    if (r.ignore) return [];
    if (r.vendor && r.vendor.key && D.prods.get(mergedKey(r.vendor.key))) return [{ p: D.prods.get(mergedKey(r.vendor.key)), units: num(r.vendor.qty) || 1, via }];
    if (r.prodKey && D.prods.get(mergedKey(r.prodKey))) return [{ p: D.prods.get(mergedKey(r.prodKey)), units: num(r.mult) > 0 ? num(r.mult) : 1, via }];
    let parts = Array.isArray(r.parts) && r.parts.length ? r.parts : String(r.code || "").split(",").map(c => c.trim()).filter(Boolean).map(c => ({ code: c, qty: 1, orderPackQty: r.orderPackQty, vendorPackQty: r.vendorPackQty }));
    if (!parts.length) {
      const k = D.byName.get(normName(r.name)); return k ? [{ p: D.prods.get(k), units: packMult(r), via }] : null;
    }
    const out = [];
    for (const pt of parts) {
      const p = prodForCode(pt.code) || lotsOnly(pt.code) || (pt.name && D.byName.get(normName(pt.name)) ? D.prods.get(D.byName.get(normName(pt.name))) : null);
      if (!p) return null;
      // lotsPack: the LOTS item is a bigger pack (e.g. 144 sticks) split into smaller Amazon packs -> bill the fraction of the pack
      out.push({ p, units: (num(pt.qty) || 1) * packMult(pt.orderPackQty ? pt : r) / (num(pt.lotsPack) > 1 ? num(pt.lotsPack) : 1), via });
    }
    return out;
  }
  function matchLine(o) {
    const asin = String(o.asin || "").trim(), sku = String(o.sku || "").trim();
    return fromRecord(D.userMap["asin:" + asin] || D.userMap["sku:" + normKey(sku)], "your pick")
      || (asin ? fromRecord(D.asinMap[asin], "Amazon map") : null)
      || fromRecord(D.mm[normKey(o.productName)], "Order Mapper")
      || fromRecord(D.mm[normKey(sku)], "Order Mapper")
      || (D.byName.get(normName(o.productName)) ? [{ p: D.prods.get(D.byName.get(normName(o.productName))), units: 1, via: "same name" }] : null);
  }

  /* =====================================================================
     DRAFTS
     ===================================================================== */
  const companyOf = ch => { const nm = String(ch || "").split(" - ")[0].trim(); return COMPANIES.find(c => c.re.test(nm)) || null; };
  const okStatus = s => !/cancel/i.test(s || "") || /return/i.test(s || "");
  function shippedOrders() {
    const seen = new Set(), out = [];
    for (const o of D.orders) {
      const date = isoOf(o.shipmentDate); if (!date) continue;
      const co = companyOf(o.channel); if (!co || !okStatus(o.status)) continue;
      const id = (o.channelSubOrderId || o.channelOrderId) + "|" + o.sku + "|" + o.channel;
      if (seen.has(id)) continue; seen.add(id);
      out.push({ ...o, _date: date, _co: co });
    }
    return out;
  }
  function priceFor(p) {
    const cost = p.cost, g = p.gst, cap = p.mrp > 0 ? Math.floor(p.mrp / (1 + g / 100) * 100) / 100 : Infinity;
    let rate = money(cost * (1 + MAX_PCT / 100)), capped = false;
    if (rate > cap) { rate = cap; capped = true; }
    return { rate, capped, pct: cost ? (rate / cost - 1) * 100 : 0 };
  }
  /* ---------- planner: one bill per company per working day (Sundays never), each bill at most ₹49,999.
     Orders queue up by shipped date; each day's bill takes the oldest unbilled goods first until the cap.
     Anything over the cap carries forward to the next working day (including days with no orders). ---------- */
  const START = "2026-10-01", CAP = 49999;
  const EDIT = {};          // user changes per product key: { rate, hsn } — used on every bill of that product
  const isSunday = d => new Date(d + "T00:00:00Z").getUTCDay() === 0;
  function workDays() { const out = []; for (let d = START, end = todayIso(); d <= end; d = addDays(d, 1)) if (!isSunday(d)) out.push(d); return out; }
  function lineFor(p) {
    const pr = priceFor(p), e = EDIT[p.key] || {};
    const rate = e.rate != null ? e.rate : pr.rate, hsn = String(e.hsn != null ? e.hsn : p.hsn || "");
    return { rate, hsn, capped: pr.capped && e.rate == null, unitInc: rate * (1 + p.gst / 100) };
  }
  let PLAN = null;
  function buildPlan() {
    const days = workDays(), ship = {};   // ship[coId][workday] = { lines: Map, unmatched: Map, orders: Set }
    const dayFor = d => { while (isSunday(d)) d = addDays(d, 1); return d; };   // Sunday shipments join Monday
    for (const o of shippedOrders()) {
      if (o._date < START) continue;
      const wd = dayFor(o._date), c = (ship[o._co.id] ||= {}), x = (c[wd] ||= { lines: new Map(), unmatched: new Map(), orders: new Set() }), q = num(o.qty) || 1;
      x.orders.add(o.channelOrderId);
      const m = matchLine(o);
      if (!m) {
        const k = o.asin ? "asin:" + o.asin : "sku:" + normKey(o.sku);
        const u = x.unmatched.get(k) || { k, asin: o.asin || "", sku: o.sku || "", name: o.productName || o.sku, qty: 0 };
        u.qty += q; x.unmatched.set(k, u); continue;
      }
      for (const { p, units, via } of m) {
        const L = x.lines.get(p.key) || { key: p.key, p, qty: 0, via, src: new Map(), ids: new Map() };
        L.ids.set((o.asin || "") + "|" + (o.sku || ""), { asin: o.asin || "", sku: o.sku || "", name: o.productName || o.sku, units });
        L.qty = Math.round((L.qty + q * units) * 1000) / 1000;
        const sk = String(o.productName || o.sku).slice(0, 70), sv = L.src.get(sk) || { q: 0, u: units }; sv.q += q; L.src.set(sk, sv);
        x.lines.set(p.key, L);
      }
    }
    const plan = {}, queues = {}, open = {};   // plan[coId][day] = draft
    COMPANIES.forEach(co => { plan[co.id] = {}; queues[co.id] = []; open[co.id] = null; });
    /* OVERALL stock rule: every purchase saved (any date) counts. A product is billed whenever total purchased −
       total sold is above 0, so overall stock never goes negative. Only goods never bought (no purchase bill yet) wait. */
    const ahead = () => "9999-12-31";
    const stock = new Map(); let evi = 0;
    const st = k => stock.get(k) || 0;
    for (const day of days) {
      const upTo = ahead(day); while (evi < D.stockEv.length && D.stockEv[evi].date <= upTo) { const e = D.stockEv[evi++]; stock.set(e.key, st(e.key) + e.q); }
      for (const co of COMPANIES) {
        const c = ship[co.id] || {}, queue = queues[co.id], sd = c[day];
        if (sd) for (const L of sd.lines.values()) queue.push({ day, key: L.key, p: L.p, qty: L.qty, via: L.via, src: L.src, ids: L.ids });
        const id = day + "__" + co.gstin, done = D.done[id];
        const d = { co, id, date: day, done: done || null, orders: sd ? sd.orders : new Set(), unmatched: sd ? sd.unmatched : new Map(), lines: new Map(), from: "", to: "" };
        const take = (e, qty, keepStock) => {
          const L = d.lines.get(e.key) || { key: e.key, p: e.p, qty: 0, via: e.via, src: new Map(), days: new Set(), ids: new Map() };
          if (e.ids) for (const [k, v] of e.ids) L.ids.set(k, v);
          L.qty = Math.round((L.qty + qty) * 1000) / 1000; L.days.add(e.day);
          for (const [k, v] of e.src) { const sv = L.src.get(k) || { q: 0, u: v.u }; sv.q += v.q; L.src.set(k, sv); }
          d.lines.set(e.key, L);
          if (!d.from || e.day < d.from) d.from = e.day; if (!d.to || e.day > d.to) d.to = e.day;
          e.qty = Math.round((e.qty - qty) * 1000) / 1000;
          if (!keepStock) stock.set(e.key, Math.round((st(e.key) - qty) * 1000) / 1000);
        };
        if (done) {
          // a saved bill: remove exactly what it billed from the queue (oldest first). Its stock was already taken off
          // when the data loaded (all saved auto bills, merged keys), so it is not taken off a second time here.
          const inv = D.abSales[done.invoiceId];
          for (const it of (inv && inv.items) || []) {
            let left = num(it.qty); const ik = D.mergeTo(it.key);
            for (const e of queue) { if (left <= 0) break; if ((e.key !== it.key && e.key !== ik) || e.qty <= 0) continue; const t = Math.min(e.qty, left); take(e, t, true); left = Math.round((left - t) * 1000) / 1000; }
          }
        } else if (day < D.lastInv) {
          /* an invoice with a later date already exists: no new bill on this older date (number order), goods move forward */
        } else {
          let gross = 0;
          for (const e of queue) {
            if (e.qty <= 0) continue;
            const ln = lineFor(e.p); if (!(ln.unitInc > 0)) continue;
            const have = st(e.key); if (have <= 0.0005) continue;               // no stock on this date -> waits for the next purchase
            const room = (co.noCap ? Infinity : CAP - 1) - gross; if (room < ln.unitInc * 0.001) continue;
            const whole = Number.isInteger(e.qty);
            let fit = room / ln.unitInc; fit = !isFinite(fit) ? e.qty : whole ? Math.floor(fit) : Math.floor(fit * 1000) / 1000;
            let t = Math.min(e.qty, fit, have); t = whole ? Math.floor(t) : Math.floor(t * 1000) / 1000;
            if (t <= 0) continue;
            take(e, t); gross += t * ln.unitInc;
          }
        }
        for (let i = queue.length - 1; i >= 0; i--) if (queue[i].qty <= 0.0005) queue.splice(i, 1);
        d.carry = queue.reduce((a, e) => a + e.qty * lineFor(e.p).unitInc, 0);
        d.noStock = queue.filter(e => st(e.key) <= 0.0005).reduce((a, e) => a + e.qty * lineFor(e.p).unitInc, 0);
        d.noStockN = new Set(queue.filter(e => st(e.key) <= 0.0005).map(e => e.key)).size;
        const wl = new Map(); queue.filter(e => st(e.key) <= 0.0005).forEach(e => { const w = wl.get(e.key) || { name: e.p.name, qty: 0, stock: st(e.key), val: 0 }; w.qty += e.qty; w.val += e.qty * lineFor(e.p).unitInc; wl.set(e.key, w); });
        d.waitList = [...wl.entries()].map(([key, w]) => ({ key, ...w })).sort((a, b) => b.val - a.val);
        finishDraft(d);
        /* Invoice numbers are one series for all companies, so ALL companies' bills go date by date:
           a later date opens only when every company's bill of the earlier date is saved (or has nothing to bill). */
        if (!d.done && d.items.length && !open.any) open.any = day;
        if (!d.done && d.items.length && open.any === day) d.isNext = true;
        d.blockedBy = !d.done && d.items.length && open.any && open.any !== day ? open.any : "";
        plan[co.id][day] = d;
      }
    }
    PLAN = { days, plan };
    return PLAN;
  }
  window.__aikmAutoBillDebug = () => ({ D, PLAN });
  function finishDraft(d) {
    d.items = [...d.lines.values()].sort((a, b) => a.p.name.localeCompare(b.p.name)).map(L => {
      const ln = lineFor(L.p), cap = L.p.mrp > 0 ? L.p.mrp / (1 + L.p.gst / 100) : Infinity;
      const pct = L.p.cost ? (ln.rate / L.p.cost - 1) * 100 : 0;
      return { L, p: L.p, qty: L.qty, rate: ln.rate, hsn: ln.hsn, pct, capped: ln.capped, overMrp: ln.rate > cap + 0.005, hsnBad: !/^(\d{4}|\d{6}|\d{8})$/.test(ln.hsn) };
    });
    const calc = calcTotals(d.items);
    Object.assign(d, calc, {
      low: d.items.filter(i => i.pct < MIN_PCT - 0.05).length,
      hsnBad: d.items.filter(i => i.hsnBad).length,
      overMrp: d.items.filter(i => i.overMrp).length,
      avgPct: calc.cost ? (calc.taxable / calc.cost - 1) * 100 : 0,
    });
  }
  function buildDrafts(date) { const P = PLAN || buildPlan(); return COMPANIES.map(co => P.plan[co.id][date]); }
  function calcTotals(items) {
    let taxable = 0, gst = 0, cost = 0;
    items.forEach(i => { const tx = money(i.qty * i.rate); taxable += tx; gst += money(tx * i.p.gst / 200) * 2; cost += i.qty * i.p.cost; });
    taxable = money(taxable); gst = money(gst);
    const gross = money(taxable + gst);
    return { taxable, gst, cost: money(cost), total: Math.round(gross), profit: money(taxable - cost) };
  }
  function dateSummary() {
    const P = PLAN || buildPlan();
    return P.days.slice().reverse().map(date => {
      const ds = COMPANIES.map(c => P.plan[c.id][date]);
      return { date, orders: ds.reduce((a, d) => a + d.orders.size, 0), doneN: ds.filter(d => d.done).length, billN: ds.filter(d => d.done || d.items.length).length, next: ds.some(d => d.isNext) };
    });
  }

  /* =====================================================================
     SAVE — creates a normal sale invoice (same format and number series as the tool)
     ===================================================================== */
  const RSV_TAKEN = new Set();   // reserved numbers handed out in this visit (never given twice)
  async function saveDraft(d) {
    if (!d.items.length) throw new Error("No matched products in this bill.");
    if (d.hsnBad) throw new Error("Enter the HSN for every product first (red boxes).");
    if (d.overMrp) throw new Error("A rate is above MRP. Lower it first.");
    if (d.total > CAP && !d.co.noCap) throw new Error("Bill is above ₹49,999 — lower a rate.");
    if (d.blockedBy) throw new Error(`Approve ${fmtD(d.blockedBy)} first (bills go in date order).`);
    const rsv0 = ((await sb("GET", "docs?kind=eq.setting&id=eq.autobill_reserve&select=data"))[0] || {}).data;
    const later = (await sb("GET", `docs?kind=eq.sale&data->>invoiceDate=gt.${d.date}&data->>status=neq.Cancelled&select=no:data->>invoiceNo,invoiceDate:data->>invoiceDate,seq:data->>seq&limit=200`))
      .filter(x => !(rsv0 && num(x.seq) > num(rsv0.to)))      // numbered after the kept-aside range: fine
      .map(x => ({ invoiceNo: x.no, invoiceDate: x.invoiceDate }));
    if (later.length) throw new Error(`Invoice ${later[0].invoiceNo} is dated ${fmtD(later[0].invoiceDate)} — a bill dated ${fmtD(d.date)} now would break the number order.`);
    const exist = await sb("GET", `docs?kind=eq.autobill_done&id=eq.${encodeURIComponent(d.id)}&select=data`);
    if (exist.length) throw new Error(`Already billed: ${exist[0].data.invoiceNo}`);
    const st = (await sb("GET", "docs?kind=eq.setting&id=eq.company&select=data"))[0]?.data || {};
    const cust = D.customers.find(c => String(c.gstin || "").toUpperCase() === d.co.gstin) || { name: d.co.label.toUpperCase(), gstin: d.co.gstin };
    const fy = fyOf(d.date), pre = String(st.prefix || "AIKM/{FY}/").replace(/\{FY\}/gi, fyShort(fy)), pad = s => String(s).padStart(4, "0");
    const ctr = /\{FY\}/i.test(String(st.prefix || "")) ? "SALES_SEQ_" + fy : "SALES_SEQ";
    // numbers kept aside for back-dated auto bills (so a bill made today can take a later number)
    let seq = 0;
    const rsv = ((await sb("GET", "docs?kind=eq.setting&id=eq.autobill_reserve&select=data"))[0] || {}).data;
    if (rsv && num(rsv.to) >= num(rsv.from)) {
      const used = new Set((await sbAll(`kind=eq.sale&select=id,no:data->>invoiceNo`)).map(r => r.no));
      RSV_TAKEN.forEach(x => used.add(x));
      for (let k = num(rsv.from); k <= num(rsv.to); k++) if (!used.has(pre + pad(k))) { seq = k; RSV_TAKEN.add(pre + pad(k)); break; }
    }
    if (!seq) {
      const late = await sb("GET", `docs?kind=eq.sale&data->>invoiceDate=gt.${d.date}&data->>status=neq.Cancelled&select=no:data->>invoiceNo,dt:data->>invoiceDate&limit=1`);
      if (late.length) throw new Error(`All kept-aside numbers are used. Invoice ${late[0].no} is dated ${fmtD(late[0].dt)}, so a bill dated ${fmtD(d.date)} would break the number order.`);
      seq = await sb("POST", "rpc/next_number", { p_name: ctr, p_start: Math.max(1, num(st.startNo) || 1) });
      for (let g = 0; g < 50 && (await sb("GET", `docs?kind=eq.sale&data->>invoiceNo=eq.${encodeURIComponent(pre + pad(seq))}&select=id&limit=1`)).length; g++)
        seq = await sb("POST", "rpc/next_number", { p_name: ctr, p_start: 1 });
    }
    const co = /^\d{2}/.test(st.gstin || "") ? st.gstin.slice(0, 2) : "09";
    const code = d.co.gstin.slice(0, 2), inter = code !== co;
    const items = d.items.map(i => ({ exp: "", hsn: String(i.hsn), key: i.p.key, mrp: money(i.p.mrp), qty: money(i.qty), free: 0, name: i.p.name, pack: "", rate: money(i.rate), batch: "", gstPct: i.p.gst, ...(i.p.barcode ? { barcode: i.p.barcode } : {}), discPct: 0 }));
    let taxable = 0, cgst = 0, sgst = 0, igst = 0;
    items.forEach(it => { const tx = money(it.qty * it.rate); taxable += tx; if (inter) igst += money(tx * it.gstPct / 100); else { const h = money(tx * it.gstPct / 200); cgst += h; sgst += h; } });
    taxable = money(taxable); cgst = money(cgst); sgst = money(sgst); igst = money(igst);
    const gross = money(taxable + cgst + sgst + igst), total = Math.round(gross);
    const cd = num(cust.creditDays) || num(st.creditDays);
    const states = { "09": "Uttar Pradesh", "07": "Delhi", "06": "Haryana" };
    const inv = {
      id: "SI-" + uuid(), fy, seq, invoiceNo: pre + pad(seq), status: "Active", createdAt: nowIso(),
      invoiceDate: d.date, dueDate: cd ? addDays(d.date, cd) : "",
      customer: cust.name, customerGstin: d.co.gstin, stateCode: code, placeOfSupply: code + "-" + (cust.state || states[code] || ""),
      customerAddress: [cust.address, cust.pincode].filter(Boolean).join(", "), customerPhone: cust.phone || "", customerEmail: cust.email || "", customerDl: cust.dl || "",
      invoiceType: "B2B", paymentStatus: "Unpaid", paidDate: "",
      notes: `Auto bill · goods shipped ${d.from === d.to ? fmtD(d.from) : fmtD(d.from) + " – " + fmtD(d.to)}`, items, updatedAt: nowIso(),
      taxable, cgst, sgst, igst, roundOff: money(total - gross), total, cancelledAt: "", source: "autobill",
    };
    await sbPut([{ kind: "sale", id: inv.id, fy, data: inv }]);
    await sbPut([{ kind: "autobill_done", id: d.id, data: { invoiceId: inv.id, invoiceNo: inv.invoiceNo, total, at: nowIso() } }]);
    const hsnRows = d.items.filter(i => i.hsn && i.hsn !== i.p.hsn).map(i => ({ kind: "product_hsn", id: i.p.key, data: { key: i.p.key, name: i.p.name, hsn: String(i.hsn) } }));
    if (hsnRows.length) await sbPut(hsnRows);
    D.done[d.id] = { invoiceId: inv.id, invoiceNo: inv.invoiceNo, total };
    D.abSales[inv.id] = inv; PLAN = null;
    return inv;
  }
  /* Change the purchased product and/or pack split for products already on a bill — saved for every future bill */
  function changeMatch(item, prodOpts) {
    const ids = [...((item.L && item.L.ids) || new Map()).values()];
    if (!ids.length) return toast("This line has no Amazon/marketplace ID to save against.");
    const o = document.createElement("div");
    o.style.cssText = "position:fixed;inset:0;z-index:2147483400;background:rgba(15,30,53,.45);display:flex;align-items:center;justify-content:center;padding:16px";
    const cur = item.p.name, bp0 = packOf(cur);
    o.innerHTML = `<div style="background:#fff;border-radius:16px;border-top:3px solid #C9A24B;max-width:900px;width:100%;max-height:90vh;display:flex;flex-direction:column;box-shadow:0 24px 70px rgba(15,30,53,.3);font:14px/1.5 Inter,system-ui,sans-serif;color:#14213D">
      <div style="padding:18px 22px 6px"><div style="font:600 10.5px Lexend,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#B08A36">Change match · saved for future bills</div><div style="font:600 17px Lexend,Inter,sans-serif;margin-top:4px">${esc(cur)}</div>
      <div style="font-size:12.5px;color:#4A5468;margin-top:6px">Example: LOTS sells a <b>pack of 20</b>, you sell a <b>pack of 5</b> → Sold pack 5 ÷ Bought pack 20 = each sale uses ¼ of the purchased pack.</div></div>
      <div class="ab-um" style="overflow:auto;padding:6px 22px"><table class="ab-t"><thead><tr><th>Sold as</th><th>Purchased product</th><th>Sold pack ÷ Bought pack</th></tr></thead><tbody>
      ${ids.map((x, i) => `<tr data-c="${i}"><td><span class="pn">${esc(x.name)}</span><div class="sub">${esc([x.asin, x.sku].filter(Boolean).join(" · "))}</div></td>
        <td><input class="abPick" autocomplete="off" value="${esc(cur)}" data-sold="${esc(x.name)}"></td>
        <td style="white-space:nowrap"><input class="abSp" type="number" min="1" step="1" value="${Math.max(1, Math.round((x.units || 1) * bp0)) || packOf(x.name)}" style="width:56px"> ÷ <input class="abBp" type="number" min="1" step="1" value="${bp0}" style="width:56px"><div class="sub abPk"></div></td></tr>`).join("")}
      </tbody></table></div>
      <div style="display:flex;justify-content:flex-end;gap:8px;padding:12px 22px 18px"><button type="button" data-n style="cursor:pointer;border:1px solid #E7E1D3;background:#fff;color:#4A5468;border-radius:9px;padding:9px 16px;font-weight:600">Cancel</button><button type="button" data-y style="cursor:pointer;border:0;background:#0F1E35;color:#fff;border-radius:9px;padding:9px 18px;font-weight:600">Save for future bills</button></div></div>`;
    document.body.append(o);
    const close = () => o.remove();
    o.querySelector("[data-n]").onclick = close; o.onclick = e => { if (e.target === o) close(); };
    const txt = tr => { const u = Math.max(1, num(tr.querySelector(".abSp").value)) / Math.max(1, num(tr.querySelector(".abBp").value)); tr.querySelector(".abPk").textContent = u === 1 ? "1 sale = 1 purchased unit" : u < 1 ? `1 purchased unit = ${+(1 / u).toFixed(2)} sales` : `1 sale = ${+u.toFixed(2)} purchased units`; };
    o.querySelectorAll("tr[data-c]").forEach(tr => { txt(tr); tr.querySelectorAll(".abSp,.abBp").forEach(x => x.oninput = () => txt(tr));
      tr.querySelector(".abPick").addEventListener("change", () => { const p = prodOpts.find(x => x.name === tr.querySelector(".abPick").value.trim()); if (p) { tr.querySelector(".abBp").value = packOf(p.name); txt(tr); } }); });
    abSearch(o, prodOpts);
    o.querySelector("[data-y]").onclick = async () => {
      const todo = [];
      for (const tr of o.querySelectorAll("tr[data-c]")) {
        const x = ids[+tr.dataset.c], p = prodOpts.find(y => y.name === tr.querySelector(".abPick").value.trim());
        if (!p) return toast("Pick a product from the list for: " + x.name);
        todo.push([x, p.key, num(tr.querySelector(".abSp").value) / Math.max(1, num(tr.querySelector(".abBp").value))]);
      }
      o.querySelector("[data-y]").disabled = true;
      try { for (const [x, k, m] of todo) await rememberPick(x, k, m); close(); toast("Saved — used on this and every future bill"); draw(); }
      catch (e) { o.querySelector("[data-y]").disabled = false; toast("Not saved: " + e.message, 5000); }
    };
  }
  async function rememberPick(u, prodKey, mult) {
    const rows = [];
    const m = Math.round((num(mult) > 0 ? num(mult) : 1) * 10000) / 10000;
    const data = prodKey === "__skip" ? { ignore: true, name: u.name } : { prodKey, mult: m, name: u.name, savedAt: nowIso() };
    if (u.asin) rows.push({ kind: "autobill_map", id: "asin:" + u.asin, data });
    if (u.sku) rows.push({ kind: "autobill_map", id: "sku:" + normKey(u.sku), data });
    await sbPut(rows);
    rows.forEach(r => { D.userMap[r.id] = r.data; }); PLAN = null;
  }

  /* =====================================================================
     UI
     ===================================================================== */
  const CSS = `
  .ab-root{position:fixed;inset:0;z-index:1000;display:flex}
  .ab-scrim{position:absolute;inset:0;background:rgba(5,15,18,.45)}
  .ab-panel{position:relative;width:100%;height:100%;background:var(--bg);display:flex;flex-direction:column}
  .ab-head{display:flex;align-items:center;gap:12px;padding:14px 22px;background:linear-gradient(135deg,#0F1B33,#14284B);color:#fff;border-bottom:3px solid var(--gold)}
  .ab-head h2{font-size:19px;font-weight:700;color:#fff;margin:0 auto 0 0}
  .ab-head small{display:block;font:500 12px var(--f-body);color:var(--gold);letter-spacing:.04em}
  .ab-head .btn{background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.22);color:#fff}
  .ab-body{flex:1;overflow:auto;padding:18px 22px 28px;display:flex;flex-direction:column;gap:16px}
  .ab-body>*,#abDetail>*{flex-shrink:0}
  #abDetail{display:flex;flex-direction:column;gap:14px}
  .ab-dates{display:flex;gap:8px;overflow-x:auto;padding-bottom:2px}
  .ab-date{flex:none;border:1px solid var(--line);background:var(--surface);border-radius:12px;padding:8px 14px;cursor:pointer;text-align:left;display:flex;flex-direction:column;gap:1px;min-width:92px;font:inherit;color:inherit}
  .ab-date b{font:600 14px var(--f-display)}
  .ab-date span{font-size:11px;color:var(--muted)}
  .ab-date[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
  .ab-date[aria-pressed=true] span{color:var(--gold)}
  .ab-date .ok{color:var(--good);font-weight:600}
  .ab-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
  @media(max-width:900px){.ab-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @media(max-width:520px){.ab-cards{grid-template-columns:minmax(0,1fr)}}
  .ab-card{border:1px solid var(--line);background:var(--surface);border-radius:14px;padding:14px 16px;cursor:pointer;display:flex;flex-direction:column;gap:6px;box-shadow:var(--shadow);position:relative;overflow:hidden;text-align:left;font:inherit;color:inherit}
  .ab-card::before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--gold)}
  .ab-card[aria-pressed=true]{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent)}
  .ab-card.done::before{background:var(--good)}
  .ab-card h3{font:600 15px var(--f-display);margin:0}
  .ab-card .big{font:600 22px var(--f-display);letter-spacing:-.02em}
  .ab-card .meta{font-size:12px;color:var(--muted)}
  .ab-card .tags{display:flex;gap:4px;flex-wrap:wrap}
  .ab-sec{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
  .ab-sec h4{font:700 11px var(--f-display);letter-spacing:.1em;text-transform:uppercase;color:var(--accent);margin:0 auto 0 0}
  .ab-t td,.ab-t th{padding:8px 10px}
  .ab-t input{width:88px;padding:5px 7px;border-radius:7px;font-family:var(--f-mono);font-size:13px;text-align:right}
  .ab-t input.h{width:96px;text-align:left}
  .ab-t input.bad{border-color:var(--bad);background:var(--bad-soft)}
  .ab-t .pn{font-weight:600}
  .ab-t .sub{font-size:11.5px}
  .ab-t tr.warn td{background:var(--warn-soft)!important}
  .ab-t tr.bad td{background:var(--bad-soft)!important}
  .ab-um input.abPick,.ab-um input[list]{width:100%;min-width:220px;text-align:left;font-family:var(--f-body)}
  .ab-um input.abMult{text-align:center}
  .ab-foot{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:12px 22px;border-top:1px solid var(--line);background:var(--surface)}
  .ab-foot .msg{margin-right:auto;font-size:13px}
  .ab-sum{display:flex;gap:18px;flex-wrap:wrap;font-size:13px;color:var(--muted)}
  .ab-sum b{color:var(--ink);font-family:var(--f-mono);font-weight:600}
  .ab-load{padding:60px 16px;text-align:center;color:var(--muted)}
  #abBtn .c{font-family:var(--f-mono);font-size:11px;background:var(--gold);color:#0F1B33;border-radius:10px;padding:1px 7px;margin-left:6px}
  @media(max-width:700px){.ab-head{padding:12px 14px}.ab-body{padding:14px}.ab-foot{padding:10px 14px}.ab-foot .btn{flex:1}.ab-t .hm{display:none}}
  `;
  /* ---------- RATE CHECK on the purchase bill screen (owner 14 Nov 2026):
     each line's net rate vs what we paid before — last paid, lowest supplier and how much cheaper it was ---------- */
  const RC = { hist: null, at: 0, busy: null };
  async function rcLoad() {
    if (RC.hist && Date.now() - RC.at < 5 * 60 * 1000) return RC.hist;
    if (RC.busy) return RC.busy;
    RC.busy = (async () => {
      const rows = await sbAll(`kind=in.(bill,setting)&select=kind,id,data`);
      const merge = (rows.find(r => r.kind === "setting" && r.id === "product_merge") || {}).data || {};
      const to = k => { let i = 0; while (merge.map && merge.map[k] && merge.map[k] !== k && i++ < 20) k = merge.map[k]; return k; };
      const H = new Map(), nameKey = new Map();
      for (const r of rows) {
        if (r.kind !== "bill") continue; const b = r.data; if (!b || !b.items || b.docType === "credit") continue;
        b.items.forEach(it => {
          if (!it.name) return;
          const units = num(it.qty) + num(it.free); let tx = num(it.taxable);
          if (!tx && num(it.qty) && num(it.rate)) tx = num(it.qty) * num(it.rate) * (1 - num(it.discPct) / 100);
          if (!(units > 0) || !(tx > 0)) return;
          const key = to(pkey(it)), nk = normName(withSize(it.name, it.pack));
          nameKey.set(nk, key);
          if (it.barcode) nameKey.set("bc:" + it.barcode, key);
          (H.get(key) || H.set(key, []).get(key)).push({ bid: r.id, sup: b.supplier || "", billNo: b.billNo || "", date: b.billDate || "", unit: tx / units, mrp: num(it.mrp), name: withSize(it.name, it.pack) });
        });
      }
      const sims = [...H.entries()].map(([k, l]) => { const x = l.reduce((a, y) => y.date > a.date ? y : a); return { k, name: x.name, sz: sizeSig(x.name), tk: toks(x.name), br: brandOf(x.name), mrp: x.mrp }; });
      // LOTS price list (today's best slab, before GST) as one more "supplier"
      let lots = [];
      try { const ch = await fsList("main", "aikm_admin/lotsCatalog/chunks"); ch.forEach(c => (c.products || []).forEach(p => { const sl = p.slabs || [], pr = sl.length ? num(sl[sl.length - 1].price) : 0; if (pr > 0) lots.push({ k: "lots:" + p.code, name: p.name, sz: sizeSig(p.name), tk: toks(p.name), br: brandOf(p.name), mrp: num(p.mrp), unit: pr / (1 + num(p.gst) / 100) }); })); } catch (e) {}
      RC.hist = { H, nameKey, sims, to, lots, link: ((rows.find(r => r.kind === "setting" && r.id === "rate_link") || {}).data) || {} }; RC.at = Date.now(); RC.busy = null;
      return RC.hist;
    })();
    return RC.busy;
  }
  const brandOf = n => (String(n || "").toLowerCase().match(/[a-z]{2,}/) || [""])[0];
  function rcMatch(list, name, pack, mrp) {
    // list: [{k, name, sz, tk, br, mrp}] — same brand + same size required; score = shared words (+ same MRP bonus)
    const nm = withSize(name, pack), sz = sizeSig(nm), tk = toks(nm), br = brandOf(nm);
    let best = null, bs = 0;
    for (const x of list) {
      if (x.br !== br || (sz && x.sz && x.sz !== sz)) continue;
      let hit = 0; tk.forEach(t => { if (x.tk.has(t)) hit++; });
      let sc = hit / Math.max(1, Math.min(tk.size, x.tk.size));
      if (mrp && x.mrp && Math.abs(mrp - x.mrp) < 1) sc += 0.35;
      if (!sz || !x.sz) sc -= 0.25;
      if (sc > bs) { bs = sc; best = x; }
    }
    return bs >= 0.6 ? best : null;
  }
  function rcFind(h, name, pack, mrp) {
    const nk = normName(withSize(name, pack));
    if (h.link[nk]) return { key: h.link[nk], how: "linked" };
    if (h.nameKey.has(nk)) return { key: h.nameKey.get(nk), how: "same name" };
    const m = rcMatch(h.sims, name, pack, mrp);
    return m ? { key: m.k, how: "looks like " + m.name } : null;
  }
  async function rcRender(box) {
    box.innerHTML = `<div class="sub" style="padding:10px">Checking rates against all past bills…</div>`;
    let h; try { h = await rcLoad(); } catch (e) { box.innerHTML = `<div class="sub" style="padding:10px">Could not load past bills: ${esc(e.message)}</div>`; return; }
    const sup = (document.getElementById("b_supplier") || {}).value || "", billNo = (document.getElementById("b_billNo") || {}).value || "";
    const lines = [...document.querySelectorAll("#itBody tr[data-i]")].map(tr => { const g = k => (tr.querySelector(`input[data-k="${k}"]`) || {}).value || ""; return { name: g("name"), pack: g("pack"), qty: num(g("qty")), free: num(g("free")), rate: num(g("rate")), disc: num(g("discPct")), gst: num(g("gstPct")), taxable: num(g("taxable")), mrp: num(g("mrp")) }; }).filter(l => l.name);
    let extra = 0, saveAll = 0, higher = 0, lower = 0, fresh = 0;
    const rowsH = lines.map((l, li) => {
      const units = l.qty + l.free, tx = l.taxable || l.qty * l.rate * (1 - l.disc / 100), unit = units ? tx / units : 0;
      const f = rcFind(h, l.name, l.pack, l.mrp), key = f && f.key;
      const past = key ? (h.H.get(key) || []).filter(x => !(normName(x.sup) === normName(sup) && normName(x.billNo) === normName(billNo))) : [];
      const lm = rcMatch(h.lots, l.name, l.pack, l.mrp);
      if (lm) past.push({ sup: "LOTS price list (today)", date: todayIso(), unit: lm.unit, name: lm.name, lots: true });
      const inc = unit * (1 + l.gst / 100), mrpM = l.mrp && inc ? (l.mrp - inc) / l.mrp * 100 : null;
      const how = f && f.how !== "same name" ? `<div class="sub" style="color:#9A6A00">${f.how === "linked" ? "linked by you" : esc(f.how)}</div>` : "";
      const linkBtn = `<button type="button" class="btn small rcLink" data-li="${li}" style="padding:1px 8px;margin-top:3px">${past.filter(x => !x.lots).length ? "Wrong product?" : "Link to past product"}</button>`;
      if (!past.length) { fresh++; return `<tr><td><span class="pn">${esc(l.name)}</span><div>${linkBtn}</div></td><td class="r num">${inr(unit, 2)}</td><td colspan="3" class="sub">Not bought before (and not on LOTS list) — nothing to compare</td><td class="r num">${mrpM == null ? "—" : mrpM.toFixed(1) + "%"}</td></tr>`; }
      const own = past.filter(x => !x.lots), last = own.length ? own.reduce((a, x) => x.date > a.date ? x : a) : null, low = past.reduce((a, x) => x.unit < a.unit ? x : a);
      const vsLow = unit - low.unit, pct = low.unit ? vsLow / low.unit * 100 : 0, vsLast = last ? unit - last.unit : 0, bad = vsLow > 0.01 && pct > 0.5;
      let pill;
      if (bad) { pill = `<span class="pill bad">₹${vsLow.toFixed(2)} higher (${pct.toFixed(1)}%)</span>`; higher++; extra += vsLow * units; }
      else if (unit < low.unit - 0.01) { pill = `<span class="pill good">Cheapest ✓ (₹${(low.unit - unit).toFixed(2)} less)</span>`; lower++; }
      else pill = `<span class="pill good">Same as lowest ✓</span>`;
      const lowM = l.mrp ? (l.mrp - low.unit * (1 + l.gst / 100)) / l.mrp * 100 : null;
      return `<tr${bad ? ' style="background:#FBE7E4"' : ""}><td><span class="pn">${esc(l.name)}</span><div class="sub">${units} units · ${own.length} earlier buy${own.length === 1 ? "" : "s"}</div>${how}<div>${linkBtn}</div></td>
        <td class="r num"><b>${inr(unit, 2)}</b></td>
        <td class="num">${last ? `${inr(last.unit, 2)} <span class="${vsLast > 0.01 ? "up" : vsLast < -0.01 ? "down" : "sub"}">${Math.abs(vsLast) > 0.01 ? (vsLast > 0 ? "▲" : "▼") + Math.abs(vsLast).toFixed(2) : "same"}</span><div class="sub">${esc(last.sup)} · ${fmtD(last.date)}</div>` : '<span class="sub">—</span>'}</td>
        <td class="num"><b>${inr(low.unit, 2)}</b><div class="sub">${esc(low.sup)}${low.lots ? "" : " · " + fmtD(low.date)}</div>${low.name && normName(low.name) !== normName(l.name) ? `<div class="sub" title="${esc(low.name)}" style="max-width:220px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(low.name)}</div>` : ""}</td>
        <td>${pill}${bad ? `<div class="sub">${inr(vsLow * units, 2)} more on this bill</div>` : ""}</td>
        <td class="r num">${mrpM == null ? "—" : mrpM.toFixed(1) + "%"}${lowM != null && bad ? `<div class="sub">${lowM.toFixed(1)}% at lowest</div>` : ""}</td></tr>`;
    });
    box.innerHTML = `<div class="row" style="gap:8px;flex-wrap:wrap;padding:10px 12px;align-items:center">
        <b style="font-family:var(--f-display)">Rate check</b>
        ${higher ? `<span class="pill bad">${higher} costlier than before · ${inr(extra, 2)} extra on this bill</span>` : `<span class="pill good">No line costlier than the lowest earlier rate</span>`}
        ${lower ? `<span class="pill good">${lower} new lowest</span>` : ""}${fresh ? `<span class="pill">${fresh} first time</span>` : ""}
        <span class="sub" style="margin-left:auto">Net rate per unit, before GST, after discounts and free qty</span></div>
      <div class="tablebox" style="margin:0 12px 12px"><table class="ab-t"><thead><tr><th>Product</th><th class="r">This bill</th><th>Last paid</th><th>Lowest paid · supplier</th><th>Compare</th><th class="r">Margin on MRP</th></tr></thead><tbody>${rowsH.join("")}</tbody></table></div>`;
    const allNames = [...h.H.entries()].map(([k, l]) => ({ k, name: l.reduce((a, y) => y.date > a.date ? y : a).name })).sort((a, b) => a.name.localeCompare(b.name));
    box.querySelectorAll(".rcLink").forEach(btn => btn.onclick = () => {
      const l = lines[+btn.dataset.li], td = btn.parentNode;
      td.innerHTML = `<datalist id="rcDl">${allNames.map(x => `<option value="${esc(x.name)}">`).join("")}</datalist><input list="rcDl" class="rcPick" placeholder="Type past product name" style="width:240px;padding:4px 8px"> <button type="button" class="btn small primary rcSave">Link</button>`;
      td.querySelector(".rcPick").focus();
      td.querySelector(".rcSave").onclick = async () => {
        const v = td.querySelector(".rcPick").value.trim(), hit = allNames.find(x => x.name === v); if (!hit) return toast("Pick a product from the list.");
        try {
          const cur = ((await sb("GET", "docs?kind=eq.setting&id=eq.rate_link&select=data"))[0] || {}).data || {};
          const nk = normName(withSize(l.name, l.pack));
          await sbPut([{ kind: "setting", id: "rate_link", data: { ...cur, [nk]: hit.k, savedAt: nowIso() } }]);
          h.link[nk] = hit.k; toast(`Linked to ${hit.name} — remembered for next bills`); rcRender(box);
        } catch (e) { toast("Not saved: " + e.message, 5000); }
      };
    });
  }
  (function rateCheckMount() {
    const add = () => {
      const f = document.getElementById("bf"); if (!f || f.querySelector(".abRateBox")) return;
      const sec = [...f.querySelectorAll(".sec")].find(x => /Products/i.test(x.textContent)); if (!sec) return;
      const btn = document.createElement("button"); btn.type = "button"; btn.className = "btn small"; btn.textContent = "📊 Check rates";
      btn.title = "Compare each line with earlier purchase rates and the lowest supplier";
      const box = document.createElement("div"); box.className = "abRateBox"; box.style.cssText = "border:1px solid #E4DCCB;border-left:4px solid #C9A227;border-radius:12px;background:#fff;margin:4px 0 10px"; box.hidden = true;
      const tb = f.querySelector("#itBody")?.closest(".tablebox"); if (!tb) return;
      tb.parentNode.insertBefore(box, tb.nextSibling);
      const tgt = sec.querySelector("#addLine"); (tgt ? tgt.parentNode : sec).insertBefore(btn, tgt || null);
      btn.style.marginRight = "6px";
      btn.onclick = () => { box.hidden = !box.hidden; btn.textContent = box.hidden ? "📊 Check rates" : "Hide rate check"; if (!box.hidden) rcRender(box); };
      // quick warning without opening: count costlier lines in the background
      rcLoad().then(() => { if (!document.body.contains(btn)) return; const tmp = document.createElement("div"); rcRender(tmp).then(() => { const m = tmp.querySelector(".pill.bad"); if (m) { btn.innerHTML = "📊 Check rates <span class='pill bad' style='margin-left:4px'>" + esc(m.textContent.split("·")[0].trim()) + "</span>"; } }); }).catch(() => {});
    };
    new MutationObserver(add).observe(document.body, { childList: true, subtree: true });
  })();

  /* ---------- purchase bill screen: make every box look editable + full product names (owner 13 Nov 2026) ---------- */
  (function billEditLook() {
    const st = document.createElement("style"); st.id = "abBillEdit";
    st.textContent = `
      #bf .items td.nm input{min-width:300px!important;width:300px}
      #bf .items input{background:#fff!important;border:1px solid #E4DCCB!important;border-radius:7px}
      #bf .items input:hover{border-color:#C9A227!important}
      #bf .items input:focus{border-color:#C9A227!important;box-shadow:0 0 0 2px rgba(201,162,39,.35)!important}
      #bf .abEditHint{display:flex;gap:8px;align-items:center;font-size:12.5px;color:#14284B;background:#F7EED2;border:1px solid rgba(201,162,39,.45);border-radius:10px;padding:8px 12px}
      #bf .abEditHint b{font-weight:600}`;
    document.head.append(st);
    const addHint = () => {
      const f = document.getElementById("bf"); if (!f || f.querySelector(".abEditHint")) return;
      const sec = [...f.querySelectorAll(".sec")].find(x => /Products/i.test(x.textContent)); if (!sec) return;
      const h = document.createElement("div"); h.className = "abEditHint";
      h.innerHTML = `✏️ <span><b>AI read it wrong?</b> Click any box — product, HSN, qty, rate, GST %, totals — type the right value, then press <b>Save changes</b> (F10). Hover a product to see its full name.</span>`;
      sec.parentNode.insertBefore(h, sec);
      f.querySelectorAll('.items td.nm input').forEach(i => { i.title = i.value; i.addEventListener("input", () => { i.title = i.value; }); });
    };
    new MutationObserver(addHint).observe(document.body, { childList: true, subtree: true });
  })();

  /* ---------- purchase bill screen: WIDE view — bill copy folds away, whole bill + every column on one screen (owner 14 Nov 2026) ---------- */
  (function billWide() {
    const KEY = "aikm_bill_wide";
    const getW = () => { try { return localStorage.getItem(KEY) !== "0"; } catch (e) { return true; } };
    const setW = v => { try { localStorage.setItem(KEY, v ? "1" : "0"); } catch (e) {} };
    const st = document.createElement("style"); st.id = "abBillWide";
    st.textContent = `
      @media (min-width:900px){
        .dbody.abWide{grid-template-columns:minmax(0,1fr)!important}
        .dbody.abWide>.viewer{display:none!important}
        .dbody.abWide>#bf{padding:14px 18px}
        .dbody.abWide #bf .grid3{grid-template-columns:repeat(6,minmax(0,1fr))}
        .dbody.abWide #bf .grid3>.span2,.dbody.abWide #bf .grid3>.gspan{grid-column:span 2}
        .dbody.abWide #bf table.items{width:100%}
        .dbody.abWide #bf .items td:not(.nm) input{width:100%!important;min-width:36px!important;box-sizing:border-box}
        .dbody.abWide #bf .items td input[data-k="hsn"]{min-width:76px!important}.dbody.abWide #bf .items td input[data-k="batch"]{min-width:44px!important}.dbody.abWide #bf .items td input[data-k="exp"]{min-width:44px!important}.dbody.abWide #bf .items td input[data-k="pack"]{min-width:60px!important}.dbody.abWide #bf .items td input[data-k="qty"]{min-width:42px!important}.dbody.abWide #bf .items td input[data-k="free"]{min-width:36px!important}.dbody.abWide #bf .items td input[data-k="mrp"]{min-width:50px!important}.dbody.abWide #bf .items td input[data-k="rate"]{min-width:64px!important}.dbody.abWide #bf .items td input[data-k="discPct"]{min-width:40px!important}.dbody.abWide #bf .items td input[data-k="disc2"]{min-width:36px!important}.dbody.abWide #bf .items td input[data-k="gstPct"]{min-width:36px!important}.dbody.abWide #bf .items td input[data-k="taxable"]{min-width:76px!important}.dbody.abWide #bf .items td input[data-k="lineTotal"]{min-width:76px!important}
        .dbody.abWide #bf .items th{padding:6px 3px;font-size:9.5px}
        .dbody.abWide #bf .items td{padding:3px 2px}
        .dbody.abWide #bf .items input{font-size:12.5px;padding:6px 5px}
        .dbody.abWide #bf .items td.nm input{min-width:250px!important;width:250px}
        .dbody.abWide #bf .items td.xx,.dbody.abWide #bf .items th:last-child{width:26px!important;min-width:0!important;padding:3px 0!important}
      }
      @media (min-width:900px) and (max-width:1200px){ .dbody.abWide #bf .items td.nm input{min-width:96px!important;width:96px} .dbody.abWide #bf .items td.nm,.dbody.abWide #bf .items th:first-child{min-width:0!important;width:auto!important} .dbody.abWide #bf .items th{font-size:9px;letter-spacing:0} }
      @media (min-width:1500px){ .dbody.abWide #bf .items td.nm input{min-width:340px!important;width:340px} }
      .abWideBtn{white-space:nowrap}`;
    document.head.append(st);
    const apply = () => {
      const f = document.getElementById("bf"); if (!f) return;
      const body = f.parentElement; if (!body || !body.classList.contains("dbody")) return;
      const viewer = body.querySelector(":scope>.viewer");
      const wide = getW();
      if (body.classList.contains("abWide") !== wide) body.classList.toggle("abWide", wide);
      const head = body.parentElement && body.parentElement.querySelector(".dhead"); if (!head || !viewer) return;
      let b = head.querySelector(".abWideBtn");
      if (!b) {
        b = document.createElement("button"); b.type = "button"; b.className = "btn small abWideBtn";
        b.onclick = () => { setW(!getW()); apply(); };
        const close = [...head.querySelectorAll("button")].pop();
        head.insertBefore(b, close || null);
      }
      const t = wide ? "📄 Show bill copy" : "⇔ Wide view";
      if (b.textContent !== t) { b.textContent = t; b.title = wide ? "Show the bill photo / PDF next to the form" : "Hide the bill photo and use the full screen"; }
    };
    new MutationObserver(apply).observe(document.body, { childList: true, subtree: true });
  })();

  let S = { date: "", co: "praso", drafts: [], busy: false };

  function mount() {
    if (!document.getElementById("abCss")) { const st = document.createElement("style"); st.id = "abCss"; st.textContent = CSS; document.head.append(st); }
    const nb = document.getElementById("slNew");
    if (!nb || document.getElementById("abBtn")) return !!nb;
    const b = document.createElement("button");
    b.className = "btn"; b.id = "abBtn"; b.type = "button"; b.title = "Make sale bills from shipped orders (Alt+B)";
    b.innerHTML = "⚡ Auto sale bills";
    b.onclick = open;
    nb.parentElement.insertBefore(b, nb);
    return true;
  }
  const iv = setInterval(() => { if (mount()) clearInterval(iv); }, 600);
  document.addEventListener("keydown", e => { if (e.altKey && (e.key === "b" || e.key === "B")) { e.preventDefault(); open(); } }, true);

  function root() {
    let r = document.getElementById("abRoot");
    if (!r) { r = document.createElement("div"); r.id = "abRoot"; document.body.append(r); }
    return r;
  }
  function close() { const r = document.getElementById("abRoot"); if (r) r.innerHTML = ""; document.removeEventListener("keydown", escKey, true); }
  function escKey(e) { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } }

  async function open() {
    document.addEventListener("keydown", escKey, true);
    root().innerHTML = `<div class="ab-root"><div class="ab-scrim" id="abScrim"></div><div class="ab-panel" role="dialog" aria-modal="true" aria-label="Auto sale bills">
      <div class="ab-head"><h2>Auto sale bills<small>From orders shipped · cost + ${MIN_PCT}–${MAX_PCT}% · never above MRP · max ₹49,999 a bill (Sasta: full bill + e-way) · no Sundays</small></h2><button class="btn small" id="abEwb" title="Download one e-way bill upload file for bills over ₹50,000">E-way bill file</button><button class="btn small" id="abReload" title="Load latest orders">Refresh</button><button class="btn small" id="abClose">Close</button></div>
      <div class="ab-body" id="abBody"><div class="ab-load" id="abLoad">Loading…</div></div>
      <div class="ab-foot" id="abFoot" hidden></div></div></div>`;
    $("#abScrim").onclick = close; $("#abClose").onclick = close;
    $("#abReload").onclick = () => { D = null; open(); };
    $("#abEwb").onclick = () => { if (D) ewbScreen(); else toast("Still loading — try again in a moment."); };
    try {
      if (!D || Date.now() - D.loadedAt > 10 * 60 * 1000) await loadAll(t => { const l = $("#abLoad"); if (l) l.textContent = t; });
    } catch (e) { $("#abBody").innerHTML = `<div class="ab-load">Could not load: ${esc(e.message)}<br><br><button class="btn" id="abRetry">Try again</button></div>`; $("#abRetry").onclick = () => { D = null; open(); }; return; }
    const ds = dateSummary();
    if (!ds.length) { $("#abBody").innerHTML = `<div class="ab-load">No shipped orders found.</div>`; return; }
    if (!S.date || !ds.some(x => x.date === S.date)) {
      const nx = ds.filter(x => x.next).pop();
      S.date = (nx || ds[1] || ds[0]).date;
    }
    draw();
  }

  function draw() {
    const ds = dateSummary();
    S.drafts = buildDrafts(S.date);
    let d = S.drafts.find(x => x.co.id === S.co);
    if (!d || (!d.items.length && !d.unmatched.size && !d.done)) d = S.drafts.find(x => x.items.length || x.unmatched.size || x.done) || S.drafts[0];
    S.co = d.co.id;
    const pill = (cls, t) => `<span class="pill ${cls}">${t}</span>`;
    const card = x => {
      const empty = !x.items.length && !x.unmatched.size;
      return `<button type="button" class="ab-card${x.done ? " done" : ""}" data-co="${x.co.id}" aria-pressed="${x.co.id === S.co}">
        <h3>${esc(x.co.label)}</h3>
        <div class="big">${empty ? "—" : inr(x.total)}</div>
        <div class="meta">${x.items.length ? `${x.items.length} products · goods of ${x.from === x.to ? fmtD(x.from) : fmtD(x.from) + "–" + fmtD(x.to)} · avg ${x.avgPct.toFixed(1)}%` : `${x.orders.size} orders shipped`}</div>
        <div class="tags">${x.done ? pill("good", "Saved " + esc(x.done.invoiceNo)) : empty ? pill("", "Nothing to bill") : x.blockedBy ? pill("", "After " + fmtD(x.blockedBy)) : pill("warn", "Ready")}${x.noStock > 1 ? pill("bad", x.noStockN + " waiting for stock") : ""}${x.carry - x.noStock > 1 ? pill("acc", inr(x.carry - x.noStock) + " carried forward") : ""}${x.total > 50000 ? pill("bad", "E-way bill needed") : ""}${x.unmatched.size ? pill("bad", x.unmatched.size + " not matched") : ""}${x.hsnBad && !x.done ? pill("bad", x.hsnBad + " HSN missing") : ""}${x.low && !x.done ? pill("warn", x.low + " under 15%") : ""}</div></button>`;
    };
    $("#abBody").innerHTML = `${archFail ? `<div class="banner">Older dates (before the last 15 days) could not load. Press Refresh to try again.</div>` : ""}
      <div class="ab-dates">${ds.map(x => `<button type="button" class="ab-date" data-d="${x.date}" aria-pressed="${x.date === S.date}"><b>${dayName(x.date)} ${fmtD(x.date)}</b><span>${x.billN && x.doneN === x.billN ? '<i class="ok">✓ billed</i>' : x.billN ? x.doneN + "/" + x.billN + " billed" : "no bill"}${x.next ? " · next" : ""}</span></button>`).join("")}</div>
      <div class="ab-cards">${S.drafts.map(card).join("")}</div>
      <div id="abDetail"></div>`;
    $("#abBody").querySelectorAll(".ab-date").forEach(b => b.onclick = () => { S.date = b.dataset.d; draw(); });
    $("#abBody").querySelectorAll(".ab-card").forEach(b => b.onclick = () => { S.co = b.dataset.co; draw(); });
    detail(d);
  }

  function detail(d) {
    const box = $("#abDetail"), foot = $("#abFoot");
    foot.hidden = false;
    const readyAll = S.drafts.filter(x => !x.done && x.items.length && !x.blockedBy && !x.hsnBad && !x.overMrp && (x.total <= CAP || x.co.noCap));
    if (d.done) {
      box.innerHTML = `<div class="banner info">Bill <b>${esc(d.done.invoiceNo)}</b> (${inr(d.done.total)}) is already saved for ${esc(d.co.label)} on ${fmtD(d.date)}. Open it from the Sales list to view or print.</div>`;
      foot.innerHTML = `<span class="msg"></span>${readyAll.length ? `<button class="btn primary" id="abAll">Approve all ${readyAll.length} ready bills</button>` : ""}`;
      wireAll(readyAll); return;
    }
    if (!d.items.length && !d.unmatched.size) { box.innerHTML = `<div class="ab-load">Nothing to bill for ${esc(d.co.label)} on ${fmtD(d.date)}.</div>`; foot.innerHTML = `<span class="msg"></span>${readyAll.length ? `<button class="btn primary" id="abAll">Approve all ${readyAll.length} ready bills</button>` : ""}`; wireAll(readyAll); return; }
    const prodOpts = [...D.prods.values()].sort((a, b) => a.name.localeCompare(b.name));
    box.innerHTML = `
      ${d.unmatched.size ? `<div class="ab-sec"><h4>Not matched — pick the purchased product once (remembered)</h4></div>
      <div class="tablebox ab-um"><table class="ab-t"><thead><tr><th>Sold as</th><th class="r">Qty</th><th>Purchased product</th><th title="Pieces in one sale ÷ pieces in one purchased unit">Sold pack ÷ Bought pack</th><th></th></tr></thead><tbody>
      ${[...d.unmatched.values()].map((u, i) => `<tr data-i="${i}"><td><span class="pn">${esc(u.name)}</span><div class="sub">${esc([u.asin, u.sku].filter(Boolean).join(" · "))}</div></td><td class="r num">${u.qty}</td><td><input class="abPick" autocomplete="off" placeholder="Type product name" data-sold="${esc(u.name)}"></td><td style="white-space:nowrap"><input class="abSp" type="number" min="1" step="1" value="${packOf(u.name)}" style="width:56px" title="Pieces in ONE sale (Amazon pack)"> ÷ <input class="abBp" type="number" min="1" step="1" value="1" style="width:56px" title="Pieces in ONE purchased unit (LOTS / vendor pack)"><div class="sub abPk"></div></td><td style="white-space:nowrap"><button class="btn small primary abSave">Save</button> <button class="btn small abSkip" title="Not billed (gift, freebie, own stock)">Skip</button></td></tr>`).join("")}
      </tbody></table></div>` : ""}
      ${d.blockedBy ? `<div class="banner">Preview only — approve every company's bill of ${dayName(d.blockedBy)} ${fmtD(d.blockedBy)} first (one invoice number series). Bills go in date order so the ₹49,999 split stays correct.</div>` : ""}
      ${d.total > 50000 ? `<div class="banner bad">Over ₹50,000 — make an e-way bill for this invoice on ewaybillgst.gov.in before the goods move.</div>` : ""}
      ${d.noStock > 1 ? `<div class="banner">${d.noStockN} product${d.noStockN > 1 ? "s" : ""} (${inr(d.noStock)}) not billed — no stock left — total purchased is already billed. Save the purchase bill and they bill automatically. They go on the first bill after the purchase is saved, so stock never goes negative.
        <div class="sub" style="margin-top:6px">${(d.waitList || []).slice(0, 8).map(w => `${esc(w.name)} — ${+w.qty.toFixed(2)} short (${inr(w.val)})`).join(" · ")}${(d.waitList || []).length > 8 ? ` · +${d.waitList.length - 8} more` : ""}</div></div>` : ""}
      ${d.carry - d.noStock > 1 ? `<div class="banner info">${inr(d.carry - d.noStock)} of goods did not fit under ₹49,999 and moves to the next working day.</div>` : ""}
      <div class="ab-sec"><h4>Bill to ${esc(d.co.label)} · ${dayName(d.date)} ${fmtD(d.date)} · goods shipped ${d.from === d.to ? fmtD(d.from) : fmtD(d.from) + " – " + fmtD(d.to)}</h4>
        <div class="ab-sum"><span>Cost <b>${inr(d.cost)}</b></span><span>Taxable <b>${inr(d.taxable)}</b></span><span>GST <b>${inr(d.gst)}</b></span><span>Profit <b>${inr(d.profit)}</b> (${d.avgPct.toFixed(1)}%)</span></div></div>
      <div class="tablebox"><table class="ab-t"><thead><tr><th>Product</th><th class="hm">HSN</th><th class="r">Qty</th><th class="r hm">Cost/unit</th><th class="r">Rate (ex-GST)</th><th class="r">Profit %</th><th class="r hm">MRP</th><th class="r hm">GST</th><th class="r">Amount</th></tr></thead><tbody>
      ${d.items.map((i, n) => `<tr data-n="${n}" class="${i.overMrp || i.hsnBad ? "bad" : i.pct < MIN_PCT - 0.05 ? "warn" : ""}">
        <td><span class="pn">${esc(i.p.name)}</span><div class="sub">${esc(i.p.noBill ? "No purchase bill yet — LOTS list price" : i.p.sup + (i.p.date ? " · " + fmtD(i.p.date) : ""))} · ${esc(i.L.via)} · <a href="#" class="abChg" data-n="${n}" style="color:var(--gold-2,#B08A36);font-weight:600">Change match / pack</a></div><div class="sub" title="${esc([...i.L.src].map(([k, v]) => v.q + " × " + k + (v.u !== 1 ? " (" + (+v.u.toFixed(3)) + " each)" : "")).join("\n"))}">Sold: ${esc([...i.L.src].slice(0, 2).map(([k, v]) => v.q + " × " + k + (v.u !== 1 ? " (×" + (+v.u.toFixed(3)) + ")" : "")).join(" · "))}${i.L.src.size > 2 ? " · +" + (i.L.src.size - 2) + " more" : ""}</div></td>
        <td class="hm"><input class="h${i.hsnBad ? " bad" : ""}" data-k="hsn" value="${esc(i.hsn)}" inputmode="numeric" placeholder="HSN"></td>
        <td class="r num">${+i.qty.toFixed(3)}</td>
        <td class="r num hm">${inr(i.p.cost, 2)}</td>
        <td class="r"><input data-k="rate" class="${i.overMrp ? "bad" : ""}" value="${i.rate.toFixed(2)}" inputmode="decimal"></td>
        <td class="r num">${i.pct.toFixed(1)}%${i.capped ? `<div class="sub">MRP limit</div>` : ""}</td>
        <td class="r num hm">${i.p.mrp ? inr(i.p.mrp, 2) : "—"}</td>
        <td class="r num hm">${i.p.gst}%</td>
        <td class="r num">${inr(i.qty * i.rate * (1 + i.p.gst / 100), 2)}</td></tr>`).join("")}
      </tbody></table></div>
      <p class="note" style="margin:0">Rate = purchase cost + ${MAX_PCT}%. Where that crosses MRP it is lowered to MRP (yellow = below ${MIN_PCT}%, red = fix before saving). A rate or HSN you change applies to that product on every bill. Quantities are set by the ₹49,999 split.</p>`;
    box.querySelectorAll(".abChg").forEach(a => a.onclick = e => { e.preventDefault(); changeMatch(d.items[+a.dataset.n], prodOpts); });
    // edits
    box.querySelectorAll("tr[data-n] input").forEach(inp => inp.onchange = () => {
      const i = d.items[+inp.closest("tr").dataset.n], k = inp.dataset.k;
      const e = (EDIT[i.L.key] ||= {});
      e[k] = k === "hsn" ? inp.value.trim() : num(inp.value);
      PLAN = null; draw();
    });
    // product search for not-matched rows: searches product NAMES only (vendor shown small underneath)
    abSearch(box, prodOpts);
    // unmatched picks
    const um = [...d.unmatched.values()];
    const pkTxt = tr => { const sp = Math.max(1, num(tr.querySelector(".abSp").value)), bp = Math.max(1, num(tr.querySelector(".abBp").value)), u = sp / bp;
      tr.querySelector(".abPk").textContent = u === 1 ? "1 sale = 1 purchased unit" : u < 1 ? `1 purchased unit = ${+(1 / u).toFixed(2)} sales` : `1 sale = ${+u.toFixed(2)} purchased units`; };
    box.querySelectorAll("tr[data-i]").forEach(tr => { if (!tr.querySelector(".abSp")) return; pkTxt(tr);
      tr.querySelectorAll(".abSp,.abBp").forEach(x => x.oninput = () => pkTxt(tr));
      tr.querySelector(".abPick").addEventListener("change", () => { const p = prodOpts.find(x => x.name === tr.querySelector(".abPick").value.trim()); if (p) { tr.querySelector(".abBp").value = packOf(p.name); pkTxt(tr); } }); });
    box.querySelectorAll(".abSave").forEach(b => b.onclick = async () => {
      const tr = b.closest("tr"), u = um[+tr.dataset.i], nm = tr.querySelector(".abPick").value.trim();
      const p = prodOpts.find(x => x.name === nm); if (!p) return toast("Pick a product from the list.");
      b.disabled = true;
      try { await rememberPick(u, p.key, num(tr.querySelector(".abSp").value) / Math.max(1, num(tr.querySelector(".abBp").value))); toast("Matched — remembered for next time"); draw(); } catch (e) { b.disabled = false; toast("Not saved: " + e.message, 5000); }
    });
    box.querySelectorAll(".abSkip").forEach(b => b.onclick = async () => {
      const u = um[+b.closest("tr").dataset.i]; b.disabled = true;
      try { await rememberPick(u, "__skip"); toast("Skipped — will not be billed"); draw(); } catch (e) { b.disabled = false; toast("Not saved: " + e.message, 5000); }
    });
    const block = d.blockedBy ? `Approve ${fmtD(d.blockedBy)} first` : d.hsnBad ? `Enter ${d.hsnBad} missing HSN` : d.overMrp ? "A rate is above MRP" : d.total > CAP && !d.co.noCap ? "Above ₹49,999" : "";
    foot.innerHTML = `<span class="msg">${d.unmatched.size ? `<span class="up">${d.unmatched.size} product${d.unmatched.size > 1 ? "s" : ""} not matched will be left out.</span>` : block ? `<span class="up">${block}</span>` : `${d.items.length} products · total <b>${inr(d.total)}</b>`}</span>
      ${readyAll.length > 1 ? `<button class="btn" id="abAll">Approve all ${readyAll.length} ready</button>` : ""}
      <button class="btn primary" id="abOne" ${block || !d.items.length ? "disabled" : ""}>Approve &amp; save bill</button>`;
    $("#abOne").onclick = async () => {
      if (d.unmatched.size && !(await askYes(`${d.unmatched.size} not-matched products will NOT be on this bill. Save anyway?`, "Save anyway"))) return;
      await runSave([d]);
    };
    wireAll(readyAll);
  }
  function wireAll(list) {
    const b = $("#abAll"); if (!b) return;
    b.onclick = async () => {
      const um = list.filter(x => x.unmatched.size).length;
      if (!(await askYes(`Save ${list.length} bill${list.length > 1 ? "s" : ""} for ${fmtD(S.date)}?${um ? `\n${um} of them have not-matched products that will be left out.` : ""}`, "Save bills"))) return;
      await runSave(natural(list));
    };
  }
  /* Same order every day looks machine-made. Each date gets its own company order (fixed for that date). */
  const hsh = t => { let h = 2166136261; for (const c of String(t)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0; };
  const natural = list => list.slice().sort((a, b) => a.date.localeCompare(b.date) || hsh(a.date + "|" + a.co.gstin) - hsh(b.date + "|" + b.co.gstin));
  /* =====================================================================
     E-WAY BILL FILE — one JSON for the e-way bill portal's Bulk Generation (ewaybillgst.gov.in → e-Waybill → Generate Bulk)
     ===================================================================== */
  const EWB_KEY = "aikmEwbDefaults";
  function ewbDefaults() { try { return JSON.parse(localStorage.getItem(EWB_KEY) || "{}"); } catch (e) { return {}; } }
  function ewbScreen() {
    const df = ewbDefaults(), from = todayIso().slice(0, 8) + "01", to = todayIso();
    $("#abFoot").hidden = true;
    $("#abBody").innerHTML = `
      <div class="ab-sec"><h4>E-way bill file — saved bills over ₹50,000</h4><button class="btn small" id="ewbBack">← Back to bills</button></div>
      <div class="icard"><div class="grid4">
        <label class="f">From<input type="date" id="ewbFrom" value="${from}"></label>
        <label class="f">To<input type="date" id="ewbTo" value="${to}"></label>
        <label class="f">Vehicle no.<input id="ewbVeh" value="${esc(df.veh || "")}" placeholder="UP16AB1234" style="text-transform:uppercase"></label>
        <label class="f">Distance (km)<input id="ewbKm" inputmode="numeric" value="${esc(df.km || "10")}"></label>
        <label class="f">Dispatch pincode<input id="ewbPin" inputmode="numeric" value="${esc(df.pin || "201301")}"></label>
      </div></div>
      <div id="ewbList"></div>`;
    $("#ewbBack").onclick = () => draw();
    ["#ewbFrom", "#ewbTo"].forEach(s => $(s).onchange = list);
    function list() {
      const f = $("#ewbFrom").value, t = $("#ewbTo").value;
      const inv = Object.values(D.abSales).filter(v => v.status !== "Cancelled" && num(v.total) > 50000 && v.invoiceDate >= f && v.invoiceDate <= t).sort((a, b) => a.invoiceDate.localeCompare(b.invoiceDate) || String(a.invoiceNo).localeCompare(String(b.invoiceNo)));
      $("#ewbList").innerHTML = inv.length ? `<div class="tablebox"><table class="ab-t"><thead><tr><th class="ck"><input type="checkbox" id="ewbAll" checked></th><th>Date</th><th>Bill no.</th><th>Customer</th><th class="r">Total</th><th class="r">Items</th></tr></thead><tbody>
        ${inv.map((v, i) => `<tr><td class="ck"><input type="checkbox" class="ewbCk" data-i="${i}" checked></td><td class="num">${fmtD(v.invoiceDate)}</td><td class="mono">${esc(v.invoiceNo)}</td><td>${esc(v.customer)}</td><td class="r num">${inr(v.total)}</td><td class="r num">${(v.items || []).length}</td></tr>`).join("")}
        </tbody></table></div>
        <div class="row" style="margin-top:12px"><button class="btn primary" id="ewbGo">Download e-way bill file</button><span class="note">Then: ewaybillgst.gov.in → e-Waybill → Generate Bulk → choose this file → Upload → Generate.</span></div>`
        : `<div class="ab-load">No saved bills over ₹50,000 between ${fmtD(f)} and ${fmtD(t)}.</div>`;
      const all = $("#ewbAll"); if (all) all.onchange = () => document.querySelectorAll(".ewbCk").forEach(c => c.checked = all.checked);
      const go = $("#ewbGo"); if (go) go.onclick = () => {
        const veh = $("#ewbVeh").value.toUpperCase().replace(/[^A-Z0-9]/g, ""), km = Math.max(1, Math.round(num($("#ewbKm").value))), pin = String($("#ewbPin").value).trim();
        if (!/^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/.test(veh)) return toast("Enter a valid vehicle number, like UP16AB1234.");
        if (!/^\d{6}$/.test(pin)) return toast("Dispatch pincode must be 6 digits.");
        try { localStorage.setItem(EWB_KEY, JSON.stringify({ veh, km, pin })); } catch (e) {}
        const pick = [...document.querySelectorAll(".ewbCk")].filter(c => c.checked).map(c => inv[+c.dataset.i]);
        if (!pick.length) return toast("Tick at least one bill.");
        const json = ewbJson(pick, { veh, km, pin });
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(json, null, 1)], { type: "application/json" }));
        a.download = `AIKM-eway-bills-${pick[0].invoiceDate}-to-${pick[pick.length - 1].invoiceDate}-made-${new Date().toTimeString().slice(0, 5).replace(":", "")}.json`;   // time in the name: a fresh file is never mixed up with an older download a.click();
        toast(`E-way bill file downloaded for ${pick.length} bill${pick.length > 1 ? "s" : ""}.`, 5000);
      };
    }
    list();
  }
  /* HSN for the e-way bill portal (owner 5 Dec 2026: "INVALID HSN CODE 9109100 / 40299"): spices, dairy etc. start with 0
     (0910 91 00, 0402 99). As a number the 0 was lost -> portal refused. Codes are 4/6/8 digits: a lost 0 is put back,
     and a code starting with 0 is sent as text so the 0 stays. */
  const hsnFix = h => { let x = String(h ?? "").replace(/\D/g, ""); if (x.length % 2 === 1) x = "0" + x; return x; };
  const hsnOut = h => (/^0/.test(h) ? h : +h || 0);
  function ewbJson(invs, o) {
    const st = D.settings || {}, g = String(st.gstin || "09AARCA8877D2ZZ").toUpperCase(), sc = +g.slice(0, 2);
    const cut = (t, n) => String(t || "").replace(/\s+/g, " ").trim().slice(0, n);
    const addr = String(st.address || "");
    const dmy = s => s.split("-").reverse().join("/");
    return {
      version: "1.0.0621",
      billLists: invs.map(v => {
        const cg = String(v.customerGstin || "").toUpperCase(), tc = +(cg.slice(0, 2) || v.stateCode || sc);
        const cust = D.customers.find(c => String(c.gstin || "").toUpperCase() === cg) || {};
        const toPin = String(cust.pincode || (String(v.customerAddress || "").match(/\b(\d{6})\b(?!.*\b\d{6}\b)/) || [])[1] || "");
        const inter = tc !== sc;
        // one line per HSN + GST rate keeps the e-way bill short (portal limit 250 lines)
        const grp = new Map();
        (v.items || []).forEach(it => {
          const h = hsnFix(it.hsn), k = h + "|" + num(it.gstPct), x = grp.get(k) || { hsn: h, g: num(it.gstPct), q: 0, tx: 0, names: [] };
          // same line maths as the sale bill (qty x rate - discount), so item totals = bill taxable
          x.q += num(it.qty); x.tx += money(num(it.qty) * num(it.rate) * (1 - num(it.discPct) / 100)); if (x.names.length < 3) x.names.push(it.name); grp.set(k, x);
        });
        // paise rounding: put any difference on the biggest line so the lines add up exactly to the bill's taxable value
        const gl = [...grp.values()], diff = money(money(v.taxable) - money(gl.reduce((a, x) => a + money(x.tx), 0)));
        if (gl.length && diff && Math.abs(diff) < 5) { const big = gl.reduce((a, b) => (b.tx > a.tx ? b : a)); big.tx = money(big.tx + diff); }
        const items = gl.map((x, i) => ({
          itemNo: i + 1, productName: cut(x.names[0], 100), productDesc: cut(x.names.join(", ") + (x.names.length >= 3 ? " etc." : ""), 100),
          hsnCode: hsnOut(x.hsn), quantity: money(x.q), qtyUnit: "NOS", taxableAmount: money(x.tx),
          sgstRate: inter ? 0 : x.g / 2, cgstRate: inter ? 0 : x.g / 2, igstRate: inter ? x.g : 0, cessRate: 0, cessNonAdvol: 0,
        }));
        const main = [...grp.values()].sort((a, b) => b.tx - a.tx)[0];
        return {
          userGstin: g, supplyType: "O", subSupplyType: 1, subSupplyDesc: "", docType: "INV", docNo: String(v.invoiceNo), docDate: dmy(v.invoiceDate),
          fromGstin: g, fromTrdName: cut(st.company, 100), fromAddr1: cut(addr, 120), fromAddr2: "", fromPlace: "Noida", fromPincode: +o.pin, fromStateCode: sc, actualFromStateCode: sc,
          toGstin: cg || "URP", toTrdName: cut(v.customer, 100), toAddr1: cut(cust.address || v.customerAddress, 120), toAddr2: "", toPlace: cut(cust.city || "Noida", 50), toPincode: +toPin || +o.pin, toStateCode: tc, actualToStateCode: tc,
          transactionType: 1, totalValue: money(v.taxable), cgstValue: money(v.cgst), sgstValue: money(v.sgst), igstValue: money(v.igst), cessValue: 0, TotNonAdvolVal: 0,
          OthValue: money(v.roundOff), totInvValue: money(v.total),
          transMode: 1, transDistance: String(o.km), transporterName: "", transporterId: "", transDocNo: "", transDocDate: "", vehicleNo: o.veh, vehicleType: "R",
          mainHsnCode: main ? hsnOut(main.hsn) : 0, itemList: items,
        };
      }),
    };
  }

  /* =====================================================================
     DUPLICATES TAB — finds the same product saved under 2+ names/barcodes (e.g. a new barcode on a LOTS bill)
     so they can be merged after checking. Uses the tool's own merge list (setting "product_merge"),
     so the main tool, stock and auto bills all follow the merge.
     ===================================================================== */
  const SIZE_RE = /(\d+(?:\.\d+)?)\s*(kgs?|gms?|grams?|gr|g|ml|ltrs?|litres?|liters?|l|pcs?|pc|n|u|s|tabs?|caps?|cap)\b/gi;
  const UNITN = { kg: "kg", kgs: "kg", g: "g", gm: "g", gms: "g", gram: "g", grams: "g", gr: "g", ml: "ml", l: "l", ltr: "l", ltrs: "l", litre: "l", litres: "l", liter: "l", liters: "l", pc: "pc", pcs: "pc", n: "pc", u: "pc", s: "pc", tab: "tab", tabs: "tab", cap: "cap", caps: "cap" };
  function sizeSig(name) {
    const out = []; let m; SIZE_RE.lastIndex = 0;
    while ((m = SIZE_RE.exec(String(name || "")))) { let v = +m[1], u = UNITN[m[2].toLowerCase()] || m[2].toLowerCase(); if (u === "kg") { v *= 1000; u = "g"; } if (u === "l") { v *= 1000; u = "ml"; } out.push(v + u); }
    return out.sort().join(",");
  }
  const STOP = new Set(["the", "and", "of", "with", "pack", "new", "mrp", "rs", "pk", "pouch", "jar", "bottle", "box", "free", "offer"]);
  const toks = name => new Set(String(name || "").toLowerCase().replace(SIZE_RE, " ").replace(/[^a-z0-9]+/g, " ").split(" ").filter(w => w.length > 1 && !STOP.has(w) && !/^\d+$/.test(w)));
  let DUP = null;
  /* Merge whole groups into their first item (latest purchase). Reads the saved list fresh so nothing is lost. */
  async function mergeGroups(list) {
    const cur = ((await sb("GET", "docs?kind=eq.setting&id=eq.product_merge&select=data"))[0] || {}).data || {};
    const m = { map: cur.map || {}, names: cur.names || {}, labels: cur.labels || {}, info: cur.info || {} };
    list.forEach(grp => { const keep = grp.items[0];
      grp.items.slice(1).forEach(x => { if (x.key !== keep.key) { m.map[x.key] = keep.key; m.labels[x.key] = x.name; if (m.info[x.key] && !m.info[keep.key]) m.info[keep.key] = m.info[x.key]; } });
      if (m.map[keep.key]) delete m.map[keep.key];
      if (!m.names[keep.key]) m.names[keep.key] = keep.name; });
    await sbPut([{ kind: "setting", id: "product_merge", data: { ...m, savedAt: nowIso() } }]);
  }
  /* Same name + same size = one product, whatever the barcode. Runs by itself each time the tool opens,
     so a new barcode on a new bill is folded into the existing product automatically. */
  async function autoMergeSame() {
    await loadDups();
    const sure = DUP.groups.filter(g => g.sure);
    if (!sure.length) return 0;
    await mergeGroups(sure);
    DUP.groups = DUP.groups.filter(g => !g.sure); D = null;
    return sure.length;
  }
  async function loadDups() {
    const rows = await sbAll(`kind=in.(bill,setting,dup_ignore)&select=kind,id,data`);
    const merge = (rows.find(r => r.kind === "setting" && r.id === "product_merge") || {}).data || { map: {}, names: {}, labels: {}, info: {} };
    const ignore = new Set(rows.filter(r => r.kind === "dup_ignore").map(r => r.id));
    const to = k => { let i = 0; while (merge.map && merge.map[k] && merge.map[k] !== k && i++ < 20) k = merge.map[k]; return k; };
    const P = new Map();          // final key -> product
    for (const r of rows) {
      if (r.kind !== "bill") continue;
      const b = r.data; if (!b || !b.items || b.docType === "credit") continue;
      b.items.forEach(it => {
        if (!it.name) return;
        const key = to(pkey(it)), u = num(it.qty) + num(it.free);
        const x = P.get(key) || { key, name: "", barcode: key.startsWith("bc:") ? key.slice(3) : "", last: "", sup: "", qty: 0, bills: 0, rate: 0, mrp: 0 };
        x.qty += u; x.bills++;
        if ((b.billDate || "") >= x.last) Object.assign(x, { last: b.billDate || "", sup: b.supplier || "", name: withSize(it.name, it.pack), rate: num(it.rate), mrp: num(it.mrp) || x.mrp });
        P.set(key, x);
      });
    }
    for (const x of P.values()) { const nm = (merge.names || {})[x.key]; if (nm) x.name = nm; x.sz = sizeSig(x.name); x.tk = toks(x.name); }
    // group: same name & size = sure; very similar name & same size = possible
    const list = [...P.values()], parent = new Map(list.map(x => [x.key, x.key])), why = new Map();
    const find = k => { while (parent.get(k) !== k) k = parent.get(k); return k; };
    const join = (a, b, w) => { const ra = find(a.key), rb = find(b.key); if (ra !== rb) parent.set(rb, ra); why.set(a.key, w); why.set(b.key, w); };
    const byName = new Map(); list.forEach(x => { const k = normName(x.name).replace(/\s+/g, ""); (byName.get(k) || byName.set(k, []).get(k)).push(x); });
    byName.forEach(g => { for (let i = 1; i < g.length; i++) join(g[0], g[i], "same name"); });
    const byTok = new Map(); list.forEach(x => x.tk.forEach(t => (byTok.get(t) || byTok.set(t, []).get(t)).push(x)));
    const seen = new Set();
    list.forEach(a => {
      const cand = new Set(); a.tk.forEach(t => { const l = byTok.get(t); if (l && l.length < 60) l.forEach(b => cand.add(b)); });
      cand.forEach(b => {
        if (b.key <= a.key || a.sz !== b.sz || !a.sz) return;
        const pk = a.key + "|" + b.key; if (seen.has(pk)) return; seen.add(pk);
        let hit = 0; a.tk.forEach(t => { if (b.tk.has(t)) hit++; });
        const sim = hit / Math.max(a.tk.size, b.tk.size);
        if (sim >= 0.8) join(a, b, why.get(a.key) === "same name" ? "same name" : "similar name");
      });
    });
    const groups = new Map(); list.forEach(x => { const r = find(x.key); (groups.get(r) || groups.set(r, []).get(r)).push(x); });
    const out = [...groups.values()].filter(g => g.length > 1).map(g => {
      g.sort((a, b) => b.last.localeCompare(a.last) || b.qty - a.qty);
      const sig = g.map(x => x.key).sort().join("|");
      return { items: g, sig, sure: g.every(x => normName(x.name).replace(/\s+/g, "") === normName(g[0].name).replace(/\s+/g, "")), id: "dup:" + sig.slice(0, 180) };
    }).filter(g => !ignore.has(g.id)).sort((a, b) => (b.sure - a.sure) || a.items[0].name.localeCompare(b.items[0].name));
    DUP = { merge, groups: out };
    return DUP;
  }
  function dupMount() {
    const nav = document.querySelector("nav.tabs"), wrap = document.querySelector(".wrap");
    if (!nav || !wrap || document.getElementById("tabDups")) return !!document.getElementById("tabDups");
    const t = document.createElement("button");
    t.className = "tab"; t.id = "tabDups"; t.type = "button"; t.setAttribute("role", "tab"); t.dataset.tab = "dups"; t.setAttribute("aria-selected", "false");
    t.innerHTML = `Duplicates<span class="c" id="cDups">…</span>`;
    nav.append(t);
    const sec = document.createElement("section"); sec.className = "panel"; sec.id = "p-dups"; sec.hidden = true; wrap.append(sec);
    t.onclick = () => {
      document.querySelectorAll(".wrap > section.panel").forEach(p => p.hidden = p !== sec);
      document.querySelectorAll("nav.tabs .tab").forEach(b => b.setAttribute("aria-selected", String(b === t)));
      dupRender(true);
    };
    nav.querySelectorAll(".tab").forEach(b => { if (b !== t) b.addEventListener("click", () => { sec.hidden = true; t.setAttribute("aria-selected", "false"); }); });
    setTimeout(() => autoMergeSame().then(n => { const c = $("#cDups"); if (c) c.textContent = DUP.groups.length; if (n) { toast(`${n} same-name product${n > 1 ? "s" : ""} joined into one (different barcodes ignored). The tool refreshes within 30 seconds.`, 6000); if (!$("#p-dups").hidden) dupRender(false); } }).catch(e => console.warn("auto merge", e)), 2500);
    return true;
  }
  const iv2 = setInterval(() => { if (dupMount()) clearInterval(iv2); }, 700);
  async function dupRender(reload) {
    const sec = $("#p-dups");
    if (reload || !DUP) { sec.innerHTML = `<div class="ab-load">Looking for duplicate products…</div>`; try { await loadDups(); } catch (e) { sec.innerHTML = `<div class="ab-load">Could not load: ${esc(e.message)}</div>`; return; } }
    const c = $("#cDups"); if (c) c.textContent = DUP.groups.length;
    const g = DUP.groups;
    sec.innerHTML = `
      <div class="banner info">Same product saved twice (new barcode, different spelling). <b>Same name + same size is now joined automatically</b> (barcode ignored). Below are only <b>similar</b> names — pick the one to <b>keep</b>, then <b>Merge</b>. Different sizes are never grouped. Stock, prices and auto bills follow the merge. Nothing changes until you press Merge.</div>
      ${g.some(x => x.sure) ? `<div class="row between"><span class="note">${g.filter(x => x.sure).length} groups have exactly the same name · ${g.filter(x => !x.sure).length} are similar (check those one by one)</span><button class="btn small" id="dAllSure">Merge all "Same name" into latest</button></div>` : ""}
      ${g.length ? g.map((grp, gi) => `<div class="tablebox" data-g="${gi}"><table class="ab-t"><thead><tr><th style="width:60px">Keep</th><th style="width:60px" title="Untick a product that is NOT the same — it stays separate">Same?</th><th>${grp.sure ? '<span class="pill bad">Same name</span>' : '<span class="pill warn">Similar name — check</span>'}</th><th>Barcode</th><th>Last bought</th><th class="r">Bought</th><th class="r">Rate</th><th class="r">MRP</th></tr></thead><tbody>
        ${grp.items.map((x, i) => `<tr><td><input type="radio" name="keep${gi}" value="${i}" ${i === 0 ? "checked" : ""} style="width:18px;height:18px"></td><td><input type="checkbox" class="dInc" data-i="${i}" checked style="width:18px;height:18px"></td><td><span class="pn">${esc(x.name)}</span><div class="sub">${esc(x.sup)}</div></td><td class="mono sub">${esc(x.barcode || "—")}</td><td class="num">${x.last ? fmtD(x.last) + " " + x.last.slice(2, 4) : "—"}</td><td class="r num">${+x.qty.toFixed(2)} <span class="sub">(${x.bills} bills)</span></td><td class="r num">${x.rate ? inr(x.rate, 2) : "—"}</td><td class="r num">${x.mrp ? inr(x.mrp, 2) : "—"}</td></tr>`).join("")}
        </tbody></table><div class="row" style="padding:10px 12px;justify-content:flex-end"><span class="msg note" style="margin-right:auto"></span><button class="btn small dIgn">Not duplicate</button><button class="btn small primary dMerge">Merge ticked into kept</button></div></div>`).join("")
      : `<div class="ab-load">No duplicate products found. 👍</div>`}`;
    const all = $("#dAllSure"); if (all) all.onclick = async () => {
      const sure = g.filter(x => x.sure);
      if (!(await askYes(`Merge ${sure.length} "Same name" groups, each into its latest purchase?`, `Merge ${sure.length} groups`))) return;
      all.disabled = true; all.textContent = "Merging…";
      try { await mergeGroups(sure); DUP.groups = g.filter(x => !x.sure); D = null; toast(`Merged ${sure.length} groups. The tool refreshes within 30 seconds.`, 5000); dupRender(false); }
      catch (e) { all.disabled = false; all.textContent = "Merge all \"Same name\" into latest"; toast("Not merged: " + e.message, 6000); }
    };
    sec.querySelectorAll("[data-g]").forEach(box => {
      const grp = g[+box.dataset.g], msg = box.querySelector(".msg");
      box.querySelectorAll("input[type=radio]").forEach(r => r.onchange = () => { const c = box.querySelector(`.dInc[data-i="${r.value}"]`); if (c) c.checked = true; });
      box.querySelector(".dIgn").onclick = async () => {
        try { await sbPut([{ kind: "dup_ignore", id: grp.id, data: { keys: grp.items.map(x => x.key), at: nowIso() } }]); DUP.groups.splice(DUP.groups.indexOf(grp), 1); toast("Marked as different products"); dupRender(false); }
        catch (e) { msg.textContent = "Not saved: " + e.message; }
      };
      box.querySelector(".dMerge").onclick = async () => {
        const keep = grp.items[+box.querySelector("input[type=radio]:checked").value];
        const inc = new Set([...box.querySelectorAll(".dInc")].filter(c => c.checked).map(c => grp.items[+c.dataset.i]));
        if (!inc.has(keep)) { msg.textContent = "Tick “Same?” on the product you keep."; return; }
        const rest = grp.items.filter(x => x !== keep && inc.has(x)), apart = grp.items.filter(x => !inc.has(x));
        if (!rest.length) { msg.textContent = "Tick at least one more product to merge — or press Not duplicate."; return; }
        if (!(await askYes(`Merge ${rest.length} product${rest.length > 1 ? "s" : ""} into:\n${keep.name} (${keep.barcode || "no barcode"})?\n\n${rest.map(x => "• " + x.name + " (" + (x.barcode || "no barcode") + ")").join("\n")}`, "Merge"))) return;
        box.querySelectorAll("button").forEach(b => b.disabled = true); msg.textContent = "Merging…";
        try {
          const cur = ((await sb("GET", "docs?kind=eq.setting&id=eq.product_merge&select=data"))[0] || {}).data || {};
          const m = { map: cur.map || {}, names: cur.names || {}, labels: cur.labels || {}, info: cur.info || {} };
          rest.forEach(x => { if (x.key !== keep.key) { m.map[x.key] = keep.key; m.labels[x.key] = x.name; if (m.info[x.key] && !m.info[keep.key]) m.info[keep.key] = m.info[x.key]; } });
          if (m.map[keep.key]) delete m.map[keep.key];
          if (!m.names[keep.key]) m.names[keep.key] = keep.name;
          await sbPut([{ kind: "setting", id: "product_merge", data: { ...m, savedAt: nowIso() } }]);
          if (apart.length) {   // the unticked ones are different products: don't suggest them with the kept one again
            const sig = [keep, ...apart].map(x => x.key).sort().join("|");
            await sbPut([{ kind: "dup_ignore", id: "dup:" + sig.slice(0, 180), data: { keys: [keep, ...apart].map(x => x.key), at: nowIso() } }]);
          }
          DUP.groups.splice(DUP.groups.indexOf(grp), 1); D = null;
          toast(`Merged into ${keep.name}. The tool refreshes within 30 seconds.`, 5000); dupRender(false);
        } catch (e) { box.querySelectorAll("button").forEach(b => b.disabled = false); msg.textContent = "Not merged: " + e.message; }
      };
    });
  }

  /* =====================================================================
     LOTS PDF REPAIR — the main tool's LOTS PDF reader skips lines whose article no. has a prefix
     ("*100136731", "TM 8850006962800"), which saved some bills with 0 product lines.
     This re-reads those PDFs with the prefix handled and fills the lines in, only when the
     lines add up to the printed total. Runs quietly a few seconds after the page opens.
     ===================================================================== */
  const GAS_URL = "https://script.google.com/macros/s/AKfycbzQLjDLx1PkJ2IquZKcRyyaEMgIj1AANtjOevQRHepjnUHaecleSGdYxD-Ky0e2jGoJ/exec", GAS_KEY = "aikm_t6JIARbQD360oZ8MiZnE4oE-";
  async function lotsPdfLines(doc) {
    const f = t => parseFloat(String(t).replace(/,/g, "")) || 0, r2 = t => Math.round(100 * t) / 100, rows = [];
    for (let pg = 1; pg <= doc.numPages; pg++) {
      const tc = await (await doc.getPage(pg)).getTextContent(), ln = [];
      for (const it of tc.items) { if (!it.str || !it.str.trim()) continue; const y = it.transform[5]; let L = ln.find(l => Math.abs(l.y - y) < 2.5); if (!L) ln.push(L = { y, it: [] }); L.it.push({ x: it.transform[4], s: it.str.trim() }); }
      ln.sort((a, b) => b.y - a.y).forEach(l => rows.push(l.it.sort((a, b) => a.x - b.x).map(c => c.s)));
    }
    const items = []; let totalRow = null;
    for (let t of rows) {
      if (t[0] === "Total:") { totalRow = t; break; }
      if (/^[A-Z*]{1,4}$/.test(t[0]) && /^\d{6,14}$/.test(t[1] || "")) t = t.slice(1);
      const m0 = String(t[0] || "").match(/^[A-Z*]{1,4}\s*(\d{6,14})$/); if (m0) t = [m0[1], ...t.slice(1)];
      if (!/^\d{6,14}$/.test(t[0]) || t.length < 15) continue;
      const last = t.slice(-14), [q, , , amt, disc, tx, cg, , sg] = last, mid = t.slice(1, t.length - 14);
      const hsn = /^\d{4,8}$/.test(mid[mid.length - 1]) ? mid.pop() : "";
      if (!/^[\d.]+$/.test(q) || !hsn) return null;          // a line we can't read — don't guess
      const qty = f(q), a = f(amt), d = Math.abs(f(disc));
      items.push({ name: mid.join(" "), barcode: t[0], hsn, pack: "", qty, free: 0, mrp: 0, rate: qty ? r2(a / qty) : 0, discPct: a ? r2(d / a * 100) : 0, gstPct: r2(f(cg) + f(sg)), taxable: f(tx), lineTotal: f(last[12]), batch: "", exp: "" });
    }
    const nums = (totalRow || []).filter(c => /^-?[\d,]+\.\d+$/.test(c)).map(f);
    return { items, sum: r2(items.reduce((a, i) => a + i.lineTotal, 0)), printed: nums[nums.length - 1] || 0 };
  }
  async function repairLotsPdf() {
    if (!window.pdfjsLib) return;
    const rows = await sb("GET", `docs?kind=eq.bill&data->>itemsFrom=eq.lots-pdf&data->items=eq.%5B%5D&select=id,fy,data&limit=50`).catch(() => []);
    let fixed = 0;
    for (const r of rows) {
      try {
        const img = ((r.data && r.data.images) || []).find(i => /pdf/i.test(i.type || i.name || "")); if (!img) continue;
        const res = await (await fetch(GAS_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ token: GAS_KEY, action: "photo", data: { id: img.id } }) })).json();
        if (!res.ok) continue;
        const bin = atob(res.data.b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        const p = await lotsPdfLines(await window.pdfjsLib.getDocument({ data: u8 }).promise);
        if (!p || !p.items.length || Math.abs(p.sum - p.printed) > 1 || Math.abs(Math.round(p.sum) - Math.round(num(r.data.total))) > 1) continue;
        const d = { ...r.data, items: p.items, roundOff: money(num(r.data.total) - p.sum), updatedAt: nowIso(), repairedAt: nowIso() };
        await sbPut([{ kind: "bill", id: r.id, fy: r.fy, data: d }]); fixed++;
      } catch (e) { console.warn("LOTS PDF repair", r.id, e); }
    }
    if (fixed) toast(`${fixed} LOTS bill${fixed > 1 ? "s" : ""} had no product lines — lines added from the PDF. Refreshing…`, 6000);
  }
  setTimeout(() => { repairLotsPdf().catch(() => {}); }, 9000);
  setInterval(() => { if (!document.hidden) repairLotsPdf().catch(() => {}); }, 10 * 60 * 1000);

  async function runSave(list) {
    if (S.busy) return; S.busy = true;
    const msg = $("#abFoot .msg"); $("#abFoot").querySelectorAll("button").forEach(b => b.disabled = true);
    const ok = [], bad = [];
    for (const d of list) {
      if (msg) msg.textContent = `Saving ${d.co.label}…`;
      try { const inv = await saveDraft(d); ok.push(inv.invoiceNo); } catch (e) { bad.push(d.co.label + ": " + e.message); }
    }
    S.busy = false; PLAN = null;
    if (ok.length) toast(`Saved ${ok.join(", ")}. They appear in Sales within 30 seconds.`, 6000);
    if (bad.length) toast("Not saved — " + bad.join(" · "), 8000);
    draw();
  }

  /* ---------- bill copy viewer (photos / PDF saved with the purchase bill, from Google Drive) ---------- */
  const COPY = {};
  async function copyUrl(img) {
    if (COPY[img.id]) return COPY[img.id];
    const res = await (await fetch(GAS_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ token: GAS_KEY, action: "photo", data: { id: img.id } }) })).json();
    if (!res.ok) throw new Error(res.error || "Could not load the bill copy");
    const bin = atob(res.data.b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return (COPY[img.id] = { url: URL.createObjectURL(new Blob([u8], { type: res.data.mime })), pdf: /pdf/i.test(res.data.mime) });
  }
  function billCopy(b) {
    const imgs = b.images || [], links = b.photoLinks || [];
    if (!imgs.length && !links.length) return toast("No bill copy saved for this bill. Open it in All bills to add a photo.", 5000);
    if (!imgs.length) { window.open(links[0], "_blank", "noopener"); return; }
    const o = document.createElement("div");
    o.style.cssText = "position:fixed;inset:0;z-index:2147483001;background:rgba(10,18,36,.72);display:flex;flex-direction:column";
    o.innerHTML = `<div style="display:flex;align-items:center;gap:10px;padding:12px 18px;background:linear-gradient(135deg,#0F1B33,#14284B);color:#fff;border-bottom:3px solid #C9A227;font:600 15px Lexend,Inter,sans-serif">
        <span style="margin-right:auto">${esc(b.supplier || "")} · ${esc(b.billNo || "")} · ${esc(fmtD(b.billDate || ""))} · ${inr(num(b.total), 2)}</span>
        <span data-pages style="display:flex;gap:6px"></span><a data-open target="_blank" rel="noopener" style="color:#C9A227;font-size:13px;text-decoration:none">Open in new tab ↗</a>
        <button type="button" data-x style="cursor:pointer;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:#fff;border-radius:8px;padding:6px 14px;font-weight:600">Close</button></div>
      <div data-body style="flex:1;overflow:auto;display:flex;justify-content:center;align-items:flex-start;padding:16px"><div style="color:#fff;margin-top:60px">Loading bill copy…</div></div>`;
    document.body.append(o);
    const close = () => { o.remove(); document.removeEventListener("keydown", key, true); };
    const key = e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } };
    document.addEventListener("keydown", key, true);
    o.querySelector("[data-x]").onclick = close;
    o.addEventListener("click", e => { if (e.target === o || e.target === o.querySelector("[data-body]")) close(); });
    const show = async i => {
      const body = o.querySelector("[data-body]"), pg = o.querySelector("[data-pages]");
      pg.innerHTML = imgs.length > 1 ? imgs.map((_, k) => `<button type="button" data-p="${k}" style="cursor:pointer;border:1px solid ${k === i ? "#C9A227" : "rgba(255,255,255,.25)"};background:${k === i ? "#C9A227" : "transparent"};color:${k === i ? "#0F1B33" : "#fff"};border-radius:7px;padding:3px 10px;font-weight:600">${k + 1}</button>`).join("") : "";
      pg.querySelectorAll("[data-p]").forEach(x => x.onclick = () => show(+x.dataset.p));
      body.innerHTML = `<div style="color:#fff;margin-top:60px">Loading bill copy…</div>`;
      try {
        const c = await copyUrl(imgs[i]);
        o.querySelector("[data-open]").href = c.url;
        body.innerHTML = c.pdf ? `<iframe src="${c.url}" style="width:min(1000px,100%);height:100%;min-height:80vh;border:0;border-radius:10px;background:#fff"></iframe>`
          : `<img src="${c.url}" alt="Bill copy" style="max-width:min(1000px,100%);border-radius:10px;background:#fff;box-shadow:0 20px 60px rgba(0,0,0,.5)">`;
      } catch (e) { body.innerHTML = `<div style="color:#fff;margin-top:60px">Could not load: ${esc(e.message)}</div>`; }
    };
    show(0);
  }

  /* =====================================================================
     PAYABLES — purchase bill due dates from each vendor's credit days, total + due outstanding,
     reminder pop-up when the tool opens. Credit days are saved on the supplier (same field as Parties).
     ===================================================================== */
  const PAY = { rows: null };
  const addD = (d, n) => { const t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
  async function loadPay() {
    const rows = await sbAll(`kind=in.(bill,supplier)&select=kind,id,data`);
    const sups = rows.filter(r => r.kind === "supplier").map(r => r.data);
    const supOf = b => sups.find(x => x.name === b.supplier) || sups.find(x => x.gstin && x.gstin === b.supplierGstin && normName(x.name) === normName(b.supplier)) || null;
    const today = todayIso(), V = new Map();
    /* Advance-payment vendors (paid before goods come): their bills are always paid on the bill date */
    const adv = rows.filter(r => r.kind === "bill" && r.data && r.data.paymentStatus !== "Paid" && (supOf(r.data) || {}).advance === true);
    if (adv.length) {
      const fix = adv.map(r => ({ kind: "bill", id: r.id, fy: r.data.fy || null, data: { ...r.data, paymentStatus: "Paid", paidDate: r.data.billDate || today, paidBy: "advance", updatedAt: nowIso() } }));
      for (let i = 0; i < fix.length; i += 50) await sbPut(fix.slice(i, i + 50));
      fix.forEach((f, i) => { adv[i].data = f.data; });
    }
    PAY.adv = sups.filter(x => x.advance === true);
    for (const r of rows) {
      if (r.kind !== "bill") continue; const b = r.data; if (!b || b.paymentStatus === "Paid") continue;
      const sup = supOf(b), cd = sup && sup.creditDays !== "" && sup.creditDays != null ? num(sup.creditDays) : null;
      const credit = b.docType === "credit", amt = (credit ? -1 : 1) * Math.abs(num(b.total));
      /* owner 31 Dec 2026 (Rana 31 days showed "72 days overdue"): the supplier's credit days WIN over the due date
         printed / captured on the bill (invoice capture copies the bill date into it). No days set = the bill's own due date. */
      const due = cd != null && b.billDate ? addD(b.billDate, cd) : /^\d{4}-\d{2}-\d{2}$/.test(b.dueDate || "") ? b.dueDate : addD(b.billDate || today, 0);
      const k = b.supplier || "—", v = V.get(k) || { name: k, sup, cd, bills: [], total: 0, due: 0, soon: 0, oldest: "" };
      v.bills.push({ id: r.id, b, amt, due, credit, late: Math.round((Date.parse(today) - Date.parse(due)) / 864e5) });
      v.total += amt; if (credit || due <= today) v.due += amt; else if (due <= addD(today, 3)) v.soon += amt;
      if (!credit && due <= today && (!v.oldest || due < v.oldest)) v.oldest = due;
      V.set(k, v);
    }
    const list = [...V.values()].map(v => ({ ...v, due: Math.max(0, v.due), bills: v.bills.sort((a, b) => a.due.localeCompare(b.due)) })).filter(v => Math.abs(v.total) > 0.5).sort((a, b) => b.due - a.due || b.total - a.total);
    PAY.rows = { list, today, total: list.reduce((a, v) => a + v.total, 0), due: list.reduce((a, v) => a + v.due, 0), soon: list.reduce((a, v) => a + v.soon, 0), noCd: list.filter(v => v.cd == null).length };
    return PAY.rows;
  }
  function payPill() {
    const R = PAY.rows, ctl = document.querySelector(".top .ctl"); if (!R || !ctl) return;
    let p = document.getElementById("payPill"); if (!p) { p = document.createElement("button"); p.id = "payPill"; p.type = "button"; p.className = "btn"; p.onclick = () => document.getElementById("tabPay")?.click(); ctl.prepend(p); }
    p.innerHTML = `Payables <b style="margin-left:6px;color:${R.due > 0 ? "#F87171" : "#C9A24B"}">${inr(R.due)}</b><span style="opacity:.7;margin-left:6px">due of ${inr(R.total)}</span>`;
  }
  function payPopup() {
    const R = PAY.rows; if (!R || R.due <= 0 && R.soon <= 0) return;
    try { if (sessionStorage.getItem("aikmPayPop") === R.today) return; } catch (e) {}
    const top = R.list.filter(v => v.due > 0).slice(0, 6);
    const o = document.createElement("div");
    o.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:rgba(15,30,53,.45);display:flex;align-items:center;justify-content:center;padding:16px";
    o.innerHTML = `<div style="background:#fff;border-radius:16px;border-top:3px solid #C9A24B;max-width:560px;width:100%;box-shadow:0 24px 70px rgba(15,30,53,.3);font:14px/1.5 Inter,system-ui,sans-serif;color:#14213D;overflow:hidden">
      <div style="padding:18px 22px 4px"><div style="font:600 10.5px Lexend,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#B08A36">Payment reminder</div><div style="font:600 18px Lexend,Inter,sans-serif;margin-top:4px">${inr(R.due)} due to vendors today</div></div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:12px 22px">
        ${[["Total outstanding", R.total, "#14213D"], ["Due now (incl. overdue)", R.due, "#B42318"], ["Due in next 3 days", R.soon, "#A86A12"]].map(([l, v, c]) => `<div style="background:#FBF9F4;border:1px solid #F0ECE2;border-radius:10px;padding:10px 12px"><div style="font-size:11.5px;color:#4A5468">${l}</div><div style="font:600 17px Lexend,sans-serif;color:${c}">${inr(v)}</div></div>`).join("")}</div>
      <div style="padding:0 22px 8px">${top.map(v => `<div style="display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid #F0ECE2"><span><b style="font-weight:600">${esc(v.name)}</b><span style="font-size:12px;color:#8B909B"> · ${v.oldest ? "oldest due " + fmtD(v.oldest) : "credit note"}</span></span><b style="color:#B42318">${inr(v.due)}</b></div>`).join("")}
      ${R.noCd ? `<div style="font-size:12px;color:#A86A12;margin-top:8px">${R.noCd} vendor${R.noCd > 1 ? "s have" : " has"} no credit days set — their bills count as due on the bill date. Set them in Payables.</div>` : ""}</div>
      <div style="display:flex;justify-content:flex-end;gap:8px;padding:12px 22px 18px"><button type="button" data-l style="cursor:pointer;border:1px solid #E7E1D3;background:#fff;color:#4A5468;border-radius:9px;padding:9px 16px;font-weight:600">Remind me later</button><button type="button" data-o style="cursor:pointer;border:0;background:#0F1E35;color:#fff;border-radius:9px;padding:9px 18px;font-weight:600">Open Payables</button></div></div>`;
    const close = () => { o.remove(); try { sessionStorage.setItem("aikmPayPop", R.today); } catch (e) {} };
    o.querySelector("[data-l]").onclick = close; o.querySelector("[data-o]").onclick = () => { close(); document.getElementById("tabPay")?.click(); };
    o.onclick = e => { if (e.target === o) close(); };
    document.body.append(o);
  }
  let payOpen = new Set(); const payTick = new Map();   // vendor name -> Set of ticked bill ids
  async function payRender(reload) {
    const sec = $("#p-pay"); if (!sec) return;
    if (reload || !PAY.rows) { sec.innerHTML = `<div class="ab-load">Working out what you owe…</div>`; try { await loadPay(); } catch (e) { sec.innerHTML = `<div class="ab-load">Could not load: ${esc(e.message)}</div>`; return; } }
    const R = PAY.rows; payPill(); const c = $("#cPay"); if (c) c.textContent = inr(R.due);
    const tile = (l, v, sub, col) => `<div style="flex:1;min-width:180px;background:var(--surface,#fff);border:1px solid var(--line);border-radius:14px;padding:14px 16px;border-left:4px solid ${col}"><div class="sub" style="text-transform:uppercase;letter-spacing:.08em;font-size:11px">${l}</div><div style="font:600 24px Lexend,sans-serif;margin-top:4px">${inr(v)}</div><div class="sub">${sub}</div></div>`;
    sec.innerHTML = `<div class="row" style="gap:12px;flex-wrap:wrap;margin-bottom:14px">
        ${tile("Total outstanding", R.total, `${R.list.length} vendors · unpaid bills minus credit notes`, "#14213D")}
        ${tile("Due now", R.due, "due today or overdue", "#B42318")}
        ${tile("Due in next 3 days", R.soon, "plan the payment", "#C9A24B")}</div>
      <div class="banner info">Due date = bill date + the vendor's <b>credit days</b>. Type the days and press Enter — saved on the vendor, used for every bill. Paid bills drop off; mark them paid here or in All bills.</div>
      <div class="tablebox"><table class="ab-t"><thead><tr><th>Vendor</th><th style="width:150px">Credit days</th><th class="r">Outstanding</th><th class="r">Due now</th><th class="r">Next 3 days</th><th>Oldest due</th><th></th></tr></thead><tbody>
      ${R.list.map((v, i) => `<tr data-v="${i}"><td><span class="pn">${esc(v.name)}</span><div class="sub">${v.bills.length} unpaid bill${v.bills.length > 1 ? "s" : ""}</div></td>
        <td>${v.sup ? `<input class="payCd" data-v="${i}" value="${v.cd ?? ""}" inputmode="numeric" placeholder="Set" style="width:60px;text-align:center"> <span class="sub">days</span> <button class="btn small payAdv" data-id="${esc(v.sup.id)}" title="Paid in advance — mark all its bills paid">Advance</button>` : '<span class="sub">add in Parties</span>'}</td>
        <td class="r num">${inr(v.total, 2)}</td><td class="r num" style="color:${v.due > 0 ? "#B42318" : "inherit"};font-weight:${v.due > 0 ? 600 : 400}">${inr(v.due, 2)}</td><td class="r num">${v.soon ? inr(v.soon, 2) : "—"}</td>
        <td>${v.oldest ? `<span class="pill bad">${fmtD(v.oldest)}</span>` : "—"}</td><td class="r" style="white-space:nowrap"><button class="btn small payDue" data-v="${i}" title="Tick this vendor's due bills and mark them paid">Mark paid</button> <button class="btn small payTg" data-v="${i}">${payOpen.has(v.name) ? "Hide" : "Bills"}</button></td></tr>
        ${payOpen.has(v.name) ? `<tr><td colspan="7" style="background:#FBF9F4;padding:8px 14px">
          <div class="row payBar" data-v="${i}" style="gap:10px;align-items:center;margin-bottom:8px;flex-wrap:wrap"><label class="sub" style="display:flex;align-items:center;gap:6px">Paid on <input type="date" class="payDate" value="${R.today}" max="${R.today}"></label>
            <span class="sub paySum"></span><button class="btn small primary payMany" data-v="${i}" style="margin-left:auto">Mark ticked paid</button></div>
          <table class="ab-t" style="background:#fff"><thead><tr><th style="width:36px"><input type="checkbox" class="payAll" data-v="${i}" title="Tick all"></th><th>Bill</th><th>Bill date</th><th>Due date</th><th class="r">Amount</th><th>Status</th><th></th></tr></thead><tbody>
          ${v.bills.map(x => `<tr><td><input type="checkbox" class="payCk" data-v="${i}" data-id="${esc(x.id)}" ${(payTick.get(v.name) || new Set()).has(x.id) ? "checked" : ""}></td><td class="mono">${esc(x.b.billNo || "—")}${x.credit ? ' <span class="pill">credit note</span>' : ""}</td><td class="num">${fmtD(x.b.billDate || "")}</td><td class="num">${fmtD(x.due)}</td><td class="r num">${x.amt < 0 ? "− " + inr(-x.amt, 2) : inr(x.amt, 2)}</td>
            <td>${x.credit ? "—" : x.late > 0 ? `<span class="pill bad">${x.late} day${x.late > 1 ? "s" : ""} overdue</span>` : x.late === 0 ? '<span class="pill bad">Due today</span>' : `<span class="pill">in ${-x.late} day${x.late < -1 ? "s" : ""}</span>`}</td>
            <td class="r" style="white-space:nowrap"><button class="btn small payView" data-id="${esc(x.id)}" title="See the bill copy">${((x.b.images || []).length || (x.b.photoLinks || []).length) ? "📄 View bill" : "No copy"}</button> <button class="btn small payPaid" data-id="${esc(x.id)}">Mark paid</button></td></tr>`).join("")}</tbody></table></td></tr>` : ""}`).join("")}
      </tbody></table></div>
      ${(PAY.adv || []).length ? `<div class="banner" style="margin-top:12px"><b>Advance payment vendors</b> — bills always marked paid on the bill date: ${PAY.adv.map(x => `<span class="pill" style="margin:2px">${esc(x.name)} <a href="#" class="payUnadv" data-id="${esc(x.id)}" title="Stop treating as advance" style="margin-left:4px;color:#B42318;text-decoration:none">×</a></span>`).join("")}</div>` : ""}`;
    const setAdv = async (id, on) => {
      const cur = (await sb("GET", `docs?kind=eq.supplier&id=eq.${encodeURIComponent(id)}&select=data`))[0]?.data; if (!cur) return;
      if (on && !(await askYes(`${cur.name} is paid in advance?\nAll its unpaid bills — and every new bill — will be marked paid on the bill date.`, "Yes, advance"))) return;
      await sbPut([{ kind: "supplier", id, data: { ...cur, advance: on, savedAt: nowIso() } }]);
      toast(on ? `${cur.name}: bills now always paid` : `${cur.name}: normal credit again`); payRender(true);
    };
    sec.querySelectorAll(".payAdv").forEach(b => b.onclick = () => setAdv(b.dataset.id, true).catch(e => toast("Not saved: " + e.message, 5000)));
    sec.querySelectorAll(".payUnadv").forEach(a => a.onclick = e => { e.preventDefault(); setAdv(a.dataset.id, false).catch(er => toast("Not saved: " + er.message, 5000)); });
    sec.querySelectorAll(".payTg").forEach(b => b.onclick = () => { const v = R.list[+b.dataset.v]; payOpen.has(v.name) ? payOpen.delete(v.name) : payOpen.add(v.name); payRender(false); });
    /* tick bills -> one "Mark ticked paid" with a paid date */
    sec.querySelectorAll(".payDue").forEach(b => b.onclick = () => {
      const v = R.list[+b.dataset.v];
      payTick.set(v.name, new Set(v.bills.filter(x => x.credit || x.due <= R.today).map(x => x.id)));
      if (!payTick.get(v.name).size) payTick.set(v.name, new Set(v.bills.map(x => x.id)));
      payOpen.add(v.name); payRender(false);
      setTimeout(() => sec.querySelector(`.payBar[data-v="${b.dataset.v}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 50);
    });
    const paySum = vi => {
      const v = R.list[vi], set = payTick.get(v.name) || new Set(), bar = sec.querySelector(`.payBar[data-v="${vi}"]`); if (!bar) return;
      const pick = v.bills.filter(x => set.has(x.id)), amt = pick.reduce((a, x) => a + x.amt, 0);
      bar.querySelector(".paySum").innerHTML = pick.length ? `<b>${pick.length}</b> bill${pick.length > 1 ? "s" : ""} ticked · <b>${inr(amt, 2)}</b>` : "Tick the bills you paid";
      bar.querySelector(".payMany").disabled = !pick.length;
      const all = sec.querySelector(`.payAll[data-v="${vi}"]`); if (all) all.checked = pick.length === v.bills.length;
    };
    sec.querySelectorAll(".payBar").forEach(bar => paySum(+bar.dataset.v));
    sec.querySelectorAll(".payCk").forEach(c => c.onchange = () => {
      const v = R.list[+c.dataset.v], set = payTick.get(v.name) || new Set(); c.checked ? set.add(c.dataset.id) : set.delete(c.dataset.id); payTick.set(v.name, set); paySum(+c.dataset.v);
    });
    sec.querySelectorAll(".payAll").forEach(c => c.onchange = () => {
      const v = R.list[+c.dataset.v]; payTick.set(v.name, new Set(c.checked ? v.bills.map(x => x.id) : []));
      sec.querySelectorAll(`.payCk[data-v="${c.dataset.v}"]`).forEach(k => k.checked = c.checked); paySum(+c.dataset.v);
    });
    sec.querySelectorAll(".payMany").forEach(b => b.onclick = async () => {
      const vi = +b.dataset.v, v = R.list[vi], set = payTick.get(v.name) || new Set(), pick = v.bills.filter(x => set.has(x.id));
      const dt = sec.querySelector(`.payBar[data-v="${vi}"] .payDate`).value || R.today;
      if (!pick.length) return;
      if (dt > R.today) return toast("Paid date can't be in the future.");
      const amt = pick.reduce((a, x) => a + x.amt, 0);
      if (!(await askYes(`Mark ${pick.length} bill${pick.length > 1 ? "s" : ""} of ${v.name} (${inr(amt, 2)}) as paid on ${fmtD(dt)}?`, "Mark paid"))) return;
      b.disabled = true; b.textContent = "Saving…";
      try {
        const ids = pick.map(x => x.id), cur = [];
        for (let k = 0; k < ids.length; k += 60) cur.push(...await sb("GET", `docs?kind=eq.bill&id=in.(${ids.slice(k, k + 60).map(x => '"' + String(x).replace(/"/g, '\\"') + '"').map(encodeURIComponent).join(",")})&select=id,fy,data`));
        const rows = cur.map(r => ({ kind: "bill", id: r.id, fy: r.fy, data: { ...r.data, paymentStatus: "Paid", paidDate: dt, updatedAt: nowIso() } }));
        for (let k = 0; k < rows.length; k += 50) await sbPut(rows.slice(k, k + 50));
        payTick.delete(v.name);
        toast(`${rows.length} bill${rows.length > 1 ? "s" : ""} of ${v.name} marked paid (${inr(amt, 2)}).`, 5000); payRender(true);
      } catch (e) { b.disabled = false; b.textContent = "Mark ticked paid"; toast("Not saved: " + e.message, 6000); }
    });
    sec.querySelectorAll(".payCd").forEach(inp => {
      inp.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); inp.blur(); } };
      inp.onchange = async () => {
        const v = R.list[+inp.dataset.v], d = inp.value.trim(); if (d !== "" && !/^\d{1,3}$/.test(d)) return toast("Enter days as a number, e.g. 15");
        try { const cur = (await sb("GET", `docs?kind=eq.supplier&id=eq.${encodeURIComponent(v.sup.id)}&select=data`))[0]?.data || v.sup;
          await sbPut([{ kind: "supplier", id: v.sup.id, data: { ...cur, creditDays: d === "" ? "" : String(+d), savedAt: nowIso() } }]);
          toast(`${v.name}: ${d === "" ? "credit days removed" : d + " days credit"}`); payRender(true); }
        catch (e) { toast("Not saved: " + e.message, 5000); }
      };
    });
    sec.querySelectorAll(".payView").forEach(b => b.onclick = () => { const x = R.list.flatMap(v => v.bills).find(y => y.id === b.dataset.id); if (x) billCopy(x.b); });
    sec.querySelectorAll(".payPaid").forEach(b => b.onclick = async () => {
      const x = R.list.flatMap(v => v.bills).find(y => y.id === b.dataset.id); if (!x) return;
      if (!(await askYes(`Mark bill ${x.b.billNo || ""} of ${x.b.supplier} (${inr(x.amt, 2)}) as paid today?`, "Mark paid"))) return;
      b.disabled = true;
      try { const cur = (await sb("GET", `docs?kind=eq.bill&id=eq.${encodeURIComponent(x.id)}&select=fy,data`))[0];
        await sbPut([{ kind: "bill", id: x.id, fy: cur.fy, data: { ...cur.data, paymentStatus: "Paid", paidDate: todayIso(), updatedAt: nowIso() } }]);
        toast("Marked paid"); payRender(true); }
      catch (e) { b.disabled = false; toast("Not saved: " + e.message, 5000); }
    });
  }
  function payMount() {
    const nav = document.querySelector("nav.tabs"), wrap = document.querySelector(".wrap");
    if (!nav || !wrap || document.getElementById("tabPay")) return !!document.getElementById("tabPay");
    const t = document.createElement("button");
    t.className = "tab"; t.id = "tabPay"; t.type = "button"; t.setAttribute("role", "tab"); t.dataset.tab = "pay"; t.setAttribute("aria-selected", "false");
    t.innerHTML = `Payables<span class="c" id="cPay">…</span>`;
    nav.append(t);
    const sec = document.createElement("section"); sec.className = "panel"; sec.id = "p-pay"; sec.hidden = true; wrap.append(sec);
    t.onclick = () => {
      document.querySelectorAll(".wrap > section.panel").forEach(p => p.hidden = p !== sec);
      document.querySelectorAll("nav.tabs .tab").forEach(b => b.setAttribute("aria-selected", String(b === t)));
      payRender(true);
    };
    nav.querySelectorAll(".tab").forEach(b => { if (b !== t) b.addEventListener("click", () => { sec.hidden = true; t.setAttribute("aria-selected", "false"); }); });
    setTimeout(() => loadPay().then(() => { const c = $("#cPay"); if (c) c.textContent = inr(PAY.rows.due); payPill(); payPopup(); }).catch(e => console.warn("payables", e)), 3500);
    return true;
  }
  const iv3 = setInterval(() => { if (payMount()) clearInterval(iv3); }, 700);

  /* =====================================================================
     E-WAY BILLS (owner 5 Dec 2026) — suppliers hand over the e-way bill as a HARD COPY for bills of ₹50,000+.
     Photo / scan it into the purchase bill; the tool keeps it in Google Drive (same folder as bill photos) and makes
     ONE clean PDF to send to Amazon. Records: Supabase kind "ewb", id = bill id {no, files:[{id,type,name}], supplier, billNo,
     billDate, total, updatedAt}. Bill screen: "E-way bill" strip. Tab "E-way bills": every bill ≥ ₹50,000, missing first.
     ===================================================================== */
  const EWB_MIN = 50000;
  const slugB = t => String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "x";
  const billIdOf = (sup, no) => `${slugB(sup)}__${slugB(no)}`.slice(0, 190);
  async function gas(action, data) {
    const r = await (await fetch(GAS_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ token: GAS_KEY, action, data }) })).json();
    if (!r.ok) throw new Error(r.error || "Google Drive did not answer");
    return r.data;
  }
  const loadJs = (src, test) => test() ? Promise.resolve() : new Promise((res, rej) => { const x = document.createElement("script"); x.src = src; x.onload = res; x.onerror = () => rej(new Error("Could not load " + src)); document.head.append(x); });
  const EWB = { map: null, at: 0 };
  async function ewbLoad(force) {
    if (EWB.map && !force && Date.now() - EWB.at < 60000) return EWB.map;
    const rows = await sbAll("kind=eq.ewb&select=id,data"); const m = {}; rows.forEach(r => { m[r.id] = r.data || {}; });
    EWB.map = m; EWB.at = Date.now(); return m;
  }
  async function ewbSave(id, d) { d.updatedAt = nowIso(); await sbPut([{ kind: "ewb", id, data: d }]); (EWB.map || (EWB.map = {}))[id] = d; }
  const ewbNoOk = v => /^\d{12}$/.test(String(v || "").replace(/\s/g, ""));
  /* phone photo -> JPEG (max 2200 px, ~0.85), PDF kept as it is */
  function fileB64(f) {
    return new Promise((res, rej) => {
      const rd = new FileReader();
      rd.onerror = () => rej(new Error("Could not read " + f.name));
      if (/pdf/i.test(f.type) || /\.pdf$/i.test(f.name)) { rd.onload = () => res({ mime: "application/pdf", b64: String(rd.result).split(",")[1] }); rd.readAsDataURL(f); return; }
      rd.onload = () => {
        const im = new Image();
        im.onload = () => {
          const k = Math.min(1, 2200 / Math.max(im.width, im.height)), c = document.createElement("canvas");
          c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
          const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
          res({ mime: "image/jpeg", b64: c.toDataURL("image/jpeg", 0.85).split(",")[1] });
        };
        im.onerror = () => rej(new Error(f.name + " is not a photo or PDF"));
        im.src = rd.result;
      };
      rd.readAsDataURL(f);
    });
  }
  async function ewbAddFiles(b, files) {
    if (!files.length) return;
    const parts = []; for (const f of files) parts.push(await fileB64(f));
    const cur = { ...((await ewbLoad())[b.id] || {}) };
    const up = await gas("photoUpload", { billDate: b.billDate || todayIso(), supplier: b.supplier, billNo: "EWB " + b.billNo, start: (cur.files || []).length, files: parts });
    Object.assign(cur, { supplier: b.supplier, billNo: b.billNo, billDate: b.billDate, total: b.total, files: [...(cur.files || []), ...(up.images || [])] });
    await ewbSave(b.id, cur);
    return cur;
  }
  async function gasFile(img) {
    const d = await gas("photo", { id: img.id });
    const bin = atob(d.b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return { mime: d.mime, u8 };
  }
  /* every page (photos + PDFs) -> one A4 PDF */
  async function ewbPdf(b, d) {
    const files = d.files || []; if (!files.length) throw new Error("No e-way bill copy added yet");
    await loadJs("https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js", () => !!window.PDFLib);
    const { PDFDocument } = window.PDFLib, out = await PDFDocument.create();
    out.setTitle(`E-way bill ${d.no || ""} · ${b.supplier} · ${b.billNo}`.trim());
    for (const f of files) {
      const x = await gasFile(f);
      if (/pdf/i.test(x.mime)) { const src = await PDFDocument.load(x.u8, { ignoreEncryption: true }); (await out.copyPages(src, src.getPageIndices())).forEach(pg => out.addPage(pg)); continue; }
      const img = /png/i.test(x.mime) ? await out.embedPng(x.u8) : await out.embedJpg(x.u8);
      const W = 595.28, H = 841.89, m = 18, k = Math.min((W - 2 * m) / img.width, (H - 2 * m) / img.height);
      const pg = out.addPage([W, H]); pg.drawImage(img, { x: (W - img.width * k) / 2, y: (H - img.height * k) / 2, width: img.width * k, height: img.height * k });
    }
    const blob = new Blob([await out.save()], { type: "application/pdf" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `E-way bill ${d.no || ""} - ${b.supplier} ${b.billNo}`.replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim() + ".pdf";
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  function ewbPick(cb) { const i = document.createElement("input"); i.type = "file"; i.accept = "image/*,application/pdf"; i.multiple = true; i.onchange = () => cb([...i.files]); i.click(); }
  const ewbView = (b, d) => billCopy({ supplier: b.supplier, billNo: (b.billNo || "") + " · E-way bill " + (d.no || ""), billDate: b.billDate, total: b.total, images: d.files || [] });
  async function ewbRemove(id, d) {
    if (!(await askYes(`Remove the e-way bill copy (${(d.files || []).length} page${(d.files || []).length === 1 ? "" : "s"})?\nThe pages go to Google Drive's bin.`, "Remove"))) return false;
    try { await gas("photoTrash", { ids: (d.files || []).map(f => f.id) }); } catch (e) {}
    await ewbSave(id, { ...d, files: [] }); return true;
  }

  /* ---------- bill screen strip ---------- */
  const EWB_CSS = `.abEwb{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;border:1px solid #E4DCCB;border-left:4px solid #C9A227;border-radius:12px;background:#fff;padding:10px 14px;margin:6px 0 12px}
    .abEwb .t{font:600 12px Lexend,Inter,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#14284B}
    .abEwb input.no{width:150px;font-family:ui-monospace,Menlo,monospace;letter-spacing:.04em}
    .abEwb .st{font-size:12.5px;color:#5B6478}.abEwb .st b{color:#14284B}
    .abEwbP{display:inline-block;padding:2px 9px;border-radius:999px;font-size:11.5px;font-weight:600}
    .abEwbP.ok{background:#E3F4EA;color:#1F7A47}.abEwbP.miss{background:#FEE4E2;color:#B42318}.abEwbP.na{background:#F1EEE6;color:#6B7280}`;
  function ewbBillNow() {
    const v = id => (document.getElementById(id) || {}).value || "";
    const supplier = v("b_supplier").trim(), billNo = v("b_billNo").trim();
    return supplier && billNo ? { id: billIdOf(supplier, billNo), supplier, billNo, billDate: v("b_billDate"), total: num(v("b_total")) } : null;
  }
  async function ewbStrip(box) {
    const b = ewbBillNow();
    if (!b) { box.innerHTML = `<span class="t">🚚 E-way bill</span><span class="st">Fill supplier + bill no. and save the bill first.</span>`; return; }
    let d = {}; try { d = (await ewbLoad())[b.id] || {}; } catch (e) { box.innerHTML = `<span class="t">🚚 E-way bill</span><span class="st">Could not load: ${esc(e.message)}</span>`; return; }
    const n = (d.files || []).length, need = b.total >= EWB_MIN;
    box.innerHTML = `<span class="t">🚚 E-way bill</span>
      ${n ? `<span class="abEwbP ok">✓ Copy saved · ${n} page${n > 1 ? "s" : ""}</span>` : need ? `<span class="abEwbP miss">Needed · bill ≥ ${inr(EWB_MIN)}</span>` : `<span class="abEwbP na">Not needed under ${inr(EWB_MIN)}</span>`}
      <label class="st">E-way bill no. <input class="no" maxlength="14" inputmode="numeric" placeholder="12 digits" value="${esc(d.no || "")}"></label>
      <button type="button" class="btn small" data-a="add">📷 ${n ? "Add page" : "Add hard copy (photo / PDF)"}</button>
      ${n ? `<button type="button" class="btn small" data-a="view">👁 View</button><button type="button" class="btn small primary" data-a="pdf">⬇ Download PDF for Amazon</button><button type="button" class="btn small" data-a="rm" title="Remove the saved copy">✕</button>` : ""}
      <span class="st" data-msg></span>`;
    const msg = t => { const m = box.querySelector("[data-msg]"); if (m) m.textContent = t; };
    const inp = box.querySelector("input.no");
    inp.onchange = async () => {
      const no = inp.value.replace(/\s/g, "");
      if (no && !ewbNoOk(no)) { msg("E-way bill no. has 12 digits"); return; }
      try { await ewbSave(b.id, { ...d, supplier: b.supplier, billNo: b.billNo, billDate: b.billDate, total: b.total, no, files: d.files || [] }); msg("✓ Saved"); } catch (e) { msg("Not saved: " + e.message); }
    };
    box.querySelector('[data-a="add"]').onclick = () => ewbPick(async fs => {
      if (!fs.length) return; msg(`Uploading ${fs.length} file${fs.length > 1 ? "s" : ""}…`);
      try { const no = inp.value.replace(/\s/g, ""); await ewbAddFiles(b, fs); if (ewbNoOk(no)) { const c = (await ewbLoad())[b.id]; await ewbSave(b.id, { ...c, no }); } toast("E-way bill copy saved"); ewbStrip(box); }
      catch (e) { msg("Not saved: " + e.message); }
    });
    const on = (a, f) => { const x = box.querySelector(`[data-a="${a}"]`); if (x) x.onclick = f; };
    on("view", () => ewbView(b, d));
    on("pdf", async () => { msg("Making the PDF…"); try { await ewbPdf(b, { ...d, no: inp.value.replace(/\s/g, "") || d.no }); msg(""); } catch (e) { msg("Could not make the PDF: " + e.message); } });
    on("rm", async () => { try { if (await ewbRemove(b.id, d)) ewbStrip(box); } catch (e) { msg("Not removed: " + e.message); } });
  }
  (function ewbMount() {
    const st = document.createElement("style"); st.id = "abEwbCss"; st.textContent = EWB_CSS; document.head.append(st);
    const add = () => {
      const f = document.getElementById("bf"); if (!f || f.querySelector(".abEwb")) return;
      const sec = [...f.querySelectorAll(".sec")].find(x => /Products/i.test(x.textContent)); if (!sec) return;
      const box = document.createElement("div"); box.className = "abEwb";
      const hint = f.querySelector(".abEditHint"); sec.parentNode.insertBefore(box, hint || sec);
      ewbStrip(box);
      ["b_supplier", "b_billNo", "b_total"].forEach(id => { const i = document.getElementById(id); if (i) i.addEventListener("change", () => ewbStrip(box)); });
    };
    new MutationObserver(add).observe(document.body, { childList: true, subtree: true });
  })();

  /* ---------- tab "E-way bills": every purchase bill of ₹50,000+ ---------- */
  const EW = { bills: null, f: "miss", q: "" };
  async function ewTabLoad() {
    const rows = await sbAll("kind=eq.bill&select=id,supplier:data->>supplier,billNo:data->>billNo,billDate:data->>billDate,total:data->>total,docType:data->>docType");
    EW.bills = rows.filter(r => r.docType !== "credit" && num(r.total) >= EWB_MIN).map(r => ({ ...r, total: num(r.total) }))
      .sort((a, b) => String(b.billDate).localeCompare(String(a.billDate)));
    await ewbLoad(true);
  }
  async function ewTabRender(reload) {
    const sec = $("#p-ewb"); if (!sec) return;
    if (reload || !EW.bills) { sec.innerHTML = `<div class="ab-load">Loading bills of ${inr(EWB_MIN)} and above…</div>`; try { await ewTabLoad(); } catch (e) { sec.innerHTML = `<div class="ab-load">Could not load: ${esc(e.message)}</div>`; return; } }
    const M = EWB.map || {}, has = r => ((M[r.id] || {}).files || []).length > 0;
    const miss = EW.bills.filter(r => !has(r)), q = EW.q.toLowerCase();
    const list = (EW.f === "miss" ? miss : EW.f === "ok" ? EW.bills.filter(has) : EW.bills)
      .filter(r => !q || [r.supplier, r.billNo, (M[r.id] || {}).no].join(" ").toLowerCase().includes(q));
    const c = $("#cEwb"); if (c) c.textContent = miss.length;
    const chip = (k, l) => `<button type="button" class="btn small ewF" data-f="${k}" style="${EW.f === k ? "background:#14213D;color:#fff;border-color:#14213D" : ""}">${l}</button>`;
    sec.innerHTML = `<div class="banner info">Suppliers give the e-way bill as a <b>hard copy</b> with bills of ${inr(EWB_MIN)} and above. Take a phone photo (or scan) and press <b>Add copy</b> — it is kept with the bill. <b>Download PDF</b> gives one clean PDF to send to Amazon.</div>
      <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap;margin:12px 0">${chip("miss", `Copy missing · ${miss.length}`)}${chip("ok", `Copy saved · ${EW.bills.length - miss.length}`)}${chip("all", `All · ${EW.bills.length}`)}
        <input type="search" class="ewQ" placeholder="Search supplier, bill no., e-way bill no." value="${esc(EW.q)}" style="flex:1;min-width:220px"></div>
      <div class="tablebox"><table class="ab-t"><thead><tr><th>Bill date</th><th>Supplier</th><th>Bill no.</th><th class="r">Amount</th><th style="width:170px">E-way bill no.</th><th>Copy</th><th></th></tr></thead><tbody>
      ${list.length ? list.slice(0, 300).map(r => { const d = M[r.id] || {}, n = (d.files || []).length; return `<tr data-id="${esc(r.id)}">
        <td class="num">${esc(fmtD(r.billDate || ""))} <span class="sub">${esc(String(r.billDate || "").slice(0, 4))}</span></td><td><span class="pn">${esc(r.supplier)}</span></td><td class="mono">${esc(r.billNo)}</td><td class="r num">${inr(r.total, 2)}</td>
        <td><input class="ewNo" data-id="${esc(r.id)}" value="${esc(d.no || "")}" maxlength="14" inputmode="numeric" placeholder="12 digits" style="width:140px;font-family:ui-monospace,monospace"></td>
        <td>${n ? `<span class="abEwbP ok">✓ ${n} page${n > 1 ? "s" : ""}</span>` : `<span class="abEwbP miss">Missing</span>`}</td>
        <td class="r" style="white-space:nowrap"><button class="btn small ewAdd" data-id="${esc(r.id)}">📷 ${n ? "Add page" : "Add copy"}</button>${n ? ` <button class="btn small ewView" data-id="${esc(r.id)}">👁 View</button> <button class="btn small primary ewPdf" data-id="${esc(r.id)}">⬇ PDF</button>` : ""}</td></tr>`; }).join("")
        : `<tr><td colspan="7" class="sub" style="padding:18px;text-align:center">${EW.f === "miss" ? "Every bill of " + inr(EWB_MIN) + "+ has its e-way bill copy. 👍" : "Nothing here."}</td></tr>`}
      </tbody></table></div>${list.length > 300 ? `<div class="sub" style="margin-top:6px">Showing 300 of ${list.length} — search to narrow down.</div>` : ""}`;
    const byId = id => EW.bills.find(x => x.id === id);
    sec.querySelectorAll(".ewF").forEach(b => b.onclick = () => { EW.f = b.dataset.f; ewTabRender(false); });
    const qi = sec.querySelector(".ewQ"); qi.oninput = () => { EW.q = qi.value; clearTimeout(EW.t); EW.t = setTimeout(() => { ewTabRender(false); const n = $("#p-ewb .ewQ"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); };
    sec.querySelectorAll(".ewNo").forEach(i => i.onchange = async () => {
      const no = i.value.replace(/\s/g, ""), r = byId(i.dataset.id);
      if (no && !ewbNoOk(no)) { toast("E-way bill no. has 12 digits"); return; }
      try { await ewbSave(r.id, { ...(M[r.id] || {}), supplier: r.supplier, billNo: r.billNo, billDate: r.billDate, total: r.total, no, files: (M[r.id] || {}).files || [] }); toast("Saved"); } catch (e) { toast("Not saved: " + e.message, 5000); }
    });
    sec.querySelectorAll(".ewAdd").forEach(b => b.onclick = () => ewbPick(async fs => {
      if (!fs.length) return; const r = byId(b.dataset.id); b.disabled = true; b.textContent = "Uploading…";
      try { await ewbAddFiles(r, fs); toast(`E-way bill copy saved · ${r.supplier} ${r.billNo}`); } catch (e) { toast("Not saved: " + e.message, 6000); }
      ewTabRender(false);
    }));
    sec.querySelectorAll(".ewView").forEach(b => b.onclick = () => { const r = byId(b.dataset.id); ewbView(r, M[r.id] || {}); });
    sec.querySelectorAll(".ewPdf").forEach(b => b.onclick = async () => {
      const r = byId(b.dataset.id); b.disabled = true; const t = b.textContent; b.textContent = "Making…";
      try { await ewbPdf(r, M[r.id] || {}); } catch (e) { toast("Could not make the PDF: " + e.message, 6000); }
      b.disabled = false; b.textContent = t;
    });
  }
  function ewbTabMount() {
    const nav = document.querySelector("nav.tabs"), wrap = document.querySelector(".wrap");
    if (!nav || !wrap || document.getElementById("tabEwb")) return !!document.getElementById("tabEwb");
    const t = document.createElement("button");
    t.className = "tab"; t.id = "tabEwb"; t.type = "button"; t.setAttribute("role", "tab"); t.dataset.tab = "ewb"; t.setAttribute("aria-selected", "false");
    t.innerHTML = `E-way bills<span class="c" id="cEwb">…</span>`;
    nav.append(t);
    const sec = document.createElement("section"); sec.className = "panel"; sec.id = "p-ewb"; sec.hidden = true; wrap.append(sec);
    t.onclick = () => {
      document.querySelectorAll(".wrap > section.panel").forEach(p => p.hidden = p !== sec);
      document.querySelectorAll("nav.tabs .tab").forEach(b => b.setAttribute("aria-selected", String(b === t)));
      ewTabRender(true);
    };
    nav.querySelectorAll(".tab").forEach(b => { if (b !== t) b.addEventListener("click", () => { sec.hidden = true; t.setAttribute("aria-selected", "false"); }); });
    setTimeout(() => ewTabLoad().then(() => { const M = EWB.map || {}, c = $("#cEwb"); if (c) c.textContent = EW.bills.filter(r => !((M[r.id] || {}).files || []).length).length; }).catch(e => console.warn("ewb", e)), 5000);
    return true;
  }
  const iv4 = setInterval(() => { if (ewbTabMount()) clearInterval(iv4); }, 700);
  /* =====================================================================
     SALE SAFETY NET (owner 26 Dec 2026, "recycle bin only for invoices deleted automatically, not by hand")
     Every sale invoice gets a backup copy in Supabase: kind "sale_copy", id = sale id, fy "copy",
     data {u: sale updated_at, fy, inv}. Rewritten only when the invoice changed (1 light read of ids per check).
     A copy whose invoice is gone:
       - trash row "sale:<id>:<time>" exists (Delete button) -> deleted BY HAND -> copy removed, not shown
       - no trash row -> disappeared on its own -> kept with data.gone -> "Recycle bin" button, Restore.
     Check runs once per 20 min per browser (localStorage aikm_sg_at), 6 s after the page opens. 0 Firebase.
     ===================================================================== */
  const SG = { gone: [], busy: false };
  const sgIn = ids => ids.map(x => '"' + String(x).replace(/"/g, '\\"') + '"').map(encodeURIComponent).join(",");
  async function sgByIds(kind, ids, select) {
    const out = [];
    for (let k = 0; k < ids.length; k += 60) out.push(...await sb("GET", `docs?kind=eq.${kind}&id=in.(${sgIn(ids.slice(k, k + 60))})&select=${select}`));
    return out;
  }
  async function sgLoadGone() {
    SG.gone = (await sbAll("kind=eq.sale_copy&data->>gone=not.is.null&select=id,data")).map(r => ({ id: r.id, ...r.data })).sort((a, b) => String(b.gone).localeCompare(String(a.gone)));
    sgBadge();
  }
  async function sgCheck(force) {
    if (SG.busy) return; SG.busy = true;
    try {
      let last = 0; try { last = +localStorage.getItem("aikm_sg_at") || 0; } catch (e) {}
      if (!force && Date.now() - last < 20 * 60e3) return await sgLoadGone();
      const sales = await sbAll("kind=eq.sale&select=id,u:updated_at");
      const copies = await sbAll("kind=eq.sale_copy&select=id,u:data->>u,g:data->>gone");
      const live = new Map(sales.map(r => [r.id, r.u])), cp = new Map(copies.map(r => [r.id, r]));
      // 1. copy new / changed invoices
      const need = sales.filter(r => !cp.has(r.id) || cp.get(r.id).u !== r.u || cp.get(r.id).g).map(r => r.id);
      if (need.length) {
        const full = await sgByIds("sale", need, "id,fy,data,updated_at");
        for (let k = 0; k < full.length; k += 100)
          await sbPut(full.slice(k, k + 100).map(r => ({ kind: "sale_copy", id: r.id, fy: "copy", data: { u: r.updated_at, fy: r.fy, inv: r.data } })));
      }
      // 2. invoices that are gone
      const miss = copies.filter(r => !live.has(r.id) && !r.g).map(r => r.id);
      if (miss.length) {
        const trashed = new Set((await sbAll("kind=eq.trash&id=like.sale:*&select=id")).map(r => String(r.id).split(":")[1]));
        const byHand = miss.filter(id => trashed.has(id)), auto = miss.filter(id => !trashed.has(id));
        for (let k = 0; k < byHand.length; k += 60) await sb("DELETE", `docs?kind=eq.sale_copy&id=in.(${sgIn(byHand.slice(k, k + 60))})`);
        if (auto.length) {
          const rows = await sgByIds("sale_copy", auto, "id,data"), at = nowIso();
          await sbPut(rows.map(r => ({ kind: "sale_copy", id: r.id, fy: "copy", data: { ...r.data, gone: at } })));
        }
      }
      try { localStorage.setItem("aikm_sg_at", String(Date.now())); } catch (e) {}
      await sgLoadGone();
    } catch (e) { console.warn("sale safety net", e); }
    finally { SG.busy = false; }
  }
  function sgBadge() {
    const b = document.getElementById("sgBtn"); if (!b) return;
    const n = SG.gone.length, t = n ? `🛡 Recycle bin · ${n}` : "🛡 Recycle bin";
    if (b.textContent !== t) b.textContent = t;
    b.style.cssText = n ? "background:#B42318;color:#fff;border-color:#B42318" : "";
  }
  function sgMount() {
    const ab = document.getElementById("abBtn");
    if (!ab) return false;
    if (document.getElementById("sgBtn")) return true;
    const b = document.createElement("button");
    b.className = "btn"; b.id = "sgBtn"; b.type = "button";
    b.title = "Invoices that disappeared WITHOUT anyone pressing Delete. Invoices deleted by hand are not shown here.";
    b.onclick = sgOpen;
    ab.parentElement.insertBefore(b, ab);
    sgBadge();
    setTimeout(() => sgCheck(false), 6000);
    return true;
  }
  const iv5 = setInterval(() => { if (sgMount()) clearInterval(iv5); }, 800);

  function sgOpen() {
    const o = document.createElement("div");
    o.id = "sgOv";
    o.style.cssText = "position:fixed;inset:0;z-index:2147483400;background:rgba(15,30,53,.45);display:flex;align-items:center;justify-content:center;padding:16px";
    const btn = "cursor:pointer;border:1px solid #E7E1D3;background:#fff;color:#14213D;border-radius:8px;padding:6px 12px;font-weight:600;font-size:12.5px";
    const draw = () => {
      const rows = SG.gone.map((g, i) => {
        const v = g.inv || {};
        return `<tr style="border-top:1px solid #EFEAE0"><td style="padding:9px 8px"><b>${esc(v.invoiceNo || g.id)}</b>${v.status === "Cancelled" ? ' <span style="color:#B42318;font-size:11px">cancelled</span>' : ""}<div style="font-size:11.5px;color:#6B7385">${esc(v.source === "autobill" ? "Auto bill" : "Made by hand")}</div></td>
          <td style="padding:9px 8px">${esc(fmtD(v.invoiceDate))} ${esc(String(v.invoiceDate || "").slice(0, 4))}</td>
          <td style="padding:9px 8px">${esc(v.customer || "")}</td>
          <td style="padding:9px 8px;text-align:right">${inr(v.total)}</td>
          <td style="padding:9px 8px;font-size:12px;color:#4A5468">${esc(new Date(g.gone).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</td>
          <td style="padding:9px 8px;white-space:nowrap;text-align:right"><button type="button" data-r="${i}" style="${btn};background:#0F1E35;color:#fff;border-color:#0F1E35">Restore</button> <button type="button" data-x="${i}" style="${btn}">Remove</button></td></tr>`;
      }).join("");
      o.innerHTML = `<div style="background:#fff;border-radius:16px;border-top:3px solid #C9A24B;max-width:980px;width:100%;max-height:90vh;display:flex;flex-direction:column;box-shadow:0 24px 70px rgba(15,30,53,.3);font:14px/1.5 Inter,system-ui,sans-serif;color:#14213D">
        <div style="padding:18px 22px 8px;display:flex;gap:12px;align-items:flex-start">
          <div style="flex:1"><div style="font:600 10.5px Lexend,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#B08A36">Safety net</div>
          <div style="font:600 18px Lexend,Inter,sans-serif;margin-top:2px">Recycle bin · invoices that disappeared on their own</div>
          <div style="font-size:12.5px;color:#4A5468;margin-top:4px">Every sale invoice has a backup copy. If one disappears <b>without</b> anyone pressing Delete, it shows here. Invoices deleted by hand are not shown.</div></div>
          <button type="button" data-c style="${btn}">Check now</button><button type="button" data-n style="${btn}">Close</button></div>
        <div style="overflow:auto;padding:4px 22px 18px">${SG.gone.length
          ? `<table style="width:100%;border-collapse:collapse;font-size:13.5px"><thead><tr style="text-align:left;font-size:11.5px;color:#6B7385;text-transform:uppercase;letter-spacing:.05em"><th style="padding:6px 8px">Invoice</th><th style="padding:6px 8px">Date</th><th style="padding:6px 8px">Customer</th><th style="padding:6px 8px;text-align:right">Amount</th><th style="padding:6px 8px">Noticed missing</th><th></th></tr></thead><tbody>${rows}</tbody></table>`
          : `<div style="padding:34px 10px;text-align:center;color:#2E7D4F;font-weight:600">✓ No invoice has disappeared on its own.<div style="font-weight:400;color:#6B7385;font-size:12.5px;margin-top:4px">${SG.busy ? "Checking…" : "Checked automatically every time this page opens (at most every 20 min)."}</div></div>`}</div></div>`;
      o.querySelector("[data-n]").onclick = () => o.remove();
      o.querySelector("[data-c]").onclick = async e => { e.target.disabled = true; e.target.textContent = "Checking…"; await sgCheck(true); draw(); toast(SG.gone.length ? `${SG.gone.length} invoice(s) in the recycle bin` : "All invoices are safe"); };
      o.querySelectorAll("[data-r]").forEach(b => b.onclick = async () => {
        const g = SG.gone[+b.dataset.r], v = g.inv || {};
        if (!confirm(`Restore invoice ${v.invoiceNo} (${v.customer}, ${inr(v.total)})?`)) return;
        b.disabled = true; b.textContent = "Restoring…";
        try {
          const same = await sb("GET", `docs?kind=eq.sale&data->>invoiceNo=eq.${encodeURIComponent(v.invoiceNo || "")}&select=id&limit=1`);
          if (same.length && same[0].id !== g.id) throw new Error(`invoice number ${v.invoiceNo} is already used by another invoice.`);
          await sbPut([{ kind: "sale", id: g.id, fy: g.fy || v.fy, data: v }]);
          await sbPut([{ kind: "sale_copy", id: g.id, fy: "copy", data: { u: "restored", fy: g.fy || v.fy, inv: v } }]);
          await sbPut([{ kind: "_sync", id: "last", data: { at: nowIso() } }]);
          SG.gone.splice(SG.gone.indexOf(g), 1); sgBadge(); draw();
          toast(`${v.invoiceNo} restored · reload the page to see it in Sales`, 6000);
        } catch (e) { toast("Not restored: " + e.message, 7000); b.disabled = false; b.textContent = "Restore"; }
      });
      o.querySelectorAll("[data-x]").forEach(b => b.onclick = async () => {
        const g = SG.gone[+b.dataset.x], v = g.inv || {};
        if (!confirm(`Remove ${v.invoiceNo} from the recycle bin for good? It cannot be restored after this.`)) return;
        try { await sb("DELETE", `docs?kind=eq.sale_copy&id=eq.${encodeURIComponent(g.id)}`); SG.gone.splice(SG.gone.indexOf(g), 1); sgBadge(); draw(); }
        catch (e) { toast("Not removed: " + e.message, 6000); }
      });
    };
    o.onclick = e => { if (e.target === o) o.remove(); };
    document.body.append(o); draw();
    if (!SG.gone.length) sgLoadGone().then(() => document.getElementById("sgOv") && draw()).catch(() => {});
  }
})();
