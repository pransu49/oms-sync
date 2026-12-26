/* ===== AIKM DASHBOARD · AMAZON BALANCE (owner 8 Dec 2026) =====
   Premium navy band "Amazon balance" on /pages/aikm, placed BELOW the KPI cards and ABOVE the Performance graph (owner 8 Dec 2026).
   Data = field `bal` that every SP-API sync writes into spapiSnapshots/<acct>_dash (fetchBalance() in spapi-sync.js, Finance API
   listFinancialEventGroups). v2 (8 Dec 2026, "payment data is wrong"): one account can have several payout series (Sasta: daily + weekly),
   next payout = open group start + that series' real rhythm (daily accounts pay every day, not every 7 days), "on the way to bank" =
   closed groups still Processing, last payout = newest Succeeded positive transfer, paid30 = paid to bank in 30 days.
   The dashboard already reads those 5 docs (global SPD) -> 0 Firebase reads. Amazon's reserve is not in any API.
   Loaded by one <script> line before </body> in page.aikm.liquid (owner pastes). ===== */
(function () {
  if (window.__aikmBal2) return; window.__aikmBal2 = true;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var inr = function (n) { n = Math.round(+n || 0); return (n < 0 ? "−₹" : "₹") + Math.abs(n).toLocaleString("en-IN"); };
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var ist = function (t) { return new Date(+t + 330 * 6e4); };
  var dkey = function (t) { var d = ist(t); return d.getUTCFullYear() * 1e4 + d.getUTCMonth() * 100 + d.getUTCDate(); };
  var day = function (t) { if (!t) return "—"; var d = ist(t); return d.getUTCDate() + " " + MON[d.getUTCMonth()]; };
  var when = function (t) {
    if (!t) return "—"; var k = dkey(t), n = Date.now();
    if (k === dkey(n)) return "Today"; if (k === dkey(n + 864e5)) return "Tomorrow"; if (k === dkey(n - 864e5)) return "Yesterday";
    return day(t);
  };
  var shortInr = function (n) { n = Math.round(+n || 0); return n >= 1e5 ? "₹" + (n / 1e5).toFixed(n >= 1e6 ? 0 : 1) + "L" : n >= 1e3 ? "₹" + Math.round(n / 1e3) + "K" : "₹" + n; };
  var isoDay = function (t) { return new Date(+t + 330 * 6e4).toISOString().slice(0, 10); };
  var ago = function (t) { if (!t) return ""; var m = Math.round((Date.now() - t) / 6e4); return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " d ago"; };
  var rhythm = function (c) { c = +c || 0; return !c ? "" : c <= 1.5 ? "Daily payout" : c <= 8 ? "Weekly payout" : "Every " + Math.round(c) + " days"; };
  var NAMES = { praso: "Praso", sastastore: "Sasta Store", vishal: "Vishal E-Commerce", munda: "Ecommerce Munda", aikm: "AIKM Pharma" };
  var ORDER = ["praso", "sastastore", "vishal", "munda", "aikm"];
  var I = {
    bank: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10l9-6 9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18"/></svg>',
    truck: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v14M6 11l6 6 6-6"/><path d="M4 21h16"/></svg>',
    cod: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/></svg>',
    cal: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    ok: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
    ext: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>'
  };

  var css = document.createElement("style"); css.id = "aikmBalCss";
  css.textContent = [
    "#abBand{position:relative;overflow:hidden;margin:0 0 16px;border-radius:18px;color:#F4EEDD;background:radial-gradient(120% 140% at 100% 0%,#1E3760 0%,#13274A 45%,#0C1A31 100%);box-shadow:0 18px 40px -22px rgba(12,26,49,.75);border:1px solid rgba(227,196,122,.22)}",
    "#abBand:before{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(227,196,122,.08),transparent);transform:translateX(-100%);animation:abShine 6s ease-in-out 1.2s infinite;pointer-events:none}",
    "@keyframes abShine{0%{transform:translateX(-100%)}40%,100%{transform:translateX(100%)}}",
    "#abBand .ab-in{position:relative;display:grid;grid-template-columns:minmax(300px,380px) 1fr;gap:22px;padding:18px 20px}",
    "#abBand .ab-k{font:600 10.5px Lexend,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#E3C47A;display:flex;align-items:center;gap:8px}",
    "#abBand .ab-k i{width:6px;height:6px;border-radius:50%;background:#3DD68C;box-shadow:0 0 0 0 rgba(61,214,140,.6);animation:abPulse 2s infinite}",
    "@keyframes abPulse{0%{box-shadow:0 0 0 0 rgba(61,214,140,.55)}70%{box-shadow:0 0 0 7px rgba(61,214,140,0)}100%{box-shadow:0 0 0 0 rgba(61,214,140,0)}}",
    "#abBand .ab-big{font:600 36px/1.1 Lexend,sans-serif;color:#fff;margin:8px 0 2px;font-variant-numeric:tabular-nums;letter-spacing:-.01em}",
    "#abBand .ab-big.neg{color:#FFB4A8}",
    "#abBand .ab-s{font:12px Inter,sans-serif;color:rgba(244,238,221,.62)}",
    "#abBand .ab-st{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:14px}",
    "#abBand .ab-c{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);border-radius:11px;padding:8px 10px;min-width:0}",
    "#abBand .ab-c .h{display:flex;align-items:center;gap:6px;font:500 11px Inter,sans-serif;color:rgba(244,238,221,.6);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#abBand .ab-c .h svg{color:#E3C47A;flex:none}",
    "#abBand .ab-c b{display:block;font:600 15px Lexend,sans-serif;color:#fff;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}",
    "#abBand .ab-r{min-width:0;display:flex;flex-direction:column}",
    "#abBand .ab-split{margin-top:12px}#abBand .ab-sb{height:7px;border-radius:6px;background:#3DD68C;overflow:hidden}#abBand .ab-sb i{display:block;height:100%;background:linear-gradient(90deg,#C9A24B,#E3C47A);border-radius:6px 0 0 6px;transition:width .8s ease}",
    "#abBand .ab-sl{display:flex;justify-content:space-between;gap:10px;margin-top:6px;font:11.5px Inter,sans-serif;color:rgba(244,238,221,.65)}#abBand .ab-sl b{color:#fff;font-weight:600}#abBand .ab-sl em{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:5px;vertical-align:0}#abBand .ab-sl em.h{background:#E3C47A}#abBand .ab-sl em.r{background:#3DD68C}",
    "#abBand .ab-rel{margin-top:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:11px;padding:9px 10px 6px}",
    "#abBand .ab-rel-h{display:flex;justify-content:space-between;font:500 11px Inter,sans-serif;color:rgba(244,238,221,.6)}#abBand .ab-rel-h b{color:#E3C47A;font-weight:600}",
    "#abBand .ab-bars{display:flex;align-items:flex-end;gap:3px;height:54px;margin-top:8px}",
    "#abBand .ab-bar{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;cursor:default}",
    "#abBand .ab-bar i{display:block;width:100%;max-width:16px;background:rgba(227,196,122,.55);border-radius:4px 4px 0 0;transition:background .15s}",
    "#abBand .ab-bar.now i,#abBand .ab-bar:hover i{background:#E3C47A}",
    "#abBand .ab-bar s{text-decoration:none;font:9.5px Inter,sans-serif;color:rgba(244,238,221,.45);margin-top:3px}",
    "#abBand .ab-rel-f{font:10.5px Inter,sans-serif;color:rgba(244,238,221,.45);text-align:right;margin-top:2px}",
    "#abBand .ab-rh{display:flex;align-items:center;gap:10px;margin-bottom:10px}",
    "#abBand .ab-rh span{font:600 12px Inter,sans-serif;color:rgba(244,238,221,.75)}",
    "#abBand .ab-rh a{margin-left:auto;display:inline-flex;align-items:center;gap:6px;font:600 12px Inter,sans-serif;color:#E3C47A;text-decoration:none;padding:6px 10px;border-radius:9px;border:1px solid rgba(227,196,122,.35)}",
    "#abBand .ab-rh a:hover{background:rgba(227,196,122,.12)}",
    "#abBand .ab-g{display:grid;grid-template-columns:repeat(5,minmax(150px,1fr));gap:10px;flex:1}",
    "#abBand .ab-t{background:rgba(255,255,255,.96);color:#111A2E;border-radius:12px;padding:11px 12px;min-width:0;position:relative;border-top:3px solid #C9A24B;transition:transform .2s ease,box-shadow .2s ease}",
    "#abBand .ab-t:hover{transform:translateY(-2px);box-shadow:0 10px 22px -12px rgba(0,0,0,.5)}",
    "#abBand .ab-t.top{border-top-color:#2FB37A}",
    "#abBand .ab-n{display:flex;justify-content:space-between;align-items:center;gap:6px;font:600 11.5px Inter,sans-serif;color:#4B5468;white-space:nowrap}",
    "#abBand .ab-n em{font-style:normal;font:600 9.5px Inter,sans-serif;color:#8A6A1F;background:#F7F0DE;border-radius:20px;padding:2px 7px}",
    "#abBand .ab-v{font:600 21px Lexend,sans-serif;margin:4px 0 6px;font-variant-numeric:tabular-nums}",
    "#abBand .ab-v.neg{color:#B42318}#abBand .ab-v.na{color:#A3A8B2}",
    "#abBand .ab-l{font:11.5px/1.65 Inter,sans-serif;color:#6B7280}",
    "#abBand .ab-l b{color:#111A2E;font-weight:600}",
    "#abBand .ab-p{display:inline-flex;align-items:center;gap:3px;font:600 10px Inter,sans-serif;border-radius:20px;padding:1px 6px;margin-left:3px;vertical-align:1px}",
    "#abBand .ab-p.ok{background:#E6F6EE;color:#18794E}#abBand .ab-p.wt{background:#FFF4DB;color:#9A6700}",
    "#abBand .ab-ft{position:relative;padding:9px 20px;border-top:1px solid rgba(255,255,255,.07);font:11.5px Inter,sans-serif;color:rgba(244,238,221,.55)}",
    "#abBand .ab-ft b{color:rgba(244,238,221,.85);font-weight:600}",
    "#abBand .ab-wait{font:13px Inter,sans-serif;color:rgba(244,238,221,.7);padding:22px 20px}",
    "#abBand .ab-fade{animation:abIn .5s ease both}@keyframes abIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}",
    "@media (max-width:1400px){#abBand .ab-in{grid-template-columns:1fr}#abBand .ab-g{grid-template-columns:repeat(5,minmax(160px,1fr));overflow-x:auto;padding-bottom:4px;scroll-snap-type:x mandatory}#abBand .ab-t{scroll-snap-align:start}}",
    "@media (max-width:700px){#abBand{border-radius:14px}#abBand .ab-in{padding:14px;gap:14px}#abBand .ab-big{font-size:30px}#abBand .ab-st{grid-template-columns:1fr 1fr}#abBand .ab-g{grid-template-columns:repeat(5,minmax(170px,1fr))}#abBand .ab-ft{padding:9px 14px}#abBand .ab-rh a span{display:none}}",
    /* COMPACT (owner 9 Dec 2026 "reduce this screen size and remove blank spaces") */
    "#abBand{margin:0 0 12px;border-radius:14px}#abBand .ab-in{grid-template-columns:minmax(280px,330px) 1fr;gap:16px;padding:12px 14px}",
    "#abBand .ab-big{font-size:28px;margin:4px 0 0}#abBand .ab-s{font-size:11px}",
    "#abBand .ab-split{margin-top:8px}#abBand .ab-sb{height:5px}#abBand .ab-sl{font-size:10.5px;margin-top:4px}",
    "#abBand .ab-st{gap:6px;margin-top:8px}#abBand .ab-c{padding:5px 8px;border-radius:9px}#abBand .ab-c .h{font-size:10.5px}#abBand .ab-c b{font-size:13.5px;margin-top:1px}",
    "#abBand .ab-rel{margin-top:8px;padding:6px 8px 4px}#abBand .ab-bars{height:34px;margin-top:5px}#abBand .ab-bar s{font-size:8.5px;margin-top:2px}",
    "#abBand .ab-rh{margin-bottom:6px}#abBand .ab-rh a{padding:4px 8px;font-size:11px}",
    "#abBand .ab-g{gap:8px;align-items:start;flex:none}#abBand .ab-t{padding:8px 10px;border-radius:10px}#abBand .ab-v{font-size:18px;margin:2px 0 3px}#abBand .ab-l{font-size:11px;line-height:1.55}#abBand .ab-n{font-size:11px}",
    "#abBand .ab-up{margin-top:8px;padding:7px 10px;border-radius:10px;background:linear-gradient(90deg,rgba(227,196,122,.18),rgba(227,196,122,.06));border:1px solid rgba(227,196,122,.35);display:grid;grid-template-columns:1fr auto;align-items:center;row-gap:2px}",
    "#abBand .ab-up span{font:600 10.5px Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#E3C47A}#abBand .ab-up b{font:600 18px Lexend,sans-serif;color:#fff;font-variant-numeric:tabular-nums}#abBand .ab-up em{grid-column:1/-1;font:normal 10.5px Inter,sans-serif;color:rgba(244,238,221,.65)}",
    "#abBand .ab-ft{display:none}#abBand .ab-r .ab-rel{margin-top:8px}#abBand .ab-r .ab-bars{height:50px}#abBand .ab-bar u{text-decoration:none;font:600 10px Inter,sans-serif;color:rgba(244,238,221,.85);margin-bottom:2px;white-space:nowrap;font-variant-numeric:tabular-nums}#abBand .ab-bar.now u{color:#E3C47A}#abBand .ab-r .ab-bar i{max-width:34px}#abBand .ab-sl span{white-space:nowrap}",
    /* READABILITY (owner 9 Dec 2026 "data readable clear") */
    "#abBand .ab-s,#abBand .ab-sl,#abBand .ab-up em{color:rgba(244,238,221,.82)}#abBand .ab-c .h{font-size:11.5px;color:rgba(244,238,221,.78)}#abBand .ab-c b{font-size:15px}",
    "#abBand .ab-n{font-size:12px;color:#374151}#abBand .ab-v{font-size:20px}#abBand .ab-l{font-size:12px;line-height:1.6;color:#4B5563}#abBand .ab-rel-h{font-size:11.5px;color:rgba(244,238,221,.8)}#abBand .ab-bar s{font-size:9.5px;color:rgba(244,238,221,.65)}",
    /* MOBILE (owner 9 Dec 2026): one column, account cards swipe sideways, release chart scrolls sideways */
    "@media (max-width:760px){",
    "#abBand{border-radius:14px;margin:0 0 12px}#abBand .ab-in{grid-template-columns:1fr;gap:12px;padding:12px}",
    "#abBand .ab-big{font-size:30px}#abBand .ab-up b{font-size:17px}#abBand .ab-sl{flex-wrap:wrap}",
    "#abBand .ab-st{grid-template-columns:1fr 1fr}#abBand .ab-rh a span{display:none}",
    "#abBand .ab-g{display:grid;grid-auto-flow:column;grid-template-columns:none;grid-auto-columns:78%;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px;-webkit-overflow-scrolling:touch}",
    "#abBand .ab-t{scroll-snap-align:start}",
    "#abBand .ab-rel{overflow-x:auto}#abBand .ab-r .ab-bars{min-width:560px;height:56px}",
    "}",
    "@media (prefers-reduced-motion:reduce){#abBand:before,#abBand .ab-k i,#abBand .ab-fade{animation:none}}"
  ].join("");
  document.head.appendChild(css);

  function band() {
    var b = document.getElementById("abBand");
    var kp = document.getElementById("kpis");
    var ref = document.querySelector("section.row.r1");
    if (!ref && kp) ref = kp.nextElementSibling;
    if (!ref) return null;
    if (!b) {
      b = document.createElement("section"); b.id = "abBand"; b.setAttribute("aria-label", "Amazon balance");
      b.innerHTML = '<div id="abBody"><div class="ab-wait">Loading Amazon balance…</div></div>';
    }
    if (b.nextElementSibling !== ref) ref.parentNode.insertBefore(b, ref);   // keep it right above the graph
    var old = document.getElementById("abCard"); if (old) { var row = old.closest(".row"); (row || old).remove(); }  // old v1 card
    return b;
  }

  // one account -> normalised view (handles v1 docs until the next sync writes v2)
  function view(b) {
    var v2 = b.v === 2, s = v2 && b.s ? b.s : [];
    var next = 0, cad = 0;
    s.forEach(function (x) { if (x.next && (!next || x.next < next)) { next = x.next; cad = x.cad; } });
    if (!v2) next = 0;
    var df = b.def || null, held = df ? +df.t || 0 : 0;
    return { t: (+b.t || 0) + held, ready: +b.t || 0, held: held, def: df, v2: v2, next: next, cad: cad, tr: +b.tr || 0, paid30: +b.paid30 || 0, last: b.last, at: b.at || 0, n: s.length };
  }

  var lastKey = "", PAINTED = false;
  function paint() {
    var host = band(); if (!host) return;
    var spd = []; try { spd = SPD || []; } catch (e) {}
    var by = {}; spd.forEach(function (d) { if (d && d.account) by[d.account] = d; });
    var accts = ORDER.filter(function (a) { return by[a]; }).concat(Object.keys(by).filter(function (a) { return ORDER.indexOf(a) < 0; }));
    var key = accts.map(function (a) { var b = by[a].bal; return a + ":" + (b ? b.t + "/" + b.at + "/" + (b.v || 1) + "/" + (b.def ? b.def.at : 0) : "-") + "/" + (by[a].cod ? by[a].cod.a + "." + by[a].cod.at : "-"); }).join("|") + "|" + dkey(Date.now());
    if (key === lastKey) return; lastKey = key;
    var body = document.getElementById("abBody");
    var withBal = accts.filter(function (a) { return by[a].bal; });
    if (!withBal.length) {
      body.innerHTML = '<div class="ab-wait">' + (accts.length ? "Amazon balances arrive with the next Amazon sync of each account (about 15 min)." : "Loading Amazon balance…") + "</div>";
      return;
    }
    var V = {}, total = 0, tr = 0, paid = 0, newest = 0, next = 0, anyV1 = false, best = "", bestT = -1e15;
    var held = 0, ready = 0, haveDef = 0, REL = {}, today = isoDay(Date.now()), d7 = isoDay(Date.now() + 6 * 864e5), rel7 = 0, relT = 0;
    withBal.forEach(function (a) {
      var x = V[a] = view(by[a].bal);
      held += x.held; ready += x.ready;
      if (x.def) { haveDef++; (x.def.rel || []).forEach(function (r) { var d = r[0] < today ? today : r[0]; REL[d] = (REL[d] || 0) + (+r[1] || 0); if (d <= d7) rel7 += +r[1] || 0; if (d === today) relT += +r[1] || 0; }); }
      total += x.t; tr += x.tr; paid += x.paid30; newest = Math.max(newest, x.at);
      if (x.next && (!next || x.next < next)) next = x.next;
      if (!x.v2) anyV1 = true;
      if (x.t > bestT) { bestT = x.t; best = a; }
    });
    // release schedule: next 14 days (all accounts) - money Amazon frees from the DD+7 hold into the next payout
    var days14 = [], mx = 1; for (var i = 0; i < 14; i++) { var dd = isoDay(Date.now() + i * 864e5), v = Math.max(0, REL[dd] || 0); days14.push([dd, v]); if (v > mx) mx = v; }
    var later = 0; Object.keys(REL).forEach(function (d) { if (d > days14[13][0]) later += REL[d]; });
    var relChart = haveDef && (rel7 > 0 || later > 0) ? '<div class="ab-rel"><div class="ab-rel-h"><span>Released from Amazon hold · next 14 days</span><b>' + inr(rel7) + ' in 7 days</b></div><div class="ab-bars">' +
      days14.map(function (x, i) { var dt = new Date(x[0] + "T12:00:00+05:30"); return '<div class="ab-bar' + (i === 0 ? " now" : "") + '" title="' + (i === 0 ? "Today" : i === 1 ? "Tomorrow" : dt.getDate() + " " + MON[dt.getMonth()]) + ": " + inr(x[1]) + '"><u>' + (x[1] > 0 ? shortInr(x[1]) : "") + '</u><i style="height:' + Math.max(3, Math.round(x[1] / mx * 62)) + '%"></i><s>' + (i === 0 ? "Today" : dt.getDate()) + "</s></div>"; }).join("") +
      '</div>' + (later > 0 ? '<div class="ab-rel-f">+ ' + inr(later) + " after that</div>" : "") + "</div>" : "";
    var stat = function (ic, h, v, tip) { return '<div class="ab-c"' + (tip ? ' title="' + esc(tip) + '"' : "") + '><div class="h">' + ic + h + "</div><b>" + v + "</b></div>"; };
    // COD still to come (robot field `cod` in each <acct>_dash): COD orders of 30 days not delivered / returned yet
    var C = { n: 0, a: 0, es: 0, ss: 0, unk: 0, have: 0 };
    accts.forEach(function (a) { var c = by[a].cod; if (!c) return; C.have++; C.n += c.n || 0; C.a += c.a || 0; C.es += (c.es && c.es[1]) || 0; C.ss += (c.ss && c.ss[1]) || 0; C.unk += c.unk || 0; });
    var codTip = "COD orders of the last 30 days not delivered yet (" + C.n + " orders).\nEasy Ship " + inr(C.es) + " - comes in the Amazon payout after delivery.\nSelf-ship " + inr(C.ss) + " - collected by the courier (ProShip)." + (C.unk ? "\nStill checking the payment type of " + C.unk + " older orders." : "");
    var tiles = accts.map(function (a) {
      var d = by[a], nm = NAMES[a] || d.name || a, x = V[a];
      if (!x) return '<div class="ab-t"><div class="ab-n">' + esc(nm) + '</div><div class="ab-v na">—</div><div class="ab-l">Arrives with the next sync</div></div>';
      var L = x.last, lastTxt = "No payout in 60 days";
      if (L) {
        var ok = /succe/i.test(L.st || "Succeeded");
        lastTxt = "Last <b>" + inr(L.a) + "</b> · " + day(L.d) + (ok ? '<span class="ab-p ok">' + I.ok + "Paid</span>" : '<span class="ab-p wt">' + esc(String(L.st).toLowerCase()) + "</span>");
      }
      var nx = x.v2 ? (x.next ? "Next <b>" + when(x.next) + "</b>" + (x.cad ? " · " + rhythm(x.cad).replace(" payout", "") : "") : "No open balance")
                    : "Next payout: after the next sync";
      var heldTxt = x.def ? 'Held <b>' + inr(x.held) + "</b>" + (function () { var r0 = (x.def.rel || []).filter(function (r) { return r[0] <= today; }).reduce(function (s, r) { return s + (+r[1] || 0); }, 0); return r0 > 0 ? " · " + inr(r0) + " today" : ""; })() + "<br>Ready <b>" + inr(x.ready) + "</b> · " : "";
      nx = heldTxt + nx;
      var trTxt = x.tr > 0 ? "<br>On the way <b>" + inr(x.tr) + "</b>" : "";
      var c = d.cod; if (c && c.n) trTxt += '<br><span title="Easy Ship ' + inr(c.es && c.es[1]) + " (Amazon payout) · Self-ship " + inr(c.ss && c.ss[1]) + ' (courier)">COD to come <b>' + inr(c.a) + "</b> · " + c.n + "</span>";
      return '<div class="ab-t' + (a === best && withBal.length > 1 && x.t > 0 ? " top" : "") + '" title="' + esc(nm) + " · updated " + ago(x.at) + '">' +
        '<div class="ab-n">' + esc(nm) + (x.n > 1 ? "<em>" + x.n + " payouts</em>" : "") + "</div>" +
        '<div class="ab-v' + (x.t < 0 ? " neg" : "") + '">' + inr(x.t) + "</div>" +
        '<div class="ab-l">' + nx + trTxt + "<br>" + lastTxt + "</div></div>";
    }).join("");
    body.innerHTML =
      '<div class="ab-in' + (PAINTED ? "" : " ab-fade") + '">' +
        "<div>" +
          '<div class="ab-k" title="Total balance = money Amazon holds till delivery + 7 days (DD+7) + money ready for the next payout. Only the ready part is paid out; Amazon\'s reserve is not shared through the API."><i></i>Amazon balance · live</div>' +
          '<div class="ab-big' + (total < 0 ? " neg" : "") + '">' + inr(total) + "</div>" +
          '<div class="ab-s">Total balance (= Seller Central) · updated ' + ago(newest) + "</div>" +
          (function () {   // owner 9 Dec 2026: "total upcoming payment from all accounts" = on the way to bank + ready + held by Amazon
            var up = tr + ready + held, nxt = Math.max(0, ready) + Math.max(0, relT);
            return '<div class="ab-up" title="Everything Amazon still has to pay into your bank, all accounts.\nOn the way to bank: ' + inr(tr) + "\nNext payout (ready + released today): " + inr(nxt) + (haveDef ? "\nLater (held till delivery + 7 days): " + inr(Math.max(0, held - relT)) : "") + '">' +
              '<span>Upcoming payments</span><b>' + inr(up) + "</b>" +
              '<em>On the way ' + inr(tr) + " · Next payout " + inr(nxt) + (haveDef ? " · Later " + inr(Math.max(0, held - relT)) : "") + "</em></div>";
          })() +
          (haveDef ? '<div class="ab-split" title="Amazon India holds each order\'s money until delivery date + 7 days (DD+7), then moves it to the next payout."><div class="ab-sb"><i style="width:' + Math.max(2, Math.min(100, Math.round(held / Math.max(1, held + Math.max(0, ready)) * 100))) + '%"></i></div>' +
            '<div class="ab-sl"><span><em class="h"></em>Held till delivery + 7 d <b>' + inr(held) + '</b></span><span><em class="r"></em>Ready <b>' + inr(ready) + "</b></span></div></div>" : "") +
          '<div class="ab-st">' +
            stat(I.truck, "To bank", tr > 0 ? inr(tr) : anyV1 ? "—" : "₹0", "Payouts Amazon has sent that have not reached your bank yet") +
            (haveDef ? stat(I.cal, "Released today", inr(relT), "Moves from Amazon's hold into the next payout today. Next 7 days: " + inr(rel7)) : stat(I.cal, "Next payout", next ? when(next) : "—")) +
            stat(I.bank, "Paid · 30 days", paid > 0 ? inr(paid) : anyV1 ? "—" : "₹0") +
            stat(I.cod, "COD to come" + (C.n ? " · " + C.n : ""), C.have ? inr(C.a) + (C.unk ? "+" : "") : "—", C.have ? codTip : "Arrives with the next Amazon sync") +
          "</div>" +
        "</div>" +
        '<div class="ab-r"><div class="ab-rh"><span>By account</span><a href="https://sellercentral.amazon.in/payments/dashboard/index.html" target="_blank" rel="noopener">' + I.ext + "<span>Seller Central payments</span></a></div>" +
          '<div class="ab-g">' + tiles + "</div>" + relChart + "</div>" +
      "</div>" +
      '<div class="ab-ft"><b>Total balance</b> = money Amazon holds till delivery + 7 days (DD+7) + money ready for the next payout. Only the ready part is paid out; Amazon\'s reserve is not shared through the API.</div>';
    PAINTED = true;
  }
  setInterval(paint, 2000); paint();
})();

