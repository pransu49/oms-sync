/* ===== Amazon page (dalbhaat.in/pages/amazon) · Meesho Listing tab: Meesho Listing Robot =====
   Loaded by the block at the end of console/amazon-name-search.js (aikmMeeshoListingJs).
   1. Pick Amazon products (this account's inventory).
   2. Drop in ANY Meesho bulk-upload template (any category) - the tab reads its columns and dropdowns itself.
   3. Fill file: details come from Amazon (meesho-robot.js reads the catalogue -> spapiSnapshots/meesho_<ASIN>),
      columns are matched by name, dropdown columns get a valid Meesho choice, the rest is shown to pick.
   4. Download - the same template with only the product rows written in (dropdowns, hidden sheets kept). */
(function () {
  if (window.__aikmMeeshoListing) return; window.__aikmMeeshoListing = true;
  var ID = "meesho", REPO = "pransu49/oms-sync", WF = "meesho-robot.yml", TK = "aikm_gh_sync_token", SK = "aikm_meesho_settings";
  var JSZIP = "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";
  var NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  var MAX = 100, FRESH_MS = 30 * 864e5;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var toast = function (m, bad) { try { spToast(m, bad); } catch (e) { alert(m); } };
  var inv = function () { try { return spapiInventoryRaw || []; } catch (e) { return []; } };
  var acct = function () { try { return spapiCurrentAccount; } catch (e) { return "praso"; } };
  var spDb = function () { try { return fbDbSpapi || null; } catch (e) { return null; } };
  var mainDb = function () { try { return fbDb || null; } catch (e) { return null; } };

  /* ---------- state ---------- */
  var pick = new Map();          // asin -> inventory item
  var q = "", tpl = null, grid = null, onlyNeed = true, busy = false, SRC = "amazon";   // SRC: products from "amazon" or "lots"
  var S = loadSet();
  function loadSet() {
    var d = { pct: 0, stock: 10, brand: "", country: "India", minPct: 15, tgtPct: 20, shelfDays: 365,
      profile: "Vishal E-commerce", profiles: { "Vishal E-commerce": { fssai: "22723923000545", bizName: "", bizAddr: "", bizPin: "", importer: "" } } };
    try { var s = JSON.parse(localStorage.getItem(SK) || "{}"); Object.keys(d).forEach(function (k) { if (s[k] != null) d[k] = s[k]; });
      if (!s.profiles && (s.bizName || s.fssai)) d.profiles["Vishal E-commerce"] = { fssai: s.fssai || "22723923000545", bizName: s.bizName || s.mfr || "", bizAddr: s.bizAddr || "", bizPin: s.bizPin || "", importer: s.importer || "" };
    } catch (e) {}
    if (!d.profiles[d.profile]) d.profile = Object.keys(d.profiles)[0];
    return d;
  }
  function saveSet() { try { localStorage.setItem(SK, JSON.stringify(S)); } catch (e) {} }
  var PF = function () { return S.profiles[S.profile] || {}; };   // the Meesho seller account in use
  // "Same for all" answers are remembered per column name and used again next time
  var MK = "aikm_meesho_memory", norm = function (h) { return String(h).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); };
  function memGet() { try { return JSON.parse(localStorage.getItem(MK) || "{}"); } catch (e) { return {}; } }
  var MAKER = /manufacturer|packer|importer|marketed/i;
  try { var m0 = memGet(), ch = false; Object.keys(m0).forEach(function (k) { if (MAKER.test(k) && !/ \| /.test(k)) { delete m0[k]; ch = true; } });   // old one-for-all maker answers (put wrong addresses on other brands)
    if (ch) localStorage.setItem(MK, JSON.stringify(m0)); } catch (e) {}
  var brandOf = function (r) { return String((r.d && r.d.brand) || (r.p && r.p.name || "").split(/[\s,|-]+/)[0] || "").toLowerCase().trim(); };
  var mkKey = function (h, brand) { return norm(h) + " | " + brand; };
  // a value Meesho will reject even though the box is filled
  function invalid(c, v) {
    if (!v || /^not required$/i.test(v)) return "";
    if (/pin\s*code|pincode|\bpin\b|zip|postal/i.test(c.head) && !/^[1-9]\d{5}$/.test(v)) return "Pincode must be 6 digits";
    if (/address/i.test(c.head) && !(v.length >= 15 && (/\d/.test(v) || v.split(",").length >= 3))) return "Not a full address (street, city, state)";
    return "";
  }
  function memSet(h, v) { try { var m = memGet(), k = / \| /.test(h) ? h : norm(h); if (v) m[k] = v; else delete m[k]; localStorage.setItem(MK, JSON.stringify(m)); } catch (e) {} }

  /* ---------- styles ---------- */
  function css() {
    if ($("msCss")) return;
    var st = document.createElement("style"); st.id = "msCss";
    st.textContent = [
      "#msBody{padding:0;font-family:'Inter',sans-serif;color:var(--ink)}",
      ".ms-hd{display:flex;align-items:center;gap:14px;padding:18px 22px;border-bottom:1px solid var(--line-2)}",
      ".ms-hd h3{margin:0;font:600 17px 'Inter',sans-serif;color:var(--ink)}",
      ".ms-hd p{margin:3px 0 0;font-size:12.5px;color:var(--muted)}",
      ".ms-steps{display:flex;gap:6px;flex-wrap:wrap}",
      ".ms-st{display:inline-flex;align-items:center;gap:7px;padding:6px 11px;border-radius:20px;border:1px solid var(--line-2);font-size:12px;color:var(--muted);background:#fff}",
      ".ms-st b{width:18px;height:18px;border-radius:50%;background:#EEEBE3;color:var(--muted);display:inline-flex;align-items:center;justify-content:center;font-size:11px}",
      ".ms-st.ok{color:var(--ink);border-color:rgba(201,162,75,.5);background:var(--gold-soft,#F7F1E3)}.ms-st.ok b{background:var(--navy);color:#fff}",
      ".ms-grid{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:0}",
      ".ms-col{padding:16px 22px;min-width:0}.ms-col+.ms-col{border-left:1px solid var(--line-2)}",
      ".ms-lbl{font:600 12px 'Inter',sans-serif;letter-spacing:.04em;text-transform:uppercase;color:var(--muted);margin:0 0 10px;display:flex;align-items:center;gap:8px}",
      ".ms-lbl span{margin-left:auto;text-transform:none;letter-spacing:0;font-weight:500}",
      ".ms-in{width:100%;box-sizing:border-box;height:40px;border:1px solid var(--line);border-radius:10px;padding:0 12px;font:13.5px 'Inter',sans-serif;color:var(--ink);background:#FCFBF8;outline:none}",
      ".ms-in:focus{background:#fff;border-color:var(--gold);box-shadow:0 0 0 3px rgba(201,162,75,.14)}",
      ".ms-list{margin-top:10px;max-height:380px;overflow:auto;border:1px solid var(--line-2);border-radius:12px}",
      ".ms-it{display:flex;align-items:center;gap:12px;padding:9px 12px;cursor:pointer;border-bottom:1px solid var(--line-2)}",
      ".ms-it:last-child{border-bottom:0}.ms-it:hover{background:#FAF8F3}.ms-it.on{background:var(--gold-soft,#F7F1E3)}",
      ".ms-ck{width:18px;height:18px;border-radius:5px;border:1.5px solid #C9C7BF;flex:none;display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;line-height:1}",
      ".ms-it.on .ms-ck{background:var(--navy);border-color:var(--navy)}",
      ".ms-im{width:40px;height:40px;border-radius:8px;border:1px solid var(--line-2);background:#fff;flex:none;overflow:hidden}",
      ".ms-im img{width:100%;height:100%;object-fit:contain}",
      ".ms-nm{flex:1;min-width:0}.ms-nm b{display:block;font-weight:600;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".ms-nm small{font-size:11.5px;color:var(--muted)}",
      ".ms-pr{font-size:12.5px;font-weight:600;white-space:nowrap}",
      ".ms-lnk{all:unset;cursor:pointer;color:var(--navy);font-weight:600;font-size:12px}.ms-lnk:hover{text-decoration:underline}",
      ".ms-drop{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;padding:22px 16px;border:1.5px dashed #D6D1C4;border-radius:14px;background:#FCFBF8;cursor:pointer;transition:border-color .15s,background .15s}",
      ".ms-drop:hover,.ms-drop.over{border-color:var(--gold);background:#fff}",
      ".ms-drop i{font-size:26px;color:var(--gold)}.ms-drop b{font-size:13.5px}.ms-drop small{font-size:12px;color:var(--muted)}",
      ".ms-tpl{margin-top:10px;padding:10px 12px;border-radius:10px;background:#F3F7F2;color:#2E5E3E;font-size:12.5px;line-height:1.6}",
      ".ms-tpl.bad{background:#FBEDEB;color:#9B2C22}",
      ".ms-stat{margin-top:6px;padding:5px 8px;border-radius:7px;font-size:11.5px;line-height:1.4;font-weight:600;white-space:normal}",
      ".ms-stat.ok{background:#E6F3EC;color:#1E7A4B}.ms-stat.bad{background:#FCECEA;color:#9B2C22;font-weight:500}.ms-stat.bad b{font-weight:700;display:block;margin-bottom:2px}",
      ".ms-reset{all:unset;cursor:pointer;margin-left:auto;display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:20px;border:1px solid var(--line);font-size:12px;font-weight:600;color:var(--ink-2);background:#fff;white-space:nowrap}",
      ".ms-ax{margin-left:auto;margin-right:8px;border-color:#E6D3A3;background:var(--gold-soft);color:var(--ink)}.ms-ax+.ms-reset{margin-left:0}",
      ".ax-ov{position:fixed;inset:0;background:rgba(15,30,53,.45);backdrop-filter:blur(3px);z-index:1600;display:none;align-items:center;justify-content:center;padding:16px}",
      ".ax-box{background:#fff;border-radius:16px;width:min(760px,96vw);max-height:92vh;display:flex;flex-direction:column;overflow:hidden;border-top:3px solid var(--gold);box-shadow:0 24px 70px rgba(15,30,53,.3)}",
      ".ax-hd{display:flex;gap:12px;align-items:flex-start;padding:18px 22px 10px}.ax-hd h3{margin:3px 0 0;font:600 17px 'Lexend','Inter',sans-serif;color:var(--ink)}",
      ".ax-k{font:600 10.5px 'Lexend','Inter',sans-serif;letter-spacing:.1em;text-transform:uppercase;color:var(--gold-2)}",
      ".ax-x{all:unset;cursor:pointer;margin-left:auto;width:32px;height:32px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:20px;color:var(--ink-2)}.ax-x:hover{background:#FBF9F4}",
      ".ax-bd{padding:4px 22px 8px;overflow:auto}.ax-bd p{margin:0 0 10px;font-size:12.5px;color:var(--ink-2);line-height:1.55}",
      ".ax-bd textarea{width:100%;box-sizing:border-box;min-height:150px;border:1px solid var(--line);border-radius:10px;padding:10px 12px;font:12.5px ui-monospace,Menlo,monospace;color:var(--ink);background:#FBF9F4;outline:none;resize:vertical}",
      ".ax-bd textarea:focus{border-color:var(--gold);background:#fff;box-shadow:0 0 0 3px rgba(201,162,75,.15)}",
      ".ax-st{margin-top:10px;font-size:12.5px;color:var(--ink-2);min-height:18px}.ax-st b{color:var(--ink)}.ax-st .bad{color:#B42318}",
      ".ax-ft{display:flex;align-items:center;gap:10px;padding:12px 22px 18px;border-top:1px solid var(--line-2)}.ax-ft span{margin-right:auto;font-size:12px;color:var(--muted)}",
      ".ax-go{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:7px;padding:9px 16px;border-radius:9px;background:var(--navy,#0F1E35);color:#fff;font-weight:600;font-size:13px}.ax-go:hover{filter:brightness(1.15)}.ax-go.busy{opacity:.55;pointer-events:none}",
      ".ax-go.ghost{background:#fff;color:var(--ink);border:1px solid var(--line)}",
      ".ms-reset:hover{border-color:#B42318;color:#B42318;background:#FCECEA}",
      ".ms-src{display:inline-flex;gap:2px;background:#EBE6DA;border-radius:10px;padding:3px;margin:0 0 10px}",
      ".ms-src button{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:6px;padding:6px 13px;border-radius:8px;font-size:12.5px;font-weight:500;color:var(--ink-2)}",
      ".ms-src button.on{background:#fff;color:var(--ink);font-weight:600;box-shadow:0 1px 3px rgba(15,30,53,.1)}",
      ".ms-tag{display:inline-block;font:700 9.5px 'Inter',sans-serif;letter-spacing:.04em;border-radius:4px;padding:1px 5px;margin-right:5px;background:var(--gold-soft);color:var(--gold-2);border:1px solid #E6D3A3;vertical-align:1px}",
      ".ms-lib{margin-top:10px;display:flex;align-items:center;gap:8px}.ms-lib:empty{display:none}",
      ".ms-lib .ms-sel{flex:1;min-width:0}.ms-lib small{font-size:12px;color:var(--muted);white-space:nowrap}",
      ".ms-set{margin-top:16px;border:1px solid var(--line-2);border-radius:12px}",
      ".ms-set summary{cursor:pointer;padding:11px 14px;font-weight:600;font-size:13px;list-style:none}",
      ".ms-set summary::-webkit-details-marker{display:none}",
      ".ms-set summary small{font-weight:400;color:var(--muted);margin-left:6px}",
      ".ms-sg{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:0 14px 14px}",
      ".ms-sg label{font-size:11.5px;color:var(--muted);display:flex;flex-direction:column;gap:4px}",
      ".ms-sg label.w{grid-column:1/-1}",
      ".ms-sg input,.ms-sg textarea{box-sizing:border-box;width:100%;border:1px solid var(--line);border-radius:8px;padding:7px 10px;font:13px 'Inter',sans-serif;color:var(--ink);background:#fff;outline:none}",
      ".ms-sg textarea{min-height:52px;resize:vertical}",
      ".ms-go{all:unset;box-sizing:border-box;cursor:pointer;margin-top:16px;width:100%;height:46px;border-radius:12px;background:var(--navy);color:#fff;font:600 14px 'Inter',sans-serif;display:flex;align-items:center;justify-content:center;gap:8px}",
      ".ms-go:hover{opacity:.93}.ms-go.dim{opacity:.35;pointer-events:none}.ms-go.gold{background:var(--gold);color:var(--navy)}",
      ".ms-note{margin-top:8px;font-size:12px;color:var(--muted);text-align:center;min-height:16px}",
      ".ms-res{border-top:1px solid var(--line-2);padding:16px 22px}",
      ".ms-sum{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px}",
      ".ms-pill{padding:6px 11px;border-radius:20px;font-size:12.5px;font-weight:600}",
      ".ms-pill.g{background:#EAF4EC;color:#2E7D4F}.ms-pill.y{background:#FFF4D6;color:#8A6200}.ms-pill.n{background:#F1EFEA;color:var(--muted)}",
      ".ms-sum .ms-go{width:auto;margin:0 0 0 auto;padding:0 22px;height:42px}",
      ".ms-tw{overflow:auto;max-height:62vh;border:1px solid var(--line-2);border-radius:12px}",
      ".ms-t{border-collapse:separate;border-spacing:0;font-size:12.5px;min-width:100%}",
      ".ms-t th,.ms-t td{border-bottom:1px solid var(--line-2);border-right:1px solid var(--line-2);padding:6px 8px;vertical-align:top;background:#fff}",
      ".ms-t thead th{position:sticky;top:0;z-index:2;background:#FAF8F3;text-align:left;font-weight:600;min-width:150px;max-width:240px}",
      ".ms-t th.p,.ms-t td.p{position:sticky;left:0;z-index:1;min-width:250px;max-width:270px;width:260px;background:#FCFBF8}",
      ".ms-t thead th.p{z-index:3}",
      ".ms-t th small{display:block;font-weight:400;color:var(--muted);font-size:11px;margin-top:2px}",
      ".ms-req{color:#B4382F;margin-left:3px}",
      ".ms-all{display:flex;gap:4px;margin-top:6px}.ms-all input{flex:1;min-width:0;height:28px;border:1px solid var(--line);border-radius:7px;padding:0 7px;font-size:12px}",
      ".ms-all button{all:unset;cursor:pointer;height:28px;padding:0 8px;border-radius:7px;background:var(--navy);color:#fff;font-size:11.5px;font-weight:600}",
      ".ms-c{width:100%;box-sizing:border-box;border:1px solid transparent;border-radius:6px;padding:4px 6px;font:12.5px 'Inter',sans-serif;color:var(--ink);background:transparent;outline:none}",
      ".ms-c:hover{border-color:var(--line)}.ms-c:focus{border-color:var(--gold);background:#fff}",
      "td.need{background:#FFF8E1}td.need .ms-c{border-color:#E9C46A;background:#fff}",
      "td.bad .ms-c{border-color:#D9534F}",
      ".ms-why{display:block;font-size:10.5px;line-height:1.35;color:var(--muted);margin-top:3px;white-space:normal}.ms-why.lo{color:#B4382F}",
      ".ms-sel{flex:1;height:34px;border:1px solid var(--line);border-radius:8px;padding:0 8px;font:13px 'Inter',sans-serif;background:#fff;color:var(--ink)}",
      ".ms-pn{font-weight:600;font-size:12px;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
      ".ms-pn+small{color:var(--muted);font-size:11px}",
      ".ms-ti{width:100%;box-sizing:border-box;border:1px solid var(--line);border-radius:7px;padding:5px 7px;font:600 12px/1.35 'Inter',sans-serif;color:var(--ink);background:#fff;resize:vertical;outline:none}",
      ".ms-ti:focus{border-color:var(--gold);box-shadow:0 0 0 3px rgba(201,162,75,.15)}",
      ".ms-pk{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:5px 0 3px;font-size:11px;color:var(--muted)}.ms-pk label{display:inline-flex;align-items:center;gap:5px;font-weight:600;color:var(--ink-2)}",
      ".ms-pk input{width:52px;height:26px;border:1px solid var(--gold);border-radius:7px;text-align:center;font-weight:700;color:var(--ink);background:var(--gold-soft,#F6EEDB)}",
      ".ms-t td.p>small{display:block;color:var(--muted);font-size:11px}",
      ".ms-bar{height:6px;border-radius:3px;background:#EEEBE3;overflow:hidden;margin-top:8px}.ms-bar i{display:block;height:100%;background:var(--gold);transition:width .4s}",
      "@media(max-width:980px){.ms-grid{grid-template-columns:1fr}.ms-col+.ms-col{border-left:0;border-top:1px solid var(--line-2)}.ms-steps{display:none}.ms-sg{grid-template-columns:1fr}}"
    ].join("");
    document.head.appendChild(st);
  }

  /* ---------- 1. tab + layout ----------
     Owner 12 Nov 2026: Meesho Listing is its OWN tool on the AIKM dashboard (dalbhaat.in/pages/aikm), not a tab on the Amazon page.
     It opens as  /pages/amazon?app=meesho  (same Amazon data, Amazon tabs + KPI tiles hidden). Without ?app=meesho no tab is added. */
  var APP = /[?&]app=meesho(&|$)/.test(location.search);
  function appMode() {
    if ($("msAppCss")) return;
    var st = document.createElement("style"); st.id = "msAppCss";
    st.textContent = ".ap-kpis,.ap-bar,#rlOpen,#aaOpen,.rpanel:not(#spapiRpanel-" + ID + "){display:none!important}#spapiRpanel-" + ID + "{display:block!important}";
    document.head.appendChild(st);
    var t = document.querySelector(".ap-title"); if (t) t.textContent = "Meesho Listing";
    var m = document.querySelector(".ap-mark"); if (m) m.textContent = "M";
    document.title = "Meesho Listing — AIKM";
  }
  if (APP) appMode();
  function setup() {
    var bar = $("spapiRtabbar"), last = $("spapiRpanel-pricing");
    if (!APP) { var old = $("msTab"); if (old) old.remove(); return; }
    if (!bar || !last || $("msTab")) return;
    css(); appMode();
    bar.insertAdjacentHTML("beforeend", '<button class="rtabbtn" id="msTab" data-spapi-r="' + ID + '" style="display:none"><i class="ti ti-robot"></i>Meesho</button>');
    var panel = $("spapiRpanel-" + ID) || (function () {
      var host = document.querySelectorAll('.rpanel[id^="spapiRpanel-"]'); var after = host[host.length - 1] || last;
      after.insertAdjacentHTML("afterend", '<div class="rpanel" id="spapiRpanel-' + ID + '"><div class="ap-card" id="msBody"></div></div>');
      return $("spapiRpanel-" + ID);
    })();
    var sw = window.switchSpapiSubtabKpi;
    if (typeof sw === "function") window.switchSpapiSubtabKpi = function (n) { sw(n); if (n === ID) draw(); };
    bar.addEventListener("click", function (e) { var b = e.target.closest('[data-spapi-r="' + ID + '"]'); if (b && typeof sw !== "function") { document.querySelectorAll("#spapiRtabbar .rtabbtn").forEach(function (x) { x.classList.toggle("active", x === b); }); document.querySelectorAll(".rpanel").forEach(function (p) { p.classList.toggle("active", p === panel); }); draw(); } });
    /* open it straight away, and redraw the product list whenever Amazon data (re)loads or the account changes */
    if (typeof window.switchSpapiSubtabKpi === "function") window.switchSpapiSubtabKpi(ID); else $("msTab").click();
    var ap = window.applySpapiData;
    if (typeof ap === "function") window.applySpapiData = function (d) { ap.apply(this, arguments); try { draw(); } catch (e) {} };
  }

  function draw() {
    var body = $("msBody"); if (!body) return;
    if (!$("msQ")) {
      body.innerHTML =
        '<div class="ms-hd"><div><h3>Meesho Listing Robot</h3><p>Pick products, drop in any Meesho template, download it filled in.</p></div>' +
        '<button type="button" class="ms-reset ms-ax" id="msAx" title="Paste Amazon ASINs or links (even ones you don\'t sell) — their details are read from Amazon and used for the Meesho file"><i class="ti ti-brand-amazon"></i>Add ASINs</button>' +
        '<button type="button" class="ms-reset" id="msReset" title="Clear the selected products and the template, start a new file"><i class="ti ti-refresh"></i>Start over</button>' +
        '<div class="ms-steps"><span class="ms-st" id="msS1"><b>1</b>Pick products</span><span class="ms-st" id="msS2"><b>2</b>Add template</span><span class="ms-st" id="msS3"><b>3</b>Fill &amp; download</span></div></div>' +
        '<div class="ms-grid"><div class="ms-col">' +
          '<div class="ms-lbl">1 · Products <span id="msCnt"></span></div>' +
          '<div class="ms-src" id="msSrc"><button type="button" data-src="amazon" class="on"><i class="ti ti-brand-amazon"></i>Amazon listings</button><button type="button" data-src="lots"><i class="ti ti-building-warehouse"></i>LOTS products</button></div>' +
          '<input class="ms-in" id="msQ" placeholder="Search product name, SKU or ASIN…" autocomplete="off" spellcheck="false">' +
          '<div class="ms-list" id="msList"></div>' +
        '</div><div class="ms-col">' +
          '<div class="ms-lbl">2 · Meesho template</div>' +
          '<label class="ms-drop" id="msDrop"><i class="ti ti-file-spreadsheet"></i><b>Drop Meesho templates here</b><small>Meesho panel → Catalog Upload → Bulk upload → pick category → Download template (.xlsx)</small>' +
          '<input type="file" id="msFile" accept=".xlsx,.xlsm" multiple style="display:none"></label>' +
          '<div class="ms-lib" id="msLib"></div>' +
          '<div id="msTpl"></div>' +
          '<details class="ms-set" id="msSet"><summary>Your details &amp; price <small>saved on this computer</small></summary><div class="ms-sg">' +
            '<label class="w">Meesho seller account<span style="display:flex;gap:8px"><select id="msProf" class="ms-sel"></select><button type="button" class="ms-lnk" id="msProfAdd">+ Add account</button></span></label>' +
            '<label>FSSAI licence number<input id="msFssai" inputmode="numeric" placeholder="14 digits"></label>' +
            '<label>Importer (only imported goods)<input id="msImporter" placeholder="Name, address, PIN"></label>' +
            '<label class="w" style="margin-top:4px;color:var(--ink);font-weight:600">Manufacturer / packer <span style="font-weight:400;color:var(--muted)">— taken from your Amazon listing; these are used only when Amazon has none</span></label>' +
            '<label class="w">Name<input id="msBizName" placeholder="e.g. Vishal E-commerce"></label>' +
            '<label class="w">Address<textarea id="msBizAddr" placeholder="Shop / building, street, area, city, state"></textarea></label>' +
            '<label>Pincode<input id="msBizPin" inputmode="numeric" placeholder="6 digits"></label>' +
            '<label>Shelf life (days)<input id="msShelf" type="number" min="1" step="1"></label>' +
            '<label class="w" style="margin-top:4px;color:var(--ink);font-weight:600">Meesho price <span style="font-weight:400;color:var(--muted)">— from your cost (LOTS / manual cost). Meesho takes no commission or shipping.</span></label>' +
            '<label>Target profit (% of price)<input id="msTgt" type="number" step="1"></label>' +
            '<label>Minimum profit (% of price)<input id="msMin" type="number" step="1"></label>' +
            '<label>No cost known: Amazon price + %<input id="msPct" type="number" step="1" placeholder="0 = same price"></label>' +
            '<label>Stock when Amazon shows 0<input id="msStock" type="number" min="0" step="1"></label>' +
            '<label>Brand (empty = Amazon brand)<input id="msBrand" placeholder="e.g. Generic"></label>' +
            '<label>Country of origin<input id="msCountry"></label>' +
          '</div></details>' +
          '<button type="button" class="ms-go dim" id="msGo"><i class="ti ti-wand"></i>Fill Meesho file</button>' +
          '<div class="ms-note" id="msNote"></div>' +
        '</div></div>' +
        '<div class="ms-res" id="msRes" style="display:none"></div>';
      wire();
    }
    drawList(); drawSteps();
  }

  function wire() {
    var t; $("msQ").addEventListener("input", function (e) { clearTimeout(t); t = setTimeout(function () { q = e.target.value.trim().toLowerCase(); drawList(); }, 120); });
    $("msList").addEventListener("click", function (e) {
      var a = e.target.closest("[data-ms-all]"); if (a) { selectShown(); return; }
      if (e.target.closest("[data-ms-clr]")) { pick.clear(); drawList(); drawSteps(); return; }
      var x = e.target.closest("[data-ext]");
      if (x) { var xa = x.dataset.ext; if (pick.has(xa)) pick.delete(xa); else { if (pick.size >= MAX) return toast("Up to " + MAX + " products per file", true); EXT[xa] = EXT[xa] || { asin: xa, sku: "", name: "ASIN " + xa, quantity: 0, ext: true }; pick.set(xa, EXT[xa]); } drawList(); drawSteps(); return; }
      var r = e.target.closest("[data-asin]"); if (!r) return;
      var k = r.dataset.asin;
      if (pick.has(k)) pick.delete(k); else { if (pick.size >= MAX) return toast("Up to " + MAX + " products per file", true); pick.set(k, itemFor(k)); }
      drawList(); drawSteps();
    });
    $("msSrc").addEventListener("click", function (e) {
      var b = e.target.closest("[data-src]"); if (!b || b.dataset.src === SRC) return;
      SRC = b.dataset.src; Array.prototype.forEach.call($("msSrc").children, function (x) { x.classList.toggle("on", x === b); });
      $("msQ").placeholder = SRC === "lots" ? "Search LOTS product name, code, brand or barcode…" : "Search product name, SKU or ASIN…";
      if (SRC === "lots") lotsReady().then(drawList); drawList(); $("msQ").focus();
    });
    $("msAx").addEventListener("click", axOpen);
    $("msReset").addEventListener("click", function () {
      if (busy) return;
      pick.clear(); tpl = null; grid = null; q = ""; onlyNeed = true;
      $("msQ").value = ""; $("msTpl").innerHTML = ""; $("msRes").innerHTML = ""; $("msRes").style.display = "none";
      var ls = $("msLibSel"); if (ls) ls.value = "";
      drawList(); drawSteps(); toast("Cleared — pick products and a template for the next file");
    });
    var drop = $("msDrop");
    ["dragenter", "dragover"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("over"); }); });
    ["dragleave", "drop"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove("over"); }); });
    drop.addEventListener("drop", function (e) { readMany(e.dataTransfer.files); });
    $("msFile").addEventListener("change", function (e) { readMany(e.target.files); e.target.value = ""; });
    $("msLib").addEventListener("change", function (e) { if (e.target.id === "msLibSel" && e.target.value) libOpen(e.target.value); });
    libLoad();
    var DEF = { pct: 0, stock: 10, minPct: 15, tgtPct: 20, shelfDays: 365 };
    var map = { msPct: "pct", msStock: "stock", msBrand: "brand", msCountry: "country", msTgt: "tgtPct", msMin: "minPct", msShelf: "shelfDays" };
    Object.keys(map).forEach(function (id) {
      var el = $(id), k = map[id]; el.value = S[k] == null ? "" : S[k];
      el.addEventListener("input", function () { S[k] = el.type === "number" ? (el.value === "" ? DEF[k] : +el.value) : el.value; saveSet(); });
    });
    // per Meesho seller account: FSSAI, importer, fallback manufacturer / packer
    var pmap = { msFssai: "fssai", msImporter: "importer", msBizName: "bizName", msBizAddr: "bizAddr", msBizPin: "bizPin" };
    function profUi() {
      $("msProf").innerHTML = Object.keys(S.profiles).map(function (n) { return '<option' + (n === S.profile ? " selected" : "") + ">" + esc(n) + "</option>"; }).join("");
      Object.keys(pmap).forEach(function (id) { $(id).value = PF()[pmap[id]] || ""; });
    }
    Object.keys(pmap).forEach(function (id) { $(id).addEventListener("input", function () { PF()[pmap[id]] = $(id).value.trim(); saveSet(); }); });
    $("msProf").addEventListener("change", function () { S.profile = $("msProf").value; saveSet(); profUi(); });
    $("msProfAdd").addEventListener("click", function () {
      var n = (prompt("Meesho seller account name (e.g. Vishal E-commerce):") || "").trim(); if (!n) return;
      if (!S.profiles[n]) S.profiles[n] = { fssai: "", bizName: "", bizAddr: "", bizPin: "", importer: "" };
      S.profile = n; saveSet(); profUi(); $("msFssai").focus();
    });
    profUi();
    if (!PF().fssai) $("msSet").open = true;
    $("msGo").addEventListener("click", fill);
  }

  /* ---------- product list ---------- */
  function byAsin() {
    var m = {};
    inv().forEach(function (i) {
      if (!i || !i.asin) return; var a = String(i.asin).toUpperCase(), o = m[a];
      // one row per product: prefer own-shipped, in stock
      var score = function (x) { return ((x.fulfillmentChannel || "DEFAULT") === "DEFAULT" ? 2 : 0) + (x.quantity > 0 ? 1 : 0); };
      if (!o || score(i) > score(o)) m[a] = i;
    });
    return m;
  }
  /* LOTS products (the LOTS price list on this page): listed on Meesho with LOTS cost, MRP, GST, HSN, photo and stock.
     When a LOTS product is mapped 1:1 to an Amazon ASIN, the robot also reads that ASIN's Amazon details (photos, maker). */
  var LOTSP = null, LOTSFOR = null, lotsLoading = null;
  function lotsReady() {
    try { if (typeof lotsVendor !== "undefined" && lotsVendor && lotsVendor.products) return Promise.resolve(); } catch (e) { return Promise.resolve(); }
    if (!lotsLoading && typeof loadLotsCatalog === "function") lotsLoading = loadLotsCatalog().catch(function () {}).then(function () { lotsLoading = null; });
    return lotsLoading || Promise.resolve();
  }
  function lotsItems() {
    var prods = null; try { prods = lotsVendor && lotsVendor.products; } catch (e) {}
    if (!prods) return null;
    if (LOTSFOR === prods) return LOTSP;
    var amz = {};   // LOTS code -> Amazon ASIN mapped to exactly one unit of it
    try { Object.keys(STORE.asinLotsMap || {}).forEach(function (a) { var m = STORE.asinLotsMap[a], pt = m && m.parts; if (m && m.code && (!pt || (pt.length === 1 && (+pt[0].qty || 1) === 1 && !(+pt[0].lotsPack > 1))) && !amz[m.code]) amz[m.code] = a; }); } catch (e) {}
    LOTSP = {}; LOTSFOR = prods;
    prods.forEach(function (x) {
      if (!x || !x.code || !x.name) return;
      var sl = null; try { sl = bestSlabFor(x.slabs); } catch (e) {}
      var key = "LOTS-" + x.code, a = String(x.asin || amz[x.code] || "").toUpperCase();
      LOTSP[key] = { asin: key, sku: key, lots: true, lotsCode: x.code, name: x.name, img: x.img || "", brand: x.brand || "", barcode: x.barcode || "",
        mrp: parseFloat(x.mrp) || 0, quantity: Math.max(0, parseInt(x.qty, 10) || 0), cost: sl ? +sl.price : null, taxPercent: x.gst, hsnCode: x.hsn || "", dAsin: /^[A-Z0-9]{10}$/.test(a) ? a : "" };
    });
    return LOTSP;
  }
  var EXT = {};   // ASINs typed or pasted (Amazon link) that are not in your listings - details come from Amazon's catalogue
  var asinIn = function (t) { var m = /(?:\/dp\/|\/gp\/product\/|asin=)([A-Z0-9]{10})/i.exec(t) || /\b(B0[A-Z0-9]{8})\b/i.exec(t); return m ? m[1].toUpperCase() : ""; };
  function itemFor(k) { return /^LOTS-/.test(k) ? (lotsItems() || {})[k] : byAsin()[k] || EXT[k]; }
  var shown = [];
  function drawList() {
    var list = $("msList"); if (!list) return;
    var all = SRC === "lots" ? (lotsItems() || {}) : byAsin(), keys = Object.keys(all), qa = SRC === "amazon" ? asinIn(q) : "";
    if (qa) { q = all[qa] ? qa.toLowerCase() : ""; }   // a pasted Amazon link searches by its ASIN
    if (!keys.length) { list.innerHTML = '<div style="padding:22px;text-align:center;color:var(--muted);font-size:13px">' + (SRC === "lots" ? "Loading the LOTS price list…" : "Loading Amazon products… (open Inventory once if this stays empty)") + "</div>"; $("msCnt").textContent = ""; return; }
    var words = q.split(/\s+/).filter(Boolean);
    var extOn = SRC === "amazon" ? Object.keys(EXT).filter(function (k) { return pick.has(k) && !all[k]; }).map(function (k) { return EXT[k]; }) : [];   // added ASINs stay visible
    shown = keys.map(function (k) { return all[k]; }).concat(extOn).filter(function (i) {
      if (!words.length) return true;
      var t = ((i.name || "") + " " + (i.sku || "") + " " + i.asin + " " + (i.brand || "") + " " + (i.barcode || "") + " " + (i.lotsCode || "")).toLowerCase();
      return words.every(function (w) { return t.indexOf(w) >= 0; });
    }).sort(function (a, b) { return (pick.has(b.asin) - pick.has(a.asin)) || ((b.quantity > 0) - (a.quantity > 0)) || String(a.name).localeCompare(String(b.name)); }).slice(0, 60);
    $("msCnt").innerHTML = (pick.size ? "<b>" + pick.size + "</b> selected · " : "") + keys.length.toLocaleString("en-IN") + (SRC === "lots" ? " LOTS products" : " Amazon products");
    var ext = qa && !all[qa] ? '<div class="ms-it' + (pick.has(qa) ? " on" : "") + '" data-ext="' + qa + '" style="background:var(--gold-soft)"><span class="ms-ck">' + (pick.has(qa) ? "✓" : "＋") + '</span><span class="ms-im"><i class="ti ti-brand-amazon" style="font-size:20px;color:var(--gold-2)"></i></span>' +
      '<div class="ms-nm"><b>' + (pick.has(qa) ? "Added: " : "Add ") + "ASIN " + qa + "</b><small>Not in your Amazon listings — title, photos, MRP and maker details are read from Amazon when you click Fill. Cost: LOTS match by name, else type the price.</small></div></div>" : "";
    var head = ext + '<div class="ms-it" style="cursor:default;background:#FCFBF8;padding:7px 12px"><span style="font-size:12px;color:var(--muted)">' + (q ? shown.length + (shown.length >= 60 ? "+" : "") + " found" : "Showing 60 — search to find more") + '</span><span style="flex:1"></span>' +
      '<button type="button" class="ms-lnk" data-ms-all>Select shown</button>' + (pick.size ? '<span style="width:12px"></span><button type="button" class="ms-lnk" data-ms-clr>Clear</button>' : "") + "</div>";
    list.innerHTML = head + (shown.length ? shown.map(function (i) {
      var on = pick.has(i.asin);
      return '<div class="ms-it' + (on ? " on" : "") + '" data-asin="' + esc(i.asin) + '"><span class="ms-ck">' + (on ? "✓" : "") + '</span><span class="ms-im">' + (i.img ? '<img src="' + esc(i.img) + '" loading="lazy" alt="" onerror="this.remove()">' : "") + "</span>" +
        '<div class="ms-nm"><b title="' + esc(i.name) + '">' + (i.lots ? '<span class="ms-tag">LOTS</span>' : "") + esc(i.name || i.asin) + "</b><small>" + (i.ext ? '<span class="ms-tag">ADDED ASIN</span>' + esc(i.asin) + (i.mrp ? " · MRP ₹" + i.mrp : "") + " · not on your Seller Central" : i.lots ? "Code " + esc(i.lotsCode) + (i.cost != null ? " · cost ₹" + i.cost : "") + (i.mrp ? " · MRP ₹" + i.mrp : "") : esc(i.asin)) + " · " + (i.quantity > 0 ? i.quantity + " in stock" : "0 stock") + "</small></div>" +
        '<span class="ms-pr">' + (i.lots ? (i.cost != null ? "₹" + Math.round(i.cost) : "—") : i.price ? "₹" + Math.round(i.price) : "—") + "</span></div>";
    }).join("") : '<div style="padding:18px;text-align:center;color:var(--muted);font-size:13px">No product matches.</div>');
  }
  function selectShown() {
    var allOn = shown.every(function (i) { return pick.has(i.asin); });
    shown.forEach(function (i) { if (allOn) pick.delete(i.asin); else if (pick.size < MAX) pick.set(i.asin, i); });
    drawList(); drawSteps();
  }
  function drawSteps() {
    var s1 = pick.size > 0, s2 = !!tpl;
    $("msS1") && $("msS1").classList.toggle("ok", s1);
    $("msS2") && $("msS2").classList.toggle("ok", s2);
    $("msS3") && $("msS3").classList.toggle("ok", !!grid);
    var go = $("msGo"); if (go) { go.classList.toggle("dim", !(s1 && s2) || busy); go.innerHTML = '<i class="ti ti-wand"></i>Fill Meesho file' + (s1 ? " · " + pick.size + " product" + (pick.size > 1 ? "s" : "") : ""); }
    if (!busy && $("msNote")) $("msNote").textContent = !s1 ? "Tick the products to list" : !s2 ? "Now drop in the Meesho template or pick a saved one" : "";
  }

  /* ---------- 2. read the template (any category) ---------- */
  var zipLib = null;
  function loadZip() {
    if (window.JSZip) return Promise.resolve(window.JSZip);
    if (zipLib) return zipLib;
    zipLib = new Promise(function (ok, no) { var s = document.createElement("script"); s.src = JSZIP; s.onload = function () { ok(window.JSZip); }; s.onerror = function () { zipLib = null; no(new Error("Could not load the Excel reader — check internet")); }; document.head.appendChild(s); });
    return zipLib;
  }
  var X = function (s) { return new DOMParser().parseFromString(s, "application/xml"); };
  var kids = function (el, name) { return Array.prototype.filter.call(el.childNodes || [], function (n) { return n.nodeType === 1 && n.localName === name; }); };
  var all = function (el, name) { return Array.prototype.slice.call(el.getElementsByTagNameNS("*", name)); };
  var txt = function (el) { return all(el, "t").filter(function (t) { return !t.parentNode || t.parentNode.localName !== "rPh"; }).map(function (t) { return t.textContent; }).join(""); };
  function colNum(L) { var n = 0; for (var i = 0; i < L.length; i++) n = n * 26 + (L.charCodeAt(i) - 64); return n - 1; }
  function colLet(n) { var s = ""; n++; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
  function ref(r) { var m = /^\$?([A-Z]+)\$?(\d+)$/.exec(String(r).trim()); return m ? { c: colNum(m[1]), r: +m[2] } : null; }
  function range(s) {
    var p = String(s).replace(/\$/g, "").split(":"), a = /^([A-Z]+)?(\d+)?$/.exec(p[0]), b = /^([A-Z]+)?(\d+)?$/.exec(p[1] || p[0]);
    if (!a || !b) return null;
    return { c1: a[1] ? colNum(a[1]) : 0, r1: a[2] ? +a[2] : 1, c2: b[1] ? colNum(b[1]) : 16383, r2: b[2] ? +b[2] : 1048576 };
  }

  async function readMany(files) {   // several templates at once: each is saved to the library, the last one stays open
    files = Array.prototype.slice.call(files || []); for (var i = 0; i < files.length; i++) await readTemplate(files[i]);
  }
  async function readTemplate(file, fromLib) {
    var box = $("msTpl");
    if (/\.xls$/i.test(file.name)) { box.innerHTML = '<div class="ms-tpl bad">This is an old .xls file. Open it in Excel → Save As → .xlsx, then drop it here.</div>'; return; }
    box.innerHTML = '<div class="ms-tpl" style="background:#F6F4EE;color:var(--muted)">Reading template…</div>';
    try {
      var buf = await file.arrayBuffer(), JSZip = await loadZip(), zip = await JSZip.loadAsync(buf.slice(0));
      var rd = async function (p) { var f = zip.file(p); return f ? f.async("string") : null; };
      var wb = X(await rd("xl/workbook.xml")), relsDoc = X(await rd("xl/_rels/workbook.xml.rels")), rels = {};
      all(relsDoc, "Relationship").forEach(function (r) { var t = r.getAttribute("Target"); rels[r.getAttribute("Id")] = t.charAt(0) === "/" ? t.slice(1) : "xl/" + t.replace(/^\.\//, ""); });
      var ssXml = await rd("xl/sharedStrings.xml"), ss = ssXml ? all(X(ssXml), "si").map(txt) : [];
      var sheets = all(wb, "sheet").map(function (s) { return { name: s.getAttribute("name"), hidden: !!s.getAttribute("state") && s.getAttribute("state") !== "visible", path: rels[s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") || s.getAttribute("r:id")] }; });
      var names = {}; all(wb, "definedName").forEach(function (d) { names[d.getAttribute("name").toLowerCase()] = d.textContent; });
      var cache = {};
      async function cells(path) {   // path -> { doc, rows: {r: {c: {v, f}}} }
        if (cache[path]) return cache[path];
        var doc = X(await rd(path)), rows = {};
        all(doc, "row").forEach(function (row) {
          var rn = +row.getAttribute("r"), o = rows[rn] = {}, ci = 0;
          kids(row, "c").forEach(function (c) {
            var rr = c.getAttribute("r"), pos = rr ? ref(rr) : null, col = pos ? pos.c : ci; ci = col + 1;
            var t = c.getAttribute("t"), v = kids(c, "v")[0], f = kids(c, "f")[0], val = "";
            if (t === "s" && v) val = ss[+v.textContent] || ""; else if (t === "inlineStr") val = txt(c); else if (v) val = v.textContent;
            o[col] = { v: String(val).trim(), f: !!f };
          });
        });
        return (cache[path] = { doc: doc, rows: rows });
      }
      // find the sheet + row holding the column names
      var KEY = /product ?name|sku|\bgst\b|\bhsn\b|price|\bmrp\b|image|weight|inventory|stock|colou?r|brand|description|country|manufacturer|packer|material|fabric|\bsize\b/i;
      var SKIP = /validation|example|instruction|return reason|sample|guide|help|read ?me|list/i;
      var first = function (v) { return String(v || "").split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean)[0] || ""; };
      // which sheet + row holds the column names: Meesho's "...-Fill this" sheet wins over Validation / Example sheets
      var best = null;
      for (var i = 0; i < sheets.length; i++) {
        var sh = sheets[i]; if (sh.hidden || !sh.path || !zip.file(sh.path)) continue;
        var cs = await cells(sh.path), nDv = all(cs.doc, "dataValidation").length;
        for (var r = 1; r <= 15; r++) {
          var row = cs.rows[r]; if (!row) continue;
          var score = Object.keys(row).filter(function (c) { var t = first(row[c].v); return t && t.length < 60 && KEY.test(t); }).length;
          if (score < 4) continue;
          var total = score + (/fill/i.test(sh.name) ? 100 : 0) + (nDv ? 20 : 0) - (SKIP.test(sh.name) ? 200 : 0);
          if (!best || total > best.total) best = { sh: sh, r: r, total: total };
        }
      }
      if (!best) throw new Error("Could not find the product columns in this file. Is it a Meesho bulk-upload template?");
      var main = await cells(best.sh.path), hr = best.r, hrow = main.rows[hr];
      var cols = Object.keys(hrow).map(Number).sort(function (a, b) { return a - b; }).filter(function (c) { return first(hrow[c].v); }).map(function (c) {
        var raw = hrow[c].v, lines = raw.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
        return { idx: c, letter: colLet(c), raw: raw, head: lines[0].replace(/\*/g, "").replace(/\s+/g, " ").trim(), req: /\*/.test(lines[0]), hint: lines.slice(1).join(" ").slice(0, 220), options: null };
      });
      // dropdown lists (both Excel styles)
      var dvs = all(main.doc, "dataValidation"), minStart = null;
      for (var d = 0; d < dvs.length; d++) {
        var dv = dvs[d], sq = dv.getAttribute("sqref") || ((all(dv, "sqref")[0] || {}).textContent) || "", isList = (dv.getAttribute("type") || "") === "list";
        var opts = null;
        if (isList) { var f1 = all(dv, "formula1")[0]; if (f1) opts = await listValues(((all(f1, "f")[0] || f1).textContent || "").trim(), sheets, names, cells, best.sh.path); }
        sq.split(/\s+/).filter(Boolean).forEach(function (part) {
          var g = range(part); if (!g) return;
          if (opts && opts.length) cols.forEach(function (col) { if (col.idx >= g.c1 && col.idx <= g.c2 && g.r2 > hr && !col.options) col.options = opts; });
          if (g.r1 > hr && g.r1 <= hr + 12 && (minStart == null || g.r1 < minStart)) minStart = g.r1;
        });
      }
      // the row saying Compulsory / Optional / Do not fill for every column (above or below the names)
      var cls = function (t) { t = String(t || "").toLowerCase(); return /do not fill|don'?t (fill|modify)|system[ _-]?use/.test(t) ? "sys" : /compulsory|mandatory|required/.test(t) ? "req" : /optional|recommended/.test(t) ? "opt" : ""; };
      for (var tr = Math.max(1, hr - 4); tr <= hr + 8; tr++) {
        if (tr === hr) continue; var trw = main.rows[tr] || {};
        if (cols.filter(function (c) { return trw[c.idx] && trw[c.idx].v.length < 60 && cls(trw[c.idx].v); }).length < 3) continue;
        cols.forEach(function (c) { var t = trw[c.idx] && trw[c.idx].v.length < 60 ? cls(trw[c.idx].v) : ""; if (t) { c.type = t; c.req = t === "req"; } });
        break;
      }
      // columns never filled: Meesho's own (system use, error status/message) and row-label columns
      var errCol = cols.filter(function (c) { return /^error message$/i.test(c.head); })[0];
      if (errCol) {
        var words = {}, bad = 0, okN = 0, fails = [], nameCol = cols.filter(function (c) { return /product ?name/i.test(c.head); })[0];
        var short = function (m) { return String(m).split(/;\s*/).map(function (t) {   // Meesho's long message -> one short line each
          var g = /greater than listing price by ([\d.]+)/i.exec(t); if (g) return "MRP needs ₹" + g[1] + " more than price";
          var w = t.match(/([A-Za-z][A-Za-z'-]*)\s*\((?:Warning|Error)\)\s*detected in ([A-Z ]+)/); if (w) return "“" + w[1] + "” not allowed in " + w[2].trim().toLowerCase();
          return t.replace(/\s*Please.*$/, "").slice(0, 90); }).filter(Boolean).join(" · "); };
        Object.keys(main.rows).forEach(function (rn) { if (+rn <= hr) return; var x = main.rows[rn][errCol.idx], nm = nameCol && main.rows[rn][nameCol.idx];
          if (nm && nm.v && !(x && x.v)) okN++;
          if (x && x.v && nm) fails.push({ n: nm.v, m: short(x.v) });
          if (!x || !x.v) return; bad++;
          (x.v.match(/([A-Za-z][A-Za-z'-]*)\s*\((?:Warning|Error)\)/g) || []).forEach(function (m) { words[m.replace(/\s*\(.*$/, "").toLowerCase()] = 1; }); });
        if (bad) {
          learnWords(Object.keys(words)); tpl = null; grid = null; $("msRes").style.display = "none";
          box.innerHTML = '<div class="ms-tpl"><b>This is Meesho\'s error file</b> (' + bad + " rows with messages). " + (Object.keys(words).length ? "Learned " + Object.keys(words).length + " blocked words — they'll be replaced next time: <b>" + esc(Object.keys(words).join(", ")) + "</b>. " : "") +
            "Now drop a <b>fresh</b> Meesho template and click Fill again.</div>" +
            '<div class="ms-tpl" style="background:#fff;border:1px solid var(--line-2);color:var(--ink)"><b>' + okN + " accepted · " + fails.length + " rejected</b>" +
            fails.map(function (f) { return '<div style="margin-top:6px"><b style="font-weight:600">' + esc(String(f.n).slice(0, 70)) + '</b><br><span style="color:#9B2C22">' + esc(f.m) + "</span></div>"; }).join("") + "</div>";
          drawSteps(); return;
        }
      }
      cols.forEach(function (c) { if (c.type === "sys" || /for system use|don'?t modify/i.test(c.raw) || /→|->|:$/.test(c.head) || /^fields?\b|^error (status|message)$|^status$|^remarks?$|^tutorial/i.test(c.head)) c.sys = true; });
      var sysCols = cols.filter(function (c) { return c.sys; }).length;
      cols = cols.filter(function (c) { return !c.sys; });
      // first empty row after the column names (skips hint / link / example rows)
      var isEmpty = function (rn) { var row = main.rows[rn]; return !row || cols.every(function (c) { var x = row[c.idx]; return !x || !x.v || x.f; }); };
      var start = minStart || hr + 1;
      while (start <= hr + 12 && !isEmpty(start)) start++;
      // columns Meesho fills itself with a formula (e.g. Wrong/Defective price, Importer "Not Required")
      cols.forEach(function (c) { for (var fr = start; fr < start + 4; fr++) { var x = (main.rows[fr] || {})[c.idx]; if (x && x.f) { c.formula = true; break; } } });
      var fcols = cols.filter(function (c) { return c.formula; }), autoCols = fcols.length;
      cols = cols.filter(function (c) { return !c.formula; });
      for (var h = hr + 1; h < start; h++) { var hrw = main.rows[h] || {}; cols.forEach(function (c) { var x = hrw[c.idx]; if (x && x.v) { if (!c.type && cls(x.v) === "req") c.req = true; if (!c.hint && !cls(x.v)) c.hint = x.v.slice(0, 160); } }); }
      var cat = (first((main.rows[1] || {})[0] && main.rows[1][0].v).replace(/\s*template.*$/i, "") || best.sh.name.replace(/[-_ ]*fill this.*$/i, "")).replace(/[-_]+/g, " ").trim();
      tpl = { name: file.name, zip: zip, path: best.sh.path, sheet: best.sh.name, doc: main.doc, hr: hr, start: start, cols: cols, fcols: fcols, cat: cat };
      grid = null; $("msRes").style.display = "none";
      var dd = cols.filter(function (c) { return c.options; }).length, rq = cols.filter(function (c) { return c.req; }).length;
      box.innerHTML = '<div class="ms-tpl"><b>✓ ' + esc(file.name) + "</b><br>Sheet “" + esc(best.sh.name) + "” · " + cols.length + " columns to fill" + (rq ? " · " + rq + " required" : "") + (sysCols + autoCols ? " · " + (sysCols + autoCols) + " filled by Meesho itself, skipped" : "") + (dd ? " · " + dd + " with Meesho choices" : "") + " · products start at row " + start +
        '<br><span id="msSaved">' + (fromLib ? "From your saved templates" : "Saving to your templates…") + "</span></div>";
      if (!fromLib) libSave(buf, file.name, cat || best.sh.name, cols.length);
    } catch (e) {
      tpl = null; box.innerHTML = '<div class="ms-tpl bad">' + esc(e.message || e) + "</div>";
    }
    drawSteps();
  }
  async function listValues(fx, sheets, names, cells, mainPath) {
    fx = fx.replace(/^=/, "");
    if (/^".*"$/.test(fx)) return fx.slice(1, -1).split(",").map(function (s) { return s.trim(); }).filter(Boolean);
    if (/indirect|offset/i.test(fx)) return null;              // depends on another column - shown as a free box
    if (names[fx.toLowerCase()]) fx = names[fx.toLowerCase()].replace(/^=/, "");
    var m = /^(?:'((?:[^']|'')+)'|([^!]+))!(.+)$/.exec(fx), shName = m ? (m[1] || m[2]).replace(/''/g, "'") : null, rg = range(m ? m[3] : fx);
    if (!rg) return null;
    var sh = shName ? sheets.filter(function (s) { return s.name === shName; })[0] : null;
    if (shName && !sh) return null;
    var cs = await cells(sh ? sh.path : mainPath), out = [];
    for (var r = rg.r1; r <= Math.min(rg.r2, rg.r1 + 2000); r++) { var row = cs.rows[r]; if (!row) continue; for (var c = rg.c1; c <= Math.min(rg.c2, rg.c1 + 5); c++) if (row[c] && row[c].v) out.push(row[c].v); }
    return out.length ? Array.from(new Set(out)).slice(0, 800) : null;
  }

  /* ---------- saved templates (main Firebase, aikm_admin) ----------
     Every fresh template dropped here is kept, one per Meesho category (a newer one replaces the older).
     aikm_admin/meeshoTplIndex = { list: { <key>: { name, cat, cols, size, parts, at } } }   (1 read when the tab opens)
     aikm_admin/meeshoTpl_<key>_<n> = { d: base64 part }                                     (1-2 reads when one is opened) */
  var LIB = null, LIBQ = Promise.resolve(), PART = 900000;
  var libKey = function (cat) { return String(cat || "template").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 80) || "template"; };
  function b64(buf) { var u = new Uint8Array(buf), s = ""; for (var i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }
  function unb64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  async function libLoad() {
    var db = mainDb(); if (!db) return;
    try { var d = await db.collection("aikm_admin").doc("meeshoTplIndex").get(), x = d.exists ? d.data() : {}; LIB = x.list || {};
      MRPFIX = x.mrp || {}; PACKS = x.packs || {};
      var bw = Object.keys(x.badWords || {}).map(function (k) { return x.badWords[k]; }); if (bw.length) learnWords(bw, true);
      if (!x.rebuilt2) libRebuild(db, x);
    } catch (e) { LIB = null; }
    libUi();
  }
  // One-time repair: templates saved before 8 Nov were dropped from the list by a bug, but their files are still stored.
  // Reads only the template files (document ids meeshoTpl_...), adds any missing one back to the list.
  async function libRebuild(db, x) {
    try {
      var FP = firebase.firestore.FieldPath.documentId(), col = db.collection("aikm_admin");
      var snap = await col.where(FP, ">=", "meeshoTpl_").where(FP, "<", "meeshoTpl`").get(), found = {};
      snap.forEach(function (d) {
        var m = /^meeshoTpl_(.+)_(\d+)$/.exec(d.id); if (!m) return;
        var f = found[m[1]] || (found[m[1]] = { parts: 0, size: 0 }); f.parts = Math.max(f.parts, +m[2] + 1); f.size += Math.round(String((d.data() || {}).d || "").length * 0.75);
        if (+m[2] === 0 && d.data().meta) f.meta = d.data().meta;
      });
      var upd = { rebuilt2: Date.now() }, n = 0;
      Object.keys(found).forEach(function (k) {
        if (LIB[k]) return; var f = found[k], nice = k.replace(/_/g, " ").replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); });
        LIB[k] = f.meta || { name: nice + ".xlsx", cat: nice, cols: 0, size: f.size, parts: f.parts, at: 0 }; upd["list." + k] = LIB[k]; n++;
      });
      await col.doc("meeshoTplIndex").update(upd);
      if (n) { libUi(); toast(n + " saved template" + (n > 1 ? "s" : "") + " brought back to your list"); }
    } catch (e) { console.warn("Meesho template list repair", e); }
  }
  function libUi(sel) {
    var box = $("msLib"); if (!box) return;
    var keys = Object.keys(LIB || {}).sort(function (a, b) { return String(LIB[a].cat).localeCompare(String(LIB[b].cat)); });
    if (!keys.length) { box.innerHTML = ""; return; }
    box.innerHTML = '<select class="ms-sel" id="msLibSel"><option value="">Use a saved template…</option>' +
      keys.map(function (k) { return '<option value="' + esc(k) + '"' + (k === sel ? " selected" : "") + ">" + esc(LIB[k].cat) + (LIB[k].cols ? " · " + LIB[k].cols + " columns" : "") + "</option>"; }).join("") +
      "</select><small>" + keys.length + " saved</small>";
  }
  function libSave(buf, name, cat, cols) {   // queued, so dropping many files at once saves them one by one
    LIBQ = LIBQ.then(async function () {
      var db = mainDb(), msg = function (t) { var el = $("msSaved"); if (el && tpl && tpl.name === name) el.textContent = t; };
      if (!db) return msg("Not saved — console not connected to Firebase");
      try {
        var key = libKey(cat), data = b64(buf), parts = Math.ceil(data.length / PART) || 1, col = db.collection("aikm_admin");
        for (var i = 0; i < parts; i++) await col.doc("meeshoTpl_" + key + "_" + i).set(i ? { d: data.slice(i * PART, (i + 1) * PART) } : { d: data.slice(0, PART), meta: { key: key, name: name, cat: cat, cols: cols, size: buf.byteLength, parts: parts, at: Date.now() } });
        var row = { name: name, cat: cat, cols: cols, size: buf.byteLength, parts: parts, at: Date.now() }, upd = {};
        upd["list." + key] = row;
        await col.doc("meeshoTplIndex").set({ touched: Date.now() }, { merge: true });
        await col.doc("meeshoTplIndex").update(upd);
        LIB = LIB || {}; var had = !!LIB[key]; LIB[key] = row; libUi(key);
        msg(had ? "✓ Saved — replaced the older " + cat + " template" : "✓ Saved to your templates");
      } catch (e) { msg("Not saved: " + (e.message || e)); }
    });
    return LIBQ;
  }
  async function libOpen(key) {
    var db = mainDb(), row = LIB && LIB[key], box = $("msTpl"); if (!db || !row) return;
    box.innerHTML = '<div class="ms-tpl" style="background:#F6F4EE;color:var(--muted)">Opening ' + esc(row.cat) + "…</div>";
    try {
      var docs = await Promise.all(Array.from({ length: row.parts || 1 }, function (_, i) { return db.collection("aikm_admin").doc("meeshoTpl_" + key + "_" + i).get(); }));
      var data = docs.map(function (d) { if (!d.exists) throw new Error("Saved file is missing — drop the template again"); return d.data().d || ""; }).join("");
      await readTemplate(new File([unb64(data)], row.name), true);
    } catch (e) { tpl = null; box.innerHTML = '<div class="ms-tpl bad">' + esc(e.message || e) + "</div>"; drawSteps(); }
  }

  /* ---------- 3. Amazon details (robot) ---------- */
  async function token() {
    var t = "";
    try { if (mainDb()) { var d = await mainDb().collection("aikm_admin").doc("ghSync").get(); t = (d.exists && d.data().token) || ""; } } catch (e) {}
    if (!t) try { t = localStorage.getItem(TK) || ""; } catch (e) {}
    return String(t).replace(/^\s*bearer\s+/i, "").trim();
  }
  async function getDocs(asins) {
    var db = spDb(), out = {}; if (!db) return out;
    await Promise.all(asins.map(function (a) { return db.collection("spapiSnapshots").doc("meesho_" + a).get().then(function (d) { if (d.exists) out[a] = d.data(); }).catch(function () {}); }));
    return out;
  }
  function note(html, pct) { var n = $("msNote"); if (n) n.innerHTML = html + (pct != null ? '<div class="ms-bar"><i style="width:' + Math.max(4, pct) + '%"></i></div>' : ""); }
  async function details(asins) {
    note("Checking saved Amazon details…", 5);
    var have = await getDocs(asins), now = Date.now();
    var miss = asins.filter(function (a) { return !have[a] || !(now - (have[a].at || 0) < FRESH_MS) || !(have[a].v >= 3); });
    if (!miss.length) return { d: have };
    var tok = await token();
    if (!tok) return { d: have, warn: "Robot not connected (GitHub token missing) — filled from basic Amazon data only. Click any “Sync OMS now” button once in the console to connect it." };
    var req = "m" + now.toString(36) + Math.random().toString(36).slice(2, 6);
    try {
      var r = await fetch("https://api.github.com/repos/" + REPO + "/actions/workflows/" + WF + "/dispatches", {
        method: "POST", headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + tok, "Content-Type": "application/json" },
        body: JSON.stringify({ ref: "main", inputs: { asins: miss.join(","), req_id: req, account: acct(),
          skus: miss.map(function (a) { var it = pick.get(a) || byAsin()[a]; return it && it.sku ? a + ":" + String(it.sku).replace(/[,:]/g, "") : ""; }).filter(Boolean).join(",").slice(0, 60000) } }) });
      if (r.status !== 204) throw new Error("GitHub said " + r.status);
    } catch (e) { return { d: have, warn: "Robot could not start (" + e.message + ") — filled from basic Amazon data only." }; }
    var db = spDb(), t0 = Date.now(), job = null;
    while (Date.now() - t0 < 5 * 60e3) {
      var sec = Math.round((Date.now() - t0) / 1000);
      note("Robot is reading " + miss.length + " product" + (miss.length > 1 ? "s" : "") + " from Amazon… " + (job && job.ok ? job.ok + "/" + miss.length + " · " : "") + sec + "s <small>(about 1 minute)</small>", Math.min(92, 8 + sec * 1.2));
      await new Promise(function (ok) { setTimeout(ok, 6000); });
      try { var j = await db.collection("spapiSnapshots").doc("meesho_job_" + req).get(); job = j.exists ? j.data() : null; } catch (e) {}
      if (job && (job.status === "done" || job.status === "failed")) break;
    }
    var fresh = await getDocs(miss); Object.keys(fresh).forEach(function (k) { have[k] = fresh[k]; });
    var left = miss.filter(function (a) { return !fresh[a]; });
    return { d: have, warn: !job ? "Robot took too long — filled what was ready. Try Fill again in a minute." : job.status === "failed" ? "Robot failed (" + (job.error || "see GitHub") + ") — filled from basic data." : left.length ? left.length + " product(s) not found in Amazon's catalogue — basic data used." : "" };
  }

  /* ---------- ASIN -> Excel: details of any Amazon ASIN (yours or not), read by the same robot ---------- */
  var XLS = null, axList = [];
  function xlsLib() {
    if (window.XLSX && window.XLSX.__styled) return Promise.resolve(window.XLSX);
    if (XLS) return XLS;
    XLS = new Promise(function (ok, bad) { var s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js";
      s.onload = function () { window.XLSX.__styled = true; ok(window.XLSX); }; s.onerror = function () { XLS = null; bad(new Error("Excel library could not load")); }; document.head.appendChild(s); });
    return XLS;
  }
  function axUi() {
    var o = $("axOv"); if (o) return o;
    o = document.createElement("div"); o.id = "axOv"; o.className = "ax-ov";
    o.innerHTML = '<div class="ax-box"><div class="ax-hd"><div><div class="ax-k">Amazon catalogue</div><h3>Add ASINs to the Meesho list</h3></div><button type="button" class="ax-x" id="axX" title="Close (Esc)">×</button></div>' +
      '<div class="ax-bd"><p>Paste Amazon <b>ASINs or product links</b> — one per line, or many at once. They don\'t need to be on your Seller Central. ' +
      'The robot reads each one from Amazon (title, brand, MRP, barcode, weight, size, maker / packer, bullets, description, photos) and adds it to your Meesho list — those details then fill the Meesho template. Up to 200 at a time; about 1 minute.</p>' +
      '<textarea id="axIn" placeholder="B08T935B9R&#10;https://www.amazon.in/dp/B078H38QTS&#10;…"></textarea><div class="ax-st" id="axSt"></div></div>' +
      '<div class="ax-ft"><span id="axCnt">0 ASINs</span><button type="button" class="ax-go" id="axGo"><i class="ti ti-plus"></i>Fetch &amp; add to Meesho list</button></div></div>';
    document.body.appendChild(o);
    var close = function () { o.style.display = "none"; };
    $("axX").onclick = close; o.addEventListener("click", function (e) { if (e.target === o) close(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && o.style.display === "flex") close(); });
    $("axIn").addEventListener("input", function () { axList = axParse($("axIn").value); $("axCnt").textContent = axList.length + " ASIN" + (axList.length === 1 ? "" : "s") + (axList.length > 200 ? " — only the first 200 are read" : ""); });
    $("axGo").onclick = axRun;
    return o;
  }
  function axParse(t) {
    var out = [], seen = {};
    String(t || "").split(/[\s,;]+/).forEach(function (w) { var a = asinIn(w) || (/^[A-Z0-9]{10}$/i.test(w) && /[A-Z]/i.test(w) ? w.toUpperCase() : ""); if (a && !seen[a]) { seen[a] = 1; out.push(a); } });
    return out;
  }
  function axOpen() { var o = axUi(); o.style.display = "flex"; setTimeout(function () { $("axIn").focus(); }, 50); }
  var axDone = {};
  async function axRun() {
    var list = axParse($("axIn").value).slice(0, 200), st = $("axSt"), b = $("axGo");
    if (!list.length) { st.innerHTML = '<span class="bad">Paste at least one ASIN (10 characters, e.g. B08T935B9R) or an Amazon product link.</span>'; return; }
    b.classList.add("busy");
    var oldNote = note;   // show the robot's progress inside this window note = function (h) { st.innerHTML = h; };
    try {
      var r = await details(list), d = r.d || {}, got = list.filter(function (a) { return d[a]; }), miss = list.filter(function (a) { return !d[a]; });
      got.forEach(function (a) { axDone[a] = d[a]; });
      if (!got.length) throw new Error(r.warn || "Amazon returned nothing for these ASINs — check they are correct");
      var n = 0, full = 0;
      got.forEach(function (a) {
        var x = d[a], own = byAsin()[a];
        if (own) { if (!pick.has(a) && pick.size < MAX) { pick.set(a, own); n++; } return; }   // one of your own listings
        EXT[a] = { asin: a, sku: "", name: x.title || "ASIN " + a, brand: x.brand || "", mrp: Number(x.mrp) || 0, img: (x.images || [])[0] || "", barcode: x.barcode || "", quantity: 0, ext: true };
        if (pick.size >= MAX) { full++; return; }
        pick.set(a, EXT[a]); n++;
      });
      drawList(); drawSteps();
      st.innerHTML = "<b>✓ " + n + " product" + (n === 1 ? "" : "s") + " added to your Meesho list</b> with Amazon's details." + (full ? ' <span class="bad">' + full + " not added — a file holds up to " + MAX + " products.</span>" : "") +
        (miss.length ? ' <span class="bad">Not found on Amazon: ' + miss.map(esc).join(", ") + "</span>" : "") + (r.warn ? ' <span class="bad">' + esc(r.warn) + "</span>" : "") +
        "<br>Next: pick the Meesho template, then click <b>Fill</b>.";
      $("axIn").value = ""; axList = []; $("axCnt").textContent = "0 ASINs";
      if (n && !miss.length && !r.warn) setTimeout(function () { var o = $("axOv"); if (o) o.style.display = "none"; toast(n + " product" + (n === 1 ? "" : "s") + " added — pick the template and click Fill"); }, 1800);
    } catch (e) { st.innerHTML = '<span class="bad">' + esc(e.message || e) + "</span>"; }
    finally { note = oldNote; b.classList.remove("busy"); }
  }
  async function axExcel(rows, miss) {
    var XL = await xlsLib(), lm = function (d) { try { var m = resolveSpapiLotsMatch(d.title, d.asin), p = m && lotsPriceByCode[m.code], sl = p && bestSlabFor(p.slabs); return p ? { code: m.code, name: p.name, cost: sl ? sl.price : "", qty: p.qty, gst: p.gst, hsn: p.hsn } : null; } catch (e) { return null; } };
    var c = function (x, k) { var v = x && x[k]; return v ? (v.text || [v.name, v.address, v.pin].filter(Boolean).join(", ")) : ""; };
    var dimTxt = function (x) { if (!x) return ""; var L = [x.l, x.w, x.h].map(function (v) { return v && v.v != null ? Math.round(v.v * 10) / 10 : ""; }); return L.join(" × ") + " " + ((x.l && x.l.u) || ""); };
    var heads = ["ASIN", "Amazon link", "Title", "Brand", "MRP ₹", "Barcode (EAN)", "Weight (g)", "Size / dimensions", "Colour", "Size", "Material", "Model", "Country of origin", "Category", "Manufacturer", "Packer", "Importer",
      "LOTS match", "LOTS cost ₹", "LOTS stock", "GST %", "HSN", "Bullet 1", "Bullet 2", "Bullet 3", "Bullet 4", "Bullet 5", "Description", "Image 1", "Image 2", "Image 3", "Image 4", "Image 5", "Image 6", "Image 7", "Image 8"];
    var body = rows.map(function (d) {
      var L = lm(d) || {}, b = d.bullets || [], im = d.images || [];
      return [d.asin, "https://www.amazon.in/dp/" + d.asin, d.title || "", d.brand || "", d.mrp || "", d.barcode || "", d.weightG || "", typeof d.dims === "object" ? dimTxt(d.dims) : (d.dims || ""), d.color || "", d.size || "", d.material || "", d.modelNumber || "",
        d.countryOfOrigin || "", d.category || d.productType || "", c(d.contacts, "manufacturer") || d.manufacturer || "", c(d.contacts, "packer"), c(d.contacts, "importer"),
        L.name ? L.name + " (" + L.code + ")" : "", L.cost || "", L.qty != null ? L.qty : "", L.gst != null ? L.gst : "", L.hsn || "", b[0] || "", b[1] || "", b[2] || "", b[3] || "", b[4] || "", d.description || ""].concat([0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return im[i] || ""; }));
    });
    var stamp = new Date().toLocaleString("en-IN"), n = heads.length;
    var aoa = [["AIKM PHARMA PRIVATE LIMITED  ·  Amazon product details  ·  " + rows.length + " ASIN" + (rows.length > 1 ? "s" : "")], ["Read from Amazon's catalogue " + stamp + (miss.length ? "  ·  not found: " + miss.join(", ") : "")], heads].concat(body);
    var ws = XL.utils.aoa_to_sheet(aoa);
    ws["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: n - 1 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: n - 1 } }];
    ws["!cols"] = heads.map(function (h) { return { wch: /^Title|Description|Bullet|Manufacturer|Packer|Importer/.test(h) ? 48 : /link|Image|LOTS match|dimensions/.test(h) ? 30 : 13 }; });
    ws["!freeze"] = { xSplit: 1, ySplit: 3 }; ws["!views"] = [{ state: "frozen", xSplit: 1, ySplit: 3 }];
    ws["!autofilter"] = { ref: XL.utils.encode_range({ s: { r: 2, c: 0 }, e: { r: 2 + body.length, c: n - 1 } }) };
    var st = function (r, cc, s) { var a = XL.utils.encode_cell({ r: r, c: cc }); ws[a] = ws[a] || { t: "s", v: "" }; ws[a].s = s; };
    st(0, 0, { font: { bold: true, sz: 14, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "0F1E35" } } });
    st(1, 0, { font: { italic: true, color: { rgb: "4A5468" } }, fill: { fgColor: { rgb: "F6EEDB" } } });
    for (var cc = 0; cc < n; cc++) st(2, cc, { font: { bold: true, color: { rgb: "0F1E35" } }, fill: { fgColor: { rgb: "FBF9F4" } }, border: { bottom: { style: "medium", color: { rgb: "C9A24B" } } }, alignment: { wrapText: true, vertical: "center" } });
    body.forEach(function (row, i) { row.forEach(function (v, cc) { var a = XL.utils.encode_cell({ r: 3 + i, c: cc }); if (!ws[a]) return; ws[a].s = { alignment: { vertical: "top", wrapText: cc === 2 }, fill: i % 2 ? { fgColor: { rgb: "FCFBF8" } } : undefined };
      if ((cc === 1 || cc >= 28) && v) ws[a].l = { Target: v }; }); });
    var wb = XL.utils.book_new(); XL.utils.book_append_sheet(wb, ws, "Amazon details");
    XL.writeFile(wb, "Amazon_ASIN_details_" + new Date().toISOString().slice(0, 10) + ".xlsx");
  }

  /* ---------- 4. match columns to product data ---------- */
  function gstOf(p) {
    var g = null; try { g = gstPctFromTaxCode(p.taxCode); } catch (e) {}
    var n = parseFloat(g); if (!isNaN(n)) return n;
    n = parseFloat(p.taxPercent); return isNaN(n) ? "" : n;
  }
  function toCm(x) { if (!x || x.v == null) return ""; var f = { mm: 0.1, m: 100, in: 2.54, inches: 2.54 }[String(x.u).toLowerCase()] || 1; return Math.round(x.v * f * 10) / 10; }
  // Pack of N and own title, set in the review table per product (LOTS sells 1, you list a pack of 10).
  // Kept online in aikm_admin/meeshoTplIndex.packs.<key> = { n, title } so the next file remembers them.
  var PACKS = {};
  var pkKey = function (p) { return String(p.asin || "").toUpperCase().replace(/[^A-Z0-9-]/g, "_"); };
  var packN = function (p) { return Math.max(1, Math.min(500, parseInt(p.packN, 10) || 1)); };
  function packSave(p) {
    var k = pkKey(p), v = { n: packN(p), title: p.titleOverride || "" }; PACKS[k] = v;
    try { var upd = {}; upd["packs." + k] = v.n > 1 || v.title ? v : firebase.firestore.FieldValue.delete();
      var d = mainDb().collection("aikm_admin").doc("meeshoTplIndex"); d.set({ touched: Date.now() }, { merge: true }).then(function () { return d.update(upd); }).catch(function () {}); } catch (e) {}
  }
  function autoTitle(x) {   // the robot's title; "(Pack of N)" added when you list a pack
    var t = safe(tidy((x.d && x.d.title) || x.p.name || "")), n = packN(x.p);
    if (n > 1) t = t.replace(/[\s,|(\[-]*pack\s*of\s*\d+[)\]]?/ig, "").trim() + " (Pack of " + n + ")";
    return t;
  }
  var MRPFIX = {};   // MRP typed in the review table (Amazon's was wrong), per ASIN, kept online in aikm_admin/meeshoTplIndex.mrp
  var mrpKey = function (p) { return String(p.asin).toUpperCase() + (packN(p) > 1 ? "x" + packN(p) : ""); };
  function mrpOf(p, d) {
    var fix = Number(MRPFIX[mrpKey(p)]); if (fix) return fix;   // typed for this pack size
    var m = Number(MRPFIX[String(p.asin).toUpperCase()]) || Number(p.mrp) || Number(d && d.mrp) || 0;
    if (!m) try { var lm = resolveSpapiLotsMatch(p.name, p.asin), pr = lm && lotsPriceByCode[lm.code]; m = Number(pr && pr.mrp) || 0; } catch (e) {}
    return m * packN(p);   // pack of 10 = 10 x one-piece MRP
  }
  function costOf(p) {
    if (p.lots) return p.cost > 0 ? Number(p.cost) * packN(p) : null;   // LOTS product: its own best slab price x pack
    try { var c = getEffectiveSpapiUnitCost(p.name, p.sku); if (c && c.value > 0) return Number(c.value) * packN(p); } catch (e) {}
    return null;
  }
  // Meesho price for the wanted profit. Meesho charges no commission and no shipping,
  // so profit = price - cost - GST on the margin.
  // Meesho (error file 7 Nov 2026): MRP must be above the Meesho price by at least 10% of the price
  // (price 130 -> MRP 143+, 230 -> 253+, 60 -> 66+), so the highest allowed price is MRP / 1.1.
  var maxFor = function (mrp) { return Math.floor(mrp / 1.1); };
  function profitAt(P, cost, r) { return P - cost - (r > 0 ? (P - cost) * r / (1 + r) : 0); }
  function priceInfo(p, d) {
    if (p._pi) return p._pi;
    var mrp = mrpOf(p, d), cost = costOf(p), gst = Number(gstOf(p)), r = (isNaN(gst) ? 5 : gst) / 100;
    if (!cost) {
      var v = (Number(p.price) || 0) * packN(p); if (!v) return (p._pi = { v: "", was: "no cost & no Amazon price" });
      v = Math.round(v * (1 + (Number(S.pct) || 0) / 100));
      return (p._pi = { v: mrp && v > maxFor(mrp) ? maxFor(mrp) : v, was: "No cost known — Amazon price used. Add cost (LOTS mapping / manual cost) for profit pricing." });
    }
    var want = function (pct) { for (var P = Math.ceil(cost); P < cost * 5 + 1000; P++) if (profitAt(P, cost, r) >= P * pct / 100) return P; return null; };
    var tgt = want(Number(S.tgtPct) || 20), min = want(Number(S.minPct) || 15), P = tgt, note = "";
    if (!P) P = mrp ? maxFor(mrp) : Math.ceil(cost * 1.6);
    if (mrp && P > maxFor(mrp)) P = maxFor(mrp);
    var pf = profitAt(P, cost, r), pc = Math.round(pf / P * 100);
    note = "Cost ₹" + Math.round(cost) + " · GST on margin ₹" + Math.round(P - cost - pf) + " · profit ₹" + Math.round(pf) + " (" + pc + "%)" + (pc < (Number(S.minPct) || 15) ? " — BELOW " + S.minPct + "%: MRP too low" : "");
    if (pc < (Number(S.minPct) || 15)) return (p._pi = { v: "", was: note + " — left empty (below your minimum profit). Type a price to list anyway.", low: true });
    return (p._pi = { v: P, was: note });
  }
  // Words Meesho flags as "(Warning)" brand keywords and then rejects the row. Built-in list + words learned
  // from Meesho error files dropped in this tab. Each is swapped for a safe word (or removed).
  var BW = "aikm_meesho_badwords";
  var SWAP = { chocolate: "choco", chocolates: "choco", chocolaty: "choco", honey: "", desi: "traditional", enjoy: "savour", enjoyable: "tasty",
    real: "genuine", friends: "family", friend: "family", moments: "times", moment: "time", an: "a", delight: "treat", magic: "special", happy: "joyful", fun: "tasty", everyday: "daily", trace: "bit" };
  function badWords() { var m = {}; Object.keys(SWAP).forEach(function (k) { m[k] = SWAP[k]; }); try { var l = JSON.parse(localStorage.getItem(BW) || "{}"); Object.keys(l).forEach(function (k) { if (!(k in m)) m[k] = ""; }); } catch (e) {} return m; }
  function learnedWords() { try { return Object.keys(JSON.parse(localStorage.getItem(BW) || "{}")); } catch (e) { return []; } }
  function learnWords(list, local) {
    try { var l = JSON.parse(localStorage.getItem(BW) || "{}"); list.forEach(function (w) { l[String(w).toLowerCase()] = 1; }); localStorage.setItem(BW, JSON.stringify(l)); } catch (e) {}
    if (local || !list.length || !mainDb()) return;   // also kept online, so every computer replaces them
    var upd = {}; list.forEach(function (w) { upd["badWords." + String(w).toLowerCase().replace(/[^a-z0-9]+/g, "_")] = String(w).toLowerCase(); });
    var d = mainDb().collection("aikm_admin").doc("meeshoTplIndex");
    d.set({ touched: Date.now() }, { merge: true }).then(function () { return d.update(upd); }).catch(function () {});
  }
  function safe(x) {
    var m = badWords(), keys = Object.keys(m).sort(function (a, b) { return b.length - a.length; });
    var out = String(x || "").replace(new RegExp("\\b(" + keys.map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|") + ")\\b", "gi"), function (w) {
      var r = m[w.toLowerCase()] || ""; return r && w[0] === w[0].toUpperCase() ? r[0].toUpperCase() + r.slice(1) : r; });
    return out.replace(/[ \t]{2,}/g, " ").replace(/\s+([,.])/g, "$1").replace(/\|\s*\|/g, "|").trim();
  }
  function tidy(x) {   // Meesho rejects emojis / odd symbols; drop Amazon leftovers like "allergen_info" or "g pack"
    return String(x || "").replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\u{2B00}-\u{2BFF}]/gu, "").replace(/[™®©]/g, "").replace(/\s+/g, " ").trim();
  }
  function descr(p, d) {
    var b = ((d && d.bullets) || []).map(tidy).filter(function (x) { return x.length >= 12 && !/^[a-z]+_[a-z_]+$/i.test(x) && !/^country of origin/i.test(x); }),
      t = tidy(d && d.description);
    var s = b.map(function (x) { return "• " + x; }).join("\n");
    if (t && s.indexOf(t.slice(0, 40)) < 0) s += (s ? "\n\n" : "") + t;
    var title = tidy((d && d.title) || p.name || "");
    if (s.replace(/[•\s]/g, "").length < 80 && title) s = title + (s ? "\n" + s : "");   // too little text on Amazon: lead with the product name
    return s.slice(0, 3000);
  }
  function grams(s) {   // "450g", "1.25kg", "500 ml", "1 L" -> grams (ml counted as g)
    var m = /(\d+(?:\.\d+)?)\s*(kgs?|kilo\w*|gms?|grams?|g|ml|millilit\w*|ltrs?|lit\w*|l)\b/i.exec(String(s || "")); if (!m) return 0;
    var n = +m[1], u = m[2].toLowerCase(); return /^(k|l)/.test(u) ? n * 1000 : n;
  }
  function netG(x) {    // net content: from the title first ("Pack of 6 x 75 g" = 450), then Amazon's attributes
    var t = (x.d && x.d.title) || x.p.name || "", o = (x.d && x.d.other) || {}, g;
    var m = /(\d+)\s*[x×*]\s*(\d+(?:\.\d+)?\s*(?:kgs?|gms?|grams?|g|ml|l)\b)/i.exec(t); if (m) return Math.round(+m[1] * grams(m[2]));
    g = grams(t) || grams(o.item_net_weight || o.net_content_weight || o.net_content || o.net_quantity || "");
    return Math.round((g || (x.d && x.d.weightG) || (x.p.weightKg ? x.p.weightKg * 1000 : 0)) * packN(x.p));
  }
  function packOf(x) { if (packN(x.p) > 1) return String(packN(x.p)); var t = (x.d && x.d.title) || x.p.name || "", m = /pack\s*of\s*(\d+)/i.exec(t) || /(\d+)\s*[x×]\s*\d/i.exec(t), o = (x.d && x.d.other) || {};
    var n = parseInt(o.number_of_items || o.number_of_pieces, 10);
    return m ? m[1] : (n > 0 && n <= 100 ? String(n) : "1"); }
  // Amazon's contact text -> { name, address }. Names like "+91-80-2520..", "1134" or "No. 1134" were
  // phone numbers / door numbers: find the real company name, else use Amazon's manufacturer field.
  var BRANDC = {};
  var brandKey = function (x) { return String((x.d && x.d.brand) || "").toLowerCase().trim(); };
  function goodAddr(a) { a = String(a || "").trim(); var parts = a.split(/,\s*/).filter(Boolean);
    return /[a-z]{3}/i.test(a) && a.length >= 12 && (/\d/.test(a) || parts.length >= 3) && new Set(parts.map(function (z) { return z.toLowerCase(); })).size > 1 || (/\d/.test(a) && a.length >= 15); }
  function pinIn(k) { if (!k) return ""; if (/^\d{6}$/.test(k.pin || "")) return k.pin; var m = String(k.text || k.address || "").match(/\b[1-9]\d{2}\s?\d{3}\b/g); return m ? m[m.length - 1].replace(/\s/g, "") : ""; }
  function buildBrandContacts(rows) {   // best manufacturer details per brand, from the products in this file
    BRANDC = {};
    rows.forEach(function (r) { var d = r.d; if (!d || !d.contacts) return; var k = String(d.brand || "").toLowerCase().trim(); if (!k || BRANDC[k]) return;
      [d.contacts.manufacturer, d.contacts.packer].some(function (c) { if (!c) return false; var cc = company(c, d), pin = pinIn(c);
        if (CO.test(cc.name) && goodAddr(cc.address) && pin) { BRANDC[k] = { name: cc.name, address: cc.address, pin: pin }; return true; } return false; }); });
  }
  var CO = /\b(pvt|private|ltd|limited|llp|foods?|industr\w*|enterprises?|company|corporation|bakers?|bakes|bakery|agro|products|traders?|mills?|inc)\b/i;
  function company(c, d) {
    var t = String(c.text && c.text.length > 8 ? c.text : [c.name, c.address].filter(Boolean).join(", "))
      .replace(/[.\s]*fssai[^,]*/gi, "").replace(/\b(pin\s*code|pincode|pin)\b\s*[:.-]?\s*/gi, "").replace(/(lic(ence|ense)?\.?\s*no\.?|branch address|address)\s*:?-?/gi, "")
      .replace(/(\+91[\s-]?)?(\(?0?\d{2,4}\)?[\s-]?)?\d{6,8}(-\d{1,4})?(?!\d)/g, function (m) { return /^[1-9]\d{2}\s?\d{3}$/.test(m.trim()) ? m : ""; })
      .replace(/\b(ph|phone|tel|mob(ile)?|contact( no)?|email|e-mail|customer care)\b\s*[:.]?\s*[^,]*/gi, "");
    var parts = t.split(/,|;|\n/).map(function (x) { return x.trim(); }).filter(function (x) { return /[a-z]/i.test(x); });
    var clean = function (n) { return n.replace(/^(no\.?\s*)?[\d\s\-–:.\/]+(?=[a-z])/i, "").replace(/\s+[-–]\s*[\w\/&]*\d[\w\/&-]*$/, "").replace(/\s+[A-Z]{0,2}-?\d[\d\-\/&]*$/, "").replace(/^[\s\-–:]+|[\s\-–:.]+$/g, "").trim(); };
    var i = -1; parts.some(function (x, j) { if (CO.test(x)) { i = j; return true; } return false; });
    var name = i >= 0 ? clean(parts[i]) : "";
    var dm = clean(String((d && d.manufacturer) || ""));
    var p0 = clean(parts[0] || ""), p0ok = p0 && !/\d/.test(p0) && p0.split(/\s+/).length >= 2;
    if (!name || name.length < 4) name = (dm && /[a-z]{3}/i.test(dm) ? dm : "") || (p0ok ? p0 : "") || (d && d.brand) || p0;
    if (i < 0 && p0ok && name === p0) i = 0;
    var addr = parts.filter(function (x, j) { return j !== i; }).join(", ").replace(/\s{2,}/g, " ").replace(/^[\s,\-–]+|[\s,\-–.]+$/g, "");
    if (!/[a-z]{3}/i.test(addr)) addr = "";            // no real address (e.g. only a phone number)
    return { name: name, address: addr };
  }
  var RULES = [
    [/volumetric|group id|catalog id|meesho id|variation|parent sku|\bean\b|barcode|gtin|\bupc\b|size chart|video/, function () { return ""; }],
    // Meesho changed this column (error file 19 Dec 2026): it is now "Wrong/Defective Return DISCOUNT (₹)" - an optional discount that must be
    // <= 30% of the Meesho price. Old templates had "Wrong/Defective Return PRICE". Discount column -> left empty (optional, no extra discount).
    [/wrong|defective/, function (x) { return /discount/.test(x.h) ? "" : priceInfo(x.p, x.d).v; }],
    [/\bmrp\b|maximum retail/, function (x) { var m = mrpOf(x.p, x.d); return m ? Math.round(m) : ""; }],
    [/price/, function (x) { var i = priceInfo(x.p, x.d); return { v: i.v, was: i.was, low: i.low }; }],
    [/\bgst\b/, function (x) { return gstOf(x.p); }],
    [/\bhsn\b/, function (x) {
      var v = String(x.p.hsnCode || "").replace(/\D/g, ""), o = x.c.options; if (!v || !o) return v;
      var hit = o.filter(function (a) { return a === v; })[0] || o.filter(function (a) { return v.indexOf(a) === 0; }).sort(function (a, b) { return b.length - a.length; })[0] ||
        o.filter(function (a) { return a.indexOf(v) === 0; })[0];
      if (hit) return { v: hit };
      // not in Meesho's list: closest code from the same group (first 4+ digits match), e.g. 19053100 -> 190590
      var lcp = function (a) { var n = 0; while (n < a.length && n < v.length && a[n] === v[n]) n++; return n; };
      var near = o.filter(function (a) { return /^\d+$/.test(a) && lcp(a) >= 4; }).sort(function (a, b) { return (lcp(b) - lcp(a)) || (b.length - a.length); })[0];
      return near ? { v: near, was: "Amazon HSN " + v + " is not in Meesho's list — closest: " + near } : { v: "", was: v };
    }, "text"],
    [/weight/, function (x) {
      var g = netG(x); if (!g) return "";
      if (x.c.options) { var hit = x.c.options.filter(function (o) { return /^\s*[\d.]+\s*[a-z]+\s*$/i.test(o) && Math.abs(grams(o) - g) < 0.5; });
        var more = x.c.options.filter(function (o) { var m = /(more|greater|above|over)\s*than\s*([\d.]+)\s*(kg|g)/i.exec(o); return m && g > (+m[2]) * (/kg/i.test(m[3]) ? 1000 : 1); })[0];   // e.g. "More Than 4kg" for a pack of 10 x 1 kg
        return { v: hit.filter(function (o) { return !/ml|l$/i.test(o); })[0] || hit[0] || more || "", was: g + " g" }; }
      return /\bkg|kilo/.test(x.h) ? Math.round(g / 10) / 100 : g;
    }],
    [/net quantity|pack of|no\.? of (pieces|items)|number of (pieces|items)/, function (x) { return packOf(x); }],
    [/fssai/, function () { return String(PF().fssai || "").replace(/\s/g, ""); }, "text"],
    [/veg/, function (x) {
      var o = (x.d && x.d.other) || {}, k = Object.keys(o).filter(function (a) { return /veg|diet/.test(a); }), a = k.map(function (y) { return o[y]; }).join(" ");
      if (/non[\s_-]?veg/i.test(a)) return "Non Veg"; if (/veg|vegan|eggless/i.test(a)) return "Veg";
      var t = (x.d && x.d.title) || x.p.name || "";
      return /non[\s_-]?veg|chicken|mutton|fish|meat|\begg\b(?!less)/i.test(t) ? "Non Veg" : /\bveg(etarian)?\b|vegan|eggless/i.test(t) ? "Veg" : "";
    }],
    [/shelf life|best before|expiry/, function (x) {
      var days = Number(S.shelfDays) || 365, o = x.c.options;
      if (!o) return days + " Days";
      var c = [days + " Days", days / 30 + " Months", (days === 365 ? 12 : days / 30) + " Months", days / 365 + " Year", days / 365 + " Years"];
      for (var i = 0; i < c.length; i++) { var hit = o.filter(function (a) { return a.toLowerCase() === String(c[i]).toLowerCase(); })[0]; if (hit) return { v: hit }; }
      return { v: "", was: days + " days" };
    }],
    [/generic name/, function (x) { var o = x.c.options || [], cat = (tpl && tpl.cat || "").toLowerCase();
      var hit = o.filter(function (a) { return a.toLowerCase() === cat; })[0] || o.filter(function (a) { return cat && (cat.indexOf(a.toLowerCase()) >= 0 || a.toLowerCase().indexOf(cat) >= 0) && a.length > 3; })[0];
      return hit ? { v: hit } : ((x.d && x.d.other && (x.d.other.item_type_name || x.d.other.generic_name)) || ""); }],
    [/inventory|stock|available quantity|quantity available|^qty/, function (x) { return x.p.quantity > 0 ? Math.floor(x.p.quantity / packN(x.p)) : (Number(S.stock) || 0); }],
    [/sku|style id|style code|product id/, function (x) { return x.p.sku || x.p.asin; }, "text"],
    [/product name|title|catalog name|^name$/, function (x) { return x.p.titleOverride ? x.p.titleOverride : autoTitle(x); }, "text"],
    [/image|photo|picture/, function (x) { var im = (x.d && x.d.images && x.d.images.length ? x.d.images : (x.p.img ? [x.p.img] : [])); im = im.filter(function (u, i) { return im.indexOf(u) === i; }); return im[x.slot] || ""; }, "text"],
    [/brand/, function (x) { return S.brand || (x.d && x.d.brand) || x.p.brand || ""; }, "text"],
    [/country/, function (x) { return (x.d && x.d.countryOfOrigin) || S.country || "India"; }],
    [/importer/, function (x) { var c = x.d && x.d.contacts && x.d.contacts.importer, imp = PF().importer || "";
      if (c) return /pin|zip|postal/.test(x.h) ? c.pin : /address/.test(x.h) ? c.address : /name/.test(x.h) ? c.name : c.text;
      return /pin|zip|postal/.test(x.h) ? (/(\d{6})(?!.*\d{6})/.exec(imp) || [])[1] || "" : imp; }, "text"],
    [/manufacturer|packer|marketed|seller (name|address|details)|supplier (name|address|details)/, function (x) {
      // 1st: what your Amazon listing says (packer falls back to manufacturer), 2nd: the account's saved details
      var h = x.h, cs = (x.d && x.d.contacts) || {}, c = /packer/.test(h) ? (cs.packer || cs.manufacturer) : (cs.manufacturer || cs.packer), P = PF();
      var pinOf = function (k) { if (!k) return ""; if (/^\d{6}$/.test(k.pin || "")) return k.pin; var m = String(k.text || k.address || "").match(/\b[1-9]\d{2}\s?\d{3}\b/g); return m ? m[m.length - 1].replace(/\s/g, "") : ""; };
      if (c) { var cc = company(c, x.d), other = c === cs.packer ? cs.manufacturer : cs.packer;
        if (!goodAddr(cc.address) && other) cc.address = company(other, x.d).address;
        var bc = BRANDC[brandKey(x)];
        if (!goodAddr(cc.address) && bc) { cc = { name: CO.test(cc.name) ? cc.name : bc.name, address: bc.address }; c = { pin: bc.pin }; }
        return /pin|zip|postal/.test(h) ? pinOf(c) || pinOf(cs.manufacturer) || pinOf(cs.packer) || P.bizPin || "" : /address/.test(h) ? cc.address : /name/.test(h) ? cc.name : cc.name + ", " + cc.address; }
      var b2 = BRANDC[brandKey(x)];   // no Amazon details: same-brand product from this file, then your saved details
      if (b2) return /pin|zip|postal/.test(h) ? b2.pin : /address/.test(h) ? b2.address : /name/.test(h) ? b2.name : b2.name + ", " + b2.address;
      if (/pin|zip|postal/.test(h)) return P.bizPin || "";
      if (/address/.test(h)) return P.bizAddr || "";
      if (/name/.test(h)) return P.bizName || (x.d && x.d.manufacturer) || "";
      return [P.bizName, P.bizAddr, P.bizPin].filter(Boolean).join(", ");   // "Manufacturer Details" in one box
    }, "text"],
    [/description|about (the )?product|product details/, function (x) { return safe(descr(x.p, x.d)); }, "text"],
    [/colou?r/, function (x) { return (x.d && x.d.color) || ""; }],
    [/material|fabric/, function (x) { return (x.d && x.d.material) || ""; }],
    [/\bsize\b/, function (x) { return (x.d && x.d.size) || "Free Size"; }],
    [/length/, function (x) { return toCm(x.d && x.d.dims && x.d.dims.l); }],
    [/width|breadth/, function (x) { return toCm(x.d && x.d.dims && x.d.dims.w); }],
    [/height|depth/, function (x) { return toCm(x.d && x.d.dims && x.d.dims.h); }],
    [/pattern|print/, function (x) { return (x.d && x.d.pattern) || ""; }],
    [/model/, function (x) { return (x.d && x.d.modelNumber) || ""; }, "text"]
  ];
  var STOP = { of: 1, the: 1, and: 1, or: 1, in: 1, for: 1, cm: 1, mm: 1, gm: 1, gms: 1, g: 1, kg: 1, ml: 1, inch: 1, inches: 1, product: 1, type: 0, n: 1 };
  function guess(h, d) {   // any other column: find an Amazon attribute with the same words
    if (!d || !d.other) return "";
    var w = h.replace(/\(.*?\)/g, " ").toLowerCase().split(/[^a-z]+/).filter(function (x) { return x.length > 1 && !STOP[x]; });
    if (!w.length) return "";
    var best = "", bs = 0;
    Object.keys(d.other).forEach(function (k) {
      var parts = k.split("_"), hit = w.filter(function (x) { return parts.some(function (p) { return p === x || p === x.replace(/s$/, "") || p.replace(/s$/, "") === x; }); }).length;
      if (hit === w.length && hit / parts.length > bs) { bs = hit / parts.length; best = d.other[k]; }
    });
    return best;
  }
  function snap(v, opts) {   // make the value one of Meesho's choices, or "" when nothing fits
    if (!opts || v === "" || v == null) return { v: v == null ? "" : v };
    var s = String(v).trim(), lo = s.toLowerCase(), nz = function (x) { return String(x).toLowerCase().replace(/[^a-z0-9.]/g, ""); };
    var num = parseFloat(s), hit;
    if (!isNaN(num) && /^[\d.\s%a-z]*$/i.test(s)) { hit = opts.filter(function (o) { return parseFloat(o) === num && /^[\d.\s%]*$/.test(o); })[0]; if (hit) return { v: hit }; }
    hit = opts.filter(function (o) { return o.toLowerCase() === lo; })[0] || opts.filter(function (o) { return nz(o) === nz(s); })[0];
    if (hit) return { v: hit };
    var inside = opts.filter(function (o) { return o.length > 2 && new RegExp("(^|[^a-z])" + o.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([^a-z]|$)").test(lo); }).sort(function (a, b) { return b.length - a.length; });
    if (inside[0]) return { v: inside[0] };
    var cont = opts.filter(function (o) { return lo.length > 2 && o.toLowerCase().indexOf(lo) >= 0; }).sort(function (a, b) { return a.length - b.length; });
    if (cont[0]) return { v: cont[0] };
    return { v: "", was: s };
  }

  async function fill() {
    if (!tpl || !pick.size || busy) return;
    busy = true; drawSteps();
    try {
      try { if (typeof lotsVendor !== "undefined" && lotsVendor && !lotsVendor.products && typeof loadLotsCatalog === "function") { note("Loading your costs…", 3); await loadLotsCatalog(); } } catch (e) {}
      var dA = function (p) { return p.lots ? p.dAsin || "" : String(p.asin).toUpperCase(); };   // LOTS product: the Amazon ASIN it is mapped to, if any
      var items = Array.from(pick.values()).filter(Boolean).map(function (p) { delete p._pi; return p; }), r = await details(Array.from(new Set(items.map(dA).filter(Boolean))));
      var mem = memGet();
      items.forEach(function (p) { var d0 = r.d[dA(p)]; if (p.ext && d0) { if (d0.title) p.name = d0.title; if (d0.mrp && !p.mrp) p.mrp = d0.mrp; delete p._pi; } });
      buildBrandContacts(items.map(function (p) { return { d: r.d[dA(p)] || null }; }));
      items.forEach(function (p) { var k = PACKS[pkKey(p)]; if (k) { p.packN = k.n || 1; p.titleOverride = k.title || ""; } });
      grid = { rows: items.map(function (p) { return buildRow(p, r.d[dA(p)] || null, mem); }), warn: r.warn || "" };
      drawGrid();
      note(r.warn ? "⚠ " + esc(r.warn) : "Done — check the yellow boxes below, then download.");
    } catch (e) { note("⚠ " + esc(e.message || e)); }
    busy = false; drawSteps();
  }
  function buildRow(p, d, mem) {
        var slot = 0, vals = {};
        tpl.cols.forEach(function (c) {
          var h = c.head.toLowerCase(), rule = RULES.filter(function (x) { return x[0].test(h); })[0], v, kind = rule ? rule[2] : "";
          var x = { p: p, d: d, h: h, slot: 0, c: c };
          if (rule && /image|photo|picture/.test(h)) { var n = /(\d+)/.exec(h); x.slot = n ? Math.max(0, +n[1] - 1) : /front|main/.test(h) ? 0 : /back/.test(h) ? 1 : /side/.test(h) ? 2 : slot; slot = Math.max(slot, x.slot) + 1; }
          v = rule ? rule[1](x) : guess(c.head, d);
          var mk = MAKER.test(c.head), bmem = mk ? mem[mkKey(c.head, brandOf({ p: p, d: d }))] : null;
          if (mk && bmem && (v === "" || v == null || (typeof v === "object" && !v.v) || invalid(c, typeof v === "object" ? v.v : String(v)))) v = bmem;   // what you typed for this brand before
          else if (!mk && (v === "" || v == null) && mem[norm(c.head)]) v = mem[norm(c.head)];
          var sn = v && typeof v === "object" ? v : snap(v, c.options);
          if ((sn.v === "" || sn.v == null) && c.options && c.options.length === 1) sn = { v: c.options[0] };   // only one choice -> take it
          if (!mk && (sn.v === "" || sn.v == null) && mem[norm(c.head)]) { var ms = snap(mem[norm(c.head)], c.options); if (ms.v) sn = { v: ms.v, was: sn.was }; }   // your earlier "Same for all"
          vals[c.idx] = { v: sn.v === "" || sn.v == null ? "" : String(sn.v), was: sn.was || "", low: !!sn.low, auto: sn.v !== "" && sn.v != null, text: kind === "text" || !!c.options };
        });
        return { p: p, d: d, vals: vals };
  }
  // Pack of N or title changed in the review table: rebuild that product (price, MRP, weight, stock, title), keep your other typed boxes
  var PACKCOL = /product name|title|catalog name|^name$|price|\bmrp\b|maximum retail|weight|net quantity|pack of|no\.? of|number of|inventory|stock|quantity|^qty/i;
  function repack(ri) {
    var old = grid.rows[ri], p = old.p; delete p._pi;
    var nw = buildRow(p, old.d, memGet());
    tpl.cols.forEach(function (c) { if (old.vals[c.idx] && old.vals[c.idx].auto === false && !PACKCOL.test(c.head)) nw.vals[c.idx] = old.vals[c.idx]; });
    grid.rows[ri] = nw;
  }

  /* ---------- 5. Meesho check (before upload) ----------
     The same checks Meesho runs, so a row that would come back in the error file is caught here and left out of the download. */
  var colOf = function (re, not) { return tpl.cols.filter(function (c) { return re.test(c.head) && !(not && not.test(c.head)); })[0]; };
  var cPriceC = function () { return colOf(/price/i, /wrong|defective/i); }, cMrpC = function () { return colOf(/\bmrp\b|maximum retail/i); };
  function issues(r) {
    var out = [], cp = cPriceC(), cm = cMrpC(), P = cp ? parseFloat(r.vals[cp.idx].v) : NaN, M = cm ? parseFloat(r.vals[cm.idx].v) : NaN;
    if (!(P > 0) && cp) out.push("No price");
    if (P > 0 && M > 0 && M < P * 1.1 - 0.001) out.push("MRP must be 10% above price — price max ₹" + Math.floor(M / 1.1) + " for MRP ₹" + M);
    tpl.cols.filter(function (c) { return /wrong|defective/i.test(c.head) && /discount/i.test(c.head); }).forEach(function (c) {
      var dv = parseFloat(r.vals[c.idx].v);
      if (dv > 0 && P > 0 && dv > P * 0.3 + 0.001) out.push("Wrong/Defective discount must be ≤ 30% of price (max ₹" + Math.floor(P * 0.3) + ") - or leave it empty");
    });
    var lw = learnedWords();
    if (lw.length) tpl.cols.filter(function (c) { return /brand/i.test(c.head); }).forEach(function (c) {
      var v = String(r.vals[c.idx].v || "").toLowerCase(), hit = lw.filter(function (w) { return w.length > 2 && new RegExp("\\b" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b").test(v); })[0];
      if (hit && out.join().indexOf("approval") < 0) out.push("Brand “" + hit + "” blocked — needs Meesho brand approval");
    });
    var miss = tpl.cols.filter(function (c) { return c.req && !r.vals[c.idx].v; }).map(function (c) { return c.head; });
    if (miss.length) out.push("Empty: " + miss.slice(0, 4).join(", ") + (miss.length > 4 ? " +" + (miss.length - 4) + " more" : ""));
    var bad = tpl.cols.filter(function (c) { var v = r.vals[c.idx].v; return v && ((c.options && c.options.indexOf(v) < 0) || invalid(c, v)); }).length;
    if (bad) out.push(bad + " box" + (bad > 1 ? "es" : "") + " not a Meesho choice / wrong format");
    return out;
  }
  function onMrp(ri, v) {   // MRP typed -> saved for this ASIN (online) and the price worked out again
    var r = grid.rows[ri], cp = cPriceC(), m = parseFloat(v); if (!(m > 0)) return;
    var a = mrpKey(r.p); MRPFIX[a] = m; delete r.p._pi;
    try { var upd = {}; upd["mrp." + a] = m; var d = mainDb().collection("aikm_admin").doc("meeshoTplIndex"); d.set({ touched: Date.now() }, { merge: true }).then(function () { return d.update(upd); }).catch(function () {}); } catch (e) {}
    if (cp && r.vals[cp.idx].auto !== false) { var i = priceInfo(r.p, r.d); r.vals[cp.idx] = { v: i.v === "" ? "" : String(i.v), was: i.was, low: !!i.low, auto: true, text: false }; }
  }

  /* ---------- 5. review grid ---------- */
  function needCols() {
    var anyReq = tpl.cols.some(function (c) { return c.req; });
    return tpl.cols.filter(function (c) { return grid.rows.some(function (r) { return r.vals[c.idx].low || invalid(c, r.vals[c.idx].v); }) || (grid.rows.some(function (r) { return !r.vals[c.idx].v; }) && (anyReq ? c.req : true)); });
  }
  function counts() {
    var auto = 0, need = 0, tot = 0, empty = 0;
    grid.rows.forEach(function (r) { tpl.cols.forEach(function (c) { var v = r.vals[c.idx]; if (v.v) auto++; else empty++; if ((c.req && !v.v) || invalid(c, v.v)) need++; tot++; }); });
    return { auto: auto, need: need, tot: tot, empty: empty, known: tpl.cols.some(function (c) { return c.req; }) };
  }
  function drawGrid() {
    var res = $("msRes"); res.style.display = "";
    var tw0 = res.querySelector(".ms-tw"), keepY = window.scrollY, keepT = tw0 ? tw0.scrollTop : 0, keepL = tw0 ? tw0.scrollLeft : 0;
    try { drawGrid0(res); } finally {
      var tw1 = res.querySelector(".ms-tw"); if (tw1) { tw1.scrollTop = keepT; tw1.scrollLeft = keepL; }
      if (Math.abs(window.scrollY - keepY) > 2) window.scrollTo(0, keepY);
    }
  }
  function statHtml(list) { return list.length ? '<div class="ms-stat bad"><b>✕ Left out — fix:</b>' + list.map(esc).join("<br>") + "</div>" : '<div class="ms-stat ok">✓ Ready for Meesho</div>'; }
  // typing in a box: update only that product's check + the counts — no redraw, so nothing jumps
  function refreshRow(ri) {
    var res = $("msRes"), tr = res && res.querySelectorAll(".ms-t tbody tr")[ri]; if (!tr) return;
    var st = tr.querySelector("td.p .ms-stat"), html = statHtml(issues(grid.rows[ri]));
    if (st) st.outerHTML = html;
    var ready = grid.rows.filter(function (r) { return !issues(r).length; }).length, bad = grid.rows.length - ready;
    var rp = $("msReadyP"), bp = $("msRejP"), dl = $("msDl");
    if (rp) rp.textContent = "✓ " + ready + " ready for Meesho";
    if (bp) { bp.textContent = bad + " would be rejected — left out"; bp.style.display = bad ? "" : "none"; }
    if (dl) { dl.classList.toggle("dim", !ready); dl.innerHTML = '<i class="ti ti-download"></i>Download ' + ready + " ready product" + (ready === 1 ? "" : "s"); }
  }
  function drawGrid0(res) {
    var n = counts(), nc = needCols(), keep = [cPriceC(), cMrpC()].filter(Boolean), cols = onlyNeed && nc.length ? tpl.cols.filter(function (c) { return nc.indexOf(c) >= 0 || keep.indexOf(c) >= 0; }) : tpl.cols, dl = "";
    var iss = grid.rows.map(issues), ready = iss.filter(function (x) { return !x.length; }).length;
    var head = cols.map(function (c) {
      var id = "msDl" + c.idx; if (c.options) dl += '<datalist id="' + id + '">' + c.options.map(function (o) { return '<option value="' + esc(o) + '">'; }).join("") + "</datalist>";
      return '<th title="' + esc(c.hint || c.raw) + '">' + esc(c.head) + (c.req ? '<span class="ms-req">*</span>' : "") + "<small>" + (c.options ? c.options.length + " Meesho choices" : "type any value") + "</small>" +
        '<div class="ms-all"><input data-all="' + c.idx + '"' + (c.options ? ' list="' + id + '"' : "") + ' placeholder="Same for all"><button type="button" data-allgo="' + c.idx + '">Apply</button></div></th>';
    }).join("");
    var body = grid.rows.map(function (r, ri) {
      var nc0 = colOf(/product name|title|catalog name|^name$/i), tv = nc0 ? r.vals[nc0.idx].v : (r.p.titleOverride || r.p.name);
      return '<tr><td class="p"><textarea class="ms-ti" rows="2" data-title="' + ri + '" title="Product title on Meesho — edit freely">' + esc(tv) + "</textarea>" +
        '<div class="ms-pk"><label>Pack of <input type="number" min="1" max="500" value="' + packN(r.p) + '" data-pack="' + ri + '"></label>' +
        (packN(r.p) > 1 ? "<span>cost, MRP, weight × " + packN(r.p) + "</span>" : "<span>set 10 to sell a pack of 10</span>") + (r.p.titleOverride ? '<button type="button" class="ms-lnk" data-tireset="' + ri + '">Auto title</button>' : "") + "</div><small>" + esc(r.p.asin) + (r.p.lots ? " · LOTS" + (r.d ? " + Amazon details" : "") : r.d ? "" : " · basic data") + "</small>" +
        statHtml(iss[ri]) + "</td>" + cols.map(function (c) {
        var v = r.vals[c.idx], need = !v.v && (c.req || (onlyNeed && nc.length));
        var why = invalid(c, v.v), bad = (v.v && c.options && c.options.indexOf(v.v) < 0) || v.low || !!why;
        if (why) v.was = why;
        return '<td class="' + (need ? "need" : "") + (bad ? " bad" : "") + '"' + (v.was ? ' title="' + esc(v.was) + '"' : "") + '><input class="ms-c" data-r="' + ri + '" data-c="' + c.idx + '" value="' + esc(v.v) + '"' + (c.options ? ' list="msDl' + c.idx + '"' : "") + (v.was && !v.v ? ' placeholder="' + esc(("Amazon: " + v.was).slice(0, 40)) + '"' : "") + ">" +
          (v.was && (v.v || v.low) ? '<small class="ms-why' + (v.low ? " lo" : "") + '">' + esc(v.was) + "</small>" : "") + "</td>";
      }).join("") + "</tr>";
    }).join("");
    res.innerHTML = '<div class="ms-sum"><span class="ms-pill g">✓ ' + n.auto + " boxes filled by the robot</span>" +
      (n.need ? '<span class="ms-pill y">' + n.need + " required boxes need you</span>" : n.known ? '<span class="ms-pill g">All required boxes filled</span>' : '<span class="ms-pill n">' + n.empty + " empty boxes — fill the ones Meesho asks for</span>") +
      (function () { var pc = tpl.cols.filter(function (c) { return /price/i.test(c.head) && !/wrong|defective/i.test(c.head); })[0]; if (!pc) return "";
        var low = grid.rows.filter(function (r) { return r.vals[pc.idx].low && !r.vals[pc.idx].v; }).length, nocost = grid.rows.filter(function (r) { return /No cost/.test(r.vals[pc.idx].was); }).length;
        return (low ? '<span class="ms-pill y" style="background:#FBEDEB;color:#9B2C22">' + low +  " can't make " + S.minPct + "% under MRP — not priced</span>" : "") +
          (nocost ? '<span class="ms-pill n">' + nocost + " without cost — Amazon price used</span>" : "") +
          (grid.rows.length - low - nocost > 0 ? '<span class="ms-pill g">' + (grid.rows.length - low - nocost) + " priced for " + S.minPct + "–" + S.tgtPct + "% profit</span>" : ""); })() +
      (nc.length ? '<button type="button" class="ms-lnk" id="msTog">' + (onlyNeed ? "Show all " + tpl.cols.length + " columns" : "Show only columns that need you") + "</button>" : "") +
      '<span class="ms-pill g" id="msReadyP">✓ ' + ready + " ready for Meesho</span>" + '<span class="ms-pill y" id="msRejP" style="background:#FBEDEB;color:#9B2C22' + (grid.rows.length - ready ? "" : ";display:none") + '">' + (grid.rows.length - ready) + " would be rejected — left out</span>" +
      '<button type="button" class="ms-go gold' + (ready ? "" : " dim") + '" id="msDl"><i class="ti ti-download"></i>Download ' + ready + " ready product" + (ready === 1 ? "" : "s") + "</button></div>" +
      dl + '<div class="ms-tw"><table class="ms-t"><thead><tr><th class="p">Product</th>' + head + "</tr></thead><tbody>" + body + "</tbody></table></div>" +
      '<div class="ms-note" style="text-align:left">Each product is checked with Meesho\'s rules first — only ✓ Ready ones go in the file, so Meesho should accept the whole upload. Change the MRP box if Amazon\'s MRP is wrong; the price is worked out again. Yellow = Meesho needs it. Use <b>Same for all</b> to fill a whole column at once. Then upload the downloaded file in Meesho → Catalog Upload → Bulk upload.</div>';
    res.onchange = function (e) {
      var el = e.target;
      if (el.dataset && el.dataset.pack != null) {
        var ri = +el.dataset.pack, p = grid.rows[ri].p, n = Math.max(1, Math.min(500, parseInt(el.value, 10) || 1));
        p.packN = n; repack(ri); packSave(p); drawGrid();
        toast(n > 1 ? "Pack of " + n + " — title, price, MRP, weight and stock updated" : "Back to single piece");
      } else if (el.dataset && el.dataset.title != null) {
        var r2 = grid.rows[+el.dataset.title], t = tidy(el.value), nc1 = colOf(/product name|title|catalog name|^name$/i);
        r2.p.titleOverride = t && t !== autoTitle({ p: r2.p, d: r2.d }) ? t : "";
        if (nc1) r2.vals[nc1.idx] = { v: t || autoTitle({ p: r2.p, d: r2.d }), was: "", auto: !r2.p.titleOverride, text: true };
        packSave(r2.p); drawGrid(); toast("✓ Title saved for this product");
      }
    };
    res.oninput = function (e) {
      var el = e.target; if (!el.dataset || el.dataset.r == null) return;
      var v = grid.rows[+el.dataset.r].vals[+el.dataset.c]; v.v = el.value.trim(); v.auto = false; v.low = false;
      var ri0 = +el.dataset.r;
      clearTimeout(res._t); res._t = setTimeout(function () {   // re-check after typing stops — only this product, nothing redrawn
        var cm = cMrpC(), cp = cPriceC();
        if (cm && +el.dataset.c === cm.idx) {   // MRP typed: price worked out again, shown in place
          onMrp(ri0, v.v);
          var pin = cp && res.querySelector('[data-r="' + ri0 + '"][data-c="' + cp.idx + '"]'), pv = cp && grid.rows[ri0].vals[cp.idx];
          if (pin && pv && document.activeElement !== pin) { pin.value = pv.v; pin.parentNode.title = pv.was || ""; pin.parentNode.classList.toggle("bad", !!pv.low); }
        }
        refreshRow(ri0);
      }, 500);
      var td = el.parentNode, c = tpl.cols.filter(function (x) { return x.idx === +el.dataset.c; })[0];
      td.classList.toggle("need", !v.v && !!c.req); td.classList.toggle("bad", !!(v.v && c.options && c.options.indexOf(v.v) < 0) || !!invalid(c, v.v));
      if (MAKER.test(c.head) && v.v && !invalid(c, v.v)) memSet(mkKey(c.head, brandOf(grid.rows[+el.dataset.r])), v.v);   // remembered for this brand only
    };
    res.onclick = function (e) {
      if (e.target.closest("#msTog")) { onlyNeed = !onlyNeed; drawGrid(); return; }
      var tr = e.target.closest("[data-tireset]");
      if (tr) { var rr = grid.rows[+tr.dataset.tireset]; rr.p.titleOverride = ""; packSave(rr.p); repack(+tr.dataset.tireset); drawGrid(); return; }
      if (e.target.closest("#msDl")) { download(); return; }
      var b = e.target.closest("[data-allgo]"); if (!b) return;
      var idx = +b.dataset.allgo, inp = res.querySelector('[data-all="' + idx + '"]'), v = inp.value.trim();
      if (!v) return toast("Type or pick a value first", true);
      var col = tpl.cols.filter(function (c) { return c.idx === idx; })[0], why = col && invalid(col, v);
      if (why) return toast(why + " — not applied", true);
      grid.rows.forEach(function (r) { r.vals[idx].v = v; r.vals[idx].auto = false; r.vals[idx].was = ""; });
      if (col && MAKER.test(col.head)) grid.rows.forEach(function (r) { memSet(mkKey(col.head, brandOf(r)), v); });   // per brand
      else if (col) memSet(col.head, v);
      drawGrid(); toast("Filled for all " + grid.rows.length + " products — remembered for next time");
    };
    drawSteps();
  }

  /* ---------- 6. write the file ---------- */
  function setCell(doc, sd, rows, rn, ci, val, asText, force) {
    var row = rows[rn];
    if (!row) {
      row = doc.createElementNS(NS, "row"); row.setAttribute("r", rn);
      var after = Array.prototype.filter.call(sd.childNodes, function (n) { return n.nodeType === 1 && +n.getAttribute("r") > rn; })[0];
      sd.insertBefore(row, after || null); rows[rn] = row;
    }
    row.removeAttribute("spans");
    var R = colLet(ci) + rn, cs = kids(row, "c"), c = cs.filter(function (x) { return x.getAttribute("r") === R; })[0];
    if (!c) {
      c = doc.createElementNS(NS, "c"); c.setAttribute("r", R);
      var nxt = cs.filter(function (x) { var p = ref(x.getAttribute("r") || ""); return p && p.c > ci; })[0];
      row.insertBefore(c, nxt || null);
    }
    if (kids(c, "f").length && !force) return false;          // never overwrite a formula (unless we computed its value)
    while (c.firstChild) c.removeChild(c.firstChild);
    c.removeAttribute("t");
    if (!asText && /^-?\d+(\.\d+)?$/.test(val) && val.length < 15) { var v = doc.createElementNS(NS, "v"); v.textContent = val; c.appendChild(v); }
    else {
      c.setAttribute("t", "inlineStr");
      var is = doc.createElementNS(NS, "is"), t = doc.createElementNS(NS, "t");
      t.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve"); t.textContent = val;
      is.appendChild(t); c.appendChild(is);
    }
    return true;
  }
  async function download() {
    var okRows = grid.rows.filter(function (r) { return !issues(r).length; });
    if (!okRows.length) return toast("No product is ready yet — fix the red notes first", true);
    try {
      var doc = X(new XMLSerializer().serializeToString(tpl.doc)), sd = all(doc, "sheetData")[0], rows = {};
      all(sd, "row").forEach(function (r) { rows[+r.getAttribute("r")] = r; });
      var maxC = 0;
      // Meesho reads the saved value of a cell, not its formula, and a fresh file has none.
      // So Meesho's own formula columns get their value written in: Importer "Not Required" for India,
      // Wrong/Defective price = Meesho price - 7.
      var colBy = function (re) { return tpl.cols.filter(function (c) { return re.test(c.head); })[0]; };
      var cCountry = colBy(/country/i), cPrice = tpl.cols.filter(function (c) { return /price/i.test(c.head) && !/wrong|defective/i.test(c.head); })[0], wroteF = false;
      okRows.forEach(function (r, i) {
        tpl.cols.forEach(function (c) { var v = r.vals[c.idx]; if (v.v === "") return; setCell(doc, sd, rows, tpl.start + i, c.idx, v.v, v.text); if (c.idx > maxC) maxC = c.idx; });
        (tpl.fcols || []).forEach(function (c) {
          var h = c.head.toLowerCase(), val = "";
          if (/importer/.test(h)) { var ctry = cCountry ? r.vals[cCountry.idx].v : "India"; val = /^india$/i.test(ctry) ? "Not Required" : ""; }
          else if (/wrong|defective/.test(h) && !/discount/.test(h)) { var pr = cPrice ? parseFloat(r.vals[cPrice.idx].v) : NaN; val = pr > 7 ? String(Math.round((pr - 7) * 100) / 100) : ""; }
          else return;
          if (val !== "" && setCell(doc, sd, rows, tpl.start + i, c.idx, val, /importer/.test(h), true)) wroteF = true;
        });
      });
      if (wroteF && tpl.zip.file("xl/calcChain.xml")) {   // formulas replaced -> drop Excel's formula list so it opens without a repair prompt
        tpl.zip.remove("xl/calcChain.xml");
        var ct = await tpl.zip.file("[Content_Types].xml").async("string"); tpl.zip.file("[Content_Types].xml", ct.replace(/<Override[^>]*calcChain[^>]*\/>/g, ""));
        var wr = await tpl.zip.file("xl/_rels/workbook.xml.rels").async("string"); tpl.zip.file("xl/_rels/workbook.xml.rels", wr.replace(/<Relationship[^>]*calcChain[^>]*\/>/g, ""));
      }
      var dim = all(doc, "dimension")[0], lastRow = tpl.start + okRows.length - 1;
      if (dim) { var g = range(dim.getAttribute("ref") || "A1"); if (g) dim.setAttribute("ref", "A1:" + colLet(Math.max(g.c2 > 16000 ? 0 : g.c2, maxC)) + Math.max(g.r2 > 1e6 ? 0 : g.r2, lastRow)); }
      var out = new XMLSerializer().serializeToString(doc);
      if (!/^<\?xml/.test(out)) out = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + out;
      tpl.zip.file(tpl.path, out);
      var blob = await tpl.zip.generateAsync({ type: "blob", compression: "DEFLATE", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      var a = document.createElement("a"), d = new Date();
      a.href = URL.createObjectURL(blob);
      a.download = tpl.name.replace(/\.(xlsx|xlsm)$/i, "") + "_filled_" + d.getDate() + "-" + (d.getMonth() + 1) + "." + (/\.xlsm$/i.test(tpl.name) ? "xlsm" : "xlsx");
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
      toast("Downloaded — upload it in Meesho → Catalog Upload → Bulk upload");
    } catch (e) { toast("Could not make the file: " + (e.message || e), true); }
  }

  /* ---------- start ---------- */
  var go = function () { try { setup(); } catch (e) { console.warn("Meesho tab:", e); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
  setTimeout(go, 3000);
})();
