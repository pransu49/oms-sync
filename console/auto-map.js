/* ===== AIKM AUTO MAP (owner 15 Dec 2026: "deploy auto mapping with LOTS and vendor which has exact match, and suggested match where applicable") =====
   Header button "Auto map · N" on the Amazon page (N = listings of the open account with NO saved mapping).
   EXACT (saved automatically, once the page has its data): the listing's ASIN is on a LOTS product, or Amazon's barcode of the ASIN
   (robot: spapiSnapshots/<acct>_brands b = {asin: [brand, barcode]}) = a LOTS barcode or a vendor purchase-bill item barcode - single items only.
   EXACT · CHECK PACK: same barcode but the Amazon title is a pack / set -> qty pre-filled, you press Accept.
   SUGGESTED: best name matches (page's own matcher, LOTS + vendor bills): "Strong" = same size + score >= 65 %, "Possible" = score >= 50 %.
   Up to 3 choices per listing, qty box, Accept / Map (the normal mapping window) / Not this. Nothing suggested is saved without a click.
   Saves = the page's own record (aikm_admin/spapiAsinLotsMap via fsMerge, overflow handled by initMapFix), ONE write per batch.
   The robot (spapi-sync.js autoMapExact) also maps exact LOTS matches on every full sync, page or no page.
   Firebase: 1 SP-API read per account per open (cached 10 min), 1 write per save batch. Loaded by the block at the end of
   console/amazon-name-search.js (aikmAutoMapJs). ===== */
