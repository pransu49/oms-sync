/* ===== AIKM DASHBOARD · SALES STOPPED (owner 8 Dec 2026) =====
   "Products with no sale in the last 7 days that sold well before - leave out out-of-stock ones".
   Card under Needs attention / Top products on /pages/aikm. Data = field `stop` that every SP-API sync writes into
   spapiSnapshots/<acct>_dash (writeDashSummary in spapi-sync.js): [asin, title, units in the 30 days before, revenue, last sale day,
   stock, our price, buy box state, buy box price]. Rule: 0 units in 7 days, >= 5 units in days 8-37, Amazon stock > 0.
   Uses the dashboard's own SPD -> 0 Firebase reads. Loaded by console/aikm-balance.js (no paste needed). ===== */
(function () {
  if (window.__aikmStop) return; window.__aikmStop = true;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var inr = function (n) { n = Math.round(+n || 0); return "₹" + n.toLocaleString("en-IN"); };
  var NAMES = { praso: "Praso", sastastore: "Sasta Store", vishal: "Vishal E-Com", munda: "Munda", aikm: "AIKM Pharma" };
  var ORDER = ["praso", "sastastore", "vishal", "munda", "aikm"];
  var daysAgo = function (d) { if (!d) return "—"; var n = Math.round((Date.now() - Date.parse(d + "T12:00:00+05:30")) / 864e5); return n <= 0 ? "today" : n + " days ago"; };
  var REASON = {
    lost: ["Buy Box lost", "bad"], ours: ["Our other account has Buy Box", "mid"], notsell: ["Not selling on Amazon", "bad"],
    blocked: ["Amazon blocked · no seller", "bad"], held: ["Buy Box held · check listing", "mid"], "": ["Check listing", "mid"]
  };
  var css = document.createElement("style");
  css.textContent = [
    "#ssCard{margin-bottom:16px}",
    "#ssCard .ch h2 em{font-style:normal;margin-left:8px;font:600 11px Inter,sans-serif;color:#B42318;background:#FEE4E2;border-radius:20px;padding:2px 8px;vertical-align:2px}",
    "#ssCard .ss-f{display:flex;gap:6px;flex-wrap:wrap;padding:0 18px 10px}",
    "#ssCard .ss-f button{border:1px solid var(--line,#E9E5DB);background:#fff;border-radius:20px;padding:4px 11px;font:600 12px Inter,sans-serif;color:#4B5468;cursor:pointer}",
    "#ssCard .ss-f button.on{background:#0F1E35;border-color:#0F1E35;color:#fff}",
    "#ssCard .ss-w{overflow-x:auto}",
    "#ssCard table{width:100%;border-collapse:collapse;font:12.5px Inter,sans-serif;min-width:760px}",
    "#ssCard th{text-align:left;font:600 11px Inter,sans-serif;color:#8A909C;text-transform:uppercase;letter-spacing:.04em;padding:8px 10px;border-bottom:1px solid var(--line,#E9E5DB);white-space:nowrap}",
    "#ssCard th.r,#ssCard td.r{text-align:right}",
    "#ssCard td{padding:9px 10px;border-bottom:1px solid var(--line2,#F2EFE8);vertical-align:top;font-variant-numeric:tabular-nums}",
    "#ssCard tr:hover td{background:#FBF8F1}",
    "#ssCard .ss-n{font-weight:600;color:#111A2E;line-height:1.35;max-width:360px}",
    "#ssCard .ss-m{font-size:11.5px;color:#8A909C;margin-top:2px}#ssCard .ss-m a{color:#8A6A1F;font-weight:600;text-decoration:none}",
    "#ssCard .ss-ac{display:inline-block;font:600 10.5px Inter,sans-serif;color:#16294A;background:#EEF1F7;border-radius:5px;padding:1px 6px;margin-right:6px}",
    "#ssCard .ss-p{display:inline-block;font:600 11px Inter,sans-serif;border-radius:20px;padding:3px 9px;white-space:nowrap}",
    "#ssCard .ss-p.bad{background:#FEE4E2;color:#B42318}#ssCard .ss-p.mid{background:#FFF4DB;color:#9A6700}",
    "#ssCard .ss-s{font-size:11.5px;color:#6B7280;margin-top:3px}",
    "#ssCard td.ss-why{min-width:300px;max-width:420px}#ssCard .ss-why .ss-s{color:#374151;line-height:1.45}",
    "#ssCard .ss-fix{font-size:11.5px;color:#18794E;background:#ECF8F1;border-radius:6px;padding:3px 7px;margin-top:5px;line-height:1.4}#ssCard .ss-fix b{font-weight:600}",
    "#ssCard .ss-act{display:flex;gap:10px;margin-top:5px}#ssCard .ss-act a{font:600 11.5px Inter,sans-serif;color:#8A6A1F;text-decoration:none}#ssCard .ss-act a:hover{text-decoration:underline}",
    "#ssCard .ss-more{display:block;margin:10px auto 14px;border:1px solid var(--line,#E9E5DB);background:#fff;border-radius:9px;padding:6px 14px;font:600 12px Inter,sans-serif;color:#4B5468;cursor:pointer}",
    "#ssCard .ss-e{padding:18px;color:#8A909C;font:13px Inter,sans-serif}"
  ].join("");
  document.head.appendChild(css);

  var F = "all", ALL = false, lastKey = "";
  function host() {
    var c = document.getElementById("ssCard"); if (c) return c;
    var ref = document.querySelector("section.row.r2"); if (!ref) return null;
    c = document.createElement("section"); c.className = "card"; c.id = "ssCard";
    c.innerHTML = '<div class="ch"><h2>Sales stopped<em id="ssN"></em></h2><span class="sub">No sale in 7 days · sold 5+ in the 30 days before · in stock</span><span class="r" id="ssSub"></span></div><div class="ss-f" id="ssF"></div><div id="ssB"></div>';
    ref.parentNode.insertBefore(c, ref.nextSibling);
    c.addEventListener("click", function (e) {
      var b = e.target.closest("[data-f]"); if (b) { F = b.getAttribute("data-f"); ALL = false; lastKey = ""; paint(); return; }
      if (e.target.closest(".ss-more")) { ALL = true; lastKey = ""; paint(); }
    });
    return c;
  }
  function paint() {
    if (!host()) return;
    var spd = []; try { spd = SPD || []; } catch (e) {}
    var rows = [], seen = 0, accts = [];
    spd.forEach(function (d) { if (!d || !d.account) return; if (d.stop) { seen++; if (d.stop.length) accts.push(d.account); d.stop.forEach(function (r) { rows.push({ a: d.account, r: r }); }); } });
    var key = rows.length + "|" + spd.map(function (d) { return d && d.at; }).join(",") + "|" + F + "|" + ALL;
    if (key === lastKey) return; lastKey = key;
    var body = document.getElementById("ssB");
    if (!seen) { body.innerHTML = '<div class="ss-e">This list arrives with the next Amazon sync of each account (about 15 min).</div>'; return; }
    accts.sort(function (x, y) { return ORDER.indexOf(x) - ORDER.indexOf(y); });
    var cnt = {}; rows.forEach(function (x) { cnt[x.a] = (cnt[x.a] || 0) + 1; });
    if (F !== "all" && !cnt[F]) F = "all";
    document.getElementById("ssF").innerHTML = rows.length ? '<button data-f="all" class="' + (F === "all" ? "on" : "") + '">All · ' + rows.length + "</button>" +
      accts.map(function (a) { return '<button data-f="' + a + '" class="' + (F === a ? "on" : "") + '">' + esc(NAMES[a] || a) + " · " + cnt[a] + "</button>"; }).join("") : "";
    var list = rows.filter(function (x) { return F === "all" || x.a === F; }).sort(function (x, y) { return y.r[3] - x.r[3]; });
    var lostRev = list.reduce(function (s, x) { return s + (+x.r[3] || 0); }, 0);
    document.getElementById("ssN").textContent = rows.length ? rows.length : "";
    document.getElementById("ssSub").textContent = list.length ? inr(lostRev) + " sales in the 30 days before" : "";
    if (!list.length) { body.innerHTML = '<div class="ss-e">Nothing here — every product that sold well is still selling. 👍</div>'; return; }
    var show = ALL ? list : list.slice(0, 10);
    body.innerHTML = '<div class="ss-w"><table><thead><tr><th>Product</th><th class="r">Sold before (30 d)</th><th>Last sale</th><th class="r">Stock</th><th class="r">Our price</th><th>Why it stopped · what to do</th></tr></thead><tbody>' +
      show.map(function (x) {
        var r = x.r, R = REASON[r[7] || ""] || REASON[""], why = R[0];
        var sub = r[9] ? esc(r[9]) : (r[7] === "lost" && r[8] ? "Buy Box at " + inr(r[8]) + (r[6] ? " · ours " + inr(r[6]) : "") : "");
        var fix = r[10] ? '<div class="ss-fix"><b>Fix:</b> ' + esc(r[10]) + "</div>" : "";
        var act = '<div class="ss-act"><a href="/pages/amazon?tab=pricing&q=' + encodeURIComponent(r[0]) + "#" + encodeURIComponent(x.a) + '" target="_blank" rel="noopener">Open in tool</a><a href="https://www.amazon.in/gp/offer-listing/' + esc(r[0]) + '" target="_blank" rel="noopener">See all offers</a></div>';
        return "<tr><td><div class=\"ss-n\">" + esc(r[1]) + '</div><div class="ss-m"><span class="ss-ac">' + esc(NAMES[x.a] || x.a) + '</span><a href="https://www.amazon.in/dp/' + esc(r[0]) + '" target="_blank" rel="noopener">' + esc(r[0]) + "</a></div></td>" +
          '<td class="r"><b>' + r[2] + " units</b><div class=\"ss-s\">" + inr(r[3]) + "</div></td>" +
          "<td>" + daysAgo(r[4]) + "</td>" +
          '<td class="r">' + r[5] + "</td>" +
          '<td class="r">' + (r[6] ? inr(r[6]) : "—") + "</td>" +
          '<td class="ss-why"><span class="ss-p ' + R[1] + '">' + esc(why) + "</span>" + (sub ? '<div class="ss-s">' + sub + "</div>" : "") + fix + act + "</td></tr>";
      }).join("") + "</tbody></table></div>" +
      (!ALL && list.length > 10 ? '<button class="ss-more">Show all ' + list.length + "</button>" : "");
  }
  setInterval(paint, 2000); paint();
})();
