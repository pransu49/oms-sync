/* ===== AIKM SIDE MENU on the Amazon page (owner 19 Dec 2026: "window aligned with side menu like the console, data on full screen") =====
   Turns the dark top header (.ap-top: brand, accounts, sync, LIST / FIX / PRICES & ROBOT groups, search, API pill) into a fixed LEFT
   side menu and moves the tab bar (#spapiRtabbar: Orders, Inventory, Competitor Pricing, ...) into it as "Views", so the tables get the
   full screen height and width. Nothing is rebuilt: the same elements are restyled / moved, their own click handlers stay.
   "Top menu" (bottom of the side menu) switches back to the old top header (localStorage aikm_side = off).
   Our <style> is kept the LAST one in <head> (the ultra skin re-appends itself for 20 s). Design only, 0 Firebase.
   Loaded by the block "aikmSideMenuJs" in console/amazon-name-search.js. ===== */
(function () {
  if (window.__aikmSideMenu) return; window.__aikmSideMenu = true;
  if (/[?&]app=meesho/.test(location.search) || window.AIKM_EMBED) return;
  var W = 250, WC = 62, KEY = "aikm_side";
  var mode = function () { try { var m = localStorage.getItem(KEY) || "on"; return m === "off" ? "off" : "on"; } catch (e) { return "on"; } };
  var setMode = function (m) { try { localStorage.setItem(KEY, m); } catch (e) {} apply(); };
  var B = "html body.aks-on", C = "html body.aks-on.aks-min";
  var css = document.createElement("style"); css.id = "aikmSideCss";
  css.textContent =
    B + " .ap-top{position:fixed!important;left:0!important;top:0!important;bottom:0!important;width:" + W + "px!important;height:auto!important;overflow-y:auto!important;overflow-x:hidden!important;z-index:60!important;" +
      "display:flex!important;flex-direction:column!important;background:linear-gradient(180deg,#0F1E35 0%,#132845 100%)!important;box-shadow:1px 0 0 rgba(201,162,75,.35),6px 0 24px rgba(15,30,53,.18)!important;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.15) transparent}" +
    B + " .ap-top-in{flex-direction:column!important;align-items:stretch!important;gap:12px!important;padding:18px 14px 6px!important;max-width:none!important}" +
    B + " .ap-spacer{display:none!important}" +
    B + " .ap-brand{gap:10px!important;padding:0 4px}" + B + " .ap-title{font-size:16px!important;white-space:nowrap}" +
    B + " #spapiAccountSwitcherWrap.ap-seg{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:2px!important;padding:4px!important;border-radius:12px!important;width:auto!important;max-width:none!important;overflow:visible!important}" +
    B + " #spapiAccountSwitcherWrap.ap-seg button{text-align:left!important;justify-content:flex-start!important;padding:8px 12px!important;font-size:13px!important;border-radius:8px!important;width:auto!important}" +
    B + " .ap-sync{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;padding:0 2px}" +
    B + " .ap-sync .ap-chip{font-size:11.5px!important;white-space:normal!important;line-height:1.35}" +
    B + " .ap-act{padding:0 10px 18px!important;margin:0!important}" +
    B + " .ap-act .ap-act-in{display:flex!important;flex-direction:column!important;align-items:stretch!important;flex-wrap:nowrap!important;gap:6px!important;padding-top:12px!important;border-top:1px solid rgba(255,255,255,.08)!important}" +
    B + " .ap-act .ap-tsearch{order:-2!important;width:auto!important;max-width:none!important;flex:none!important;margin:0 2px 4px!important}" +
    B + " .ap-act .ap-tsearch input{width:100%!important}" +
    B + " .ap-act #aksViews{order:-1}" +
    B + " .ap-act .ap-act-in>#ahPill{order:9!important;align-self:flex-start;margin:8px 4px 0!important}" +
    B + " .ap-top .ap-act .smn-p,.aks-grp{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:1px!important;padding:0!important;margin:8px 0 0!important;background:transparent!important;border:0!important;border-radius:0!important}" +
    B + " .ap-top .ap-act .smn-p>.smn-l,.aks-l{display:block;font:600 10px Inter,sans-serif!important;letter-spacing:.1em!important;text-transform:uppercase!important;color:#C9A24B!important;padding:6px 12px 4px!important;margin:0!important}" +
    B + " .ap-top .ap-act .smn-p>button{width:100%!important;height:36px!important;justify-content:flex-start!important;padding:0 12px!important;font-size:13px!important;border-radius:9px!important}" +
    B + " .ap-top .ap-act .smn-p>button b," + B + " .ap-top .ap-act .smn-p>button span:not(.ap-ic):not(.smn-lbl){margin-left:auto!important}" +
    B + " .ap-top .ap-act .smn-p>button#aaOpen{justify-content:center!important;margin-bottom:4px!important}" +
    /* Views (the moved tab bar) */
    B + " #aksViews .rtabbar{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:1px!important;background:transparent!important;border:0!important;padding:0!important;margin:0!important;overflow:visible!important;width:auto!important;box-shadow:none!important}" +
    B + " #aksViews .rtabbtn{all:unset!important;box-sizing:border-box!important;cursor:pointer!important;display:flex!important;align-items:center!important;gap:9px!important;height:36px!important;padding:0 12px!important;border-radius:9px!important;" +
      "font:500 13px Inter,sans-serif!important;color:rgba(255,255,255,.85)!important;white-space:nowrap!important;position:relative!important}" +
    B + " #aksViews .rtabbtn[style*='display: none'],"+ B + " #aksViews .rtabbtn[hidden]{display:none!important}" +
    B + " #aksViews .rtabbtn:hover{background:rgba(255,255,255,.09)!important;color:#fff!important}" +
    B + " #aksViews .rtabbtn.active{background:rgba(201,162,75,.18)!important;color:#fff!important;font-weight:600!important;box-shadow:inset 3px 0 0 #C9A24B!important}" +
    B + " #aksViews .rtabbtn i," + B + " #aksViews .rtabbtn svg{color:#E3C47A!important;flex:none}" +
    B + " #aksViews .rtabbtn .rtab-count{margin-left:auto!important;background:rgba(255,255,255,.10)!important;color:rgba(255,255,255,.8)!important;font:600 11px Inter,sans-serif!important;border-radius:9px!important;padding:1px 7px!important}" +
    B + " #aksViews .rtabbtn.active .rtab-count{background:#C9A24B!important;color:#0F1E35!important}" +
    B + " #aksViews .rtabbtn::after," + B + " #aksViews .rtabbtn::before{display:none!important}" +
    /* main area uses the rest of the screen */
    B + " .ap-main{margin-left:" + W + "px!important;padding:18px 22px 40px!important;max-width:none!important}" +
    B + " .ap-bar:empty," + B + " .ap-bar.aks-empty{display:none!important}" +
    B + " .ap-scroll{max-height:calc(100vh - 210px)!important}" +
    /* collapse button */
    ".aks-tg{all:unset;cursor:pointer;display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:8px;color:rgba(255,255,255,.7);font-size:16px;margin-left:auto}" +
    ".aks-tg:hover{background:rgba(255,255,255,.1);color:#fff}" +
    ".aks-foot{display:flex;gap:6px;padding:10px 12px 16px;margin-top:auto}" +
    ".aks-foot button{all:unset;cursor:pointer;font:500 11.5px Inter,sans-serif;color:rgba(255,255,255,.55);padding:5px 8px;border-radius:7px}.aks-foot button:hover{color:#fff;background:rgba(255,255,255,.08)}" +
    "html body:not(.aks-on) .aks-tg,html body:not(.aks-on) .aks-foot{display:none!important}" +
        "#aksBack{all:unset;display:none;cursor:pointer;font:600 12px Inter,sans-serif;color:#fff;background:rgba(201,162,75,.25);border:1px solid rgba(201,162,75,.55);border-radius:9px;padding:7px 12px;white-space:nowrap}" +
    "html body.aks-off-show #aksBack{display:inline-flex!important}" +
    /* collapsed = thin strip, icons only */
    C + " .ap-top{width:" + WC + "px!important}" + C + " .ap-main{margin-left:" + WC + "px!important}" +
    C + " .ap-title," + C + " .ap-back," + C + " #spapiAccountSwitcherWrap," + C + " .ap-sync .ap-chip," + C + " .ap-act .ap-tsearch," + C + " .ap-act #ahPill," + C + " .smn-l," + C + " .aks-l," + C + " .aks-foot{display:none!important}" +
    C + " .ap-top-in{padding:14px 8px 6px!important;align-items:center!important}" + C + " .ap-sync{flex-direction:column!important}" +
    C + " .ap-act{padding:0 8px 14px!important}" +
    C + " .ap-top .ap-act .smn-p>button," + C + " #aksViews .rtabbtn{width:46px!important;padding:0!important;justify-content:center!important;font-size:0!important;gap:0!important}" +
    C + " .ap-top .ap-act .smn-p>button>*:not(.ap-ic):not(svg)," + C + " #aksViews .rtabbtn>*:not(i):not(svg){display:none!important}" +
    C + " .aks-tg{margin:0 auto}" +
    "@media (max-width:900px){" + B + " .ap-top{position:sticky!important;width:auto!important;bottom:auto!important}" + B + " .ap-main{margin-left:0!important}}";

  function keepLast() { if (css.parentNode !== document.head || document.head.lastElementChild !== css) document.head.appendChild(css); }
  var home = null; // where the tab bar lived, to put it back for "Top menu"
  function views(on) {
    var tb = document.getElementById("spapiRtabbar"); if (!tb) return;
    if (on) {
      var act = document.querySelector(".ap-top .ap-act-in"); if (!act) return;
      var v = document.getElementById("aksViews");
      if (!v) { v = document.createElement("div"); v.id = "aksViews"; v.className = "aks-grp"; v.innerHTML = '<span class="aks-l">Views</span>'; }
      if (v.parentNode !== act) act.insertBefore(v, act.firstChild);
      if (tb.parentNode !== v) { if (!home) home = { p: tb.parentNode, n: tb.nextSibling }; v.appendChild(tb); }
      var bar = home && home.p; if (bar && bar.classList) bar.classList.toggle("aks-empty", !bar.querySelector("button,input,select,a,.mg-sw"));
    } else if (home && tb.parentNode && tb.parentNode.id === "aksViews") {
      home.p.insertBefore(tb, home.n && home.n.parentNode === home.p ? home.n : null); home.p.classList && home.p.classList.remove("aks-empty");
      var vv = document.getElementById("aksViews"); vv && vv.remove();
    }
  }
  function chrome() {
    var top = document.querySelector(".ap-top"); if (!top) return;
    if (!document.getElementById("aksFoot")) { var f = document.createElement("div"); f.id = "aksFoot"; f.className = "aks-foot";
      f.innerHTML = '<button type="button" id="aksTop" title="Put the menu back at the top of the page">↑ Top menu</button>'; top.appendChild(f);
      f.querySelector("#aksTop").onclick = function () { setMode("off"); }; }
    else if (top.lastElementChild !== document.getElementById("aksFoot")) top.appendChild(document.getElementById("aksFoot"));
    var sync = top.querySelector(".ap-sync");
    if (sync && !document.getElementById("aksBack")) { var b = document.createElement("button"); b.type = "button"; b.id = "aksBack"; b.textContent = "⇤ Side menu"; b.title = "Show the menu on the left";
      b.onclick = function () { setMode("on"); }; sync.insertBefore(b, sync.firstChild); }
  }
  function apply() {
    var m = mode(), on = m !== "off", body = document.body; if (!body) return;
    body.classList.toggle("aks-on", on); body.classList.toggle("aks-min", m === "min"); body.classList.toggle("aks-off-show", !on);
    keepLast(); chrome(); views(on);
  }
  var n = 0; (function loop() { try { apply(); } catch (e) {} setTimeout(loop, ++n < 40 ? 500 : 2500); })();
})();
