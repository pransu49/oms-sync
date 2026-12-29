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
  var W = 256, KEY = "aikm_side";
  var mode = function () { try { var m = localStorage.getItem(KEY) || "on"; return m === "off" ? "off" : "on"; } catch (e) { return "on"; } };
  var setMode = function (m) { try { localStorage.setItem(KEY, m); } catch (e) {} apply(); };
  var B = "html body.aks-on";
  var css = document.createElement("style"); css.id = "aikmSideCss";
  var GOLD = "#C9A24B", T1 = "rgba(255,255,255,.92)", T2 = "rgba(255,255,255,.62)", HOV = "rgba(255,255,255,.07)", ACT = "linear-gradient(90deg,rgba(201,162,75,.24),rgba(201,162,75,.08))";
  var ITEM = "all:unset!important;box-sizing:border-box!important;cursor:pointer!important;display:flex!important;align-items:center!important;gap:10px!important;width:100%!important;height:36px!important;padding:0 12px!important;margin:0!important;border-radius:9px!important;" +
    "font:500 13px Inter,system-ui,sans-serif!important;letter-spacing:0!important;color:" + T1 + "!important;background:transparent!important;border:0!important;box-shadow:none!important;transform:none!important;white-space:nowrap!important;position:relative!important;text-align:left!important;justify-content:flex-start!important;transition:background .15s,color .15s!important";
  var LBL = "display:block!important;font:600 10px Inter,system-ui,sans-serif!important;letter-spacing:.12em!important;text-transform:uppercase!important;color:" + GOLD + "!important;opacity:.9;padding:0 12px!important;margin:18px 0 6px!important";
  var BADGE = "all:unset!important;margin-left:auto!important;min-width:22px!important;height:20px!important;padding:0 7px!important;box-sizing:border-box!important;border-radius:10px!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;" +
    "font:600 11px Inter,system-ui,sans-serif!important;font-variant-numeric:tabular-nums!important;background:rgba(255,255,255,.09)!important;color:" + T2 + "!important";
  css.textContent =
    /* the menu panel */
    B + " .ap-top{position:fixed!important;left:0!important;top:0!important;bottom:0!important;width:" + W + "px!important;height:auto!important;overflow-y:auto!important;overflow-x:hidden!important;z-index:60!important;display:flex!important;flex-direction:column!important;" +
      "background:linear-gradient(180deg,#0C1A2E 0%,#11233D 55%,#132845 100%)!important;border-right:1px solid rgba(201,162,75,.22)!important;box-shadow:8px 0 30px rgba(15,30,53,.16)!important;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.14) transparent}" +
    B + " .ap-top::-webkit-scrollbar{width:6px}" + B + " .ap-top::-webkit-scrollbar-thumb{background:rgba(255,255,255,.14);border-radius:3px}" +
    B + " .ap-top-in{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:0!important;padding:20px 14px 0!important;max-width:none!important;margin:0!important}" +
    B + " .ap-spacer{display:none!important}" +
    /* brand */
    B + " .ap-brand{display:flex!important;align-items:center!important;gap:12px!important;padding:0 6px 18px!important;margin:0 0 4px!important;border-bottom:1px solid rgba(255,255,255,.07)!important}" +
    B + " .ap-mark{width:38px!important;height:38px!important;flex:none!important;border-radius:11px!important;display:flex!important;align-items:center!important;justify-content:center!important;font:700 18px Lexend,sans-serif!important;color:#0F1E35!important;" +
      "background:linear-gradient(135deg,#F0D795,#C9A24B 55%,#A88232)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 4px 12px rgba(201,162,75,.25)!important}" +
    B + " .ap-back{display:block!important;font:600 10px Inter,sans-serif!important;letter-spacing:.1em!important;text-transform:uppercase!important;color:" + T2 + "!important;margin:0 0 2px!important}" + B + " .ap-back:hover{color:" + GOLD + "!important}" +
    B + " .ap-title{font:600 16px Lexend,sans-serif!important;color:#fff!important;margin:0!important;white-space:nowrap!important;letter-spacing:-.01em!important}" +
    /* accounts */
    B + " #spapiAccountSwitcherWrap.ap-seg{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:2px!important;padding:0!important;margin:0!important;background:transparent!important;border:0!important;box-shadow:none!important;width:auto!important;max-width:none!important;overflow:visible!important;border-radius:0!important}" +
    B + " #spapiAccountSwitcherWrap.ap-seg::before{content:'Account';" + LBL + "}" +
    B + " #spapiAccountSwitcherWrap.ap-seg button{" + ITEM + ";color:" + T2 + "!important}" +
    B + " #spapiAccountSwitcherWrap.ap-seg button::before{content:'';width:7px;height:7px;border-radius:50%;flex:none;background:rgba(255,255,255,.22)}" +
    B + " #spapiAccountSwitcherWrap.ap-seg button:hover{background:" + HOV + "!important;color:#fff!important}" +
    B + " #spapiAccountSwitcherWrap.ap-seg button.on{background:" + ACT + "!important;color:#fff!important;font-weight:600!important;box-shadow:inset 3px 0 0 " + GOLD + "!important}" +
    B + " #spapiAccountSwitcherWrap.ap-seg button.on::before{background:#4ADE80;box-shadow:0 0 0 3px rgba(74,222,128,.18)}" +
    /* owner 21 Dec 2026 "consuming too much space, make it a drop down": the account buttons stay in the page (their own handlers) but are hidden;
       #aksAcct (a select) clicks the matching button. */
    B + " #spapiAccountSwitcherWrap.ap-seg.aks-dd>button{display:none!important}" +
    B + " #aksAcct{all:unset!important;box-sizing:border-box!important;display:block!important;width:100%!important;height:38px!important;padding:0 34px 0 30px!important;border-radius:10px!important;cursor:pointer!important;" +
      "font:600 13px Inter,system-ui,sans-serif!important;color:#fff!important;background:rgba(255,255,255,.06) url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23E3C47A' stroke-width='2.5' stroke-linecap='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\") no-repeat right 12px center!important;border:1px solid rgba(255,255,255,.12)!important}" +
    B + " #aksAcct:hover{background-color:rgba(255,255,255,.1)!important}" +
    B + " #aksAcct:focus{border-color:" + GOLD + "!important}" +
    B + " #aksAcct option{color:#0F1E35;background:#fff;font-weight:500}" +
    B + " .aks-accw{position:relative!important;display:block!important}" +
    B + " .aks-accw::before{content:'';position:absolute;left:12px;top:50%;width:7px;height:7px;margin-top:-3.5px;border-radius:50%;background:#4ADE80;box-shadow:0 0 0 3px rgba(74,222,128,.18);pointer-events:none}" +
    "body:not(.aks-on) .aks-accw{display:none!important}" +
    /* sync row */
    B + " .ap-sync{display:flex!important;align-items:center!important;gap:8px!important;margin:14px 0 0!important;padding:10px 10px 10px 12px!important;border-radius:11px!important;background:rgba(255,255,255,.045)!important;border:1px solid rgba(255,255,255,.07)!important}" +
    B + " .ap-sync .ap-chip{flex:1!important;min-width:0!important;font:500 11.5px Inter,sans-serif!important;color:" + T2 + "!important;white-space:normal!important;line-height:1.35!important;background:none!important;border:0!important;padding:0!important}" +
    B + " .ap-sync .ap-icon-btn{width:30px!important;height:30px!important;flex:none!important;border-radius:8px!important}" +
    B + " .ap-sync>*:not(.ap-chip):not(.ap-icon-btn):not(#aksBack){display:none!important}" +
    /* action area */
    B + " .ap-act{padding:0 14px 8px!important;margin:0!important;background:none!important}" +
    B + " .ap-act .ap-act-in{display:flex!important;flex-direction:column!important;align-items:stretch!important;flex-wrap:nowrap!important;gap:0!important;padding:14px 0 0!important;margin:14px 0 0!important;border-top:1px solid rgba(255,255,255,.07)!important}" +
    B + " .ap-top .ap-act .ap-act-in>.ap-tsearch," + B + " .ap-act .ap-tsearch{order:-2!important;display:flex!important;align-items:center!important;height:38px!important;min-width:0!important;max-width:none!important;width:100%!important;flex:none!important;margin:0!important;box-sizing:border-box!important;border-radius:10px!important}" +
    B + " .ap-act .ap-tsearch input{text-align:left!important;width:100%!important;height:100%!important;box-sizing:border-box!important}" +
    B + " .ap-act #aksViews{order:-1!important}" +
    B + " .ap-act .ap-act-in>#ahPill{order:9!important;" + ITEM + ";height:32px!important;margin:16px 0 0!important;font-size:12px!important;color:" + T2 + "!important;background:rgba(255,255,255,.045)!important;border:1px solid rgba(255,255,255,.07)!important}" +
    /* groups (List / Fix / Prices & robot) + Views */
    B + " .ap-top .ap-act .smn-p," + B + " .aks-grp{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:2px!important;padding:0!important;margin:0!important;background:transparent!important;border:0!important;border-radius:0!important;box-shadow:none!important}" +
    B + " .ap-top .ap-act .smn-p>.smn-l," + B + " .aks-l{" + LBL + "}" +
    B + " .ap-top .ap-act .smn-p>button{" + ITEM + "}" +
    B + " .ap-top .ap-act .smn-p>button:hover{background:" + HOV + "!important;color:#fff!important}" +
    B + " .ap-top .ap-act .smn-p>button .ap-ic," + B + " .ap-top .ap-act .smn-p>button>svg{width:16px!important;height:16px!important;flex:none!important;display:inline-flex!important;color:#E3C47A!important;opacity:.95}" +
    B + " .ap-top .ap-act .smn-p>button b," + B + " .ap-top .ap-act .smn-p>button span:not(.ap-ic):not(.smn-lbl){" + BADGE + "}" +
    B + " .ap-top .ap-act .smn-p>button#cfOpen b," + B + " .ap-top .ap-act .smn-p>button#llOpen b," + B + " .ap-top .ap-act .smn-p>button#cfOpen span:not(.ap-ic):not(.smn-lbl)," + B + " .ap-top .ap-act .smn-p>button#llOpen span:not(.ap-ic):not(.smn-lbl){background:rgba(229,72,77,.9)!important;color:#fff!important}" +
    B + " .ap-top .ap-act .smn-p>button#aaOpen{justify-content:center!important;height:38px!important;margin:0 0 4px!important;font-weight:600!important;color:#0F1E35!important;" +
      "background:linear-gradient(135deg,#F0D795,#C9A24B 55%,#A88232)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.45),0 6px 16px rgba(201,162,75,.22)!important}" +
    B + " .ap-top .ap-act .smn-p>button#aaOpen:hover{filter:brightness(1.05)}" + B + " .ap-top .ap-act .smn-p>button#aaOpen .ap-ic{color:#0F1E35!important}" +
    /* Views = the moved tab bar */
    B + " #aksViews .rtabbar{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:2px!important;background:transparent!important;border:0!important;padding:0!important;margin:0!important;overflow:visible!important;width:auto!important;box-shadow:none!important;border-radius:0!important}" +
    B + " #aksViews .rtabbtn{" + ITEM + "}" +
    B + " #aksViews .rtabbtn[style*='display: none']," + B + " #aksViews .rtabbtn[hidden]{display:none!important}" +
    B + " #aksViews .rtabbtn:hover{background:" + HOV + "!important;color:#fff!important}" +
    B + " #aksViews .rtabbtn.active{background:" + ACT + "!important;color:#fff!important;font-weight:600!important;box-shadow:inset 3px 0 0 " + GOLD + "!important}" +
    B + " #aksViews .rtabbtn i," + B + " #aksViews .rtabbtn svg{width:16px!important;height:16px!important;font-size:16px!important;flex:none!important;color:#E3C47A!important;margin:0!important}" +
    B + " #aksViews .rtabbtn .rtab-count{" + BADGE + "}" +
    B + " #aksViews .rtabbtn.active .rtab-count{background:" + GOLD + "!important;color:#0F1E35!important}" +
    B + " #aksViews .rtabbtn::after," + B + " #aksViews .rtabbtn::before{display:none!important}" +
    /* keep every label on the same line: rows without an icon get an empty 16 px icon slot */
    B + " #aksViews .rtabbtn:not(:has(>i)):not(:has(>svg)):not(:has(>.ap-ic))::before," + B + " .ap-top .ap-act .smn-p>button:not(#aaOpen):not(:has(>.ap-ic)):not(:has(>svg)):not(:has(>i))::before{content:''!important;display:block!important;width:16px;height:16px;flex:none;background:radial-gradient(circle,rgba(227,196,122,.85) 0 2.5px,transparent 3px)}" +
    /* POLISH (owner 22 Dec 2026 "align this side menu properly with premium look"): label text in its own span that cuts with "…" so the count badge
       never leaves the menu, empty "-" badges hidden, every row gets a real line icon (no emoji, no dot), thin scrollbar only on hover. */
    B + " .ap-top .aks-t{flex:1 1 auto!important;min-width:0!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important;display:block!important}" +
    B + " .ap-top .aks-nb{display:none!important}" +
    B + " .ap-top .aks-ico{width:16px!important;height:16px!important;flex:none!important;color:#E3C47A!important;opacity:.95;display:inline-flex!important}" +
    B + " .ap-top .aks-ico svg{width:16px;height:16px}" +
    B + " .ap-top .ap-act .smn-p>button.aks-hasico::before," + B + " #aksViews .rtabbtn.aks-hasico::before{display:none!important;content:none!important}" +
    B + " .ap-top .ap-act .smn-p>button b," + B + " .ap-top .ap-act .smn-p>button span.aks-badge," + B + " #aksViews .rtabbtn .rtab-count{flex:none!important}" +
    B + " .ap-top{scrollbar-color:transparent transparent}" + B + " .ap-top:hover{scrollbar-color:rgba(255,255,255,.16) transparent}" +
    B + " .ap-top::-webkit-scrollbar-thumb{background:transparent!important}" + B + " .ap-top:hover::-webkit-scrollbar-thumb{background:rgba(255,255,255,.16)!important}" +
    B + " .ap-top .ap-act .smn-p>button," + B + " #aksViews .rtabbtn{overflow:hidden!important}" +
    B + " .ap-top .ap-act .smn-p+.smn-p," + B + " #aksViews+.smn-p{margin-top:4px!important}" +
    /* main area uses the rest of the screen */
    B + " .ap-main{margin-left:" + W + "px!important;padding:20px 24px 40px!important;max-width:none!important}" +
    B + " .ap-bar:empty," + B + " .ap-bar.aks-empty{display:none!important}" +
    B + " .ap-scroll{max-height:calc(100vh - 210px)!important}" +
    /* foot */
    ".aks-foot{display:flex;padding:14px 26px 20px;margin-top:auto}" +
    ".aks-foot button{all:unset;cursor:pointer;font:500 11.5px Inter,sans-serif;color:rgba(255,255,255,.45);padding:5px 0}.aks-foot button:hover{color:" + GOLD + "}" +
    "html body:not(.aks-on) .aks-foot{display:none!important}" +
    "#aksBack{all:unset;display:none;cursor:pointer;font:600 12px Inter,sans-serif;color:#fff;background:rgba(201,162,75,.25);border:1px solid rgba(201,162,75,.55);border-radius:9px;padding:7px 12px;white-space:nowrap}" +
    "html body.aks-off-show #aksBack{display:inline-flex!important}" +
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
  function acctDD(on) {
    var w = document.getElementById("spapiAccountSwitcherWrap"); if (!w) return;
    w.classList.toggle("aks-dd", on); if (!on) return;
    var btns = Array.prototype.filter.call(w.querySelectorAll(":scope>button"), function (b) { return (b.textContent || "").trim(); });
    if (!btns.length) return;
    var box = w.querySelector(".aks-accw"), sel = box && box.querySelector("select");
    if (!box) { box = document.createElement("div"); box.className = "aks-accw"; sel = document.createElement("select"); sel.id = "aksAcct"; sel.title = "Switch Amazon account";
      sel.addEventListener("change", function () { var b = btns2()[+sel.value]; if (b) b.click(); setTimeout(function () { acctDD(true); }, 300); });
      box.appendChild(sel); w.appendChild(box); }
    function btns2() { return Array.prototype.filter.call(w.querySelectorAll(":scope>button"), function (b) { return (b.textContent || "").trim(); }); }
    var key = btns.map(function (b) { return b.textContent.trim() + (b.classList.contains("on") ? "*" : ""); }).join("|");
    if (sel.dataset.k === key) return; sel.dataset.k = key;
    sel.innerHTML = btns.map(function (b, i) { return '<option value="' + i + '"' + (b.classList.contains("on") ? " selected" : "") + ">" + b.textContent.trim().replace(/</g, "&lt;") + "</option>"; }).join("");
  }
  var ICO = {
    box: '<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
    down: '<path d="M3 7l6 6 4-4 8 8"/><path d="M21 11v6h-6"/>',
    moon: '<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/>',
    wand: '<path d="M15 4V2M15 10V8M11 6H9M21 6h-2M18 3l-1.5 1.5M12 9l-9 9 3 3 9-9"/>',
    pulse: '<path d="M3 12h4l3 8 4-16 3 8h4"/>',
    tag: '<path d="M20.6 13.4L13.4 20.6a2 2 0 01-2.8 0L3 13V3h10l7.6 7.6a2 2 0 010 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4z"/><path d="M17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3"/>',
    doc: '<path d="M14 3H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    store: '<path d="M3 9l1.5-5h15L21 9M4 9v11h16V9"/><path d="M3 9a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0M9 20v-6h6v6"/>',
    dot: '<circle cx="12" cy="12" r="3"/>'
  };
  function icoFor(b, t) {
    var id = b.id || "", k = /sxOpen/.test(id) ? "store" : /moq|lsOpen/i.test(id + t) ? "box" : /loss → price|price up/i.test(t) ? "up" : /in loss|llOpen/i.test(id + t) ? "down" : /no orders|noOpen/i.test(id + t) ? "moon" :
      /auto map|amOpen/i.test(id + t) ? "wand" : /robot status|rsOpen/i.test(id + t) ? "pulse" : /price|psOpen/i.test(id + t) ? "tag" : /buy box/i.test(t) ? "trophy" :
      /new listing|nlOpen/i.test(id + t) ? "doc" : /fix cost|cfOpen|attention|atOpen/i.test(id + t) ? "alert" : /brand/i.test(t) ? "shield" : "dot";
    return '<span class="ap-ic aks-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICO[k] + "</svg></span>";
  }
  var EMO = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u200D]/gu;
  function polish(on) {
    if (!on) return;
    var btns = Array.prototype.slice.call(document.querySelectorAll(".ap-top .ap-act .smn-p>button:not(#aaOpen), #aksViews .rtabbtn"));
    btns.forEach(function (b) {
      // label text -> one span (emoji removed, long names shortened)
      var tn = Array.prototype.filter.call(b.childNodes, function (n) { return n.nodeType === 3 && n.nodeValue.replace(EMO, "").trim(); });
      if (tn.length && !b.querySelector(":scope>.aks-t")) {
        var txt = tn.map(function (n) { return n.nodeValue; }).join(" ").replace(EMO, "").replace(/\s+/g, " ").trim();
        if (/top sellers/i.test(txt)) { b.title = b.title || txt; txt = txt.replace(/\s*·\s*top sellers/i, ""); }
        var sp = document.createElement("span"); sp.className = "aks-t"; sp.textContent = txt;
        tn.forEach(function (n) { n.remove(); });
        var badge = b.querySelector(":scope>b, :scope>.rtab-count, :scope>span:not(.ap-ic):not(.aks-ico):not(.aks-t)");
        b.insertBefore(sp, badge || null);
      }
      // stray emoji inside child spans
      Array.prototype.forEach.call(b.querySelectorAll(":scope>span:not(.aks-t):not(.aks-ico):not(.ap-ic)"), function (x) {
        if (!/\d/.test(x.textContent) && x.textContent.replace(EMO, "").trim() === "" && !x.querySelector("svg")) x.style.display = "none"; });
      // icon: keep the button's own, else ours
      var mineIc = b.querySelector(":scope>.aks-ico"); if (mineIc && b.querySelector(":scope>.ap-ic:not(.aks-ico), :scope>svg, :scope>i")) mineIc.remove();   // its own icon arrived later: never two
      var has = b.querySelector(":scope>.ap-ic, :scope>svg, :scope>i, :scope>.aks-ico");
      if (!has) b.insertAdjacentHTML("afterbegin", icoFor(b, b.textContent || ""));
      b.classList.add("aks-hasico");
      // empty count badges ("-", "–", "0" on views that load later)
      Array.prototype.forEach.call(b.querySelectorAll(":scope>b, :scope>.rtab-count, :scope>span:not(.aks-t):not(.aks-ico):not(.ap-ic)"), function (x) {
        x.classList.toggle("aks-nb", /^\s*[-–—]?\s*$/.test(x.textContent)); });
    });
  }
  function apply() {
    var m = mode(), on = m !== "off", body = document.body; if (!body) return;
    body.classList.toggle("aks-on", on); body.classList.toggle("aks-off-show", !on);
    keepLast(); chrome(); views(on); acctDD(on); polish(on);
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
  var n = 0; (function loop() { try { apply(); } catch (e) {} setTimeout(loop, ++n < 40 ? 500 : 2500); })();
  autoHide({ on: function () { return document.body.classList.contains("aks-on"); }, side: ".ap-top", main: ".ap-main",
    pre: "html body.aks-on", pinAt: function (sd) { return sd; }, pinTop: 6 });
})();
