/* Metro products in the Amazon mapping window (owner 23 Dec 2026, "deploy Metro mapping as well in mapping window").
   Metro Wholesale (Ghaziabad store, aikm_admin/metroCatalog written by metro-sync.js) is added to the mapping window as one more
   vendor, "Metro Wholesale", next to the purchase-bill vendors: its products show BELOW the LOTS + purchase-bill results
   (max 3, reference only - LOTS first, owner 23 Dec 2026) and under its own vendor chip. Picking one saves the page's normal VENDOR record (saveSpapiVendor) with
   cost = Metro's best price you can really buy (slab within stock), MRP from Metro, billNo "Metro <code>" - so robots, profit and
   Self-Ship use it like any vendor mapping (vendor.cost). Metro has no GST / HSN / barcode: shown as "—".
   The saved cost does not follow later Metro price changes (same as purchase-bill vendors: re-save to update).
   Firebase: 1 read of metroCatalog per page visit, only when the mapping window is first opened. */
(function () {
  if (window.__aikmMetroMap) return; window.__aikmMetroMap = 1;
  var NAME = "Metro Wholesale", MV = null, loading = null, injectedFor = null;

  function ready() { try { return typeof pbVend !== "undefined" && typeof pbVK === "function" && typeof fbDb !== "undefined" && fbDb; } catch (e) { return false; } }
  function unzip(bytes) { return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).json(); }
  /* Metro row (metro-sync.js): [code, name, brand, category, mrp, price, stock, slabs[[min,max,price]], img, slug, ...] */
  function item(a, day, imgBase) {
    var l = a[7] || [], best = a[5], at = 1;
    l.forEach(function (x) { if (x[2] < best && (x[0] === l[0][0] || x[0] <= a[6])) { best = x[2]; at = x[0]; } });
    var code = String(a[0]), cost = Math.round(Number(best) * 100) / 100;
    return { key: "metro:" + code, n: 1, date: day, billNo: "Metro " + code, name: a[1] || code, pack: "", cost: cost, ex: cost,
      gst: "", hsn: "", mrp: Number(a[4]) || 0, barcode: "",
      _metro: { img: a[8] ? (/^https?:/.test(a[8]) ? a[8] : (imgBase || "") + a[8]) : "", code: code, slug: a[9] || "", stock: Number(a[6]) || 0, single: Number(a[5]) || 0, at: at, slabs: l, brand: a[2] || "" } };
  }
  function load() {
    if (MV) return Promise.resolve(MV);
    if (loading) return loading;
    loading = fbDb.collection("aikm_admin").doc("metroCatalog").get().then(function (s) {
      if (!s.exists) return null;
      var m = s.data(), day = "";
      try { var t = m.at || m.savedAt || m.t; day = t ? new Date(typeof t === "number" ? t : t.toMillis ? t.toMillis() : t).toISOString().slice(0, 10) : ""; } catch (e) {}
      return unzip(m.gz.toUint8Array()).then(function (rows) {
        var items = {};
        rows.forEach(function (a) { if (!a || a[23] === 0 /* not sold on metrorrl.com at our PIN */ || !(Number(a[5]) > 0) || /^others?$/i.test(a[3] || "")) return; var it = item(a, day, m.img); items[it.key] = it; });
        MV = { name: NAME, items: items, list: Object.keys(items).map(function (k) { return items[k]; }).sort(function (x, y) { return x.name.localeCompare(y.name); }) };
        return MV;
      });
    }).catch(function (e) { console.warn("Metro for mapping:", e); loading = null; return null; });
    return loading;
  }
  /* add Metro to the page's vendor list; a NEW pbVend object so the page's search cache (pbPrepped) rebuilds */
  function inject() {
    if (!MV || !ready() || !pbVend) return false;
    if (injectedFor === pbVend && pbVend[pbVK(NAME)] === MV) return false;
    var o = {}; Object.keys(pbVend).forEach(function (k) { o[k] = pbVend[k]; }); o[pbVK(NAME)] = MV;
    pbVend = o; injectedFor = o;
    chip();
    return true;
  }
  /* Metro = LAST in "Not in LOTS? Bought from", added only once the page's own supplier list has loaded */
  function chip() {
    try {
      if (!Array.isArray(spVendors)) return; var i = spVendors.indexOf(NAME), n = spVendors.length;
      if (n < 1 || (i >= 0 && n === 1) || i === n - 1) return;
      if (i >= 0) spVendors.splice(i, 1); spVendors.push(NAME); renderVendorList();
    } catch (e) {}
  }
  /* "N items from Metro Wholesale · prices from the latest purchase bill" -> Metro wording */
  var hdObs = null;
  function watchHead() {
    var box = document.getElementById("spapiMatchModalResults");
    if (!box || hdObs) return;
    hdObs = new MutationObserver(function () {
      var h = box.querySelector(".mm-vhd");
      if (h && /from Metro Wholesale · prices from the latest purchase bill/.test(h.innerHTML)) h.innerHTML = h.innerHTML.replace("prices from the latest purchase bill", "Metro Ghaziabad prices (best slab within stock)");
    });
    hdObs.observe(box, { childList: true });
  }
  function refreshOpenWindow() {
    try { var m = document.getElementById("spapiMatchModal"); if (m && getComputedStyle(m).display !== "none" && spapiMatchModalAsin) spapiMatchModalDoSearch(); } catch (e) {}
  }
  function go() { watchHead(); watchResults(); return load().then(function () { if (inject()) refreshOpenWindow(); }); }

  /* Metro card in the mapping window: photo-less card with Metro price, slab, stock and a link to Metro */
  function patchCard() {
    if (typeof mmVendorCard !== "function" || mmVendorCard.__metro) return;
    var orig = mmVendorCard;
    var fn = function (it) {
      var h = orig.apply(this, arguments);
      if (!it || !it._metro) return h;
      var x = it._metro, slab = x.at > 1 ? "best at " + x.at + "+ pcs" : "single price";
      return h.replace('title="From purchase bills"', 'title="Metro Wholesale · Ghaziabad store prices"')
        .replace(/<div class="mm-img empty"><i class="ti ti-file-invoice"><\/i><\/div>/, x.img && !/comingsoon/i.test(x.img)
          ? '<div class="mm-img"><img loading="lazy" src="' + String(x.img).replace(/"/g, "%22") + '" alt="" onerror="this.parentNode.classList.add(\'empty\');this.replaceWith(\'METRO\')"></div>'
          : '<div class="mm-img empty"><span style="font:700 10px Lexend,sans-serif;color:#0F1E35;letter-spacing:.04em">METRO</span></div>')
        .replace(/ · HSN [^<]*? · GST %/, " · Code " + x.code + (x.brand ? " · " + String(x.brand).replace(/[<>&"]/g, "") : ""))
        .replace(/<i>Cost incl\. GST<\/i>/, "<i>Metro price · " + slab + "</i>")
        .replace(/<span class="mm-slab"><i>ex-GST<\/i>[^<]*<\/span>/, "")
        .replace(/<span class="mm-slab"><i>Last bill<\/i>[^<]*<\/span>/, it.date ? '<span class="mm-slab"><i>Price date</i>' + it.date + "</span>" : "")
        .replace(/<span class="mm-slab"><i>Bought<\/i>[^<]*<\/span>/, "")
        .replace(/(<div class="mm-slabs">)/, '$1<span class="mm-slab" title="Stock at Metro Ghaziabad"><i>Stock</i>' + (x.stock > 0 ? x.stock : "Out") + "</span>" +
          (x.slug ? '<a class="mm-slab" href="https://www.metrorrl.com/product/' + encodeURIComponent(x.slug) + '" target="_blank" rel="noopener" onclick="event.stopPropagation()" style="text-decoration:none"><i>Open</i>Metro ↗</a>' : ""));
    };
    fn.__metro = 1;
    try { mmVendorCard = fn; } catch (e) {}
  }
  /* LOTS FIRST (owner 23 Dec 2026, "Metro data is not reliable, keep on priority LOTS"): the normal search and Auto map see LOTS + purchase bills only
     (Metro used to win a tie with LOTS and took places from real vendors). Metro's best 3 go BELOW them, marked as reference. */
  var mPrep = null, resObs = null;
  function patchPrepped() {
    if (typeof pbPrepped !== "function" || pbPrepped.__metro) return;
    var orig = pbPrepped, last = null, out = null;
    var fn = function () { var a = orig.apply(this, arguments); if (a !== last) { last = a; out = a.filter(function (x) { return !(x.it && x.it._metro); }); } return out; };
    fn.__metro = 1;
    try { pbPrepped = fn; } catch (e) {}
  }
  /* same score = LOTS above purchase-bill suppliers (the page adds +0.0001 to suppliers) */
  function patchTie() {
    if (typeof topMatchesForSearch !== "function" || topMatchesForSearch.__lots1) return;
    var orig = topMatchesForSearch;
    var fn = function (e, t) { var r = orig.apply(this, arguments); return typeof pbPrepped === "function" && pbVend && t === pbPrepped() ? r.map(function (m) { return Object.assign({}, m, { score: m.score - .0002 }); }) : r; };
    Object.keys(orig).forEach(function (k) { fn[k] = orig[k]; }); fn.__lots1 = 1;
    try { topMatchesForSearch = fn; window.topMatchesForSearch = fn; } catch (e) {}
  }
  function addBelow() {
    var box = document.getElementById("spapiMatchModalResults");
    try {
      if (!box || !MV || !spapiMatchModalAsin || (spVendorPick && spVendorOnly) || box.querySelector(".mm-metro") || !box.children.length || !(lotsVendor.prepped || []).length) return;
      if (!mPrep) mPrep = MV.list.map(function (it) { return Object.assign({}, prepProduct(it.name), { code: it._metro.code, vendorName: NAME, it: it }); });
      var typed = document.getElementById("spapiMatchModalInput").value.trim(), q = typed || spMatchName(spapiMatchModalAsin) || "";
      var hit = topMatchesForSearch(prepProduct(q), mPrep, 3).filter(function (m) { return m.score >= (typed ? .4 : .5); }); if (!hit.length) return;
      box.insertAdjacentHTML("beforeend", '<div class="mm-vhd mm-metro" style="margin-top:14px">Metro Wholesale · reference only. Use LOTS first, and confirm the Metro price before saving.</div>' + hit.map(function (m) { return mmVendorCard(m.it, 0, false, NAME, m.score); }).join(""));
      var h = box.querySelector(".mm-metro"), el = h; while ((el = el.nextElementSibling)) { [el].concat([].slice.call(el.querySelectorAll("[data-vk]"))).forEach(function (x) { if (x.dataset && x.dataset.vk) x.addEventListener("click", function () { spPickVendorItem(x.dataset.vn, x.dataset.vk); }); }); }
    } catch (e) { console.warn("Metro below LOTS:", e); }
  }
  function watchResults() {
    var box = document.getElementById("spapiMatchModalResults"); if (!box || resObs) return;
    resObs = new MutationObserver(addBelow); resObs.observe(box, { childList: true });
  }
  /* page functions are reloaded / re-run: keep Metro in after every vendor reload */
  function patchLoader() {
    if (typeof loadPurchaseVendors !== "function" || loadPurchaseVendors.__metro) return;
    var orig = loadPurchaseVendors;
    var fn = function () { return Promise.resolve(orig.apply(this, arguments)).then(function (v) { if (MV) { inject(); return pbVend; } return v; }); };
    fn.__metro = 1;
    try { loadPurchaseVendors = fn; } catch (e) {}
  }
  function patchOpen() {
    if (typeof openSpapiMatchModal !== "function" || openSpapiMatchModal.__metro) return;
    var orig = openSpapiMatchModal;
    var fn = function () { var r = orig.apply(this, arguments); go(); return r; };
    Object.keys(orig).forEach(function (k) { try { fn[k] = orig[k]; } catch (e) {} });
    fn.__metro = 1;
    try { openSpapiMatchModal = fn; window.openSpapiMatchModal = fn; } catch (e) {}
  }
  (function boot(n) {
    if (!ready()) { if (n < 120) setTimeout(function () { boot(n + 1); }, 1000); return; }
    patchPrepped(); patchTie(); patchCard(); patchLoader(); patchOpen();
    /* other blocks wrap openSpapiMatchModal later: re-check for a while, and inject whenever pbVend is replaced */
    var k = 0, iv = setInterval(function () { patchPrepped(); patchTie(); if (MV) chip(); patchCard(); patchLoader(); patchOpen(); if (MV) inject(); if (++k > 120) clearInterval(iv); }, 1500);
    /* the mapping window can also be opened by code that kept an old reference: watch for it to show */
    document.addEventListener("click", function () { setTimeout(function () { var m = document.getElementById("spapiMatchModal"); if (m && getComputedStyle(m).display !== "none") go(); }, 300); }, true);
  })(0);
  window.aikmMetroMap = { load: load, inject: inject };
})();
