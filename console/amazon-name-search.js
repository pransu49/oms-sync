/* ===== Amazon page (dalbhaat.in/pages/amazon) · Add ASIN window: search by product name + bulk listing =====
   Loaded by one <script> line at the end of the Shopify template page.amazon.liquid.
   Searches the LOTS catalogue by name; ticked products are queued for the Add ASIN robot
   (spapi-sync.js applyAddAsinRequests) by barcode, or by ASIN when there is no barcode.
   Already-listed products are relisted by the robot (new SKU, old SKU deleted). */
(function () {
  if (window.__aaNameSearch) return; window.__aaNameSearch = true;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var acct = function () { try { return spapiCurrentAccount; } catch (e) { return "praso"; } };
  var toast = function (m, b) { try { spToast(m, b); } catch (e) { alert(m); } };
  // Page globals (declared with let/function in the page's own script - shared by all classic scripts)
  var G = {
    inv: function () { return typeof spapiInventoryRaw !== "undefined" ? spapiInventoryRaw : []; },
    lots: function () { return typeof lotsVendor !== "undefined" ? lotsVendor : null; },
    load: function () { return typeof loadLotsCatalog === "function" ? loadLotsCatalog : null; },
    prices: function () { return typeof lotsPriceByCode !== "undefined" ? lotsPriceByCode : {}; },
    db: function () { return typeof fbDbSpapi !== "undefined" ? fbDbSpapi : null; }
  };

  function init() {
    var ov = $("aaOv"), form = ov && ov.querySelector(".aa-form");
    if (!form || $("aaName")) return !!form;
    var css = document.createElement("style");
    css.textContent = [
      "#aaOv{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;background:rgba(15,30,53,.55)!important}",
      ".aa-srch{display:flex;gap:10px;align-items:center;padding:14px 22px;border-bottom:1px solid var(--line-2);background:#fff}",
      ".aa-sbox{position:relative;flex:1;min-width:0}",
      ".aa-sbox svg{position:absolute;left:14px;top:50%;transform:translateY(-50%);width:17px;height:17px;color:var(--muted);pointer-events:none}",
      ".aa-sbox input{width:100%;box-sizing:border-box;height:44px;border:1px solid var(--line);border-radius:12px;padding:0 64px 0 42px;font:14px 'Inter',sans-serif;color:var(--ink);background:#FCFBF8;outline:none;transition:border-color .15s,box-shadow .15s,background .15s}",
      ".aa-sbox input::placeholder{color:#9A9A92}",
      ".aa-sbox input:focus{background:#fff;border-color:var(--gold);box-shadow:0 0 0 4px rgba(201,162,75,.14)}",
      ".aa-kbd{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 5px;border:1px solid var(--line);border-bottom-width:2px;border-radius:5px;background:#fff;font:600 10.5px ui-monospace,Menlo,monospace;color:var(--ink-2,#555);box-sizing:border-box}",
      ".aa-sbox .aa-kbd{position:absolute;right:12px;top:50%;transform:translateY(-50%)}",
      ".aa-bulk{all:unset;cursor:pointer;height:44px;padding:0 18px;border-radius:12px;background:var(--navy);color:#fff;font:600 13px 'Inter',sans-serif;display:inline-flex;align-items:center;gap:8px;white-space:nowrap;transition:opacity .15s,transform .1s}",
      ".aa-bulk:hover{opacity:.92}.aa-bulk:active{transform:scale(.98)}.aa-bulk.dim{opacity:.38;pointer-events:none}.aa-bulk.busy{opacity:.6;pointer-events:none}",
      ".aa-bulk .aa-cnt{min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:var(--gold);color:var(--navy);font-size:12px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box}",
      ".aa-res{display:none;border-bottom:1px solid var(--line-2);background:#fff}",
      ".aa-rbar{display:flex;align-items:center;gap:14px;padding:9px 22px;font:500 12px 'Inter',sans-serif;color:var(--muted);border-bottom:1px solid var(--line-2);background:#FCFBF8}",
      ".aa-rbar b{color:var(--ink);font-weight:600}",
      ".aa-lnk{all:unset;cursor:pointer;color:var(--navy);font-weight:600}.aa-lnk:hover{text-decoration:underline}",
      ".aa-keys{margin-left:auto;display:flex;gap:12px;align-items:center;font-size:11px}.aa-keys span{display:inline-flex;gap:4px;align-items:center}",
      ".aa-rl{max-height:36vh;overflow:auto;padding:6px 10px}",
      ".aa-ri{display:flex;align-items:center;gap:14px;padding:10px 12px;margin:2px 0;border-radius:12px;cursor:pointer;border:1px solid transparent;position:relative;transition:background .12s,border-color .12s}",
      ".aa-ri:hover{background:#FAF8F3}",
      ".aa-ri.hi{background:#FAF8F3;border-color:var(--line)}",
      ".aa-ri.hi:before{content:'';position:absolute;left:-1px;top:10px;bottom:10px;width:3px;border-radius:3px;background:var(--gold)}",
      ".aa-ri.on{background:var(--gold-soft);border-color:rgba(201,162,75,.45)}",
      ".aa-ri.off{opacity:.45;cursor:not-allowed}",
      ".aa-ck{width:20px;height:20px;border-radius:6px;border:1.5px solid #C9C7BF;background:#fff;flex:none;display:flex;align-items:center;justify-content:center;transition:all .12s}",
      ".aa-ck svg{width:12px;height:12px;color:#fff;opacity:0}",
      ".aa-ri.on .aa-ck{background:var(--navy);border-color:var(--navy)}.aa-ri.on .aa-ck svg{opacity:1}",
      ".aa-ri .aa-im{width:46px;height:46px;border-radius:10px;border:1px solid var(--line-2);background:#fff;flex:none;display:flex;align-items:center;justify-content:center;overflow:hidden}",
      ".aa-ri .aa-im img{width:100%;height:100%;object-fit:contain;padding:3px;box-sizing:border-box}",
      ".aa-rn{flex:1;min-width:0}",
      ".aa-rn b{display:block;font:600 13.5px 'Inter',sans-serif;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-bottom:4px}",
      ".aa-meta{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;font:12px 'Inter',sans-serif;color:var(--muted)}",
      ".aa-meta .mono{font-family:ui-monospace,Menlo,monospace;font-size:11.5px;letter-spacing:.02em}",
      ".aa-meta .mrp{color:var(--ink);font-weight:600}",
      ".aa-dot{display:inline-flex;align-items:center;gap:5px}.aa-dot:before{content:'';width:7px;height:7px;border-radius:50%;background:currentColor}",
      ".aa-dot.in{color:var(--green,#2E7D4F)}.aa-dot.out{color:var(--red,#B4382F)}",
      ".aa-tag{flex:none;font:600 11px 'Inter',sans-serif;padding:4px 10px;border-radius:20px;white-space:nowrap}",
      ".aa-tag.re{background:#FFF4DE;color:#9A6A12}.aa-tag.no{background:#F1F0EC;color:var(--muted)}",
      ".aa-pr{flex:none;text-align:right;min-width:150px;font:12px 'Inter',sans-serif;color:var(--muted);line-height:1.5}",
      ".aa-pr b{color:var(--ink);font-weight:600}.aa-pr .lo{color:var(--red,#B4382F);font-weight:600}.aa-pr .gd{color:var(--green,#2E7D4F);font-weight:600}",
      ".aa-yp{flex:none;display:flex;align-items:center;gap:4px;height:34px;padding:0 10px;border:1px solid var(--line);border-radius:9px;background:#fff;font:600 12px 'Inter',sans-serif;color:var(--muted);cursor:text}",
      ".aa-yp input{all:unset;width:64px;font:600 13px 'Inter',sans-serif;color:var(--ink)}.aa-yp input::placeholder{color:#AAA;font-weight:500}",
      ".aa-yp:focus-within{border-color:var(--gold);box-shadow:0 0 0 3px rgba(201,162,75,.15)}.aa-yp.bad{border-color:var(--red,#B4382F);color:var(--red,#B4382F)}",
      ".aa-msg{padding:28px 20px;text-align:center;color:var(--muted);font:13px 'Inter',sans-serif}",
      ".aa-sts{margin-top:6px;display:flex;flex-direction:column;gap:4px}",
      ".aa-st{display:flex;flex-wrap:wrap;gap:5px;align-items:center}",
      ".aa-sa{all:unset;cursor:pointer;font:600 10.5px ui-monospace,Menlo,monospace;color:var(--muted);margin-right:2px;padding:2px 6px;border-radius:6px;border:1px dashed #D6D1C4;background:#fff}",
      ".aa-sa:hover{border-color:var(--gold);color:var(--ink)}.aa-sa.on{border:1px solid var(--navy);background:var(--navy);color:#fff}",
      ".aa-sa .aa-cb{display:inline-flex;width:12px;height:12px;margin-right:5px;border-radius:3px;border:1.5px solid #B8B2A3;vertical-align:-2px;box-sizing:border-box;align-items:center;justify-content:center;font-size:9px;line-height:1}",
      ".aa-sa.on .aa-cb{border-color:#C9A24B;background:#C9A24B;color:#0F1E35}",
      ".aa-lp{display:inline-flex;align-items:center;gap:4px;font:700 11.5px 'Inter',sans-serif;padding:4px 10px;border-radius:8px;background:#0F1E35;color:#F0D795;white-space:nowrap}.aa-lp i{font:500 10.5px 'Inter',sans-serif;color:#C9C3B2;font-style:normal}",
      ".aa-lp.bad{background:#B42318;color:#fff}.aa-lp.bad i{color:#FDD}.aa-lp.na{background:#F1F0EC;color:#8B909B;font-weight:500}",
      ".aa-here{display:inline-flex;align-items:center;font:700 11px 'Inter',sans-serif;padding:2px 8px;border-radius:6px;white-space:nowrap}",
      ".aa-here.h{background:#137A47;color:#fff}.aa-here.l{background:#B42318;color:#fff}.aa-here.n,.aa-here.o,.aa-here.b,.aa-here.s{background:#8A5A00;color:#fff}.aa-here.no{background:#fff;color:#0F1E35;border:1px solid #0F1E35}",
      ".aa-pk{font:500 11px 'Inter',sans-serif;color:#8B909B}.aa-pk.on{color:var(--navy)}.aa-rn .aa-pk b{display:inline;font:700 11px ui-monospace,Menlo,monospace;margin:0;color:inherit}",
      ".aa-sc{display:inline-flex;align-items:center;gap:6px;font:500 11px 'Inter',sans-serif;padding:2px 8px;border-radius:6px;border:1px solid transparent;white-space:nowrap}",
      ".aa-rn .aa-sc b{display:inline;font:700 11px 'Inter',sans-serif;margin:0;color:inherit;overflow:visible}.aa-sc i{font-style:normal;display:inline-flex;gap:5px;padding-left:6px;border-left:1px solid rgba(0,0,0,.12)}",
      ".aa-sc u{text-decoration:none;color:#9A9A92}.aa-sc u.y{color:inherit;font-weight:700}",
      ".aa-sc.h{background:#E3F4EA;color:#137A47}.aa-sc.l{background:#FEE4E2;color:#B42318}.aa-sc.o{background:#E7F0FB;color:#1F4E8C}",
      ".aa-sc.n{background:#FFF4DF;color:#8A5A00}.aa-sc.b{background:#F2E8F7;color:#6B2C91}.aa-sc.s{background:#F1F0EC;color:#6B6B63}",
      ".aa-help{all:unset;cursor:pointer;font:600 12px 'Inter',sans-serif;color:var(--navy);padding:10px 22px;display:flex;align-items:center;gap:6px;border-bottom:1px solid var(--line-2)}",
      ".aa-help:hover{background:#FAF8F3}",
      /* BIG + CLEAN window (owner 18 Dec 2026, "make this Add ASIN window more big and cleaner"): wider window; while searching the results
         fill the whole window (request list hidden until the search box is cleared - Esc); roomier rows, bigger photos, soft row dividers. */
      ".aa-box{width:min(1440px,96vw)!important;max-width:96vw!important}",
      ".aa-box.aa-srch-on:not(.aap-on){height:92vh!important;max-height:92vh!important;display:flex!important;flex-direction:column!important;overflow:hidden!important}",
      ".aa-box.aa-srch-on:not(.aap-on)>#aaRes~*{display:none!important}",
      ".aa-box.aa-srch-on:not(.aap-on)>#aaRes{display:flex!important;flex-direction:column;flex:1;min-height:0}",
      ".aa-box.aa-srch-on:not(.aap-on) .aa-rl{max-height:none;flex:1;min-height:0}",
      ".aa-srch{padding-top:18px!important;padding-bottom:18px!important}",
      ".aa-sbox input{height:50px!important;font-size:15px!important;border-radius:14px!important}.aa-bulk{height:50px!important;padding:0 22px!important;font-size:14px!important;border-radius:14px!important}",
      ".aa-rbar{padding:11px 26px!important;font-size:12.5px!important}",
      ".aa-rl{padding:8px 16px 16px!important}",
      ".aa-ri{padding:16px 16px!important;margin:0!important;border-radius:14px!important;gap:18px!important;border-bottom:1px solid #F0ECE3!important}",
      ".aa-ri.on,.aa-ri.hi{border-bottom-color:transparent!important}",
      ".aa-ri .aa-im{width:60px!important;height:60px!important;border-radius:12px!important}",
      ".aa-rn b{font-size:15px!important;margin-bottom:6px!important}",
      ".aa-meta{font-size:12.5px!important;gap:6px 16px!important}",
      ".aa-sts{margin-top:8px;display:flex;flex-direction:column;gap:6px}",
      ".aa-st{gap:6px!important}",
      ".aa-sa{font-size:11.5px!important;padding:4px 9px!important;border-radius:8px!important}",
      ".aa-here,.aa-sc{padding:4px 10px!important;border-radius:8px!important;font-size:11.5px!important}",
      ".aa-rl{font-style:normal;font-weight:600;font-size:10.5px;color:#8A5A0B;background:#FFF1D6;border:1px solid #F3D9A4;padding:1px 6px;border-radius:5px;margin-left:2px;white-space:nowrap}",
      ".aa-pr{font-size:12.5px!important;line-height:1.7!important}",
      ".aa-yp{height:44px!important;border-radius:12px!important}",
      "@media(max-width:860px){.aa-ri{flex-wrap:wrap}.aa-pr{min-width:0;text-align:left;flex:1;padding-left:34px}.aa-srch{flex-wrap:wrap}.aa-sbox{flex-basis:100%}.aa-bulk{flex:1;justify-content:center}.aa-keys,.aa-sbox .aa-kbd{display:none}}"
    ].join("");
    document.head.appendChild(css);
    var CHECK = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6.2l2.4 2.3 4.6-5"/></svg>';
    form.insertAdjacentHTML("afterend",
      '<div class="aa-srch"><div class="aa-sbox"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
      '<input id="aaName" type="text" placeholder="Search products by name, brand or barcode…" autocomplete="off" spellcheck="false"><span class="aa-kbd" title="Press / to search">/</span></div>' +
      '<button type="button" class="aa-bulk dim" id="aaBulk" title="List the selected products (Ctrl + Enter)">List selected <span class="aa-cnt" id="aaCnt">0</span></button></div>' +
      '<div class="aa-res" id="aaRes"><div class="aa-rbar" id="aaBar"></div><div class="aa-rl" id="aaRl"></div></div>');
    var rule = ov.querySelector(".aa-rule");
    if (rule) {
      // The page's own text still says Rs 15 / Rs 20 - the robot now wins the Buy Box down to Rs 5 profit (24 Oct 2026)
      rule.innerHTML = rule.innerHTML
        .replace(/if that still earns <b>₹15\+ per order<\/b>, otherwise the price that earns <b>₹20 per order<\/b>/, "if that still earns <b>₹15 or 10% per order</b> (never below cost), otherwise the lowest price that does")
        .replace(/can't earn ₹15 are not listed/, "can't earn ₹15 or 10% are not listed");
      rule.insertAdjacentHTML("beforeend", '<br><b>Already listed?</b> The robot <b>relists</b> it: a fresh listing with a new SKU, then the old SKU is deleted (FBA listings are never touched). ' +
        '<b>Product name</b>: search, select products (click or <b>Enter</b>), then <b>List selected</b> (<b>Ctrl + Enter</b>).');
      rule.style.display = "none";
      rule.insertAdjacentHTML("beforebegin", '<button type="button" class="aa-help" id="aaHelp">ⓘ How the robot lists &amp; prices products <span id="aaHelpA">▾</span></button>');
      $("aaHelp").onclick = function () { var o = rule.style.display === "none"; rule.style.display = o ? "" : "none"; $("aaHelpA").textContent = o ? "▴" : "▾"; };
    }

    var pick = new Map(), hits = [], hi = -1, sT = null, lastQ = "", nav = false;   // nav: moving with arrows -> Space selects
    var bcRe = /^\d{8}$|^\d{12,14}$/, isBc = function (t) { return bcRe.test(t); };
    var keyOf = function (p) { return p.barcode ? String(p.barcode).replace(/\D/g, "") : (p.asin ? String(p.asin).toUpperCase() : ""); };
    var okKey = function (k) { return isBc(k) || /^[A-Z0-9]{10}$/.test(k); };
    var listedFor = null, listedSet = new Set();
    var listed = function () { var inv = G.inv() || []; if (listedFor === inv) return listedSet; listedFor = inv; listedSet = new Set();
      inv.forEach(function (x) { x && x.asin && listedSet.add(String(x.asin).toUpperCase()); }); return listedSet; };
    var isMac = /Mac|iPhone|iPad/.test(navigator.platform || "");
    var K = function (t) { return '<span class="aa-kbd">' + t + "</span>"; };

    /* ---- Pricing: same maths as the robot (spapi-sync.js orderProfit), for a new 0.5 kg listing ---- */
    var TGT_P = 20, RULE = "₹10 or 10%";   // same as the robot: profit >= Rs 15 OR 10% of the order (price + shipping), never below cost
    var selfShip = function () { return acct() === "sastastore"; };
    var shipChg = function () { return selfShip() ? 74 : 80; };              // shipping charge the customer pays
    var shipCost = function () { return selfShip() ? 40 : 55; };             // our courier / Easy Ship cost
    var fee = function (p) { return (p > 1000 ? p * 0.08 : 0) + (p <= 300 ? 2 : p <= 500 ? 23 : p <= 1000 ? 48 : 79); };
    function profitAt(cost, p, gstPct) { var r = (gstPct != null && !isNaN(gstPct) ? +gstPct : 5) / 100;
      return Math.round(p + 0.85 * shipChg() - cost - shipCost() - fee(p) - (r > 0 ? (p - cost) * r / (1 + r) : 0) - 3); }
    function minAt(p) { return Math.min(10, 0.10 * (p + shipChg())); }
    function okAt(cost, p, gstPct) { return p >= cost && profitAt(cost, p, gstPct) >= minAt(p); }
    function floorFor(cost, gstPct) { for (var p = Math.max(1, Math.ceil(cost)); p < cost * 4 + 500; p++) if (okAt(cost, p, gstPct)) return p; return null; }
    function priceFor(cost, gstPct, want) { for (var p = Math.max(1, Math.floor(cost)); p < cost * 4 + 500; p++) if (profitAt(cost, p, gstPct) >= want) return p; return null; }
    function costOf(p) { var pr = G.prices()[p.code] || {}, sl = (pr.slabs || p.slabs || []), b = null;
      sl.forEach(function (x) { var v = +x.price; if (v > 0 && (b == null || v < b)) b = v; }); return b; }
    var priceCache = new Map(), priceCacheFor = null;
    function pricing(p) {
      var key = acct() + "|" + p.code;
      if (priceCacheFor !== G.prices()) { priceCache.clear(); priceCacheFor = G.prices(); }
      if (!priceCache.has(key)) priceCache.set(key, pricingRaw(p));
      return priceCache.get(key);
    }
    function pricingRaw(p) {
      var pr = G.prices()[p.code] || {}, cost = costOf(p), mrp = parseFloat(pr.mrp || p.mrp),
        gst = pr.gst != null && pr.gst !== "" ? +pr.gst : (p.gst != null && p.gst !== "" ? +p.gst : null);
      if (!(cost > 0)) return { cost: null, mrp: mrp > 0 ? mrp : null };
      var mn = floorFor(cost, gst), tg = priceFor(cost, gst, TGT_P);
      return { cost: cost, mrp: mrp > 0 ? mrp : null, gst: gst, min: mn, tgt: tg, loss: mn == null || (mrp > 0 && mn > mrp) };
    }
    /* Pack of N (owner 21 Dec 2026 "it is Pack of 2 but tool shows above MRP"): when the ticked ASINs are a Pack of N, cost and MRP
       are N x the single product, so the price check, Min and Target use the pack numbers. */
    function packN(sel) { var a = sel && sel.asins && sel.asins[0]; return a && sel.pk ? (+sel.pk[a] || 1) : 1; }
    function packP(h, sel) { var P = h.P || pricing(h.p), n = packN(sel); if (n <= 1) return P;
      var mrp = P.mrp ? P.mrp * n : null; if (P.cost == null) return { cost: null, mrp: mrp, n: n };
      var c = P.cost * n, mn = floorFor(c, P.gst), tg = priceFor(c, P.gst, TGT_P);
      return { cost: c, mrp: mrp, gst: P.gst, min: mn, tgt: tg, loss: mn == null || (mrp > 0 && mn > mrp), n: n }; }
    // Check a typed price: below the rule (Rs 15 or 10%, never below cost) -> red box + note (the robot would refuse it)
    function checkPrice(h, sel) {
      var v = parseFloat(sel.price); sel.bad = false; sel.note = "";
      if (!(v > 0)) return;
      var P = packP(h, sel), pk = P.n > 1 ? " (Pack of " + P.n + ")" : "";
      if (P.mrp && v > P.mrp) { sel.note = "Above MRP ₹" + Math.floor(P.mrp) + pk + " — robot uses ₹" + Math.floor(P.mrp); return; }
      if (P.cost != null) { var pf = profitAt(P.cost, Math.floor(v), P.gst); sel.note = "Profit ₹" + pf + "/order" + pk; if (!okAt(P.cost, Math.floor(v), P.gst)) { sel.bad = true; sel.note = (Math.floor(v) < P.cost ? "Below cost" : "Only ₹" + pf + "/order") + " — min ₹" + P.min; } }
    }

    function nAs() { var n = 0; pick.forEach(function (v) { n += (v.asins || []).length; }); return n; }
    // Pack-of-1 ASINs of a product that this account does NOT list yet (stIdx from listingIndex ax)
    function freeAsins(h) { if (!stIdx) return []; var me = acct(); return asinsOf(h.p).filter(function (x) { return x[1] === 1 && !(stIdx[x[0]] || []).some(function (v) { return v[0] === me; }); }).map(function (x) { return x[0]; }); }
    function selAllAsins() {
      var all = hits.filter(function (h) { return h.ok && freeAsins(h).length; }), n = 0;
      all.forEach(function (h) { var f = freeAsins(h), s = pick.get(h.k) || { p: h.p, price: "" }; s.asins = s.asins || []; s.pk = s.pk || {};
        if (s.asins.some(function (a) { return (s.pk[a] || 1) !== 1; })) s.asins = [];
        f.forEach(function (a) { if (s.asins.indexOf(a) < 0) { s.asins.push(a); s.pk[a] = 1; n++; } }); pick.set(h.k, s); });
      redrawRows(); bulkBtn(); toast(n ? "✓ " + n + " ASIN" + (n > 1 ? "s" : "") + " ticked - type the ₹ price on each product, then List selected" : "All of them are already ticked");
    }
    function bulkBtn() { $("aaCnt").textContent = pick.size; $("aaBulk").classList.toggle("dim", !pick.size); drawBar(); }
    function drawBar() {
      var bar = $("aaBar"); if (!bar || !hits.length) return;
      var ok = hits.filter(function (h) { return h.ok; }), all = ok.length && ok.every(function (h) { return pick.has(h.k); });
      bar.innerHTML = "<span><b>" + hits.length + "</b> result" + (hits.length > 1 ? "s" : "") + ((hits.total || 0) > hits.length ? " of " + hits.total + " — type more to narrow" : "") + "</span>" +
        (pick.size ? "<span><b>" + pick.size + "</b> selected" + (nAs() ? " · " + nAs() + " ASIN" + (nAs() > 1 ? "s" : "") : "") + "</span>" : "") +
        (hits.some(function (h) { return h.ok && freeAsins(h).length; }) ? '<button type="button" class="aa-lnk" id="aaSelAs" title="Ticks every shown ASIN (Pack of 1) that is NOT listed on this account yet">Select all ASINs not listed here</button>' : "") +
        (ok.length ? '<button type="button" class="aa-lnk" id="aaSelAll">' + (all ? "Unselect all" : "Select all") + "</button>" : "") +
        (pick.size ? '<button type="button" class="aa-lnk" id="aaClr">Clear</button>' : "") +
        '<span class="aa-keys"><span>' + K("↑") + K("↓") + " move</span><span>" + K("Space") + "/" + K("Enter") + " select</span><span>" + K("Tab") + " price</span><span>" + K(isMac ? "⌘" : "Ctrl") + K("A") + " all</span><span>" +
        K(isMac ? "⌘" : "Ctrl") + K("↵") + " list</span><span>" + K("Esc") + " clear</span></span>";
    }
    var rowEls = [];   // row elements of the current results (filled by renderRows)
    function setHi(i, scroll) {
      if (!rowEls.length) { hi = -1; return; }
      if (i >= rowEls.length - 3) moreRows();
      var old = rowEls[hi]; hi = Math.max(0, Math.min(rowEls.length - 1, i));
      if (old && old !== rowEls[hi]) old.classList.remove("hi");
      rowEls[hi].classList.add("hi");
      if (scroll !== false) rowEls[hi].scrollIntoView({ block: "nearest" });
    }
    // Update ONE row after (un)selecting: tick, price box, price text - the photo is not touched
    function updateRow(i) {
      var r = rowEls[i], h = hits[i]; if (!r || !h) return;
      var sel = pick.get(h.k), on = !!sel; if (r.classList.contains("on") === on && !on) return;
      r.classList.toggle("on", on);
      var yp = r.querySelector(".aa-yp");
      if (on && !yp) r.insertAdjacentHTML("beforeend", ypHtml(i, sel)); else if (!on && yp) yp.remove();
      var pr = r.querySelector(".aa-pr"); pr && (pr.innerHTML = priceHtml(h, sel));
      var st = r.querySelector(".aa-sts"); if (st) st.outerHTML = statusHtml(h) || "";
    }
    function ypHtml(i, sel) { return '<label class="aa-yp' + (sel.bad ? " bad" : "") + '" title="Your sale price - required (owner 23 Nov 2026: no auto price). Must still earn ₹15 or 10% per order.">₹<input data-yp="' + i + '" inputmode="decimal" placeholder="price" value="' + esc(sel.price || "") + '"></label>'; }
    // Approved brands (owner 15 Dec 2026): false = this account has a brand list and the product's brand is not on it (relists of listed products allowed)
    function brandOk(h) { return null; }   // Approved brands REMOVED (owner 15 Dec 2026) - every brand can be listed
    function toggle(i) {
      var h = hits[i]; if (!h || !h.ok) return;
      if (!pick.has(h.k) && brandOk(h) === false) return toast("Brand " + (h.p.brand || "unknown") + " is not approved on this account - open Approved brands to allow it", true);
      if (pick.has(h.k)) pick.delete(h.k); else pick.set(h.k, { p: h.p, price: "" });
      updateRow(i); bulkBtn();
    }
    function selectAll() {
      var ok = hits.filter(function (h) { return h.ok && brandOk(h) !== false; }); if (!ok.length) return;
      var all = ok.every(function (h) { return pick.has(h.k); });
      ok.forEach(function (h) { all ? pick.delete(h.k) : (pick.has(h.k) || pick.set(h.k, { p: h.p, price: "" })); });
      hits.forEach(function (h, i) { updateRow(i); }); bulkBtn();
    }

    function priceHtml(h, sel) {
      var P = packP(h, sel);
      if (sel && sel.note) return 'Your price<br><span class="' + (sel.bad ? "lo" : "gd") + '">' + esc(sel.note) + "</span>";
      if (P.cost == null) return "Cost —<br>from mapping";
      var tg = P.tgt && (!P.mrp || P.tgt <= P.mrp) ? P.tgt : (P.mrp ? Math.floor(P.mrp) : P.tgt);
      return (P.n > 1 ? '<span class="gd">Pack of ' + P.n + " · MRP ₹" + Math.floor(P.mrp || 0) + "</span><br>" : "") + "Cost <b>₹" + P.cost.toFixed(2) + "</b>" + (P.gst != null ? " · GST " + P.gst + "%" : "") + "<br>" +
        (P.loss ? '<span class="lo">Can\'t earn ' + RULE + (P.mrp ? " under MRP" : "") + "</span>" :
          "Min <b>₹" + P.min + '</b> · Target <span class="gd">₹' + tg + "</span>");
    }
    // Re-render rows in place (keeps scroll + highlight) after selection changes
    function redrawRows() { hits.forEach(function (h, i) { updateRow(i); }); }
    // Search index: each product's lowercase text + key, built once per catalogue (not on every keystroke)
    var ixFor = null, ixList = [];
    function index(products) {
      if (ixFor === products && ixList.length) return ixList;
      ixFor = products; ixList = [];
      products.forEach(function (p) { if (!p || !p.name) return; var k = keyOf(p);
        ixList.push({ p: p, k: k, ok: okKey(k), t: (p.name + " " + (p.brand || "") + " " + (p.code || "") + " " + (p.barcode || "")).toLowerCase() }); });
      return ixList;
    }
    async function search() {
      var q = $("aaName").value.trim().toLowerCase(), box = $("aaRes"), rl = $("aaRl");
      rowEls = [];
      var bxW = box.closest(".aa-box"); bxW && bxW.classList.toggle("aa-srch-on", q.length >= 2);   // owner 18 Dec 2026: results fill the big window
      if (q.length < 2) { box.style.display = "none"; rl.innerHTML = ""; hits = []; hi = -1; lastQ = ""; return; }
      box.style.display = "block";
      var lv = G.lots();
      if (!lv) { $("aaBar").innerHTML = ""; rl.innerHTML = '<div class="aa-msg">Product list not available on this page.</div>'; return; }
      if (!lv.products) {
        $("aaBar").innerHTML = ""; rl.innerHTML = '<div class="aa-msg">Loading LOTS catalogue…</div>';
        try { var ld = G.load(); ld && await ld(); } catch (e) {}
        if (!lv.products) { rl.innerHTML = '<div class="aa-msg">Could not load the LOTS catalogue — check internet.</div>'; return; }
      }
      stLoad();
      var qt = q.split(/\s+/).filter(Boolean), L = listed(), ix = index(lv.products), found = [];
      for (var n = 0; n < ix.length; n++) { var t = ix[n].t, ok = true; for (var w = 0; w < qt.length; w++) if (t.indexOf(qt[w]) < 0) { ok = false; break; } if (ok) found.push(ix[n]); }
      // Sort only what is shown: listable first, names starting with the search first, then A-Z (plain compare - fast)
      var q0 = qt[0], rank = function (x) { return (x.ok ? 0 : 2) + (x.t.indexOf(q0) === 0 ? 0 : 1); };
      var total = found.length, cmp = function (a, b) { return rank(a) - rank(b) || (a.t < b.t ? -1 : a.t > b.t ? 1 : 0); };
      if (total > 400) {   // many matches: pick the best 80 by rank without sorting everything
        var bk = [[], [], [], []]; found.forEach(function (x) { var r = rank(x); bk[r].length < 80 && bk[r].push(x); });
        found = bk[0].concat(bk[1], bk[2], bk[3]).slice(0, 80);
      }
      found.sort(cmp);
      hits = found.slice(0, 80).map(function (x) { var p = x.p; return { p: p, k: x.k, ok: x.ok, listed: !!(p.asin && L.has(String(p.asin).toUpperCase())) }; });
      hits.total = total;
      if (!hits.length) { $("aaBar").innerHTML = ""; rl.innerHTML = '<div class="aa-msg">No product matches “' + esc(q) + '” — try fewer words.</div>'; hi = -1; return; }
      renderRows();
      drawBar();
      setHi(q === lastQ && hi >= 0 ? hi : 0, false); lastQ = q;
    }
    /* ---- Status on Amazon per account (owner 9 Dec 2026: "show buy box held / lost / not selling / other seller account + sales of the last
       7, 14, 21, 30 days - helps relisting"). Data: listingIndex/<acct> field `ax` {ASIN:[bb,u7,u14,u21,u30,stock,price]} written by every
       SP-API sync. 5 reads per Add ASIN use (cached 10 min). The product's ASIN = the LOTS item's own ASIN, else the saved mappings. ---- */
    var stIdx = null, stAt = 0, stBusy = false, revFor = null, rev = {}, stRl = {};
    /* owner 21 Dec 2026 "show how many days ago it was relisted": newest listing date per account + ASIN from listingIndex nx [lo, od, n, fc]
       + skus.<sku>.a. Relist = SKU ends -R<n> / -R<time>, or the account has 2+ SKUs of the ASIN. Same 5 reads as before, 0 extra. */
    function odMs(v) { if (v == null || v === "") return null; if (typeof v === "number") return v < 1e11 ? v * 1000 : v; var m = String(v).match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/); if (m) v = m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2); var t = Date.parse(v); return isNaN(t) ? null : t; }
    function rlTxt(r) { if (!r || r.d == null) return ""; var dd = Math.max(0, Math.floor((Date.now() - r.d) / 864e5));
      return (r.re ? "Relisted " : "Listed ") + (dd === 0 ? "today" : dd + "d ago"); }
    var ST_ACC = function () { var l = ["praso", "sastastore", "vishal", "munda", "aikm"]; try { (SPAPI_ACCOUNTS || []).forEach(function (a) { a && a.label && l.indexOf(a.label) < 0 && l.push(a.label); }); } catch (e) {} return l; };
    var ST_NM = { praso: "Praso", sastastore: "Sasta", vishal: "Vishal", munda: "Munda", aikm: "AIKM" };
    var ST_BB = { H: ["Buy Box held", "h"], L: ["Buy Box lost", "l"], O: ["Our other account has it", "o"], N: ["Not selling", "n"], B: ["No live offer", "b"], S: ["Out of stock", "s"], "": ["Status unknown", "s"] };
    function stLoad() {
      if (stBusy || (stIdx && Date.now() - stAt < 6e5) || typeof fbDb === "undefined" || !fbDb) return;
      stBusy = true;
      Promise.all(ST_ACC().map(function (a) { return fbDb.collection("listingIndex").doc(a).get().then(function (d) { var x = d.exists ? d.data() : {}, ax = {}, nx = {}; try { ax = JSON.parse(x.ax || "{}") || {}; } catch (e) {} try { nx = JSON.parse(x.nx || "{}") || {}; } catch (e) {}
          var rl = {}; Object.keys(x.skus || {}).forEach(function (sku) { var v = x.skus[sku] || {}, asin = String(v.a || "").toUpperCase(); if (!asin) return; var od = odMs((nx[sku] || [])[1]);
            var r = rl[asin] = rl[asin] || { d: null, n: 0, re: false }; r.n++; if (/-R\d+$/i.test(sku)) r.re = true; if (od != null && (r.d == null || od > r.d)) r.d = od; });
          Object.keys(rl).forEach(function (k) { if (rl[k].n > 1) rl[k].re = true; });
          return [a, ax, rl]; }).catch(function () { return [a, {}, {}]; }); }))
        .then(function (res) { var ix = {}, rr = {}; res.forEach(function (r) { Object.keys(r[1]).forEach(function (asin) { (ix[asin] = ix[asin] || []).push([r[0]].concat(r[1][asin])); });
            Object.keys(r[2] || {}).forEach(function (asin) { (rr[asin] = rr[asin] || {})[r[0]] = r[2][asin]; }); });
          stRl = rr; stIdx = ix; stAt = Date.now(); stBusy = false; if (rowEls.length) { var keep = hi; renderRows(); setHi(keep, false); } })
        .catch(function () { stBusy = false; });
    }
    function asinsOf(p) {
      var out = [], m = null; try { m = STORE.asinLotsMap; } catch (e) {}
      if (m && revFor !== m) { revFor = m; rev = {}; Object.keys(m).forEach(function (asin) { var r = m[asin] || {}, parts = r.parts && r.parts.length ? r.parts : (r.code ? [{ code: r.code, qty: 1 }] : []);
        if (parts.length === 1 && parts[0].code) (rev[parts[0].code] = rev[parts[0].code] || []).push([asin.toUpperCase(), +parts[0].qty || 1]); }); }
      if (p.asin) out.push([String(p.asin).toUpperCase(), 1]);
      (rev[p.code] || []).forEach(function (x) { if (!out.some(function (y) { return y[0] === x[0]; })) out.push(x); });
      return out.slice(0, 6);
    }
    /* Pick the ASIN to list (owner 9 Dec 2026, "yes do it"): a product can carry several ASINs (its own + saved mappings). Click one ->
       the product is selected and the robot lists EXACTLY that ASIN (request saved by ASIN, not by barcode). Click it again = back to
       "robot finds it by barcode". */
    function statusHtml(h) {
      var p = h.p, sel = pick.get(h.k);
      if (!stIdx) return "";
      var list = asinsOf(p); if (!list.length) return "";
      var many = list.length > 1;
      var me = acct(), HERE = { H: "Listed · Buy Box ✓", L: "Listed · Buy Box lost", O: "Listed · our other account has Buy Box", N: "Listed · not selling", B: "Listed · no live offer", S: "Listed · out of stock", "": "Listed" };
      var rows = list.map(function (x) { var l = stIdx[x[0]] || [], on = !!(sel && sel.asins && sel.asins.indexOf(x[0]) >= 0);
        var head = '<button type="button" class="aa-sa' + (on ? " on" : "") + '" data-pa="' + esc(x[0]) + '" data-pk="' + x[1] + '" title="' + (on ? "Selected - the robot lists THIS ASIN (click to remove)" : "Select this ASIN to list") + '">' +
          '<span class="aa-cb">' + (on ? "✓" : "") + "</span>" + esc(x[0]) + (x[1] > 1 ? " · Pack of " + x[1] : "") + "</button>";
        var mine = l.filter(function (v) { return v[0] === me; })[0];
        var rlA = stRl[x[0]] || {}, rlMe = rlTxt(rlA[me]);
        var here = mine ? '<span class="aa-here ' + ((ST_BB[mine[1]] || ST_BB[""])[1] === "h" ? "h" : (ST_BB[mine[1]] || ST_BB[""])[1]) + '">' + (HERE[mine[1]] || "Listed") + (rlMe ? ' · <span class="aa-rl">' + rlMe + "</span>" : "") + "</span>" : '<span class="aa-here no">Not listed here</span>';
        l = l.filter(function (v) { return v[0] !== me; });
        if (!l.length) return '<div class="aa-st">' + head + here + (mine ? "" : '<span class="aa-sc s">Not on other accounts</span>') + "</div>";
        return '<div class="aa-st">' + head + here + l.map(function (v) { var b = ST_BB[v[1]] || ST_BB[""], u = v.slice(2, 6);
          return '<span class="aa-sc ' + b[1] + '" title="' + esc(ST_NM[v[0]] || v[0]) + " · " + b[0] + " · stock " + (v[6] || 0) + (v[7] ? " · our price ₹" + v[7] : "") + '"><b>' + esc(ST_NM[v[0]] || v[0]) + "</b> " + b[0] + (rlTxt(rlA[v[0]]) ? ' <em class="aa-rl">' + rlTxt(rlA[v[0]]) + "</em>" : "") +
            '<i>' + u.map(function (n, k) { return '<u class="' + (n ? "y" : "") + '">' + [7, 14, 21, 30][k] + "d " + n + "</u>"; }).join("") + "</i></span>"; }).join("") + "</div>"; });
      var na = sel && sel.asins ? sel.asins.length : 0;
      // owner 18 Dec 2026: lowest price of ALL sellers incl. shipping (+ Buy Box), from any of our accounts that lists the ASIN
      var P0 = h.P || pricing(p);
      rows = rows.map(function (r, k) { var x = list[k], all = stIdx[x[0]] || [], lo = null, bb = null, at = "";
        all.forEach(function (v) { var l = +v[8], b = +v[9]; if (l > 0 && (lo == null || l < lo)) { lo = l; at = ST_NM[v[0]] || v[0]; } if (b > 0 && bb == null) bb = b; });
        if (lo == null) return r.replace(/<\/div>$/, '<span class="aa-lp na" title="No offer data - none of our accounts lists this ASIN">Lowest price: not known</span></div>');
        var min = x[1] > 1 || P0.min == null ? null : P0.min, bad = min != null && lo < min;
        var t = "Lowest price of all sellers incl. shipping (from " + at + "'s last offers read)" + (bb ? " · Buy Box ₹" + bb : "") + (min != null ? " · your safe minimum ₹" + min : "");
        return r.replace(/<\/div>$/, '<span class="aa-lp' + (bad ? " bad" : "") + '" title="' + esc(t) + '">Lowest ₹' + lo + ' <i>incl. ship</i>' + (bb && bb !== lo ? " · BB ₹" + bb : "") + (bad ? " · below your min ₹" + min : "") + "</span></div>"); });
      var note = sel ? (na ? '<div class="aa-pk on">Will list ' + (na > 1 ? na + " ASINs: " : "ASIN ") + "<b>" + sel.asins.map(esc).join(", ") + "</b></div>" : (many ? '<div class="aa-pk">Tick the ASINs to list · none ticked = the robot picks by barcode</div>' : "")) : "";
      return '<div class="aa-sts">' + rows.join("") + note + "</div>";
    }
    // Draw rows in chunks of 30: the first chunk at once, more when you scroll / arrow near the end (keeps typing smooth)
    var CHUNK = 30;
    function renderRows() { $("aaRl").innerHTML = ""; rowEls = []; moreRows(); }
    function moreRows() {
      var from = rowEls.length; if (from >= hits.length) return false;
      var prices = G.prices() || {}, rl = $("aaRl");
      rl.insertAdjacentHTML("beforeend", hits.slice(from, from + CHUNK).map(function (h, j) { var i = from + j;
        var pr = prices[h.p.code] || {}, mrp = parseFloat(pr.mrp || h.p.mrp), st = parseFloat(pr.qty), im = pr.img || h.p.img;
        var img = '<span class="aa-im">' + (im ? '<img src="' + esc(im) + '" loading="lazy" alt="" onerror="this.remove()">' : "") + "</span>";
        var meta = [mrp > 0 ? '<span class="mrp">MRP ₹' + mrp + "</span>" : "",
          isNaN(st) ? "" : (st > 0 ? '<span class="aa-dot in">' + st + " in stock</span>" : '<span class="aa-dot out">Out of stock</span>'),
          h.p.barcode ? '<span class="mono">' + esc(h.p.barcode) + "</span>" : "", h.p.asin ? '<span class="mono">' + esc(h.p.asin) + "</span>" : "",
          !h.p.barcode && !h.p.asin ? "Code " + esc(h.p.code) : ""].filter(Boolean).join("");
        var bOk = brandOk(h);
        /* owner 20 Dec 2026: CHECK ONLY (no blocking) - is the brand in the approved list of the account we list on? */
        var baA = window.aikmListAcct ? window.aikmListAcct() : acct(), baV = window.aikmBrands && h.p.brand ? window.aikmBrands.ok(baA, h.p.brand) : null;
        if (baV === true) meta += '<span class="aa-dot in" title="Brand is in this account\'s approved list">✓ ' + esc(h.p.brand) + " approved</span>";
        else if (baV === false) meta += '<span class="aa-dot out" title="Brand is NOT in this account\'s approved list (Approved brands). Amazon may refuse it.">⚠ ' + esc(h.p.brand) + " not approved</span>";   // owner 15 Dec 2026: approved brands per account (console/brand-approval.js)
        var tag = !h.ok ? '<span class="aa-tag no">No barcode / ASIN</span>' : bOk === false ? '<span class="aa-tag bn" title="Approve this brand in Approved brands to list it on this account">Brand ' + esc(h.p.brand || "unknown") + " not approved</span>" : h.listed ? '<span class="aa-tag re">Listed · will relist</span>' : "";
        h.P = pricing(h.p); var sel = pick.get(h.k);
        var prc = '<div class="aa-pr" data-pr="' + i + '">' + priceHtml(h, sel) + "</div>";
        var yp = sel ? ypHtml(i, sel) : "";
        return '<div class="aa-ri' + (h.ok ? "" : " off") + (pick.has(h.k) ? " on" : "") + '" data-i="' + i + '"><span class="aa-ck">' + CHECK + "</span>" + img +
          '<div class="aa-rn"><b>' + esc(h.p.name) + '</b><div class="aa-meta">' + meta + "</div>" + statusHtml(h) + "</div>" + tag + prc + yp + "</div>";
      }).join(""));
      rowEls = Array.prototype.slice.call(rl.children);
      return true;
    }

    var inp = $("aaName");
    inp.addEventListener("focus", function () { var lv = G.lots(); if (lv && lv.products && ixFor !== lv.products) setTimeout(function () { index(lv.products); }, 0); });
    inp.addEventListener("input", function () { clearTimeout(sT); sT = setTimeout(search, 150); });
    inp.addEventListener("keydown", function (e) {
      var mod = e.ctrlKey || e.metaKey;
      // Space selects the highlighted product once you are moving with the arrows; while typing it is a normal space
      if (e.key === " " && !mod && nav && hi >= 0 && hits.length) { e.preventDefault(); toggle(hi); return; }
      if (e.key.length === 1 && e.key !== " " && !mod) nav = false;   // typing letters -> back to typing mode
      if (e.key === "Backspace" || e.key === "Delete") nav = false;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { nav = true; }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!hits.length) return; e.preventDefault();
        var d = e.key === "ArrowDown" ? 1 : -1;
        if (e.shiftKey && hi >= 0 && hits[hi] && hits[hi].ok && !pick.has(hits[hi].k)) toggle(hi);   // Shift+↑/↓ selects while moving
        setHi(hi + d);
        if (e.shiftKey && hits[hi] && hits[hi].ok && !pick.has(hits[hi].k)) toggle(hi);
      } else if (e.key === "Tab" && !e.shiftKey && hi >= 0 && hits[hi] && pick.has(hits[hi].k)) {
        var box = $("aaRl").querySelector('[data-yp="' + hi + '"]'); if (box) { e.preventDefault(); box.focus(); box.select(); }
      } else if (e.key === "Enter" && mod) { e.preventDefault(); $("aaBulk").click(); }
      else if (e.key === "Enter") { e.preventDefault(); if (hi >= 0) { toggle(hi); } }
      else if (mod && (e.key === "a" || e.key === "A") && hits.length) { e.preventDefault(); selectAll(); }   // Ctrl+A = select all results (again = unselect)
      else if (e.key === "Escape" && (inp.value || pick.size)) {
        e.preventDefault(); e.stopPropagation();   // first Esc clears; Esc on an empty box closes the window
        if (inp.value) { inp.value = ""; search(); } else { pick.clear(); redrawRows(); bulkBtn(); }
      }
    });
    // "/" or Ctrl+K anywhere in the window jumps to the name search
    document.addEventListener("keydown", function (e) {
      if (ov.style.display !== "flex") return;
      var t = e.target, typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
      if ((e.key === "/" && !typing) || ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K"))) { e.preventDefault(); inp.focus(); inp.select(); }
    });
    $("aaRl").addEventListener("mousedown", function (e) { if (e.target.closest(".aa-yp")) return; if (e.target.closest(".aa-ri")) e.preventDefault(); });   // keep focus in the search box
    $("aaRl").addEventListener("click", function (e) {
      var pa = e.target.closest("[data-pa]");
      if (pa) { e.stopPropagation(); var r0 = pa.closest(".aa-ri"), i0 = r0 ? +r0.dataset.i : -1, h0 = hits[i0]; if (!h0 || !h0.ok) return;
        if (!pick.has(h0.k)) { pick.set(h0.k, { p: h0.p, price: "" }); }
        var s0 = pick.get(h0.k), A0 = pa.dataset.pa, pk0 = +pa.dataset.pk || 1; s0.asins = s0.asins || []; s0.pk = s0.pk || {};
        var at = s0.asins.indexOf(A0);
        if (at >= 0) s0.asins.splice(at, 1);
        else { if (s0.asins.some(function (a) { return (s0.pk[a] || 1) !== pk0; })) { s0.asins = []; toast("Pack sizes differ - one price can't fit both, so only this ASIN is ticked now"); } s0.asins.push(A0); s0.pk[A0] = pk0; }
        if (!s0.asins.length && !s0.price) { pick.delete(h0.k); updateRow(i0); bulkBtn(); return; }
        r0.classList.add("on"); if (!r0.querySelector(".aa-yp")) r0.insertAdjacentHTML("beforeend", ypHtml(i0, s0));
        var st0 = r0.querySelector(".aa-sts"); if (st0) st0.outerHTML = statusHtml(h0) || "";
        if (s0.price) { checkPrice(h0, s0); var yb0 = r0.querySelector(".aa-yp"); yb0 && yb0.classList.toggle("bad", !!s0.bad); }
        var pr0 = r0.querySelector(".aa-pr"); pr0 && (pr0.innerHTML = priceHtml(h0, s0));
        setHi(i0, false); bulkBtn(); return; }
    });
    $("aaRl").addEventListener("click", function (e) { if (e.target.closest(".aa-yp") || e.target.closest("[data-pa]")) return; var r = e.target.closest(".aa-ri"); if (!r) return; var i = +r.dataset.i; setHi(i, false); toggle(i); nav = true; inp.focus(); });
    $("aaRl").addEventListener("scroll", function () { var rl = this; if (rl.scrollTop + rl.clientHeight > rl.scrollHeight - 200) moreRows(); }, { passive: true });
    $("aaRl").addEventListener("mouseover", function (e) { var r = e.target.closest(".aa-ri"); if (r && +r.dataset.i !== hi) setHi(+r.dataset.i, false); });
    // "Your price" box: live profit check; Enter / Esc goes back to the search box
    $("aaRl").addEventListener("input", function (e) {
      var i = e.target.dataset.yp; if (i == null) return; var h = hits[+i], sel = h && pick.get(h.k); if (!sel) return;
      sel.price = e.target.value.replace(/[^0-9.]/g, ""); checkPrice(h, sel);
      e.target.parentNode.classList.toggle("bad", !!sel.bad); var pr = $("aaRl").querySelector('[data-pr="' + i + '"]'); pr && (pr.innerHTML = priceHtml(h, sel));
    });
    $("aaRl").addEventListener("keydown", function (e) {
      if (e.target.dataset.yp == null) return;
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $("aaBulk").click(); return; }
      if (e.key === "Enter" || e.key === "Escape") { e.preventDefault(); e.stopPropagation(); inp.focus(); }
    });
    $("aaBar").addEventListener("click", function (e) {
      if (e.target.id === "aaSelAll") { selectAll(); inp.focus(); }
      if (e.target.id === "aaSelAs") { selAllAsins(); inp.focus(); }
      if (e.target.id === "aaClr") { pick.clear(); redrawRows(); bulkBtn(); inp.focus(); }
    });
    $("aaBulk").onclick = async function () {
      if (!pick.size) return toast("Select one or more products first", true);
      var db = G.db(); if (!db) return toast("Not connected — reload the page", true);
      var items = Array.from(pick.entries()), bad = items.filter(function (e) { return e[1].bad; });
      // owner 23 Nov 2026: sale price is required for every selected product (auto price created loss listings)
      var noPrice = items.filter(function (e) { return !(parseFloat(e[1].price) > 0); });
      if (noPrice.length) { toast("Type the sale price for " + noPrice.length + " selected product" + (noPrice.length > 1 ? "s" : "") + " (₹ box on the row) — no auto price any more", true);
        var bi = hits.findIndex(function (h) { return h.k === noPrice[0][0]; }), box = bi >= 0 && $("aaRl").querySelector('[data-yp="' + bi + '"]'); box && box.focus(); return; }
      if (bad.length) return toast("⚠ " + bad.length + " price" + (bad.length > 1 ? "s are" : " is") + " below the " + RULE + " profit rule (red box) — raise it or clear it for auto price", true);
      var qty = Math.max(1, parseInt($("aaQty").value) || 10), b = $("aaBulk");
      b.classList.add("busy");
      try {
        for (var i = 0; i < items.length; i += 400) {
          var batch = db.batch();
          items.slice(i, i + 400).forEach(function (e0) {
            var list = (e0[1].asins && e0[1].asins.length) ? e0[1].asins : [null];   // owner 18 Dec 2026: several ASINs per product -> one request each
            list.forEach(function (one) { var e = [e0[0], { p: e0[1].p, price: e0[1].price, asin: one }];
            var k = e[0], p = e[1].p, wp = parseFloat(e[1].price), ch = e[1].asin || null, bc = !ch && isBc(k);
            if (ch) k = ch;   // owner picked the exact ASIN -> list that one (no barcode lookup)
            batch.set(db.collection("spapiAddAsin").doc((window.aikmListAcct ? window.aikmListAcct() : acct()) + "_" + (bc ? "bc_" : "") + k), { account: (window.aikmListAcct ? window.aikmListAcct() : acct()), asin: bc ? "" : k, barcode: bc ? k : null, name: p.name || null,
              lotsBarcode: ch && isBc(e[0]) ? e[0] : null, pickedAsin: !!ch, lotsCode: p.code ? String(p.code) : null, lotsPk: ch && e0[1].pk ? (+e0[1].pk[ch] || 1) : 1,   /* owner 26 Dec 2026: robot auto-maps the new listing to this LOTS product */
              qty: qty, cost: null, mrp: null, gst: null, wantPrice: wp > 0 ? wp : null, status: "pending", requestedAt: Date.now(), error: null, price: null, profit: null });
            });
          });
          await batch.commit();
        }
        var nq = items.reduce(function (t, e) { return t + Math.max(1, (e[1].asins || []).length); }, 0);
        toast("✓ " + nq + " listing" + (nq > 1 ? "s" : "") + " queued" + " on " + (window.aikmListAcctName ? window.aikmListAcctName() : "") + " — the robot lists " + (items.length > 1 ? "them" : "it") + " at the next sync");
        pick.clear(); bulkBtn(); inp.value = ""; search(); inp.focus();
      } catch (e) { toast("⚠ Not saved: " + (e.message || e), true); } finally { b.classList.remove("busy"); }
    };
    initList(ov);
    initAttention();
    initMapFix();
    initManualPrice(ov, form);
    return true;
  }

  /* ===== Manual sale price (owner 23 Nov 2026: "deploy sale price to be entered manually, listing has been created in loss") =====
     1. ASIN / barcode box: a required "Sale price ₹" field; List on Amazon saves it as wantPrice (robot uses it, still refuses below ₹15 / 10%).
     2. Rows the robot sent back as "needs_price" get a "Set price" button. */
  function initManualPrice(ov, form) {
    if (window.__aaManualPrice || !form) return; window.__aaManualPrice = true;
    var go = $("aaGo"), ta = $("aaAsin"); if (!go || !ta) return;
    /* Owner 26 Nov 2026: "we submit multiple ASINs - deploy sale price per ASIN with checking purchase cost".
       The single Sale price / Cost / MRP boxes are replaced by a table under the form: one row per pasted ASIN / barcode with
       purchase cost (mapping / LOTS, editable), MRP, its own Sale price and a profit check with the ROBOT's maths (orderProfit in
       spapi-sync.js: price + buyer shipping - cost - courier/Easy Ship - fees x1.18; GST_CASH off, RETURN_BUF 0). Red rows can't be queued.
       Paste "ASIN price" per line (or two Excel columns) to fill prices too. Each row saves its own wantPrice (+ typed cost / MRP). */
    ["aaCost", "aaMrp"].forEach(function (id) { var l = $(id) && $(id).closest("label"); l && (l.style.display = "none"); });
    form.style.gridTemplateColumns = "minmax(0,3fr) minmax(0,.7fr) minmax(0,.7fr) auto";
    ta.placeholder = "One per line. Add the price after it to paste prices too:\nB0081X6QFL  249\n8901030865278  120";
    if (!$("aapCss")) document.head.insertAdjacentHTML("beforeend", '<style id="aapCss">' +
      /* review mode (owner 26 Nov 2026 "too compact, unable to review"): while ASINs are pasted the table takes the whole window */
      '.aa-box.aap-on{width:min(1320px,98vw);height:94vh}.aa-box.aap-on>#aapBox~*{display:none!important}' +
      '#aapBox{margin:0;border-top:1px solid var(--line,#E6E1D6);background:#fff;display:none;flex-direction:column;min-height:0}.aa-box.aap-on #aapBox{display:flex;flex:1}' +
      '#aapBox .aap-h{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 22px;background:var(--cream,#FBF8F1);border-bottom:1px solid var(--line,#E6E1D6)}' +
      '#aapBox .aap-chips{display:flex;gap:8px;flex-wrap:wrap}' +
      "#aapBox .aap-chip{all:unset;cursor:pointer;font:600 13px 'Inter',sans-serif;padding:7px 13px;border-radius:999px;border:1px solid var(--line,#E6E1D6);background:#fff;color:var(--ink-2,#4A4F5C)}" +
      '#aapBox .aap-chip b{margin-left:5px}#aapBox .aap-chip.on{background:var(--navy,#14213D);color:#fff;border-color:var(--navy,#14213D)}' +
      '#aapBox .aap-chip.c-bad b{color:#B42318}#aapBox .aap-chip.c-warn b{color:#A86A12}#aapBox .aap-chip.c-ok b{color:#1E7A4B}#aapBox .aap-chip.on b{color:#fff}' +
      '#aapBox .aap-all{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--ink-2,#4A4F5C)}' +
      '#aapBox .aap-note{padding:8px 22px;font-size:12.5px;color:var(--ink-2,#4A4F5C);border-bottom:1px solid var(--line-2,#F0ECE3)}' +
      '#aapBox .aap-scroll{flex:1;overflow:auto;min-height:0}#aapBox table{width:100%;border-collapse:collapse;font-size:14px}' +
      "#aapBox th{position:sticky;top:0;background:#fff;text-align:left;font:600 11.5px 'Inter',sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#8B909B);padding:11px 14px;border-bottom:1px solid var(--line,#E6E1D6);z-index:1;white-space:nowrap}" +
      '#aapBox td{padding:13px 14px;border-bottom:1px solid var(--line-2,#F0ECE3);vertical-align:middle}#aapBox tbody tr:hover td{background:#FCFAF5}' +
      '#aapBox tr.r-bad td{background:#FFF8F7}#aapBox td.num{color:var(--muted,#8B909B);font-size:12px;width:28px}' +
      '#aapBox .aap-n{font-weight:600;color:var(--navy,#14213D);line-height:1.35;max-width:440px;white-space:normal}' +
      '#aapBox .aap-s{font-size:12px;color:var(--muted,#8B909B);margin-top:3px;font-family:ui-monospace,monospace}#aapBox .aap-s a{color:inherit}' +
      "#aapBox input{width:110px;height:38px;border:1px solid var(--line,#E6E1D6);border-radius:9px;padding:0 10px;font:600 14px 'Inter',sans-serif;background:#fff;box-sizing:border-box}" +
      '#aapBox .aap-all input{width:96px;height:34px}' +
      '#aapBox input:focus{outline:none;border-color:var(--gold,#C9A24B);box-shadow:0 0 0 3px rgba(201,162,75,.15)}#aapBox input.need{border-color:#E9B949;background:#FFFBEA}#aapBox input.pre{background:#F6F1E4;border-color:#D9C79A}' +
      '#aapBox .aap-tag{display:inline-block;font-size:13px;font-weight:600;border-radius:999px;padding:6px 12px;white-space:nowrap}' +
      '#aapBox .ok{background:#E7F4EC;color:#1E7A4B}#aapBox .warn{background:#FFF4DB;color:#A86A12}#aapBox .bad{background:#FDECEA;color:#B42318}#aapBox .na{background:#F1F2F4;color:#6B7280}' +
      '#aapBox .aap-p{display:flex;gap:10px;align-items:flex-start}#aapBox .aap-img{width:44px;height:44px;flex:0 0 44px;border-radius:8px;object-fit:contain;background:#fff;border:1px solid #E6E1D3}#aapBox .aap-img.e{display:flex;align-items:center;justify-content:center;color:#B8A06A;font-weight:700;background:#FBF8F0}' +
      '#aapBox .aap-pi{min-width:0}#aapBox .aap-mp{font-size:12.5px;margin-top:3px;line-height:1.45}#aapBox .aap-mp.m-ok{color:#1F6F43}#aapBox .aap-mp.m-no{color:#B54708}' +
      '#aapBox .aap-map{all:unset;cursor:pointer;margin-left:6px;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:600;background:#0F1E3D;color:#F5E6C4}#aapBox .aap-mp.m-ok .aap-map{background:#fff;color:#0F1E3D;border:1px solid #D8CFB8}#aapBox .aap-map:hover{filter:brightness(1.15)}' +
      '#aapBox select.aap-ac{height:38px;max-width:150px;border:1px solid var(--line,#E6E1D6);border-radius:9px;padding:0 8px;font:600 13px Inter,sans-serif;background:#fff;color:#4A5468;cursor:pointer}#aapBox select.aap-ac.set{background:#0F1E35;color:#fff;border-color:#0F1E35}#aapBox select.aap-ac:focus{outline:none;border-color:var(--gold,#C9A24B)}' +
      '#aapBox input.mq{width:74px}#aapBox #aapMaxAll{width:70px}' +
      '#aapBox .aap-x{all:unset;cursor:pointer;color:var(--muted,#8B909B);font-size:18px;padding:4px 8px;border-radius:8px}#aapBox .aap-x:hover{color:#B42318;background:#FDECEA}' +
      '#aapBox .aap-empty{padding:40px;text-align:center;color:var(--muted,#8B909B)}' +
      '#aapBox .aap-sug{display:inline-flex;align-items:center;gap:6px}#aapBox .aap-sug input{width:64px}#aapBox .aap-sep{width:1px;height:22px;background:var(--line,#E6E1D6);margin:0 6px}' +
      '#aapBox .aa-mini.gold{background:#FBF6EA;border-color:#E2CF9F;color:#7A5B12}#aapBox .aa-mini.gold:hover{background:var(--gold,#C9A24B);color:#fff;border-color:var(--gold,#C9A24B)}' +
      '#aapBox .aap-lo{font-size:11.5px;color:#067647;margin:3px 0 2px}.aap-lo b{font-weight:700}.aap-lo.old{color:#B54708}.aap-lo.none{color:#98A2B3}.aap-pp{font-size:10.5px;color:#667085;margin-top:3px;line-height:1.35}.aap-sg{margin-top:6px;font-size:12px;color:#4A5468;white-space:nowrap}#aapBox .aap-sg b{color:var(--navy,#14213D)}#aapBox .aap-sg.low b{color:#A86A12}#aapBox .aap-sg.no{color:#B42318}#aapBox .aap-sg.is{color:#1E7A4B;font-weight:600}' +
      "#aapBox .aap-use{all:unset;cursor:pointer;margin-left:4px;font:700 11px 'Inter',sans-serif;color:#7A5B12;border:1px solid #E2CF9F;background:#FBF6EA;border-radius:6px;padding:1px 8px}#aapBox .aap-use:hover{background:var(--gold,#C9A24B);color:#fff}" + '</style>');
    form.insertAdjacentHTML("afterend", '<div id="aapBox"></div>');
    var box = $("aapBox"), edits = {}, tmr = null, flt = "all";
    /* Previous sale prices (owner 26 Nov 2026: "robot to prefill previous sale prices, we change if required"): our own price for the
       ASIN from listingIndex/<acct> of every account (main Firebase, SKU -> a ASIN, p price, q stock). This account first (in-stock SKU
       first), else the lowest in-stock price on our other accounts, else any. ~5 reads per Add ASIN use, cached 10 min. */
    var prevIdx = null, prevAt = 0, prevBusy = false, titleIdx = {}, lastIdx = {};
    /* Product title (owner 27 Nov 2026 "option for product title and mapping"): Amazon title from this account's listings (full name), else our
       listing on any account (listingIndex nx, 70 chars). Unknown = ASIN not listed by us yet. */
    function amzInfo(asin) { var r = { t: "", img: "" }; if (!asin) return r;
      try { (spapiInventoryRaw || []).some(function (i) { if (String(i.asin || "").toUpperCase() !== asin) return false; r.t = r.t || i.name || ""; r.img = r.img || i.img || ""; return r.t && r.img; }); } catch (e) {}
      if (!r.t) r.t = titleIdx[asin] || ""; return r; }
    var ACCS = function () { var l = ["praso", "sastastore", "vishal", "munda", "aikm"]; try { (SPAPI_ACCOUNTS || []).forEach(function (a) { a && a.label && l.indexOf(a.label) < 0 && l.push(a.label); }); } catch (e) {} return l; };
    var accName = function (l) { try { var f = (SPAPI_ACCOUNTS || []).find(function (a) { return a.label === l; }); if (f) return f.name; } catch (e) {} return ({ praso: "Praso", sastastore: "Sasta Store", vishal: "Vishal", munda: "Munda", aikm: "AIKM" })[l] || l; };
    function loadPrev() {
      if (prevBusy || (prevIdx && Date.now() - prevAt < 6e5) || typeof fbDb === "undefined" || !fbDb) return;
      prevBusy = true;
      Promise.all(ACCS().map(function (a) { return fbDb.collection("listingIndex").doc(a).get().then(function (d) { var x = d.exists ? d.data() : {}, nx = {}; try { nx = JSON.parse(x.nx || "{}") || {}; } catch (e) {} return [a, x.skus || {}, nx]; }).catch(function () { return [a, {}, {}]; }); }))
        .then(function (res) { var ix = {};
          res.forEach(function (r) { Object.keys(r[1]).forEach(function (sku) { var v = r[1][sku] || {}, asin = String(v.a || "").toUpperCase(); if (!asin) return;
            var lo = r[2][sku] && r[2][sku][0]; if (lo) { var L = lastIdx[asin] = lastIdx[asin] || {}; if (!L[r[0]] || lo > L[r[0]]) L[r[0]] = String(lo); }
            var t = r[2][sku] && r[2][sku][2]; if (t && (!titleIdx[asin] || (r[0] === acct() && v.q > 0))) titleIdx[asin] = String(t);
            if (!(v.p > 0)) return;
            (ix[asin] = ix[asin] || []).push({ acct: r[0], p: +v.p, q: +v.q || 0 }); }); });
          prevIdx = ix; prevAt = Date.now(); prevBusy = false; draw(); })
        .catch(function () { prevBusy = false; });
    }
    /* Last order (owner 21 Dec 2026 "when we received the last order - 1 day, 2 days ago"): listingIndex nx[sku][0] = last order day of the ASIN
       on that account (90-day order snapshot). Newest across accounts + each account in the tooltip. 0 extra reads. */
    function lastHtml(asin) {
      var L = asin && lastIdx[asin]; if (!prevIdx) return ""; 
      var ago = function (d) { var n = Math.round((Date.parse(new Date(Date.now() + 198e5).toISOString().slice(0, 10)) - Date.parse(d)) / 864e5); return n <= 0 ? "today" : n === 1 ? "1 day ago" : n + " days ago"; };
      if (!L || !Object.keys(L).length) return '<div class="aap-lo none">Last order: none in 90 days</div>';
      var ks = Object.keys(L).sort(function (x, y) { return L[y] < L[x] ? -1 : 1; }), top = ks[0], n = Math.round((Date.now() + 198e5 - Date.parse(L[top])) / 864e5);
      var tip = ks.map(function (k) { return accName(k) + ": " + ago(L[k]) + " (" + L[k] + ")"; }).join("\n");
      return '<div class="aap-lo' + (n > 15 ? " old" : "") + '" title="' + esc2(tip) + '">Last order: <b>' + ago(L[top]) + "</b> · " + esc2(accName(top)) + (ks.length > 1 ? " +" + (ks.length - 1) : "") + "</div>";
    }
    function prevFor(asin) {
      var l = asin && prevIdx && prevIdx[asin]; if (!l || !l.length) return null;
      var me = acct(), pick = function (arr) { return arr.slice().sort(function (x, y) { return x.p - y.p; })[0]; };
      var x = l.filter(function (v) { return v.acct === me && v.q > 0; }); if (x.length) return pick(x);
      x = l.filter(function (v) { return v.acct === me; }); if (x.length) return pick(x);
      x = l.filter(function (v) { return v.q > 0; }); return pick(x.length ? x : l);
    }
    var esc2 = function (x) { return String(x == null ? "" : x).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    var isBc = function (t) { return /^\d{8}$|^\d{12,14}$/.test(t); }, isId = function (t) { return isBc(t) || /^[A-Z0-9]{10}$/.test(t); },
      isPr = function (t) { return /^\d{1,6}(\.\d{1,2})?$/.test(t); };
    function parse() {
      var out = [], seen = {}, bad = [];
      String(ta.value || "").toUpperCase().split(/\r?\n/).forEach(function (line) {
        var last = null;
        /* owner 19 Dec 2026: "Not an ASIN ... B07D6T3BSMB0052Q3KYK" - two scanned/pasted ASINs stuck together, or an Amazon link.
           Split joined ASINs (B0 + 8) and pull the ASIN out of /dp/ links before checking. */
        var toks = [];
        line.replace(/₹|\bRS\b\.?/g, " ").split(/[\s,;\t]+/).filter(Boolean).forEach(function (t) {
          if (isId(t) || isPr(t)) return toks.push(t);
          var dp = t.match(/\/(?:DP|GP\/PRODUCT|PRODUCT)\/([A-Z0-9]{10})/); if (dp) return toks.push(dp[1]);
          var parts = t.match(/B0[A-Z0-9]{8}/g);
          if (parts && parts.join("") === t) return parts.forEach(function (x) { toks.push(x); });
          toks.push(t);
        });
        toks.forEach(function (t) {
          if (isId(t)) { if (!seen[t]) { seen[t] = { id: t, price: null }; out.push(seen[t]); } last = seen[t]; }
          else if (isPr(t) && last && last.price == null) last.price = parseFloat(t);
          else bad.push(t);
        });
      });
      return { items: out, bad: bad };
    }
    function info(id) {   // purchase cost / MRP / GST from the ASIN mapping, else the LOTS item with this barcode / ASIN
      var r = { name: "", cost: null, mrp: null, src: "", asin: isBc(id) ? "" : id }, code = null;
      try {
        var m = !isBc(id) && STORE.asinLotsMap && STORE.asinLotsMap[id];
        if (m) { var x = resolveSpapiLotsMatch(m.name || "", id); if (x) { code = x.code; r.name = x.name || m.name || ""; } }
        if (!code && lotsVendor.products) { var q = lotsVendor.products.find(function (z) { return isBc(id) ? String(z.barcode || "") === id : String(z.asin || "").toUpperCase() === id; }); if (q) { code = q.code; r.name = q.name || ""; if (!r.asin && q.asin) r.asin = String(q.asin).toUpperCase(); } }
        var lp = code && lotsPriceByCode[code];
        if (lp) { var sl = bestSlabFor(lp.slabs); r.cost = sl ? sl.price : null; r.mrp = parseFloat(lp.mrp) || null; r.src = lp.vendorName || "LOTS"; }
      } catch (err) {}
      return r;
    }
    function row(it) {
      var ed = edits[it.id] || {}, f = info(it.id);
      var pv = prevFor(f.asin), own = ed.price != null ? ed.price : it.price;
      var am = amzInfo(f.asin);
      return { id: it.id, name: f.name, title: am.t, img: am.img, mapped: !!(f.asin && STORE.asinLotsMap && STORE.asinLotsMap[f.asin]), src: ed.cost != null ? "typed" : f.src, cost: ed.cost != null ? ed.cost : f.cost, mrp: ed.mrp != null ? ed.mrp : f.mrp,
        price: own != null ? own : (pv ? pv.p : null), prev: pv, asin: f.asin, prefilled: own == null && !!pv, typedCost: ed.cost != null ? ed.cost : null, typedMrp: ed.mrp != null ? ed.mrp : null,
        maxq: ed.maxq !== undefined ? ed.maxq : (maxAll > 0 ? maxAll : null), acct: ed.acct || "", lacct: ed.acct || defAcct() };
    }
    /* Account per ASIN (owner 20 Dec 2026, "select the account on each ASIN; not selected = default account"): dropdown in every row,
       empty = the default (top "List on" pick, else the open account). Profit check uses that row's account (Sasta = self-ship maths). */
    var defAcct = function () { return window.aikmListAcct ? window.aikmListAcct() : acct(); }, rowAcct = null;
    function acctSel(d) { var def = defAcct();
      return '<select data-f="acct" class="aap-ac' + (d.acct ? " set" : "") + '" title="Which account to list this ASIN on">' +
        '<option value="">Default · ' + esc2(accName(def)) + "</option>" +
        ACCS().map(function (l) { return '<option value="' + l + '"' + (d.acct === l ? " selected" : "") + ">" + esc2(accName(l)) + "</option>"; }).join("") + "</select>"; }
    // the robot's maths (spapi-sync.js orderProfit / minProfitAt / feeFor) for a new 0.5 kg listing
    var self = function () { return (rowAcct || defAcct()) === "sastastore"; }, shipChg = function () { return self() ? 74 : 80; }, shipCost = function () { return self() ? 40 : 55; };
    var fee = function (p) { return ((p > 1000 ? p * 0.08 : 0) + (self() ? (p <= 250 ? 20 : p <= 500 ? 26 : p <= 1000 ? 51 : 61) : (p <= 300 ? 2 : p <= 500 ? 23 : p <= 1000 ? 48 : 79))) * 1.18; };
    var profitAt = function (c, p) { return Math.round(p + shipChg() - c - shipCost() - fee(p)); };
    var minAt = function (p) { return Math.min(10, 0.10 * (p + shipChg())); };
    var floorFor = function (c) { for (var p = Math.max(1, Math.ceil(c)); p < c * 4 + 500; p++) if (profitAt(c, p) >= minAt(p)) return p; return null; };
    /* Suggested price (owner 27 Nov 2026 "suggested price including profit for listing, so we can do it in bulk"): lowest price >= cost that
       earns the chosen profit per order (box, default Rs 20; never under the Rs 15 / 10% rule), capped at MRP. If the target can't be reached
       under MRP, the lowest SAFE price is suggested instead (flag low:true); none at all = null. */
    /* Max order quantity (owner 1 Dec 2026): Amazon supports only a MAXIMUM per buyer order (max_order_quantity). Box "Max per order for all"
       (saved per browser) fills every row without its own value; empty = no limit. Robot adds it to the new listing. */
    var maxAll = 0; try { maxAll = parseInt(localStorage.getItem("aikm_aa_maxq")) || 0; } catch (e) {}
    var sugP = 20; try { var sv = localStorage.getItem("aikm_aa_sugp"); if (sv !== null && sv !== "" && +sv >= 0) sugP = +sv; } catch (e) {}
    function suggest(d) {
      rowAcct = d.lacct || null;
      if (d.cost == null) return null;
      var top = d.mrp ? Math.floor(d.mrp) : Math.ceil(d.cost * 4 + 500), safe = null;
      for (var p = Math.max(1, Math.ceil(d.cost)); p <= top; p++) { var pf = profitAt(d.cost, p);
        if (pf >= minAt(p)) { if (safe == null) safe = p; if (pf >= sugP) return { p: p, pf: pf }; } }
      return safe != null ? { p: safe, pf: profitAt(d.cost, safe), low: true } : null;
    }
    function check(d) {
      rowAcct = d.lacct || null;
      if (!(d.price > 0)) return ["na", "Enter price"];
      if (d.mrp && d.price > d.mrp) return ["bad", "Above MRP ₹" + d.mrp];
      if (d.cost == null) return ["warn", "No cost — type it"];
      /* owner 21 Dec 2026: the buyer also pays shipping (Sasta ₹74), so "below cost" = price + buyer shipping under cost; profit shown with its parts */
      var pf = profitAt(d.cost, d.price), parts = "₹" + d.price + " + ₹" + shipChg() + " ship − ₹" + d.cost + " cost − ₹" + Math.round(fee(d.price)) + " Amazon fee − ₹" + shipCost() + " courier";
      if (d.price + shipChg() < d.cost) return ["bad", "Below cost ₹" + d.cost + " (incl. ₹" + shipChg() + " buyer shipping)"];
      if (pf < minAt(d.price)) return ["bad", (pf < 0 ? "Loss ₹" + (-pf) : "Profit only ₹" + pf) + " (min ₹" + Math.round(minAt(d.price)) + ") · min price ₹" + (floorFor(d.cost) || "?"), parts];
      return [pf < 20 ? "warn" : "ok", "Profit ₹" + pf + " / order", parts];
    }
    function sugHtml(d) {
      var g = suggest(d);
      if (!g) return d.cost == null ? "" : '<div class="aap-sg no">No profitable price under MRP' + (d.mrp ? " ₹" + d.mrp : "") + "</div>";
      if (d.price === g.p) return '<div class="aap-sg is">✓ Suggested price</div>';
      return '<div class="aap-sg' + (g.low ? " low" : "") + '" title="' + (g.low ? "₹" + sugP + " profit is not possible under MRP - this is the lowest safe price" : "Lowest price that earns ₹" + sugP + "+ per order") + '">Suggested <b>₹' + g.p + "</b> · ₹" + g.pf + " profit" + (g.low ? " (max)" : "") +
        ' <button type="button" class="aap-use" data-sug="' + esc2(d.id) + '">Use</button></div>';
    }
    function kind(d) { var c = check(d)[0]; return !(d.price > 0) ? "need" : c === "bad" ? "bad" : d.cost == null ? "nocost" : "ok"; }
    function draw() {
      var p = parse(), bx = form.closest(".aa-box");
      if (!p.items.length) { box.style.display = ""; box.innerHTML = ""; bx && bx.classList.remove("aap-on"); return; }
      loadPrev(); bx && bx.classList.add("aap-on");
      var rows = p.items.map(row), n = { all: rows.length, ok: 0, need: 0, bad: 0, nocost: 0 };
      rows.forEach(function (d) { n[kind(d)]++; });
      if (flt !== "all" && !n[flt]) flt = "all";
      var chip = function (k, label, cls) { return k === "all" || n[k] ? '<button type="button" class="aap-chip ' + (cls || "") + (flt === k ? " on" : "") + '" data-flt="' + k + '">' + label + "<b>" + n[k] + "</b></button>" : ""; };
      var shown = rows.map(function (d, i) { d.i = i + 1; return d; }).filter(function (d) { return flt === "all" || kind(d) === flt; });
      box.innerHTML = '<div class="aap-h"><div class="aap-chips">' + chip("all", "All items") + chip("ok", "Ready", "c-ok") + chip("need", "Need price", "c-warn") + chip("nocost", "No cost", "c-warn") + chip("bad", "Fix (red)", "c-bad") + "</div>" +
        '<span class="aap-all"><span class="aap-sug">Suggested price for ₹<input type="number" min="0" step="1" id="aapSugP" value="' + sugP + '" title="Profit per order you want"> profit · <button type="button" class="aa-mini gold" data-sugall="red" title="Rows that are red or have no price">Use for red / empty</button><button type="button" class="aa-mini gold" data-sugall="all" title="Every row, also ones with your own or previous price">Use for all</button></span>' +
        '<span class="aap-sep"></span>Same price for all ₹<input type="number" min="1" step="1" id="aapAll" placeholder="optional"><button type="button" class="aa-mini" id="aapAllGo">Apply</button>' +
        '<span class="aap-sep"></span><span title="Most units ONE buyer can order. Amazon has no minimum order quantity - for a minimum, list a Pack of N.">Max per order for all <input type="number" min="0" step="1" id="aapMaxAll" value="' + (maxAll > 0 ? maxAll : "") + '" placeholder="no limit"></span></span></div>' +
        '<div class="aap-note">' + (prevIdx ? "Gold boxes = our previous sale price — change any you want." : "Loading previous sale prices…") + " Profit uses the robot's maths (buyer shipping, courier, Amazon fees). Clear the box above to go back to search.</div>" +
        '<div class="aap-scroll"><table><thead><tr><th>#</th><th>Product</th><th>Purchase cost ₹</th><th>MRP ₹</th><th>List on</th><th>Sale price ₹</th><th title="Most units one buyer can order (empty = no limit)">Max / order</th><th>Profit check</th><th></th></tr></thead><tbody>' +
        (shown.length ? shown.map(function (d) { var c = check(d), asin = d.asin || "";
          return '<tr data-id="' + esc2(d.id) + '" class="' + (c[0] === "bad" ? "r-bad" : "") + '"><td class="num">' + d.i + "</td>" +
            '<td><div class="aap-p">' + (d.img ? '<img class="aap-img" src="' + esc2(d.img.replace(/\.([a-z]+)$/i, "._SL96_.$1")) + '" alt="" loading="lazy" onerror="this.remove()">' : '<span class="aap-img e"><i class="ti ti-photo"></i></span>') + '<div class="aap-pi">' +
              '<div class="aap-n"' + (d.title ? ' title="' + esc2(d.title) + '">' + esc2(d.title) : ' style="color:#8B909B;font-weight:500">' + (asin ? "Amazon title not known — not listed by us yet" : "Barcode — no product found")) + "</div>" +
              '<div class="aap-s">' + (asin ? '<a href="https://www.amazon.in/dp/' + esc2(asin) + '" target="_blank" rel="noopener">' + esc2(d.id) + "</a>" : esc2(d.id)) + "</div>" +
              lastHtml(d.asin) +               '<div class="aap-mp ' + (d.name ? "m-ok" : "m-no") + '">' + (d.name ? "<b>" + (d.mapped ? "Mapped" : "Found") + ":</b> " + esc2(d.name) + (d.src ? " · cost from " + esc2(d.src) : "") : "<b>Not mapped</b> — no purchase cost") +
              (asin ? ' <button type="button" class="aap-map" data-map="' + esc2(asin) + '">' + (d.name ? "Change" : "Map product") + "</button>" : "") + "</div></div></div></td>" +
            '<td><input type="number" step="0.01" min="0" data-f="cost" value="' + (d.cost != null ? d.cost : "") + '" placeholder="type cost"' + (d.cost == null ? ' class="need"' : "") + "></td>" +
            '<td><input type="number" step="0.01" min="0" data-f="mrp" value="' + (d.mrp != null ? d.mrp : "") + '" placeholder="MRP"></td>' +
            '<td>' + acctSel(d) + '</td>' +
            '<td><input type="number" step="1" min="1" data-f="price" value="' + (d.price > 0 ? d.price : "") + '" placeholder="required"' + (d.price > 0 ? (d.prefilled ? ' class="pre"' : "") : ' class="need"') + ">" +
              (d.prev ? '<div class="aap-s" title="Our earlier sale price for this ASIN">prev ₹' + d.prev.p + " · " + esc2(accName(d.prev.acct)) + "</div>" : "") + "</td>" +
            '<td><input type="number" step="1" min="0" data-f="maxq" class="mq" value="' + (d.maxq > 0 ? d.maxq : "") + '" placeholder="no limit"></td>' +
            '<td><span class="aap-tag ' + c[0] + '"' + (c[2] ? ' title="' + esc2(c[2]) + '"' : "") + '>' + esc2(c[1]) + '</span>' + (c[2] ? '<div class="aap-pp">' + esc2(c[2]) + "</div>" : "") + sugHtml(d) + '</td><td><button type="button" class="aap-x" data-rm title="Remove this item">×</button></td></tr>'; }).join("")
          : '<tr><td colspan="9" class="aap-empty">Nothing in this filter.</td></tr>') +
        "</tbody></table></div>";
    }
    /* Map button: the page's own mapping window (LOTS / vendor, photos, packs), shown ABOVE this window; the row refreshes when it closes */
    function openMap(asin) {
      if (typeof openSpapiMatchModal !== "function") return toast("Mapping window not ready — reload the page", true);
      var t = amzInfo(asin).t, before = ""; try { before = JSON.stringify(STORE.asinLotsMap[asin] || null); } catch (x) {}
      openSpapiMatchModal(asin);
      var mm = $("spapiMatchModal"); if (mm) mm.style.zIndex = "1700";
      setTimeout(function () { var tt = $("spapiMatchModalTitle"); if (tt && t && /^ASIN:/.test(tt.textContent)) tt.textContent = t;
        var i = $("spapiMatchModalInput"); if (i && !i.value && t && !(STORE.asinLotsMap || {})[asin]) { i.value = t.split(/[|,(]/)[0].trim().slice(0, 60); i.dispatchEvent(new Event("input", { bubbles: true })); } }, 150);
      var n = 0, seen = false, tw = setInterval(function () { var m2 = $("spapiMatchModal"); if (!m2) { if (++n > 20) clearInterval(tw); return; }
        if (getComputedStyle(m2).display !== "none") { seen = true; return; } if (!seen) { if (++n > 20) clearInterval(tw); return; } clearInterval(tw); m2.style.zIndex = "";
        setTimeout(function () { var after = ""; try { after = JSON.stringify(STORE.asinLotsMap[asin] || null); } catch (x) {}
          if (after === before || after === "null") toast("Mapping not saved — press Map again and then Save mapping", true); else toast("✓ Mapping saved — cost updated");
          draw(); }, 400); }, 300);
    }
    function applyAll() { var v = parseFloat(($("aapAll") || {}).value); if (!(v > 0)) return toast("Type a price first", true);
      parse().items.forEach(function (it) { (edits[it.id] = edits[it.id] || {}).price = v; }); draw(); }
    async function add() {
      var p = parse();
      if (p.bad.length) return toast("Not an ASIN, barcode or price: " + p.bad.slice(0, 3).join(", "), true);
      if (!p.items.length) return toast("Enter an ASIN (10 characters) or a barcode (8, 12, 13 or 14 digits)", true);
      var rows = p.items.map(row), miss = rows.filter(function (d) { return !(d.price > 0); });
      if (miss.length) return toast("Type the sale price for " + miss.length + " item" + (miss.length > 1 ? "s" : "") + " (" + miss.slice(0, 3).map(function (d) { return d.id; }).join(", ") + ")", true);
      var bad = rows.filter(function (d) { return check(d)[0] === "bad"; });
      if (bad.length) return toast("Fix " + bad.length + " red item" + (bad.length > 1 ? "s" : "") + " first — " + bad[0].id + ": " + check(bad[0])[1], true);
      var noCost = rows.filter(function (d) { return d.cost == null; });
      if (noCost.length && !confirm(noCost.length + " item" + (noCost.length > 1 ? "s have" : " has") + " no purchase cost, so the loss check can't run.\nThe robot will ask for the cost before listing.\n\nQueue anyway?")) return;
      var db = G.db(); if (!db) return toast("Not connected — reload the page", true);
      var qty = Math.max(1, parseInt($("aaQty").value) || 10), gr = ($("aaGst").value || "").trim(), gst = gr === "" ? null : parseFloat(gr);
      go.classList.add("busy");
      try {
        for (var i = 0; i < rows.length; i += 400) { var b = db.batch();
          rows.slice(i, i + 400).forEach(function (d) { var bc = isBc(d.id);
            b.set(db.collection("spapiAddAsin").doc(d.lacct + "_" + (bc ? "bc_" : "") + d.id), { account: d.lacct, asin: bc ? "" : d.id, barcode: bc ? d.id : null,
              qty: qty, cost: d.typedCost, mrp: d.typedMrp, gst: gst, wantPrice: d.price, maxQty: d.maxq > 0 ? Math.min(999, Math.floor(d.maxq)) : null, status: "pending", requestedAt: Date.now(), error: null, price: null, profit: null }); });
          await b.commit(); }
        ta.value = ""; edits = {}; $("aaGst").value = ""; draw();
        var per = {}; rows.forEach(function (d) { per[d.lacct] = (per[d.lacct] || 0) + 1; });
        toast("✓ " + rows.length + " item" + (rows.length > 1 ? "s" : "") + " queued — " + Object.keys(per).map(function (l) { return accName(l) + " " + per[l]; }).join(" · ") + " — listed at the next sync");
      } catch (e) { toast("⚠ Not saved: " + (e.message || e), true); } finally { go.classList.remove("busy"); }
    }
    box.addEventListener("input", function (e) {
      if (e.target.id === "aapSugP") { var v0 = parseFloat(e.target.value); if (v0 >= 0) { sugP = v0; try { localStorage.setItem("aikm_aa_sugp", v0); } catch (x) {}
          clearTimeout(tmr); tmr = setTimeout(function () { var el = $("aapSugP"), pos = el && el.selectionStart; draw(); var n2 = $("aapSugP"); if (n2) { n2.focus(); try { n2.setSelectionRange(pos, pos); } catch (x) {} } }, 450); } return; }
      if (e.target.id === "aapMaxAll") { var mv = parseInt(e.target.value) || 0; maxAll = mv > 0 ? mv : 0; try { localStorage.setItem("aikm_aa_maxq", maxAll || ""); } catch (x) {}
        box.querySelectorAll('input[data-f="maxq"]').forEach(function (inp) { var id0 = inp.closest("tr").dataset.id; if (!edits[id0] || edits[id0].maxq === undefined) inp.value = maxAll || ""; }); return; }
      var tr = e.target.closest("tr[data-id]"), f = e.target.dataset.f; if (!tr || !f) return;
      if (f === "acct") { (edits[tr.dataset.id] = edits[tr.dataset.id] || {}).acct = e.target.value; draw(); return; }
      if (f === "maxq") { var q0 = parseInt(e.target.value) || 0; (edits[tr.dataset.id] = edits[tr.dataset.id] || {}).maxq = q0 > 0 ? q0 : 0; return; }
      var v = parseFloat(e.target.value); (edits[tr.dataset.id] = edits[tr.dataset.id] || {})[f] = e.target.value !== "" && v >= 0 ? v : (f === "price" ? 0 : null);
      var it = parse().items.find(function (x) { return x.id === tr.dataset.id; }) || { id: tr.dataset.id }, c = check(row(it)), tag = tr.querySelector(".aap-tag");
      tag.className = "aap-tag " + c[0]; tag.textContent = c[1]; tr.classList.toggle("r-bad", c[0] === "bad"); e.target.classList.toggle("need", e.target.value === ""); e.target.classList.remove("pre");
    });
    box.addEventListener("keydown", function (e) { if (e.key !== "Enter" || e.target.tagName !== "INPUT") return; e.preventDefault();
      if (e.target.id === "aapAll") return applyAll();
      var all = [].slice.call(box.querySelectorAll('input[data-f="price"]')), i = all.indexOf(e.target); if (i > -1 && i < all.length - 1) all[i + 1].focus(); else add(); });
    box.addEventListener("click", function (e) {
      if (e.target.closest("#aapAllGo")) return applyAll();
      var su = e.target.closest("[data-sug]");
      if (su) { var it0 = parse().items.find(function (x) { return x.id === su.dataset.sug; }), g0 = it0 && suggest(row(it0)); if (g0) { (edits[it0.id] = edits[it0.id] || {}).price = g0.p; draw(); } return; }
      var sa = e.target.closest("[data-sugall]");
      if (sa) { var n0 = 0, skip = 0; parse().items.forEach(function (it) { var d = row(it); if (sa.dataset.sugall === "red" && check(d)[0] !== "bad" && d.price > 0) return; var g = suggest(d); if (!g) { skip++; return; } (edits[it.id] = edits[it.id] || {}).price = g.p; n0++; });
        draw(); toast("✓ Suggested price set on " + n0 + " item" + (n0 === 1 ? "" : "s") + (skip ? " · " + skip + " skipped (no cost, or no profitable price under MRP)" : ""), !!skip && !n0); return; }
      var ch = e.target.closest("[data-flt]"); if (ch) { flt = ch.dataset.flt; draw(); return; }
      var mp = e.target.closest("[data-map]"); if (mp) { openMap(mp.dataset.map); return; }
      if (!e.target.closest("[data-rm]")) return; var id = e.target.closest("tr").dataset.id;
      ta.value = ta.value.split(/\r?\n/).filter(function (l) { return l.toUpperCase().split(/[\s,;\t]+/).indexOf(id) < 0; }).join("\n"); delete edits[id]; draw(); });
    box.addEventListener("change", function (e) { if (e.target.dataset && e.target.dataset.f === "acct") { var tr = e.target.closest("tr[data-id]"); if (tr) { (edits[tr.dataset.id] = edits[tr.dataset.id] || {}).acct = e.target.value; draw(); } } });
    window.addEventListener("aikm-listacct", function () { if (box.innerHTML) draw(); });
    ta.addEventListener("input", function () { clearTimeout(tmr); tmr = setTimeout(draw, 180); });
    var op = $("aaOpen"); op && op.addEventListener("click", function () { setTimeout(draw, 60); });
    go.onclick = add;
    ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.stopImmediatePropagation(); add(); } }, true);
    // rows waiting for a price
    var list = $("aaList"); if (!list) return;
    function mark() {
      list.querySelectorAll("tr").forEach(function (tr) {
        var pill = tr.querySelector(".pill"); if (!pill || pill.textContent.trim() !== "needs_price" || tr.querySelector("[data-aa-price]")) return;
        pill.textContent = "Needs your price"; pill.className = "pill warn";
        var del = tr.querySelector('[data-aa="del"]'), id = del && del.dataset.asin; if (!id) return;
        del.insertAdjacentHTML("beforebegin", '<button class="aa-mini" data-aa-price="' + id + '">Set price</button>');
      });
    }
    new MutationObserver(mark).observe(list, { childList: true, subtree: true }); mark();
    list.addEventListener("click", async function (e) {
      var b = e.target.closest("[data-aa-price]"); if (!b) return; e.stopPropagation();
      var v = await askTextPrompt({ kicker: "Sale price", title: "Your price on Amazon", message: "Selling price for ONE Amazon unit (incl. GST). The robot lists it at the next sync if it still earns ₹15 or 10% per order.", confirmLabel: "Save & list" });
      if (v == null) return; var n = Math.floor(parseFloat(String(v).replace(/[^0-9.]/g, "")));
      if (!(n > 0)) return toast("Enter a price above 0", true);
      try { await G.db().collection("spapiAddAsin").doc(b.dataset.aaPrice).set({ wantPrice: n, status: "pending", error: null, requestedAt: Date.now() }, { merge: true }); toast("✓ Queued at ₹" + n); }
      catch (err) { toast("⚠ Not saved: " + (err.message || err), true); }
    }, true);
  }

  /* ===== Mapping fix (owner, 24 Oct 2026: "when we map the product it is not getting saved, listing got stuck") =====
     1. All Amazon -> LOTS / vendor mappings live in ONE Firestore document (aikm_admin/spapiAsinLotsMap, 1 MB limit).
        When it is full every save fails. Saves now fall back to aikm_admin/spapiAsinLotsMap2 (the robot reads both).
     2. The overflow mappings are loaded into the page once, so mapped products show as mapped.
     3. Map from an Add ASIN row: when the Map window closes with a new mapping, the row goes back to the robot
        (no Retry click) and the Add ASIN window opens again. */
  function initMapFix() {
    if (window.__aaMapFix) return; window.__aaMapFix = true;
    var ADM = function () { try { return ADMIN(); } catch (e) { return typeof fbDb !== "undefined" && fbDb ? fbDb.collection("aikm_admin") : null; } };
    var say = function (m, bad) { try { spToast(m, bad); } catch (e) { toast(m, bad); } };
    var isRecord = function (v) { return v && typeof v === "object" && (v.savedAt || v.parts || v.code || v.vendorName); };
    function fsVal(v) {
      if (v === null || v === undefined) return { nullValue: null };
      if (typeof v === "boolean") return { booleanValue: v };
      if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
      if (typeof v === "string") return { stringValue: v };
      if (Array.isArray(v)) return { arrayValue: { values: v.map(fsVal) } };
      var f = {}; Object.keys(v).forEach(function (k) { if (v[k] !== undefined) f[k] = fsVal(v[k]); }); return { mapValue: { fields: f } };
    }
    function restMapSave(patchObj, stamp) {
      if (typeof window.aikmIdToken !== "function") return Promise.reject(new Error("no sign-in helper"));
      var pid = typeof window.aikmProject === "function" ? window.aikmProject("aikm--order-file") : "aikm--order-file";
      var keys = Object.keys(patchObj || {}); if (!keys.length) return Promise.reject(new Error("nothing to save"));
      var mask = keys.map(function (k) { return "updateMask.fieldPaths=" + encodeURIComponent("map.`" + k.replace(/`/g, "") + "`"); }).concat(["updateMask.fieldPaths=savedAt"]).join("&");
      var fields = {}; keys.forEach(function (k) { fields[k] = fsVal(patchObj[k]); });
      return window.aikmIdToken("aikm--order-file").then(function (tok) {
        if (!tok) throw new Error("not signed in");
        return fetch("https://firestore.googleapis.com/v1/projects/" + pid + "/databases/(default)/documents/aikm_admin/spapiAsinLotsMap?" + mask,
          { method: "PATCH", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify({ fields: { map: { mapValue: { fields: fields } }, savedAt: { stringValue: stamp } } }) });
      }).then(function (r) { if (!r.ok) return r.text().then(function (t) { throw new Error("REST " + r.status + ": " + t.slice(0, 120)); }); return true; });
    }
    // 1. save with fallback
    (function patch() {
      if (typeof fsMerge !== "function") return void setTimeout(patch, 1000);
      if (fsMerge.__aikm) return;
      var orig = fsMerge;
      var f = function (docId, field, patchObj) {
        if (docId !== "spapiAsinLotsMap") return orig.apply(this, arguments);
        var A = ADM(); if (!A) return orig.apply(this, arguments);
        var stamp = new Date().toISOString();
        var hasDeletes = Object.keys(patchObj || {}).some(function (k) { return !isRecord(patchObj[k]); });
        // FAST SAVE 2 (owner 15 Dec 2026 "mapping is taking too much time for saving"): with several tool tabs open the Firebase library
        // queues writes behind the tab that holds its "primary lease" -> "Saving…" for a long time. The same fields are now ALSO written
        // straight to Firestore by REST (staff token, only the changed map.<ASIN> fields); whichever finishes first says "✓ Saved".
        var said = false, ok = function () { if (!said) { said = true; say("✓ Saved"); } };
        if (!hasDeletes) restMapSave(patchObj, stamp).then(ok).catch(function (e) { console.warn("REST mapping save skipped:", e && e.message || e); });
        return A.doc("spapiAsinLotsMap").set({ map: patchObj, savedAt: stamp }, { merge: true }).then(function () {
          if (hasDeletes) A.doc("spapiAsinLotsMap2").set({ map: patchObj, savedAt: stamp }, { merge: true }).catch(function () {});
          ok();
        }).catch(function (e) {
          console.warn("Main mapping record not saved - using the overflow record", e);
          return A.doc("spapiAsinLotsMap2").set({ map: patchObj, savedAt: stamp }, { merge: true })
            .then(function () { say("✓ Saved"); })
            .catch(function (e2) { console.warn("Overflow mapping not saved", e2); say("⚠ Mapping not saved — " + (e2.message || e2), true); });
        });
      };
      f.__aikm = true;
      try { fsMerge = f; } catch (e) {} window.fsMerge = f;
    })();
    // 1b. FAST SAVE (owner 21 Nov 2026 "taking too much time in saving mapping"): the page's save cleared the WHOLE match memory and
    //     re-matched every listing against ~6,700 LOTS items before the window could close (several seconds frozen).
    //     Now only the saved ASIN is forgotten, the window closes at once and the page redraws a moment later.
    (function fastSave(n) {
      if (typeof saveSpapiBundle !== "function" || typeof matchMemo === "undefined") return void (n < 40 && setTimeout(function () { fastSave(n + 1); }, 1000));
      var forget = function (asin) {
        try {
          var names = {}; (typeof spapiInventoryRaw !== "undefined" ? spapiInventoryRaw || [] : []).forEach(function (i) { if (i.asin === asin && i.name) names[i.name] = 1; });
          Array.from(matchMemo.keys()).forEach(function (k) { if (k.indexOf(asin + "||") === 0 || names[k]) matchMemo.delete(k); });
          if (typeof lotsPriceByCode !== "undefined") { delete lotsPriceByCode["BUNDLE:" + asin]; delete lotsPriceByCode["VENDOR:" + asin]; }
        } catch (e) { try { matchMemo.clear(); } catch (e2) {} }
      };
      var wrap = function (name) {
        var orig = window[name]; if (typeof orig !== "function" || orig.__fast) return;
        var w = function (asin) {
          var sr = window.spRender, had = Object.prototype.hasOwnProperty.call(matchMemo, "clear");
          matchMemo.clear = function () { forget(asin); };
          window.spRender = function () {};
          try { return orig.apply(this, arguments); }
          finally {
            if (!had) delete matchMemo.clear;
            if (window.spRender !== sr) window.spRender = sr;
            say("Saving…");
            // inside the Self-Ship map frame nothing of the Amazon page is visible -> no redraw at all (it blocked the
            // "window closed" message for 10-20 s); on the Amazon page redraw after the window has closed
            if (!window.AIKM_EMBED) setTimeout(function () { try { spMarkAllDirty(); spRender(); } catch (e) {} }, 400);
            else try { spMarkAllDirty(); } catch (e) {}
          }
        };
        w.__fast = true; window[name] = w;
      };
      wrap("saveSpapiBundle"); wrap("saveSpapiVendor");
    })(0);
    // 2. load overflow mappings into the page once
    (function loadOverflow(n) {
      var ok = false; try { ok = typeof STORE !== "undefined" && STORE && STORE.asinLotsMap && Object.keys(STORE.asinLotsMap).length > 0; } catch (e) {}
      if (!ok) return void (n < 40 && setTimeout(function () { loadOverflow(n + 1); }, 1500));
      var A = ADM(); if (!A) return;
      A.doc("spapiAsinLotsMap2").get().then(function (d) {
        var m2 = (d.exists && d.data().map) || {}, k = Object.keys(m2); if (!k.length) return;
        k.forEach(function (a) { var r = m2[a], cur = STORE.asinLotsMap[a]; if (isRecord(r) && (!cur || String(r.savedAt || "") >= String(cur.savedAt || ""))) STORE.asinLotsMap[a] = r; });
        try { matchMemo.clear(); } catch (e) {} try { spMarkAllDirty(); spRender(); } catch (e) {}
      }).catch(function (e) { console.warn("Overflow mappings not loaded", e); });
    })(0);
    // 3. Map from an Add ASIN row -> auto retry + reopen
    var list = $("aaList"); if (!list) return;
    list.addEventListener("click", function (e) {
      var b = e.target.closest('[data-aa="map"]'); if (!b) return;
      var tr = b.closest("tr"), link = tr && tr.querySelector('a[href*="/dp/"]');
      var asin = link ? (link.getAttribute("href").split("/dp/")[1] || "").replace(/[^A-Z0-9]/gi, "").toUpperCase() : "";
      if (!asin) return;
      var docId = b.getAttribute("data-asin"), before = "";
      try { before = JSON.stringify(STORE.asinLotsMap[asin] || null); } catch (x) {}
      var tries = 0, wait = setInterval(function () {
        var mm = $("spapiMatchModal"); if (!mm && ++tries < 20) return; clearInterval(wait); if (!mm) return;
        var obs = new MutationObserver(function () {
          if (mm.style.display !== "none") return;
          obs.disconnect();
          var after = ""; try { after = JSON.stringify(STORE.asinLotsMap[asin] || null); } catch (x) {}
          var db = G.db();
          if (after !== before && after !== "null" && db) {
            db.collection("spapiAddAsin").doc(docId).set({ status: "pending", error: null, requestedAt: Date.now() }, { merge: true })
              .then(function () { say("✓ Mapped — the robot lists it at the next sync (about 15 min)"); })
              .catch(function (x) { say("Mapped, but the row was not re-queued — press Retry", true); });
          }
          setTimeout(function () { var o = $("aaOpen"); o && o.click(); }, 300);
        });
        obs.observe(mm, { attributes: true, attributeFilter: ["style"] });
      }, 150);
    }, true);
  }

  /* ===== "Needs attention" panel: listings the robot can't price (no cost) and listings with no live offer =====
     Data: spapiSnapshots/<account>_bbForecast, written by the robot after each full sync (1 read when opened). */
  function initAttention() {
    if ($("atOv")) return;
    var css = document.createElement("style");
    css.textContent = [
      ".at-sum{display:flex;flex-wrap:wrap;gap:10px;padding:14px 22px;border-bottom:1px solid var(--line-2);background:var(--cream)}",
      ".at-k{flex:1;min-width:140px;background:#fff;border:1px solid var(--line-2);border-radius:12px;padding:10px 14px}",
      ".at-k b{display:block;font:700 22px 'Lexend',sans-serif;color:var(--ink)}.at-k span{font:500 11.5px 'Inter',sans-serif;color:var(--muted)}",
      ".at-k.g b{color:var(--green,#2E7D4F)}.at-k.r b{color:var(--red,#B4382F)}",
      ".at-tabs{display:flex;gap:6px;padding:12px 22px 0;border-bottom:1px solid var(--line-2)}",
      ".at-tab{all:unset;cursor:pointer;padding:9px 14px;font:600 13px 'Inter',sans-serif;color:var(--muted);border-bottom:2px solid transparent;margin-bottom:-1px}",
      ".at-tab.on{color:var(--ink);border-color:var(--gold)}.at-tab i{font-style:normal;margin-left:6px;padding:1px 7px;border-radius:9px;background:#F1F0EC;font-size:11px}",
      ".at-why{font:500 12px 'Inter',sans-serif;color:var(--ink-2,#555);line-height:1.45}.at-why b{color:var(--ink)}",
      ".at-ok{color:var(--green,#2E7D4F);font-weight:700}",
      ".at-hot td{background:#F2FAF4}"
    ].join("");
    document.head.appendChild(css);
    document.body.insertAdjacentHTML("beforeend",
      '<div class="aa-ov" id="atOv"><div class="aa-box">' +
      '<div class="aa-head"><div><div class="aa-kick">Amazon robot</div><h3 id="atTitle">Needs attention</h3></div><button type="button" class="aa-x" id="atX" title="Close (Esc)">×</button></div>' +
      '<div class="at-sum" id="atSum"></div>' +
      '<div class="at-tabs"><button type="button" class="at-tab on" data-t="cost">Needs cost<i id="atNc">0</i></button><button type="button" class="at-tab" data-t="offer">No offer<i id="atNo">0</i></button></div>' +
      '<div class="aa-lbar" id="atBar"></div><div class="aa-list" id="atList"></div></div></div>');
    var D = null, tab = "cost", rf = "all", q = "", reopen = null;
    var R = { restock_lots: ["ok", "Restock — LOTS has stock"], not_selling: ["warn", "Hidden by Amazon"], hidden_price: ["warn", "Behind 20 cheaper offers"],
      no_sellers: ["bad", "Listing inactive"], out_of_stock: ["na", "Out of stock"], fba: ["na", "FBA"] };
    var ST = { lost: ["bad", "Lost Buy Box"], none: ["na", "No offer"], held: ["ok", "Holding Buy Box"] };
    var acctName = function () { try { return (SPAPI_ACCOUNTS.find(function (a) { return a.label === acct(); }) || {}).name || acct(); } catch (e) { return acct(); } };
    var mapped = function (x) { try { if (typeof getSpapiManualCost === "function" && getSpapiManualCost(x.sku) != null) return true; return !!(STORE && STORE.asinLotsMap && STORE.asinLotsMap[x.asin]); } catch (e) { return false; } };
    var ago = function (t) { var m = (Date.now() - t) / 60000; return m < 90 ? Math.round(m) + " min ago" : Math.round(m / 60) + " h ago"; };
    var SC = function (sku) { return "https://sellercentral.amazon.in/myinventory/inventory?searchTerm=" + encodeURIComponent(sku); };

    function open() { $("atOv").style.display = "flex"; $("atTitle").textContent = "Needs attention · " + acctName(); load(); }
    function close() { $("atOv").style.display = "none"; }
    async function load() {
      var db = G.db(); $("atList").innerHTML = '<div class="aa-empty">Loading…</div>'; $("atSum").innerHTML = "";
      if (!db) { $("atList").innerHTML = '<div class="aa-empty">Not connected — reload the page.</div>'; return; }
      try { var d = await db.collection("spapiSnapshots").doc(acct() + "_bbForecast").get(); D = d.exists ? d.data() : null; }
      catch (e) { $("atList").innerHTML = '<div class="aa-empty">Could not load — check internet.</div>'; return; }
      draw();
    }
    function draw() {
      if (!D || !D.noCost) { $("atSum").innerHTML = ""; $("atBar").innerHTML = ""; $("atList").innerHTML = '<div class="aa-empty">No data yet — it appears after the next full robot sync (about 1 hour).</div>'; return; }
      var nc = D.noCost.filter(function (x) { return !mapped(x); }).length;
      $("atSum").innerHTML =
        '<div class="at-k g"><b>' + (D.held || 0) + '</b><span>Holding Buy Box (checked)</span></div>' +
        '<div class="at-k g"><b>+' + (D.win || 0) + '</b><span>Robot can win within ' + esc(D.ruleText || "the rule") + '</span></div>' +
        '<div class="at-k r"><b>' + nc + '</b><span>Need a cost to be priced</span></div>' +
        '<div class="at-k"><b>' + ((D.noOfferBy || {}).restock_lots || 0) + '</b><span>Out of stock on Amazon, in stock at LOTS</span></div>' +
        '<div class="at-k"><b>' + (D.rule || 0) + '</b><span>Lost — competitor below your profit rule</span></div>';
      $("atNc").textContent = nc; $("atNo").textContent = D.noOfferCount || 0;
      document.querySelectorAll(".at-tab").forEach(function (b) { b.classList.toggle("on", b.dataset.t === tab); });
      var list = tab === "cost" ? D.noCost : D.noOffer, counts = {};
      if (tab === "offer") list.forEach(function (x) { counts[x.r] = (counts[x.r] || 0) + 1; });
      var chips = tab === "offer" ? ['<button type="button" class="aa-chip' + (rf === "all" ? " on" : "") + '" data-rf="all">All <i>' + list.length + "</i></button>"].concat(
        Object.keys(R).filter(function (k) { return counts[k]; }).map(function (k) { return '<button type="button" class="aa-chip' + (rf === k ? " on" : "") + '" data-rf="' + k + '">' + R[k][1] + " <i>" + counts[k] + "</i></button>"; })).join("") : "";
      var hint = tab === "cost" ? '<span class="at-why">The robot skips these — no cost known. Press <b>Map</b> (link the LOTS / vendor product) or <b>Type cost</b>. Best sellers and lost Buy Boxes first.</span>' : "";
      var kf = document.activeElement && document.activeElement.id === "atQ";
      $("atBar").innerHTML = hint + chips + '<span class="aa-lf"><input id="atQ" type="text" placeholder="Filter by name, SKU, ASIN…" value="' + esc(q) + '" autocomplete="off"></span>';
      if (kf) { var qi = $("atQ"); qi.focus(); qi.setSelectionRange(qi.value.length, qi.value.length); }
      var ql = q.toLowerCase(), rows = list.filter(function (x) { return (tab === "cost" || rf === "all" || x.r === rf) && (!ql || (x.name + " " + x.sku + " " + x.asin).toLowerCase().indexOf(ql) >= 0); });
      if (!rows.length) { $("atList").innerHTML = '<div class="aa-empty">' + (list.length ? "Nothing matches." : tab === "cost" ? "Every in-stock listing has a cost. 👍" : "Every listing has a live offer. 👍") + "</div>"; return; }
      var head = tab === "cost" ? "<th>Product</th><th>Buy Box</th><th>Price</th><th>Sold 30 d</th><th></th>" : "<th>Product</th><th>Why no offer</th><th>Stock</th><th>Sold 30 d</th><th>What to do</th>";
      $("atList").innerHTML = '<table class="aa-tbl"><thead><tr>' + head + "</tr></thead><tbody>" + rows.slice(0, 400).map(function (x) {
        var prod = '<td><div class="t-name">' + esc(x.name || x.sku) + '</div><div class="t-sub"><a href="https://www.amazon.in/dp/' + esc(x.asin) + '" target="_blank" rel="noopener">' + esc(x.asin) + '</a> · <span class="t-mono">' + esc(x.sku) + "</span></div></td>";
        if (tab === "cost") {
          var s2 = ST[x.st] || ["na", x.st], done = mapped(x);
          return "<tr>" + prod + '<td><span class="pill ' + s2[0] + '">' + s2[1] + '</span></td><td class="num">' + (x.price ? "₹" + x.price : "—") + '</td><td class="num">' + (x.u30 || 0) + "</td>" +
            '<td style="white-space:nowrap">' + (done ? '<span class="at-ok">✓ Cost saved</span>' : '<button class="aa-mini" data-at="map" data-asin="' + esc(x.asin) + '">Map</button><button class="aa-mini" data-at="cost" data-sku="' + esc(x.sku) + '" data-name="' + esc(x.name) + '">Type cost</button>') + "</td></tr>";
        }
        var r = R[x.r] || ["na", x.r], stock = "Amazon " + (x.qty || 0) + (x.lq != null ? " · LOTS " + x.lq : "");
        var todo = { restock_lots: "Update stock in <b>OMS Guru</b> — LOTS has " + x.lq + ". Easy sale.", not_selling: "The relist robot works on it (new SKU). Nothing to do.",
          hidden_price: "Robot lowers it if it stays within your profit rule; otherwise check the cost.", no_sellers: 'Check it in <a href="' + SC(x.sku) + '" target="_blank" rel="noopener">Seller Central</a> (inactive / suppressed).',
          out_of_stock: "Restock when LOTS has it (LOTS low or unknown).", fba: "Amazon-fulfilled — managed in Seller Central." }[x.r] || "";
        return '<tr class="' + (x.r === "restock_lots" ? "at-hot" : "") + '">' + prod + '<td><span class="pill ' + r[0] + '">' + r[1] + '</span></td><td class="num">' + esc(stock) + '</td><td class="num">' + (x.u30 || 0) + '</td><td><div class="at-why">' + todo + "</div></td></tr>";
      }).join("") + "</tbody></table>" + (rows.length > 400 ? '<div class="aa-empty">Showing 400 of ' + rows.length + " — filter to see more.</div>" : "") +
      '<div class="aa-empty" style="padding:14px">Updated ' + ago(D.at) + " by the robot · refreshes every full sync</div>";
    }
    $("atX").onclick = close;
    $("atOv").addEventListener("click", function (e) { if (e.target === $("atOv")) close(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && $("atOv").style.display === "flex") { if (e.target.id === "atQ" && q) { q = ""; draw(); } else close(); } });
    document.querySelector("#atOv .at-tabs").addEventListener("click", function (e) { var b = e.target.closest(".at-tab"); if (!b) return; tab = b.dataset.t; rf = "all"; q = ""; draw(); });
    $("atBar").addEventListener("click", function (e) { var c = e.target.closest("[data-rf]"); if (c) { rf = c.dataset.rf; draw(); } });
    $("atBar").addEventListener("input", function (e) { if (e.target.id === "atQ") { q = e.target.value; draw(); } });
    $("atList").addEventListener("click", async function (e) {
      var b = e.target.closest("[data-at]"); if (!b) return;
      if (b.dataset.at === "map") {
        if (typeof openSpapiMatchModal !== "function") return toast("Map is not available on this page", true);
        close(); openSpapiMatchModal(b.dataset.asin);
        // reopen this panel when the Map window closes
        var mm = $("spapiMatchModal"); if (mm && !reopen) { reopen = new MutationObserver(function () { if (mm.style.display === "none") { reopen.disconnect(); reopen = null; $("atOv").style.display = "flex"; draw(); } }); reopen.observe(mm, { attributes: true, attributeFilter: ["style"] }); }
        return;
      }
      if (b.dataset.at === "cost") {
        var v = typeof askTextPrompt === "function" ? await askTextPrompt({ kicker: "Cost per unit", title: esc(b.dataset.name || b.dataset.sku), message: "Cost of ONE Amazon unit incl. GST. The robot uses it from the next sync.", confirmLabel: "Save cost" }) : prompt("Cost of one unit incl. GST (₹)");
        if (v == null) return; var n = parseFloat(String(v).replace(/[^0-9.]/g, ""));
        if (!(n > 0)) return toast("Enter a number above 0", true);
        if (typeof setSpapiManualCost !== "function") return toast("Saving cost is not available on this page", true);
        setSpapiManualCost(b.dataset.sku, n); toast("✓ Cost ₹" + n + " saved — the robot prices it at the next sync"); draw();
      }
    });
    function addBtn() {
      var a = $("aaOpen"); if (!a) return false; if ($("atOpen")) return true;
      var b = document.createElement("button"); b.type = "button"; b.id = "atOpen"; b.className = "aa-open"; b.title = "Listings the robot can't price, and listings with no live offer";
      b.innerHTML = "⚠ Needs attention"; b.onclick = open; a.parentNode.insertBefore(b, a.nextSibling); return true;
    }
    if (!addBtn()) { var n2 = 0, t2 = setInterval(function () { if (addBtn() || ++n2 > 60) clearInterval(t2); }, 500); }
  }

  /* ===== Robot requests list (drawn by the page): status filter, text filter, bulk select / delete / retry =====
     Works on the rows the page already draws (no extra database reads). Doc id = account_bc_<barcode> or account_<ASIN>. */
  function initList(ov) {
    var list = $("aaList"); if (!list || $("aaLbar")) return;
    var css = document.createElement("style");
    css.textContent = [
      ".aa-lbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 22px;border-bottom:1px solid var(--line-2);background:#fff}",
      ".aa-chip{all:unset;cursor:pointer;height:30px;padding:0 12px;border-radius:15px;border:1px solid var(--line);font:600 12px 'Inter',sans-serif;color:var(--ink-2,#555);display:inline-flex;align-items:center;gap:6px;white-space:nowrap;transition:background .12s,border-color .12s}",
      ".aa-chip:hover{border-color:var(--gold)}",
      ".aa-chip i{font-style:normal;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#F1F0EC;font-size:11px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box}",
      ".aa-chip.on{background:var(--navy);border-color:var(--navy);color:#fff}.aa-chip.on i{background:rgba(255,255,255,.18);color:#fff}",
      ".aa-chip.bad i{background:#FBE9E7;color:var(--red,#B4382F)}.aa-chip.on.bad i{background:rgba(255,255,255,.18);color:#fff}",
      ".aa-lf{margin-left:auto;position:relative}.aa-lf input{height:30px;width:200px;box-sizing:border-box;border:1px solid var(--line);border-radius:15px;padding:0 12px;font:12.5px 'Inter',sans-serif;color:var(--ink);outline:none}",
      ".aa-lf input:focus{border-color:var(--gold);box-shadow:0 0 0 3px rgba(201,162,75,.14)}",
      ".aa-bbar{display:none;align-items:center;gap:10px;padding:8px 22px;background:var(--navy);color:#fff;font:500 12.5px 'Inter',sans-serif}",
      ".aa-bbar b{font-weight:700}.aa-bbar .sp{flex:1}",
      ".aa-bb{all:unset;cursor:pointer;height:30px;padding:0 14px;border-radius:8px;font:600 12px 'Inter',sans-serif;display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,.12);color:#fff}",
      ".aa-bb:hover{background:rgba(255,255,255,.22)}.aa-bb.del{background:#C0392B}.aa-bb.del:hover{background:#A93226}.aa-bb.busy{opacity:.6;pointer-events:none}",
      ".aa-tbl td.aa-cc,.aa-tbl th.aa-cc{width:34px;padding-right:0!important}",
      ".aa-lck{width:17px;height:17px;accent-color:var(--navy);cursor:pointer;margin:2px 0 0}",
      ".aa-tbl tr.aa-sel td{background:var(--gold-soft)}",
      ".aa-lnone{padding:30px 20px;text-align:center;color:var(--muted);font:13px 'Inter',sans-serif}",
      "@media(max-width:860px){.aa-lf{margin-left:0;flex-basis:100%}.aa-lf input{width:100%}}"
    ].join("");
    document.head.appendChild(css);

    var GROUPS = [
      { k: "all", t: "All" }, { k: "pending", t: "Waiting" }, { k: "listed", t: "Listed" },
      { k: "failed", t: "Failed", bad: 1 }, { k: "needs", t: "Needs cost / MRP", bad: 1 }, { k: "loss", t: "Not profitable", bad: 1 },
      { k: "blocked", t: "Brand approval", bad: 1 }, { k: "exists", t: "Already listed" }
    ];
    var PILL = { "waiting for robot": "pending", "listed": "listed", "already listed": "exists", "needs cost": "needs_cost", "needs mrp": "needs_mrp",
      "needs brand approval": "blocked", "not profitable": "loss", "failed": "failed" };
    var groupOf = function (st) { return st === "needs_cost" || st === "needs_mrp" ? "needs" : st; };
    var filt = "all", ftxt = "", sel = new Set(), busy = false;

    list.insertAdjacentHTML("beforebegin",
      '<div class="aa-lbar" id="aaLbar"></div>' +
      '<div class="aa-bbar" id="aaBbar"><span><b id="aaBn">0</b> selected</span><span class="sp"></span>' +
      '<button type="button" class="aa-bb" id="aaBretry" title="Send the selected failed / needs-cost / not-profitable rows to the robot again">↻ Retry</button>' +
      '<button type="button" class="aa-bb del" id="aaBdel" title="Remove from this list (does not touch Amazon)">🗑 Delete</button>' +
      '<button type="button" class="aa-bb" id="aaBclr">Clear</button></div>');

    function rowInfo(tr) {
      var pill = tr.querySelector(".pill"), st = pill ? PILL[pill.textContent.trim().toLowerCase()] || "other" : "other";
      var bc = "", asin = "";
      tr.querySelectorAll(".t-mono").forEach(function (m) { var t = m.textContent.trim(); if (t.charAt(0) === "▥") bc = t.replace(/\D/g, ""); });
      var a = tr.querySelector('a[href*="/dp/"]'); if (a) asin = (a.getAttribute("href").split("/dp/")[1] || "").replace(/[^A-Z0-9]/gi, "").toUpperCase();
      var btn = tr.querySelector("[data-aa][data-asin]"), id = btn ? btn.getAttribute("data-asin") : (bc ? acct() + "_bc_" + bc : asin ? acct() + "_" + asin : "");
      return { id: id, st: st, g: groupOf(st), text: tr.textContent.toLowerCase() };
    }

    var obs = new MutationObserver(function () { if (!decorating) schedule(); }), decorating = false, rq = 0;
    function schedule() { if (rq) return; rq = requestAnimationFrame(function () { rq = 0; decorate(); }); }
    function decorate() {
      decorating = true;
      try {
        var tbl = list.querySelector("table.aa-tbl"), counts = {}, ids = new Set(), shown = 0;
        GROUPS.forEach(function (g) { counts[g.k] = 0; });
        if (tbl) {
          var hr = tbl.querySelector("thead tr");
          if (hr && !hr.querySelector(".aa-cc")) hr.insertAdjacentHTML("afterbegin", '<th class="aa-cc"><input type="checkbox" class="aa-lck" id="aaLall" title="Select all shown"></th>');
          var nm = tbl.querySelector(".aa-lnone"); nm && nm.parentNode.removeChild(nm);
          tbl.querySelectorAll("tbody tr").forEach(function (tr) {
            if (!tr.dataset.aaid) { var inf = rowInfo(tr); tr.dataset.aaid = inf.id; tr.dataset.aag = inf.g; tr.dataset.aat = inf.text;
              tr.insertAdjacentHTML("afterbegin", '<td class="aa-cc"><input type="checkbox" class="aa-lck" ' + (inf.id ? "" : "disabled") + "></td>"); }
            var id = tr.dataset.aaid, g = tr.dataset.aag; ids.add(id); counts.all++; if (counts[g] != null) counts[g]++;
            var vis = (filt === "all" || g === filt) && (!ftxt || tr.dataset.aat.indexOf(ftxt) >= 0);
            tr.style.display = vis ? "" : "none"; if (vis) shown++;
            var on = sel.has(id); tr.classList.toggle("aa-sel", on); var c = tr.querySelector(".aa-lck"); if (c) c.checked = on;
          });
          sel.forEach(function (id) { if (!ids.has(id)) sel.delete(id); });   // rows that are gone
          var all = $("aaLall"); if (all) { var vis = visibleIds(); all.checked = vis.length > 0 && vis.every(function (id) { return sel.has(id); }); }
          if (!shown && counts.all) tbl.querySelector("tbody").insertAdjacentHTML("beforeend", '<tr class="aa-lnone"><td colspan="9" class="aa-lnone">Nothing matches this filter.</td></tr>');
        } else sel.clear();
        drawChips(counts); drawBulk();
      } finally { obs.takeRecords(); decorating = false; }
    }
    function visibleIds() { var out = []; list.querySelectorAll("tbody tr[data-aaid]").forEach(function (tr) { if (tr.style.display !== "none" && tr.dataset.aaid) out.push(tr.dataset.aaid); }); return out; }
    function drawChips(c) {
      var bar = $("aaLbar"), keepFocus = document.activeElement && document.activeElement.id === "aaLf";
      var chips = GROUPS.filter(function (g) { return g.k === "all" || c[g.k] || filt === g.k; }).map(function (g) {
        return '<button type="button" class="aa-chip' + (filt === g.k ? " on" : "") + (g.bad && c[g.k] ? " bad" : "") + '" data-f="' + g.k + '">' + g.t + " <i>" + (c[g.k] || 0) + "</i></button>"; }).join("");
      var chipBox = $("aaChips");
      if (!chipBox) { bar.innerHTML = '<span id="aaChips" style="display:contents"></span><span class="aa-lf"><input id="aaLf" type="text" placeholder="Filter by name, barcode, ASIN…" autocomplete="off"></span>'; chipBox = $("aaChips"); }
      chipBox.innerHTML = chips;
      if (keepFocus) $("aaLf").focus();
    }
    function drawBulk() { $("aaBn").textContent = sel.size; $("aaBbar").style.display = sel.size ? "flex" : "none"; resetDel(); }
    var delT = null;
    function resetDel() { clearTimeout(delT); var d = $("aaBdel"); if (d && !busy) { d.dataset.arm = ""; d.textContent = "🗑 Delete"; } }

    $("aaLbar").addEventListener("click", function (e) { var c = e.target.closest("[data-f]"); if (!c) return; filt = c.dataset.f; sel.clear(); decorate(); });
    $("aaLbar").addEventListener("input", function (e) { if (e.target.id !== "aaLf") return; ftxt = e.target.value.trim().toLowerCase(); decorate(); });
    $("aaLbar").addEventListener("keydown", function (e) { if (e.target.id === "aaLf" && e.key === "Escape" && e.target.value) { e.preventDefault(); e.stopPropagation(); e.target.value = ""; ftxt = ""; decorate(); } });
    list.addEventListener("change", function (e) {
      if (!e.target.classList.contains("aa-lck")) return;
      if (e.target.id === "aaLall") { var v = visibleIds(), on = e.target.checked; v.forEach(function (id) { on ? sel.add(id) : sel.delete(id); }); }
      else { var tr = e.target.closest("tr"), id = tr && tr.dataset.aaid; if (!id) return; e.target.checked ? sel.add(id) : sel.delete(id); }
      decorate();
    });
    $("aaBclr").onclick = function () { sel.clear(); decorate(); };
    function col() { var db = G.db(); return db ? db.collection("spapiAddAsin") : null; }
    async function runBatch(ids, fn) {
      var db = G.db(); for (var i = 0; i < ids.length; i += 400) { var b = db.batch(); ids.slice(i, i + 400).forEach(function (id) { fn(b, col().doc(id)); }); await b.commit(); }
    }
    $("aaBdel").onclick = async function () {
      var d = this, ids = Array.from(sel); if (!ids.length || !G.db()) return;
      if (!d.dataset.arm) { d.dataset.arm = "1"; d.textContent = "Click again to delete " + ids.length; clearTimeout(delT); delT = setTimeout(resetDel, 3500); return; }
      busy = true; d.classList.add("busy"); d.textContent = "Deleting…";
      try { await runBatch(ids, function (b, ref) { b.delete(ref); }); sel.clear(); toast("✓ " + ids.length + " row" + (ids.length > 1 ? "s" : "") + " removed from the list (Amazon not touched)"); }
      catch (e) { toast("⚠ Not deleted: " + (e.message || e), true); }
      finally { busy = false; d.classList.remove("busy"); decorate(); }
    };
    $("aaBretry").onclick = async function () {
      var b = this, rows = [];
      list.querySelectorAll("tbody tr[data-aaid]").forEach(function (tr) { if (sel.has(tr.dataset.aaid)) rows.push(tr.dataset); });
      var ids = rows.filter(function (r) { return r.aag !== "pending" && r.aag !== "listed"; }).map(function (r) { return r.aaid; });
      if (!ids.length) return toast("Nothing to retry — Waiting and Listed rows are skipped", true);
      b.classList.add("busy");
      try { await runBatch(ids, function (bt, ref) { bt.set(ref, { status: "pending", error: null, requestedAt: Date.now() }, { merge: true }); }); sel.clear();
        toast("✓ " + ids.length + " sent to the robot again" + (ids.length < rows.length ? " (" + (rows.length - ids.length) + " Waiting/Listed skipped)" : "")); }
      catch (e) { toast("⚠ Not saved: " + (e.message || e), true); }
      finally { b.classList.remove("busy"); decorate(); }
    };
    // Reset filters each time the window opens / account changes; then follow every redraw of the list
    new MutationObserver(function () { if (ov.style.display === "flex") { filt = "all"; ftxt = ""; sel.clear(); var f = $("aaLf"); f && (f.value = ""); decorate(); } })
      .observe(ov, { attributes: true, attributeFilter: ["style"] });
    obs.observe(list, { childList: true, subtree: true });
    decorate();
  }
  if (!init()) { var n = 0, t = setInterval(function () { if (init() || ++n > 60) clearInterval(t); }, 500); }
})();

/* ===== DO NOT REMOVE — loads the Meesho Listing tab (console/meesho-listing.js) on this Amazon page. Keep this block when replacing amazon-name-search.js. ===== */
(function () { try { if (document.getElementById("aikmMeeshoListingJs")) return;
  function add(ref) { if (document.getElementById("aikmMeeshoListingJs")) return; var s = document.createElement("script"); s.id = "aikmMeeshoListingJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/meesho-listing.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/meesho-listing.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/meesho-listing.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads 💡 Price suggestions (console/price-suggest.js) on this Amazon page. Keep this block when replacing amazon-name-search.js. ===== */
(function () { try { if (document.getElementById("aikmPriceSuggestJs")) return;
  function add(ref) { if (document.getElementById("aikmPriceSuggestJs")) return; var s = document.createElement("script"); s.id = "aikmPriceSuggestJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/price-suggest.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/price-suggest.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/price-suggest.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads 🩺 API health pill (console/api-health.js) on this Amazon page. Keep this block when replacing amazon-name-search.js. ===== */
(function () { try { if (document.getElementById("aikmApiHealthJs")) return;
  function add(ref) { if (document.getElementById("aikmApiHealthJs")) return; var s = document.createElement("script"); s.id = "aikmApiHealthJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/api-health.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/api-health.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/api-health.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads bulk price drop (console/bulk-price.js) on the Competitor Pricing tab. Keep this block when replacing amazon-name-search.js. ===== */
(function () { try { if (document.getElementById("aikmBulkPriceJs")) return;
  function add(ref) { if (document.getElementById("aikmBulkPriceJs")) return; var s = document.createElement("script"); s.id = "aikmBulkPriceJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/bulk-price.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/bulk-price.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/bulk-price.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads Referral fee + Closing fee columns on the Orders tab (console/order-fees.js). Keep this block when replacing amazon-name-search.js. ===== */
(function () { try { if (document.getElementById("aikmOrderFeesJs")) return;
  function add(ref) { if (document.getElementById("aikmOrderFeesJs")) return; var s = document.createElement("script"); s.id = "aikmOrderFeesJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/order-fees.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/order-fees.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/order-fees.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== OMS inventory tab: show "Saved" on the row right after mapping (owner, 7 Nov 2026: "mapping not getting saved").
   The save always worked; the row only changes after the hourly OMS robot run, so it looked unsaved. ===== */
(function () { try {
  if (window.__aikmOmiSaved) return; window.__aikmOmiSaved = true;
  var last = null;
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-omi-map]"); if (b) last = b.dataset.omiMap; }, true);
  function mark() {
    if (!last) return; var a = last; last = null;
    var rec = null; try { rec = STORE.asinLotsMap[a]; } catch (x) {}
    if (!rec || !rec.savedAt || Date.now() - Date.parse(rec.savedAt) > 120000) return;    // closed without saving
    var lots = !rec.vendorName || String(rec.vendorName).toUpperCase() === "LOTS";
    document.querySelectorAll('#omiBody [data-omi-map="' + a + '"]').forEach(function (b) {
      var td = b.parentNode; if (!td) return;
      td.innerHTML = '<span class="pill ' + (lots ? "ok" : "warn") + '">✓ Saved' + (lots ? " to LOTS" : " · " + String(rec.vendorName)) + '</span>' +
        '<div class="omi-note">' + (lots ? "OMS stock updates at the next hourly robot run" : "Still a vendor item — pick a LOTS product for OMS stock") + '</div>';
    });
  }
  (function watch(n) {
    var ov = document.getElementById("spapiMatchModal");
    if (!ov) return void (n < 60 && setTimeout(function () { watch(n + 1); }, 1000));
    new MutationObserver(function () { if (ov.style.display === "none") setTimeout(mark, 300); }).observe(ov, { attributes: true, attributeFilter: ["style"] });
  })(0);
} catch (e) {} })();

/* ===== OMS inventory → "Not linked" list: show WHAT a product is mapped to (owner, 7 Nov 2026)
   "Mapped · PAWAN — KRACK CREAM 1*25GM" instead of the reason; unmapped rows just say "Not mapped". ===== */
(function () { try {
  if (window.__aikmOmiMapped) return; window.__aikmOmiMapped = true;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  function recFor(asins) { var M = {}; try { M = STORE.asinLotsMap || {}; } catch (e) {} for (var i = 0; i < asins.length; i++) { var r = M[asins[i]]; if (r && (r.code || r.vendorName || (r.parts || []).length)) return r; } return null; }
  function label(r) {
    var v = String(r.vendorName || "LOTS"), lots = v.toUpperCase() === "LOTS";
    var item = r.vendor && r.vendor.item ? r.vendor.item : r.name || (r.parts && r.parts[0] && r.parts[0].name) || r.code || "";
    return '<span class="pill ' + (lots ? "ok" : "navy") + '" style="margin-right:6px">' + esc(lots ? "LOTS" : v) + '</span><span title="' + esc(item) + '" style="display:inline-block;max-width:340px;vertical-align:middle;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;color:var(--ink)">' + esc(item) + "</span>";
  }
  function fix() {
    var body = document.getElementById("omiBody"); if (!body) return;
    var tbl = body.querySelector("table.sp-tbl"); if (!tbl) return;
    var ths = tbl.querySelectorAll("thead th"), col = -1;
    ths.forEach(function (th, i) { if (/why not linked/i.test(th.textContent)) { th.textContent = "Mapped to"; col = i; } else if (/^mapped to$/i.test(th.textContent.trim())) col = i; });
    if (col < 0) return;
    tbl.querySelectorAll("tbody tr").forEach(function (tr) {
      if (tr.dataset.mt) return; tr.dataset.mt = "1";
      var asins = [].map.call(tr.querySelectorAll('a[href*="/dp/"]'), function (a) { return (a.href.split("/dp/")[1] || "").slice(0, 10).toUpperCase(); });
      var td = tr.children[col]; if (!td) return;
      var r = recFor(asins);
      td.innerHTML = r ? label(r) : '<span class="pill na">Not mapped</span>';
      var b = tr.querySelector("[data-omi-map]"); if (b && r) b.innerHTML = '<i class="ti ti-pencil"></i> Change';
    });
  }
  (function watch(n) {
    var body = document.getElementById("omiBody");
    if (!body) return void (n < 90 && setTimeout(function () { watch(n + 1); }, 1000));
    new MutationObserver(function () { fix(); }).observe(body, { childList: true, subtree: true });
    fix();
  })(0);
} catch (e) {} })();

/* ===== OMS inventory -> "Not linked" LIVE count (owner 15 Dec 2026: "we mapped too many ASINs by hand but the count is not reducing").
   The list + the 1,429 come from the hourly OMS robot run (oms-inventory-push.js), so a mapping only counted after the next run.
   Now: rows mapped since then are hidden (switch "Show mapped") and the KPI shows the live number + "N mapped, robot updates within 1 h".
   Button "Auto map these" opens the Auto map pop-up (console/auto-map.js) on this list: exact LOTS / vendor matches saved at once,
   suggestions for the rest. Data: the robot's own omsInventory rows (1 + chunks reads, cached 5 min, only on this tab). ===== */
(function () { try {
  if (window.__aikmOmiLive) return; window.__aikmOmiLive = true;
  var data = null, at = 0, loading = null, showMapped = false;
  function load() {
    if (loading) return loading;
    if (data && Date.now() - at < 5 * 60e3) return Promise.resolve(data);
    var C = fbDbSpapi.collection("spapiSnapshots");
    loading = C.doc("omsInventory").get().then(function (m) {
      var n = (m.exists && m.data().chunks) || 0, jobs = [];
      for (var i = 0; i < n; i++) jobs.push(C.doc("omsInventory_rows_" + i).get());
      return Promise.all(jobs).then(function (ps) { return { ps: ps, at: m.exists ? (m.data().at || 0) : 0 }; });
    }).then(function (x) {
      var j = {}; try { j = JSON.parse(x.ps.map(function (p) { return p.exists ? p.data().data : ""; }).join("") || "{}"); } catch (e) {}
      data = { at: x.at, unl: (j.unlinked || []).map(function (r) { return { sku: r[0], name: r[1], asins: String(r[2] || "").split(" ").filter(Boolean), oms: +r[3] || 0 }; }) };
      at = Date.now(); loading = null; return data;
    }).catch(function (e) { loading = null; console.warn("OMS not linked list", e); return data; });
    return loading;
  }
  function recOf(asins) { var M = {}; try { M = STORE.asinLotsMap || {}; } catch (e) {} for (var i = 0; i < asins.length; i++) { var r = M[asins[i]]; if (r && (r.code || r.vendorName || (r.parts || []).length)) return r; } return null; }
  function sold(asins) { var u = 0; try { var now = Date.now(); (spapiOrdersRaw || []).forEach(function (o) { if (o.isCanceled || !o.purchaseDate || (now - Date.parse(o.purchaseDate)) / 864e5 > 30) return; (o.items || []).forEach(function (it) { if (asins.indexOf(it.asin) >= 0) u += +it.qty || 1; }); }); } catch (e) {} return u; }
  function apply() {
    var body = document.getElementById("omiBody"); if (!body || !data) return;
    var nowMapped = data.unl.filter(function (r) { return recOf(r.asins); }), left = data.unl.length - nowMapped.length;
    left -= data.unl.filter(function (r) { return !recOf(r.asins) && window.aikmOmiDiscSku && window.aikmOmiDiscSku(r.sku); }).length;   // discontinued (marked, robot not run yet)
    var card = body.querySelector('.omi-k [data-of="unl"]');
    if (card) {
      var num = [].slice.call(card.querySelectorAll("*")).filter(function (e) { return !e.children.length && /^[\d,]+$/.test(e.textContent.trim()); })[0];
      var txt = left.toLocaleString("en-IN"); if (num && num.textContent !== txt) num.textContent = txt;
      var sub = card.querySelector(".omi-live"); if (!sub) { card.insertAdjacentHTML("beforeend", '<div class="omi-live" style="font-size:11px;color:#1E7A4B;font-weight:600;margin-top:2px"></div>'); sub = card.querySelector(".omi-live"); }
      var st = nowMapped.length ? "✓ " + nowMapped.length + " mapped since the last robot run · OMS updates within 1 h" : ""; if (sub.textContent !== st) sub.textContent = st;
    }
    var unlOn = card && card.classList.contains("on"), tools = body.querySelectorAll(".ap-tools")[1];
    var mine = tools ? tools.querySelectorAll("#omiAuto, #omiShowMapped") : [];
    [].forEach.call(mine, function (x) { var el = x.id === "omiShowMapped" ? x.parentNode : x, w = unlOn ? "" : "none"; if (el.style.display !== w) el.style.display = w; });
    if (!unlOn) { body.querySelectorAll(".ap-scroll tbody tr").forEach(function (tr) { if (tr.style.display === "none") tr.style.display = ""; }); return; }
    if (tools && !tools.querySelector("#omiAuto")) {
      tools.insertAdjacentHTML("beforeend", '<button class="tbl-push" id="omiAuto" style="background:linear-gradient(135deg,#E3C47A,#C9A24B);border-color:transparent;color:#0F1E35;font-weight:600" title="Exact matches (same ASIN / barcode) are mapped at once; the rest get suggested LOTS / vendor products">Auto map these</button>' +
        '<label class="tbl-push" style="display:inline-flex;align-items:center;gap:6px;cursor:pointer"><input type="checkbox" id="omiShowMapped"> Show mapped</label>');
      tools.querySelector("#omiShowMapped").checked = showMapped;
      tools.querySelector("#omiShowMapped").onchange = function (e) { showMapped = e.target.checked; apply(); };
      tools.querySelector("#omiAuto").onclick = function () {
        if (!window.aikmAutoMapOpen) return spToast("Auto map still loading - try again in a few seconds", true);
        var items = data.unl.filter(function (r) { return !recOf(r.asins) && r.asins[0]; }).map(function (r) { return { asin: r.asins[0], name: r.name, sku: r.sku, quantity: r.oms, sold: sold(r.asins) }; });
        items.sort(function (a, b) { return (b.sold || 0) - (a.sold || 0); });
        window.aikmAutoMapOpen({ label: "OMS inventory · not linked (" + items.length + ")", items: items });
      };
    }
    var hidden = 0;
    body.querySelectorAll(".ap-scroll tbody tr").forEach(function (tr) {
      var asins = [].map.call(tr.querySelectorAll('a[href*="/dp/"]'), function (a) { return (a.href.split("/dp/")[1] || "").slice(0, 10).toUpperCase(); });
      var hide = (!showMapped && !!recOf(asins)) || !!(window.aikmOmiIsDisc && window.aikmOmiIsDisc(tr));   // + discontinued (block below)
      if (hide) hidden++;
      var want = hide ? "none" : ""; if (tr.style.display !== want) tr.style.display = want;
    });
    var cnt = tools && tools.querySelector(".ap-count");
    if (cnt) { var t2 = left.toLocaleString("en-IN") + " not mapped" + (nowMapped.length ? " · " + nowMapped.length + " mapped" + (showMapped ? "" : " (hidden)") : ""); if (cnt.textContent !== t2) cnt.textContent = t2; }
  }
  window.addEventListener("aikm-automap-closed", function () { setTimeout(apply, 300); });
  (function watch() {
    var body = document.getElementById("omiBody");
    if (body && body.innerHTML.length > 100) load().then(apply);
    setTimeout(watch, 1500);
  })();
} catch (e) {} })();

/* ===== DO NOT REMOVE — OMS inventory: DISCONTINUED products (owner 15 Dec 2026, "many products in Not linked we have discontinued for selling").
   Not linked list: "Discontinued" button on every row + gold-outline "No sale 30d → discontinued" (rows still unmapped with 0 units in 30 days on
   ALL 5 accounts, from listingIndex `ax` u30) + "Discontinued · N" view with Undo. Saved in main aikm_admin/omsDiscontinued {s:{masterSku:{at,n,by}}}.
   Marked rows are hidden at once; the hourly OMS robot (oms-inventory-push.js) drops them from Not linked and sets their OMS stock to 0
   (= Amazon 0) so they never sell. Firebase: 1 main read per open (5 min cache), 1 write per change; bulk = +5 listingIndex reads. ===== */
(function () { try {
  if (window.__aikmOmiDisc) return; window.__aikmOmiDisc = true;
  var D = null, dAt = 0, dBusy = null, view = false, unl = null, uAt = 0;
  var esc = function (x) { return String(x == null ? "" : x).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var toast = function (m, b) { typeof spToast === "function" ? spToast(m, b) : alert(m); };
  var REF = function () { return fbDb.collection("aikm_admin").doc("omsDiscontinued"); };
  function loadD() {
    if (dBusy) return dBusy; if (D && Date.now() - dAt < 3e5) return Promise.resolve(D);
    dBusy = REF().get().then(function (d) { D = (d.exists && d.data().s) || {}; dAt = Date.now(); dBusy = null; return D; }, function () { dBusy = null; D = D || {}; return D; });
    return dBusy;
  }
  function loadUnl() {   // the robot's own Not linked rows (same data the live-count block reads)
    if (unl && Date.now() - uAt < 3e5) return Promise.resolve(unl);
    var C = fbDbSpapi.collection("spapiSnapshots");
    return C.doc("omsInventory").get().then(function (m) { var n = (m.exists && m.data().chunks) || 0, j = []; for (var i = 0; i < n; i++) j.push(C.doc("omsInventory_rows_" + i).get()); return Promise.all(j); })
      .then(function (ps) { var x = {}; try { x = JSON.parse(ps.map(function (p) { return p.exists ? p.data().data : ""; }).join("") || "{}"); } catch (e) {}
        unl = (x.unlinked || []).map(function (r) { return { sku: r[0], name: r[1], asins: String(r[2] || "").split(" ").filter(Boolean), oms: +r[3] || 0 }; })
          .concat((x.disc || []).map(function (r) { return { sku: r[0], name: r[1], asins: String(r[2] || "").split(" ").filter(Boolean), oms: +r[3] || 0, d: 1 }; }));
        uAt = Date.now(); return unl; });
  }
  function save(patch, msg) {
    var by = ""; try { by = (firebase.auth().currentUser || {}).email || ""; } catch (e) {}
    var upd = {}; Object.keys(patch).forEach(function (k) { upd[k] = patch[k] ? { at: Date.now(), n: patch[k], by: by } : firebase.firestore.FieldValue.delete(); });
    return REF().set({ s: upd, at: Date.now() }, { merge: true }).then(function () {
      Object.keys(patch).forEach(function (k) { if (patch[k]) D[k] = { at: Date.now(), n: patch[k] }; else delete D[k]; }); toast(msg); apply();
    }, function (e) { toast("Not saved: " + (e.message || e), true); });
  }
  function rowSku(tr) {   // master SKU = the mono line under the product name ("SKU · ASIN")
    var asins = [].map.call(tr.querySelectorAll('a[href*="/dp/"]'), function (a) { return (a.href.split("/dp/")[1] || "").slice(0, 10).toUpperCase(); });
    var hit = (unl || []).filter(function (r) { return r.asins.some(function (a) { return asins.indexOf(a) >= 0; }); })[0];
    if (hit) return hit;
    var t = tr.innerText || ""; return (unl || []).filter(function (r) { return t.indexOf(r.sku) >= 0; })[0] || null;
  }
  function soldAll(list) {   // units in 30 days across ALL accounts (listingIndex ax)
    var accs = ["praso", "sastastore", "vishal", "munda", "aikm"];
    return Promise.all(accs.map(function (a) { return fbDb.collection("listingIndex").doc(a).get().then(function (d) { try { return JSON.parse((d.exists && d.data().ax) || "{}") || {}; } catch (e) { return {}; } }, function () { return null; }); }))
      .then(function (ix) { if (ix.some(function (x) { return x === null; })) throw new Error("could not read every account"); var u = {};
        list.forEach(function (r) { u[r.sku] = r.asins.reduce(function (s, a) { return s + ix.reduce(function (t, x) { return t + (+((x[a] || [])[4]) || 0); }, 0); }, 0); }); return u; });
  }
  window.aikmOmiDiscSku = function (k) { return !!(D && D[k]); };
  window.aikmOmiIsDisc = function (tr) { if (!D || !unl) return false; var r = rowSku(tr); return !!(r && D[r.sku]); };
  function bulk() {
    Promise.all([loadD(), loadUnl()]).then(function () {
      var M = {}; try { M = STORE.asinLotsMap || {}; } catch (e) {}
      var cand = unl.filter(function (r) { return !r.d && !D[r.sku] && !r.asins.some(function (a) { var x = M[a]; return x && (x.code || x.vendorName || (x.parts || []).length); }); });
      toast("Checking 30-day sales on all accounts…");
      return soldAll(cand).then(function (u) {
        var zero = cand.filter(function (r) { return !u[r.sku]; });
        if (!zero.length) return toast("Every Not linked product sold in the last 30 days on some account - nothing to mark.");
        if (!confirm(zero.length + " Not linked products had NO sale in 30 days on any of the 5 Amazon accounts.\n\nMark them as DISCONTINUED?\n\n• They leave the Not linked list\n• Their OMS Guru stock is set to 0 at the next hourly run, so Amazon shows them out of stock\n• You can undo any of them under \"Discontinued\"")) return;
        var patch = {}; zero.forEach(function (r) { patch[r.sku] = String(r.name || "").slice(0, 80) || r.sku; });
        return save(patch, "✓ " + zero.length + " marked discontinued · OMS stock goes to 0 within 1 hour");
      });
    }).catch(function (e) { toast("Could not check sales: " + (e.message || e), true); });
  }
  function apply() {
    var body = document.getElementById("omiBody"); if (!body || !D) return;
    var card = body.querySelector('.omi-k [data-of="unl"]'), unlOn = card && card.classList.contains("on"), tools = body.querySelectorAll(".ap-tools")[1];
    var mine = tools ? tools.querySelectorAll("#omiDiscAll, #omiDiscView") : [];
    [].forEach.call(mine, function (x) { var w = unlOn ? "" : "none"; if (x.style.display !== w) x.style.display = w; });
    var dv = document.getElementById("omiDiscBox");
    if (!unlOn) { if (dv) dv.style.display = "none"; return; }
    if (tools && !tools.querySelector("#omiDiscAll")) {
      tools.insertAdjacentHTML("beforeend", '<button class="tbl-push" id="omiDiscAll" title="Not linked products with 0 sales in 30 days on ALL accounts - mark them discontinued (OMS stock 0)" style="border-color:#C9A24B">No sale 30d → discontinued</button>' +
        '<button class="tbl-push" id="omiDiscView">Discontinued · <span id="omiDiscN">0</span></button>');
      tools.querySelector("#omiDiscAll").onclick = bulk;
      tools.querySelector("#omiDiscView").onclick = function () { view = !view; apply(); };
    }
    var n = Object.keys(D).length, ne = document.getElementById("omiDiscN"); if (ne && ne.textContent !== String(n)) ne.textContent = n;
    var vb = document.getElementById("omiDiscView"); if (vb) { var on = view ? "#0F1E35" : ""; if (vb.style.background !== on) { vb.style.background = on; vb.style.color = view ? "#fff" : ""; } }
    var scroll = body.querySelector(".ap-scroll");
    if (!dv && scroll) { scroll.insertAdjacentHTML("beforebegin", '<div id="omiDiscBox" style="display:none;padding:6px 16px 14px"></div>'); dv = document.getElementById("omiDiscBox");
      dv.addEventListener("click", function (e) { var b = e.target.closest("[data-undo]"); if (b) { var p = {}; p[b.dataset.undo] = null; save(p, "✓ Back in Not linked · OMS stock is managed again after mapping"); } }); }
    if (dv) {
      var want = view ? "" : "none"; if (dv.style.display !== want) dv.style.display = want;
      if (scroll) { var sw = view ? "none" : ""; if (scroll.style.display !== sw) scroll.style.display = sw; }
      if (view) {
        var keys = Object.keys(D).sort(function (a, b) { return (D[b].at || 0) - (D[a].at || 0); });
        var h = !keys.length ? '<div style="padding:26px;text-align:center;color:#8A8372;font:500 13px Inter,sans-serif">Nothing marked discontinued yet.</div>' :
          '<table style="width:100%;border-collapse:collapse;font:500 13px Inter,sans-serif"><thead><tr style="text-align:left;color:#8A8372;font-size:11px;letter-spacing:.06em;text-transform:uppercase"><th style="padding:10px 6px">Product (OMS master SKU)</th><th style="padding:10px 6px">Marked</th><th style="padding:10px 6px;text-align:right">Action</th></tr></thead><tbody>' +
          keys.map(function (k) { var x = D[k]; return '<tr style="border-top:1px solid #EFEAE0"><td style="padding:10px 6px"><div style="color:#0F1E35">' + esc(x.n || k) + '</div><div style="font:500 11.5px ui-monospace,monospace;color:#8A8372">' + esc(k) + '</div></td><td style="padding:10px 6px;color:#6B6455">' + (x.at ? new Date(x.at).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "") + '</td><td style="padding:10px 6px;text-align:right"><button class="tbl-push" data-undo="' + esc(k) + '" style="display:inline-flex">Undo</button></td></tr>'; }).join("") + "</tbody></table>";
        if (dv.__h !== h) { dv.innerHTML = h; dv.__h = h; }
      }
    }
    if (view) return;
    body.querySelectorAll(".ap-scroll tbody tr").forEach(function (tr) {
      var r = rowSku(tr); if (!r) return;
      if (D[r.sku]) { if (tr.style.display !== "none") tr.style.display = "none"; return; }
      var last = tr.lastElementChild; if (!last || last.querySelector(".omi-dc")) return;
      var b = document.createElement("button"); b.type = "button"; b.className = "tbl-push omi-dc"; b.textContent = "Discontinued";
      b.title = "We don't sell this any more - hide it and set OMS stock to 0"; b.style.cssText = "display:inline-flex;margin-left:6px;height:28px;font-size:12px;color:#8A3B2E";
      b.onclick = function () { var p = {}; p[r.sku] = String(r.name || "").slice(0, 80) || r.sku; save(p, "✓ Marked discontinued · OMS stock goes to 0 within 1 hour"); };
      last.appendChild(b);
    });
  }
  (function watch() {
    var body = document.getElementById("omiBody");
    if (body && body.innerHTML.length > 100 && typeof fbDb !== "undefined" && fbDb) Promise.all([loadD(), loadUnl()]).then(apply, function () {});
    setTimeout(watch, 1500);
  })();
} catch (e) {} })();

/* ===== OMS inventory: "Mapped to vendor" list (owner, 7 Nov 2026: "already mapped but still showing under not mapped").
   The robot (oms-inventory-push.js) now keeps vendor-mapped products (PAWAN, NAV DURGA...) out of "Not linked" and saves them
   as `mapped` in spapiSnapshots/omsInventory_rows_*. This adds a button + list for them. 2 reads, only when opened. ===== */
(function () { try {
  if (window.__aikmOmiVend) return; window.__aikmOmiVend = true;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var data = null, at = 0, loading = null, open = false, q = "";
  function load() {
    if (loading) return loading;
    if (data && Date.now() - at < 5 * 60e3) return Promise.resolve(data);
    var C = fbDbSpapi.collection("spapiSnapshots");
    loading = C.doc("omsInventory").get().then(function (m) {
      var n = (m.exists && m.data().chunks) || 0, jobs = [];
      for (var i = 0; i < n; i++) jobs.push(C.doc("omsInventory_rows_" + i).get());
      return Promise.all(jobs);
    }).then(function (ps) {
      var j = {}; try { j = JSON.parse(ps.map(function (p) { return p.exists ? p.data().data : ""; }).join("") || "{}"); } catch (e) {}
      data = (j.mapped || []).map(function (r) { return { sku: r[0], name: r[1], asins: String(r[2] || "").split(" ").filter(Boolean), oms: r[3], vendor: r[6] || "", item: r[7] || "" }; });
      at = Date.now(); loading = null; return data;
    }).catch(function (e) { loading = null; console.warn("vendor list", e); return data || []; });
    return loading;
  }
  function units(asins) { var u = 0; try { var now = Date.now(); (spapiOrdersRaw || []).forEach(function (o) { if (o.isCanceled || !o.purchaseDate || (now - Date.parse(o.purchaseDate)) / 864e5 > 30) return; (o.items || []).forEach(function (it) { if (asins.indexOf(it.asin) >= 0) u += +it.qty || 1; }); }); } catch (e) {} return u; }
  function draw() {
    var body = document.getElementById("omiBody"); if (!body) return;
    var bar = body.querySelector(".ap-tools"); if (!bar) return;
    var btn = body.querySelector("#omiVendBtn");
    if (!btn) {
      bar.insertAdjacentHTML("beforeend", '<button class="tbl-push" id="omiVendBtn" title="Products mapped to a vendor (PAWAN, NAV DURGA…) — stock not from LOTS">Mapped to vendor · <span id="omiVendN">…</span></button>');
      btn = body.querySelector("#omiVendBtn");
      btn.onclick = function () { open = !open; render(); };
      load().then(function (d) { var n = document.getElementById("omiVendN"); n && (n.textContent = d.length.toLocaleString("en-IN")); });
    }
    if (open) render();
  }
  function render() {
    var body = document.getElementById("omiBody"); if (!body) return;
    var btn = document.getElementById("omiVendBtn"); btn && (btn.style.background = open ? "var(--navy)" : "", btn.style.color = open ? "#fff" : "", btn.style.borderColor = open ? "var(--navy)" : "");
    var mine = document.getElementById("omiVendList"), scroll = [].slice.call(body.children).filter(function (x) { return x.classList && x.classList.contains("ap-scroll"); })[0];
    var tools = body.querySelectorAll(".ap-tools")[1];
    if (!open) { mine && mine.remove(); scroll && (scroll.style.display = ""); tools && (tools.style.display = ""); return; }
    scroll && (scroll.style.display = "none"); tools && (tools.style.display = "none");
    if (!mine) { body.insertAdjacentHTML("beforeend", '<div id="omiVendList"><div class="ap-empty"><h4>Loading…</h4></div></div>'); mine = document.getElementById("omiVendList"); }
    load().then(function (d) {
      var l = d.map(function (r) { return Object.assign({ u: units(r.asins) }, r); }).filter(function (r) { return !q || (r.sku + " " + r.name + " " + r.vendor + " " + r.item + " " + r.asins.join(" ")).toLowerCase().indexOf(q) >= 0; })
        .sort(function (a, b) { return b.u - a.u || (b.oms || 0) - (a.oms || 0); });
      mine.innerHTML = '<div class="ap-tools"><div class="ap-search"><i class="ti ti-search"></i><input type="text" id="omiVendQ" placeholder="Search product, vendor or ASIN…" value="' + esc(q) + '"></div><span class="t-muted" style="font-size:12px">Mapped to a vendor — OMS stock for these is managed by you, not the LOTS robot. Click Change to link one to LOTS.</span><span class="ap-count">' + l.length.toLocaleString("en-IN") + ' products</span><button class="tbl-push" id="omiVendClose">✕ Back to list</button></div>' +
        '<div class="ap-scroll"><table class="sp-tbl"><thead><tr><th>Product (OMS master SKU)</th><th class="t-r">Sold 30d</th><th class="t-r">OMS stock</th><th>Mapped to</th><th></th></tr></thead><tbody>' +
        l.slice(0, 500).map(function (r) {
          var lots = String(r.vendor).toUpperCase() === "LOTS";
          return '<tr><td><div class="pcell">' + (r.asins[0] && typeof thumb === "function" ? thumb(r.asins[0], 40) : "") + '<div class="pinfo"><div class="t-name">' + esc(r.name || "—") + '</div><div class="t-sub"><span class="t-mono">' + esc(r.sku) + "</span> · " + r.asins.map(function (a) { return '<a href="https://www.amazon.in/dp/' + esc(a) + '" target="_blank" rel="noopener">' + esc(a) + "</a>"; }).join(", ") + "</div></div></div></td>" +
            '<td class="t-r"><span class="omi-u">' + r.u + '</span></td><td class="t-r num">' + esc(r.oms) + "</td>" +
            '<td><span class="pill ' + (lots ? "warn" : "navy") + '" style="margin-right:6px">' + esc(lots ? "LOTS · no stock data" : r.vendor) + '</span><span title="' + esc(r.item) + '" style="display:inline-block;max-width:340px;vertical-align:middle;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px">' + esc(r.item) + "</span></td>" +
            '<td>' + (r.asins[0] ? '<button class="tbl-push" data-omi-map="' + esc(r.asins[0]) + '"><i class="ti ti-pencil"></i> Change</button>' : "") + "</td></tr>";
        }).join("") + "</tbody></table>" + (l.length ? "" : '<div class="ap-empty"><h4>Nothing here</h4></div>') + "</div>";
      var qi = document.getElementById("omiVendQ"); qi.oninput = function (e) { q = e.target.value.toLowerCase(); render(); var x = document.getElementById("omiVendQ"); x.focus(); x.setSelectionRange(x.value.length, x.value.length); };
      document.getElementById("omiVendClose").onclick = function () { open = false; render(); };
    });
  }
  (function watch(n) {
    var body = document.getElementById("omiBody");
    if (!body) return void (n < 90 && setTimeout(function () { watch(n + 1); }, 1000));
    new MutationObserver(function () { if (!document.getElementById("omiVendBtn")) { open = false; draw(); } }).observe(body, { childList: true });
    draw();
  })(0);
} catch (e) {} })();

/* ===== More Amazon accounts on the Amazon page (owner, 12 Nov 2026: Vishal E-Commerce) =====
   Adds the account to the top switcher and treats ALL own accounts' sellers as "YOU" (shared list spapiSnapshots/ourSellers,
   written by each account's sync robot). 1 read per page open. Add future accounts to EXTRA below. ===== */
(function () { try {
  if (window.__aikmMoreAccts) return; window.__aikmMoreAccts = true;
  var EXTRA = [{ label: "vishal", name: "Vishal E-Commerce" }, { label: "munda", name: "Ecommerce Munda" }, { label: "aikm", name: "AIKM Pharma" }];
  /* 4 account buttons: keep the title readable (it was overlapped) */
  var st = document.createElement("style");
  st.textContent = ".ap-brand{flex:none}.ap-top-in{gap:14px}@media(max-width:1180px){#spapiAccountSwitcherWrap button{padding:6px 9px;font-size:11.5px}}";
  document.head.appendChild(st);
  function go() {
    if (typeof SPAPI_ACCOUNTS === "undefined" || typeof populateSpapiAccountSwitcher !== "function") return false;
    EXTRA.forEach(function (a) { if (!SPAPI_ACCOUNTS.some(function (x) { return x.label === a.label; })) SPAPI_ACCOUNTS.push(a); });
    var w = document.getElementById("spapiAccountSwitcherWrap");
    if (w) { w.innerHTML = ""; populateSpapiAccountSwitcher(); }
    var h = (location.hash || "").replace("#", "");
    if (EXTRA.some(function (a) { return a.label === h; }) && typeof spapiCurrentAccount !== "undefined" && spapiCurrentAccount !== h && typeof setSpapiAccount === "function") {
      setSpapiAccount(h); w && w.querySelectorAll("button[data-acct]").forEach(function (b) { b.classList.toggle("on", b.dataset.acct === h); });
    }
    /* Also: any seller you named after one of your accounts (e.g. "Vishal E-commerce") counts as YOU - works before that
       account's robot has saved its seller ID. */
    (function byName(n) {
      if (typeof STORE === "undefined" || !STORE.sellerNames || !Object.keys(STORE.sellerNames).length || typeof MY_SELLER_IDS === "undefined") { if (n < 120) setTimeout(function () { byName(n + 1); }, 500); return; }
      var keys = EXTRA.map(function (a) { return a.name.toLowerCase().split(/[\s-]+/)[0]; }), added = 0;
      Object.keys(STORE.sellerNames).forEach(function (id) { var nm = String(STORE.sellerNames[id] || "").toLowerCase(); if (!MY_SELLER_IDS.has(id) && keys.some(function (k) { return k && nm.indexOf(k) === 0; })) { MY_SELLER_IDS.add(id); added++; } });
      if (added && typeof spMarkAllDirty === "function") { spMarkAllDirty(); spRender(); }
    })(0);
    try {
      fbDbSpapi.collection("spapiSnapshots").doc("ourSellers").get().then(function (d) {
        var ids = (d.exists && d.data().ids) || {}, n = 0;
        Object.keys(ids).forEach(function (k) { if (ids[k] && typeof MY_SELLER_IDS !== "undefined" && !MY_SELLER_IDS.has(ids[k])) { MY_SELLER_IDS.add(ids[k]); n++; } });
        if (n && typeof spMarkAllDirty === "function") { spMarkAllDirty(); spRender(); }
      }).catch(function () {});
    } catch (e) {}
    return true;
  }
  (function wait(i) { if (!go() && i < 80) setTimeout(function () { wait(i + 1); }, 250); })(0);
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads Duplicate ASIN bulk delete + listing dates on the Inventory tab (console/dup-asin.js). Keep this block when replacing amazon-name-search.js. ===== */
(function () { try { if (document.getElementById("aikmDupAsinJs")) return;
  function add(ref) { if (document.getElementById("aikmDupAsinJs")) return; var s = document.createElement("script"); s.id = "aikmDupAsinJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/dup-asin.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/dup-asin.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/dup-asin.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();


/* ===== Premium header menu (owner 13 Nov 2026: "make menu section more premium and aligned").
   Top row: brand · account switch · last sync + refresh. Second row: the tool buttons in one aligned group
   (＋ Add ASIN in gold, then Needs attention · Price suggestions · Robot changes) and the API health pill on the right.
   Buttons keep their ids/clicks - they are only moved and restyled. 0 Firebase reads. ===== */
(function () { try {
  if (window.__aikmHdrMenu) return; window.__aikmHdrMenu = true;
  var css = document.createElement("style");
  css.textContent =
    /* account names centred (owner 13 Nov 2026): brand and sync take equal space on both sides */
    ".ap-top .ap-top-in>.ap-spacer{display:none}.ap-top .ap-top-in>.ap-brand{flex:1 1 0;min-width:0}.ap-top .ap-top-in>.ap-sync{flex:1 1 0;min-width:0;justify-content:flex-end}" +
    ".ap-top .ap-top-in>#spapiAccountSwitcherWrap{flex:none}" +
    "@media(max-width:760px){.ap-top .ap-top-in>.ap-brand,.ap-top .ap-top-in>.ap-sync{flex:1 1 100%;justify-content:flex-start}}" +
    ".ap-act{display:flex;align-items:center;gap:8px;padding:0 28px 12px;margin-top:-2px}" +
    ".ap-act-in{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding-top:12px;border-top:1px solid rgba(255,255,255,.08);flex:1;min-width:0}" +
    ".ap-act-sp{flex:1}" +
    ".ap-act .aa-open,.ap-act .ps-open,.ap-act .rl-open,.ap-act .ah-pill{all:unset;box-sizing:border-box;cursor:pointer;height:34px;padding:0 14px;border-radius:9px;display:inline-flex;align-items:center;gap:7px;" +
      "font:500 12.5px 'Inter',sans-serif;color:rgba(255,255,255,.88);background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.13);white-space:nowrap;transition:background .15s,border-color .15s,color .15s}" +
    ".ap-act .aa-open:hover,.ap-act .ps-open:hover,.ap-act .rl-open:hover,.ap-act .ah-pill:hover{background:rgba(201,162,75,.16);border-color:rgba(201,162,75,.55);color:#fff}" +
    ".ap-act .ap-ic{display:inline-flex;opacity:.9}.ap-act .ap-ic svg{display:block}" +
    ".ap-act #aaOpen{background:linear-gradient(135deg,#E3C47A,var(--gold) 55%,var(--gold-2));border-color:transparent;color:var(--navy);font-weight:600;box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 2px 8px rgba(0,0,0,.18)}" +
    ".ap-act #aaOpen:hover{filter:brightness(1.05);color:var(--navy)}" +
    ".ap-act b{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 6px;border-radius:10px;background:var(--gold);color:var(--navy);font:700 11px 'Inter',sans-serif}" +
    ".ap-act .ah-pill{font-size:12px;color:rgba(255,255,255,.75)}" +
    ".ap-act-div{width:1px;height:22px;background:rgba(255,255,255,.12);margin:0 4px}" +
    "@media(max-width:760px){.ap-act{padding:0 16px 10px}.ap-act-in{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.ap-act-in::-webkit-scrollbar{display:none}.ap-act-sp{display:none}#spapiAccountSwitcherWrap{max-width:100%;overflow-x:auto;scrollbar-width:none}#spapiAccountSwitcherWrap::-webkit-scrollbar{display:none}}";
  document.head.appendChild(css);
  var ICON = { nlOpen: "<svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M14 3v4a1 1 0 0 0 1 1h4\"/><path d=\"M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z\"/><path d=\"M12 11v6M9 14h6\"/></svg>", aaOpen: "<svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 5v14M5 12h14\"/></svg>", atOpen: "<svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 9v4\"/><path d=\"M10.4 3.9 2.6 17.5A1.8 1.8 0 0 0 4.2 20h15.6a1.8 1.8 0 0 0 1.6-2.5L13.6 3.9a1.8 1.8 0 0 0-3.2 0z\"/><path d=\"M12 16.5h.01\"/></svg>", psOpen: "<svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M9 18h6\"/><path d=\"M10 21h4\"/><path d=\"M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z\"/></svg>", rlOpen: "<svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"5\" y=\"8\" width=\"14\" height=\"11\" rx=\"3\"/><path d=\"M12 4v4M9 13h.01M15 13h.01M9.5 16.5h5\"/></svg>" };
  var ORDER = ["aaOpen", "nlOpen", "atOpen", "cfOpen", "psOpen", "rlOpen"];
  var EMO = /^[\s←-⯿☀-➿️‍＋+]|^\uD83C[\uDC00-\uDFFF]|^\uD83D[\uDC00-\uDFFF]|^\uD83E[\uDC00-\uDFFF]/;
  function clean(b) {
    var ic = ICON[b.id]; if (!ic) return;
    var first = b.firstChild;
    if (first && first.nodeType === 1 && first.classList.contains("ap-ic")) return;   // already done
    if (first && first.nodeType === 3) { var t = first.nodeValue, n = 0; while (n < 8 && EMO.test(t)) { t = t.replace(EMO, ""); n++; } first.nodeValue = t.replace(/^\s+/, ""); }
    var i = document.createElement("span"); i.className = "ap-ic"; i.innerHTML = ic; b.insertBefore(i, b.firstChild);
  }
  var act, inner, sp;
  function build() {
    var top = document.querySelector(".ap-top"), tin = document.querySelector(".ap-top-in"); if (!top || !tin) return false;
    if (!act) {
      act = document.createElement("div"); act.className = "ap-act";
      inner = document.createElement("div"); inner.className = "ap-act-in"; act.appendChild(inner);
      sp = document.createElement("span"); sp.className = "ap-act-sp"; inner.appendChild(sp);
      tin.insertAdjacentElement("afterend", act);
    }
    ORDER.forEach(function (id) { var b = document.getElementById(id); if (b && b.parentNode && b.parentNode !== inner && !(b.parentNode.classList && b.parentNode.classList.contains("smn-p"))) inner.insertBefore(b, sp); });
    // keep the fixed order even when buttons arrive late
    var prev = null; ORDER.forEach(function (id) { var b = document.getElementById(id); if (!b || b.parentNode !== inner) return; if (prev ? prev.nextSibling !== b : inner.firstChild !== b) inner.insertBefore(b, prev ? prev.nextSibling : inner.firstChild); prev = b; });
    var ah = document.getElementById("ahPill"); if (ah && ah.parentNode !== inner && !(ah.closest && ah.closest(".ap-sync"))) inner.appendChild(ah); /* owner 26 Dec 2026: API pill lives in the top row (EASY MENU block) */
    ORDER.forEach(function (id) { var b = document.getElementById(id); b && clean(b); });
    act.style.display = inner.querySelector("button") ? "" : "none";
    return true;
  }
  var busy = false;
  function run() { if (busy) return; busy = true; try { build(); } catch (e) {} busy = false; }
  (function wait(i) { if (!build() && i < 80) return setTimeout(function () { wait(i + 1); }, 250);
    var mo = new MutationObserver(function () { setTimeout(run, 0); });
    var sync = document.querySelector(".ap-sync"); sync && mo.observe(sync, { childList: true, subtree: true });
    inner && mo.observe(inner, { childList: true, subtree: true, characterData: true });
  })(0);
} catch (e) {} })();

/* ===== Tab toolbars (owner 13 Nov 2026: "enhance and align category wise", one compact row per tab):
   every tab = Search | filters / actions | count · export, same 36 px height, same buttons.
   Orders / Inventory / Competitor Pricing (bulk-price.js puts its bar in the same row) / Buy Box lost / OMS inventory.
   CSS + moving existing buttons only (ids and clicks unchanged). 0 Firebase reads. ===== */
(function () { try {
  if (window.__aikmTabBars) return; window.__aikmTabBars = true;
  var SEARCH = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%238B909B' stroke-width='2' stroke-linecap='round'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='m20 20-3.5-3.5'/%3E%3C/svg%3E\")";
  var css = document.createElement("style");
  css.textContent =
    ".ap-main .ap-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 16px;min-height:60px;box-sizing:border-box;background:#fff;border-bottom:1px solid var(--line-2)}" +
    ".ap-main .ap-tools .ap-search{order:0;flex:0 1 300px;min-width:200px;height:36px;margin:0;box-sizing:border-box;display:flex;align-items:center;padding:0 12px 0 36px;" +
      "background:var(--cream) " + SEARCH + " no-repeat 12px center;border:1px solid var(--line);border-radius:9px;transition:border-color .15s,box-shadow .15s,background-color .15s}" +
    ".ap-main .ap-tools .ap-search i{display:none}.ap-main .ap-tools .ap-search input{all:unset;flex:1;min-width:0;height:100%;font-size:12.5px;color:var(--ink)}" +
    ".ap-main .ap-tools .ap-search input::placeholder{color:var(--muted)}" +
    ".ap-main .ap-tools .ap-search:focus-within{border-color:var(--gold);background-color:#fff;box-shadow:0 0 0 3px rgba(201,162,75,.15)}" +
    ".ap-main .ap-tools .ap-count{order:5;margin-left:auto;font-size:12px;color:var(--muted);white-space:nowrap;padding-left:6px}" +
    ".ap-main .ap-tools .ap-fixall,.ap-main .ap-tools .tbl-push,.ap-main .ap-tools .ap-tbtn{all:unset;box-sizing:border-box;order:1;cursor:pointer;height:36px;padding:0 13px;border-radius:9px;display:inline-flex;align-items:center;gap:6px;" +
      "font:600 12.5px 'Inter',sans-serif;color:var(--navy);background:#fff;border:1px solid var(--line);white-space:nowrap;transition:background .15s,color .15s,border-color .15s}" +
    ".ap-main .ap-tools .ap-fixall{background:var(--gold-soft);border-color:#E6D3A3;color:#6B5216}" +
    ".ap-main .ap-tools .ap-fixall:hover,.ap-main .ap-tools .tbl-push:hover,.ap-main .ap-tools .ap-tbtn:hover{background:var(--navy);color:#fff;border-color:var(--navy)}" +
    ".ap-main .ap-tools .ap-fixall i{display:none}" +
    ".ap-main .ap-tools .tbl-push.on,.ap-main .ap-tools .tbl-push[aria-pressed=true]{background:var(--navy);color:#fff;border-color:var(--navy)}" +
    ".ap-tsep{order:1;width:1px;height:22px;background:var(--line);margin:0 2px}" +
    ".ap-tinfo{order:4;display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;border:1px solid var(--line);color:var(--muted);font:600 11px 'Inter',sans-serif;cursor:help;flex:none}" +
    ".ap-tinfo:hover{border-color:var(--gold);color:var(--gold-2)}" +
    ".ap-tlbl{order:1;font-size:12px;font-weight:600;color:var(--ink-2);white-space:nowrap}" +
    ".ap-main .ap-tools.ap-gone{display:none!important}";
  document.head.appendChild(css);

  function info(txt) { var i = document.createElement("span"); i.className = "ap-tinfo"; i.textContent = "i"; i.title = txt; return i; }
  function sep() { var s = document.createElement("span"); s.className = "ap-tsep"; return s; }

  /* Buy Box lost: the long "Sorted by…" sentence becomes an (i) next to the count */
  function bbl() {
    var body = document.getElementById("bblBody"); if (!body) return;
    var t = body.querySelector(".ap-tools"); if (!t || t.dataset.tb) return; t.dataset.tb = "1";
    var hint = t.querySelector(":scope > span.t-muted");
    if (hint) { var txt = hint.textContent.trim(); hint.remove(); t.appendChild(info(txt)); }
  }
  /* OMS inventory: auto-map buttons move into the search row; the explanation becomes an (i) */
  function omi() {
    var body = document.getElementById("omiBody"); if (!body) return;
    var tools = body.querySelectorAll(".ap-tools"); if (tools.length < 2) return;
    var am = null, srch = null;
    tools.forEach(function (t) { if (t.querySelector(".ap-search")) srch = srch || t; else if (t.querySelector('[data-of="am"],#omiVendBtn')) am = am || t; });
    if (!am || !srch || am === srch) return;
    if (!srch.querySelector(".ap-tlbl")) {
      var hintEl = am.querySelector(":scope > span"), hint = hintEl ? hintEl.textContent.trim() : "";
      srch.appendChild(sep());
      var l = document.createElement("span"); l.className = "ap-tlbl"; l.textContent = "OMS auto-map"; srch.appendChild(l);
      var hint2 = srch.querySelector(":scope > span.t-muted"); if (hint2) { hint = hint2.textContent.trim(); hint2.remove(); }
      var i = info(hintEl ? hintEl.textContent.trim() : "OMS auto-map"); i.style.order = 1; srch.appendChild(i);
    }
    am.querySelectorAll("button").forEach(function (b) { srch.appendChild(b); });
    am.classList.add("ap-gone");
  }
  /* Bulk-price bar now sits inside the Competitor Pricing search row: add a divider before Copy / Excel */
  function pricing() {
    var c = document.getElementById("spapiPricingTable_cards"); if (!c) return;
    var t = c.querySelector(".ap-tools"); if (!t) return;
    var hint = t.querySelector(":scope > span.t-muted"); if (hint && !t.querySelector(".ap-tinfo")) { var txt = hint.textContent.trim(); hint.remove(); t.appendChild(info(txt)); }
  }
  function all() { try { bbl(); } catch (e) {} try { omi(); } catch (e) {} try { pricing(); } catch (e) {} }
  var main = document.querySelector(".ap-main") || document.body, q = false;
  new MutationObserver(function () { if (q) return; q = true; setTimeout(function () { q = false; all(); }, 30); }).observe(main, { childList: true, subtree: true });
  all();
} catch (e) {} })();

/* ===== Top search (owner 13 Nov 2026: "search option on top instead of mid"): ONE search box in the header menu row.
   It types into the open tab's own search (Orders / Inventory / Competitor Pricing / Buy Box lost / OMS inventory /
   Duplicate ASINs), so every tab keeps its own filtering. The search boxes inside the tabs are hidden. 0 Firebase reads. ===== */
(function () { try {
  if (window.__aikmTopSearch) return; window.__aikmTopSearch = true;
  var ICON = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23C9A24B' stroke-width='2' stroke-linecap='round'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='m20 20-3.5-3.5'/%3E%3C/svg%3E\")";
  var css = document.createElement("style");
  css.textContent =
    ".ap-main .ap-tools .ap-search,.ap-main .dpa-bar .ap-search{display:none!important}" +
    ".ap-act-in>.ap-act-sp{display:none}.ap-act-in>#ahPill{order:3}#spapiPricingTable_cards .bp-sep{display:none}" +
    ".ap-tsearch{order:2;flex:1 1 360px;max-width:560px;min-width:220px;height:34px;box-sizing:border-box;display:flex;align-items:center;gap:8px;margin:0 2px 0 auto;padding:0 10px 0 36px;" +
      "background:rgba(255,255,255,.08) " + ICON + " no-repeat 12px center;border:1px solid rgba(255,255,255,.16);border-radius:9px;transition:background-color .15s,border-color .15s}" +
    ".ap-tsearch:focus-within{background-color:rgba(255,255,255,.14);border-color:rgba(201,162,75,.7);box-shadow:0 0 0 3px rgba(201,162,75,.15)}" +
    ".ap-tsearch input{all:unset;flex:1;min-width:0;height:100%;font:500 12.5px 'Inter',sans-serif;color:#fff}.ap-tsearch input::placeholder{color:rgba(255,255,255,.55)}" +
    ".ap-tsearch button{all:unset;cursor:pointer;color:rgba(255,255,255,.6);font-size:15px;line-height:1;padding:2px 4px}.ap-tsearch button:hover{color:#fff}.ap-tsearch button[hidden]{display:none}" +
    ".ap-tsearch kbd{font:600 10px 'Inter',sans-serif;color:rgba(255,255,255,.5);border:1px solid rgba(255,255,255,.2);border-radius:5px;padding:1px 5px}" +
    "@media(max-width:760px){.ap-tsearch{flex:1 0 220px;max-width:none}.ap-tsearch kbd{display:none}}";
  document.head.appendChild(css);

  function target() {   // the search input of what is open now
    var ins = [].slice.call(document.querySelectorAll(".ap-main .ap-tools .ap-search input, .ap-main .dpa-bar .ap-search input"));
    return ins.filter(function (i) { var card = i.closest(".ap-card") || i.closest("[id$='_cards']") || i.parentNode.parentNode; return card && card.offsetParent !== null && card.getBoundingClientRect().height > 0; })[0] || null;
  }
  var box, inp, clr, last = null, typing = 0;
  function build() {
    var row = document.querySelector(".ap-act-in"); if (!row) return false;
    if (box) return true;
    box = document.createElement("label"); box.className = "ap-tsearch";
    box.innerHTML = '<input type="text" id="apTopQ" autocomplete="off" placeholder="Search…"><button type="button" title="Clear" hidden>✕</button>';
    var sp = row.querySelector(".ap-act-sp"); row.insertBefore(box, sp || null);
    inp = box.querySelector("input"); clr = box.querySelector("button");
    inp.addEventListener("input", function () { typing = Date.now(); push(inp.value); clr.hidden = !inp.value; });
    inp.addEventListener("keydown", function (e) { if (e.key === "Escape") { inp.value = ""; push(""); clr.hidden = true; } });
    clr.onclick = function () { inp.value = ""; push(""); clr.hidden = true; inp.focus(); };
    document.addEventListener("keydown", function (e) { if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || "")) { e.preventDefault(); inp.focus(); } });
    return true;
  }
  var pend = null;   // text typed while the table is still loading -> sent once its search box appears (owner 8 Dec 2026)
  function push(v) {
    var t = target(); if (!t) { pend = v; return; }
    pend = null;
    t.value = v;
    t.dispatchEvent(new Event("input", { bubbles: true }));
    t.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, key: "a" }));
    t.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function sync() {   // when the tab / view changes: show that tab's search text + placeholder
    if (!build()) return;
    var t = target();
    box.style.visibility = "";   // never hide the search box (owner 8 Dec 2026 "search option removed")
    if (!t) { last = null; return; }
    if (pend !== null) { var pv = pend; push(pv); last = t; return; }
    var ph = t.getAttribute("placeholder") || "Search…"; if (inp.placeholder !== ph) inp.placeholder = ph;
    if (t !== last && Date.now() - typing > 800) { inp.value = t.value || ""; clr.hidden = !inp.value; }
    last = t;
  }
  var q = false;
  (function wait(i) {
    if (!build()) { if (i < 120) setTimeout(function () { wait(i + 1); }, 250); return; }
    try { var uq = new URLSearchParams(location.search).get("q"); if (uq) { inp.value = uq; clr.hidden = false; typing = Date.now(); push(uq); } } catch (e) {}   // ?q=ASIN opens the tab already searched (owner 9 Dec 2026, dashboard "Open in tool")
    new MutationObserver(function () { if (q) return; q = true; setTimeout(function () { q = false; sync(); }, 60); })
      .observe(document.querySelector(".ap-main") || document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style"] });
    sync();
  })(0);
} catch (e) {} })();


/* ===== DO NOT REMOVE — loads "New listing" (create a NEW product on Amazon, console/new-listing.js, owner 13 Nov 2026). Keep this block when replacing amazon-name-search.js. ===== */
(function () { try { if (document.getElementById("aikmNewListingJs")) return;
  if (/[?&]app=meesho/.test(location.search)) return;
  function add(ref) { if (document.getElementById("aikmNewListingJs")) return; var s = document.createElement("script"); s.id = "aikmNewListingJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/new-listing.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/new-listing.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/new-listing.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();


/* ===== DO NOT REMOVE — loads the "Fix costs" alert (wrong / missing product costs, console/cost-alerts.js, owner 13 Nov 2026). Keep this block when replacing amazon-name-search.js. ===== */
(function () { try { if (document.getElementById("aikmCostAlertsJs")) return;
  if (/[?&]app=meesho/.test(location.search)) return;
  function add(ref) { if (document.getElementById("aikmCostAlertsJs")) return; var s = document.createElement("script"); s.id = "aikmCostAlertsJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/cost-alerts.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/cost-alerts.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/cost-alerts.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== Map window: LOTS pack / Pcs boxes update while typing (owner 13 Nov 2026: "unable to edit LOTS pack") =====
   They only applied on Enter / leaving the box, so the cost line did not change while typing and the box felt stuck.
   Now: typing applies after a short pause, the box keeps focus and the cursor, and the boxes are wider. 0 Firebase reads. */
(function () { try {
  if (window.__aikmMmLive) return; window.__aikmMmLive = true;
  var st = document.createElement("style");
  st.textContent = ".mm-lp input{width:64px!important;height:30px!important;font-size:13px!important}.mm-qty input{min-width:48px}";
  document.head.appendChild(st);
  var t = null;
  document.addEventListener("input", function (ev) {
    var inp = ev.target && ev.target.closest && ev.target.closest("#spapiMatchSel input[data-lpi], #spapiMatchSel input[data-i]");
    if (!inp) return;
    clearTimeout(t);
    t = setTimeout(function () {
      if (!inp.isConnected || String(inp.value).trim() === "") return;
      /* LOTS pack 0/1 would undo the split and remove this box while you are still typing (e.g. "1" on the way to "100") —
         such values are applied only when you leave the box / press Enter, like before. */
      if (inp.dataset.lpi != null && !(parseInt(inp.value, 10) >= 2)) return;
      if (document.activeElement !== inp) return;   // already applied by Enter / leaving the box
      var sel = inp.dataset.lpi != null ? 'input[data-lpi="' + inp.dataset.lpi + '"]' : 'input[data-i="' + inp.dataset.i + '"]';
      inp.dispatchEvent(new Event("change", { bubbles: true }));   // the page's own handler applies it and redraws
      var box = document.getElementById("spapiMatchSel"), n = box && box.querySelector(sel);
      if (n) { n.focus(); try { var L = String(n.value).length; n.type === "number" ? (n.type = "text", n.setSelectionRange(L, L), n.type = "number") : n.setSelectionRange(L, L); } catch (e) {} }
    }, 900);
  }, true);
} catch (e) {} })();

/* ===== Open mapping from Self-Ship (owner 14 Nov 2026) - keep this block =====
   The console's Self-Ship screen runs this page inside a hidden frame (window.AIKM_EMBED) and calls
   window.aikmOpenMap(asin, acct): we switch to that account and open the normal SP-API mapping window
   (openSpapiMatchModal). When it closes we tell the console (parent.aikmMapEvt) whether a mapping was saved
   and its cost per unit, so Self-Ship profit updates at once. Also works as /pages/amazon?map=<ASIN>&acct=<label>. */
(function () {
  function tell(ev) { try { if (window.parent && window.parent !== window && typeof window.parent.aikmMapEvt === "function") window.parent.aikmMapEvt(ev); } catch (e) {} }
  function ready(acct) {
    try {
      if (typeof openSpapiMatchModal !== "function") return false;
      if (acct && spapiCurrentAccount !== acct) return false;
      if (!spapiSessionCache[spapiCurrentAccount]) return false;
      if (!lotsVendor || !lotsVendor.prepped) return false;
      return true;
    } catch (e) { return false; }
  }
  function recOf(asin) { try { return JSON.stringify(STORE.asinLotsMap[asin] || null); } catch (e) { return "null"; } }
  function costOf(asin) {
    try {
      // owner 21 Nov 2026 (10-20 s stuck after Save): forget only this ASIN, not every match on the page
      Array.from(matchMemo.keys()).forEach(function (k) { if (k.indexOf(asin + "||") === 0) matchMemo.delete(k); });
      var nm = typeof spMatchName === "function" ? spMatchName(asin) : "";
      var m = resolveSpapiLotsMatch(nm || asin, asin), p = m && m.code ? lotsPriceByCode[m.code] : null, sl = p ? bestSlabFor(p.slabs) : null;
      return { cost: sl ? sl.price : null, name: m ? m.name : "" };
    } catch (e) { return { cost: null, name: "" }; }
  }
  var seq = 0, lastObs = null;
  function openFor(asin, acct) {
    if (!asin) return;
    asin = String(asin).toUpperCase();
    try { if (acct && !SPAPI_ACCOUNTS.some(function (a) { return a.label === acct; })) acct = ""; } catch (e) {}
    var my = ++seq, tries = 0, switched = false;
    (function tick() {
      if (my !== seq) return;
      tries++;
      try {
        if (acct && !switched && typeof setSpapiAccount === "function" && spapiCurrentAccount !== acct) {
          switched = true; setSpapiAccount(acct);
          try { document.querySelectorAll("[data-acct]").forEach(function (b) { var on = b.dataset.acct === acct; b.classList.toggle("on", on); b.classList.toggle("active", on); }); } catch (e) {}
        }
        if (ready(acct)) {
          var before = recOf(asin);
          if (lastObs) { lastObs.disconnect(); lastObs = null; }
          openSpapiMatchModal(asin);
          var mm = document.getElementById("spapiMatchModal");
          tell({ type: "open", asin: asin, acct: acct });
          if (mm) {
            var obs = new MutationObserver(function () {
              if (mm.style.display !== "none") return;
              obs.disconnect();
              setTimeout(function () {
                var after = recOf(asin), saved = after !== before && after !== "null", c = saved ? costOf(asin) : { cost: null, name: "" };
                tell({ type: "close", asin: asin, acct: acct || spapiCurrentAccount, saved: saved, cost: c.cost, name: c.name, wasSaved: before !== "null" });
              }, 30);
            });
            obs.observe(mm, { attributes: true, attributeFilter: ["style"] }); lastObs = obs;
          }
          return;
        }
      } catch (e) {}
      if (tries < 160) setTimeout(tick, 500);
      else tell({ type: "error", msg: "Amazon data did not load in time. Close and press Map again." });
    })();
  }
  window.aikmOpenMap = openFor;
  /* Owner 14 Nov 2026: "it is showing mapped but it's reflecting not mapped". When an ASIN has NO saved mapping the
     window pre-fills a SUGGESTED product - it looks mapped but nothing is saved until "Save mapping" is pressed, and the
     robots / Self-Ship / profit only use saved mappings. Show that clearly in the window. */
  (function wrap(n) {
    if (typeof openSpapiMatchModal !== "function") return void (n < 60 && setTimeout(function () { wrap(n + 1); }, 1000));
    if (openSpapiMatchModal.__aikmNote) return;
    var orig = openSpapiMatchModal;
    var f = function (asin) {
      var r = orig.apply(this, arguments);
      try {
        var head = document.querySelector("#spapiMatchModal .admin-modal-head"), old = document.getElementById("mmSavedNote");
        old && old.remove();
        var saved = !!(STORE.asinLotsMap && STORE.asinLotsMap[asin]), sug = !saved && typeof spMatchSel !== "undefined" && spMatchSel && spMatchSel.length;
        if (head) head.insertAdjacentHTML("beforeend", saved
          ? '<div id="mmSavedNote" style="margin-top:8px;display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:#1E7A4B;background:#E6F3EC;border-radius:8px;padding:5px 10px">\u2713 Saved mapping</div>'
          : '<div id="mmSavedNote" style="margin-top:8px;display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:#A86A12;background:#FBF1DF;border:1px solid #EBDDBA;border-radius:8px;padding:5px 10px">\u26a0 ' +
            (sug ? "Suggested match only \u2014 NOT saved yet. Check it and press Save mapping." : "Not mapped yet \u2014 pick the product and press Save mapping.") + "</div>");
      } catch (e) {}
      return r;
    };
    f.__aikmNote = true;
    try { openSpapiMatchModal = f; } catch (e) {} window.openSpapiMatchModal = f;
  })(0);
  try {
    var p = new URLSearchParams(location.search), a = p.get("map");
    if (a) {
      var acct = p.get("acct") || "";
      try { history.replaceState(null, "", location.pathname + (acct ? "#" + acct : location.hash)); } catch (e) {}
      openFor(a, acct);
    }
  } catch (e) {}
})();

/* ===== NOT SELLING FIX (owner 15 Nov 2026): "when any ASIN is detected not selling and gets relisted, it must be removed
   from the Not selling tab immediately". An ASIN the robot relisted in the last 24 h (pricing record relist.status
   relisted / relisted_old_not_deleted / new_listing) is left out of the Not selling count + list. Still no offer after 24 h -> it comes back. ===== */
(function () {
  var HOLD = 24 * 3600e3;
  function relistedNow(p) { var r = p && p.relist; return !!(r && r.at && /^(relisted|new_listing)/.test(r.status || "") && Date.now() - r.at < HOLD); }
  function withoutRelisted(fn) {
    return function () {
      if (typeof spapiPricingRaw === "undefined" || !spapiPricingRaw) return fn.apply(this, arguments);
      var all = spapiPricingRaw; spapiPricingRaw = all.filter(function (p) { return !relistedNow(p); });
      try { return fn.apply(this, arguments); } finally { spapiPricingRaw = all; }
    };
  }
  function setup(n) {
    if (typeof computeSpapiKpis !== "function" || typeof renderPricingCards !== "function") { if ((n || 0) < 120) setTimeout(function () { setup((n || 0) + 1); }, 500); return; }
    if (window.__aikmNsFix) return; window.__aikmNsFix = 1;
    var k = computeSpapiKpis;
    var kpi = function () { var full = k.apply(this, arguments), ns = withoutRelisted(k).apply(this, arguments); full.notSelling = ns.notSelling; return full; };
    try { computeSpapiKpis = kpi; } catch (e) {} window.computeSpapiKpis = kpi;
    var rp = renderPricingCards, rpNs = withoutRelisted(rp);
    var rpc = function () { return (typeof spapiKpiFilter !== "undefined" && spapiKpiFilter === "notSelling" ? rpNs : rp).apply(this, arguments); };
    try { renderPricingCards = rpc; } catch (e) {} window.renderPricingCards = rpc;
    try { typeof spRender === "function" && spRender(); } catch (e) {}
  }
  setup(0);
})();

/* ===== DO NOT REMOVE — loads the Central Inventory TAB (console/inventory-tool.js, owner 17 Nov 2026; a tab on this page since
   20 Nov 2026 - "I don't want a different tool for this"). /pages/amazon?app=inventory opens the page on that tab.
   Keep this block when replacing amazon-name-search.js. ===== */
(function () { try { if (document.getElementById("aikmInventoryJs")) return;
  function add(ref) { if (document.getElementById("aikmInventoryJs")) return; var s = document.createElement("script"); s.id = "aikmInventoryJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/inventory-tool.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/inventory-tool.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/inventory-tool.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads auto "Show more" on scroll (console/auto-more.js, owner 20 Nov 2026: lists load while scrolling
   instead of "Show 100 more" buttons, everywhere in the tool). Keep this block when replacing this file. ===== */
(function () { try { if (document.getElementById("aikmAutoMoreJs")) return;
  function add(ref) { if (document.getElementById("aikmAutoMoreJs")) return; var s = document.createElement("script"); s.id = "aikmAutoMoreJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/auto-more.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/auto-more.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/auto-more.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads the "In loss" listings view (console/loss-listings.js, owner 23 Nov 2026: "check for loss and make
   visible"). Keep this block when replacing amazon-name-search.js. ===== */
(function () { try { if (document.getElementById("aikmLossListJs")) return;
  function add(ref) { if (document.getElementById("aikmLossListJs")) return; var s = document.createElement("script"); s.id = "aikmLossListJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/loss-listings.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/loss-listings.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/loss-listings.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads the "No orders" view (console/no-orders.js, owner 26 Nov 2026: "ASINs with no orders in 15 days,
   all accounts"). Keep this block when replacing amazon-name-search.js. ===== */
(function () { try { if (document.getElementById("aikmNoOrdersJs")) return;
  function add(ref) { if (document.getElementById("aikmNoOrdersJs")) return; var s = document.createElement("script"); s.id = "aikmNoOrdersJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/no-orders.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/no-orders.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/no-orders.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads "Loss → price up" (console/loss-raise.js, owner 18 Dec 2026) ===== */
(function () { try { if (document.getElementById("aikmLossRaiseJs")) return;
  function add(ref) { if (document.getElementById("aikmLossRaiseJs")) return; var s = document.createElement("script"); s.id = "aikmLossRaiseJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/loss-raise.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/loss-raise.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/loss-raise.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== Competitor Pricing "Buy Box" column: split "You're not selling" (owner 28 Nov 2026: column filter showed 225, the
   "Not selling" KPI 27). The KPI counts only IN-STOCK ASINs with no active offer; the column also listed out-of-stock listings
   (Amazon hides an offer with 0 stock). Now: "Not selling · in stock" (= the KPI) and "Out of stock". 0 Firebase. ===== */
(function () { try {
  var OLD = "You're not selling", NS = "Not selling · in stock", OOS = "Out of stock", BLK = "Amazon blocked · no seller";
  function wrap() {
    if (typeof window.cmApply !== "function" || window.cmApply.__bbSplit) return !!(window.cmApply && window.cmApply.__bbSplit);
    var orig = window.cmApply;
    var f = function (t, rows, cols, skipKey) {
      if (t === "pricing" && Array.isArray(rows)) {
        var inS = {}; try { (spapiInventoryRaw || []).forEach(function (e) { if (e.asin && (e.quantity || 0) > 0) inS[e.asin] = 1; }); } catch (e) {}
        rows.forEach(function (r) { if (!r || !r.v) return; if ((r.raw || {}).buyBoxStatus === "no_buyable") { r.v.bb = inS[(r.raw || {}).asin] ? NS : OOS; return; }   /* owner 26 Dec 2026: 0 offers = OUR offer hidden, not "Amazon blocked" - the relist robot now relists these */ if (r.v.bb === OLD) r.v.bb = inS[(r.raw || {}).asin] ? NS : OOS; });
        try { var fs = CM.state.pricing && CM.state.pricing.filters && CM.state.pricing.filters.bb; if (fs && fs.has(OLD)) { fs.delete(OLD); fs.add(NS); fs.add(OOS); } } catch (e) {}
      }
      return orig.apply(this, arguments);
    };
    f.__bbSplit = true; window.cmApply = f; return true;
  }
  var n = 0, iv = setInterval(function () { if (wrap() || ++n > 120) clearInterval(iv); }, 500); wrap();
  /* owner 7 Dec 2026: products Amazon shows NO seller for (robot status 'no_buyable' - blocked / gated / merged by Amazon) are not
     counted in the "Not selling" KPI any more (a relist can't fix them); the tile's tooltip says how many there are. */
  function blockedSet() { var s = {}; try { (spapiPricingRaw || []).forEach(function (e) { if (e && e.buyBoxStatus === "no_buyable") s[e.asin] = 1; }); } catch (e) {} return s; }
  var kw = setInterval(function () {
    if (typeof window.computeSpapiKpis !== "function" || window.computeSpapiKpis.__blk) return;
    var oc = window.computeSpapiKpis, g = function () { var k = oc.apply(this, arguments);
      try { var b = blockedSet(), inS = {}, mine = 0; (spapiInventoryRaw || []).forEach(function (e) { if (e.asin && (e.quantity || 0) > 0) inS[e.asin] = 1; });
        /* owner 26 Dec 2026 ("not blocked by Amazon, relisting will work"): no longer taken out of Not selling */ window.__aikmBlocked = null; } catch (e) {}
      return k; }; g.__blk = 1; window.computeSpapiKpis = g; try { renderSpapiKpis(); } catch (e) {} clearInterval(kw);
  }, 700);
  setInterval(function () { var t = document.querySelector('#spapiKpiBar .ap-kt[data-filter="notSelling"]'); if (!t || window.__aikmBlocked == null) return;
    var tip = "In stock, no active offer from you - the relist robot handles these. " + window.__aikmBlocked + " more in stock are blocked by Amazon (no seller at all on the product page) - see Competitor Pricing, Buy Box filter \"" + BLK + "\".";
    if (t.title !== tip) t.title = tip; }, 3000);
} catch (e) {} })();

/* ===== Max order quantity on EXISTING listings (owner 1 Dec 2026, "min and max order quantity"): Inventory tab, Price cell gets
   "Max / order [ ] Set". Amazon supports only a MAXIMUM per buyer order (no minimum - use a Pack of N listing for that).
   Queue: SP-API spapiMaxQtyUpdates/<acct>_<sku %2F> {account, sku, maxQty (0 = remove), status 'pending'} -> robot applyPendingMaxQty
   (next sync). Shown value = what the tool set (spapiSnapshots/<acct>_maxQty, 1 read) + pending / failed requests (1 small query).
   Firebase: ~2 reads per account per page open, 1 write per change. ===== */
(function () { try {
  var cache = {}, busy = {};
  var acct = function () { return typeof spapiCurrentAccount !== "undefined" ? spapiCurrentAccount : ""; };
  var sdb = function () { return typeof fbDbSpapi !== "undefined" ? fbDbSpapi : null; };
  var esc = function (x) { return typeof escapeHtml === "function" ? escapeHtml(x) : String(x == null ? "" : x); };
  var toast = function (m, b) { typeof spToast === "function" ? spToast(m, b) : alert(m); };
  var sid = function (sku) { return acct() + "_" + String(sku).replace(/\//g, "%2F"); };
  function load(a) {
    if (cache[a] || busy[a] || !sdb()) return; busy[a] = 1;
    Promise.all([sdb().collection("spapiSnapshots").doc(a + "_maxQty").get().catch(function () { return null; }),
      sdb().collection("spapiMaxQtyUpdates").where("account", "==", a).where("status", "in", ["pending", "failed"]).get().catch(function () { return null; })])
      .then(function (r) { var c = { m: (r[0] && r[0].exists && r[0].data().m) || {}, q: {} };
        r[1] && r[1].forEach(function (d) { var x = d.data(); if (x.sku) c.q[x.sku] = x; });
        cache[a] = c; busy[a] = 0; paint(true); }).catch(function () { busy[a] = 0; });
  }
  function cell(sku) {
    var c = cache[acct()] || { m: {}, q: {} }, cur = c.m[sku] || 0, q = c.q[sku];
    var st = q && q.status === "pending" ? '<span style="color:#A86A12">Queued: ' + (q.maxQty > 0 ? "max " + q.maxQty : "no limit") + " · next sync</span>"
      : q && q.status === "failed" ? '<span style="color:#B42318" title="' + esc(q.error || "") + '">Max qty failed: ' + esc(String(q.error || "").slice(0, 60)) + "</span>"
      : cur ? '<span style="color:#1E7A4B">Max ' + cur + " per order</span>" : "";
    return '<div class="edit-row mq-row"><span class="lbl" title="Most units ONE buyer can order. Empty or 0 = no limit.">MAX</span><input type="number" min="0" step="1" class="tbl-input num" data-mq-in="' + esc(sku) + '" value="' + (cur || "") + '" placeholder="no limit" style="width:76px"><button class="tbl-push" data-mq-push="' + esc(sku) + '">Set</button></div>' +
      (st ? '<div class="t-sub mq-st">' + st + "</div>" : "");
  }
  function paint(force) {
    var box = document.getElementById("spapiInventoryTable_cards"); if (!box) return;
    var a = acct(); if (!cache[a]) load(a);
    box.querySelectorAll("tr[data-sku]").forEach(function (tr) {
      var pi = tr.querySelector('[data-act="priceInput"]'), td = pi && pi.closest("td"); if (!td) return; var old = td.querySelector(".mq-wrap");
      if (old && !force) return; var sku = tr.getAttribute("data-sku");
      if (old) old.remove(); td.insertAdjacentHTML("beforeend", '<div class="mq-wrap">' + cell(sku) + "</div>");
    });
  }
  async function push(sku) {
    var inp = document.querySelector('[data-mq-in="' + (window.CSS && CSS.escape ? CSS.escape(sku) : sku) + '"]'), n = Math.max(0, Math.min(999, parseInt(inp && inp.value) || 0));
    var c = cache[acct()] || (cache[acct()] = { m: {}, q: {} });
    if (n === (c.m[sku] || 0) && !(c.q[sku])) return toast(n ? "Already max " + n + " per order" : "No limit is set already");
    if (!sdb()) return toast("Not connected — reload the page", true);
    try {
      var d = { account: acct(), sku: sku, maxQty: n, status: "pending", requestedAt: Date.now(), error: null };
      await sdb().collection("spapiMaxQtyUpdates").doc(sid(sku)).set(d);
      c.q[sku] = d; paint(true); toast("✓ " + (n ? "Max " + n + " per order" : "Limit removal") + " queued — Amazon updates at the next sync");
    } catch (e) { toast("⚠ Not saved: " + (e.message || e), true); }
  }
  document.addEventListener("click", function (e) { var b = e.target.closest("[data-mq-push]"); if (b) { e.preventDefault(); e.stopPropagation(); push(b.getAttribute("data-mq-push")); } }, true);
  document.addEventListener("keydown", function (e) { var i = e.target.closest && e.target.closest("[data-mq-in]"); if (i && e.key === "Enter") { e.preventDefault(); e.stopPropagation(); push(i.getAttribute("data-mq-in")); } }, true);
  var obs = null, n = 0, iv = setInterval(function () {
    var box = document.getElementById("spapiInventoryTable_cards");
    if (box && !obs) { obs = new MutationObserver(function () { paint(false); }); obs.observe(box, { childList: true, subtree: true }); paint(false); clearInterval(iv); }
    if (++n > 240) clearInterval(iv);
  }, 500);
  var lastA = ""; setInterval(function () { if (acct() !== lastA) { lastA = acct(); paint(true); } }, 1500);
} catch (e) {} })();

/* ===== Manual stock on EXISTING listings (owner 5 Dec 2026, "option to update inventory, that will update on Amazon too"):
   Inventory tab, Amazon stock cell gets "[qty] Set". Queue: SP-API spapiStockUpdates/<acct>_<sku %2F> {account, sku, qty, hold, status 'pending'}
   -> robot applyPendingStockUpdates (next sync, Step 0b) sets the quantity on Amazon and HOLDS the SKU 7 days
   (spapiSnapshots/<acct>_stockHold) so the central inventory / out-of-stock robots don't change it back. "Auto" = qty -1 = hold removed.
   Firebase: ~2 reads per account per page open, 1 write per change. Keep this block. ===== */
(function () { try {
  var cache = {}, busy = {};
  var acct = function () { return typeof spapiCurrentAccount !== "undefined" ? spapiCurrentAccount : ""; };
  var sdb = function () { return typeof fbDbSpapi !== "undefined" ? fbDbSpapi : null; };
  var esc = function (x) { return typeof escapeHtml === "function" ? escapeHtml(x) : String(x == null ? "" : x); };
  var toast = function (m, b) { typeof spToast === "function" ? spToast(m, b) : alert(m); };
  var sid = function (sku) { return acct() + "_" + String(sku).replace(/\//g, "%2F"); };
  var q$ = function (sku) { return window.CSS && CSS.escape ? CSS.escape(sku) : sku; };
  function load(a) {
    if (cache[a] || busy[a] || !sdb()) return; busy[a] = 1;
    Promise.all([sdb().collection("spapiSnapshots").doc(a + "_stockHold").get().catch(function () { return null; }),
      sdb().collection("spapiStockUpdates").where("account", "==", a).where("status", "in", ["pending", "failed"]).get().catch(function () { return null; })])
      .then(function (r) { var c = { h: (r[0] && r[0].exists && r[0].data().h) || {}, q: {} };
        r[1] && r[1].forEach(function (d) { var x = d.data(); if (x.sku) c.q[x.sku] = x; });
        cache[a] = c; busy[a] = 0; paint(true); }).catch(function () { busy[a] = 0; });
  }
  function days(t) { var d = Math.ceil((t - Date.now()) / 864e5); return d <= 1 ? "1 day" : d + " days"; }
  function cell(sku) {
    var c = cache[acct()] || { h: {}, q: {} }, h = c.h[sku], q = c.q[sku], held = h && h.until > Date.now();
    var st = q && q.status === "pending" ? '<span style="color:#A86A12">' + (q.qty < 0 ? "Back to auto" : "Own stock " + q.qty + " → Central") + " · next sync</span>"
      : q && q.status === "failed" ? '<span style="color:#B42318" title="' + esc(q.error || "") + '">Failed: ' + esc(String(q.error || "").slice(0, 50)) + "</span>"
      : held ? '<span style="color:#1E7A4B" title="Robots will not change this stock until then">Manual ' + h.q + " · kept " + days(h.until) + '</span> · <a href="#" data-sq-auto="' + esc(sku) + '" style="color:#8A6D12" title="Let the stock robots manage it again">Auto</a>' : "";
    return '<div class="edit-row sq-row"><input type="number" min="0" step="1" class="tbl-input num" data-sq-in="' + esc(sku) + '" placeholder="Qty" title="Your own godown stock. Saved in Central inventory too (LOTS + own − pending orders on every account)."><button class="tbl-push" data-sq-push="' + esc(sku) + '">Set</button></div>' +
      (st ? '<div class="t-sub sq-st">' + st + "</div>" : "");
  }
  function col(box) { var ths = box.querySelectorAll("thead th"); for (var i = 0; i < ths.length; i++) if (ths[i].getAttribute("data-cm-k") === "qty") return i; return 2; }
  function paint(force) {
    var box = document.getElementById("spapiInventoryTable_cards"); if (!box) return;
    var a = acct(); if (!cache[a]) load(a); var ci = col(box);
    box.querySelectorAll("tr[data-sku]").forEach(function (tr) {
      var td = tr.children[ci]; if (!td) return; var old = td.querySelector(".sq-wrap");
      if (old && !force) return; var sku = tr.getAttribute("data-sku");
      if (/FBA/i.test(td.textContent) && !old) return;   // Amazon controls FBA stock
      if (old) old.remove(); td.insertAdjacentHTML("beforeend", '<div class="sq-wrap">' + cell(sku) + "</div>");
    });
  }
  async function send(sku, n) {
    var c = cache[acct()] || (cache[acct()] = { h: {}, q: {} });
    if (!sdb()) return toast("Not connected — reload the page", true);
    try {
      var d = { account: acct(), sku: sku, qty: n, hold: true, central: true, status: "pending", requestedAt: Date.now(), error: null };
      await sdb().collection("spapiStockUpdates").doc(sid(sku)).set(d);
      c.q[sku] = d; paint(true);
      toast(n < 0 ? "✓ Stock back to automatic — next sync" : "✓ Own stock " + n + " queued — Central inventory + Amazon update at the next sync (~15 min)");
    } catch (e) { toast("⚠ Not saved: " + (e.message || e), true); }
  }
  function push(sku) {
    var inp = document.querySelector('[data-sq-in="' + q$(sku) + '"]'), v = inp && String(inp.value).trim();
    if (v === "" || !(parseInt(v, 10) >= 0)) return toast("Type the stock quantity first (0 = out of stock)", true);
    var n = Math.min(9999, parseInt(v, 10));
    if (n > 500 && !confirm("Set " + n + " units on Amazon for " + sku + "?")) return;
    send(sku, n);
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-sq-push]"); if (b) { e.preventDefault(); e.stopPropagation(); return push(b.getAttribute("data-sq-push")); }
    var a = e.target.closest("[data-sq-auto]"); if (a) { e.preventDefault(); e.stopPropagation(); send(a.getAttribute("data-sq-auto"), -1); }
  }, true);
  document.addEventListener("keydown", function (e) { var i = e.target.closest && e.target.closest("[data-sq-in]"); if (i && e.key === "Enter") { e.preventDefault(); e.stopPropagation(); push(i.getAttribute("data-sq-in")); } }, true);
  var obs = null, n = 0, iv = setInterval(function () {
    var box = document.getElementById("spapiInventoryTable_cards");
    if (box && !obs) { obs = new MutationObserver(function () { paint(false); }); obs.observe(box, { childList: true, subtree: true }); paint(false); clearInterval(iv); }
    if (++n > 240) clearInterval(iv);
  }, 500);
  var lastA = ""; setInterval(function () { if (acct() !== lastA) { lastA = acct(); paint(true); } }, 1500);
  var st = document.createElement("style"); st.id = "aikmStockSetCss";
  st.textContent = "#spapiInventoryTable_cards .sq-wrap{margin-top:8px}#spapiInventoryTable_cards .sq-row .tbl-push{background:#fff!important;color:#0F1B33!important;border-color:#DCD6C8!important}#spapiInventoryTable_cards .sq-st{font-size:10.5px!important}";
  (document.head || document.documentElement).appendChild(st);
} catch (e) {} })();

/* ===== MIXED COMBO mapping (owner 5 Dec 2026: "Vaseline Jelly (LOTS) + Vaseline Lip Care (vendor) - how can I map"):
   one listing = LOTS item(s) + purchase-bill item(s) from other vendors. Record = normal LOTS bundle + `extra` [{vendorName, vendorFull,
   key, item, qty, unitCost, cost, gst, hsn, mrp}]. In the mapping window: with LOTS items picked, a vendor card click ADDS it to the combo;
   with a vendor item picked, adding a LOTS item keeps the vendor item. Cost = LOTS + vendor (live purchase-bill price), MRP adds up,
   GST = highest. Robots: knownCost/knownMrp add `extra`; Central inventory = LOTS (+ own stock A:<ASIN> if typed). Keep this block. ===== */
(function () { try {
  var MIX = [], MIXFOR = null;
  /* page `let` globals - read by name (no eval) */
  var G = function (n) { try { switch (n) { case "spMatchSel": return spMatchSel; case "spVendorPick": return spVendorPick; case "spVendorItem": return spVendorItem; case "spapiMatchModalAsin": return spapiMatchModalAsin; } } catch (e) {} return undefined; };
  var esc = function (x) { return typeof escapeHtml === "function" ? escapeHtml(x) : String(x == null ? "" : x); };
  var r2 = function (n) { return Math.round(n * 100) / 100; };
  function liveItem(e) { try { var pv = pbVendorOf(e.vendorFull || e.vendorName); return pv && pv.items[e.key] || null; } catch (x) { return null; } }
  function cur(e) { var it = liveItem(e), q = Math.max(1, +e.qty || 1);
    return { unit: it ? it.cost : +e.unitCost || (+e.cost || 0) / q, mrp: it && it.mrp ? it.mrp : (+e.mrp || 0) / q, gst: it ? it.gst : e.gst, hsn: (it && it.hsn) || e.hsn || "", q: q }; }
  function toExtra(vname, it, qty) { var pv = null; try { pv = pbVendorOf(vname); } catch (x) {} var q = Math.max(1, +qty || 1);
    return { vendorName: vname, vendorFull: pv ? pv.name : vname, key: it.key, item: it.name, qty: q, unitCost: it.cost, cost: r2(it.cost * q), gst: it.gst, hsn: it.hsn || "", mrp: it.mrp ? r2(it.mrp * q) : null, billNo: it.billNo || "", billDate: it.date || "" }; }
  function fresh(e) { var c = cur(e); e.unitCost = c.unit; e.cost = r2(c.unit * c.q); e.mrp = c.mrp ? r2(c.mrp * c.q) : null; e.gst = c.gst; e.hsn = c.hsn; return e; }
  function label(parts, ex) { var a = (parts || []).map(function (x) { return (x.name || x.code) + " ×" + (x.qty || 1); }).concat(ex.map(function (e) { return e.item + " ×" + e.qty; })); return "Combo: " + a.join(" + "); }

  /* owner 5 Dec 2026 "taking only 1 item - the previous one gets removed": clicking a vendor CHIP clears the LOTS items and a vendor item
     click replaces everything. Now: LOTS items picked (or kept from before the chip click) + vendor item click = ADD to the combo. */
  var KEEP = [];
  function setSt(sel) { try { spMatchSel = sel; spVendorPick = ""; spVendorItem = null; spVendorOnly = false; } catch (e) {} }
  document.addEventListener("click", function (e) {
    var chip = e.target.closest && e.target.closest("#mmvList [data-v]");
    if (chip) { var s0 = G("spMatchSel") || []; if (s0.length) KEEP = s0.map(function (x) { return Object.assign({}, x); }); return; }
    var card = e.target.closest && e.target.closest("#spapiMatchModalResults [data-vk]"); if (!card) return;
    var base = (G("spMatchSel") || []).length ? G("spMatchSel") : KEEP; if (!base.length) return;
    var vn = card.getAttribute("data-vn") || G("spVendorPick"), key = card.getAttribute("data-vk"), pv = null; try { pv = pbVendorOf(vn); } catch (x) {}
    var it = pv && pv.items[key]; if (!it) return;
    e.preventDefault(); e.stopPropagation();
    var ex = MIX.find(function (x) { return x.key === key && (x.vendorFull === pv.name || x.vendorName === vn); });
    if (ex) { ex.qty = Math.min(999, ex.qty + 1); fresh(ex); } else MIX.push(toExtra(vn, it, 1));
    setSt(base.slice()); KEEP = [];
    try { renderVendorList(); } catch (x) {} renderSpMatchSel();
    var q = document.getElementById("spapiMatchModalInput"); if (q) { q.value = ""; q.placeholder = typeof SP_ALL_PH !== "undefined" ? SP_ALL_PH : q.placeholder; q.focus(); }
    try { spapiMatchModalDoSearch(); } catch (x) {}
    typeof spToast === "function" && spToast("✓ " + it.name + " added to the combo");
  }, true);
  /* vendor item picked, then a LOTS item added -> keep the vendor item in the combo (the page would drop it) */
  document.addEventListener("click", function (e) { var card = e.target.closest && e.target.closest("#spapiMatchModalResults .spapi-match-result-item[data-code]"); if (!card) return;
    var vp = G("spVendorPick"), vi = G("spVendorItem"); if (!vp || !vi) return;
    var pv = pbVendorOf(vp), it = pv && pv.items[vi.key]; if (it && !MIX.some(function (x) { return x.key === it.key; })) MIX.push(toExtra(vp, it, vi.qty || 1));
  }, true);
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-mx]"); if (!b) return; e.preventDefault(); e.stopPropagation();
    var i = +b.getAttribute("data-mi"), x = MIX[i]; if (!x) return; var a = b.getAttribute("data-mx");
    if (a === "del") MIX.splice(i, 1); else { x.qty = Math.max(1, Math.min(999, x.qty + (a === "plus" ? 1 : -1))); fresh(x); }
    renderSpMatchSel(); }, true);
  document.addEventListener("change", function (e) { var inp = e.target.closest && e.target.closest("[data-mxq]"); if (!inp) return; e.stopPropagation();
    var x = MIX[+inp.getAttribute("data-mxq")]; if (x) { x.qty = Math.max(1, Math.min(999, parseInt(inp.value) || 1)); fresh(x); renderSpMatchSel(); } }, true);
  /* save: LOTS bundle + extra; a saved vendor-only / LOTS-only mapping clears old extra */
  function writeExtra(asin, parts) { var rec = STORE.asinLotsMap[asin]; if (!rec) return;
    var had = Array.isArray(rec.extra) && rec.extra.length, ex = MIXFOR === asin && !(typeof isVendorRec === "function" && isVendorRec(rec)) ? MIX.map(fresh) : [];
    if (!ex.length && !had && !("extra" in rec)) return;
    rec.extra = ex; if (ex.length) rec.name = label(parts || rec.parts, ex);
    var out = Object.assign({}, rec);
    delete rec.vendor; try { out.vendor = firebase.firestore.FieldValue.delete(); } catch (x) { delete out.vendor; }   // an old vendor-only mapping stays in the record after a merge save - remove it
    fsMerge("spapiAsinLotsMap", "map", { [asin]: out }); }
  var done = false;
  function install(n) {
    if (done) return;
    var need = ["matchBtnLabel", "isBundleRec", "bundleMatch", "openSpapiMatchModal", "spPickVendorItem", "renderSpMatchSel", "saveSpapiBundle", "saveSpapiVendor"];
    if (need.some(function (k) { return typeof window[k] !== "function"; })) return void (n < 90 && setTimeout(function () { install(n + 1); }, 1000));
    done = true;
  /* --- LOTS match cell: show every item of a mixed combo (owner 5 Dec 2026 "after saving it shows only one") --- */
  if (typeof window.matchBtnLabel === "function") { var oML = window.matchBtnLabel;
    window.matchBtnLabel = function (m) { if (!m || !Array.isArray(m.extra) || !m.extra.length) return oML.apply(this, arguments);
      var p = m.parts || [], n = p.length + m.extra.length;
      var li = p.map(function (x) { return '<div class="clamp2"><span class="mm-tag" style="margin-right:4px">LOTS</span>' + esc((+x.qty || 1) > 1 ? x.qty + " × " : "") + esc(x.name || x.code) + "</div>"; })
        .concat(m.extra.map(function (e) { return '<div class="clamp2"><span class="mm-tag vend" style="margin-right:4px">' + esc(e.vendorName) + "</span>" + esc(e.qty > 1 ? e.qty + " × " : "") + esc(e.item) + "</div>"; }));
      return '<span class="match-yes mm-bundle" title="' + esc(m.name || "") + '" style="display:block"><span class="mm-tag">Combo · ' + n + " items</span>" + li.join("") + "</span>"; }; }
  /* --- cost on the page: a mixed record is a bundle; vendor items are added to its cost / MRP / GST --- */
  if (typeof window.isBundleRec === "function") { var oIs = window.isBundleRec;
    window.isBundleRec = function (m) { return oIs(m) || !!(m && Array.isArray(m.extra) && m.extra.length && Array.isArray(m.parts) && m.parts.length); }; }
  if (typeof window.bundleMatch === "function") { var oBM = window.bundleMatch;
    window.bundleMatch = function (asin, m) { var r = oBM.apply(this, arguments);
      try { if (m && Array.isArray(m.extra) && m.extra.length) { var p = lotsPriceByCode["BUNDLE:" + asin];
        if (p) { var add = 0, mrp = 0, mOk = p.mrp != null, gst = p.gst, hsn = p.hsn;
          m.extra.forEach(function (e) { var c = cur(e); add += c.unit * c.q; c.mrp > 0 ? mrp += c.mrp * c.q : mOk = false; var g = parseFloat(c.gst); if (!isNaN(g) && (gst == null || g > gst)) { gst = g; hsn = c.hsn || hsn; } });
          if (p.slabs && p.slabs.length) p.slabs = [{ min: 1, max: Infinity, price: r2(p.slabs[0].price + add) }];
          p.mrp = mOk ? r2(p.mrp + mrp) : null; p.gst = gst; p.hsn = hsn; p.name = label(m.parts, m.extra); p.mixed = true; }
        r.name = label(m.parts, m.extra); r.extra = m.extra; } } catch (e) {}
      return r; }; }

  /* --- mapping window --- */
  function inWin() { return !!G("spapiMatchModalAsin"); }
  if (typeof window.openSpapiMatchModal === "function") { var oOpen = window.openSpapiMatchModal;
    window.openSpapiMatchModal = function (asin) { var rec = (window.STORE && STORE.asinLotsMap || {})[asin];
      KEEP = []; MIX = rec && !(typeof isVendorRec === "function" && isVendorRec(rec)) && Array.isArray(rec.extra) ? rec.extra.map(function (e) { return Object.assign({}, e); }) : []; MIXFOR = asin;
      var r = oOpen.apply(this, arguments); try { renderSpMatchSel(); } catch (e) {} return r; }; }
  if (typeof window.spPickVendorItem === "function") { var oPVI = window.spPickVendorItem;
    window.spPickVendorItem = function (vname, key) { var sel = G("spMatchSel") || [];
      if (sel.length && !G("spVendorPick")) { var pv = pbVendorOf(vname), it = pv && pv.items[key]; if (!it) return oPVI.apply(this, arguments);
        var ex = MIX.find(function (e) { return e.key === key && (e.vendorFull === pv.name || e.vendorName === vname); });
        if (ex) { ex.qty = Math.min(999, ex.qty + 1); fresh(ex); } else MIX.push(toExtra(vname, it, 1));
        renderSpMatchSel(); var q = document.getElementById("spapiMatchModalInput"); if (q) { q.value = ""; q.focus(); } try { spapiMatchModalDoSearch(); } catch (e) {}
        typeof spToast === "function" && spToast("✓ " + it.name + " added to the combo"); return; }
      return oPVI.apply(this, arguments); }; }
  if (typeof window.renderSpMatchSel === "function") { var oR = window.renderSpMatchSel;
    window.renderSpMatchSel = function () { var r = oR.apply(this, arguments);
      try { if (MIXFOR !== G("spapiMatchModalAsin")) { MIX = []; MIXFOR = G("spapiMatchModalAsin"); }
        var box = document.getElementById("spapiMatchSel"); if (!box || G("spVendorPick") || !MIX.length) return r;
        var sel = G("spMatchSel") || [], rows = MIX.map(function (e, i) { var c = cur(e);
          return '<div class="mm-row mm-row2 mx-row"><div class="mm-nm"><b><span class="mm-src vend">' + esc(e.vendorName) + "</span>" + esc(e.item) + '</b><div class="cd">₹' + c.unit.toFixed(2) + " per unit incl. GST" + (c.mrp ? " · MRP ₹" + c.mrp : "") + (c.gst != null ? " · GST " + c.gst + "%" : "") + " · vendor item in this combo</div></div>" +
            '<div class="mm-ctl"><div class="mm-ctl1"><span class="mm-ql">Qty</span><div class="mm-qty"><button type="button" data-mx="minus" data-mi="' + i + '">−</button><input type="number" min="1" max="999" value="' + e.qty + '" data-mxq="' + i + '"><button type="button" data-mx="plus" data-mi="' + i + '">+</button></div><button type="button" class="mm-del" data-mx="del" data-mi="' + i + '" title="Remove">×</button></div></div></div>'; }).join("");
        var sum = box.querySelector(".mm-sum"); if (sum) { sum.insertAdjacentHTML("beforebegin", rows); sum.style.display = "none"; } else box.insertAdjacentHTML("beforeend", rows);
        var lots = null; try { var v = buildBundleProduct("preview", sel); lots = v && v.slabs.length ? v.slabs[0].price : null; } catch (x) {}
        var vend = MIX.reduce(function (s, e) { var c = cur(e); return s + c.unit * c.q; }, 0);
        box.insertAdjacentHTML("beforeend", '<div class="mm-sum mx-sum"><span><b>Mixed combo</b></span><span>LOTS <b>' + (lots != null ? "₹" + r2(lots) : "—") + "</b></span><span>Vendor <b>₹" + r2(vend) + "</b></span><span>Total cost <b>" + (lots != null ? "₹" + r2(lots + vend) : "—") + "</b></span></div>" +
          (sel.length ? "" : '<div class="mm-empty" style="color:#B42318">Add at least one LOTS item, or remove the vendor items.</div>'));
      } catch (e) { console.warn("mixed combo", e); }
      return r; }; }
  if (typeof window.saveSpapiBundle === "function") { var oSB = window.saveSpapiBundle;
    window.saveSpapiBundle = function (asin, parts) { var prev = (STORE.asinLotsMap[asin] || {}).extra; var r = oSB.apply(this, arguments);
      try { var rec = STORE.asinLotsMap[asin]; if (rec && prev && !("extra" in rec)) rec.extra = prev; writeExtra(asin, parts);
        if (MIX.length) { try { matchMemo.delete ? matchMemo.delete(asin) : 0; } catch (x) {} } } catch (e) { console.warn("mixed save", e); }
      return r; }; }
  if (typeof window.saveSpapiVendor === "function") { var oSV = window.saveSpapiVendor;
    window.saveSpapiVendor = function (asin) { var had = Array.isArray((STORE.asinLotsMap[asin] || {}).extra) && STORE.asinLotsMap[asin].extra.length; var r = oSV.apply(this, arguments);
      try { if (had) { STORE.asinLotsMap[asin].extra = []; fsMerge("spapiAsinLotsMap", "map", { [asin]: STORE.asinLotsMap[asin] }); } } catch (e) {} MIX = []; return r; }; }
  }
  install(0);
  var st = document.createElement("style"); st.id = "aikmMixCss";
  st.textContent = "#spapiMatchSel .mx-row{border-left:3px solid #C9A24B}#spapiMatchSel .mx-sum{background:#FBF6E9;border:1px solid #EADFC3}";
  (document.head || document.documentElement).appendChild(st);
} catch (e) { console.warn("mixed combo block", e); } })();

/* ===== Buy Box % KPI + responsive desktop layout (owner 5 Dec 2026, "KPI card for Buy Box %, show increase / decrease, make the screen
   fit every desktop screen size"). Tile = first card of the Buy Box group: Held ÷ (Held + Not held) from the page's own tiles (live),
   change vs yesterday = robot's daily `pct` (same rule) in main aikm_admin/bbDaily.<acct>.<day> (fallback: held ÷ (held + lost) of both days).
   Firebase: 1 read per page open (cached 10 min). Layout: header menu stays on ONE row (compact / icon-only on smaller screens),
   KPI groups 4 : 6, tables scroll inside their card. Keep this block (before the ULTRA skin). ===== */
(function () { try {
  var BB = null, BBAT = 0, busy = false;
  var acct = function () { return typeof spapiCurrentAccount !== "undefined" ? spapiCurrentAccount : ""; };
  var ist = function (t) { return new Date(t + 5.5 * 3600e3).toISOString().slice(0, 10); };
  function load() { if (busy || (BB && Date.now() - BBAT < 6e5) || typeof fbDb === "undefined") return; busy = true;
    fbDb.collection("aikm_admin").doc("bbDaily").get().then(function (d) { BB = (d.exists && d.data()) || {}; BBAT = Date.now(); busy = false; paint(); }).catch(function () { busy = false; }); }
  function ratio(x) { var h = +x.held || 0, l = +x.lost || 0; return h + l ? h / (h + l) * 100 : null; }
  function paint() {
    var g = document.querySelector("#spapiKpiBar .ap-kgroup.bb .ap-ktiles"); if (!g) return;
    var k = null; try { k = computeSpapiKpis(); } catch (e) { return; }
    var tot = (k.held || 0) + (k.notHeld || 0), pct = tot ? k.held / tot * 100 : null;
    load();
    var days = BB && BB[acct()] || {}, today = ist(Date.now()), keys = Object.keys(days).filter(function (d) { return d < today; }).sort();
    var y = keys.length ? days[keys[keys.length - 1]] : null, t = days[today], delta = null, basis = "";
    if (pct != null && y && y.pct != null) { delta = pct - y.pct; basis = "vs yesterday " + y.pct.toFixed(1) + "%"; }
    else if (y && t && ratio(y) != null && ratio(t) != null) { delta = ratio(t) - ratio(y); basis = "vs yesterday (own account)"; }
    var hist = keys.slice(-6).concat(t ? [today] : []).filter(function (d) { return days[d].pct != null; }).map(function (d) { return d.slice(5) + ": " + days[d].pct.toFixed(1) + "%"; }).join(" · ");
    var dTxt = delta == null ? '<span class="bbp-d na">new</span>'
      : Math.abs(delta) < 0.05 ? '<span class="bbp-d eq">● 0.0 pts</span>'
      : '<span class="bbp-d ' + (delta > 0 ? "up" : "dn") + '">' + (delta > 0 ? "▲ " : "▼ ") + Math.abs(delta).toFixed(1) + " pts</span>";
    var html = '<div class="ap-kt-l"><span class="ap-kt-d d-gold"></span>Buy Box %' + dTxt + '</div><div class="ap-kt-n">' + (pct == null ? "—" : pct.toFixed(1) + '<small>%</small>') + "</div>";
    var tip = "Held " + (k.held || 0) + " of " + tot + " products you sell (Held ÷ (Held + Not held))" + (basis ? " · " + basis : "") + (hist ? "\nLast days: " + hist : "");
    var el = g.querySelector(".ap-kt-pct");
    if (!el) { el = document.createElement("div"); el.className = "ap-kt ap-kt-pct"; g.insertBefore(el, g.firstChild); }
    if (el.innerHTML !== html) el.innerHTML = html; if (el.title !== tip) el.title = tip;
  }
  var n = 0, iv = setInterval(function () {
    if (typeof window.renderSpapiKpis === "function" && !window.renderSpapiKpis.__bbp) {
      var o = window.renderSpapiKpis; var f = function () { var r = o.apply(this, arguments); try { paint(); } catch (e) {} return r; }; f.__bbp = 1; window.renderSpapiKpis = f;
    }
    paint(); if (++n > 40) clearInterval(iv);
  }, 1500);
  setInterval(paint, 15000);
  var lastA = ""; setInterval(function () { if (acct() !== lastA) { lastA = acct(); paint(); } }, 1200);
  /* icon-only buttons on smaller screens keep their name as a tooltip */
  setInterval(function () { document.querySelectorAll(".ap-act .ap-act-in>button").forEach(function (b) { if (!b.title) { var t = (b.textContent || "").replace(/\s+/g, " ").trim(); if (t) b.title = t; } }); }, 3000);
  var H = "html body .ap-top .ap-act .ap-act-in";
  var css =
    /* KPI: Buy Box group gets the extra card */
    "html body #spapiKpiBar.ap-kpis{grid-template-columns:minmax(0,4fr) minmax(0,6fr)!important}" +
    "html body #spapiKpiBar .ap-kgroup.bb .ap-ktiles{grid-template-columns:repeat(6,minmax(0,1fr))!important}" +
    "html body #spapiKpiBar .ap-kgroup .ap-ktiles>.ap-kt{min-width:0}" +
    "html body #spapiKpiBar .ap-kt-pct .ap-kt-l{display:flex;align-items:center;gap:6px}html body #spapiKpiBar .ap-kt-pct{cursor:default;background:linear-gradient(180deg,#FFFBF0,#FFF6E0)!important}" +
    "html body #spapiKpiBar .ap-kt-pct .ap-kt-n small{font-size:.55em;font-weight:600;margin-left:1px;color:#8A6D12}" +
    "html body #spapiKpiBar .bbp-d{display:inline-flex;align-items:center;gap:3px;margin-left:auto;height:18px;padding:0 7px;width:auto;letter-spacing:0;text-transform:none;border-radius:999px;font:600 11px Inter,sans-serif;white-space:nowrap}" +
    "html body #spapiKpiBar .bbp-d.up{background:#E8F5EE;color:#147A47}html body #spapiKpiBar .bbp-d.dn{background:#FDECEC;color:#B42318}" +
    "html body #spapiKpiBar .bbp-d.eq,html body #spapiKpiBar .bbp-d.na{background:#F1F3F6;color:#667085}" +
    /* COMPACT KPI cards (owner 5 Dec 2026 "make these KPI cards smaller, consuming too much screen"): 141 px -> ~66 px,
       group name as a small column on the left, 22 px numbers */
    "html body #spapiKpiBar.ap-kpis{gap:12px!important;margin-bottom:14px!important}" +
    "html body #spapiKpiBar .ap-kgroup{display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;align-items:stretch!important;border-radius:12px!important;min-height:0!important}" +
    "html body #spapiKpiBar .ap-kgroup-h{flex:0 0 auto!important;display:flex!important;flex-direction:column!important;justify-content:center!important;align-items:flex-start!important;gap:6px!important;padding:8px 12px 8px 14px!important;font-size:9.5px!important;letter-spacing:.1em!important;border-right:1px solid #EFEBE2!important;min-width:84px;margin:0!important}" +
    "html body #spapiKpiBar .ap-ktiles{flex:1 1 auto!important;min-width:0!important;align-items:stretch}" +
    "html body #spapiKpiBar .ap-kt{padding:9px 14px 10px!important;min-height:0!important}" +
    "html body #spapiKpiBar .ap-kt-l{font-size:9.5px!important;gap:5px!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    "html body #spapiKpiBar .ap-kt-n{font-size:22px!important;line-height:1.1!important;margin-top:5px!important}" +
    "html body #spapiKpiBar .bbp-d{height:16px!important;font-size:10px!important;padding:0 6px!important}" +
    /* header menu: one row, search flexes, API pill at the end */
    H + "{flex-wrap:nowrap!important;min-width:0}" +
    H + ">button{flex:0 0 auto!important;white-space:nowrap!important}" +
    H + ">.ap-tsearch{flex:1 1 220px!important;min-width:170px!important;max-width:420px!important;margin-left:auto}" +
    H + ">.ap-act-sp{display:none!important}" +
    H + ">#ahPill{flex:0 0 auto!important;margin-left:0!important}" +
    /* tables never push the page sideways */
    "html body #tab-spapi .rpanel,html body #spapiInventoryTable_cards,html body #spapiPricingTable_cards{max-width:100%;overflow-x:auto}" +
    "html body #tab-spapi{min-width:0;overflow-x:hidden}" +
    "@media (max-width:1680px){" + H + "{gap:6px!important}" + H + ">button{padding:0 11px!important;font-size:12.5px!important}}" +
    "@media (max-width:1500px){html body .ap-main{padding-left:20px!important;padding-right:20px!important}html body .ap-top .ap-act{padding-left:20px!important;padding-right:20px!important}" +
      H + ">button:not(#aaOpen):not(#ahPill){font-size:0!important;gap:0!important;padding:0 10px!important}" +
      H + ">button:not(#aaOpen):not(#ahPill) svg{width:16px!important;height:16px!important}" +
      H + ">button:not(#aaOpen):not(#ahPill) span{font-size:11px!important;margin-left:6px!important}" +
      H + ">button:not(#aaOpen):not(#ahPill) i.ti{font-size:16px!important}}" +
    "@media (max-width:1280px){html body #spapiKpiBar.ap-kpis{grid-template-columns:1fr!important}" + H + ">#ahPill{font-size:0!important;padding:0 10px!important}}" +
    "@media (max-width:1100px){html body #spapiKpiBar .ap-kgroup .ap-ktiles{grid-template-columns:repeat(3,minmax(0,1fr))!important}" + H + "{flex-wrap:wrap!important}}";
  var st = document.getElementById("aikmBbpCss"); if (!st) { st = document.createElement("style"); st.id = "aikmBbpCss"; }
  st.textContent = css; (document.head || document.documentElement).appendChild(st);
  /* keep this style after the ultra skin's re-appends */
  var k2 = 0, iv2 = setInterval(function () { (document.head || document.documentElement).appendChild(st); if (++k2 > 25) clearInterval(iv2); }, 1000);
} catch (e) { console.warn("bb pct", e); } })();

/* ===== Dead-save cleaner (owner 5 Dec 2026, "why am I getting this red alert most of the time"): the red bar "Your last action has not
   reached the cloud yet" came from an Order Mapper save made SIGNED OUT on 17 Nov (before the sign-in gate). Signed-out writes can never
   pass the Firestore rules, so they wait in the browser forever and keep the bar red. This removes signed-out writes older than 1 hour
   from the browser's Firebase queues of our 3 live projects (+ test) - never the POS (no sign-in there). 0 Firebase. Keep this block. ===== */
(function () { try {
  if (window.__aikmDeadClean || !window.indexedDB || !indexedDB.databases) return; window.__aikmDeadClean = 1;
  setTimeout(function () {
    indexedDB.databases().then(function (list) {
      (list || []).map(function (d) { return d.name || ""; })
        .filter(function (n) { return /^firestore\//.test(n) && /aikm--order-file|noworry-b7d56|aikm-oms-sync|aikm-test/.test(n) && !/sasta-store-pos/.test(n); })
        .forEach(function (name) {
          var rq = indexedDB.open(name); rq.onsuccess = function () { var db = rq.result;
            try {
              if (!db.objectStoreNames.contains("mutations")) return db.close();
              var stores = ["mutations"].concat(db.objectStoreNames.contains("documentMutations") ? ["documentMutations"] : []);
              var tx = db.transaction(stores, "readwrite"), M = tx.objectStore("mutations"), dead = {}, n = 0;
              var g = M.getAll(); g.onsuccess = function () {
                (g.result || []).forEach(function (m) { if (m && m.userId === "" && Date.now() - (m.localWriteTimeMs || 0) > 3600e3) { dead[m.batchId] = 1; M.delete(m.batchId); n++; } });
                if (n && stores.length > 1) { var c = tx.objectStore("documentMutations").openCursor(); c.onsuccess = function () { var cur = c.result; if (!cur) return;
                  var k = cur.key; if (Array.isArray(k) && k[0] === "" && dead[k[k.length - 1]]) cur.delete(); cur.continue(); }; }
              };
              tx.oncomplete = function () { db.close(); if (n) console.log("AIKM: removed " + n + " old signed-out save(s) from " + name); };
              tx.onerror = function () { db.close(); };
            } catch (e) { try { db.close(); } catch (x) {} }
          };
        });
    }).catch(function () {});
  }, 4000);
} catch (e) {} })();

/* ===== Delete listing (owner 5 Dec 2026, "option to delete a listing from the tool and Amazon both"): Inventory tab, trash button in the
   last column of every row -> confirm -> main spapiListingDeletions/<acct>_<sku %2F> {status 'pending', source 'inventory-tab'} (same queue as
   Duplicate ASINs) -> robot applyPendingListingDeletions deletes it on Amazon at the next sync, drops it from the snapshot and remembers it
   14 days (spapiSnapshots/<acct>_userDeleted) so the relist robot / a lagging listings report never brings it back. "Undo" while still pending.
   The page's own old delete button (.tbl-del, invisible: its icon font never loads; no undo; broke on SKUs with "/") is hidden.
   Firebase: 1 query per account per page open (pending list), 1 write per delete / undo. Keep this block. ===== */
(function () { try {
  var Q = {}, busy = {};
  var acct = function () { return typeof spapiCurrentAccount !== "undefined" ? spapiCurrentAccount : ""; };
  var mdb = function () { return typeof fbDb !== "undefined" ? fbDb : null; };
  var toast = function (m, b) { typeof spToast === "function" ? spToast(m, b) : alert(m); };
  var esc = function (x) { return typeof escapeHtml === "function" ? escapeHtml(x) : String(x == null ? "" : x); };
  var sid = function (a, sku) { return a + "_" + String(sku).replace(/\//g, "%2F"); };
  var ICON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg>';
  function load(a) { if (Q[a] || busy[a] || !mdb()) return; busy[a] = 1;
    mdb().collection("spapiListingDeletions").where("account", "==", a).where("status", "in", ["pending", "failed"]).get()
      .then(function (s) { var q = {}; s.forEach(function (d) { var x = d.data(); if (x.sku) q[x.sku] = x; }); Q[a] = q; busy[a] = 0; paint(true); })
      .catch(function () { busy[a] = 0; Q[a] = Q[a] || {}; }); }
  function paint(force) {
    var box = document.getElementById("spapiInventoryTable_cards"); if (!box) return;
    var a = acct(); if (!Q[a]) load(a); var q = Q[a] || {};
    box.querySelectorAll("tr[data-sku]").forEach(function (tr) {
      var td = tr.lastElementChild; if (!td) return; var sku = tr.getAttribute("data-sku"), x = q[sku], old = td.querySelector(".ld-wrap");
      var state = x ? x.status : "", key = state + "|" + sku;
      if (old && old.getAttribute("data-k") === key && !force) return;
      if (old) old.remove();
      tr.classList.toggle("ld-pending", state === "pending");
      td.insertAdjacentHTML("beforeend", '<div class="ld-wrap" data-k="' + esc(key) + '">' + (state === "pending"
        ? '<span class="ld-tag" title="Deleted on Amazon at the next sync (about 15 min)">Deleting</span><a href="#" class="ld-undo" data-ldel-undo="' + esc(sku) + '">Undo</a>'
        : (state === "failed" ? '<span class="ld-fail" title="' + esc(x.error || "") + '">Delete failed</span>' : "") +
          '<button type="button" class="ld-btn" data-ldel="' + esc(sku) + '" title="Delete this listing from Amazon and the tool">' + ICON + "</button>") + "</div>");
    });
  }
  async function del(sku) {
    var a = acct(), tr = document.querySelector('#spapiInventoryTable_cards tr[data-sku="' + (window.CSS && CSS.escape ? CSS.escape(sku) : sku) + '"]');
    var name = tr ? ((tr.querySelector(".t-name") || {}).textContent || "").trim().slice(0, 90) : "";
    var asin = ""; try { var it = (spapiInventoryRaw || []).find(function (i) { return i.sku === sku; }); asin = it && it.asin || ""; } catch (e) {}
    if (!confirm("Delete this listing from Amazon?\n\n" + (name ? name + "\n" : "") + "SKU " + sku + (asin ? " · ASIN " + asin : "") + "\n\nIt is removed at the next sync (about 15 min). After that it cannot be undone - you would have to list it again with Add ASIN.")) return;
    if (!mdb()) return toast("Not connected — reload the page", true);
    try {
      var d = { account: a, sku: sku, name: name || null, asin: asin || null, status: "pending", source: "inventory-tab", requestedAt: firebase.firestore.FieldValue.serverTimestamp() };
      await mdb().collection("spapiListingDeletions").doc(sid(a, sku)).set(d);
      (Q[a] = Q[a] || {})[sku] = { status: "pending", sku: sku }; paint(true);
      toast("✓ Delete queued — removed from Amazon at the next sync");
    } catch (e) { toast("⚠ Not saved: " + (e.message || e), true); }
  }
  async function undo(sku) {
    var a = acct(); if (!mdb()) return;
    try {
      var ref = mdb().collection("spapiListingDeletions").doc(sid(a, sku)), s = await ref.get();
      if (s.exists && s.data().status !== "pending") return toast("Too late — Amazon already deleted it", true);
      await ref.delete(); if (Q[a]) delete Q[a][sku]; paint(true); toast("✓ Delete cancelled");
    } catch (e) { toast("⚠ " + (e.message || e), true); }
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-ldel]"); if (b) { e.preventDefault(); e.stopPropagation(); return del(b.getAttribute("data-ldel")); }
    var u = e.target.closest && e.target.closest("[data-ldel-undo]"); if (u) { e.preventDefault(); e.stopPropagation(); undo(u.getAttribute("data-ldel-undo")); }
  }, true);
  var obs = null, n = 0, iv = setInterval(function () {
    var box = document.getElementById("spapiInventoryTable_cards");
    if (box && !obs) { obs = new MutationObserver(function () { paint(false); }); obs.observe(box, { childList: true, subtree: true }); paint(false); clearInterval(iv); }
    if (++n > 240) clearInterval(iv);
  }, 500);
  var lastA = ""; setInterval(function () { if (acct() !== lastA) { lastA = acct(); paint(true); } }, 1500);
  var st = document.createElement("style"); st.id = "aikmDelCss";
  st.textContent = "#spapiInventoryTable_cards .tbl-del{display:none!important}#spapiInventoryTable_cards .ld-wrap{display:flex;flex-direction:column;align-items:center;gap:4px}" +
    "#spapiInventoryTable_cards .ld-btn{width:30px;height:30px;display:inline-flex;align-items:center;justify-content:center;border:1px solid #EADBD8;background:#fff;color:#B42318;border-radius:8px;cursor:pointer;padding:0}" +
    "#spapiInventoryTable_cards .ld-btn:hover{background:#FDECEC;border-color:#F3B0A8}" +
    "#spapiInventoryTable_cards .ld-tag{font:600 10px Inter,sans-serif;color:#B42318;background:#FDECEC;border-radius:999px;padding:2px 7px;white-space:nowrap}" +
    "#spapiInventoryTable_cards .ld-undo{font-size:11px;color:#8A6D12}#spapiInventoryTable_cards .ld-fail{font-size:10px;color:#B42318;white-space:nowrap}" +
    "#spapiInventoryTable_cards tr.ld-pending td{opacity:.55}#spapiInventoryTable_cards tr.ld-pending td:last-child{opacity:1}" +
    "html body #spapiInventoryTable_cards .sp-tbl th:nth-child(10){width:64px!important}";
  (document.head || document.documentElement).appendChild(st);
} catch (e) { console.warn("delete listing", e); } })();

/* ===== Search: drop hidden characters (owner 8 Dec 2026, "this ASIN is in Amazon inventory, why is it not found in our tool"): an ASIN copied
   from Seller Central carries an invisible direction mark (U+200E) that matched nothing. Every search box on the page is cleaned as you type
   or paste (hidden marks + spaces at the ends). 0 Firebase. Keep this block. ===== */
(function () { try {
  /* every invisible "format" character (direction marks / isolates U+2066-2069, zero-width, BOM, soft hyphen ...) + odd spaces */
  var BAD; try { BAD = new RegExp("[\\p{Cf}]", "gu"); } catch (x) { BAD = /[­؜᠎​-‏‪-‮⁠-⁯﻿]/g; }
  var ODD = /[  -   　]/g;
  function clean(e, paste) { var el = e.target; if (!el || el.tagName !== "INPUT" || (el.type && !/^(text|search)$/i.test(el.type))) return;
    var v = el.value || "", c = v.replace(BAD, "").replace(ODD, " ").replace(/^\s+/, "");
    if (paste || /^[A-Z0-9-]{8,}\s+$/i.test(c)) c = c.replace(/\s+$/, "");
    if (c === v) return; var p = el.selectionStart; el.value = c;
    try { el.setSelectionRange(Math.max(0, p - (v.length - c.length)), Math.max(0, p - (v.length - c.length))); } catch (x) {}
    el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true }));
  }
  document.addEventListener("input", clean, true);
  document.addEventListener("paste", function (e) { setTimeout(function () { clean(e, true); }, 0); }, true);
  document.addEventListener("change", function (e) { clean(e, true); }, true);
} catch (e) {} })();

/* ===== Empty-table watchdog (owner 8 Dec 2026, "still not searching"): opening the page straight on a tab (?tab=inventory#sastastore)
   sometimes drew the table BEFORE the account's data arrived and never again -> "Nothing here yet" / "No matching listings" although the
   tab said 1,520. Every 2 s (first 3 min, then every 10 s) a visible Inventory / Competitor Pricing / Orders table that shows the empty
   message while its data is loaded is redrawn with the page's own spRender(). 0 Firebase. Keep this block. ===== */
(function () { try {
  var MAP = { spapiInventoryTable_cards: ["inventory", function () { return typeof spapiInventoryRaw !== "undefined" ? spapiInventoryRaw : []; }],
              spapiPricingTable_cards: ["pricing", function () { return typeof spapiPricingRaw !== "undefined" ? spapiPricingRaw : []; }],
              spapiOrdersTable_cards: ["orders", function () { return typeof spapiOrdersRaw !== "undefined" ? spapiOrdersRaw : []; }] };
  var t0 = Date.now(), lastFix = {};
  function check() {
    Object.keys(MAP).forEach(function (id) {
      var box = document.getElementById(id); if (!box || !box.offsetParent) return;
      var data = []; try { data = MAP[id][1]() || []; } catch (e) {}
      if (!data.length) return;
      var empty = /Nothing here yet|No records found/i.test(box.textContent || "") && !box.querySelector("tr[data-sku], tr[data-asin], tr[data-oid], tbody tr td:nth-child(3)");
      if (!empty || Date.now() - (lastFix[id] || 0) < 4000) return;
      lastFix[id] = Date.now();
      try { if (typeof spDirty === "object" && spDirty) spDirty[MAP[id][0]] = true; spRender(); } catch (e) {}
    });
  }
  (function loop() { check(); setTimeout(loop, Date.now() - t0 < 180000 ? 2000 : 10000); })();
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads "Robot status" (what was sent to the robot + what it did, console/robot-status.js, owner 8 Dec 2026). Keep this block when replacing amazon-name-search.js. ===== */
(function () { try { if (document.getElementById("aikmRobotStatusJs")) return;
  function add(ref) { if (document.getElementById("aikmRobotStatusJs")) return; var s = document.createElement("script"); s.id = "aikmRobotStatusJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/robot-status.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/robot-status.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/robot-status.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* Approved brands (console/brand-approval.js) REMOVED by owner 15 Dec 2026 - do not load it again. */

/* ===== DO NOT REMOVE — loads "Auto map" (exact LOTS / vendor matches mapped automatically + suggested matches - console/auto-map.js, owner 15 Dec 2026). Keep this block when replacing amazon-name-search.js. ===== */
(function () { try { if (document.getElementById("aikmAutoMapJs")) return;
  function add(ref) { if (document.getElementById("aikmAutoMapJs")) return; var s = document.createElement("script"); s.id = "aikmAutoMapJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/auto-map.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/auto-map.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/auto-map.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads Metro products in the mapping window (console/metro-map.js, owner 23 Dec 2026). Keep this block when replacing amazon-name-search.js. ===== */
(function () { try { if (document.getElementById("aikmMetroMapJs")) return;
  function add(ref) { if (document.getElementById("aikmMetroMapJs")) return; var s = document.createElement("script"); s.id = "aikmMetroMapJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/metro-map.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/metro-map.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/metro-map.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== Mapping search: wait for a short pause in typing (owner 9 Dec 2026 "mapping slow"). Measured: every key in the mapping
   window's search re-matched ~6,700 LOTS items (~200 ms per key, typing felt stuck). Now the search runs once, 180 ms after the last key. ===== */
(function () { try {
  if (window.__aikmMapDebounce) return; window.__aikmMapDebounce = 1;
  var tm = null;
  document.addEventListener("input", function (e) {
    var t = e.target; if (!t || t.id !== "spapiMatchModalInput" || e.__aikmLate) return;
    e.stopImmediatePropagation();
    clearTimeout(tm);
    tm = setTimeout(function () { var ev = new Event("input", { bubbles: true }); ev.__aikmLate = true; t.dispatchEvent(ev); }, 180);
  }, true);
} catch (e) {} })();

/* ===== Mapping search by BARCODE (owner 23 Dec 2026, "deploy barcode product search here as well" - typing 8901012166741 showed name matches
   only). When the mapping search box holds a barcode (8-14 digits) or an ASIN, the LOTS products / vendor purchase-bill items carrying exactly
   that barcode (or ASIN) come FIRST in the results (score 1.5 = top), then the normal name matches. Wraps the page's topMatchesForSearch only
   while the mapping window is open. 0 Firebase. Keep this block. ===== */
(function () { try {
  if (window.__aikmMapBc) return; window.__aikmMapBc = 1;
  var strip = function (x) { return String(x || "").replace(/\D/g, "").replace(/^0+/, ""); };
  function q() { var i = document.getElementById("spapiMatchModalInput"), m = document.getElementById("spapiMatchModal");
    if (!i || !m || m.style.display === "none") return null; var v = String(i.value || "").trim();
    if (/^\d{8,14}$/.test(v.replace(/\s/g, ""))) return { bc: strip(v) };
    if (/^B0[A-Z0-9]{8}$/i.test(v)) return { asin: v.toUpperCase() };
    return null; }
  function hit(x, Q) {
    if (Q.asin) return String(x.asin || (x.it && x.it.asin) || "").trim().toUpperCase() === Q.asin;
    var b = strip(x.it ? x.it.barcode : (x.barcode || x.code)); return b.length >= 7 && b === Q.bc;
  }
  function wrap() {
    if (typeof window.topMatchesForSearch !== "function") return false;
    if (window.topMatchesForSearch.__bc) return true;
    var orig = window.topMatchesForSearch;
    var w = function (prepped, list, n) {
      var r = orig.apply(this, arguments), Q = q(); if (!Q || !Array.isArray(list)) return r;
      var ex = list.filter(function (x) { return x && hit(x, Q); }).slice(0, 10)
        .map(function (x) { return Object.assign({}, x, { score: 1.5, sizeStatus: x.sizeStatus || "ok", bcHit: 1 }); });
      if (list.some(function (x) { return x && x.vendorName === "LOTS"; })) window.__bcL = ex.length; else window.__bcV = ex.length;
      if (!ex.length) return r;
      var key = function (x) { return x.it ? "v" + x.vendorName + "|" + x.it.key : "l" + x.code; }, seen = {};
      ex.forEach(function (x) { seen[key(x)] = 1; });
      return ex.concat((r || []).filter(function (x) { return !seen[key(x)]; }));
    };
    w.__bc = 1; window.topMatchesForSearch = w; try { topMatchesForSearch = w; } catch (e) {}
    return true;
  }
  if (!wrap()) { var n = 0, t = setInterval(function () { if (wrap() || ++n > 120) clearInterval(t); }, 1000); }
  // label the barcode hits in the results ("Barcode match")
  setInterval(function () {
    var Q = q(); if (!Q) return; var box = document.getElementById("spapiMatchModalResults"); if (!box) return;
    var hd = box.querySelector(".mm-vhd"); if (hd && !hd.querySelector(".mm-bcn")) {
      var nH = (window.__bcL || 0) + (window.__bcV || 0), lb = Q.bc ? "barcode " + Q.bc : "ASIN " + Q.asin;
      hd.insertAdjacentHTML("beforeend", nH ? ' · <span class="mm-bcn" style="color:#067647;font-weight:700">✓ ' + nH + " exact " + lb + " match" + (nH > 1 ? "es" : "") + " on top</span>"
        : ' · <span class="mm-bcn" style="color:#B54708;font-weight:700">No product with ' + lb + " - showing name matches</span>");
    }
  }, 700);
} catch (e) { console.warn("Mapping barcode search", e); } })();

/* ===== DO NOT REMOVE — FAST SNAPSHOT LOADER (owner 9 Dec 2026, "tool slow / lagging"). Measured on Sasta Store: the saved Amazon data is
   ~19 MB in ~96 pieces; the page read them through the Firebase library, which shares ONE browser copy between all open tool tabs
   ("Failed to obtain primary lease") and writes every piece into it -> 1-3 MIN of "Loading…" (one piece took 8 s). Now:
   (1) pieces are read straight from Firestore's web address in batches (batchGet, staff sign-in token) - all 90 order pieces in ~2 s;
   (2) each piece is kept in this browser's own store (Cache Storage "aikm-snap") under its fingerprint (meta.hashes) - on the next
       visit only pieces that CHANGED are downloaded (usually a few), the rest open instantly. Fewer Firebase reads too.
   window.aikmFastSnap(acct) is used by the page's fetchSpapiData (and by the small "AIKM FAST LOAD" stub in page.amazon.liquid,
   so even the first load of the page uses it). Falls back to the old library read if the web read fails. ===== */
(function () { try {
  if (window.aikmFastSnap) return;
  var PID = function () { try { return window.aikmProject ? window.aikmProject("noworry-b7d56") : "noworry-b7d56"; } catch (e) { return "noworry-b7d56"; } };
  var BASE = function () { return "https://firestore.googleapis.com/v1/projects/" + PID() + "/databases/(default)/documents"; };
  function val(v) {
    if (!v || typeof v !== "object") return null;
    if ("stringValue" in v) return v.stringValue;
    if ("integerValue" in v) return Number(v.integerValue);
    if ("doubleValue" in v) return Number(v.doubleValue);
    if ("booleanValue" in v) return v.booleanValue;
    if ("nullValue" in v) return null;
    if ("timestampValue" in v) { var d = new Date(v.timestampValue); try { return firebase.firestore.Timestamp.fromDate(d); } catch (e) { return d.toISOString(); } }
    if ("mapValue" in v) { var o = {}, f = v.mapValue.fields || {}; for (var k in f) o[k] = val(f[k]); return o; }
    if ("arrayValue" in v) return (v.arrayValue.values || []).map(val);
    if ("geoPointValue" in v) return v.geoPointValue;
    if ("referenceValue" in v) return v.referenceValue;
    if ("bytesValue" in v) return v.bytesValue;
    return null;
  }
  function fields(doc) { var o = {}, f = (doc && doc.fields) || {}; for (var k in f) o[k] = val(f[k]); return o; }
  async function token() {
    var t = null; try { t = window.aikmIdToken ? await window.aikmIdToken(PID()) : null; } catch (e) {}
    if (!t) throw new Error("not signed in");
    return t;
  }
  var cacheP = null; function store() { if (!("caches" in window)) return Promise.resolve(null); return cacheP || (cacheP = caches.open("aikm-snap").catch(function () { return null; })); }
  var ckey = function (acct, kind, i, h) { return "https://aikm.snap/" + acct + "/" + kind + "/" + i + "/" + h; };

  window.aikmFastSnap = async function (acct) {
    var t0 = Date.now(), SNAP = "spapiSnapshots", tok = await token(), H = { Authorization: "Bearer " + tok };
    var mr = await fetch(BASE() + "/" + SNAP + "/" + acct + "_meta", { headers: H });
    if (mr.status === 404) return { orders: [], inventory: [], pricing: [], syncedAt: null, missing: true, ts: Date.now() };
    if (!mr.ok) throw new Error("meta " + mr.status);
    var m = fields(await mr.json());
    if (!m.run) return { orders: [], inventory: [], pricing: [], syncedAt: null, missing: true, ts: Date.now() };
    var out = { orders: [], inventory: [], pricing: [], syncedAt: m.syncedAt || null, missing: false, ts: Date.now() };
    // Download saver (owner 13 Dec 2026, Google billed ~0.6 GB/day on the SP-API project): the Self-Ship mapping window runs this
    // whole page in a hidden frame (AIKM_EMBED) only to show #spapiMatchModal. It does not need the ORDERS part of the snapshot,
    // which is by far the biggest (Sasta: 30 MB of 36 MB). Skip it there - the mapping window matches listings to LOTS items.
    var hashes = m.hashes || {}, chunks = m.chunks || {}, cs = await store(), need = [], fromCache = 0,
      KINDS = window.AIKM_EMBED ? ["inventory", "pricing"] : ["orders", "inventory", "pricing"];
    var parts = {}; KINDS.forEach(function (k) { parts[k] = []; });
    // 1) pieces this browser already has (same fingerprint)
    var cacheJobs = [];
    KINDS.forEach(function (kind) {
      for (var i = 0; i < (chunks[kind] || 0); i++) (function (kind, i) {
        var h = (hashes[kind] || [])[i];
        if (!cs || !h) { need.push([kind, i, h]); return; }
        cacheJobs.push(cs.match(ckey(acct, kind, i, h)).then(function (r) { return r ? r.json() : null; }).then(function (items) {
          if (items) { parts[kind][i] = items; fromCache++; } else need.push([kind, i, h]);
        }).catch(function () { need.push([kind, i, h]); }));
      })(kind, i);
    });
    await Promise.all(cacheJobs);
    // 2) the rest from the server, 25 pieces per request, 4 requests at a time
    var groups = []; for (var g = 0; g < need.length; g += 25) groups.push(need.slice(g, g + 25));
    var pre = "projects/" + PID() + "/databases/(default)/documents/" + SNAP + "/";
    async function getGroup(list) {
      var byName = {}; list.forEach(function (x) { byName[pre + acct + "_" + x[0] + "_" + m.run + "_" + x[1]] = x; });
      var r = await fetch(BASE() + ":batchGet", { method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" },
        body: JSON.stringify({ documents: Object.keys(byName), mask: { fieldPaths: ["items", "kind"] } }) });
      if (!r.ok) throw new Error("batchGet " + r.status);
      var arr = await r.json();
      arr.forEach(function (e) {
        var x = byName[e.found ? e.found.name : e.missing]; if (!x) return;
        if (!e.found) return;   // missing piece = skipped (it held nothing the page needs)
        var d = fields(e.found), items = d.items || [];
        parts[x[0]][x[1]] = items;
        if (cs && x[2]) {
          cs.put(ckey(acct, x[0], x[1], x[2]), new Response(JSON.stringify(items), { headers: { "Content-Type": "application/json" } })).catch(function () {});
        }
      });
    }
    for (var q = 0; q < groups.length; q += 4) await Promise.all(groups.slice(q, q + 4).map(getGroup));
    KINDS.forEach(function (k) { parts[k].forEach(function (items) { if (items) for (var j = 0; j < items.length; j++) out[k].push(items[j]); }); });
    var cut = new Date(Date.now() - 24 * (typeof SPAPI_ORDERS_WINDOW_DAYS !== "undefined" ? SPAPI_ORDERS_WINDOW_DAYS : 90) * 36e5).toISOString();
    out.orders = out.orders.filter(function (o) { return o.purchaseDate && o.purchaseDate >= cut; });
    console.log("fast load " + acct + ": " + fromCache + " piece(s) from this browser, " + need.length + " downloaded, " + (Date.now() - t0) + " ms");
    // tidy: drop this account's pieces with an old fingerprint (keeps the browser store small)
    if (cs) setTimeout(function () {
      cs.keys().then(function (keys) {
        keys.forEach(function (rq) {
          var p = rq.url.split("/"); if (p[3] !== acct) return;
          var kind = p[4], i = +p[5], h = p[6];
          if ((hashes[kind] || [])[i] !== h || i >= (chunks[kind] || 0)) cs.delete(rq);
        });
      }).catch(function () {});
    }, 5000);
    return out;
  };
} catch (e) {} })();

/* ===== DO NOT REMOVE — Snapshot load fix (owner 8 Dec 2026, "still not searchable": Sasta Store showed 0 everywhere / "Nothing here yet").
   Cause: 11 empty order-day pieces of the saved Amazon data were missing ("snapshot read Error: chunk changed"); the page then threw away
   ALL data. This replaces the page's fetchSpapiData: a missing piece is skipped (it held no orders), real read errors retry 3x, 3 s apart.
   Same reads as before. The robot also re-creates missing pieces once a day (spapi-sync.js writeSnapshot). ===== */
(function () { try {
  if (window.__aikmSnapFix) return; window.__aikmSnapFix = 1;
  (function wrap(n) {
    if (typeof window.fetchSpapiData !== "function" || typeof fbDbSpapi === "undefined") { if (n < 300) setTimeout(function () { wrap(n + 1); }, 100); return; }
    window.fetchSpapiData = async function (acct) {
      if (window.aikmFastSnap) { try { return await window.aikmFastSnap(acct); } catch (e) { console.warn("fast load failed - using the old way:", e && e.message || e); } }
      var SNAP = "spapiSnapshots", failed = false, out = { orders: [], inventory: [], pricing: [], syncedAt: null, missing: false, ts: Date.now() }, gone = 0;
      for (var attempt = 0; attempt < 4; attempt++) {
        try {
          out.orders = []; out.inventory = []; out.pricing = []; gone = 0;
          var meta = await fbDbSpapi.collection(SNAP).doc(acct + "_meta").get();
          if (!meta.exists || !meta.data().run) { out.missing = true; return out; }
          var m = meta.data(), jobs = [], H = m.hashes || {}, HK = "aikm_snaph_" + acct, seen = {}, fromCache = 0, fromNet = 0;
          try { seen = JSON.parse(localStorage.getItem(HK) || "{}"); } catch (e) { seen = {}; }
          // SPEED (owner 9 Dec 2026 "tool slow"): Sasta Store's saved data is ~19 MB in ~96 pieces and EVERY page open downloaded all of it
          // (1-2.5 min of "Loading…"). A piece whose fingerprint (meta.hashes) is the same as last time is now read from this browser's own
          // saved copy (free, instant); only pieces that changed since the last visit come from the server (usually a handful).
          var one = function (kind, i) {
            var ref = fbDbSpapi.collection(SNAP).doc(acct + "_" + kind + "_" + m.run + "_" + i), h = (H[kind] || [])[i], key = kind + i;
            var take = function (d) {
              if (!d.exists) { gone++; return; }
              var it = d.data().items || []; for (var j = 0; j < it.length; j++) out[d.data().kind || kind].push(it[j]);
              if (h) seen[key] = h;
            };
            var net = function () { fromNet++; return ref.get({ source: "server" }).then(take); };
            if (h && seen[key] === h) return ref.get({ source: "cache" }).then(function (d) { if (!d.exists) throw 0; fromCache++; take(d); }).catch(net);
            return net();
          };
          ["orders", "inventory", "pricing"].forEach(function (kind) {
            for (var i = 0; i < ((m.chunks || {})[kind] || 0); i++) jobs.push(one(kind, i));
          });
          await Promise.all(jobs);
          try { localStorage.setItem(HK, JSON.stringify(seen)); } catch (e) {}
          console.log("snapshot " + acct + ": " + fromCache + " piece(s) from this browser's copy, " + fromNet + " downloaded");
          if (gone) console.warn("snapshot: " + gone + " missing piece(s) skipped for " + acct);
          out.syncedAt = m.syncedAt || null; failed = false; break;
        } catch (e) { console.warn("snapshot read", e); failed = true; out.orders = []; out.inventory = []; out.pricing = []; await new Promise(function (r) { setTimeout(r, 3000); }); }
      }
      var cutoff = new Date(Date.now() - 24 * SPAPI_ORDERS_WINDOW_DAYS * 60 * 60 * 1e3).toISOString();
      out.orders = out.orders.filter(function (o) { return o.purchaseDate && o.purchaseDate >= cutoff; });
      if (failed) { try { spToast("⚠ Amazon data could not load — press Refresh", true); } catch (e) {} setTimeout(function () { try { delete spapiSessionCache[acct]; } catch (e) {} }, 0); }
      return out;
    };
    // The page's first load (spBoot) runs BEFORE this file arrives, so it still uses the old reader and can end EMPTY.
    // Wait until that first load is done; if the account shows no listings and no orders, load it again with the fixed reader.
    (function after(k) { try {
      if (typeof spBootDone === "undefined" || !spBootDone) { if (k < 600) setTimeout(function () { after(k + 1); }, 500); return; }
      var cnt = document.getElementById("spapiInventoryCount");
      if ((!(spapiInventoryRaw || []).length && !(spapiOrdersRaw || []).length) || (cnt && cnt.textContent.trim() === "0" && (spapiInventoryRaw || []).length)) {
        delete spapiSessionCache[spapiCurrentAccount]; startSpapiSync(true);
      }
    } catch (e) {} })(0);
  })(0);
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads the "₹ Payments & Claims" tab (console/pay-claims.js, owner 11 Dec 2026: days to payment, payment
   not received, SAFE-T claims). Data from pay-recon.js (spapi-sync full runs). Keep this block when replacing amazon-name-search.js. ===== */
(function () { try { if (document.getElementById("aikmPayClaimsJs")) return;
  function add(ref) { if (document.getElementById("aikmPayClaimsJs")) return; var s = document.createElement("script"); s.id = "aikmPayClaimsJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/pay-claims.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/pay-claims.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/pay-claims.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== Buy Box GAINED / LOST from the ROBOT (owner 24 Dec 2026, "Buy Box gained and lost count always showing same"):
   the page used to work these out itself and save them in aikm_admin/spapiBuyboxHistory - changes were noticed only when somebody opened the
   page, and the save often never reached Firebase (Sasta's last saved change: 15 Dec), so every open re-found the SAME ASINs = same numbers.
   Now the robot stamps each change in spapiSnapshots/<acct>_bbState {s: JSON {asin:[held 1/0, changed-at ms]}} and this block replaces
   window.remarkFor to read it (Gained / Lost = changed in the last 6 hours). 1 SP-API read per account per 5 min. Keep this block. ===== */
(function () { try {
  var S = {}, at = {}, busy = {}, SIX = 6 * 3600e3;
  var acct = function () { return typeof spapiCurrentAccount !== "undefined" ? spapiCurrentAccount || "default" : "default"; };
  var sdb = function () { return typeof fbDbSpapi !== "undefined" ? fbDbSpapi : null; };
  function ago(ms) { var m = Math.round((Date.now() - ms) / 6e4); return m < 1 ? "just now" : m < 60 ? m + "m ago" : Math.round(m / 60) + "h ago"; }
  function redraw() { try { if (typeof renderSpapiKpis === "function") renderSpapiKpis(); if (typeof spDirty !== "undefined") spDirty.pricing = true; if (typeof spActiveTab !== "undefined" && spActiveTab === "pricing" && typeof spRender === "function") spRender(); } catch (e) {} }
  function load(a) {
    if (busy[a] || !sdb() || (at[a] && Date.now() - at[a] < 3e5)) return; busy[a] = 1;
    sdb().collection("spapiSnapshots").doc(a + "_bbState").get().then(function (d) {
      var m = {}; try { m = JSON.parse((d.exists && d.data().s) || "{}"); } catch (e) {}
      S[a] = m; at[a] = Date.now(); busy[a] = 0; redraw(); }).catch(function () { busy[a] = 0; });
  }
  window.remarkFor = function (asin, offers) {
    try { var dups = typeof bbDuplicateSellers === "function" ? bbDuplicateSellers(offers) : [];
      if (dups.length) return { key: "duplicate", text: "⧉ " + dups.map(function (d) { return d.name + " ×" + d.count; }).join(", ") }; } catch (e) {}
    var a = acct(); load(a);
    var has = typeof bbWeHoldIt === "function" ? bbWeHoldIt(offers) : false, m = S[a], r = m && m[asin];
    var recent = r && r[1] > 0 && Date.now() - r[1] < SIX && (r[0] === 1) === has;
    if (has && recent) return { key: "gained", text: "🆕 Buy Box gained " + ago(r[1]) };
    if (has) return { key: "holding", text: "✓ Buy Box held" };
    if (recent) return { key: "lost", text: "⚠ Buy Box lost " + ago(r[1]) };
    return null;
  };
  setInterval(function () { var a = acct(); if (at[a] && Date.now() - at[a] >= 3e5) load(a); }, 6e4);
} catch (e) {} })();

/* ===== Amazon weight on the Inventory tab (owner 23 Dec 2026, "share me weight available in Amazon listing, deploy on Amazon listing"):
   the robot (syncAmazonBrands, full runs) saves Amazon's PACKAGE weight per ASIN in spapiSnapshots/<acct>_brands b = {asin:[brand, barcode, grams]}.
   Each Inventory row gets a "⚖ 1.09 kg" pill under the stock (grey "weight not on Amazon" when Amazon has none). 1 SP-API read per account
   per 10 min. Keep this block. ===== */
(function () { try {
  var W = {}, at = {}, busy = {};
  var acct = function () { return typeof spapiCurrentAccount !== "undefined" ? spapiCurrentAccount : ""; };
  var sdb = function () { return typeof fbDbSpapi !== "undefined" ? fbDbSpapi : null; };
  function load(a) {
    if (busy[a] || !sdb() || (at[a] && Date.now() - at[a] < 6e5)) return; busy[a] = 1;
    sdb().collection("spapiSnapshots").doc(a + "_brands").get().then(function (d) {
      var m = {}; try { var j = JSON.parse((d.exists && d.data().b) || "{}"); Object.keys(j).forEach(function (k) { if (Array.isArray(j[k]) && j[k].length > 2) m[k] = +j[k][2] || 0; }); } catch (e) {}
      W[a] = m; at[a] = Date.now(); busy[a] = 0; paint(true); }).catch(function () { busy[a] = 0; });
  }
  function fmt(g) { return g >= 1000 ? (g / 1000).toFixed(g >= 10000 ? 1 : 2).replace(/\.?0+$/, "") + " kg" : g + " g"; }
  function col(box) { var ths = box.querySelectorAll("thead th"); for (var i = 0; i < ths.length; i++) if (ths[i].getAttribute("data-cm-k") === "qty") return i; return 2; }
  function asinOf(tr) {
    var a = tr.getAttribute("data-asin"); if (a) return a.toUpperCase();
    var el = tr.querySelector("[data-asin]"); if (el) return String(el.getAttribute("data-asin")).toUpperCase();
    var sku = tr.getAttribute("data-sku"), r = (typeof spapiInventoryRaw !== "undefined" ? spapiInventoryRaw || [] : []).find(function (i) { return i.sku === sku; });
    return r && r.asin ? String(r.asin).toUpperCase() : "";
  }
  function paint(force) {
    var box = document.getElementById("spapiInventoryTable_cards"); if (!box) return;
    var a = acct(); load(a); var m = W[a]; if (!m) return; var ci = col(box);
    box.querySelectorAll("tr[data-sku]").forEach(function (tr) {
      var td = tr.children[ci]; if (!td) return; var old = td.querySelector(".aw-pill"); if (old && !force) return;
      var asin = asinOf(tr); if (!asin || !(asin in m)) { old && old.remove(); return; }
      var g = m[asin], h = g ? '<span class="aw-pill" title="Package weight on the Amazon listing">⚖ ' + fmt(g) + "</span>" : '<span class="aw-pill none" title="Amazon has no weight on this listing">⚖ not on Amazon</span>';
      if (old) old.outerHTML = h; else { var sq = td.querySelector(".sq-wrap"); sq ? sq.insertAdjacentHTML("beforebegin", h) : td.insertAdjacentHTML("beforeend", h); }
    });
  }
  var st = document.createElement("style");
  st.textContent = "#spapiInventoryTable_cards .aw-pill{display:inline-flex;align-items:center;margin:6px 0 0;padding:2px 8px;border-radius:999px;font:600 11px Inter,system-ui,sans-serif;color:#0F1E35;background:#F3EAD3;border:1px solid #E3C47A}" +
    "#spapiInventoryTable_cards .aw-pill.none{color:#98A2B3;background:#F2F4F7;border-color:#E4E7EC;font-weight:500}";
  document.head.appendChild(st);
  setInterval(function () { paint(false); }, 1500);
} catch (e) { console.warn("Amazon weight block", e); } })();

/* ===== Premium Inventory table (owner 5 Dec 2026, "properly aligned and managed like big brands"): design layer only, 0 Firebase.
   Fixed column widths, top-aligned cells, joined input+button controls (Price / MAX / MRP / Manual), uniform pills, aligned GST & HSN grid.
   Scoped to #spapiInventoryTable_cards. Keep this block (before the ULTRA skin, which stays last). ===== */
(function () { try {
  var T = "#spapiInventoryTable_cards", B = "1px solid #DCD6C8";
  var W = [24, 10, 8, 6.5, 11, 8.5, 10, 8.5, 16];
  var css = W.map(function (w, i) { return T + " .sp-tbl th:nth-child(" + (i + 1) + "){width:" + w + "%!important}"; }).join("") +
  T + " .sp-tbl th:nth-child(10){width:44px!important}" +
  T + " .sp-tbl{table-layout:fixed!important;width:100%!important;min-width:1380px;border-collapse:separate!important;border-spacing:0!important}" +
  T + " .sp-tbl thead th{background:#FAF8F3!important;color:#64748B!important;font:600 10.5px/1 Inter,system-ui,sans-serif!important;letter-spacing:.08em!important;text-transform:uppercase;padding:13px 14px!important;border-bottom:1px solid #E7E2D6!important;white-space:nowrap;position:sticky;top:0;z-index:2}" +
  T + " .sp-tbl tbody td{vertical-align:top!important;padding:16px 14px!important;border-bottom:1px solid #EFEBE2!important;font-size:12.5px;line-height:1.45;overflow:hidden}" +
  T + " .sp-tbl tbody tr:hover td{background:#FCFAF5!important}" +
  T + " .pcell{display:flex!important;gap:12px!important;align-items:flex-start!important}" +
  T + " .pthumb{flex:0 0 48px!important;width:48px!important;height:48px!important;border:1px solid #ECE7DC!important;border-radius:10px!important;background:#fff!important;padding:3px;display:flex;align-items:center;justify-content:center;overflow:hidden}" +
  T + " .pthumb img{max-width:100%!important;max-height:100%!important;object-fit:contain!important}" +
  T + " .pinfo{min-width:0}" +
  T + " .t-name{font-weight:600!important;color:#0F1B33!important;font-size:13px!important;line-height:1.4!important;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-bottom:6px}" +
  T + " .id-line{display:flex!important;gap:6px;align-items:baseline;font-size:11px!important;line-height:1.55!important;color:#475569}" +
  T + " .id-k{flex:0 0 34px;color:#94A3B8;font-size:9.5px;font-weight:600;letter-spacing:.06em;text-transform:uppercase}" +
  T + " .id-line .t-mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace!important;font-size:11px!important;color:#334155!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
  T + " .lst-date{margin-top:5px;font-size:10.5px!important;color:#94A3B8!important}" +
  T + " .match-btn{display:block!important;text-align:left!important;width:100%;padding:0!important;background:none!important;border:0!important;font-size:12px!important;line-height:1.4!important;white-space:normal!important}" +
  T + " .match-btn>*{display:-webkit-box!important;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}" +
  T + " .pill{display:inline-flex!important;align-items:center;height:22px!important;padding:0 9px!important;border-radius:999px!important;font-size:11px!important;font-weight:600!important;line-height:1!important;white-space:nowrap;border:0!important}" +
  T + " .pill.good," + T + " .pill.ok{background:#E8F5EE!important;color:#147A47!important}" +
  T + " .pill.bad{background:#FDECEC!important;color:#B42318!important}" +
  T + " .pill.warn{background:#FFF4E0!important;color:#A15C00!important}" +
  T + " .pill.na{background:#F1F3F6!important;color:#667085!important}" +
  T + " td>.num:first-child{font-size:14px!important;font-weight:700!important;color:#0F1B33!important;margin-bottom:8px}" +
  T + " .edit-row{display:flex!important;align-items:center!important;gap:0!important;margin-top:6px!important;flex-wrap:nowrap!important}" +
  T + " .edit-row .lbl{flex:0 0 34px;font-size:9.5px!important;font-weight:600;letter-spacing:.06em;color:#94A3B8!important;text-transform:uppercase}" +
  T + " td:nth-child(5)>.edit-row::before{content:'SELL';flex:0 0 34px;font-size:9.5px;font-weight:600;letter-spacing:.06em;color:#94A3B8}" +
  T + " .tbl-input," + T + " .tbl-select{height:30px!important;min-width:0!important;width:100%!important;flex:1 1 auto;border:" + B + "!important;border-right:0!important;border-radius:8px 0 0 8px!important;padding:0 9px!important;font-size:12px!important;background:#fff!important;box-shadow:none!important;color:#0F1B33}" +
  T + " .tbl-input:focus," + T + " .tbl-select:focus{outline:0;border-color:#C9A227!important;box-shadow:0 0 0 3px rgba(201,162,39,.15)!important}" +
  T + " .tbl-input:last-child{border-right:" + B + "!important;border-radius:8px!important}" +
  T + " .tbl-push{flex:0 0 auto;height:30px!important;padding:0 11px!important;border:1px solid #0F1B33!important;background:#0F1B33!important;color:#fff!important;border-radius:0 8px 8px 0!important;font-size:11.5px!important;font-weight:600!important;cursor:pointer;margin:0!important}" +
  T + " .tbl-push:hover{background:#1E2F55!important}" +
  T + " .mq-wrap{margin-top:6px!important}" +
  T + " .mq-row .tbl-push{background:#fff!important;color:#0F1B33!important;border-color:#DCD6C8!important}" +
  T + " .t-sub{font-size:11px!important;color:#667085!important;line-height:1.45!important;margin-top:5px}" +
  T + " td:nth-child(7){font-size:11.5px}" +
  T + " td:nth-child(7)>*{margin-bottom:4px}" +
  T + " .tx-grid{display:grid!important;grid-template-columns:34px 1fr 1fr 16px!important;column-gap:8px!important;row-gap:5px!important;align-items:center}" +
  T + " .tx-h{font-size:9.5px!important;font-weight:600;letter-spacing:.06em;color:#94A3B8!important;text-transform:uppercase}" +
  T + " .tx-l{font-size:10px!important;font-weight:600;color:#94A3B8!important;letter-spacing:.04em}" +
  T + " .tx-v{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11.5px!important;color:#0F1B33}" +
  T + " .tx-act{margin-top:8px;font-size:11px}" +
  T + " .tx-man summary{font-size:11px;color:#8A6D12;cursor:pointer;margin-top:4px}" +
  /* TIDY (owner 27 Dec 2026, "still not that much organised"): robot notes in the Buy Box cell = small card, 2 lines (hover = full),
     weight pill on the same line as the stock pill, even spacing in the Amazon stock cell. */
  T + " .rl{display:block!important;margin-top:8px!important;padding:6px 9px!important;border-radius:8px!important;font-size:11px!important;line-height:1.4!important;max-width:100%!important}" +
  T + " .rl i{display:none!important}" +
  T + " .rl span{display:-webkit-box!important;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-top:2px;font-weight:400;opacity:.9}" +
  T + " .rl:hover span{display:block!important;-webkit-line-clamp:unset}" +
  T + " .aw-pill{margin:0 0 0 6px!important;vertical-align:middle;height:22px;box-sizing:border-box}" +
  T + " .sq-wrap{margin-top:10px!important}" +
  T + " .sp-tbl tbody td{padding:14px 14px!important}";
  var s = document.getElementById("aikmInvPremCss");
  if (!s) { s = document.createElement("style"); s.id = "aikmInvPremCss"; }
  s.textContent = css; (document.head || document.documentElement).appendChild(s);
} catch (e) { console.warn("inv premium", e); } })();

/* ===== DO NOT REMOVE — SIMPLE HEADER MENUS (owner 15 Dec 2026, "menu too complicated for my employees - category wise, minimal";
   same day: "not liking dropdowns, make them VISIBLE"). The header buttons are MOVED (by id, own click handlers stay) into 3 VISIBLE
   groups in the header row, each with a small label: LIST (Add ASIN, New listing, Approved brands) · FIX (Needs attention, Fix costs,
   In loss, Auto map, No orders) · PRICES & ROBOT (Price suggestions, Robot changes, Robot status). Group container class = "smn-p"
   (the Premium header menu block leaves buttons inside it alone). New header buttons: add their id to MENUS. Design only, 0 Firebase.
   Keep this block BEFORE the ultra skin. ===== */
(function () {
  if (window.__aikmSimpleMenu) return; window.__aikmSimpleMenu = 1;
  var MENUS = [
    { k: "today", t: "Today", ids: ["gpOpen"] },   /* owner 26 Dec 2026: Today's plan */
    { k: "list", t: "List", ids: ["aaOpen", "nlOpen", "moqOpen", "sxOpen", "baOpen"] },
    { k: "fix", t: "Fix", ids: ["lsOpen", "cfOpen", "llOpen", "amOpen", "noOpen"] },
    { k: "price", t: "Prices & robot", ids: ["psOpen", "lrOpen", "rsOpen"] }
  ];
  var G = "html body .ap-top .ap-act .smn-p";
  var css = document.createElement("style"); css.id = "aikmSmnCss";
  css.textContent =
    G + "{display:inline-flex;align-items:center;gap:2px;padding:3px 4px 3px 10px;border-radius:12px;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.08);flex:none}" +
    G + ">.smn-l{font:600 10px Inter,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#C9A24B;margin-right:6px;white-space:nowrap}" +
    G + ">button{all:unset!important;box-sizing:border-box!important;cursor:pointer!important;height:32px!important;padding:0 10px!important;border-radius:8px!important;display:inline-flex!important;align-items:center!important;gap:6px!important;" +
      "font:500 13px Inter,sans-serif!important;color:rgba(255,255,255,.85)!important;white-space:nowrap!important;background:transparent!important;border:0!important;box-shadow:none!important;transform:none!important;margin:0!important;position:relative!important}" +
    G + ">button::before," + G + ">button::after{display:none!important}" +
    G + ">button:hover{background:rgba(255,255,255,.10)!important;color:#fff!important}" +
    G + ">button .ap-ic," + G + ">button>svg{color:#E3C47A!important;display:inline-flex;width:15px;height:15px;flex:none}" +
    G + ">button .ap-ic svg{width:15px;height:15px}" +
    G + ">button#llOpen," + G + ">button#cfOpen," + G + ">button#lsOpen," + G + ">button#noOpen," + G + ">button#amOpen," + G + ">button#rsOpen," + G + ">button#baOpen," + G + ">button#atOpen{background:transparent!important;color:rgba(255,255,255,.85)!important;border:0!important;box-shadow:none!important}" +
    G + ">button#llOpen:hover," + G + ">button#cfOpen:hover," + G + ">button#lsOpen:hover," + G + ">button#noOpen:hover," + G + ">button#amOpen:hover," + G + ">button#rsOpen:hover," + G + ">button#baOpen:hover," + G + ">button#atOpen:hover{background:rgba(255,255,255,.10)!important;color:#fff!important}" +
    G + ">button span.smn-lbl{all:unset!important;font:inherit!important;color:inherit!important}" +
    G + ">button b," + G + ">button span:not(.ap-ic):not(.smn-lbl){all:unset!important;min-width:18px;height:18px;padding:0 6px!important;border-radius:9px!important;background:rgba(201,162,75,.25)!important;color:#F0D795!important;font:700 11px Inter,sans-serif!important;display:inline-flex!important;align-items:center;justify-content:center;box-sizing:border-box}" +
    G + ">button#cfOpen b," + G + ">button#llOpen b," + G + ">button#cfOpen span:not(.ap-ic):not(.smn-lbl):not(.aks-t)," + G + ">button#llOpen span:not(.ap-ic):not(.smn-lbl):not(.aks-t){background:#E5484D!important;color:#fff!important}" +
    G + ">button#aaOpen{background:linear-gradient(135deg,#F0D795,#C9A24B 52%,#A88232)!important;color:#0F1E35!important;font-weight:600!important}" +
    G + ">button#aaOpen .ap-ic{color:#0F1E35!important}" +
    "html body .ap-top .ap-act .ap-act-in{flex-wrap:wrap!important;row-gap:8px!important}" +
    "html body #rlOpen,html body #atOpen{display:none!important}" +   /* owner 15 Dec 2026: Robot changes is inside Robot status; Approved brands removed */
    "@media (max-width:1500px){" + G + ">button{padding:0 8px!important;font-size:12.5px!important}}";
  function tick() {
    var row = document.querySelector(".ap-act-in"); if (!row) return;
    if (!document.getElementById("aikmSmnCss")) document.head.appendChild(css);
    var before = row.querySelector(".ap-tsearch") || row.querySelector(".ap-act-sp") || null;
    MENUS.forEach(function (M) {
      var g = document.getElementById("smnp_" + M.k);
      if (!g) { g = document.createElement("div"); g.className = "smn-p"; g.id = "smnp_" + M.k; g.innerHTML = '<span class="smn-l">' + M.t + '</span>'; }
      if (g.parentNode !== row) row.insertBefore(g, before);
      var want = M.ids.map(function (i) { return document.getElementById(i); }).filter(Boolean);
      var have = [].slice.call(g.querySelectorAll(":scope>button"));
      if (want.length !== have.length || want.some(function (x, i) { return have[i] !== x; })) want.forEach(function (x) { g.appendChild(x); });
      want.forEach(function (x) { [].forEach.call(x.querySelectorAll(":scope>span:not(.ap-ic):not(.smn-lbl)"), function (sp) { if (/[a-z]{3}/i.test(sp.textContent)) sp.className = (sp.className ? sp.className + " " : "") + "smn-lbl"; }); });
    });
  }
  setInterval(tick, 700); tick();
})();

/* ===== DO NOT REMOVE — MERGED TABS (owner 15 Dec 2026, "if any duplicate or same functionality is here merge or remove").
   7 tabs -> 5: "Buy Box lost · top sellers" (#bblTab) lives INSIDE Competitor Pricing, "OMS inventory" (#omiTab) lives INSIDE Central inventory.
   The old tab buttons are hidden (kept - their panels still work); a small switch at the top of each panel moves between the two views, and
   the visible parent tab stays underlined. Header "Needs attention" (#atOpen) is hidden: its lists = Buy Box lost chips (Robot can win / Map cost /
   Win = loss / Not selling) + Auto map. Design only, 0 Firebase. Keep this block BEFORE the ultra skin. ===== */
(function () {
  if (window.__aikmMergedTabs) return; window.__aikmMergedTabs = 1;
  var PAIRS = [
    { main: "pricing", sub: "bblost", hide: "bblTab", a: "All listings", b: "Buy Box lost · top sellers" },
    { main: "centralinv", sub: "omsinv", hide: "omiTab", a: "Central inventory", b: "OMS Guru stock push" }
  ];
  var css = document.createElement("style"); css.id = "aikmMergeCss";
  css.textContent = "html body #bblTab,html body #omiTab{display:none!important}" +
    ".mg-sw{display:flex;gap:6px;align-items:center;margin:0 0 14px;padding:0}" +
    ".mg-sw button{all:unset;box-sizing:border-box;cursor:pointer;height:36px;min-width:190px;padding:0 16px;border-radius:9px;background:#fff;border:1.33px solid #E7E1D3;" +
      "font:600 12.5px Inter,sans-serif;color:#0F1E35;white-space:nowrap;display:inline-flex;gap:8px;align-items:center;justify-content:center;box-shadow:0 1px 2px rgba(15,30,53,.04);transition:background .15s,border-color .15s}" +
    ".mg-sw button:hover{border-color:#C9A24B;background:#FFFCF5}" +
    ".mg-sw button.on{background:#0F1E35;border-color:#0F1E35;color:#fff;box-shadow:0 2px 6px rgba(15,30,53,.18)}" +
    ".mg-sw button i{font-style:normal;font:700 11px Inter,sans-serif;min-width:20px;height:20px;padding:0 7px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;background:#F4EEDF;color:#0F1E35;box-sizing:border-box}" +
    ".mg-sw button.on i{background:#C9A24B;color:#0F1E35}";
  function tabBtn(r) { return document.querySelector('#spapiRtabbar [data-spapi-r="' + r + '"]'); }
  function panel(r) { return document.getElementById("spapiRpanel-" + r); }
  function cnt(btn) { var m = btn && btn.textContent.match(/(\d[\d,]*)\s*$/); return m ? m[1] : ""; }
  function tick() {
    if (!document.getElementById("spapiRtabbar")) return;
    if (!document.getElementById("aikmMergeCss")) document.head.appendChild(css);
    PAIRS.forEach(function (P) {
      var bm = tabBtn(P.main), bs = tabBtn(P.sub); if (!bm || !bs) return;
      var subOn = bs.classList.contains("active");
      if (subOn && !bm.classList.contains("active")) bm.classList.add("active");
      [P.main, P.sub].forEach(function (r) {
        var pn = panel(r); if (!pn) return;
        var sw = pn.querySelector(":scope>.mg-sw");
        if (!sw) { sw = document.createElement("div"); sw.className = "mg-sw"; pn.insertBefore(sw, pn.firstChild);
          sw.addEventListener("click", function (e) { if (e.target.closest("button[data-cs]")) { if (typeof window.aikmCompSellers === "function") window.aikmCompSellers(); return; }
            var x = e.target.closest("button[data-go]"); if (!x) return;
            var t = tabBtn(x.dataset.go); if (t) { t.click(); if (x.dataset.go === P.main) bs.classList.remove("active"); setTimeout(tick, 50); } }); }
        if (pn.firstChild !== sw) pn.insertBefore(sw, pn.firstChild);
        var c = cnt(bs), h = '<button type="button" data-go="' + P.main + '"' + (subOn ? "" : ' class="on"') + ">" + P.a + "</button>" +
          '<button type="button" data-go="' + P.sub + '"' + (subOn ? ' class="on"' : "") + ">" + P.b + (c ? " <i>" + c + "</i>" : "") + "</button>" +
          (P.main === "pricing" ? '<button type="button" data-cs="1">Competitor sellers' + (window.__csN ? " <i>" + window.__csN + "</i>" : "") + "</button>" : "");   /* owner 19 Dec 2026 - console/competitor-sellers.js */
        if (sw.innerHTML !== h) sw.innerHTML = h;
      });
    });
  }
  setInterval(tick, 600); tick();
  setInterval(function () { try { if (typeof window.aikmCompSellersCount === "function") window.__csN = window.aikmCompSellersCount() || ""; } catch (e) {} }, 15000);
})();

/* ===== DO NOT REMOVE — loads "MOQ file" (console/moq-file.js, owner 19 Dec 2026) ===== */
(function () { try { if (document.getElementById("aikmMoqJs")) return;
  function add(ref) { if (document.getElementById("aikmMoqJs")) return; var s = document.createElement("script"); s.id = "aikmMoqJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/moq-file.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/moq-file.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/moq-file.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads "Competitor sellers" (console/competitor-sellers.js, owner 19 Dec 2026) ===== */
(function () { try { if (document.getElementById("aikmCompSellersJs")) return;
  function add(ref) { if (document.getElementById("aikmCompSellersJs")) return; var s = document.createElement("script"); s.id = "aikmCompSellersJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/competitor-sellers.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/competitor-sellers.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/competitor-sellers.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads "Seller ASINs" (console/seller-asins.js, owner 23 Dec 2026) ===== */
(function () { try { if (document.getElementById("aikmSellerAsinsJs")) return;
  function add(ref) { if (document.getElementById("aikmSellerAsinsJs")) return; var s = document.createElement("script"); s.id = "aikmSellerAsinsJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/seller-asins.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/seller-asins.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/seller-asins.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads price box + live profit on Competitor Pricing (console/price-edit.js, owner 19 Dec 2026) ===== */
(function () { try { if (document.getElementById("aikmPriceEditJs")) return;
  function add(ref) { if (document.getElementById("aikmPriceEditJs")) return; var s = document.createElement("script"); s.id = "aikmPriceEditJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/price-edit.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/price-edit.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/price-edit.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads Approved brands (CHECK ONLY, console/brand-approval.js, owner 20 Dec 2026) (console/brand-approval.js, owner 19 Dec 2026) ===== */
(function () { try { if (document.getElementById("aikmBrandApprovalJs")) return;
  function add(ref) { if (document.getElementById("aikmBrandApprovalJs")) return; var s = document.createElement("script"); s.id = "aikmBrandApprovalJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/brand-approval.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/brand-approval.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/brand-approval.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads the LEFT SIDE MENU (console/side-menu.js, owner 19 Dec 2026) (console/side-menu.js, owner 19 Dec 2026) ===== */
(function () { try { if (document.getElementById("aikmSideMenuJs")) return;
  function add(ref) { if (document.getElementById("aikmSideMenuJs")) return; var s = document.createElement("script"); s.id = "aikmSideMenuJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/side-menu.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/side-menu.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/side-menu.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — LIST ON WHICH ACCOUNT (owner 19 Dec 2026, "option to select in which account we need to list it; if not selected,
   list to the default account like now"). A row of account chips at the top of the Add ASIN window. Nothing picked = the account open on the
   page (old behaviour). Both Add ASIN write paths (name search "List selected" + the ASIN / barcode box) use window.aikmListAcct() for the
   doc id + `account`. The pick resets when the window closes or the page account changes. Design + 1 field, 0 extra Firebase. ===== */
(function () {
  if (window.__aikmListAcct) return; window.__aikmListAcct = 1;
  var sel = "", lastPage = null;
  var cur = function () { try { return spapiCurrentAccount; } catch (e) { return ""; } };
  var accts = function () { try { return (SPAPI_ACCOUNTS || []).map(function (a) { return { l: a.label, n: a.name }; }); } catch (e) { return []; } };
  var nameOf = function (l) { var a = accts().find(function (x) { return x.l === l; }); return a ? a.n : l; };
  window.aikmListAcct = function () { return sel || cur(); };
  window.aikmListAcctName = function () { return nameOf(window.aikmListAcct()); };
  var css = document.createElement("style"); css.id = "aikmListAcctCss";
  css.textContent =
    "#aaAcctRow{display:flex;align-items:center;flex-wrap:wrap;gap:6px;padding:10px 22px;border-bottom:1px solid #F0ECE2;background:#fff}" +
    "#aaAcctRow .la-l{font:600 10.5px Inter,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8B909B;margin-right:4px}" +
    "#aaAcctRow button{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border-radius:15px;border:1px solid #E7E1D3;background:#FBF9F4;font:600 12px Inter,sans-serif;color:#4A5468}" +
    "#aaAcctRow button:hover{border-color:#C9A24B}" +
    "#aaAcctRow button.on{background:#0F1E35;border-color:#0F1E35;color:#fff}" +
    "#aaAcctRow button .d{width:7px;height:7px;border-radius:50%;background:#C4C7CE}#aaAcctRow button.on .d{background:#4ADE80}" +
    "#aaAcctRow button .t{font-weight:500;opacity:.7;font-size:11px}" +
    "#aaAcctRow .la-w{flex-basis:100%;margin-top:4px;font:600 12px Inter,sans-serif;color:#A86A12;background:#FBF1DF;border:1px solid #F1D9A8;border-radius:8px;padding:6px 10px}";
  function draw(row) {
    var c = cur(), now = window.aikmListAcct();
    row.innerHTML = '<span class="la-l" title="Default account. Each ASIN can also pick its own account in the List on column.">Default account</span>' + accts().map(function (a) {
      return '<button type="button" data-la="' + a.l + '" class="' + (a.l === now ? "on" : "") + '"><span class="d"></span>' + a.n + (a.l === c ? ' <span class="t">(open)</span>' : "") + "</button>"; }).join("") +
      (sel && sel !== c ? '<div class="la-w">⚠ Will be listed on <b>' + nameOf(sel) + "</b>, not on the open account (" + nameOf(c) + "). Its request shows in that account's Add ASIN list.</div>" : "");
  }
  function tick() {
    var ov = document.getElementById("aaOv"), box = ov && ov.querySelector(".aa-box"), head = box && box.querySelector(".aa-head");
    if (!head) return;
    if (!document.getElementById("aikmListAcctCss")) document.head.appendChild(css);
    var open = ov.style.display === "flex" || getComputedStyle(ov).display !== "none";
    if (cur() !== lastPage || !open) { if (sel) sel = ""; lastPage = cur(); }
    var row = document.getElementById("aaAcctRow");
    if (!row) { row = document.createElement("div"); row.id = "aaAcctRow";
      row.addEventListener("click", function (e) { var b = e.target.closest("[data-la]"); if (!b) return; sel = b.getAttribute("data-la") === cur() ? "" : b.getAttribute("data-la"); draw(row); try { window.dispatchEvent(new Event("aikm-listacct")); } catch (x) {} }); }
    if (row.previousElementSibling !== head) head.parentNode.insertBefore(row, head.nextSibling);
    var key = cur() + "|" + sel + "|" + accts().length; if (row.dataset.k !== key) { row.dataset.k = key; draw(row); }
  }
  setInterval(tick, 800);
})();

/* ===== ULTRA PREMIUM SKIN (owner 4-5 Dec 2026, "ultra premium like a big-brand SaaS" - owner picked look B). Design layer only:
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
  "html body .ap-kt{padding:14px 16px 14px;display:flex;flex-direction:column;justify-content:space-between;min-height:0}" +
  "html body .ap-kt-d{display:none}" +
  "html body .ap-kt-l{font:600 10.5px 'Inter',sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#6B7280}" +
  "html body .ap-kt-n{font-size:30px;margin-top:8px}" +
  "html body .ap-bar{display:block}" +
  "html body .ap-bar .rtabbar{display:flex;width:100%;box-sizing:border-box;padding:0 10px;gap:2px;border-radius:14px}" +
  "html body .ap-bar .rtabbtn{padding:15px 14px 13px;border-radius:0;border-bottom:2px solid transparent;background:transparent!important;box-shadow:none!important;color:#5B6372}" +
  "html body .ap-bar .rtabbtn:hover{color:" + NV + ";border-bottom-color:#E6D9B6}" +
  "html body .ap-bar .rtabbtn.active{color:" + NV + ";font-weight:600;border-bottom-color:" + G + "}" +
  "html body .ap-bar .rtabbtn.active i{color:" + G + "}" +
  "html body .ap-bar .rtabbtn.active .rtab-count{background:" + NV + ";color:#fff}" +
  /* ---------- chosen look B (owner 5 Dec 2026): stat-strip KPI panel + borderless dark menu ---------- */
  "html body .ap-kgroup{padding:0!important;overflow:hidden} html body .ap-kgroup-h{padding:16px 22px 4px;margin:0!important} html body .ap-ktiles{gap:0!important} html body .ap-kt{border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;transform:none!important;padding:10px 22px 20px!important;border-left:1px solid #EFEAE0!important} html body .ap-ktiles .ap-kt:first-child{border-left:0!important} html body .ap-kt::before{display:none} html body .ap-kt:hover{background:#FBF9F4!important} html body .ap-kt.on{background:#FBF4E4!important;box-shadow:inset 0 -2px 0 #C9A24B!important} html body .ap-kt-d{display:inline-block!important;width:7px;height:7px;box-shadow:none!important;background:var(--kt)!important} html body .ap-kt-l{gap:8px} html body .ap-kt-n{font-size:32px!important;margin-top:10px!important;font-weight:600} html body .ap-act .ap-act-in>button{background:transparent!important;border-color:transparent!important;color:rgba(255,255,255,.78)!important} html body .ap-act .ap-act-in>button:hover{background:rgba(255,255,255,.08)!important;border-color:rgba(255,255,255,.10)!important;color:#fff!important;transform:none!important;box-shadow:none!important} html body .ap-act .ap-act-in>#aaOpen{background:linear-gradient(135deg,#F0D795,#C9A24B 52%,#A88232)!important;color:#0F1E35!important} html body .ap-act .ap-act-in>#ahPill{border-color:rgba(255,255,255,.12)!important} html body .ap-act .ap-act-in>#llOpen{background:transparent!important;border-color:transparent!important;color:rgba(255,255,255,.78)!important} html body .ap-act .ap-act-in>#llOpen:hover{background:rgba(255,255,255,.08)!important;border-color:rgba(255,255,255,.10)!important;color:#fff!important}" +
  "@media(max-width:1100px){html body .ap-kt-n{font-size:23px}}" +
  "@media(max-width:760px){html body .ap-top-in{padding:12px 16px}html body .ap-act{padding:0 16px 12px}html body .ap-main{padding:16px}html body .ap-act .ap-tsearch{min-width:220px}}";
  function addCss() { var s = document.getElementById("aikmUltraCss"); if (!s) { s = document.createElement("style"); s.id = "aikmUltraCss"; s.textContent = css; }
    if (document.head.lastElementChild !== s) document.head.appendChild(s); }
  addCss(); var k = 0, iv = setInterval(function () { addCss(); if (++k > 40) clearInterval(iv); }, 500);   // stay the last style while other blocks load
  /* emoji -> line icons on "In loss" / "No orders" */
  var SV = function (p) { return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + "</svg>"; };
  var IC = { lsOpen: SV('<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M12 8v5M12 16h.01"/>'), llOpen: SV('<path d="M3 7l6 6 4-4 8 8"/><path d="M21 10v7h-7"/>'), noOpen: SV('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>') };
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
    "ti-stack-2": '<path d="M12 4L4 8l8 4 8-4-8-4"/><path d="M4 12l8 4 8-4M4 16l8 4 8-4"/>',
    "ti-currency-rupee": '<path d="M7 4h11M7 9h11M13 21L7 14h3a5 5 0 0 0 0-10"/>' };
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

/* ===== DO NOT REMOVE — loads keyboard moves in every table (console/keyboard-nav.js, owner 26 Dec 2026: Up / Down keys, Space ticks).
   Keep this block when replacing this file. ===== */
(function () { try { if (document.getElementById("aikmKeyNavJs")) return;
  function add(ref) { if (document.getElementById("aikmKeyNavJs")) return; var s = document.createElement("script"); s.id = "aikmKeyNavJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/keyboard-nav.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/keyboard-nav.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/keyboard-nav.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads "Vendor has stock" marks (console/vendor-stock.js, owner 26 Dec 2026: LOTS out of stock but another vendor supplies it -
   robots must not set it to 0). Keep this block when replacing this file. ===== */
(function () { try { if (document.getElementById("aikmVendorStockJs")) return;
  function add(ref) { if (document.getElementById("aikmVendorStockJs")) return; var s = document.createElement("script"); s.id = "aikmVendorStockJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/vendor-stock.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/vendor-stock.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/vendor-stock.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads the simple stock control (console/stock-control.js, owner 26 Dec 2026: Auto / Always live / Stop selling per product;
   PREVIEW only via ?stockctl=1 until the owner switches it on). Keep this block when replacing this file. ===== */
(function () { try { if (document.getElementById("aikmStockCtlJs")) return;
  function add(ref) { if (document.getElementById("aikmStockCtlJs")) return; var s = document.createElement("script"); s.id = "aikmStockCtlJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/stock-control.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/stock-control.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/stock-control.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads Move listing to another account (console/move-listing.js, owner 1 Jan 2027). Keep this block when replacing this file. ===== */
(function () { try { if (document.getElementById("aikmMoveJs")) return;
  function add(ref) { if (document.getElementById("aikmMoveJs")) return; var s = document.createElement("script"); s.id = "aikmMoveJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/move-listing.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/move-listing.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/move-listing.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads the Low stock pop-up (console/low-stock.js, owner 29 Dec 2026: pop-up when Amazon stock goes below 5).
   Keep this block when replacing this file. ===== */
(function () { try { if (document.getElementById("aikmLowStockJs")) return;
  function add(ref) { if (document.getElementById("aikmLowStockJs")) return; var s = document.createElement("script"); s.id = "aikmLowStockJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/low-stock.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/low-stock.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/low-stock.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads "Today's plan" (console/growth-plan.js, owner 26 Dec 2026: ready actions for all accounts, approve with one click).
   Keep this block when replacing this file. ===== */
(function () { try { if (document.getElementById("aikmGrowthPlanJs")) return;
  function add(ref) { if (document.getElementById("aikmGrowthPlanJs")) return; var s = document.createElement("script"); s.id = "aikmGrowthPlanJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/growth-plan.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/growth-plan.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/growth-plan.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads "open menu items + tabs in a NEW browser tab" (console/new-tab.js, owner 26 Dec 2026). Keep this block when replacing this file. ===== */
(function () { try { if (document.getElementById("aikmNewTabJs")) return;
  function add(ref) { if (document.getElementById("aikmNewTabJs")) return; var s = document.createElement("script"); s.id = "aikmNewTabJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/new-tab.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/new-tab.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/new-tab.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== Empty toolbar row removed (owner 26 Dec 2026, "remove this blank space" - Orders showed a 60 px row holding only
   "21,697 orders · 7,945 pending/cancelled hidden" since the search box moved to the top). A .ap-tools row whose ONLY visible item is the
   count gets class ap-onlycnt (hidden); the count text is shown at the right end of the tab bar (top menu) or as a slim line (side menu).
   Rows with any button / filter are untouched. Design only, 0 Firebase. Keep this block. ===== */
(function () { try {
  if (window.__aikmOnlyCnt) return; window.__aikmOnlyCnt = 1;
  var st = document.createElement("style");
  st.textContent = ".ap-main .ap-tools.ap-onlycnt{display:none!important}" +
    "#apTabCnt{margin-left:auto;align-self:center;padding:0 14px 0 10px;font:500 12px Inter,sans-serif;color:#8B909B;white-space:nowrap}" +
    ".ap-slimcnt{display:block;padding:6px 16px;font:500 11.5px Inter,sans-serif;color:#8B909B;text-align:right;border-bottom:1px solid var(--line-2,#EEF0F3)}";
  document.head.appendChild(st);
  function vis(el) { return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length); }
  /* a child counts only if it is a real control or shows text (empty spacers / hidden helpers / separators do not) */
  function useful(c) {
    /* a display:contents wrapper (Competitor Pricing's bulk bar #bpBar: Copy / Drop / Excel) has no size of its own - judge its children (owner 2 Jan 2027, bulk Copy ASINs went missing) */
    try { if (getComputedStyle(c).display === "contents") return [].some.call(c.children, useful); } catch (e) {}
    if (!vis(c) || c.offsetWidth < 3) return false;
    if (/^(BUTTON|INPUT|SELECT|A|TEXTAREA)$/.test(c.tagName)) return true;
    var ctl = [].some.call(c.querySelectorAll("button,input,select,a,textarea"), function (x) { return vis(x) && x.offsetWidth > 2 && !x.closest(".ap-search"); });
    return ctl || /\S/.test(c.textContent || "");
  }
  function tick() {
    var bar = document.getElementById("spapiRtabbar");
    var sideMode = !!(bar && document.body.classList.contains("aks-on") && bar.closest(".ap-top"));
    var shown = "";
    document.querySelectorAll(".ap-main .ap-tools").forEach(function (t) {
      if (t.classList.contains("ap-gone")) return;
      var cnt = t.querySelector(":scope > .ap-count"); if (!cnt) { t.classList.remove("ap-onlycnt"); return; }
      var other = false;
      [].forEach.call(t.children, function (c) { if (c === cnt) return; if (c.classList.contains("ap-search")) return; if (useful(c)) other = true; });   /* Orders + Inventory keep their own search box (owner 26 Dec 2026) */
      var was = t.classList.contains("ap-onlycnt");
      if (other) { if (was) t.classList.remove("ap-onlycnt"); var s0 = t.previousElementSibling; if (s0 && s0.classList.contains("ap-slimcnt")) s0.remove(); return; }
      if (!was) t.classList.add("ap-onlycnt");
      var panelOn = vis(t.parentNode);
      var txt = cnt.textContent.trim();
      var slim = t.previousElementSibling && t.previousElementSibling.classList.contains("ap-slimcnt") ? t.previousElementSibling : null;
      if (sideMode || !bar) {
        if (!slim) { slim = document.createElement("div"); slim.className = "ap-slimcnt"; t.parentNode.insertBefore(slim, t); }
        if (slim.textContent !== txt) slim.textContent = txt;
      } else {
        if (slim) slim.remove();
        if (panelOn && txt) shown = txt;
      }
    });
    /* API errors pill -> top row next to "Synced" (top menu); back into the menu column in side-menu mode */
    var ah = document.getElementById("ahPill"), sy = document.querySelector(".ap-top .ap-sync"), inn = document.querySelector(".ap-act-in");
    if (ah && sy && inn) {
      var side = document.body.classList.contains("aks-on");
      if (!side && ah.parentNode !== sy) sy.insertBefore(ah, sy.firstChild);
      else if (side && ah.parentNode !== inn) inn.appendChild(ah);
    }
    var tc = document.getElementById("apTabCnt");
    if (bar && !sideMode && shown) {
      if (!tc) { tc = document.createElement("span"); tc.id = "apTabCnt"; }
      if (tc.parentNode !== bar) bar.appendChild(tc);
      if (tc.textContent !== shown) tc.textContent = shown;
    } else if (tc) tc.remove();
  }
  setInterval(tick, 800); tick();
} catch (e) {} })();

/* ===== EASY MENU WORDS + WIDE SEARCH (owner 26 Dec 2026, "search wider, not cropping on small screen; menu compact and easily understood -
   employees are 12th pass"). Header group buttons get short plain-English names + a one-line tooltip saying what each does (ids, clicks and
   count badges unchanged; trailing numbers in the text are kept). Group titles: ADD · FIX · PRICE. The menu row wraps; the search box takes the
   rest of the row (min 280 px) and drops to its own full line on small screens instead of being cut. Same names in the side menu. Keep this block.
   Design only, 0 Firebase. ===== */
(function () { try {
  if (window.__aikmEasyMenu) return; window.__aikmEasyMenu = 1;
  var NAMES = {
    gpOpen: ["Today's plan", "The few actions that raise sales and profit today - approve with one click"],
    aaOpen: ["Add product", "List a product on Amazon (ASIN, barcode or name)"],
    nlOpen: ["New product", "Create a product that is not on Amazon yet"],
    moqOpen: ["Min. qty file", "Make the minimum order quantity file for Amazon"],
    sxOpen: ["Check seller", "See all products of another seller or brand"],
    baOpen: ["Allowed brands", "Brands this account is allowed to sell"],
    cfOpen: ["Wrong cost", "Products whose purchase cost looks wrong - fix them"],
    llOpen: ["Loss items", "Products selling below cost - raise the price"],
    amOpen: ["Match products", "Link Amazon products with LOTS / vendor products"],
    lsOpen: ["Low stock", "Products with Amazon stock below 5 - all accounts"],
    noOpen: ["No sale 15 days", "In stock but no order in 15 days"],
    psOpen: ["Price tips", "Robot's suggested prices"],
    lrOpen: ["Price raised", "Prices the robot raised after a loss order"],
    rsOpen: ["Robot work", "What the robot did and what is waiting"]
  };
  var GROUPS = { smnp_list: "Add", smnp_fix: "Fix", smnp_price: "Price" };
  var st = document.createElement("style"); st.id = "aikmEasyMenuCss";
  st.textContent =
    "html body .ap-top .ap-act .ap-act-in.ap-act-in.ap-act-in{flex-wrap:wrap!important;overflow:visible!important;row-gap:8px!important}" +
    "html body .ap-top .ap-act .ap-act-in.ap-act-in>.ap-tsearch.ap-tsearch{flex:0 1 240px!important;min-width:190px!important;max-width:260px!important;width:auto!important;margin-left:auto!important}" +
    "html body #baOpen{display:none!important}" + /* owner 26 Dec 2026: Allowed brands removed from the menu (brand check in Add product stays) */
    "html body .ap-top .ap-sync #ahPill{all:unset;box-sizing:border-box;cursor:pointer;height:34px;padding:0 13px;border-radius:999px;display:inline-flex;align-items:center;gap:7px;white-space:nowrap;" +
      "font:500 12px Inter,sans-serif;color:rgba(255,255,255,.88);background:rgba(229,72,77,.14);border:1px solid rgba(229,72,77,.35)}" +
    "html body .ap-top .ap-sync #ahPill:hover{background:rgba(229,72,77,.24)}" +
    "html body .ap-top .ap-act .ap-act-in>.ap-tsearch input{min-width:0!important;width:100%!important}" +

    "html body .ap-top .ap-act .smn-p{gap:1px!important;padding:2px 3px 2px 8px!important}" +
    "html body .ap-top .ap-act .smn-p>button{padding:0 8px!important;height:30px!important;font-size:12.5px!important}";
  function label(b, txt) {
    var el = b.querySelector(":scope>.aks-t, :scope>.smn-lbl");
    if (el) { var cur = el.textContent, m = cur.match(/\s(\d[\d,]*)\s*$/); var want = txt + (m ? " " + m[1] : ""); if (cur !== want) el.textContent = want; return; }
    var tn = [].filter.call(b.childNodes, function (n) { return n.nodeType === 3 && /[a-z]/i.test(n.nodeValue); });
    if (!tn.length) return;
    var all = tn.map(function (n) { return n.nodeValue; }).join(" "), mm = all.match(/(\d[\d,]*)\s*$/);
    var w = " " + txt + (mm ? " · " + mm[1] : "") + " ";
    if (tn[0].nodeValue !== w) { tn[0].nodeValue = w; tn.slice(1).forEach(function (n) { n.remove(); }); }
  }
  function tick() {
    if (!document.getElementById("aikmEasyMenuCss")) document.head.appendChild(st);
    else if (st.nextElementSibling && st.parentNode === document.head && document.head.lastElementChild !== st && !st.dataset.moved) { document.head.appendChild(st); st.dataset.moved = "1"; }
    Object.keys(NAMES).forEach(function (id) { var b = document.getElementById(id); if (!b) return; label(b, NAMES[id][0]); if (b.title !== NAMES[id][1]) b.title = NAMES[id][1]; });
    Object.keys(GROUPS).forEach(function (id) { var g = document.getElementById(id); var l = g && g.querySelector(".smn-l"); if (l && l.textContent !== GROUPS[id]) l.textContent = GROUPS[id]; });
    var q = document.getElementById("apTopQ"); if (q && q.placeholder !== "Search product, ASIN, SKU or order ID") q.placeholder = "Search product, ASIN, SKU or order ID";
    /* the count text in the tab bar must sit at the far right (after Payments & Claims) */
    /* API errors pill -> top row next to "Synced" (top menu); back into the menu column in side-menu mode */
    var ah = document.getElementById("ahPill"), sy = document.querySelector(".ap-top .ap-sync"), inn = document.querySelector(".ap-act-in");
    if (ah && sy && inn) {
      var side = document.body.classList.contains("aks-on");
      if (!side && ah.parentNode !== sy) sy.insertBefore(ah, sy.firstChild);
      else if (side && ah.parentNode !== inn) inn.appendChild(ah);
    }
    var tc = document.getElementById("apTabCnt"); if (tc && tc.parentNode && tc.parentNode.lastElementChild !== tc) tc.parentNode.appendChild(tc);
  }
  setInterval(tick, 800); tick();
  setTimeout(function () { document.head.appendChild(st); }, 20000); /* stay after the ultra skin's late re-append */
} catch (e) {} })();


/* ===== Orders: Order date FIRST + search box in Orders and Inventory (owner 26 Dec 2026, "add order date in first column, and search
   button in order, inventory"). (1) After every Orders redraw the "Order date" cell of the header and of each row is moved to the front
   (rows marked data-dm so a cell is moved only once; rows with another cell count - detail rows - are left alone). Sorting / filters keep
   working (the header cell keeps its data-cm-k). (2) Orders + Inventory show their own search box again in their toolbar (the top search
   still types into it too). Design only, 0 Firebase. Keep this block. ===== */
(function () { try {
  if (window.__aikmOrdDate) return; window.__aikmOrdDate = 1;
  var ICON = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23C9A24B' stroke-width='2.2' stroke-linecap='round'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='m20 20-3.5-3.5'/%3E%3C/svg%3E\")";
  var st = document.createElement("style"); st.id = "aikmOrdSearchCss";
  st.textContent = "#spapiOrdersTable td.od-first,#spapiOrdersTable th.od-first{white-space:nowrap}";
  document.head.appendChild(st);

  function move() {
    var tb = document.getElementById("spapiOrdersTable"); if (!tb) return;
    var hr = tb.tHead && tb.tHead.rows[0]; if (!hr) return;
    if (!hr.dataset.dm) {
      var cells = [].slice.call(hr.cells), idx = -1;
      cells.forEach(function (c, i) { if (c.getAttribute("data-cm-k") === "date") idx = i; });
      if (idx <= 0) return;
      tb.dataset.dmi = idx; tb.dataset.dmn = cells.length;
      hr.insertBefore(cells[idx], cells[0]); cells[idx].classList.add("od-first"); hr.dataset.dm = "1";
    }
    var di = +tb.dataset.dmi, dn = +tb.dataset.dmn; if (!(di > 0)) return;
    [].forEach.call(tb.tBodies, function (b) { [].forEach.call(b.rows, function (r) {
      if (r.dataset.dm || r.cells.length !== dn) return;
      var c = r.cells[di]; r.insertBefore(c, r.cells[0]); c.classList.add("od-first"); r.dataset.dm = "1"; }); });
  }
  var q = 0; function soon() { if (q) return; q = requestAnimationFrame(function () { q = 0; move(); }); }
  var mo = null, seen = null;
  function hook() { var tb = document.getElementById("spapiOrdersTable"); if (!tb) return;
    if (tb !== seen) { if (mo) mo.disconnect(); seen = tb; mo = new MutationObserver(soon); mo.observe(tb, { childList: true, subtree: true }); } soon(); }
  setInterval(hook, 1500); hook();
} catch (e) {} })();

/* ===== SEARCH IN THE TAB BAR (owner 26 Dec 2026, "move search option here" - screenshot of the white tab bar Orders / Inventory /
   Competitor Pricing / Payments & Claims / Central inventory). Top menu: the ONE search box #apTopQ (.ap-tsearch, block "Top search") is MOVED
   into #spapiRtabbar at the far right, after the count; light style. Side menu mode: moved back into the menu column. It still types into the
   open tab's own (hidden) search box, so every tab works. Orders / Inventory toolbars no longer show their own box. Design only, 0 Firebase. Keep it. ===== */
(function () { try {
  if (window.__aikmTabSearch) return; window.__aikmTabSearch = 1;
  var T = "html body #spapiRtabbar.ap-tabsrch";
  var st = document.createElement("style"); st.id = "aikmTabSearchCss";
  st.textContent =
    T + "{display:flex!important;flex-wrap:wrap!important;align-items:center!important;row-gap:6px!important}" +
    T + " #apTabCnt{margin-left:auto!important}" +
    T + ">.ap-tsearch.ap-tsearch{order:99!important;position:relative!important;display:flex!important;align-items:center!important;flex:0 1 340px!important;min-width:200px!important;max-width:360px!important;" +
      "height:38px!important;box-sizing:border-box!important;margin:0 10px 0 6px!important;padding:0 10px 0 38px!important;background:#fff!important;border:1.5px solid #E2DBCB!important;border-radius:10px!important;box-shadow:none!important}" +
    T + ":not(:has(#apTabCnt))>.ap-tsearch{margin-left:auto!important}" +
    T + ">.ap-tsearch:focus-within{border-color:#C9A24B!important;box-shadow:0 0 0 3px rgba(201,162,75,.15)!important}" +
    T + ">.ap-tsearch input{all:unset!important;flex:1!important;min-width:0!important;height:100%!important;font:500 13.5px Inter,sans-serif!important;color:#0F1E35!important;padding:0!important}" +
    T + ">.ap-tsearch input::placeholder{color:#9AA0AB!important}" +
    T + ">.ap-tsearch .ux-s{position:absolute!important;left:12px!important;top:50%!important;transform:translateY(-50%)!important;color:#C9A24B!important;display:inline-flex!important;pointer-events:none}" +
    T + ">.ap-tsearch button{all:unset;cursor:pointer;color:#9AA0AB;font-size:14px;padding:2px 4px}" + T + ">.ap-tsearch button:hover{color:#0F1E35}" + T + ">.ap-tsearch button[hidden]{display:none}" +
    T + ">.ap-tsearch kbd{display:none!important}" +
    /* side menu mode: the EASY MENU rule (flex-basis 240px, doubled classes) became the box HEIGHT in the column menu - owner 26 Dec 2026 "fix this search box" */
    "html body.aks-on .ap-top .ap-act .ap-act-in.ap-act-in.ap-act-in>.ap-tsearch.ap-tsearch.ap-tsearch{flex:none!important;height:38px!important;min-height:0!important;max-height:38px!important;width:100%!important;min-width:0!important;max-width:none!important;margin:0 0 10px!important}" +
    "html body.aks-on .ap-top .ap-act .ap-act-in.ap-act-in>.ap-tsearch.ap-tsearch input{text-align:left!important;width:100%!important}";
  document.head.appendChild(st);
  var ICO = '<span class="ux-s"><svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg></span>';
  function tick() {
    var box = document.querySelector(".ap-tsearch"), bar = document.getElementById("spapiRtabbar"), row = document.querySelector(".ap-act-in");
    if (!box || !bar) return;
    var side = document.body.classList.contains("aks-on") && !!bar.closest(".ap-top");
    if (!side) {
      if (!bar.classList.contains("ap-tabsrch")) bar.classList.add("ap-tabsrch");
      if (box.parentNode !== bar) bar.appendChild(box);   /* CSS order:99 keeps it at the far right - never re-move (the count block moves #apTabCnt last) */
      if (!box.querySelector(".ux-s")) box.insertAdjacentHTML("afterbegin", ICO);
    } else {
      bar.classList.remove("ap-tabsrch");
      if (row && box.parentNode !== row) row.insertBefore(box, row.querySelector(".ap-act-sp") || null);
    }
  }
  setInterval(tick, 700); tick();
} catch (e) {} })();


/* ===== VENDOR LIST: search + A-Z + premium look (owner 27 Dec 2026, mapping window "Not in LOTS? Bought from" chips:
   "deploy vendor name search, align them in alphabets ascending, make this screen premium"). Wraps the page's renderVendorList():
   spVendors sorted A-Z ignoring "M/S", dots and capitals; a search box #mmvQ above #mmvList hides chips that don't match (Enter = pick the
   first one shown, Esc = clear); chips become an even 2-column list with the bill count on the right. Design only, 0 Firebase. Keep it. ===== */
(function () { try {
  var Q = "";
  function key(v) { return String(v || "").replace(/^\s*m\s*\/\s*s\.?\s*/i, "").replace(/[^a-z0-9 ]/gi, " ").replace(/\s+/g, " ").trim().toLowerCase(); }
  function sortV() { try { if (Array.isArray(spVendors)) spVendors = spVendors.slice().sort(function (a, b) { return key(a).localeCompare(key(b)); }); } catch (e) {} }
  function filt() {
    var box = document.getElementById("mmvList"); if (!box) return;
    var q = key(Q), n = 0, tot = 0;
    box.querySelectorAll("[data-v]").forEach(function (c) { tot++; var ok = !q || key(c.getAttribute("data-v")).indexOf(q) >= 0; c.style.display = ok ? "" : "none"; if (ok) n++; });
    var ct = document.getElementById("mmvCnt"); if (ct) ct.textContent = q ? n + " of " + tot : tot + " vendors";
    var em = document.getElementById("mmvNone"); if (em) em.style.display = q && !n ? "" : "none";
  }
  function ensure() {
    var box = document.getElementById("mmvList"); if (!box || document.getElementById("mmvQ")) return;
    box.insertAdjacentHTML("beforebegin", '<div class="mmv-sr"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
      '<input id="mmvQ" type="text" autocomplete="off" placeholder="Search vendor name…"><span id="mmvCnt"></span></div><div id="mmvNone" class="mmv-none" style="display:none">No vendor with that name</div>');
    var i = document.getElementById("mmvQ"); i.value = Q;
    i.addEventListener("input", function () { Q = i.value; filt(); });
    i.addEventListener("keydown", function (e) {
      e.stopPropagation();
      if (e.key === "Escape") { if (i.value) { e.preventDefault(); i.value = Q = ""; filt(); } return; }
      if (e.key === "Enter") { e.preventDefault(); var f = [].find.call(box.querySelectorAll("[data-v]"), function (c) { return c.style.display !== "none"; }); if (f) { f.click(); i.value = Q = ""; } }
    }, true);
  }
  var css = document.createElement("style"); css.id = "aikmVendorListCss";
  css.textContent =
    /* WIDER mapping window (owner 27 Dec 2026, "make this mapping window more wider") */
    "html body #spapiMatchModal .admin-modal-box.mm-wide{width:97vw!important;max-width:1880px!important;height:95vh!important;max-height:none!important}" +
    "html body #spapiMatchModal .mm-wide .mm-grid{grid-template-columns:minmax(0,1.6fr) minmax(460px,1fr)!important}" +
    "html body #spapiMatchModal{padding:12px!important}" +
    ".mmv-sr{position:relative;display:flex;align-items:center;margin:8px 0 10px}.mmv-sr svg{position:absolute;left:11px;color:#9A8B62;pointer-events:none}" +
    "#mmvQ{width:100%;height:38px;box-sizing:border-box;padding:0 92px 0 34px;border:1px solid #E3D9C2;border-radius:10px;background:#fff;font:500 13px Inter,system-ui,sans-serif;color:#0F1E35;outline:0;transition:border-color .15s,box-shadow .15s}" +
    "#mmvQ:focus{border-color:#C9A227;box-shadow:0 0 0 3px rgba(201,162,39,.15)}#mmvCnt{position:absolute;right:12px;font:600 11px Inter,sans-serif;color:#8A7A52}" +
    ".mmv-none{padding:14px;text-align:center;font:500 12px Inter,sans-serif;color:#8B909B;border:1px dashed #E3D9C2;border-radius:10px;margin-bottom:8px}" +
    "#mmvList{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px!important;max-height:300px;overflow:auto;padding:2px 4px 2px 0}" +
    "#mmvList .mm-vchip{display:flex!important;align-items:center;justify-content:space-between;gap:8px;width:100%;min-width:0;box-sizing:border-box;margin:0!important;padding:9px 12px!important;border:1px solid #ECE6D8!important;border-radius:10px!important;background:#fff!important;color:#0F1E35!important;font:600 12px/1.25 Inter,system-ui,sans-serif!important;text-align:left;cursor:pointer;transition:border-color .12s,background .12s}" +
    "#mmvList .mm-vchip:hover{border-color:#C9A227!important;background:#FFFCF3!important}" +
    "#mmvList .mm-vchip.on{background:#0F1E35!important;border-color:#0F1E35!important;color:#E8C877!important}" +
    "#mmvList .mm-vchip>*{flex:0 0 auto}#mmvList .mm-vchip{overflow:hidden}" +
    "#mmvList .mm-vn{margin-left:auto;padding:1px 8px;border-radius:999px;background:#F5EDD6;color:#7A5A12;font:700 10.5px Inter,sans-serif}" +
    "#mmvList .mm-vchip.on .mm-vn{background:rgba(232,200,119,.18);color:#E8C877}";
  document.head.appendChild(css);
  function wrap() {
    if (typeof window.renderVendorList !== "function" || window.renderVendorList.__vs) return false;
    var o = window.renderVendorList;
    var w = function () { sortV(); var r = o.apply(this, arguments); ensure(); filt(); return r; }; w.__vs = 1;
    window.renderVendorList = w; return true;
  }
  var t = 0, iv = setInterval(function () { if (wrap() || ++t > 120) clearInterval(iv); }, 500);
  setInterval(function () { var b = document.getElementById("mmvList"); if (b && b.offsetParent) { if (!document.getElementById("mmvQ")) { sortV(); try { renderVendorList(); } catch (e) {} } } }, 800);
} catch (e) { console.warn("vendor list", e); } })();

/* ===== Sales rank + newest listing first (owner 27 Dec 2026, "deploy latest listing to be shown on top, also show sales rank in listing"):
   1) Inventory "Listings" view: with no column sort chosen, rows are sorted by listing date (openDate), NEWEST first. Picking a sort in a
      column header still wins. The "Stock · one row per product" view sorts newest first too (stock-control.js).
   2) Amazon Best Seller Rank under each product: robot syncSalesRanks() (spapi-sync.js, full runs, once a day per ASIN) saves
      spapiSnapshots/<acct>_ranks r = {asin: [main rank, main category, sub rank, sub category, day]}. window.aikmRankOf(asin) is shared
      with stock-control.js (event "aikm-ranks" when a new account's ranks arrive). Firebase: 1 SP-API read per account per 10 min. Keep this block. ===== */
(function () { try {
  var R = {}, at = {}, busy = {}, ACC = ["praso", "sastastore", "vishal", "munda", "aikm"];
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var acct = function () { try { return spapiCurrentAccount || ""; } catch (e) { return ""; } };
  var sdb = function () { try { return fbDbSpapi; } catch (e) { return null; } };
  function load(a) {
    if (!a || busy[a] || !sdb() || (at[a] && Date.now() - at[a] < 6e5)) return; busy[a] = 1;
    sdb().collection("spapiSnapshots").doc(a + "_ranks").get().then(function (d) {
      var m = {}; try { m = JSON.parse((d.exists && d.data().r) || "{}") || {}; } catch (e) {}
      R[a] = m; at[a] = Date.now(); busy[a] = 0; paint(true);
      try { window.dispatchEvent(new Event("aikm-ranks")); } catch (e) {}
    }).catch(function () { busy[a] = 0; at[a] = Date.now(); });
  }
  /* best (lowest) known rank of an ASIN on any loaded account; loads all 5 accounts once */
  window.aikmRankOf = function (asin, acc) {
    ACC.forEach(load); var best = null;
    (acc ? [acc] : ACC).forEach(function (a) { var r = R[a] && R[a][asin]; if (r && (r[0] || r[2]) && (!best || (r[0] || 9e9) < (best[0] || 9e9))) best = r; });
    if (!best) { for (var i = 0; i < ACC.length; i++) { var r0 = R[ACC[i]] && R[ACC[i]][asin]; if (r0) return r0; } }
    return best;
  };
  window.aikmRankHtml = function (r, short) {
    if (!r) return "";
    if (!r[0] && !r[2]) return '<span class="ark none" title="Amazon shows no Best Seller Rank for this product">No sales rank</span>';
    var n = function (x) { return "#" + Number(x).toLocaleString("en-IN"); };
    var main = r[0] ? n(r[0]) + (short ? "" : " in " + esc(r[1] || "")) : "", sub = r[2] ? n(r[2]) + " in " + esc(r[3] || "") : "";
    var tip = "Amazon Best Seller Rank (smaller = sells more)" + (r[0] ? " · " + n(r[0]) + " in " + (r[1] || "") : "") + (r[2] ? " · " + n(r[2]) + " in " + (r[3] || "") : "") + (r[4] ? " · checked " + r[4] : "");
    return '<span class="ark" title="' + esc(tip) + '"><b>Rank</b> ' + (main || sub) + (main && sub && !short ? '<i>· ' + sub + "</i>" : "") + "</span>";
  };
  /* ---- 1) newest listing first ---- */
  function key(s) {
    if (!s) return 0; s = String(s); var m = s.match(/(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
    if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
    var n = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2}))?/); return n ? Date.UTC(+n[3], +n[2] - 1, +n[1], +(n[4] || 0), +(n[5] || 0)) : 0;
  }
  function wrap() {
    if (typeof window.cmApply !== "function") return false; if (window.cmApply.__newest) return true;
    var orig = window.cmApply;
    var f = function (t, rows, cols, skipKey) {
      if (t === "inventory" && !skipKey && Array.isArray(rows)) {
        var st = null; try { st = CM.state.inventory; } catch (e) {}
        if (!st || !st.sort) rows = rows.map(function (r, i) { return [r, i, key(((r && r.raw) || {}).openDate)]; })
          .sort(function (x, y) { return (y[2] - x[2]) || (x[1] - y[1]); }).map(function (x) { return x[0]; });
        return orig.call(this, t, rows, cols, skipKey);
      }
      return orig.apply(this, arguments);
    };
    for (var k in orig) try { f[k] = orig[k]; } catch (e) {}
    f.__newest = true; window.cmApply = f; return true;
  }
  var tries = 0, iv = setInterval(function () { if (wrap() && ++tries > 40) clearInterval(iv); }, 500); wrap();   /* keeps re-checking for 20 s in case another block wraps cmApply later */
  var redrawn = false;
  function firstRedraw() { if (redrawn) return; var c = document.getElementById("spapiInventoryTable_cards"); if (!c || !c.offsetParent || !window.cmApply.__newest) return;
    redrawn = true; try { renderInventoryCards(); } catch (e) {} }
  /* ---- 2) rank line under each Listings row ---- */
  function paint(force) {
    var box = document.getElementById("spapiInventoryTable_cards"); if (!box) return;
    var a = acct(); load(a); var m = R[a]; if (!m) return;
    box.querySelectorAll("tr[data-sku]").forEach(function (tr) {
      var info = tr.querySelector(".pinfo"); if (!info) return; var old = info.querySelector(".ark-w"); if (old && !force) return;
      var asin = "", b = tr.querySelector("[data-asin]"); if (b) asin = String(b.getAttribute("data-asin") || "").toUpperCase();
      if (!/^[A-Z0-9]{10}$/.test(asin)) { var l = tr.querySelector('a[href*="/dp/"]'), mm = l && /\/dp\/([A-Z0-9]{10})/i.exec(l.href); asin = mm ? mm[1].toUpperCase() : ""; }
      var r = asin && m[asin], h = r ? '<div class="ark-w">' + window.aikmRankHtml(r) + "</div>" : "";
      if (old) { if (old.outerHTML !== h) { if (h) old.outerHTML = h; else old.remove(); } } else if (h) info.insertAdjacentHTML("beforeend", h);
    });
  }
  var st = document.createElement("style"); st.id = "aikmRankCss";
  st.textContent = ".ark-w{margin-top:5px}.ark{display:inline-flex;flex-wrap:wrap;align-items:baseline;gap:4px;max-width:100%;padding:2px 8px;border-radius:7px;background:#EEF2FA;color:#1F3B6E;font:500 11px/1.45 Inter,system-ui,sans-serif}" +
    ".ark b{font-weight:700;color:#0F1E35;font-size:10px;letter-spacing:.04em;text-transform:uppercase}.ark i{font-style:normal;color:#5B6B8C}.ark.none{background:#F2F4F7;color:#98A2B3}";
  document.head.appendChild(st);
  setInterval(function () { firstRedraw(); paint(false); }, 1500);
} catch (e) { console.warn("Sales rank block", e); } })();
