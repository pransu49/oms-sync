/* ===== SELLER ASINs (owner 23 Dec 2026, "create a tool to extract sellers ASIN with complete details and deploy it on the Amazon page").
   Button "Seller ASINs" (#sxOpen, LIST group). Type a seller ID / store link -> robot seller-extract.js (workflow seller-extract.yml, official SP-API
   only) -> product list: sales rank, price, shipping, total, Buy Box, every other seller, our price, MRP, barcode, weight. Excel download, copy ASINs,
   send ticked ones to Add ASIN. Amazon has no API that lists another seller's store: the robot takes the products our accounts track + ASINs pasted here
   (copying the open store page works: links are read from the paste) + a catalogue search by brand ("Wider search").
   Firebase: open = 1 read (sellerx_index); a list = 1 + parts reads (~1-2); a run = page 1 read per 8 s while waiting. 0 writes from the page.
   Loaded by the block "aikmSellerAsinsJs" in amazon-name-search.js. ===== */
(function () {
  if (window.__aikmSellerAsins) return; window.__aikmSellerAsins = true;
  var REPO = "pransu49/oms-sync", WF = "seller-extract.yml", JK = "aikm_sx_job";
  /* BRAND MODE (owner 26 Dec 2026, "option for brand name fetch details as well"): switch Seller | Brand next to the box. A brand list is saved by the
     robot under the key B_<BRAND> and opens like a seller list; "Their total" becomes "Best other seller" (Buy Box winner, else the cheapest seller). */
  var mode = "seller"; try { if (localStorage.getItem("aikm_sx_mode") === "brand") mode = "brand"; } catch (e) {}
  var isBrandKey = function (k) { return /^B_/.test(String(k || "")); };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var rs = function (v) { return v == null ? "—" : "₹" + (Math.round(v * 100) % 100 ? (+v).toFixed(2) : Math.round(v).toLocaleString("en-IN")); };
  var num = function (v) { return v == null ? "—" : Number(v).toLocaleString("en-IN"); };
  var ACC = { praso: "Praso", sastastore: "Sasta Store", vishal: "Vishal E-Commerce", munda: "Ecommerce Munda", aikm: "AIKM Pharma" };
  var col = function () { return fbDbSpapi.collection("spapiSnapshots"); };
  var cur = null, rows = [], ours = {}, view = "all", q = "", sk = "r", sd = 1, tick = {}, openRow = {}, show = 150, pasted = [], IDX = {}, busy = false;

  var css = document.createElement("style"); css.id = "aikmSxCss";
  css.textContent =
    ".sx-ov{position:fixed;inset:0;background:rgba(10,23,48,.55);z-index:1500;display:none;align-items:center;justify-content:center;padding:1.5vh 1vw}" +
    ".sx-box{background:#FBF8F2;border-radius:16px;width:98vw;height:97vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 30px 80px rgba(10,23,48,.4);font:13px Inter,sans-serif;color:#0F1E35}" +
    ".sx-box *{box-sizing:border-box}.sx-box [hidden]{display:none!important}" +
    ".sx-h{background:linear-gradient(180deg,#0A1730,#112544);color:#fff;padding:16px 24px;display:flex;align-items:center;gap:14px}" +
    ".sx-h h3{margin:0;font:600 18px Lexend,Inter,sans-serif;color:#fff}.sx-h .s{font-size:12px;color:rgba(255,255,255,.7);margin-top:3px}" +
    ".sx-x{all:unset;cursor:pointer;margin-left:auto;width:34px;height:34px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.08);font-size:18px}" +
    ".sx-f{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:14px 24px;background:#fff;border-bottom:1px solid #E7E1D3}" +
    ".sx-in{height:40px;border:1.33px solid #E7E1D3;border-radius:10px;padding:0 13px;font:14px Inter,sans-serif;background:#fff;color:#0F1E35;outline:none}.sx-in:focus{border-color:#C9A24B}" +
    ".sx-go{all:unset;box-sizing:border-box;cursor:pointer;height:40px;padding:0 20px;border-radius:10px;background:linear-gradient(135deg,#F0D795,#C9A24B 55%,#A88232);color:#0F1E35;font:700 13.5px Inter,sans-serif;display:inline-flex;align-items:center}.sx-go[disabled]{opacity:.5;cursor:not-allowed}" +
    ".sx-c{all:unset;box-sizing:border-box;cursor:pointer;height:36px;padding:0 13px;border-radius:9px;border:1.33px solid #E7E1D3;background:#fff;font:600 12.5px Inter,sans-serif;color:#0F1E35;display:inline-flex;align-items:center;gap:7px;white-space:nowrap}" +
    ".sx-c.on{background:#0F1E35;border-color:#0F1E35;color:#fff}.sx-c i{font-style:normal;background:#F4EEDF;color:#0F1E35;border-radius:10px;padding:1px 7px;font-size:11px}.sx-c.on i{background:#C9A24B}.sx-c[disabled]{opacity:.45;cursor:not-allowed}" +
    ".sx-go:focus-visible,.sx-c:focus-visible,.sx-x:focus-visible{outline:2px solid #C9A24B;outline-offset:2px}" +
    ".sx-tb td.sx-mc small{max-width:150px;margin-left:auto}.sx-mp{all:unset;box-sizing:border-box;cursor:pointer;margin-top:5px;height:24px;padding:0 10px;border-radius:7px;font:600 11.5px Inter,sans-serif;border:1px solid #D9CFB8;color:#5B4A1F;background:#fff;display:inline-flex;align-items:center}" +
    ".sx-mp.no{background:#0F1E35;color:#fff;border-color:#0F1E35}.sx-mp:hover{filter:brightness(1.06)}.sx-am{background:linear-gradient(135deg,#F0D795,#C9A24B 55%,#A88232)!important;color:#0F1E35!important;border-color:transparent!important;font-weight:700!important}" +
    ".sx-md{display:inline-flex;background:#F4EEDF;border-radius:10px;padding:3px;gap:2px}.sx-md button{all:unset;cursor:pointer;height:34px;padding:0 14px;border-radius:8px;font:600 13px Inter,sans-serif;color:#5B6270;display:inline-flex;align-items:center}" +
    ".sx-md button.on{background:#0F1E35;color:#fff}.sx-md button:focus-visible{outline:2px solid #C9A24B}.sx-brand #sxDeep,.sx-brand label.sx-ck{display:none!important}" +
    ".sx-ck{display:inline-flex;gap:7px;align-items:center;font-size:13px;cursor:pointer}" +
    ".sx-p{padding:12px 24px;background:#fff;border-bottom:1px solid #E7E1D3}.sx-p textarea{width:100%;height:76px;border:1.33px dashed #C9A24B;border-radius:10px;padding:10px 12px;font:13px Inter,sans-serif;color:#0F1E35;background:#FFFDF8;outline:none;resize:vertical}" +
    ".sx-p p{margin:0 0 8px;color:#4A4F5C;line-height:1.55}.sx-p .n{margin-top:6px;font-weight:600}" +
    ".sx-j{padding:12px 24px;background:#FFFBEF;border-bottom:1px solid #EADFBF;font-weight:600}.sx-j.bad{background:#FFF1F0;color:#B42318}.sx-bar{height:6px;border-radius:6px;background:#EFE6CD;margin-top:8px;overflow:hidden}.sx-bar i{display:block;height:100%;background:#C9A24B}" +
    ".sx-t{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:12px 24px}" +
    ".sx-s{flex:1;overflow:auto;padding:0 24px 22px;min-height:0}" +
    ".sx-tb{width:100%;min-width:1420px;table-layout:fixed;border-collapse:separate;border-spacing:0;background:#fff;border:1px solid #E7E1D3;border-radius:12px}" +
    ".sx-tb th{position:sticky;top:0;z-index:2;background:#F7F3EA;font:600 11.5px Inter,sans-serif;color:#5B6270;padding:11px 10px;border-bottom:1px solid #E7E1D3;text-align:right}" +
    ".sx-tb th[data-k]{cursor:pointer}.sx-tb th.on{color:#0F1E35}.sx-tb td{padding:10px;border-bottom:1px solid #F1ECE0;text-align:right;vertical-align:middle;font-variant-numeric:tabular-nums}" +
    ".sx-tb th.l,.sx-tb td.l{text-align:left}.sx-tb tr.r:hover td{background:#FFFCF5}.sx-pr{display:flex;gap:11px;align-items:center;min-width:0}.sx-pr img,.sx-pr .ni{width:46px;height:46px;object-fit:contain;border-radius:8px;border:1px solid #F1ECE0;background:#fff;flex:none}" +
    ".sx-nm{font-weight:600;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.sx-sb{font-size:11.5px;color:#6B7280;margin-top:3px}.sx-sb a{color:#1D4ED8;text-decoration:none}" +
    ".sx-tb td b{font-size:14px}.sx-tb td small{display:block;font-size:11.5px;color:#6B7280;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".sx-g{color:#166534}.sx-r{color:#B42318}.sx-lk{all:unset;cursor:pointer;color:#1D4ED8;font-weight:600}.sx-lk:focus-visible{outline:2px solid #C9A24B}" +
    ".sx-sub{padding:4px 10px 12px 46px!important;background:#FBF8F2;text-align:left!important}.sx-sub table{width:100%;max-width:860px;border-collapse:collapse}.sx-sub td,.sx-sub th{position:static;background:none;padding:6px 10px;border-bottom:1px solid #EFE9DB;text-align:right}.sx-sub td:first-child,.sx-sub th:first-child{text-align:left}.sx-sub tr.me td{font-weight:700}" +
    ".sx-tb td.sx-do{text-align:left;vertical-align:top;background:#FFFDF8}.sx-st{display:inline-block;border-radius:20px;padding:3px 10px;font:700 11.5px Inter,sans-serif;white-space:nowrap}" +
    ".sx-mk{display:flex;align-items:center;gap:6px;margin-top:6px;flex-wrap:wrap}.sx-mk select{height:26px;border:1px solid #E7E1D3;border-radius:7px;padding:0 6px;font:600 11.5px Inter,sans-serif;background:#fff;color:#0F1E35;cursor:pointer}" +
    ".sx-dl,.sx-rs{all:unset;cursor:pointer;height:26px;line-height:26px;padding:0 9px;border-radius:7px;font:600 11.5px Inter,sans-serif;border:1px solid #F3C9C5;color:#B42318;background:#fff}.sx-dl:hover{background:#FEE4E2}" +
    ".sx-rs{border-color:#BFE0CB;color:#1E7A4B}.sx-rs:hover{background:#E6F3EC}.sx-bd{color:#B42318!important}.sx-bd:disabled,#sxBk:disabled{opacity:.5;cursor:default}" +
    ".sx-sep{font:700 10.5px Inter,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#8B909B;align-self:center;margin:0 2px 0 10px;padding-left:12px;border-left:1px solid #E7E1D3}" +
    ".sx-c.mk i{background:#EEF2F7}tr.r.st-listed>td:first-child{box-shadow:inset 3px 0 0 #1E7A4B}tr.r.st-vendor>td:first-child{box-shadow:inset 3px 0 0 #C9A24B}tr.r.st-nosrc>td:first-child{box-shadow:inset 3px 0 0 #B42318}tr.r.st-del{opacity:.6}" +
    ".sx-st.ok{background:#E6F3EC;color:#1E7A4B}.sx-st.hi{background:#FEE4E2;color:#B42318}.sx-st.wa{background:#FBF1DF;color:#A86A12}.sx-st.na{background:#F1F0EC;color:#5B6270}.sx-st.nv{background:#E8EEF9;color:#1D3E7A}" +
    ".sx-why{font-size:12px;color:#4A4F5C;line-height:1.45;margin-top:5px;white-space:normal}.sx-why b{font-size:12px!important;color:#0F1E35}" +
    ".sx-beat{all:unset;box-sizing:border-box;cursor:pointer;margin-top:6px;height:30px;padding:0 12px;border-radius:8px;background:linear-gradient(135deg,#F0D795,#C9A24B 55%,#A88232);color:#0F1E35;font:700 12px Inter,sans-serif;display:inline-flex;align-items:center;white-space:nowrap}.sx-beat:hover{filter:brightness(1.05)}" +
    ".sx-add1{all:unset;box-sizing:border-box;cursor:pointer;margin-top:6px;height:30px;padding:0 12px;border-radius:8px;background:#0F1E35;color:#fff;font:600 12px Inter,sans-serif;display:inline-flex;align-items:center}" +
    ".sx-tb td.sx-do .pe-box{margin-top:8px}" +
    ".sx-e{padding:46px 20px;text-align:center;color:#6B7280;line-height:1.7}.sx-ft{padding:9px 24px;border-top:1px solid #EFE9DB;background:#fff;font-size:12px;color:#5B6270}" +
    ".sx-to{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);background:#0F1E35;color:#fff;padding:10px 16px;border-radius:9px;font:600 13px Inter,sans-serif;z-index:2100}.sx-to.bad{background:#B42318}" +
    "@media(max-width:760px){.sx-ov{padding:0}.sx-box{width:100vw;height:100vh;border-radius:0}.sx-f,.sx-t,.sx-p,.sx-j,.sx-s,.sx-h{padding-left:14px;padding-right:14px}.sx-f .sx-in{width:100%!important}}";
  document.head.appendChild(css);
  function toast(t, bad) { var d = document.createElement("div"); d.className = "sx-to" + (bad ? " bad" : ""); d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 4200); }

  /* ---------- helpers ---------- */
  function sellerIn(t) {   // seller ID or any Amazon store link (me= / seller= / merchant=)
    t = String(t || "").trim(); var m = t.match(/[?&](?:me|seller|merchant|m|smid)=(A[A-Z0-9]{9,15})(?![A-Z0-9])/i) || t.match(/p_6(?:%3A|:)(A[A-Z0-9]{9,15})/i) || t.match(/^(A[A-Z0-9]{9,15})$/i);
    return m ? m[1].toUpperCase() : "";
  }
  function asinsIn(t) {   // from links (also %2Fdp%2F ones), data-asin, or plain ASINs
    var out = [], seen = {}, add = function (a) { a = a.toUpperCase(); if (!seen[a]) { seen[a] = 1; out.push(a); } }, m, re;
    t = String(t || "").replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, "");
    re = /(?:\/|%2F)(?:dp|gp(?:\/|%2F)product|gp(?:\/|%2F)aw(?:\/|%2F)d)(?:\/|%2F)([A-Z0-9]{10})(?![A-Z0-9])/gi; while ((m = re.exec(t))) add(m[1]);
    re = /(?:^|[^A-Z0-9])(B0[A-Z0-9]{8})(?![A-Z0-9])/g; while ((m = re.exec(t))) add(m[1]);
    return out;
  }
  var ourName = function (id) { for (var a in ours) if (ours[a] === id) return ACC[a] || a; return ""; };
  var nameOf = function (id) { if (isBrandKey(id)) return "Brand: " + ((IDX[id] && IDX[id].nm) || (cur && cur.seller === id && cur.brand) || id.slice(2)); var o = ourName(id); if (o) return o; try { return (typeof getSpapiSellerName === "function" && getSpapiSellerName(id)) || id; } catch (e) { return id; } };
  /* LOTS price list (already on the page, 0 reads) by barcode: cost = best slab, MRP. Amazon never gives MRP for listings that are not ours. */
  var lotsMap = null, lotsN = 0, bc = function (x) { return String(x || "").replace(/\D/g, "").replace(/^0+/, ""); };
  /* MAP / AUTO MAP (owner 26 Dec 2026, "deploy an option to map / auto map with LOTS, Metro and vendors"): the saved ASIN mapping (page's
     STORE.asinLotsMap - the same record the robots use) wins over the barcode guess. Map = the page's own mapping window (LOTS, purchase-bill
     vendors, Metro) above this window; Auto map = auto-map.js with this list's unmapped products + Amazon's barcode for each. */
  function mapInfo(a) {
    var M = {}; try { M = STORE.asinLotsMap || {}; } catch (e) {} var rec = M[a]; if (!rec) return null;
    var o = { name: rec.name || rec.item || "", cost: null, mrp: null, src: rec.vendorName || "LOTS" };
    try { var x = resolveSpapiLotsMatch(rec.name || "", a), lp = x && x.code && lotsPriceByCode[x.code];
      if (x && x.name) o.name = x.name;
      if (lp) { var sl = bestSlabFor(lp.slabs); o.cost = sl ? sl.price : null; o.mrp = parseFloat(lp.mrp) || null; o.src = lp.vendorName || o.src; } } catch (e) {}
    if (o.cost == null) { var c = +(rec.unitCost || rec.cost || (rec.vendor || {}).cost); if (c > 0) o.cost = c; }
    return o;
  }
  function lotsFill() {
    var P = []; try { P = (typeof lotsVendor !== "undefined" && lotsVendor && lotsVendor.products) || []; if (!Array.isArray(P)) P = Object.values(P); } catch (e) {}
    if (!lotsMap || P.length !== lotsN) { lotsMap = {}; lotsN = P.length; P.forEach(function (x) { var k = bc(x.barcode); if (k.length >= 8) lotsMap[k] = x; }); }
    rows.forEach(function (r) {
      var x = lotsMap[bc(r.e)], c = x ? (x.slabs || []).map(function (y) { return +y.price; }).filter(function (y) { return y > 0; }) : [];
      r.lc = c.length ? Math.min.apply(null, c) : null; r.lm = x && +x.mrp > 0 ? +x.mrp : null; r.lq = x ? +x.qty || 0 : 0; r.ln = x ? x.name : "";
      r.pk = /pack of\s*[2-9]|pack of\s*1\d|\bset of\b|combo|\bx\s*[2-9]\b|\([2-9]\s*(?:x|\*)/i.test(r.t || "");
      var mi = mapInfo(r.a); r.mp = !!mi; r.mn = mi ? mi.name : ""; r.ms = mi ? mi.src : "";
      if (mi) { r.bcl = r.lc; if (mi.cost != null) r.lc = mi.cost; if (mi.mrp) r.lm = mi.mrp; r.ln = mi.name || r.ln; }
    });
  }
  function prep(L) {
    L.forEach(function (r) {
      r.me = cur.brand ? (r.o.find(function (o) { return o[4] && !ourName(o[0]); }) || r.o.find(function (o) { return !ourName(o[0]); }) || [])
        : (r.o.find(function (o) { return o[0] === cur.seller; }) || []); r.low = r.o[0] || []; r.bb = r.o.filter(function (o) { return o[4]; });
      r.us = r.o.find(function (o) { return ourName(o[0]) && o[4]; }) || r.o.find(function (o) { return ourName(o[0]); }) || null; r.tot = r.me[3]; r.lt = r.low[3]; r.ns = r.o.length; r.ut = r.us ? r.us[3] : null; r.meBB = !!r.me[4];
      plan(r);
    }); return L;
  }
  /* WORKING MODE (owner 26 Dec 2026, "we are selling at this price, need to drop price to get Buy Box, or not selling from us"):
     one status per product + the price to type. Target = Buy Box winner's total, else the cheapest other seller's total.
     Our new price = target - Rs 1 - our own shipping (Amazon compares price + shipping). */
  var accOf = function (id) { for (var a in ours) if (ours[a] === id) return a; return ""; };
  function plan(r) {
    var u = r.us, oth = r.o.filter(function (o) { return !ourName(o[0]); }), win = r.bb.filter(function (o) { return !ourName(o[0]); })[0];
    r.ua = u ? accOf(u[0]) : ""; r.bbT = r.bb.length ? Math.min.apply(null, r.bb.map(function (o) { return o[3]; })) : null; r.gap = null; r.need = null; r.tg = null;
    if (!u) { r.act = r.u ? "nolive" : "nosell"; return; }
    if (u[4]) { r.act = "held"; return; }
    var tg = win || (r.bb.length ? null : oth.slice().sort(function (a, b) { return a[3] - b[3]; })[0]); r.tg = tg || null;
    if (!tg) { r.act = "held"; return; }
    r.gap = Math.round((u[3] - tg[3]) * 100) / 100; r.need = Math.floor(tg[3] - 1 - (+u[2] || 0));
    r.act = win ? (r.gap >= 0 ? "drop" : "speed") : (r.gap >= 0 ? "low" : "cheapest");
  }

  /* ---------- load a saved list ---------- */
  function openSeller(id) {
    cur = { seller: id }; rows = []; tick = {}; openRow = {}; show = 150; q = ""; $("sxQ").value = ""; view = "all";
    setMode(isBrandKey(id) ? "brand" : "seller"); $("sxId").value = isBrandKey(id) ? ((IDX[id] && IDX[id].nm) || id.slice(2)) : id;
    $("sxS").innerHTML = '<div class="sx-e">Loading the saved list…</div>'; $("sxT").hidden = true;
    return col().doc("sellerx_" + id).get().then(function (d) {
      if (!d.exists) { draw(); return; }
      var m = d.data();
      return Promise.all(Array.from({ length: m.parts || 0 }, function (_, i) { return col().doc("sellerx_" + id + "_" + m.run + "_" + i).get(); })).then(function (ds) {
        if (!cur || cur.seller !== id) return;
        var L = []; ds.forEach(function (x) { if (!x.exists) throw new Error("the list was just replaced — open it again"); L = L.concat(JSON.parse(x.data().j)); });
        cur = m; ours = m.ours || {}; rows = prep(L); draw();
      });
    }).catch(function (e) { $("sxS").innerHTML = '<div class="sx-e">Could not load: ' + esc(e.message || e) + "</div>"; });
  }
  function recent() {
    var k = Object.keys(IDX).sort(function (a, b) { return IDX[b].at - IDX[a].at; });
    $("sxRec").hidden = !k.length;
    $("sxRec").innerHTML = '<option value="">Saved sellers & brands (' + k.length + ")</option>" + k.map(function (s) { return '<option value="' + s + '">' + esc(nameOf(s)) + " · " + IDX[s].n + " products</option>"; }).join("");
  }
  function loadIdx() { return col().doc("sellerx_index").get().then(function (d) { IDX = (d.exists && d.data().s) || {}; recent(); }).catch(function () {}); }

  /* ---------- start the robot ---------- */
  function token() {
    return fbDb.collection("aikm_admin").doc("ghSync").get().then(function (d) { return (d.exists && d.data().token) || ""; }).catch(function () { return ""; })
      .then(function (t) { return String(t).replace(/^\s*bearer\s+/i, "").trim(); });
  }
  function status(h, pct, bad) { var j = $("sxJ"); j.hidden = !h; j.className = "sx-j" + (bad ? " bad" : ""); j.innerHTML = h ? h + (pct != null ? '<div class="sx-bar"><i style="width:' + Math.max(3, pct) + '%"></i></div>' : "") : ""; }
  function setBusy(b) { busy = b; $("sxGo").disabled = b; $("sxGo").textContent = b ? "Extracting…" : mode === "brand" ? "Fetch brand" : "Extract ASINs"; }
  function start() {
    var brand = mode === "brand" ? String($("sxId").value || "").replace(/\s+/g, " ").trim().slice(0, 60) : "";
    var bk = brand.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (mode === "brand" && bk.length < 2) { toast("Type the brand name, e.g. Dove", true); $("sxId").focus(); return; }
    var id = mode === "brand" ? "B_" + bk.toUpperCase().slice(0, 30) : sellerIn($("sxId").value);
    if (!id) { toast("Paste the seller's store link or seller ID (starts with A)", true); $("sxId").focus(); return; }
    var req = "x" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), deep = $("sxDeep").checked;
    setBusy(true); status("Starting the robot…", 2);
    token().then(function (tok) {
      if (!tok) throw new Error("GitHub key not found. Press any “Sync” button once in the console, then try again.");
      return fetch("https://api.github.com/repos/" + REPO + "/actions/workflows/" + WF + "/dispatches", { method: "POST",
        headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + tok, "Content-Type": "application/json" },
        body: JSON.stringify({ ref: "main", inputs: brand ? { seller: "", brand: brand, asins: pasted.slice(0, 3000).join(","), deep: "off", req_id: req } : { seller: id, brand: "", asins: pasted.slice(0, 3000).join(","), deep: deep ? "on" : "off", req_id: req } }) });
    }).then(function (r) {
      if (r.status !== 204) throw new Error("GitHub answered " + r.status);
      var j = { req: req, seller: id, t: Date.now() }; try { localStorage.setItem(JK, JSON.stringify(j)); } catch (e) {}
      watch(j);
    }).catch(function (e) { setBusy(false); status("Could not start: " + esc(e.message || e), null, true); });
  }
  function watch(j) {
    setBusy(true);
    var end = function () { try { localStorage.removeItem(JK); } catch (e) {} setBusy(false); };
    (function poll() {
      col().doc("sellerx_job_" + j.req).get().then(function (d) {
        var v = d.exists ? d.data() : null, min = Math.floor((Date.now() - j.t) / 60e3), el = min ? min + " min" : "just started";
        if (v && v.status === "done") { end(); status(""); toast("✓ " + v.found + " products found"); loadIdx(); return openSeller(j.seller).then(head); }
        if (v && v.status === "failed") { end(); return status("The robot stopped: " + esc(v.error || "unknown error") + ". Try again.", null, true); }
        if (Date.now() - j.t > 70 * 60e3 || (v && Date.now() - v.at > 15 * 60e3)) { end(); return status("The robot stopped answering. Press Extract ASINs to run it again.", null, true); }
        status(esc(v ? v.step : "Waiting for the robot to start (about 1 minute)") + (v && v.found ? " · <b>" + v.found + " products so far</b>" : "") + " · " + el + ". You can close this window; it keeps running.", v ? v.pct : 2);
        setTimeout(poll, $("sxOv").style.display === "flex" ? 8000 : 30000);
      }).catch(function () { setTimeout(poll, 15000); });
    })();
  }

  /* ---------- STATUS + DELETE (owner 26 Dec 2026, "status like Listed, Can't source, Check with vendor + delete option, stored"):
     ONE main doc aikm_admin/sellerAsinMarks {s:{ASIN:{st, at, by}}} shared by every computer, every seller and brand list.
     st = listed | nosrc | vendor | del (del = hidden from every view, "Deleted" chip brings it back). 1 read per open (5 min cache), 1 write per change. */
  var MK = {}, mkAt = 0, ST = { listed: ["Listed", "ok"], vendor: ["Check with vendor", "wa"], nosrc: ["Can't source", "hi"], del: ["Deleted", "na"] };
  var mref = function () { return fbDb.collection("aikm_admin").doc("sellerAsinMarks"); };
  var stOf = function (a) { return (MK[a] || {}).st || ""; };
  function loadMarks(force) {
    if (!force && Date.now() - mkAt < 3e5) return Promise.resolve();
    mkAt = Date.now();
    return mref().get().then(function (d) { MK = (d.exists && d.data().s) || {}; if ($("sxOv") && $("sxOv").style.display === "flex" && rows.length) keep(); }).catch(function () { mkAt = 0; });
  }
  function who() { try { var u = firebase.auth().currentUser; return (u && u.email) || ""; } catch (e) { return ""; } }
  function mark(list, st) {
    if (!list.length) return;
    var up = {}, by = who(), now = Date.now();
    list.forEach(function (a) { if (st) { MK[a] = { st: st, at: now, by: by }; up["s." + a] = MK[a]; } else { delete MK[a]; up["s." + a] = firebase.firestore.FieldValue.delete(); } });
    keep();
    var w = st ? mref().set({ s: list.reduce(function (o, a) { o[a] = MK[a]; return o; }, {}), at: now }, { merge: true }) : mref().update(up);
    w.then(function () { toast("✓ " + list.length + (list.length === 1 ? " product" : " products") + (st === "del" ? " deleted from the list" : st ? " marked " + ST[st][0] : " status cleared")); })
      .catch(function (e) { toast("Not saved: " + (e.message || e), true); loadMarks(true); });
  }
  function stHtml(a) {
    var s0 = stOf(a);
    return '<div class="sx-mk">' + (s0 && s0 !== "del" ? '<span class="sx-st ' + ST[s0][1] + '">' + ST[s0][0] + "</span>" : "") +
      '<select data-mk="' + a + '" aria-label="Status of ' + a + '"><option value="">' + (s0 && s0 !== "del" ? "Change status" : "Set status") + "</option>" +
      ["listed", "vendor", "nosrc"].map(function (k) { return '<option value="' + k + '"' + (s0 === k ? " disabled" : "") + ">" + ST[k][0] + "</option>"; }).join("") +
      (s0 && s0 !== "del" ? '<option value="-">Clear status</option>' : "") + "</select>" +
      (s0 === "del" ? '<button type="button" class="sx-rs" data-und="' + a + '">↺ Restore</button>' : '<button type="button" class="sx-dl" data-del="' + a + '" title="Remove this product from the list (stays hidden for every seller / brand)">🗑 Delete</button>') + "</div>";
  }

  /* ---------- list ---------- */
  var VIEWS = {
    all: ["All", function () { return true; }], no: ["You don't sell", function (r) { return !r.us; }], lots: ["You don't sell, LOTS has stock", function (r) { return !r.us && r.lq > 0; }], low: ["Cheaper than you", function (r) { return r.us && r.tot < r.ut; }],
    bb: ["Has Buy Box", function (r) { return r.meBB; }], nobb: ["No Buy Box winner", function (r) { return !r.bb.length; }],
    drop: ["Drop price to get Buy Box", function (r) { return r.act === "drop" || r.act === "low"; }], held: ["You have the Buy Box", function (r) { return r.act === "held"; }],
    speed: ["You are cheaper, no Buy Box", function (r) { return r.act === "speed"; }], nolive: ["Listed, not live", function (r) { return r.act === "nolive"; }],
    m_none: ["No status yet", function (r) { return !stOf(r.a); }], m_listed: ["✓ Listed", function (r) { return stOf(r.a) === "listed"; }],
    m_vendor: ["Check with vendor", function (r) { return stOf(r.a) === "vendor"; }], m_nosrc: ["Can't source", function (r) { return stOf(r.a) === "nosrc"; }],
    m_del: ["🗑 Deleted", function (r) { return stOf(r.a) === "del"; }]
  };
  var inView = function (k) { return function (r) { return (k === "m_del" || stOf(r.a) !== "del") && VIEWS[k][1](r); }; };
  function shown() {
    var L = rows.filter(inView(view));
    if (q) { var w = q.toLowerCase().split(/\s+/); L = L.filter(function (r) { var t = (r.a + " " + r.t + " " + r.b + " " + (r.e || "") + " " + (r.rc || "")).toLowerCase(); return w.every(function (x) { return t.indexOf(x) >= 0; }); }); }
    return L.sort(function (x, y) { var a = x[sk], b = y[sk]; if (a == null) return b == null ? 0 : 1; if (b == null) return -1; return typeof a === "string" ? sd * a.localeCompare(b) : sd * (a - b); });
  }
  var ACT = { held: ["ok", "✓ You have the Buy Box"], drop: ["hi", "Drop price to get Buy Box"], low: ["wa", "Not the cheapest (no Buy Box winner)"], speed: ["wa", "You are cheaper, still no Buy Box"],
    cheapest: ["ok", "You are the cheapest (no Buy Box winner)"], nolive: ["nv", "Listed, not live"], nosell: ["na", "Not selling from us"] };
  function doHtml(r) {
    var a = ACT[r.act] || ACT.nosell, h = '<span class="sx-st ' + a[0] + '">' + a[1] + "</span>", w = "", u = r.us, acc = ACC[r.ua] || r.ua, tn = r.tg ? (r.tg[0] === cur.seller ? "this seller" : nameOf(r.tg[0])) : "";
    if (r.act === "nosell") {
      w = r.mp && r.lc != null ? "Mapped cost <b>" + rs(r.lc) + "</b> (" + esc(r.ms) + ")" : r.lc != null ? "LOTS cost <b>" + rs(r.lc) + "</b>" + (r.lq > 0 ? ", stock " + num(r.lq) : ", out of stock") + " · they sell at <b>" + rs(r.tot) + "</b> total" : "Not in LOTS · they sell at <b>" + rs(r.tot) + "</b> total";
      return h + '<div class="sx-why">' + w + '</div><button type="button" class="sx-add1" data-add1="' + r.a + '">List it in Add ASIN</button>';
    }
    if (r.act === "nolive") return h + '<div class="sx-why">Our listing is out of stock or blocked on Amazon. Restock or relist it to sell.</div>';
    w = "You sell at <b>" + rs(u[3]) + "</b>" + (+u[2] ? " (" + rs(u[1]) + " + " + rs(u[2]) + " ship)" : "") + " on <b>" + esc(acc) + "</b>";
    if (r.act === "held") w += ". Keep this price.";
    else if (r.act === "drop" || r.act === "low") w += ". " + (r.act === "drop" ? "Buy Box" : "Cheapest") + " is <b>" + rs(r.tg[3]) + "</b> (" + esc(tn) + "): drop by <b>" + rs(r.gap + 1) + "</b>.";
    else if (r.act === "speed") w += ". Buy Box is <b>" + rs(r.tg[3]) + "</b> (" + esc(tn) + (r.tg[5] ? ", Amazon FBA" : "") + "). Price is fine: lost on delivery speed or rating. Set handling time to 1 day.";
    else if (r.act === "cheapest") w += ". Others are at <b>" + rs(r.tg[3]) + "</b> or more.";
    var inf = typeof window.aikmPriceInfo === "function" ? window.aikmPriceInfo(r.a, r.ua) : null, pf = inf && inf.e != null ? inf.profitAt(r.need) : null;
    var bt = (r.act === "drop" || r.act === "low") && r.need > 0 ? '<button type="button" class="sx-beat" data-beat="' + r.need + '" data-ba="' + r.a + '"' + (pf != null && pf < 0 ? ' style="background:#FEE4E2;color:#B42318"' : "") + ">Get Buy Box · " + rs(r.need) + (pf == null ? "" : pf < 0 ? " · LOSS ₹" + -pf : " · profit ₹" + pf) + "</button>" : "";
    var bx = typeof window.aikmPriceBox === "function" ? window.aikmPriceBox(r.a, r.ua) : "";
    return h + '<div class="sx-why">' + w + "</div>" + bt + bx;
  }
  function costCell(r) {
    var t = r.mp ? "Mapped: " + (r.mn || "") + " (" + r.ms + ")" : r.ln ? "LOTS by barcode: " + r.ln + " · stock " + r.lq + " (not saved as mapping)" : "";
    return '<td class="sx-mc"' + (t ? ' title="' + esc(t) + '"' : "") + "><b>" + rs(r.lc) + "</b>" +
      (r.mp ? '<small class="sx-g">✓ Mapped · ' + esc(r.ms) + "</small>" : "<small>" + (r.lc != null ? "LOTS by barcode" + (r.pk ? ", 1 unit" : "") : "Not mapped") + "</small>") +
      '<button type="button" class="sx-mp' + (r.mp ? "" : " no") + '" data-map="' + r.a + '">' + (r.mp ? "Change" : "Map") + "</button></td>";
  }
  function rowHtml(r) {
    var bb = r.bb.map(function (o) { return o[0] === cur.seller ? "This seller" : nameOf(o[0]); }).join(", ");
    var s0 = stOf(r.a), h = '<tr class="r' + (s0 ? " st-" + s0 : "") + '"><td class="l"><input type="checkbox" data-t="' + r.a + '" aria-label="Select ' + r.a + '"' + (tick[r.a] ? " checked" : "") + '></td><td class="l"><div class="sx-pr">' +
      (r.i ? '<img loading="lazy" alt="" src="' + esc(r.i) + '">' : '<span class="ni"></span>') + '<div style="min-width:0"><div class="sx-nm" title="' + esc(r.t) + '">' + esc(r.t || r.a) + '</div><div class="sx-sb"><a href="https://www.amazon.in/dp/' + r.a + '" target="_blank" rel="noopener">' + r.a + "</a>" + (r.b ? " · " + esc(r.b) : "") + (r.g ? " · " + (r.g >= 1000 ? +(r.g / 1000).toFixed(2) + " kg" : r.g + " g") : "") + "</div>" + stHtml(r.a) + "</div></div></td>" +
      "<td><b>" + num(r.r) + '</b><small title="' + esc(r.rc) + '">' + esc(r.rc || "no rank") + "</small></td>" +
      "<td><b>" + rs(r.tot) + "</b><small" + (cur.brand && r.me[0] ? ' title="' + esc(nameOf(r.me[0])) + '">' + esc(nameOf(r.me[0])) + (r.me[4] ? " · Buy Box" : "") : ">" + rs(r.me[1]) + (r.me[2] ? " + " + rs(r.me[2]) + " ship" : ", free ship")) + "</small></td>" +
      "<td><b>" + rs(r.lt) + '</b><small title="' + esc(nameOf(r.low[0])) + '">' + esc(r.low[0] === cur.seller ? "This seller" : nameOf(r.low[0])) + "</small></td>" +
      "<td><b>" + (r.bb.length ? rs(Math.min.apply(null, r.bb.map(function (o) { return o[3]; }))) : "—") + "</b><small" + (r.meBB ? ' class="sx-g"' : "") + ' title="' + esc(bb) + '">' + esc(bb || "no winner") + "</small></td>" +
      "<td>" + (r.us ? '<b class="' + (r.ut <= r.tot ? "sx-g" : "sx-r") + '">' + rs(r.ut) + "</b><small>" + esc(ourName(r.us[0])) + "</small>" : "<small>" + (r.u ? "listed, not live" : "not listed") + "</small>") + "</td>" +
      costCell(r) + '<td><button type="button" class="sx-lk" data-o="' + r.a + '" aria-expanded="' + !!openRow[r.a] + '">' + r.ns + (openRow[r.a] ? " ▴" : " ▾") + "</button></td><td class=\"sx-do\">" + doHtml(r) + "</td></tr>";
    if (openRow[r.a]) h += '<tr><td colspan="10" class="sx-sub"><table><tr><th>Seller</th><th>Price</th><th>Shipping</th><th>Total</th><th>Buy Box</th><th>Shipped by</th></tr>' +
      r.o.map(function (o) { return "<tr" + (o[0] === cur.seller ? ' class="me"' : "") + '><td><a class="sx-lk" target="_blank" rel="noopener" href="https://www.amazon.in/sp?seller=' + o[0] + '">' + esc(nameOf(o[0])) + "</a>" + (ourName(o[0]) ? " (you)" : "") + "</td><td>" + rs(o[1]) + "</td><td>" + (o[2] ? rs(o[2]) : "free") + "</td><td>" + rs(o[3]) + "</td><td>" + (o[4] ? "✓" : "") + "</td><td>" + (o[5] ? "Amazon (FBA)" : "Seller") + "</td></tr>"; }).join("") +
      "</table>" + (r.n > r.ns && r.n > 20 ? "<div class=\"sx-sb\">Amazon gives at most 20 offers per product; this one has " + r.n + ".</div>" : "") + '<div class="sx-sb">' + (r.k ? "Rank " + num(r.k) + " in " + esc(r.kc) : "") + (r.e ? (r.k ? " · " : "") + "Barcode " + esc(r.e) : "") + "</div></td></tr>";
    return h;
  }
  function draw() {
    var has = rows.length > 0; $("sxT").hidden = !has;
    if (!has) {
      $("sxFt").textContent = "";
      $("sxS").innerHTML = '<div class="sx-e">' + (cur && cur.at ? "<b>No live products found for this seller.</b><br>Paste ASINs from their store with “Add ASINs from the store page”, then extract again." :
        cur ? "<b>This seller has not been extracted yet.</b><br>Press “Extract ASINs”." : "<b>Paste a seller's Amazon store link or seller ID above, then press “Extract ASINs”.</b><br>You get each product's sales rank, price, shipping, Buy Box holder and every other seller on it.") + "</div>"; return;
    }
    lotsFill(); prices();
    var L = shown(), nT = Object.keys(tick).length, st = cur.stats || {};
    $("sxCh").innerHTML = Object.keys(VIEWS).map(function (k) { return (k === "m_none" ? '<span class="sx-sep">My status</span>' : "") + '<button type="button" class="sx-c' + (k.indexOf("m_") === 0 ? " mk" : "") + (view === k ? " on" : "") + '" data-v="' + k + '">' + VIEWS[k][0] + " <i>" + rows.filter(inView(k)).length + "</i></button>"; }).join("");
    $("sxBk").disabled = !nT; $("sxBd").disabled = !nT; $("sxBd").textContent = "🗑 Delete" + (nT ? " · " + nT : "");
    $("sxCp").textContent = "Copy ASINs · " + (nT || L.length); $("sxAdd").textContent = "Send to Add ASIN" + (nT ? " · " + nT : ""); $("sxAdd").disabled = !nT;
    var th = function (k, t, l) { return '<th data-k="' + k + '" tabindex="0" aria-sort="' + (sk === k ? (sd > 0 ? "ascending" : "descending") : "none") + '" class="' + (l ? "l " : "") + (sk === k ? "on" : "") + '">' + t + (sk === k ? (sd > 0 ? " ▲" : " ▼") : "") + "</th>"; };
    var all = L.length && L.every(function (r) { return tick[r.a]; });
    $("sxS").innerHTML = '<table class="sx-tb"><colgroup><col style="width:40px"><col><col style="width:128px"><col style="width:134px"><col style="width:134px"><col style="width:140px"><col style="width:120px"><col style="width:128px"><col style="width:70px"><col style="width:320px"></colgroup><thead><tr><th class="l"><input type="checkbox" id="sxAll" aria-label="Select all shown"' + (all ? " checked" : "") + "></th>" +
      th("t", "Product", 1) + th("r", "Sales rank") + th("tot", cur.brand ? "Best other seller" : "Their total") + th("lt", "Lowest total") + "<th>Buy Box</th>" + th("ut", "Your total") + th("lc", "Cost / mapping") + th("ns", "Sellers") + th("gap", "What to do", 1) + "</tr></thead><tbody>" +
      (L.length ? L.slice(0, show).map(rowHtml).join("") : '<tr><td colspan="10" class="sx-e">Nothing in this view.</td></tr>') + "</tbody></table>" +
      (L.length > show ? '<div style="text-align:center;padding:14px"><button type="button" class="sx-c" id="sxMore">Show ' + Math.min(150, L.length - show) + " more</button></div>" : "");
    var f = "Total = price + shipping. LOTS cost is matched by barcode. Extracted " + new Date(cur.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) + ".";
    if (st.wide) f += " " + st.wide + " found by the wider search.";
    if (st.left) f += " " + num(st.left) + " more catalogue products are still to be checked: extract again to continue.";
    if (st.pasted) f += " " + st.pastedIn + " of " + st.pasted + " pasted ASINs are sold by this seller now.";
    if (st.failed) f += " " + st.failed + " ASINs could not be checked; extract again to retry them.";
    if (st.late) f += " The search was stopped at its time limit.";
    $("sxFt").textContent = f + " Products outside your accounts and this search may be missing.";
  }

  var pLoaded = {};
  function prices() {   // listingIndex of each of OUR accounts that sells something in this list (1 read per account, cached 5 min)
    if (typeof window.aikmPriceLoad !== "function") return;
    var need = {}; rows.forEach(function (r) { if (r.ua) need[r.ua] = 1; });
    Object.keys(need).forEach(function (a) { if (pLoaded[a] && Date.now() - pLoaded[a] < 5 * 60e3) return; pLoaded[a] = Date.now();
      window.aikmPriceLoad(a).then(function () { if ($("sxOv") && $("sxOv").style.display === "flex") keep(); }).catch(function () { pLoaded[a] = 0; }); });
  }

  /* ---------- actions ---------- */
  function picked() { var L = rows.filter(function (r) { return tick[r.a]; }); return L.length ? L : shown(); }
  function copy() { var t = picked().map(function (r) { return r.a; }); navigator.clipboard.writeText(t.join("\n")).then(function () { toast("✓ " + t.length + " ASINs copied"); }, function () { toast("Copy was blocked by the browser", true); }); }
  function toAdd() {
    var t = rows.filter(function (r) { return tick[r.a]; }).map(function (r) { return r.a; }), b = $("aaOpen"); if (!t.length || !b) return;
    $("sxOv").style.display = "none"; b.click();
    setTimeout(function () { var ta = $("aaAsin"); if (!ta) return toast("Add ASIN did not open", true); ta.value = t.join("\n"); ta.dispatchEvent(new Event("input", { bubbles: true })); toast(t.length + (t.length === 1 ? " ASIN" : " ASINs") + " placed in Add ASIN — check cost and price there"); }, 350);
  }
  var XLS = null;
  function lib() {
    if (window.XLSX && window.XLSX.utils) return Promise.resolve(window.XLSX); if (XLS) return XLS;
    XLS = new Promise(function (ok, bad) { var s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js"; s.onload = function () { ok(window.XLSX); }; s.onerror = function () { XLS = null; bad(new Error("Excel library could not load")); }; document.head.appendChild(s); });
    return XLS;
  }
  function excel() {
    var L = picked();
    lib().then(function (X) {
      var bbn = function (r) { return r.bb.map(function (o) { return nameOf(o[0]); }).join(", ") || "None"; };
      var A = [["ASIN", "Product", "Brand", "Sales rank", "Rank category", "Sub-category rank", "Sub-category", "Their price", "Their shipping", "Their total", "Sellers", "Lowest total", "Lowest seller", "Buy Box seller", "Your total", "Your account", "LOTS cost (1 unit)", "LOTS MRP", "LOTS stock", "LOTS product", "Barcode", "Weight (g)", "Amazon link", "What to do", "Our account", "Price for Buy Box", "My status"]]
        .concat(L.map(function (r) { return [r.a, r.t, r.b, r.r, r.rc, r.k, r.kc, r.me[1], r.me[2], r.tot, r.ns, r.lt, nameOf(r.low[0]), bbn(r), r.ut, r.us ? ourName(r.us[0]) : "", r.lc, r.lm, r.lc == null ? null : r.lq, r.ln, r.e || "", r.g, "https://www.amazon.in/dp/" + r.a, (ACT[r.act] || ACT.nosell)[1].replace("✓ ", ""), r.ua ? ACC[r.ua] || r.ua : "", r.need > 0 && (r.act === "drop" || r.act === "low") ? r.need : null, stOf(r.a) ? ST[stOf(r.a)][0] : ""]; }));
      var B = [["ASIN", "Product", "Seller", "Seller ID", "Price", "Shipping", "Total", "Buy Box", "Shipped by"]];
      L.forEach(function (r) { r.o.forEach(function (o) { B.push([r.a, r.t, nameOf(o[0]), o[0], o[1], o[2], o[3], o[4] ? "Yes" : "No", o[5] ? "Amazon (FBA)" : "Seller"]); }); });
      var wb = X.utils.book_new(), mk = function (D, w, n) { var ws = X.utils.aoa_to_sheet(D); ws["!cols"] = w.map(function (x) { return { wch: x }; }); ws["!autofilter"] = { ref: ws["!ref"] };
        D[0].forEach(function (_, c) { ws[X.utils.encode_cell({ r: 0, c: c })].s = { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "0F1E35" } } }; }); X.utils.book_append_sheet(wb, ws, n); };
      mk(A, [13, 50, 16, 11, 22, 11, 22, 10, 10, 10, 8, 10, 24, 28, 10, 18, 10, 9, 9, 34, 15, 10, 36, 30, 18, 12], "ASINs"); mk(B, [13, 44, 28, 18, 9, 9, 9, 9, 14], "All sellers");
      X.writeFile(wb, "Seller " + nameOf(cur.seller).replace(/[^A-Za-z0-9 _-]/g, "") + " " + new Date(cur.at).toISOString().slice(0, 10) + ".xlsx");
    }).catch(function (e) { toast(e.message || String(e), true); });
  }

  /* ---------- window ---------- */
  function shell() {
    if ($("sxOv")) return;
    var ov = document.createElement("div"); ov.id = "sxOv"; ov.className = "sx-ov";
    ov.innerHTML = '<div class="sx-box" data-pe-src="seller-asins" role="dialog" aria-modal="true" aria-labelledby="sxTi"><div class="sx-h"><div><h3 id="sxTi">Seller ASINs</h3><div class="s">Get any Amazon seller\'s products with rank, price and all sellers.</div></div><button type="button" class="sx-x" id="sxX" aria-label="Close">×</button></div>' +
      '<div class="sx-f"><span class="sx-md" role="group" aria-label="Search by"><button type="button" data-md="seller">Seller</button><button type="button" data-md="brand">Brand</button></span><input class="sx-in" id="sxId" style="width:360px" aria-label="Seller store link or seller ID" placeholder="Seller store link or seller ID" autocomplete="off" spellcheck="false"><button type="button" class="sx-go" id="sxGo">Extract ASINs</button>' +
      '<label class="sx-ck" title="Also searches Amazon\'s catalogue for the brands this seller sells"><input type="checkbox" id="sxDeep" checked> Wider search (finds more, slower)</label><button type="button" class="sx-c" id="sxPb">Add ASINs from the store page</button>' +
      '<select class="sx-in" id="sxRec" aria-label="Saved sellers" style="margin-left:auto;max-width:300px" hidden></select></div>' +
      '<div class="sx-p" id="sxP" hidden><p><b>For the seller\'s full store:</b> open their store on Amazon, press Ctrl+A then Ctrl+C (Mac: Cmd+A, Cmd+C), click in the box and paste. Repeat for each page; the ASINs add up. Then press Extract ASINs.</p><textarea id="sxPa" aria-label="Paste store page or ASINs" placeholder="Paste the store page, product links or ASINs here"></textarea><div class="n" id="sxPn"></div></div>' +
      '<div class="sx-j" id="sxJ" role="status" hidden></div><div class="sx-t" id="sxT" hidden><span id="sxCh" style="display:flex;gap:8px;flex-wrap:wrap;flex:1 0 100%"></span><input class="sx-in" id="sxQ" style="height:36px;width:300px" aria-label="Search this list" placeholder="Search this list">' +
      '<span style="flex:1"></span><button type="button" class="sx-c" id="sxNm">Save seller name</button><button type="button" class="sx-c sx-am" id="sxAm" title="Map the products in this list to LOTS, Metro or purchase-bill vendors. Same barcode = exact match on top; the rest get suggestions you accept.">Auto map</button><select class="sx-c" id="sxBk" aria-label="Set status of ticked products" disabled><option value="">Status for ticked…</option><option value="listed">Listed</option><option value="vendor">Check with vendor</option><option value="nosrc">Can\'t source</option><option value="-">Clear status</option></select><button type="button" class="sx-c sx-bd" id="sxBd" disabled>🗑 Delete</button><button type="button" class="sx-c" id="sxCp"></button><button type="button" class="sx-c" id="sxAdd"></button><button type="button" class="sx-c" id="sxXl">Download Excel</button></div><div class="sx-s" id="sxS"></div><div class="sx-ft" id="sxFt"></div></div>';
    document.body.appendChild(ov);
    var close = function () { ov.style.display = "none"; };
    var addP = function (t) { var n = 0, had = {}; pasted.forEach(function (a) { had[a] = 1; }); asinsIn(t).forEach(function (a) { if (!had[a]) { had[a] = 1; pasted.push(a); n++; } }); countP(n); };
    var countP = function (n) { $("sxPn").innerHTML = pasted.length ? pasted.length + (pasted.length === 1 ? " ASIN" : " ASINs") + " ready" + (n != null ? " (" + n + " new)" : "") + (pasted.length > 3000 ? " — the first 3,000 are used" : "") + ' · <button type="button" class="sx-lk" id="sxPc">Clear</button>' : n === 0 ? "No ASINs found in that paste." : ""; };
    ov.addEventListener("click", function (e) {
      var t = e.target, c;
      if (t === ov || t.closest("#sxX")) return close();
      if (t.closest("#sxGo")) return busy || start();
      if ((c = t.closest("[data-md]"))) { setMode(c.dataset.md); $("sxId").value = ""; $("sxId").focus(); return; }
      if (t.closest("#sxPb")) { $("sxP").hidden = !$("sxP").hidden; if (!$("sxP").hidden) $("sxPa").focus(); return; }
      if (t.closest("#sxPc")) { pasted = []; $("sxPa").value = ""; return countP(); }
      if ((c = t.closest("[data-v]"))) { view = c.dataset.v; show = 150; return draw(); }
      if ((c = t.closest("[data-k]"))) return sortBy(c.dataset.k);
      if ((c = t.closest("[data-o]"))) { openRow[c.dataset.o] = !openRow[c.dataset.o]; return keep(); }
      if (t.closest("#sxMore")) { show += 150; return keep(); }
      if ((c = t.closest("[data-beat]"))) { if (typeof window.aikmPriceType === "function") window.aikmPriceType(c.dataset.ba, c.dataset.beat); return; }
      if ((c = t.closest("[data-map]"))) return openMap(c.getAttribute("data-map"));
      if (t.closest("#sxAm")) return autoMap();
      if ((c = t.closest("[data-add1]"))) { tick = {}; tick[c.dataset.add1] = 1; return toAdd(); }
      if (t.closest(".pe-box")) return;
      if ((c = t.closest("[data-del]"))) return mark([c.dataset.del], "del");
      if ((c = t.closest("[data-und]"))) return mark([c.dataset.und], "");
      if (t.closest("#sxBd")) { var D = Object.keys(tick); if (D.length && confirm("Delete " + D.length + " ticked product(s) from the list?\nThey stay hidden for every seller and brand. Use the 🗑 Deleted chip to bring them back.")) { tick = {}; mark(D, "del"); } return; }
      if (t.closest("#sxCp")) return copy();
      if (t.closest("#sxAdd")) return toAdd();
      if (t.closest("#sxXl")) return excel();
      if (t.closest("#sxNm") && typeof editSpapiSellerName === "function") return Promise.resolve(editSpapiSellerName(cur.seller)).then(function () { head(); recent(); draw(); });
      if (t.id === "sxAll") { shown().forEach(function (r) { if (t.checked) tick[r.a] = 1; else delete tick[r.a]; }); return keep(); }
      if (t.dataset && t.dataset.t) { if (t.checked) tick[t.dataset.t] = 1; else delete tick[t.dataset.t]; keep(); }
    });
    $("sxPa").addEventListener("paste", function (e) { var d = e.clipboardData; if (!d) return; e.preventDefault(); addP((d.getData("text/html") || "") + "\n" + (d.getData("text/plain") || "")); this.value = ""; });
    $("sxPa").addEventListener("change", function () { addP(this.value); });
    $("sxRec").addEventListener("change", function () { if (this.value) { var v = this.value; this.value = ""; openSeller(v).then(head); } });
    $("sxId").addEventListener("keydown", function (e) { if (e.key === "Enter" && !busy) start(); });
    $("sxQ").addEventListener("input", function () { q = this.value.trim(); show = 150; draw(); });
    ov.addEventListener("change", function (e) {
      var t = e.target;
      if (t.dataset && t.dataset.mk) { var v = t.value; if (v) mark([t.dataset.mk], v === "-" ? "" : v); return; }
      if (t.id === "sxBk") { var v2 = t.value, L2 = Object.keys(tick); t.value = ""; if (v2 && L2.length) mark(L2, v2 === "-" ? "" : v2); }
    });
    ov.addEventListener("keydown", function (e) { var c = e.target.closest && e.target.closest("th[data-k]"); if (c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); sortBy(c.dataset.k); } });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && ov.style.display === "flex") close(); });
    setMode(mode); draw();
  }
  function sortBy(k) { if (sk === k) sd = -sd; else { sk = k; sd = k === "r" || k === "t" ? 1 : -1; } show = 150; draw(); }
  function openMap(a) {
    if (typeof openSpapiMatchModal !== "function") return toast("Mapping window not ready - reload the page", true);
    var r = rows.find(function (x) { return x.a === a; }) || {}, before = JSON.stringify(mapInfo(a));
    openSpapiMatchModal(a); var mm = $("spapiMatchModal"); if (mm) mm.style.zIndex = "1700";
    setTimeout(function () { var tt = $("spapiMatchModalTitle"); if (tt && r.t && /^ASIN:/.test(tt.textContent)) tt.textContent = r.t;
      var i = $("spapiMatchModalInput"); if (i && !i.value && r.t && !r.mp) { i.value = (r.e && String(r.e).replace(/\D/g, "").length >= 8 ? String(r.e).replace(/\D/g, "") : r.t.split(/[|,(]/)[0].trim().slice(0, 60)); i.dispatchEvent(new Event("input", { bubbles: true })); } }, 150);
    var n = 0, seen = false, tw = setInterval(function () { var m2 = $("spapiMatchModal"); if (!m2) { if (++n > 20) clearInterval(tw); return; }
      if (getComputedStyle(m2).display !== "none") { seen = true; return; } if (!seen) { if (++n > 20) clearInterval(tw); return; } clearInterval(tw); m2.style.zIndex = "";
      setTimeout(function () { var after = JSON.stringify(mapInfo(a)); lotsFill(); keep();
        toast(after !== before && after !== "null" ? "✓ Mapping saved - cost updated" : "Mapping not saved - press Map again and then Save mapping", after === before || after === "null"); }, 400); }, 300);
  }
  function autoMap() {
    if (!window.aikmAutoMapOpen) return toast("Auto map still loading - try again in a few seconds", true);
    var L = rows.filter(function (r) { return !r.mp; }).sort(function (a, b) { return (a.r == null) - (b.r == null) || (a.r || 0) - (b.r || 0); });
    if (!L.length) return toast("Every product in this list is mapped already");
    var label = (cur.brand ? "Brand " + cur.brand : nameOf(cur.seller)) + " · not mapped (" + L.length + ")";
    window.aikmAutoMapOpen({ label: label, noStock: true, items: L.map(function (r) { return { asin: r.a, name: r.t, img: r.i, quantity: 0, price: r.lt || 0, ean: r.e || "" }; }) });
    var o = $("amOv"); if (o) o.style.zIndex = "1600";
    var back = function () { window.removeEventListener("aikm-automap-closed", back); if (o) o.style.zIndex = ""; lotsFill(); keep(); };
    window.addEventListener("aikm-automap-closed", back);
  }
  function keep() { var s = $("sxS"), y = s.scrollTop; draw(); s.scrollTop = y; }
  function setMode(m) {
    mode = m === "brand" ? "brand" : "seller"; try { localStorage.setItem("aikm_sx_mode", mode); } catch (e) {}
    var o = $("sxOv"); if (!o) return; o.classList.toggle("sx-brand", mode === "brand");
    [].forEach.call(o.querySelectorAll("[data-md]"), function (b) { b.classList.toggle("on", b.dataset.md === mode); b.setAttribute("aria-pressed", b.dataset.md === mode); });
    var i = $("sxId"); i.placeholder = mode === "brand" ? "Brand name, e.g. Dove or Surf Excel" : "Seller store link or seller ID"; i.setAttribute("aria-label", i.placeholder);
    $("sxGo").textContent = busy ? "Extracting…" : mode === "brand" ? "Fetch brand" : "Extract ASINs";
  }
  function head() { $("sxTi").textContent = "Seller ASINs" + (cur ? " · " + nameOf(cur.seller) : ""); }
  function open() {
    shell(); $("sxOv").style.display = "flex"; if (!cur) $("sxId").focus(); loadIdx(); loadMarks();
    if (!busy) { var j = null; try { j = JSON.parse(localStorage.getItem(JK) || "null"); } catch (e) {} if (j && j.req) watch(j); }
  }
  window.aikmSellerAsinsOpen = open; window.aikmSxTest = { asinsIn: asinsIn, sellerIn: sellerIn };
  function place() {
    if ($("sxOpen")) return true;
    var ref = $("moqOpen") || $("nlOpen") || $("aaOpen"); if (!ref || !ref.parentNode) return false;
    var b = document.createElement("button"); b.type = "button"; b.id = "sxOpen"; b.className = ref.id === "aaOpen" ? "" : ref.className; b.title = "Extract any seller's ASINs with rank, price and all sellers"; b.textContent = "Seller ASINs"; b.onclick = open;
    ref.parentNode.insertBefore(b, ref.nextSibling); return true;
  }
  var n = 0, iv = setInterval(function () { if (place() || ++n > 120) clearInterval(iv); }, 1000);
})();
