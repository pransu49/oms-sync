/* ===== Delayed shipments (owner 6 Dec 2026): "analyse shipments which are getting late or not delivered even after 15, 21, 30 days -
   it will help us to raise with courier to close them".
   Button "Delayed shipments · N" in Shipment Tracking (date-wise panel header) -> pop-up:
   age chips (7 / 15 / 21 / 30 / 45 days or typed), type chips (not picked up / in transit / out for delivery-NDR / RTO / lost),
   courier x age table (click a number = that list), list with age + "no update for N days", and per courier:
   Download for courier (CSV), Copy AWBs, Copy escalation message.
   Data = aikm_admin/proshipIndex via proship-tab.js's listener (window.__psIdx) -> 0 extra Firebase reads.
   proship.js keeps OPEN shipments 60 days (delivered ones 15). Product / ship-by come from OMS lines (OMS keeps ~15 days). ===== */
(function () {
  if (window.__aikmShipAging) return; window.__aikmShipAging = true;
  var DAY = 864e5;
  var S = { stuck: false, min: 15, type: "all", courier: "", acct: "", band: "", q: "", shown: 200, sel: {} };
  try { var sv = parseInt(localStorage.getItem("aikm_aging_min"), 10); if (sv >= 1) S.min = sv; } catch (e) {}
  var BANDS = [["7-14", 7, 14], ["15-20", 15, 20], ["21-29", 21, 29], ["30+", 30, 9999]];
  var TYPES = [["all", "All not delivered"], ["pickup", "Not picked up"], ["transit", "In transit"], ["ndr", "Out for delivery / NDR"], ["rto", "RTO not back"], ["lost", "Lost / damaged"]];

  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function nid(v) { return String(v || "").replace(/^`+/, "").replace(/^#/, "").replace(/\s+/g, "").trim(); }
  function fmtD(ms) { return ms ? new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—"; }
  /* LAST SCAN (owner 26 Dec 2026, "highlight the last scan details"): main aikm_admin/lastScan {s: JSON {AWB: [time ms, location, remark]}}
     written by proship.js sync (ProShip order_history / Lorrigo trackingEvents, newest event). Read once when Shipment Tracking is open,
     again at most every 10 min (1 read, ~100-300 KB). "No update" counts from the last scan when we have one. */
  var SCAN = {}, scanAt = 0, scanBusy = false;
  function loadScan() {
    var d = typeof fbDb !== "undefined" && fbDb ? fbDb : null; if (!d || scanBusy || Date.now() - scanAt < 600000) return;
    if (!document.querySelector("#ndDaysPanel")) return;
    scanBusy = true;
    d.collection("aikm_admin").doc("lastScan").get().then(function (x) {
      try { SCAN = x.exists ? JSON.parse(x.get("s") || "{}") : {}; } catch (e) { SCAN = {}; }
      scanAt = Date.now(); scanBusy = false; cache = null; addBtn(); if (document.getElementById("agModal")) draw(); if (document.getElementById("kdModal")) kdDraw();
    }, function (e) { scanBusy = false; scanAt = Date.now() - 480000; console.log("lastScan:", e && e.message); });
  }
  function fmtT(ms) { return new Date(ms).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }); }
  function sinceTxt(ms) { var h = Math.floor((Date.now() - ms) / 36e5); return h < 1 ? "just now" : h < 24 ? h + " h ago" : Math.floor(h / 24) + " d ago"; }
  function scanOf(awb) { var x = SCAN[String(awb || "")]; return x && x[0] ? x : null; }
  /* a "Pickup pending" / "Pickup rescheduled" scan is NOT movement (first check 26 Dec 2026: 240 parcels had only such scans) -
     for those the days count from the last real status change (else booking), not from the scan */
  var NOISE = /pick\s*up\s*(pending|rescheduled|scheduled|reschedul)|pickuprescheduled|^pending|order\s*placed|awb\s*registered|manifest/i;
  function moveT(v, x) { return x && !NOISE.test(x[2] || "") ? Math.max(x[0], v.u || 0) : (v.u || v.t); }
  function scanCell(r) {
    var x = r.ls, d = r.still, cls = d >= 7 ? "red" : d >= 3 ? "amber" : "ok";
    var nz = x && NOISE.test(x[2] || "");
    if (!x) return '<td class="ag-ls"><div class="ag-lsb ' + cls + '"><b>' + (scanAt ? "No scan from courier" : "Loading…") + '</b><span class="ag-lsd">' + d + " d without update</span></div></td>";
    return '<td class="ag-ls"><div class="ag-lsb ' + cls + '"><div class="ag-lst"><b>' + esc(fmtT(x[0])) + '</b><span class="ag-lsd">' + esc(sinceTxt(x[0])) + "</span></div>" +
      (x[2] ? '<div class="ag-lsr">' + esc(x[2]) + (nz ? ' <span class="ag-lsn">not moved · ' + d + " d</span>" : "") + "</div>" : "") + (x[1] ? '<div class="ag-lsl">📍 ' + esc(x[1]) + "</div>" : "") + "</div></td>";
  }
  function account(ch) { return String(ch || "").replace(/\s*-\s*(Amazon|Meesho|Flipkart|Snapdeal|Shopify).*$/i, "").trim(); }
  function pretty(st) { st = String(st || "Booked").replace(/_/g, " ").toLowerCase().replace(/\b\w/g, function (c) { return c.toUpperCase(); }); return st === "Order Placed" ? "Pickup pending" : st; }
  /* open = not delivered, not cancelled, not back with us */
  function typeOf(v) {
    if (v.s === "cancelled" || v.s === "delivered" || v.s === "rto_delivered") return "";
    var st = String(v.st || "ORDER_PLACED").toUpperCase().replace(/[\s-]+/g, "_");
    if (/CANCEL/.test(st)) return "";
    if (v.s === "lost" || /LOST|DAMAGE|DESTROY/.test(st)) return "lost";
    if (/^RTO/.test(st) || v.s === "rto") return /RTO_DELIVERED/.test(st) ? "" : "rto";
    if (/DELIVERED/.test(st) && !/UNDELIVERED|OUT_FOR/.test(st)) return "";
    if (/PICKUP_FAIL|NOT_PICKED|PICKUP_EXCEPTION|ORDER_PLACED|PICKUP_PENDING|OUT_FOR_PICKUP|AWB_REGISTERED|MANIFEST|BOOKED|PICKUP_SCHEDULED|READY_TO_SHIP|^PENDING/.test(st)) return "pickup";
    if (/OUT_FOR_DELIVERY|UNDELIVERED|NDR|FAILED|EXCEPTION|ATTEMPT/.test(st)) return "ndr";
    return "transit";
  }
  function bandOf(age) { for (var i = 0; i < BANDS.length; i++) if (age >= BANDS[i][1] && age <= BANDS[i][2]) return BANDS[i][0]; return ""; }

  var cache = null, cacheKey = null;
  function allRows() {
    var idx = window.__psIdx; if (!idx) return [];
    var key = idx; if (cache && cacheKey === key) return cache;
    var lines = {}; (window.omsOrdersRaw || []).forEach(function (o) { var k = nid(o.channelOrderId); if (k) (lines[k] = lines[k] || []).push(o); });
    var now = Date.now(), out = [];
    Object.keys(idx).forEach(function (k) {
      var v = idx[k]; if (!v || !v.a || !v.t) return;
      var ty = typeOf(v); if (!ty) return;
      var L = lines[nid(k)] || [], o = L[0] || {};
      var prod = L.filter(function (x) { return !/cancel/i.test(x.status || ""); }).map(function (x) { return (x.productName || x.sku || "") + ((parseInt(x.qty, 10) || 1) > 1 ? " ×" + x.qty : ""); }).join(" + ");
      out.push({ id: k, a: String(v.a), c: v.c || "ProShip", ty: ty, st: pretty(v.st), t: v.t, age: Math.floor((now - v.t) / DAY),
        idle: v.u ? Math.floor((now - v.u) / DAY) : null, ls: scanOf(v.a), still: Math.floor((now - moveT(v, scanOf(v.a))) / DAY), lg: v.g === "L", acct: v.ac || account(o.channel) || "", prod: prod, city: o.buyerCity || "", pin: o.buyerPincode || "" });
    });
    out.sort(function (a, b) { return b.age - a.age; });
    cache = out; cacheKey = key; return out;
  }
  /* owner 26 Dec 2026 "shipments with no tracking update in 3 days": S.stuck = status unchanged 3+ days (since last change `u`, else since booking) */
  /* owner 26 Dec 2026: "don't consider Not picked up shipments" here - they have their own list (Delayed shipments / Pickup pending) */
  function stuckRow(r) { return r.still >= 3 && r.ty !== "pickup"; }
  function base() { return allRows().filter(function (r) { return S.stuck ? stuckRow(r) : r.age >= 7; }); }
  function filtered() {
    var q = S.q.toLowerCase().trim();
    return base().filter(function (r) {
      if (S.stuck) { if (!stuckRow(r)) return false; } else if (S.band) { if (bandOf(r.age) !== S.band) return false; } else if (r.age < S.min) return false;
      if (S.type !== "all" && r.ty !== S.type) return false;
      if (S.courier && r.c !== S.courier) return false;
      if (S.acct && r.acct !== S.acct) return false;
      if (q && [r.a, r.id, r.prod, r.st, r.c, r.acct, r.city, r.pin, r.ls ? r.ls[1] + " " + r.ls[2] : ""].join(" ").toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }

  /* ---------- button in Shipment Tracking ---------- */
  function addBtn() {
    var head = document.querySelector("#ndDaysPanel .nd-days-head"); if (!head) return;
    var b = document.getElementById("agOpen");
    if (!b) {
      b = document.createElement("button"); b.type = "button"; b.id = "agOpen"; b.className = "ag-open";
      b.title = "Shipments not delivered after 7 / 15 / 21 / 30 days - courier-wise, to raise with the courier";
      b.addEventListener("click", open);
      var pl = head.querySelector(".pl-all"); if (pl) pl.parentNode.insertBefore(b, pl); else head.appendChild(b);
    }
    var s3 = document.getElementById("agStuck");
    if (!s3) { s3 = document.createElement("button"); s3.type = "button"; s3.id = "agStuck"; s3.className = "ag-open ag-stuck";
      s3.title = "Picked up but not delivered, and no tracking movement for 3 days or more - call the courier (not-picked-up parcels are left out)";
      s3.addEventListener("click", function () { open(true); }); b.parentNode.insertBefore(s3, b); }
    var ns = allRows().filter(stuckRow).length;
    var hs = '<i class="ti ti-clock-pause"></i> No tracking update' + (window.__psIdx ? ' <span class="ag-n">' + ns + ' · 3d+</span>' : "");
    if (s3.innerHTML !== hs) s3.innerHTML = hs;
    var n = allRows().filter(function (r) { return r.age >= 15; }).length;
    var h = '<i class="ti ti-hourglass-high"></i> Delayed shipments' + (window.__psIdx ? ' <span class="ag-n">' + n + ' · 15d+</span>' : "");
    if (b.innerHTML !== h) b.innerHTML = h;
  }
  setInterval(function () { addBtn(); loadScan(); }, 2000);
  document.addEventListener("aikm-proship-idx", function () { cache = null; addBtn(); if (document.getElementById("agModal")) draw(); });

  /* ---------- pop-up ---------- */
  document.addEventListener("keydown", function (e) { var m = document.getElementById("agModal"); if (e.key === "Escape" && m) m.remove(); });
  function open(stuck) {
    S.stuck = stuck === true;
    if (S.stuck && S.type === "pickup") S.type = "all";
    if (!window.__psIdx) { alert("Shipments are still loading - try again in a few seconds."); return; }
    var m = document.getElementById("agModal");
    if (!m) {
      m = document.createElement("div"); m.id = "agModal"; m.className = "ag-wrap";
      m.innerHTML = '<div class="ag-box"><div class="ag-hd"><div><div class="ag-k">SHIPMENT TRACKING · PROSHIP</div><div class="ag-t">Delayed shipments — not delivered yet</div>' +
        '<div class="ag-sub">Counted from the day the AWB was booked. Delivered, cancelled and RTO-received parcels are not shown.</div></div>' +
        '<button type="button" class="ag-x" title="Close">×</button></div><div class="ag-body"></div></div>';
      document.body.appendChild(m);
      m.addEventListener("click", function (e) { if (e.target === m || e.target.classList.contains("ag-x")) m.remove(); });
    }
    var t1 = m.querySelector(".ag-t"), s1 = m.querySelector(".ag-sub");
    if (t1) t1.textContent = S.stuck ? "No tracking update for 3+ days" : "Delayed shipments \u2014 not delivered yet";
    if (s1) s1.textContent = S.stuck ? "Picked up by the courier but no tracking movement for 3 days or more (ProShip + Lorrigo). Not-picked-up parcels are left out. Copy the AWBs and raise them with the courier." : "Counted from the day the AWB was booked. Delivered, cancelled and RTO-received parcels are not shown.";
    S.shown = 200; S.sel = {}; draw();
  }

  function chip(on, attr, val, label) { return '<button type="button" class="ag-chip' + (on ? " on" : "") + '" data-' + attr + '="' + esc(val) + '">' + label + "</button>"; }
  function draw() {
    var m = document.getElementById("agModal"); if (!m) return;
    var body = m.querySelector(".ag-body"), B = base(), list = filtered();
    var couriers = {}, accts = {}; B.forEach(function (r) { couriers[r.c] = 1; if (r.acct) accts[r.acct] = 1; });
    var tCount = {}; B.forEach(function (r) { var inn = S.stuck || r.age >= S.min || S.band; if (inn) tCount[r.ty] = (tCount[r.ty] || 0) + 1; tCount.all = (tCount.all || 0) + (inn ? 1 : 0); });

    /* courier x age matrix (type + account filters apply, age/courier filters don't) */
    var mx = {}, tot = {};
    B.forEach(function (r) {
      if (S.type !== "all" && r.ty !== S.type) return; if (S.acct && r.acct !== S.acct) return;
      var b = bandOf(r.age); if (!b) return;
      var row = mx[r.c] = mx[r.c] || { n: 0 }; row[b] = (row[b] || 0) + 1; row.n++; tot[b] = (tot[b] || 0) + 1; tot.n = (tot.n || 0) + 1;
    });
    var cs = Object.keys(mx).sort(function (a, b) { return mx[b].n - mx[a].n; });
    var cell = function (c, b, n) { var on = S.courier === c && S.band === b; return '<td class="num">' + (n ? '<button type="button" class="ag-cell' + (on ? " on" : "") + (b === "30+" ? " red" : b === "21-29" ? " amber" : "") + '" data-cc="' + esc(c) + '" data-cb="' + b + '">' + n + "</button>" : '<span class="ag-z">·</span>') + "</td>"; };
    var matrix = '<table class="ag-mx"><thead><tr><th>Courier</th>' + BANDS.map(function (b) { return "<th>" + b[0] + " days</th>"; }).join("") + "<th>Total 7d+</th></tr></thead><tbody>" +
      (cs.length ? cs.map(function (c) { return "<tr><td><b>" + esc(c) + "</b></td>" + BANDS.map(function (b) { return cell(c, b[0], mx[c][b[0]] || 0); }).join("") + cell(c, "", mx[c].n) + "</tr>"; }).join("") : '<tr><td colspan="6" class="ag-empty">Nothing older than 7 days — all clear.</td></tr>') +
      (cs.length > 1 ? '<tr class="ag-tot"><td>All couriers</td>' + BANDS.map(function (b) { return '<td class="num">' + (tot[b[0]] || "·") + "</td>"; }).join("") + '<td class="num">' + (tot.n || 0) + "</td></tr>" : "") + "</tbody></table>";

    var ageChips = chip(S.stuck, "stuck", 1, "No tracking update 3+ days") + [7, 15, 21, 30, 45].map(function (d) { return chip(!S.stuck && !S.band && S.min === d, "min", d, d + "+ days old"); }).join("") +
      '<label class="ag-num">or <input type="number" min="1" max="60" id="agMin" value="' + (S.band ? "" : S.min) + '"> days</label>';
    var typeChips = TYPES.filter(function (t) { return !(S.stuck && t[0] === "pickup"); }).map(function (t) { return chip(S.type === t[0], "type", t[0], t[1] + ' <span>' + (tCount[t[0]] || 0) + "</span>"); }).join("");
    var sel = function (id, cur, all, lab) { return '<select id="' + id + '"><option value="">' + lab + "</option>" + Object.keys(all).sort().map(function (x) { return '<option' + (x === cur ? " selected" : "") + ">" + esc(x) + "</option>"; }).join("") + "</select>"; };

    var shown = list.slice(0, S.shown), nSel = Object.keys(S.sel).length;
    var rows = shown.map(function (r) {
      var cls = r.age >= 30 ? "red" : r.age >= 21 ? "amber" : "";
      return '<tr><td><input type="checkbox" data-sel="' + esc(r.a) + '"' + (S.sel[r.a] ? " checked" : "") + "></td>" +
        '<td class="mono">' + esc(r.a) + '<button type="button" class="ag-cp" data-cp="' + esc(r.a) + '" title="Copy AWB">⧉</button></td>' +
        '<td class="mono">' + esc(r.id) + '<div class="ag-s">' + esc(r.acct) + "</div></td>" +
        '<td class="ag-p">' + (r.prod ? esc(r.prod) : '<span class="ag-s">—</span>') + (r.city ? '<div class="ag-s">' + esc(r.city) + (r.pin ? ", " + esc(r.pin) : "") + "</div>" : "") + "</td>" +
        "<td>" + esc(r.c) + '</td><td><span class="ag-st t-' + r.ty + '">' + esc(r.st) + "</span></td>" +
        "<td>" + fmtD(r.t) + '</td><td class="num"><span class="ag-age ' + cls + '">' + r.age + " d</span></td>" +
        scanCell(r) + "</tr>";
    }).join("");

    body.innerHTML =
      '<div class="ag-row">' + ageChips + '<span class="ag-sp"></span>' + sel("agCourier", S.courier, couriers, "All couriers") + sel("agAcct", S.acct, accts, "All accounts") +
        '<input type="search" id="agQ" placeholder="Search AWB, order, product, city, scan place…" value="' + esc(S.q) + '"></div>' +
      '<div class="ag-row">' + typeChips + "</div>" +
      '<div class="ag-sec">Courier-wise · click a number to open that list</div>' + matrix +
      '<div class="ag-bar"><div><b>' + list.length + "</b> shipment" + (list.length === 1 ? "" : "s") + (S.band ? " · " + S.band + " days" : " · " + S.min + "+ days") + (S.courier ? " · " + esc(S.courier) : "") +
        (S.band || S.courier ? ' <button type="button" class="ag-link" id="agClr">clear</button>' : "") + (nSel ? " · <b>" + nSel + "</b> ticked" : "") + "</div>" +
        '<div class="ag-acts"><button type="button" class="ag-btn" id="agCopy">⧉ Copy AWBs</button><button type="button" class="ag-btn" id="agMsg">✉ Copy message for courier</button>' +
        '<button type="button" class="ag-btn gold" id="agCsv">⤓ Download for courier</button></div></div>' +
      '<div class="ag-tw"><table class="ag-tb"><thead><tr><th><input type="checkbox" id="agAll"></th><th>AWB</th><th>Order · account</th><th>Product · city</th><th>Courier</th><th>Status now</th><th>Booked</th><th>Age</th><th title="Newest courier scan: time, what happened, where">Last scan</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="9" class="ag-empty">No shipments match.</td></tr>') + "</tbody></table>" +
      (list.length > S.shown ? '<div class="ag-more"><button type="button" class="ag-btn" id="agMore">Show 200 more (' + (list.length - S.shown) + " left)</button></div>" : "") + "</div>" +
      '<div class="ag-foot">Open parcels are kept 60 days. "Last scan" = the courier\'s newest tracking scan (time, remark, location), refreshed every 30 min; amber = 3+ days old, red = 7+ days. "No update" days count from it (a "Pickup pending / rescheduled" scan does not count as movement). Product and city show only for orders still in OMS (~15 days).</div>';

    body.querySelectorAll("[data-stuck]").forEach(function (b) { b.onclick = function () { S.stuck = true; S.band = ""; S.courier = ""; S.shown = 200; draw(); }; });
    body.querySelectorAll("[data-min]").forEach(function (b) { b.onclick = function () { S.stuck = false; S.min = +b.dataset.min; S.band = ""; S.shown = 200; save(); draw(); }; });
    body.querySelectorAll("[data-type]").forEach(function (b) { b.onclick = function () { S.type = b.dataset.type; S.shown = 200; draw(); }; });
    body.querySelectorAll("[data-cc]").forEach(function (b) { b.onclick = function () { var c = b.dataset.cc, bd = b.dataset.cb; S.stuck = false; if (S.courier === c && S.band === bd) { S.courier = ""; S.band = ""; } else { S.courier = c; S.band = bd; if (!bd) S.min = 7; } S.shown = 200; draw(); }; });
    var mi = body.querySelector("#agMin"); mi.onchange = function () { var v = parseInt(mi.value, 10); if (v >= 1) { S.stuck = false; S.min = Math.min(v, 60); S.band = ""; save(); draw(); } };
    body.querySelector("#agCourier").onchange = function () { S.courier = this.value; S.shown = 200; draw(); };
    body.querySelector("#agAcct").onchange = function () { S.acct = this.value; S.shown = 200; draw(); };
    var q = body.querySelector("#agQ"), qt; q.oninput = function () { clearTimeout(qt); qt = setTimeout(function () { S.q = q.value; S.shown = 200; draw(); var n = document.getElementById("agQ"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); };
    var clr = body.querySelector("#agClr"); if (clr) clr.onclick = function () { S.band = ""; S.courier = ""; draw(); };
    var more = body.querySelector("#agMore"); if (more) more.onclick = function () { var y = body.querySelector(".ag-tw").scrollTop; S.shown += 200; draw(); body.querySelector(".ag-tw").scrollTop = y; };
    body.querySelectorAll("[data-sel]").forEach(function (c) { c.onchange = function () { if (c.checked) S.sel[c.dataset.sel] = 1; else delete S.sel[c.dataset.sel]; var y = body.querySelector(".ag-tw").scrollTop; draw(); body.querySelector(".ag-tw").scrollTop = y; }; });
    var all = body.querySelector("#agAll"); all.checked = shown.length > 0 && shown.every(function (r) { return S.sel[r.a]; });
    all.onchange = function () { shown.forEach(function (r) { if (all.checked) S.sel[r.a] = 1; else delete S.sel[r.a]; }); draw(); };
    body.querySelectorAll("[data-cp]").forEach(function (b) { b.onclick = function () { copy(b.dataset.cp, "AWB copied"); }; });
    body.querySelector("#agCopy").onclick = function () { var L = pick(); copy(L.map(function (r) { return r.a; }).join("\n"), L.length + " AWBs copied"); };
    body.querySelector("#agMsg").onclick = function () { copy(message(pick()), "Message copied - paste it in the courier's email / WhatsApp"); };
    body.querySelector("#agCsv").onclick = function () { csv(pick()); };
  }
  function save() { try { localStorage.setItem("aikm_aging_min", String(S.min)); } catch (e) {} }
  /* ticked rows if any, else the whole filtered list */
  function pick() { var L = filtered(), n = Object.keys(S.sel).length; return n ? L.filter(function (r) { return S.sel[r.a]; }) : L; }

  function copy(t, ok) {
    if (!t) { toast("Nothing to copy"); return; }
    var done = function () { toast(ok); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, fb); else fb();
    function fb() { var ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); done(); } catch (e) { alert(t); } ta.remove(); }
  }
  function toast(t) { var x = document.createElement("div"); x.className = "ag-toast"; x.textContent = t; document.body.appendChild(x); setTimeout(function () { x.remove(); }, 2600); }

  function groupByCourier(L) { var g = {}; L.forEach(function (r) { (g[r.c] = g[r.c] || []).push(r); }); return g; }
  function message(L) {
    if (!L.length) return "";
    var g = groupByCourier(L), out = [];
    Object.keys(g).forEach(function (c) {
      var R = g[c].slice().sort(function (a, b) { return b.age - a.age; }), oldest = R[0], newest = R[R.length - 1];
      var one = R.length === 1, when = one ? " booked on " + fmtD(oldest.t) + " (now " + oldest.age + " days old) is" :
        " booked between " + fmtD(oldest.t) + " and " + fmtD(newest.t) + " (now " + newest.age + "–" + oldest.age + " days old) are";
      out.push("Dear " + c + " team,\n\nThe following " + (one ? "shipment" : R.length + " shipments") + when + " still NOT delivered. Please share the current status / proof of delivery for each AWB," +
        " and for any parcel that cannot be traced, mark it LOST and process our claim.\n\n" +
        R.map(function (r, i) { return (i + 1) + ". AWB " + r.a + " · Order " + r.id + " · booked " + fmtD(r.t) + " (" + r.age + " d) · " + r.st +
          (r.ls ? " · last scan " + fmtT(r.ls[0]) + (r.ls[2] ? " - " + r.ls[2] : "") + (r.ls[1] ? " at " + r.ls[1] : "") : " · no scan yet"); }).join("\n") +
        "\n\nPlease reply with an update within 48 hours.\n\nRegards,\nAIKM Pharma Pvt Ltd");
    });
    return out.join("\n\n--------------------\n\n");
  }
  function csv(L, label) {
    if (!L.length) { toast("Nothing to download"); return; }
    var cols = ["AWB", "Order ID", "Courier", "Account", "Booked on", "Age (days)", "Status now", "No update (days)", "Last scan time", "Last scan remark", "Last scan location", "Problem", "Product", "City", "Pincode"];
    var TN = { pickup: "Not picked up", transit: "Stuck in transit", ndr: "Out for delivery / NDR", rto: "RTO not received", lost: "Lost / damaged - claim" };
    var q = function (v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var lines = [cols.join(",")].concat(L.map(function (r) {
      return [r.a, r.id, r.c, r.acct, new Date(r.t).toLocaleDateString("en-GB"), r.age, r.st, r.still, r.ls ? fmtT(r.ls[0]) : "", r.ls ? r.ls[2] : "", r.ls ? r.ls[1] : "", TN[r.ty] || "", r.prod, r.city, r.pin].map(q).join(",");
    }));
    var cs = Object.keys(groupByCourier(L)), name = (label || "Delayed shipments") + " " + (cs.length === 1 ? cs[0] + " " : "") + L.length + " AWBs " + new Date().toISOString().slice(0, 10) + ".csv";
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv" })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }


  /* ---------- KPI card drill-down (owner 6 Dec 2026, "option to check data under each KPI card") ----------
     Every Shipment Tracking card gets a small "view list" icon (top-right). Click = pop-up with that card's shipments:
     breakdown chips by courier / account / booked day (click = filter), search, list, Copy AWBs, Download, "Filter the table below".
     Data = window.__ndRows() (the console's own card flags) -> the list always matches the card number. 0 Firebase. */
  var EYE = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  function kpiEyes() {
    var k = document.getElementById("ndKpis"); if (!k) return;
    k.querySelectorAll(".nd-kpi").forEach(function (b) {
      if (b.querySelector(".kd-eye")) return;
      var e = document.createElement("span"); e.className = "kd-eye"; e.setAttribute("role", "button"); e.title = "View the list of these shipments"; e.innerHTML = EYE;
      e.addEventListener("click", function (ev) { ev.stopPropagation(); ev.preventDefault(); openKpi(b); });
      b.appendChild(e);
    });
  }
  setInterval(kpiEyes, 1200);
  var K = null;
  function kpiKey(b) { return b.classList.contains("nd-kpi-cxl") ? "cancelled" : (b.dataset.f || "all"); }
  function kpiLabel(b) { var l = b.querySelector(".nd-kpi-l"); return l ? l.textContent.trim() : "Shipments"; }
  function kpiRows(f) {
    var rs = typeof window.__ndRows === "function" ? (window.__ndRows() || []) : [], idx = window.__psIdx || {}, now = Date.now();
    var lines = {}; (window.omsOrdersRaw || []).forEach(function (o) { var k = nid(o.channelOrderId); if (k) (lines[k] = lines[k] || []).push(o); });
    return rs.filter(function (x) { return f === "all" ? true : f === "cancelled" ? (x.r && x.r.b === "cancelled") : !!(x.flags && x.flags[f]); }).map(function (x) {
      var r = x.r || {}, L = lines[nid(r.o)] || [], o = L[0] || {}, v = idx[r.o] || {};
      var t = x.cr && x.cr.getTime ? x.cr.getTime() : (r.cr ? Date.parse(r.cr) : 0);
      return { a: String(r.a || ""), id: String(r.o || ""), c: r.c || "—", st: r.st || r.b || "", t: t, age: t ? Math.floor((now - t) / DAY) : "",
        idle: v.u ? Math.floor((now - v.u) / DAY) : null, ls: scanOf(r.a), still: Math.floor((now - (moveT({ u: v.u, t: v.t || t || now }, scanOf(r.a)))) / DAY), acct: r.pt || account(o.channel) || "", city: o.buyerCity || "", pin: o.buyerPincode || "",
        prod: L.filter(function (y) { return !/cancel/i.test(y.status || ""); }).map(function (y) { return (y.productName || y.sku || "") + ((parseInt(y.qty, 10) || 1) > 1 ? " ×" + y.qty : ""); }).join(" + "),
        day: t ? new Date(t).toLocaleDateString("en-CA") : "" };
    }).sort(function (p, q) { return (q.age || 0) - (p.age || 0); });
  }
  function openKpi(b) {
    K = { f: kpiKey(b), label: kpiLabel(b), card: b, c: "", acct: "", day: "", q: "", shown: 200 };
    var m = document.getElementById("kdModal");
    if (!m) {
      m = document.createElement("div"); m.id = "kdModal"; m.className = "ag-wrap";
      m.innerHTML = '<div class="ag-box"><div class="ag-hd"><div><div class="ag-k">SHIPMENT TRACKING · CARD DETAILS</div><div class="ag-t" id="kdTitle"></div><div class="ag-sub" id="kdSub"></div></div>' +
        '<button type="button" class="ag-x" title="Close">×</button></div><div class="ag-body" id="kdBody"></div></div>';
      document.body.appendChild(m);
      m.addEventListener("click", function (e) { if (e.target === m || e.target.classList.contains("ag-x")) m.remove(); });
    }
    kdDraw();
  }
  document.addEventListener("keydown", function (e) { var m = document.getElementById("kdModal"); if (e.key === "Escape" && m) m.remove(); });
  function kdDraw() {
    var m = document.getElementById("kdModal"); if (!m || !K) return;
    var all = kpiRows(K.f), q = K.q.toLowerCase().trim();
    var list = all.filter(function (r) {
      if (K.c && r.c !== K.c) return false; if (K.acct && r.acct !== K.acct) return false; if (K.day && r.day !== K.day) return false;
      if (q && [r.a, r.id, r.prod, r.st, r.c, r.acct, r.city, r.pin].join(" ").toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var by = function (key, base) { var o = {}; base.forEach(function (r) { var k = r[key] || "—"; o[k] = (o[k] || 0) + 1; }); return o; };
    /* each breakdown counts within the OTHER filters, so the numbers add up to what you'd get */
    var bc = by("c", all.filter(function (r) { return (!K.acct || r.acct === K.acct) && (!K.day || r.day === K.day); }));
    var ba = by("acct", all.filter(function (r) { return (!K.c || r.c === K.c) && (!K.day || r.day === K.day); }));
    var bd = by("day", all.filter(function (r) { return (!K.c || r.c === K.c) && (!K.acct || r.acct === K.acct); }));
    var chips = function (obj, cur, attr, sortByKey) {
      var ks = Object.keys(obj).sort(sortByKey ? function (x, y) { return y < x ? -1 : 1; } : function (x, y) { return obj[y] - obj[x]; });
      return ks.slice(0, sortByKey ? 14 : 12).map(function (k) { var lab = sortByKey && k !== "—" ? new Date(k + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : k;
        return '<button type="button" class="ag-chip' + (cur === k ? " on" : "") + '" data-' + attr + '="' + esc(k) + '">' + esc(lab) + " <span>" + obj[k] + "</span></button>"; }).join("");
    };
    document.getElementById("kdTitle").textContent = K.label + " · " + all.length.toLocaleString("en-IN");
    document.getElementById("kdSub").textContent = (K.card.title || "Same shipments as the card number") + (list.length !== all.length ? " · " + list.length + " after filters" : "");
    var shown = list.slice(0, K.shown);
    var body = document.getElementById("kdBody");
    body.innerHTML =
      '<div class="kd-grid"><div><div class="ag-sec">By courier</div><div class="ag-row">' + chips(bc, K.c, "kc") + '</div></div>' +
      '<div><div class="ag-sec">By account</div><div class="ag-row">' + chips(ba, K.acct, "ka") + '</div></div></div>' +
      '<div><div class="ag-sec">By booked day</div><div class="ag-row">' + chips(bd, K.day, "kd", true) + "</div></div>" +
      '<div class="ag-bar"><div><input type="search" id="kdQ" class="kd-q" placeholder="Search AWB, order, product, city…" value="' + esc(K.q) + '"> <b>' + list.length + "</b> shown" +
        (K.c || K.acct || K.day ? ' <button type="button" class="ag-link" id="kdClr">clear filters</button>' : "") + "</div>" +
        '<div class="ag-acts"><button type="button" class="ag-btn" id="kdTbl">Filter the table below</button><button type="button" class="ag-btn" id="kdCopy">⧉ Copy AWBs</button>' +
        '<button type="button" class="ag-btn gold" id="kdCsv">⤓ Download</button></div></div>' +
      '<div class="ag-tw"><table class="ag-tb"><thead><tr><th>AWB</th><th>Order · account</th><th>Product · city</th><th>Courier</th><th>Status now</th><th>Booked</th><th>Age</th><th title="Newest courier scan: time, what happened, where">Last scan</th></tr></thead><tbody>' +
      (shown.map(function (r) {
        var cls = r.age >= 21 ? "red" : r.age >= 10 ? "amber" : "";
        return '<tr><td class="mono">' + esc(r.a || "—") + (r.a ? '<button type="button" class="ag-cp" data-cp="' + esc(r.a) + '" title="Copy AWB">⧉</button>' : "") + "</td>" +
          '<td class="mono">' + esc(r.id) + '<div class="ag-s">' + esc(r.acct) + "</div></td>" +
          '<td class="ag-p">' + (r.prod ? esc(r.prod) : '<span class="ag-s">—</span>') + (r.city ? '<div class="ag-s">' + esc(r.city) + (r.pin ? ", " + esc(r.pin) : "") + "</div>" : "") + "</td>" +
          "<td>" + esc(r.c) + '</td><td><span class="ag-st">' + esc(pretty(r.st)) + "</span></td><td>" + fmtD(r.t) + '</td><td class="num"><span class="ag-age ' + cls + '">' + (r.age === "" ? "—" : r.age + " d") + "</span></td>" +
          scanCell(r) + "</tr>";
      }).join("") || '<tr><td colspan="8" class="ag-empty">No shipments here.</td></tr>') + "</tbody></table>" +
      (list.length > K.shown ? '<div class="ag-more"><button type="button" class="ag-btn" id="kdMore">Show 200 more (' + (list.length - K.shown) + " left)</button></div>" : "") + "</div>";
    var tog = function (attr, key) { body.querySelectorAll("[data-" + attr + "]").forEach(function (b) { b.onclick = function () { var v = b.getAttribute("data-" + attr); K[key] = K[key] === v ? "" : v; K.shown = 200; kdDraw(); }; }); };
    tog("kc", "c"); tog("ka", "acct"); tog("kd", "day");
    var clr = body.querySelector("#kdClr"); if (clr) clr.onclick = function () { K.c = K.acct = K.day = ""; kdDraw(); };
    var qi = body.querySelector("#kdQ"), qt; qi.oninput = function () { clearTimeout(qt); qt = setTimeout(function () { K.q = qi.value; K.shown = 200; kdDraw(); var n = document.getElementById("kdQ"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); };
    var more = body.querySelector("#kdMore"); if (more) more.onclick = function () { var tw = body.querySelector(".ag-tw"), y = tw.scrollTop; K.shown += 200; kdDraw(); body.querySelector(".ag-tw").scrollTop = y; };
    body.querySelectorAll("[data-cp]").forEach(function (b) { b.onclick = function () { copy(b.dataset.cp, "AWB copied"); }; });
    body.querySelector("#kdCopy").onclick = function () { copy(list.map(function (r) { return r.a; }).filter(Boolean).join("\n"), list.length + " AWBs copied"); };
    body.querySelector("#kdCsv").onclick = function () { csv(list, K.label); };
    body.querySelector("#kdTbl").onclick = function () {
      var card = K.card; m.remove();
      if (card && !card.classList.contains("on")) card.click();
      var t = document.getElementById("ndTable") || document.getElementById("ndBody"); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
    };
  }
  document.addEventListener("aikm-proship-idx", function () { if (document.getElementById("kdModal")) kdDraw(); });

  /* ---------- look: navy / gold, uses the console's colour variables ---------- */
  var st = document.createElement("style"); st.id = "aikm-ship-aging-css";
  st.textContent =
    ".ag-open.ag-stuck{color:#93370D !important;background:#FEF0C7 !important;border-color:#FEDF89 !important}" +
    ".ag-open{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:6px;margin-left:8px;padding:6px 12px;border-radius:8px;font:600 12px Inter,Arial,sans-serif;color:#B42318;background:#FEE4E2;border:1px solid #FECDCA;white-space:nowrap}" +
    ".ag-open:hover{background:#B42318;color:#fff}.ag-open .ag-n{padding:1px 7px;border-radius:20px;background:rgba(180,35,24,.12);font-size:11px}.ag-open:hover .ag-n{background:rgba(255,255,255,.2)}" +
    ".ag-wrap{position:fixed;inset:0;z-index:1500;background:rgba(11,18,32,.55);display:flex;align-items:center;justify-content:center;padding:2vh 2vw;font-family:Inter,Arial,sans-serif}" +
    ".ag-box{width:min(1320px,96vw);max-height:94vh;display:flex;flex-direction:column;background:var(--x-surface,#fff);color:var(--x-text,#0B1220);border-radius:16px;box-shadow:0 30px 80px -20px rgba(0,0,0,.5);overflow:hidden;border:1px solid var(--x-line,#e5e7eb)}" +
    ".ag-hd{display:flex;justify-content:space-between;align-items:flex-start;padding:16px 20px 12px;background:#0B1220;color:#F7F3E8}" +
    ".ag-k{font-size:10px;letter-spacing:.14em;font-weight:700;color:#E9CC6E}.ag-t{font-size:18px;font-weight:700;margin-top:2px}.ag-sub{font-size:12px;opacity:.7;margin-top:2px}" +
    ".ag-x{all:unset;cursor:pointer;font-size:26px;line-height:1;color:#E9CC6E;padding:0 4px}" +
    ".ag-body{padding:14px 20px 12px;overflow:auto;display:flex;flex-direction:column;gap:10px;min-height:0}" +
    ".ag-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.ag-sp{flex:1}" +
    ".ag-chip{all:unset;cursor:pointer;padding:5px 11px;border-radius:20px;font-size:12px;font-weight:600;border:1px solid var(--x-line,#e5e7eb);background:var(--x-surface-2,#f8f7f3);color:var(--x-text-2,#344054)}" +
    ".ag-chip span{opacity:.65;margin-left:2px}.ag-chip.on{background:#0B1220;color:#E9CC6E;border-color:#0B1220}" +
    ".ag-num{font-size:12px;color:var(--x-muted,#667085);margin-left:4px}.ag-num input{width:52px;padding:4px 6px;border-radius:7px;border:1px solid var(--x-line,#d0d5dd);font:inherit;background:var(--x-surface,#fff);color:inherit}" +
    ".ag-row select,.ag-row input[type=search]{height:32px;padding:0 10px;border-radius:8px;border:1px solid var(--x-line,#d0d5dd);font:13px Inter,Arial;background:var(--x-surface,#fff);color:inherit}.ag-row input[type=search]{width:240px}" +
    ".ag-sec{font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;font-weight:700;color:var(--x-muted,#667085);margin-top:2px}" +
    ".ag-mx,.ag-tb{width:100%;border-collapse:collapse;font-size:12.5px}.ag-mx th,.ag-tb th{position:sticky;top:0;background:var(--x-surface-2,#f8f7f3);text-align:left;font-size:10.5px;letter-spacing:.05em;text-transform:uppercase;color:var(--x-muted,#667085);padding:7px 10px;border-bottom:1px solid var(--x-line,#e5e7eb);z-index:1}" +
    ".ag-mx td,.ag-tb td{padding:6px 10px;border-bottom:1px solid var(--x-line,#eef0f3);vertical-align:middle}.ag-mx{max-width:760px}.ag-tot td{font-weight:700;background:var(--x-surface-2,#f8f7f3)}" +
    ".num{text-align:right;font-variant-numeric:tabular-nums}.ag-z{color:var(--x-muted,#98a2b3)}" +
    ".ag-cell{all:unset;cursor:pointer;min-width:30px;text-align:center;padding:2px 8px;border-radius:7px;font-weight:700;background:var(--x-surface-2,#f2f4f7)}.ag-cell:hover{outline:1px solid #B8912B}" +
    ".ag-cell.amber{background:#FEF0C7;color:#93370D}.ag-cell.red{background:#FEE4E2;color:#B42318}.ag-cell.on{background:#0B1220;color:#E9CC6E}" +
    ".ag-bar{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding-top:4px;font-size:13px}.ag-acts{display:flex;gap:6px;flex-wrap:wrap}" +
    ".ag-btn{all:unset;cursor:pointer;padding:7px 13px;border-radius:9px;font-size:12.5px;font-weight:600;border:1px solid var(--x-line,#d0d5dd);background:var(--x-surface,#fff)}.ag-btn:hover{border-color:#B8912B}" +
    ".ag-btn.gold{background:#B8912B;border-color:#B8912B;color:#1A1405}.ag-btn.gold:hover{background:#0B1220;color:#E9CC6E}.ag-link{all:unset;cursor:pointer;color:#B8912B;text-decoration:underline;font-size:12px}" +
    ".ag-tw{overflow:auto;max-height:46vh;border:1px solid var(--x-line,#e5e7eb);border-radius:10px}.ag-tb tbody tr:hover td{background:var(--x-surface-2,#faf8f2)}" +
    ".mono{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;white-space:nowrap}.ag-s{font-family:Inter,Arial;font-size:11px;color:var(--x-muted,#667085)}.ag-p{max-width:300px}" +
    ".ag-cp{all:unset;cursor:pointer;margin-left:5px;color:var(--x-muted,#98a2b3)}.ag-cp:hover{color:#B8912B}" +
    ".ag-st{display:inline-block;padding:2px 8px;border-radius:20px;font-size:11px;font-weight:600;background:#EEF4FF;color:#3538CD;white-space:nowrap}" +
    ".ag-st.t-pickup{background:#FEF0C7;color:#93370D}.ag-st.t-ndr{background:#F4EBFF;color:#6941C6}.ag-st.t-rto{background:#FFEAD5;color:#C4320A}.ag-st.t-lost{background:#FEE4E2;color:#B42318}" +
    ".ag-ls{min-width:210px;max-width:290px}.ag-lsb{border-left:3px solid #12B76A;background:#ECFDF3;border-radius:6px;padding:5px 8px;line-height:1.3}" +
    ".ag-lsb.amber{border-color:#F79009;background:#FFFAEB}.ag-lsb.red{border-color:#D92D20;background:#FEF3F2}" +
    ".ag-lst{display:flex;justify-content:space-between;gap:8px;align-items:baseline}.ag-lst b{font-size:12.5px;color:#101828}" +
    ".ag-lsd{font-size:11px;font-weight:700;white-space:nowrap}.ag-lsb.ok .ag-lsd{color:#067647}.ag-lsb.amber .ag-lsd{color:#B54708}.ag-lsb.red .ag-lsd{color:#B42318}" +
    ".ag-lsn{display:inline-block;font-size:10.5px;font-weight:700;color:#B42318;background:#FEE4E2;border-radius:4px;padding:0 5px;margin-left:4px}" +
    ".ag-lsb>b{font-size:12px;color:#475467;margin-right:6px}.ag-lsr{font-size:12px;color:#344054;margin-top:2px}.ag-lsl{font-size:11.5px;color:#667085;margin-top:1px}" +
    ".ag-age{font-weight:700}.ag-age.amber{color:#B54708}.ag-age.red{color:#B42318}.ag-empty{text-align:center;color:var(--x-muted,#667085);padding:18px}.ag-more{text-align:center;padding:10px}" +
    ".ag-foot{font-size:11px;color:var(--x-muted,#667085)}" +
    ".kd-eye{position:absolute;top:7px;right:7px;z-index:2;display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:7px;color:var(--x-muted,#667085);background:var(--x-surface,#fff);border:1px solid var(--x-line,#e5e7eb);opacity:.75;cursor:pointer;transition:all .15s}" +
    ".nd-kpi:hover .kd-eye{opacity:1}.kd-eye:hover{background:#0B1220;color:#E9CC6E;border-color:#0B1220;opacity:1}" +
    ".kd-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:900px){.kd-grid{grid-template-columns:1fr}}" +
    ".kd-q{height:32px;width:260px;padding:0 10px;border-radius:8px;border:1px solid var(--x-line,#d0d5dd);font:13px Inter,Arial;background:var(--x-surface,#fff);color:inherit;margin-right:6px}" +
    ".ag-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:1600;background:#0B1220;color:#E9CC6E;padding:10px 16px;border-radius:10px;font:600 13px Inter,Arial;box-shadow:0 10px 30px -10px rgba(0,0,0,.5)}";
  document.head.appendChild(st);
})();
