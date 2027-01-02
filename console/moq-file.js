/* ===== MOQ FILE (owner 19 Dec 2026, Amazon's "minimum order quantity" template; rebuilt 2 Jan 2027). There is NO API for MOQ, so the tool fills the file.
   Amazon India's MOQ rules (Seller Forums moderators, checked 2 Jan 2027): Easy Ship / FBA / Seller Flex only, NOT Self-Ship; free delivery is compulsory
   (buyer shipping becomes Rs 0); price up to Rs 500; MOQ 1-12; price x MOQ up to Rs 1,000; applied in up to 2 business days.
   So everything here is worked out with FREE DELIVERY: NEW PRICE = price now + buyer shipping / MOQ (rounded up; raised further only if
   needed for the Rs 20 target, never above MRP or today's price + shipping), profit(MOQ) = MOQ x (new price - cost - fees)
   - Easy Ship fee of the whole parcel (weight x MOQ, incl. 18% GST). Suggested MOQ = fewest units (2-12) that earn Rs 20 within MRP and Amazon's limits.
   Buyer shipping = listingIndex e - p + c + k + fp (what the robot counted). Easy Ship / Self-ship tag = this account's loaded orders (spapiOrdersRaw).
   Search looks in ALL listings whatever chip is open. File "MOQ <account> <date>.xlsx" = Amazon's template (console/assets/moq-template.xlsx), price = price NOW.
   Upload: Seller Central -> Growth -> Minimum Order Quantity. Firebase: 1 main read (listingIndex/<acct>) + 1 SP-API read (ourSellers) per open,
   cached 5 min. 0 writes. Loaded by the block "aikmMoqJs" in amazon-name-search.js. ===== */
