/* ===== RTO BY COURIER (owner 31 Dec 2026, "how many shipments get RTO delivered from Amazon shipping, Xpressbees, Delhivery ... also Amazon Easy Ship").
   Button "RTO by courier" in Shipment Tracking (date-wise panel header) -> pop-up: per courier picked up / delivered / RTO on the way / RTO delivered / RTO % /
   days to come back / RTO charges / came back but not accepted in our warehouse; filters 30-60-90 days, account, ProShip-Lorrigo-Easy Ship; parcel list, copy, download.
   Data: ONE gzip doc main aikm_admin/rtoReport made 2x a day by proship.js mode rtoreport (workflow rto-report.yml) = {acc, cour, agg:[[day, acc, courier, via,
   picked up, delivered, way, back, lost]], rows:[[order, awb, courier, acc, via, day, W|B, end day, charge, accepted]]}. No buyer data.
   Loaded by the block "aikmRtoCourierJs" at the end of console/proship-tab.js. Firebase: 1 read when the window is opened (10 min cache), 0 writes. ===== */
(function () {
  if (window.__aikmRtoCourier) return; window.__aikmRtoCourier = true;
  var DAY = 864e5, WAIT = 2, ACCN = { praso: "Praso", sastastore: "Sasta Store", vishal: "Vishal", munda: "Munda", aikm: "AIKM Pharma" }, VIA = { P: "ProShip (Prozo)", L: "Lorrigo", E: "Easy Ship" };
  var R = null, META = null, at = 0, busy = false, err = "", S = { m: "c", day: "", d: 60, acc: "", via: "", c: "", v: "back", q: "", n: 200 }, F = {};
  var $ = function (id) { return document.getElementById(id); };
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function nf(n) { return Number(n || 0).toLocaleString("en-IN"); }
  function ist(ms) { return new Date(ms + 5.5 * 36e5).toISOString().slice(0, 10); }
  function dt(d) { if (!d) return "—"; var p = d.split("-"); return +p[2] + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][+p[1] - 1]; }
  function gap(a, b) { return a && b ? Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / DAY)) : null; }
  function toast(m) { var t = document.createElement("div"); t.className = "rc-toast"; t.textContent = m; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2200); }
  function load(force) {
    if (busy || (!force && at && Date.now() - at < 6e5)) return; if (typeof fbDb === "undefined" || !fbDb) { err = "Connecting…"; draw(); clearTimeout(load.t); load.t = setTimeout(function () { load(force); }, 2000); return; }
    busy = true; err = "";
    fbDb.collection("aikm_admin").doc("rtoReport").get().then(function (d) {
      if (!d.exists) { err = "The first report is being made. Open this again in about 15 minutes."; return; }
      META = d.data(); return new Response(new Blob([META.gz.toUint8Array()]).stream().pipeThrough(new DecompressionStream("gzip"))).json().then(function (j) { R = j; at = Date.now(); useAcc(); });
    }).catch(function () { err = "Could not load the report. Check the internet and press Refresh."; }).then(function () { busy = false; draw(); });
  }
  /* ACCEPTED IN OMS, LIVE (owner 31 Dec 2026, "accepted too many shipments in OMS in the last 1-2 hours, not showing accepted here"): the report is made 2x a day, so
     acceptances come from the small doc main aikm_admin/omsAccepted {m: JSON {orderId: day}, at} written by sync.js (orders up to 15 days old every 10 min, 15-60 days old
     every 30 min). 1 read when the window opens + 1 per 5 min while it is on screen. */
  var ACC = null, accAt = 0, accTry = 0;
  function useAcc() { var n = 0; if (R && ACC) R.rows.forEach(function (r) { if (r[6] === "B" && !r[9] && ACC[r[0]]) { r[9] = 1; n++; } }); return n; }
  function loadAcc() {
    if (typeof fbDb === "undefined" || !fbDb) return Promise.resolve(); accTry = Date.now();
    return fbDb.collection("aikm_admin").doc("omsAccepted").get().then(function (d) {
      if (!d.exists) return; ACC = JSON.parse(d.data().m || "{}"); accAt = d.data().at || 0; var n = useAcc(), ae = document.activeElement, m = $("rcModal");
      if (R && m && m.offsetWidth) { if (n && !(ae && m.contains(ae) && /INPUT|SELECT/.test(ae.tagName))) draw(); else subText(); }
    }).catch(function () {});
  }
  setInterval(function () { var m = $("rcModal"); if (m && m.offsetWidth && !document.hidden && Date.now() - accTry > 3e5) loadAcc(); }, 2e4);
  /* "Check OMS now": reads the accepted returns from OMS Guru (about 2 minutes), then the list updates by itself */
  var chk = 0;
  function checkOms() {
    if (typeof window.aikmGhDispatch !== "function") { loadAcc(); return; } if (chk) return; var old = accAt, n = 0; chk = 1; drawList();
    Promise.resolve(window.aikmGhDispatch("oms-returns.yml", { mode: "save" })).then(function () {
      toast("Reading OMS Guru. About 2 minutes."); var iv = setInterval(function () { loadAcc().then(function () { if (accAt !== old || ++n > 12) { clearInterval(iv); chk = 0; toast(accAt !== old ? "OMS checked. The list is up to date." : "OMS did not answer in time. Try again."); drawList(); } }); }, 3e4);
    }, function () { chk = 0; drawList(); toast("Could not start. Try again."); });
  }
  function ago(t) { var m = Math.max(0, Math.round((Date.now() - t) / 6e4)); return m < 60 ? m + " min ago" : Math.round(m / 60) + (Math.round(m / 60) === 1 ? " hour ago" : " hours ago"); }
  function subText() { var s = $("rcSub"); if (s && R) s.textContent = "All couriers. Courier report " + ago(META.at) + (accAt ? ". Accepted in OMS checked " + ago(accAt) : "") + ". " + (S.m === "d" ? "By the day the parcel was delivered or came back." : "By booking date; for Easy Ship, by order date."); }
  function from() { return ist(Date.now() - S.d * DAY); }
  function okRow(day, acc, via) { return day >= from() && (!S.acc || R.acc[acc] === S.acc) && (!S.via || via === S.via); }
  /* came back 2+ days ago (or no return date) and no record of it in OMS returns, RTO Check or Scan returns */
  function missing(r) { return r[6] === "B" && !r[9] && (!r[7] || r[7] <= ist(Date.now() - WAIT * DAY)); }
  function table() {
    var by = {};
    R.agg.forEach(function (g) { if (!okRow(g[0], g[1], g[3])) return; var n = R.cour[g[2]], t = by[n] || (by[n] = { n: n, s: 0, d: 0, w: 0, b: 0, l: 0, ds: 0, dn: 0, rc: 0, m: 0, es: g[3] === "E" }); t.s += g[4]; t.d += g[5]; t.w += g[6]; t.b += g[7]; t.l += g[8]; });
    R.rows.forEach(function (r) { if (!okRow(r[5], r[3], r[4])) return; var t = by[R.cour[r[2]]]; if (!t) return; t.rc += r[8]; if (missing(r)) t.m++; var x = r[6] === "B" ? gap(r[5], r[7]) : null; if (x != null) { t.ds += x; t.dn++; } });
    return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return (b.w + b.b) - (a.w + a.b) || b.s - a.s; });
  }
  function pct(t) { var f = t.d + t.w + t.b + t.l; return f ? (t.w + t.b) / f * 100 : null; }
  function pctTxt(t) { var p = pct(t); return p == null ? "—" : p.toFixed(1) + "%"; }
  function yday() { return ist(Date.now() - DAY); }
  function dayName(d) { return d === yday() ? "yesterday" : d === ist(Date.now()) ? "today" : dt(d); }
  /* BY DATE (owner 31 Dec 2026, "date wise like yesterday delivered"): the day the parcel was delivered to the buyer / came back to us */
  function dayTable() {
    var by = {}; (R.days || []).forEach(function (g) { if (!okRow(g[0], g[1], g[3])) return; var t = by[g[0]] || (by[g[0]] = { n: g[0], del: 0, b: 0, c: {} }), n = R.cour[g[2]]; t.del += g[4]; t.b += g[5]; if (g[5]) t.c[n] = (t.c[n] || 0) + g[5]; });
    var t0 = ist(Date.now()); if (S.day && !by[S.day] && S.day <= t0 && S.day >= from()) by[S.day] = { n: S.day, del: 0, b: 0, c: {} };
    return Object.keys(by).sort().reverse().map(function (k) { return by[k]; });
  }
  function delFrom() { return ist(META.at - 7 * DAY); }
  function dayList(day) {
    return (S.v === "del" ? R.del || [] : R.rows).filter(function (r) { return r[7] === day && r[6] !== "W" && (!S.acc || R.acc[r[3]] === S.acc) && (!S.via || r[4] === S.via) && (!S.c || R.cour[r[2]] === S.c); });
  }
  /* COLUMN FILTERS (owner 31 Dec 2026, "deploy filter option + aggregator name"): one drop-down under each list heading. F = {column: value}; they work on the
     list, Copy AWBs and Download only (not on the tables) and are cleared when a button / date / account above the list changes. */
  var COLS = [
    ["", "Tracking ID"], ["", "Order"],
    ["co", "Courier", function (r) { return R.cour[r[2]]; }],
    ["ag", "Aggregator", function (r) { return VIA[r[4]]; }],
    ["ac", "Account", function (r) { return ACCN[R.acc[r[3]]] || "—"; }],
    ["bk", "Booked", function (r) { return r[5] || ""; }, "date"],
    ["", "Courier status"],
    ["dl", "Delivered on", function (r) { return when(r); }, "typed"],
    ["lo", "Last location", function (r) { return r[11] || "Not given"; }],
    ["dy", "Days", function (r) { var g = days(r); return g == null ? "Not known" : g <= 7 ? "0–7 days" : g <= 14 ? "8–14 days" : g <= 21 ? "15–21 days" : "22+ days"; }, "days"],
    ["ch", "RTO charge", function (r) { return r[8] ? "With charge" : "No charge shown"; }],
    ["wh", "In our warehouse", function (r) { return r[6] !== "B" ? "—" : r[9] ? "Accepted" : missing(r) ? "Missing (2+ days)" : "Pending (under 2 days)"; }]
  ];
  function days(r) { return r[6] === "W" ? gap(r[5], ist(Date.now())) : gap(r[5], r[7]); }
  function pass(r, skip) { return COLS.every(function (c) { return !c[0] || c[0] === skip || F[c[0]] == null || (c[3] === "typed" ? timeOk(r, F[c[0]]) : c[2](r) === F[c[0]]); }); }
  /* DELIVERED ON = TYPED OR PASTED (owner 31 Dec 2026, "paste time manually instead of selecting"): "10:57 PM", "10 PM" (whole hour), "6 PM to 11 PM", "22:57", "30 Dec", "30 Dec, 10:57 PM".
     Half-typed text matches the start of a word of what the list shows. */
  var MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  function readTime(q) {
    var o = { d: 0, m: 0, t: null }, x = q;
    x = x.replace(/\b20\d\d-(\d\d)-(\d\d)\b/, function (a, m, d) { o.m = +m; o.d = +d; return " "; });
    x = x.replace(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](?:20)?\d\d\b|\b(\d{1,2})\/(\d{1,2})\b/, function (a, d, m, d2, m2) { o.d = +(d || d2); o.m = +(m || m2); return " "; });
    x = x.replace(/\b(\d{1,2})(?:st|nd|rd|th)?[\s\-]*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b(?:[\s\-]+20\d\d\b(?!:))?/, function (a, d, m) { o.d = +d; o.m = MON.indexOf(m) + 1; return " "; });
    var T = [], bad = false;
    x = x.replace(/\b(\d{1,2})(?:[:.](\d\d)(?::\d\d)?)?(?:\s*([ap])\.?m?\b\.?)?(?![:.\d])/g, function (a, h, m, p) { h = +h; if (h > 23 || +(m || 0) > 59 || (p && (h > 12 || !h))) bad = true; T.push({ h: h, m: m == null ? null : +m, p: p || "" }); return " "; });
    if (bad || T.length > 2 || (!T.length && !o.d) || /[^\s,\-–]/.test(x.replace(/\bto\b/g, " "))) return null;
    var mins = function (t) { return (t.p ? t.h % 12 + (t.p === "p" ? 12 : 0) : t.h) * 60 + (t.m || 0); };
    if (T.length === 2) { if (!T[0].p && T[1].p && T[0].h < 13) T[0].p = T[1].p; o.t = [[mins(T[0]), mins(T[1])]]; }
    else if (T.length) { var a = mins(T[0]), w = T[0].m == null ? 59 : 0; o.t = [[a, a + w]]; if (!T[0].p && T[0].h < 13) { a = (a + 720) % 1440; o.t.push([a, a + w]); } }
    return o;
  }
  function timeOk(r, txt) {
    var q = txt.toLowerCase().replace(/[\s\u00a0\u202f,]+/g, " ").trim(); if (!q) return true; if (!r[7]) return false;
    if ((" " + when(r).toLowerCase().replace(/,/g, "")).indexOf(" " + q) >= 0) return true;
    if (timeOk.q !== q) { timeOk.q = q; timeOk.o = readTime(q); }
    var o = timeOk.o; if (!o || (o.d && (+r[7].slice(8, 10) !== o.d || +r[7].slice(5, 7) !== o.m))) return false; if (!o.t) return true; if (!r[10]) return false;
    var n = +r[10].slice(0, 2) * 60 + +r[10].slice(3, 5); return o.t.some(function (g) { return g[0] <= g[1] ? n >= g[0] && n <= g[1] : n >= g[0] || n <= g[1]; });
  }
  function typedCell(c, B) {
    var n = {}, day = S.m === "d"; B.forEach(function (r) { if (!r[7] || !pass(r, c[0])) return; var v = day ? when(r).split(", ")[1] : dt(r[7]); if (v) n[v] = (n[v] || 0) + 1; });
    return '<th><input type="text" data-f="' + c[0] + '" list="rcTimes" autocomplete="off" class="' + (F[c[0]] != null ? "on" : "") + '" aria-label="Type or paste a time" title="Type or paste a time: 10:57 PM, 10 PM, 6 PM to 11 PM' + (day ? "" : ", 30 Dec, or 30 Dec, 10:57 PM") + '" placeholder="' + (day ? "Paste time, 10:57 PM" : "Paste date or time") + '" value="' + esc(F[c[0]] || "") + '"><datalist id="rcTimes">' +
      Object.keys(n).sort(function (a, b) { return n[b] - n[a]; }).slice(0, 40).map(function (v) { return '<option value="' + esc(v) + '">' + nf(n[v]) + (n[v] === 1 ? " parcel" : " parcels") + "</option>"; }).join("") + "</datalist></th>";
  }
  function filtered() { return Object.keys(F).length > 0; }
  function filterCell(c, B) {
    if (!c[0]) return "<th></th>"; if (c[3] === "typed") return typedCell(c, B); var n = {}; B.forEach(function (r) { if (pass(r, c[0])) { var v = c[2](r); n[v] = (n[v] || 0) + 1; } });
    if (F[c[0]] != null && !n[F[c[0]]]) n[F[c[0]]] = 0;
    var isD = function (v) { return /^\d{4}-/.test(v); }, k = Object.keys(n).sort(c[3] === "days" ? function (a, b) { return (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0); } : c[3] === "date" ? function (a, b) { return a < b ? 1 : -1; } : function (a, b) { return n[b] - n[a] || (a < b ? -1 : 1); });
    return '<th><select data-f="' + c[0] + '" class="' + (F[c[0]] != null ? "on" : "") + '" aria-label="Filter by ' + c[1] + '"><option value="">All</option>' + k.map(function (v) { return '<option value="=' + esc(v) + '"' + (F[c[0]] === v ? " selected" : "") + ">" + esc(isD(v) ? dt(v) : v || "Not known") + (F[c[0]] === v ? "" : " (" + nf(n[v]) + ")") + "</option>"; }).join("") + "</select></th>";
  }
  function list() { return base().filter(function (r) { return pass(r); }); }
  function base() {
    var q = S.q.toLowerCase().trim();
    if (S.m === "d") return dayList(S.day).filter(function (r) { return !q || (r[0] + " " + r[1]).toLowerCase().indexOf(q) >= 0; });
    return R.rows.filter(function (r) {
      if (!okRow(r[5], r[3], r[4]) || (S.c && R.cour[r[2]] !== S.c)) return false;
      if (S.v === "back" ? r[6] !== "B" : S.v === "way" ? r[6] !== "W" : !missing(r)) return false;
      return !q || (r[0] + " " + r[1]).toLowerCase().indexOf(q) >= 0;
    });
  }
  /* page = shown inside the side-menu tab "ATS RTO"; otherwise the pop-up. ONE window element, moved between the two. */
  function open(page) {
    var pan = $("tab-atsrto"); page = pan && (page === true || pan.classList.contains("active"));
    var m = $("rcModal");
    if (!m) {
      m = document.createElement("div"); m.id = "rcModal"; m.innerHTML = '<div class="rc-box" role="dialog" aria-label="ATS RTO"><div class="rc-hd"><div><h3>ATS RTO</h3><p id="rcSub"></p></div><button type="button" data-rc="go">Refresh</button><button type="button" class="x" data-rc="x" aria-label="Close">×</button></div><div class="rc-bd" id="rcBody"></div></div>';
      document.body.appendChild(m); m.addEventListener("click", click);
      m.addEventListener("change", function (e) { var fk = e.target.dataset.f; if (fk && e.target.tagName !== "SELECT") return; if (fk) { if (e.target.value) F[fk] = e.target.value.slice(1); else delete F[fk]; S.n = 200; drawList(fk); return; } if (e.target.id === "rcAcc" || e.target.id === "rcDay") F = {}; if (e.target.id === "rcAcc") { S.acc = e.target.value; S.n = 200; draw(); } if (e.target.id === "rcDay" && e.target.value) { S.day = e.target.value; S.c = ""; S.n = 200; draw(); } });
      var qt, ft; m.addEventListener("input", function (e) {
        var k = e.target.tagName === "INPUT" && e.target.dataset.f; if (k) { clearTimeout(ft); ft = setTimeout(function () { var v = e.target.value; if (!e.target.isConnected) return; if (v.trim()) F[k] = v; else delete F[k]; S.n = 200; drawList(k); }, 350); return; }
        if (e.target.id !== "rcQ") return; clearTimeout(qt); qt = setTimeout(function () { S.q = e.target.value; S.n = 200; drawList(); }, 200); });
    }
    var home = page ? pan : document.body; if (m.parentNode !== home) home.appendChild(m); m.classList.toggle("pg", !!page);
    m.style.display = "flex"; draw(); load(); if (Date.now() - accTry > 6e4) loadAcc();
  }
  function shut() { var m = $("rcModal"); if (m && !m.classList.contains("pg")) m.style.display = "none"; }
  /* SIDE MENU ITEM "ATS RTO" below RTO Check (owner 31 Dec 2026). Order in the grouped menu = GROUPS in premium-theme.js; without groups it is kept right after RTO Check here. */
  var T0 = Date.now(), tabB = null;
  function mount() {
    var bar = $("mainTabbar"), content = document.querySelector(".app-content"); if (!bar || !content) return;
    var rto = bar.querySelector('[data-tab="rto"]');
    if (tabB) { if (rto && !bar.getAttribute("data-prem-grouped") && rto.nextElementSibling !== tabB) rto.insertAdjacentElement("afterend", tabB); return; }
    if (!rto && Date.now() - T0 < 15000) return;
    var b = tabB = document.createElement("button"), p = document.createElement("div"); b.className = "tabbtn"; b.dataset.tab = "atsrto"; b.innerHTML = '<i class="ti ti-truck-delivery tab-ic"></i>ATS RTO'; b.title = "RTO parcels of every courier: which came back, when, and which are not accepted yet";
    p.id = "tab-atsrto"; p.className = "tabpanel"; content.appendChild(p); if (rto) rto.insertAdjacentElement("afterend", b); else bar.appendChild(b);
    b.addEventListener("click", function () {
      document.querySelectorAll(".tabbtn").forEach(function (x) { x.classList.remove("active"); }); document.querySelectorAll(".tabpanel").forEach(function (x) { x.classList.remove("active"); });
      document.querySelectorAll(".subtabbar").forEach(function (x) { x.style.display = "none"; });
      b.classList.add("active"); p.classList.add("active"); try { document.body.classList.remove("sidebar-open"); $("appSidebarBackdrop").classList.remove("show"); } catch (e) {}
      open(true);
    });
    if (/[?&]tab=atsrto(&|$)/.test(location.search)) setTimeout(function () { b.click(); }, 300);
  }
  function click(e) {
    if (e.target.id === "rcModal") { shut(); return; }
    var b = e.target.closest("[data-tk],[data-m],[data-day],[data-rc],[data-d],[data-via],[data-v],[data-c],[data-cp]"); if (!b) return;
    if (b.dataset.tk) { copy(b.dataset.tk, "Copied. Paste it on Amazon's page"); window.open("https://track.amazon.in/", "_blank", "noopener"); return; }
    if (b.dataset.cp) { copy(b.dataset.cp, "Copied " + b.dataset.cp); return; }
    if (b.dataset.m) { S.m = b.dataset.m; S.c = ""; S.v = "back"; if (S.m === "d" && !S.day) S.day = yday(); } else if (b.dataset.day) { S.day = b.dataset.day; S.c = ""; if (b.dataset.dv) S.v = b.dataset.dv; }
    else if (b.dataset.d) S.d = +b.dataset.d; else if (b.dataset.via != null) { S.via = b.dataset.via; S.c = ""; } else if (b.dataset.c != null) { S.c = S.c === b.dataset.c && !b.dataset.cv ? "" : b.dataset.c; if (b.dataset.cv) S.v = b.dataset.cv; } else if (b.dataset.v) S.v = b.dataset.v;
    else {
      var k = b.dataset.rc;
      if (k === "x") { shut(); return; }
      if (k === "oms") { checkOms(); return; }
      if (k === "clr") { F = {}; S.n = 200; drawList(); return; }
      if (k === "more") { S.n += 200; drawList(); return; }
      if (k === "copy") { var a = list().map(function (r) { return r[1] || r[0]; }); copy(a.join("\n"), a.length + " copied"); return; }
      if (k === "csv") { csv(); return; }
      if (k === "go") { refresh(b); return; }
    }
    F = {}; S.n = 200; draw();
  }
  function copy(t, msg) { if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast(msg); }, function () { prompt("Copy", t); }); else prompt("Copy", t); }
  /* Refresh = new report from the couriers (about 10 min), then the window loads it by itself */
  function refresh(b) {
    if (typeof window.aikmGhDispatch !== "function") { load(true); return; }
    var old = META && META.at; b.disabled = true; b.textContent = "Reading couriers…";
    Promise.resolve(window.aikmGhDispatch("rto-report.yml", {})).then(function () {
      toast("Started. New numbers in about 10 minutes."); var n = 0, iv = setInterval(function () { if (++n > 20 || (META && META.at !== old)) { clearInterval(iv); b.disabled = false; b.textContent = "Refresh"; return; } if (n > 1) load(true); }, 9e4);
    }, function () { b.disabled = false; b.textContent = "Refresh"; toast("Could not start. Try again."); });
  }
  function csv() {
    var L = list(); if (!L.length) { toast("Nothing to download"); return; }
    var q = function (v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var h = ["Order ID", "AWB", "Courier", "Aggregator", "Account", "Booked on", "Status", "Delivered / last update on", "Time", "Last location", "Days", "RTO charge", "Accepted in warehouse"];
    var t = [h.join(",")].concat(L.map(function (r) { return [r[0], r[1] ? "'" + r[1] : "", R.cour[r[2]], VIA[r[4]], ACCN[R.acc[r[3]]] || "", r[5], r[6] === "B" ? "RTO delivered" : r[6] === "D" ? "Delivered to buyer" : "RTO on the way", r[7], r[10] || "", r[11] || "", r[6] !== "W" ? gap(r[5], r[7]) : "", r[8] || "", r[6] === "D" ? "" : r[9] ? "Yes" : "No"].map(q).join(","); }));
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + t.join("\r\n")], { type: "text/csv" })); a.download = (S.v === "del" ? "Delivered " : "RTO ") + (S.c || "all couriers") + " " + (S.m === "d" ? S.day : ist(Date.now())) + ".csv"; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500);
  }
  function chip(attr, v, cur, t) { return '<button type="button" class="rc-ch' + (String(cur) === String(v) ? " on" : "") + '" data-' + attr + '="' + v + '">' + t + "</button>"; }
  function draw() {
    var body = $("rcBody"); if (!body) return; var sub = $("rcSub");
    if (!R) { sub.textContent = ""; body.innerHTML = '<div class="rc-e">' + (err || "Loading…") + "</div>"; return; }
    subText();
    if (S.m === "d") { drawDays(body); return; }
    var T = table(), tot = { s: 0, d: 0, w: 0, b: 0, l: 0, ds: 0, dn: 0, rc: 0, m: 0 }; T.forEach(function (t) { Object.keys(tot).forEach(function (k) { tot[k] += t[k]; }); });
    var row = function (t, all) {
      var c = all ? "" : esc(t.n), num = function (n, v) { return n ? '<button type="button" class="rc-n" data-c="' + c + '" data-cv="' + v + '">' + nf(n) + "</button>" : '<span class="z">0</span>'; };
      return '<tr class="' + (all ? "tot" : S.c === t.n ? "on" : "") + '"><td>' + (all ? "All couriers" : '<button type="button" class="rc-c" data-c="' + c + '">' + c + "</button>") + "</td><td>" + nf(t.s) + "</td><td>" + nf(t.d) + "</td><td>" + num(t.w, "way") + "</td><td>" + num(t.b, "back") + '</td><td class="p">' + pctTxt(t) + "</td><td>" + (t.dn ? Math.round(t.ds / t.dn) + " days" : "—") + "</td><td>" + (t.rc ? "₹" + nf(Math.round(t.rc)) : "—") + "</td><td>" + (t.m ? '<span class="r">' + num(t.m, "miss") + "</span>" : '<span class="z">0</span>') + "</td></tr>";
    };
    body.innerHTML = '<div class="rc-f">' + modes() + [30, 60, 90].map(function (d) { return chip("d", d, S.d, "Last " + d + " days"); }).join("") + '<span class="sp"></span>' + chip("via", "", S.via, "All") + ["P", "L", "E"].map(function (v) { return chip("via", v, S.via, VIA[v]); }).join("") +
      '<select id="rcAcc" aria-label="Account"><option value="">All accounts</option>' + Object.keys(ACCN).map(function (a) { return '<option value="' + a + '"' + (S.acc === a ? " selected" : "") + ">" + ACCN[a] + "</option>"; }).join("") + "</select></div>" +
      (T.length ? '<div class="rc-tw"><table class="rc-t"><thead><tr><th>Courier</th><th>Picked up</th><th>Delivered</th><th>RTO on the way</th><th>RTO delivered</th><th title="RTO out of all parcels that finished: delivered + RTO + lost. Parcels still moving are left out.">RTO %</th><th>Avg time to come back</th><th title="RTO charge given by ProShip / Lorrigo. Amazon does not give it for Easy Ship.">RTO charges</th><th title="Courier says RTO delivered 2+ days ago, but there is no record in OMS returns, RTO Check or Scan returns">Not accepted here</th></tr></thead><tbody>' + T.map(function (t) { return row(t); }).join("") + row(tot, 1) + "</tbody></table></div>" : '<div class="rc-e">No parcels in this filter.</div>') +
      '<p class="rc-h">RTO % counts finished parcels only (delivered, RTO or lost). Click a number to see those parcels.</p>' + unkNote() + '<div id="rcList"></div>'; drawList();
  }
  function unkNote() {
    if (S.via === "P" || S.via === "L" || !R.unk) return ""; var n = 0; Object.keys(R.unk).forEach(function (a) { if (!S.acc || a === S.acc) n += R.unk[a]; });
    return n > 50 ? '<p class="rc-h w">' + nf(n) + " Easy Ship orders are not counted yet. The tool is still reading their status from Amazon, so Easy Ship numbers will go up.</p>" : "";
  }
  function modes() { return '<span class="rc-sw">' + chip("m", "c", S.m, "By courier") + chip("m", "d", S.m, "By date") + "</span>"; }
  function accSel() { return '<select id="rcAcc" aria-label="Account"><option value="">All accounts</option>' + Object.keys(ACCN).map(function (a) { return '<option value="' + a + '"' + (S.acc === a ? " selected" : "") + ">" + ACCN[a] + "</option>"; }).join("") + "</select>"; }
  function drawDays(body) {
    var T = dayTable(), t0 = ist(Date.now()), cs = {}; T.forEach(function (t) { Object.keys(t.c).forEach(function (n) { cs[n] = (cs[n] || 0) + t.c[n]; }); }); cs = Object.keys(cs).sort(function (a, b) { return cs[b] - cs[a]; });
    var cell = function (n, day, v) { return n ? '<button type="button" class="rc-n" data-day="' + day + '" data-dv="' + v + '">' + nf(n) + "</button>" : '<span class="z">0</span>'; };
    body.innerHTML = '<div class="rc-f">' + modes() + chip("day", yday(), S.day, "Yesterday") + chip("day", t0, S.day, "Today") + '<input type="date" id="rcDay" aria-label="Choose a date" value="' + S.day + '" min="' + ist(Date.now() - 90 * DAY) + '" max="' + t0 + '"><span class="sp"></span>' + chip("via", "", S.via, "All") + ["P", "L", "E"].map(function (v) { return chip("via", v, S.via, VIA[v]); }).join("") + accSel() + "</div>" +
      (!R.days ? '<div class="rc-e">The date-wise report is being made. Press Refresh, or open this again in 15 minutes.</div>' : '<div id="rcList"></div><div class="rc-tw rc-days"><table class="rc-t"><thead><tr><th>Date</th><th>Delivered to buyer</th><th>RTO delivered to us</th>' + cs.map(function (n) { return "<th>" + esc(n) + " RTO</th>"; }).join("") + "</tr></thead><tbody>" + T.map(function (t) {
        return '<tr class="' + (S.day === t.n ? "on" : "") + '"><td><button type="button" class="rc-c" data-day="' + t.n + '">' + dt(t.n) + (t.n === t0 ? " (today)" : t.n === yday() ? " (yesterday)" : "") + "</button></td><td>" + (t.n >= delFrom() ? cell(t.del, t.n, "del") : nf(t.del)) + "</td><td>" + cell(t.b, t.n, "back") + "</td>" + cs.map(function (n) { return "<td>" + (t.c[n] ? nf(t.c[n]) : '<span class="z">0</span>') + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>") + '<p class="rc-h">Dates come from the courier\'s last scan. For Easy Ship, the time is Amazon\'s last update, and Amazon can send the update 1–2 days late, so a date can still go up. Easy Ship deliveries to buyers before 12 Dec 2026 are not complete.</p>';
    drawList();
  }
  /* "Yesterday" pop-up card, once a day per computer, after that day's report is made */
  function daily() {
    var t0 = ist(Date.now()); try { if (localStorage.getItem("aikm_rto_day") === t0) return; } catch (e) {}
    if ($("rcCard") || document.hidden || typeof fbDb === "undefined" || !fbDb) return;
    if (!accTry) loadAcc();
    if (!R || ist(META.at) !== t0) { if (!daily.at || Date.now() - daily.at > 30 * 6e4) { daily.at = Date.now(); load(true); } return; }
    if (!R.days) return; var y = yday(), del = 0, b = 0, by = {};
    R.days.forEach(function (g) { if (g[0] !== y) return; var n = R.cour[g[2]], t = by[n] || (by[n] = [0, 0]); del += g[4]; b += g[5]; t[0] += g[4]; t[1] += g[5]; });
    if (!del && !b) return;
    var no = R.rows.filter(function (r) { return r[6] === "B" && r[7] === y && !r[9]; }).length, c = document.createElement("div"); c.id = "rcCard"; c.setAttribute("role", "status");
    c.innerHTML = '<button type="button" class="x" data-k="ok" aria-label="Close">×</button><h4>Yesterday, ' + dt(y) + '</h4><div class="b"><button type="button" data-k="back"><b>' + nf(b) + '</b>RTO delivered to you</button><button type="button" data-k="del"><b>' + nf(del) + "</b>Delivered to buyers</button></div><table><tr><th>Courier</th><th>RTO</th><th>Buyer</th></tr>" + Object.keys(by).sort(function (p, q) { return by[q][1] - by[p][1] || by[q][0] - by[p][0]; }).map(function (n) { return "<tr><td>" + esc(n) + "</td><td>" + nf(by[n][1]) + "</td><td>" + nf(by[n][0]) + "</td></tr>"; }).join("") + "</table>" + (no ? "<p>" + nf(no) + " of the RTO parcels have no record in your warehouse yet.</p>" : "") + '<div class="f"><button type="button" class="g" data-k="back">See shipments</button><button type="button" data-k="ok">Got it</button></div>';
    c.onclick = function (e) { var k = e.target.closest("[data-k]"); if (!k) return; k = k.dataset.k; try { localStorage.setItem("aikm_rto_day", t0); } catch (x) {} c.remove(); if (k === "ok") return; S.m = "d"; S.day = y; S.v = k; S.acc = S.via = S.c = S.q = ""; F = {}; S.n = 200; open(); };
    document.body.appendChild(c);
  }
  setTimeout(daily, 9000); setInterval(daily, 6e4);
  function stat(r) { return r[6] === "B" ? '<span class="ok">RTO delivered</span>' : r[6] === "D" ? '<span class="ok">Delivered to buyer</span>' : '<span class="way">RTO on the way</span>'; }
  function when(r) { if (!r[7]) return "—"; var t = r[10] ? r[10].split(":") : null; return dt(r[7]) + (t ? ", " + ((+t[0] % 12) || 12) + ":" + t[1] + (+t[0] < 12 ? " AM" : " PM") : ""); }
  /* Amazon gives no place for Easy Ship -> button copies the tracking ID and opens Amazon's own tracking page */
  function place(r) { return r[11] ? '<span class="lc" title="' + esc(r[11]) + '">' + esc(r[11]) + "</span>" : /^Amazon/.test(R.cour[r[2]]) && r[1] ? '<button type="button" class="rc-tk" data-tk="' + esc(r[1]) + '" title="Copies the tracking ID and opens Amazon\'s tracking page. Paste it there.">Track on Amazon</button>' : "—"; }
  function drawList(fk) {
    var box = $("rcList"); if (!box) return; var ae = document.activeElement, pos = fk && ae && ae.tagName === "INPUT" && ae.dataset.f === fk ? ae.selectionStart : null, B = base(), L = list(), old = box.querySelector(".rc-tw"), sx = old ? old.scrollLeft : 0, had = document.activeElement && document.activeElement.id === "rcQ";
    var D = S.m === "d", cn = {}; if (D) { if (!R.days) return; var keep = S.c; S.c = ""; dayList(S.day).forEach(function (r) { var n = R.cour[r[2]]; cn[n] = (cn[n] || 0) + 1; }); S.c = keep; }
    if (D && S.v !== "del") S.v = "back";
    box.innerHTML = (D ? '<h4 class="rc-h4">' + nf(S.v === "del" && S.day < delFrom() ? (dayTable().filter(function (t) { return t.n === S.day; })[0] || { del: 0 }).del : B.length) + (S.v === "del" ? " delivered to buyers " : " RTO delivered to you ") + dayName(S.day) + "</h4>" : "") + '<div class="rc-f">' + (D ? chip("v", "back", S.v, "RTO delivered") + chip("v", "del", S.v, "Delivered to buyer") + Object.keys(cn).sort(function (a, b) { return cn[b] - cn[a]; }).map(function (n) { return '<button type="button" class="rc-ch s' + (S.c === n ? " on" : "") + '" data-c="' + esc(n) + '">' + esc(n) + " " + nf(cn[n]) + "</button>"; }).join("") : chip("v", "back", S.v, "RTO delivered") + chip("v", "way", S.v, "RTO on the way") + chip("v", "miss", S.v, "Not accepted here")) + (S.c && !D ? '<button type="button" class="rc-ch on" data-c="' + esc(S.c) + '" title="Show all couriers">' + esc(S.c) + " ×</button>" : "") +
      '<span class="sp"></span><input type="search" id="rcQ" placeholder="Search order or AWB" value="' + esc(S.q) + '"><button type="button" class="rc-b" data-rc="oms" title="Reads the returns accepted in OMS Guru now"' + (chk ? " disabled" : "") + '>' + (chk ? "Checking OMS…" : "Check OMS now") + '</button><button type="button" class="rc-b" data-rc="copy">Copy AWBs</button><button type="button" class="rc-b g" data-rc="csv">Download</button></div>' +
      (filtered() ? '<div class="rc-f rc-now">Showing <b>' + nf(L.length) + "</b> of " + nf(B.length) + ' <button type="button" class="rc-ch" data-rc="clr">Clear filters</button></div>' : "") +
      (B.length ? '<div class="rc-tw"><table class="rc-l"><thead><tr>' + COLS.map(function (c) { return "<th>" + (c[0] === "dl" && S.v === "way" ? "Last update" : c[1]) + "</th>"; }).join("") + '</tr><tr class="ff">' + COLS.map(function (c) { return filterCell(c, B); }).join("") + "</tr></thead><tbody>" + (L.length ? "" : '<tr><td colspan="' + COLS.length + '">No parcels match these filters.</td></tr>') + L.slice(0, S.n).map(function (r) {
        var g = days(r);
        return "<tr><td>" + (r[1] ? '<button type="button" class="rc-cp" data-cp="' + esc(r[1]) + '" title="Copy tracking ID">' + esc(r[1]) + "</button>" : '<span class="z" title="OMS Guru has no tracking ID for this order">Not in OMS</span>') + '</td><td><button type="button" class="rc-cp" data-cp="' + esc(r[0]) + '" title="Copy order ID">' + esc(r[0]) + "</button></td><td>" + esc(R.cour[r[2]]) + "</td><td>" + VIA[r[4]] + "</td><td>" + esc(ACCN[R.acc[r[3]]] || "—") + "</td><td>" + dt(r[5]) + "</td><td>" + stat(r) + "</td><td>" + when(r) + "</td><td>" + place(r) + "</td><td>" + (g == null ? "—" : g) + "</td><td>" + (r[8] ? "₹" + r[8] : "—") + "</td><td>" + (r[6] !== "B" ? "—" : r[9] ? '<span class="ok">Accepted</span>' : missing(r) ? '<span class="no" title="The courier says it was delivered to you 2 or more days ago (or gave no date), and it is still not accepted. Look for it in the warehouse, else ask the courier for proof of delivery.">Missing (2+ days)</span>' : '<span title="The courier says it was delivered to you, but it is not accepted in OMS yet. After 2 days it changes to Missing.">Pending (under 2 days)</span>') + "</td></tr>";
      }).join("") + "</tbody></table></div>" + (L.length > S.n ? '<button type="button" class="rc-b more" data-rc="more">Show 200 more (' + nf(L.length - S.n) + " left)</button>" : "") : '<div class="rc-e">' + (D && S.v === "del" && S.day < delFrom() ? "The shipment list for buyers is kept for 7 days. The count is in the table below." : "No parcels here.") + "</div>");
    if (had) { var i = $("rcQ"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
    var tw = box.querySelector(".rc-tw"); if (tw && sx) tw.scrollLeft = sx; if (fk) { var fe = box.querySelector('[data-f="' + fk + '"]'); if (fe) { fe.focus(); if (fe.tagName === "INPUT" && pos != null) fe.setSelectionRange(pos, pos); } }
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") shut(); });
  function btn() {
    if ($("rcOpen")) return; var head = document.querySelector("#ndDaysPanel .nd-days-head"); if (!head) return; var ref = $("agStuck") || $("agOpen");
    if (!ref && window.__aikmShipAging) return; var b = document.createElement("button"); b.type = "button"; b.id = "rcOpen"; b.textContent = "ATS RTO"; b.title = "How many parcels each courier returned: ProShip, Lorrigo and Amazon Easy Ship"; b.onclick = function () { open(); };
    if (ref) ref.parentNode.insertBefore(b, ref); else head.appendChild(b);
  }
  setInterval(function () { btn(); mount(); }, 1500); btn(); mount();
  var M = "html body #rcModal#rcModal ", st = document.createElement("style"); st.id = "aikmRtoCourierCss";
  st.textContent =
    "html body #rcOpen{all:unset;cursor:pointer;display:inline-flex;align-items:center;margin-left:8px;padding:6px 13px;border-radius:8px;font:600 12px Inter,Arial,sans-serif;color:#E8C877;background:#0F1E35;white-space:nowrap}html body #rcOpen:hover{background:#1C3050}" +
    "html body #rcModal{position:fixed;inset:0;z-index:1500;display:none;align-items:center;justify-content:center;padding:2vh 2vw;background:rgba(15,30,53,.55);font-family:Inter,Arial,sans-serif;color:#0F1E35}" +
    /* inside the tab: a normal page card, no dark backdrop; doubled id (M) beats the theme's table / input styles */
    "html body #rcModal#rcModal.pg{position:static;z-index:auto;padding:0;background:none;display:block}" + "html body #rcModal#rcModal.pg .rc-box{width:100%;height:auto;border-radius:16px;box-shadow:0 10px 30px -18px rgba(15,30,53,.35)}html body #rcModal#rcModal.pg .rc-bd{overflow:visible}html body #rcModal#rcModal.pg .rc-hd .x{display:none}" +
    M + "table," + M + "th," + M + "td{font-family:Inter,Arial,sans-serif;letter-spacing:0;text-transform:none}" + M + "tr{background:none}" +
    M + "*{box-sizing:border-box}" + M + "button{all:unset;box-sizing:border-box;cursor:pointer}" + M + "button:focus-visible{outline:2px solid #C9A24A;outline-offset:2px}" +
    M + ".rc-box{width:min(1480px,97vw);height:94vh;display:flex;flex-direction:column;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 30px 80px -20px rgba(0,0,0,.5)}" +
    M + ".rc-hd{display:flex;align-items:center;gap:10px;padding:16px 22px;background:#0F1E35;color:#fff}" + M + ".rc-hd>div{flex:1;min-width:0}" + M + ".rc-hd h3{margin:0;font-size:18px;font-weight:700;color:#fff}" + M + ".rc-hd p{margin:3px 0 0;font-size:12.5px;color:#B9C4D6}" +
    M + ".rc-hd button{padding:8px 14px;border-radius:9px;border:1px solid rgba(232,200,119,.5);color:#E8C877;font-size:12.5px;font-weight:600;white-space:nowrap}" + M + ".rc-hd .x{border:0;font-size:24px;padding:0 8px}" + M + "button:disabled{opacity:.6;cursor:default}" +
    M + ".rc-bd{flex:1;overflow:auto;padding:16px 22px 22px}" + M + ".rc-f{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px}" + M + ".sp{flex:1}" +
    M + ".rc-ch{padding:7px 13px;border-radius:999px;border:1px solid #E5DDC9;font-size:12.5px;font-weight:500;color:#475467;white-space:nowrap}" + M + ".rc-ch.on{background:#0F1E35;border-color:#0F1E35;color:#E8C877}" +
    M + "select," + M + "input{height:34px;padding:0 11px;border:1px solid #DCD6C8;border-radius:9px;background:#fff;color:#0F1E35;font:500 12.5px Inter,Arial}" + M + "input{width:200px}" +
    M + ".rc-b{padding:8px 14px;border-radius:9px;border:1px solid #DCD6C8;font-size:12.5px;font-weight:600;white-space:nowrap}" + M + ".rc-b.g{background:#C9A24A;border-color:#C9A24A;color:#0F1E35}" + M + ".rc-b.more{display:block;margin:14px auto;width:max-content}" +
    M + ".rc-tw{overflow-x:auto;border:1px solid #ECE6D8;border-radius:12px}" + M + "table{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}" +
    M + "th{background:#FAF8F3;padding:10px 14px;font-size:12px;font-weight:600;color:#64748B;text-align:left;white-space:nowrap}" + M + "td{padding:10px 14px;border-top:1px solid #F0EBE0;text-align:left;background:none;color:inherit;white-space:nowrap}" +
    M + ".rc-t th:not(:first-child)," + M + ".rc-t td:not(:first-child)," + M + ".rc-l th:nth-child(10)," + M + ".rc-l td:nth-child(10)," + M + ".rc-l th:nth-child(11)," + M + ".rc-l td:nth-child(11){text-align:right}" +
    M + ".rc-t tr.on td{background:#FBF4E3}" + M + ".rc-t .tot td{font-weight:700;background:#FAF8F3}" + M + ".rc-c{font-weight:600}" + M + ".rc-c:hover{text-decoration:underline}" + M + ".rc-n{font-weight:600;color:#1D4ED8;border-bottom:1px dashed #93C5FD}" + M + ".r .rc-n{color:#B42318;border-color:#F3B8B1}" + M + ".p{font-weight:700}" + M + ".z{color:#98A2B3}" +
    M + ".rc-h{margin:8px 2px 20px;font-size:12px;color:#64748B}" + M + ".rc-h.w{margin-top:-12px;color:#92400E;font-weight:500}" + M + ".rc-l{font-size:12.5px}" + M + ".rc-l th," + M + ".rc-l td{padding:9px 8px}" + M + ".rc-l .ff th{padding:0 4px 8px}" + M + ".rc-l .ff select{width:100%;min-width:76px;max-width:150px;height:30px;padding:0 6px;font-size:12px;font-weight:500}" + M + ".rc-l .ff input{width:100%;min-width:150px;height:30px;padding:0 8px;font-size:12px;font-weight:500}" + M + ".ff input.on," + M + ".ff select.on{border-color:#C9A24A;background:#FBF4E3;font-weight:700}" + M + ".rc-now{font-size:13px;color:#475467}" + M + ".rc-cp{font:500 12px ui-monospace,Menlo,monospace;color:#0F1E35}" + M + ".rc-cp:hover{color:#1D4ED8;text-decoration:underline}" + M + ".way{color:#92400E;font-weight:600}" + M + ".lc{display:inline-block;max-width:170px;overflow:hidden;text-overflow:ellipsis;vertical-align:bottom}" + M + ".rc-tk{color:#1D4ED8;font-weight:600;border-bottom:1px dashed #93C5FD}" + M + ".ok{color:#1E7A4B;font-weight:600}" + M + ".no{color:#B42318;font-weight:600}" + M + ".rc-e{padding:50px 20px;text-align:center;color:#64748B}" +
    M + ".rc-sw{display:inline-flex;gap:4px;padding:3px;border-radius:999px;background:#F3EEE1;margin-right:6px}" + M + ".rc-sw .rc-ch{border-color:transparent}" + M + ".rc-h4{margin:4px 0 12px;font-size:17px;font-weight:700;color:#0F1E35}" + M + ".rc-days{margin-top:22px}" + M + "input[type=date]{width:150px}" + M + "#rcQ{width:165px}" + M + ".rc-f .rc-b{padding:8px 11px}" + M + ".rc-l .ff th:nth-child(3) select{max-width:110px}" +
    "html body #rcCard{position:fixed;right:20px;bottom:20px;z-index:1400;width:min(360px,calc(100vw - 24px));max-height:80vh;overflow:auto;box-sizing:border-box;padding:18px;border-radius:14px;background:#fff;color:#0F1E35;border-top:4px solid #C9A24A;box-shadow:0 20px 50px -12px rgba(15,30,53,.45);font:400 13px Inter,Arial,sans-serif}" +
    "#rcCard *{box-sizing:border-box}html body #rcCard button{all:unset;box-sizing:border-box;cursor:pointer}html body #rcCard button:focus-visible{outline:2px solid #C9A24A}#rcCard h4{margin:0 24px 12px 0;font-size:16px;color:#0F1E35}html body #rcCard .x{position:absolute;right:12px;top:10px;font-size:22px;padding:0 6px;color:#64748B}" +
    "#rcCard .b{display:flex;gap:10px}html body #rcCard .b button{flex:1;padding:10px 12px;border-radius:10px;background:#FAF8F3;color:#475467;font-size:12px}#rcCard .b b{display:block;font-size:22px;color:#0F1E35}#rcCard table{width:100%;border-collapse:collapse;margin:12px 0 0;font-variant-numeric:tabular-nums}#rcCard th,#rcCard td{padding:5px 2px;text-align:right;font-size:12.5px;background:none;color:inherit;border:0;border-bottom:1px solid #F0EBE0}#rcCard th{color:#64748B;font-weight:600}#rcCard th:first-child,#rcCard td:first-child{text-align:left}" +
    "#rcCard p{margin:10px 0 0;color:#B42318;font-weight:500}#rcCard .f{display:flex;gap:8px;margin-top:14px}html body #rcCard .f button{flex:1;text-align:center;padding:9px;border-radius:9px;border:1px solid #DCD6C8;font-weight:600}html body #rcCard .f .g{background:#0F1E35;border-color:#0F1E35;color:#E8C877}" +
    ".rc-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:1700;background:#0F1E35;color:#E8C877;padding:10px 16px;border-radius:10px;font:600 13px Inter,Arial}" +
    "@media(max-width:700px){" + M + ".rc-hd," + M + ".rc-bd{padding-left:14px;padding-right:14px}" + M + ".sp{display:none}}";
  /* the console styles EVERY <button> with !important (dark box behind order IDs, owner 31 Dec 2026) -> ours must be !important too. #rcModal's own display stays free (opened / closed by script) */
  st.textContent = st.textContent.replace(/([a-z-]+:[^;{}!]+)(?=[;}])/g, "$1 !important").replace("z-index:1500 !important;display:none !important", "z-index:1500 !important;display:none");
  document.head.appendChild(st);
})();
