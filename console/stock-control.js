/* ===== SIMPLE STOCK CONTROL (owner 26 Dec 2026, "inventory is very hard to understand for employees - make it simple").
   ONE choice per product (ASIN), all 5 accounts, every SKU:
     Auto          = LOTS decides (Sasta Store: higher of LOTS-GN and LOTS-62; others LOTS-GN) - needs a LOTS mapping
     Always live   = "Vendor has stock" (main aikm_admin/vendorStock s.<ASIN>) - robot keeps 50 on every account (already live)
     Stop selling  = vendorStock x.<ASIN> - robot sets 0 on every account, ONLY once vendorStock.stopLive = true (owner switches it on)
     Not linked    = no saved mapping: staff Map it, or choose Always live / Stop selling
   PREVIEW: the control shows only after opening /pages/amazon?stockctl=1 (remembered in this browser, ?stockctl=0 = off) or once
   vendorStock.ctlLive = true. Until then staff keep the old "+ Vendor has stock" pill. Filter chips with counts above the Inventory table.
   Loaded by the block "aikmStockCtlJs" at the end of console/amazon-name-search.js. Firebase: 1 main read per open (5 min cache, shared doc
   with vendor-stock.js), 1 write per change. ===== */
(function () {
  if (window.__aikmStockCtl) return; window.__aikmStockCtl = true;
  try { var q = new URLSearchParams(location.search).get("stockctl"); if (q === "1") localStorage.removeItem("aikm_stockctl"); if (q === "0") localStorage.setItem("aikm_stockctl", "off"); } catch (e) {}
  var OFF = false; try { OFF = localStorage.getItem("aikm_stockctl") === "off"; } catch (e) {}
  var D = null, dAt = 0, busy = null, F = "all", VW = "list", SHOW = 100;
  try { VW = localStorage.getItem("aikm_sc_view") || "grp"; } catch (e) {}
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var toast = function (m, b) { try { spToast(m, b); } catch (e) { alert(m); } };
  var REF = function () { return fbDb.collection("aikm_admin").doc("vendorStock"); };
  var css = document.createElement("style"); css.id = "aikmStockCtlCss";
  css.textContent =
    "html.sc-on #spapiInventoryTable_cards .vs-w{display:none!important}" +
    ".sc-w{display:block;margin-top:10px;padding-top:9px;border-top:1px dashed #E4DCC8}" +
    ".sc-k{display:block;margin-bottom:5px;font:700 9.5px Inter,sans-serif;letter-spacing:.08em;color:#94A3B8;text-transform:uppercase}" +
    ".sc-seg{display:grid;grid-template-columns:repeat(3,1fr);gap:3px;padding:3px;background:#F4F1EA;border-radius:9px}" +
    ".sc-seg button{all:unset;box-sizing:border-box;cursor:pointer;text-align:center;height:26px;line-height:26px;border-radius:7px;font:700 11px Inter,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:background .12s,color .12s}" +
    ".sc-seg .a{color:#3B6D11}.sc-seg .a:hover{background:#E3F0D4}.sc-seg .a.on{background:#3B8C1C;color:#fff;box-shadow:0 1px 2px rgba(0,0,0,.15)}" +
    ".sc-seg .l{color:#185FA5}.sc-seg .l:hover{background:#DCEAF8}.sc-seg .l.on{background:#1F6FC0;color:#fff;box-shadow:0 1px 2px rgba(0,0,0,.15)}" +
    ".sc-seg .s{color:#A32D2D}.sc-seg .s:hover{background:#F8DEDE}.sc-seg .s.on{background:#C0392B;color:#fff;box-shadow:0 1px 2px rgba(0,0,0,.15)}" +
    ".sc-seg .m.vd{border:1px solid #C9A24A;background:#FBF1DA;color:#8A6A1F;font-weight:700}" +
    ".sc-seg .m{color:#0F1E35;background:#fff;border:1px dashed #9CA3AF}.sc-seg .m:hover{background:#0F1E35;color:#E8C877;border-color:#0F1E35}" +
    ".sc-why{display:block;margin-top:5px;font:500 10.5px Inter,sans-serif;line-height:1.35}.sc-why.a{color:#3B6D11}.sc-why.l{color:#185FA5}.sc-why.s{color:#A32D2D}.sc-why.n{color:#8B909B}" +
    "html.sc-on #spapiInventoryTable_cards .sp-tbl th:nth-child(1){width:20%!important}html.sc-on #spapiInventoryTable_cards .sp-tbl th:nth-child(2){width:9%!important}" +
    "html.sc-on #spapiInventoryTable_cards .sp-tbl th:nth-child(3){width:13%!important}html.sc-on #spapiInventoryTable_cards .sp-tbl th:nth-child(4){width:6%!important}" +
    "html.sc-on #spapiInventoryTable_cards .sp-tbl th:nth-child(5){width:11%!important}html.sc-on #spapiInventoryTable_cards .sp-tbl th:nth-child(6){width:8%!important}" +
    "html.sc-on #spapiInventoryTable_cards .sp-tbl th:nth-child(7){width:11%!important}html.sc-on #spapiInventoryTable_cards .sp-tbl th:nth-child(8){width:8%!important}" +
    "html.sc-on #spapiInventoryTable_cards .sp-tbl th:nth-child(9){width:14%!important}" +
    "#scBar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px;padding:10px 12px;background:#FFFCF3;border:1px solid #EFE4C8;border-radius:12px}" +
    "#scBar .c{all:unset;cursor:pointer;display:inline-flex;gap:6px;align-items:center;padding:6px 12px;border-radius:999px;border:1px solid #E5DDC9;background:#fff;font:500 12.5px Inter,sans-serif;color:#4B5563}" +
    "#scBar .c::before{content:'';width:8px;height:8px;border-radius:50%;background:var(--d,#0F1E35)}" +
    "#scBar .c.fa{--d:#3B8C1C}#scBar .c.fl{--d:#1F6FC0}#scBar .c.fs{--d:#C0392B}#scBar .c.fn{--d:#9CA3AF}#scBar .c.fv{--d:#C9A227}" +
    "#scBar .c.fa.on{background:#3B8C1C;border-color:#3B8C1C;color:#fff}#scBar .c.fl.on{background:#1F6FC0;border-color:#1F6FC0;color:#fff}#scBar .c.fs.on{background:#C0392B;border-color:#C0392B;color:#fff}#scBar .c.fn.on{background:#6B7280;border-color:#6B7280;color:#fff}#scBar .c.fv.on{background:#C9A227;border-color:#C9A227;color:#fff}#scBar .c.on::before{background:#fff}" +
    "#scBar .c b{color:#0F1E35;font-weight:700}#scBar .c.on{background:#0F1E35;color:#E8C877;border-color:#0F1E35}#scBar .c.on b{color:#fff}" +
    "#scBar .h{flex-basis:100%;font:500 11.5px Inter,sans-serif;color:#6B7280}#scBar .pv{margin-left:auto;font:700 10.5px Inter,sans-serif;letter-spacing:.04em;color:#8A6A1F;background:#FBF1DA;padding:3px 8px;border-radius:6px}" +
    "html.sc-on #spapiInventoryTable_cards tr.sc-hide{display:none!important}" +
    "html.sc-on #invTab{display:none!important}" +
    "html.sc-on #spapiInventoryTable_cards .sq-wrap{display:none!important}" +
    ".sc-tag{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:10px;padding-top:9px;border-top:1px dashed #E4DCC8;font:600 11px Inter,sans-serif}" +
    ".sc-tag .p{padding:3px 9px;border-radius:999px}.sc-tag .p.a{background:#EEF6E4;color:#3B6D11}.sc-tag .p.l{background:#E8F1FB;color:#185FA5}.sc-tag .p.s{background:#FCEDED;color:#A32D2D}.sc-tag .p.n,.sc-tag .p.v{background:#F2F4F7;color:#667085}" +
    ".sc-tag button{all:unset;cursor:pointer;color:#8A6D12;text-decoration:underline;font-weight:600}" +
    "#scBar .own{all:unset;cursor:pointer;margin-left:6px;padding:5px 11px;border-radius:999px;border:1px dashed #C9BFA6;font:600 11.5px Inter,sans-serif;color:#6B5A2E}#scBar .own:hover{background:#0F1E35;color:#E8C877;border-color:#0F1E35}" +
    "html.sc-on.sc-grp #spapiInventoryTable_cards{height:0!important;min-height:0!important;overflow:hidden!important;visibility:hidden!important;margin:0!important;padding:0!important;border:0!important}" +
    "#scBar .vw{display:inline-flex;margin-left:8px;padding:3px;background:#F1EDE3;border-radius:999px}#scBar .vw button{all:unset;cursor:pointer;padding:5px 12px;border-radius:999px;font:600 12px Inter,sans-serif;color:#6B7280}#scBar .vw button.on{background:#0F1E35;color:#E8C877}" +
    "#scGrp{background:#fff;border:1px solid #ECE6D8;border-radius:12px;overflow:hidden;margin-bottom:16px}" +
    "#scGrp .sg-h,#scGrp .sg-r{display:grid;grid-template-columns:minmax(0,1fr) 250px;gap:20px;padding:14px 18px;border-top:1px solid #F0EBE0}" +
    "#scGrp .sg-h{border-top:0;background:#FAF8F3;font:600 10.5px Inter,sans-serif;letter-spacing:.08em;color:#64748B;text-transform:uppercase;padding:11px 18px}" +
    "#scGrp .sg-r:hover{background:#FCFAF5}#scGrp .sg-p{display:flex;gap:12px;min-width:0}" +
    "#scGrp .sg-i{flex:0 0 46px;width:46px;height:46px;border:1px solid #ECE7DC;border-radius:10px;background:#fff;display:flex;align-items:center;justify-content:center;overflow:hidden}#scGrp .sg-i img{max-width:100%;max-height:100%;object-fit:contain}" +
    "#scGrp .sg-n{font:600 13.5px Inter,sans-serif;color:#0F1B33;line-height:1.35}#scGrp .sg-m{font:500 11.5px Inter,sans-serif;color:#64748B;margin-top:3px}" +
    "#scGrp .sg-m b{color:#0F1B33;font-weight:600}#scGrp .sg-tag{display:inline-block;padding:1px 8px;border-radius:999px;font:600 10.5px Inter,sans-serif;margin-right:6px}" +
    "#scGrp .sg-as{margin-top:8px;display:grid;gap:4px}#scGrp .sg-a{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;font:500 11.5px Inter,sans-serif;color:#475569}" +
    "#scGrp .sg-a code{font:500 11.5px ui-monospace,Menlo,monospace;color:#0F1B33;min-width:92px}#scGrp .sg-pk{padding:0 7px;border-radius:6px;background:#F3EAD3;color:#7A5A12;font-weight:600;font-size:10.5px}" +
    "#scGrp .sg-al{font:600 11.5px ui-monospace,Menlo,monospace;color:#1D4ED8;text-decoration:none;border-bottom:1px dashed #93C5FD;cursor:pointer}#scGrp .sg-al:hover{color:#0F1B33;border-bottom-color:#C9A24A}#scGrp .sg-cp{border:0;background:none;color:#94A3B8;cursor:pointer;font-size:12px;padding:0 4px 0 0;margin-left:-6px}#scGrp .sg-cp:hover{color:#C9A24A}" +
    "#scGrp .sg-ac{padding:0 7px;border-radius:6px;background:#F1F5F9;color:#334155}#scGrp .sg-ac.z{background:#FDECEC;color:#B42318}" +
    "#scGrp .sg-c .sc-w{margin-top:0;padding-top:0;border-top:0}#scGrp .sg-c .sc-k{display:none}#scGrp .sg-more{display:block;margin:12px auto;padding:8px 18px;border-radius:8px;border:1px solid #DCD6C8;background:#fff;font:600 12px Inter,sans-serif;cursor:pointer}" +
    "#scGrp .sg-empty{padding:40px;text-align:center;color:#8B909B;font:500 13px Inter,sans-serif}";
  document.head.appendChild(css);

  function load(force) {
    if (D && !force && Date.now() - dAt < 3e5) return Promise.resolve(D); if (busy) return busy;
    if (typeof fbDb === "undefined" || !fbDb) return Promise.resolve(null);
    busy = REF().get().then(function (d) { D = (d.exists && d.data()) || {}; D.s = D.s || {}; D.x = D.x || {}; dAt = Date.now(); busy = null; setTimeout(fillGroups, 4000); return D; }, function () { busy = null; return D; });
    return busy;
  }
  function on() { return !OFF; }   /* LIVE for everyone since 27 Dec 2026 (owner "yes, clean it up"); ?stockctl=0 = old screen in this browser */
  function acct() { try { return spapiCurrentAccount || ""; } catch (e) { return ""; } }
  function mapOf() { try { return STORE.asinLotsMap || {}; } catch (e) { return {}; } }
  function invList() { var raw = null; try { raw = spapiInventoryRaw; } catch (e) {} if (!raw) return []; return Array.isArray(raw) ? raw : Object.values(raw); }
  var bySku = {}, src = null;
  function asinOf(tr) {
    var b = tr.querySelector("[data-asin]"); if (b && /^[A-Z0-9]{10}$/.test(b.getAttribute("data-asin"))) return b.getAttribute("data-asin");
    var a = tr.querySelector('a[href*="/dp/"]'), m = a && /\/dp\/([A-Z0-9]{10})/i.exec(a.href); if (m) return m[1].toUpperCase();
    var raw = invList(); if (raw !== src) { src = raw; bySku = {}; raw.forEach(function (x) { if (x && x.sku) bySku[x.sku] = x.asin; }); }
    return bySku[tr.getAttribute("data-sku")] || "";
  }
  /* ---- PRODUCT GROUPS (owner 27 Dec 2026, "same product has several ASINs - team must not set each ASIN"): every ASIN whose saved
     mapping points to the same LOTS code (single or pack) or the same vendor item = ONE product. A choice on any of them is written
     to all of them. Combos and unlinked ASINs stay on their own. ---- */
  var KX = null, kxN = -1, kxAt = 0;
  function keyRec(asin, m) {
    if (!m) return null; var vn = String(m.vendorName || "LOTS").toUpperCase();
    if (vn !== "LOTS") { var v = m.vendor || {}; return "V:" + vn + "|" + (v.key || v.item || asin); }
    var p = m.parts || []; if (p.length > 1) return "C:" + asin;
    var c = (p[0] && p[0].code) || m.code; return c ? "L:" + c : null;
  }
  /* owner 27 Dec 2026 "mapped some products but count is not reducing": the product list was cached on an old stamp that
     only changed when kidx() ran - now any new / changed saved mapping (count + newest savedAt) rebuilds groups and counts. */
  var MS = { o: null, n: -1, s: "" };
  function mapSig() { var M = mapOf(), ks = Object.keys(M); if (MS.o === M && MS.n === ks.length && !MS.dirty) return MS.s;
    var mx = ""; ks.forEach(function (k) { var t = String((M[k] && M[k].savedAt) || ""); if (t > mx) mx = t; });
    MS = { o: M, n: ks.length, s: ks.length + ":" + mx }; return MS.s; }
  setInterval(function () { MS.dirty = 1; }, 3000);
  function kidx() {
    var M = mapOf(), n = Object.keys(M).length;
    if (KX && n === kxN && Date.now() - kxAt < 6e4 && KX.sig === mapSig()) return KX;
    KX = { k: {}, g: {}, sig: mapSig() }; kxN = n; kxAt = Date.now();
    Object.keys(M).forEach(function (a) { var k = keyRec(a, M[a]); if (!k) return; KX.k[a] = k; (KX.g[k] = KX.g[k] || []).push(a); });
    return KX;
  }
  function keyOf(asin) { return kidx().k[asin] || null; }
  function groupAsins(asin) { var k = keyOf(asin), g = k && k[0] !== "C" ? kidx().g[k] : null; if (!g) return [asin]; return g.indexOf(asin) < 0 ? g.concat([asin]) : g.slice(); }
  function packOf(asin) { var m = mapOf()[asin], p = m && m.parts && m.parts[0]; if (!p) return 1; return (+p.qty || 1) / Math.max(1, parseInt(p.lotsPack) || 1); }
  /* owner 1 Jan 2027 "LOTS mapped products deleted from LOTS side, still showing": a LOTS code that is no longer in the LOTS catalogue
     (page's full LOTS list, 3,000+ products loaded) = removed from LOTS -> shown as "Removed from LOTS - link again" and counted as Not linked. */
  var LC = { n: -1, s: null };
  function lotsCodes() { var P = []; try { P = (typeof lotsVendor !== "undefined" && lotsVendor && lotsVendor.products) || []; if (!Array.isArray(P)) P = Object.values(P); } catch (e) {}
    if (P.length !== LC.n) { LC.n = P.length; LC.s = null; if (P.length >= 3000) { LC.s = {}; P.forEach(function (p) { if (p && p.code != null) LC.s[String(p.code)] = 1; }); } } return LC.s; }
  function goneCode(asin) { var S = lotsCodes(), m = mapOf()[asin]; if (!S || !m || (m.vendorName && String(m.vendorName).toUpperCase() !== "LOTS")) return "";
    var ps = m.parts && m.parts.length ? m.parts : [{ code: m.code }], i; for (i = 0; i < ps.length; i++) { var c = ps[i] && ps[i].code; if (c && !S[String(c)]) return String(c); } return ""; }
  window.aikmLotsGone = goneCode;
  function stateOf(asin) {
    var g = groupAsins(asin), i;
    for (i = 0; i < g.length; i++) if (D.x[g[i]]) return "s";
    for (i = 0; i < g.length; i++) if (D.s[g[i]]) return "l";
    var m = mapOf()[asin]; if (!m || goneCode(asin)) return "n";
    if (m.vendorName && String(m.vendorName).toUpperCase() !== "LOTS") return "v";
    return "a";
  }
  /* owner 29 Dec 2026 "option to mention quantity that we make it live": Live keeps the typed quantity (vendorStock s.<ASIN>.q, default 50) */
  function liveRec(asin) { var g = groupAsins(asin), i; for (i = 0; i < g.length; i++) if (D.s[g[i]]) return D.s[g[i]]; return null; }
  function liveSold(asin) {   /* units sold on ALL accounts since the quantity was set (robot writes vendorStock u.<acct>) */
    var r = liveRec(asin); if (!r || !r.q) return 0; var n = 0, U = D.u || {};
    Object.keys(U).forEach(function (ac) { Object.keys(U[ac] || {}).forEach(function (a) { var v = U[ac][a], m = D.s[a];
      if (m && Array.isArray(v) && +v[1] === +m.at && (m.g ? m.g === r.g : +m.at === +r.at)) n += (+v[0] || 0) * (+m.pk || 1); }); });
    return Math.round(n * 100) / 100; }
  function liveLeft(asin) { var r = liveRec(asin); if (!r) return 50; if (!r.q) return 50; return Math.max(0, (parseInt(r.q, 10) || 0) - liveSold(asin)); }
  function liveQ(asin) { var g = groupAsins(asin), i; for (i = 0; i < g.length; i++) { var v = D.s[g[i]]; if (v) return Math.max(1, parseInt(v.q, 10) || 50); } return 50; }
  function vendOf(asin) { var m = mapOf()[asin] || {}; return String(m.vendorName || "vendor").replace(/^M\/S\.?\s*/i, ""); }
  function lotsMapped(asin) { var m = mapOf()[asin]; return !!m && !(m.vendorName && String(m.vendorName).toUpperCase() !== "LOTS"); }
  function lotsQty(asin) {
    var m = mapOf()[asin], code = m && (m.code || (m.parts && m.parts[0] && m.parts[0].code)); if (!code) return null;
    try { var p = lotsPriceByCode[code]; var q = p && parseFloat(p.qty != null ? p.qty : p.stock); return isNaN(q) ? null : q; } catch (e) { return null; }
  }
  function why(st, asin) { var g = groupAsins(asin).length, tail = g > 1 ? " · all " + g + " ASINs" : ""; return why0(st, asin).replace("</span>", tail + "</span>"); }
  function why0(st, asin) {
    if (st === "s") return '<span class="sc-why s">Stop selling · 0 on all accounts' + (D.stopLive ? "" : " (switches on after owner OK)") + "</span>";
    if (st === "l") { var lr = liveRec(asin), sd = liveSold(asin), lf = liveLeft(asin);
      return '<span class="sc-why l"' + (lf <= 0 ? ' style="color:#B42318"' : "") + '>' + (lr && lr.q ? (lf <= 0 ? "Sold out · 0 on all accounts" : "<b>" + lf + "</b> left") + " of " + liveQ(asin) + (sd ? " · " + sd + " sold" : "") : "Always 50 in stock") + ' · shared by all accounts · <u data-scq="1" style="cursor:pointer">change qty</u></span>'; }
    if (st === "n") return '<span class="sc-why n">Not linked · link to LOTS first</span>';
    if (st === "v") return '<span class="sc-why n">Mapped to <b>' + esc(vendOf(asin)) + '</b> · choose Live (qty) or Stop</span>';
    var q = lotsQty(asin), sasta = acct() === "sastastore";
    return '<span class="sc-why a">' + (q != null ? "LOTS-GN " + q + (q >= 10 ? " → live" : sasta ? " · LOTS-62 also counts" : " → 0") : (sasta ? "LOTS-GN + LOTS-62 decide" : "LOTS stock decides")) + "</span>";
  }
  function ctl(asin, st) {
    var first = lotsMapped(asin) && !goneCode(asin) ? '<button class="a' + (st === "a" ? " on" : "") + '" data-sc="a" title="Auto - LOTS stock decides">Auto</button>'
      : (st === "v" ? '<button class="m vd" data-scmap="1" title="Mapped to ' + esc(vendOf(asin)) + ' - click to change the mapping">✓ Vendor</button>'
      : '<button class="m" data-scmap="1" title="Not linked - click to link this product to LOTS">+ Link</button>');
    var seg = '<span class="sc-seg">' + first +
      '<button class="l' + (st === "l" ? " on" : "") + '" data-sc="l" title="Live - type the stock you have; every sale on any account is deducted">' + (st === "l" ? "Live · " + liveLeft(asin) : "Live") + '</button>' +
      '<button class="s' + (st === "s" ? " on" : "") + '" data-sc="s" title="Stop selling - 0 on every account">Stop</button></span>';
    return '<span class="sc-w" data-sca="' + esc(asin) + '" data-k="' + esc(asin + "|" + st + "|" + (D.stopLive ? 1 : 0)) + '"><span class="sc-k">Stock mode</span>' + seg + why(st, asin) + "</span>";
  }
  function tagHtml(asin, st, k) {   /* Listings view = read-only: stock is changed ONLY in the Stock view */
    var L = { a: "Auto · LOTS decides", l: "Live · " + liveLeft(asin) + " left", s: "Stop · 0", n: "Not linked", v: "Vendor item" };
    return '<span class="sc-w sc-tag" data-k="' + esc(k) + '"><span class="p ' + st + '">' + L[st] + '</span><button data-scv="grp" title="Stock is changed only in the Stock view">Change in Stock view</button></span>';
  }
  function colIdx(tbl, key) { var ths = tbl.querySelectorAll("thead th"); for (var i = 0; i < ths.length; i++) if (ths[i].getAttribute("data-cm-k") === key) return i; return -1; }
  /* ---- ONE ROW PER PRODUCT view: listings of ALL 5 accounts (main listingIndex x5, cached 5 min) grouped by product ---- */
  var ACC = ["praso", "sastastore", "vishal", "munda", "aikm"], ACCN = { praso: "Praso", sastastore: "Sasta", vishal: "Vishal", munda: "Munda", aikm: "AIKM" };
  var LIX = null, lixAt = 0, lixBusy = null, G = null, gSig = "";
  function loadLix() {
    if (LIX && Date.now() - lixAt < 3e5) return Promise.resolve(LIX); if (lixBusy) return lixBusy;
    lixBusy = Promise.all(ACC.map(function (a) { return fbDb.collection("listingIndex").doc(a).get().then(function (d) { return [a, d.exists ? d.data() : null]; }, function () { return [a, null]; }); }))
      .then(function (r) { LIX = {}; r.forEach(function (x) { if (x[1]) LIX[x[0]] = x[1]; }); lixAt = Date.now(); lixBusy = null; G = null; return LIX; }, function () { lixBusy = null; return LIX; });
    return lixBusy;
  }
  function lotsName(code) { try { var p = lotsPriceByCode[code]; return p && p.name; } catch (e) { return ""; } }
  function groups() {
    lotsCodes(); var sig = lixAt + "|" + mapSig() + "|" + (D.__v || 0) + "|" + LC.n; if (G && G.sig === sig) return G.list;
    var by = {}, M = mapOf();
    Object.keys(LIX || {}).forEach(function (a) {
      var d = LIX[a], sk = d.skus || {}, nx = {}; try { nx = JSON.parse(d.nx || "{}"); } catch (e) {}
      Object.keys(sk).forEach(function (sku) {
        var r = sk[sku], asin = String(r.a || "").toUpperCase(); if (!asin) return; var n = nx[sku] || [];
        if (n[3] == 1) return;
        var k = keyOf(asin) || "N:" + asin, g = by[k] || (by[k] = { k: k, as: {}, ls: 0, od: "" });
        var od = String(n[1] || "").slice(0, 10), dm = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(od); if (dm) od = dm[3] + "-" + ("0" + dm[2]).slice(-2) + "-" + ("0" + dm[1]).slice(-2); if (od > g.od) g.od = od;
        var e = g.as[asin] || (g.as[asin] = { t: n[2] || "", img: r.i || "", acc: {} });
        if (!e.t && n[2]) e.t = n[2]; if (!e.img && r.i) e.img = r.i;
        e.acc[a] = (e.acc[a] || 0) + (+r.q || 0); g.ls++;
      });
    });
    var list = Object.keys(by).map(function (k) {
      var g = by[k], as = Object.keys(g.as), rep = as[0], m = M[rep] || {}, code = k[0] === "L" ? k.slice(2) : "";
      as.sort(function (x, y) { return packOf(x) - packOf(y); });
      g.rep = as[0]; g.list = as; g.code = code;
      g.name = (code && lotsName(code)) || (m.vendor && m.vendor.item) || m.name || g.as[as[0]].t || as[0];
      g.img = ""; as.some(function (x) { return (g.img = g.as[x].img); });
      g.st = stateOf(g.rep); g.q = (g.name + " " + code + " " + as.join(" ") + " " + as.map(function (x) { return g.as[x].t; }).join(" ")).toLowerCase();
      return g;
    });
    /* owner 27 Dec 2026: newest listing on top (date = newest listing of the product on any account; no date = last) */
    list.sort(function (x, y) { return (x.od ? 0 : 1) - (y.od ? 0 : 1) || (x.od < y.od ? 1 : x.od > y.od ? -1 : 0) || y.ls - x.ls || String(x.name).localeCompare(String(y.name)); });
    G = { sig: sig, list: list }; return list;
  }
  function gRow(g) {
    var st = g.st, tag = g.k[0] === "N" ? '<span class="sg-tag" style="background:#F2F4F7;color:#667085">Not linked</span>' :
      g.k[0] === "V" ? '<span class="sg-tag" style="background:#FBF1DA;color:#8A6A1F">Vendor</span>' : g.k[0] === "C" ? '<span class="sg-tag" style="background:#EEF2FF;color:#3730A3">Combo</span>' : "";
    var lq = g.code ? lotsQty(g.rep) : null, gc = goneCode(g.rep);
    if (gc) tag = '<span class="sg-tag" style="background:#FEE4E2;color:#B42318" title="LOTS no longer lists code ' + esc(gc) + '. The robot sets these listings to 0. Link it to another supplier, or set Live with your own stock.">Removed from LOTS · link again</span>';
    var meta = tag + (g.code ? "LOTS code <b>" + esc(g.code) + "</b>" + (lq != null ? " · LOTS-GN <b>" + lq + "</b>" : "") : g.k[0] === "N" ? "Link once - then every ASIN of it follows" : g.k[0] === "V" ? "Mapped to vendor <b>" + esc(vendOf(g.rep)) + "</b>" : "Several products in one listing") +
      ' · <b>' + g.list.length + "</b> ASIN" + (g.list.length > 1 ? "s" : "") + " · <b>" + g.ls + "</b> listing" + (g.ls > 1 ? "s" : "") + (g.od ? " · newest listed <b>" + fmtD(g.od) + "</b>" : "");
    var as = g.list.slice(0, 8).map(function (a) {
      var e = g.as[a], pk = packOf(a), acc = Object.keys(e.acc).map(function (x) { return '<span class="sg-ac' + (e.acc[x] > 0 ? "" : " z") + '">' + ACCN[x] + " " + e.acc[x] + "</span>"; }).join("");
      var rk = ""; try { rk = window.aikmRankHtml ? window.aikmRankHtml(window.aikmRankOf(a), true) : ""; } catch (x) {}
      return '<div class="sg-a"><a class="sg-al" href="https://www.amazon.in/dp/' + esc(a) + '" target="_blank" rel="noopener" title="Open on Amazon">' + esc(a) + '</a><button type="button" class="sg-cp" data-sgcp="' + esc(a) + '" title="Copy ASIN">⧉</button>' + (pk > 1 ? '<span class="sg-pk">Pack of ' + (Math.round(pk * 100) / 100) + "</span>" : "") + acc + rk + "</div>";
    }).join("") + (g.list.length > 8 ? '<div class="sg-a">+ ' + (g.list.length - 8) + " more ASINs</div>" : "");
    return '<div class="sg-r"><div class="sg-p"><div class="sg-i">' + (g.img ? '<img loading="lazy" src="' + esc(g.img) + '" alt="">' : "") + '</div><div style="min-width:0"><div class="sg-n">' + esc(g.name) +
      '</div><div class="sg-m">' + meta + '</div><div class="sg-as">' + as + '</div></div></div><div class="sg-c">' + ctl(g.rep, st) + "</div></div>";
  }
  function fmtD(d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ""); if (!m) return ""; return +m[3] + " " + ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+m[2] - 1] + " " + m[1].slice(2); }
  window.addEventListener("aikm-ranks", function () { if (D) { D.__v = (D.__v || 0) + 1; paint(false); } });
  function gq() { var i = document.getElementById("apTopQ"); return i ? String(i.value || "").trim().toLowerCase() : ""; }
  function renderGrp(box) {
    var w = document.getElementById("scGrp");
    if (!w) { w = document.createElement("div"); w.id = "scGrp"; var b = document.getElementById("scBar"); (b || box).parentNode.insertBefore(w, box); }
    if (!LIX) { if (!w.dataset.h) { w.innerHTML = '<div class="sg-empty">Loading products of all 5 accounts…</div>'; w.dataset.h = "load"; } loadLix().then(function () { paint(true); }); return; }
    var q = gq(), words = q ? q.split(/\s+/) : [], all = groups().filter(function (g) { return (F === "all" || F === g.st) && words.every(function (x) { return g.q.indexOf(x) >= 0; }); });
    var sig = G.sig + "|" + F + "|" + q + "|" + SHOW + "|" + (D.stopLive ? 1 : 0);
    if (w.dataset.h === sig) return; w.dataset.h = sig;
    w.innerHTML = '<div class="sg-h"><span>Product · its ASINs on all accounts (stock)</span><span>Stock mode · applies to all</span></div>' +
      (all.length ? all.slice(0, SHOW).map(gRow).join("") : '<div class="sg-empty">No products here</div>') +
      (all.length > SHOW ? '<button class="sg-more" data-scmore="1">Show 100 more (' + (all.length - SHOW) + " left)</button>" : "");
  }
  function counts() {
    var a = acct(), M = mapOf(), c = { all: 0, a: 0, l: 0, s: 0, n: 0, v: 0 }, seen = {};
    if (VW === "grp" && LIX) { groups().forEach(function (g) { c.all++; c[g.st]++; }); return c; }
    invList().forEach(function (x) {
      if (!x || !x.asin || (x.account && a && x.account !== a)) return; if ((x.fulfillmentChannel || "DEFAULT") !== "DEFAULT") return;
      if (seen[x.sku]) return; seen[x.sku] = 1; c.all++; c[stateOf(x.asin)]++;
    });
    return c;
  }
  function bar(box) {
    var b = document.getElementById("scBar");
    if (!b) { b = document.createElement("div"); b.id = "scBar"; box.parentNode.insertBefore(b, box); }
    var c = counts(), L = [["all", "All"], ["a", "Auto"], ["l", "Always live"], ["s", "Stopped"], ["n", "Not linked"], ["v", "Vendor mapped"]];
    var h = L.map(function (x) { return '<button class="c f' + x[0] + (F === x[0] ? " on" : "") + '" data-scf="' + x[0] + '">' + x[1] + " <b>" + c[x[0]] + "</b></button>"; }).join("") +
      '<span class="vw"><button data-scv="grp" class="' + (VW === "grp" ? "on" : "") + '">Stock · one row per product</button><button data-scv="list" class="' + (VW === "list" ? "on" : "") + '">Listings · price, MRP, GST (' + (ACCN[acct()] || "this account") + ')</button></span>' +
      '<button class="own" data-scown="1" title="For the owner: what stock the robot sends to Amazon and why (LOTS + own stock - pending orders)">Owner check · Central inventory</button>' +
      (D.stopLive ? "" : '<span class="pv" title="Stop is saved now and starts setting 0 once every product is linked to LOTS or set to Live / Stop">Stop starts when every product is linked</span>') +
      '<span class="h">Auto = LOTS stock decides · Live = the quantity you type stays in stock · Stop = 0, not selling · + Link = connect to LOTS first. One choice per product works on all its ASINs (singles + packs), ALL accounts, every SKU.</span>';
    if (b.dataset.h !== h) { b.innerHTML = h; b.dataset.h = h; }
  }
  function paint(force) {
    if (!D) { load().then(function (x) { if (x) paint(true); }); return; }
    document.documentElement.classList.toggle("sc-on", on());
    var box = document.getElementById("spapiInventoryTable_cards"), tbl = box && box.querySelector("table");
    var old = document.getElementById("scBar");
    if (!on() || !tbl || !box.offsetParent) { if (!on()) { if (old) old.remove(); var g0 = document.getElementById("scGrp"); if (g0) g0.remove(); document.documentElement.classList.remove("sc-grp"); } else if (!tbl || !box || !box.offsetParent) { var g1 = document.getElementById("scGrp"); if (g1 && box && !box.offsetParent) g1.style.display = "none"; } return; }
    var g2 = document.getElementById("scGrp"); if (g2) g2.style.display = "";
    document.documentElement.classList.toggle("sc-grp", VW === "grp");
    bar(box);
    var gw = document.getElementById("scGrp");
    if (VW === "grp") { renderGrp(box); return; } else if (gw) gw.remove();
    var ci = colIdx(tbl, "qty"); if (ci < 0) ci = 2;
    tbl.querySelectorAll("tr[data-sku]").forEach(function (tr) {
      var td = tr.children[ci]; if (!td) return; if (/FBA/i.test(td.textContent) && !td.querySelector(".sc-w")) return;
      var asin = asinOf(tr); if (!asin) return;
      var st = stateOf(asin), w = td.querySelector(".sc-w"), k = asin + "|" + st + "|" + (D.stopLive ? 1 : 0);
      if (!w || w.dataset.k !== k || force) { if (w) w.remove(); td.insertAdjacentHTML("beforeend", tagHtml(asin, st, k)); }
      var hide = F !== "all" && F !== st; if (tr.classList.contains("sc-hide") !== hide) tr.classList.toggle("sc-hide", hide);
    });
  }
  var filled = 0;
  function fillGroups() {   /* Live marks saved before 29 Dec 2026 have no product id / pack size - add them once (owner's shared-stock rule) */
    if (filled || !D || !Object.keys(mapOf()).length) return; filled = 1; var up = {}, n = 0;
    /* owner 31 Dec 2026 "deploy inventory deduction where we have entered quantity": old Live marks with NO quantity ("Always 50",
       only topped up, sales never taken off) become shared stock q 50, counted from NOW (never from the old mark date - that would zero
       them at once). Same time stamp for every ASIN of the product so they share one stock. */
    var now = Date.now(), seen = {};
    Object.keys(D.s).forEach(function (a) { var m = D.s[a]; if (!m || m.q || seen[a]) return; var g = groupAsins(a).filter(function (x) { return D.s[x] && !D.s[x].q; });
      if (g.indexOf(a) < 0) g.push(a); var gid = g.slice().sort()[0];
      g.forEach(function (x) { seen[x] = 1; up[x] = Object.assign({}, D.s[x], { q: 50, at: now, g: gid, pk: packOf(x), conv: "old-mark" }); n++; }); });
    Object.keys(D.s).forEach(function (a) { var m = D.s[a]; if (!m || !m.q || m.g || up[a]) return; var g = groupAsins(a).filter(function (x) { return D.s[x] && +D.s[x].at === +m.at; });
      if (g.indexOf(a) < 0) g.push(a); up[a] = Object.assign({}, m, { g: g.slice().sort()[0], pk: packOf(a) }); n++; });
    if (!n) return; REF().set({ s: up }, { merge: true }).then(function () { Object.keys(up).forEach(function (a) { D.s[a] = up[a]; }); D.__v = (D.__v || 0) + 1; }, function () {});
  }
  function save(asin, to, qq) {
    var by = ""; try { by = (firebase.auth().currentUser || {}).email || ""; } catch (e) {}
    qq = Math.max(1, parseInt(qq, 10) || 50);
    var del = firebase.firestore.FieldValue.delete(), rec = to === "l" ? { at: Date.now(), by: by, q: qq } : { at: Date.now(), by: by }, s = {}, x = {}, g = groupAsins(asin), gid = g.slice().sort()[0];
    /* owner 29 Dec 2026 "inventory should be deducted from this quantity": Live q = the product's shared stock; g = product id, pk = units per
       listing (Pack of N) so the robot counts a Pack of 2 sale as 2 and gives that listing floor(left / 2). */
    g.forEach(function (a) { s[a] = to === "l" ? Object.assign({}, rec, { g: gid, pk: packOf(a) }) : del; x[a] = to === "s" ? rec : del; });
    return REF().set({ s: s, x: x, at: Date.now() }, { merge: true }).then(function () {
      var V = null; try { V = window.aikmVendorStock && window.aikmVendorStock(); } catch (e) {}
      g.forEach(function (a) {
        if (to === "l") D.s[a] = s[a]; else delete D.s[a];
        if (to === "s") D.x[a] = rec; else delete D.x[a];
        if (V) { if (to === "l") V[a] = s[a]; else delete V[a]; }
      });
      D.__v = (D.__v || 0) + 1; paint(true);
      var n = g.length > 1 ? " · all " + g.length + " ASINs of this product" : "";
      toast(to === "l" ? "✓ Live - " + qq + " in stock on every account" + n : to === "s" ? "✓ Stop saved" + n + (D.stopLive ? " - 0 on every account at the next sync" : " (starts once the owner switches it on)") : "✓ Auto - LOTS stock decides again" + n);
    }, function (e) { toast("Not saved: " + (e.message || e), true); });
  }
  document.addEventListener("click", function (e) {
    var f = e.target.closest && e.target.closest("[data-scf]");
    if (f) { F = f.getAttribute("data-scf"); SHOW = 100; var b = document.getElementById("scBar"); if (b) b.dataset.h = ""; paint(false); return; }
    var vb = e.target.closest && e.target.closest("[data-scv]");
    if (vb) { var tg = vb.closest(".sc-tag"), tr0 = tg && tg.closest("tr[data-sku]"), qi = document.getElementById("apTopQ");
      if (tr0 && qi) { var a1 = asinOf(tr0); if (a1) { qi.value = a1; qi.dispatchEvent(new Event("input", { bubbles: true })); } }
      VW = vb.getAttribute("data-scv"); try { localStorage.setItem("aikm_sc_view", VW); } catch (x) {} SHOW = 100; var b1 = document.getElementById("scBar"); if (b1) b1.dataset.h = ""; paint(true); return; }
    var ow = e.target.closest && e.target.closest("[data-scown]");
    if (ow) { e.preventDefault(); e.stopPropagation(); var it = document.getElementById("invTab"); if (it) it.click(); else toast("Central inventory is still loading - try again in a few seconds", true); return; }
    var mb = e.target.closest && e.target.closest("[data-scmore]");
    if (mb) { SHOW += 100; paint(false); return; }
    var m = e.target.closest && e.target.closest("[data-scmap]");
    if (m) { e.preventDefault(); e.stopPropagation(); var a0 = m.closest("[data-sca]").getAttribute("data-sca"); try { openSpapiMatchModal(a0); } catch (x) { toast("Mapping window not ready - reload the page", true); } return; }
    var b2 = e.target.closest && e.target.closest("[data-sc]"); if (!b2) return;
    e.preventDefault(); e.stopPropagation();
    var w = b2.closest("[data-sca]"), asin = w.getAttribute("data-sca"), to = b2.getAttribute("data-sc"), cur = stateOf(asin), gn = groupAsins(asin).length;
    if (to === "l") { askQty(asin, gn); return; }
    if (to === cur || (to === "a" && cur === "a")) return;
    var msg = to === "l" ? "Another vendor supplies it.\n• Kept at the quantity you type on ALL accounts, every SKU\n• Change it back any time" :
      to === "s" ? "Do not sell this product.\n• 0 on ALL accounts, every SKU\n• Choose Auto or Always live to sell again" : "LOTS stock decides again.\n• Below 10 in LOTS = 0 on Amazon";
    if (gn > 1) msg += "\n\nApplies to all " + gn + " ASINs of this product (singles + packs).";
    var go = function (ok) { if (ok) save(asin, to); };
    if (typeof askPremiumConfirm === "function") askPremiumConfirm({ kicker: to === "l" ? "Always live" : to === "s" ? "Stop selling" : "Auto", title: esc(asin), message: msg, confirmLabel: "Yes, change" }).then(go);
    else go(confirm(asin + "\n\n" + msg));
  }, true);
  /* Live = type the quantity (1-999) kept in stock on every account; clicking Live again or "change qty" edits it */
  function askQty(asin, gn) {
    var cur = stateOf(asin) === "l" ? liveLeft(asin) : 50;
    var msg = "How many pieces do you have in stock NOW?\n• Shared by ALL accounts - every order on any account is deducted\n• Pack of 2 sale = 2 pieces\n• When it reaches 0 the robot sets 0 on every account\n• Typing a new number later = your new stock (count starts again)" + (gn > 1 ? "\n\nApplies to all " + gn + " ASINs of this product (singles + packs)." : "");
    var done = function (v) { if (v == null) return; var n = parseInt(String(v).replace(/[^0-9]/g, ""), 10); if (!(n >= 1 && n <= 999)) { toast("Type a quantity from 1 to 999", true); return; } save(asin, "l", n); };
    if (typeof askTextPrompt === "function") askTextPrompt({ kicker: "Always live · quantity", title: esc(asin), message: msg, defaultValue: String(cur), placeholder: "e.g. 20", confirmLabel: "Make live" }).then(done);
    else done(prompt(asin + "\n\n" + msg, String(cur)));
  }
  document.addEventListener("click", function (e) {
    var q = e.target.closest && e.target.closest("[data-scq]"); if (!q) return;
    var w = q.closest("[data-sca]") || (q.closest(".sg-r") || document).querySelector("[data-sca]"); if (!w) return;
    e.preventDefault(); e.stopPropagation(); var a = w.getAttribute("data-sca"); askQty(a, groupAsins(a).length);
  }, true);
  document.addEventListener("click", function (e) {
    var c = e.target.closest && e.target.closest("[data-sgcp]"); if (!c) return;
    e.preventDefault(); e.stopPropagation(); var a = c.getAttribute("data-sgcp");
    var ok = function () { toast("✓ Copied " + a); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(a).then(ok, function () { prompt("Copy ASIN", a); });
    else prompt("Copy ASIN", a);
  }, true);
  setInterval(function () { paint(false); }, 1500);
  window.aikmStockCtl = { reload: function () { return load(true).then(function () { paint(true); }); }, counts: function () { return D ? counts() : null; } };
})();