/* ===== Loader: "Sales stopped" card (console/aikm-stopped.js, owner 8 Dec 2026) - keep this block when replacing this file ===== */
(function () {
  if (window.__aikmStopLoader) return; window.__aikmStopLoader = true;
  var f = "console/aikm-stopped.js", R = "pransu49/oms-sync", v = Math.floor(Date.now() / 6e5);
  function js(u) { var s = document.createElement("script"); s.src = u; document.body.appendChild(s); }
  fetch("https://raw.githubusercontent.com/" + R + "/main/" + f + "?t=" + Math.floor(Date.now() / 6e4), { cache: "no-store" }).then(function (r) { if (!r.ok) throw 0; return r.text(); })
    .then(function (t) { js(URL.createObjectURL(new Blob([t], { type: "text/javascript" }))); })
    .catch(function () { js("https://cdn.jsdelivr.net/gh/" + R + "@main/" + f + "?v=" + v); });
})();

/* ===== Loader: Parcel insert card print (console/insert-card.js, owner 22 Dec 2026) - keep this block when replacing this file ===== */
(function () {
  if (window.__aikmIcLoader) return; window.__aikmIcLoader = true;
  var f = "console/insert-card.js", R = "pransu49/oms-sync", v = Math.floor(Date.now() / 6e5);
  function js(u) { var s = document.createElement("script"); s.src = u; document.body.appendChild(s); }
  fetch("https://raw.githubusercontent.com/" + R + "/main/" + f + "?t=" + Math.floor(Date.now() / 6e4), { cache: "no-store" }).then(function (r) { if (!r.ok) throw 0; return r.text(); })
    .then(function (t) { js(URL.createObjectURL(new Blob([t], { type: "text/javascript" }))); })
    .catch(function () { js("https://cdn.jsdelivr.net/gh/" + R + "@main/" + f + "?v=" + v); });
})();

