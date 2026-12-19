/* ===== MOQ FILE (owner 19 Dec 2026, sent Amazon's "minimum order quantity" template - Seller Support sets MOQ 1-12 per SKU from this file;
   rule in the template: price x MOQ must not be above Rs 1,000, else the request is rejected). There is NO API for it, so the tool fills the file.
   Header button "MOQ file" (LIST group). Pop-up = in-stock self-ship listings of the open account with: price, profit for 1 unit (listingIndex e),
   RECOMMENDED MOQ = fewest units (1-12) whose order earns the target profit (Rs 20): profit(q) = e + (q-1) x (price - cost - Amazon fee)
   (an estimate - courier and buyer shipping counted once per order), capped so price x MOQ <= 1,000. Editable MOQ box per row, tick boxes,
   "Download MOQ file" = Amazon's own template (console/assets/moq-template.xlsx) with the rows filled in (Merchant token = the account's seller ID).
   Then Seller Central -> Help -> Contact us (case) -> attach the file. Firebase: 1 main read (listingIndex/<acct>) + 1 SP-API read (ourSellers)
   per open, cached 5 min. 0 writes. Loaded by the block "aikmMoqJs" in amazon-name-search.js. ===== */
(function () {
  if (window.__aikmMoq) return; window.__aikmMoq = true;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var acct = function () { return typeof spapiCurrentAccount !== "undefined" ? spapiCurrentAccount : "praso"; };
  var ACC = { praso: "Praso", sastastore: "Sasta Store", vishal: "Vishal E-Commerce", munda: "Ecommerce Munda", aikm: "AIKM Pharma" };
  var MAXV = 1000, TARGET = 20, cache = {}, rows = [], view = "need", q = "", tick = {}, mq = {}, token = "";
  var css = document.createElement("style");
  css.textContent =
    ".mq-ov{position:fixed;inset:0;background:rgba(10,23,48,.55);z-index:1500;display:none;align-items:center;justify-content:center;padding:16px}" +
    ".mq-box{background:#FBF8F2;border-radius:16px;width:min(1280px,97vw);height:min(900px,94vh);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 30px 80px rgba(10,23,48,.4);font:13px Inter,sans-serif;color:#0F1E35}" +
    ".mq-h{background:linear-gradient(180deg,#0A1730,#112544);color:#fff;padding:18px 24px;display:flex;align-items:flex-start;gap:14px}" +
    ".mq-h h3{margin:0;font:600 18px Lexend,Inter,sans-serif}.mq-h .s{font-size:12px;color:rgba(255,255,255,.66);margin-top:4px;line-height:1.5;max-width:900px}" +
    ".mq-x{all:unset;cursor:pointer;margin-left:auto;width:34px;height:34px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.08);font-size:18px}" +
    ".mq-k{display:grid;grid-template-columns:repeat(4,1fr);margin:16px 24px 0;background:#fff;border:1px solid #E7E1D3;border-radius:12px}" +
    ".mq-k div{padding:13px 18px;border-right:1px solid #EFE9DB}.mq-k div:last-child{border:0}.mq-k b{display:block;font:700 22px Lexend,Inter,sans-serif}.mq-k span{font-size:12px;color:#6B7280}" +
    ".mq-t{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:14px 24px}" +
    ".mq-c{all:unset;cursor:pointer;height:36px;padding:0 14px;border-radius:9px;border:1.33px solid #E7E1D3;background:#fff;font:600 12.5px Inter,sans-serif;display:inline-flex;align-items:center;gap:7px}" +
    ".mq-c.on{background:#0F1E35;border-color:#0F1E35;color:#fff}.mq-c i{font-style:normal;background:#F4EEDF;color:#0F1E35;border-radius:10px;padding:1px 7px;font-size:11px}.mq-c.on i{background:#C9A24B}" +
    ".mq-q{height:36px;border:1.33px solid #E7E1D3;border-radius:9px;padding:0 12px;width:250px;font:13px Inter,sans-serif;background:#fff;outline:none}" +
    ".mq-go{all:unset;cursor:pointer;margin-left:auto;height:38px;padding:0 18px;border-radius:10px;background:linear-gradient(135deg,#F0D795,#C9A24B 55%,#A88232);color:#0F1E35;font:700 13px Inter,sans-serif;box-shadow:0 4px 14px rgba(201,162,75,.3)}" +
    ".mq-go[disabled]{opacity:.45;cursor:not-allowed}" +
    ".mq-s{flex:1;overflow:auto;padding:0 24px 22px}" +
    ".mq-tb{width:100%;table-layout:fixed;border-collapse:separate;border-spacing:0;background:#fff;border:1px solid #E7E1D3;border-radius:12px;overflow:hidden}" +
    ".mq-tb th{position:sticky;top:0;z-index:2;background:#F7F3EA;font:600 10.5px Inter,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#6B7280;padding:11px 12px;border-bottom:1px solid #E7E1D3;text-align:center}" +
    ".mq-tb th:nth-child(2),.mq-tb td:nth-child(2){text-align:left}" +
    ".mq-tb td{padding:11px 12px;border-bottom:1px solid #F1ECE0;text-align:center;vertical-align:middle}.mq-tb tr:hover td{background:#FFFCF5}" +
    ".mq-tb tr.bad td{background:#FFF5F4}" +
    ".mq-nm{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mq-sk{font:11px ui-monospace,monospace;color:#8B909B;margin-top:2px}.mq-sk a{color:#1D4ED8;text-decoration:none}" +
    ".mq-pl{display:inline-block;min-width:34px;padding:3px 10px;border-radius:999px;font:600 12px Inter,sans-serif}" +
    ".mq-red{background:#FEE4E2;color:#B42318}.mq-grn{background:#DCFCE7;color:#166534}.mq-gry{background:#F1F0EC;color:#8B909B}.mq-gld{background:#F4EEDF;color:#7A5B17}" +
    ".mq-in{width:56px;height:32px;border:1.33px solid #E7E1D3;border-radius:8px;text-align:center;font:700 14px Inter,sans-serif;color:#0F1E35;outline:none}.mq-in:focus{border-color:#C9A24B}.mq-in.err{border-color:#B42318;color:#B42318}" +
    ".mq-e{font-size:10.5px;color:#B42318;margin-top:3px}.mq-n{font-size:10.5px;color:#8B909B;margin-top:3px}" +
    ".mq-foot{padding:10px 24px;border-top:1px solid #EFE9DB;background:#fff;font-size:12px;color:#6B7280;line-height:1.6}" +
    ".mq-empty{padding:50px;text-align:center;color:#8B909B}" +
    ".mq-toast{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);background:#0F1E35;color:#fff;padding:10px 16px;border-radius:9px;font:600 13px Inter,sans-serif;z-index:2000}.mq-toast.bad{background:#B42318}";
  document.head.appendChild(css);
  function toast(t, bad) { var d = document.createElement("div"); d.className = "mq-toast" + (bad ? " bad" : ""); d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 4200); }

  function load(a) {
    var c = cache[a]; if (c && Date.now() - c.at < 3e5) return Promise.resolve(c);
    var sp = typeof fbDbSpapi !== "undefined" ? fbDbSpapi : null;
    return Promise.all([
      fbDb.collection("listingIndex").doc(a).get(),
      sp ? sp.collection("spapiSnapshots").doc("ourSellers").get().catch(function () { return null; }) : Promise.resolve(null)
    ]).then(function (r) {
      var d = r[0].exists ? r[0].data() : {}, nx = {}; try { nx = JSON.parse(d.nx || "{}"); } catch (e) {}
      var ids = (r[1] && r[1].exists && r[1].data().ids) || {};
      var list = [];
      Object.keys(d.skus || {}).forEach(function (sku) {
        var v = d.skus[sku] || {}, n = nx[sku] || [];
        if (!v.a || n[3] || !(v.p > 0) || !((v.q || 0) > 0)) return;          // self-ship, priced, in stock
        var p = +v.p, unit = v.c != null ? p - v.c - (v.fp || 0) : null, e = v.e != null ? +v.e : null;
        var cap = Math.max(1, Math.min(12, Math.floor(MAXV / p)));
        var rec = null, profAt = function (k) { return e == null || unit == null ? null : Math.round(e + (k - 1) * unit); };
        if (e != null && unit != null) { if (e >= TARGET) rec = 1; else for (var k = 2; k <= cap; k++) if (profAt(k) >= TARGET) { rec = k; break; } if (rec == null && unit > 0) rec = cap; }
        list.push({ sku: sku, asin: v.a, name: n[2] || "", p: p, e: e, unit: unit, cap: cap, rec: rec, profAt: profAt });
      });
      list.sort(function (x, y) { return (y.rec || 0) - (x.rec || 0) || (x.e == null) - (y.e == null) || (x.e || 0) - (y.e || 0); });
      cache[a] = { at: Date.now(), rows: list, token: ids[a] || "" };
      return cache[a];
    });
  }
  var mqOf = function (r) { return mq[r.sku] != null ? mq[r.sku] : (r.rec || 1); };
  var errOf = function (r, v) { if (!(v >= 1 && v <= 12 && v === Math.floor(v))) return "1 to 12 only"; if (r.p * v > MAXV) return "₹" + Math.round(r.p * v) + " > ₹1,000"; return ""; };
  function shown() {
    var L = rows;
    if (view === "need") L = L.filter(function (r) { return r.rec > 1; });
    if (view === "nocost") L = L.filter(function (r) { return r.e == null; });
    if (view === "picked") L = L.filter(function (r) { return tick[r.sku]; });
    if (q) { var w = q.toLowerCase().split(/\s+/); L = L.filter(function (r) { var t = (r.name + " " + r.sku + " " + r.asin).toLowerCase(); return w.every(function (x) { return t.indexOf(x) >= 0; }); }); }
    return L;
  }
  function draw() {
    var L = shown(), need = rows.filter(function (r) { return r.rec > 1; }).length, nT = Object.keys(tick).filter(function (k) { return tick[k]; }).length;
    var bad = rows.filter(function (r) { return tick[r.sku] && errOf(r, mqOf(r)); }).length;
    $("mqK").innerHTML = "<div><b>" + rows.length + "</b><span>In-stock self-ship listings</span></div><div><b>" + need + "</b><span>Earn under ₹" + TARGET + " for 1 unit → MOQ suggested</span></div>" +
      "<div><b>" + rows.filter(function (r) { return r.e == null; }).length + "</b><span>No cost mapped (no suggestion)</span></div><div><b>" + nT + "</b><span>Ticked for the file</span></div>";
    var ch = function (k, t, n) { return '<button type="button" class="mq-c' + (view === k ? " on" : "") + '" data-v="' + k + '">' + t + " <i>" + n + "</i></button>"; };
    $("mqCh").innerHTML = ch("need", "MOQ suggested", need) + ch("all", "All listings", rows.length) + ch("nocost", "No cost", rows.filter(function (r) { return r.e == null; }).length) + ch("picked", "Ticked", nT);
    var go = $("mqGo"); go.textContent = "⬇ Download MOQ file · " + nT; go.disabled = !nT || !!bad; go.title = bad ? bad + " ticked row(s) break the rules (red) - fix or untick" : "";
    if (!rows.length) { $("mqS").innerHTML = '<div class="mq-empty">No in-stock self-ship listings found for this account yet.</div>'; return; }
    var all = L.length && L.every(function (r) { return tick[r.sku]; });
    $("mqS").innerHTML = '<table class="mq-tb"><colgroup><col style="width:46px"><col><col style="width:100px"><col style="width:130px"><col style="width:130px"><col style="width:120px"><col style="width:150px"></colgroup>' +
      '<thead><tr><th><input type="checkbox" id="mqAll"' + (all ? " checked" : "") + '></th><th>Product</th><th>Price</th><th>Profit · 1 unit</th><th>Suggested MOQ</th><th>MOQ to set</th><th>Profit at MOQ</th></tr></thead><tbody>' +
      (L.length ? L.slice(0, 500).map(function (r) {
        var v = mqOf(r), er = errOf(r, v), pa = r.profAt(v);
        var pp = function (x) { return x == null ? '<span class="mq-pl mq-gry">no cost</span>' : '<span class="mq-pl ' + (x < 0 ? "mq-red" : x < TARGET ? "mq-gld" : "mq-grn") + '">' + (x < 0 ? "−₹" + Math.abs(x) : "₹" + x) + "</span>"; };
        return '<tr data-s="' + esc(r.sku) + '"' + (tick[r.sku] && er ? ' class="bad"' : "") + '><td><input type="checkbox" data-t' + (tick[r.sku] ? " checked" : "") + "></td>" +
          '<td><div class="mq-nm" title="' + esc(r.name) + '">' + esc(r.name || r.asin) + '</div><div class="mq-sk">' + esc(r.sku) + ' · <a href="https://www.amazon.in/dp/' + esc(r.asin) + '" target="_blank" rel="noopener">' + esc(r.asin) + "</a></div></td>" +
          "<td><b>₹" + Math.round(r.p) + '</b><div class="mq-n">max MOQ ' + r.cap + "</div></td><td>" + pp(r.e) + "</td>" +
          "<td>" + (r.rec == null ? '<span class="mq-pl mq-gry">—</span>' : '<span class="mq-pl ' + (r.rec > 1 ? "mq-gld" : "mq-gry") + '">' + r.rec + (r.rec > 1 ? " units" : " (none)") + "</span>") + "</td>" +
          '<td><input class="mq-in' + (er ? " err" : "") + '" type="number" min="1" max="12" step="1" value="' + v + '" data-m>' + (er ? '<div class="mq-e">' + er + "</div>" : '<div class="mq-n">order ₹' + Math.round(r.p * v) + "</div>") + "</td>" +
          "<td>" + pp(pa) + "</td></tr>";
      }).join("") : '<tr><td colspan="7" class="mq-empty">Nothing in this view.</td></tr>') + "</tbody></table>" +
      (L.length > 500 ? '<div class="mq-empty" style="padding:12px">Showing 500 of ' + L.length + " — use search.</div>" : "");
  }
  function shell() {
    if ($("mqOv")) return;
    var ov = document.createElement("div"); ov.id = "mqOv"; ov.className = "mq-ov";
    ov.innerHTML = '<div class="mq-box"><div class="mq-h"><div><h3 id="mqTitle">Minimum order quantity (MOQ) file</h3><div class="s">Amazon sets MOQ (1–12 units per order) from its own Excel template, sent to Seller Support. ' +
      'Tick listings, check the MOQ, download the filled template. Rule: price × MOQ must not be above ₹1,000. Suggested MOQ = fewest units per order that earn ₹' + TARGET + ' profit (estimate).</div></div><button type="button" class="mq-x" id="mqX">×</button></div>' +
      '<div class="mq-k" id="mqK"></div><div class="mq-t"><input class="mq-q" id="mqQ" placeholder="Search product, SKU or ASIN"><span id="mqCh"></span>' +
      '<button type="button" class="mq-c" id="mqTickS">Tick all suggested</button><button type="button" class="mq-c" id="mqClr">Clear ticks</button><button type="button" class="mq-go" id="mqGo"></button></div>' +
      '<div class="mq-s" id="mqS"></div><div class="mq-foot"><b>How to send:</b> Seller Central → Help → <b>Get support</b> → "Selling on Amazon" → describe "Set minimum order quantity (MOQ)" → attach the downloaded file. ' +
      'Amazon applies it on their side; ask Seller Support if any row is rejected.</div></div>';
    document.body.appendChild(ov);
    ov.addEventListener("click", function (e) {
      if (e.target === ov || e.target.closest("#mqX")) { ov.style.display = "none"; return; }
      var c = e.target.closest("[data-v]"); if (c) { view = c.dataset.v; draw(); return; }
      if (e.target.closest("#mqTickS")) { rows.forEach(function (r) { if (r.rec > 1) tick[r.sku] = true; }); draw(); return; }
      if (e.target.closest("#mqClr")) { tick = {}; draw(); return; }
      if (e.target.closest("#mqGo")) { download(); return; }
      if (e.target.id === "mqAll") { var on = e.target.checked; shown().forEach(function (r) { tick[r.sku] = on; }); draw(); return; }
      if (e.target.matches("input[data-t]")) { var s = e.target.closest("tr").dataset.s; tick[s] = e.target.checked; draw(); }
    });
    ov.addEventListener("change", function (e) { if (!e.target.matches("input[data-m]")) return; var s = e.target.closest("tr").dataset.s, v = parseInt(e.target.value, 10);
      mq[s] = isNaN(v) ? 0 : v; tick[s] = true; draw(); });
    ov.addEventListener("input", function (e) { if (e.target.id !== "mqQ") return; q = e.target.value.trim(); var p = e.target.selectionStart; draw(); var n = $("mqQ"); n.focus(); try { n.setSelectionRange(p, p); } catch (x) {} });
  }
  var XLS = null;
  function lib() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    if (XLS) return XLS;
    XLS = new Promise(function (ok, bad) { var s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js";
      s.onload = function () { ok(window.XLSX); }; s.onerror = function () { XLS = null; bad(new Error("Excel library could not load")); }; document.head.appendChild(s); });
    return XLS;
  }
  function template() {
    return fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/assets/moq-template.xlsx").then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); })
      .catch(function () { return fetch("https://cdn.jsdelivr.net/gh/pransu49/oms-sync@main/console/assets/moq-template.xlsx").then(function (r) { if (!r.ok) throw new Error("Template not found"); return r.arrayBuffer(); }); });
  }
  function download() {
    var pick = rows.filter(function (r) { return tick[r.sku]; });
    if (!pick.length) return toast("Tick at least one listing", true);
    var bad = pick.filter(function (r) { return errOf(r, mqOf(r)); }); if (bad.length) return toast(bad.length + " ticked row(s) break the rules — fix the red ones", true);
    if (!token) toast("Seller ID not found for this account — fill 'Your Merchant Token' in the file by hand", true);
    $("mqGo").disabled = true; $("mqGo").textContent = "Preparing…";
    Promise.all([lib(), template()]).then(function (r) {
      var X = r[0], wb = X.read(new Uint8Array(r[1]), { type: "array", cellStyles: true }), ws = wb.Sheets.Template || wb.Sheets[wb.SheetNames[1]];
      pick.forEach(function (row, i) {
        var R = i + 2, put = function (c, v, t) { ws[c + R] = { t: t || "s", v: v }; };
        put("A", token || ""); put("B", row.name || ""); put("C", "Merchant"); put("D", "");
        put("E", row.asin); put("F", row.sku); put("G", Math.round(row.p * 100) / 100, "n"); put("H", row.rec || mqOf(row), "n"); put("I", mqOf(row), "n");
      });
      var ref = X.utils.decode_range(ws["!ref"] || "A1:K1"); ref.e.r = Math.max(ref.e.r, pick.length + 1); ws["!ref"] = X.utils.encode_range(ref);
      var d = new Date(), name = "MOQ " + (ACC[acct()] || acct()) + " " + d.toISOString().slice(0, 10) + ".xlsx";
      X.writeFile(wb, name);
      toast("✓ " + pick.length + " listings in " + name + " — send it to Seller Support");
    }).catch(function (e) { toast("Could not make the file: " + (e.message || e), true); }).then(function () { draw(); });
  }
  function open() {
    shell(); var a = acct(); $("mqOv").style.display = "flex"; $("mqTitle").textContent = "Minimum order quantity (MOQ) file · " + (ACC[a] || a);
    $("mqS").innerHTML = '<div class="mq-empty">Loading listings…</div>'; $("mqK").innerHTML = ""; $("mqCh").innerHTML = ""; $("mqGo").textContent = "⬇ Download MOQ file · 0"; $("mqGo").disabled = true;
    tick = {}; mq = {}; q = ""; $("mqQ").value = ""; view = "need";
    load(a).then(function (c) { rows = c.rows; token = c.token; if (!rows.some(function (r) { return r.rec > 1; })) view = "all"; draw(); })
      .catch(function (e) { $("mqS").innerHTML = '<div class="mq-empty">Could not load: ' + esc(e.message || e) + "</div>"; });
  }
  window.aikmMoqOpen = open;
  function place() {
    if ($("moqOpen")) return true;
    var ref = $("nlOpen") || $("aaOpen"); if (!ref || !ref.parentNode) return false;
    var b = document.createElement("button"); b.type = "button"; b.id = "moqOpen"; b.className = ref.className; b.title = "Make Amazon's minimum order quantity (MOQ) file";
    b.textContent = "MOQ file"; b.onclick = open;
    ref.parentNode.insertBefore(b, ref.nextSibling); return true;
  }
  var n = 0, iv = setInterval(function () { if (place() || ++n > 120) clearInterval(iv); }, 1000);
})();
