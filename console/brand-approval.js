/* ===== AIKM APPROVED BRANDS (owner 15 Dec 2026: "approve brand name in each account, so that we push only approved products for listing
   in that account") =====
   Header button "Approved brands" on the Amazon page. Per Amazon account a list of brands. An account WITH a list lists ONLY those brands;
   an account with an EMPTY list lists every brand (as before).
   Where it is enforced:
     - Add ASIN name search: products of a brand not approved on the open account show a red tag and cannot be selected.
     - Robot (spapi-sync.js applyAddAsinRequests / applyPendingNewListings): reads Amazon's brand of the ASIN and stops it with status
       "brand_not_approved" (relists of a product already listed on the account are not stopped).
     - Add ASIN request list: such rows show "Brand not approved" + "Approve <brand> & retry".
   Data: main aikm_admin/brandApproval { a: { <acct>: { <key>: { n: name, at } } }, at }. Key = brand in lower case, letters + digits only.
   Firebase: 1 read per page open (cached 5 min), 1 write per change. Loaded by the block at the end of console/amazon-name-search.js
   (aikmBrandApprovalJs). ===== */
(function () {
  if (window.__aikmBrands) return; window.__aikmBrands = true;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var mdb = function () { return typeof fbDb !== "undefined" ? fbDb : null; };
  var acct = function () { try { return spapiCurrentAccount; } catch (e) { return "praso"; } };
  var toast = function (m, b) { try { spToast(m, b); } catch (e) { alert(m); } };
  var ACC = function () {
    var l = [["praso", "Praso Enterprises"], ["sastastore", "Sasta Store"], ["vishal", "Vishal E-Commerce"], ["munda", "Ecommerce Munda"], ["aikm", "AIKM Pharma"]];
    try { (SPAPI_ACCOUNTS || []).forEach(function (a) { if (a && a.label && !l.some(function (x) { return x[0] === a.label; })) l.push([a.label, a.name || a.label]); }); } catch (e) {}
    return l;
  };
  var key = function (b) { return String(b || "").toLowerCase().replace(/[^a-z0-9]/g, ""); };
  var D = { a: {} }, at = 0, busy = null, cur = null, q = "", sq = "";

  function load(force) {
    if (!force && at && Date.now() - at < 3e5) return Promise.resolve(D);
    if (busy) return busy;
    var db = mdb(); if (!db) return Promise.resolve(D);
    busy = db.collection("aikm_admin").doc("brandApproval").get().then(function (d) { D = d.exists ? d.data() : {}; D.a = D.a || {}; at = Date.now(); busy = null; refresh(); return D; },
      function (e) { busy = null; console.warn("brandApproval", e); return D; });
    return busy;
  }
  function listOf(a) { var m = (D.a || {})[a] || {}; return Object.keys(m).map(function (k) { return { k: k, n: (m[k] && m[k].n) || k }; }).sort(function (x, y) { return x.n.localeCompare(y.n); }); }
  /* same rule as the robot (spapi-sync.js brandApproved): equal, or one starts with the other (4+ letters) - "Dettol" approves "Dettol Healthcare" */
  function ok(a, brand) {
    var l = listOf(a); if (!l.length) return null;          // no list = every brand allowed
    var b = key(brand); if (!b) return false;
    return l.some(function (x) { return x.k === b || (x.k.length >= 4 && b.indexOf(x.k) === 0) || (b.length >= 4 && x.k.indexOf(b) === 0); });
  }
  function amzOf(a) { try { return JSON.parse(((D.amz || {})[a]) || "[]") || []; } catch (e) { return []; } }
  window.aikmBrands = { load: load, ok: ok, list: listOf, key: key, approve: approve, amz: amzOf, data: function () { return D; } };


  /* Praso's approved brands from Seller Central > View selling applications (owner 20 Dec 2026 screenshots). Saved ONCE when Praso has no list. */
  var PRASO_SEED = ["Domex", "Surf Excel", "Lux", "Godrej Magic", "Savlon", "L'Oreal", "Ayur", "TAC - The Ayurveda Co.", "The Ayurveda Co", "Pril", "Cinthol",
    "Boroline", "Hansaplast", "NW", "Palmolive", "Fair", "Tide", "Stanfresh", "Playgard", "Enafix", "Joy", "Baidyanath", "Wild Stone", "Tetmosol", "Nivea"];
  function seedPraso() { if (D.seedPraso || listOf("praso").length) return; var db = mdb(); if (!db) return;
    approve("praso", PRASO_SEED).then(function () { return db.collection("aikm_admin").doc("brandApproval").set({ seedPraso: Date.now() }, { merge: true }); })
      .then(function () { D.seedPraso = 1; }).catch(function (e) { console.warn("praso brand seed", e); }); }
  function approve(a, names) {
    var db = mdb(); if (!db) return Promise.reject(new Error("Not connected - reload the page"));
    var add = {}, n = 0, now = Date.now();
    names.forEach(function (nm) { nm = String(nm || "").replace(/\s+/g, " ").trim(); var k = key(nm); if (!k || add[k]) return; add[k] = { n: nm, at: now }; n++; });
    if (!n) return Promise.resolve(0);
    var a2 = {}; a2[a] = add;
    return db.collection("aikm_admin").doc("brandApproval").set({ a: a2, at: now }, { merge: true }).then(function () {
      D.a[a] = Object.assign({}, D.a[a] || {}, add); refresh(); return n; });
  }
  function remove(a, keys) {
    var db = mdb(); if (!db) return Promise.reject(new Error("Not connected"));
    var up = { at: Date.now() }; keys.forEach(function (k) { up["a." + a + "." + k] = firebase.firestore.FieldValue.delete(); });
    return db.collection("aikm_admin").doc("brandApproval").update(up).then(function () { keys.forEach(function (k) { if (D.a[a]) delete D.a[a][k]; }); refresh(); });
  }

  /* ---- styles ---- */
  var css = document.createElement("style");
  css.textContent =
    "#baOpen b{margin-left:6px;background:rgba(201,162,75,.25);color:inherit;border-radius:10px;padding:0 7px;font-size:11.5px;font-weight:600}" +
    ".ba-ov{position:fixed;inset:0;background:rgba(15,30,53,.5);z-index:1500;display:none;align-items:center;justify-content:center;padding:16px}" +
    ".ba-box{background:#fff;border-radius:16px;width:min(1180px,98vw);height:min(820px,94vh);display:flex;flex-direction:column;overflow:hidden;border-top:3px solid #C9A24B;box-shadow:0 24px 70px rgba(15,30,53,.3);font:13px/1.45 Inter,sans-serif;color:#14213D}" +
    ".ba-head{display:flex;align-items:flex-start;gap:14px;padding:18px 22px 14px;border-bottom:1px solid #F0ECE2}.ba-head h3{font:600 18px Lexend,sans-serif;margin:4px 0 0}" +
    ".ba-k{font:600 10.5px Lexend,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#B08A36}.ba-sub{font-size:12.5px;color:#6B7280;margin-top:4px}" +
    ".ba-x{all:unset;cursor:pointer;margin-left:auto;width:34px;height:34px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:20px;color:#4A5468}.ba-x:hover{background:#FBF9F4}" +
    ".ba-main{flex:1;display:grid;grid-template-columns:250px 1fr;min-height:0}" +
    ".ba-acc{border-right:1px solid #F0ECE2;background:#FBF9F4;padding:12px;overflow:auto;display:flex;flex-direction:column;gap:6px}" +
    ".ba-a{all:unset;cursor:pointer;display:block;padding:11px 13px;border-radius:12px;border:1px solid transparent}.ba-a:hover{background:#fff;border-color:#E7E1D3}" +
    ".ba-a.on{background:#fff;border-color:#C9A24B;box-shadow:0 0 0 3px rgba(201,162,75,.15)}.ba-a b{display:block;font:600 13.5px Lexend,sans-serif}" +
    ".ba-a span{display:inline-flex;margin-top:4px;font-size:11.5px;font-weight:600;border-radius:20px;padding:2px 9px}.ba-a .y{background:#E6F3EC;color:#1E7A4B}.ba-a .n{background:#F1F0EC;color:#4A5468}" +
    ".ba-a i{display:block;font-style:normal;font-size:11px;color:#8B909B;margin-top:3px}" +
    ".ba-r{display:flex;flex-direction:column;min-height:0;overflow:auto;padding:16px 20px;gap:16px}" +
    ".ba-rule{display:flex;gap:10px;align-items:center;border-radius:12px;padding:10px 14px;font-size:12.5px}.ba-rule.y{background:#E6F3EC;color:#14532D}.ba-rule.n{background:#FBF1DF;color:#7A4A00}" +
    ".ba-sec h4{display:flex;align-items:center;gap:10px;margin:0 0 10px;font:600 11px Lexend,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#B08A36}.ba-sec h4 i{flex:1;height:1px;background:linear-gradient(90deg,#EBDDBA,transparent)}" +
    ".ba-add{display:flex;gap:8px}.ba-add textarea{flex:1;min-height:42px;height:42px;resize:vertical;border:1px solid #E7E1D3;border-radius:10px;padding:10px 12px;font:13px Inter,sans-serif;outline:none;background:#FCFBF8}.ba-add textarea:focus{border-color:#C9A24B;background:#fff;box-shadow:0 0 0 3px rgba(201,162,75,.15)}" +
    ".ba-btn{all:unset;cursor:pointer;font:600 12.5px Inter,sans-serif;padding:0 14px;height:40px;border-radius:10px;display:inline-flex;align-items:center;gap:6px;white-space:nowrap;border:1px solid #E7E1D3;background:#fff;color:#0F1E35}.ba-btn:hover{border-color:#C9A24B;background:#F6EEDB}" +
    ".ba-btn.pri{background:linear-gradient(135deg,#E3C47A,#C9A24B);border:0;color:#0F1E35}.ba-btn.sm{height:32px;padding:0 11px;font-size:12px}.ba-btn.red{color:#B42318}" +
    ".ba-tools{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px}.ba-q{height:32px;border:1px solid #E7E1D3;border-radius:9px;padding:0 11px;font:12.5px Inter,sans-serif;width:200px;outline:none}.ba-q:focus{border-color:#C9A24B}" +
    ".ba-sel{height:32px;border:1px solid #E7E1D3;border-radius:9px;padding:0 8px;font:12.5px Inter,sans-serif;background:#fff;outline:none}" +
    ".ba-chips{display:flex;flex-wrap:wrap;gap:7px}.ba-c{display:inline-flex;align-items:center;gap:6px;background:#F6EEDB;border:1px solid #EBDDBA;border-radius:20px;padding:4px 6px 4px 12px;font-size:12.5px;font-weight:600}" +
    ".ba-c button{all:unset;cursor:pointer;width:18px;height:18px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#B08A36;font-size:14px}.ba-c button:hover{background:#fff;color:#B42318}" +
    ".ba-s{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:6px;border:1px dashed #D9CFB8;border-radius:20px;padding:4px 12px;font-size:12.5px;color:#4A5468;background:#fff}.ba-s:hover{border-style:solid;border-color:#C9A24B;background:#FBF6E8;color:#0F1E35}.ba-s em{font-style:normal;color:#8B909B;font-size:11px}" +
    ".ba-empty{color:#8B909B;font-size:12.5px;padding:6px 0}" +
    ".aa-tag.bn{background:#FCECEA!important;color:#B42318!important}" +
    "@media(max-width:800px){.ba-main{grid-template-columns:1fr}.ba-acc{flex-direction:row;overflow-x:auto;border-right:0;border-bottom:1px solid #F0ECE2}.ba-a{min-width:150px}}";
  document.head.appendChild(css);

  /* ---- header button ---- */
  function place(b) {
    var ref = $("rsOpen") || $("rlOpen") || $("psOpen") || $("aaOpen");
    if (b && ref && ref.parentNode && !(b.parentNode && b.parentNode.classList && b.parentNode.classList.contains("smn-p")) && (b.parentNode !== ref.parentNode || b.previousSibling !== ref)) ref.parentNode.insertBefore(b, ref.nextSibling);
  }
  function btn() {
    var b = $("baOpen"); if (b) { place(b); return b; }
    var ref = $("rsOpen") || $("rlOpen") || $("psOpen") || $("aaOpen"); if (!ref || !ref.parentNode) return null;
    b = document.createElement("button"); b.type = "button"; b.id = "baOpen"; b.className = ref.className || "aa-open";
    b.title = "Approved brands per account (from Seller Central > View selling applications) - check only, nothing is blocked";
    b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/><path d="M9 12l2 2 4-4"/></svg><span>Approved brands</span>';
    b.onclick = open; ref.parentNode.insertBefore(b, ref.nextSibling); place(b); return b;
  }
  function badge() {
    var b = btn(); if (!b) return; var n = listOf(acct()).length, x = b.querySelector("b");
    if (n) { if (!x) { x = document.createElement("b"); b.appendChild(x); } if (x.textContent !== String(n)) x.textContent = n; }
    else if (x) x.remove();
  }
  function refresh() { badge(); if ($("baOv") && $("baOv").style.display === "flex") draw(); }

  /* ---- brands seen in the LOTS catalogue (suggestions) + brands of products already listed on the open account ---- */
  function lotsProducts() { try { return (typeof lotsVendor !== "undefined" && lotsVendor && lotsVendor.products) || []; } catch (e) { return []; } }
  function lotsBrands() {
    var c = {}; lotsProducts().forEach(function (p) { var b = String(p && p.brand || "").replace(/\s+/g, " ").trim(); if (!b) return; var k = key(b); if (!k) return; (c[k] = c[k] || { n: b, c: 0 }).c++; });
    return Object.keys(c).map(function (k) { return { k: k, n: c[k].n, c: c[k].c }; }).sort(function (x, y) { return y.c - x.c; });
  }
  function sellingBrands() {
    var inv = []; try { inv = spapiInventoryRaw || []; } catch (e) {}
    var m = {}; try { m = STORE.asinLotsMap || {}; } catch (e) {}
    var byCode = {}; lotsProducts().forEach(function (p) { if (p && p.code) byCode[p.code] = p; });
    var out = {};
    inv.forEach(function (it) { if (!it || !it.asin || (it.account && it.account !== acct())) return; var r = m[String(it.asin).toUpperCase()] || m[it.asin]; if (!r) return;
      var parts = r.parts && r.parts.length ? r.parts : (r.code ? [{ code: r.code }] : []);
      parts.forEach(function (pt) { var p = byCode[pt.code]; var b = p && String(p.brand || "").trim(); if (b) out[key(b)] = b; }); });
    return Object.keys(out).map(function (k) { return out[k]; });
  }

  /* ---- pop-up ---- */
  function overlay() {
    var o = $("baOv"); if (o) return o;
    document.body.insertAdjacentHTML("beforeend", '<div class="ba-ov" id="baOv"><div class="ba-box"><div class="ba-head"><div><div class="ba-k">Listing control</div><h3>Approved brands per account</h3>' +
      '<div class="ba-sub">CHECK ONLY: Add ASIN shows ✓ approved / ⚠ not approved for the account you list on. Nothing is blocked - the robot lists every brand.</div></div>' +
      '<button type="button" class="ba-x" id="baX" title="Close (Esc)">×</button></div><div class="ba-main"><div class="ba-acc" id="baAcc"></div><div class="ba-r" id="baR"></div></div></div></div>');
    o = $("baOv");
    o.addEventListener("click", async function (e) {
      if (e.target === o || e.target.closest("#baX")) { o.style.display = "none"; return; }
      var t = e.target.closest("[data-ac]"); if (t) { cur = t.dataset.ac; q = ""; draw(); return; }
      t = e.target.closest("[data-rm]"); if (t) { try { await remove(cur, [t.dataset.rm]); toast("Removed"); } catch (err) { toast("⚠ Not saved: " + (err.message || err), true); } return; }
      t = e.target.closest("[data-sg]"); if (t) { try { await approve(cur, [t.dataset.sg]); toast("✓ " + t.dataset.sg + " approved"); } catch (err) { toast("⚠ Not saved: " + (err.message || err), true); } return; }
      if (e.target.closest("#baAdd")) {
        var names = $("baIn").value.split(/[\n,;\t]+/).map(function (s) { return s.trim(); }).filter(Boolean);
        if (!names.length) return toast("Type a brand name (or paste many, one per line)", true);
        try { var n = await approve(cur, names); $("baIn").value = ""; toast("✓ " + n + " brand" + (n === 1 ? "" : "s") + " approved"); } catch (err) { toast("⚠ Not saved: " + (err.message || err), true); }
        return;
      }
      t = e.target.closest("[data-amzall]"); if (t) {
        var al = amzOf(cur).filter(function (x) { return t.dataset.amzall === "all" || x[2] > 0; }).map(function (x) { return x[0]; });
        if (!al.length) return toast("Nothing to approve", true);
        if (!confirm("Approve " + al.length + " brands that are live on Amazon for " + nameOf(cur) + "?\nAfter this, " + nameOf(cur) + " lists ONLY approved brands.")) return;
        try { var n4 = await approve(cur, al); toast("✓ " + n4 + " brands from Amazon approved"); } catch (err) { toast("⚠ Not saved: " + (err.message || err), true); }
        return;
      }
      if (e.target.closest("#baSell")) {
        var sb = sellingBrands(); if (!sb.length) return toast("No mapped products with a brand found on this account yet", true);
        try { var n2 = await approve(cur, sb); toast("✓ " + n2 + " brands of products already listed here approved"); } catch (err) { toast("⚠ Not saved: " + (err.message || err), true); }
        return;
      }
      if (e.target.closest("#baCopy")) {
        var from = $("baFrom").value; if (!from) return toast("Choose an account to copy from", true);
        var l = listOf(from); if (!l.length) return toast("That account has no approved brands", true);
        try { var n3 = await approve(cur, l.map(function (x) { return x.n; })); toast("✓ " + n3 + " brands copied"); } catch (err) { toast("⚠ Not saved: " + (err.message || err), true); }
        return;
      }
      if (e.target.closest("#baClear")) {
        var all = listOf(cur); if (!all.length) return;
        if (!confirm("Remove all " + all.length + " approved brands of this account?\nThe account will then list EVERY brand again.")) return;
        try { await remove(cur, all.map(function (x) { return x.k; })); toast("All removed - this account lists every brand"); } catch (err) { toast("⚠ Not saved: " + (err.message || err), true); }
      }
    });
    o.addEventListener("input", function (e) { if (e.target.id === "baQ") { q = e.target.value; drawChips(); } if (e.target.id === "baSQ") { sq = e.target.value; drawSug(); } });
    o.addEventListener("keydown", function (e) { if (e.target.id === "baIn" && e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("baAdd").click(); } });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && o.style.display === "flex") o.style.display = "none"; });
    return o;
  }
  function nameOf(a) { var x = ACC().find(function (y) { return y[0] === a; }); return x ? x[1] : a; }
  function draw() {
    if (!cur) cur = acct();
    $("baAcc").innerHTML = ACC().map(function (a) { var n = listOf(a[0]).length;
      return '<button type="button" class="ba-a' + (a[0] === cur ? " on" : "") + '" data-ac="' + a[0] + '"><b>' + esc(a[1]) + "</b>" +
        (n ? '<span class="y">' + n + " approved brand" + (n === 1 ? "" : "s") + "</span><i>Only these brands are listed</i>" : '<span class="n">All brands allowed</span><i>No brand list yet</i>') + "</button>"; }).join("");
    var n = listOf(cur).length, others = ACC().filter(function (a) { return a[0] !== cur && listOf(a[0]).length; });
    $("baR").innerHTML =
      '<div class="ba-rule ' + (n ? "y" : "n") + '">' + (n ? "✓ <b>" + esc(nameOf(cur)) + "</b> lists only the " + n + " brand" + (n === 1 ? "" : "s") + " below. Other brands get a ⚠ warning in Add ASIN (not blocked)."
        : "⚠ <b>" + esc(nameOf(cur)) + "</b> has no brand list, so every brand can be listed. Add brands below to allow only those.") + "</div>" +
      '<div class="ba-sec"><h4>Add brands<i></i></h4><div class="ba-add"><textarea id="baIn" placeholder="Type a brand, or paste many (one per line or comma separated)… e.g. Dettol, Colgate, Tata"></textarea><button type="button" class="ba-btn pri" id="baAdd">✓ Approve</button></div>' +
      '<div class="ba-tools" style="margin:10px 0 0">' + (cur === acct() ? '<button type="button" class="ba-btn sm" id="baSell" title="Approve the brands of products already listed on this account (from the saved mappings)">Add brands already listed here</button>' : "") +
      (others.length ? '<select class="ba-sel" id="baFrom"><option value="">Copy from account…</option>' + others.map(function (a) { return '<option value="' + a[0] + '">' + esc(a[1]) + " (" + listOf(a[0]).length + ")</option>"; }).join("") + '</select><button type="button" class="ba-btn sm" id="baCopy">Copy</button>' : "") + "</div></div>" +
      amzHtml() +
      '<div class="ba-sec"><h4>Approved on ' + esc(nameOf(cur)) + " · " + n + '<i></i></h4><div class="ba-tools"><input class="ba-q" id="baQ" placeholder="Search approved brands" value="' + esc(q) + '">' +
      (n ? '<button type="button" class="ba-btn sm red" id="baClear" style="margin-left:auto">Remove all</button>' : "") + '</div><div class="ba-chips" id="baChips"></div></div>' +
      '<div class="ba-sec"><h4>Brands in your LOTS catalogue · click to approve<i></i></h4><div class="ba-tools"><input class="ba-q" id="baSQ" placeholder="Search brands" value="' + esc(sq) + '"></div><div class="ba-chips" id="baSug"></div></div>';
    drawChips(); drawSug();
  }
  function amzHtml() {
    var l = amzOf(cur), at2 = ((D.amzAt || {})[cur]) || 0;
    if (!l.length) return '<div class="ba-sec"><h4>Brands live on Amazon<i></i></h4><div class="ba-empty">Not read yet - the robot reads the brand of every listing of this account from Amazon at its next full sync (every 2 hours).</div></div>';
    var have = {}; listOf(cur).forEach(function (x) { have[x.k] = 1; });
    var isOk = function (b) { var k = key(b); return listOf(cur).some(function (x) { return x.k === k || (x.k.length >= 4 && k.indexOf(x.k) === 0) || (k.length >= 4 && x.k.indexOf(k) === 0); }); };
    var notYet = l.filter(function (x) { return !isOk(x[0]); }), stockN = notYet.filter(function (x) { return x[2] > 0; }).length;
    return '<div class="ba-sec"><h4>Brands live on Amazon · ' + l.length + ' (from Amazon, ' + (at2 ? new Date(at2).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "") + ')<i></i></h4>' +
      '<div class="ba-tools">' + (notYet.length ? '<button type="button" class="ba-btn sm pri" data-amzall="all">✓ Approve all ' + notYet.length + '</button>' +
        (stockN && stockN < notYet.length ? '<button type="button" class="ba-btn sm" data-amzall="stock">Approve ' + stockN + ' with stock</button>' : "") : '<span class="ba-empty">✓ All brands live on Amazon are approved</span>') +
      '<span class="ba-empty" style="margin-left:auto">Amazon brand of every listing on this account · N = listings</span></div><div class="ba-chips">' +
      l.map(function (x) { var ok2 = isOk(x[0]);
        return ok2 ? '<span class="ba-c" style="background:#E6F3EC;border-color:#BFE3CE;color:#14532D;padding-right:12px" title="Approved">✓ ' + esc(x[0]) + ' <em style="font-style:normal;color:#5E8F72;font-size:11px">' + x[1] + "</em></span>"
          : '<button type="button" class="ba-s" data-sg="' + esc(x[0]) + '" title="' + x[1] + " listings, " + x[2] + ' in stock - click to approve">+ ' + esc(x[0]) + " <em>" + x[1] + "</em></button>"; }).join("") + "</div></div>";
  }
  function drawChips() {
    var s = key(q), l = listOf(cur).filter(function (x) { return !s || x.k.indexOf(s) >= 0; });
    $("baChips").innerHTML = l.length ? l.map(function (x) { return '<span class="ba-c">' + esc(x.n) + '<button type="button" data-rm="' + esc(x.k) + '" title="Remove">×</button></span>'; }).join("")
      : '<div class="ba-empty">' + (q ? "No approved brand matches." : "No brands approved yet - every brand can be listed on this account.") + "</div>";
  }
  function drawSug() {
    var el = $("baSug"); if (!el) return;
    var have = {}; listOf(cur).forEach(function (x) { have[x.k] = 1; });
    if (!lotsProducts().length) {
      el.innerHTML = '<div class="ba-empty">Loading LOTS catalogue…</div>';
      try { var ld = typeof loadLotsCatalog === "function" && loadLotsCatalog(); ld && ld.then && ld.then(function () { if (lotsProducts().length) drawSug(); }); } catch (e) {}
      return;
    }
    var s = key(sq), l = lotsBrands().filter(function (x) { return !have[x.k] && (!s || x.k.indexOf(s) >= 0); });
    el.innerHTML = l.length ? l.slice(0, s ? 120 : 60).map(function (x) { return '<button type="button" class="ba-s" data-sg="' + esc(x.n) + '">+ ' + esc(x.n) + " <em>" + x.c + "</em></button>"; }).join("") +
      (l.length > (s ? 120 : 60) ? '<div class="ba-empty" style="width:100%">' + (l.length - (s ? 120 : 60)) + " more - search to find them</div>" : "")
      : '<div class="ba-empty">No more brands' + (sq ? " match" : "") + ".</div>";
  }
  function open() { var o = overlay(); cur = acct(); o.style.display = "flex"; draw(); load(true); }

  /* ---- Add ASIN request list: robot status "brand_not_approved" -> clear label + one-click approve & retry ---- */
  /* Brand check on EVERY waiting row of the Add ASIN request list (owner 15 Dec 2026, "I want brand approved here, so a listing
     whose brand is not approved on this account is not pushed"). Brand = robot's Amazon brand (doc field, after it read Amazon)
     else the LOTS product's brand (by barcode / ASIN). Chip: green approved / red NOT approved (robot will not list) + Approve /
     grey "No approved list on this account - every brand is listed" + Set up. 0 extra Firebase reads. */
  var BMAP = null, BMAPn = -1;
  function brandMap() {
    var ps = lotsProducts(); if (BMAP && BMAPn === ps.length) return BMAP;
    BMAP = {}; BMAPn = ps.length;
    ps.forEach(function (p) { var br = String(p.brand || "").trim(); if (!br) return;
      String((p.barcode || "") + " " + (p.asin || "")).toUpperCase().split(/[^A-Z0-9]+/).forEach(function (c) { if (c.length >= 8 && !BMAP[c]) BMAP[c] = br; }); });
    return BMAP;
  }
  var ROWBR = {};   // doc id -> brand the robot saved (filled from the row's own text / the brand_not_approved retry)
  function brandChips() {
    var list = $("aaList"); if (!list) return;
    var a = acct(), l = listOf(a), stamp = a + "|" + at + "|" + l.map(function (x) { return x.k; }).join(","), m = brandMap();
    list.querySelectorAll("tr").forEach(function (tr) {
      var del = tr.querySelector('[data-aa="del"]'), id = del && del.dataset.asin; if (!id) return;
      var pill = tr.querySelector(".pill"), st = pill ? pill.textContent.trim().toLowerCase() : "";
      if (/listed|live|done|brand not approved|brand_not_approved/.test(st) && !/waiting/.test(st)) { var old = tr.querySelector(".ba-rc"); if (old) old.remove(); return; }
      var cell = tr.cells && tr.cells[1]; if (!cell) return;
      var ex = cell.querySelector(".ba-rc"); if (ex && ex.dataset.s === stamp) return;
      var code = String(id).replace(/^[^_]*_/, "").toUpperCase(), txt = (tr.textContent || "").toUpperCase();
      var br = ROWBR[id] || m[code] || "";
      if (!br) { var mm = txt.match(/\b(\d{8,14}|B0[A-Z0-9]{8})\b/g) || []; for (var i = 0; i < mm.length && !br; i++) br = m[mm[i]] || ""; }
      var okv = l.length ? (br ? ok(a, br) : false) : null, h;
      if (okv === null) h = '<span class="ba-rc n" title="This account has no approved-brand list yet. Open Approved brands to add it.">Brand ' + esc(br || "?") + ' · no approved list on this account <button data-ba-setup>Set up</button></span>';
      else if (okv) h = '<span class="ba-rc y">✓ Brand ' + esc(br) + ' approved</span>';
      else h = '<span class="ba-rc x" title="This brand is not in the account\'s approved list (Seller Central > View selling applications). Amazon may refuse the listing.">⚠ Brand ' + esc(br || "unknown") + ' not in approved list · check before listing' + (br ? ' <button data-ba-rowok="' + esc(br) + '">Approve</button>' : '') + '</span>';
      if (ex) ex.remove();
      var d = document.createElement("div"); d.className = "ba-rcw"; d.innerHTML = h; d.firstChild.dataset.s = stamp; cell.appendChild(d.firstChild);
    });
  }
  var rcCss = document.createElement("style");
  rcCss.textContent = ".ba-rc{display:inline-flex;align-items:center;gap:6px;margin-top:5px;padding:2px 9px;border-radius:20px;font:600 11.5px Inter,sans-serif;line-height:18px}" +
    ".ba-rc.y{background:#E7F6EC;color:#1E7A4B}.ba-rc.x{background:#FCECEA;color:#B42318}.ba-rc.n{background:#F3EEE3;color:#6B6252}" +
    ".ba-rc button{all:unset;cursor:pointer;padding:0 8px;border-radius:10px;background:#fff;border:1px solid currentColor;font:600 11px Inter,sans-serif}.ba-rc button:hover{background:#0F1E35;color:#fff;border-color:#0F1E35}";
  document.head.appendChild(rcCss);
  document.addEventListener("click", function (e) {
    var s = e.target.closest && e.target.closest("[data-ba-setup]");
    if (s) { e.stopPropagation(); e.preventDefault(); return open(); }
    var b = e.target.closest && e.target.closest("[data-ba-rowok]"); if (!b) return; e.stopPropagation(); e.preventDefault();
    var br = b.dataset.baRowok, a = acct();
    if (!confirm("Add brand \"" + br + "\" to the approved list of " + nameOf(a) + "?")) return;
    approve(a, [br]).then(function () { toast("✓ " + br + " approved on " + nameOf(a)); brandChips(); }).catch(function (err) { toast("⚠ Not saved: " + (err.message || err), true); });
  }, true);

  function markList() {
    var list = $("aaList"); if (!list) return;
    list.querySelectorAll("tr").forEach(function (tr) {
      var pill = tr.querySelector(".pill"); if (!pill || pill.textContent.trim() !== "brand_not_approved" || tr.querySelector("[data-ba-ok]")) return;
      pill.textContent = "Brand not approved"; pill.className = "pill bad";
      var del = tr.querySelector('[data-aa="del"]'), id = del && del.dataset.asin; if (!id) return;
      del.insertAdjacentHTML("beforebegin", '<button class="aa-mini" data-ba-ok="' + esc(id) + '" title="Approve this brand on this account and send the row to the robot again">Approve brand & retry</button>');
    });
  }
  document.addEventListener("click", async function (e) {
    var b = e.target.closest && e.target.closest("[data-ba-ok]"); if (!b) return; e.stopPropagation();
    var sdb = typeof fbDbSpapi !== "undefined" ? fbDbSpapi : null; if (!sdb) return toast("Not connected - reload the page", true);
    try {
      var ref = sdb.collection("spapiAddAsin").doc(b.dataset.baOk), d = await ref.get(), r = d.exists ? d.data() : {};
      var br = String(r.brand || "").trim();
      if (!br) { br = (prompt("Brand name to approve on " + nameOf(r.account || acct()) + ":", "") || "").trim(); if (!br) return; }
      if (!confirm("Approve brand \"" + br + "\" on " + nameOf(r.account || acct()) + " and list this product?")) return;
      await approve(r.account || acct(), [br]);
      await ref.set({ status: "pending", error: null, requestedAt: Date.now() }, { merge: true });
      toast("✓ " + br + " approved · queued again");
    } catch (err) { toast("⚠ Not saved: " + (err.message || err), true); }
  }, true);

  // redraw the open Add ASIN search once the brand list has loaded / changed, so the red tags appear
  var drawnAt = -1;
  function rerenderOnce() { if (drawnAt === at) return; drawnAt = at; var i = $("aaName"); if (i && i.value.trim().length >= 2) i.dispatchEvent(new Event("input")); }
  var lastAcct = null;
  (function loop() {
    try {
      btn(); if (lastAcct !== acct()) { lastAcct = acct(); badge(); drawnAt = -1; }
      markList(); brandChips(); rerenderOnce();
    } catch (e) {}
    setTimeout(loop, 700);
  })();
  load().then(seedPraso);
})();
