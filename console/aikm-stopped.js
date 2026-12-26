/* ===== AIKM DASHBOARD · SALES STOPPED (owner 8 Dec 2026) =====
   "Products with no sale in the last 7 days that sold well before - leave out out-of-stock ones".
   Card under Needs attention / Top products on /pages/aikm. Data = field `stop` that every SP-API sync writes into
   spapiSnapshots/<acct>_dash (writeDashSummary in spapi-sync.js): [asin, title, units in the 30 days before, revenue, last sale day,
   stock, our price, buy box state, buy box price]. Rule: 0 units in 7 days, >= 5 units in days 8-37, Amazon stock > 0.
   Uses the dashboard's own SPD -> 0 Firebase reads. Loaded by console/aikm-balance.js (no paste needed). ===== */
(function () {
  if (window.__aikmStop) return; window.__aikmStop = true;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var inr = function (n) { n = Math.round(+n || 0); return "₹" + n.toLocaleString("en-IN"); };
  var NAMES = { praso: "Praso", sastastore: "Sasta Store", vishal: "Vishal E-Com", munda: "Munda", aikm: "AIKM Pharma" };
  var ORDER = ["praso", "sastastore", "vishal", "munda", "aikm"];
  var daysAgo = function (d) { if (!d) return "—"; var n = Math.round((Date.now() - Date.parse(d + "T12:00:00+05:30")) / 864e5); return n <= 0 ? "today" : n + " days ago"; };
  var REASON = {
    lost: ["Buy Box lost", "bad"], ours: ["Our other account has Buy Box", "mid"], notsell: ["Not selling on Amazon", "bad"],
    blocked: ["No live offer · relist", "bad"], held: ["Buy Box held · check listing", "mid"], "": ["Check listing", "mid"]
  };
  var css = document.createElement("style");
  css.textContent = [
    "#ssCard{margin-bottom:16px}",
    "#ssCard .ch h2 em{font-style:normal;margin-left:8px;font:600 11px Inter,sans-serif;color:#B42318;background:#FEE4E2;border-radius:20px;padding:2px 8px;vertical-align:2px}",
    "#ssCard .ss-f{display:flex;gap:6px;flex-wrap:wrap;padding:0 18px 10px}",
    "#ssCard .ss-f button{border:1px solid var(--line,#E9E5DB);background:#fff;border-radius:20px;padding:4px 11px;font:600 12px Inter,sans-serif;color:#4B5468;cursor:pointer}",
    "#ssCard .ss-f button.on{background:#0F1E35;border-color:#0F1E35;color:#fff}",
    "#ssCard .ss-w{overflow-x:auto}",
    "#ssCard table{width:100%;border-collapse:collapse;font:12.5px Inter,sans-serif;min-width:760px}",
    "#ssCard th{text-align:left;font:600 11px Inter,sans-serif;color:#8A909C;text-transform:uppercase;letter-spacing:.04em;padding:8px 10px;border-bottom:1px solid var(--line,#E9E5DB);white-space:nowrap}",
    "#ssCard th.r,#ssCard td.r{text-align:right}",
    "#ssCard td{padding:9px 10px;border-bottom:1px solid var(--line2,#F2EFE8);vertical-align:top;font-variant-numeric:tabular-nums}",
    "#ssCard tr:hover td{background:#FBF8F1}",
    "#ssCard .ss-n{font-weight:600;color:#111A2E;line-height:1.35;max-width:360px}",
    "#ssCard .ss-m{font-size:11.5px;color:#8A909C;margin-top:2px}#ssCard .ss-m a{color:#8A6A1F;font-weight:600;text-decoration:none}",
    "#ssCard .ss-ac{display:inline-block;font:600 10.5px Inter,sans-serif;color:#16294A;background:#EEF1F7;border-radius:5px;padding:1px 6px;margin-right:6px}",
    "#ssCard .ss-p{display:inline-block;font:600 11px Inter,sans-serif;border-radius:20px;padding:3px 9px;white-space:nowrap}",
    "#ssCard .ss-p.bad{background:#FEE4E2;color:#B42318}#ssCard .ss-p.mid{background:#FFF4DB;color:#9A6700}",
    "#ssCard .ss-s{font-size:11.5px;color:#6B7280;margin-top:3px}",
    "#ssCard td.ss-why{min-width:300px;max-width:420px}#ssCard .ss-why .ss-s{color:#374151;line-height:1.45}",
    "#ssCard .ss-fix{font-size:11.5px;color:#18794E;background:#ECF8F1;border-radius:6px;padding:3px 7px;margin-top:5px;line-height:1.4}#ssCard .ss-fix b{font-weight:600}",
    "#ssCard .ss-act{display:flex;gap:10px;margin-top:5px}#ssCard .ss-act a{font:600 11.5px Inter,sans-serif;color:#8A6A1F;text-decoration:none}#ssCard .ss-act a:hover{text-decoration:underline}",
    "#ssCard .ss-more{display:block;margin:10px auto 14px;border:1px solid var(--line,#E9E5DB);background:#fff;border-radius:9px;padding:6px 14px;font:600 12px Inter,sans-serif;color:#4B5468;cursor:pointer}",
    "#ssCard .ss-bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:0 18px 10px}",
    "#ssCard .ss-bar button{border:1px solid var(--line,#E9E5DB);background:#fff;border-radius:8px;padding:5px 10px;font:600 12px Inter,sans-serif;color:#16294A;cursor:pointer}",
    "#ssCard .ss-bar button:disabled{opacity:.45;cursor:default}#ssCard .ss-bar button.pri{background:#0F1E35;border-color:#0F1E35;color:#fff}#ssCard .ss-bar button.rel{background:#FFF7E6;border-color:#E3C47A;color:#7A5A12}",
    "#ssCard .ss-bar input[type=number]{width:52px;border:1px solid var(--line,#E9E5DB);border-radius:8px;padding:5px 6px;font:600 12px Inter,sans-serif}",
    "#ssCard .ss-lb{font:12px Inter,sans-serif;color:#6B7280}#ssCard .ss-sep{width:1px;height:20px;background:var(--line,#E9E5DB);margin:0 4px}",
    "#ssCard .ss-all{display:flex;align-items:center;gap:6px;font:600 12px Inter,sans-serif;color:#16294A;margin-right:6px;cursor:pointer}",
    "#ssCard .ss-ck{width:28px;padding-right:0}#ssCard tr.on td{background:#FBF6E9}",
    "#ssCard .ss-np input{width:78px;border:1px solid var(--line,#E9E5DB);border-radius:7px;padding:4px 6px;font:600 12.5px Inter,sans-serif;text-align:right}#ssCard .ss-np input.low{border-color:#F04438;background:#FEF3F2;color:#B42318}",
    "#ssToast{position:fixed;left:50%;bottom:24px;transform:translate(-50%,20px);background:#0F1E35;color:#fff;font:600 13px Inter,sans-serif;padding:10px 16px;border-radius:10px;opacity:0;transition:.25s;z-index:9999;max-width:80vw}#ssToast.on{opacity:1;transform:translate(-50%,0)}#ssToast.bad{background:#B42318}",
    /* COMPACT + scroll (owner 9 Dec 2026) */
    "#ssCard .ss-w{max-height:560px;overflow:auto;border-top:1px solid var(--line,#E9E5DB)}#ssCard thead th{position:sticky;top:0;background:#fff;z-index:2;padding:6px 8px}",
    "#ssCard td{padding:6px 8px}#ssCard table{font-size:12px}#ssCard .ss-n{font-size:12px;max-width:300px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
    "#ssCard .ss-m{font-size:11px;margin-top:1px}#ssCard .ss-s{font-size:11px;margin-top:1px}#ssCard .ss-p{font-size:10.5px;padding:1px 7px}",
    "#ssCard .ss-cl{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
    "#ssCard .ss-row2{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin-top:3px}#ssCard .ss-row2 .ss-fix{margin:0;padding:1px 6px;font-size:11px}#ssCard .ss-row2 .ss-act{margin:0;gap:8px}#ssCard .ss-act a{font-size:11px}",
    "#ssCard .ss-np input{width:68px;padding:3px 5px;font-size:12px}#ssCard .ss-np .ss-s{white-space:nowrap}",
    "#ssCard .ss-f{padding:0 18px 6px;gap:5px}#ssCard .ss-f button{padding:3px 9px;font-size:11.5px}#ssCard .ss-f .ss-sep{width:1px;height:18px;background:var(--line,#E9E5DB);margin:0 3px}",
    "#ssCard .ss-bar{padding:0 18px 8px}#ssCard .ss-bar button{padding:4px 9px;font-size:11.5px}#ssCard .ch{padding-bottom:6px}",
    "#ssCard td.ss-why{min-width:230px;max-width:330px}#ssCard td.ss-do{min-width:200px;max-width:280px}",
    "#ssCard .ss-pb{font:12px/1.45 Inter,sans-serif;color:#1F2937;margin-top:3px}#ssCard .ss-g{color:#8A909C}",
    "#ssCard .ss-todo{font:12px/1.45 Inter,sans-serif;color:#1F2937;padding:4px 8px;border-radius:7px;background:#F4F5F7}",
    "#ssCard .ss-todo.go{background:#ECF8F1;color:#14532D}#ssCard .ss-todo.warn{background:#FFF4DB;color:#7A4D00}#ssCard .ss-todo.ok{background:#F4F5F7;color:#6B7280}",
    /* one-line premium header (owner 9 Dec 2026) */
    "#ssCard .ss-one{display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--line,#E9E5DB);flex-wrap:nowrap;overflow-x:auto;white-space:nowrap}",
    "#ssCard .ss-one h2{font:600 15px Lexend,sans-serif;color:#0F1E35;margin:0 4px 0 0;display:flex;align-items:center;cursor:help}",
    "#ssCard .ss-one h2 em{font-style:normal;margin-left:7px;font:600 11px Inter,sans-serif;color:#B42318;background:#FEE4E2;border-radius:20px;padding:2px 8px}",
    "#ssCard .ss-one select{appearance:none;-webkit-appearance:none;height:32px;border:1px solid #E3DCCB;border-radius:9px;padding:0 28px 0 10px;font:600 12px Inter,sans-serif;color:#0F1E35;cursor:pointer;background:#FBF8F1 url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%238A6A1F' stroke-width='1.6'/%3E%3C/svg%3E\") no-repeat right 10px center}",
    "#ssCard .ss-one select:hover{border-color:#C9A24B}",
    "#ssCard .ss-one button{height:32px;border:1px solid #E3DCCB;background:#fff;border-radius:9px;padding:0 12px;font:600 12px Inter,sans-serif;color:#0F1E35;cursor:pointer}",
    "#ssCard .ss-one button:hover:not(:disabled){border-color:#C9A24B}#ssCard .ss-one button:disabled{opacity:.4;cursor:default}",
    "#ssCard .ss-one button.pri{background:#0F1E35;border-color:#0F1E35;color:#fff}#ssCard .ss-one button.rel{background:#C9A24B;border-color:#C9A24B;color:#fff}",
    "#ssCard .ss-one .ss-sep{width:1px;height:22px;background:#E3DCCB;margin:0 2px}",
    "#ssCard .ss-one .ss-all{display:flex;align-items:center;gap:6px;height:32px;padding:0 10px;border:1px solid #E3DCCB;border-radius:9px;font:600 12px Inter,sans-serif;color:#0F1E35;margin:0}",
    "#ssCard .ss-pc{display:inline-flex;align-items:center;height:32px;border:1px solid #E3DCCB;border-radius:9px;overflow:hidden;background:#fff}",
    "#ssCard .ss-pc input{width:46px;border:0;height:100%;padding:0 4px 0 10px;font:600 12px Inter,sans-serif;text-align:right;outline:0}",
    "#ssCard .ss-pc i{font:600 12px Inter,sans-serif;color:#8A909C;padding-right:6px;font-style:normal}#ssCard .ss-pc button{border:0;border-left:1px solid #E3DCCB;border-radius:0;height:100%}",
    "#ssCard .ss-lost{margin-left:auto;font:12px Inter,sans-serif;color:#6B7280;padding-left:10px}#ssCard .ss-lost b{color:#B42318;font-weight:600}",
    /* readability (owner 9 Dec 2026 "data readable clear") */
    "#ssCard table{font-size:12.5px}#ssCard .ss-n{font-size:12.5px}#ssCard .ss-m,#ssCard .ss-s{font-size:11.5px}#ssCard .ss-pb,#ssCard .ss-todo{font-size:12.5px}",
    /* MOBILE (owner 9 Dec 2026 "complete tool mobile friendly"): header wraps, each product = one card */
    "@media (max-width:760px){",
    "#ssCard .ss-one{flex-wrap:wrap;white-space:normal;gap:6px;padding:10px}#ssCard .ss-one h2{width:100%;font-size:15px}",
    "#ssCard .ss-one select{flex:1 1 45%;min-width:0;height:36px}#ssCard .ss-one .ss-sep{display:none}",
    "#ssCard .ss-one button,#ssCard .ss-one .ss-all,#ssCard .ss-pc{height:36px}#ssCard .ss-one button.pri,#ssCard .ss-one button.rel{flex:1 1 30%}",
    "#ssCard .ss-lost{width:100%;margin:2px 0 0;padding:0}",
    "#ssCard .ss-w{max-height:none;overflow:visible;border:0}#ssCard table{min-width:0;display:block}#ssCard thead{display:none}#ssCard tbody{display:block;padding:8px}",
    "#ssCard tr{display:grid;grid-template-columns:24px 1fr 1fr;gap:4px 10px;border:1px solid #ECE7DA;border-radius:12px;padding:10px;margin-bottom:10px;background:#fff}",
    "#ssCard tr.on{border-color:#C9A24B}#ssCard tr.on td{background:none}#ssCard td{border:0;padding:0;display:block;max-width:none!important;min-width:0!important}",
    "#ssCard td.ss-ck{grid-row:1;grid-column:1}#ssCard td:nth-child(2){grid-row:1;grid-column:2/4}#ssCard .ss-n{max-width:none;-webkit-line-clamp:3}",
    "#ssCard td[data-l]{text-align:left;font-size:12.5px}#ssCard td[data-l]:before{content:attr(data-l);display:block;font:600 10.5px Inter,sans-serif;color:#8A909C;text-transform:uppercase;letter-spacing:.04em}",
    "#ssCard td.ss-sold{grid-column:2}#ssCard td.ss-last{grid-column:3}#ssCard td.ss-stk{grid-column:2}#ssCard td.ss-our{grid-column:3}",
    "#ssCard td.ss-np{grid-column:2/4}#ssCard .ss-np input{width:110px;height:36px;font-size:14px}",
    "#ssCard td.ss-why,#ssCard td.ss-do{grid-column:1/4}#ssCard .ss-todo{font-size:13px}",
    "}",
    "#ssCard .ss-e{padding:18px;color:#8A909C;font:13px Inter,sans-serif}"
  ].join("");
  document.head.appendChild(css);

  var F = "all", RF = "all", ALL = true, lastKey = "", SEL = {}, NP = {}, SHOWN = [];
  /* ===== Bulk actions (owner 9 Dec 2026: "copy all ASINs in bulk and increase price or relist if not selling") =====
     Price -> SP-API spapiPriceUpdates/<acct>_<sku %2F> (same queue as the Amazon page Push button, the sync sends 150 per run).
     Relist -> SP-API spapiAddAsin/<acct>_<ASIN> with wantPrice (robot lists a NEW SKU at that price and deletes the old one; profit rule still applies).
     Written through Firestore REST with the staff sign-in token (one commit per action). Nothing is sent without a confirm box. */
  var SPID = "noworry-b7d56";
  var keyOf = function (x) { return x.a + "|" + x.r[0]; };
  var newP = function (x) { var k = keyOf(x); if (NP[k] != null) return NP[k]; return x.r[11] || x.r[6] || ""; };
  function fv(v) { if (v === null || v === undefined) return { nullValue: null }; if (typeof v === "boolean") return { booleanValue: v };
    if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }; return { stringValue: String(v) }; }
  function fields(o) { var f = {}; Object.keys(o).forEach(function (k) { f[k] = fv(o[k]); }); return f; }
  async function commit(docs) {   // docs: [[collection, id, data, serverTimeField?]]
    var pid = window.aikmProject ? window.aikmProject(SPID) : SPID;
    if (!window.aikmIdToken) throw new Error("Not signed in - reload the page");
    var tok = await window.aikmIdToken(pid), base = "projects/" + pid + "/databases/(default)/documents/";
    for (var i = 0; i < docs.length; i += 400) {
      var writes = docs.slice(i, i + 400).map(function (d) { var w = { update: { name: base + d[0] + "/" + d[1], fields: fields(d[2]) } };
        if (d[3]) w.updateTransforms = [{ fieldPath: d[3], setToServerValue: "REQUEST_TIME" }]; return w; });
      var r = await fetch("https://firestore.googleapis.com/v1/" + base.replace(/\/documents\/$/, "/documents") + ":commit", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + tok }, body: JSON.stringify({ writes: writes }) });
      if (!r.ok) { var t = ""; try { t = (await r.json()).error.message; } catch (e) {} throw new Error(t || ("HTTP " + r.status)); }
    }
  }
  function toast(m, bad) { var t = document.getElementById("ssToast"); if (!t) { t = document.createElement("div"); t.id = "ssToast"; document.body.appendChild(t); }
    t.textContent = m; t.className = bad ? "bad on" : "on"; clearTimeout(t._h); t._h = setTimeout(function () { t.className = ""; }, 4200); }
  function picked() { return SHOWN.filter(function (x) { return SEL[keyOf(x)]; }); }
  function bulkInfo() { var n = picked().length, b = document.getElementById("ssBulkN"); if (b) b.textContent = n ? n + " ticked" : "All";
    ["ssPush", "ssRelist", "ssPct"].forEach(function (id) { var e = document.getElementById(id); if (e) e.disabled = !n; }); }
  function host() {
    var c = document.getElementById("ssCard"); if (c) return c;
    var ref = document.querySelector("section.row.r2"); if (!ref) return null;
    c = document.createElement("section"); c.className = "card"; c.id = "ssCard";
    // ONE premium line (owner 9 Dec 2026): title · account + reason drop-downs · tick-all · copy · % change · push · relist · lost sales
    c.innerHTML = '<div class="ss-one">' +
      '<h2 title="No sale in the last 7 days · sold 5+ units in the 30 days before · still in stock">Sales stopped<em id="ssN"></em></h2>' +
      '<select id="ssAcc" title="Account"></select><select id="ssRsn" title="Reason"></select>' +
      '<span class="ss-sep"></span><label class="ss-all" title="Tick all shown"><input type="checkbox" id="ssAll"><span id="ssBulkN">0</span></label>' +
      '<button id="ssCopy" type="button" title="Copy ticked ASINs (or all shown)">Copy ASINs</button>' +
      '<span class="ss-pc" title="Change the New price of ticked rows by this %"><input id="ssPctV" type="number" value="5" step="1"><i>%</i><button id="ssPct" type="button" disabled>Apply</button></span>' +
      '<button id="ssPush" class="pri" type="button" disabled>Push prices</button><button id="ssRelist" class="rel" type="button" disabled>Relist</button>' +
      '<span class="ss-lost" id="ssSub"></span></div>' +
      '<div class="ss-f" id="ssF" hidden></div><div id="ssB"></div>';
    ref.parentNode.insertBefore(c, ref.nextSibling);
    c.addEventListener("click", function (e) {
      var rb = e.target.closest("[data-rf]"); if (rb) { RF = rb.getAttribute("data-rf"); lastKey = ""; paint(); return; }
      var b = e.target.closest("[data-f]"); if (b) { F = b.getAttribute("data-f"); lastKey = ""; paint(); return; }
      if (e.target.closest(".ss-more")) { ALL = true; lastKey = ""; paint(); return; }
      var id = (e.target.closest("button") || {}).id;
      if (id === "ssCopy") { var L = picked().length ? picked() : SHOWN, txt = L.map(function (x) { return x.r[0]; }).join("\n");
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { toast("✓ " + L.length + " ASINs copied" + (picked().length ? " (ticked)" : " (all shown)")); }, function () { window.prompt("Copy these ASINs:", txt); }); }
      if (id === "ssPct") { var pc = parseFloat(document.getElementById("ssPctV").value) || 0; picked().forEach(function (x) { var base = +x.r[6] || +newP(x) || 0; if (base) NP[keyOf(x)] = Math.max(1, Math.round(base * (1 + pc / 100))); }); lastKey = ""; paint(); }
      if (id === "ssSug") { (picked().length ? picked() : SHOWN).forEach(function (x) { if (x.r[11]) NP[keyOf(x)] = x.r[11]; }); lastKey = ""; paint(); }
      if (id === "ssPush") act("price");
      if (id === "ssRelist") act("relist");
    });
    c.addEventListener("change", function (e) {
      var t = e.target;
      if (t.id === "ssAcc") { F = t.value; lastKey = ""; paint(); return; }
      if (t.id === "ssRsn") { RF = t.value; lastKey = ""; paint(); return; }
      if (t.id === "ssAll") { SHOWN.forEach(function (x) { SEL[keyOf(x)] = t.checked; }); lastKey = ""; paint(); return; }
      if (t.dataset.k && t.type === "checkbox") { SEL[t.dataset.k] = t.checked; bulkInfo(); return; }
      if (t.dataset.k && t.type === "number") { NP[t.dataset.k] = parseFloat(t.value) || ""; var x = SHOWN.filter(function (y) { return keyOf(y) === t.dataset.k; })[0]; if (x) t.classList.toggle("low", !!(x.r[13] && NP[t.dataset.k] && NP[t.dataset.k] < x.r[13])); }
    });
    return c;
  }
  // Short, plain words for the team: one line "Problem", one line "What to do" (numbers taken from the robot's reason).
  function plain(x) {
    var r = x.r, t = String(r[9] || ""), n = function (re) { var m = t.match(re); return m ? +m[1] : null; };
    var ourL = n(/shipping ₹(\d+) is higher/), bbL = n(/Buy Box ₹(\d+)/) || +r[8] || null, ship = n(/charge ₹(\d+) shipping/);
    var soldAt = n(/sold at ~₹(\d+)/), needs = n(/needs ₹(\d+)/), safe = n(/safe price is ₹(\d+)/) || r[13] || null, sug = r[11];
    var b = function (v) { return "<b>" + inr(v) + "</b>"; }, o = { tone: "bad", dt: "", tag: "", problem: "", todo: "" };
    switch (r[7]) {
      case "lost":
        o.tag = "Buy Box lost";
        if (/Fulfilled by Amazon|Prime/.test(t)) { o.problem = "A Prime / FBA seller has the Buy Box" + (bbL ? " at " + b(bbL) : "") + "."; o.todo = "Try a price 3–5% lower" + (safe ? " (not below " + b(safe) + ")" : "") + "."; }
        else if (/Slower delivery/.test(t)) { o.problem = "Our delivery time is slower than the Buy Box seller."; o.todo = "Reduce handling time in Seller Central."; }
        else if (ourL && bbL) {
          o.problem = "Our price " + b(ourL) + (ship ? " <span class='ss-g'>(incl. " + inr(ship) + " delivery)</span>" : "") + " vs Buy Box " + b(bbL) + ".";
          if (sug) { o.todo = "Set price " + b(sug) + "."; o.dt = "go"; }
          else if (needs || /not profitable/.test(String(r[10] || ""))) { o.todo = "Can't match – loss below " + b(safe || needs) + ". <b>Leave it</b> or <b>Relist</b>."; o.dt = "warn"; }
          else o.todo = "Lower the price a little.";
        } else { o.problem = "Another seller has the Buy Box" + (bbL ? " at " + b(bbL) : "") + "."; o.todo = "Check offers, lower price if profitable."; }
        if (soldAt && r[6] && r[6] > soldAt * 1.05) o.problem += " <span class='ss-g'>Sold well at " + inr(soldAt) + ".</span>";
        break;
      case "held": o.tag = "Buy Box ours, no orders"; o.tone = "mid";
        if (soldAt) { o.problem = "Price went up: " + inr(soldAt) + " → " + b(r[6]) + "."; o.todo = "Bring price back to about " + b(soldAt) + "."; o.dt = "go"; }
        else { o.problem = "We have the Buy Box but nobody is buying."; o.todo = "Check the listing shows in Amazon search."; }
        break;
      case "notsell": o.tag = "Not selling"; o.problem = "Our listing is not active on Amazon."; o.todo = "<b>Relist</b> (tick it, then press Relist)."; o.dt = "go"; break;
      case "blocked": o.tag = "No live offer"; o.problem = "No seller is live on this product - our offer is hidden."; o.todo = "Relist it (the robot does this by itself; check Seller Central only if it stays hidden)."; o.dt = "warn"; break;
      case "ours": o.tag = "On our other account"; o.tone = "mid"; o.problem = "Our other account has the Buy Box – sales moved there."; o.todo = "No action needed."; o.dt = "ok"; break;
      default: o.tag = "Check"; o.tone = "mid"; o.problem = esc(t || "No data yet."); o.todo = "Open the listing and check.";
    }
    return o;
  }
  async function act(kind) {
    var L = picked(); if (!L.length) return;
    var bad = [], docs = [];
    L.forEach(function (x) { var r = x.r, p = +newP(x);
      if (!(p > 0)) { bad.push(r[1].slice(0, 30) + " (no price)"); return; }
      if (r[13] && p < r[13]) { bad.push(r[1].slice(0, 30) + " (below safe ₹" + r[13] + ")"); return; }
      if (kind === "price") { if (!r[12]) { bad.push(r[1].slice(0, 30) + " (no SKU yet - wait for next sync)"); return; }
        if (r[6] && Math.abs(p - r[6]) < 0.5) { bad.push(r[1].slice(0, 30) + " (same price)"); return; }
        docs.push(["spapiPriceUpdates", x.a + "_" + String(r[12]).replace(/\//g, "%2F"), { account: x.a, sku: r[12], asin: r[0], oldPrice: r[6] || null, newPrice: p, status: "pending", source: "dash-stopped" }, "requestedAt"]); }
      else docs.push(["spapiAddAsin", x.a + "_" + r[0], { account: x.a, asin: r[0], barcode: null, name: r[1] || null, qty: Math.max(1, Math.min(+r[5] || 10, 50)), cost: null, mrp: null, gst: null,
        wantPrice: p, status: "pending", requestedAt: Date.now(), error: null, price: null, profit: null, source: "dash-relist" }]);
    });
    if (!docs.length) return toast("Nothing sent: " + bad.join(", "), true);
    var msg = (kind === "price" ? "Push new price for " : "RELIST (new SKU, old one deleted) ") + docs.length + " product" + (docs.length > 1 ? "s" : "") + "?\n\n" +
      docs.slice(0, 12).map(function (d) { return "• " + (d[2].name || d[2].asin) .slice(0, 40) + " → ₹" + (d[2].newPrice || d[2].wantPrice); }).join("\n") + (docs.length > 12 ? "\n…" : "") +
      (bad.length ? "\n\nSkipped " + bad.length + ": " + bad.slice(0, 5).join(", ") : "");
    if (!window.confirm(msg)) return;
    var b = document.getElementById(kind === "price" ? "ssPush" : "ssRelist"); b.disabled = true; b.textContent = "Sending…";
    try { await commit(docs); toast("✓ " + docs.length + (kind === "price" ? " price change" : " relist") + (docs.length > 1 ? "s" : "") + " queued - the robot sends them at the next sync (Robot status on the Amazon page shows each one)");
      docs.forEach(function (d) { SEL[d[2].account + "|" + d[2].asin] = false; }); lastKey = ""; paint(); }
    catch (e) { toast("⚠ Not sent: " + (e.message || e), true); }
    finally { b.textContent = kind === "price" ? "Push prices" : "Relist"; bulkInfo(); }
  }
  function paint() {
    if (!host()) return;
    var spd = []; try { spd = SPD || []; } catch (e) {}
    var rows = [], seen = 0, accts = [];
    spd.forEach(function (d) { if (!d || !d.account) return; if (d.stop) { seen++; if (d.stop.length) accts.push(d.account); d.stop.forEach(function (r) { rows.push({ a: d.account, r: r }); }); } });
    var key = rows.length + "|" + spd.map(function (d) { return d && d.at; }).join(",") + "|" + F + "|" + RF + "|" + ALL;
    if (key === lastKey) return; lastKey = key;
    var body = document.getElementById("ssB");
    if (!seen) { body.innerHTML = '<div class="ss-e">This list arrives with the next Amazon sync of each account (about 15 min).</div>'; return; }
    accts.sort(function (x, y) { return ORDER.indexOf(x) - ORDER.indexOf(y); });
    var cnt = {}; rows.forEach(function (x) { cnt[x.a] = (cnt[x.a] || 0) + 1; });
    if (F !== "all" && !cnt[F]) F = "all";
    document.getElementById("ssAcc").innerHTML = '<option value="all">All accounts · ' + rows.length + "</option>" +
      accts.map(function (a) { return '<option value="' + a + '"' + (F === a ? " selected" : "") + ">" + esc(NAMES[a] || a) + " · " + cnt[a] + "</option>"; }).join("");
    var RN = { lost: "Buy Box lost", notsell: "Not selling", blocked: "No live offer", ours: "Other account has it", held: "Held · no sales", "": "Other" };
    var inAcct = rows.filter(function (x) { return F === "all" || x.a === F; }), rc = {};
    inAcct.forEach(function (x) { var k = x.r[7] || ""; rc[k] = (rc[k] || 0) + 1; });
    if (RF !== "all" && !rc[RF]) RF = "all";
    document.getElementById("ssRsn").innerHTML = '<option value="all">All problems · ' + inAcct.length + "</option>" +
      ["lost", "notsell", "held", "blocked", "ours", ""].filter(function (k) { return rc[k]; }).map(function (k) { return '<option value="' + k + '"' + (RF === k ? " selected" : "") + ">" + RN[k] + " · " + rc[k] + "</option>"; }).join("");
    var list = inAcct.filter(function (x) { return RF === "all" || (x.r[7] || "") === RF; }).sort(function (x, y) { return y.r[3] - x.r[3]; });
    var lostRev = list.reduce(function (s, x) { return s + (+x.r[3] || 0); }, 0);
    document.getElementById("ssN").textContent = rows.length ? rows.length : "";
    document.getElementById("ssSub").innerHTML = list.length ? "<b>" + inr(lostRev) + "</b> sales lost / month" : "";
    if (!list.length) { body.innerHTML = '<div class="ss-e">Nothing here — every product that sold well is still selling. 👍</div>'; return; }
    var show = ALL ? list : list.slice(0, 10); SHOWN = show;
    body.innerHTML = '<div class="ss-w"><table><thead><tr><th class="ss-ck"></th><th>Product</th><th class="r">Sold before (30 d)</th><th>Last sale</th><th class="r">Stock</th><th class="r">Our price</th><th class="r">New price</th><th>Problem</th><th>What to do</th></tr></thead><tbody>' +
      show.map(function (x) {
        var r = x.r, R = REASON[r[7] || ""] || REASON[""], why = R[0];
        var P = plain(x);   // plain-language problem + action (owner 9 Dec 2026 "so my employee can understand")
        var k = keyOf(x), np = newP(x), low = r[13] && np && np < r[13];
        var npCell = '<td class="r ss-np" data-l="New price"><input type="number" step="1" min="1" data-k="' + esc(k) + '" value="' + esc(np) + '"' + (low ? ' class="low"' : "") + '>' +
          '<div class="ss-s">' + (r.length < 13 ? "updating at next sync" : r[13] ? "safe min ₹" + r[13] : r[12] ? "cost not mapped" : "no in-stock SKU") + (r[14] != null ? " · profit now ₹" + r[14] : "") + "</div></td>";
        return "<tr" + (SEL[k] ? ' class="on"' : "") + '><td class="ss-ck"><input type="checkbox" data-k="' + esc(k) + '"' + (SEL[k] ? " checked" : "") + "></td><td><div class=\"ss-n\">" + esc(r[1]) + '</div><div class="ss-m"><span class="ss-ac">' + esc(NAMES[x.a] || x.a) + '</span><a href="https://www.amazon.in/dp/' + esc(r[0]) + '" target="_blank" rel="noopener">' + esc(r[0]) + '</a> · <a href="/pages/amazon?tab=pricing&q=' + encodeURIComponent(r[0]) + "#" + encodeURIComponent(x.a) + '" target="_blank" rel="noopener">Open</a></div></td>' +
          '<td class="r ss-sold" data-l="Sold before"><b>' + r[2] + " units</b><div class=\"ss-s\">" + inr(r[3]) + "</div></td>" +
          '<td class="ss-last" data-l="Last sale">' + daysAgo(r[4]) + "</td>" +
          '<td class="r ss-stk" data-l="Stock">' + r[5] + "</td>" +
          '<td class="r ss-our" data-l="Our price">' + (r[6] ? inr(r[6]) : "—") + "</td>" + npCell +
          '<td class="ss-why"><span class="ss-p ' + P.tone + '">' + esc(P.tag) + '</span><div class="ss-pb">' + P.problem + "</div></td>" +
          '<td class="ss-do"><div class="ss-todo ' + P.dt + '">' + P.todo + "</div></td></tr>";
      }).join("") + "</tbody></table></div>" +
      (!ALL && list.length > 10 ? '<button class="ss-more">Show all ' + list.length + "</button>" : "");
    var all = document.getElementById("ssAll"); if (all) all.checked = show.length > 0 && show.every(function (x) { return SEL[keyOf(x)]; });
    bulkInfo();
  }
  setInterval(paint, 2000); paint();
})();