(function () {
  if (window.__aikmAutoMap) return; window.__aikmAutoMap = true;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var acct = function () { try { return spapiCurrentAccount; } catch (e) { return "praso"; } };
  var toast = function (m, b) { try { spToast(m, b); } catch (e) { alert(m); } };
  var G = function (n) { try { return eval(n); } catch (e) { return undefined; } };
  var strip = function (x) { return String(x || "").replace(/\D/g, "").replace(/^0+/, ""); };
  var SKIP_KEY = "aikm_automap_skip";
  var skip = {}; try { skip = JSON.parse(localStorage.getItem(SKIP_KEY) || "{}") || {}; } catch (e) {}
  var EAN = {}, eanAt = {}, rows = [], view = "pack", q = "", sel = new Set(), done = {}, busy = false, autoRanFor = {}, SRC = null;   // SRC = {label, items} = an outside list (OMS "Not linked")

  /* ---- data ---- */
  var ACCTS = ["praso", "sastastore", "vishal", "munda", "aikm"];
  function loadEan(force) {
    if (SRC) return Promise.all(ACCTS.map(function (x) { return loadEanFor(x, force); })).then(function (l) { var u = {}; l.forEach(function (m) { Object.assign(u, m); }); return (EAN.__all = u); });
    return loadEanFor(acct(), force);
  }
  function loadEanFor(a, force) { if (!force && eanAt[a] && Date.now() - eanAt[a] < 6e5) return Promise.resolve(EAN[a]);
    var db = typeof fbDbSpapi !== "undefined" ? fbDbSpapi : null; if (!db) return Promise.resolve({});
    return db.collection("spapiSnapshots").doc(a + "_brands").get().then(function (d) {
      var m = {}; try { m = JSON.parse((d.exists && d.data().b) || "{}") || {}; } catch (e) {}
      var out = {}; Object.keys(m).forEach(function (k) { if (Array.isArray(m[k]) && m[k][1]) out[k] = strip(m[k][1]); });
      EAN[a] = out; eanAt[a] = Date.now(); return out;
    }).catch(function () { return EAN[a] || {}; });
  }
  function ready() { var lv = G("lotsVendor"); return !!(lv && lv.prepped && lv.prepped.length && G("allPrepped") && G("spapiInventoryRaw") && G("STORE")); }
  function lotsList() { return (G("allPrepped") || []).filter(function (x) { return x.vendorName === "LOTS"; }); }
  function vendList() { try { return G("pbVend") ? pbPrepped() : []; } catch (e) { return []; } }
  function mapOf() { try { return STORE.asinLotsMap || {}; } catch (e) { return {}; } }
  function lotsCost(code) { try { var p = lotsPriceByCode[code]; var s = p && p.slabs && p.slabs.length ? bestSlabFor(p.slabs) : null; return s ? +s.price : null; } catch (e) { return null; } }
  function lotsMrp(code) { try { var p = lotsPriceByCode[code]; return p && +p.mrp > 0 ? +p.mrp : null; } catch (e) { return null; } }
  function packOf(t) { try { return Math.max(1, packSizeFromTitle(t) || 1); } catch (e) { return 1; } }
  function itemPack(name) { var n = 1; try { n = Math.max(lotsPackFromName(name) || 1, prepProduct(name).mult || 1); } catch (e) {} return n; }
  function cand(x, how, score) {   // normalised candidate
    if (x.it) return { kind: "v", vendor: x.vendorName, key: x.it.key, it: x.it, name: x.it.name + (x.it.pack ? " " + x.it.pack : ""), cost: +x.it.cost || null, mrp: +x.it.mrp || null, score: score, size: x.sizeStatus, how: how };
    return { kind: "l", code: String(x.code), name: x.name, cost: lotsCost(String(x.code)), mrp: lotsMrp(String(x.code)), score: score, size: x.sizeStatus, how: how };
  }
  function build(exactOnly) {
    var a = acct(), inv = SRC ? SRC.items : (G("spapiInventoryRaw") || []).filter(function (x) { return x && x.asin && (!x.account || x.account === a); });
    var map = mapOf(), L = lotsList(), V = vendList(), ean = SRC ? (EAN.__all || {}) : (EAN[a] || {});
    var byAsin = {}, byBc = {}, vByBc = {};
    L.forEach(function (p) { if (p.asin) byAsin[String(p.asin).trim().toUpperCase()] = p; var b = strip(p.barcode); if (b.length >= 8) (byBc[b] = byBc[b] || []).push(p); });
    V.forEach(function (p) { var b = strip(p.it && p.it.barcode); if (b.length >= 8) (vByBc[b] = vByBc[b] || []).push(p); });
    var seen = {}; rows = [];
    inv.forEach(function (x) {
      var A = String(x.asin).toUpperCase(); if (seen[A] || map[A] || map[x.asin]) return; seen[A] = 1;
      var r = { asin: A, sku: x.sku, name: x.name || "", img: x.img || "", stock: +x.quantity || 0, price: +x.price || 0, sold: x.sold, pack: packOf(x.name), cands: [], type: "none", pick: 0, qty: 1 };
      // exact
      var ex = null, bc = ean[A] || (x.ean ? strip(x.ean) : "");   // Seller ASINs passes Amazon's barcode with each product (owner 26 Dec 2026)
      if (byAsin[A]) ex = cand(byAsin[A], "LOTS product has this ASIN", 1);
      else if (bc && byBc[bc] && byBc[bc].length === 1) ex = cand(byBc[bc][0], "Same barcode " + bc + " (LOTS)", 1);
      else if (bc && vByBc[bc] && vByBc[bc].length) ex = cand(vByBc[bc].sort(function (p, q2) { return String(q2.it.date || "").localeCompare(String(p.it.date || "")); })[0], "Same barcode " + bc + " (" + vByBc[bc][0].vendorName + " bill)", 1);
      if (ex) {
        var ip = itemPack(ex.name);
        r.cands = [ex];
        if (r.pack === 1 && ip === 1) r.type = "exact";
        else { r.type = "pack"; r.qty = ip > 1 && r.pack % ip === 0 ? r.pack / ip : r.pack; }
      } else if (exactOnly) { r.type = "later"; } else {
        var p = prepProduct(r.name), list = [];
        try { topMatches(p, L, 3).forEach(function (m) { list.push(cand(m, "name", m.score)); }); } catch (e) {}
        try { if (V.length) topMatches(p, V, 2).forEach(function (m) { list.push(cand(m, "name", m.score)); }); } catch (e) {}
        list.sort(function (u, v) { return v.score - u.score; });
        r.cands = list.filter(function (c) { return c.score >= 0.5 && c.size !== "mismatch"; }).slice(0, 3);
        var b = r.cands[0];
        r.type = !b ? "none" : (b.size === "match" && b.score >= 0.65 ? "strong" : "possible");
        if (b) { var ip2 = itemPack(b.name); r.qty = ip2 > 1 && r.pack % ip2 === 0 ? r.pack / ip2 : (ip2 >= r.pack ? 1 : r.pack); }
      }
      if (skip[(SRC ? "oms" : a) + "|" + A] && r.type !== "exact") r.type = "skipped";
      rows.push(r);
    });
    var rank = { exact: 0, pack: 1, strong: 2, possible: 3, none: 4, skipped: 5, later: 6 };
    rows.sort(function (u, v) { return rank[u.type] - rank[v.type] || (v.cands[0] ? v.cands[0].score : 0) - (u.cands[0] ? u.cands[0].score : 0) || v.stock - u.stock; });
  }

  /* ---- save (one write for many) ---- */
  function recFor(r, c, qty) {
    var now = new Date().toISOString(); qty = Math.max(1, Math.min(999, parseInt(qty) || 1));
    if (c.kind === "l") return { code: c.code, name: qty > 1 ? qty + " × " + c.name : c.name, vendorName: "LOTS", parts: [{ code: c.code, name: c.name, qty: qty }], savedAt: now, source: c.how === "name" ? "suggest-accepted" : "auto-exact" };
    var it = c.it, pv = null; try { pv = pbVendorOf(c.vendor); } catch (e) {}
    return { code: "", name: (qty > 1 ? qty + " × " : "") + it.name, vendorName: c.vendor, parts: [], savedAt: now, source: c.how === "name" ? "suggest-accepted" : "auto-exact",
      vendor: { key: it.key, item: it.name, qty: qty, unitCost: it.cost, cost: Math.round(it.cost * qty * 100) / 100, gst: it.gst, hsn: it.hsn || "", mrp: it.mrp ? Math.round(it.mrp * qty * 100) / 100 : null,
        billNo: it.billNo || "", billDate: it.date || "", vendorFull: pv ? pv.name : c.vendor, source: "purchase-bills" } };
  }
  function save(list, quiet) {
    if (!list.length) return Promise.resolve(0);
    var patch = {}; list.forEach(function (x) { patch[x.r.asin] = recFor(x.r, x.c, x.qty); });
    try { Object.keys(patch).forEach(function (k) { STORE.asinLotsMap[k] = patch[k]; }); } catch (e) {}
    return Promise.resolve(fsMerge("spapiAsinLotsMap", "map", patch)).then(function () {
      list.forEach(function (x) { done[x.r.asin] = x.c.name; });
      try { matchMemo.clear(); } catch (e) {} try { spTaxMemo.clear(); } catch (e) {} try { spMarkAllDirty(); } catch (e) {}
      setTimeout(function () { try { spRender(); } catch (e) {} }, 60);
      if (!quiet) toast("✓ " + list.length + " listing" + (list.length > 1 ? "s" : "") + " mapped");
      return list.length;
    });
  }
  function autoExact() {
    var a = acct(); if (SRC || autoRanFor[a] || !ready() || !G("pbVend")) return;
    autoRanFor[a] = true;
    loadEan().then(function () {
      build(true);
      var ex = rows.filter(function (r) { return r.type === "exact"; }).map(function (r) { return { r: r, c: r.cands[0], qty: 1 }; });
      if (!ex.length) { badge(); return; }
      save(ex, true).then(function (n) { toast("✓ Auto-mapped " + n + " exact match" + (n > 1 ? "es" : "") + " (same ASIN / barcode)"); build(true); badge(); refresh(); });
    });
  }

  /* ---- styles ---- */
  var css = document.createElement("style");
  css.textContent =
    "#amOpen b{margin-left:6px;background:rgba(201,162,75,.25);color:inherit;border-radius:10px;padding:0 7px;font-size:11.5px;font-weight:600}" +
    ".am-ov{position:fixed;inset:0;background:rgba(15,30,53,.5);z-index:1500;display:none;align-items:center;justify-content:center;padding:16px}" +
    ".am-box{background:#fff;border-radius:16px;width:min(1360px,98vw);height:min(900px,95vh);display:flex;flex-direction:column;overflow:hidden;border-top:3px solid #C9A24B;box-shadow:0 24px 70px rgba(15,30,53,.3);font:13px/1.45 Inter,sans-serif;color:#14213D}" +
    ".am-head{display:flex;align-items:flex-start;gap:14px;padding:18px 22px 12px}.am-head h3{font:600 18px Lexend,sans-serif;margin:4px 0 0}" +
    ".am-k{font:600 10.5px Lexend,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#B08A36}.am-sub{font-size:12.5px;color:#6B7280;margin-top:4px}" +
    ".am-x{all:unset;cursor:pointer;margin-left:auto;width:34px;height:34px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:20px;color:#4A5468}.am-x:hover{background:#FBF9F4}" +
    ".am-kpi{display:grid;grid-template-columns:repeat(6,1fr);gap:10px;padding:0 22px 12px}" +
    ".am-kc{all:unset;cursor:pointer;border:1px solid #E7E1D3;border-radius:12px;padding:9px 13px;background:#fff;position:relative;overflow:hidden}.am-kc:before{content:'';position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--c)}" +
    ".am-kc.on{border-color:#C9A24B;background:#FBF6E8;box-shadow:0 0 0 3px rgba(201,162,75,.15)}.am-kc span{display:block;font:600 10.5px Inter,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#8B909B}" +
    ".am-kc b{display:block;font:600 21px Lexend,sans-serif;margin-top:2px;color:var(--c)}.am-kc i{display:block;font-style:normal;font-size:11px;color:#8B909B}" +
    ".am-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 22px;border-top:1px solid #F0ECE2;border-bottom:1px solid #F0ECE2;background:#FBF9F4}" +
    ".am-q{height:34px;border:1px solid #E7E1D3;border-radius:9px;padding:0 12px;font:13px Inter,sans-serif;width:260px;outline:none}.am-q:focus{border-color:#C9A24B}" +
    ".am-btn{all:unset;cursor:pointer;font:600 12.5px Inter,sans-serif;padding:0 13px;height:34px;border-radius:9px;display:inline-flex;align-items:center;gap:6px;white-space:nowrap;border:1px solid #E7E1D3;background:#fff;color:#0F1E35}.am-btn:hover{border-color:#C9A24B;background:#F6EEDB}" +
    ".am-btn.pri{background:linear-gradient(135deg,#E3C47A,#C9A24B);border:0}.am-btn.sm{height:30px;padding:0 10px;font-size:12px}.am-btn.nv{background:#0F1E35;color:#fff;border-color:#0F1E35}.am-btn.nv:hover{background:#243A5E}.am-btn.busy{opacity:.55;pointer-events:none}" +
    ".am-scroll{flex:1;overflow:auto}.am-t{width:100%;border-collapse:separate;border-spacing:0}" +
    ".am-t th{position:sticky;top:0;z-index:1;background:#fff;text-align:left;font:600 10.5px Inter,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#8B909B;padding:10px 12px;border-bottom:1px solid #E7E1D3;white-space:nowrap}" +
    ".am-t td{padding:12px;border-bottom:1px solid #F0ECE2;vertical-align:top}.am-t tr:hover td{background:#FCFBF7}.am-t tr.sel td{background:#FBF6E8}" +
    ".am-p{display:flex;gap:10px;min-width:280px;max-width:380px}.am-p img,.am-p .ph{width:44px;height:44px;border-radius:9px;border:1px solid #F0ECE2;object-fit:contain;flex:none;background:#FBF9F4}" +
    ".am-p b{display:block;font-weight:600;line-height:1.35}.am-p small{display:block;color:#8B909B;font:11px ui-monospace,Menlo,monospace;margin-top:3px}" +
    ".am-tag{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:600;border-radius:20px;padding:2px 8px;margin-top:4px;margin-right:4px}" +
    ".am-tag.pk{background:#FBF1DF;color:#8A5A00}.am-tag.st{background:#E6F3EC;color:#14532D}.am-tag.oo{background:#F1F0EC;color:#4A5468}" +
    ".am-c{display:flex;flex-direction:column;gap:6px;min-width:330px}" +
    ".am-o{all:unset;cursor:pointer;display:flex;gap:10px;align-items:flex-start;border:1px solid #F0ECE2;border-radius:10px;padding:7px 10px;background:#fff}.am-o:hover{border-color:#E7E1D3;background:#FCFBF7}" +
    ".am-o.on{border-color:#C9A24B;background:#FBF6E8;box-shadow:0 0 0 2px rgba(201,162,75,.18)}.am-o .rd{flex:none;width:14px;height:14px;border-radius:50%;border:2px solid #C9CDD5;margin-top:2px}.am-o.on .rd{border-color:#C9A24B;background:radial-gradient(#C9A24B 45%,#fff 50%)}" +
    ".am-o .nm{font-weight:600;line-height:1.35}.am-o .mt{font-size:11.5px;color:#6B7280;margin-top:2px}.am-src{display:inline-block;font:600 10px Inter,sans-serif;letter-spacing:.05em;text-transform:uppercase;border-radius:5px;padding:1px 6px;margin-right:6px;vertical-align:1px}" +
    ".am-src.l{background:#E8EEF7;color:#1F4E8C}.am-src.v{background:#EFEAF8;color:#5B3E9E}" +
    ".am-sc{margin-left:auto;font:600 12px Lexend,sans-serif;border-radius:8px;padding:2px 8px;white-space:nowrap}.am-sc.x{background:#E6F3EC;color:#1E7A4B}.am-sc.h{background:#E6F3EC;color:#1E7A4B}.am-sc.m{background:#FBF1DF;color:#A86A12}" +
    ".am-qty{display:inline-flex;align-items:center;border:1px solid #E7E1D3;border-radius:9px;overflow:hidden;height:32px}.am-qty span{padding:0 8px;font-size:11px;color:#8B909B;background:#FBF9F4;height:100%;display:flex;align-items:center;border-right:1px solid #E7E1D3}" +
    ".am-qty input{width:46px;border:0;outline:none;text-align:center;font:600 13px Inter,sans-serif}" +
    ".am-act{display:flex;flex-direction:column;gap:6px;align-items:stretch;min-width:120px}" +
    ".am-cb{width:17px;height:17px;accent-color:#0F1E35;cursor:pointer}.am-empty{padding:60px 20px;text-align:center;color:#6B7280}.am-empty b{display:block;font:600 15px Lexend,sans-serif;color:#14213D;margin-bottom:4px}" +
    ".am-done{color:#1E7A4B;font-weight:600}" +
    "@media(max-width:1100px){.am-kpi{grid-template-columns:repeat(3,1fr)}}";
  document.head.appendChild(css);

  /* ---- header button ---- */
  function place(b) {
    var ref = $("baOpen") || $("rsOpen") || $("rlOpen") || $("aaOpen");
    if (b && ref && ref.parentNode && !(b.parentNode && b.parentNode.classList && b.parentNode.classList.contains("smn-p")) && (b.parentNode !== ref.parentNode || b.previousSibling !== ref)) ref.parentNode.insertBefore(b, ref.nextSibling);
  }
  function btn() {
    var b = $("amOpen"); if (b) { place(b); return b; }
    var ref = $("baOpen") || $("rsOpen") || $("rlOpen") || $("aaOpen"); if (!ref || !ref.parentNode) return null;
    b = document.createElement("button"); b.type = "button"; b.id = "amOpen"; b.className = ref.className || "aa-open";
    b.title = "Auto map: listings with no LOTS / vendor mapping - exact matches are mapped automatically, the rest get suggestions";
    b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2"/><circle cx="5" cy="18" r="1.4"/></svg><span>Auto map</span>';
    b.onclick = function () { open(); }; ref.parentNode.insertBefore(b, ref.nextSibling); place(b); return b;
  }
  window.aikmAutoMapOpen = function (src) { open(src); };   // OMS inventory "Not linked" list opens it with its own items
  function badge() {
    var b = btn(); if (!b || SRC) return; var n = rows.filter(function (r) { return r.type !== "exact" && r.type !== "skipped"; }).length, x = b.querySelector("b");
    if (n) { if (!x) { x = document.createElement("b"); b.appendChild(x); } if (x.textContent !== String(n)) x.textContent = n; b.title = n + " listings have no mapping yet - click for exact + suggested matches"; }
    else if (x) x.remove();
  }

  /* ---- pop-up ---- */
  var VIEWS = [["pack", "Exact · check pack", "#1E7A4B", "same barcode, Amazon pack"], ["strong", "Strong match", "#1F4E8C", "same size, close name"],
    ["possible", "Possible match", "#A86A12", "check before accepting"], ["none", "No match", "#B42318", "map by hand"], ["skipped", "Not this", "#8B909B", "you skipped"], ["done", "Mapped now", "#1E7A4B", "this visit"]];
  function overlay() {
    var o = $("amOv"); if (o) return o;
    document.body.insertAdjacentHTML("beforeend", '<div class="am-ov" id="amOv"><div class="am-box"><div class="am-head"><div><div class="am-k" id="amAcc">Auto map</div><h3>Map listings to LOTS / vendor products</h3>' +
      '<div class="am-sub">Exact matches (same ASIN or same barcode) are mapped automatically. Below: listings still without a mapping - pick the right product and press Accept.</div></div>' +
      '<button type="button" class="am-x" id="amX" title="Close (Esc)">×</button></div><div class="am-kpi" id="amKpi"></div><div class="am-bar" id="amBar"></div><div class="am-scroll" id="amBody"></div></div></div>');
    o = $("amOv");
    o.addEventListener("click", function (e) {
      if (e.target === o || e.target.closest("#amX")) { o.style.display = "none"; if (SRC) { SRC = null; rows = []; try { window.dispatchEvent(new Event("aikm-automap-closed")); } catch (e2) {} } return; }
      var t = e.target.closest("[data-v]"); if (t) { view = t.dataset.v; sel.clear(); draw(); return; }
      t = e.target.closest("[data-o]"); if (t) { var r = rowOf(t.dataset.a); if (r) { r.pick = +t.dataset.o; var c = r.cands[r.pick], ip = itemPack(c.name); r.qty = ip > 1 && r.pack % ip === 0 ? r.pack / ip : (ip >= r.pack ? 1 : r.pack); drawBody(); } return; }
      t = e.target.closest("[data-acc]"); if (t) { accept([t.dataset.acc], t); return; }
      t = e.target.closest("[data-map]"); if (t) { openMap(t.dataset.map); return; }
      t = e.target.closest("[data-skip]"); if (t) { var k = (SRC ? "oms" : acct()) + "|" + t.dataset.skip; if (skip[k]) delete skip[k]; else skip[k] = Date.now(); try { localStorage.setItem(SKIP_KEY, JSON.stringify(skip)); } catch (e2) {} build(); draw(); badge(); return; }
      if (e.target.closest("#amAccSel")) { accept(Array.from(sel), e.target.closest("#amAccSel")); return; }
      if (e.target.closest("#amTickStrong")) { list().forEach(function (r) { if (r.cands[0] && (r.type === "pack" || (r.cands[0].size === "match" && r.cands[0].score >= 0.7))) sel.add(r.asin); }); drawBody(); drawBar(); return; }
      if (e.target.closest("#amClear")) { sel.clear(); drawBody(); drawBar(); return; }
      if (e.target.closest("#amRf")) { $("amBody").innerHTML = '<div class="am-empty">Checking…</div>'; loadEan(true).then(function () { build(); draw(); badge(); }); return; }
    });
    o.addEventListener("change", function (e) {
      if (e.target.matches("[data-cb]")) { e.target.checked ? sel.add(e.target.dataset.cb) : sel.delete(e.target.dataset.cb); e.target.closest("tr").classList.toggle("sel", e.target.checked); drawBar(); }
      if (e.target.id === "amAll") { list().forEach(function (r) { e.target.checked ? sel.add(r.asin) : sel.delete(r.asin); }); drawBody(); drawBar(); }
      if (e.target.matches("[data-qty]")) { var r = rowOf(e.target.dataset.qty); if (r) r.qty = Math.max(1, Math.min(999, parseInt(e.target.value) || 1)); }
    });
    o.addEventListener("input", function (e) { if (e.target.id === "amQ") { q = e.target.value; drawBody(); } });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && o.style.display === "flex" && !(document.getElementById("spapiMatchModal") && document.getElementById("spapiMatchModal").style.display === "flex")) o.style.display = "none"; });
    return o;
  }
  function rowOf(a) { return rows.find(function (r) { return r.asin === a; }); }
  function list() {
    var s = q.trim().toLowerCase();
    var l = view === "done" ? Object.keys(done).map(function (a) { return { asin: a, done: done[a] }; }) : rows.filter(function (r) { return r.type === view; });
    return s ? l.filter(function (r) { return ((r.name || "") + " " + r.asin + " " + (r.sku || "") + " " + (r.done || "")).toLowerCase().indexOf(s) >= 0; }) : l;
  }
  function draw() {
    var nm = acct(); try { nm = (SPAPI_ACCOUNTS.find(function (a) { return a.label === acct(); }) || {}).name || nm; } catch (e) {}
    $("amAcc").textContent = SRC ? SRC.label + " · auto map" : nm + " · auto map";
    var cnt = function (v) { return v === "done" ? Object.keys(done).length : rows.filter(function (r) { return r.type === v; }).length; };
    $("amKpi").innerHTML = VIEWS.map(function (v) { return '<button type="button" class="am-kc' + (view === v[0] ? " on" : "") + '" data-v="' + v[0] + '" style="--c:' + v[2] + '"><span>' + v[1] + "</span><b>" + cnt(v[0]) + "</b><i>" + v[3] + "</i></button>"; }).join("");
    drawBar(); drawBody();
  }
  function drawBar() {
    var n = sel.size, canAcc = view !== "none" && view !== "done";
    $("amBar").innerHTML = '<input class="am-q" id="amQ" placeholder="Search product, ASIN, SKU" value="' + esc(q) + '">' +
      (canAcc ? '<button type="button" class="am-btn sm" id="amTickStrong" title="Tick rows whose best choice has the same size and a 70%+ name score">Tick best matches</button>' +
        (n ? '<button type="button" class="am-btn sm" id="amClear">Clear</button><button type="button" class="am-btn pri" id="amAccSel">✓ Accept ' + n + " ticked</button>" : "") : "") +
      '<button type="button" class="am-btn sm" id="amRf" style="margin-left:auto">↻ Check again</button>';
  }
  function optHtml(r, c, i) {
    var sc = c.how !== "name" ? '<span class="am-sc x">Exact</span>' : '<span class="am-sc ' + (c.score >= 0.7 ? "h" : "m") + '">' + Math.round(c.score * 100) + "%</span>";
    return '<button type="button" class="am-o' + (r.pick === i ? " on" : "") + '" data-a="' + r.asin + '" data-o="' + i + '"><span class="rd"></span><span style="flex:1;min-width:0"><span class="nm"><span class="am-src ' + c.kind + '">' + esc(c.kind === "l" ? "LOTS" : c.vendor) + "</span>" + esc(c.name) + '</span><span class="mt" style="display:block">' +
      [c.cost != null ? "Cost ₹" + c.cost.toFixed(2) : "No cost", c.mrp ? "MRP ₹" + c.mrp : "", c.how !== "name" ? esc(c.how) : (c.size === "match" ? "same size" : c.size === "unknown" ? "size not in name" : "")].filter(Boolean).join(" · ") + "</span></span>" + sc + "</button>";
  }
  function drawBody() {
    var l = list(), b = $("amBody");
    if (view === "done") { b.innerHTML = l.length ? '<table class="am-t"><thead><tr><th>ASIN</th><th>Mapped to</th></tr></thead><tbody>' + l.map(function (r) { return "<tr><td class=\"mono\">" + r.asin + '</td><td class="am-done">✓ ' + esc(r.done) + "</td></tr>"; }).join("") + "</tbody></table>" : '<div class="am-empty"><b>Nothing mapped yet in this visit</b>Exact matches are mapped automatically when the page has loaded.</div>'; return; }
    if (!l.length) { b.innerHTML = '<div class="am-empty"><b>' + (view === "pack" ? "No pack listing with an exact barcode" : view === "none" ? "Every listing has a match or a mapping" : "Nothing here") + "</b>" + (rows.length ? "" : "All listings of this account are mapped ✓") + "</div>"; return; }
    var canAcc = view !== "none";
    b.innerHTML = '<table class="am-t"><thead><tr>' + (canAcc ? '<th style="width:34px"><input type="checkbox" class="am-cb" id="amAll" title="Tick all shown"></th>' : "") + "<th>Amazon listing</th><th>" + (view === "none" ? "Closest found (below 50%)" : "Map to") + "</th><th>Qty per listing</th><th></th></tr></thead><tbody>" +
      l.slice(0, 300).map(function (r) {
        var opts = r.cands.length ? r.cands.map(function (c, i) { return optHtml(r, c, i); }).join("") : '<span class="am-tag oo">No LOTS / vendor product with a similar name</span>';
        return '<tr class="' + (sel.has(r.asin) ? "sel" : "") + '">' + (canAcc ? '<td><input type="checkbox" class="am-cb" data-cb="' + r.asin + '"' + (sel.has(r.asin) ? " checked" : "") + "></td>" : "") +
          '<td><div class="am-p">' + (r.img ? '<img src="' + esc(r.img) + '" loading="lazy" alt="">' : '<span class="ph"></span>') + "<div><b>" + esc(r.name) + "</b><small>" + r.asin + " · " + esc(r.sku || "") + "</small>" +
          (r.pack > 1 ? '<span class="am-tag pk">Pack of ' + r.pack + "</span>" : "") + '<span class="am-tag ' + (r.stock > 0 ? "st" : "oo") + '">' + (SRC ? (SRC.noStock ? "Not ours yet" : "OMS stock " + r.stock) : r.stock > 0 ? r.stock + " on Amazon" : "0 on Amazon") + "</span>" + (r.sold ? '<span class="am-tag st">' + r.sold + " sold 30d</span>" : "") + (r.price ? '<span class="am-tag oo">₹' + r.price + "</span>" : "") + "</div></div></td>" +
          '<td><div class="am-c">' + opts + "</div></td>" +
          '<td>' + (r.cands.length ? '<label class="am-qty"><span>Qty</span><input type="number" min="1" max="999" value="' + r.qty + '" data-qty="' + r.asin + '"></label>' : "") + "</td>" +
          '<td><div class="am-act">' + (r.cands.length && canAcc ? '<button type="button" class="am-btn sm nv" data-acc="' + r.asin + '">✓ Accept</button>' : "") +
          '<button type="button" class="am-btn sm" data-map="' + r.asin + '">Map by hand</button>' +
          (view !== "none" ? '<button type="button" class="am-btn sm" data-skip="' + r.asin + '">' + (view === "skipped" ? "Show again" : "Not this") + "</button>" : "") + "</div></td></tr>";
      }).join("") + "</tbody></table>" + (l.length > 300 ? '<div class="am-empty">' + (l.length - 300) + " more - search to narrow</div>" : "");
  }
  function accept(asins, el) {
    if (busy) return; var items = asins.map(rowOf).filter(function (r) { return r && r.cands[r.pick]; }).map(function (r) { return { r: r, c: r.cands[r.pick], qty: r.qty }; });
    if (!items.length) return toast("Tick rows that have a match", true);
    busy = true; el && el.classList.add("busy");
    save(items).then(function () { items.forEach(function (x) { sel.delete(x.r.asin); }); build(); draw(); badge(); },
      function (e) { toast("⚠ Not saved: " + (e && e.message || e), true); }).then(function () { busy = false; el && el.classList.remove("busy"); });
  }
  function openMap(asin) {
    var o = $("amOv"); o.style.display = "none";
    try { openSpapiMatchModal(asin); } catch (e) { o.style.display = "flex"; return toast("Mapping window not ready - reload the page", true); }
    var mm = document.getElementById("spapiMatchModal"); if (mm) mm.style.zIndex = 1700;
    var t = setInterval(function () { if (mm && mm.style.display === "none") { clearInterval(t); var m = mapOf(); if (m[asin]) done[asin] = m[asin].name || "mapped"; build(); badge(); o.style.display = "flex"; draw(); } }, 400);
  }
  function refresh() { if ($("amOv") && $("amOv").style.display === "flex") { build(); draw(); } }
  function open(src) {
    SRC = src && src.items ? src : null;
    var o = overlay(); o.style.display = "flex"; sel.clear();
    $("amBody").innerHTML = '<div class="am-empty">Checking ' + (SRC ? SRC.items.length : (G("spapiInventoryRaw") || []).length) + " listings…</div>"; $("amKpi").innerHTML = ""; $("amBar").innerHTML = "";
    if (!ready()) { $("amBody").innerHTML = '<div class="am-empty"><b>Still loading the LOTS price list…</b>Try again in a few seconds.</div>'; return; }
    loadEan().then(function () {
      build();
      var ex = rows.filter(function (r) { return r.type === "exact"; }).map(function (r) { return { r: r, c: r.cands[0], qty: 1 }; });
      var go = ex.length ? save(ex, true).then(function (n) { toast("✓ Auto-mapped " + n + " exact match" + (n > 1 ? "es" : "")); build(); }) : Promise.resolve();
      go.then(function () { if (!rows.some(function (r) { return r.type === view; })) view = ["pack", "strong", "possible", "none"].find(function (v) { return rows.some(function (r) { return r.type === v; }); }) || "done"; draw(); badge(); });
    });
  }

  var lastA = null;
  (function loop() {
    try {
      btn();
      if (lastA !== acct()) { lastA = acct(); rows = []; badge(); }
      if (ready() && G("pbVend") && !autoRanFor[acct()]) autoExact();
    } catch (e) {}
    setTimeout(loop, 1500);
  })();
})();
