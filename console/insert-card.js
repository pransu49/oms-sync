/* ===== AIKM · PARCEL INSERT CARD with packer name (owner 22 Dec 2026) =====
   "Add an option in our tool to print it with the packer name": the black-and-white "Thank You" insert card (console/assets/insert-card.png,
   QR = https://www.amazon.in/gp/css/order-history, checked) printed on A4 with the packer's name written on the "Packed with love by" line.
   Button "Insert card" (printer icon) on the AIKM dashboard (/pages/aikm, header) and the console (bottom-left); window.aikmInsertCard() opens it.
   Packer names are remembered per computer (localStorage aikm_packers). 4 cards per A4 (92 x 138 mm) or 9 per A4 (62 x 93 mm), single side.
   Loaded by the block at the end of console/aikm-balance.js (dashboard) and console/refund-tab.js (console). 0 Firebase. ===== */
(function () {
  if (window.__aikmInsertCard) return; window.__aikmInsertCard = true;
  var IMG = "https://raw.githubusercontent.com/pransu49/oms-sync/main/console/assets/insert-card.png";
  var IMG2 = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@main/console/assets/insert-card.png";
  var LS = "aikm_packers";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var names = function () { try { return JSON.parse(localStorage.getItem(LS) || "[]"); } catch (e) { return []; } };
  var saveName = function (n) { try { var a = names().filter(function (x) { return x.toLowerCase() !== n.toLowerCase(); }); a.unshift(n); localStorage.setItem(LS, JSON.stringify(a.slice(0, 20))); } catch (e) {} };
  var dropName = function (n) { try { localStorage.setItem(LS, JSON.stringify(names().filter(function (x) { return x !== n; }))); } catch (e) {} };
  var PRN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/></svg>';

  var css = document.createElement("style"); css.id = "aikmIcCss";
  css.textContent = [
    "#icBtn{position:fixed;left:16px;bottom:16px;z-index:900;display:inline-flex;align-items:center;gap:7px;height:38px;padding:0 14px;border-radius:20px;border:1px solid rgba(201,162,75,.55);background:#0F1E35;color:#F4EEDD;font:600 12.5px Inter,system-ui,sans-serif;cursor:pointer;box-shadow:0 8px 20px -8px rgba(15,30,53,.6)}",
    "#icBtn:hover{background:#16294A}#icBtn svg{color:#E3C47A}",
    "#icBtn.in-head{position:static;box-shadow:none;height:34px;border-radius:10px}",
    "#icOv{position:fixed;inset:0;z-index:4000;background:rgba(10,18,32,.55);display:flex;align-items:center;justify-content:center;padding:16px}",
    "#icBox{background:#fff;border-radius:16px;width:min(820px,100%);max-height:94vh;overflow:auto;display:grid;grid-template-columns:260px 1fr;box-shadow:0 30px 60px -20px rgba(0,0,0,.5);font:13px Inter,system-ui,sans-serif;color:#1F2937}",
    "#icBox .pv{background:#F4F1EA;display:flex;align-items:center;justify-content:center;padding:18px;border-radius:16px 0 0 16px}",
    "#icBox .card{position:relative;width:100%;aspect-ratio:2/3;background:#fff;box-shadow:0 6px 18px -8px rgba(0,0,0,.35)}",
    "#icBox .card img{width:100%;height:100%;display:block}",
    "#icBox .nm{position:absolute;left:46.5%;width:37.5%;top:88.6%;height:4.3%;display:flex;align-items:flex-end;justify-content:center;font-family:'Kalam','Patrick Hand',cursive;font-weight:700;color:#000;white-space:nowrap;line-height:1}",
    "#icBox .fm{padding:20px 22px;display:flex;flex-direction:column;gap:14px}",
    "#icBox h3{margin:0;font:600 17px Lexend,Inter,sans-serif;color:#0F1E35;display:flex;align-items:center;gap:8px}#icBox h3 svg{color:#C9A24B}",
    "#icBox label{font:600 11px Inter,sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#6B7280;display:block;margin-bottom:6px}",
    "#icBox input[type=text],#icBox select,#icBox input[type=number]{width:100%;height:42px;border:1px solid #E3DCCB;border-radius:10px;padding:0 12px;font:600 15px Inter,sans-serif;color:#0F1E35;box-sizing:border-box;background:#FBF8F1}",
    "#icBox input:focus,#icBox select:focus{outline:2px solid #C9A24B;outline-offset:-1px}",
    "#icBox .chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}",
    "#icBox .chips span{display:inline-flex;align-items:center;gap:6px;padding:5px 6px 5px 11px;border-radius:20px;background:#F3F4F6;font:600 12px Inter,sans-serif;cursor:pointer}",
    "#icBox .chips span.on{background:#0F1E35;color:#fff}#icBox .chips i{font-style:normal;opacity:.5;padding:0 4px}#icBox .chips i:hover{opacity:1}",
    "#icBox .row2{display:grid;grid-template-columns:1fr 1fr;gap:10px}",
    "#icBox .hint{font-size:12px;color:#6B7280;line-height:1.5}",
    "#icBox .act{display:flex;gap:8px;margin-top:auto}",
    "#icBox .act button{height:44px;border-radius:11px;font:600 14px Inter,sans-serif;cursor:pointer;border:1px solid #E3DCCB;background:#fff;color:#0F1E35;padding:0 16px}",
    "#icBox .act .go{flex:1;background:#0F1E35;border-color:#0F1E35;color:#fff;display:inline-flex;align-items:center;justify-content:center;gap:8px}#icBox .act .go svg{color:#E3C47A}",
    "@media (max-width:640px){#icBox{grid-template-columns:1fr}#icBox .pv{border-radius:16px 16px 0 0;padding:14px}#icBox .card{width:180px}#icBtn{left:10px;bottom:76px}}"
  ].join("");
  document.head.appendChild(css);
  var font = document.createElement("link"); font.rel = "stylesheet"; font.href = "https://fonts.googleapis.com/css2?family=Kalam:wght@700&display=swap"; document.head.appendChild(font);

  function fitName(el) {   // shrink a long name so it stays on the line
    var box = el.parentNode; if (!box) return; var w = box.clientWidth, base = w * 0.043;
    el.style.fontSize = base + "px"; var tries = 0;
    while (el.scrollWidth > el.clientWidth + 1 && tries++ < 20) { base *= 0.92; el.style.fontSize = base + "px"; }
  }

  function open() {
    if (document.getElementById("icOv")) return;
    var list = names(), cur = list[0] || "";
    var ov = document.createElement("div"); ov.id = "icOv";
    ov.innerHTML = '<div id="icBox" role="dialog" aria-label="Print insert card">' +
      '<div class="pv"><div class="card"><img src="' + IMG + '" alt="Insert card" onerror="this.onerror=null;this.src=\'' + IMG2 + '\'"><div class="nm" id="icNm"></div></div></div>' +
      '<div class="fm"><h3>' + PRN + 'Parcel insert card</h3>' +
        '<div><label for="icName">Packer name</label><input id="icName" type="text" maxlength="24" placeholder="e.g. Ramesh" autocomplete="off" value="' + esc(cur) + '">' +
        '<div class="chips" id="icChips"></div></div>' +
        '<div class="row2"><div><label for="icSize">Card size</label><select id="icSize"><option value="4">Big · 4 per A4 page</option><option value="9">Small · 9 per A4 page</option></select></div>' +
        '<div><label for="icPages">A4 pages</label><input id="icPages" type="number" min="1" max="50" value="1"></div></div>' +
        '<div class="hint" id="icHint"></div>' +
        '<div class="hint">Black &amp; white, single side. Cut along the light lines. The QR opens the buyer\'s Amazon orders.</div>' +
        '<div class="act"><button type="button" id="icClose">Close</button><button type="button" class="go" id="icPrint">' + PRN + 'Print</button></div>' +
      "</div></div>";
    document.body.appendChild(ov);
    var $ = function (id) { return document.getElementById(id); };
    function chips() {
      var v = $("icName").value.trim().toLowerCase();
      $("icChips").innerHTML = names().map(function (n) { return '<span data-n="' + esc(n) + '" class="' + (n.toLowerCase() === v ? "on" : "") + '">' + esc(n) + '<i data-x="' + esc(n) + '" title="Remove">×</i></span>'; }).join("");
    }
    function upd() {
      var n = $("icName").value.trim(); $("icNm").textContent = n; fitName($("icNm"));
      var per = +$("icSize").value, pg = Math.max(1, Math.min(50, +$("icPages").value || 1));
      $("icHint").innerHTML = "<b>" + per * pg + " cards</b> with " + (n ? "“" + esc(n) + "”" : "an empty name line") + ".";
      chips();
    }
    $("icName").addEventListener("input", upd); $("icSize").addEventListener("change", upd); $("icPages").addEventListener("input", upd);
    $("icChips").addEventListener("click", function (e) {
      var x = e.target.closest("[data-x]"); if (x) { dropName(x.getAttribute("data-x")); upd(); return; }
      var c = e.target.closest("[data-n]"); if (c) { $("icName").value = c.getAttribute("data-n"); upd(); }
    });
    $("icClose").onclick = function () { ov.remove(); };
    ov.addEventListener("click", function (e) { if (e.target === ov) ov.remove(); });
    $("icPrint").onclick = function () {
      var n = $("icName").value.trim(); if (n) saveName(n);
      printCards(n, +$("icSize").value, Math.max(1, Math.min(50, +$("icPages").value || 1)));
    };
    var img = ov.querySelector(".card img"); img.addEventListener("load", upd);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(upd);
    upd(); setTimeout(function () { $("icName").focus(); $("icName").select(); }, 50);
  }

  // A4 with a safe border for home/office printers: Big = 4 per page (2 x 2, 92 x 138 mm), Small = 9 per page (3 x 3, 62 x 93 mm).
  function printCards(name, per, pages) {
    var cols = per === 9 ? 3 : 2, w = per === 9 ? 62 : 92, h = w * 1.5, gapX = 4, gapY = 3;
    var fs = (w * 0.043).toFixed(2);
    var card = '<div class="c"><img src="' + IMG + '" onerror="this.onerror=null;this.src=\'' + IMG2 + '\'"><div class="n"><span>' + esc(name) + "</span></div></div>";
    var page = '<section class="p">' + new Array(per + 1).join(card) + "</section>";
    var html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Insert cards' + (name ? " · " + esc(name) : "") + "</title>" +
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Kalam:wght@700&display=swap">' +
      "<style>@page{size:A4;margin:0}html,body{margin:0;padding:0;background:#fff}" +
      ".p{width:210mm;height:297mm;box-sizing:border-box;display:grid;grid-template-columns:repeat(" + cols + "," + w + "mm);grid-auto-rows:" + h + "mm;gap:" + gapY + "mm " + gapX + "mm;justify-content:center;align-content:center;page-break-after:always;break-after:page}" +
      ".p:last-child{page-break-after:auto;break-after:auto}" +
      ".c{position:relative;width:" + w + "mm;height:" + h + "mm;outline:0.2mm dashed #bbb;overflow:hidden}.c img{width:100%;height:100%;display:block}" +
      ".n{position:absolute;left:46.5%;width:37.5%;top:88.6%;height:4.3%;display:flex;align-items:flex-end;justify-content:center;font-family:'Kalam',cursive;font-weight:700;font-size:" + fs + "mm;line-height:1;color:#000;white-space:nowrap;overflow:hidden}" +
      "@media screen{body{background:#888}.p{background:#fff;margin:10px auto;box-shadow:0 2px 10px rgba(0,0,0,.3)}}</style></head><body>" +
      new Array(pages + 1).join(page) +
      "<script>(function(){var imgs=[].slice.call(document.images),left=imgs.length;function fit(){[].forEach.call(document.querySelectorAll('.n span'),function(s){var b=s.parentNode,f=parseFloat(getComputedStyle(b).fontSize),t=0;while(s.offsetWidth>b.clientWidth&&t++<20){f*=0.92;b.style.fontSize=f+'px'}})}" +
      "function go(){fit();setTimeout(function(){window.print()},250)}var fr=document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve();" +
      "imgs.forEach(function(i){if(i.complete)left--;else{i.onload=i.onerror=function(){if(--left<=0)fr.then(go)}}});if(left<=0)fr.then(go)})()<\/script></body></html>";
    var wdw = window.open("", "_blank");
    if (!wdw) { alert("Please allow pop-ups for this site to print the cards."); return; }
    wdw.document.open(); wdw.document.write(html); wdw.document.close();
  }

  window.aikmInsertCard = open;
  function place() {
    if (document.getElementById("icBtn")) return;
    var b = document.createElement("button"); b.id = "icBtn"; b.type = "button"; b.title = "Print the parcel insert card with the packer's name";
    b.innerHTML = PRN + "<span>Insert card</span>"; b.onclick = open;
    document.body.appendChild(b);
  }
  if (document.body) place(); else document.addEventListener("DOMContentLoaded", place);
})();
