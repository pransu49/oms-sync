
/* ===== ULTRA PREMIUM SKIN (owner 4 Dec 2026, "fix KPI cards, channel section and menu section - ultra premium"). Design layer only:
   header (brand · account switch · sync), tool menu row, KPI cards and tab bar. Loaded LAST so it wins over older styles.
   Also swaps the emoji on "In loss" / "No orders" for line icons. 0 Firebase. Keep this block at the end of the file. ===== */
(function () { try {
  if (window.__aikmUltra) return; window.__aikmUltra = true;
  var G = "#C9A24B", NV = "#0F1E35";
  var css =
  /* ---------- header ---------- */
  "html body .ap-top{background:radial-gradient(900px 260px at 12% -40%,rgba(201,162,75,.22),transparent 62%),radial-gradient(700px 240px at 92% -60%,rgba(120,150,220,.12),transparent 60%),linear-gradient(180deg,#0A1730 0%,#112544 100%);box-shadow:0 1px 0 rgba(201,162,75,.28),0 10px 30px rgba(10,23,48,.18)}" +
  "html body .ap-top-in{padding:16px 32px 14px;gap:24px}" +
  "html body .ap-mark{width:42px;height:42px;border-radius:12px;font-size:20px;box-shadow:inset 0 1px 0 rgba(255,255,255,.45),0 0 0 1px rgba(201,162,75,.45),0 6px 18px rgba(201,162,75,.25)}" +
  "html body .ap-back{font:600 10px 'Inter',sans-serif;letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.45);margin-bottom:3px}" +
  "html body .ap-title{font:600 19px 'Lexend',sans-serif;letter-spacing:-.015em;color:#fff}" +
  "html body #spapiAccountSwitcherWrap.ap-seg{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.10);border-radius:13px;padding:4px;gap:3px;box-shadow:inset 0 1px 0 rgba(255,255,255,.04)}" +
  "html body #spapiAccountSwitcherWrap.ap-seg button{padding:8px 17px;border-radius:9px;font:500 13px 'Inter',sans-serif;color:rgba(255,255,255,.66);letter-spacing:.005em;transition:all .18s}" +
  "html body #spapiAccountSwitcherWrap.ap-seg button:hover{color:#fff;background:rgba(255,255,255,.06)}" +
  "html body #spapiAccountSwitcherWrap.ap-seg button.on{background:linear-gradient(180deg,#FFFFFF,#F4EEDF);color:" + NV + ";font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.25),0 0 0 1px rgba(201,162,75,.55)}" +
  "html body .ap-sync .ap-chip{padding:7px 13px;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.10);font:500 12px 'Inter',sans-serif;color:rgba(255,255,255,.82)}" +
  "html body .ap-icon-btn{width:38px;height:38px;border-radius:11px;background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.12)}" +
  /* ---------- tool menu row ---------- */
  "html body .ap-act{padding:0 32px 16px;margin-top:0}" +
  "html body .ap-act-in{gap:8px;padding-top:14px;border-top:1px solid rgba(255,255,255,.07)}" +
  "html body .ap-act .ap-act-in>button{all:unset;box-sizing:border-box;cursor:pointer;height:36px;padding:0 14px;border-radius:10px;display:inline-flex;align-items:center;gap:8px;" +
    "font:500 13px 'Inter',sans-serif;letter-spacing:.005em;color:rgba(255,255,255,.88);background:linear-gradient(180deg,rgba(255,255,255,.075),rgba(255,255,255,.035));" +
    "border:1px solid rgba(255,255,255,.11);box-shadow:inset 0 1px 0 rgba(255,255,255,.05);white-space:nowrap;transition:background .18s,border-color .18s,transform .18s,box-shadow .18s}" +
  "html body .ap-act .ap-act-in>button:hover{background:linear-gradient(180deg,rgba(255,255,255,.12),rgba(255,255,255,.06));border-color:rgba(201,162,75,.55);transform:translateY(-1px);box-shadow:0 6px 16px rgba(0,0,0,.22)}" +
  "html body .ap-act .ap-act-in>button .ap-ic{color:#E3C47A;opacity:1}" +
  "html body .ap-act .ap-act-in>button .ap-ic svg{width:16px;height:16px}" +
  "html body .ap-act .ap-act-in>#aaOpen{background:linear-gradient(135deg,#F0D795 0%," + G + " 52%,#A88232 100%);border-color:rgba(255,236,190,.55);color:" + NV + ";font-weight:600;box-shadow:inset 0 1px 0 rgba(255,255,255,.45),0 6px 18px rgba(201,162,75,.28)}" +
  "html body .ap-act .ap-act-in>#aaOpen .ap-ic{color:" + NV + "}" +
  "html body .ap-act .ap-act-in>#aaOpen:hover{filter:brightness(1.05)}" +
  /* count badges */
  "html body .ap-act .ap-act-in>button:not(#ahPill)>:not(.ap-ic):not(svg){display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:20px;padding:0 7px;margin-left:2px;border-radius:999px;" +
    "background:rgba(201,162,75,.22);color:#F3DFA6;border:1px solid rgba(201,162,75,.45);font:700 11px 'Inter',sans-serif;letter-spacing:0;box-shadow:none}" +
  "html body .ap-act .ap-act-in>#cfOpen:not(#ahPill)>:not(.ap-ic):not(svg),html body .ap-act .ap-act-in>#llOpen:not(#ahPill)>:not(.ap-ic):not(svg){background:#E5484D;color:#fff;border-color:#E5484D;box-shadow:0 0 0 3px rgba(229,72,77,.18)}" +
  "html body .ap-act .ap-act-in>#llOpen{background:linear-gradient(180deg,rgba(255,255,255,.075),rgba(255,255,255,.035))!important;color:rgba(255,255,255,.88)!important;border-color:rgba(255,255,255,.11)!important}" +
  "html body .ap-act .ap-act-in>#llOpen .ap-ic{color:#FF8A8F}" +
  /* search + API pill */
  "html body .ap-act .ap-tsearch{height:36px;border-radius:10px;background:rgba(255,255,255,.055);border:1px solid rgba(255,255,255,.11);min-width:min(380px,30vw);transition:border-color .18s,background .18s}" +
  "html body .ap-act .ap-tsearch:focus-within{border-color:rgba(201,162,75,.7);background:rgba(255,255,255,.09);box-shadow:0 0 0 3px rgba(201,162,75,.18)}" +
  "html body .ap-act .ap-tsearch input{font:500 13px 'Inter',sans-serif;color:#fff}" +
  "html body .ap-act .ap-act-in>#ahPill{border-radius:999px;font-size:12px;color:rgba(255,255,255,.8)}html body #ahPill .ah-dot{width:8px;height:8px;border-radius:50%;display:inline-block;box-shadow:0 0 0 3px rgba(47,163,107,.22)}" +
  "html body .ap-act .ap-tsearch{position:relative;display:inline-flex;align-items:center}html body .ap-act .ap-tsearch .ux-s{position:absolute;left:12px;top:50%;transform:translateY(-50%);color:rgba(255,255,255,.5);display:inline-flex;pointer-events:none}html body .ap-act .ap-tsearch input{padding-left:36px!important}" +
  "html body .ux-i{display:inline-flex;align-items:center;justify-content:center}html body .ux-i svg{display:block}" +
  /* ---------- page + KPI cards ---------- */
  "html body .ap-main{padding:24px 32px 64px}" +
  "html body .ap-kpis{gap:18px;margin-bottom:22px}" +
  "html body .ap-kgroup{background:#fff;border:1px solid #ECE6D8;border-radius:18px;padding:16px 16px 16px;box-shadow:0 1px 2px rgba(15,30,53,.04),0 12px 32px -12px rgba(15,30,53,.10)}" +
  "html body .ap-kgroup-h{display:flex;align-items:center;gap:9px;margin:0 2px 12px;font:600 11px 'Lexend',sans-serif;letter-spacing:.14em;color:#6B7280}" +
  "html body .ap-kgroup-h i{width:26px;height:26px;border-radius:7px;display:inline-flex;align-items:center;justify-content:center;font-size:14px;color:#A88232;background:#F7EFD9;border:1px solid #EFE0B8}" +
  "html body .ap-ktiles{gap:10px}" +
  "html body .ap-kt{position:relative;overflow:hidden;border-radius:13px;padding:13px 14px 12px;border:1px solid #EFEAE0;background:linear-gradient(180deg,#FFFFFF 0%,#FBF9F4 100%);transition:transform .18s,box-shadow .18s,border-color .18s}" +
  "html body .ap-kt::before{content:'';position:absolute;left:0;top:0;right:0;height:3px;background:var(--kt,#C9A24B);opacity:.9}" +
  "html body .ap-kt:hover{transform:translateY(-2px);border-color:#E6D9B6;box-shadow:0 10px 24px -10px rgba(15,30,53,.22);background:#fff}" +
  "html body .ap-kt.on{border-color:" + G + ";background:linear-gradient(180deg,#FFFBF1,#F8EFD8);box-shadow:0 0 0 3px rgba(201,162,75,.18)}" +
  "html body .ap-kt-l{font:500 12px 'Inter',sans-serif;color:#5B6372;gap:7px}" +
  "html body .ap-kt-d{width:7px;height:7px;box-shadow:0 0 0 3px color-mix(in srgb,var(--kt,#C9A24B) 18%,transparent)}" +
  "html body .ap-kt-n{font:600 28px/1.1 'Lexend',sans-serif;letter-spacing:-.025em;margin-top:8px;color:" + NV + "}" +
  "html body .ap-kt:has(.d-green){--kt:#1E8A55}html body .ap-kt:has(.d-red){--kt:#D92D20}html body .ap-kt:has(.d-gold){--kt:#C9A24B}html body .ap-kt:has(.d-amber){--kt:#DC8B12}html body .ap-kt:has(.d-grey){--kt:#98A2B3}html body .ap-kt:has(.d-ink){--kt:#0F1E35}" +
  "html body .ap-kt:has(.d-red) .ap-kt-n{color:#B42318}" +
  /* ---------- tab bar ---------- */
  "html body .ap-bar{margin-bottom:14px}" +
  "html body .ap-bar .rtabbar{background:#fff;border:1px solid #ECE6D8;border-radius:14px;padding:5px;gap:4px;box-shadow:0 1px 2px rgba(15,30,53,.04),0 8px 24px -14px rgba(15,30,53,.12);overflow-x:auto;scrollbar-width:none;max-width:100%}" +
  "html body .ap-bar .rtabbar::-webkit-scrollbar{display:none}" +
  "html body .ap-bar .rtabbtn{padding:9px 16px;border-radius:10px;font:500 13px 'Inter',sans-serif;color:#4A5468;gap:8px;transition:background .15s,color .15s}" +
  "html body .ap-bar .rtabbtn i{font-size:16px;color:#B08A36;display:inline-flex}" +
  "html body .ap-bar .rtabbtn:hover{background:#F7F3EA;color:" + NV + "}" +
  "html body .ap-bar .rtabbtn.active{background:linear-gradient(180deg,#14284A,#0F1E35);color:#fff;font-weight:600;box-shadow:0 4px 12px -4px rgba(15,30,53,.45)}" +
  "html body .ap-bar .rtabbtn.active i{color:#E3C47A}" +
  "html body .ap-bar .rtab-count{min-width:22px;text-align:center;padding:2px 8px;border-radius:999px;background:#F2EEE4;color:#4A5468;font:600 11px 'Inter',sans-serif}" +
  "html body .ap-bar .rtabbtn.active .rtab-count{background:" + G + ";color:" + NV + "}" +
  /* ---------- v2 "big-brand SaaS" alignment (owner 4 Dec 2026 "more aligned") ---------- */
  "html body .ap-act .ap-act-in>button{height:34px;padding:0 13px;background:rgba(255,255,255,.04);border-color:rgba(255,255,255,.09);box-shadow:none}" +
  "html body .ap-act .ap-act-in>#atOpen,html body .ap-act .ap-act-in>#llOpen{margin-left:17px;position:relative;overflow:visible}" +
  "html body .ap-act .ap-act-in>#atOpen::before,html body .ap-act .ap-act-in>#llOpen::before{content:'';position:absolute;left:-13px;top:7px;bottom:7px;width:1px;background:rgba(255,255,255,.14)}" +
  "html body .ap-act .ap-tsearch{margin-left:auto;height:34px;flex:0 1 420px}" +
  "html body .ap-act .ap-act-sp{display:none}" +
  "html body .ap-kpis{align-items:stretch}" +
  "html body .ap-kgroup{display:flex;flex-direction:column;padding:18px 18px 18px}" +
  "html body .ap-kgroup .ap-ktiles{flex:1}" +
  "html body .ap-kgroup-h{margin:0 0 14px;justify-content:flex-start}" +
  "html body .ap-kt{padding:14px 16px 14px;display:flex;flex-direction:column;justify-content:space-between;min-height:84px}" +
  "html body .ap-kt-d{display:none}" +
  "html body .ap-kt-l{font:600 10.5px 'Inter',sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#6B7280}" +
  "html body .ap-kt-n{font-size:30px;margin-top:10px}" +
  "html body .ap-bar{display:block}" +
  "html body .ap-bar .rtabbar{display:flex;width:100%;box-sizing:border-box;padding:0 10px;gap:2px;border-radius:14px}" +
  "html body .ap-bar .rtabbtn{padding:15px 14px 13px;border-radius:0;border-bottom:2px solid transparent;background:transparent!important;box-shadow:none!important;color:#5B6372}" +
  "html body .ap-bar .rtabbtn:hover{color:" + NV + ";border-bottom-color:#E6D9B6}" +
  "html body .ap-bar .rtabbtn.active{color:" + NV + ";font-weight:600;border-bottom-color:" + G + "}" +
  "html body .ap-bar .rtabbtn.active i{color:" + G + "}" +
  "html body .ap-bar .rtabbtn.active .rtab-count{background:" + NV + ";color:#fff}" +
  "@media(max-width:1100px){html body .ap-kt-n{font-size:23px}}" +
  "@media(max-width:760px){html body .ap-top-in{padding:12px 16px}html body .ap-act{padding:0 16px 12px}html body .ap-main{padding:16px}html body .ap-act .ap-tsearch{min-width:220px}}";
  function addCss() { var s = document.getElementById("aikmUltraCss"); if (!s) { s = document.createElement("style"); s.id = "aikmUltraCss"; s.textContent = css; }
    if (document.head.lastElementChild !== s) document.head.appendChild(s); }
  addCss(); var k = 0, iv = setInterval(function () { addCss(); if (++k > 40) clearInterval(iv); }, 500);   // stay the last style while other blocks load
  /* emoji -> line icons on "In loss" / "No orders" */
  var SV = function (p) { return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + "</svg>"; };
  var IC = { llOpen: SV('<path d="M3 7l6 6 4-4 8 8"/><path d="M21 10v7h-7"/>'), noOpen: SV('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>') };
  function icons() {
    Object.keys(IC).forEach(function (id) { var b = document.getElementById(id); if (!b) return;
      var f = b.firstChild; if (f && f.nodeType === 1 && f.classList && f.classList.contains("ap-ic")) return;
      if (f && f.nodeType === 3) f.nodeValue = f.nodeValue.replace(/^[^A-Za-z0-9]+/, "");
      var i = document.createElement("span"); i.className = "ap-ic"; i.innerHTML = IC[id]; b.insertBefore(i, b.firstChild); });
  }
  /* the page's icon font does not load - draw the KPI-card, tab and search icons as inline SVG */
  var P = { "ti-package": '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
    "ti-trophy": '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    "ti-receipt": '<path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
    "ti-trending-down": '<path d="M3 7l6 6 4-4 8 8"/><path d="M21 10v7h-7"/>',
    "ti-building-warehouse": '<path d="M3 21V8l9-5 9 5v13"/><path d="M13 13h4v8h-10v-6h6"/><path d="M13 21v-9a1 1 0 0 0-1-1h-2a1 1 0 0 0-1 1v3"/>',
    "ti-stack-2": '<path d="M12 4L4 8l8 4 8-4-8-4"/><path d="M4 12l8 4 8-4M4 16l8 4 8-4"/>' };
  function svgFor(cls, sz) { var k = Object.keys(P).find(function (x) { return cls.indexOf(x) > -1; }); return k ? SV(P[k]).replace(/width="16" height="16"/, 'width="' + sz + '" height="' + sz + '"') : ""; }
  function fixIcons() {
    document.querySelectorAll("#spapiKpiBar .ap-kgroup-h i.ti, #spapiRtabbar .rtabbtn > i.ti").forEach(function (i) {
      var h = svgFor(i.className, i.closest(".ap-kgroup-h") ? 14 : 16); if (!h) return;
      var s2 = document.createElement("i"); s2.className = "ux-i"; s2.innerHTML = h; i.replaceWith(s2); });
    var ts = document.querySelector(".ap-act .ap-tsearch");
    if (ts && !ts.querySelector(".ux-s")) ts.insertAdjacentHTML("afterbegin", '<span class="ux-s">' + SV('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>').replace(/16/g, "15") + "</span>");
  }
  var mo = new MutationObserver(function () { fixIcons(); });
  (function hook(n) { var k2 = document.getElementById("spapiKpiBar"), tb = document.getElementById("spapiRtabbar");
    if (k2 && tb) { fixIcons(); mo.observe(k2, { childList: true, subtree: true }); mo.observe(tb, { childList: true, subtree: true }); } else if (n < 60) setTimeout(function () { hook(n + 1); }, 500); })(0);
  icons(); var j = 0, iv2 = setInterval(function () { icons(); if (++j > 120) clearInterval(iv2); }, 1000);
} catch (e) {} })();
