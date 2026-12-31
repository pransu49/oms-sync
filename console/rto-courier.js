/* ===== RTO BY COURIER (owner 31 Dec 2026, "how many shipments get RTO delivered from Amazon shipping, Xpressbees, Delhivery ... also Amazon Easy Ship").
   Button "RTO by courier" in Shipment Tracking (date-wise panel header) -> pop-up: per courier picked up / delivered / RTO on the way / RTO delivered / RTO % /
   days to come back / RTO charges / came back but not accepted in our warehouse; filters 30-60-90 days, account, ProShip-Lorrigo-Easy Ship; parcel list, copy, download.
   Data: ONE gzip doc main aikm_admin/rtoReport made 2x a day by proship.js mode rtoreport (workflow rto-report.yml) = {acc, cour, agg:[[day, acc, courier, via,
   picked up, delivered, way, back, lost]], rows:[[order, awb, courier, acc, via, day, W|B, end day, charge, accepted]]}. No buyer data.
   Loaded by the block "aikmRtoCourierJs" at the end of console/proship-tab.js. Firebase: 1 read when the window is opened (10 min cache), 0 writes. ===== */
(function () {
  if (window.__aikmRtoCourier) return; window.__aikmRtoCourier = true;
  var DAY = 864e5, WAIT = 2, ACCN = { praso: "Praso", sastastore: "Sasta Store", vishal: "Vishal", munda: "Munda", aikm: "AIKM Pharma" }, VIA = { P: "ProShip", L: "Lorrigo", E: "Easy Ship" };
  var R = null, META = null, at = 0, busy = false, err = "", S = { d: 60, acc: "", via: "", c: "", v: "back", q: "", n: 200 };
  var $ = function (id) { return document.getElementById(id); };
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function nf(n) { return Number(n || 0).toLocaleString("en-IN"); }
  function ist(ms) { return new Date(ms + 5.5 * 36e5).toISOString().slice(0, 10); }
  function dt(d) { if (!d) return "—"; var p = d.split("-"); return +p[2] + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][+p[1] - 1]; }
  function gap(a, b) { return a && b ? Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / DAY)) : null; }
  function toast(m) { var t = document.createElement("div"); t.className = "rc-toast"; t.textContent = m; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2200); }
  function load(force) {
    if (busy || (!force && at && Date.now() - at < 6e5)) return; if (typeof fbDb === "undefined" || !fbDb) { err = "Not connected yet. Try again in a few seconds."; draw(); return; }
    busy = true; err = "";
    fbDb.collection("aikm_admin").doc("rtoReport").get().then(function (d) {
      if (!d.exists) { err = "The first report is being made. Open this again in about 15 minutes."; return; }
      META = d.data(); return new Response(new Blob([META.gz.toUint8Array()]).stream().pipeThrough(new DecompressionStream("gzip"))).json().then(function (j) { R = j; at = Date.now(); });
    }).catch(function () { err = "Could not load the report. Check the internet and press Refresh."; }).then(function () { busy = false; draw(); });
  }
  function from() { return ist(Date.now() - S.d * DAY); }
  function okRow(day, acc, via) { return day >= from() && (!S.acc || R.acc[acc] === S.acc) && (!S.via || via === S.via); }
  /* came back 2+ days ago (or no return date) and no record of it in OMS returns, RTO Check or Scan returns */
  function missing(r) { return r[6] === "B" && !r[9] && (!r[7] || r[7] <= ist(Date.now() - WAIT * DAY)); }
  function table() {
    var by = {};
    R.agg.forEach(function (g) { if (!okRow(g[0], g[1], g[3])) return; var n = R.cour[g[2]], t = by[n] || (by[n] = { n: n, s: 0, d: 0, w: 0, b: 0, l: 0, ds: 0, dn: 0, rc: 0, m: 0, es: g[3] === "E" }); t.s += g[4]; t.d += g[5]; t.w += g[6]; t.b += g[7]; t.l += g[8]; });
    R.rows.forEach(function (r) { if (!okRow(r[5], r[3], r[4])) return; var t = by[R.cour[r[2]]]; if (!t) return; t.rc += r[8]; if (missing(r)) t.m++; var x = r[6] === "B" ? gap(r[5], r[7]) : null; if (x != null) { t.ds += x; t.dn++; } });
    return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return (b.w + b.b) - (a.w + a.b) || b.s - a.s; });
  }
  function pct(t) { var f = t.d + t.w + t.b + t.l; return f ? (t.w + t.b) / f * 100 : null; }
  function pctTxt(t) { var p = pct(t); return p == null ? "—" : p.toFixed(1) + "%"; }
  function list() {
    var q = S.q.toLowerCase().trim();
    return R.rows.filter(function (r) {
      if (!okRow(r[5], r[3], r[4]) || (S.c && R.cour[r[2]] !== S.c)) return false;
      if (S.v === "back" ? r[6] !== "B" : S.v === "way" ? r[6] !== "W" : !missing(r)) return false;
      return !q || (r[0] + " " + r[1]).toLowerCase().indexOf(q) >= 0;
    });
  }
  function open() {
    var m = $("rcModal");
    if (!m) {
      m = document.createElement("div"); m.id = "rcModal"; m.innerHTML = '<div class="rc-box" role="dialog" aria-label="RTO by courier"><div class="rc-hd"><div><h3>RTO by courier</h3><p id="rcSub"></p></div><button type="button" data-rc="go">Refresh</button><button type="button" class="x" data-rc="x" aria-label="Close">×</button></div><div class="rc-bd" id="rcBody"></div></div>';
      document.body.appendChild(m); m.addEventListener("click", click);
      m.addEventListener("change", function (e) { if (e.target.id === "rcAcc") { S.acc = e.target.value; S.n = 200; draw(); } });
      var qt; m.addEventListener("input", function (e) { if (e.target.id !== "rcQ") return; clearTimeout(qt); qt = setTimeout(function () { S.q = e.target.value; S.n = 200; drawList(); }, 200); });
    }
    m.style.display = "flex"; draw(); load();
  }
  function click(e) {
    if (e.target.id === "rcModal") { e.currentTarget.style.display = "none"; return; }
    var b = e.target.closest("[data-rc],[data-d],[data-via],[data-v],[data-c],[data-cp]"); if (!b) return;
    if (b.dataset.cp) { copy(b.dataset.cp, "Copied " + b.dataset.cp); return; }
    if (b.dataset.d) S.d = +b.dataset.d; else if (b.dataset.via != null) { S.via = b.dataset.via; S.c = ""; } else if (b.dataset.c != null) { S.c = S.c === b.dataset.c && !b.dataset.cv ? "" : b.dataset.c; if (b.dataset.cv) S.v = b.dataset.cv; } else if (b.dataset.v) S.v = b.dataset.v;
    else {
      var k = b.dataset.rc;
      if (k === "x") { $("rcModal").style.display = "none"; return; }
      if (k === "more") { S.n += 200; drawList(); return; }
      if (k === "copy") { var a = list().map(function (r) { return r[1] || r[0]; }); copy(a.join("\n"), a.length + " copied"); return; }
      if (k === "csv") { csv(); return; }
      if (k === "go") { refresh(b); return; }
    }
    S.n = 200; draw();
  }
  function copy(t, msg) { if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast(msg); }, function () { prompt("Copy", t); }); else prompt("Copy", t); }
  /* Refresh = new report from the couriers (about 10 min), then the window loads it by itself */
  function refresh(b) {
    if (typeof window.aikmGhDispatch !== "function") { load(true); return; }
    var old = META && META.at; b.disabled = true; b.textContent = "Reading couriers…";
    Promise.resolve(window.aikmGhDispatch("rto-report.yml", {})).then(function () {
      toast("Started. New numbers in about 10 minutes."); var n = 0, iv = setInterval(function () { if (++n > 20 || (META && META.at !== old)) { clearInterval(iv); b.disabled = false; b.textContent = "Refresh"; return; } if (n > 1) load(true); }, 9e4);
    }, function () { b.disabled = false; b.textContent = "Refresh"; toast("Could not start. Try again."); });
  }
  function csv() {
    var L = list(); if (!L.length) { toast("Nothing to download"); return; }
    var q = function (v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var h = ["Order ID", "AWB", "Courier", "Booked through", "Account", "Booked on", "Status", "Came back on", "Days", "RTO charge", "Accepted in warehouse"];
    var t = [h.join(",")].concat(L.map(function (r) { return [r[0], r[1] ? "'" + r[1] : "", R.cour[r[2]], VIA[r[4]], ACCN[R.acc[r[3]]] || "", r[5], r[6] === "B" ? "RTO delivered" : "RTO on the way", r[6] === "B" ? r[7] : "", r[6] === "B" ? gap(r[5], r[7]) : "", r[8] || "", r[9] ? "Yes" : "No"].map(q).join(","); }));
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + t.join("\r\n")], { type: "text/csv" })); a.download = "RTO " + (S.c || "all couriers") + " " + ist(Date.now()) + ".csv"; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500);
  }
  function chip(attr, v, cur, t) { return '<button type="button" class="rc-ch' + (String(cur) === String(v) ? " on" : "") + '" data-' + attr + '="' + v + '">' + t + "</button>"; }
  function draw() {
    var body = $("rcBody"); if (!body) return; var sub = $("rcSub");
    if (!R) { sub.textContent = ""; body.innerHTML = '<div class="rc-e">' + (err || "Loading…") + "</div>"; return; }
    var mins = Math.round((Date.now() - META.at) / 6e4); sub.textContent = "Updated " + (mins < 60 ? mins + " min" : Math.round(mins / 60) + (Math.round(mins / 60) === 1 ? " hour" : " hours")) + " ago. By booking date; for Easy Ship, by order date.";
    var T = table(), tot = { s: 0, d: 0, w: 0, b: 0, l: 0, ds: 0, dn: 0, rc: 0, m: 0 }; T.forEach(function (t) { Object.keys(tot).forEach(function (k) { tot[k] += t[k]; }); });
    var row = function (t, all) {
      var c = all ? "" : esc(t.n), num = function (n, v) { return n ? '<button type="button" class="rc-n" data-c="' + c + '" data-cv="' + v + '">' + nf(n) + "</button>" : '<span class="z">0</span>'; };
      return '<tr class="' + (all ? "tot" : S.c === t.n ? "on" : "") + '"><td>' + (all ? "All couriers" : '<button type="button" class="rc-c" data-c="' + c + '">' + c + "</button>") + "</td><td>" + nf(t.s) + "</td><td>" + nf(t.d) + "</td><td>" + num(t.w, "way") + "</td><td>" + num(t.b, "back") + '</td><td class="p">' + pctTxt(t) + "</td><td>" + (t.dn ? Math.round(t.ds / t.dn) + " days" : "—") + "</td><td>" + (t.rc ? "₹" + nf(Math.round(t.rc)) : "—") + "</td><td>" + (t.m ? '<span class="r">' + num(t.m, "miss") + "</span>" : '<span class="z">0</span>') + "</td></tr>";
    };
    body.innerHTML = '<div class="rc-f">' + [30, 60, 90].map(function (d) { return chip("d", d, S.d, "Last " + d + " days"); }).join("") + '<span class="sp"></span>' + chip("via", "", S.via, "All") + ["P", "L", "E"].map(function (v) { return chip("via", v, S.via, VIA[v]); }).join("") +
      '<select id="rcAcc" aria-label="Account"><option value="">All accounts</option>' + Object.keys(ACCN).map(function (a) { return '<option value="' + a + '"' + (S.acc === a ? " selected" : "") + ">" + ACCN[a] + "</option>"; }).join("") + "</select></div>" +
      (T.length ? '<div class="rc-tw"><table class="rc-t"><thead><tr><th>Courier</th><th>Picked up</th><th>Delivered</th><th>RTO on the way</th><th>RTO delivered</th><th title="RTO out of all parcels that finished: delivered + RTO + lost. Parcels still moving are left out.">RTO %</th><th>Avg time to come back</th><th title="RTO charge given by ProShip / Lorrigo. Amazon does not give it for Easy Ship.">RTO charges</th><th title="Courier says RTO delivered 2+ days ago, but there is no record in OMS returns, RTO Check or Scan returns">Not accepted here</th></tr></thead><tbody>' + T.map(function (t) { return row(t); }).join("") + row(tot, 1) + "</tbody></table></div>" : '<div class="rc-e">No parcels in this filter.</div>') +
      '<p class="rc-h">RTO % counts finished parcels only (delivered, RTO or lost). Click a number to see those parcels.</p>' + unkNote() + '<div id="rcList"></div>'; drawList();
  }
  function unkNote() {
    if (S.via === "P" || S.via === "L" || !R.unk) return ""; var n = 0; Object.keys(R.unk).forEach(function (a) { if (!S.acc || a === S.acc) n += R.unk[a]; });
    return n > 50 ? '<p class="rc-h w">' + nf(n) + " Easy Ship orders are not counted yet. The tool is still reading their status from Amazon, so Easy Ship numbers will go up.</p>" : "";
  }
  function drawList() {
    var box = $("rcList"); if (!box) return; var L = list(), had = document.activeElement && document.activeElement.id === "rcQ";
    box.innerHTML = '<div class="rc-f">' + chip("v", "back", S.v, "RTO delivered") + chip("v", "way", S.v, "RTO on the way") + chip("v", "miss", S.v, "Not accepted here") + (S.c ? '<button type="button" class="rc-ch on" data-c="' + esc(S.c) + '" title="Show all couriers">' + esc(S.c) + " ×</button>" : "") +
      '<span class="sp"></span><input type="search" id="rcQ" placeholder="Search order or AWB" value="' + esc(S.q) + '"><button type="button" class="rc-b" data-rc="copy">Copy AWBs</button><button type="button" class="rc-b g" data-rc="csv">Download</button></div>' +
      (L.length ? '<div class="rc-tw"><table class="rc-l"><thead><tr><th>AWB</th><th>Order</th><th>Courier</th><th>Account</th><th>Booked</th><th>' + (S.v === "way" ? "Last update" : "Came back") + "</th><th>Days</th><th>RTO charge</th><th>In our warehouse</th></tr></thead><tbody>" + L.slice(0, S.n).map(function (r) {
        var g = S.v === "way" ? gap(r[5], ist(Date.now())) : gap(r[5], r[7]);
        return "<tr><td>" + (r[1] ? '<button type="button" class="rc-cp" data-cp="' + esc(r[1]) + '" title="Copy AWB">' + esc(r[1]) + "</button>" : "—") + '</td><td><button type="button" class="rc-cp" data-cp="' + esc(r[0]) + '" title="Copy order ID">' + esc(r[0]) + "</button></td><td>" + esc(R.cour[r[2]]) + (r[4] === "L" ? " · Lorrigo" : "") + "</td><td>" + esc(ACCN[R.acc[r[3]]] || "—") + "</td><td>" + dt(r[5]) + "</td><td>" + dt(r[7]) + "</td><td>" + (g == null ? "—" : g) + "</td><td>" + (r[8] ? "₹" + r[8] : "—") + "</td><td>" + (r[6] === "W" ? "—" : r[9] ? '<span class="ok">Accepted</span>' : missing(r) ? '<span class="no">No record</span>' : "Just came back") + "</td></tr>";
      }).join("") + "</tbody></table></div>" + (L.length > S.n ? '<button type="button" class="rc-b more" data-rc="more">Show 200 more (' + nf(L.length - S.n) + " left)</button>" : "") : '<div class="rc-e">No parcels here.</div>');
    if (had) { var i = $("rcQ"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
  }
  document.addEventListener("keydown", function (e) { var m = $("rcModal"); if (e.key === "Escape" && m) m.style.display = "none"; });
  function btn() {
    if ($("rcOpen")) return; var head = document.querySelector("#ndDaysPanel .nd-days-head"); if (!head) return; var ref = $("agStuck") || $("agOpen");
    if (!ref && window.__aikmShipAging) return; var b = document.createElement("button"); b.type = "button"; b.id = "rcOpen"; b.textContent = "RTO by courier"; b.title = "How many parcels each courier returned: ProShip, Lorrigo and Amazon Easy Ship"; b.onclick = open;
    if (ref) ref.parentNode.insertBefore(b, ref); else head.appendChild(b);
  }
  setInterval(btn, 2000); btn();
  var M = "html body #rcModal ", st = document.createElement("style"); st.id = "aikmRtoCourierCss";
  st.textContent =
    "html body #rcOpen{all:unset;cursor:pointer;display:inline-flex;align-items:center;margin-left:8px;padding:6px 13px;border-radius:8px;font:600 12px Inter,Arial,sans-serif;color:#E8C877;background:#0F1E35;white-space:nowrap}html body #rcOpen:hover{background:#1C3050}" +
    "html body #rcModal{position:fixed;inset:0;z-index:1500;display:none;align-items:center;justify-content:center;padding:2vh 2vw;background:rgba(15,30,53,.55);font-family:Inter,Arial,sans-serif;color:#0F1E35}" +
    M + "*{box-sizing:border-box}" + M + "button{all:unset;box-sizing:border-box;cursor:pointer}" + M + "button:focus-visible{outline:2px solid #C9A24A;outline-offset:2px}" +
    M + ".rc-box{width:min(1240px,96vw);height:94vh;display:flex;flex-direction:column;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 30px 80px -20px rgba(0,0,0,.5)}" +
    M + ".rc-hd{display:flex;align-items:center;gap:10px;padding:16px 22px;background:#0F1E35;color:#fff}" + M + ".rc-hd>div{flex:1;min-width:0}" + M + ".rc-hd h3{margin:0;font-size:18px;font-weight:700;color:#fff}" + M + ".rc-hd p{margin:3px 0 0;font-size:12.5px;color:#B9C4D6}" +
    M + ".rc-hd button{padding:8px 14px;border-radius:9px;border:1px solid rgba(232,200,119,.5);color:#E8C877;font-size:12.5px;font-weight:600;white-space:nowrap}" + M + ".rc-hd .x{border:0;font-size:24px;padding:0 8px}" + M + "button:disabled{opacity:.6;cursor:default}" +
    M + ".rc-bd{flex:1;overflow:auto;padding:16px 22px 22px}" + M + ".rc-f{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px}" + M + ".sp{flex:1}" +
    M + ".rc-ch{padding:7px 13px;border-radius:999px;border:1px solid #E5DDC9;font-size:12.5px;font-weight:500;color:#475467;white-space:nowrap}" + M + ".rc-ch.on{background:#0F1E35;border-color:#0F1E35;color:#E8C877}" +
    M + "select," + M + "input{height:34px;padding:0 11px;border:1px solid #DCD6C8;border-radius:9px;background:#fff;color:#0F1E35;font:500 12.5px Inter,Arial}" + M + "input{width:200px}" +
    M + ".rc-b{padding:8px 14px;border-radius:9px;border:1px solid #DCD6C8;font-size:12.5px;font-weight:600;white-space:nowrap}" + M + ".rc-b.g{background:#C9A24A;border-color:#C9A24A;color:#0F1E35}" + M + ".rc-b.more{display:block;margin:14px auto;width:max-content}" +
    M + ".rc-tw{overflow-x:auto;border:1px solid #ECE6D8;border-radius:12px}" + M + "table{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}" +
    M + "th{background:#FAF8F3;padding:10px 14px;font-size:12px;font-weight:600;color:#64748B;text-align:left;white-space:nowrap}" + M + "td{padding:10px 14px;border-top:1px solid #F0EBE0;text-align:left;background:none;color:inherit;white-space:nowrap}" +
    M + ".rc-t th:not(:first-child)," + M + ".rc-t td:not(:first-child)," + M + ".rc-l th:nth-child(7)," + M + ".rc-l td:nth-child(7)," + M + ".rc-l th:nth-child(8)," + M + ".rc-l td:nth-child(8){text-align:right}" +
    M + ".rc-t tr.on td{background:#FBF4E3}" + M + ".rc-t .tot td{font-weight:700;background:#FAF8F3}" + M + ".rc-c{font-weight:600}" + M + ".rc-c:hover{text-decoration:underline}" + M + ".rc-n{font-weight:600;color:#1D4ED8;border-bottom:1px dashed #93C5FD}" + M + ".r .rc-n{color:#B42318;border-color:#F3B8B1}" + M + ".p{font-weight:700}" + M + ".z{color:#98A2B3}" +
    M + ".rc-h{margin:8px 2px 20px;font-size:12px;color:#64748B}" + M + ".rc-h.w{margin-top:-12px;color:#92400E;font-weight:500}" + M + ".rc-l{font-size:12.5px}" + M + ".rc-cp{font:500 12px ui-monospace,Menlo,monospace;color:#0F1E35}" + M + ".rc-cp:hover{color:#1D4ED8;text-decoration:underline}" + M + ".ok{color:#1E7A4B;font-weight:600}" + M + ".no{color:#B42318;font-weight:600}" + M + ".rc-e{padding:50px 20px;text-align:center;color:#64748B}" +
    ".rc-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:1700;background:#0F1E35;color:#E8C877;padding:10px 16px;border-radius:10px;font:600 13px Inter,Arial}" +
    "@media(max-width:700px){" + M + ".rc-hd," + M + ".rc-bd{padding-left:14px;padding-right:14px}" + M + ".sp{display:none}}";
  document.head.appendChild(st);
})();
