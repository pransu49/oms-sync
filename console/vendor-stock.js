/* ===== "Vendor has stock" (owner 26 Dec 2026, "some products are OOS in LOTS but other vendors can supply them - when we update stock from OMS,
   the robot marks them OOS again"). A small button under the stock of every Inventory row (Amazon page) and every OMS inventory row:
   "+ Vendor has stock". Marked = green pill "Vendor stock · robots won't set 0" (× to remove).
   Saved per ASIN in main aikm_admin/vendorStock {s:{ASIN:{at,by,n}}}. The out-of-stock rule + both restocks + Central inventory (spapi-sync.js)
   and the hourly OMS stock robot (oms-inventory-push.js) never change the stock of a marked ASIN - staff set it by hand (OMS Guru or Manual stock).
   Loaded by the block "aikmVendorStockJs" at the end of console/amazon-name-search.js. Firebase: 1 main read per page open (5 min cache), 1 write per change. ===== */
(function () {
  if (window.__aikmVendorStock) return; window.__aikmVendorStock = true;
  var V = null, vAt = 0, busy = null;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var toast = function (m, b) { try { spToast(m, b); } catch (e) { alert(m); } };
  var REF = function () { return fbDb.collection("aikm_admin").doc("vendorStock"); };
  var css = document.createElement("style"); css.id = "aikmVendorStockCss";
  css.textContent =
    ".vs-b{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;gap:5px;margin-top:6px;height:24px;padding:0 9px;border-radius:20px;font:600 11px Inter,sans-serif;white-space:nowrap;line-height:1}" +
    ".vs-b.off{border:1px dashed #C9A24B;color:#8A6A1F;background:#FFFCF3}.vs-b.off:hover{background:#FBF1DA}" +
    ".vs-b.on{background:#E6F3EC;color:#1E7A4B;border:1px solid #BFE3CD}.vs-b.on i{font-style:normal;margin-left:2px;color:#5B8F72;font-size:13px}.vs-b.on:hover i{color:#B42318}" +
    ".vs-w{display:block}";
  document.head.appendChild(css);

  function load() {
    if (V && Date.now() - vAt < 3e5) return Promise.resolve(V); if (busy) return busy;
    if (typeof fbDb === "undefined" || !fbDb) return Promise.resolve(null);
    busy = REF().get().then(function (d) { V = (d.exists && d.data().s) || {}; vAt = Date.now(); busy = null; return V; }, function () { busy = null; return V; });
    return busy;
  }
  function save(asin, name, on) {
    var by = ""; try { by = (firebase.auth().currentUser || {}).email || ""; } catch (e) {}
    var u = {}; u[asin] = on ? { at: Date.now(), by: by, n: String(name || "").slice(0, 80) } : firebase.firestore.FieldValue.delete();
    return REF().set({ s: u, at: Date.now() }, { merge: true }).then(function () {
      if (on) V[asin] = { at: Date.now(), n: name }; else delete V[asin]; paint(true);
      toast(on ? "✓ " + asin + " marked: other vendor has stock. It stays live on ALL accounts (every SKU) - the robot keeps 50 in stock."
        : "✓ " + asin + " back on LOTS stock rules — robots manage its stock again");
    }, function (e) { toast("Not saved: " + (e.message || e), true); });
  }
  var invBy = null, invSrc = null;
  function asinOfSku(sku) {
    var raw = null; try { raw = spapiInventoryRaw; } catch (e) {} if (!raw) return "";
    if (raw !== invSrc) { invSrc = raw; invBy = {}; (Array.isArray(raw) ? raw : Object.values(raw)).forEach(function (x) { if (x && x.sku) invBy[x.sku] = x.asin; }); }
    return invBy[sku] || "";
  }
  function rowAsin(tr) {
    var b = tr.querySelector("[data-asin]"); if (b && /^[A-Z0-9]{10}$/.test(b.getAttribute("data-asin"))) return b.getAttribute("data-asin");
    var a = tr.querySelector('a[href*="/dp/"]'), m = a && /\/dp\/([A-Z0-9]{10})/i.exec(a.href); if (m) return m[1].toUpperCase();
    var sku = tr.getAttribute("data-sku"); return sku ? asinOfSku(sku) : "";
  }
  function pill(asin, name) {
    var x = V && V[asin];
    return x ? '<button type="button" class="vs-b on" data-vs="' + esc(asin) + '" data-vs-on="1" title="Marked ' + (x.at ? new Date(x.at).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "") + (x.by ? " by " + esc(x.by) : "") + ' - kept live on all accounts (every SKU, 50 in stock). Click to remove.">✓ Vendor stock · always live<i>×</i></button>'
      : '<button type="button" class="vs-b off" data-vs="' + esc(asin) + '" data-vs-n="' + esc(name) + '" title="LOTS is out of stock but another vendor can supply it? Mark it - it stays live on all accounts (every SKU), 50 in stock.">+ Vendor has stock</button>';
  }
  function colIdx(tbl, key) { var ths = tbl.querySelectorAll("thead th"); for (var i = 0; i < ths.length; i++) if (ths[i].getAttribute("data-cm-k") === key) return i; return -1; }
  function put(td, asin, name, force) {
    var w = td.querySelector(".vs-w"), key = asin + "|" + (V[asin] ? 1 : 0);
    if (w && w.dataset.k === key && !force) return;
    if (w) w.remove(); td.insertAdjacentHTML("beforeend", '<span class="vs-w" data-k="' + esc(key) + '">' + pill(asin, name) + "</span>");
  }
  function paint(force) {
    if (!V) { load().then(function (x) { if (x) paint(true); }); return; }
    // 1. Amazon page Inventory tab: under the stock (column "qty"), self-ship rows only
    var box = document.getElementById("spapiInventoryTable_cards"), tbl = box && box.querySelector("table");
    if (tbl && box.offsetParent) {
      var ci = colIdx(tbl, "qty"); if (ci < 0) ci = 2;
      tbl.querySelectorAll("tr[data-sku]").forEach(function (tr) {
        var td = tr.children[ci]; if (!td) return; if (/FBA/i.test(td.textContent) && !td.querySelector(".vs-w")) return;
        var asin = rowAsin(tr); if (!asin) return;
        var nm = (tr.querySelector(".t-name, .title, b") || {}).textContent || ""; put(td, asin, nm.trim(), force);
      });
    }
    // 2. OMS inventory tab (Linked to LOTS / all lists): after the product name
    var ob = document.getElementById("omiBody");
    if (ob && ob.offsetParent) ob.querySelectorAll(".ap-scroll tbody tr").forEach(function (tr) {
      var a = tr.querySelector('a[href*="/dp/"]'); if (!a) return; var m = /\/dp\/([A-Z0-9]{10})/i.exec(a.href); if (!m) return;
      var td = a.closest("td"); if (!td) return; put(td, m[1].toUpperCase(), (td.innerText || "").split("\n")[0].trim(), force);
    });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-vs]"); if (!b) return; e.preventDefault(); e.stopPropagation();
    var asin = b.getAttribute("data-vs"), on = !b.hasAttribute("data-vs-on");
    var msg = on ? "• Every listing of this ASIN on ALL accounts (any SKU, relisted too) stays live\n• The robot sets 50 when stock drops below 5 (every 15 min)\n• A number you type in Manual stock wins for 7 days\n• Vendor out of stock? Remove this mark"
      : "The robots manage its stock from LOTS again. If LOTS has less than 10, it goes to 0 at the next run.";
    var go = function (ok) { if (!ok) return; b.disabled = true; load().then(function () { save(asin, b.getAttribute("data-vs-n") || "", on); }); };
    if (typeof askPremiumConfirm === "function") askPremiumConfirm({ kicker: on ? "Other vendor supplies it" : "Back to LOTS stock rules", title: esc(asin), message: msg, confirmLabel: on ? "Mark: vendor has stock" : "Remove mark" }).then(go);
    else go(confirm(asin + "\n\n" + msg));
  }, true);
  setInterval(function () { paint(false); }, 1500);
  window.aikmVendorStock = function () { return V; };
})();