/* ===== DO NOT REMOVE — loads keyboard moves in every table (console/keyboard-nav.js, owner 26 Dec 2026: Up / Down keys, Space ticks).
   Keep this block when replacing this file. ===== */
(function () { try { if (document.getElementById("aikmKeyNavJs")) return;
  function add(ref) { if (document.getElementById("aikmKeyNavJs")) return; var s = document.createElement("script"); s.id = "aikmKeyNavJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/keyboard-nav.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/keyboard-nav.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/keyboard-nav.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DASHBOARD WORKSPACE LINKS = TODAY'S MENU (owner 26 Dec 2026 cleanup) =====
   The Workspaces cards of /pages/aikm (built by page.aikm.liquid) still linked "NimbusPost" and the merged Amazon tabs
   "Buy Box lost" / "OMS inventory", and missed newer screens. This swaps the link chips of the Console and Amazon cards
   for the current menu (same ?tab= links the menus use). Links only, 0 Firebase. ===== */
(function () { try {
  if (!/\/pages\/aikm\b/.test(location.pathname) || window.__aikmWsLinks) return; window.__aikmWsLinks = 1;
  var C = [["selfship","Amazon Self-Ship"],["easyship","Easy Ship"],["meeshodirect","Meesho"],["nimbusdash","Shipment Tracking"],["courier","Courier Manifest"],
    ["orders","Order / AWB Scanner"],["rto","RTO Check"],["lossorders","Loss Orders"],["refund","Bulk Refund"],["complaints","Complaints"],
    ["lotsproducts","LOTS Products"],["metro","Metro Products"],["omsorders","OMS Orders"],["documents","Documents"],["followups","Follow-ups"]];
  var A = [["?tab=orders","Orders"],["?tab=inventory","Inventory"],["?tab=pricing","Competitor Pricing"],["?app=inventory","Central inventory"],["?tab=paycl","Payments & Claims"]];
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  function fix() {
    var cards = document.querySelectorAll("#tools .tool"); if (!cards.length) return false;
    [].forEach.call(cards, function (t) {
      var a = t.querySelector("a.tt"), l = t.querySelector(".lks"), u = a && a.getAttribute("href"); if (!l || !u) return;
      var list = u === "/pages/console" ? C.map(function (x) { return [u + "?tab=" + x[0], x[1]]; }) : u === "/pages/amazon" ? A.map(function (x) { return [u + x[0], x[1]]; }) : null;
      if (list) l.innerHTML = list.map(function (x) { return '<a class="lk" href="' + esc(x[0]) + '">' + esc(x[1]) + "</a>"; }).join("");
    });
    return true;
  }
  var n = 0; (function loop() { if (!fix() && ++n < 40) setTimeout(loop, 500); })();
} catch (e) {} })();
