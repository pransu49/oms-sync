/* console/pay-not-received.js — "Payment not received · Delivered" view inside the ₹ Payments & Claims tab (owner 19 Dec 2026:
   "deploy payment not received orders as well, for all accounts, for delivered orders").
   Rows = robot pay-recon.js rows (all 5 accounts, shared through window.aikmPayApi, 0 extra reads): order DELIVERED (r.dv), no money in
   Amazon's settlement reports yet (no r.am > 0), not refunded, not a return / claim / COD. Groups:
   ONLY orders whose payment date has passed (delivered lateDays+ ago, default 14 = DD+7 hold + payout; owner 19 Dec 2026): late / case raised.
   Staff mark "case raised" = main aikm_admin/payClaims c.<order>.case (same field the main view uses), 1 write per action.
   Loaded by the block at the end of console/return-not-received.js (aikmPnrJs) - keep it. */
(function () {
  if (window.__aikmPnr) return; window.__aikmPnr = 1;
  var DAY = 864e5, PAGE = 40;
  var G = {
    late: ["Late · raise a case", "#B42318", "no money after delivery"],
    raised: ["Case raised", "#5B3E9E", "waiting for Seller Support"]
  };
  var TILES = ["all", "late", "raised"];
  var S = { on: false, acct: "all", tile: "all", q: "", conf: false, sel: new Set(), list: [], rows: [], shown: 0, data: {} };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var rs = function (v) { return "₹" + Math.round(Number(v) || 0).toLocaleString("en-IN"); };
  var fmtD = function (t) { return t ? new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—"; };
  var api = function () { return window.aikmPayApi; };
  function toast(m, bad) { if (typeof spToast === "function") spToast(m, bad); }
  function me() { try { var u = firebase.auth && firebase.auth().currentUser; return u && u.email ? u.email.split("@")[0] : ""; } catch (e) { return ""; } }
  function acctOf(k) { var A = api() ? api().ACC : []; return A.find(function (a) { return a[0] === k; }) || [k, k, "#14213D"]; }
  /* follow the page / Payments account (owner 19 Dec 2026) */
  (function () { var a0 = window.aikmPayAcct && window.aikmPayAcct(); if (a0) S.acct = a0;
    window.addEventListener("aikm-pay-acct", function (e) { S.acct = e.detail || "all"; if (S.sel) S.sel.clear(); try { build(); drawHero(); if (S.on) render(); } catch (er) {} }); })();
  function accts() { var A = api().ACC.map(function (a) { return a[0]; }); return S.acct === "all" ? A : [S.acct]; }

  var css = "#pnrRoot{display:none}#pcRoot.pnr-on>*:not(.rn-sw):not(#pnrRoot):not(.pc-top){display:none!important}#pcRoot.pnr-on .pc-top>*:not(.rn-sw){display:none!important}#pcRoot.pnr-on #pnrRoot{display:block}body.pnr-open #pcBulk{display:none!important}" +
    "#pnrRoot .pn-card{background:#fff;border:1px solid #E7E1D3;border-radius:16px;overflow:hidden;font:13px/1.45 Inter,sans-serif;color:#14213D}" +
    "#pnrRoot .pn-hero{display:flex;align-items:center;gap:14px;padding:14px 16px;background:linear-gradient(90deg,#0F1E35,#1A2C4A);color:#fff}#pnrRoot .pn-hero b{font:600 14px Lexend,sans-serif}#pnrRoot .pn-hero p{margin:2px 0 0;font-size:11.5px;opacity:.82}" +
    "#pnrRoot .pn-amt{margin-left:auto;text-align:right}#pnrRoot .pn-amt div{font:600 22px Lexend,sans-serif;color:#F3DFA9}#pnrRoot .pn-amt small{font-size:11px;opacity:.75}" +
    "#pnrRoot .pn-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:12px 16px;border-bottom:1px solid #F0ECE2}" +
    "#pnrRoot .pn-t{all:unset;cursor:pointer;border:1px solid #F0ECE2;background:#FBF9F4;border-radius:10px;padding:9px 11px}#pnrRoot .pn-t.on{border-color:#C9A24B;background:#F6EEDB;box-shadow:0 0 0 3px rgba(201,162,75,.15)}" +
    "#pnrRoot .pn-t .l{display:flex;align-items:center;gap:6px;font-size:11.5px;color:#4A5468;font-weight:500;white-space:nowrap}#pnrRoot .pn-t .d{width:6px;height:6px;border-radius:50%}#pnrRoot .pn-t .n{font:600 21px Lexend,sans-serif;margin-top:4px}#pnrRoot .pn-t .s{font-size:10.5px;color:#8B909B;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    "#pnrRoot .pn-tools{display:flex;align-items:center;gap:8px;padding:11px 16px;border-bottom:1px solid #F0ECE2;flex-wrap:wrap}" +
    "#pnrRoot .pn-chip{all:unset;cursor:pointer;border:1px solid #E7E1D3;border-radius:8px;padding:6px 11px;font-size:12px;font-weight:500;color:#4A5468;background:#fff}#pnrRoot .pn-chip.on{background:#0F1E35;border-color:#0F1E35;color:#fff}" +
    "#pnrRoot .pn-btn{all:unset;cursor:pointer;border-radius:9px;padding:7px 12px;font-size:12px;font-weight:600;border:1px solid #E7E1D3;background:#fff;color:#0F1E35;white-space:nowrap}#pnrRoot .pn-btn:hover{border-color:#C9A24B;background:#F6EEDB}#pnrRoot .pn-btn.pri{background:#0F1E35;border-color:#0F1E35;color:#fff}#pnrRoot .pn-btn.gold{background:#F6EEDB;border-color:#E6D3A3}" +
    "#pnrRoot .pn-bulk{display:none;align-items:center;gap:10px;padding:9px 16px;background:#F6EEDB;border-bottom:1px solid #EBDDBA;font-size:12.5px;font-weight:500}#pnrRoot .pn-bulk.on{display:flex}" +
    "#pnrRoot .pn-scroll{max-height:calc(100vh - 300px);min-height:260px;overflow:auto}" +
    "#pnrRoot table{width:100%;border-collapse:separate;border-spacing:0;font-size:12.5px}#pnrRoot th{position:sticky;top:0;z-index:2;background:#FBF9F4;text-align:left;font:600 10.5px Inter,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#8B909B;padding:10px 12px;border-bottom:1px solid #E7E1D3;white-space:nowrap}" +
    "#pnrRoot tbody tr{opacity:1!important;transform:none!important;cursor:pointer}#pnrRoot td{padding:11px 12px;border-bottom:1px solid #F0ECE2;vertical-align:middle;background:#fff}#pnrRoot tr.sel td{background:#FDFAF1}#pnrRoot .cb{width:16px;height:16px;accent-color:#0F1E35;cursor:pointer;margin:0}" +
    "#pnrRoot .mono{font:11.5px ui-monospace,Menlo,monospace;color:#4A5468}#pnrRoot .sub{font-size:11px;color:#8B909B;margin-top:3px}#pnrRoot .nm{font-weight:500;line-height:1.35;max-width:300px}#pnrRoot .r{text-align:right}" +
    "#pnrRoot .pill{display:inline-flex;border-radius:20px;padding:2px 9px;font-size:11px;font-weight:600;white-space:nowrap}#pnrRoot .p-bad{background:#FCECEA;color:#B42318}#pnrRoot .p-warn{background:#FBF1DF;color:#A86A12}#pnrRoot .p-ok{background:#E6F3EC;color:#1E7A4B}#pnrRoot .p-na{background:#F1F0EC;color:#6B7280}#pnrRoot .p-pu{background:#EFEAF8;color:#5B3E9E}" +
    "#pnrRoot .bar{height:6px;border-radius:6px;background:#EEE9DD;overflow:hidden;margin-top:5px;max-width:140px}#pnrRoot .bar i{display:block;height:100%;border-radius:6px}" +
    "#pnrRoot .pn-act{all:unset;cursor:pointer;border:1px solid #E7E1D3;border-radius:7px;padding:5px 11px;font-size:11.5px;font-weight:600;color:#0F1E35;background:#fff;white-space:nowrap}#pnrRoot .pn-act.p{background:#0F1E35;color:#fff;border-color:#0F1E35}" +
    "#pnrRoot .pn-rules{margin:0;padding:12px 16px;font-size:12px;color:#4A5468;line-height:1.65;background:#FBF9F4;border-top:1px solid #F0ECE2}#pnrRoot .pn-rules b{color:#14213D}" +
    "#pnrRoot .pn-empty{padding:50px 20px;text-align:center;color:#4A5468}#pnrRoot .pn-empty b{display:block;font:600 15px Lexend,sans-serif;color:#14213D;margin-bottom:4px}#pnrRoot .pn-more{padding:14px;text-align:center;color:#8B909B;font-size:12px}" +
    "#pnrRoot .acc{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:600;color:#4A5468}#pnrRoot .acc i{width:20px;height:20px;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;color:#fff;font:600 10px Lexend,sans-serif;font-style:normal}" +
    "@media(max-width:1100px){#pnrRoot .pn-tiles{grid-template-columns:repeat(2,1fr)}}";

  /* ───── data ───── */
  function lateDays(a) { var m = S.data[a] && S.data[a].meta; return (m && +m.lateDays) || 14; }
  function load(force) {
    var P = api(); if (!P) return Promise.resolve();
    if ($("pnrRows")) $("pnrRows").innerHTML = '<tr><td colspan="8"><div class="pn-more">Loading delivered orders…</div></td></tr>';
    return Promise.all([P.loadClaims(force)].concat(P.ACC.map(function (a) { return P.loadAcct(a[0], force); }))).then(function (res) {
      res.slice(1).forEach(function (d, i) { S.data[P.ACC[i][0]] = d; }); build(); render();
    });
  }
  /* delivered + no money in any settlement yet, not refunded / returned / claimed / COD */
  function build() {
    var CL = api().cl(), now = Date.now(), rows = [];
    S.skipAssumed = 0;
    accts().forEach(function (a) {
      var ld = lateDays(a);
      ((S.data[a] && S.data[a].rows) || []).forEach(function (r) {
        if (!r.dv || r.dv > now) return;
        if (r.am > 0 || r.rf || r.ok || r.et) return;
        if (!/^(late|due)$/.test(r.k)) return;
        var c = CL.c[r.o] || {};
        if (/^(back|skip|won)$/.test(c.st || "")) return;
        var conf = /^delivered$/i.test(r.ss || "");
        var age = Math.floor((now - r.dv) / DAY); if (age <= ld || !(r.v > 0)) return;   // strictly past the payment date (0 days overdue = due today, not late); ₹0 orders skipped   // owner 19 Dec 2026: only orders whose payment date has PASSED
        var g = c.case ? "raised" : "late";
        rows.push({ r: r, acct: a, c: c, age: age, ld: ld, g: g, conf: conf, amt: r.v || 0 });
      });
    });
    S.rows = rows;
  }
  function shownRows() { return S.rows.filter(function (x) { return !S.conf || x.conf; }); }
  function filtered() {
    var q = S.q, pr = { late: 0, raised: 1 };
    return shownRows().filter(function (x) {
      return (S.tile === "all" || x.g === S.tile) && (!q || (x.r.o + " " + x.r.n + " " + x.r.a + " " + acctOf(x.acct)[1]).toLowerCase().indexOf(q) >= 0);
    }).sort(function (a, b) { return (pr[a.g] - pr[b.g]) || (b.age - a.age) || (b.amt - a.amt); });
  }

  /* ───── draw ───── */
  function stCell(x) {
    if (x.g === "raised") return '<span class="pill p-pu">Case raised ' + fmtD(x.c.case) + "</span>" + (x.c.by ? '<div class="sub">by ' + esc(x.c.by) + "</div>" : "");
    if (x.g === "late") return '<span class="pill p-bad">' + (x.age - x.ld) + " day" + (x.age - x.ld === 1 ? "" : "s") + ' overdue</span><div class="sub">money expected by ' + fmtD(x.r.dv + x.ld * DAY) + "</div>";
    var pct = Math.min(100, Math.max(5, x.age / x.ld * 100));
    return '<b>' + (x.ld - x.age) + " day" + (x.ld - x.age === 1 ? "" : "s") + ' left</b><div class="bar"><i style="width:' + pct + '%;background:#C9A24B"></i></div><div class="sub">expected by ' + fmtD(x.r.dv + x.ld * DAY) + "</div>";
  }
  function rowHtml(x) {
    var r = x.r, a = acctOf(x.acct), on = S.sel.has(r.o);
    return '<tr data-id="' + esc(r.o) + '" class="' + (on ? "sel" : "") + '"><td><input type="checkbox" class="cb" data-cb' + (on ? " checked" : "") + "></td>" +
      '<td><div class="mono">' + esc(r.o) + '</div><div class="sub"><span class="acc"><i style="background:' + a[2] + '">' + esc(a[1][0]) + "</i>" + esc(a[1]) + "</span> · " + (r.e ? "Easy Ship" : "Self-ship") + "</div></td>" +
      '<td><div class="nm">' + esc(r.n || "—") + '</div><div class="sub">' + (r.q > 1 ? "Qty " + r.q + " · " : "") + esc(r.a || "") + " · ordered " + fmtD(r.p) + "</div></td>" +
      '<td class="r"><b>' + rs(x.amt) + "</b></td>" +
      "<td>" + fmtD(r.dv) + '<div class="sub">' + (x.conf ? '<span style="color:#1E7A4B">✓ delivered' + (r.cr ? " · " + esc(r.cr) : "") + "</span>" : "Amazon's delivery date passed") + "</div></td>" +
      '<td><b style="font:600 14px Lexend,sans-serif">' + x.age + '</b><div class="sub">days since delivery</div></td>' +
      "<td>" + stCell(x) + "</td>" +
      '<td><button class="pn-act' + (x.g === "late" ? " p" : "") + '" data-a="case">' + (x.g === "raised" ? "Case text" : "Raise case") + "</button></td></tr>";
  }
  function drawTiles() {
    var R = shownRows(), c = function (k) { return k === "all" ? R.length : R.filter(function (x) { return x.g === k; }).length; };
    var amt = function (k) { return rs(R.filter(function (x) { return k === "all" || x.g === k; }).reduce(function (s, x) { return s + x.amt; }, 0)); };
    $("pnrTiles").innerHTML = TILES.map(function (k) {
      var g = k === "all" ? ["All overdue", "#14213D"] : G[k];
      return '<button class="pn-t' + (S.tile === k ? " on" : "") + '" data-t="' + k + '"><div class="l"><span class="d" style="background:' + g[1] + '"></span>' + g[0] + '</div><div class="n"' + (k === "late" && c(k) ? ' style="color:#B42318"' : "") + ">" + c(k) + '</div><div class="s">' + amt(k) + (k === "all" ? "" : " · " + g[2]) + "</div></button>";
    }).join("");
  }
  function drawHero() {
    var R = shownRows(), late = R.filter(function (x) { return x.g === "late"; }), amt = late.reduce(function (s, x) { return s + x.amt; }, 0);
    var ats = accts().map(function (a) { return S.data[a] && S.data[a].meta && S.data[a].meta.at; }).filter(Boolean), at = ats.length ? Math.min.apply(null, ats) : 0;
    var miss = accts().filter(function (a) { return !(S.data[a] && S.data[a].meta); }).map(function (a) { return acctOf(a)[1]; });
    $("pnrHeroSub").textContent = "Delivered orders with no payment in Amazon's settlement reports · " + (S.acct === "all" ? "all 5 accounts" : acctOf(S.acct)[1]) +
      (at ? " · settlements checked " + new Date(at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "") +
      (miss.length ? " · no data yet: " + miss.join(", ") : "");
    $("pnrHeroAmt").innerHTML = "<div>" + rs(amt) + "</div><small>overdue · " + late.length + " orders</small>";
    var sw = $("pnrSwCnt"); if (sw) { sw.textContent = late.length; sw.style.display = late.length ? "" : "none"; }
  }
  function drawAcct() {
    $("pnrAcct").innerHTML = [["all", "All accounts"]].concat(api().ACC.map(function (a) { return [a[0], a[1]]; })).map(function (a) { return '<button class="pn-chip' + (S.acct === a[0] ? " on" : "") + '" data-acct="' + a[0] + '">' + esc(a[1]) + "</button>"; }).join("") +
      '<button class="pn-chip' + (S.conf ? " on" : "") + '" id="pnrConf" title="Hide orders where only Amazon\'s delivery date has passed (no courier / Easy Ship delivery confirmation)">✓ Confirmed delivered only</button>';
  }
  function more() {
    var next = S.list.slice(S.shown, S.shown + PAGE); if (!next.length) return;
    $("pnrRows").insertAdjacentHTML("beforeend", next.map(rowHtml).join("")); S.shown += next.length;
    var left = S.list.length - S.shown; $("pnrMore").textContent = left > 0 ? "Loading more · " + left + " left" : S.list.length ? "✓ All " + S.list.length + " shown" : "";
  }
  function render() {
    if (!$("pnrRows")) return;
    drawAcct(); drawTiles(); drawHero();
    S.list = filtered(); S.shown = 0; $("pnrRows").innerHTML = ""; $("pnrMore").textContent = "";
    if (!S.list.length) $("pnrRows").innerHTML = '<tr><td colspan="8"><div class="pn-empty"><b>' + (S.rows.length ? "No orders here" : "No overdue payments 🎉") + "</b>" + (S.rows.length ? "Try another tile or clear the search." : "Amazon's settlement reports are checked once a day; new gaps show here the next morning.") + "</div></td></tr>";
    else more();
    syncSel();
  }
  function selRows() { return S.rows.filter(function (x) { return S.sel.has(x.r.o); }); }
  function syncSel() {
    var sel = selRows(), all = $("pnrAll"), ids = S.list.map(function (x) { return x.r.o; }), n = ids.filter(function (i) { return S.sel.has(i); }).length;
    if (all) { all.checked = n > 0 && n === ids.length; all.indeterminate = n > 0 && n < ids.length; }
    $("pnrBulk").classList.toggle("on", sel.length > 0);
    $("pnrBN").textContent = sel.length + " selected · " + rs(sel.reduce(function (s, x) { return s + x.amt; }, 0));
  }

  /* ───── actions ───── */
  function caseText(list) {
    var by = {}; list.forEach(function (x) { (by[x.acct] = by[x.acct] || []).push(x); });
    return Object.keys(by).map(function (a) {
      var L = by[a].sort(function (p, q) { return p.r.dv - q.r.dv; }), tot = L.reduce(function (s, x) { return s + x.amt; }, 0);
      return "Account: " + acctOf(a)[1] + "\nSubject: Payment not received for delivered orders\n\nHello Seller Support,\n" +
        "The " + (L.length > 1 ? L.length + " orders below were" : "order below was") + " delivered to the buyer, but we have not received the payment in our settlements (checked up to " + fmtD(Date.now()) + "). " +
        (L.length > 1 ? "These orders were" : "This order was") + " not refunded or returned. Please check and release the payment.\n\n" +
        L.map(function (x) { return x.r.o + " · delivered " + fmtD(x.r.dv) + " · " + rs(x.amt); }).join("\n") +
        "\n\nTotal: " + rs(tot) + "\nThank you.";
    }).join("\n\n────────\n\n");
  }
  function copy(t, msg) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast(msg || "✓ Copied"); }).catch(function () { prompt("Copy this text:", t); }); }
  function markCase(list, msg) {
    var p = {}, now = Date.now(), by = me(); list.forEach(function (x) { p[x.r.o] = { case: now, by: by }; });
    api().saveClaims(p, msg); S.sel.clear(); setTimeout(function () { build(); render(); }, 30);
  }
  function csv(list) {
    var H = ["Account", "Order ID", "Shipping", "Product", "Qty", "Order value", "Ordered", "Delivered", "Delivery confirmed", "Days since delivery", "Status", "Money expected by", "Case raised"];
    var q = function (v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var L = list.map(function (x) { var r = x.r; return [acctOf(x.acct)[1], r.o, r.e ? "Easy Ship" : "Self-ship", r.n, r.q, Math.round(x.amt), fmtD(r.p), fmtD(r.dv), x.conf ? "yes" : "no (Amazon date passed)", x.age, G[x.g][0], fmtD(r.dv + x.ld * DAY), x.c.case ? fmtD(x.c.case) : ""].map(q).join(","); });
    var b = new Blob(["\ufeff" + [H.join(",")].concat(L).join("\n")], { type: "text/csv" }), u = URL.createObjectURL(b), a = document.createElement("a");
    a.href = u; a.download = "Payment_not_received_" + new Date().toISOString().slice(0, 10) + ".csv"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
    toast("⬇ " + list.length + " orders downloaded");
  }

  /* ───── shell ───── */
  function mount() {
    var root = $("pcRoot"), sw = root && root.querySelector(".rn-sw"); if (!sw) return false; if ($("pnrRoot")) return true;
    var st = document.createElement("style"); st.id = "pnrCss"; st.textContent = css; document.head.appendChild(st);
    sw.insertAdjacentHTML("beforeend", '<button data-sw="pnr"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v4M12 18v4"/><circle cx="12" cy="12" r="6"/><path d="M12 9v3l2 1"/></svg>Payment not received · Delivered <span class="c" id="pnrSwCnt" style="display:none"></span></button>');
    root.insertAdjacentHTML("beforeend", '<div id="pnrRoot"><div class="pn-card">' +
      '<div class="pn-hero"><div><b>Delivered to the buyer — money not received from Amazon</b><p id="pnrHeroSub">Loading…</p></div><div class="pn-amt" id="pnrHeroAmt"></div></div>' +
      '<div class="pn-tiles" id="pnrTiles"></div>' +
      '<div class="pn-tools"><label class="ap-search" style="flex:0 1 260px"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="pnrQ" placeholder="Search order ID, product, ASIN…"></label>' +
      '<span id="pnrAcct" style="display:flex;gap:6px;flex-wrap:wrap"></span><span style="margin-left:auto;display:flex;gap:8px"><button class="pn-btn" id="pnrRef">↻ Refresh</button><button class="pn-btn gold" id="pnrXl">⬇ Download list</button></span></div>' +
      '<div class="pn-bulk" id="pnrBulk"><span id="pnrBN"></span><span style="margin-left:auto;display:flex;gap:8px"><button class="pn-btn" data-b="ids">📋 Copy order IDs</button><button class="pn-btn" data-b="xl">⬇ Excel</button><button class="pn-btn pri" data-b="case">✉ Copy case text + mark raised</button><button class="pn-btn" data-b="clear">×</button></span></div>' +
      '<div class="pn-scroll" id="pnrScroll"><table><thead><tr><th style="width:34px"><input type="checkbox" class="cb" id="pnrAll" title="Select all shown"></th><th>Order</th><th>Product</th><th class="r">Order value</th><th>Delivered</th><th>Days</th><th>Payment</th><th></th></tr></thead><tbody id="pnrRows"></tbody></table><div class="pn-more" id="pnrMore"></div></div>' +
      '<p class="pn-rules"><b>How it works:</b> once a day the Amazon robot reads every account\'s <b>settlement reports</b> (the money Amazon actually paid). A <b>delivered</b> order (courier / Easy Ship says delivered, or Amazon\'s delivery date has passed) with <b>no money</b> in them is listed here. ' +
      'Amazon India holds the money until <b>7 days after delivery</b>, then pays it in the next payout — so only orders <b>14+ days after delivery</b> (payment date passed) are shown; newer ones are still inside Amazon\'s normal payout time. Refunded, returned, claimed and COD (self-ship) orders are not listed. ' +
      '<b>To fix:</b> tick the Late orders → <b>Copy case text + mark raised</b> → paste in Seller Central → Help → Get support → Payments. Paid orders leave this list by themselves.</p></div></div>');
    sw.addEventListener("click", function (e) {
      var b = e.target.closest("[data-sw]"); if (!b) return; S.on = b.dataset.sw === "pnr";
      sw.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
      root.classList.toggle("pnr-on", S.on); document.body.classList.toggle("pnr-open", S.on);
      if (S.on) { root.classList.remove("rn-on"); document.body.classList.remove("rn-open"); var pb = $("pcBulk"); if (pb) pb.classList.remove("on"); load(); }
    });
    $("pnrTiles").onclick = function (e) { var t = e.target.closest("[data-t]"); if (t) { S.tile = t.dataset.t; render(); } };
    $("pnrAcct").onclick = function (e) {
      if (e.target.closest("#pnrConf")) { S.conf = !S.conf; return render(); }
      var t = e.target.closest("[data-acct]"); if (t) { S.acct = t.dataset.acct; S.sel.clear(); build(); render(); }
    };
    $("pnrQ").oninput = function (e) { S.q = e.target.value.trim().toLowerCase(); render(); };
    $("pnrRef").onclick = function () { load(true); };
    $("pnrXl").onclick = function () { csv(S.list); };
    $("pnrAll").onchange = function (e) { S.list.forEach(function (x) { e.target.checked ? S.sel.add(x.r.o) : S.sel.delete(x.r.o); }); $("pnrRows").querySelectorAll("tr[data-id]").forEach(function (tr) { var on = S.sel.has(tr.dataset.id); tr.classList.toggle("sel", on); var c = tr.querySelector("[data-cb]"); if (c) c.checked = on; }); syncSel(); };
    $("pnrRows").onclick = function (e) {
      var tr = e.target.closest("tr[data-id]"); if (!tr) return; var id = tr.dataset.id, x = S.rows.find(function (y) { return y.r.o === id; }); if (!x) return;
      if (e.target.matches("[data-cb]")) { e.target.checked ? S.sel.add(id) : S.sel.delete(id); tr.classList.toggle("sel", e.target.checked); return syncSel(); }
      if (e.target.closest("[data-a]")) { copy(caseText([x]), "✓ Case text copied"); if (x.g === "late") markCase([x], "✓ Case text copied · marked as raised"); return; }
      window.open("https://sellercentral.amazon.in/orders-v3/order/" + id, "_blank");
    };
    $("pnrBulk").onclick = function (e) {
      var b = e.target.closest("[data-b]"); if (!b) return; var k = b.dataset.b, sel = selRows();
      if (k === "clear") { S.sel.clear(); return render(); }
      if (k === "ids") return copy(sel.map(function (x) { return x.r.o; }).join("\n"), "✓ " + sel.length + " order IDs copied");
      if (k === "xl") return csv(sel);
      if (k === "case") { copy(caseText(sel), "✓ Case text copied"); var c = sel.filter(function (x) { return x.g !== "raised"; }); if (c.length) markCase(c, "✓ Case text copied · " + c.length + " marked as raised"); }
    };
    var sc = $("pnrScroll"); sc.addEventListener("scroll", function () { if (sc.scrollTop + sc.clientHeight > sc.scrollHeight - 350) more(); });
    var qs = new URLSearchParams(location.search); if (qs.get("view") === "pnr") sw.querySelector('[data-sw="pnr"]').click();
    return true;
  }
  (function wait(n) {
    if (window.aikmPayApi && mount()) {
      var P = api(); setTimeout(function () { P.loadClaims().then(function () { return Promise.all(P.ACC.map(function (a) { return P.loadAcct(a[0]); })); })
        .then(function (res) { res.forEach(function (d, i) { S.data[P.ACC[i][0]] = d; }); build(); drawHero(); if (S.on) render(); }); }, 4000);   // after the Easy Ship view filled the shared cache (no double reads)
      return;
    }
    setTimeout(function () { wait(n + 1); }, n < 240 ? 500 : 5000);
  })(0);
})();

/* ===== "Payment correct?" + "Lost & damaged" views (owner 26 Dec 2026) - keep this block ===== */
(function () { try { if (document.getElementById("aikmPckJs")) return;
  function add(ref) { if (document.getElementById("aikmPckJs")) return; var s = document.createElement("script"); s.id = "aikmPckJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/pay-check.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/pay-check.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/pay-check.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();
