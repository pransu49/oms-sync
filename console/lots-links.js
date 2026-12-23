/* LOTS product titles open the product page on lotswholesale.com (owner 23 Dec 2026, "like Metro does").
   LOTS's page address is NOT the product name for ~75% of products, so the real address of every code is saved by
   lots-price-sync/sync.js in ONE zipped record: main aikm_admin/lotsLinks {gz: JSON {code: address}}. 1 Firebase read per console visit,
   only when LOTS Products or the "Match with LOTS" window is opened. No address known = LOTS search by name. */
(function () {
  "use strict";
  if (window.aikmLotsLinks) return;
  var SITE = "https://www.lotswholesale.com", map = null, busy = false, tried = 0, t = 0;
  function url(code, name) {
    var s = map && map[String(code).trim()];
    return s ? SITE + "/product/" + encodeURIComponent(s) : SITE + "/search?keyword=" + encodeURIComponent(String(name || code).trim());
  }
  function db() { try { return typeof fbDb !== "undefined" && fbDb ? fbDb : null; } catch (e) { return null; } }
  function load() {
    if (map || busy || tried > 3) return;
    var d = db(); if (!d) return void setTimeout(load, 1000);
    busy = true;
    d.collection("aikm_admin").doc("lotsLinks").get().then(function (s) {
      if (!s.exists) { tried = 9; return; }
      return new Response(new Blob([s.data().gz.toUint8Array()]).stream().pipeThrough(new DecompressionStream("gzip"))).json().then(function (m) { map = m; paint(); });
    }).catch(function () { tried++; setTimeout(load, 5000); }).then(function () { busy = false; });
  }
  function codeOf(n) {
    var c = n.closest(".lx-card");
    if (c) { var b = c.querySelector(".lx-cmeta b"); return b ? b.textContent.trim() : ""; }
    var r = n.closest("tr"), s = r && [].filter.call(r.querySelectorAll(".lx-sub span"), function (x) { return /^#\S+$/.test(x.textContent.trim()); })[0];
    return s ? s.textContent.trim().slice(1) : "";
  }
  function one(n, code) {
    var a = n.querySelector("a.lots-go"), name = n.textContent.trim(); if (!name || !code) return;
    var u = url(code, name);
    if (!a) {
      a = document.createElement("a"); a.className = "lots-go"; a.target = "_blank"; a.rel = "noopener"; a.title = "Open on LOTS";
      while (n.firstChild) a.appendChild(n.firstChild);
      n.appendChild(a);
    }
    if (a.getAttribute("href") !== u) a.href = u;
  }
  function paint() {
    var tab = document.getElementById("tab-lotsproducts");
    if (tab && tab.classList.contains("active")) { load(); tab.querySelectorAll("#lotsCards .lx-name,#lotsProductsBody .lx-name").forEach(function (n) { one(n, codeOf(n)); }); }
    var box = document.getElementById("mcBox");
    if (box) { load(); box.querySelectorAll(".nm[data-lots]").forEach(function (n) { one(n, n.dataset.lots); }); }
  }
  function soon() { clearTimeout(t); t = setTimeout(paint, 120); }
  function start() {
    var tab = document.getElementById("tab-lotsproducts"); if (!tab) return void setTimeout(start, 700);
    var s = document.createElement("style"); s.id = "aikmLotsLinksCss";
    s.textContent = "a.lots-go{color:inherit!important;text-decoration:none!important;cursor:pointer}a.lots-go:hover{text-decoration:underline!important}";
    document.head.appendChild(s);
    new MutationObserver(soon).observe(tab, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    soon();
  }
  window.aikmLotsLinks = { url: url, paint: paint, soon: soon, _set: function (m) { map = m; paint(); } };
  start();
})();
