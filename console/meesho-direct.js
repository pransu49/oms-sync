/* Meesho tab (owner 23 Dec 2026, "start this setup as Meesho on side menu"): Meesho straight from the Supplier Panel, NO OMS Guru.
   The robot (meesho-panel.js, workflow meesho-panel.yml) runs on the OFFICE WINDOWS PC (self-hosted runner) because Meesho blocks cloud servers.
   This tab starts its runs (check / accept + labels / sign in again) and shows ONE main-Firebase doc aikm_admin/meeshoDirect
   (1 listener while the tab is open = 1 read + 1 per robot update). Label PDF = labelFiles/meesho_<run>_<i> pieces (joined here).
   Loaded by the block at the end of console/refund-tab.js (aikmMeeshoDirectJs) - keep it. Menu group "Ship" (premium-theme.js GROUPS). */
(function () {
  if (window.__aikmMeeshoDirect) return; window.__aikmMeeshoDirect = 1;
  var $ = function (i) { return document.getElementById(i); };
  var WF = "meesho-panel.yml", ACCT = "noworry";
  try { ACCT = localStorage.getItem("aikm_meesho_acct") || "noworry"; } catch (e) {}
  /* accounts (owner 23 Dec 2026, "deploy all other accounts"): doc.accts {key: name}; each account = own signed-in browser profile on the robot PC */
  function accts() { var d = S.doc || {}, m = {}, a = d.a || {}, x = d.accts || {}; m.noworry = "Noworry"; Object.keys(a).forEach(function (k) { m[k] = ((a[k].check || {}).name) || m[k] || k; }); Object.keys(x).forEach(function (k) { m[k] = x[k]; }); return m; }
  function setAcct(k) { ACCT = k; S.sel = {}; try { localStorage.setItem("aikm_meesho_acct", k); } catch (e) {} render(); }
  var S = { doc: null, unsub: null, started: 0, startMode: "", lim: "0", view: "rts", lf: "all", sel: {} };
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function ago(t) { if (!t) return "never"; var m = Math.round((Date.now() - t) / 6e4); return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 2880 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " days ago"; }
  function when(t) { return t ? new Date(t).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }) : ""; }
  function mainDb() { try { return typeof fbDb !== "undefined" && fbDb ? fbDb : null; } catch (e) { return null; } }
  function A() { return ((S.doc || {}).a || {})[ACCT] || {}; }

  var CSS = "#tab-meeshod,#tab-meeshod *{font-family:'Lexend','Inter',system-ui,sans-serif;box-sizing:border-box}" +
    "#tab-meeshod .md-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px}" +
    "#tab-meeshod .md-pill{display:inline-flex;align-items:center;gap:7px;padding:6px 12px;border-radius:999px;border:1px solid var(--x-line);background:var(--x-surface);font-size:12px;color:var(--x-text-2)}" +
    "#tab-meeshod .md-dot{width:8px;height:8px;border-radius:50%;background:#98A2B3}#tab-meeshod .md-dot.ok{background:var(--x-green)}#tab-meeshod .md-dot.run{background:var(--x-amber);animation:mdp 1s infinite}#tab-meeshod .md-dot.bad{background:var(--x-red)}" +
    "@keyframes mdp{50%{opacity:.35}}" +
    "html#aikm body #tab-meeshod .md-b{display:inline-flex !important;align-items:center !important;gap:6px !important;min-height:36px !important;padding:6px 14px !important;border-radius:9px !important;border:1px solid var(--x-line) !important;background:var(--x-surface) !important;color:var(--x-text) !important;font-size:12.5px !important;font-weight:600 !important;cursor:pointer !important;margin:0 !important;box-shadow:none !important}" +
    "html#aikm body #tab-meeshod .md-b.gold{background:#D4AF37 !important;border-color:#D4AF37 !important;color:#0F1E35 !important}" +
    "html#aikm body #tab-meeshod .md-b:disabled{opacity:.5 !important;cursor:default !important}" +
    "#tab-meeshod .md-k{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid var(--x-line);border-radius:12px;background:var(--x-surface);overflow:hidden;margin-bottom:14px}" +
    "#tab-meeshod .md-k div{display:flex;flex-direction:column;gap:3px;padding:12px 15px;border-right:1px solid var(--x-line)}#tab-meeshod .md-k div:last-child{border-right:0}" +
    "#tab-meeshod .md-k span{font-size:11.5px;color:var(--x-text-2)}#tab-meeshod .md-k b{font-size:22px;font-weight:600;color:var(--x-text);font-variant-numeric:tabular-nums}" +
    "#tab-meeshod .md-k .a b{color:var(--x-amber)}#tab-meeshod .md-k .r b{color:var(--x-red)}" +
    "#tab-meeshod .md-card{border:1px solid var(--x-line);border-radius:12px;background:var(--x-surface);padding:14px 16px;margin-bottom:14px}" +
    "#tab-meeshod .md-card h3{margin:0 0 10px;font-size:14px;font-weight:600;color:var(--x-text);display:flex;align-items:center;gap:8px}" +
    "#tab-meeshod .md-m{font-size:12px;color:var(--x-muted)}#tab-meeshod .md-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}" +
    "#tab-meeshod .md-live{padding:10px 14px;border-radius:10px;margin-bottom:14px;font-size:12.5px;border:1px solid var(--x-line)}" +
    "#tab-meeshod .md-live.run{background:rgba(245,158,11,.10);border-color:rgba(245,158,11,.35)}#tab-meeshod .md-live.bad{background:rgba(220,38,38,.08);border-color:rgba(220,38,38,.3)}#tab-meeshod .md-live.ok{background:rgba(22,163,74,.08);border-color:rgba(22,163,74,.3)}" +
    "html#aikm body #tab-meeshod table{width:100%;border-collapse:collapse;font-size:12.5px}html#aikm body #tab-meeshod th{text-align:left;padding:8px 10px;font-size:11.5px;font-weight:600}html#aikm body #tab-meeshod td{padding:7px 10px;border-top:1px solid var(--x-line);color:var(--x-text)}" +
    "html#aikm body #tab-meeshod .md-b.md-sm{min-height:28px !important;padding:3px 10px !important;font-size:11.5px !important}html#aikm body #tab-meeshod .md-sel{width:auto !important;min-height:36px !important;margin:0 !important;padding:0 10px !important;font-size:12.5px !important}" +
    "html#aikm body #tab-meeshod .md-lim{width:70px !important;min-height:36px !important;margin:0 !important;text-align:center}" +
    "html#aikm body #tab-meeshod .md-chip{display:inline-flex !important;align-items:center !important;gap:6px !important;min-height:32px !important;padding:4px 12px !important;margin:0 !important;border-radius:999px !important;border:1px solid var(--x-line) !important;background:var(--x-surface) !important;color:var(--x-text-2) !important;font-size:12px !important;font-weight:600 !important;cursor:pointer !important;box-shadow:none !important}" +
    "html#aikm body #tab-meeshod .md-chip.on{background:#0F1E35 !important;border-color:#0F1E35 !important;color:#fff !important}#tab-meeshod .md-chip b{font-weight:700}" +
    "#tab-meeshod .md-sep{width:1px;height:22px;background:var(--x-line)}#tab-meeshod .md-tag{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;font-size:10.5px;font-weight:600;background:rgba(217,119,6,.12);color:var(--x-amber)}#tab-meeshod .md-tag.r{background:rgba(220,38,38,.1);color:var(--x-red)}" +
    "@media (max-width:760px){#tab-meeshod .md-k{grid-template-columns:repeat(2,minmax(0,1fr))}#tab-meeshod .md-k div:nth-child(2){border-right:0}}";

  function start(mode, extra, label) {
    if (typeof window.aikmGhDispatch !== "function") return void alert("Please reload the console (Ctrl + Shift + R) and try again.");
    var inputs = Object.assign({ mode: mode, account: ACCT, limit: "0", orders: "" }, extra || {});
    S.started = Date.now(); S.startMode = mode; render();
    Promise.resolve(window.aikmGhDispatch(WF, inputs)).then(function () { toast(label + " started on the office PC"); })
      .catch(function (e) { S.started = 0; render(); alert("Could not start: " + (e.message || e)); });
  }
  function toast(t) {
    var d = document.createElement("div"); d.textContent = t;
    d.style.cssText = "position:fixed;bottom:22px;right:22px;z-index:99999;padding:11px 16px;border-radius:10px;background:#0F1E35;color:#fff;font:600 13px/1.35 Inter,system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25)";
    document.body.appendChild(d); setTimeout(function () { d.remove(); }, 4500);
  }
  function download(fileRef, btn) {
    var d = mainDb(); if (!d || !/^fs:/.test(fileRef || "")) return;
    var old = btn.textContent; btn.disabled = true; btn.textContent = "Preparing…";
    d.collection("labelFiles").where("job", "==", fileRef.slice(3)).get().then(function (q) {
      var ps = q.docs.map(function (x) { return x.data(); }).sort(function (a, b) { return a.i - b.i; });
      if (!ps.length || ps.length !== ps[0].n) throw new Error("The label file is no longer saved (kept 2 days). Run again to make a new one.");
      var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(ps.map(function (x) { return x.b.toUint8Array(); }), { type: "application/pdf" }));
      a.download = ps[0].name || "Meesho labels.pdf"; document.body.appendChild(a); a.click(); a.remove();
    }).catch(function (e) { alert(e.message || e); }).then(function () { btn.disabled = false; btn.textContent = old; });
  }

  /* Orders on Meesho (read by "Check now"): Ready to ship with label downloaded / not, and Pending (not accepted yet). */
  function nSel() { return Object.keys(S.sel).filter(function (k) { return S.sel[k]; }).length; }
  function getLabels(ids) {
    if (!ids.length) return;
    if (ids.length > 200) return void alert("Max 200 labels at a time.");
    if (confirm("Download " + ids.length + " label" + (ids.length === 1 ? "" : "s") + " from Meesho (" + (accts()[ACCT] || ACCT) + ")?\n\nNothing is accepted or changed. The PDF appears under Last run (and on Telegram) in about 2-4 minutes.")) start("labels", { orders: ids.join(",") }, "Label download");
  }
  function ordersCard(a) {
    var L = a.lists || {}, d = {}; try { d = JSON.parse(L.j || "{}"); } catch (e) {}
    var rts = d.rts || [], pend = d.pending || [];
    if (!L.at) return '<div class="md-card"><h3>Orders on Meesho</h3><div class="md-m">Press “Check now” to see which orders are waiting and which labels are already downloaded.</div></div>';
    var dl = rts.filter(function (r) { return r[6] === 1; }), nd = rts.filter(function (r) { return r[6] !== 1; });
    var rows = S.view === "pending" ? pend : S.lf === "dl" ? dl : S.lf === "nd" ? nd : rts;
    var chip = function (k, v, lbl, n, attr) { return '<button type="button" class="md-chip' + (v ? " on" : "") + '" ' + attr + '="' + k + '">' + lbl + " <b>" + n + "</b></button>"; };
    var more = function (tot, n) { return tot && tot > n ? '<div class="md-m" style="margin-top:8px">Showing ' + n + " of " + tot + " — the rest are on Meesho's next page.</div>" : ""; };
    var tag = function (sla) { return sla ? ' <span class="md-tag' + (/breach/i.test(sla) ? " r" : "") + '">' + esc(sla) + "</span>" : ""; };
    var body = rows.map(function (r) {
      var lab = S.view === "pending" ? '<span class="md-m">Not accepted yet</span>' : r[6] === 1 ? '<span style="color:var(--x-green);font-weight:600">Downloaded</span>' : '<span style="color:var(--x-red);font-weight:600">Not downloaded</span>';
      var rt = S.view !== "pending";
      return "<tr>" + (rt ? '<td><input type="checkbox" class="md-ck" data-ck="' + esc(r[0]) + '"' + (S.sel[r[0]] ? " checked" : "") + "></td>" : "") + "<td>" + esc(r[0]) + "</td><td>" + esc(r[1]) + '</td><td class="md-m">' + esc(r[2]) + '</td><td style="text-align:center">' + esc(r[3]) + "</td><td>" + esc(r[4]) + tag(r[5]) + "</td><td>" + lab + "</td><td>" + esc(r[7] || "") + "</td>" + (rt ? '<td><button type="button" class="md-b md-sm" data-lb="' + esc(r[0]) + '"' + (/auto-retry/i.test(r[5] || "") ? ' disabled title="Meesho is still making this label"' : "") + ">Label</button></td>" : "") + "</tr>";
    }).join("");
    return '<div class="md-card"><h3>Orders on Meesho <span class="md-m" style="font-weight:400">· read ' + ago(L.at) + "</span></h3>" +
      '<div class="md-row" style="margin-bottom:10px">' + chip("rts", S.view === "rts", "Ready to ship", L.rtsTotal != null ? L.rtsTotal : rts.length, "data-mv") + chip("pending", S.view === "pending", "Pending (not accepted)", L.pendTotal != null ? L.pendTotal : pend.length, "data-mv") +
        (S.view === "rts" ? '<span class="md-sep"></span>' + chip("all", S.lf === "all", "All", rts.length, "data-lf") + chip("dl", S.lf === "dl", "Label downloaded", dl.length, "data-lf") + chip("nd", S.lf === "nd", "Label not downloaded", nd.length, "data-lf") : "") +
        '<span style="flex:1"></span>' + (rows.length ? '<button type="button" class="md-b" id="mdCopy">Copy ' + rows.length + " order IDs</button>" : "") +
        (S.view !== "pending" ? '<button type="button" class="md-b gold" id="mdBulk"' + (nSel() ? "" : " disabled") + ">Download labels · " + nSel() + " ticked</button>" : "") + "</div>" +
      (rows.length ? '<div style="overflow-x:auto;max-height:460px"><table><thead><tr>' + (S.view !== "pending" ? '<th><input type="checkbox" id="mdCkAll" title="Tick all shown"' + (rows.length && rows.every(function (r) { return S.sel[r[0]]; }) ? " checked" : "") + "></th>" : "") + '<th>Order ID</th><th>Product</th><th>SKU</th><th style="text-align:center">Qty</th><th>Dispatch by</th><th>Label</th><th>Courier</th>' + (S.view !== "pending" ? "<th></th>" : "") + '</tr></thead><tbody>' + body + "</tbody></table></div>" : '<div class="md-m">No orders here.</div>') +
      more(S.view === "pending" ? L.pendTotal : L.rtsTotal, S.view === "pending" ? pend.length : rts.length) + "</div>";
  }

  function render() {
    var p = $("tab-meeshod"); if (!p) return;
    var a = A(), lv = a.live || {}, ck = a.check || {}, rn = a.run || {}, lg = a.login || {};
    var running = lv.st === "running" && Date.now() - (lv.at || 0) < 50 * 6e4;
    var waiting = S.started && !(lv.at > S.started) && Date.now() - S.started < 30 * 6e4;
    var busy = running || waiting;
    /* robot pill: seen in the last 26 h = online */
    var seen = Math.max(lv.at || 0, ck.at || 0, lg.at || 0);
    var pc = waiting && Date.now() - S.started > 3 * 6e4 ? ["bad", "Office PC not answering — is it on, with the AIKM Robot window open?"]
      : busy ? ["run", "Office PC robot working…"] : seen && Date.now() - seen < 26 * 36e5 ? ["ok", "Office PC robot · last run " + ago(seen)] : ["", "Office PC robot · last run " + ago(seen)];
    var signed = lg.ok === false ? '<span class="md-pill"><span class="md-dot bad"></span>Meesho signed out — press “Sign in again”</span>'
      : lg.at ? '<span class="md-pill"><span class="md-dot ok"></span>Meesho signed in' + (ck.name ? " · " + esc(ck.name) : "") + '</span>' : "";
    var liveBox = "";
    if (waiting) liveBox = '<div class="md-live run"><b>Starting on the office PC…</b> ' + (Date.now() - S.started > 3 * 6e4 ? "Still waiting. Check that the office PC is on and the black <b>AIKM Robot</b> window shows “Listening for Jobs”." : "It usually begins within a minute.") + "</div>";
    else if (running) liveBox = '<div class="md-live run"><b>' + esc(lv.msg || "Working") + "…</b> started " + ago(lv.at) + (lv.mode === "login" ? " — sign in to Meesho in the window open on the office PC (10 minutes)." : "") + "</div>";
    else if (lv.st === "failed") liveBox = '<div class="md-live bad"><b>Last run stopped:</b> ' + esc(lv.msg) + " · " + when(lv.at) + "</div>";
    var k = function (cls, lbl, v) { return '<div class="' + cls + '"><span>' + lbl + "</span><b>" + (v == null ? "–" : v) + "</b></div>"; };
    var labels = rn.labels || [], acc = rn.accepted || [], fail = rn.failed || [];
    p.innerHTML =
      '<div class="md-top"><span class="md-pill"><span class="md-dot ' + pc[0] + '"></span>' + pc[1] + "</span>" + signed +
        '<span style="flex:1"></span><label class="md-m" for="mdAcct">Account</label><select id="mdAcct" class="md-sel">' +
          Object.keys(accts()).map(function (k) { return '<option value="' + esc(k) + '"' + (k === ACCT ? " selected" : "") + ">" + esc(accts()[k]) + "</option>"; }).join("") +
          '<option value="__add">+ Add Meesho account</option></select>' +
        '<button type="button" class="md-b" id="mdCheck"' + (busy ? " disabled" : "") + ">Check now</button>" +
        '<button type="button" class="md-b" id="mdLogin"' + (busy ? " disabled" : "") + ">Sign in again</button></div>" + liveBox +
      '<div class="md-k">' + k(ck.pending ? "a" : "", "Pending orders", ck.pending) + k(ck.labels ? "a" : "", "Labels to download", ck.labels) +
        k(ck.oos ? "r" : "", "Out of stock", ck.oos) + k("", "Low stock", ck.low) + "</div>" +
      '<div class="md-m" style="margin:-6px 0 14px">' + (ck.at ? "Meesho panel read " + ago(ck.at) + " · " + when(ck.at) : "Press “Check now” to read your Meesho panel (changes nothing).") + "</div>" +
      ordersCard(a) +
      '<div class="md-card"><h3>Accept orders + download labels</h3>' +
        '<div class="md-row"><span class="md-m">Orders to accept</span><input type="number" min="0" class="md-lim" id="mdLim" value="' + esc(S.lim) + '" title="0 = all pending orders"><span class="md-m">(0 = all pending)</span>' +
        '<span style="flex:1"></span><button type="button" class="md-b gold" id="mdRun"' + (busy ? " disabled" : "") + ">Accept + download labels</button></div>" +
        '<div class="md-m" style="margin-top:8px">Runs on the office PC: accepts pending orders on Meesho, downloads their labels into one PDF (also sent on Telegram). Auto-run: off for now — start it here.</div></div>' +
      '<div class="md-card"><h3>' + (rn.mode === "labels" ? "Last label download" : "Last run") + (rn.at ? ' <span class="md-m" style="font-weight:400">· ' + when(rn.at) + "</span>" : "") + "</h3>" +
        (rn.at ? '<div class="md-row" style="margin-bottom:10px"><span class="md-pill">Accepted <b>' + acc.length + '</b></span><span class="md-pill">Labels <b>' + labels.length + "</b></span>" +
          (fail.length ? '<span class="md-pill" style="color:var(--x-red)">Label not downloaded <b>' + fail.length + "</b></span>" : "") + '<span style="flex:1"></span>' +
          (rn.file ? '<button type="button" class="md-b gold" id="mdDl">Download labels PDF</button>' : "") + "</div>" +
          (labels.length || fail.length ? '<div style="overflow-x:auto"><table><thead><tr><th>Order ID</th><th>Product</th><th>Label</th></tr></thead><tbody>' +
            labels.map(function (l) { return "<tr><td>" + esc(l[0]) + "</td><td>" + esc(l[1]) + '</td><td style="color:var(--x-green);font-weight:600">Downloaded</td></tr>'; }).join("") +
            fail.map(function (o) { return "<tr><td>" + esc(o) + '</td><td>–</td><td style="color:var(--x-red);font-weight:600">Not downloaded — get it from the Meesho panel</td></tr>'; }).join("") +
            "</tbody></table></div>" : '<div class="md-m">No orders were waiting.</div>')
        : '<div class="md-m">No run yet.</div>') + "</div>";
    $("mdLim").oninput = function () { S.lim = this.value; };
    $("mdAcct").onchange = function () {
      if (this.value !== "__add") return setAcct(this.value);
      var nm = (prompt("Name of the Meesho account (as shown on the Meesho panel, e.g. Praso):") || "").trim();
      var k = nm.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 20);
      if (!k) return render();
      var d = mainDb(); if (d) { var up = {}; up[k] = nm; d.doc("aikm_admin/meeshoDirect").set({ accts: up }, { merge: true }).catch(function () {}); }
      setAcct(k);
      if (confirm("Now sign in to " + nm + ": a Meesho window will open on the office PC. Someone must sign in there with " + nm + "'s login within 10 minutes. Start?")) start("login", {}, "Sign-in for " + nm);
    };
    $("mdCheck").onclick = function () { start("check", {}, "Check"); };
    $("mdLogin").onclick = function () { if (confirm("A Meesho window will open on the OFFICE PC. Someone must sign in there within 10 minutes (OTP if asked). Start?")) start("login", {}, "Sign-in"); };
    $("mdRun").onclick = function () {
      var n = Math.max(0, parseInt($("mdLim").value, 10) || 0);
      if (confirm("Accept " + (n ? n : "ALL") + " pending Meesho order" + (n === 1 ? "" : "s") + " and download the labels?\n\nThis accepts the orders on Meesho for real.")) start("process", { limit: String(n) }, "Accept + labels");
    };
    [].forEach.call(p.querySelectorAll("[data-mv]"), function (b) { b.onclick = function () { S.view = b.getAttribute("data-mv"); render(); }; });
    [].forEach.call(p.querySelectorAll("[data-lf]"), function (b) { b.onclick = function () { S.lf = b.getAttribute("data-lf"); render(); }; });
    [].forEach.call(p.querySelectorAll("[data-ck]"), function (c) { c.onchange = function () { S.sel[c.getAttribute("data-ck")] = c.checked; render(); }; });
    if ($("mdCkAll")) $("mdCkAll").onchange = function () { var on = this.checked; [].forEach.call(p.querySelectorAll("[data-ck]"), function (c) { S.sel[c.getAttribute("data-ck")] = on; }); render(); };
    [].forEach.call(p.querySelectorAll("[data-lb]"), function (b) { b.onclick = function () { getLabels([b.getAttribute("data-lb")]); }; });
    if ($("mdBulk")) $("mdBulk").onclick = function () { getLabels(Object.keys(S.sel).filter(function (k) { return S.sel[k]; })); };
    if ($("mdCopy")) $("mdCopy").onclick = function () {
      var d = {}; try { d = JSON.parse(((A().lists || {}).j) || "{}"); } catch (e) {}
      var rows = S.view === "pending" ? d.pending || [] : (d.rts || []).filter(function (r) { return S.lf === "dl" ? r[6] === 1 : S.lf === "nd" ? r[6] !== 1 : true; });
      var t = rows.map(function (r) { return r[0]; }).join("\n");
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast(rows.length + " order IDs copied"); }, function () { prompt("Copy:", t); });
    };
    if ($("mdDl")) $("mdDl").onclick = function () { download(rn.file, this); };
  }

  function listen() {
    if (S.unsub) return;
    var d = mainDb(); if (!d) { setTimeout(listen, 1500); return; }
    S.unsub = d.doc("aikm_admin/meeshoDirect").onSnapshot(function (x) { S.doc = x.exists ? x.data() : {}; render(); }, function (e) { console.warn("meeshoDirect:", e); S.unsub = null; });
  }
  function stop() { if (S.unsub) { S.unsub(); S.unsub = null; } }

  function mount() {
    var bar = $("mainTabbar"), content = document.querySelector(".app-content"); if (!bar || !content) return false;
    if ($("tab-meeshod")) return true;
    var st = document.createElement("style"); st.id = "aikmMeeshoDCss"; st.textContent = CSS; document.head.appendChild(st);
    var b = document.createElement("button"); b.className = "tabbtn"; b.dataset.tab = "meeshodirect"; b.innerHTML = '<i class="ti ti-shopping-bag tab-ic"></i>Meesho';
    var after = bar.querySelector('[data-tab="easyship"]'); after ? after.insertAdjacentElement("afterend", b) : bar.appendChild(b);
    var sub = document.createElement("div"); sub.className = "subtabbar no-print"; sub.id = "subtab-meeshodirect"; sub.style.display = "none";
    sub.innerHTML = '<span class="subtab-label">Meesho · direct from the Supplier Panel (no OMS Guru)</span>'; content.insertBefore(sub, content.firstChild);
    var p = document.createElement("div"); p.id = "tab-meeshod"; p.className = "tabpanel"; content.appendChild(p);
    b.addEventListener("click", function () {
      document.querySelectorAll(".tabbtn").forEach(function (x) { x.classList.remove("active"); }); document.querySelectorAll(".tabpanel").forEach(function (x) { x.classList.remove("active"); });
      document.querySelectorAll(".subtabbar").forEach(function (x) { x.style.display = "none"; });
      b.classList.add("active"); p.classList.add("active"); sub.style.display = "flex";
      try { document.body.classList.remove("sidebar-open"); $("appSidebarBackdrop").classList.remove("show"); } catch (e) {}
      render(); listen();
    });
    /* stop the listener when another tab is opened (0 reads while not on this tab) */
    bar.addEventListener("click", function (e) { var t = e.target.closest(".tabbtn"); if (t && t !== b) stop(); });
    setInterval(function () { if (p.classList.contains("active")) render(); }, 30000);
    if (/[?&]tab=meesho(direct)?\b/.test(location.search)) setTimeout(function () { b.click(); }, 300);
    return true;
  }
  (function tryMount(n) { if (!mount() && n < 40) setTimeout(function () { tryMount(n + 1); }, 500); })(0);
})();
