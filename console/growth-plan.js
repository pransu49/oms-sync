/* ===== TODAY'S PLAN (owner 26 Dec 2026, "make a tool for this, easily understandable, less human intervention") =====
   One screen for all 5 accounts: up to 10 ready actions (relist / price cut / raise / test / stop a loss / undo) with ONE gold button "Approve all".
   Data = one doc SP-API spapiSnapshots/growthPlan {j, at}, written by tools/growth-plan.js 3 times a day.
   Approve -> the normal queues: spapiPriceUpdates/<acct>_<sku %2F> (source todays-plan) and spapiAddAsin/<acct>_<ASIN> (source dash-relist).
   Marks + settings = main aikm_admin/growthPlan {done:{"acct|asin":{t,st,k,from,to,u7,pf,by}}, extra, auto}. The robot checks each change after 7 days.
   Firebase: 2 reads per open (1 when the page loads, for the badge), 1 write per action. Loaded by block aikmGrowthPlanJs in amazon-name-search.js. ===== */
(function () {
  if (window.__aikmGrowthPlan) return; window.__aikmGrowthPlan = 1;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var rs = function (v) { return v == null ? "—" : (v < 0 ? "−₹" : "₹") + Math.abs(Math.round(v)).toLocaleString("en-IN"); };
  var NAME = { sastastore: "Sasta Store", munda: "Munda", vishal: "Vishal", praso: "Praso", aikm: "AIKM Pharma" };
  var KIND = {
    relist: ["Show it again", "#1F4E8C", "#E8ECF4"], cut: ["Lower price", "#1E7A4B", "#E6F3EC"], raise: ["Earn more", "#7A5B17", "#F6EEDB"],
    test: ["Small test", "#4A5468", "#EEF0F4"], loss: ["Stop the loss", "#B42318", "#FCECEA"], undo: ["Go back", "#A86A12", "#FBF1DF"]
  };
  var MINP = 15, OLD_H = 24, D = null, S = { done: {}, extra: 0, auto: false }, off = {}, busy = false, tab = "do", err = "";

  var css = document.createElement("style"); css.id = "aikmGpCss";
  css.textContent =
    "#gpOv{position:fixed;inset:0;z-index:1600;background:rgba(10,23,48,.55);display:none;align-items:center;justify-content:center;padding:16px;backdrop-filter:blur(2px)}#gpOv.on{display:flex}" +
    "#gpBox{width:min(1120px,98vw);height:min(900px,95vh);background:#FBF8F2;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 30px 80px rgba(10,23,48,.4);font:14px/1.45 Inter,system-ui,sans-serif;color:#14213D}" +
    "#gpBox button{font-family:inherit}" +
    "#gpBox .h{background:linear-gradient(180deg,#0A1730,#112544);color:#fff;padding:18px 24px;display:flex;align-items:center;gap:16px}" +
    "#gpBox .h h3{margin:0;font:600 20px Lexend,Inter,sans-serif}#gpBox .h p{margin:2px 0 0;font-size:13px;color:rgba(255,255,255,.7)}" +
    "#gpBox .x{all:unset;cursor:pointer;margin-left:auto;width:36px;height:36px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.1);font-size:20px}" +
    "#gpBox .t{display:flex;gap:6px;padding:14px 24px 0;flex-wrap:wrap}" +
    "#gpBox .t button{all:unset;cursor:pointer;padding:9px 16px;border-radius:10px;font-weight:600;font-size:14px;color:#4A5468}#gpBox .t button.on{background:#0F1E35;color:#fff}#gpBox .t button i{font-style:normal;margin-left:6px;opacity:.7}" +
    "#gpBox .b{flex:1;overflow:auto;padding:14px 24px 18px}" +
    "#gpBox table{width:100%;border-collapse:separate;border-spacing:0;background:#fff;border:1px solid #E7E1D3;border-radius:12px;overflow:hidden}" +
    "#gpBox td{padding:13px 12px;border-bottom:1px solid #F1ECE0;vertical-align:middle}#gpBox tr:last-child td{border-bottom:0}" +
    "#gpBox tr.off td{opacity:.45}#gpBox td.c{width:22px;padding-right:0}#gpBox td.c input{width:18px;height:18px;accent-color:#0F1E35;cursor:pointer}" +
    "#gpBox .p{display:flex;gap:12px;align-items:center}#gpBox .im{width:48px;height:48px;object-fit:contain;border:1px solid #F0ECE2;border-radius:8px;background:#fff;flex:none}" +
    "#gpBox .nm{font-weight:600;line-height:1.35}#gpBox .sb{font-size:12.5px;color:#6B7280;margin-top:3px}#gpBox .sb a{color:#1D4ED8;text-decoration:none}" +
    "#gpBox .k{display:inline-block;border-radius:20px;padding:3px 11px;font-weight:600;font-size:12.5px;white-space:nowrap}" +
    "#gpBox .do{font-size:15px;font-weight:600;margin-top:5px;font-variant-numeric:tabular-nums}#gpBox .why{font-size:13px;color:#4A5468;margin-top:2px;max-width:380px}" +
    "#gpBox .pf{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}#gpBox .pf b{font:600 17px Lexend,Inter,sans-serif;color:#1E7A4B}#gpBox .pf b.r{color:#B42318}" +
    "#gpBox .lk{all:unset;cursor:pointer;color:#6B7280;font-size:13px;text-decoration:underline}#gpBox .bt{all:unset;cursor:pointer;border:1px solid #D9D2C0;background:#fff;border-radius:9px;padding:7px 13px;font-weight:600;font-size:13px;white-space:nowrap}" +
    "#gpBox .f{border-top:1px solid #E7E1D3;background:#fff;padding:14px 24px;display:flex;align-items:center;gap:18px;flex-wrap:wrap}" +
    "#gpBox .go{all:unset;cursor:pointer;margin-left:auto;background:#C9A24B;color:#0F1E35;border-radius:11px;padding:12px 26px;font:600 16px Lexend,Inter,sans-serif}#gpBox .go[disabled]{opacity:.45;pointer-events:none}" +
    "#gpBox .st{font-size:13px;color:#4A5468;display:flex;align-items:center;gap:8px}#gpBox .st input[type=number]{width:58px;height:32px;border:1px solid #D9D2C0;border-radius:8px;padding:0 8px;font:600 14px Inter}" +
    "#gpBox .sw{all:unset;cursor:pointer;width:42px;height:24px;border-radius:20px;background:#CFCABC;position:relative;transition:background .15s;flex:none}#gpBox .sw::after{content:'';position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:left .15s}#gpBox .sw.on{background:#1E7A4B}#gpBox .sw.on::after{left:21px}" +
    "#gpBox .e{padding:56px 20px;text-align:center;color:#6B7280}#gpBox .nt{margin:0 0 12px;padding:10px 14px;border-radius:10px;background:#F6EEDB;font-size:13.5px}#gpBox .nt.r{background:#FCECEA;color:#B42318}" +
    "#gpBox h4{font:600 15px Lexend,Inter,sans-serif;margin:18px 0 8px;display:flex;align-items:center;gap:12px}#gpBox h4:first-child{margin-top:0}#gpBox h4 .bt{margin-left:auto}" +
    "#gpBox :focus-visible{outline:2px solid #C9A24B;outline-offset:2px}" +
    "@media(max-width:700px){#gpOv{padding:0}#gpBox{width:100vw;height:100vh;border-radius:0}#gpBox .h,#gpBox .t,#gpBox .b,#gpBox .f{padding-left:14px;padding-right:14px}#gpBox tr{display:flex;flex-wrap:wrap;align-items:center;border-bottom:1px solid #EFE9DB}#gpBox td{border:0;padding:8px 10px}#gpBox td.w{flex:1 1 calc(100% - 60px)}#gpBox .im{width:40px;height:40px}#gpBox .pf{text-align:left}#gpBox .go{margin:0;width:100%;text-align:center;box-sizing:border-box}}";
  document.head.appendChild(css);
  var ov = document.createElement("div"); ov.id = "gpOv"; ov.innerHTML = '<div id="gpBox" role="dialog" aria-label="Today\'s plan"></div>'; document.body.appendChild(ov);

  /* ---- data ---- */
  var key = function (x) { return x.a + "|" + x.asin; };
  var marked = function (x) { var d = S.done[key(x)]; return !!(d && D && d.t >= D.at) || !!x.auto; };   // handled after this plan was made
  var less = function () { return (+S.extra || 0) - ((D && +D.extra) || 0); };                      // parcel cost typed after the plan was made
  var pf = function (v) { return v == null ? null : v - less(); };
  var low = function (x) { return (x.k === "cut" || x.k === "test" || x.k === "loss" || x.k === "relist") && pf(x.pf1) < MINP; };
  var todo = function () { return D ? D.top.filter(function (x) { return !marked(x); }) : []; };
  var picked = function () { return todo().filter(function (x) { return !off[key(x)] && !low(x); }); };
  var old = function () { return !D || Date.now() - D.at > OLD_H * 36e5; };
  async function load() {
    err = "";
    try {
      var r = await Promise.all([fbDbSpapi.collection("spapiSnapshots").doc("growthPlan").get(), fbDb.collection("aikm_admin").doc("growthPlan").get()]);
      D = r[0].exists ? JSON.parse(r[0].data().j || "null") : null; var s = r[1].exists ? r[1].data() : {};
      S = { done: s.done || {}, extra: +s.extra || 0, auto: s.auto === true };
    } catch (e) { err = e.message || String(e); }
    badge(); draw();
  }
  /* Firestore REST with the staff sign-in (the library's own save can hang when many tool tabs are open) */
  function fv(v) { if (v == null) return { nullValue: null }; if (typeof v === "boolean") return { booleanValue: v }; if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (typeof v === "object") { var f = {}; Object.keys(v).forEach(function (k) { f[k] = fv(v[k]); }); return { mapValue: { fields: f } }; } return { stringValue: String(v) }; }
  async function commit(pid, writes) {
    pid = window.aikmProject ? window.aikmProject(pid) : pid; if (!window.aikmIdToken) throw new Error("Not signed in. Reload the page.");
    var tok = await window.aikmIdToken(pid), base = "projects/" + pid + "/databases/(default)/documents";
    var body = { writes: writes.map(function (w) { var o = { update: { name: base + "/" + w.doc, fields: fv(w.data).mapValue.fields } }; if (w.mask) o.updateMask = { fieldPaths: w.mask }; if (w.time) o.updateTransforms = [{ fieldPath: w.time, setToServerValue: "REQUEST_TIME" }]; return o; }) };
    var r = await fetch("https://firestore.googleapis.com/v1/" + base + ":commit", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + tok }, body: JSON.stringify(body) });
    if (!r.ok) { var t = ""; try { t = (await r.json()).error.message; } catch (e) {} throw new Error(t || "HTTP " + r.status); }
  }
  var MAIN = "aikm--order-file", SP = "noworry-b7d56";
  async function mark(list, st) {
    var done = {}, now = Date.now(); list.forEach(function (x) { done[key(x)] = { t: now, st: st, k: x.k, from: x.from == null ? null : x.from, to: x.to == null ? null : x.to, u7: x.u7 || 0, pf: x.pf0 == null ? null : x.pf0, by: "staff" }; });
    await commit(MAIN, [{ doc: "aikm_admin/growthPlan", data: { done: done }, mask: Object.keys(done).map(function (k) { return "done.`" + k + "`"; }) }]);
    Object.assign(S.done, done);
  }
  var say = function (m, bad) { if (typeof spToast === "function") spToast(m, bad); else alert(m); };
  async function ask(title, msg, yes) { return typeof askPremiumConfirm === "function" ? askPremiumConfirm({ kicker: "Today's plan", title: title, message: msg, confirmLabel: yes }) : confirm(title + "\n\n" + msg); }
  async function run(fn) { if (busy) return; busy = true; draw(); try { await fn(); } catch (e) { say("Not saved: " + (e.message || e), true); } busy = false; badge(); draw(); }

  async function approve() {
    var L = picked(); if (!L.length || old()) return;
    var ok = await ask("Approve " + L.length + " action" + (L.length > 1 ? "s" : "") + "?", L.map(function (x) { return "• " + NAME[x.a] + " · " + String(x.n).slice(0, 38) + ": " + (x.k === "relist" ? "show again at ₹" + x.to : "₹" + x.from + " → ₹" + x.to); }).join("\n") + "\n\nThe robot sends them to Amazon at its next run.", "Approve " + L.length);
    if (!ok) return;
    await run(async function () {
      await commit(SP, L.map(function (x) {
        return x.k === "relist"
          ? { doc: "spapiAddAsin/" + x.a + "_" + x.asin, time: "requestedAt", data: { account: x.a, asin: x.asin, barcode: null, name: x.n, qty: Math.max(1, Math.min(x.q || 10, 50)), cost: null, mrp: null, gst: null, wantPrice: x.to, status: "pending", source: "dash-relist" } }
          : { doc: "spapiPriceUpdates/" + x.a + "_" + String(x.sku).replace(/\//g, "%2F"), time: "requestedAt", data: { account: x.a, sku: x.sku, asin: x.asin, oldPrice: x.from, newPrice: x.to, status: "pending", source: "todays-plan" } };
      }));
      try { await mark(L, "done"); say("✓ " + L.length + " approved. The robot sends them to Amazon now."); }
      catch (e) { L.forEach(function (x) { S.done[key(x)] = { t: Date.now(), st: "done" }; }); say("Sent to the robot, but the 7-day check could not be saved. Do not approve them again.", true); }
    });
  }

  /* ---- screen ---- */
  var img = function (x) { return x.i ? '<img class="im" loading="lazy" alt="" src="' + esc(x.i) + '">' : '<span class="im"></span>'; };
  var prod = function (x, sub) { return '<div class="p">' + img(x) + '<div><div class="nm">' + esc(x.n) + '</div><div class="sb">' + esc(NAME[x.a] || x.a) + " · " + sub + ' · <a target="_blank" rel="noopener" href="https://www.amazon.in/dp/' + esc(x.asin) + '">See on Amazon</a></div></div></div>'; };
  function doTab() {
    var L = todo(), nDone = D.top.length - L.length, r = D.results || {}, h = "";
    if (old()) h += '<div class="nt r">This plan is more than a day old, so prices may have changed. Approve is switched off until the robot makes a new plan.</div>';
    if (r.ok || r.bad || r.wait) h += '<div class="nt">Earlier price changes: <b>' + (r.ok || 0) + "</b> helped · <b>" + (r.bad || 0) + "</b> did not · <b>" + (r.wait || 0) + "</b> still being checked</div>";
    if (!L.length) return h + '<div class="e"><b>All done for now' + (nDone ? ". " + nDone + " handled." : ".") + "</b><br>The robot makes a new plan 3 times a day.</div>";
    return h + "<table><tbody>" + L.map(function (x) {
      var k = KIND[x.k], a = pf(x.pf0), b = pf(x.pf1), lo = low(x), on = !off[key(x)] && !lo;
      return '<tr class="' + (on ? "" : "off") + '" data-k="' + esc(key(x)) + '"><td class="c"><input type="checkbox" aria-label="Include"' + (on ? " checked" : "") + (lo ? " disabled" : "") + '></td><td class="w">' + prod(x, x.u30 + " sold in 30 days") + "</td>" +
        '<td class="w"><span class="k" style="color:' + k[1] + ";background:" + k[2] + '">' + k[0] + '</span><div class="do">' + (x.k === "relist" ? "List again at ₹" + esc(x.to) : "₹" + esc(x.from) + " → ₹" + esc(x.to)) + '</div><div class="why">' + esc(lo ? "Profit would be under ₹15 after your parcel cost, so it is left out." : x.why) + "</div></td>" +
        '<td class="pf"><div class="sb">Profit per order</div>' + (x.k === "relist" ? "" : rs(a) + " → ") + '<b class="' + (b < 0 ? "r" : "") + '">' + rs(b) + '</b></td><td><button class="lk" data-skip>Skip</button></td></tr>'; }).join("") + "</tbody></table>";
  }
  function youTab() {
    var G = [["buy", "Ask suppliers for a lower rate", "Copy list for supplier"], ["stop", "Losing money: buy cheaper or stop selling", ""], ["cost", "Add the purchase cost", ""]], h = "";
    G.forEach(function (g) { var L = D.you.filter(function (y) { return y.k === g[0] && !marked(y); }); if (!L.length) return;
      h += "<h4>" + g[1] + (g[2] ? '<button class="bt" data-copy>' + g[2] + "</button>" : "") + "</h4><table><tbody>" + L.map(function (y) {
        return '<tr data-k="' + esc(key(y)) + '"><td class="w">' + prod(y, y.u30 + " sold in 30 days") + '</td><td class="w">' + (y.k === "buy" ? '<div class="do">You pay ' + rs(y.cost) + " → need " + rs(y.need) + "</div>" : "") + '<div class="why">' + esc(y.why) + "</div></td><td>" + (y.k === "cost" ? '<button class="bt" data-map="' + esc(y.asin) + '">Add cost</button>' : '<button class="lk" data-skip>Skip</button>') + "</td></tr>"; }).join("") + "</tbody></table>"; });
    return h || '<div class="e">Nothing needs you today.</div>';
  }
  function fallTab() {
    if (!D.fall.length) return '<div class="e">No product lost sales this week.</div>';
    return "<table><tbody>" + D.fall.map(function (f) { return "<tr><td class=\"w\">" + prod(f, "all accounts counted") + '</td><td class="w"><div class="do">' + f.p7 + " → " + f.u7 + ' sold</div><div class="sb">previous 7 days → last 7 days</div></td><td class="w"><div class="why">' + esc(f.why) + "</div></td></tr>"; }).join("") + "</tbody></table>";
  }
  function draw() {
    if (!ov.classList.contains("on")) return; var box = $("gpBox"), sc = box.querySelector(".b"), top = sc ? sc.scrollTop : 0;
    var sum = D && D.sum, ch = sum && sum.p7 ? Math.round((sum.u7 - sum.p7) / sum.p7 * 100) : null, n = D ? picked().length : 0, nY = D ? D.you.filter(function (y) { return !marked(y); }).length : 0;
    var when = D ? new Date(D.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
    box.innerHTML = '<div class="h"><div><h3>Today\'s plan</h3><p>' + (D ? "All accounts: " + sum.u7.toLocaleString("en-IN") + " units sold in 7 days" + (ch == null ? "" : ", " + (ch < 0 ? "down " + -ch : "up " + ch) + "% on the week before") + " · made " + esc(when) : "") + '</p></div><button class="x" data-x aria-label="Close">×</button></div>' +
      (D ? '<div class="t">' + [["do", "Ready to approve", todo().length], ["you", "Needs you", nY], ["fall", "Sales falling", D.fall.length]].map(function (t) { return '<button data-t="' + t[0] + '" class="' + (tab === t[0] ? "on" : "") + '">' + t[1] + "<i>" + t[2] + "</i></button>"; }).join("") + "</div>" : "") +
      '<div class="b">' + (err ? '<div class="nt r">Could not load: ' + esc(err) + "</div>" : !D ? '<div class="e">The robot has not made a plan yet. It runs 3 times a day.</div>' : tab === "do" ? doTab() : tab === "you" ? youTab() : fallTab()) + "</div>" +
      (D && tab === "do" ? '<div class="f"><label class="st">Packing + return cost per order ₹<input type="number" min="0" max="100" step="1" id="gpExtra" value="' + (S.extra || "") + '" placeholder="0"></label>' +
        '<span class="st"><button class="sw' + (S.auto ? " on" : "") + '" role="switch" aria-checked="' + S.auto + '" aria-label="Do safe actions by itself" id="gpAuto"></button>Do safe actions by itself</span>' +
        '<button class="go" id="gpGo"' + (busy || !n || old() ? " disabled" : "") + ">" + (busy ? "Saving…" : n ? "Approve all " + n : "Nothing to approve") + "</button></div>" : "");
    var b2 = box.querySelector(".b"); if (b2) b2.scrollTop = top;
  }
  function badge() { var b = $("gpOpen"); if (b) b.innerHTML = "Today's plan" + (D && !old() && todo().length ? " <b>" + todo().length + "</b>" : ""); }
  var find = function (el) { var k = el.closest("tr").dataset.k; return (tab === "you" ? D.you : D.top).find(function (x) { return key(x) === k; }); };

  ov.addEventListener("click", async function (e) {
    var t = e.target; if (t === ov || t.closest("[data-x]")) return close();
    var b = t.closest("[data-t]"); if (b) { tab = b.dataset.t; draw(); var s = $("gpBox").querySelector(".b"); if (s) s.scrollTop = 0; return; }
    if (t.id === "gpGo") return approve();
    if (t.closest("[data-skip]")) { var x = find(t); return run(function () { return mark([x], "skip"); }); }
    if (t.closest("[data-map]")) { close(); if (typeof openSpapiMatchModal === "function") openSpapiMatchModal(t.closest("[data-map]").dataset.map); return; }
    if (t.closest("[data-copy]")) { var L = D.you.filter(function (y) { return y.k === "buy" && !marked(y); });
      try { await navigator.clipboard.writeText("Please share your best rate for these products:\n" + L.map(function (y, i) { return (i + 1) + ". " + y.n + " - target ₹" + y.need; }).join("\n")); say("✓ List copied. Paste it in WhatsApp."); } catch (e2) { say("Could not copy", true); } return; }
    if (t.id === "gpAuto") { var on = !S.auto;
      if (on && !(await ask("Let the robot do safe actions by itself?", "It will do these without asking you, up to 10 a day:\n• Show hidden products again\n• Lower a price by 5% or less, only if ₹15 or more profit is left\n• Raise prices of products sold at a loss\n• Go back to the old price when a change did not help\n\nTests and price rises on good sellers still wait for you. You can switch this off any time.", "Switch on"))) return;
      return run(async function () { await commit(MAIN, [{ doc: "aikm_admin/growthPlan", data: { auto: on }, mask: ["auto"] }]); S.auto = on; say(on ? "✓ Switched on. It starts with the next plan." : "✓ Switched off"); }); }
  });
  ov.addEventListener("change", function (e) {
    if (e.target.type === "checkbox") { var k = e.target.closest("tr").dataset.k; if (e.target.checked) delete off[k]; else off[k] = 1; draw(); }
    if (e.target.id === "gpExtra") { var v = Math.max(0, Math.min(100, Math.round(+e.target.value || 0))); run(async function () { await commit(MAIN, [{ doc: "aikm_admin/growthPlan", data: { extra: v }, mask: ["extra"] }]); S.extra = v; }); }
  });
  function open() { ov.classList.add("on"); draw(); load(); }
  function close() { ov.classList.remove("on"); }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && ov.classList.contains("on")) close(); });
  window.aikmTodaysPlan = open;
  function addBtn() { if ($("gpOpen")) return true; var ref = $("psOpen") || $("spRefreshBtn"); if (!ref || !ref.parentNode) return false;
    var b = document.createElement("button"); b.type = "button"; b.id = "gpOpen"; b.title = "The few actions that raise sales and profit today"; b.textContent = "Today's plan"; b.onclick = open; ref.parentNode.insertBefore(b, ref); return true; }
  var n = 0, iv = setInterval(function () { if ((addBtn() && typeof fbDbSpapi !== "undefined" && typeof fbDb !== "undefined" && fbDb) || ++n > 120) { clearInterval(iv); if (n <= 120) setTimeout(load, 3000); } }, 500);
})();
