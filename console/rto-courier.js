/* ===== RTO BY COURIER (owner 31 Dec 2026, "how many shipments get RTO delivered from Amazon shipping, Xpressbees, Delhivery ... also Amazon Easy Ship").
   Side-menu tab ATS RTO (full screen: Parcels | By courier | By date) + button "ATS RTO" in Shipment Tracking (same screen as a pop-up). By courier: picked up / delivered / RTO on the way / RTO delivered / RTO % /
   days to come back / RTO charges / came back but not accepted in our warehouse; filters 30-60-90 days, account, ProShip-Lorrigo-Easy Ship; parcel list, copy, download.
   Data: ONE gzip doc main aikm_admin/rtoReport made 2x a day by proship.js mode rtoreport (workflow rto-report.yml) = {acc, cour, agg:[[day, acc, courier, via,
   picked up, delivered, way, back, lost]], rows:[[order, awb, courier, acc, via, day, W|B, end day, charge, accepted]]}. No buyer data.
   Loaded by the block "aikmRtoCourierJs" at the end of console/proship-tab.js. Firebase: 1 read when the window is opened (10 min cache), 0 writes. ===== */
(function () {
  if (window.__aikmRtoCourier) return; window.__aikmRtoCourier = true;
  var DAY = 864e5, WAIT = 2, ACCN = { praso: "Praso", sastastore: "Sasta Store", vishal: "Vishal", munda: "Munda", aikm: "AIKM Pharma" }, VIA = { P: "ProShip (Prozo)", L: "Lorrigo", E: "Easy Ship" };
  var R = null, META = null, at = 0, busy = false, err = "", S = { m: "p", day: "", d: 60, acc: "", via: "", c: "", v: "miss", q: "", n: 200 }, F = {};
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
      META = d.data(); return new Response(new Blob([META.gz.toUint8Array()]).stream().pipeThrough(new DecompressionStream("gzip"))).json().then(function (j) { R = j; R.cour = R.cour.map(function (n) { return n === "Amazon Shipping (ATS)" ? ATSN : n; }); at = Date.now(); useLive(); useAcc(); });
    }).catch(function () { err = "Could not load the report. Check the internet and press Refresh."; }).then(function () { busy = false; draw(); });
  }
  /* ACCEPTED IN OMS, LIVE (owner 31 Dec 2026, "accepted too many shipments in OMS in the last 1-2 hours, not showing accepted here"): the report is made 2x a day, so
     acceptances come from the small doc main aikm_admin/omsAccepted {m: JSON {orderId: day}, at} written by sync.js (orders up to 15 days old every 10 min, 15-60 days old
     every 30 min). 1 read when the window opens + 1 per 5 min while it is on screen. */
  var ACC = null, accAt = 0, accTry = 0;
  function useAcc() { var n = 0; if (R && ACC) R.rows.forEach(function (r) { if (r[6] === "B" && !r[9] && ACC[r[0]]) { r[9] = 1; n++; } }); return n; }
  /* TODAY (owner 1 Jan 2027, "can we track how many shipments will be RTO delivered today, from which account"): main aikm_admin/rtoToday {j: JSON {awb: [order, account, courier, via, booked ms, W|B, time ms,
     out-for-delivery scan ms, 1 = at Noida hub, status]}, at} written every 30 min by the ProShip sync. useLive() puts it over the 2x-a-day report: new returns, parcels that came back since, latest scans.
     Checked on 342 past returns: Xpressbees / Delhivery came back the same day as "out for delivery" 84 of 88 times; Amazon Shipping only 35 of 254 (waits at Noida for a bulk drop) -> never "today" for ATS. */
  var LIVE = null, liveAt = 0;
  function hm(ms) { return new Date(ms + 5.5 * 36e5).toISOString().slice(11, 16); }
  var ATSN = "ATS - SELF SHIP"; /* name shown for Amazon Shipping (ATS), owner 1 Jan 2027 */
  function courOf(n) { n = String(n || ""); return /amazon|\bats\b|\bamz\b/i.test(n) ? ATSN : /xpress ?bees/i.test(n) ? "Xpressbees" : /delhivery/i.test(n) ? "Delhivery" : /shadow ?fax/i.test(n) ? "Shadowfax" : n || "Not known"; }
  function ixOf(l, x) { var i = l.indexOf(x); return i < 0 ? l.push(x) - 1 : i; }
  function useLive() {
    if (!R || !LIVE) return 0; var n = 0, by = {}; R.rows.forEach(function (x) { if (x[1]) by[x[1]] = x; });
    Object.keys(LIVE).forEach(function (a) {
      var v = LIVE[a], x = by[a], d = ist(v[6]), bk = v[4] ? ist(v[4]) : ""; if (x && x[6] === "B") return;
      if (!x) { if (!bk) return; x = [v[0], a, ixOf(R.cour, courOf(v[2])), ixOf(R.acc, v[1]), v[3], bk, "W", "", 0, 0, "", "", 0, ""]; R.rows.push(x); R.agg.push([bk, x[3], x[2], v[3], 0, 0, 1, 0, 0]); n++; }
      if (v[5] === "B") { x[6] = "B"; R.agg.push([x[5], x[3], x[2], x[4], 0, 0, -1, 1, 0]); if (R.days) R.days.push([d, x[3], x[2], x[4], 0, 1]); n++; }
      if (x[7] !== d || x[10] !== hm(v[6]) || x[14] !== v[7] || x[15] !== v[8]) n++;
      x[7] = d; x[10] = hm(v[6]); x[13] = v[9]; x[14] = v[7]; x[15] = v[8];
    });
    if (n) R.rows.sort(function (x, y) { return x[5] < y[5] ? 1 : x[5] > y[5] ? -1 : 0; });
    return n;
  }
  /* one answer per parcel on its way back */
  var EXN = { today: "Coming today", hub: "In Noida, any day", way: "Still on the way", es: "No date from Amazon" };
  function exp(x) {
    if (x[6] !== "W") return ""; if (x[4] === "E") return "es"; var ats = R.cour[x[2]] === ATSN, of = x[14] ? ist(x[14]) : "";
    if (of && !ats && of === ist(Date.now())) return "today"; return of || x[15] || (x[14] == null && /noida/i.test(x[11] || "")) ? "hub" : "way";
  }
  function loadAcc() {
    if (typeof fbDb === "undefined" || !fbDb) return Promise.resolve(); accTry = Date.now(); var A = fbDb.collection("aikm_admin");
    return Promise.all([A.doc("omsAccepted").get(), A.doc("rtoToday").get().catch(function () { return { exists: false }; })]).then(function (z) {
      var d = z[0], l = z[1]; if (d.exists) { ACC = JSON.parse(d.data().m || "{}"); accAt = d.data().at || 0; } if (l.exists) { LIVE = JSON.parse(l.data().j || "{}"); liveAt = l.data().at || 0; }
      var n = useLive() + useAcc(), ae = document.activeElement, m = $("rcModal");
      if (R && m && m.offsetWidth) { if (n && !(ae && m.contains(ae) && /INPUT|SELECT/.test(ae.tagName))) { var tw = m.querySelector("#rcList .rc-tw"), y = tw ? tw.scrollTop : 0; draw(); tw = m.querySelector("#rcList .rc-tw"); if (tw) tw.scrollTop = y; } else subText(); }
    }).catch(function () {});
  }
  setInterval(function () { var m = $("rcModal"); if (m && m.offsetWidth && !document.hidden && Date.now() - accTry > 3e5) loadAcc(); }, 2e4);
  /* "Check OMS now": reads the accepted returns from OMS Guru (about 2 minutes), then the list updates by itself */
  var chk = 0;
  function checkOms() {
    if (typeof window.aikmGhDispatch !== "function") { loadAcc(); return; } if (chk) return; var old = accAt, n = 0; chk = 1; head();
    Promise.resolve(window.aikmGhDispatch("oms-returns.yml", { mode: "save" })).then(function () {
      toast("Reading OMS Guru. About 2 minutes."); var iv = setInterval(function () { loadAcc().then(function () { if (accAt !== old || ++n > 12) { clearInterval(iv); chk = 0; toast(accAt !== old ? "OMS checked. The list is up to date." : "OMS did not answer in time. Try again."); head(); } }); }, 3e4);
    }, function () { chk = 0; head(); toast("Could not start. Try again."); });
  }
  function ago(t) { var m = Math.max(0, Math.round((Date.now() - t) / 6e4)); return m < 60 ? m + " min ago" : Math.round(m / 60) + (Math.round(m / 60) === 1 ? " hour ago" : " hours ago"); }
  function subText() { var s = $("rcSub"); if (s) s.textContent = R ? "Courier status read " + ago(Math.max(META.at, liveAt)) + (accAt ? " · OMS checked " + ago(accAt) : "") : ""; }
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
  /* PARCELS SCREEN (owner 31 Dec 2026, "full screen, more premium and easy to operate for all our employees"): S.v = the box pressed. A parcel is in ONE of miss / pend / acc / way;
     back = all that came back; del = delivered to buyers (only with a day chosen, list kept 7 days). */
  function scope(r) { return (S.day ? r[7] === S.day && r[6] !== "W" : r[5] >= from()) && (!S.acc || R.acc[r[3]] === S.acc) && (!S.via || r[4] === S.via) && (!S.c || R.cour[r[2]] === S.c); }
  function state(r) { return r[6] === "W" ? "way" : r[6] === "D" ? "del" : r[9] ? "acc" : missing(r) ? "miss" : "pend"; }
  var STN = { miss: "Missing (2+ days)", pend: "Pending (under 2 days)", acc: "Accepted", way: "RTO on the way", del: "Delivered to buyer" };
  function counts() {
    var n = { miss: 0, pend: 0, acc: 0, back: 0, way: 0, del: 0 }; R.rows.forEach(function (r) { if (!scope(r)) return; var v = state(r); n[v]++; if (v !== "way") n.back++; });
    if (S.day) (R.days || []).forEach(function (g) { if (g[0] === S.day && (!S.acc || R.acc[g[1]] === S.acc) && (!S.via || g[3] === S.via) && (!S.c || R.cour[g[2]] === S.c)) n.del += g[4]; });
    return n;
  }
  /* COLUMN FILTERS (owner 31 Dec 2026, "deploy filter option + aggregator name"): one drop-down under each list heading. F = {column: value}; they work on the
     list, Copy AWBs and Download only (not on the tables) and are cleared when a button / date / account above the list changes. */
  /* the courier's own status word in plain English: RTO_IN_TRANSIT -> "RTO in transit", ReturnedToSeller -> "Returned to seller" */
  function word(s) {
    s = String(s || "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_\s-]+/g, " ").trim().toLowerCase().replace(/\bintransit\b/g, "in transit").replace(/\bofd\b/g, "out for delivery").replace(/\brto(?=[a-z])/g, "rto ");
    return s ? (s.charAt(0).toUpperCase() + s.slice(1)).replace(/\brto\b/ig, "RTO").replace(/\bndr\b/ig, "NDR") : "Not known";
  }
  var AMT = ["Above ₹1,000", "₹501–1,000", "₹201–500", "Up to ₹200", "Not known"];
  function idCell(v, what) { return '<button type="button" class="rc-cp" data-cp="' + esc(v) + '" title="Click to copy the ' + what + '">' + esc(v) + "</button>"; }
  /* [key, heading, filter value, kind ("id" = sort only), cell, right-aligned, sort value] */
  var COLS = [
    ["aw", "Tracking ID", function (r) { return r[1]; }, "id", function (r) { return r[1] ? idCell(r[1], "tracking ID") : '<span class="z" title="OMS Guru has no tracking ID for this order">Not in OMS</span>'; }],
    ["id", "Order ID", function (r) { return r[0]; }, "id", function (r) { return idCell(r[0], "order ID"); }],
    ["wh", "Status", function (r) { return STN[state(r)]; }, "", function (r) { var v = state(r); return '<span class="pl ' + v + '">' + STN[v] + "</span>"; }],
    ["cs", "AWB status", function (r) { return word(r[13]); }],
    ["am", "Order value", function (r) { var a = r[12]; return !a ? "Not known" : a <= 200 ? "Up to ₹200" : a <= 500 ? "₹201–500" : a <= 1000 ? "₹501–1,000" : "Above ₹1,000"; }, "amt", function (r) { return r[12] ? "₹" + nf(r[12]) : "—"; }, 1, function (r) { return r[12] || 0; }],
    ["dl", "Delivered on", function (r) { return when(r); }, "typed", function (r) { return when(r); }, 0, function (r) { return (r[7] || "") + (r[10] || ""); }],
    ["co", "Courier", function (r) { return R.cour[r[2]]; }],
    ["ag", "Aggregator", function (r) { return VIA[r[4]]; }],
    ["ac", "Account", function (r) { return ACCN[R.acc[r[3]]] || "—"; }],
    ["lo", "Last location", function (r) { return r[11] || "Not given"; }, "", function (r) { return place(r); }],
    ["bk", "Booked", function (r) { return r[5] || ""; }, "date", function (r) { return dt(r[5]); }],
    ["dy", "Days", function (r) { var g = days(r); return g == null ? "Not known" : g <= 7 ? "0–7 days" : g <= 14 ? "8–14 days" : g <= 21 ? "15–21 days" : "22+ days"; }, "days", function (r) { var g = days(r); return g == null ? "—" : g; }, 1, function (r) { var g = days(r); return g == null ? -1 : g; }],
    ["ch", "RTO charge", function (r) { return r[8] ? "With charge" : "No charge shown"; }, "", function (r) { return r[8] ? "₹" + r[8] : "—"; }, 1, function (r) { return r[8] || 0; }]
  ];
  function rt(c) { return c[5] ? ' class="rt"' : ""; }
  function days(r) { return r[6] === "W" ? gap(r[5], ist(Date.now())) : gap(r[5], r[7]); }
  var EXC = ["ex", "Expected", function (r) { return EXN[exp(r)] || "—"; }, "", function (r) { var e = exp(r); return e ? '<span class="pl x' + e + '">' + EXN[e] + "</span>" : "—"; }];
  function cols() { return S.v === "way" && !S.q.trim() ? COLS.slice(0, 3).concat([EXC], COLS.slice(3)) : COLS; }
  function pass(r, skip) { return cols().every(function (c) { return !c[0] || c[0] === skip || F[c[0]] == null || (c[3] === "typed" ? timeOk(r, F[c[0]]) : F[c[0]].indexOf(c[2](r)) >= 0); }); }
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
  function filtered() { return Object.keys(F).length > 0; }
  /* HEADING MENU (owner 1 Jan 2027, "make this more premium like big brands SaaS software"): one clean heading line; a click opens a small panel #rcPop with Sort + tick-box filter
     (several values at once, with counts) or the typed time box. Active filters show as chips above the list. O = open column key, S.so = [key, 1 | -1]. */
  var quiet = 0, O = "", OQ = "", FUN = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2.5 4.5h11M4.5 8h7M6.5 11.5h3"/></svg>', ARR = '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13V3M4 7l4-4 4 4"/></svg>';
  function colOf(k) { return COLS.concat([EXC]).filter(function (c) { return c[0] === k; })[0]; }
  function headCell(c) {
    var so = S.so && S.so[0] === c[0] ? S.so[1] : 0, f = F[c[0]] != null, name = c[0] === "dl" && S.v === "way" && !S.q ? "Last update" : c[1];
    return "<th" + rt(c) + (so ? ' aria-sort="' + (so > 0 ? "ascending" : "descending") + '"' : "") + '><button type="button" class="hh' + (f ? " f" : "") + (O === c[0] ? " op" : "") + '" data-h="' + c[0] + '" aria-haspopup="dialog" aria-label="' + name + ": sort" + (c[3] === "id" ? "" : " and filter") + '"><span>' + name + "</span>" + (so ? '<i class="' + (so < 0 ? "dn" : "") + '">' + ARR + "</i>" : "") + (c[3] === "id" ? "" : '<i class="fu">' + FUN + "</i>") + "</button></th>";
  }
  function opts(c, B) {
    var n = {}; B.forEach(function (r) { if (pass(r, c[0])) { var v = c[2](r); n[v] = (n[v] || 0) + 1; } }); (F[c[0]] || []).forEach(function (v) { if (!n[v]) n[v] = 0; });
    return Object.keys(n).sort(c[3] === "amt" ? function (a, b) { return AMT.indexOf(a) - AMT.indexOf(b); } : c[3] === "days" ? function (a, b) { return (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0); } : c[3] === "date" ? function (a, b) { return a < b ? 1 : -1; } : function (a, b) { return n[b] - n[a] || (a < b ? -1 : 1); }).map(function (v) { return [v, n[v]]; });
  }
  function label(v) { return /^\d{4}-/.test(v) ? dt(v) : v || "Not known"; }
  function popBody() {
    var c = colOf(O), B = base(), day = !!S.day && !S.q, L;
    if (c[3] === "id") return "";
    if (c[3] === "typed") { var n = {}; B.forEach(function (r) { if (!r[7] || !pass(r, c[0])) return; var v = day ? when(r).split(", ")[1] : dt(r[7]); if (v) n[v] = (n[v] || 0) + 1; }); L = Object.keys(n).sort(function (a, b) { return n[b] - n[a]; }).slice(0, 30).map(function (v) { return [v, n[v]]; });
      return L.map(function (x) { return '<button type="button" class="o" data-t="' + esc(x[0]) + '"><span>' + esc(x[0]) + "</span><b>" + nf(x[1]) + "</b></button>"; }).join(""); }
    var q = OQ.toLowerCase().trim(); L = opts(c, B).filter(function (x) { return !q || label(x[0]).toLowerCase().indexOf(q) >= 0; });
    return L.map(function (x) { return '<label class="o"><input type="checkbox" value="' + esc(x[0]) + '"' + ((F[c[0]] || []).indexOf(x[0]) >= 0 ? " checked" : "") + "><span>" + esc(label(x[0])) + "</span><b>" + nf(x[1]) + "</b></label>"; }).join("") || '<p class="no">Nothing found</p>';
  }
  function sortWords(c) { return c[3] === "amt" || c[0] === "ch" || c[3] === "days" ? ["Low to high", "High to low"] : c[3] === "typed" || c[3] === "date" ? ["Oldest first", "Newest first"] : ["A to Z", "Z to A"]; }
  function closePop(back) { var p = $("rcPop"), k = O; if (!p) return; p.remove(); O = OQ = ""; var b = document.querySelector('#rcList [data-h="' + k + '"]'); if (b) { b.classList.remove("op"); if (back) b.focus({ preventScroll: true }); } }
  function openPop(b) {
    var k = b.dataset.h, was = O; closePop(); if (was === k) return; O = k; b.classList.add("op");
    var c = colOf(k), w = sortWords(c), p = document.createElement("div"), day = !!S.day && !S.q, many = c[3] !== "typed" && c[3] !== "id" && opts(c, base()).length > 7; p.id = "rcPop"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", c[1]);
    p.innerHTML = '<div class="so">' + [1, -1].map(function (d, i) { return '<button type="button" data-s="' + d + '" class="' + (S.so && S.so[0] === k && S.so[1] === d ? "on" : "") + '"><i class="' + (d < 0 ? "dn" : "") + '">' + ARR + "</i>" + w[i] + "</button>"; }).join("") + "</div>" +
      (c[3] === "id" ? "" : (c[3] === "typed" ? '<input type="text" id="rcPq" autocomplete="off" aria-label="Type or paste a time" placeholder="' + (day ? "Type or paste a time" : "Type or paste a date or time") + '" value="' + esc(F[k] || "") + '"><p class="tip">' + (day ? "10:57 PM, 10 PM or 6 PM to 11 PM" : "30 Dec, 10:57 PM or 6 PM to 11 PM") + "</p>" : many ? '<input type="search" id="rcPq" autocomplete="off" placeholder="Search" aria-label="Search ' + esc(c[1]) + '">' : "") + '<div class="ol">' + popBody() + '</div><div class="ft"><button type="button" data-p="clr">Clear</button><button type="button" class="g" data-p="ok">Done</button></div>');
    document.body.appendChild(p); var a = b.closest("th").getBoundingClientRect(), W = p.offsetWidth, H = p.offsetHeight, x = c[5] ? a.right - W : a.left;
    p.style.left = Math.max(10, Math.min(x, innerWidth - W - 10)) + "px"; p.style.top = Math.max(10, Math.min(a.bottom + 6, innerHeight - H - 10)) + "px";
    var redo = function () { S.n = 200; drawList(); };
    p.addEventListener("click", function (e) {
      var t = e.target.closest("button"); if (!t) return;
      if (t.dataset.s) { var d = +t.dataset.s; S.so = S.so && S.so[0] === k && S.so[1] === d ? null : [k, d]; closePop(true); redo(); }
      else if (t.dataset.t) { F[k] = t.dataset.t; closePop(true); redo(); }
      else if (t.dataset.p === "clr") { delete F[k]; closePop(true); redo(); } else if (t.dataset.p === "ok") closePop(true);
    });
    p.addEventListener("change", function (e) { if (e.target.type !== "checkbox") return; var v = e.target.value, l = (F[k] || []).filter(function (x) { return x !== v; }); if (e.target.checked) l.push(v); if (l.length) F[k] = l; else delete F[k]; redo(); });
    var ti; p.addEventListener("input", function (e) { if (e.target.id !== "rcPq") return; clearTimeout(ti); ti = setTimeout(function () { if (O !== k) return; if (c[3] === "typed") { var v = e.target.value; if (v.trim()) F[k] = v; else delete F[k]; redo(); } else { OQ = e.target.value; p.querySelector(".ol").innerHTML = popBody(); } }, c[3] === "typed" ? 350 : 120); });
    p.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.id === "rcPq") { if (c[3] === "typed") { var v = e.target.value; if (v.trim()) F[k] = v; else delete F[k]; redo(); } closePop(true); } });
    var f = innerWidth > 900 && $("rcPq"); if (f) f.focus();
  }
  document.addEventListener("mousedown", function (e) { if (O && !e.target.closest("#rcPop") && !e.target.closest("#rcList [data-h]")) closePop(); });
  window.addEventListener("resize", function () { if (innerWidth > 900) closePop(); });
  document.addEventListener("scroll", function (e) { if (O && innerWidth > 900 && Date.now() - quiet > 500 && !(e.target.closest && e.target.closest("#rcPop"))) closePop(); }, true);
  function chips() {
    return Object.keys(F).map(function (k) { var c = colOf(k), v = F[k], t = c[3] === "typed" ? v : v.length > 2 ? v.length + " selected" : v.map(label).join(", "); return '<span class="fc"><em>' + c[1] + "</em>" + esc(t) + '<button type="button" data-fx="' + k + '" aria-label="Remove filter ' + c[1] + '">×</button></span>'; }).join("");
  }
  function list() {
    var L = base().filter(function (r) { return pass(r); }), so = S.so, c = so && colOf(so[0]); if (!c) return L; var g = c[6] || c[2];
    return L.map(function (r, i) { return [g(r), i, r]; }).sort(function (a, b) { return (a[0] < b[0] ? -so[1] : a[0] > b[0] ? so[1] : 0) || a[1] - b[1]; }).map(function (x) { return x[2]; });
  }
  /* search looks at EVERY parcel (all dates, accounts and boxes), so staff can type or scan the parcel in their hand */
  function base() {
    var q = S.q.toLowerCase().trim(); if (q) return R.rows.concat(R.del || []).filter(function (r) { return (r[0] + " " + r[1]).toLowerCase().indexOf(q) >= 0; });
    return (S.v === "del" ? R.del || [] : R.rows).filter(function (r) { return scope(r) && (S.v === "back" ? r[6] === "B" : state(r) === S.v); });
  }
  /* page = shown inside the side-menu tab "ATS RTO"; otherwise the pop-up. ONE window element, moved between the two. */
  function open(page) {
    var pan = $("tab-atsrto"); page = pan && (page === true || pan.classList.contains("active"));
    var m = $("rcModal");
    if (!m) {
      m = document.createElement("div"); m.id = "rcModal"; m.innerHTML = '<div class="rc-box" role="dialog" aria-label="ATS RTO"><div class="rc-hd"><div class="tt"><h3>ATS RTO</h3><p id="rcSub"></p></div><div class="rc-nav" id="rcNav"></div><div class="rt" id="rcTop"><button type="button" class="ol" data-rc="go" title="Reads the courier status of every parcel again. About 10 minutes.">Update courier status</button><button type="button" class="gd" data-rc="oms" title="Reads the returns accepted in OMS Guru now. About 2 minutes.">Check OMS now</button><button type="button" class="x" data-rc="x" aria-label="Close">×</button></div></div><div class="rc-bd" id="rcBody"></div></div>';
      document.body.appendChild(m); m.addEventListener("click", click);
      m.addEventListener("change", function (e) { var id = e.target.id, v = e.target.value; if (id === "rcAcc") S.acc = v; else if (id === "rcPer") S.d = +v; else if (id === "rcDay" && v) setDay(v); else return; F = {}; S.n = 200; draw(); });
      var qt; m.addEventListener("input", function (e) {
        if (e.target.id !== "rcQ") return; clearTimeout(qt); qt = setTimeout(function () { S.q = e.target.value; F = {}; S.n = 200; drawList(); }, 200); });
    }
    var home = page ? pan : document.body; if (m.parentNode !== home) home.appendChild(m); m.classList.toggle("pg", !!page);
    m.style.display = page ? "block" : "flex"; draw(); load(); fit(); if (Date.now() - accTry > 6e4) loadAcc();
  }
  /* FULL SCREEN: inside the tab the card runs from under the console header to the bottom of the window; the list scrolls inside it (phones: normal page scroll) */
  function fit() {
    var m = $("rcModal"); if (!m || !m.offsetWidth) return; var b = m.firstChild, h = "";
    if (m.classList.contains("pg") && window.innerWidth > 900) h = Math.max(480, Math.round(window.innerHeight - b.getBoundingClientRect().top - window.scrollY - 10)) + "px";
    if (b.style.getPropertyValue("--rcH") !== h) b.style.setProperty("--rcH", h);
  }
  window.addEventListener("resize", fit); setInterval(fit, 1000);
  function setDay(d) { S.day = d; if (d && (S.v === "way" || (S.v === "miss" && d > ist(Date.now() - WAIT * DAY)))) S.v = "back"; if (!d && S.v === "del") S.v = "back"; }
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
    var b = e.target.closest("[data-tk],[data-m],[data-day],[data-rc],[data-d],[data-via],[data-v],[data-c],[data-cp],[data-h],[data-fx],[data-ta],[data-ot]"); if (!b) return;
    if (b.dataset.ot) { otpClick(b); return; }
    if (b.dataset.h) { openPop(b); return; }
    if (b.dataset.fx) { delete F[b.dataset.fx]; S.n = 200; drawList(); return; }
    if (b.dataset.tk) { copy(b.dataset.tk, "Copied. Paste it on Amazon's page"); window.open("https://track.amazon.in/", "_blank", "noopener"); return; }
    if (b.dataset.cp) { copy(b.dataset.cp, "Copied " + b.dataset.cp); return; }
    var o = b.dataset;
    if (o.m) { if (S.ft) { S.acc = ""; S.d = 60; S.ft = 0; } S.m = o.m; S.c = S.via = S.day = S.q = ""; S.v = "miss"; }
    else if (o.day != null) { setDay(o.day); if (o.dv) { S.v = o.dv; S.m = "p"; S.c = ""; } S.q = ""; }
    else if (o.d) S.d = +o.d; else if (o.via != null) S.via = o.via;
    else if (o.c != null) { S.c = o.c; if (o.cv) { S.v = o.cv; S.m = "p"; S.day = ""; } S.q = ""; }
    else if (o.ta != null) { S.m = "p"; S.d = 90; S.ft = 1; S.acc = o.ta; S.c = S.via = S.q = S.day = ""; if (o.te === "came") { S.day = ist(Date.now()); S.v = "back"; } else S.v = "way"; F = {}; if (EXN[o.te]) F.ex = [EXN[o.te]]; S.n = 200; draw(); return; }
    else if (o.v) { S.v = o.v; S.q = ""; }
    else {
      var k = b.dataset.rc;
      if (k === "x") { shut(); return; }
      if (k === "oms") { checkOms(); return; }
      if (k === "cq") { S.q = ""; F = {}; S.n = 200; $("rcQ").value = ""; drawList(); $("rcQ").focus(); return; }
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
      toast("Started. New numbers in about 10 minutes."); var n = 0, iv = setInterval(function () { if (++n > 20 || (META && META.at !== old)) { clearInterval(iv); b.disabled = false; b.textContent = "Update courier status"; return; } if (n > 1) load(true); }, 9e4);
    }, function () { b.disabled = false; b.textContent = "Update courier status"; toast("Could not start. Try again."); });
  }
  function csv() {
    var L = list(); if (!L.length) { toast("Nothing to download"); return; }
    var q = function (v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var h = ["Order ID", "AWB", "Courier", "Aggregator", "Account", "Order value", "Booked on", "Status", "AWB status (courier)", "Delivered / last update on", "Time", "Last location", "Days", "RTO charge", "Accepted in warehouse"];
    var t = [h.join(",")].concat(L.map(function (r) { return [r[0], r[1] ? "'" + r[1] : "", R.cour[r[2]], VIA[r[4]], ACCN[R.acc[r[3]]] || "", r[12] || "", r[5], r[6] === "B" ? STN[state(r)] : r[6] === "D" ? "Delivered to buyer" : "RTO on the way", r[13] ? word(r[13]) : "", r[7], r[10] || "", r[11] || "", r[6] !== "W" ? gap(r[5], r[7]) : "", r[8] || "", r[6] === "D" ? "" : r[9] ? "Yes" : "No"].map(q).join(","); }));
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + t.join("\r\n")], { type: "text/csv" })); a.download = "RTO " + (S.q ? "search" : { miss: "missing", pend: "pending", acc: "accepted", way: "on the way", back: "all came back", del: "delivered to buyers" }[S.v]) + " " + (S.c ? S.c + " " : "") + (S.day || ist(Date.now())) + ".csv"; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500);
  }
  function chip(attr, v, cur, t) { return '<button type="button" class="rc-ch' + (String(cur) === String(v) ? " on" : "") + '" data-' + attr + '="' + v + '">' + t + "</button>"; }
  function head() {
    var n = $("rcNav"); if (!n) return; n.innerHTML = [["t", "Today"], ["o", "Return OTP"], ["p", "Parcels"], ["c", "By courier"], ["d", "By date"]].map(function (x) { return '<button type="button" data-m="' + x[0] + '" class="' + (S.m === x[0] ? "on" : "") + '">' + x[1] + "</button>"; }).join("");
    var b = $("rcTop").querySelector("[data-rc=oms]"); b.disabled = !!chk; b.textContent = chk ? "Checking OMS…" : "Check OMS now"; subText();
  }
  function perSel() { return '<select id="rcPer" aria-label="Booked in the last">' + [30, 60, 90].map(function (d) { return '<option value="' + d + '"' + (S.d === d ? " selected" : "") + ">Booked in last " + d + " days</option>"; }).join("") + "</select>"; }
  function viaChips() { return chip("via", "", S.via, "All") + ["P", "L", "E"].map(function (v) { return chip("via", v, S.via, VIA[v]); }).join(""); }
  function draw() {
    var body = $("rcBody"); if (!body) return; head();
    if (S.m === "o") { drawOtp(body); return; }
    if (!R) { body.innerHTML = '<div class="rc-e">' + (err || "Loading…") + "</div>"; return; }
    if (S.m === "t") { drawToday(body); return; } if (S.m === "d") { drawDays(body); return; } if (S.m === "p") { drawParcels(body); return; }
    var T = table(), tot = { s: 0, d: 0, w: 0, b: 0, l: 0, ds: 0, dn: 0, rc: 0, m: 0 }; T.forEach(function (t) { Object.keys(tot).forEach(function (k) { tot[k] += t[k]; }); });
    var row = function (t, all) {
      var c = all ? "" : esc(t.n), num = function (n, v) { return n ? '<button type="button" class="rc-n" data-c="' + c + '" data-cv="' + v + '">' + nf(n) + "</button>" : '<span class="z">0</span>'; };
      return '<tr class="' + (all ? "tot" : "") + '"><td>' + (all ? "All couriers" : '<button type="button" class="rc-c" data-c="' + c + '" data-cv="back">' + c + "</button>") + "</td><td>" + nf(t.s) + "</td><td>" + nf(t.d) + "</td><td>" + num(t.w, "way") + "</td><td>" + num(t.b, "back") + '</td><td class="p">' + pctTxt(t) + "</td><td>" + (t.dn ? Math.round(t.ds / t.dn) + " days" : "—") + "</td><td>" + (t.rc ? "₹" + nf(Math.round(t.rc)) : "—") + "</td><td>" + (t.m ? '<span class="r">' + num(t.m, "miss") + "</span>" : '<span class="z">0</span>') + "</td></tr>";
    };
    body.innerHTML = '<div class="rc-f">' + perSel() + accSel() + '<span class="sp"></span>' + viaChips() + "</div>" +
      (T.length ? '<div class="rc-tw"><table class="rc-t"><thead><tr><th>Courier</th><th>Picked up</th><th>Delivered</th><th>RTO on the way</th><th>RTO delivered</th><th title="RTO out of all parcels that finished: delivered + RTO + lost. Parcels still moving are left out.">RTO %</th><th>Avg time to come back</th><th title="RTO charge given by ProShip / Lorrigo. Amazon does not give it for Easy Ship.">RTO charges</th><th title="Courier says RTO delivered 2+ days ago, but it is not accepted in OMS, RTO Check or Scan returns">Missing (2+ days)</th></tr></thead><tbody>' + T.map(function (t) { return row(t); }).join("") + row(tot, 1) + "</tbody></table></div>" : '<div class="rc-e">No parcels in this filter.</div>') +
      '<p class="rc-h">Click a blue number to see those parcels. RTO % counts finished parcels only (delivered, RTO or lost).</p>' + unkNote();
  }
  function drawParcels(body) {
    var t0 = ist(Date.now()), y = yday(), n = counts(), tile = function (v, name, note) { return '<button type="button" class="tl ' + v + (S.v === v ? " on" : "") + '" data-v="' + v + '" aria-pressed="' + (S.v === v) + '" title="' + note + '"><span>' + name + "</span><b>" + nf(n[v]) + "</b><small>" + note + "</small></button>"; };
    body.innerHTML = '<div class="rc-f"><input type="search" id="rcQ" autocomplete="off" aria-label="Search any parcel" placeholder="Scan or type tracking ID / order ID" value="' + esc(S.q) + '"><span class="rc-lb">Came back on</span>' + chip("day", "", S.day, "All dates") + chip("day", t0, S.day, "Today") + chip("day", y, S.day, "Yesterday") + '<input type="date" id="rcDay" class="' + (S.day && S.day !== y && S.day !== t0 ? "on" : "") + '" aria-label="Choose a date" value="' + S.day + '" min="' + ist(Date.now() - 90 * DAY) + '" max="' + t0 + '">' +
      (S.c ? '<button type="button" class="rc-ch on" data-c="" title="Show all couriers">' + esc(S.c) + " ×</button>" : "") + (S.via ? '<button type="button" class="rc-ch on" data-via="" title="Show all">' + VIA[S.via] + " ×</button>" : "") + '<span class="sp"></span>' + (S.day ? "" : perSel()) + accSel() + "</div>" +
      '<div class="rc-tl">' + tile("miss", "Missing (2+ days)", "Find these first") + tile("pend", "Pending (under 2 days)", "Accept in OMS") + tile("acc", "Accepted", "Done") + tile("back", "All that came back", "All 3 together") + (S.day ? tile("del", "Delivered to buyers", "Nothing to do") : tile("way", "RTO on the way", "Coming back to us")) + '</div><div id="rcList"></div>'; drawList();
  }
  function unkNote() {
    if (S.via === "P" || S.via === "L" || !R.unk) return ""; var n = 0; Object.keys(R.unk).forEach(function (a) { if (!S.acc || a === S.acc) n += R.unk[a]; });
    return n > 50 ? '<p class="rc-h w">' + nf(n) + " Easy Ship orders are not counted yet. The tool is still reading their status from Amazon, so Easy Ship numbers will go up.</p>" : "";
  }
  function accSel() { return '<select id="rcAcc" aria-label="Account"><option value="">All accounts</option>' + Object.keys(ACCN).map(function (a) { return '<option value="' + a + '"' + (S.acc === a ? " selected" : "") + ">" + ACCN[a] + "</option>"; }).join("") + "</select>"; }
  function drawToday(body) {
    var t0 = ist(Date.now()), by = {}, K = ["today", "hub", "came", "way", "es"], tot = { came: 0, today: 0, hub: 0, way: 0, es: 0, v: 0 }, blank = function () { return { came: 0, today: 0, hub: 0, way: 0, es: 0, v: 0 }; };
    Object.keys(ACCN).forEach(function (a) { by[a] = blank(); });
    R.rows.forEach(function (x) { var k = x[6] === "B" ? (x[7] === t0 ? "came" : "") : exp(x); if (!k) return; var a = R.acc[x[3]], t = by[a] || (by[a] = blank()); t[k]++; tot[k]++; if (k === "today" || k === "hub") { t.v += x[12] || 0; tot.v += x[12] || 0; } });
    var num = function (n, a, k) { return n ? '<button type="button" class="rc-n" data-ta="' + a + '" data-te="' + k + '">' + nf(n) + "</button>" : '<span class="z">0</span>'; };
    var tile = function (k, cl, name, note) { return '<button type="button" class="tl ' + cl + '" data-ta="" data-te="' + k + '" title="' + note + '"><span>' + name + "</span><b>" + nf(tot[k]) + "</b><small>" + note + "</small></button>"; };
    var row = function (a, t, all) { return '<tr class="' + (all ? "tot" : "") + '"><td>' + (all ? "All accounts" : esc(ACCN[a] || "Account not known")) + "</td>" + K.map(function (k) { return "<td>" + (k === "today" && t[k] ? "<strong>" + num(t[k], a, k) + "</strong>" : num(t[k], a, k)) + "</td>"; }).join("") + "<td>" + (t.v ? "₹" + nf(Math.round(t.v)) : "—") + "</td></tr>"; };
    body.innerHTML = '<div class="rc-tl">' + tile("today", "acc", "Coming today", "Out for delivery to us") + tile("hub", "pend", "In Noida, any day", "Near us, no fixed day") + tile("came", "back", "Came back today", "Accept these in OMS") + tile("way", "way", "Still on the way", "Not in Noida yet") + tile("es", "way", "Easy Ship returning", "No date from Amazon") + "</div>" +
      '<div class="rc-tw"><table class="rc-t"><thead><tr><th>Account</th><th>Coming today</th><th>In Noida, any day</th><th>Came back today</th><th>Still on the way</th><th>Easy Ship returning</th><th title="Order value of the parcels coming today or waiting in Noida">Value close to us</th></tr></thead><tbody>' + Object.keys(by).filter(function (a) { return ACCN[a] || K.some(function (k) { return by[a][k]; }); }).map(function (a) { return row(a === "?" ? "?" : a, by[a]); }).join("") + row("", tot, 1) + "</tbody></table></div>" +
      '<p class="rc-h"><b>Coming today</b> = Xpressbees, Delhivery and other couriers that scanned the parcel "out for delivery" to us today. Past returns: 84 of 88 came the same day. <b>In Noida</b> = reached the Noida hub. ATS - SELF SHIP keeps parcels there and brings them together, so the day is not fixed. The list is read again every 30 minutes; couriers usually scan in the morning.</p>';
  }
  function drawDays(body) {
    var T = dayTable(), t0 = ist(Date.now()), cs = {}; T.forEach(function (t) { Object.keys(t.c).forEach(function (n) { cs[n] = (cs[n] || 0) + t.c[n]; }); }); cs = Object.keys(cs).sort(function (a, b) { return cs[b] - cs[a]; });
    var cell = function (n, day, v) { return n ? '<button type="button" class="rc-n" data-day="' + day + '" data-dv="' + v + '">' + nf(n) + "</button>" : '<span class="z">0</span>'; };
    /* COMPACT (owner 1 Jan 2027, "too much blank space"): short rows, and on a wide screen the dates sit in 2 tables side by side */
    var part = function (P) { return '<div class="rc-tw"><table class="rc-t sm"><thead><tr><th>Date</th><th>Delivered to buyer</th><th>RTO delivered to us</th>' + cs.map(function (n) { return '<th title="' + esc(n) + ' RTO delivered to us">' + esc(n) + "</th>"; }).join("") + "</tr></thead><tbody>" + P.map(function (t) {
      return '<tr><td><button type="button" class="rc-c" data-day="' + t.n + '" data-dv="back">' + dt(t.n) + (t.n === t0 ? " (today)" : t.n === yday() ? " (yesterday)" : "") + "</button></td><td>" + (t.n >= delFrom() ? cell(t.del, t.n, "del") : nf(t.del)) + "</td><td>" + cell(t.b, t.n, "back") + "</td>" + cs.map(function (n) { return "<td>" + (t.c[n] ? nf(t.c[n]) : '<span class="z">0</span>') + "</td>"; }).join("") + "</tr>";
    }).join("") + "</tbody></table></div>"; };
    var two = body.clientWidth >= 1180 && T.length > 12, h = Math.ceil(T.length / 2);
    body.innerHTML = '<div class="rc-f">' + accSel() + '<span class="sp"></span>' + viaChips() + "</div>" +
      (!R.days ? '<div class="rc-e">The date-wise report is being made. Open this again in 15 minutes.</div>' : two ? '<div class="rc-2">' + part(T.slice(0, h)) + part(T.slice(h)) + "</div>" : part(T)) +
      '<p class="rc-h">Click a blue number to see those parcels. The courier columns show RTO delivered to us. Easy Ship dates can come 1–2 days late. Easy Ship deliveries to buyers before 12 Dec 2026 are not complete.</p>';
  }
  /* RETURN OTP (owner 1 Jan 2027, "deploy return OTP that we need to share with delivery boy"). No courier API gives it to us (checked ProShip + Lorrigo fields); Amazon Shipping emails it to the seller.
     Each Gmail that gets those emails runs tools/return-otp-mail.gs (Google Apps Script web app). This page asks it live (aikm-auth.js adds the staff sign-in). The OTP is never saved anywhere.
     Links: main aikm_admin/otpMail {links: [{u, at}]}. 1 read when the view opens; Gmail is asked every 60 s only while the view is on screen. */
  var OL = null, OD = {}, otpAt = 0, otpBusy = 0, otpAdd = 0, GS = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,}\/exec$/;
  function otpOn() { var m = $("rcModal"); return S.m === "o" && m && m.offsetWidth && !document.hidden; }
  function otpRef() { return fbDb.collection("aikm_admin").doc("otpMail"); }
  function otpDraw() { if (otpOn() && !(document.activeElement && document.activeElement.id === "rcOl")) drawOtp($("rcBody")); }
  function otpAsk(u) {
    return fetch(u, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ a: "otp" }) }).then(function (r) { return r.json(); })
      .then(function (j) { return j && j.ok && Array.isArray(j.list) ? j : { err: String(j && j.error || "No answer") }; }, function () { return { err: "No answer from Google. Check the link and that access is set to Anyone." }; });
  }
  function otpLoad() {
    if (otpBusy || typeof fbDb === "undefined" || !fbDb) return Promise.resolve(); otpBusy = 1;
    return (OL ? Promise.resolve() : otpRef().get().then(function (d) { OL = ((d.exists && d.data().links) || []).filter(function (l) { return l && GS.test(l.u); }); }))
      .then(function () { return Promise.all(OL.map(function (l) { return otpAsk(l.u).then(function (j) { OD[l.u] = j; }); })); })
      .catch(function () {}).then(function () { otpBusy = 0; otpAt = Date.now(); otpDraw(); });
  }
  setInterval(function () { if (otpOn() && Date.now() - otpAt > 6e4) otpLoad(); }, 5e3);
  function clock(ms) { var t = hm(ms).split(":"); return ((+t[0] % 12) || 12) + ":" + t[1] + (+t[0] < 12 ? " AM" : " PM"); }
  function drawOtp(body) {
    if (!otpAt && !otpBusy) otpLoad();
    if (!OL) { body.innerHTML = '<div class="rc-e">Loading…</div>'; return; }
    var C = [], t0 = ist(Date.now()), op = {}; body.querySelectorAll("details[open]").forEach(function (d) { op[d.dataset.k] = 1; });
    OL.forEach(function (l) { var j = OD[l.u]; if (j && j.list) j.list.forEach(function (x) { C.push([x, j.mail]); }); }); C.sort(function (a, b) { return b[0].t - a[0].t; });
    var card = function (c) {
      var x = c[0], o = String(x.otp).replace(/\D/g, ""), all = x.p.length && x.got >= x.p.length, k = o + x.who, am = x.src !== "Flipkart", ph = String(x.ph || "").replace(/[^\d+]/g, "");
      return '<div class="oc' + (all ? " dn" : "") + '"><div class="ot"><span>' + (am ? "Amazon" : "Flipkart") + (x.n ? " · <b>" + nf(x.n) + (x.n === 1 ? " parcel" : " parcels") + "</b>" : "") + "</span><em>" + (all ? "Handed over" : "Valid today") + '</em></div><div class="otpn">' + esc(o.length === 6 ? o.slice(0, 3) + " " + o.slice(3) : o) + "</div>" +
        '<p>' + (x.who ? "Delivery boy: <b>" + esc(x.who) + "</b>" + (ph ? ' · <a href="tel:' + esc(ph) + '">' + esc(ph) + "</a>" : "") : "Share it with the Flipkart delivery boy") + "</p><p class=\"m\">Email came " + (ist(x.t) === t0 ? "" : dt(ist(x.t)) + ", ") + clock(x.t) + " · " + esc(c[1] || "") + "</p>" +
        (x.p.length ? '<details data-k="' + esc(k) + '"' + (op[k] ? " open" : "") + "><summary>See the " + nf(x.p.length) + (x.p.length === 1 ? " parcel" : " parcels") + "</summary><ul>" + x.p.map(function (q) { return "<li><b>" + esc(q[0]) + "</b> " + esc(q[1]) + "</li>"; }).join("") + "</ul></details>" : "") + "</div>";
    };
    var bad = OL.filter(function (l) { return OD[l.u] && OD[l.u].err; }), set = !OL.length || otpAdd;
    body.innerHTML = '<div class="oh"><div><b>Count the parcels first.</b> For Amazon, type the OTP yourself on the delivery boy\'s phone. Amazon says do not tell it to him.</div><span class="ct">' + (OL.length ? (otpBusy ? "Checking Gmail…" : "Gmail checked " + ago(otpAt)) : "") + "</span>" +
      (OL.length ? '<button type="button" class="rc-b" data-ot="now">Check now</button><button type="button" class="rc-b" data-ot="add">' + (otpAdd ? "Close" : "Gmail accounts (" + OL.length + ")") + "</button>" : "") + "</div>" +
      (OL.length ? C.length ? '<div class="og">' + C.map(card).join("") + "</div>" : otpBusy && !Object.keys(OD).length ? '<div class="rc-e">Checking Gmail…</div>' : '<div class="rc-e">No return OTP today. It shows here by itself about 1 minute after the email comes.</div>' : "") +
      (bad.length && !set ? '<p class="rc-h w">' + bad.length + " Gmail account" + (bad.length > 1 ? "s are" : " is") + " not answering. Open Gmail accounts to check.</p>" : "") + (set ? setup() : "");
  }
  function setup() {
    return '<div class="os"><h4>' + (OL.length ? "Gmail accounts" : "Connect Gmail once (about 5 minutes)") + "</h4>" +
      OL.map(function (l, i) { var j = OD[l.u] || {}; return '<div class="ol1"><span class="' + (j.err ? "bd" : "gd2") + '">' + (j.err ? "Not working: " + esc(j.err) : j.mail ? "Connected: " + esc(j.mail) : "Checking…") + '</span><button type="button" class="lk" data-ot="del" data-i="' + i + '">Remove</button></div>'; }).join("") +
      "<p>The OTP comes by email, so each Gmail that gets the OTP emails must be connected. Steps for one Gmail:</p><ol><li>Press <b>Copy the code</b>. <button type=\"button\" class=\"rc-b\" data-ot=\"code\">Copy the code</button></li><li>Sign in to that Gmail, then open <a href=\"https://script.google.com/home/projects/create\" target=\"_blank\" rel=\"noopener\">script.google.com</a>. Delete what is there, paste the code, press <b>Save</b>.</li><li>Choose <b>testMe</b> at the top, press <b>Run</b>, then <b>Allow</b>. If Google warns, press Advanced, then Go to project.</li><li>Press <b>Deploy</b>, <b>New deployment</b>, gear icon, <b>Web app</b>. Execute as: <b>Me</b>. Who has access: <b>Anyone</b>. Press Deploy and copy the Web app URL.</li><li>Paste the URL here and press Connect.</li></ol>" +
      '<div class="oi"><input id="rcOl" type="url" autocomplete="off" aria-label="Web app URL" placeholder="https://script.google.com/macros/s/…/exec"><button type="button" class="rc-b gd3" data-ot="save">Connect</button></div></div>';
  }
  function otpClick(b) {
    var k = b.dataset.ot, body = $("rcBody");
    if (k === "now") { b.disabled = true; b.textContent = "Checking…"; otpLoad(); return; }
    if (k === "add") { otpAdd = otpAdd ? 0 : 1; drawOtp(body); return; }
    if (k === "code") { fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/tools/return-otp-mail.gs").then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { copy(t, "Code copied. Paste it in Google."); }).catch(function () { toast("Could not get the code. Try again."); }); return; }
    if (k === "del") { var l = OL[+b.dataset.i]; if (!l || !confirm("Remove this Gmail from the Return OTP screen?")) return; var N = OL.filter(function (x) { return x !== l; }); otpRef().set({ links: N }, { merge: true }).then(function () { OL = N; delete OD[l.u]; drawOtp(body); }, function () { toast("Could not remove. Try again."); }); return; }
    if (k === "save") {
      var u = $("rcOl").value.trim(); if (!GS.test(u)) { toast("This is not the Web app URL. It ends with /exec"); return; } if (OL.some(function (x) { return x.u === u; })) { toast("Already connected"); return; }
      b.disabled = true; b.textContent = "Checking…";
      otpAsk(u).then(function (j) { if (j.err) { b.disabled = false; b.textContent = "Connect"; toast(j.err); return; }
        return otpRef().get().then(function (d) { var N = ((d.exists && d.data().links) || []).concat([{ u: u, at: Date.now() }]); return otpRef().set({ links: N }, { merge: true }).then(function () { OL = N; OD[u] = j; otpAdd = 0; otpAt = Date.now(); drawOtp(body); toast("Connected: " + j.mail); }); });
      }).catch(function () { b.disabled = false; b.textContent = "Connect"; toast("Could not save. Try again."); });
    }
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
    c.innerHTML = '<button type="button" class="x" data-k="ok" aria-label="Close">×</button><h4>Yesterday, ' + dt(y) + '</h4><div class="b"><button type="button" data-k="back"><b>' + nf(b) + '</b>RTO delivered to you</button><button type="button" data-k="del"><b>' + nf(del) + "</b>Delivered to buyers</button></div><table><tr><th>Courier</th><th>RTO</th><th>Buyer</th></tr>" + Object.keys(by).sort(function (p, q) { return by[q][1] - by[p][1] || by[q][0] - by[p][0]; }).map(function (n) { return "<tr><td>" + esc(n) + "</td><td>" + nf(by[n][1]) + "</td><td>" + nf(by[n][0]) + "</td></tr>"; }).join("") + "</table>" + (no ? "<p>" + nf(no) + " of the RTO parcels are not accepted in your warehouse yet.</p>" : "") + '<div class="f"><button type="button" class="g" data-k="back">See shipments</button><button type="button" data-k="ok">Got it</button></div>';
    c.onclick = function (e) { var k = e.target.closest("[data-k]"); if (!k) return; k = k.dataset.k; try { localStorage.setItem("aikm_rto_day", t0); } catch (x) {} c.remove(); if (k === "ok") return; S.m = "p"; S.day = y; S.v = k; S.acc = S.via = S.c = S.q = ""; F = {}; S.n = 200; open(); };
    document.body.appendChild(c);
  }
  setTimeout(daily, 9000); setInterval(daily, 6e4);
  function when(r) { if (!r[7]) return "—"; var t = r[10] ? r[10].split(":") : null; return dt(r[7]) + (t ? ", " + ((+t[0] % 12) || 12) + ":" + t[1] + (+t[0] < 12 ? " AM" : " PM") : ""); }
  /* Amazon gives no place for Easy Ship -> button copies the tracking ID and opens Amazon's own tracking page */
  function place(r) { return r[11] ? '<span class="lc" title="' + esc(r[11]) + '">' + esc(r[11]) + "</span>" : /^(Amazon|ATS)/.test(R.cour[r[2]]) && r[1] ? '<button type="button" class="rc-tk" data-tk="' + esc(r[1]) + '" title="Copies the tracking ID and opens Amazon\'s tracking page. Paste it there.">Track on Amazon</button>' : "—"; }
  var STEP = {
    miss: ["Look for the parcel in the warehouse.", "Found: accept it in OMS, then press Check OMS now.", "Not found: Copy AWBs, ask the courier for proof."],
    pend: ["These came back in the last 2 days.", "Accept them in OMS, then press Check OMS now."], acc: "Received in our warehouse. Nothing to do.", way: "Coming back to us. Nothing to do yet.",
    back: "Every parcel the courier returned to us.", del: "Delivered to buyers. Nothing to do."
  };
  function drawList() {
    var box = $("rcList"); if (!box || !R) return; var B = base(), L = list(), old = box.querySelector(".rc-tw"), sx = old ? old.scrollLeft : 0, sy = old && S.n > 200 ? old.scrollTop : 0, q = S.q.trim(), g = STEP[S.v], val = 0, sn = {}; L.forEach(function (r) { if (!sn[r[0]]) { sn[r[0]] = 1; val += r[12] || 0; } });
    $("rcBody").classList.toggle("srch", !!q);
    box.innerHTML = '<div class="rc-st"><div class="tx">' + (q ? "<span><b>" + nf(B.length) + (B.length === 1 ? " parcel" : " parcels") + ' found</b> in all dates and accounts</span><button type="button" class="rc-ch" data-rc="cq">Clear search</button>' : typeof g === "string" ? g : g.map(function (t, i) { return '<span class="sn"><i>' + (i + 1) + "</i>" + t + "</span>"; }).join("")) +
      (filtered() ? '<span class="rc-now">' + chips() + '<button type="button" class="lk" data-rc="clr">Clear all</button><span class="ct"><b>' + nf(L.length) + "</b> of " + nf(B.length) + "</span></span>" : "") + '</div>' + (val ? '<span class="rc-vl" title="Order value of the parcels in this list">Order value <b>₹' + nf(Math.round(val)) + "</b></span>" : "") + '<button type="button" class="rc-b" data-rc="copy"' + (L.length ? "" : " disabled") + ' title="Copies the tracking IDs of the parcels in this list">Copy AWBs</button><button type="button" class="rc-b" data-rc="csv"' + (L.length ? "" : " disabled") + ' title="Downloads this list. Opens in Excel.">Download</button></div>' +
      (B.length ? '<div class="rc-tw"><table class="rc-l"><thead><tr>' + cols().map(headCell).join("") + "</tr></thead><tbody>" + (L.length ? "" : '<tr><td colspan="' + cols().length + '">No parcels match these filters.</td></tr>') +
        L.slice(0, S.n).map(function (r) { return "<tr>" + cols().map(function (c) { return "<td" + rt(c) + ">" + (c[4] ? c[4](r) : esc(c[2](r))) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>" + (L.length > S.n ? '<button type="button" class="rc-b more" data-rc="more">Show 200 more (' + nf(L.length - S.n) + " left)</button>" : "") + "</div>"
        : '<div class="rc-e">' + (q ? "No parcel with this number in the last 90 days. Check the number and try again." : S.v === "miss" ? "Nothing is missing here." : S.v === "pend" ? "Nothing is waiting here." : S.v === "del" && S.day < delFrom() ? "The list of parcels delivered to buyers is kept for 7 days." : "No parcels here.") + "</div>");
    var tw = box.querySelector(".rc-tw"); if (tw) { quiet = Date.now(); tw.scrollLeft = sx; tw.scrollTop = sy; }
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { if (O) closePop(true); else shut(); } });
  function btn() {
    if ($("rcOpen")) return; var head = document.querySelector("#ndDaysPanel .nd-days-head"); if (!head) return; var ref = $("agStuck") || $("agOpen");
    if (!ref && window.__aikmShipAging) return; var b = document.createElement("button"); b.type = "button"; b.id = "rcOpen"; b.textContent = "ATS RTO"; b.title = "How many parcels each courier returned: ProShip, Lorrigo and Amazon Easy Ship"; b.onclick = function () { open(); };
    if (ref) ref.parentNode.insertBefore(b, ref); else head.appendChild(b);
  }
  setInterval(function () { btn(); mount(); }, 1500); btn(); mount();
  var M = "html body #rcModal#rcModal ", P = "html body #rcPop#rcPop ", st = document.createElement("style"); st.id = "aikmRtoCourierCss";
  st.textContent =
    "html body #rcOpen{all:unset;cursor:pointer;display:inline-flex;align-items:center;margin-left:8px;padding:6px 13px;border-radius:8px;font:600 12px Inter,Arial,sans-serif;color:#E8C877;background:#0F1E35;white-space:nowrap}html body #rcOpen:hover{background:#1C3050}" +
    "html body #rcModal{position:fixed;inset:0;z-index:1500;display:none;padding:0;background:#fff;font-family:Inter,Arial,sans-serif;color:#0F1E35}" +
    /* inside the tab: edge to edge under the console header; doubled id (M) beats the theme's table / input styles */
    "html body .app-content:has(#tab-atsrto#tab-atsrto.active){padding:4px 12px 8px;max-width:none}html body #tab-atsrto#tab-atsrto{padding:0;margin:0;max-width:none}" +
    "html body #rcModal#rcModal.pg{position:static;z-index:auto;background:none}" + "html body #rcModal#rcModal.pg .rc-box{height:var(--rcH,auto);border-radius:14px;box-shadow:0 10px 30px -18px rgba(15,30,53,.35)}html body #rcModal#rcModal.pg .rc-hd .x{display:none}" +
    M + "table," + M + "th," + M + "td{font-family:Inter,Arial,sans-serif;letter-spacing:0;text-transform:none}" + M + "tr{background:none}" +
    M + "*{box-sizing:border-box}" + M + "button{all:unset;box-sizing:border-box;cursor:pointer}" + M + "button:focus-visible{outline:2px solid #C9A24A;outline-offset:2px}" +
    M + ".rc-box{width:100%;height:100vh;display:flex;flex-direction:column;background:#fff;overflow:hidden}" +
    M + ".rc-hd{display:flex;align-items:center;gap:14px;padding:12px 18px;background:#0F1E35;color:#fff;flex:none}" + M + ".rc-hd .tt," + M + ".rc-hd .rt{flex:1 1 0;min-width:0}" + M + ".rc-hd .rt{display:flex;justify-content:flex-end;align-items:center;gap:8px}" + M + ".rc-hd h3{margin:0;font-size:19px;font-weight:700;color:#fff}" + M + ".rc-hd p{margin:2px 0 0;font-size:12.5px;color:#B9C4D6}" +
    M + ".rc-nav{display:flex;gap:3px;padding:4px;border-radius:12px;background:rgba(255,255,255,.08)}" + M + ".rc-nav button{padding:9px 20px;border-radius:9px;font-size:14px;font-weight:600;color:#E9DFC4;white-space:nowrap}" + M + ".rc-nav button:hover{background:rgba(201,162,75,.16)}" + M + ".rc-nav button.on{background:#C9A24A;color:#0F1E35}" +
    M + ".rc-hd .ol," + M + ".rc-hd .gd{padding:9px 15px;border-radius:10px;border:1px solid rgba(232,200,119,.5);color:#E8C877;font-size:13px;font-weight:600;white-space:nowrap}" + M + ".rc-hd .gd{background:#C9A24A;border-color:#C9A24A;color:#0F1E35}" + M + ".rc-hd .x{font-size:26px;padding:0 6px;color:#E8C877}" + M + "button:disabled{opacity:.55;cursor:default}" +
    M + ".rc-bd{flex:1;min-height:0;display:flex;flex-direction:column;padding:14px 18px 0}" + M + ".rc-f{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px;flex:none}" + M + ".sp{flex:1}" + M + ".rc-lb{margin-left:10px;font-size:13px;color:#64748B}" +
    M + ".rc-ch{padding:9px 14px;border-radius:10px;border:1px solid #DCD6C8;font-size:13px;font-weight:600;color:#475467;background:#fff;white-space:nowrap}" + M + ".rc-ch:hover{border-color:#C9A24A}" + M + ".rc-ch.on{background:#0F1E35;border-color:#0F1E35;color:#E8C877}" +
    M + "select," + M + "input{height:38px;padding:0 11px;border:1px solid #DCD6C8;border-radius:10px;background:#fff;color:#0F1E35;font:500 13px Inter,Arial}" + M + "#rcQ{width:320px;height:42px;font-size:14px;border:2px solid #C9A24A}" + M + "input[type=date]{width:145px}" + M + "input[type=date].on{border-color:#C9A24A;background:#FBF4E3}" +
    M + ".rc-tl{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin-bottom:12px;flex:none}" + M + ".tl{display:grid;grid-template-columns:1fr auto;align-items:center;column-gap:10px;padding:11px 16px;border-radius:12px;border:1px solid #E5DDC9;border-left:5px solid var(--k);background:#fff}" + M + ".tl:hover{border-color:var(--k)}" +
    M + ".tl span{font-size:13.5px;font-weight:700;color:#0F1E35}" + M + ".tl small{grid-column:1;font-size:12.5px;color:#64748B}" + M + ".tl b{grid-column:2;grid-row:1/3;font-size:28px;font-weight:700;color:var(--k);font-variant-numeric:tabular-nums}" + M + ".tl.on{background:#0F1E35;border-color:#0F1E35;border-left-color:var(--k)}" + M + ".tl.on span{color:#fff}" + M + ".tl.on small{color:#B9C4D6}" + M + ".tl.on b{color:#E8C877}" +
    M + ".miss{--k:#C0342B}" + M + ".pend{--k:#B7791F}" + M + ".acc{--k:#1E7A4B}" + M + ".back{--k:#0F1E35}" + M + ".tl.back.on{border-left-color:#C9A24A}" + M + ".way{--k:#2F5D9B}" + M + ".del{--k:#2F5D9B}" + M + ".xtoday{--k:#1E7A4B}" + M + ".xhub{--k:#B7791F}" + M + ".xway{--k:#2F5D9B}" + M + ".xes{--k:#667085}" + M + ".srch .rc-tl{opacity:.5}" +
    M + "#rcList{flex:1;min-height:0;display:flex;flex-direction:column}" + M + ".rc-st{display:flex;align-items:center;gap:8px;margin-bottom:10px;flex:none}" + M + ".rc-st .tx{flex:1;min-width:0;display:flex;flex-wrap:wrap;align-items:center;gap:6px 18px;font-size:13.5px;color:#475467}" + M + ".sn{display:inline-flex;align-items:center;gap:7px}" + M + ".sn i{display:inline-flex;align-items:center;justify-content:center;width:21px;height:21px;border-radius:50%;background:#FBF0D5;color:#7A5A12;font:700 12px Inter,Arial}" +
    M + ".rc-vl{font-size:13.5px;color:#475467;white-space:nowrap;margin-right:6px}" + M + ".rc-vl b{color:#0F1E35;font-size:15px}" + M + ".rc-b{padding:9px 15px;border-radius:10px;border:1px solid #0F1E35;color:#0F1E35;background:#fff;font-size:13px;font-weight:600;white-space:nowrap}" + M + ".rc-b.more{display:block;margin:12px auto 60px;width:max-content}" +
    M + ".rc-tw{flex:0 1 auto;min-height:0;overflow:auto;border:1px solid #E4E7EC;border-radius:12px 12px 0 0;box-shadow:0 1px 3px rgba(16,24,40,.06)}" + M + "table{width:100%;border-collapse:separate;border-spacing:0;font-size:13.5px;font-variant-numeric:tabular-nums}" + M + "thead{position:sticky;top:0;z-index:2}" +
    M + "th{background:#F7F3E9;padding:10px 14px;font-size:12.5px;font-weight:700;color:#475467;text-align:left;white-space:nowrap}" + M + "td{padding:11px 14px;border-top:1px solid #F0EBE0;text-align:left;background:none;color:#0F1E35;white-space:nowrap}" + M + "tbody tr:hover td{background:#FCFAF4}" +
    M + ".rc-t{font-size:14px}" + M + ".rc-t th:not(:first-child)," + M + ".rc-t td:not(:first-child)," + M + "th.rt," + M + "td.rt{text-align:right}" +
    M + ".rc-t .tot td{font-weight:700;background:#F7F3E9;position:sticky;bottom:0}" + M + ".rc-c{font-weight:600}" + M + ".rc-c:hover{text-decoration:underline}" + M + ".rc-n{font-weight:600;color:#1D4ED8;border-bottom:1px dashed #93C5FD}" + M + ".r .rc-n{color:#B42318;border-color:#F3B8B1}" + M + ".p{font-weight:700}" + M + ".z{color:#98A2B3}" +
    M + ".rc-h{margin:10px 2px 14px;font-size:12.5px;color:#64748B;flex:none}" + M + ".rc-h.w{margin-top:-6px;color:#92400E;font-weight:500}" + M + ".rc-l{font-size:13px}" + M + ".rc-l th," + M + ".rc-l td{padding:8px}" + M + ".rc-l :is(th,td):first-child{padding-left:14px}" + M + ".rc-l thead th{padding:0 1px;background:#fff;border-bottom:1px solid #E4E7EC}" + M + ".rc-l thead th:first-child{padding-left:8px}" +
    M + ".hh{display:inline-flex;align-items:center;gap:6px;height:30px;margin:7px 0;padding:0 8px;border-radius:7px;font:600 12.5px Inter,Arial;color:#667085;white-space:nowrap}" + M + ".hh:hover," + M + ".hh.op{background:#F2F4F7;color:#0F1E35}" + M + ".hh i{display:inline-flex;color:#0F1E35}" + M + ".hh .fu{color:#C2C8D2}" + M + ".hh:hover .fu," + M + ".hh.op .fu{color:#667085}" + M + ".hh.f{color:#0F1E35;background:#FBF4E3}" + M + ".hh.f .fu{color:#A67C1E}" + M + ".hh .dn{transform:rotate(180deg)}" +
    /* COMPACT tables + RETURN OTP view (owner 1 Jan 2027) */
    M + ".rc-t th{padding:8px 12px}" + M + ".rc-t td{padding:6px 12px;font-size:13.5px}" + M + ".rc-t.sm th{white-space:normal;line-height:1.25;vertical-align:bottom;font-size:12px}" + M + ".rc-2 table{table-layout:fixed}" + M + ".rc-t.sm th:first-child{white-space:nowrap;width:21%}" + M + ".rc-t.sm td{padding:5px 12px;font-size:13px}" + M + ".rc-2{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:start;min-height:0;overflow:auto}" + M + ".rc-2 .rc-tw{overflow:visible;min-width:0}" +
    M + ".oh{display:flex;align-items:center;gap:10px;padding:10px 14px;margin:0 0 14px;border-radius:10px;background:#FBF4E3;color:#5B4511;font-size:13.5px;flex:none}" + M + ".oh>div{flex:1}" + M + ".oh .ct{font-size:12.5px;color:#64748B;white-space:nowrap}" +
    M + ".og{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:12px;overflow:auto;align-content:start}" + M + ".oc{border:1px solid #E4E7EC;border-radius:12px;padding:14px 16px;background:#fff;box-shadow:0 1px 3px rgba(16,24,40,.06)}" + M + ".ot{display:flex;justify-content:space-between;gap:8px;font-size:13px;color:#475467}" + M + ".ot em{font-style:normal;font-weight:600;color:#1B7A43}" + M + ".otpn{font-size:40px;font-weight:700;letter-spacing:.06em;color:#0F1E35;margin:6px 0 4px;font-variant-numeric:tabular-nums;line-height:1.15}" +
    M + ".oc p{margin:0 0 3px;font-size:13px;color:#0F1E35}" + M + ".oc p.m{font-size:12px;color:#64748B}" + M + ".oc a{color:#1D4ED8}" + M + ".oc details{margin-top:8px;font-size:12.5px;color:#475467}" + M + ".oc summary{cursor:pointer;font-weight:600;color:#1D4ED8}" + M + ".oc ul{margin:6px 0 0;padding-left:16px}" + M + ".oc li{margin:0 0 4px}" + M + ".oc.dn{background:#F8FAFC}" + M + ".oc.dn .otpn{color:#98A2B3}" + M + ".oc.dn .ot em{color:#64748B}" +
    M + ".os{max-width:820px;margin-top:14px;padding:16px 18px;border:1px solid #E4E7EC;border-radius:12px;font-size:13.5px;color:#0F1E35;overflow:auto}" + M + ".os h4{margin:0 0 8px;font-size:15px}" + M + ".os p{margin:8px 0}" + M + ".os ol{margin:0 0 12px;padding-left:20px}" + M + ".os li{margin:0 0 8px;line-height:1.5}" + M + ".os a{color:#1D4ED8}" + M + ".ol1{display:flex;gap:12px;align-items:center;padding:4px 0}" + M + ".gd2{color:#1B7A43;font-weight:600}" + M + ".bd{color:#B42318;font-weight:600}" + M + ".oi{display:flex;gap:8px}" + M + ".oi input{flex:1;min-width:0;height:38px;padding:0 12px;border:1px solid #CBD5E1;border-radius:9px;font:13px Inter,Arial;color:#0F1E35;background:#fff}" + M + ".gd3{background:#C9A24A;border-color:#C9A24A;color:#0F1E35}" +
    "@media(max-width:900px){" + M + ".oh{flex-wrap:wrap}" + M + ".oh>div{flex:1 1 100%}" + M + ".og{overflow:visible}" + M + ".rc-nav button{padding:10px 3px;font-size:12px;white-space:nowrap}}" +
    /* DARK HEADING ROW (owner 1 Jan 2027, "change this menu option in dark colour") */
    M + "thead th{background:#16294A;color:#E8EDF5;border-bottom:2px solid #C9A24A}" + M + ".rc-l thead th{background:#16294A;border-bottom:2px solid #C9A24A}" + M + "thead .hh{color:#E8EDF5;background:none}" + M + "thead .hh i{color:#F0CF85}" + M + "thead .hh .fu{color:#8FA3C0}" +
    M + "thead .hh:hover," + M + "thead .hh.op{background:rgba(255,255,255,.13);color:#fff}" + M + "thead .hh:hover .fu," + M + "thead .hh.op .fu{color:#fff}" + M + "thead .hh.f{background:#C9A24A;color:#0F1E35}" + M + "thead .hh.f i," + M + "thead .hh.f .fu{color:#0F1E35}" + M + "thead .hh:focus-visible{outline:2px solid #F0CF85;outline-offset:1px}" +
    M + ".rc-l tbody td{border-top:0;border-bottom:1px solid #F0F2F5;padding:0 9px;height:44px;color:#344054}" + M + ".rc-l tbody td:first-child{padding-left:16px}" + M + ".rc-l tbody tr:hover td{background:#F9FAFB}" +
    M + ".rc-now{display:inline-flex;flex-wrap:wrap;align-items:center;gap:8px;color:#0F1E35}" + M + ".fc{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 4px 0 11px;border:1px solid #E4E7EC;border-radius:8px;background:#fff;font-size:13px;font-weight:600;color:#0F1E35;box-shadow:0 1px 2px rgba(16,24,40,.05)}" + M + ".fc em{font-style:normal;font-weight:500;color:#667085}" + M + ".fc button{width:22px;height:22px;border-radius:6px;text-align:center;line-height:21px;font-size:16px;color:#98A2B3}" + M + ".fc button:hover{background:#F2F4F7;color:#0F1E35}" + M + ".lk{font-size:13px;font-weight:600;color:#475467;padding:4px 6px;border-radius:6px}" + M + ".lk:hover{background:#F2F4F7;color:#0F1E35}" + M + ".ct{color:#667085;font-size:13px}" + M + ".ct b{color:#0F1E35}" + M + ".rc-st .rc-ch{padding:5px 11px;font-size:12.5px}" +
    M + ".rc-cp{font:500 13px Inter,Arial;font-variant-numeric:tabular-nums;color:#0F1E35}" + M + ".rc-cp:hover{color:#1D4ED8;text-decoration:underline}" + M + ".pl{display:inline-flex;align-items:center;gap:6px;height:25px;padding:0 10px 0 9px;border-radius:999px;font-size:12px;font-weight:600;color:var(--k);background:color-mix(in srgb,var(--k) 8%,#fff);border:1px solid color-mix(in srgb,var(--k) 22%,#fff)}" + M + ".pl::before{content:'';width:6px;height:6px;border-radius:50%;background:var(--k)}" + M + ".lc{display:inline-block;max-width:165px;overflow:hidden;text-overflow:ellipsis;vertical-align:bottom}" + M + ".rc-tk{color:#1D4ED8;font-weight:600;border-bottom:1px dashed #93C5FD}" + M + ".rc-e{padding:60px 20px;text-align:center;font-size:15px;color:#64748B}" +
    /* owner 1 Jan 2027 "fill that menu bar with colour, also make it more premium": the filter row = a filled navy-to-slate band joined to the header,
       gold label, white boxes, selected chip gold */
    M + ".rc-f{background:linear-gradient(135deg,#16294A 0%,#1E3A5F 60%,#24466F 100%);margin:-14px -18px 14px;padding:12px 18px;border-top:1px solid rgba(201,162,74,.35);border-bottom:2px solid #C9A24A;box-shadow:0 8px 20px -14px rgba(15,30,53,.6)}" +
    M + ".rc-f .rc-lb{color:#E7C982;font-weight:600;letter-spacing:.02em}" +
    M + ".rc-f .rc-ch{background:rgba(255,255,255,.08);color:#F1F5F9;border:1px solid rgba(255,255,255,.22);font-weight:600}" +
    M + ".rc-f .rc-ch:hover{background:rgba(255,255,255,.16);border-color:#C9A24A}" +
    M + ".rc-f .rc-ch.on{background:#C9A24A;color:#0F1E35;border-color:#C9A24A;box-shadow:0 2px 8px -2px rgba(201,162,74,.6)}" +
    M + ".rc-f input," + M + ".rc-f select{background:#fff;color:#0F1E35;border:1px solid rgba(201,162,74,.55);border-radius:10px;font-weight:600}" +
    M + ".rc-f #rcQ{border:2px solid #C9A24A;box-shadow:0 0 0 3px rgba(201,162,74,.18)}" +
    M + ".rc-f #rcQ::placeholder{color:#7A869A;font-weight:500}" +
    M + ".rc-f #rcDay.on{background:#C9A24A;border-color:#C9A24A}" +
    M + ".rc-f input:focus," + M + ".rc-f select:focus{outline:none;border-color:#E7C982;box-shadow:0 0 0 3px rgba(231,201,130,.35)}" +
    /* COMPACT + PREMIUM (owner 1 Jan 2027, "make this screen more premium, and compact"): one-line header, slim filter band, the 5 boxes = one strip, 32 px rows with everything on one line.
       Computer screens only; phones keep the big touch sizes. The padding under the list keeps the floating Robots pill off the last rows. */
    M + "tbody td{vertical-align:middle}" +
    "@media(min-width:901px){" +
    M + ".rc-hd{padding:7px 14px;gap:12px;background:linear-gradient(90deg,#0B182B,#13243F)}" + M + ".rc-hd .tt{display:flex;align-items:baseline;gap:12px;white-space:nowrap;overflow:hidden}" + M + ".rc-hd h3{font-size:16px;letter-spacing:.01em}" + M + ".rc-hd p{margin:0;font-size:12px;color:#93A3BC;overflow:hidden;text-overflow:ellipsis}" +
    M + ".rc-nav{padding:3px;gap:2px;border-radius:9px}" + M + ".rc-nav button{padding:0 14px;height:28px;line-height:28px;border-radius:7px;font-size:13px}" + M + ".rc-hd .ol," + M + ".rc-hd .gd{padding:0 12px;height:30px;line-height:28px;border-radius:8px;font-size:12.5px}" +
    M + ".rc-bd{padding:10px 14px 0}" + M + ".rc-f{margin:-10px -14px 10px;padding:7px 14px;gap:6px;background:#1B3253;border-top:0;border-bottom:2px solid #C9A24A;box-shadow:none}" + M + ".rc-f .rc-ch{padding:0 12px;height:30px;line-height:28px;border-radius:8px;font-size:12.5px}" + M + ".rc-f input," + M + ".rc-f select{height:30px;padding:0 9px;border-radius:8px;font-size:12.5px}" + M + ".rc-f #rcQ{width:290px;height:32px;font-size:13px;border-width:1px}" + M + ".rc-f .rc-lb{margin-left:8px;font-size:12.5px}" +
    M + ".rc-tl{gap:0;margin-bottom:8px;border:1px solid #E1E6EE;border-radius:10px;overflow:hidden;background:#fff;box-shadow:0 1px 2px rgba(16,24,40,.05)}" + M + ".tl{display:flex;justify-content:space-between;gap:8px;height:42px;padding:0 14px;border:0;border-left:1px solid #E9EDF3;border-radius:0;min-width:0}" + M + ".tl:first-child{border-left:0}" + M + ".tl small{display:none}" +
    M + ".tl span{display:flex;align-items:center;gap:8px;min-width:0;font-size:13px;font-weight:600;color:#344054;white-space:nowrap}" + M + ".tl span::before{content:'';flex:none;width:8px;height:8px;border-radius:50%;background:var(--k)}" + M + ".tl b{font-size:20px}" + M + ".tl:hover{background:#F8FAFC}" + M + ".tl:focus-visible{outline-offset:-2px}" + M + ".tl.on{background:#0F1E35;box-shadow:inset 0 -3px 0 #C9A24A}" + M + ".tl.back.on span::before{background:#E8C877}" +
    M + ".rc-st{min-height:28px;margin-bottom:7px;gap:6px}" + M + ".rc-st .tx{font-size:12.5px;gap:4px 14px}" + M + ".sn{gap:6px}" + M + ".sn i{width:18px;height:18px;font-size:11px}" + M + ".rc-st .rc-b{padding:0 11px;height:28px;line-height:26px;border-radius:7px;border-color:#CBD3DF;font-size:12.5px}" + M + ".rc-st .rc-b:hover{border-color:#0F1E35;background:#F8FAFC}" + M + ".rc-vl{font-size:12.5px}" + M + ".rc-vl b{font-size:14px}" + M + ".fc{height:26px;font-size:12.5px}" +
    M + "#rcList .rc-tw{border-color:#E1E6EE;border-radius:10px 10px 0 0;padding-bottom:52px}" + M + ".rc-l{font-size:12.5px}" + M + ".hh{height:24px;margin:4px 0;padding:0 6px;gap:5px;font-size:12px}" + M + ".rc-l tbody td{height:32px;padding:0 7px;border-bottom-color:#EDF0F4}" + M + ".rc-l tbody tr:nth-child(even) td{background:#FAFBFC}" + M + ".rc-l tbody tr:hover td{background:#FBF6EA}" +
    M + ".rc-cp{font-size:12.5px}" + M + ".rc-l tbody td:first-child{padding-left:14px}" + M + ".rc-l td:first-child .rc-cp{font-weight:600}" + M + ".rc-l td:nth-child(2) .rc-cp{color:#475467}" + M + ".pl{height:20px;padding:0 8px;gap:5px;border:0;font-size:11.5px}" + M + ".rc-h{margin:8px 2px 10px}}" +
    "@media(max-width:1300px){" + M + ".rc-hd{flex-wrap:wrap}" + M + ".rc-hd .tt," + M + ".rc-hd .rt{flex:1 1 auto}" + M + ".tl{padding:9px 12px}" + M + ".tl b{font-size:23px}}@media(min-width:901px) and (max-width:1300px){" + M + ".tl{padding:0 10px}" + M + ".tl b{font-size:18px}}" +
    P + "{position:fixed;z-index:1600;width:min(272px,calc(100vw - 20px));box-sizing:border-box;padding:6px;border:1px solid #E4E7EC;border-radius:12px;background:#fff;color:#0F1E35;box-shadow:0 12px 28px -6px rgba(16,24,40,.22),0 4px 8px -4px rgba(16,24,40,.1);font:500 13.5px Inter,Arial,sans-serif}" + P + "*{box-sizing:border-box}" + P + "button{all:unset;box-sizing:border-box;cursor:pointer}" + P + "button:focus-visible{outline:2px solid #C9A24A}" +
    P + ".so button{display:flex;align-items:center;gap:9px;width:100%;height:34px;padding:0 10px;border-radius:7px;color:#344054}" + P + ".so button:hover," + P + ".o:hover{background:#F2F4F7}" + P + ".so i{display:inline-flex;color:#98A2B3}" + P + ".so .dn{transform:rotate(180deg)}" + P + ".so .on{background:#FBF4E3;color:#0F1E35;font-weight:600}" +
    P + "input#rcPq{display:block;width:100%;height:36px;margin:8px 0 6px;padding:0 11px;border:1px solid #D0D5DD;border-radius:8px;background:#fff;color:#0F1E35;font:500 13.5px Inter,Arial;box-shadow:none}" + P + "input#rcPq:focus{outline:0;border-color:#C9A24A;box-shadow:0 0 0 3px rgba(201,162,74,.2)}" + P + ".tip{margin:0 4px 6px;font-size:12px;font-weight:400;color:#667085}" + P + ".no{margin:14px 0;text-align:center;color:#667085}" +
    P + ".ol{max-height:min(280px,38vh);overflow:auto;margin-top:6px;padding-top:6px;border-top:1px solid #F0F2F5}" + P + ".o{display:flex;align-items:center;gap:10px;width:100%;min-height:34px;margin:0;padding:0 10px;border-radius:7px;cursor:pointer;font:500 13.5px Inter,Arial;color:#0F1E35;text-transform:none;letter-spacing:0}" + P + ".o span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" + P + ".o b{font-weight:500;color:#98A2B3;font-variant-numeric:tabular-nums}" + P + ".o input{appearance:auto;width:16px;height:16px;min-width:16px;margin:0;padding:0;accent-color:#0F1E35;box-shadow:none}" +
    P + ".ft{display:flex;justify-content:space-between;margin-top:6px;padding:8px 4px 2px;border-top:1px solid #F0F2F5}" + P + ".ft button{height:32px;padding:0 13px;border-radius:8px;font-weight:600;color:#475467;line-height:32px}" + P + ".ft button:hover{background:#F2F4F7}" + P + ".ft .g{background:#0F1E35;color:#E8C877}" + P + ".ft .g:hover{background:#1C3050}" +
    "html body #rcCard{position:fixed;right:20px;bottom:20px;z-index:1400;width:min(360px,calc(100vw - 24px));max-height:80vh;overflow:auto;box-sizing:border-box;padding:18px;border-radius:14px;background:#fff;color:#0F1E35;border-top:4px solid #C9A24A;box-shadow:0 20px 50px -12px rgba(15,30,53,.45);font:400 13px Inter,Arial,sans-serif}" +
    "#rcCard *{box-sizing:border-box}html body #rcCard button{all:unset;box-sizing:border-box;cursor:pointer}html body #rcCard button:focus-visible{outline:2px solid #C9A24A}#rcCard h4{margin:0 24px 12px 0;font-size:16px;color:#0F1E35}html body #rcCard .x{position:absolute;right:12px;top:10px;font-size:22px;padding:0 6px;color:#64748B}" +
    "#rcCard .b{display:flex;gap:10px}html body #rcCard .b button{flex:1;padding:10px 12px;border-radius:10px;background:#FAF8F3;color:#475467;font-size:12px}#rcCard .b b{display:block;font-size:22px;color:#0F1E35}#rcCard table{width:100%;border-collapse:collapse;margin:12px 0 0;font-variant-numeric:tabular-nums}#rcCard th,#rcCard td{padding:5px 2px;text-align:right;font-size:12.5px;background:none;color:inherit;border:0;border-bottom:1px solid #F0EBE0}#rcCard th{color:#64748B;font-weight:600}#rcCard th:first-child,#rcCard td:first-child{text-align:left}" +
    "#rcCard p{margin:10px 0 0;color:#B42318;font-weight:500}#rcCard .f{display:flex;gap:8px;margin-top:14px}html body #rcCard .f button{flex:1;text-align:center;padding:9px;border-radius:9px;border:1px solid #DCD6C8;font-weight:600}html body #rcCard .f .g{background:#0F1E35;border-color:#0F1E35;color:#E8C877}" +
    ".rc-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:1700;background:#0F1E35;color:#E8C877;padding:10px 16px;border-radius:10px;font:600 13px Inter,Arial}" +
    "@media(max-width:900px){" + M + "{overflow:auto}" + M + ".rc-box{height:auto;min-height:100%}" + M + ".rc-hd{padding:12px 14px}" + M + ".rc-hd .rt{justify-content:flex-start;flex-wrap:wrap}" + M + ".rc-nav{order:3;width:100%}" + M + ".rc-nav button{flex:1;text-align:center;padding:10px 6px}" + M + ".rc-bd{display:block;padding:12px 14px 60px}" + M + ".rc-f{margin:-12px -14px 12px;padding:10px 14px}" + M + "#rcList{display:block}" + M + ".sp{display:none}" + M + "#rcQ{width:100%}" + M + ".rc-lb{width:100%;margin:0}" + M + ".rc-tl{grid-template-columns:1fr 1fr}" + M + ".tl:last-child{grid-column:1/3}" + M + ".tl small{display:none}" + M + ".tl b{grid-row:1}" + M + ".rc-st{flex-wrap:wrap}" + M + ".rc-st .tx{flex:1 1 100%}" + M + ".rc-tw{border-radius:12px}}";
  /* the console styles EVERY <button> with !important (dark box behind order IDs, owner 31 Dec 2026) -> ours must be !important too. #rcModal's own display stays free (opened / closed by script) */
  st.textContent = st.textContent.replace(/([a-z-]+:[^;{}!]+)(?=[;}])/g, "$1 !important").replace("z-index:1500 !important;display:none !important", "z-index:1500 !important;display:none");
  document.head.appendChild(st);
})();