(function () {
  if (window.__aikmMoq) return; window.__aikmMoq = true;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var acct = function () { return typeof spapiCurrentAccount !== "undefined" ? spapiCurrentAccount : "praso"; };
  var ACC = { praso: "Praso", sastastore: "Sasta Store", vishal: "Vishal E-Commerce", munda: "Ecommerce Munda", aikm: "AIKM Pharma" };
  var MAXV = 1000, MAXP = 500, TARGET = 20, cache = {}, rows = [], off = [], view = "need", q = "", tick = {}, mq = {}, token = "";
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
    ".mq-warn{margin:12px 24px 0;padding:10px 14px;border:1px solid #EBD9A8;background:#FFF8E6;border-radius:10px;font-size:12.5px;line-height:1.55;color:#5B4310}" +
    ".mq-tag{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:6px;font:600 10.5px Inter,sans-serif}.mq-up{font-size:10.5px;color:#7A5B17;margin-top:3px}" +
    ".mq-c.dim{opacity:.55}" +
    ".mq-foot{padding:10px 24px;border-top:1px solid #EFE9DB;background:#fff;font-size:12px;color:#4B5563;line-height:1.6}" +
    ".mq-empty{padding:50px;text-align:center;color:#8B909B}" +
    ".mq-toast{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);background:#0F1E35;color:#fff;padding:10px 16px;border-radius:9px;font:600 13px Inter,sans-serif;z-index:2000}.mq-toast.bad{background:#B42318}";
  document.head.appendChild(css);
  function toast(t, bad) { var d = document.createElement("div"); d.className = "mq-toast" + (bad ? " bad" : ""); d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 4200); }

  // ---- free-delivery maths (same fee tables as spapi-sync.js) ----
  var esFee = function (kg) { var n = Math.max(kg || 0.5, 0.5); return (n <= 0.5 ? 55 : n <= 1 ? 75 : n <= 2 ? 112 : n <= 5 ? 112 + 34 * Math.ceil(n - 2) : 214 + 18 * Math.ceil(n - 5)) * 1.18; };
  var closeES = function (p) { return p <= 300 ? 2 : p <= 500 ? 23 : p <= 1000 ? 48 : 79; };
  var closeSS = function (p) { return p <= 250 ? 20 : p <= 500 ? 26 : p <= 1000 ? 51 : 61; };
  function kgFromFee(k, self) { if (!(k > 0)) return 0.5; if (self) return k <= 40 ? 0.5 : 1 + (k - 40) / 30; return k <= 55 ? 0.5 : k <= 75 ? 1 : k <= 112 ? 2 : k <= 214 ? 2 + (k - 112) / 34 : 5 + (k - 214) / 18; }
  function maths(r, v, self) {
    r.c = v.c != null ? +v.c : null; r.mrp = +v.m > 0 ? +v.m : null;
    var s = r.e != null && r.c != null ? Math.round(r.e - r.p + r.c + (+v.k || 0) + (+v.fp || 0)) : (self ? 74 : 80);
    r.ship = Math.max(0, s);
    var ref = Math.max(0, (+v.fp || 0) / 1.18 - (self ? closeSS(r.p) : closeES(r.p))) / r.p;      // referral share of the fee
    var known = r.c != null && r.e != null, prof = function (n, P) { return Math.round(n * (P - r.c - (ref * P + closeES(P)) * 1.18) - esFee(r.kg * n)); }, memo = {};
    // new price = shipping added back; if that earns under the target, raised until it does (never above MRP / what the buyer pays per unit today)
    r.priceAt = function (n) { if (!(n > 1)) return Math.round(r.p); if (memo[n]) return memo[n];
      var P = Math.ceil(r.p + r.ship / n), top = Math.min(r.mrp || 1e9, r.p + r.ship, MAXP, Math.floor(MAXV / n));
      if (known) for (var x = P; x <= top; x++) if (prof(n, x) >= TARGET) { P = x; break; }
      return memo[n] = P; };
    r.profAt = function (n) { return !known || !(n >= 1) ? null : n === 1 ? r.e : prof(n, r.priceAt(n)); };
    r.err = function (n) {
      if (!(n >= 1 && n <= 12 && n === Math.floor(n))) return "1 to 12 only"; if (n === 1) return "";
      var P = r.priceAt(n); if (P > MAXP) return "price above ₹500"; if (P * n > MAXV) return "₹" + P * n + " > ₹1,000";
      if (r.mrp && P > r.mrp) return "₹" + P + " is above MRP ₹" + Math.round(r.mrp); return ""; };
    r.rec = null; for (var n = 2; n <= 12; n++) if (!r.err(n) && r.profAt(n) != null && r.profAt(n) >= TARGET) { r.rec = n; break; }
    r.need = r.e != null && r.e < TARGET && r.rec != null;
  }
  // how this account's loaded orders of the product were shipped: [Easy Ship, Self-ship]
  function shipTags() {
    var out = {}; try { (typeof spapiOrdersRaw !== "undefined" && spapiOrdersRaw || []).forEach(function (o) {
      if (!o || o.isCanceled || /afn/i.test(o.fulfillmentChannel || "") || !/shipped/i.test(o.status || "") || /unshipped/i.test(o.status || "")) return;
      (o.items || []).forEach(function (it) { if (it && it.asin) { var x = out[it.asin] || (out[it.asin] = [0, 0]); x[o.isEasyShip ? 0 : 1]++; } }); }); } catch (e) {}
    return out;
  }
  function kgMap() { var m = {}; try { (typeof spapiInventoryRaw !== "undefined" && spapiInventoryRaw || []).forEach(function (i) { if (i && i.sku && +i.weightKg > 0) m[i.sku] = +i.weightKg; }); } catch (e) {} return m; }

  function load(a) {
    var c = cache[a]; if (c && Date.now() - c.at < 3e5) return Promise.resolve(c);
    var sp = typeof fbDbSpapi !== "undefined" ? fbDbSpapi : null;
    return Promise.all([
      fbDb.collection("listingIndex").doc(a).get(),
      sp ? sp.collection("spapiSnapshots").doc("ourSellers").get().catch(function () { return null; }) : Promise.resolve(null)
    ]).then(function (r) {
      var d = r[0].exists ? r[0].data() : {}, nx = {}; try { nx = JSON.parse(d.nx || "{}"); } catch (e) {}
      var ids = (r[1] && r[1].exists && r[1].data().ids) || {};
      var list = [], hid = [], self = a === "sastastore", kgs = kgMap(), tg = shipTags();
      Object.keys(d.skus || {}).forEach(function (sku) {
        var v = d.skus[sku] || {}, n = nx[sku] || [];
        if (!v.a) return;
        var why = n[3] ? "FBA listing - set its MOQ on Amazon's own page" : !((v.q || 0) > 0) ? "out of stock" : !(v.p > 0) ? "no price saved" : "";
        if (why) { hid.push({ sku: sku, asin: v.a, name: n[2] || "", why: why }); return; }
        var r = { sku: sku, asin: v.a, name: n[2] || "", p: +v.p, e: v.e != null ? +v.e : null, kg: kgs[sku] || kgFromFee(+v.k, self), sh: tg[v.a] || null };
        maths(r, v, self); list.push(r);
      });
      list.sort(function (x, y) { return (y.need ? 1 : 0) - (x.need ? 1 : 0) || (x.e == null) - (y.e == null) || (x.e || 0) - (y.e || 0); });
      cache[a] = { at: Date.now(), rows: list, off: hid, token: ids[a] || "" };
      return cache[a];
    });
  }
  var mqOf = function (r) { return mq[r.sku] != null ? mq[r.sku] : (r.rec || 1); };
  var errOf = function (r, v) { return r.err(v); };
  var selfOnly = function (r) { return !!r.sh && !r.sh[0] && r.sh[1] > 0; };
  var hit = function (r) { var t = (r.name + " " + r.sku + " " + r.asin).toLowerCase(); return q.toLowerCase().split(/\s+/).every(function (x) { return t.indexOf(x) >= 0; }); };
  function shown() {
    var L = rows;
    if (q) return L.filter(hit);                                             // search = ALL listings, whatever chip is open
    if (view === "need") L = L.filter(function (r) { return r.need; });
    if (view === "nocost") L = L.filter(function (r) { return r.e == null; });
    if (view === "picked") L = L.filter(function (r) { return tick[r.sku]; });
    return L;
  }
  function draw() {
    var L = shown(), need = rows.filter(function (r) { return r.need; }).length, nT = Object.keys(tick).filter(function (k) { return tick[k]; }).length;
    var bad = rows.filter(function (r) { return tick[r.sku] && errOf(r, mqOf(r)); }).length;
    $("mqK").innerHTML = "<div><b>" + rows.length + "</b><span>In-stock listings (not FBA)</span></div><div><b>" + need + "</b><span>Earn under ₹" + TARGET + " now → MOQ suggested</span></div>" +
      "<div><b>" + rows.filter(function (r) { return r.e == null; }).length + "</b><span>No cost mapped (no suggestion)</span></div><div><b>" + nT + "</b><span>Ticked for the file</span></div>";
    var ch = function (k, t, n) { return '<button type="button" class="mq-c' + (q ? " dim" : view === k ? " on" : "") + '" data-v="' + k + '">' + t + " <i>" + n + "</i></button>"; };
    $("mqCh").innerHTML = ch("need", "MOQ suggested", need) + ch("all", "All listings", rows.length) + ch("nocost", "No cost", rows.filter(function (r) { return r.e == null; }).length) + ch("picked", "Ticked", nT);
    var go = $("mqGo"); go.textContent = "⬇ Download MOQ file · " + nT; go.disabled = !nT || !!bad; go.title = bad ? bad + " ticked row(s) break the rules (red) - fix or untick" : "";
    if (!rows.length) { $("mqS").innerHTML = '<div class="mq-empty">No in-stock listings found for this account yet.</div>'; return; }
    var nS = rows.filter(function (r) { return tick[r.sku] && selfOnly(r); }).length;
    $("mqW").innerHTML = "<b>MOQ works only on Easy Ship, FBA and Seller Flex. Self-Ship products don't qualify.</b> Delivery becomes free, so change the price to the <b>New price</b> as soon as the MOQ is active." +
      (nS ? ' <b style="color:#B42318">' + nS + " ticked product" + (nS > 1 ? "s were" : " was") + " only sent by Self-ship so far. Amazon may reject " + (nS > 1 ? "them" : "it") + ".</b>" : "");
    var no = "Nothing in this view.";
    if (q && !L.length) { var h = off.filter(hit); no = h.length ? h.slice(0, 5).map(function (r) { return "<b>" + esc(r.asin) + "</b> · " + esc(r.sku) + ": " + esc(r.why); }).join("<br>") : "“" + esc(q) + "” is not in this account. Check the account at the top of the page."; }
    var all = L.length && L.every(function (r) { return tick[r.sku]; });
    $("mqS").innerHTML = '<table class="mq-tb"><colgroup><col style="width:46px"><col><col style="width:105px"><col style="width:105px"><col style="width:115px"><col style="width:120px"><col style="width:140px"><col style="width:130px"></colgroup>' +
      '<thead><tr><th><input type="checkbox" id="mqAll"' + (all ? " checked" : "") + '></th><th>Product</th><th>Price now</th><th>Profit now</th><th>Suggested MOQ</th><th>MOQ to set</th><th>New price</th><th>Profit at MOQ</th></tr></thead><tbody>' +
      (L.length ? L.slice(0, 500).map(function (r) {
        var v = mqOf(r), er = errOf(r, v), pa = r.profAt(v), np = r.priceAt(v);
        var sh = !r.sh ? "" : r.sh[0] ? '<span class="mq-tag mq-grn">Easy Ship</span>' : '<span class="mq-tag mq-red">Self-ship</span>';
        var pp = function (x) { return x == null ? '<span class="mq-pl mq-gry">no cost</span>' : '<span class="mq-pl ' + (x < 0 ? "mq-red" : x < TARGET ? "mq-gld" : "mq-grn") + '">' + (x < 0 ? "−₹" + Math.abs(x) : "₹" + x) + "</span>"; };
        return '<tr data-s="' + esc(r.sku) + '"' + (tick[r.sku] && er ? ' class="bad"' : "") + '><td><input type="checkbox" data-t' + (tick[r.sku] ? " checked" : "") + "></td>" +
          '<td><div class="mq-nm" title="' + esc(r.name) + '">' + esc(r.name || r.asin) + '</div><div class="mq-sk">' + esc(r.sku) + ' · <a href="https://www.amazon.in/dp/' + esc(r.asin) + '" target="_blank" rel="noopener">' + esc(r.asin) + "</a>" + sh + "</div></td>" +
          "<td><b>₹" + Math.round(r.p) + '</b><div class="mq-n">+ ₹' + r.ship + " shipping</div></td><td>" + pp(r.e) + "</td>" +
          "<td>" + (r.rec == null ? '<span class="mq-pl mq-gry">—</span>' : '<span class="mq-pl ' + (r.need ? "mq-gld" : "mq-gry") + '">' + r.rec + " units</span>") + "</td>" +
          '<td><input class="mq-in' + (er ? " err" : "") + '" type="number" min="1" max="12" step="1" value="' + v + '" data-m>' + (er ? '<div class="mq-e">' + er + "</div>" : '<div class="mq-n">order ₹' + np * v + "</div>") + "</td>" +
          "<td>" + (v > 1 ? "<b>₹" + np + '</b><div class="mq-up">free delivery</div>' : '<span class="mq-n">no change</span>') + "</td>" +
          "<td>" + pp(pa) + "</td></tr>";
      }).join("") : '<tr><td colspan="8" class="mq-empty">' + no + "</td></tr>") + "</tbody></table>" +
      (L.length > 500 ? '<div class="mq-empty" style="padding:12px">Showing 500 of ' + L.length + " — use search.</div>" : "");
  }
  function shell() {
    if ($("mqOv")) return;
    var ov = document.createElement("div"); ov.id = "mqOv"; ov.className = "mq-ov";
    ov.innerHTML = '<div class="mq-box"><div class="mq-h"><div><h3 id="mqTitle">Minimum order quantity (MOQ) file</h3><div class="s">Tick products, check the MOQ and the new price, then download the file. Amazon\'s rules: 1 to 12 units, price up to ₹500, price × MOQ up to ₹1,000. ' +
      'Suggested MOQ = fewest units per order that earn ₹' + TARGET + ' with free delivery (estimate).</div></div><button type="button" class="mq-x" id="mqX">×</button></div>' +
      '<div class="mq-k" id="mqK"></div><div class="mq-warn" id="mqW"></div><div class="mq-t"><input class="mq-q" id="mqQ" placeholder="Search product, SKU or ASIN"><span id="mqCh"></span>' +
      '<button type="button" class="mq-c" id="mqTickS">Tick all suggested</button><button type="button" class="mq-c" id="mqClr">Clear ticks</button><button type="button" class="mq-go" id="mqGo"></button></div>' +
      '<div class="mq-s" id="mqS"></div><div class="mq-foot"><b>How to upload:</b> Seller Central → <b>Growth → Minimum Order Quantity</b> → click "Download your MOQ Eligible offers" to see which products Amazon allows → upload this file there. ' +
      'If Amazon does not accept it, copy the MOQ numbers into Amazon\'s own file. It can take up to 2 business days. Then set the New price.</div></div>';
    document.body.appendChild(ov);
    ov.addEventListener("click", function (e) {
      if (e.target === ov || e.target.closest("#mqX")) { ov.style.display = "none"; return; }
      var c = e.target.closest("[data-v]"); if (c) { view = c.dataset.v; q = ""; $("mqQ").value = ""; draw(); return; }
      if (e.target.closest("#mqTickS")) { rows.forEach(function (r) { if (r.need) tick[r.sku] = true; }); draw(); return; }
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
      toast("✓ " + pick.length + " listings in " + name + " — upload it in Growth → Minimum Order Quantity");
    }).catch(function (e) { toast("Could not make the file: " + (e.message || e), true); }).then(function () { draw(); });
  }
  function open() {
    shell(); var a = acct(); $("mqOv").style.display = "flex"; $("mqTitle").textContent = "Minimum order quantity (MOQ) file · " + (ACC[a] || a);
    $("mqS").innerHTML = '<div class="mq-empty">Loading listings…</div>'; $("mqK").innerHTML = ""; $("mqCh").innerHTML = ""; $("mqW").textContent = "Amazon allows MOQ on Easy Ship, FBA and Seller Flex only, not Self-Ship."; $("mqGo").textContent = "⬇ Download MOQ file · 0"; $("mqGo").disabled = true;
    tick = {}; mq = {}; q = ""; $("mqQ").value = ""; view = "need";
    load(a).then(function (c) { rows = c.rows; off = c.off; token = c.token; if (!rows.some(function (r) { return r.need; })) view = "all"; draw(); })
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
