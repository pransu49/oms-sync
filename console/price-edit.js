/* ===== AIKM PRICE BOX ON COMPETITOR PRICING (owner 19 Dec 2026: "deploy option for price update and profit should be visible after make price change") =====
   Adds to the "Your price" cell of every Competitor Pricing row: a price box + "Set" button and the profit per order,
   worked out LIVE while you type (robot maths from listingIndex/<acct>: profit at today's price `e`, moved by the price change
   and the change in Amazon fees). Shows the safe price (₹10 or 10%) and the ₹20-profit price. Set = confirm box, then
   SP-API spapiPriceUpdates/<acct>_<sku %2F> (source competitor-pricing) - the robot sends it at the next sync.
   Firebase: 1 main read per account per page open (listingIndex/<acct>, cached 5 min); 1 write per price set.
   Loaded by the block "aikmPriceEditJs" in console/amazon-name-search.js. ===== */
(function () {
  if (window.__aikmPriceEdit) return; window.__aikmPriceEdit = true;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var toast = function (m, b) { try { spToast(m, b); } catch (e) { alert(m); } };
  var acct = function () { return typeof spapiCurrentAccount !== "undefined" ? spapiCurrentAccount : "praso"; };
  var cache = {}, loading = {}, typed = {}, queued = {};

  var css = document.createElement("style");
  css.textContent =
    ".pe-box{margin-top:7px;min-width:168px}" +
    ".pe-row{display:flex;align-items:stretch}" +
    ".pe-in{width:74px;height:30px;box-sizing:border-box;border:1px solid #E7E1D3;border-right:0;border-radius:8px 0 0 8px;padding:0 8px;font:600 12.5px Inter,sans-serif;color:#14213D;text-align:right;outline:none;background:#fff;-moz-appearance:textfield}" +
    ".pe-in::-webkit-inner-spin-button{-webkit-appearance:none}.pe-in:focus{border-color:#C9A24B;box-shadow:0 0 0 3px rgba(201,162,75,.15)}" +
    ".pe-in.bad{border-color:#F3B8B1;background:#FEF6F5}" +
    ".pe-set{all:unset;cursor:pointer;height:30px;padding:0 12px;border-radius:0 8px 8px 0;background:#0F1E35;color:#fff;font:600 12px Inter,sans-serif;display:flex;align-items:center}" +
    ".pe-set:hover{background:#243A5E}.pe-set.dim{opacity:.35;pointer-events:none}" +
    ".pe-pf{display:flex;align-items:center;gap:6px;margin-top:6px;font-size:11.5px;color:#4A5468;white-space:nowrap}" +
    ".pe-pill{display:inline-block;border-radius:20px;padding:2px 9px;font:700 11.5px Inter,sans-serif;font-variant-numeric:tabular-nums}" +
    ".pe-pill.ok{background:#E6F3EC;color:#1E7A4B}.pe-pill.warn{background:#FBF1DF;color:#A86A12}.pe-pill.bad{background:#FEE4E2;color:#B42318}.pe-pill.na{background:#F1F0EC;color:#8B909B}" +
    ".pe-now{color:#8B909B;font-size:11px}" +
    ".pe-hint{margin-top:4px;font-size:11px;color:#8B909B;white-space:nowrap}" +
    ".pe-hint button{all:unset;cursor:pointer;color:#B08A36;font-weight:600}.pe-hint button:hover{text-decoration:underline}" +
    ".pe-q{margin-top:5px;font-size:11px;font-weight:600;color:#1E7A4B;white-space:nowrap}" +
    ".bb-s{display:flex;flex-direction:column;gap:4px;min-width:170px;font-size:12px;color:#14213D}" +
    ".bb-s .ln{display:flex;justify-content:space-between;gap:10px;white-space:nowrap}.bb-s .ln span{color:#8B909B}.bb-s .ln b{font-variant-numeric:tabular-nums}" +
    ".bb-s .hi{color:#B42318}.bb-s .ok{color:#1E7A4B}" +
    ".bb-go{all:unset;cursor:pointer;margin-top:3px;text-align:center;height:28px;line-height:28px;border-radius:8px;background:#0F1E35;color:#fff;font:600 12px Inter,sans-serif}.bb-go:hover{background:#243A5E}.bb-go.no{background:#F1F0EC;color:#8B909B;pointer-events:none}" +
    ".bb-tag{display:inline-block;align-self:flex-start;border-radius:20px;padding:3px 10px;font:700 11.5px Inter,sans-serif}.bb-tag.ok{background:#E6F3EC;color:#1E7A4B}.bb-tag.na{background:#F1F0EC;color:#8B909B}" +
    ".pe-warn{margin-top:4px;font-size:11px;font-weight:600;color:#B42318;white-space:normal;max-width:200px;line-height:1.35}";
  document.head.appendChild(css);

  function load(acc) {
    var a = acc || acct(), c = cache[a];
    if (c && Date.now() - c.at < 5 * 60e3) return Promise.resolve(c);
    if (loading[a]) return loading[a];
    if (typeof fbDb === "undefined" || !fbDb) return Promise.reject(new Error("not connected"));
    loading[a] = fbDb.collection("listingIndex").doc(a).get().then(function (d) {
      var skus = (d.exists && d.data().skus) || {}, by = {};
      Object.keys(skus).forEach(function (k) { var x = skus[k]; if (!x || !x.a) return; x.sku = k;
        var o = by[x.a]; // keep the in-stock, priced SKU (most stock first)
        if (!o || (x.q || 0) > (o.q || 0)) by[x.a] = x; });
      cache[a] = { at: Date.now(), by: by }; loading[a] = null; return cache[a];
    }).catch(function (e) { loading[a] = null; throw e; });
    return loading[a];
  }
  // Amazon fee per order at price p (same slabs as the robot; incl. 18% GST on the fee)
  function fee(p, acc) { var self = (acc || acct()) === "sastastore";
    return ((p > 1000 ? p * 0.08 : 0) + (self ? (p <= 250 ? 20 : p <= 500 ? 26 : p <= 1000 ? 51 : 61) : (p <= 300 ? 2 : p <= 500 ? 23 : p <= 1000 ? 48 : 79))) * 1.18; }
  // the robot's own ₹20-profit price t gives the real slope (referral %, GST etc.); else the fee slabs
  function profitAt(x, n, acc) { if (x.e == null || !(x.p > 0)) return null;
    if (x.t > 0 && Math.abs(x.t - x.p) >= 3) { var k = (20 - x.e) / (x.t - x.p); if (k > 0.5 && k <= 1.05) return Math.round(x.e + k * (n - x.p)); }
    return Math.round(x.e + (n - x.p) - (fee(n, acc) - fee(x.p, acc))); }
  function cls(v) { return v == null ? "na" : v < 0 ? "bad" : v < 15 ? "warn" : "ok"; }
  function money(v) { return v == null ? "—" : (v < 0 ? "-₹" + Math.abs(v) : "₹" + v); }

  function boxHtml(asin, x, acc) {
    if (!x) return '<div class="pe-box"><div class="pe-hint">Not listed on this account</div></div>';
    var v = typed[asin] != null ? typed[asin] : x.p, n = parseFloat(v), pf = n > 0 ? profitAt(x, n, acc) : null, now = profitAt(x, x.p, acc);
    var changed = n > 0 && Math.round(n) !== Math.round(x.p), over = x.m && n > x.m;
    var q = queued[x.sku];
    return '<div class="pe-box" data-pe="' + esc(asin) + '"' + (acc ? ' data-pe-acct="' + esc(acc) + '"' : "") + ">" +
      '<div class="pe-row"><input class="pe-in' + (over ? " bad" : "") + '" type="number" min="1" step="1" value="' + esc(v) + '" data-pe-in title="New selling price (₹)"><button type="button" class="pe-set' + (changed && !over ? "" : " dim") + '" data-pe-set>Set</button></div>' +
      '<div class="pe-pf">' + (x.e == null ? '<span class="pe-pill na">No cost</span><span class="pe-now">map the product to see profit</span>'
        : 'Profit <span class="pe-pill ' + cls(pf) + '">' + money(pf) + "</span>" + (changed ? '<span class="pe-now">now ' + money(now) + "</span>" : '<span class="pe-now">/ order</span>')) + "</div>" +
      (over ? '<div class="pe-warn">Above MRP ₹' + esc(x.m) + " — Amazon will refuse it</div>" : "") +
      (q ? '<div class="pe-q">✓ ₹' + esc(q.p) + " queued · profit " + money(q.pf) + " · next sync</div>" : "") + "</div>";
  }

  /* SIMPLE BUY BOX (owner 19 Dec 2026, "too complicated - just how much higher we are, suggested price for Buy Box, and profit") */
  var prBy = null, prSrc = null;
  function pr(asin) { var raw = typeof spapiPricingRaw !== "undefined" ? spapiPricingRaw : null; if (raw !== prSrc) { prSrc = raw; prBy = {}; (raw || []).forEach(function (p) { if (p.asin) prBy[p.asin] = p; }); } return prBy[asin]; }
  var mineO = function (o) { try { return isMineOfferKpi(o); } catch (e) { return false; } };
  var L = function (o) { return (+o.price || 0) + (+o.shipping || 0); };
  function bbData(asin, x) {
    var p = pr(asin), offs = (p && p.offers) || [], mine = offs.find(mineO), win = offs.find(function (o) { return o.isBuyBoxWinner; });
    if (win && mineO(win)) return { st: "held" };
    if (!win) return { st: "none" };
    if (!mine && !(x && x.p > 0)) return { st: "none" };
    var ship = mine ? (+mine.shipping || 0) : 0, myL = mine ? L(mine) : x.p + ship, bbL = L(win);
    var gap = Math.round(myL - bbL), winP = Math.floor(bbL - 1 - ship);
    return { st: gap > 0 ? "high" : "cheap", gap: gap, bbL: Math.round(bbL), winP: winP, pf: x ? profitAt(x, winP) : null, ok: !x || !x.m || winP <= x.m };
  }
  function bbHtml(asin, x) {
    var d = bbData(asin, x);
    if (d.st === "held") return '<div class="bb-s"><span class="bb-tag ok">✓ You have the Buy Box</span></div>';
    if (d.st === "none") return '<div class="bb-s"><span class="bb-tag na">No Buy Box right now</span></div>';
    if (d.st === "cheap") return '<div class="bb-s"><div class="ln"><span>Buy Box</span><b>₹' + d.bbL + '</b></div><div class="ln"><span>You are</span><b class="ok">' + (d.gap === 0 ? "same price" : "₹" + -d.gap + " cheaper") + '</b></div><div class="pe-now" style="white-space:normal;max-width:190px">Price is fine — lost on delivery speed. Set handling time to 1 day.</div></div>';
    var can = x && d.pf != null && d.pf >= 0 && d.ok && d.winP > 0;
    return '<div class="bb-s" data-bb="' + esc(asin) + '"><div class="ln"><span>You are higher by</span><b class="hi">₹' + d.gap + '</b></div>' +
      '<div class="ln"><span>Buy Box price</span><b>₹' + d.winP + '</b></div>' +
      '<div class="ln"><span>Profit at that price</span>' + (d.pf == null ? '<b style="color:#8B909B">no cost</b>' : '<span class="pe-pill ' + cls(d.pf) + '">' + money(d.pf) + "</span>") + "</div>" +
      (can ? '<button type="button" class="bb-go" data-bb-go="' + d.winP + '">Set ₹' + d.winP + "</button>" : '<span class="bb-go no">' + (!x ? "Not listed here" : d.pf == null ? "Map product first" : !d.ok ? "Above MRP" : "Loss — don't match") + "</span>") + "</div>";
  }
  function bbCol(tbl) { var ths = tbl.querySelectorAll("thead th"); for (var i = 0; i < ths.length; i++) if (ths[i].getAttribute("data-cm-k") === "bb") return i; return -1; }
  function colIndex(tbl) { var ths = tbl.querySelectorAll("thead th"); for (var i = 0; i < ths.length; i++) if (ths[i].getAttribute("data-cm-k") === "mine" || /your price/i.test(ths[i].textContent)) return i; return -1; }
  function asinOf(tr) { var b = tr.querySelector("[data-act=openMatch][data-asin]"); if (b && b.dataset.asin) return b.dataset.asin;
    var a = tr.querySelector('a[href*="/dp/"]'); var m = a && /\/dp\/([A-Z0-9]{10})/.exec(a.href); return m ? m[1] : ""; }
  /* Owner 20 Dec 2026 ("Buy Box lost - but we have the lowest price"): the page's "Lowest price" column and the Sellers list showed the ITEM
     price only (offer.price) while the label said "lowest landed". Sasta charges ₹74 shipping, so ₹86 = ₹160 for the buyer - the same as a
     ₹160 free-delivery seller. Both now show price + shipping (what Amazon compares for the Buy Box), with the split underneath. 0 Firebase. */
  var prMap = null, prSrc = null;
  function prOf(asin) { var raw = null; try { raw = spapiPricingRaw; } catch (e) {} if (!raw) return null;
    if (prSrc !== raw) { prMap = {}; raw.forEach(function (p) { if (p && p.asin) prMap[p.asin] = p; }); prSrc = raw; } return prMap[asin] || null; }
  function lowCol(tbl) { var ths = tbl.querySelectorAll("thead th"); for (var i = 0; i < ths.length; i++) if (ths[i].getAttribute("data-cm-k") === "lowest" || /lowest price/i.test(ths[i].textContent)) return i; return -1; }
  var LND = function (o) { return Math.round(((+o.price || 0) + (+o.shipping || 0)) * 100) / 100; };
  var r0 = function (v) { return Math.round(v); };
  function landedFix(tbl) {
    var li = lowCol(tbl);
    tbl.querySelectorAll("tbody > tr").forEach(function (tr) {
      var asin = asinOf(tr), p = asin && prOf(asin), offs = (p && p.offers) || []; if (!offs.length) return;
      var key = asin + "|" + offs.map(LND).join(","); if (tr.dataset.lnd === key) return; tr.dataset.lnd = key;
      if (li > -1 && tr.children[li]) { var low = offs.slice().sort(function (x, y) { return LND(x) - LND(y); })[0], sh = +low.shipping || 0;
        var mine = offs.find(function (o) { try { return isMineOfferKpi(o); } catch (e) { return false; } });
        tr.children[li].innerHTML = '<div class="num" style="font-weight:600;font-size:13.5px">₹' + r0(LND(low)) + '</div><div class="t-sub">lowest incl. shipping</div>' +
          '<div class="t-sub" style="font-size:11px">₹' + r0(low.price || 0) + (sh ? " + ₹" + r0(sh) + " ship" : " · free ship") + "</div>" +
          (mine && mine !== low ? '<div class="t-sub" style="font-size:11px;color:#A86A12">You ₹' + r0(LND(mine)) + " (₹" + r0(mine.price || 0) + (+mine.shipping ? " + ₹" + r0(+mine.shipping) : "") + ")</div>" : ""); }
      var sel = tr.querySelectorAll(".seller"); sel.forEach(function (d, k) { var o = offs[k], sp = d.querySelector(".p"); if (!o || !sp) return; var sh2 = +o.shipping || 0;
        sp.textContent = "₹" + r0(LND(o)); sp.title = "₹" + r0(o.price || 0) + (sh2 ? " + ₹" + r0(sh2) + " shipping" : " · free shipping");
        if (!d.querySelector(".pe-sh")) sp.insertAdjacentHTML("afterend", '<span class="pe-sh" style="display:block;text-align:right;font-size:10.5px;color:#8B909B;line-height:1.1">' + (sh2 ? "₹" + r0(o.price || 0) + "+" + r0(sh2) : "free ship") + "</span>"); });
    });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-pecp]"); if (!b) return; e.preventDefault(); e.stopPropagation();
    var a = b.getAttribute("data-pecp"), ok = function () { b.textContent = "✓ Copied"; setTimeout(function () { b.textContent = "⧉ Copy"; }, 1500); };
    try { navigator.clipboard.writeText(a).then(ok, function () { window.prompt("Copy ASIN", a); }); } catch (x) { window.prompt("Copy ASIN", a); }
  }, true);
  /* owner 2 Jan 2027 ("copy option is not visible" on Competitor Pricing): a "Copy" button after the ASIN under each product name.
     Runs on its own timer (does not wait for listingIndex), never puts a button inside a link. 0 Firebase. */
  function addCopy() {
    var cont = document.getElementById("spapiPricingTable_cards"); if (!cont || !cont.offsetParent) return;
    cont.querySelectorAll("tbody > tr").forEach(function (tr) {
      if (tr.querySelector("[data-pecp]")) return;
      var asin = asinOf(tr), pc = tr.querySelector(".pcell, .pinfo, .t-name"), td = pc ? pc.closest("td") : null; if (!asin || !td) return;
      var el = null; td.querySelectorAll("*").forEach(function (x) { if (x.textContent.trim() === asin && (!el || el.contains(x))) el = x; });
      if (!el) return;
      if (el.tagName !== "A") { var A = el.querySelector("a"); if (!A) { el.innerHTML = '<a href="https://www.amazon.in/dp/' + esc(asin) + '" target="_blank" rel="noopener" style="color:#1D4ED8">' + esc(asin) + '</a>'; el = el.firstChild; } else el = A; }
      el.insertAdjacentHTML("afterend", ' <button type="button" data-pecp="' + esc(asin) + '" title="Copy ASIN" style="all:unset;cursor:pointer;margin-left:6px;padding:1px 8px;border:1px solid #C9A24B;border-radius:6px;font:600 11px Inter,sans-serif;color:#7A5A12;background:#FBF6E8;vertical-align:1px">⧉ Copy</button>');
    });
  }
  setInterval(addCopy, 1500);
  function paint() {
    var cont = document.getElementById("spapiPricingTable_cards"); if (!cont || !cont.offsetParent) return;
    var tbl = cont.querySelector("table.sp-tbl"); if (!tbl) return; var ci = colIndex(tbl); if (ci < 0) return;
    var c = cache[acct()]; if (!c) { load().then(paint).catch(function () {}); return; }
    tbl.querySelectorAll("tbody > tr").forEach(function (tr) {
      var td = tr.children[ci]; if (!td) return; var asin = asinOf(tr); if (!asin) return;
      var have = td.querySelector(".pe-box");
      if (have && have.getAttribute("data-pe") === asin && td.dataset.peAcct === acct()) return;
      if (have) have.remove(); td.dataset.peAcct = acct(); td.style.verticalAlign = "top";
      td.insertAdjacentHTML("beforeend", boxHtml(asin, c.by[asin]));
    });
    landedFix(tbl);
    addCopy();
    /* owner 29 Dec 2026 "deploy here purchase cost as well": purchase cost (listingIndex c = robot's cost for this listing, packs included) + MRP
       under the LOTS match name. 0 extra Firebase (same listingIndex read). */
    var mi = -1; tbl.querySelectorAll("thead th").forEach(function (th, i) { if (mi < 0 && (th.getAttribute("data-cm-k") === "lots" || /lots match|match/i.test(th.textContent))) mi = i; });
    if (mi > -1) tbl.querySelectorAll("tbody > tr").forEach(function (tr) {
      var td = tr.children[mi], asin = asinOf(tr); if (!td || !asin) return; var x = c.by[asin], cost = x && +x.c > 0 ? +x.c : 0;
      var key = acct() + "|" + asin + "|" + cost + "|" + (x && x.m || ""), old = td.querySelector(".pe-cost"); if (old && old.dataset.k === key) return; if (old) old.remove();
      td.insertAdjacentHTML("beforeend", '<div class="pe-cost" data-k="' + key + '" style="margin-top:6px;font:600 12px Inter,sans-serif;white-space:nowrap">' +
        (cost ? '<span style="color:#8B909B;font-weight:500">Purchase cost</span> <span style="color:#0F1E35">₹' + (Math.round(cost * 100) / 100) + "</span>" +
          (x.m > 0 ? '<span style="color:#8B909B;font-weight:500"> · MRP ₹' + Math.round(x.m) + "</span>" : "")
          : '<span style="color:#B42318">No purchase cost · map product</span>') + "</div>");
    });
    var bi = bbCol(tbl); if (bi < 0) return;
    tbl.querySelectorAll("tbody > tr").forEach(function (tr) {
      var td = tr.children[bi], asin = asinOf(tr); if (!td || !asin) return;
      var key = acct() + "|" + asin + "|" + (cache[acct()].at); if (td.dataset.peBb === key && td.querySelector(".bb-s")) return;
      td.dataset.peBb = key; td.style.verticalAlign = "top"; td.innerHTML = bbHtml(asin, c.by[asin]);
    });
  }
  /* shared with the Competitor sellers window (owner 26 Dec 2026, "make this window for working"): same price box, same queue */
  /* acc (optional, owner 26 Dec 2026 Seller ASINs window): the box works on THAT account's listing, not the open page account */
  window.aikmPriceBox = function (asin, acc) { var c = cache[acc || acct()]; return c ? boxHtml(asin, c.by[asin], acc) : '<div class="pe-box"><div class="pe-hint">Loading…</div></div>'; };
  window.aikmPriceLoad = function (acc) { return load(acc); };
  window.aikmPriceInfo = function (asin, acc) { var c = cache[acc || acct()], x = c && c.by[asin]; return x ? { p: x.p, m: x.m, f: x.f, t: x.t, e: x.e, sku: x.sku, profitAt: function (n) { return profitAt(x, n, acc); } } : null; };
  var boxAcct = function (box) { return box.getAttribute("data-pe-acct") || ""; };
  window.aikmPriceType = function (asin, v) { typed[asin] = String(v); var b = document.querySelector('.pe-box[data-pe="' + CSS.escape(asin) + '"]'); if (b) redraw(b); };
  function redraw(box) { var asin = box.getAttribute("data-pe"), ba = boxAcct(box), c = cache[ba || acct()], x = c && c.by[asin]; if (!x) return;
    var inp = box.querySelector("[data-pe-in]"), pos = inp && document.activeElement === inp; box.outerHTML = boxHtml(asin, x, ba);
    if (pos) { var nb = document.querySelector('.pe-box[data-pe="' + CSS.escape(asin) + '"] [data-pe-in]'); if (nb) { nb.focus(); var l = nb.value.length; try { nb.setSelectionRange(l, l); } catch (e) {} } } }
  function setPrice(box) {
    var asin = box.getAttribute("data-pe"), ba = boxAcct(box), c = cache[ba || acct()], x = c && c.by[asin]; if (!x) return;
    var n = Math.round(parseFloat(typed[asin] != null ? typed[asin] : x.p)); if (!(n > 0)) return toast("Type a price first", true);
    if (x.m && n > x.m) return toast("₹" + n + " is above the MRP ₹" + x.m, true);
    var pf = profitAt(x, n, ba), a = ba || acct(), src = box.closest("[data-pe-src]");
    var go = function () {
      var db = typeof fbDbSpapi !== "undefined" ? fbDbSpapi : null; if (!db) return toast("Not connected — reload the page", true);
      db.collection("spapiPriceUpdates").doc(a + "_" + x.sku.replace(/\//g, "%2F")).set({ account: a, sku: x.sku, asin: asin, oldPrice: x.p, newPrice: n, status: "pending", source: src ? src.getAttribute("data-pe-src") : "competitor-pricing", requestedAt: firebase.firestore.FieldValue.serverTimestamp() })
        .then(function () { queued[x.sku] = { p: n, pf: pf }; delete typed[asin]; redraw(box); toast("✓ ₹" + x.p + " → ₹" + n + " queued" + (pf != null ? " · profit " + money(pf) + " per order" : "") + " — Amazon updates at the next sync (~15 min)"); })
        .catch(function (e) { toast("⚠ Not queued: " + (e.message || e), true); });
    };
    var msg = (ba && ba !== acct() ? "Account: " + ba + "\n" : "") + "₹" + x.p + " → ₹" + n + (pf != null ? "\nProfit per order: " + money(profitAt(x, x.p, ba)) + " → " + money(pf) : "\nNo cost mapped — profit unknown") +
      (pf != null && pf < 0 ? "\n\n⚠ This price LOSES money on every order." : pf != null && x.f && n < x.f ? "\n\n⚠ Below the safe price ₹" + x.f + " (under ₹10 profit)." : "") + "\n\nAmazon is updated at the next sync.";
    if (typeof askPremiumConfirm !== "function") return go();
    askPremiumConfirm({ kicker: "Change price on Amazon", title: esc(x.sku), message: msg, confirmLabel: "Set ₹" + n }).then(function (ok) { ok && go(); });
  }
  document.addEventListener("input", function (e) { var inp = e.target.closest && e.target.closest("[data-pe-in]"); if (!inp) return;
    var box = inp.closest(".pe-box"); typed[box.getAttribute("data-pe")] = inp.value; soft(box, inp); }, true);
  /* TYPING FIX (owner 26 Dec 2026, "type 65, it types 56"): redraw() replaced the whole box on every key, and a number box cannot put the
     cursor back at the end, so the next digit went in FRONT. While typing, the input itself is now kept; only the button, profit and warnings change. */
  function soft(box, inp) { var asin = box.getAttribute("data-pe"), ba = boxAcct(box), c = cache[ba || acct()], x = c && c.by[asin]; if (!x) return;
    var t = document.createElement("div"); t.innerHTML = boxHtml(asin, x, ba); var nb = t.firstChild; if (!nb || !nb.querySelector) return;
    var ni = nb.querySelector("[data-pe-in]"); if (ni) inp.className = ni.className;
    var ob = box.querySelector("[data-pe-set]"), nbt = nb.querySelector("[data-pe-set]"); if (ob && nbt) ob.className = nbt.className;
    var row = box.querySelector(".pe-row"); [].slice.call(box.children).forEach(function (ch) { if (ch !== row) ch.remove(); });
    [].slice.call(nb.children).forEach(function (ch) { if (!ch.classList.contains("pe-row")) box.appendChild(ch); }); }
  document.addEventListener("keydown", function (e) { var inp = e.target.closest && e.target.closest("[data-pe-in]"); if (!inp || e.key !== "Enter") return;
    e.preventDefault(); e.stopPropagation(); setPrice(inp.closest(".pe-box")); }, true);
  document.addEventListener("click", function (e) {
    var u = e.target.closest && e.target.closest("[data-pe-use]"); if (u) { var b = u.closest(".pe-box"); typed[b.getAttribute("data-pe")] = u.getAttribute("data-pe-use"); redraw(b); return; }
    var s = e.target.closest && e.target.closest("[data-pe-set]"); if (s) setPrice(s.closest(".pe-box"));
    var g = e.target.closest && e.target.closest("[data-bb-go]"); if (g) { var asin = g.closest("[data-bb]").getAttribute("data-bb"), bx = document.querySelector('.pe-box[data-pe="' + CSS.escape(asin) + '"]');
      if (!bx) return toast("Price box not ready - try again", true); typed[asin] = g.getAttribute("data-bb-go"); redraw(bx); setPrice(document.querySelector('.pe-box[data-pe="' + CSS.escape(asin) + '"]')); }
  }, true);
  var lastA = null;
  setInterval(function () { var a = acct(); if (a !== lastA) { lastA = a; typed = {}; } paint(); }, 1200);
})();
