/* console/return-not-received.js — "Return not received · Easy Ship" inside the ₹ Payments & Claims tab (owner 11 Dec 2026:
   "easy ship orders marked RTO or refunded but we have not received the return in our warehouse; returns are accepted in OMS Guru").
   Rows: robot pay-recon.js (Easy Ship rows with et / ea / om / ok), shared through window.aikmPayApi (0 extra reads for them).
   Live re-check so a return accepted today drops off at once: main aikm_admin/omsReturnStatus (written by sync.js every OMS sync)
   + main aikm_admin/rtoReceived (RTO Check). 2 reads per open, cached 5 min. Staff marks go to main aikm_admin/payClaims (same doc
   as the claim view): c.<order>.st filed / rejected / won / back (received / not a claim); settings rnWin (claim window, days from the
   day Amazon marked it) + rnWait (days before "Claim now"). Loaded by the block at the end of console/pay-claims.js. */
(function () {
  if (window.__aikmRnr) return; window.__aikmRnr = 1;
  var DAY = 864e5, PAGE = 40, OMS_OK = /(return|rto)\w*[\s_-]*(received|recieved|complete|completed|delivered|accepted|done)|^returned$|returned to (seller|warehouse|origin)/i;   // owner 19 Dec 2026: "RTO Delivered" = item back (same rule as pay-claims / robot)
  var RAISED = /^(filed|rejected|won|dmgfiled)$/, CLEARED = /^(back|skip)$/;
  var G = {
    urgent: ["Claim deadline close", "#B42318", "3 days or less left"],
    now: ["Claim now", "#1E7A4B", "waited long enough"],
    wait: ["Waiting", "#C9A24B", "may still reach warehouse"],
    auto: ["Amazon auto-reimburses", "#1F4E8C", "within 50 days of refund"],
    way: ["On the way back", "#1F4E8C", "Amazon: returning / undeliverable"],
    raised: ["Claim raised", "#5B3E9E", "waiting for Amazon"],
    missed: ["Claim window missed", "#8B909B", "too late for SAFE-T"]
  };
  var TILES = ["all", "urgent", "now", "wait", "auto", "way", "raised", "missed"];
  var ET = { rto: ["RTO · returned to seller", "bad"], lost: ["Lost / damaged in transit", "bad"], way: ["On the way back", "nv"], ret: ["Refunded · customer return", "nv"] };
  var S = { on: false, kind: "all", acct: "all", tile: "all", q: "", sel: new Set(), list: [], rows: [], shown: 0 }, LIVE = { at: 0, oms: {}, rec: {} };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var rs = function (v) { return "₹" + Math.round(Number(v) || 0).toLocaleString("en-IN"); };
  var fmtD = function (t) { return t ? new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—"; };
  var api = function () { return window.aikmPayApi; };
  var dbM = function () { return typeof fbDb !== "undefined" ? fbDb : null; };
  function toast(m, bad) { if (typeof spToast === "function") spToast(m, bad); }
  function me() { try { var u = firebase.auth && firebase.auth().currentUser; return u && u.email ? u.email.split("@")[0] : ""; } catch (e) { return ""; } }
  function acctOf(k) { var A = api() ? api().ACC : []; return A.find(function (a) { return a[0] === k; }) || [k, k, "#14213D"]; }

  var css = "#rnRoot{display:none}#pcRoot.rn-on>*:not(.rn-sw):not(#rnRoot):not(.pc-top){display:none!important}#pcRoot.rn-on .pc-top>*:not(.rn-sw){display:none!important}#pcRoot.rn-on #rnRoot{display:block}" +
    /* owner 13 Dec 2026 "make this section more premium and aligned": one segmented control (same look as the page's tab bar) */
    "#pcRoot .rn-sw{display:inline-flex;align-items:center;gap:4px;margin:0 0 14px;padding:4px;background:#F3EEE2;border:1px solid #E7E1D3;border-radius:12px;box-shadow:inset 0 1px 2px rgba(15,30,53,.05)}" +
    "#pcRoot .rn-sw button{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:8px;height:34px;padding:0 14px;border-radius:9px;font:500 13px Inter,sans-serif;color:#5B6372;white-space:nowrap;transition:background .15s,color .15s,box-shadow .15s}" +
    "#pcRoot .rn-sw button:hover{color:#0F1E35;background:rgba(255,255,255,.55)}" +
    "#pcRoot .rn-sw button.on{background:#fff;color:#0F1E35;font-weight:600;box-shadow:0 1px 3px rgba(15,30,53,.14),0 0 0 1px rgba(201,162,75,.35)}" +
    "#pcRoot .rn-sw button svg{width:16px;height:16px;flex:none;color:#B08A36}#pcRoot .rn-sw button.on svg{color:#C9A24B}" +
    "#pcRoot .rn-sw .c{min-width:20px;height:20px;padding:0 7px;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;border-radius:10px;font:700 11px Inter,sans-serif;background:#FCECEA;color:#B42318}" +
    "#pcRoot .rn-sw button.on .c{background:#B42318;color:#fff}" +
    "#rnRoot .rn-card{background:#fff;border:1px solid #E7E1D3;border-radius:16px;overflow:hidden}" +
    "#rnRoot .rn-hero{display:flex;align-items:center;gap:14px;padding:14px 16px;background:linear-gradient(90deg,#0F1E35,#1A2C4A);color:#fff}#rnRoot .rn-hero b{font:600 14px Lexend,sans-serif}#rnRoot .rn-hero p{margin:2px 0 0;font-size:11.5px;opacity:.82}" +
    "#rnRoot .rn-amt{margin-left:auto;text-align:right}#rnRoot .rn-amt div{font:600 22px Lexend,sans-serif;color:#F3DFA9}#rnRoot .rn-amt small{font-size:11px;opacity:.75}" +
    "#rnRoot .rn-tiles{display:grid;grid-template-columns:repeat(8,1fr);gap:8px;padding:12px 16px;border-bottom:1px solid #F0ECE2}" +
    "#rnRoot .rn-t{all:unset;cursor:pointer;border:1px solid #F0ECE2;background:#FBF9F4;border-radius:10px;padding:9px 11px}#rnRoot .rn-t.on{border-color:#C9A24B;background:#F6EEDB;box-shadow:0 0 0 3px rgba(201,162,75,.15)}" +
    "#rnRoot .rn-t .l{display:flex;align-items:center;gap:6px;font-size:11.5px;color:#4A5468;font-weight:500;white-space:nowrap}#rnRoot .rn-t .d{width:6px;height:6px;border-radius:50%}#rnRoot .rn-t .n{font:600 21px Lexend,sans-serif;margin-top:4px}#rnRoot .rn-t .s{font-size:10.5px;color:#8B909B;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    "#rnRoot .rn-tools{display:flex;align-items:center;gap:8px;padding:11px 16px;border-bottom:1px solid #F0ECE2;flex-wrap:wrap}" +
    "#rnRoot .rn-chip{all:unset;cursor:pointer;border:1px solid #E7E1D3;border-radius:8px;padding:6px 11px;font-size:12px;font-weight:500;color:#4A5468;background:#fff}#rnRoot .rn-chip.on{background:#0F1E35;border-color:#0F1E35;color:#fff}" +
    "#rnRoot .rn-btn{all:unset;cursor:pointer;border-radius:9px;padding:7px 12px;font-size:12px;font-weight:600;border:1px solid #E7E1D3;background:#fff;color:#0F1E35;white-space:nowrap}#rnRoot .rn-btn:hover{border-color:#C9A24B;background:#F6EEDB}" +
    "#rnRoot .rn-btn.pri{background:#0F1E35;border-color:#0F1E35;color:#fff}#rnRoot .rn-btn.gold{background:#F6EEDB;border-color:#E6D3A3}" +
    "#rnRoot .rn-bulk{display:none;align-items:center;gap:10px;padding:9px 16px;background:#F6EEDB;border-bottom:1px solid #EBDDBA;font-size:12.5px;font-weight:500}#rnRoot .rn-bulk.on{display:flex}" +
    "#rnRoot .rn-scroll{max-height:calc(100vh - 300px);min-height:260px;overflow:auto}" +
    "#rnRoot table{width:100%;border-collapse:separate;border-spacing:0;font-size:12.5px}#rnRoot th{position:sticky;top:0;z-index:2;background:#FBF9F4;text-align:left;font:600 10.5px Inter,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#8B909B;padding:10px 12px;border-bottom:1px solid #E7E1D3;white-space:nowrap}" +
    "#rnRoot tbody tr{opacity:1!important;transform:none!important;cursor:pointer}body.rn-open #pcBulk{display:none!important}.pc-dr input.f{box-sizing:border-box}" +
    "#rnRoot td{padding:11px 12px;border-bottom:1px solid #F0ECE2;vertical-align:middle;background:#fff}#rnRoot tr.sel td{background:#FDFAF1}#rnRoot .cb{width:16px;height:16px;accent-color:#0F1E35;cursor:pointer;margin:0}" +
    "#rnRoot .mono{font:11.5px ui-monospace,Menlo,monospace;color:#4A5468}#rnRoot .sub{font-size:11px;color:#8B909B;margin-top:3px}#rnRoot .nm{font-weight:500;line-height:1.35;max-width:280px}#rnRoot .r{text-align:right}" +
    "#rnRoot .pill{display:inline-flex;border-radius:20px;padding:2px 9px;font-size:11px;font-weight:600;white-space:nowrap}#rnRoot .p-bad{background:#FCECEA;color:#B42318}#rnRoot .p-nv{background:#E8ECF4;color:#1F4E8C}#rnRoot .p-warn{background:#FBF1DF;color:#A86A12}#rnRoot .p-na{background:#F1F0EC;color:#8B909B}#rnRoot .p-ok{background:#E6F3EC;color:#1E7A4B}#rnRoot .p-pu{background:#EFEAF8;color:#5B3E9E}" +
    "#rnRoot .win{min-width:130px}#rnRoot .bar{height:6px;border-radius:6px;background:#EEE9DD;overflow:hidden;margin-top:5px;max-width:150px}#rnRoot .bar i{display:block;height:100%;border-radius:6px}" +
    "#rnRoot .rn-act{all:unset;cursor:pointer;border:1px solid #E7E1D3;border-radius:7px;padding:5px 11px;font-size:11.5px;font-weight:600;color:#0F1E35;background:#fff;white-space:nowrap}#rnRoot .rn-act.p{background:#0F1E35;color:#fff;border-color:#0F1E35}" +
    "#rnRoot .rn-rules{margin:0;padding:12px 16px;font-size:12px;color:#4A5468;line-height:1.65;background:#FBF9F4;border-top:1px solid #F0ECE2}#rnRoot .rn-rules b{color:#14213D}" +
    "#rnRoot .rn-empty{padding:50px 20px;text-align:center;color:#4A5468}#rnRoot .rn-empty b{display:block;font:600 15px Lexend,sans-serif;color:#14213D;margin-bottom:4px}#rnRoot .rn-more{padding:14px;text-align:center;color:#8B909B;font-size:12px}" +
    "@media(max-width:1200px){#rnRoot .rn-tiles{grid-template-columns:repeat(4,1fr)}}";

  /* ───── data ───── */
  function loadLive(force) {
    if (!force && Date.now() - LIVE.at < 5 * 6e4) return Promise.resolve();
    var db = dbM(); if (!db) return Promise.resolve();
    var A = db.collection("aikm_admin");
    return Promise.all([A.doc("omsReturnStatus").get(), A.doc("rtoReceived").get()]).then(function (d) {
      try { LIVE.oms = d[0].exists ? JSON.parse(d[0].data().s || "{}") : {}; } catch (e) { LIVE.oms = {}; }
      LIVE.rec = d[1].exists ? d[1].data().m || {} : {}; LIVE.at = Date.now(); LIVE.omsAt = d[0].exists && d[0].data().at && d[0].data().at.toMillis ? d[0].data().at.toMillis() : 0;
    }).catch(function (e) { console.warn("Return not received: live OMS status", e); });
  }
  /* follow the page / Payments account (owner 19 Dec 2026) */
  (function () { var a0 = window.aikmPayAcct && window.aikmPayAcct(); if (a0) S.acct = a0;
    window.addEventListener("aikm-pay-acct", function (e) { S.acct = e.detail || "all"; if (S.sel) S.sel.clear(); try { build(); drawHero(); if (S.on) render(); } catch (er) {} }); })();
  function accts() { var A = api().ACC.map(function (a) { return a[0]; }); return S.acct === "all" ? A : [S.acct]; }
  function load(force) {
    var P = api(); if (!P) return Promise.resolve();
    $("rnRows").innerHTML = '<tr><td colspan="9"><div class="rn-more">Loading returns…</div></td></tr>';
    return Promise.all([P.loadClaims(force), loadLive(force)].concat(api().ACC.map(function (a) { return P.loadAcct(a[0], force); }))).then(function (res) {
      var data = {}; res.slice(2).forEach(function (d, i) { data[api().ACC[i][0]] = d; }); S.data = data; build(); render();
    });
  }
  /* one row per Easy Ship order Amazon marked returned / lost / refunded that OMS has not accepted */
  function build() {
    var CL = api().cl(), win = CL.rnWin || 15, wait = CL.rnWait != null ? CL.rnWait : 5, now = Date.now(), rows = [];
    S.accepted = 0; S.cleared = 0;
    accts().forEach(function (a) {
      ((S.data && S.data[a] && S.data[a].rows) || []).forEach(function (r) {
        if (!r.et) return;
        if (S.kind === "es" && !r.e || S.kind === "ss" && r.e) return;
        var om = LIVE.oms[r.o], rec = LIVE.rec[r.o] || {}, omS = om ? om[0] : r.om || "";
        if (r.ok || OMS_OK.test(omS) || rec.r || (rec.oms && rec.oms.s === "done")) { S.accepted++; return; }
        var c = CL.c[r.o] || {}; if (CLEARED.test(c.st || "")) { S.cleared++; return; }
        var age = Math.floor((now - r.ea) / DAY), left = win - age, g;
        if (RAISED.test(c.st || "")) g = "raised";
        else if (r.et === "way") g = "way";
        else if (r.et === "ret" && r.rf && c.sf === "auto" && now < (r.rd || r.ea) + 50 * DAY) g = "auto";   // only when staff SAW the 50-day message on SAFE-T (owner 19 Dec 2026)
        else if (left <= 0) g = "missed";
        else if (age < wait) g = "wait";
        else if (left <= 3) g = "urgent";
        else g = "now";
        rows.push({ r: r, acct: a, om: omS, c: c, age: age, left: left, g: g, amt: r.rf || r.v || 0 });
      });
    });
    S.rows = rows; S.win = win; S.wait = wait;
  }
  function filtered() {
    var q = S.q, pr = { urgent: 0, now: 1, wait: 2, auto: 3, way: 4, raised: 5, missed: 6 };
    return S.rows.filter(function (x) {
      return (S.tile === "all" || x.g === S.tile) && (!q || (x.r.o + " " + x.r.n + " " + x.r.a + " " + acctOf(x.acct)[1]).toLowerCase().indexOf(q) >= 0);
    }).sort(function (a, b) { return (pr[a.g] - pr[b.g]) || (a.left - b.left) || (b.amt - a.amt); });
  }

  /* ───── draw ───── */
  function winCell(x) {
    if (x.g === "raised") { var st = x.c.st; return '<span class="pill ' + (st === "won" ? "p-ok" : st === "rejected" ? "p-bad" : "p-pu") + '">' + (st === "won" ? "✓ Claim won" : st === "rejected" ? "Claim rejected" : "✓ Claim raised " + fmtD(x.c.at)) + "</span>" + (x.c.id ? '<div class="sub">ID ' + esc(x.c.id) + "</div>" : ""); }
    if (x.g === "way") return '<span class="pill p-nv">On the way back</span><div class="sub">' + (x.age >= 21 ? '<b style="color:#B42318">stuck ' + x.age + " days</b>" : "since " + fmtD(x.r.ea)) + "</div>";
    if (x.g === "auto") return '<span class="pill p-nv">Amazon pays by ' + fmtD((x.r.rd || x.r.ea) + 50 * DAY) + '</span><div class="sub">proactive reimbursement · no claim</div>';
    if (x.g === "missed") return '<span class="pill p-na">Window missed</span><div class="sub">raise a Seller Support case</div>';
    if (x.g === "wait") return '<span class="pill p-na">Wait ' + (S.wait - x.age) + " more day" + (S.wait - x.age > 1 ? "s" : "") + '</span><div class="sub">may still reach warehouse</div>';
    var col = x.left <= 3 ? "#B42318" : x.left <= 7 ? "#A86A12" : "#1E7A4B", pct = Math.min(100, Math.max(4, x.age / S.win * 100));
    return '<b style="color:' + (x.left <= 3 ? col : "#14213D") + '">' + x.left + " day" + (x.left > 1 ? "s" : "") + ' left</b><div class="bar"><i style="width:' + pct + "%;background:" + col + '"></i></div><div class="sub">claim by ' + fmtD(x.r.ea + S.win * DAY) + "</div>";
  }
  function rowHtml(x) {
    var r = x.r, a = acctOf(x.acct), on = S.sel.has(r.o), et = ET[r.et] || ["—", "na"];
    var act = x.g === "urgent" || x.g === "now" ? '<button class="rn-act p" data-a="claim">Claim</button>' : '<button class="rn-act" data-a="claim">' + (x.g === "wait" ? "Check" : "Details") + "</button>";
    return '<tr data-id="' + esc(r.o) + '" class="' + (on ? "sel" : "") + '"><td><input type="checkbox" class="cb" data-cb' + (on ? " checked" : "") + "></td>" +
      '<td><div class="mono">' + esc(r.o) + '</div><div class="sub">' + esc(a[1]) + "</div></td>" +
      '<td><div class="nm">' + esc(r.n || "—") + '</div><div class="sub">' + (r.q > 1 ? "Qty " + r.q + " · " : "") + (r.a ? esc(r.a) : "") + "</div></td>" +
      '<td class="r"><b>' + rs(x.amt) + "</b>" + (r.rf ? '<div class="sub">refund</div>' : "") + "</td>" +
      '<td><span class="pill p-' + et[1] + '">' + (!r.e && r.et === "rto" ? "RTO · courier says back" : !r.e && r.et === "lost" ? "Lost by courier" : et[0]) + '</span><div class="sub">' + (r.e ? "Easy Ship · claim on SAFE-T" : viaCourier(r) ? "Self-ship · claim with " + esc(r.cr || "ProShip") + (r.aw ? " · AWB " + esc(r.aw) : "") : "Self-ship · claim on SAFE-T") + "</div></td>" +
      "<td>" + fmtD(r.ea) + '<div class="sub">' + x.age + " day" + (x.age === 1 ? "" : "s") + " ago</div></td>" +
      '<td><span class="pill p-warn">Not accepted</span><div class="sub">' + (x.om ? "OMS: " + esc(x.om) : "OMS status not known") + "</div></td>" +
      '<td class="win">' + winCell(x) + "</td><td>" + act + "</td></tr>";
  }
  function drawTiles() {
    var c = function (k) { return k === "all" ? S.rows.length : S.rows.filter(function (x) { return x.g === k; }).length; };
    $("rnTiles").innerHTML = TILES.map(function (k) {
      var g = k === "all" ? ["All not received", "#14213D", rs(S.rows.reduce(function (a, x) { return a + x.amt; }, 0))] : G[k];
      return '<button class="rn-t' + (S.tile === k ? " on" : "") + '" data-t="' + k + '"><div class="l"><span class="d" style="background:' + g[1] + '"></span>' + g[0] + '</div><div class="n"' + (k === "urgent" && c(k) ? ' style="color:#B42318"' : "") + ">" + c(k) + '</div><div class="s">' + (k === "now" ? "waited " + S.wait + "+ days" : k === "missed" ? "past " + S.win + " days" : g[2]) + "</div></button>";
    }).join("");
  }
  function drawHero() {
    var open = S.rows.filter(function (x) { return /urgent|now|wait/.test(x.g); }), amt = open.reduce(function (a, x) { return a + x.amt; }, 0);
    var ats = accts().map(function (a) { return S.data && S.data[a] && S.data[a].meta && S.data[a].meta.at; }).filter(Boolean), at = ats.length ? Math.min.apply(null, ats) : 0;
    $("rnHeroSub").textContent = "Easy Ship + self-ship orders marked RTO / returned / lost / refunded, not yet accepted in OMS Guru · " + (S.acct === "all" ? "all 5 accounts" : acctOf(S.acct)[1]) +
      (at ? " · Amazon checked " + new Date(at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "") +
      (LIVE.omsAt ? " · OMS checked " + new Date(LIVE.omsAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : "") +
      (S.accepted ? " · " + S.accepted + " already accepted in OMS" : "");
    $("rnHeroAmt").innerHTML = "<div>" + rs(amt) + "</div><small>at risk · " + open.length + " orders</small>";
    var sw = $("rnSwCnt"); if (sw) { var u = S.rows.filter(function (x) { return x.g === "urgent" || x.g === "now"; }).length; sw.textContent = u; sw.style.display = u ? "" : "none"; }
  }
  function drawAcct() {
    $("rnAcct").innerHTML = [["all", "All"], ["es", "Easy Ship"], ["ss", "Self-ship"]].map(function (k) { return '<button class="rn-chip' + (S.kind === k[0] ? " on" : "") + '" data-kind="' + k[0] + '">' + k[1] + "</button>"; }).join("") + '<span style="width:1px;background:#E7E1D3;margin:0 4px"></span>' + [["all", "All accounts"]].concat(api().ACC.map(function (a) { return [a[0], a[1]]; })).map(function (a) { return '<button class="rn-chip' + (S.acct === a[0] ? " on" : "") + '" data-acct="' + a[0] + '">' + esc(a[1]) + "</button>"; }).join("");
  }
  function more() {
    var next = S.list.slice(S.shown, S.shown + PAGE); if (!next.length) return;
    $("rnRows").insertAdjacentHTML("beforeend", next.map(rowHtml).join("")); S.shown += next.length;
    var left = S.list.length - S.shown; $("rnMore").textContent = left > 0 ? "Loading more · " + left + " left" : S.list.length ? "✓ All " + S.list.length + " shown" : "";
  }
  function render() {
    if (!$("rnRows")) return;
    drawAcct(); drawTiles(); drawHero();
    S.list = filtered(); S.shown = 0; $("rnRows").innerHTML = ""; $("rnMore").textContent = "";
    if (!S.list.length) {
      var none = !S.rows.length;
      $("rnRows").innerHTML = '<tr><td colspan="9"><div class="rn-empty"><b>' + (none ? "Nothing missing 🎉" : "No orders here") + "</b>" +
        (none ? "Every return is accepted in OMS Guru" + (S.accepted ? " (" + S.accepted + " orders)" : "") + ". The Amazon list is refreshed once a day; new returns show here the next morning." : "Try another tile or clear the search.") + "</div></td></tr>";
    } else more();
    syncSel();
  }
  function syncSel() {
    var sel = selRows(), all = $("rnAll"), ids = S.list.map(function (x) { return x.r.o; }), n = ids.filter(function (i) { return S.sel.has(i); }).length;
    if (all) { all.checked = n > 0 && n === ids.length; all.indeterminate = n > 0 && n < ids.length; }
    $("rnBulk").classList.toggle("on", sel.length > 0);
    $("rnBN").textContent = sel.length + " selected · " + rs(sel.reduce(function (a, x) { return a + x.amt; }, 0));
  }
  function selRows() { return S.rows.filter(function (x) { return S.sel.has(x.r.o); }); }

  /* ───── actions ───── */
  function viaCourier(r) { return !r.e && r.et !== "ret"; }   // self-ship RTO / lost = courier's problem (ProShip), not SAFE-T
  function claimText(x) {
    var r = x.r;
    if (viaCourier(r)) return "AWB: " + (r.aw || "-") + " (" + (r.cr || "courier") + ")\nAmazon order: " + r.o + "\n" +
      (r.et === "rto" ? "Tracking shows this RTO as delivered back to us on " + fmtD(r.ea) + ", but the parcel has NOT reached our warehouse." :
       r.et === "lost" ? "Tracking shows this shipment as lost since " + fmtD(r.ea) + "." :
       "This RTO has been on its way back since " + fmtD(r.ea) + " and has not arrived.") +
      "\nProduct: " + (r.n || "") + (r.q > 1 ? " (qty " + r.q + ")" : "") + "\nPlease trace the parcel or reimburse " + rs(r.v || x.amt) + ".";
    return "Order ID: " + r.o + "\n" + (r.e ? "Easy Ship" : "Self-ship") + " order. " +
      (r.et === "rto" ? "Amazon marked this shipment Returned to Seller on " + fmtD(r.ea) + ", but the parcel has not reached our warehouse." :
       r.et === "lost" ? "Amazon marked this shipment Lost / Damaged on " + fmtD(r.ea) + "." :
       r.et === "way" ? "The shipment has been on its way back to us since " + fmtD(r.ea) + " and has not arrived." :
       "A refund of " + rs(r.rf) + " was given to the buyer on " + fmtD(r.ea) + ", but the returned item has not reached our warehouse.") +
      "\nProduct: " + (r.n || "") + (r.q > 1 ? " (qty " + r.q + ")" : "") + "\nPlease reimburse " + rs(x.amt) + " under SAFE-T.";
  }
  function copy(t, msg) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast(msg || "✓ Copied"); }).catch(function () { prompt("Copy this text:", t); }); }
  function save(patch, msg) { api().saveClaims(patch, msg); setTimeout(function () { build(); render(); }, 30); }
  function mark(list, st, msg) { var p = {}, by = me(), now = Date.now(); list.forEach(function (x) { p[x.r.o] = { st: st, at: now, by: by }; }); S.sel.clear(); save(p, msg); }
  function csv(list) {
    var H = ["Account", "Order ID", "Product", "Qty", "Amount", "Amazon status", "Marked by Amazon", "Days since", "OMS Guru status", "Group", "Days left to claim", "Claim by"];
    var q = function (v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var L = list.map(function (x) { var r = x.r; return [acctOf(x.acct)[1], r.o, r.n, r.q, Math.round(x.amt), (ET[r.et] || [""])[0], fmtD(r.ea), x.age, x.om || "not known", (G[x.g] || [""])[0], x.g === "way" || x.g === "raised" ? "" : x.left, fmtD(r.ea + S.win * DAY)].map(q).join(","); });
    var b = new Blob(["﻿" + [H.join(",")].concat(L).join("\n")], { type: "text/csv" }), u = URL.createObjectURL(b), a = document.createElement("a");
    a.href = u; a.download = "Easy_Ship_returns_not_received_" + new Date().toISOString().slice(0, 10) + ".csv"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
    toast("⬇ " + list.length + " orders downloaded");
  }
  function drawer(x) {
    var r = x.r, c = x.c, a = acctOf(x.acct), dr = $("pcDr"), ov = $("pcOv"); if (!dr) return;
    var btn = function (k, t, cls) { return '<button class="pc-btn ' + (cls || "sec") + '" data-d="' + k + '">' + t + "</button>"; };
    var steps = [["Ordered", fmtD(r.p)], [(ET[r.et] || [""])[0] + " (Amazon)", fmtD(r.ea)], ["OMS Guru", x.om ? x.om + " · not accepted" : "return not accepted"]];
    if (c.st && RAISED.test(c.st)) steps.push([c.st === "won" ? "Claim won" : c.st === "rejected" ? "Claim rejected" : "SAFE-T claim raised", fmtD(c.at) + (c.id ? " · ID " + c.id : "") + (c.by ? " · by " + c.by : "")]);
    var top = x.g === "urgent" || x.g === "now" ? '<div class="sec"><span class="pc-cd ' + (x.left <= 3 ? "red" : "amb") + '" style="font-size:13px;padding:8px 12px">⏰ ' + x.left + " day" + (x.left > 1 ? "s" : "") + " left · claim by " + fmtD(r.ea + S.win * DAY) + "</span></div>" :
      x.g === "wait" ? '<div class="sec"><span class="pc-cd ok" style="font-size:13px;padding:8px 12px">Check the warehouse first — claim opens in ' + (S.wait - x.age) + " day(s)</span></div>" : "";
    dr.innerHTML = '<div class="dh"><div><div class="k">' + esc(a[1]) + ' · ' + (r.e ? 'Easy Ship' : 'Self-ship' + (r.aw ? ' · AWB ' + esc(r.aw) : '')) + ' · return not received</div><h3>' + esc(r.n || "Order") + '</h3><span style="font:11.5px ui-monospace,Menlo,monospace;color:#4A5468">' + esc(r.o) + '</span></div><button class="dx" data-d="close">×</button></div><div class="db">' + top +
      '<div class="sec"><h4>What happened</h4><div class="tl">' + steps.map(function (s, i) { return '<div style="--c:' + (i === 2 ? "#A86A12" : i === 1 ? "#B42318" : "#8B909B") + '">' + esc(s[0]) + "<small>" + esc(s[1]) + "</small></div>"; }).join("") + "</div></div>" +
      '<div class="sec"><h4>Before you claim</h4><div class="chk"><div><i class="no">!</i>Check the warehouse / returns shelf for AWB or order ' + esc(r.o) + '</div><div><i class="no">!</i>If it is there: accept it in OMS Guru (or RTO Check) — it leaves this list by itself</div><div><i class="y">✓</i>If not: copy the text below and ' + (viaCourier(r) ? 'send it to ' + esc(r.cr || 'the courier') + ' / ProShip support' : 'file it in Manage SAFE-T claims') + '</div></div></div>' +
      '<div class="sec"><h4>Claim text · copy and paste</h4><div class="ct">' + esc(claimText(x)) + "</div></div>" +
      '<div class="sec"><h4>Claim ID (after filing)</h4><input class="f" id="rnClaimId" placeholder="e.g. 78530-23252-3350252" value="' + esc(c.id || "") + '"></div></div>' +
      '<div class="df">' + btn("copy", "📋 Copy claim text", "gold") + (viaCourier(r) ? btn("awb", "Copy AWB") : btn("safet", "Open SAFE-T ↗")) + btn("order", "Open order ↗") +
      (x.g === "raised" ? btn("won", "✓ Claim won") + btn("rejected", "Rejected") : btn("filed", "✓ Mark claim raised", "pri")) + btn("back", "Found / received") + btn("close", "Close") + "</div>";
    ov.classList.add("on"); dr.classList.add("on");
    dr.onclick = function (e) {
      var b = e.target.closest("[data-d]"); if (!b) return; var k = b.dataset.d, id = ($("rnClaimId") || {}).value;
      if (k === "close") { ov.classList.remove("on"); dr.classList.remove("on"); return; }
      if (k === "copy") return copy(claimText(x), "✓ Claim text copied");
      if (k === "safet") return window.open("https://sellercentral.amazon.in/safet-claims", "_blank");
      if (k === "awb") return copy(r.aw || "", "✓ AWB copied");
      if (k === "order") return window.open("https://sellercentral.amazon.in/orders-v3/order/" + r.o, "_blank");
      var p = {}; p[r.o] = { st: k === "back" ? "back" : k, at: Date.now(), by: me() }; if (id != null && id.trim()) p[r.o].id = id.trim();
      ov.classList.remove("on"); dr.classList.remove("on");
      save(p, { filed: "✓ Marked as claim raised", won: "✓ Claim won", rejected: "Marked rejected", back: "✓ Marked found — removed from the list" }[k]);
    };
  }

  /* ───── shell ───── */
  function mount() {
    var root = $("pcRoot"); if (!root || $("rnRoot")) return !!$("rnRoot");
    var st = document.createElement("style"); st.id = "rnCss"; st.textContent = css; document.head.appendChild(st);
    var top = $("pcTop");
    (top || root).insertAdjacentHTML("afterbegin", '<div class="rn-sw"><button data-sw="pay" class="on"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"M3 10h18M7 15h3\"/></svg>Payments &amp; claims</button><button data-sw="rn"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3\"/><path d=\"M12 12l8-4.5M12 12v9M12 12L4 7.5\"/></svg>Return not received <span class="c" id="rnSwCnt" style="display:none"></span></button></div>');
    root.insertAdjacentHTML("beforeend", '<div id="rnRoot"><div class="rn-card">' +
      '<div class="rn-hero"><div><b>Marked returned — not received in OMS Guru</b><p id="rnHeroSub">Loading…</p></div><div class="rn-amt" id="rnHeroAmt"></div></div>' +
      '<div class="rn-tiles" id="rnTiles"></div>' +
      '<div class="rn-tools"><label class="ap-search" style="flex:0 1 260px"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="rnQ" placeholder="Search order ID, product, ASIN…"></label>' +
      '<span id="rnAcct" style="display:flex;gap:6px;flex-wrap:wrap"></span><span style="margin-left:auto;display:flex;gap:8px"><button class="rn-btn" id="rnSet">⚙ Claim window</button><button class="rn-btn" id="rnRef">↻ Refresh</button><button class="rn-btn gold" id="rnXl">⬇ Download claim list</button></span></div>' +
      '<div class="rn-bulk" id="rnBulk"><span id="rnBN"></span><span style="margin-left:auto;display:flex;gap:8px"><button class="rn-btn" data-b="copy">📋 Copy claim texts</button><button class="rn-btn" data-b="xl">⬇ Excel</button><button class="rn-btn" data-b="found">Found / received</button><button class="rn-btn" data-b="filed">✓ Mark claim raised</button><button class="rn-btn pri" data-b="safet">Open SAFE-T in Seller Central ↗</button><button class="rn-btn" data-b="clear">×</button></span></div>' +
      '<div class="rn-scroll" id="rnScroll"><table><thead><tr><th style="width:34px"><input type="checkbox" class="cb" id="rnAll" title="Select all shown"></th><th>Order</th><th>Product</th><th class="r">Amount</th><th>Amazon status</th><th>Marked by Amazon</th><th>OMS Guru</th><th>Claim window</th><th></th></tr></thead><tbody id="rnRows"></tbody></table><div class="rn-more" id="rnMore"></div></div>' +
      '<p class="rn-rules" id="rnRules"></p></div></div>');
    rules();
    root.querySelector(".rn-sw").onclick = function (e) {
      var b = e.target.closest("[data-sw]"); if (!b) return; S.on = b.dataset.sw === "rn";
      root.querySelectorAll(".rn-sw button").forEach(function (x) { x.classList.toggle("on", x === b); }); root.classList.toggle("rn-on", S.on); document.body.classList.toggle("rn-open", S.on);
      var pb = $("pcBulk"); if (pb && S.on) pb.classList.remove("on");
      if (S.on) load(); else api().refresh();
    };
    $("rnTiles").onclick = function (e) { var t = e.target.closest("[data-t]"); if (t) { S.tile = t.dataset.t; render(); } };
    $("rnAcct").onclick = function (e) { var kd = e.target.closest("[data-kind]"); if (kd) { S.kind = kd.dataset.kind; S.sel.clear(); build(); render(); return; } var t = e.target.closest("[data-acct]"); if (t) { S.acct = t.dataset.acct; S.sel.clear(); build(); render(); } };
    $("rnQ").oninput = function (e) { S.q = e.target.value.trim().toLowerCase(); render(); };
    $("rnRef").onclick = function () { load(true); };
    $("rnXl").onclick = function () { csv(S.list); };
    $("rnSet").onclick = function () {
      var CL = api().cl(), w = prompt("SAFE-T claim window — days from the day Amazon marked the order returned / lost / refunded.\n(Sellers report 15 days for Easy Ship returns; change it if Amazon tells you otherwise.)", CL.rnWin || 15); if (w == null) return;
      var wt = prompt("Wait how many days before an order moves to \"Claim now\"? (time for the parcel to reach the warehouse)", CL.rnWait != null ? CL.rnWait : 5); if (wt == null) return;
      w = Math.max(1, Math.min(90, parseInt(w) || 15)); wt = Math.max(0, Math.min(w - 1, parseInt(wt) || 0));
      api().setCl("rnWin", w); api().setCl("rnWait", wt);
      var db = dbM(); db && db.collection("aikm_admin").doc("payClaims").set({ rnWin: w, rnWait: wt, savedAt: new Date().toISOString() }, { merge: true }).then(function () { toast("✓ Saved · window " + w + " days, wait " + wt + " days"); }).catch(function (e) { toast("⚠ Not saved — " + (e.message || e), true); });
      rules(); build(); render();
    };
    $("rnAll").onchange = function (e) { S.list.forEach(function (x) { e.target.checked ? S.sel.add(x.r.o) : S.sel.delete(x.r.o); }); $("rnRows").querySelectorAll("tr[data-id]").forEach(function (tr) { var on = S.sel.has(tr.dataset.id); tr.classList.toggle("sel", on); var c = tr.querySelector("[data-cb]"); if (c) c.checked = on; }); syncSel(); };
    $("rnRows").onclick = function (e) {
      var tr = e.target.closest("tr[data-id]"); if (!tr) return; var id = tr.dataset.id;
      if (e.target.matches("[data-cb]")) { e.target.checked ? S.sel.add(id) : S.sel.delete(id); tr.classList.toggle("sel", e.target.checked); return syncSel(); }
      var x = S.rows.find(function (y) { return y.r.o === id; }); if (x) drawer(x);
    };
    $("rnBulk").onclick = function (e) {
      var b = e.target.closest("[data-b]"); if (!b) return; var k = b.dataset.b, sel = selRows();
      if (k === "clear") { S.sel.clear(); render(); return; }
      if (k === "safet") return window.open("https://sellercentral.amazon.in/safet-claims", "_blank");
      if (k === "copy") return copy(sel.map(claimText).join("\n\n────────\n\n"), "✓ " + sel.length + " claim texts copied");
      if (k === "xl") return csv(sel);
      if (k === "filed") return mark(sel.filter(function (x) { return x.g !== "raised"; }), "filed", "✓ " + sel.length + " marked as claim raised");
      if (k === "found" && confirm(sel.length + " order(s) found in the warehouse?\nThey leave this list. Remember to accept them in OMS Guru too.")) return mark(sel, "back", "✓ " + sel.length + " marked found");
    };
    var sc = $("rnScroll"); sc.addEventListener("scroll", function () { if (sc.scrollTop + sc.clientHeight > sc.scrollHeight - 350) more(); });
    var qs = new URLSearchParams(location.search); if (qs.get("view") === "rn") root.querySelector('[data-sw="rn"]').click();
    return true;
  }
  function rules() {
    var CL = api().cl(), w = CL.rnWin || 15, wt = CL.rnWait != null ? CL.rnWait : 5;
    $("rnRules").innerHTML = "<b>How it works:</b> once a day the Amazon robot reads <b>Easy Ship</b> orders Amazon marked RTO / returned / lost / refunded, and <b>self-ship</b> orders the courier (ProShip) marked RTO delivered / lost / returning, or refunded to the buyer (last 60 days). <b>Who to claim from:</b> Easy Ship and refunded buyer returns = <b>SAFE-T</b>; self-ship RTO / lost = the <b>courier (ProShip)</b>. " +
      "Every OMS Guru sync (~10 min) tells it which returns were <b>accepted in OMS Guru</b> — accepted ones (also via RTO Check) leave this list by themselves. Not accepted for <b>" + wt + "+ days</b> → <b>Claim now</b>. " +
      "The <b>" + w + "-day claim window</b> counts from the day Amazon marked it. A Telegram message goes out each morning with the count and ₹ at risk.";
  }
  (function wait(n) { if (window.aikmPayApi && $("pcRoot") && mount()) { S.data = S.data || {}; var b = $("rnSwCnt"); api().loadClaims().then(function () { return Promise.all([loadLive()].concat(api().ACC.map(function (a) { return api().loadAcct(a[0]); }))); }).then(function (res) { var d = {}; res.slice(1).forEach(function (x, i) { d[api().ACC[i][0]] = x; }); S.data = d; build(); drawHero(); if (S.on) render(); }); return; } setTimeout(function () { wait(n + 1); }, n < 240 ? 500 : 5000); })(0);
})();

/* ===== "Payment not received · Delivered" view (owner 19 Dec 2026) - keep this block ===== */
(function () { try { if (document.getElementById("aikmPnrJs")) return;
  function add(ref) { if (document.getElementById("aikmPnrJs")) return; var s = document.createElement("script"); s.id = "aikmPnrJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/pay-not-received.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/pay-not-received.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/pay-not-received.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();
