/* ===== MOVE LISTING TO ANOTHER ACCOUNT (owner 1 Jan 2027, "option to move any ASIN from one account to another, ensuring the listing is deleted
   from the previous one; pick all details from the previous listing").
   Inventory (Listings view): arrow button in the last column of every self-ship row -> pop-up: pick the account -> SP-API spapiAddAsin/<to>_<ASIN>
   {source 'move', moveFrom {a, sku}, moveFromA, wantPrice = old price, mrp = old MRP, qty = old stock, maxQty = old max per order}.
   The TARGET account's robot lists it (same profit / brand / restriction checks as Add ASIN); only once it is LIVE there it queues the old listing in
   main spapiListingDeletions (source 'move') and the old account's robot deletes it. A failed move never deletes anything.
   Mapping, cost, Live / Stop marks are per ASIN, so they carry over by themselves.
   Firebase: 1 SP-API read per account per page open (moves list), 1 read (max qty) + 1 write per move. ===== */
(function () { try {
  if (window.__aikmMove) return; window.__aikmMove = 1;
  var ACC = { sastastore: "Sasta Store", praso: "Praso", vishal: "Vishal E-Commerce", munda: "Ecommerce Munda", aikm: "AIKM Pharma" };
  var acct = function () { return typeof spapiCurrentAccount !== "undefined" ? spapiCurrentAccount : ""; };
  var sdb = function () { return typeof fbDbSpapi !== "undefined" ? fbDbSpapi : null; };
  var toast = function (m, b) { try { spToast(m, b); } catch (e) { alert(m); } };
  var esc = function (x) { return String(x == null ? "" : x).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var M = {}, busy = {};   // M[acct][sku] = move doc
  function inv() { try { var r = spapiInventoryRaw; return Array.isArray(r) ? r : Object.values(r || {}); } catch (e) { return []; } }
  function item(sku) { return inv().find(function (i) { return i && i.sku === sku; }) || null; }
  function load(a, force) {
    if ((M[a] && !force) || busy[a] || !sdb()) return; busy[a] = 1;
    sdb().collection("spapiAddAsin").where("moveFromA", "==", a).get().then(function (s) {
      var q = {}; s.forEach(function (d) { var x = d.data(); if (x.moveFrom && x.moveFrom.sku && Date.now() - (+x.requestedAt || 0) < 7 * 864e5) q[x.moveFrom.sku] = x; });
      M[a] = q; busy[a] = 0; paint(true);
    }).catch(function () { busy[a] = 0; M[a] = M[a] || {}; });
  }
  var ICON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h13l-3-3M20 17H7l3 3"/></svg>';
  function tag(x) {
    var to = ACC[x.account] || x.account, st = x.status || "pending";
    if (st === "pending") return '<span class="mv-tag w" title="The ' + esc(to) + ' robot lists it at its next sync (about 15 min); then this listing is deleted">Moving → ' + esc(to) + "</span>";
    if (st === "listed") return '<span class="mv-tag ok" title="' + esc(x.basis || "") + '">Moved to ' + esc(to) + (x.moveDel === "queued" ? " · deleting here" : "") + "</span>";
    return '<span class="mv-tag bad" title="' + esc(x.error || st) + '">Move failed · ' + esc(String(st).replace(/_/g, " ")) + "</span>";
  }
  function paint(force) {
    var box = document.getElementById("spapiInventoryTable_cards"); if (!box) return;
    var a = acct(); if (!M[a]) load(a); var q = M[a] || {};
    box.querySelectorAll("tr[data-sku]").forEach(function (tr) {
      var td = tr.lastElementChild; if (!td) return;
      var sku = tr.getAttribute("data-sku"), it = item(sku), x = q[sku], old = td.querySelector(".mv-wrap");
      var fba = it && (it.fulfillmentChannel || "DEFAULT") !== "DEFAULT", key = a + "|" + (x ? (x.status || "") + (x.moveDel || "") : "") + "|" + (fba ? 1 : 0);
      if (old && old.getAttribute("data-k") === key && !force) return;
      if (old) old.remove(); if (fba || !it || !it.asin) return;
      td.insertAdjacentHTML("beforeend", '<div class="mv-wrap" data-k="' + esc(key) + '">' + (x ? tag(x) : "") +
        (x && x.status === "pending" ? "" : '<button type="button" class="mv-btn" data-mv="' + esc(sku) + '" title="Move this listing to another of our accounts">' + ICON + "</button>") + "</div>");
    });
  }
  function close() { var o = document.getElementById("mvOv"); if (o) o.remove(); }
  function open(sku) {
    var a = acct(), it = item(sku); if (!it || !it.asin) return toast("Listing not loaded yet - try again in a few seconds", true);
    var price = +it.price || 0, mrp = +it.mrp || 0, qty = Math.max(0, parseInt(it.quantity, 10) || 0);
    close();
    var others = Object.keys(ACC).filter(function (k) { return k !== a; });
    document.body.insertAdjacentHTML("beforeend", '<div id="mvOv"><div id="mvBox"><div class="mv-h"><b>Move listing to another account</b><button type="button" class="mv-x" data-mvx>×</button></div>' +
      '<div class="mv-p">' + (it.image || it.imageUrl ? '<img src="' + esc(it.image || it.imageUrl) + '" alt="">' : "") + '<div><div class="mv-n">' + esc(it.name || it.title || it.asin) + '</div><div class="mv-s">ASIN ' + esc(it.asin) + " · SKU " + esc(sku) + " · now on <b>" + esc(ACC[a] || a) + "</b></div></div></div>" +
      '<div class="mv-l">Move to</div><div class="mv-acc">' + others.map(function (k, i) { return '<label><input type="radio" name="mvTo" value="' + k + '"' + (i === 0 ? " checked" : "") + "> " + esc(ACC[k]) + "</label>"; }).join("") + "</div>" +
      '<div class="mv-l">Copied from this listing</div><div class="mv-d"><span>Price <b>₹' + (price || "-") + '</b></span><span>MRP <b>₹' + (mrp || "-") + '</b></span><span>Stock <b>' + qty + '</b></span><span id="mvMax">Max / order <b>…</b></span></div>' +
      '<ol class="mv-steps"><li>The new account lists it at its next sync (about 15 min) - same price, MRP, stock, GST and mapping.</li><li>Only when it is <b>live there</b>, this listing is deleted from ' + esc(ACC[a] || a) + ".</li><li>If it cannot be listed (loss, brand not allowed, no cost) nothing is deleted - you see the reason here.</li></ol>" +
      '<div class="mv-f"><button type="button" class="mv-c" data-mvx>Cancel</button><button type="button" class="mv-go" data-mvgo="' + esc(sku) + '"' + (price > 0 ? "" : " disabled") + ">Move listing</button></div>" +
      (price > 0 ? "" : '<div class="mv-e">This listing has no price - set a price first.</div>') + "</div></div>");
    var mx = document.getElementById("mvMax");
    if (sdb()) sdb().collection("spapiSnapshots").doc(a + "_maxQty").get().then(function (d) { var n = d.exists && d.data().m ? +d.data().m[sku] || 0 : 0; document.getElementById("mvBox").dataset.max = n; if (mx) mx.innerHTML = "Max / order <b>" + (n || "no limit") + "</b>"; }).catch(function () { if (mx) mx.innerHTML = "Max / order <b>no limit</b>"; });
  }
  async function go(sku) {
    var a = acct(), it = item(sku), box = document.getElementById("mvBox"); if (!it || !box || !sdb()) return;
    var to = (box.querySelector('input[name=mvTo]:checked') || {}).value; if (!to) return;
    var by = ""; try { by = (firebase.auth().currentUser || {}).email || ""; } catch (e) {}
    var d = { account: to, asin: String(it.asin).toUpperCase(), barcode: null, name: it.name || it.title || null, wantPrice: +it.price || null, mrp: +it.mrp || null,
      qty: Math.max(0, parseInt(it.quantity, 10) || 0), maxQty: +box.dataset.max || null, cost: null, status: "pending", error: null, source: "move",
      moveFrom: { a: a, sku: sku }, moveFromA: a, pickedAsin: true, requestedAt: Date.now(), by: by };
    var b = box.querySelector(".mv-go"); b.disabled = true; b.textContent = "Saving…";
    try {
      await sdb().collection("spapiAddAsin").doc(to + "_" + d.asin).set(d);
      (M[a] = M[a] || {})[sku] = d; close(); paint(true);
      toast("✓ Move queued - listed on " + ACC[to] + " at its next sync, then deleted here");
    } catch (e) { b.disabled = false; b.textContent = "Move listing"; toast("⚠ Not saved: " + (e.message || e), true); }
  }
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t.closest) return;
    var b = t.closest("[data-mv]"); if (b) { e.preventDefault(); e.stopPropagation(); return open(b.getAttribute("data-mv")); }
    var g = t.closest("[data-mvgo]"); if (g) { e.preventDefault(); return go(g.getAttribute("data-mvgo")); }
    if (t.closest("[data-mvx]") || t.id === "mvOv") { e.preventDefault(); close(); }
  }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  var obs = null, n = 0, iv = setInterval(function () {
    var box = document.getElementById("spapiInventoryTable_cards");
    if (box && !obs) { obs = new MutationObserver(function () { paint(false); }); obs.observe(box, { childList: true, subtree: true }); paint(false); clearInterval(iv); }
    if (++n > 240) clearInterval(iv);
  }, 500);
  var lastA = ""; setInterval(function () { if (acct() !== lastA) { lastA = acct(); paint(true); } }, 1500);
  setInterval(function () { if (document.visibilityState === "visible" && M[acct()] && Object.values(M[acct()]).some(function (x) { return x.status === "pending"; })) load(acct(), true); }, 5 * 60e3);
  var st = document.createElement("style"); st.id = "aikmMoveCss";
  st.textContent = "#spapiInventoryTable_cards .mv-wrap{display:flex;flex-direction:column;align-items:center;gap:4px;margin-top:4px}" +
    "#spapiInventoryTable_cards .mv-btn{width:30px!important;height:30px!important;display:inline-flex!important;align-items:center;justify-content:center;border:1px solid #D8DFEA!important;background:#fff!important;color:#0F1E35!important;border-radius:8px!important;cursor:pointer;padding:0!important}" +
    "#spapiInventoryTable_cards .mv-btn:hover{background:#F4EBD3!important;border-color:#C9A24B!important;color:#7A5A12!important}" +
    "#spapiInventoryTable_cards .mv-tag{font:600 10px Inter,sans-serif;border-radius:999px;padding:2px 7px;text-align:center;max-width:110px;line-height:1.3}" +
    ".mv-tag.w{background:#FBF1DA;color:#8A6A1F}.mv-tag.ok{background:#E6F3EC;color:#1E7A4B}.mv-tag.bad{background:#FDECEC;color:#B42318}" +
    "#mvOv{position:fixed;inset:0;z-index:1800;background:rgba(15,30,53,.45);display:flex;align-items:center;justify-content:center;font-family:Inter,sans-serif}" +
    "#mvBox{width:min(560px,94vw);background:#fff;border-radius:14px;box-shadow:0 24px 60px rgba(15,30,53,.35);overflow:hidden;color:#0F1E35}" +
    "#mvBox .mv-h{display:flex;justify-content:space-between;align-items:center;padding:14px 18px;background:#0F1E35;color:#fff;font-size:15px}#mvBox .mv-h b{color:#E8C877}" +
    "#mvBox .mv-x{all:unset;cursor:pointer;font-size:22px;color:#fff;line-height:1}" +
    "#mvBox .mv-p{display:flex;gap:12px;align-items:center;padding:14px 18px;border-bottom:1px solid #EEF1F5}#mvBox .mv-p img{width:52px;height:52px;object-fit:contain;border:1px solid #EEF1F5;border-radius:8px}" +
    "#mvBox .mv-n{font-weight:600;font-size:13.5px;line-height:1.35}#mvBox .mv-s{font-size:12px;color:#667085;margin-top:3px}" +
    "#mvBox .mv-l{padding:12px 18px 6px;font:700 10.5px Inter,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8B909B}" +
    "#mvBox .mv-acc{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:0 18px}#mvBox .mv-acc label{display:flex;gap:8px;align-items:center;border:1px solid #D8DFEA;border-radius:9px;padding:9px 11px;font-size:13px;cursor:pointer}" +
    "#mvBox .mv-acc label:has(input:checked){border-color:#C9A24B;background:#FBF6E8;font-weight:600}" +
    "#mvBox .mv-d{display:flex;flex-wrap:wrap;gap:8px;padding:0 18px}#mvBox .mv-d span{background:#F4F6FA;border-radius:8px;padding:6px 10px;font-size:12.5px;color:#475569}#mvBox .mv-d b{color:#0F1E35}" +
    "#mvBox .mv-steps{margin:12px 18px 0;padding:10px 12px 10px 30px;background:#F8FAFC;border-radius:9px;font-size:12.5px;color:#475569;line-height:1.5}" +
    "#mvBox .mv-f{display:flex;justify-content:flex-end;gap:10px;padding:14px 18px}" +
    "#mvBox .mv-c{all:unset;cursor:pointer;padding:9px 16px;border-radius:9px;border:1px solid #D8DFEA;font-size:13px}" +
    "#mvBox .mv-go{all:unset;cursor:pointer;padding:9px 18px;border-radius:9px;background:#C9A24B;color:#0F1E35;font:700 13px Inter,sans-serif}#mvBox .mv-go[disabled]{opacity:.45;pointer-events:none}" +
    "#mvBox .mv-e{padding:0 18px 14px;color:#B42318;font-size:12px}";
  (document.head || document.documentElement).appendChild(st);
} catch (e) { console.warn("move listing", e); } })();
