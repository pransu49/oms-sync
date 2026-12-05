/* ===== Buy Box % KPI + responsive desktop layout (owner 5 Dec 2026, "KPI card for Buy Box %, show increase / decrease, make the screen
   fit every desktop screen size"). Tile = first card of the Buy Box group: Held ÷ (Held + Not held) from the page's own tiles (live),
   change vs yesterday = robot's daily `pct` (same rule) in main aikm_admin/bbDaily.<acct>.<day> (fallback: held ÷ (held + lost) of both days).
   Firebase: 1 read per page open (cached 10 min). Layout: header menu stays on ONE row (compact / icon-only on smaller screens),
   KPI groups 4 : 6, tables scroll inside their card. Keep this block (before the ULTRA skin). ===== */
(function () { try {
  var BB = null, BBAT = 0, busy = false;
  var acct = function () { return typeof spapiCurrentAccount !== "undefined" ? spapiCurrentAccount : ""; };
  var ist = function (t) { return new Date(t + 5.5 * 3600e3).toISOString().slice(0, 10); };
  function load() { if (busy || (BB && Date.now() - BBAT < 6e5) || typeof fbDb === "undefined") return; busy = true;
    fbDb.collection("aikm_admin").doc("bbDaily").get().then(function (d) { BB = (d.exists && d.data()) || {}; BBAT = Date.now(); busy = false; paint(); }).catch(function () { busy = false; }); }
  function ratio(x) { var h = +x.held || 0, l = +x.lost || 0; return h + l ? h / (h + l) * 100 : null; }
  function paint() {
    var g = document.querySelector("#spapiKpiBar .ap-kgroup.bb .ap-ktiles"); if (!g) return;
    var k = null; try { k = computeSpapiKpis(); } catch (e) { return; }
    var tot = (k.held || 0) + (k.notHeld || 0), pct = tot ? k.held / tot * 100 : null;
    load();
    var days = BB && BB[acct()] || {}, today = ist(Date.now()), keys = Object.keys(days).filter(function (d) { return d < today; }).sort();
    var y = keys.length ? days[keys[keys.length - 1]] : null, t = days[today], delta = null, basis = "";
    if (pct != null && y && y.pct != null) { delta = pct - y.pct; basis = "vs yesterday " + y.pct.toFixed(1) + "%"; }
    else if (y && t && ratio(y) != null && ratio(t) != null) { delta = ratio(t) - ratio(y); basis = "vs yesterday (own account)"; }
    var hist = keys.slice(-6).concat(t ? [today] : []).map(function (d) { var x = days[d], v = x.pct != null ? x.pct : ratio(x); return d.slice(5) + ": " + (v != null ? v.toFixed(1) + "%" : "—"); }).join(" · ");
    var dTxt = delta == null ? '<span class="bbp-d na">no history yet</span>'
      : Math.abs(delta) < 0.05 ? '<span class="bbp-d eq">● 0.0 pts</span>'
      : '<span class="bbp-d ' + (delta > 0 ? "up" : "dn") + '">' + (delta > 0 ? "▲ " : "▼ ") + Math.abs(delta).toFixed(1) + " pts</span>";
    var html = '<div class="ap-kt-l"><span class="ap-kt-d d-gold"></span>Buy Box %</div><div class="ap-kt-n">' + (pct == null ? "—" : pct.toFixed(1) + '<small>%</small>') + "</div>" + dTxt;
    var tip = "Held " + (k.held || 0) + " of " + tot + " products you sell (Held ÷ (Held + Not held))" + (basis ? " · " + basis : "") + (hist ? "\nLast days: " + hist : "");
    var el = g.querySelector(".ap-kt-pct");
    if (!el) { el = document.createElement("div"); el.className = "ap-kt ap-kt-pct"; g.insertBefore(el, g.firstChild); }
    if (el.innerHTML !== html) el.innerHTML = html; if (el.title !== tip) el.title = tip;
  }
  var n = 0, iv = setInterval(function () {
    if (typeof window.renderSpapiKpis === "function" && !window.renderSpapiKpis.__bbp) {
      var o = window.renderSpapiKpis; var f = function () { var r = o.apply(this, arguments); try { paint(); } catch (e) {} return r; }; f.__bbp = 1; window.renderSpapiKpis = f;
    }
    paint(); if (++n > 40) clearInterval(iv);
  }, 1500);
  setInterval(paint, 15000);
  var lastA = ""; setInterval(function () { if (acct() !== lastA) { lastA = acct(); paint(); } }, 1200);
  /* icon-only buttons on smaller screens keep their name as a tooltip */
  setInterval(function () { document.querySelectorAll(".ap-act .ap-act-in>button").forEach(function (b) { if (!b.title) { var t = (b.textContent || "").replace(/\s+/g, " ").trim(); if (t) b.title = t; } }); }, 3000);
  var H = "html body .ap-top .ap-act .ap-act-in";
  var css =
    /* KPI: Buy Box group gets the extra card */
    "html body #spapiKpiBar.ap-kpis{grid-template-columns:minmax(0,4fr) minmax(0,6fr)!important}" +
    "html body #spapiKpiBar .ap-kgroup.bb .ap-ktiles{grid-template-columns:repeat(6,minmax(0,1fr))!important}" +
    "html body #spapiKpiBar .ap-kgroup .ap-ktiles>.ap-kt{min-width:0}" +
    "html body #spapiKpiBar .ap-kt-pct{cursor:default;background:linear-gradient(180deg,#FFFBF0,#FFF6E0)!important}" +
    "html body #spapiKpiBar .ap-kt-pct .ap-kt-n small{font-size:.55em;font-weight:600;margin-left:1px;color:#8A6D12}" +
    "html body #spapiKpiBar .bbp-d{display:inline-flex;align-items:center;gap:3px;margin-top:6px;height:20px;padding:0 8px;border-radius:999px;font:600 11px Inter,sans-serif;white-space:nowrap}" +
    "html body #spapiKpiBar .bbp-d.up{background:#E8F5EE;color:#147A47}html body #spapiKpiBar .bbp-d.dn{background:#FDECEC;color:#B42318}" +
    "html body #spapiKpiBar .bbp-d.eq,html body #spapiKpiBar .bbp-d.na{background:#F1F3F6;color:#667085}" +
    /* header menu: one row, search flexes, API pill at the end */
    H + "{flex-wrap:nowrap!important;min-width:0}" +
    H + ">button{flex:0 0 auto!important;white-space:nowrap!important}" +
    H + ">.ap-tsearch{flex:1 1 220px!important;min-width:170px!important;max-width:420px!important;margin-left:auto}" +
    H + ">.ap-act-sp{display:none!important}" +
    H + ">#ahPill{flex:0 0 auto!important;margin-left:0!important}" +
    /* tables never push the page sideways */
    "html body #tab-spapi .rpanel,html body #spapiInventoryTable_cards,html body #spapiPricingTable_cards{max-width:100%;overflow-x:auto}" +
    "html body #tab-spapi{min-width:0;overflow-x:hidden}" +
    "@media (max-width:1680px){" + H + "{gap:6px!important}" + H + ">button{padding:0 11px!important;font-size:12.5px!important}}" +
    "@media (max-width:1500px){html body .ap-main{padding-left:20px!important;padding-right:20px!important}html body .ap-top .ap-act{padding-left:20px!important;padding-right:20px!important}" +
      H + ">button:not(#aaOpen):not(#ahPill){font-size:0!important;gap:0!important;padding:0 10px!important}" +
      H + ">button:not(#aaOpen):not(#ahPill) svg{width:16px!important;height:16px!important}" +
      H + ">button:not(#aaOpen):not(#ahPill) span{font-size:11px!important;margin-left:6px!important}" +
      H + ">button:not(#aaOpen):not(#ahPill) i.ti{font-size:16px!important}}" +
    "@media (max-width:1280px){html body #spapiKpiBar.ap-kpis{grid-template-columns:1fr!important}" + H + ">#ahPill{font-size:0!important;padding:0 10px!important}}" +
    "@media (max-width:1100px){html body #spapiKpiBar .ap-kgroup .ap-ktiles{grid-template-columns:repeat(3,minmax(0,1fr))!important}" + H + "{flex-wrap:wrap!important}}";
  var st = document.getElementById("aikmBbpCss"); if (!st) { st = document.createElement("style"); st.id = "aikmBbpCss"; }
  st.textContent = css; (document.head || document.documentElement).appendChild(st);
  /* keep this style after the ultra skin's re-appends */
  var k2 = 0, iv2 = setInterval(function () { (document.head || document.documentElement).appendChild(st); if (++k2 > 25) clearInterval(iv2); }, 1000);
} catch (e) { console.warn("bb pct", e); } })();

