/* ===== LOSS ORDERS -> PRICE RAISED (owner 18 Dec 2026: "where any order is loss making, increase the sale price of that ASIN and show me
   the details on the tool - loss from OMS and our tool both"). Header button "Loss → price up · N" (PRICES & ROBOT group).
   Pop-up = the robot's log (tools/loss-raise.js, hourly, all 5 accounts): every order below the limit (self-ship ₹40, Easy Ship / other ₹15)
   with our profit, OMS profit, old -> new price and what the robot did (raised / why not). The rise itself goes through the normal price
   queue, so Robot status shows when Amazon took it.
   Firebase: 1 main read per open (aikm_admin/lossRaise, cached 3 min), 0 writes. Loaded by the block "aikmLossRaiseJs" in amazon-name-search.js. ===== */
(function () {
  if (window.__aikmLossRaise) return; window.__aikmLossRaise = true;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var ACC = { praso: "Praso", sastastore: "Sasta Store", vishal: "Vishal", munda: "Munda", aikm: "AIKM" };
  var DATA = null, at = 0, busy = null, view = "all", accF = "all", q = "";
  var css = document.createElement("style");
  css.textContent =
    "#lrOpen b{margin-left:6px;background:#B42318;color:#fff;border-radius:10px;padding:0 7px;font-size:11.5px}" +
    ".lr-map{display:inline-block;margin-top:6px;height:26px;padding:0 11px;border-radius:7px;border:1.33px solid #E7E1D3;background:#fff;color:#0F1E35;font:600 11.5px Inter,sans-serif;cursor:pointer}" +
    ".lr-map.on{background:#0F1E35;border-color:#0F1E35;color:#fff}.lr-map.on:hover{background:#1B2F4F}.lr-map:hover{border-color:#C9A24A}" +
    ".lr-ok{margin-top:5px;font:600 11px Inter,sans-serif;color:#1E7A4B}" +
    ".lr-toast{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);background:#0F1E35;color:#fff;padding:10px 16px;border-radius:9px;font:600 13px Inter,sans-serif;z-index:2000;box-shadow:0 8px 24px rgba(0,0,0,.2)}.lr-toast.bad{background:#B42318}" +
    ".lr-ov{position:fixed;inset:0;background:rgba(15,30,53,.5);z-index:1500;display:none;align-items:center;justify-content:center;padding:16px}" +
    ".lr-box{background:#fff;border-radius:16px;width:min(1360px,97vw);height:min(900px,94vh);display:flex;flex-direction:column;overflow:hidden;border-top:3px solid #C9A24B;box-shadow:0 24px 70px rgba(15,30,53,.3);font-family:Inter,sans-serif}" +
    ".lr-head{display:flex;align-items:flex-start;gap:14px;padding:18px 24px 12px}.lr-head h3{font:600 19px Lexend,sans-serif;margin:4px 0 0;color:#0F1E35}" +
    ".lr-k{font:600 10.5px Lexend,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#B08A36}.lr-sub{font-size:12.5px;color:#6B7280;margin-top:5px;line-height:1.55}" +
    ".lr-x{all:unset;cursor:pointer;margin-left:auto;width:36px;height:36px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:22px;color:#4A5468}.lr-x:hover{background:#FBF9F4}" +
    ".lr-kpi{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:0 24px 14px}" +
    ".lr-kp{border:1px solid #EFEAE0;border-radius:12px;padding:10px 14px;background:#FCFBF8}.lr-kp i{display:block;font:600 10.5px Inter,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#8B909B;font-style:normal}" +
    ".lr-kp b{display:block;font:700 22px Lexend,sans-serif;color:#0F1E35;margin-top:2px}.lr-kp.g b{color:#137A47}.lr-kp.r b{color:#B42318}" +
    ".lr-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 24px;border-top:1px solid #F0ECE2;border-bottom:1px solid #F0ECE2;background:#FBF9F4}" +
    ".lr-chip{all:unset;cursor:pointer;font:600 12.5px Inter,sans-serif;height:34px;padding:0 14px;border-radius:9px;border:1.33px solid #E7E1D3;background:#fff;color:#0F1E35;display:inline-flex;align-items:center;gap:6px}" +
    ".lr-chip.on{background:#0F1E35;border-color:#0F1E35;color:#fff}.lr-chip i{font-style:normal;font-size:11px;padding:0 7px;border-radius:9px;background:#F4EEDF;color:#0F1E35}.lr-chip.on i{background:#C9A24B}" +
    ".lr-sep{width:1px;height:22px;background:#E7E1D3;margin:0 4px}.lr-q{height:34px;border:1.33px solid #E7E1D3;border-radius:9px;padding:0 12px;font:13px Inter,sans-serif;width:230px;outline:none;margin-left:auto}.lr-q:focus{border-color:#C9A24B}" +
    ".lr-scroll{flex:1;overflow:auto}.lr-t{width:100%;border-collapse:separate;border-spacing:0;font-size:13.5px}" +
    ".lr-t th{position:sticky;top:0;background:#fff;text-align:left;font:600 11px Inter,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#8B909B;padding:10px 14px;border-bottom:1px solid #E7E1D3;white-space:nowrap}" +
    ".lr-t td{padding:12px 14px;border-bottom:1px solid #F0ECE2;vertical-align:top;color:#14213D}.lr-t tr:hover td{background:#FCFAF5}.lr-t .r{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}" +
    ".lr-nm{font-weight:600;max-width:420px;line-height:1.35}.lr-s{font-size:11.5px;color:#8B909B;margin-top:3px}.lr-s a{color:#1F4E8C}" +
    ".lr-neg{color:#B42318;font-weight:700}.lr-pos{color:#8A5A00;font-weight:600}.lr-ty{display:inline-block;font:600 11px Inter,sans-serif;padding:3px 8px;border-radius:7px;background:#F1F0EC;color:#4A5468;white-space:nowrap}" +
    ".lr-st{display:inline-block;font:700 11.5px Inter,sans-serif;padding:4px 10px;border-radius:8px;line-height:1.35;max-width:300px}.lr-st.up{background:#E3F4EA;color:#137A47}.lr-st.no{background:#FFF4DF;color:#8A5A00}.lr-st.fix{background:#FEE4E2;color:#B42318}" +
    ".lr-pr{font:700 14px Inter,sans-serif;white-space:nowrap}.lr-pr s{color:#9A9A92;font-weight:500;margin-right:6px}.lr-empty{padding:60px;text-align:center;color:#8B909B}";
  document.head.appendChild(css);

  function load(force) {
    if (busy) return busy; if (DATA && !force && Date.now() - at < 18e4) return Promise.resolve(DATA);
    busy = fbDb.collection("aikm_admin").doc("lossRaise").get().then(function (d) {
      var x = d.exists ? d.data() : {}, j = []; try { j = JSON.parse(x.j || "[]") || []; } catch (e) {}
      DATA = { rows: j.slice().reverse(), at: x.at || 0, lim: x.limits || { self: 40, other: 15 } }; at = Date.now(); busy = null; badge(); return DATA;
    }, function () { busy = null; return DATA || { rows: [], at: 0, lim: { self: 40, other: 15 } }; });
    return busy;
  }
  var kind = function (st) { return st === "raised" ? "up" : /no cost|MRP|target/i.test(st) ? "fix" : "no"; };
  function badge() { var b = $("lrOpen"); if (!b || !DATA) return; var day = Date.now() - 864e5, n = DATA.rows.filter(function (r) { return r[12] === "raised" && r[0] >= day; }).length;
    var el = b.querySelector("b"); if (n) { if (!el) { el = document.createElement("b"); b.appendChild(el); } el.textContent = n; } else if (el) el.remove(); }
  function money(v) { return v == null ? "—" : (v < 0 ? "−₹" + Math.abs(Math.round(v)) : "₹" + Math.round(v)); }
  // ---- Map button (owner 18 Dec 2026): opens the Amazon page's own mapping window ----
  var done = {};
  function mapped(asin) { try { return !!(asin && STORE.asinLotsMap && STORE.asinLotsMap[asin]); } catch (e) { return false; } }
  function mapCell(r) {
    var asin = String(r[4] || "").toUpperCase(), fix = /no cost|MRP|target/i.test(r[12] || "");
    if (!asin || !fix) return "";
    if (done[asin] || (/no cost/i.test(r[12]) && mapped(asin))) return '<div class="lr-ok">✓ Mapped · robot re-checks next hour</div>' +
      '<button class="lr-map" data-lrm="' + esc(asin) + '" data-lrn="' + esc(r[5] || r[3]) + '">Change mapping</button>';
    return '<button class="lr-map on" data-lrm="' + esc(asin) + '" data-lrn="' + esc(r[5] || r[3]) + '">' + (/no cost/i.test(r[12]) ? "Map product" : "Check mapping") + "</button>";
  }
  function toast(t, bad) { var d = document.createElement("div"); d.className = "lr-toast" + (bad ? " bad" : ""); d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 4200); }
  function openMap(asin, name) {
    if (typeof openSpapiMatchModal !== "function") return toast("Mapping window not loaded yet — refresh the page", true);
    var ov = $("lrOv"), before = JSON.stringify((STORE.asinLotsMap || {})[asin] || null);
    ov.style.display = "none";
    try { openSpapiMatchModal(asin); } catch (e) { ov.style.display = "flex"; return toast("Could not open mapping: " + e.message, true); }
    var mm = $("spapiMatchModal"); if (!mm) { ov.style.display = "flex"; return; }
    mm.style.zIndex = 1700;
    setTimeout(function () { var inp = $("spapiMatchModalInput"); if (inp && !inp.value && name && !/unmapped/i.test(name)) { inp.value = name.split(/[|,(]/)[0].trim().slice(0, 60); inp.dispatchEvent(new Event("input", { bubbles: true })); } }, 200);
    var ob = new MutationObserver(function () { if (mm.style.display !== "none") return; ob.disconnect();
      if (JSON.stringify((STORE.asinLotsMap || {})[asin] || null) !== before) { done[asin] = 1; toast("✓ Mapping saved — the robot re-checks this order at the next hourly run"); }
      else toast("Not saved — mapping unchanged", true);
      ov.style.display = "flex"; draw(); });
    ob.observe(mm, { attributes: true, attributeFilter: ["style"] });
  }
  function draw() {
    var box = $("lrBody"); if (!box || !DATA) return;
    var rows = DATA.rows.filter(function (r) { return (accF === "all" || r[1] === accF) && (view === "all" || kind(r[12]) === view); });
    if (q) { var w = q.toLowerCase().split(/\s+/); rows = rows.filter(function (r) { var t = (r[2] + " " + r[3] + " " + r[4] + " " + r[5]).toLowerCase(); return w.every(function (x) { return t.indexOf(x) >= 0; }); }); }
    var all = DATA.rows, cnt = function (k) { return all.filter(function (r) { return (accF === "all" || r[1] === accF) && (k === "all" || kind(r[12]) === k); }).length; };
    $("lrKpi").innerHTML = [["Loss orders found", cnt("all"), ""], ["Price raised", cnt("up"), "g"], ["Needs your fix", cnt("fix"), "r"], ["Not raised (already OK / 24 h)", cnt("no"), ""]]
      .map(function (k) { return '<div class="lr-kp ' + k[2] + '"><i>' + k[0] + "</i><b>" + k[1] + "</b></div>"; }).join("");
    document.querySelectorAll("[data-lrv]").forEach(function (b) { b.classList.toggle("on", b.dataset.lrv === view); var i = b.querySelector("i"); if (i) i.textContent = cnt(b.dataset.lrv); });
    document.querySelectorAll("[data-lra]").forEach(function (b) { b.classList.toggle("on", b.dataset.lra === accF); });
    if (!rows.length) { box.innerHTML = '<div class="lr-empty">' + (DATA.rows.length ? "Nothing here for this filter." : "No loss orders found yet. The robot checks every hour.") + "</div>"; return; }
    box.innerHTML = '<table class="lr-t"><thead><tr><th>When</th><th>Account · order</th><th>Product</th><th class="r">Our profit</th><th class="r">OMS profit</th><th>Limit</th><th class="r">Price</th><th>Robot did</th></tr></thead><tbody>' +
      rows.slice(0, 400).map(function (r) {
        var d = new Date(r[0]), when = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
        var pr = r[11] != null ? (r[10] != null && r[10] !== r[11] ? "<s>₹" + r[10] + "</s>" : "") + "₹" + r[11] : (r[10] != null ? "₹" + r[10] : "—");
        var neg = function (v) { return v == null ? '<span class="lr-s">not known</span>' : '<span class="' + (v < 0 ? "lr-neg" : "lr-pos") + '">' + money(v) + "</span>"; };
        return "<tr><td>" + when + "</td><td><b>" + esc(ACC[r[1]] || r[1]) + '</b><div class="lr-s"><a href="https://sellercentral.amazon.in/orders-v3/order/' + esc(r[2]) + '" target="_blank" rel="noopener">' + esc(r[2]) + "</a></div></td>" +
          '<td><div class="lr-nm">' + esc(r[5] || r[3]) + '</div><div class="lr-s">' + esc(r[3]) + (r[4] ? ' · <a href="https://www.amazon.in/dp/' + esc(r[4]) + '" target="_blank" rel="noopener">' + esc(r[4]) + "</a>" : "") + "</div></td>" +
          '<td class="r">' + neg(r[6]) + '</td><td class="r">' + neg(r[7]) + '</td><td><span class="lr-ty">' + (r[9] === "self" ? "Self-ship" : "Easy Ship / other") + " · ₹" + r[8] + "</span>" + (r[13] ? '<div class="lr-s">' + esc(r[13]) + "</div>" : "") + "</td>" +
          '<td class="r"><span class="lr-pr">' + pr + '</span></td><td><span class="lr-st ' + kind(r[12]) + '">' + (r[12] === "raised" ? "↑ Price raised to ₹20 profit price" : esc(r[12])) + "</span>" + mapCell(r) + "</td></tr>";
      }).join("") + "</tbody></table>";
  }
  function open() {
    var ov = $("lrOv");
    if (!ov) {
      ov = document.createElement("div"); ov.id = "lrOv"; ov.className = "lr-ov";
      ov.innerHTML = '<div class="lr-box"><div class="lr-head"><div><div class="lr-k">Robot · all 5 accounts</div><h3>Loss orders → price raised</h3>' +
        '<div class="lr-sub" id="lrSub"></div></div><button class="lr-x" id="lrX" title="Close (Esc)">×</button></div>' +
        '<div class="lr-kpi" id="lrKpi"></div><div class="lr-bar">' +
        [["all", "All"], ["up", "Price raised"], ["fix", "Needs your fix"], ["no", "Not raised"]].map(function (v) { return '<button class="lr-chip" data-lrv="' + v[0] + '">' + v[1] + " <i>0</i></button>"; }).join("") +
        '<span class="lr-sep"></span><button class="lr-chip" data-lra="all">All accounts</button>' + Object.keys(ACC).map(function (a) { return '<button class="lr-chip" data-lra="' + a + '">' + ACC[a] + "</button>"; }).join("") +
        '<input class="lr-q" id="lrQ" placeholder="Search order, SKU, ASIN, product"></div><div class="lr-scroll" id="lrBody"></div></div>';
      document.body.appendChild(ov);
      ov.addEventListener("click", function (e) {
        if (e.target === ov || e.target.closest("#lrX")) { ov.style.display = "none"; return; }
        var v = e.target.closest("[data-lrv]"); if (v) { view = v.dataset.lrv; draw(); }
        var a = e.target.closest("[data-lra]"); if (a) { accF = a.dataset.lra; draw(); }
        var m = e.target.closest("[data-lrm]"); if (m) openMap(m.dataset.lrm, m.dataset.lrn);
      });
      $("lrQ").addEventListener("input", function () { q = this.value.trim(); draw(); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape" && ov.style.display === "flex") ov.style.display = "none"; });
    }
    ov.style.display = "flex"; $("lrBody").innerHTML = '<div class="lr-empty">Loading…</div>';
    load(true).then(function (D) {
      $("lrSub").innerHTML = "Every hour the robot checks new Amazon orders. An order is a loss when <b>our profit and OMS profit</b> are both below the limit " +
        "(our profit takes off <b>₹40 per self-ship shipment</b> and <b>Amazon's real Easy Ship fee</b>) " +
        "(<b>self-ship ₹" + D.lim.self + "</b>, <b>Easy Ship / other ₹" + D.lim.other + "</b>; if only one can be worked out, that one decides). " +
        "It then raises that SKU's price to the <b>₹20 profit price</b> (never above MRP, max once a day). Robot status shows when Amazon takes it." +
        (D.at ? " · Last check " + new Date(D.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "");
      draw();
    });
  }
  function place() {
    if ($("lrOpen")) return true;
    var ref = $("psOpen") || $("rsOpen"); if (!ref || !ref.parentNode) return false;
    var b = document.createElement("button"); b.type = "button"; b.id = "lrOpen"; b.className = ref.className; b.title = "Loss orders and the price rises the robot made";
    b.textContent = "Loss → price up"; b.onclick = open;
    ref.parentNode.insertBefore(b, (($("rsOpen") && $("rsOpen").parentNode === ref.parentNode) ? $("rsOpen") : ref.nextSibling));
    load(false); return true;
  }
  var n = 0, iv = setInterval(function () { if (place() || ++n > 120) clearInterval(iv); }, 1000);
})();
