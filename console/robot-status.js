/* ===== AIKM ROBOT STATUS (owner 8 Dec 2026: "an option that shows what was sent to the robot and what the robot has updated - exact status") =====
   Header button "Robot status" on the Amazon page. One list per account of every request sent from the tool:
   price · MRP · GST/HSN · stock · max qty · delete listing · Add ASIN · new listing, with its exact step:
   Waiting for robot -> Sent to Amazon (checking) -> Live on Amazon / Done, or Failed + Amazon's reason / Needs your action.
   Data: robot log spapiSnapshots/<acct>_actLog (spapi-sync.js flushActLog, every step the robot wrote, last 7 days) + the requests still
   waiting (status "pending") read from each request list of this account. Firebase: ~10 reads + 1 per waiting request per open
   (cached 2 min), 0 writes. Loaded by the block at the end of console/amazon-name-search.js (aikmRobotStatusJs). ===== */
(function () {
  if (window.__aikmRobotStatus) return; window.__aikmRobotStatus = true;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var sdb = function () { return typeof fbDbSpapi !== "undefined" ? fbDbSpapi : null; };
  var mdb = function () { return typeof fbDb !== "undefined" ? fbDb : null; };
  var acct = function () { try { return spapiCurrentAccount; } catch (e) { return "praso"; } };
  var TYPES = {
    price: ["Price", "spapiPriceUpdates", ["s", "m"]], mrp: ["MRP", "spapiMrpUpdates", ["m"]], gst: ["GST / HSN", "spapiHsnUpdates", ["m"]],
    stock: ["Stock", "spapiStockUpdates", ["s"]], maxqty: ["Max / order", "spapiMaxQtyUpdates", ["s"]], delete: ["Delete listing", "spapiListingDeletions", ["m"]],
    addasin: ["Add ASIN", "spapiAddAsin", ["s"]], newlisting: ["New listing", "spapiNewListingRequests", ["s"]]
  };
  var DATA = {}, busy = null, fType = "", fSt = "", q = "", shown = 150;

  var css = document.createElement("style");
  css.textContent =
    "#rsOpen b{margin-left:6px;background:#B42318;color:#fff;border-radius:10px;padding:0 7px;font-size:11.5px}" +
    ".rs-ov{position:fixed;inset:0;background:rgba(15,30,53,.5);z-index:1500;display:none;align-items:center;justify-content:center;padding:16px}" +
    ".rs-box{background:#fff;border-radius:16px;width:min(1320px,98vw);height:min(900px,94vh);display:flex;flex-direction:column;overflow:hidden;border-top:3px solid #C9A24B;box-shadow:0 24px 70px rgba(15,30,53,.3);font-family:Inter,sans-serif}" +
    ".rs-head{display:flex;align-items:flex-start;gap:14px;padding:18px 22px 10px}.rs-head h3{font:600 18px Lexend,sans-serif;margin:4px 0 0;color:#14213D}" +
    ".rs-k{font:600 10.5px Lexend,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#B08A36}.rs-sub{font-size:12.5px;color:#6B7280;margin-top:4px;line-height:1.5}" +
    ".rs-x{all:unset;cursor:pointer;margin-left:auto;width:34px;height:34px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:20px;color:#4A5468}.rs-x:hover{background:#FBF9F4}" +
    ".rs-kpi{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;padding:4px 22px 12px}" +
    ".rs-kc{all:unset;cursor:pointer;border:1px solid #E7E1D3;border-radius:12px;padding:10px 14px;background:#fff}.rs-kc.on{border-color:#0F1E35;box-shadow:inset 0 0 0 1px #0F1E35}" +
    ".rs-kc span{display:block;font:600 11px Inter,sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#8B909B}.rs-kc b{display:block;font:600 22px Lexend,sans-serif;margin-top:2px;color:#14213D}" +
    ".rs-kc.w b{color:#A86A12}.rs-kc.s b{color:#1F4E8C}.rs-kc.l b{color:#137A47}.rs-kc.f b{color:#B42318}.rs-kc.a b{color:#8A5A00}" +
    ".rs-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 22px;border-top:1px solid #F0ECE2;border-bottom:1px solid #F0ECE2;background:#FBF9F4}" +
    ".rs-chip{all:unset;cursor:pointer;font:600 12.5px Inter,sans-serif;padding:7px 12px;border-radius:999px;border:1px solid #E7E1D3;background:#fff;color:#4A5468}.rs-chip.on{background:#0F1E35;border-color:#0F1E35;color:#fff}" +
    ".rs-chip b{margin-left:5px;color:#A86A12}.rs-chip.on b{color:#fff}" +
    ".rs-q{height:34px;border:1px solid #E7E1D3;border-radius:9px;padding:0 12px;font:13px Inter,sans-serif;width:230px;outline:none;margin-left:auto}.rs-q:focus{border-color:#C9A24B}" +
    ".rs-rf{all:unset;cursor:pointer;font:600 12.5px Inter,sans-serif;padding:8px 14px;border-radius:9px;background:#0F1E35;color:#fff}" +
    ".rs-scroll{flex:1;overflow:auto}.rs-t{width:100%;border-collapse:separate;border-spacing:0;font-size:13.5px}" +
    ".rs-t th{position:sticky;top:0;background:#fff;text-align:left;font:600 11px Inter,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#8B909B;padding:10px 14px;border-bottom:1px solid #E7E1D3;white-space:nowrap;z-index:1}" +
    ".rs-t td{padding:11px 14px;border-bottom:1px solid #F0ECE2;vertical-align:top;color:#14213D}.rs-t tr:hover td{background:#FCFAF5}" +
    ".rs-nm{font-weight:600;max-width:380px;line-height:1.35}.rs-s{font-size:11.5px;color:#8B909B;margin-top:3px;font-family:ui-monospace,Menlo,monospace}" +
    ".rs-ty{display:inline-block;font-size:11.5px;font-weight:700;border-radius:6px;padding:2px 8px;background:#F6EEDB;color:#8A6A1F;white-space:nowrap}" +
    ".rs-ch{font-weight:600;white-space:nowrap}.rs-ch i{font-style:normal;color:#8B909B;font-weight:500;text-decoration:line-through;margin-right:6px}" +
    ".rs-p{display:inline-block;font-size:12px;font-weight:700;border-radius:999px;padding:3px 10px;white-space:nowrap}" +
    ".rs-p.w{background:#FFF4DF;color:#8A5A00}.rs-p.s{background:#E7F0FB;color:#1F4E8C}.rs-p.l{background:#E3F4EA;color:#137A47}.rs-p.f{background:#FEE4E2;color:#B42318}.rs-p.a{background:#FFF0D6;color:#8A5A00}" +
    ".rs-er{font-size:12px;color:#B42318;margin-top:5px;max-width:360px;line-height:1.4}.rs-hi{font-size:11.5px;color:#6B7280;margin-top:5px;line-height:1.5}" +
    ".rs-tm{white-space:nowrap;font-size:12.5px}.rs-tm small{display:block;color:#8B909B;font-size:11.5px}" +
    ".rs-empty{padding:70px 20px;text-align:center;color:#8B909B}.rs-more{all:unset;cursor:pointer;display:block;margin:14px auto;font:600 12.5px Inter,sans-serif;padding:8px 16px;border-radius:9px;border:1px solid #E7E1D3}";
  document.head.appendChild(css);

  var ms = function (v) { return v && v.toMillis ? v.toMillis() : typeof v === "number" ? v : v && v.seconds ? v.seconds * 1000 : v ? Date.parse(v) || 0 : 0; };
  function when(t) {
    if (!t) return "";
    var d = new Date(t), now = new Date(), m = Math.round((Date.now() - t) / 60000);
    var hm = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
    var day = d.toDateString() === now.toDateString() ? "Today" : d.getDate() + " " + d.toLocaleString("en-US", { month: "short" });
    return day + ", " + hm + '<small>' + (m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " d ago") + "</small>";
  }
  /* status of one request -> [group, label]   groups: w waiting · s sent (checking) · l live / done · f failed · a needs your action */
  function stateOf(type, st) {
    if (st === "pending") return ["w", "Waiting for robot"];
    if (st === "live") return ["l", type === "price" || type === "mrp" ? "Live on Amazon ✓" : "Done ✓"];
    if (st === "not_live") return ["f", "Sent, but Amazon still shows the old value"];
    if (st === "applied") return (type === "price" || type === "mrp") ? ["s", "Sent to Amazon · checking"] : type === "gst" ? ["l", "Sent to Amazon ✓"] : ["l", "Done ✓"];
    if (st === "failed" || st === "error") return ["f", "Failed"];
    if (/^needs_|^checked$/.test(st)) return ["a", { needs_price: "Needs a sale price", needs_cost: "Needs a cost / mapping", needs_info: "Amazon needs more details", needs_mrp: "Needs MRP", checked: "Checked - press Create" }[st] || st];
    if (st === "brand_not_approved") return ["a", "Brand not approved on this account"];
    if (st === "submitted") return ["s", "Sent to Amazon · waiting for ASIN"];
    if (/^(deleted|done|listed|exists|flagged_for_manual_action)$/.test(st)) return st === "exists" ? ["a", "Already on Amazon - use Add ASIN"] : st === "flagged_for_manual_action" ? ["a", "Do it by hand"] : ["l", st === "deleted" ? "Deleted ✓" : "Done ✓"];
    return ["s", st];
  }
  function change(type, d) {
    var r = "₹";
    if (type === "price") return (d.oldPrice ? "<i>" + r + d.oldPrice + "</i>" : "") + (d.newPrice != null ? r + d.newPrice : "");
    if (type === "mrp") return (d.oldMrp ? "<i>" + r + d.oldMrp + "</i>" : "") + (d.newMrp != null ? "MRP " + r + d.newMrp : d.mrp != null ? "MRP " + r + d.mrp : "");
    if (type === "gst") return [d.gst != null ? "GST " + d.gst + "%" : "", d.taxCode ? esc(d.taxCode) : "", d.hsnCode || d.hsn ? "HSN " + esc(d.hsnCode || d.hsn) : ""].filter(Boolean).join(" · ");
    if (type === "stock") return d.qty != null ? (+d.qty < 0 ? "Back to auto" : d.qty + " in stock") : "";
    if (type === "maxqty") return d.maxQty != null ? (+d.maxQty ? "Max " + d.maxQty + " per order" : "No limit") : "";
    if (type === "delete") return "Delete";
    if (type === "addasin") return d.wantPrice ? "List at " + r + d.wantPrice : "List";
    if (type === "newlisting") return d.price ? "New product at " + r + d.price : "New product";
    return "";
  }
  var SRC = { "inventory-tab": "Inventory tab", "loss-list": "In loss list", nightly: "Robot (night fix)", "relist-gone": "Robot (relist)", "bulk-drop-1": "Bulk price", "duplicate-cross-account": "Duplicate ASINs" };

  function nameOf(sku, asin) {
    try { var r = (spapiInventoryRaw || []).find(function (x) { return (sku && x.sku === sku) || (!sku && asin && x.asin === asin); }); return r ? (r.name || r.itemName || "") : ""; } catch (e) { return ""; }
  }
  function load(force) {
    var a = acct(), c = DATA[a];
    if (!force && c && Date.now() - c.at < 2 * 60e3) return Promise.resolve(c);
    if (busy) return busy;
    var S = sdb(), M = mdb(); if (!S) return Promise.reject(new Error("Not connected yet - wait a few seconds"));
    var jobs = [S.collection("spapiSnapshots").doc(a + "_actLog").get().then(function (d) { var j = []; try { j = JSON.parse((d.exists && d.data().j) || "[]"); } catch (e) {} return { log: j, at: d.exists ? d.data().at : 0 }; })];
    Object.keys(TYPES).forEach(function (t) {
      TYPES[t][2].forEach(function (w) { var D = w === "s" ? S : M; if (!D) return;
        jobs.push(D.collection(TYPES[t][1]).where("account", "==", a).where("status", "==", "pending").limit(400).get()
          .then(function (s) { return { t: t, docs: s.docs.map(function (x) { return [x.id, x.data()]; }) }; }).catch(function () { return { t: t, docs: [] }; }));
      });
    });
    busy = Promise.all(jobs).then(function (res) {
      var rows = {}, logAt = res[0].at;
      // 1) every step the robot wrote (oldest first) -> one row per request, history kept
      res[0].log.forEach(function (e) {
        var t = e[0], type = e[1], id = e[2], st = e[3], err = e[4], det = e[5] || {}, k = type + "|" + id;
        var r = rows[k] || (rows[k] = { type: type, id: id, d: {}, hist: [], rq: 0 });
        Object.assign(r.d, det); if (det.requestedAt) r.rq = det.requestedAt;
        if (r.st === st && r.hist.length && st !== "failed") return;
        r.hist.push([t, st]); r.st = st; r.t = t; r.err = st === "failed" || st === "not_live" ? err : (st === "live" ? "" : err || r.err || "");
        if (st === "pending" && (!r.rq || t < r.rq)) r.rq = r.rq || t;
      });
      // 2) requests still waiting: newer than the robot's last step -> "Waiting for robot"
      res.slice(1).forEach(function (g) {
        g.docs.forEach(function (x) {
          var id = x[0], v = x[1], k = g.t + "|" + id, rq = ms(v.requestedAt) || ms(v.createdAt) || ms(v.at) || 0, r = rows[k];
          if (g.t === "price" && /^robot_/.test(id)) return;
          if (r && r.t && rq && r.t > rq && r.st !== "pending") return;   // robot already handled this exact request
          r = rows[k] = r || { type: g.t, id: id, d: {}, hist: [], rq: 0 };
          ["sku", "asin", "barcode", "name", "title", "source", "oldPrice", "newPrice", "wantPrice", "mrp", "newMrp", "oldMrp", "taxCode", "hsnCode", "hsn", "gst", "qty", "maxQty", "price"]
            .forEach(function (key) { if (v[key] != null && v[key] !== "") r.d[key] = v[key]; });
          r.st = "pending"; r.rq = rq || r.rq; r.t = rq || r.t; r.err = ""; r.hist.push([rq, "pending"]);
        });
      });
      var list = Object.keys(rows).map(function (k) { var r = rows[k]; r.g = stateOf(r.type, r.st); r.sku = r.d.sku || ""; r.asin = r.d.asin || ""; r.name = r.d.name || r.d.title || nameOf(r.sku, r.asin); return r; })
        .sort(function (x, y) { return (y.t || 0) - (x.t || 0); });
      busy = null; DATA[a] = { list: list, at: Date.now(), logAt: logAt }; return DATA[a];
    }, function (e) { busy = null; throw e; });
    return busy;
  }

  function place(b) {
    var ref = $("rlOpen") || $("psOpen") || $("atOpen") || $("aaOpen");
    if (b && ref && ref.parentNode && !(b.parentNode && b.parentNode.classList && b.parentNode.classList.contains("smn-p")) && (b.parentNode !== ref.parentNode || b.previousSibling !== ref)) ref.parentNode.insertBefore(b, ref.nextSibling);
  }
  function btn() {
    var b = $("rsOpen"); if (b) { place(b); return b; }
    var ref = $("rlOpen") || $("psOpen") || $("aaOpen"); if (!ref || !ref.parentNode) return null;
    b = document.createElement("button"); b.type = "button"; b.id = "rsOpen"; b.className = ref.className || "aa-open";
    b.title = "Robot status: what you sent to the robot (price, MRP, GST/HSN, stock, delete, Add ASIN...) and what it has done on Amazon";
    b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg><span>Robot status</span>';
    b.onclick = open; ref.parentNode.insertBefore(b, ref.nextSibling); place(b); return b;
  }
  function badge() {
    var b = btn(); if (!b) return; var c = DATA[acct()], n = c ? c.list.filter(function (r) { return r.g[0] === "f"; }).length : 0, x = b.querySelector("b");
    if (n) { if (!x) { x = document.createElement("b"); b.appendChild(x); } if (x.textContent !== String(n)) x.textContent = n; b.title = n + " request(s) failed in the last 7 days - click for the reasons"; }
    else if (x) x.remove();
  }
  function overlay() {
    var o = $("rsOv"); if (o) return o;
    document.body.insertAdjacentHTML("beforeend", '<div class="rs-ov" id="rsOv"><div class="rs-box"><div class="rs-head"><div><div class="rs-k" id="rsAcc">Robot status</div><h3>What you sent to the robot, and what it did</h3>' +
      '<div class="rs-sub" id="rsSub">Every price, MRP, GST/HSN, stock, max-order, delete, Add ASIN and new-listing request of this account (last 7 days). The robot runs about every 15 minutes.</div></div>' +
      '<div style="display:flex;gap:8px;align-items:flex-start"><button type="button" id="rsRl" title="Price / stock / relist changes the robot made by itself" style="height:34px;padding:0 14px;border-radius:9px;border:1px solid #E3C47A;background:#FBF6EA;color:#0F1E35;font:600 13px Inter,sans-serif;cursor:pointer;white-space:nowrap">Robot\'s own changes →</button><button type="button" class="rs-x" id="rsX" title="Close (Esc)">×</button></div></div><div class="rs-kpi" id="rsKpi"></div><div class="rs-bar" id="rsBar"></div><div class="rs-scroll" id="rsBody"></div></div></div>');
    o = $("rsOv");
    o.addEventListener("click", function (e) {
      if (e.target === o || e.target.closest("#rsX")) { o.style.display = "none"; return; }
      if (e.target.closest("#rsRl")) { o.style.display = "none"; var rl = $("rlOpen"); if (rl) rl.click(); return; }   // owner 15 Dec 2026: "Robot changes" button merged in here
      var c = e.target.closest("[data-st]"); if (c) { fSt = fSt === c.dataset.st ? "" : c.dataset.st; shown = 150; draw(); return; }
      c = e.target.closest("[data-ty]"); if (c) { fType = c.dataset.ty; shown = 150; draw(); return; }
      if (e.target.closest("#rsMore")) { shown += 150; drawBody(); return; }
      if (e.target.closest("#rsRf")) { $("rsBody").innerHTML = '<div class="rs-empty">Loading…</div>'; load(true).then(function () { draw(); badge(); }, fail); }
    });
    o.addEventListener("input", function (e) { if (e.target.id === "rsQ") { q = e.target.value; shown = 150; drawBody(); } });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && o.style.display === "flex") o.style.display = "none"; });
    return o;
  }
  function fail(e) { $("rsBody").innerHTML = '<div class="rs-empty">Could not load: ' + esc(e && e.message || e) + "</div>"; }
  function filtered(skipSt) {
    var c = DATA[acct()], s = q.trim().toLowerCase(); if (!c) return [];
    return c.list.filter(function (r) { return (!fType || r.type === fType) && (skipSt || !fSt || r.g[0] === fSt) &&
      (!s || (r.name + " " + r.sku + " " + r.asin + " " + r.id).toLowerCase().indexOf(s) >= 0); });
  }
  function draw() {
    var c = DATA[acct()]; if (!c) return;
    var nm = acct(); try { nm = (SPAPI_ACCOUNTS.find(function (a) { return a.label === acct(); }) || {}).name || nm; } catch (e) {}
    $("rsAcc").textContent = nm + " · robot status";
    $("rsSub").innerHTML = "Every price, MRP, GST/HSN, stock, max-order, delete, Add ASIN and new-listing request of this account (last 7 days). The robot runs about every 15 minutes" +
      (c.logAt ? " · last robot step saved " + when(c.logAt).replace(/<small>/, " (").replace("</small>", ")") : "") + ".";
    var base = filtered(true), cnt = { w: 0, s: 0, l: 0, f: 0, a: 0 }; base.forEach(function (r) { cnt[r.g[0]]++; });
    $("rsKpi").innerHTML = [["w", "Waiting for robot"], ["s", "Sent · checking"], ["l", "Live / done"], ["f", "Failed"], ["a", "Needs your action"]].map(function (k) {
      return '<button type="button" class="rs-kc ' + k[0] + (fSt === k[0] ? " on" : "") + '" data-st="' + k[0] + '"><span>' + k[1] + "</span><b>" + cnt[k[0]] + "</b></button>"; }).join("");
    var tc = {}; c.list.forEach(function (r) { tc[r.type] = (tc[r.type] || 0) + 1; });
    $("rsBar").innerHTML = '<button type="button" class="rs-chip' + (!fType ? " on" : "") + '" data-ty="">All<b>' + c.list.length + "</b></button>" +
      Object.keys(TYPES).filter(function (t) { return tc[t]; }).map(function (t) { return '<button type="button" class="rs-chip' + (fType === t ? " on" : "") + '" data-ty="' + t + '">' + TYPES[t][0] + "<b>" + tc[t] + "</b></button>"; }).join("") +
      '<input class="rs-q" id="rsQ" placeholder="Search product, SKU or ASIN…" value="' + esc(q) + '"><button type="button" class="rs-rf" id="rsRf">↻ Refresh</button>';
    drawBody();
  }
  var STN = { pending: "Waiting", applied: "Sent", live: "Live", failed: "Failed", not_live: "Not live", submitted: "Submitted" };
  function drawBody() {
    var R = filtered(false), part = R.slice(0, shown);
    if (!R.length) { $("rsBody").innerHTML = '<div class="rs-empty">' + (DATA[acct()] && DATA[acct()].list.length ? "Nothing matches this filter." : "No requests in the last 7 days. Prices, stock, MRP and other changes you send from this page will show here.") + "</div>"; return; }
    $("rsBody").innerHTML = '<table class="rs-t"><thead><tr><th>Sent</th><th>Type</th><th>Product</th><th>Change</th><th>Status</th><th>Last update</th></tr></thead><tbody>' +
      part.map(function (r) {
        var hist = r.hist.length > 1 ? '<div class="rs-hi">' + r.hist.map(function (h) { return (STN[h[1]] || h[1]) + " " + (h[0] ? new Date(h[0]).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : ""); }).join(" → ") + "</div>" : "";
        var src = r.d.source ? '<div class="rs-s" style="font-family:Inter,sans-serif">From: ' + esc(SRC[r.d.source] || r.d.source) + "</div>" : "";
        return "<tr><td class=\"rs-tm\">" + when(r.rq || r.t) + '</td><td><span class="rs-ty">' + TYPES[r.type][0] + "</span>" + src + "</td>" +
          '<td><div class="rs-nm">' + esc(r.name || r.sku || r.asin || r.id) + '</div><div class="rs-s">' + esc([r.sku && "SKU " + r.sku, r.asin && "ASIN " + r.asin].filter(Boolean).join(" · ") || r.id) + "</div></td>" +
          '<td class="rs-ch">' + change(r.type, r.d) + "</td>" +
          '<td><span class="rs-p ' + r.g[0] + '">' + esc(r.g[1]) + "</span>" + (r.err ? '<div class="rs-er">' + esc(r.err) + "</div>" : "") + hist + "</td>" +
          '<td class="rs-tm">' + when(r.t) + "</td></tr>";
      }).join("") + "</tbody></table>" + (R.length > shown ? '<button type="button" class="rs-more" id="rsMore">Show 150 more</button>' : "");
  }
  function open() {
    var o = overlay(); o.style.display = "flex";
    if (!DATA[acct()]) $("rsBody").innerHTML = '<div class="rs-empty">Loading…</div>';
    else draw();
    load(false).then(function () { draw(); badge(); }, fail);
  }
  window.aikmRobotStatus = open;
  // button + failed badge (badge loads quietly once per account, then every 30 min)
  var lastAcc = "", lastLoad = 0;
  setInterval(function () {
    btn();
    if (acct() !== lastAcc || Date.now() - lastLoad > 30 * 60e3) { lastAcc = acct(); lastLoad = Date.now(); if (sdb()) load(false).then(badge, function () {}); }
  }, 2000);
})();
