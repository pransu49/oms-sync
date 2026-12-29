/* ===== LOW STOCK POP-UP (owner 29 Dec 2026, "set a pop up notification when inventory goes below 5").
   Robot (spapi-sync.js publishListingIndex -> lowStockRows) saves main aikm_admin/lowStock {a:{<acct>: JSON [[asin, qty, sku, since, u7, u30, title]]}, at}:
   self-ship ASINs with Amazon stock 1-4, or 0 when sold in the last 30 days; "Stop selling" products are left out. since = when it went below 5
   (0 = already low before the first run); it is set again when the last pieces are gone.
   Page: card bottom-right with products that went low since "Got it" was pressed on this computer (localStorage aikm_low_seen {asin: since});
   it comes back only for a NEW drop. Header button #lsOpen "Low stock - N" = full list. Loaded by the block "aikmLowStockJs" in
   console/amazon-name-search.js. Firebase: 1 main read per page open + 1 per 10 min while the tab is visible, 0 writes. ===== */
(function () {
  if (window.__aikmLowStock || window.AIKM_EMBED || /[?&]app=meesho/.test(location.search)) return; window.__aikmLowStock = true;
  var EVERY = 6e5, KEY = "aikm_low_seen", ACCN = { praso: "Praso", sastastore: "Sasta", vishal: "Vishal", munda: "Munda", aikm: "AIKM" };
  var ROWS = null, at = 0, tryAt = 0, busy = false, F = "all", ACC = "all", SHOW = 100;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var toast = function (m, b) { try { spToast(m, b); } catch (e) {} };
  function seen() { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
  function markSeen() {
    var o = {}; (ROWS || []).forEach(function (r) { o[r.asin] = r.since; });      /* only products that are low now: a later drop is new again */
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} hideCard();
  }
  function fresh() { var s = seen(); return (ROWS || []).filter(function (r) { return !(r.asin in s) || r.since > s[r.asin]; }); }
  function build(d) {
    var by = {};
    Object.keys(d || {}).forEach(function (a) {
      var l = []; try { l = JSON.parse(d[a] || "[]"); } catch (e) {}
      l.forEach(function (x) {
        var r = by[x[0]] || (by[x[0]] = { asin: x[0], name: "", acc: [], since: 0, u7: 0, u30: 0, q: 0 });
        r.acc.push([a, +x[1] || 0]); r.name = r.name || x[6] || ""; r.since = Math.max(r.since, +x[3] || 0); r.u7 += +x[4] || 0; r.u30 += +x[5] || 0; r.q = Math.max(r.q, +x[1] || 0);
      });
    });
    return Object.keys(by).map(function (k) { return by[k]; }).sort(function (x, y) { return y.u30 - x.u30 || x.q - y.q; });
  }
  function load() {
    if (busy || document.hidden || Date.now() - tryAt < 15000 || (at && Date.now() - at < EVERY)) return;
    if (typeof fbDb === "undefined" || !fbDb) return; busy = true; tryAt = Date.now();
    fbDb.collection("aikm_admin").doc("lowStock").get().then(function (d) {
      busy = false; at = Date.now(); if (!d.exists) return; ROWS = build(d.data().a); paintBtn(); card(); if (isOpen()) draw();
    }, function () { busy = false; });
  }
  var css = document.createElement("style"); css.id = "aikmLowCss";
  css.textContent =
    "#lsCard{position:fixed;right:20px;bottom:20px;z-index:1400;width:370px;max-width:calc(100vw - 24px);background:#fff;border-radius:16px;border:1px solid #E7E1D3;border-top:3px solid #C9A24A;box-shadow:0 18px 50px rgba(15,30,53,.28);font-family:Inter,system-ui,sans-serif;color:#0F1E35;overflow:hidden}" +
    "#lsCard .h{display:flex;align-items:flex-start;gap:10px;padding:14px 16px 10px}#lsCard .h b{display:block;font-weight:700;font-size:15px;line-height:1.3}#lsCard .h span{display:block;font-size:12px;color:#64748B;margin-top:2px}" +
    "#lsCard .x{all:unset;cursor:pointer;margin-left:auto;width:28px;height:28px;border-radius:8px;text-align:center;line-height:28px;font-size:18px;color:#64748B}#lsCard .x:hover{background:#F6F2E8}" +
    "#lsCard .r{display:flex;align-items:center;gap:10px;padding:9px 16px;border-top:1px solid #F0EBE0;cursor:pointer}#lsCard .r:hover{background:#FCFAF5}" +
    "#lsCard .r p{margin:0;flex:1;min-width:0;font-size:12.5px;font-weight:500;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}" +
    ".ls-q{flex:none;min-width:58px;box-sizing:border-box;text-align:center;padding:3px 8px;border-radius:999px;font:700 11.5px Inter,sans-serif;background:#FBF1DF;color:#8A5A0B;white-space:nowrap}.ls-q.z{background:#FDECEC;color:#B42318}" +
    "#lsCard .f{display:flex;gap:8px;padding:12px 16px;border-top:1px solid #F0EBE0}#lsCard .f button{all:unset;cursor:pointer;flex:1;text-align:center;box-sizing:border-box;padding:9px 10px;border-radius:9px;font-weight:600;font-size:13px;border:1px solid #DCD6C8;color:#0F1E35}" +
    "#lsCard .f .p{background:#0F1E35;border-color:#0F1E35;color:#E8C877}#lsCard button:focus-visible,#lsOv button:focus-visible{outline:2px solid #C9A24A!important;outline-offset:2px}" +
    "#lsOv{position:fixed;inset:0;z-index:1500;display:none;align-items:center;justify-content:center;padding:14px;background:rgba(15,30,53,.5)}" +
    "#lsBox{background:#fff;border-radius:16px;width:min(1080px,98vw);height:min(860px,94vh);display:flex;flex-direction:column;overflow:hidden;border-top:3px solid #C9A24A;font-family:Inter,system-ui,sans-serif;color:#0F1E35}" +
    "#lsBox .h{display:flex;padding:18px 22px 12px;gap:14px}#lsBox h3{margin:0;font:600 18px Lexend,Inter,sans-serif}#lsBox .h p{margin:4px 0 0;font-size:12.5px;color:#64748B}#lsBox .x{all:unset;cursor:pointer;margin-left:auto;width:34px;height:34px;text-align:center;line-height:34px;font-size:21px;border-radius:9px;color:#64748B}#lsBox .x:hover{background:#F6F2E8}" +
    "#lsBar{display:flex;flex-wrap:wrap;gap:8px;padding:0 22px 14px;align-items:center}#lsBar button{all:unset;cursor:pointer;padding:7px 13px;border-radius:999px;border:1px solid #E5DDC9;font-size:12.5px;font-weight:500;color:#4B5563}#lsBar button.on{background:#0F1E35;border-color:#0F1E35;color:#E8C877}#lsBar select{margin-left:auto;height:34px;border:1px solid #E5DDC9;border-radius:9px;padding:0 10px;font:500 12.5px Inter,sans-serif;background:#fff;color:#0F1E35}" +
    "#lsList{flex:1;overflow:auto;border-top:1px solid #ECE6D8}#lsList table{width:100%;border-collapse:collapse;font-size:12.5px}#lsList th{position:sticky;top:0;background:#FAF8F3;text-align:left;padding:10px 14px;font-size:11.5px;font-weight:600;color:#64748B;white-space:nowrap}#lsList td{padding:11px 14px;border-top:1px solid #F0EBE0;vertical-align:middle}" +
    "#lsList .n{font-weight:600;line-height:1.35}#lsList a{color:#1D4ED8;font:500 11.5px ui-monospace,Menlo,monospace;text-decoration:none}#lsList .ls-q{display:inline-block;margin:2px 4px 2px 0}#lsList .num{text-align:right;font-variant-numeric:tabular-nums}#lsList .g{all:unset;cursor:pointer;padding:7px 12px;border-radius:8px;border:1px solid #DCD6C8;font-weight:600;font-size:12px;white-space:nowrap}#lsList .g:hover{background:#0F1E35;color:#E8C877}" +
    "#lsList .e{padding:60px 20px;text-align:center;color:#64748B}#lsList .m{all:unset;cursor:pointer;display:block;margin:14px auto;padding:9px 18px;border:1px solid #DCD6C8;border-radius:9px;font-weight:600}" +
    "@media(max-width:700px){#lsCard{right:12px;bottom:12px}#lsList .hm{display:none}}";
  document.head.appendChild(css);
  function pill(q, acc) { return '<span class="ls-q' + (q > 0 ? "" : " z") + '">' + (acc ? esc(ACCN[acc] || acc) + " " : "") + (q > 0 ? q + " left" : "Sold out") + "</span>"; }
  function ago(t) { if (!t) return "Earlier"; var m = Math.round((Date.now() - t) / 6e4); return m < 60 ? Math.max(1, m) + " min ago" : m < 2880 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " days ago"; }
  function hideCard() { var c = $("lsCard"); if (c) c.remove(); }
  function card() {
    var l = fresh(); if (!l.length || isOpen()) { hideCard(); return; }
    l = l.slice().sort(function (a, b) { return b.since - a.since || b.u30 - a.u30; });
    var c = $("lsCard"); if (!c) { c = document.createElement("div"); c.id = "lsCard"; c.setAttribute("role", "status"); document.body.appendChild(c); }
    var h = '<div class="h"><div><b>' + l.length + (l.length > 1 ? " products" : " product") + ' below 5 in stock</b><span>Amazon stock, all 5 accounts</span></div><button type="button" class="x" data-ls="ok" aria-label="Close">×</button></div>' +
      l.slice(0, 4).map(function (r) { return '<div class="r" data-lsa="' + esc(r.asin) + '" title="Open in the Stock view"><p>' + esc(r.name || r.asin) + "</p>" + pill(r.q) + "</div>"; }).join("") +
      '<div class="f"><button type="button" data-ls="ok">Got it</button><button type="button" class="p" data-ls="all">See all</button></div>';
    if (c.dataset.h !== h) { c.innerHTML = h; c.dataset.h = h; }
  }
  function isOpen() { var o = $("lsOv"); return !!o && o.style.display === "flex"; }
  function open() {
    var o = $("lsOv");
    if (!o) { o = document.createElement("div"); o.id = "lsOv";
      o.innerHTML = '<div id="lsBox" role="dialog" aria-label="Low stock"><div class="h"><div><h3>Low stock</h3><p>Amazon stock below 5. Sold out shows only products that sold in the last 30 days. Best sellers first.</p></div><button type="button" class="x" data-ls="close" aria-label="Close">×</button></div><div id="lsBar"></div><div id="lsList"></div></div>';
      document.body.appendChild(o);
      o.addEventListener("change", function (e) { if (e.target.id === "lsAcc") { ACC = e.target.value; SHOW = 100; draw(); } }); }
    o.style.display = "flex"; markSeen(); draw();
  }
  function close() { var o = $("lsOv"); if (o) o.style.display = "none"; }
  function draw() {
    var bar = $("lsBar"), box = $("lsList"); if (!bar) return;
    if (!ROWS) { bar.innerHTML = ""; box.innerHTML = '<div class="e">The list appears after the next Amazon sync (about 15 minutes).</div>'; return; }
    var q = function (r) { if (ACC === "all") return r.q; var x = r.acc.filter(function (a) { return a[0] === ACC; })[0]; return x ? x[1] : null; };
    var l = ROWS.filter(function (r) { return q(r) != null; }), low = l.filter(function (r) { return q(r) > 0; }), out = l.filter(function (r) { return q(r) <= 0; });
    bar.innerHTML = [["all", "All", l], ["low", "1 to 4 left", low], ["out", "Sold out", out]].map(function (x) { return '<button type="button" data-lsf="' + x[0] + '" class="' + (F === x[0] ? "on" : "") + '">' + x[1] + " · " + x[2].length + "</button>"; }).join("") +
      '<select id="lsAcc" aria-label="Account"><option value="all">All accounts</option>' + Object.keys(ACCN).map(function (a) { return '<option value="' + a + '"' + (ACC === a ? " selected" : "") + ">" + ACCN[a] + "</option>"; }).join("") + "</select>";
    var s = F === "low" ? low : F === "out" ? out : l;
    box.innerHTML = s.length ? '<table><thead><tr><th>Product</th><th>Amazon stock</th><th class="num">Sold 7 days</th><th class="num">Sold 30 days</th><th class="hm">Went low</th><th></th></tr></thead><tbody>' + s.slice(0, SHOW).map(function (r) {
      return '<tr><td><div class="n">' + esc(r.name || r.asin) + '</div><a href="https://www.amazon.in/dp/' + esc(r.asin) + '" target="_blank" rel="noopener">' + esc(r.asin) + "</a></td><td>" +
        r.acc.filter(function (a) { return ACC === "all" || a[0] === ACC; }).map(function (a) { return pill(a[1], a[0]); }).join("") + '</td><td class="num">' + r.u7 + '</td><td class="num">' + r.u30 + '</td><td class="hm">' + ago(r.since) + '</td><td><button type="button" class="g" data-lsa="' + esc(r.asin) + '">Change stock</button></td></tr>';
    }).join("") + "</tbody></table>" + (s.length > SHOW ? '<button type="button" class="m" data-ls="more">Show 100 more (' + (s.length - SHOW) + " left)</button>" : "") : '<div class="e">Nothing below 5 here.</div>';
  }
  /* opens the Stock view (one row per product) searched to this ASIN */
  function toStock(asin) {
    close(); var t = document.querySelector('#spapiRtabbar [data-spapi-r="inventory"], [data-spapi-r="inventory"]'); if (t) t.click();
    var n = 0, iv = setInterval(function () {
      var v = document.querySelector('#scBar [data-scv="grp"]'), i = $("apTopQ"); if ((!v || !i) && ++n < 40) return; clearInterval(iv);
      if (!i) { toast("Search " + asin + " in the Inventory tab", true); return; }
      if (v && !v.classList.contains("on")) v.click(); i.value = asin; i.dispatchEvent(new Event("input", { bubbles: true }));
    }, 250);
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-lsa],[data-ls],[data-lsf]");
    if (!t) { if (e.target.id === "lsOv") close(); return; }
    if (t.hasAttribute("data-lsa")) { toStock(t.getAttribute("data-lsa")); return; }
    if (t.hasAttribute("data-lsf")) { F = t.getAttribute("data-lsf"); SHOW = 100; draw(); return; }
    var k = t.getAttribute("data-ls"); if (k === "ok") markSeen(); else if (k === "all") open(); else if (k === "close") close(); else if (k === "more") { SHOW += 100; draw(); }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && isOpen()) close(); });
  window.addEventListener("storage", function (e) { if (e.key === KEY && ROWS) card(); });     /* "Got it" in one tab closes it in all */
  function btn() {
    var b = $("lsOpen"), ref = $("noOpen") || $("llOpen") || $("aaOpen"); if (!ref || !ref.parentNode) return b;
    if (!b) { b = document.createElement("button"); b.type = "button"; b.id = "lsOpen"; b.className = ref.className || "aa-open"; b.textContent = "Low stock"; b.title = "Products with Amazon stock below 5, all accounts"; b.onclick = open; ref.parentNode.insertBefore(b, ref.nextSibling); }
    else if (!(b.parentNode && b.parentNode.classList.contains("smn-p")) && b.parentNode !== ref.parentNode) ref.parentNode.insertBefore(b, ref.nextSibling);
    return b;
  }
  function paintBtn() {
    var b = btn(); if (!b || !ROWS) return; var c = b.querySelector("b"), n = String(ROWS.length);
    if (!c) { c = document.createElement("b"); c.style.marginLeft = "6px"; b.appendChild(c); } if (c.textContent !== n) c.textContent = n;
  }
  setInterval(function () { paintBtn(); load(); }, 2000); load();
  window.aikmLowStock = { open: open, reload: function () { at = 0; tryAt = 0; load(); } };
})();
