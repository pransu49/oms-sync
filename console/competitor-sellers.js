/* Competitor sellers (owner 19 Dec 2026, "show which seller is selling the same products from our inventory - helps us identify our competitor sellers").
   Third switch on the Competitor Pricing tab (MERGED TABS block in amazon-name-search.js adds the button, it calls window.aikmCompSellers()).
   Data = the page's own last offers check (spapiPricingRaw, open account) - 0 Firebase reads. Our own 5 accounts are left out
   (isMineOfferKpi / MY_SELLER_IDS). Seller names: Amazon's offers API gives only the seller ID, so the name comes from the page's
   saved names (spapiSellerNames, "Name" button = editSpapiSellerName) and the Amazon storefront link shows the real name. */
(function () {
  if (window.__aikmCompSellers) return; window.__aikmCompSellers = 1;
  var NV = "#0F1E35", GD = "#C9A24B";
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (x) { return String(x == null ? "" : x).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var rs = function (v) { return v == null ? "—" : "₹" + Math.round(v).toLocaleString("en-IN"); };
  var L = function (o) { return (+o.price || 0) + (+o.shipping || 0); };
  var flt = "all", q = "", open = {}, sk = "er", sd = -1;   /* owner 19 Dec 2026 "arrange data highest on top for all": every column sorts, highest first */

  function ours(o) {
    if (!o) return false;
    if (o.isMine) return true;
    try { if (typeof isMineOfferKpi === "function" && isMineOfferKpi(o)) return true; } catch (e) {}
    try { if (typeof MY_SELLER_IDS !== "undefined" && MY_SELLER_IDS.has(o.sellerId)) return true; } catch (e) {}
    return false;
  }
  /* SALES ESTIMATE (owner 26 Dec 2026, "show sale amount of my competitor sellers daily"): robot comp-sales.js -> SP-API
     spapiSnapshots/<acct>_compSales {days: JSON {day:{seller:[units, revenue, products]}}, det: JSON {seller:[[asin,u,rev,share%,how,price]]}, fit, at}.
     1 read per account per 10 min, only while this window is open. Amazon gives no real seller sales: this is an ESTIMATE. */
  var CS = {};
  function curAcct() { return typeof spapiCurrentAccount !== "undefined" ? spapiCurrentAccount : "praso"; }
  function loadCS(force) {
    var a = curAcct(), c = CS[a]; if (c && !force && Date.now() - c.t < 6e5) return;
    var db = typeof fbDbSpapi !== "undefined" ? fbDbSpapi : null; if (!db) return;
    CS[a] = c || { t: Date.now(), days: {}, det: {}, none: false, loading: true }; CS[a].t = Date.now();
    db.collection("spapiSnapshots").doc(a + "_compSales").get().then(function (d) {
      var x = d.exists ? d.data() : null, J = function (v) { try { return JSON.parse(v || "{}"); } catch (e) { return {}; } };
      CS[a] = { t: Date.now(), days: x ? J(x.days) : {}, det: x ? J(x.det) : {}, at: x ? x.at : 0, fit: x ? x.fit : null, none: !x };
      if ($("csModal") && $("csModal").classList.contains("on")) draw();
    }).catch(function () { if (CS[a]) CS[a].loading = false; });
  }
  function estOf() {
    var c = CS[curAcct()] || {}, ks = Object.keys(c.days || {}).sort(), today = ks[ks.length - 1], prev = ks.slice(0, -1).slice(-7);
    return { c: c, today: today, prev: prev,
      get: function (id) { var t = today ? (c.days[today] || {})[id] : null, sum = 0, n = 0;
        prev.forEach(function (k) { var v = (c.days[k] || {})[id]; sum += v ? v[1] : 0; n++; });
        return { u: t ? t[0] : 0, r: t ? t[1] : 0, avg: n ? sum / n : null, n: n }; },
      det: function (id) { var m = {}; ((c.det || {})[id] || []).forEach(function (r) { m[r[0]] = r; }); return m; } };
  }
  function nameOf(id) { try { return (typeof getSpapiSellerName === "function" && getSpapiSellerName(id)) || ""; } catch (e) { return ""; } }
  function acctName() { try { var b = document.querySelector("#spapiAccountSwitcherWrap button.on"); return b ? b.textContent.trim() : ""; } catch (e) { return ""; } }

  function build() {
    var P = (typeof spapiPricingRaw !== "undefined" ? spapiPricingRaw : []) || [];
    var inv = (typeof spapiInventoryRaw !== "undefined" ? spapiInventoryRaw : []) || [], nm = {}, myP = {};
    inv.forEach(function (i) { if (!i || !i.asin) return; if (!nm[i.asin] && i.name) nm[i.asin] = i.name; if ((i.quantity || 0) > 0 && i.price > 0 && !myP[i.asin]) myP[i.asin] = +i.price; });
    var S = {}, nAsin = 0;
    P.forEach(function (p) {
      if (!p || !p.asin) return;
      var offs = p.offers || [], mine = offs.find(ours), ourWin = offs.some(function (o) { return ours(o) && o.isBuyBoxWinner; }), win = ourWin ? offs.find(function (o) { return ours(o) && o.isBuyBoxWinner; }) : offs.find(function (o) { return o.isBuyBoxWinner; });
      var myL = mine ? L(mine) : null, others = offs.filter(function (o) { return o.sellerId && !ours(o); });
      if (!others.length) return; nAsin++;
      others.forEach(function (o) {
        var s = S[o.sellerId] || (S[o.sellerId] = { id: o.sellerId, list: [], bb: 0, cheaper: 0, gap: 0, gapN: 0, fast: 0, fb: null });
        var tl = L(o), ship = mine ? (+mine.shipping || 0) : null, isW = !!o.isBuyBoxWinner && !ourWin, shW = !!o.isBuyBoxWinner && ourWin;   // shared Buy Box (owner 20 Dec 2026) = not theirs alone
        s.list.push({ asin: p.asin, name: nm[p.asin] || p.name || p.title || "", their: tl, ours: myL, ship: ship, bb: isW, sh: shW, ourBB: ourWin, fba: !!o.fba, prime: !!o.prime, h: o.shipH || null });
        if (isW) s.bb++;
        if (myL != null && tl < myL - 0.5) s.cheaper++;
        if (myL != null) { s.gap += tl - myL; s.gapN++; }
        if (o.fba || o.prime) s.fast++;
        if (o.fb != null) s.fb = o.fb;
      });
    });
    var E = estOf();
    var rows = Object.values(S).map(function (s) { var e = E.get(s.id); s.eu = e.u; s.er = e.r; s.e7 = e.avg; s.e7n = e.n; s.n = s.list.length; s.avg = s.gapN ? s.gap / s.gapN : null; s.fastP = Math.round(s.fast / s.n * 100); s.name = nameOf(s.id); return s; });
    return { rows: rows, nAsin: nAsin, nP: P.length, E: E };
  }
  window.aikmCompSellersCount = function () { try { return build().rows.length; } catch (e) { return 0; } };

  var css = document.createElement("style"); css.id = "aikmCsCss";
  css.textContent =
    "#csModal{position:fixed;inset:0;z-index:1600;background:rgba(10,23,48,.55);display:none;align-items:flex-start;justify-content:center;padding:1.5vh 1vw;backdrop-filter:blur(2px)}" +
    "#csModal.on{display:flex}" +
    "#csBox{width:98vw;height:97vh;background:#FBF8F2;border-radius:16px;box-shadow:0 30px 80px rgba(10,23,48,.4);display:flex;flex-direction:column;overflow:hidden;font:13px Inter,sans-serif;color:" + NV + "}" +
    "#csBox .cs-h{background:linear-gradient(180deg,#0A1730,#112544);color:#fff;padding:18px 24px;display:flex;align-items:center;gap:16px}" +
    "#csBox .cs-h h3{margin:0;font:600 18px Lexend,Inter,sans-serif;letter-spacing:-.01em}" +
    "#csBox .cs-h .sub{font-size:12px;color:rgba(255,255,255,.62);margin-top:3px}" +
    "#csBox .cs-x{all:unset;cursor:pointer;margin-left:auto;width:34px;height:34px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.08);font-size:18px}" +
    "#csBox .cs-k{display:grid;grid-template-columns:repeat(5,1fr);gap:0;margin:16px 24px 0;background:#fff;border:1px solid #E7E1D3;border-radius:12px}" +
    "#csBox .cs-k div{padding:12px 16px;border-right:1px solid #EFE9DB}#csBox .cs-k div:last-child{border:0}" +
    "#csBox .cs-k b{display:block;font:700 24px Lexend,Inter,sans-serif;letter-spacing:-.01em}#csBox .cs-k span{font-size:12px;color:#6B7280}#csBox .cs-k div{padding:14px 20px}" +
    "#csBox .cs-t{display:flex;gap:8px;align-items:center;padding:14px 24px;flex-wrap:wrap}" +
    "#csBox .cs-t input{height:36px;border:1.33px solid #E7E1D3;border-radius:9px;padding:0 12px;width:280px;font:13px Inter,sans-serif;background:#fff}" +
    "#csBox .cs-c{all:unset;cursor:pointer;height:36px;padding:0 14px;border-radius:9px;border:1.33px solid #E7E1D3;background:#fff;font:600 12.5px Inter,sans-serif;display:inline-flex;align-items:center;gap:7px}" +
    "#csBox .cs-c.on{background:" + NV + ";border-color:" + NV + ";color:#fff}#csBox .cs-c i{font-style:normal;background:#F4EEDF;color:" + NV + ";border-radius:10px;padding:1px 7px;font-size:11px}" +
    "#csBox .cs-c.on i{background:" + GD + "}#csBox .cs-dl{margin-left:auto}" +
    "#csBox .cs-s{overflow:auto;padding:0 24px 22px}" +
    /* owner 19 Dec 2026 "more clear and premium, properly aligned": fixed columns, centred numbers, product list = own sub-table */
    "#csBox table.cs-m{width:100%;table-layout:fixed;border-collapse:separate;border-spacing:0;background:#fff;border:1px solid #E7E1D3;border-radius:12px;overflow:hidden}" +
    "#csBox .cs-m th{position:sticky;top:0;z-index:2;background:#F7F3EA;font:600 10.5px Inter,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#6B7280;padding:12px 14px;border-bottom:1px solid #E7E1D3;text-align:center;white-space:nowrap}" +
    "#csBox .cs-m th:first-child{text-align:left}" +
    "#csBox .cs-m>tbody>tr>td{padding:14px;border-bottom:1px solid #F1ECE0;vertical-align:middle;text-align:center}" +
    "#csBox .cs-m>tbody>tr>td:first-child{text-align:left}" +
    "#csBox th.srt{cursor:pointer;user-select:none}#csBox th.srt:hover{color:" + NV + "}#csBox th.srt.on{color:" + NV + ";background:#F1E8D2}" +
    "#csBox tr.sr{cursor:pointer;transition:background .12s}#csBox tr.sr:hover>td{background:#FFFCF5}" +
    "#csBox tr.sr.op>td{background:#FFF9EC;border-bottom-color:transparent}#csBox tr.sr.op>td:first-child{box-shadow:inset 3px 0 0 " + GD + "}" +
    "#csBox .sl{display:flex;gap:12px;align-items:flex-start}#csBox .cv{flex:0 0 22px;height:22px;border-radius:6px;background:#F4EEDF;color:#7A5B17;display:flex;align-items:center;justify-content:center;font-size:11px;margin-top:1px;transition:transform .15s}" +
    "#csBox tr.op .cv{transform:rotate(90deg);background:" + NV + ";color:#fff}" +
    "#csBox .nm{font:600 14px Inter,sans-serif;color:" + NV + ";line-height:1.3}#csBox .id{font:11px ui-monospace,monospace;color:#8B909B;margin-top:2px}" +
    "#csBox .acts{display:flex;gap:14px;margin-top:6px}#csBox .lk{color:#1D4ED8;text-decoration:none;font-size:12px}#csBox .lk:hover{text-decoration:underline}#csBox .ed{all:unset;cursor:pointer;font-size:12px;color:#8B6B22}" +
    "#csBox .big{font:700 16px Lexend,Inter,sans-serif;color:" + NV + "}" +
    "#csBox .pl{display:inline-block;min-width:34px;padding:3px 10px;border-radius:999px;font:600 12px Inter,sans-serif;text-align:center;box-sizing:border-box}" +
    "#csBox .red{background:#FEE4E2;color:#B42318}#csBox .grn{background:#DCFCE7;color:#166534}#csBox .gry{background:#F1F0EC;color:#8B909B}#csBox .gld{background:#F4EEDF;color:#7A5B17}" +
    "#csBox tr.sub>td{background:#FFF9EC;padding:0 14px 16px 48px;border-bottom:1px solid #E7E1D3;text-align:left}" +
    "#csBox .ilw{background:#fff;border:1px solid #EADFC6;border-radius:10px;overflow:hidden}" +
    "#csBox table.il{width:100%;table-layout:fixed;border-collapse:collapse}" +
    "#csBox .il th{background:#FBF6EA;font:600 10px Inter,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#8B909B;padding:9px 12px;text-align:center;border-bottom:1px solid #EFE6D0}" +
    "#csBox .il th:first-child,#csBox .il td:first-child{text-align:left}" +
    "#csBox .il td{padding:9px 12px;font-size:12.5px;border-bottom:1px solid #F4EEE0;text-align:center;vertical-align:middle}#csBox .il tr:last-child td{border-bottom:0}" +
    "#csBox .il tr:nth-child(even) td{background:#FDFBF6}" +
    "#csBox .pn{font-weight:500;color:" + NV + ";white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#csBox .il .lk{font:11px ui-monospace,monospace}" +
    "#csBox .pr{font:600 13px Inter,sans-serif;color:" + NV + "}#csBox .sm{display:block;font-size:10.5px;color:#8B909B;margin-top:1px}" +
    "#csBox .more{padding:9px 12px;font-size:12px;color:#8B909B;text-align:center;background:#FBF6EA}" +
    "#csBox .empty{padding:40px;text-align:center;color:#8B909B}" +
    "#csBox .cs-s{flex:1}#csBox td.cs-act{text-align:left!important;vertical-align:top!important}#csBox .cs-act .pe-box{margin-top:4px}" +
    "#csBox .cs-beat{all:unset;cursor:pointer;display:inline-block;height:26px;line-height:26px;padding:0 10px;border-radius:7px;background:#C9A24B;color:#0F1E35;font:700 11.5px Inter,sans-serif}#csBox .cs-beat:hover{filter:brightness(1.07)}" +
    "#csBox .il td{padding:10px 12px}" +
    "#csBox .es{font:700 15px Lexend,Inter,sans-serif;color:#0F1E35}#csBox .es small{display:block;font:500 11px Inter,sans-serif;color:#8B909B;margin-top:2px}" +
    "#csBox .tr-up{color:#166534;font-weight:700}#csBox .tr-dn{color:#B42318;font-weight:700}" +
    "#csBox .cs-note{margin:12px 24px 0;padding:10px 14px;border-radius:10px;background:#F4EEDF;color:#5B4613;font-size:12.5px;line-height:1.45}#csBox .cs-k b.gd{color:#8B6B22}" +
    "#csBox .il td{padding:10px 12px}#csBox .pn{white-space:normal;line-height:1.35}";

  /* WORK ON IT HERE (owner 26 Dec 2026, "make this window for working and wider"): every product row gets the same price box as the
     Competitor Pricing tab (live profit, Set = queued for Amazon) + a "Beat them" button = their price incl. shipping - Rs 1 - our shipping. */
  function actCell(x) {
    if (x.ours == null) return '<td><span class="pl gry">Not selling on this account</span></td>';
    var box = typeof window.aikmPriceBox === "function" ? window.aikmPriceBox(x.asin) : "";
    var beat = x.ship != null ? Math.floor(x.their - 1 - x.ship) : null;
    var b = beat > 0 && x.their < x.ours - 0.5 ? '<button type="button" class="cs-beat" data-beat="' + esc(x.asin) + '" data-v="' + beat + '" title="Their price incl. shipping − ₹1 − your shipping">Beat them · ₹' + beat + "</button>" : "";
    return '<td class="cs-act">' + b + box + "</td>";
  }
  function estCells(s) {
    var t = s.er ? '<span class="es">' + rs(s.er) + "<small>~" + (s.eu < 10 ? s.eu.toFixed(1) : Math.round(s.eu)) + " units</small></span>" : '<span class="pl gry">—</span>';
    var a = s.e7 == null || !s.e7n ? '<span class="pl gry" title="Needs a few days of data">—</span>' : '<span class="es">' + rs(s.e7) + "</span>";
    if (s.e7 > 0 && s.er) { var p = Math.round((s.er - s.e7) / s.e7 * 100); if (Math.abs(p) >= 10) a += ' <span class="' + (p > 0 ? "tr-up" : "tr-dn") + '">' + (p > 0 ? "▲" : "▼") + Math.abs(p) + "%</span>"; }
    return "<td>" + t + "</td><td>" + a + "</td>";
  }
  function detCell(r) {
    if (!r) return '<td><span class="pl gry">—</span></td>';
    return '<td title="Buy Box ' + r[3] + '% of today\'s checks · ' + (r[4] === "S" ? "demand from our own sales" : "demand from Amazon's Best Seller Rank") + '"><span class="pr">' + rs(r[2]) + '</span><span class="sm">~' + r[1] + " units · BB " + r[3] + "%</span></td>";
  }
  function shell() {
    if ($("csModal")) return;
    document.head.appendChild(css);
    var m = document.createElement("div"); m.id = "csModal";
    m.innerHTML = '<div id="csBox"><div class="cs-h"><div><h3>Competitor sellers</h3><div class="sub" id="csSub"></div></div><button type="button" class="cs-x" id="csX">×</button></div>' +
      '<div class="cs-k" id="csK"></div><div class="cs-note" id="csNote"></div><div class="cs-t" id="csT"></div><div class="cs-s" id="csS"></div></div>';
    document.body.appendChild(m);
    m.addEventListener("click", function (e) {
      if (e.target === m || e.target.closest("#csX")) { m.classList.remove("on"); return; }
      var c = e.target.closest("[data-f]"); if (c) { flt = c.dataset.f; draw(); return; }
      var hh = e.target.closest("th[data-sk]"); if (hh) { if (sk === hh.dataset.sk) sd = -sd; else { sk = hh.dataset.sk; sd = -1; } draw(); return; }
      if (e.target.closest("#csDl")) { dl(); return; }
      var bt = e.target.closest("[data-beat]"); if (bt) { e.stopPropagation(); if (window.aikmPriceType) window.aikmPriceType(bt.dataset.beat, bt.dataset.v); return; }
      var ed = e.target.closest("[data-ed]"); if (ed) { e.stopPropagation(); if (typeof editSpapiSellerName === "function") Promise.resolve(editSpapiSellerName(ed.dataset.ed)).then(function () { setTimeout(draw, 300); }); return; }
      if (e.target.closest("a")) return;
      var r = e.target.closest("tr.sr"); if (r) { open[r.dataset.id] = !open[r.dataset.id]; draw(); }
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && m.classList.contains("on") && !e.target.closest("[data-pe-in]")) m.classList.remove("on"); });
    m.addEventListener("input", function (e) { if (e.target.id === "csQ") { q = e.target.value.trim().toLowerCase(); var p = e.target.selectionStart; draw(); var n = $("csQ"); n.focus(); try { n.setSelectionRange(p, p); } catch (x) {} } });
  }
  function filtered(D) {
    var list = D.rows;
    if (flt === "bb") list = list.filter(function (s) { return s.bb > 0; });
    if (flt === "cheap") list = list.filter(function (s) { return s.cheaper > 0; });
    if (flt === "fast") list = list.filter(function (s) { return s.fast > 0; });
    if (q) list = list.filter(function (s) { return (s.id + " " + s.name + " " + s.list.map(function (x) { return x.asin + " " + x.name; }).join(" ")).toLowerCase().indexOf(q) >= 0; });
     var val = function (s) { return sk === "er" ? (s.er || 0) : sk === "e7" ? (s.e7 || 0) : sk === "gap" ? (s.avg == null ? -1e9 : -s.avg) : sk === "fast" ? s.fastP : sk === "fb" ? (s.fb == null ? -1 : s.fb) : sk === "name" ? 0 : s[sk] || 0; };
    return list.slice().sort(function (a, b) {
      if (sk === "name") return sd * String(b.name || b.id).localeCompare(String(a.name || a.id));
      return sd * (val(a) - val(b)) || b.n - a.n || b.bb - a.bb; });
  }
  function draw() {
    var D = build(), list = filtered(D), R = D.rows;
    $("csSub").textContent = (acctName() ? acctName() + " · " : "") + R.length + " other sellers on " + D.nAsin + " of our " + D.nP + " products · from the last offers check (our own accounts left out)";
    var bbAll = R.reduce(function (a, s) { return a + s.bb; }, 0);
    $("csK").innerHTML = '<div><b>' + R.length + '</b><span>Competitor sellers</span></div><div><b>' + bbAll + '</b><span>Buy Boxes they hold on our products</span></div>' +
      '<div><b>' + R.filter(function (s) { return s.cheaper > 0; }).length + '</b><span>Sellers cheaper than us somewhere</span></div><div><b>' + R.filter(function (s) { return s.fast > 0; }).length + '</b><span>Sellers with FBA / Prime offers</span></div>' +
      '<div><b class="gd">' + (D.E.today ? rs(R.reduce(function (a, s) { return a + (s.er || 0); }, 0)) : "—") + '</b><span>Their est. sales today (on our products)</span></div>';
    var c0 = D.E.c, f = c0.fit || {};
    $("csNote").innerHTML = c0.none ? "<b>Sales estimate starts soon.</b> The robot collects Buy Box data every 2 hours — first numbers appear after the next full sync, good numbers after 1–2 days."
      : (c0.loading || !c0.days) ? "Loading sales estimate…"
      : "<b>Est. sales = estimate, not Amazon's real figure</b> (Amazon never shows other sellers' sales). Worked out from who held the Buy Box today × how much each product sells" +
        " (our own sales on " + (f.direct || 0) + " products + Amazon's Best Seller Rank on " + (f.ranks || 0) + "). Only products we also sell. Use it to compare sellers, not as exact money." +
        (c0.at ? " Updated " + new Date(c0.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) + "." : "");
    var ch = function (k, t, n) { return '<button type="button" class="cs-c' + (flt === k ? " on" : "") + '" data-f="' + k + '">' + t + " <i>" + n + "</i></button>"; };
    if (!$("csQ")) $("csT").innerHTML = '<input id="csQ" placeholder="Search seller name / ID, product or ASIN">' + '<span id="csCh"></span><button type="button" class="cs-c cs-dl" id="csDl">⬇ Excel (CSV)</button>';
    $("csCh").innerHTML = ch("all", "All", R.length) + ch("bb", "Hold Buy Box", R.filter(function (s) { return s.bb; }).length) +
      ch("cheap", "Cheaper than us", R.filter(function (s) { return s.cheaper; }).length) + ch("fast", "FBA / Prime", R.filter(function (s) { return s.fast; }).length);
    if (!D.nP) { $("csS").innerHTML = '<div class="empty">Competitor prices are still loading for this account — open this again in a few seconds.</div>'; return; }
    var body = list.slice(0, 300).map(function (s) {
      var gap = s.avg == null ? '<span class="pl gry">—</span>' : s.avg < -0.5 ? '<span class="pl red">₹' + Math.round(-s.avg) + " cheaper</span>" : s.avg > 0.5 ? '<span class="pl grn">₹' + Math.round(s.avg) + " costlier</span>" : '<span class="pl gry">Same</span>';
      var op = !!open[s.id];
      var h = '<tr class="sr' + (op ? " op" : "") + '" data-id="' + esc(s.id) + '"><td><div class="sl"><span class="cv">▸</span><div style="min-width:0">' +
        '<div class="nm">' + esc(s.name || "Name not saved") + '</div><div class="id">' + esc(s.id) + "</div>" +
        '<div class="acts"><a class="lk" target="_blank" rel="noopener" href="https://www.amazon.in/sp?seller=' + encodeURIComponent(s.id) + '">Open storefront ↗</a><button type="button" class="ed" data-ed="' + esc(s.id) + '">✎ ' + (s.name ? "Rename" : "Save name") + "</button></div></div></div></td>" +
        '<td><span class="big">' + s.n + "</span></td>" +
        "<td>" + (s.bb ? '<span class="pl red">' + s.bb + "</span>" : '<span class="pl gry">0</span>') + "</td>" +
        "<td>" + (s.cheaper ? '<span class="pl red">' + s.cheaper + "</span>" : '<span class="pl gry">0</span>') + "</td>" +
        "<td>" + gap + "</td>" +
        "<td>" + (s.fast ? '<span class="pl gld">' + s.fastP + "%</span>" : '<span class="pl gry">0%</span>') + "</td>" +
        "<td>" + (s.fb != null ? '<span class="pl ' + (s.fb >= 90 ? "grn" : s.fb >= 70 ? "gld" : "red") + '">' + s.fb + "%</span>" : '<span class="pl gry">—</span>') + "</td>" + estCells(s) + "</tr>";
      if (op) {
        var L2 = s.list.slice().sort(function (a, b) { var ga = a.ours == null ? -1e9 : a.ours - a.their, gb = b.ours == null ? -1e9 : b.ours - b.their; return (b.bb - a.bb) || (gb - ga); });
        var DT = D.E.det(s.id);
        h += '<tr class="sub"><td colspan="9"><div class="ilw"><table class="il"><colgroup><col><col style="width:130px"><col style="width:120px"><col style="width:130px"><col style="width:130px"><col style="width:130px"><col style="width:300px"></colgroup>' +
          "<thead><tr><th>Product</th><th>Their price</th><th>Our price</th><th>Difference</th><th>Buy Box</th><th>Est. sales today</th><th>Set your price</th></tr></thead><tbody>" +
          L2.slice(0, 200).map(function (x) {
            var d = x.ours == null ? '<span class="pl gry">—</span>' : x.their < x.ours - 0.5 ? '<span class="pl red">₹' + Math.round(x.ours - x.their) + " below us</span>" : x.their > x.ours + 0.5 ? '<span class="pl grn">₹' + Math.round(x.their - x.ours) + " above us</span>" : '<span class="pl gry">Same</span>';
            var tag = [x.fba ? "FBA" : x.prime ? "Prime" : "", x.h ? "ships in " + Math.max(1, Math.round(x.h / 24)) + "d" : ""].filter(Boolean).join(" · ");
            return '<tr><td><div class="pn" title="' + esc(x.name || "") + '">' + esc(x.name || x.asin) + '</div><a class="lk" target="_blank" rel="noopener" href="https://www.amazon.in/dp/' + esc(x.asin) + '">' + esc(x.asin) + "</a></td>" +
              '<td><span class="pr">' + rs(x.their) + "</span>" + (tag ? '<span class="sm">' + tag + "</span>" : "") + "</td>" +
              "<td>" + (x.ours == null ? '<span class="pl gry">Not selling</span>' : '<span class="pr">' + rs(x.ours) + "</span>") + "</td>" +
              "<td>" + d + "</td>" +
              "<td>" + (x.bb ? '<span class="pl red">They have it</span>' : x.sh ? '<span class="pl gld" title="Amazon shares the Buy Box between you and this seller">Shared with us</span>' : x.ourBB ? '<span class="pl grn">We have it</span>' : '<span class="pl gry">Other</span>') + "</td>" + detCell(DT[x.asin]) + actCell(x) + "</tr>";
          }).join("") + "</tbody></table>" + (L2.length > 200 ? '<div class="more">Showing 200 of ' + L2.length + " — download Excel for all</div>" : "") + "</div></td></tr>";
      }
      return h;
    }).join("");
    var th = function (k, t) { return '<th class="srt' + (sk === k ? " on" : "") + '" data-sk="' + k + '" title="Click to sort">' + t + (sk === k ? (sd < 0 ? " ▼" : " ▲") : "") + "</th>"; };
    $("csS").innerHTML = '<table class="cs-m"><colgroup><col><col style="width:150px"><col style="width:150px"><col style="width:150px"><col style="width:180px"><col style="width:120px"><col style="width:110px"><col style="width:150px"><col style="width:140px"></colgroup>' +
      "<thead><tr>" + th("name", "Seller") + th("n", "Our products") + th("bb", "Buy Boxes held") + th("cheaper", "Cheaper than us") +
      th("gap", "Avg vs us (incl. ship)") + th("fast", "FBA / Prime") + th("fb", "Rating") + th("er", "Est. sales today") + th("e7", "7-day avg / day") + "</tr></thead><tbody>" +
      (body || '<tr><td colspan="9" class="empty">No seller in this filter.</td></tr>') + "</tbody></table>" +
      (list.length > 300 ? '<div class="empty" style="padding:12px">Showing top 300 of ' + list.length + " — use search.</div>" : "");
  }
  function dl() {
    var D = build(), q2 = function (v) { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var out = [["Seller ID", "Seller name", "Storefront", "ASIN", "Product", "Their price incl. ship", "Our price incl. ship", "Difference (them - us)", "They hold Buy Box", "FBA", "Prime", "Rating %", "Est. units today", "Est. sales today (Rs)", "Seller est. sales today (Rs)", "Seller 7-day avg (Rs)"]];
    var E2 = D.E;
    filtered(D).forEach(function (s) { s.list.forEach(function (x) { out.push([s.id, s.name, "https://www.amazon.in/sp?seller=" + s.id, x.asin, x.name, Math.round(x.their), x.ours == null ? "" : Math.round(x.ours),
      x.ours == null ? "" : Math.round(x.their - x.ours), x.bb ? "Yes" : "", x.fba ? "Yes" : "", x.prime ? "Yes" : "", s.fb == null ? "" : s.fb, (E2.det(s.id)[x.asin] || [])[1] || "", (E2.det(s.id)[x.asin] || [])[2] || "", Math.round(s.er || 0), s.e7 == null ? "" : Math.round(s.e7)]); }); });
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + out.map(function (r) { return r.map(q2).join(","); }).join("\n")], { type: "text/csv" }));
    a.download = "Competitor sellers " + (acctName() || "") + ".csv"; document.body.appendChild(a); a.click(); a.remove();
  }
  window.aikmCompSellers = function () { shell(); q = ""; var i = $("csQ"); if (i) i.value = ""; $("csModal").classList.add("on"); loadCS(); draw(); if (window.aikmPriceLoad) window.aikmPriceLoad().then(draw).catch(function () {}); };
})();
