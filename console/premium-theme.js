/* AIKM console — premium look (owner 23 Nov 2026, "apply" the Self-Ship redesign preview to the whole console).
   A design layer only: colours, sidebar, page header, cards, tabs, tables, buttons. No data, no Firebase, no behaviour changes.
   Switch: open the console with ?theme=premium (or ?theme=classic to go back); the choice is kept per browser
   (localStorage aikm_theme). Default = premium once AIKM_PREMIUM_DEFAULT is true below. */
/* NO FLICKER (owner 26 Dec 2026, "why this screen is flickering"): the console's own script (Shopify asset dalbhaat-admin-console.js,
   block aikmScanPremium) re-appends its <style> to <head> every 2 s for 20 s to "stay last"; every move restyles the whole page.
   A <style> that is ALREADY in <head> is not moved again (re-adding the same style changes nothing else). New styles add as normal. */
(function () { try {
  if (window.__aikmNoStyleMove) return; window.__aikmNoStyleMove = true;
  var H = document.head, orig = H.appendChild;
  H.appendChild = function (n) {
    if (n && n.nodeName === "STYLE" && n.parentNode === H && n.id === "aikmScanPremium") return n;
    return orig.call(this, n);
  };
} catch (e) {} })();

(function () {
  "use strict";
  if (window.__aikmPremTheme) return; window.__aikmPremTheme = 1;
  var AIKM_PREMIUM_DEFAULT = true;
  var KEY = "aikm_theme", root = document.documentElement;
  /* owner 19 Dec 2026 picked glass option 7 "Arctic pearl" (a LIGHT look): switch every browser to light mode ONCE;
     the console's own sun/moon button (localStorage dalbhaat_theme) still works after that. */
  try {
    if (localStorage.getItem("aikm_glass_pick") !== "arctic") {
      localStorage.setItem("aikm_glass_pick", "arctic");
      localStorage.setItem("dalbhaat_theme", "light");
      var setL = function () { if (document.body) document.body.setAttribute("data-theme", "light"); };
      setL(); document.addEventListener("DOMContentLoaded", setL); setTimeout(setL, 600); setTimeout(setL, 2000);
    }
  } catch (e) {}
  function getPref() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function setPref(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  try {
    var q = new URLSearchParams(location.search).get("theme");
    if (q === "premium" || q === "classic") setPref(q);
  } catch (e) {}
  var pref = getPref();
  var on = pref ? pref === "premium" : AIKM_PREMIUM_DEFAULT;
  if (window.AIKM_EMBED) on = false;

  var P = "html#aikm.aikm-prem body";
  var css = [
    /* ---------- palette (dark default, light toggle) ---------- */
    P + "{--x-bg:#070C15;--x-surface:#0E1624;--x-surface-2:#0B121F;--x-raise:#141F33;--x-line:#1A2638;--x-line-2:#24324B;" +
      "--x-text:#EEF1F6;--x-text-2:#C2CAD8;--x-muted:#7C879B;--x-gold:#E7C866;--x-gold-2:#F2D886;--x-gold-soft:rgba(231,200,102,.12);--x-gold-line:rgba(231,200,102,.32);" +
      "--x-green:#5FC184;--x-green-soft:rgba(95,193,132,.12);--x-red:#F0787A;--x-red-soft:rgba(240,120,122,.12);--x-amber:#E9B04F;--x-amber-soft:rgba(233,176,79,.12);" +
      "--x-primary:#D4AF37;--x-primary-ink:#1A1405;--x-shadow:0 1px 0 rgba(255,255,255,.03) inset,0 18px 40px -22px rgba(0,0,0,.7);" +
      "--x-radius:18px;--x-radius-sm:11px;--x-side:#060A12;--x-side-line:#121B2B;--x-side-text:#9AA6BA;--x-side-hi:#FFFFFF;}",
    P + "[data-theme=\"light\"]{--x-bg:#F5F3EE;--x-surface:#FFFFFF;--x-surface-2:#FAF8F4;--x-raise:#F3F0E8;--x-line:#ECE8DF;--x-line-2:#E2DDD1;" +
      "--x-text:#0E1A2E;--x-text-2:#3D4759;--x-muted:#7D8494;--x-gold:#B8901F;--x-gold-2:#9A7614;--x-gold-soft:#F7EFD6;--x-gold-line:#E8D494;" +
      "--x-green:#167A4A;--x-green-soft:#E4F3EA;--x-red:#B42318;--x-red-soft:#FCE9E7;--x-amber:#A15C07;--x-amber-soft:#FDF1DB;" +
      "--x-primary:#0F1E35;--x-primary-ink:#FFFFFF;--x-shadow:0 1px 2px rgba(14,26,46,.04),0 12px 32px -18px rgba(14,26,46,.22);" +
      "--x-side:#0D1828;--x-side-line:#16243A;--x-side-text:#9AA6BA;--x-side-hi:#FFFFFF;}",
    P + "{font-family:Inter,system-ui,-apple-system,\"Segoe UI\",Roboto,sans-serif;-webkit-font-smoothing:antialiased;}",

    /* ---------- sidebar: full width with labels + groups (desktop) ---------- */
    "@media screen and (min-width:901px){" +
      P + " .app-shell > .app-sidebar{width:248px !important;background:var(--x-side) !important;border-right:1px solid var(--x-side-line) !important;box-shadow:none !important;padding:16px 12px 14px !important;box-sizing:border-box !important;display:flex !important;flex-direction:column !important;}" +
      P + " .app-shell > .app-sidebar > *{width:auto !important;min-width:0 !important;}" +
      P + " .app-shell > .app-main{margin-left:248px !important;width:calc(100% - 248px) !important;}" +
      P + " .app-sidebar .topbar{min-height:0 !important;padding:4px 8px 16px !important;border:0 !important;background:transparent !important;}" +
      P + " .app-sidebar .topbar::after{display:none !important;}" +
      P + " .app-sidebar .topbar > :not(.aikm-pbrand){display:none !important;}" +
      P + " .aikm-pbrand{display:flex;align-items:center;gap:11px;}" +
      P + " .aikm-pbrand .m{width:36px;height:36px;border-radius:11px;flex:none;display:flex;align-items:center;justify-content:center;background:linear-gradient(140deg,#F2D886,#C9A43A);color:#1A1405;font:600 17px/1 Lexend,Inter,sans-serif;box-shadow:0 6px 16px -6px rgba(201,164,58,.6);}" +
      P + " .aikm-pbrand b{display:block;font:500 15px/1.2 Lexend,Inter,sans-serif;color:#fff;letter-spacing:-.01em;}" +
      P + " .aikm-pbrand span{display:block;font:400 11.5px/1.3 Inter,sans-serif;color:#66728A;margin-top:2px;text-transform:none;letter-spacing:0;}" +
      P + " .app-sidebar .tabbar{padding:0 !important;gap:0 !important;display:flex !important;flex-direction:column !important;}" +
      P + " .app-sidebar .tabbtn{display:flex !important;align-items:center !important;gap:11px !important;height:38px !important;min-height:38px !important;padding:0 12px !important;margin:1px 0 !important;border-radius:11px !important;border:0 !important;background:transparent !important;box-shadow:none !important;color:var(--x-side-text) !important;font:500 13.5px/1 Inter,system-ui,sans-serif !important;letter-spacing:0 !important;text-transform:none !important;transition:background .15s,color .15s !important;}" +
      P + " .app-sidebar .tabbtn:hover{background:rgba(255,255,255,.05) !important;color:#fff !important;}" +
      P + " .app-sidebar .tabbtn .tab-ic{color:inherit !important;font-size:17px !important;opacity:.9;}" +
      P + " .app-sidebar .tabbtn.active{background:linear-gradient(90deg,rgba(231,200,102,.17),rgba(231,200,102,.04)) !important;color:#fff !important;box-shadow:inset 2px 0 0 #E7C866 !important;}" +
      P + " .app-sidebar .tabbtn.active .tab-ic{color:#E7C866 !important;opacity:1;}" +
      P + " .app-sidebar .tabbtn.active::before{display:none !important;}" +
      P + " .app-sidebar .tabbtn .rtab-count{margin-left:auto !important;position:static !important;width:auto !important;height:auto !important;min-width:18px !important;padding:2px 7px !important;border-radius:7px !important;font:600 11px/1.2 Lexend,Inter,sans-serif !important;color:#1A1405 !important;background:#E7C866 !important;}" +
      P + " .app-sidebar .aikm-pgrp{font:600 10.5px/1 Inter,system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#4D5A72;padding:16px 12px 7px;}" +
      P + " .app-sidebar .aikm-pgrp:first-child{padding-top:4px;}" +
      P + " .app-sidebar .backend-access{margin-top:auto !important;border-radius:12px !important;color:var(--x-side-text) !important;}" +
    "}",

    /* ---------- top bar: frosted ---------- */
    P + " .app-header{background:color-mix(in srgb,var(--x-bg) 80%,transparent) !important;-webkit-backdrop-filter:saturate(1.4) blur(14px);backdrop-filter:saturate(1.4) blur(14px);border-bottom:1px solid var(--x-line) !important;box-shadow:none !important;}",
    P + " .app-content{padding:26px 34px 56px !important;}",

    /* ---------- page header (the bar under the top bar) ---------- */
    P + " .app-content .subtabbar, html#aikm.aikm-prem body #subtab-selfship{background:transparent !important;border:0 !important;box-shadow:none !important;padding:2px 0 20px !important;margin:0 0 4px !important;gap:10px !important;}",
    P + " .app-content .subtabbar .subtab-label, html#aikm.aikm-prem body #subtab-selfship .subtab-label{font:600 28px/1.15 Lexend,Inter,sans-serif !important;letter-spacing:-.025em !important;color:var(--x-text) !important;text-transform:none !important;margin-right:auto !important;}",
    P + " .app-content .subtabbar :is(button,.sn-btn,.pe-btn), html#aikm.aikm-prem body #subtab-selfship :is(button,.sn-btn,.pe-btn){height:40px !important;min-height:40px !important;padding:0 15px !important;border-radius:12px !important;font:600 13px/1 Inter,system-ui,sans-serif !important;box-shadow:var(--x-shadow) !important;}",

    /* ---------- cards + KPIs ---------- */
    P + " .tabpanel .nb-card{border-radius:20px !important;border:1px solid var(--x-line) !important;background:var(--x-surface) !important;box-shadow:var(--x-shadow) !important;}",
    P + " .tabpanel :is(.nb-kpi,.cx-kpi){border-radius:16px !important;border:1px solid var(--x-line) !important;background:var(--x-surface) !important;box-shadow:var(--x-shadow) !important;padding:16px 18px !important;}",
    P + " .tabpanel :is(.nb-kpi-n,.cx-kpi-num){font-family:Lexend,Inter,sans-serif !important;font-weight:600 !important;font-size:26px !important;letter-spacing:-.02em !important;font-variant-numeric:tabular-nums;}",
    P + " .tabpanel :is(.nb-kpi-l,.cx-kpi-label){font-size:12px !important;color:var(--x-muted) !important;letter-spacing:.01em !important;text-transform:none !important;}",

    /* ---------- Self-Ship status tabs -> segmented control ---------- */
    P + " .hub-tabs{display:inline-flex !important;gap:2px !important;padding:4px !important;border-radius:13px !important;background:var(--x-surface-2) !important;border:1px solid var(--x-line) !important;}",
    P + " .hub-tabs button{padding:8px 14px !important;border-radius:9px !important;border-bottom:0 !important;margin:0 !important;color:var(--x-muted) !important;font-weight:600 !important;}",
    P + " .hub-tabs button:hover{color:var(--x-text) !important;}",
    P + " .hub-tabs button.on{background:var(--x-surface) !important;color:var(--x-text) !important;box-shadow:0 1px 2px rgba(14,26,46,.1),0 0 0 1px var(--x-line) !important;}",
    P + " .hub-tabs button.on span{background:var(--x-gold-soft) !important;color:var(--x-gold) !important;border-color:transparent !important;}",

    /* ---------- tables ---------- */
    P + " .tabpanel table thead th{font:600 11px/1.3 Inter,system-ui,sans-serif !important;letter-spacing:.07em !important;text-transform:uppercase !important;color:var(--x-muted) !important;background:var(--x-surface-2) !important;border-bottom:1px solid var(--x-line) !important;}",
    P + " .tabpanel table tbody td{border-bottom-color:var(--x-line) !important;}",
    P + " .tabpanel table tbody tr{transition:background .12s;}",
    P + " .tabpanel table tbody tr:hover > td{background-color:color-mix(in srgb,var(--x-raise) 70%,transparent) !important;}",

    /* ---------- fields ---------- */
    P + " .tabpanel :is(input[type=text],input[type=search],input[type=number],input[type=date],select){border-radius:11px !important;border-color:var(--x-line-2) !important;background-color:var(--x-surface-2) !important;}",
    P + " .tabpanel :is(input[type=text],input[type=search],input[type=number],select):focus{border-color:var(--x-gold) !important;box-shadow:0 0 0 3px var(--x-gold-soft) !important;outline:0 !important;}",

    /* ---------- GLASS (owner 19 Dec 2026, "dashboard with glass effects") ----------
       soft colour glows behind everything + frosted, see-through cards. Only page boxes,
       never pop-ups / menus (those stay solid so they are always readable). */
    /* Real glass needs SHAPES behind it (a blur over a smooth gradient looks like nothing), so coloured orbs sit fixed
       behind the page and every card is a see-through frosted pane with a bright edge. */
    P + "{--g-card:linear-gradient(135deg,rgba(255,255,255,.11),rgba(255,255,255,.035));--g-in:rgba(255,255,255,.05);--g-line:rgba(255,255,255,.16);--g-hi:rgba(255,255,255,.22);" +
      "--g-shadow:0 24px 60px -24px rgba(0,0,0,.65);--g-side:rgba(9,14,28,.42);--g-head:rgba(9,14,28,.30);--g-base:#080D19;" +
      "--o1:rgba(201,168,92,.30);--o2:rgba(38,64,118,.75);--o3:rgba(64,98,112,.38);--o4:rgba(150,120,70,.22);--o5:rgba(30,52,96,.70);}",
    P + "[data-theme=\"light\"]{--g-card:linear-gradient(135deg,rgba(255,255,255,.50),rgba(255,255,255,.16));--g-in:rgba(255,255,255,.38);--g-line:rgba(255,255,255,.80);--g-hi:rgba(255,255,255,.95);" +
      "--g-shadow:0 20px 50px -24px rgba(40,50,90,.35);--g-side:rgba(11,20,36,.94);--g-head:rgba(255,255,255,.35);--g-base:#EEF2F7;" +
      "--o1:rgba(222,192,130,.40);--o2:rgba(120,152,196,.48);--o3:rgba(196,208,226,.75);--o4:rgba(150,176,214,.38);--o5:rgba(120,152,196,.42);}",
    "html#aikm.aikm-prem{background:#070C18 !important;}",
    P + " .rf-kpis{background:transparent !important;box-shadow:none !important;border:0 !important;}",
    "html#aikm.aikm-prem body{background-attachment:fixed !important;background:" +
      "radial-gradient(circle at 80% 18%,var(--o1) 0,var(--o1) 9%,transparent 21%)," +
      "radial-gradient(circle at 34% 58%,var(--o2) 0,var(--o2) 11%,transparent 25%)," +
      "radial-gradient(circle at 93% 80%,var(--o3) 0,var(--o3) 8%,transparent 19%)," +
      "radial-gradient(circle at 58% 102%,var(--o4) 0,var(--o4) 10%,transparent 22%)," +
      "radial-gradient(circle at 6% 22%,var(--o5) 0,var(--o5) 8%,transparent 18%)," +
      "radial-gradient(circle at 60% 30%,var(--o3) 0,transparent 14%)," +
      "var(--g-base) !important;}",
    "html#aikm.aikm-prem body{background-attachment:fixed !important;}",
    P + " .app-shell, " + P + " .app-main, " + P + " .app-content, " + P + " .tabpanel, " + P + " #tab-selfship > .wrap, " + P + " #tab-selfship{background:transparent !important;}",
    P + " .app-header{background:var(--g-head) !important;-webkit-backdrop-filter:blur(26px) saturate(1.7);backdrop-filter:blur(26px) saturate(1.7);border-bottom:1px solid var(--g-line) !important;box-shadow:inset 0 -1px 0 rgba(255,255,255,.04) !important;}",
    "@media screen and (min-width:901px){" + P + " .app-shell > .app-sidebar{background:var(--g-side) !important;-webkit-backdrop-filter:blur(30px) saturate(1.6);backdrop-filter:blur(30px) saturate(1.6);border-right:1px solid var(--g-line) !important;box-shadow:inset -1px 0 0 rgba(255,255,255,.05) !important;}}",
    P + " .tabpanel :is(.panel,.nb-card,.cx-kpi,.nb-kpi,.esx-card,.lx-kc,.rf-kpis > div){background:var(--g-card) !important;-webkit-backdrop-filter:blur(24px) saturate(1.7);backdrop-filter:blur(24px) saturate(1.7);border:1px solid var(--g-line) !important;box-shadow:inset 0 1px 0 var(--g-hi),inset 1px 0 0 rgba(255,255,255,.06),var(--g-shadow) !important;}",
    P + " .tabpanel :is(.panel,.nb-card,.esx-card) :is(.panel,.nb-card,.cx-kpi,.nb-kpi,.esx-card,.lx-kc,.table-scroll){-webkit-backdrop-filter:none;backdrop-filter:none;background:var(--g-in) !important;border-color:var(--g-line) !important;box-shadow:inset 0 1px 0 rgba(255,255,255,.10) !important;}",
    P + " .tabpanel table, " + P + " .tabpanel table tbody tr, " + P + " .tabpanel table td{background:transparent !important;}",
    P + " .tabpanel table thead th{background:var(--g-in) !important;}",
    P + " .tabpanel :is(input[type=text],input[type=search],input[type=number],input[type=date],select,textarea){background-color:var(--g-in) !important;border-color:var(--g-line) !important;}",
    P + " .app-content .subtabbar :is(button,.sn-btn,.pe-btn), html#aikm.aikm-prem body #subtab-selfship :is(button,.sn-btn,.pe-btn){-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);}",
    P + " .hub-tabs{background:var(--g-in) !important;border-color:var(--g-line) !important;-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);}",
    "@media (prefers-reduced-transparency:reduce){" + P + " .tabpanel :is(.panel,.nb-card,.cx-kpi,.nb-kpi,.esx-card,.lx-kc){background:var(--x-surface) !important;-webkit-backdrop-filter:none;backdrop-filter:none;}html#aikm.aikm-prem body{background:var(--g-base) !important;}}",

    /* ---------- look switch (bottom of the sidebar) ---------- */
    "#aikmLook{position:static;margin:10px 4px 0;flex:none;display:none;align-items:center;justify-content:center;gap:8px;height:30px;padding:0 12px;border-radius:10px;border:1px solid #1C2A40;background:#0F1B2D;color:#9AA6BA;font:600 11.5px/1 Inter,system-ui,sans-serif;cursor:pointer;}",
    "#aikmLook:hover{color:#fff;}",
    "html#aikm.aikm-prem #aikmLook{display:inline-flex;}",
    "@media (max-width:900px){#aikmLook{display:none !important;}}"
  ].join("\n");

  /* side menu groups (buttons moved into order; their own click handlers stay) */
  var GROUPS = [
    ["Ship", ["selfship", "easyship", "meeshodirect", "nimbusdash", "courier", "orders", "rto", "atsrto"]],   // meeshodirect = Meesho (meesho-direct.js, owner 23 Dec 2026)
    ["Money", ["lossorders", "refund", "complaints"]],
    ["Stock", ["lotsproducts", "metro", "omsorders"]],   // metro = Metro Products (metro-tab.js, owner 23 Dec 2026: "should be in Stock")
    ["Files", ["documents"]]
  ];
  /* Tabs added by other files AFTER the grouping (Metro Products, owner 23 Dec 2026 - it landed under "Files") are moved into their group. */
  function placeLate(bar) {
    GROUPS.forEach(function (g) {
      var prev = bar.querySelector('.aikm-pgrp[data-g="' + g[0] + '"]'); if (!prev) return;
      g[1].forEach(function (t) {
        var b = bar.querySelector('.tabbtn[data-tab="' + t + '"]');
        if (b) { if (prev.nextElementSibling !== b) prev.insertAdjacentElement("afterend", b); prev = b; }
      });
    });
  }
  function groupMenu() {
    var bar = document.getElementById("mainTabbar") || document.querySelector(".app-sidebar .tabbar");
    if (bar && bar.getAttribute("data-prem-grouped")) { placeLate(bar); return true; }
    if (!bar) return false;
    var used = {};
    GROUPS.forEach(function (g) {
      var label = document.createElement("div"); label.className = "aikm-pgrp"; label.textContent = g[0]; label.setAttribute("data-g", g[0]);
      var any = false, frag = document.createDocumentFragment(); frag.appendChild(label);
      g[1].forEach(function (t) {
        var b = bar.querySelector('.tabbtn[data-tab="' + t + '"]');
        if (b) { frag.appendChild(b); used[t] = 1; any = true; }
      });
      if (any) bar.appendChild(frag);
    });
    /* tabs not in a group (new ones, hidden ones) keep going after the groups */
    [].slice.call(bar.querySelectorAll(".tabbtn")).forEach(function (b) { if (!used[b.getAttribute("data-tab")]) bar.appendChild(b); });
    bar.setAttribute("data-prem-grouped", "1");
    var busy = false;
    new MutationObserver(function () { if (busy) return; busy = true; placeLate(bar); setTimeout(function () { busy = false; }, 0); }).observe(bar, { childList: true });
    return true;
  }

  function brand() {
    var tb = document.querySelector(".app-sidebar .topbar");
    if (!tb || tb.querySelector(".aikm-pbrand")) return;
    var d = document.createElement("div"); d.className = "aikm-pbrand";
    d.innerHTML = '<div class="m">A</div><div><b>AIKM Ops</b><span>AIKM Pharma Pvt Ltd</span></div>';
    tb.insertBefore(d, tb.firstChild);
  }
  function apply() {
    if (!document.getElementById("aikm-prem-css")) {
      var st = document.createElement("style"); st.id = "aikm-prem-css"; st.textContent = css; document.head.appendChild(st);
    }
    if (!document.querySelector('link[data-aikm-prem-font]')) {
      var l = document.createElement("link"); l.rel = "stylesheet"; l.setAttribute("data-aikm-prem-font", "1");
      l.href = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Lexend:wght@400;500;600&display=swap";
      document.head.appendChild(l);
    }
    root.classList.add("aikm-prem");
    /* the slim icon rail is replaced by the full menu: keep the shell's "open" state on */
    root.classList.add("aikm-rail-open");
    new MutationObserver(function () {
      if (root.classList.contains("aikm-prem") && !root.classList.contains("aikm-rail-open") && window.innerWidth > 900) root.classList.add("aikm-rail-open");
    }).observe(root, { attributes: true, attributeFilter: ["class"] });
    var tries = 0, t = setInterval(function () { var ok = groupMenu(); brand(); if (ok || ++tries > 40) clearInterval(t); }, 500);
  }

  function addSwitch() {
    var ex = document.getElementById("aikmLook"), sd = document.querySelector(".app-sidebar");
    if (ex) { if (sd && ex.parentNode !== sd) sd.appendChild(ex); return; }
    var b = document.createElement("button"); b.type = "button"; b.id = "aikmLook";
    b.title = "Switch back to the classic console look";
    b.innerHTML = '<span style="width:6px;height:6px;border-radius:50%;background:#E7C866"></span>New look · back to classic';
    b.onclick = function () { setPref("classic"); location.reload(); };
    var side = document.querySelector(".app-sidebar");
    (side || document.body).appendChild(b);
  }

  /* VIEW SWITCH IN THE HEADER (owner 23 Dec 2026, "why can't I switch to classic view"): the old "New look · back to classic" button sat at the very
     bottom of the sidebar - below the screen (sidebar scrolls) and under the floating Insert card pill - and classic view had no way back at all.
     Now ONE always-visible switch "New view | Classic view" sits in the top bar next to the sun/moon button, in BOTH looks. */
  function headSwitch() {
    if (window.AIKM_EMBED) return true;
    var h = document.querySelector(".app-header"); if (!h) return false;
    if (document.getElementById("aikmView")) return true;
    if (!document.getElementById("aikmViewCss")) {
      var st = document.createElement("style"); st.id = "aikmViewCss";
      var V = "html#aikm body #aikmView", I = " !important;";
      st.textContent = V + "{display:inline-flex" + I + "align-items:center" + I + "gap:2px" + I + "height:34px" + I + "padding:3px" + I + "margin:0 8px 0 0" + I + "border-radius:10px" + I + "border:1px solid #E3DCCB" + I + "background:#FBF8F1" + I + "box-shadow:none" + I + "flex:none" + I + "}" +
        V + " button{height:26px" + I + "min-height:0" + I + "padding:0 11px" + I + "margin:0" + I + "border:0" + I + "border-radius:7px" + I + "background:transparent" + I + "color:#4B5565" + I + "box-shadow:none" + I + "font:600 12px/1 Inter,system-ui,sans-serif" + I + "cursor:pointer;white-space:nowrap;}" +
        V + " button.on{background:#0F1E35" + I + "color:#F4EEDD" + I + "box-shadow:0 1px 2px rgba(15,30,53,.25)" + I + "cursor:default;}" +
        V + " button:not(.on):hover{color:#0F1E35" + I + "background:rgba(201,162,75,.18)" + I + "}" +
        "#aikmLook{display:none !important;}" +
        "@media (max-width:700px){" + V + " button{padding:0 8px" + I + "font-size:11px" + I + "}}";
      document.head.appendChild(st);
    }
    var w = document.createElement("div"); w.id = "aikmView"; w.setAttribute("role", "group"); w.title = "Console look (saved on this computer)";
    w.innerHTML = '<button type="button" data-v="premium">New view</button><button type="button" data-v="classic">Classic view</button>';
    [].forEach.call(w.children, function (b) {
      var mine = (b.getAttribute("data-v") === "premium") === on;
      if (mine) b.classList.add("on");
      b.onclick = function () { if (mine) return; setPref(b.getAttribute("data-v")); location.reload(); };
    });
    var tg = document.getElementById("appThemeToggle");
    if (tg && tg.parentNode) tg.parentNode.insertBefore(w, tg); else h.appendChild(w);
    return true;
  }
  /* ===== AUTO-HIDE SIDE MENU (owner 23 Dec 2026, "make side menu hidden when not in use") =====
     The menu slides out of sight; the page uses the full width. It slides back in when the mouse touches the LEFT EDGE of the
     screen or the small navy tab on the left edge is clicked, and hides again 0.4 s after the mouse leaves it / a menu item is clicked.
     Pin icon in the menu = keep it open (localStorage aikm_menu_pin = 1, shared by the console + Amazon page). Desktop only (> 900 px). 0 Firebase. */
  function autoHide(o) {   // o = {on: () => bool, side: css sel, main: css sel, pre: css prefix, pinAt: () => element to put the pin in, pinTop: px}
    if (window.__aikmAH) return; window.__aikmAH = 1;
    var R = document.documentElement, PK = "aikm_menu_pin", t = 0;
    var pinned = function () { try { return localStorage.getItem(PK) === "1"; } catch (e) { return false; } };
    var A = o.pre.replace(/^html/, "html.aikm-ah"), S = A + " " + o.side, M = A + " " + o.main;
    var st = document.createElement("style"); st.id = "aikmAhCss";
    st.textContent = "@media (min-width:901px){" +
      S + "{transform:translateX(-104%)!important;transition:transform .22s ease,box-shadow .22s ease!important;box-shadow:none!important;will-change:transform}" +
      o.pre.replace(/^html/, "html.aikm-ah.aikm-ah-open") + " " + o.side + "{transform:none!important;box-shadow:18px 0 50px rgba(8,16,32,.38)!important}" +
      M + "{margin-left:0!important;width:100%!important;max-width:100%!important;transition:none!important}" +
      "html.aikm-ah #aikmEdge{display:block}" +
      "html.aikm-ah #aikmMenuBtn{display:inline-flex}html.aikm-ah.aikm-ah-open #aikmMenuBtn{opacity:0;pointer-events:none}}" +
      "#aikmEdge{display:none;position:fixed;left:0;top:0;bottom:0;width:10px;z-index:2147483000;background:transparent}" +
      "#aikmMenuBtn{all:unset;display:none;position:fixed;left:0;top:50%;margin-top:-36px;z-index:2147483001;width:16px;height:72px;border-radius:0 11px 11px 0;cursor:pointer;" +
        "align-items:center;justify-content:center;background:#0F1E35;box-shadow:0 6px 18px rgba(15,30,53,.28),inset -1px 0 0 rgba(201,162,75,.5);transition:opacity .15s,width .15s}" +
      "#aikmMenuBtn:hover{width:22px}#aikmMenuBtn svg{width:12px;height:12px;stroke:#E7C866;stroke-width:2.6;fill:none;stroke-linecap:round;stroke-linejoin:round}" +
      "html body #aikmPin#aikmPin{all:unset!important;position:absolute!important;right:12px!important;top:" + (o.pinTop || 24) + "px!important;z-index:5!important;cursor:pointer!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;width:28px!important;height:28px!important;border-radius:8px!important;color:rgba(255,255,255,.5)!important;background:transparent!important;box-shadow:none!important;border:0!important}" +
      "html body #aikmPin#aikmPin:hover{background:rgba(255,255,255,.09)!important;color:#fff!important}html body #aikmPin#aikmPin.on{color:#E7C866!important;background:rgba(231,200,102,.15)!important}" +
      "html body #aikmPin#aikmPin svg{width:15px;height:15px;stroke:currentColor;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round}" +
      "@media (max-width:900px){html body #aikmPin#aikmPin{display:none!important}}";
    document.head.appendChild(st);
    var edge = document.createElement("div"); edge.id = "aikmEdge"; document.body.appendChild(edge);
    var btn = document.createElement("button"); btn.type = "button"; btn.id = "aikmMenuBtn"; btn.title = "Open menu";
    btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>'; document.body.appendChild(btn);
    var PIN = '<svg viewBox="0 0 24 24"><path d="M9 4h6l-1 6 3 3H7l3-3z"/><path d="M12 13v7"/></svg>';
    function open() { clearTimeout(t); R.classList.add("aikm-ah-open"); }
    function close(ms) { clearTimeout(t); t = setTimeout(function () { R.classList.remove("aikm-ah-open"); }, ms == null ? 400 : ms); }
    function sync() {
      var on = o.on() && !pinned() && window.innerWidth > 900;
      R.classList.toggle("aikm-ah", on); if (!on) R.classList.remove("aikm-ah-open");
      if (st.parentNode !== document.head) document.head.appendChild(st);   // added once, never moved: moving a style every tick made the page flicker (26 Dec 2026)
      var side = document.querySelector(o.side), at = side && o.pinAt(side);
      if (at) {
        var p = document.getElementById("aikmPin");
        if (!p) { p = document.createElement("button"); p.type = "button"; p.id = "aikmPin"; p.innerHTML = PIN;
          p.onclick = function (e) { e.stopPropagation(); try { localStorage.setItem(PK, pinned() ? "0" : "1"); } catch (x) {} sync(); }; }
        if (p.parentNode !== at) at.appendChild(p);
        p.classList.toggle("on", pinned());
        p.title = pinned() ? "Menu stays open - click to auto-hide it" : "Keep the menu open";
      }
    }
    edge.addEventListener("mouseenter", function () { if (R.classList.contains("aikm-ah")) open(); });
    btn.addEventListener("click", function () { R.classList.contains("aikm-ah-open") ? close(0) : open(); });
    document.addEventListener("mouseover", function (e) {
      if (!R.classList.contains("aikm-ah-open")) return;
      var side = document.querySelector(o.side);
      if (side && (side.contains(e.target) || e.target === edge || e.target === btn)) open(); else close();
    }, true);
    document.addEventListener("click", function (e) {
      if (!R.classList.contains("aikm-ah-open")) return;
      var side = document.querySelector(o.side); if (!side) return;
      if (!side.contains(e.target) && e.target !== btn && !btn.contains(e.target)) { close(0); return; }
      var it = e.target.closest && e.target.closest(".tabbtn, .rtabbtn, .smn-p > button");   // a page / view picked: hide again
      if (it && side.contains(it)) close(250);
    }, true);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(0); });
    window.addEventListener("resize", sync);
    sync(); var k = 0; (function loop() { try { sync(); } catch (e) {} setTimeout(loop, ++k < 30 ? 600 : 3000); })();
  }
  /* Owner 26 Dec 2026: "Fetch OMS Now" (only a link to the GitHub robot page - OMS syncs itself every 10 min; Self-Ship has its own
     "Fetch orders") and "Backend / Data" (old browser-only backup / restore / "Clear all data" / Firebase-config screen - everything is in the
     cloud now) are hidden in BOTH looks. Nothing deleted: window.aikmBackend() still opens the old screen. The "Synced" pill stays. */
  function hideOld() {
    if (document.getElementById("aikmHideOldCss")) return;
    var st = document.createElement("style"); st.id = "aikmHideOldCss";
    st.textContent = 'html body .backend-access a[href*="oms-sync/actions"], html body #backendLink{display:none !important} html#aikm body .tabbtn.tabbtn.tabbtn[data-tab="labelprinter"], html body .tabbtn.tabbtn.tabbtn[data-tab="labelprinter"]{display:none !important}';
    document.head.appendChild(st);
    window.aikmBackend = function () { var b = document.getElementById("backendLink"); if (b) b.click(); };
  }
  function start() {
    hideOld();
    if (on) { apply();
      autoHide({ on: function () { return root.classList.contains("aikm-prem"); }, side: ".app-shell > .app-sidebar", main: ".app-shell > .app-main",
        pre: "html#aikm.aikm-prem body", pinAt: function (sd) { return sd; }, pinTop: 26 }); }
    var n = 0, t = setInterval(function () { if (headSwitch() || ++n > 60) clearInterval(t); }, 500); headSwitch();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  window.aikmPremium = function (v) { setPref(v ? "premium" : "classic"); location.reload(); };
})();
