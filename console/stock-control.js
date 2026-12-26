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
  try { var q = new URLSearchParams(location.search).get("stockctl"); if (q === "1") localStorage.setItem("aikm_stockctl", "1"); if (q === "0") localStorage.removeItem("aikm_stockctl"); } catch (e) {}
  var PREVIEW = false; try { PREVIEW = localStorage.getItem("aikm_stockctl") === "1"; } catch (e) {}
  var D = null, dAt = 0, busy = null, F = "all";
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
    "html.sc-on #spapiInventoryTable_cards tr.sc-hide{display:none!important}";
  document.head.appendChild(css);

  function load(force) {
    if (D && !force && Date.now() - dAt < 3e5) return Promise.resolve(D); if (busy) return busy;
    if (typeof fbDb === "undefined" || !fbDb) return Promise.resolve(null);
    busy = REF().get().then(function (d) { D = (d.exists && d.data()) || {}; D.s = D.s || {}; D.x = D.x || {}; dAt = Date.now(); busy = null; return D; }, function () { busy = null; return D; });
    return busy;
  }
  function on() { return PREVIEW || !!(D && D.ctlLive); }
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
  function stateOf(asin) {
    if (D.x[asin]) return "s"; if (D.s[asin]) return "l";
    var m = mapOf()[asin]; if (!m) return "n";
    if (m.vendorName && String(m.vendorName).toUpperCase() !== "LOTS") return "v";
    return "a";
  }
  function lotsMapped(asin) { var m = mapOf()[asin]; return !!m && !(m.vendorName && String(m.vendorName).toUpperCase() !== "LOTS"); }
  function lotsQty(asin) {
    var m = mapOf()[asin], code = m && (m.code || (m.parts && m.parts[0] && m.parts[0].code)); if (!code) return null;
    try { var p = lotsPriceByCode[code]; var q = p && parseFloat(p.qty != null ? p.qty : p.stock); return isNaN(q) ? null : q; } catch (e) { return null; }
  }
  function why(st, asin) {
    if (st === "s") return '<span class="sc-why s">Stop selling · 0 on all accounts' + (D.stopLive ? "" : " (switches on after owner OK)") + "</span>";
    if (st === "l") return '<span class="sc-why l">Always 50 · all accounts</span>';
    if (st === "n") return '<span class="sc-why n">Not linked · link to LOTS first</span>';
    if (st === "v") return '<span class="sc-why n">Vendor item · choose Live or Stop</span>';
    var q = lotsQty(asin), sasta = acct() === "sastastore";
    return '<span class="sc-why a">' + (q != null ? "LOTS-GN " + q + (q >= 10 ? " → live" : sasta ? " · LOTS-62 also counts" : " → 0") : (sasta ? "LOTS-GN + LOTS-62 decide" : "LOTS stock decides")) + "</span>";
  }
  function ctl(asin, st) {
    var first = lotsMapped(asin) ? '<button class="a' + (st === "a" ? " on" : "") + '" data-sc="a" title="Auto - LOTS stock decides">Auto</button>'
      : (st === "v" ? '<button class="m" data-scmap="1" title="Linked to a vendor - click to link it to LOTS instead">LOTS</button>'
      : '<button class="m" data-scmap="1" title="Not linked - click to link this product to LOTS">+ Link</button>');
    var seg = '<span class="sc-seg">' + first +
      '<button class="l' + (st === "l" ? " on" : "") + '" data-sc="l" title="Always live - another vendor supplies it, kept at 50 on every account">Live</button>' +
      '<button class="s' + (st === "s" ? " on" : "") + '" data-sc="s" title="Stop selling - 0 on every account">Stop</button></span>';
    return '<span class="sc-w" data-sca="' + esc(asin) + '" data-k="' + esc(asin + "|" + st + "|" + (D.stopLive ? 1 : 0)) + '"><span class="sc-k">Stock mode</span>' + seg + why(st, asin) + "</span>";
  }
  function colIdx(tbl, key) { var ths = tbl.querySelectorAll("thead th"); for (var i = 0; i < ths.length; i++) if (ths[i].getAttribute("data-cm-k") === key) return i; return -1; }
  function counts() {
    var a = acct(), M = mapOf(), c = { all: 0, a: 0, l: 0, s: 0, n: 0, v: 0 }, seen = {};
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
      (D.ctlLive ? "" : '<span class="pv">PREVIEW · not live for staff</span>') +
      '<span class="h">Auto = LOTS stock decides · Live = always 50 in stock · Stop = 0, not selling · + Link = connect to LOTS first. One choice works on ALL accounts and every SKU.</span>';
    if (b.dataset.h !== h) { b.innerHTML = h; b.dataset.h = h; }
  }
  function paint(force) {
    if (!D) { load().then(function (x) { if (x) paint(true); }); return; }
    document.documentElement.classList.toggle("sc-on", on());
    var box = document.getElementById("spapiInventoryTable_cards"), tbl = box && box.querySelector("table");
    var old = document.getElementById("scBar");
    if (!on() || !tbl || !box.offsetParent) { if (old && !on()) old.remove(); return; }
    bar(box);
    var ci = colIdx(tbl, "qty"); if (ci < 0) ci = 2;
    tbl.querySelectorAll("tr[data-sku]").forEach(function (tr) {
      var td = tr.children[ci]; if (!td) return; if (/FBA/i.test(td.textContent) && !td.querySelector(".sc-w")) return;
      var asin = asinOf(tr); if (!asin) return;
      var st = stateOf(asin), w = td.querySelector(".sc-w"), k = asin + "|" + st + "|" + (D.stopLive ? 1 : 0);
      if (!w || w.dataset.k !== k || force) { if (w) w.remove(); td.insertAdjacentHTML("beforeend", ctl(asin, st)); }
      var hide = F !== "all" && F !== st; if (tr.classList.contains("sc-hide") !== hide) tr.classList.toggle("sc-hide", hide);
    });
  }
  function save(asin, to) {
    var by = ""; try { by = (firebase.auth().currentUser || {}).email || ""; } catch (e) {}
    var del = firebase.firestore.FieldValue.delete(), rec = { at: Date.now(), by: by }, s = {}, x = {};
    s[asin] = to === "l" ? rec : del; x[asin] = to === "s" ? rec : del;
    return REF().set({ s: s, x: x, at: Date.now() }, { merge: true }).then(function () {
      if (to === "l") D.s[asin] = rec; else delete D.s[asin];
      if (to === "s") D.x[asin] = rec; else delete D.x[asin];
      try { var V = window.aikmVendorStock && window.aikmVendorStock(); if (V) { if (to === "l") V[asin] = rec; else delete V[asin]; } } catch (e) {}
      paint(true);
      toast(to === "l" ? "✓ " + asin + " · Always live - 50 in stock on every account" : to === "s" ? "✓ " + asin + " · Stop selling saved" + (D.stopLive ? " - 0 on every account at the next sync" : " (starts once the owner switches it on)") : "✓ " + asin + " · Auto - LOTS stock decides again");
    }, function (e) { toast("Not saved: " + (e.message || e), true); });
  }
  document.addEventListener("click", function (e) {
    var f = e.target.closest && e.target.closest("[data-scf]");
    if (f) { F = f.getAttribute("data-scf"); var b = document.getElementById("scBar"); if (b) b.dataset.h = ""; paint(false); return; }
    var m = e.target.closest && e.target.closest("[data-scmap]");
    if (m) { e.preventDefault(); e.stopPropagation(); var a0 = m.closest("[data-sca]").getAttribute("data-sca"); try { openSpapiMatchModal(a0); } catch (x) { toast("Mapping window not ready - reload the page", true); } return; }
    var b2 = e.target.closest && e.target.closest("[data-sc]"); if (!b2) return;
    e.preventDefault(); e.stopPropagation();
    var w = b2.closest("[data-sca]"), asin = w.getAttribute("data-sca"), to = b2.getAttribute("data-sc"), cur = stateOf(asin);
    if (to === cur || (to === "a" && cur === "a")) return;
    var msg = to === "l" ? "Another vendor supplies it.\n• Kept at 50 on ALL accounts, every SKU\n• Change it back any time" :
      to === "s" ? "Do not sell this product.\n• 0 on ALL accounts, every SKU\n• Choose Auto or Always live to sell again" : "LOTS stock decides again.\n• Below 10 in LOTS = 0 on Amazon";
    var go = function (ok) { if (ok) save(asin, to); };
    if (typeof askPremiumConfirm === "function") askPremiumConfirm({ kicker: to === "l" ? "Always live" : to === "s" ? "Stop selling" : "Auto", title: esc(asin), message: msg, confirmLabel: "Yes, change" }).then(go);
    else go(confirm(asin + "\n\n" + msg));
  }, true);
  setInterval(function () { paint(false); }, 1500);
  window.aikmStockCtl = { reload: function () { return load(true).then(function () { paint(true); }); }, counts: function () { return D ? counts() : null; } };
})();
