/* AIKM Admin Console — Meesho + Snapdeal page inside the Easy Ship tab.
   A switch in the Easy Ship top bar flips between [Amazon Easy Ship | Meesho + Snapdeal].
   The Meesho page is its own block (#tab-mp) shown in place of #tab-easyship, same .esx design (styles + helpers window.aikmEsx from easyship-tab.js).
   Loaded by the block at the end of console/easyship-tab.js (aikmMeeshoJs).
   Data: aikm-oms-sync Firestore, aikm_admin/marketplacePack (written by marketplace-pack.js). */
(function () {
  if (window.__aikmMeesho) return; window.__aikmMeesho = true;
  var REPO = "pransu49/oms-sync", WF = "marketplace-pack.yml", TK = "aikm_gh_sync_token", MODE_KEY = "aikm_es_mode";
  var OMS_CFG = { apiKey: "AIzaSyCKvAQr48JeVTJzvwcCg0YBNf7SBdaCVsk", authDomain: "aikm-oms-sync.firebaseapp.com", projectId: "aikm-oms-sync",
    storageBucket: "aikm-oms-sync.firebasestorage.app", messagingSenderId: "464184383750", appId: "1:464184383750:web:4fb422b90e519a87d76687" };

  var data = {}, unsub = null, mpDb = null;
  var mode = "amazon"; try { mode = localStorage.getItem(MODE_KEY) === "meesho" ? "meesho" : "amazon"; } catch (e) {}
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function when(ts) { if (!ts) return ""; return new Date(ts).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }); }
  function nice(iso) { if (!iso) return ""; return new Date(iso + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }); }
  function toast(msg, warn) {
    var t = document.createElement("div"); t.className = "mh-toast" + (warn ? " warn" : ""); t.textContent = msg;
    document.body.appendChild(t); requestAnimationFrame(function () { t.classList.add("show"); });
    setTimeout(function () { t.classList.remove("show"); setTimeout(function () { t.remove(); }, 300); }, 4500);
  }
  function table(head, rows) {
    return '<div class="table-scroll" style="max-height:360px;"><table class="data"><thead><tr>' + head.map(function (h) { return "<th>" + h + "</th>"; }).join("") +
      "</tr></thead><tbody>" + rows.join("") + "</tbody></table></div>";
  }
  function kpi(id, label, subId) {
    return '<div class="cx-kpi"><div class="cx-kpi-label" id="' + id + 'L">' + label + '</div><div class="cx-kpi-num" id="' + id + '">–</div><div class="cx-kpi-sub" id="' + subId + '">&nbsp;</div></div>';
  }
  function db() {
    if (mpDb) return mpDb;
    if (typeof firebase === "undefined" || !firebase.initializeApp || !firebase.firestore) return null;
    try { var app = (firebase.apps || []).filter(function (a) { return a.name === "omsSync" || (a.options && a.options.projectId === "aikm-oms-sync"); })[0] || firebase.initializeApp(OMS_CFG, "omsSync"); mpDb = app.firestore(); } catch (e) { return null; }
    return mpDb;
  }
  function mainDb() { return typeof fbDb !== "undefined" && fbDb ? fbDb : null; }

  /* ---------- mount: switch in the top bar + the Meesho page ---------- */
  function mount() {
    var sub = $("subtab-easyship"), tab = $("tab-easyship");
    if (!sub || !tab) return false;
    if ($("tab-mp")) return true;
    // existing Easy Ship top-bar items get a marker so they can be hidden in Meesho mode
    [].slice.call(sub.children).forEach(function (el) { el.setAttribute("data-es-ctl", "1"); });
    var label = sub.querySelector(".subtab-label"); if (label) label.style.display = "none";
    var sw = document.createElement("div");
    sw.className = "mp-switch"; sw.id = "mpSwitch"; sw.setAttribute("role", "tablist");
    sw.innerHTML = '<button type="button" role="tab" data-mode="amazon"><i class="ti ti-brand-amazon"></i>Amazon Easy Ship</button>' +
      '<button type="button" role="tab" data-mode="meesho"><i class="ti ti-shopping-bag"></i>Meesho + Snapdeal</button>';
    sub.insertBefore(sw, sub.firstChild);
    var ctl = document.createElement("div");
    ctl.id = "mpCtl"; ctl.style.cssText = "display:none;flex:1;align-items:center;gap:10px;";
    ctl.innerHTML = '<span style="flex:1"></span>' +
      '<div class="esx-more"><button type="button" class="subbtn esx-more-btn" title="More: Preview, Test 1 order" aria-label="More"><i class="ti ti-dots"></i></button><div class="esx-menu">' +
        '<button type="button" id="mpDryBtn"><i class="ti ti-eye"></i><span>Preview<small>See what would be packed — packs nothing</small></span></button>' +
        '<button type="button" id="mpTestBtn"><i class="ti ti-flask"></i><span>Test 1 order</span></button>' +
        '<div class="esx-foot">Auto 11:30 AM, Mon–Sat · packs all New Meesho + Snapdeal orders · labels also on Telegram</div>' +
      '</div></div>' +
      '<button type="button" class="subbtn mp-btn-main" id="mpRunBtn"><i class="ti ti-player-play-filled"></i> Run now</button>';
    sub.appendChild(ctl);
    sw.addEventListener("click", function (e) { var b = e.target.closest("button[data-mode]"); if (b) setMode(b.dataset.mode); });

    var p = document.createElement("div");
    p.id = "tab-mp"; p.style.display = "none";
    p.innerHTML = '<div class="esx">' +
      '<section class="esx-hero"><div class="esx-hero-txt"><div class="esx-eyebrow" id="mpEyebrow">Meesho + Snapdeal</div>' +
        '<div class="esx-title" id="mpTitle">Loading…</div><div class="esx-sub"><span class="esx-dot" id="mpDot"></span><span id="mpSub">Connecting…</span></div></div>' +
        '<div class="esx-acts"><button type="button" class="esx-btn esx-ghost" id="mpPickPdfBtn" style="display:none !important;background:rgba(255,255,255,.08) !important;color:#fff !important;border:1px solid rgba(255,255,255,.28) !important;"><i class="ti ti-list-check"></i> Picklist PDF</button>' +
        '<button type="button" class="esx-btn esx-gold" id="mpAllBtn" style="display:none !important;background:linear-gradient(180deg,#E7C866,#D4AF37) !important;color:#1A1405 !important;border:0 !important;"><i class="ti ti-download"></i> Download all labels</button></div>' +
        '<div class="esx-prog" id="mpProg" style="display:none"></div></section>' +
      '<div id="mpNote"></div>' +
      '<div class="esx-stats" id="mpStats"></div>' +
      '<section class="esx-card" id="mpIssues" style="display:none"></section>' +
      '<div class="esx-grid"><div class="esx-col">' +
        '<section class="esx-card"><div class="esx-ch"><h3>Labels</h3><span class="esx-cnt" id="mpLabelsFor"></span></div><div id="mpLabels"></div></section>' +
        '<section class="esx-card" id="mpPrevCard" style="display:none"><div class="esx-ch"><h3>Waiting in New</h3><span class="esx-cnt" id="mpPrevCount"></span></div><div id="mpPrev"></div></section>' +
      '</div><div class="esx-col">' +
        '<section class="esx-card"><div class="esx-ch"><h3>Picklist</h3><span class="esx-cnt" id="mpPickCount"></span></div><div id="mpPick"></div></section>' +
      "</div></div></div>";
    tab.insertAdjacentElement("afterend", p);

    $("mpRunBtn").addEventListener("click", function () { runNow({ dry_run: "false", limit: "0" }, "Pack ALL New Meesho + Snapdeal orders now?"); });
    $("mpTestBtn").addEventListener("click", function () { runNow({ dry_run: "false", limit: "1" }, "Pack just 1 Meesho / Snapdeal order as a test?"); });
    $("mpDryBtn").addEventListener("click", function () { runNow({ dry_run: "true", limit: "0" }); });
    apply();
    if (data.live) render();
    return true;
  }

  function easyOpen() { return !!document.querySelector('.tabbtn.active[data-tab="easyship"]'); }
  function setMode(m) { mode = m; try { localStorage.setItem(MODE_KEY, m); } catch (e) {} apply(); }
  function apply() {
    var sub = $("subtab-easyship"), tab = $("tab-easyship"), p = $("tab-mp"); if (!sub || !tab || !p) return;
    var open = easyOpen(), mp = mode === "meesho";
    [].slice.call(document.querySelectorAll("#mpSwitch button")).forEach(function (b) { var on = b.dataset.mode === mode; b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false"); });
    [].slice.call(sub.querySelectorAll("[data-es-ctl]")).forEach(function (el) { if (el.classList.contains("subtab-label")) return; if (mp) el.style.setProperty("display", "none", "important"); else el.style.removeProperty("display"); });
    $("mpCtl").style.display = mp ? "flex" : "none";
    // Easy Ship page: hide it in Meesho mode (only while the Easy Ship tab is open; otherwise leave it to the console)
    if (open) tab.style.display = mp ? "none" : ""; else tab.style.display = "";
    p.style.display = open && mp ? "block" : "none";
    if (open && mp) listen(); else stop();
  }

  /* ---------- live data: only while the Meesho page is showing ---------- */
  function listen() {
    if (unsub || !db()) return;
    unsub = db().collection("aikm_admin").doc("marketplacePack").onSnapshot(function (d) { data = d.exists ? d.data() : {}; render(); }, function () { setState("bad", "Could not read Meesho data — refresh the page"); });
  }
  function stop() { if (unsub) { unsub(); unsub = null; } }
  document.addEventListener("click", function (e) { if (e.target.closest(".tabbtn[data-tab]")) setTimeout(function () { mount(); apply(); }, 0); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); else apply(); });
  setInterval(function () { if (mount()) apply(); }, 1500);

  function X() { return window.aikmEsx; }
  function setState(cls, txt) { if (X() && $("mpTitle")) X().hero("mp", { eyebrow: $("mpEyebrow").textContent, title: cls === "run" ? "Starting…" : "Could not start", sub: txt, state: cls }); }

  function render() {
    if (!$("tab-mp") || !X()) return;
    var E = X(), live = data.live || {}, last = data.last || null, dry = data.lastDry || null;
    var running = live.state === "running" && Date.now() - new Date(live.updatedAt).getTime() < 12 * 60000;
    ["mpRunBtn", "mpTestBtn", "mpDryBtn"].forEach(function (id) { if ($(id)) $(id).disabled = running; });
    var showDry = dry && (!last || dry.at > last.finishedAt);

    var files = (last && last.files) || {}, accs = Object.keys(files).filter(function (a) { return files[a].pages; });
    var nLab = accs.reduce(function (a, k) { return a + files[k].pages; }, 0);
    var pk = (last && last.picklist) || [], units = pk.reduce(function (a, x) { return a + x.qty; }, 0);
    E.hero("mp", {
      eyebrow: "Meesho + Snapdeal" + (last ? "  ·  " + E.day(last.date) : ""),
      title: running ? "Packing orders…" : nLab ? nLab + " labels ready" : "No labels yet",
      sub: running ? (live.step || "Working") : live.state === "failed" ? "Last run failed — " + (live.step || "") : last ? "Packed " + E.when(last.finishedAt) + " · " + (last.trigger === "schedule" ? "auto 11:30 AM" : "started by hand") : "Tap Run now to pack New orders",
      state: running ? "run" : live.state === "failed" ? "bad" : last ? "ok" : ""
    });
    $("mpAllBtn").style.setProperty("display", (accs.some(function (a) { return (files[a].docIds || []).length; }) && !running) ? "inline-flex" : "none", "important");
    $("mpPickPdfBtn").style.setProperty("display", (pk.length && !running && window.aikmPicklistPdf) ? "inline-flex" : "none", "important");
    $("mpNote").innerHTML = showDry ? '<div class="esx-note"><i class="ti ti-eye"></i><span><b>Preview</b> (nothing packed) · ' + (dry.wouldPack || 0) + " orders waiting in New · " + E.when(dry.at) + "</span></div>" : "";

    var failed = (last && last.failed) || [], check = (last && last.check) || [], att = failed.length + check.length;
    $("mpStats").innerHTML =
      E.stat("Orders packed", last ? last.packed || 0 : "–", last ? "on " + nice(last.date) : "") +
      E.stat("Units to pick", last ? units : "–", last ? pk.length + " products" : "") +
      E.stat("Needs attention", last ? att : "–", att ? "tap to see" : last ? "all clear" : "", att > 0, att ? "mpIssues" : "") +
      E.stat("Waiting in New", showDry ? dry.wouldPack || 0 : "–", showDry ? "preview " + E.when(dry.at) : "More → Preview");

    E.issues("mpIssues", [
      { key: "f", label: "Not packed", rows: failed, hint: "Fix in OMS Guru, then Run now again.", head: ["Order", "Account", "Product", "Reason"],
        row: function (f) { return "<tr>" + E.oidCell(f.orderId) + E.acctCell(f.account) + "<td>" + esc(E.pname(f.sku)) + "</td>" + E.whyCell(f.reason) + "</tr>"; } },
      { key: "c", label: "Check in OMS", rows: check, hint: "Has a label but still in New, or the order page did not open.", head: ["Order", "Account", "Reason"],
        row: function (f) { return "<tr>" + E.oidCell(f.orderId) + E.acctCell(f.account) + E.whyCell(f.reason, 1) + "</tr>"; } }
    ]);

    // labels: this run + earlier runs (folded)
    $("mpLabelsFor").textContent = last ? nice(last.date) : "";
    var h = accs.map(function (a) { var f = files[a]; return E.labelRow(a, f.pages, f.sizeKB, f.missing && f.missing.length ? " · " + f.missing.length + " missing" : "", 'data-mp-dl="' + esc(a) + '" data-mp-run="' + esc(last.runId) + '"'); }).join("");
    var old = "", oldN = 0;
    (data.history || []).forEach(function (r) { if (!last || r.runId === last.runId) return; Object.keys(r.files || {}).forEach(function (a) { if (!r.files[a].pages) return; oldN++; old += E.labelRow(a, r.files[a].pages, 0, " · " + nice(r.date), 'data-mp-dl="' + esc(a) + '" data-mp-run="' + esc(r.runId) + '"', true); }); });
    $("mpLabels").innerHTML = (h || E.empty("ti-file-off", "No labels yet")) + (oldN ? "<details><summary>Earlier runs · " + oldN + " files</summary>" + old + "</details>" : "");

    $("mpPickCount").textContent = pk.length ? units + " units · " + pk.length + " products" : "";
    $("mpPick").innerHTML = pk.length ? E.pickTable(pk) : E.empty("ti-list-check", "Shows after orders are packed");

    var pv = showDry ? dry.preview || [] : [];
    $("mpPrevCard").style.display = showDry ? "" : "none";
    $("mpPrevCount").textContent = pv.length + " orders · preview";
    $("mpPrev").innerHTML = pv.length ? E.tbl(["Order", "Account", "Product"], pv.map(function (o) { return '<tr><td class="mono">' + esc(o.orderId) + "</td><td>" + esc(o.account) + "</td><td>" + esc(E.pname(o.sku)) + "</td></tr>"; })) : E.empty("ti-inbox", "No Meesho / Snapdeal orders in New");
  }

  document.addEventListener("click", async function (e) {
    var btn = e.target.closest("#mpPickPdfBtn"); if (!btn || !data.last || !window.aikmPicklistPdf) return;
    var L = data.last, acc = {}; Object.keys(L.files || {}).forEach(function (a) { if (L.files[a].pages) acc[a] = L.files[a].pages; });
    var old = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<i class="ti ti-loader"></i> Building…';
    try { await window.aikmPicklistPdf({ title: "Meesho + Snapdeal", dateLabel: nice(L.date), pk: L.picklist || [], orders: L.packed, accounts: acc, file: "Picklist_Meesho_Snapdeal_" + (L.date || "") + ".pdf" }); }
    catch (err) { toast("Picklist PDF failed: " + err.message, true); }
    btn.disabled = false; btn.innerHTML = old;
  });

  /* ---------- downloads ---------- */
  function fileFor(acc, runId) {
    if (data.last && data.last.runId === runId) return (data.last.files || {})[acc];
    var r = (data.history || []).filter(function (h) { return h.runId === runId; })[0];
    return r && r.files && r.files[acc];
  }
  async function bytesOf(f) {
    var parts = await Promise.all((f.docIds || []).map(function (id) { return db().collection("aikm_admin").doc("marketplacePack").collection("labels").doc(id).get(); }));
    var arrs = parts.map(function (d) { var b = d.get("data"); return b && b.toUint8Array ? b.toUint8Array() : new Uint8Array(0); });
    var n = arrs.reduce(function (a, x) { return a + x.length; }, 0), out = new Uint8Array(n), o = 0;
    arrs.forEach(function (x) { out.set(x, o); o += x.length; });
    return out;
  }
  function saveBlob(blob, name) {
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  document.addEventListener("click", async function (e) {
    var btn = e.target.closest("[data-mp-dl]"); if (!btn || !db()) return;
    var f = fileFor(btn.dataset.mpDl, btn.dataset.mpRun);
    if (!f || !(f.docIds || []).length) { toast("This PDF is not saved in the console — check Telegram.", true); return; }
    var old = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<i class="ti ti-loader"></i>';
    try { saveBlob(new Blob([await bytesOf(f)], { type: "application/pdf" }), f.fileName || "labels.pdf"); }
    catch (err) { toast("Download failed: " + err.message, true); }
    btn.disabled = false; btn.innerHTML = old;
  });
  var pdfLib = null;
  function loadPdfLib() {
    if (window.PDFLib) return Promise.resolve();
    if (!pdfLib) pdfLib = new Promise(function (res, rej) { var sc = document.createElement("script"); sc.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js"; sc.onload = res; sc.onerror = function () { pdfLib = null; rej(new Error("could not load PDF tool")); }; document.head.appendChild(sc); });
    return pdfLib;
  }
  document.addEventListener("click", async function (e) {
    var btn = e.target.closest("#mpAllBtn"); if (!btn || !db() || !data.last) return;
    var files = data.last.files || {}, accs = Object.keys(files).filter(function (a) { return (files[a].docIds || []).length; });
    if (!accs.length) return;
    var old = btn.innerHTML; btn.disabled = true;
    try {
      btn.innerHTML = '<i class="ti ti-loader"></i> Loading…';
      await loadPdfLib();
      var out = await PDFLib.PDFDocument.create(), pages = 0;
      for (var i = 0; i < accs.length; i++) {
        btn.innerHTML = '<i class="ti ti-loader"></i> ' + (i + 1) + " of " + accs.length + "…";
        var src = await PDFLib.PDFDocument.load(await bytesOf(files[accs[i]]), { ignoreEncryption: true });
        var cp = await out.copyPages(src, src.getPageIndices());
        cp.forEach(function (pg) { out.addPage(pg); }); pages += cp.length;
      }
      saveBlob(new Blob([await out.save({ useObjectStreams: true })], { type: "application/pdf" }), "Meesho_Snapdeal_ALL_" + (data.last.date || "") + ".pdf");
      toast(pages + " labels in one PDF.");
    } catch (err) { toast("Download failed: " + err.message, true); }
    btn.disabled = false; btn.innerHTML = old;
  });

  /* ---------- run buttons (same shared GitHub token as the other Sync-now buttons) ---------- */
  async function getToken() {
    var t = "";
    try { if (mainDb()) { var d = await mainDb().collection("aikm_admin").doc("ghSync").get(); t = (d.exists && d.data().token) || ""; } } catch (e) {}
    if (!t) try { t = localStorage.getItem(TK) || ""; } catch (e) {}
    return String(t).replace(/^\s*bearer\s+/i, "").trim();
  }
  async function runNow(inputs, confirmMsg) {
    if (!db()) { toast("Still connecting — try again in a few seconds.", true); return; }
    if (confirmMsg && !confirm(confirmMsg + "\n\nThis packs the orders in OMS Guru and cannot be undone.")) return;
    var tok = await getToken();
    if (!tok) { toast("GitHub token missing — click any 'Sync OMS now' button once to set it up, then try again.", true); return; }
    inputs.channels = "Meesho,Snapdeal";
    setState("run", "Starting…");
    try {
      var r = await fetch("https://api.github.com/repos/" + REPO + "/actions/workflows/" + WF + "/dispatches", {
        method: "POST", headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + tok, "Content-Type": "application/json" },
        body: JSON.stringify({ ref: "main", inputs: inputs }) });
      if (r.status !== 204) throw new Error("GitHub said " + r.status);
      toast(inputs.dry_run === "true" ? "Preview started — results in about 1–2 minutes." : "Meesho + Snapdeal run started — labels appear here when done (5–20 minutes).");
      listen();
    } catch (err) { setState("bad", "Could not start: " + err.message); toast("Could not start: " + err.message, true); }
  }
})();
