/* ===== AIKM DASHBOARD · AMAZON BALANCE (owner 8 Dec 2026, "fetch available balance from Seller Central - make it visible on /pages/aikm") =====
   Card "Amazon balance" on the AIKM dashboard (page.aikm.liquid), placed above "Refunds pending": one tile per Amazon account with the money
   Amazon holds now (Seller Central "Total balance"), the expected next payout date and the last payout. Data = field `bal` that every SP-API sync
   writes into spapiSnapshots/<acct>_dash (fetchBalance() in spapi-sync.js, Finance API listFinancialEventGroups). The dashboard already reads
   those 5 docs (global SPD), so this card costs 0 Firebase reads. Amazon's reserve is not in any API -> "available" = total minus reserve
   (shown as a note). Loaded by one <script> line before </body> in page.aikm.liquid (owner pastes). ===== */
(function () {
  if (window.__aikmBal) return; window.__aikmBal = true;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var inr = function (n) { n = Math.round(+n || 0); return (n < 0 ? "−₹" : "₹") + Math.abs(n).toLocaleString("en-IN"); };
  var day = function (t) { if (!t) return "—"; var d = new Date(t); return d.getDate() + " " + d.toLocaleString("en-US", { month: "short" }); };
  var ago = function (t) { if (!t) return ""; var m = Math.round((Date.now() - t) / 6e4); return m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " d ago"; };
  var NAMES = { praso: "Praso", sastastore: "Sasta Store", vishal: "Vishal E-Commerce", munda: "Ecommerce Munda", aikm: "AIKM Pharma" };
  var ORDER = ["praso", "sastastore", "vishal", "munda", "aikm"];

  var css = document.createElement("style");
  css.textContent =
    "#abCard .ab-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin-top:12px}" +
    "#abCard .ab-t{border:1px solid #E7E1D3;border-radius:12px;padding:12px 14px;background:#FFFDF8}" +
    "#abCard .ab-n{font:600 12px Inter,sans-serif;color:#4A5468;display:flex;justify-content:space-between;gap:8px}" +
    "#abCard .ab-n small{font-weight:500;color:#8B909B}" +
    "#abCard .ab-v{font:600 24px Lexend,sans-serif;color:#14213D;margin:6px 0 2px;font-variant-numeric:tabular-nums}" +
    "#abCard .ab-v.neg{color:#B42318}" +
    "#abCard .ab-l{font:12px Inter,sans-serif;color:#6B7280;line-height:1.6}#abCard .ab-l b{color:#14213D;font-weight:600}" +
    "#abCard .ab-tot{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-top:4px}" +
    "#abCard .ab-tot b{font:600 28px Lexend,sans-serif;color:#14213D}#abCard .ab-tot span{font:12.5px Inter,sans-serif;color:#6B7280}" +
    "#abCard .ab-note{margin-top:12px;font:12px Inter,sans-serif;color:#8A6A1F;background:#FBF6EA;border:1px solid #F0E3C2;border-radius:9px;padding:8px 12px}" +
    "#abCard .ab-wait{color:#8B909B;font:13px Inter,sans-serif;margin-top:12px}";
  document.head.appendChild(css);

  function card() {
    var c = document.getElementById("abCard"); if (c) return c;
    var ref = document.getElementById("rfg"); ref = ref && ref.closest(".row"); if (!ref) return null;
    var row = document.createElement("div"); row.className = "row";
    row.innerHTML = '<div class="card" id="abCard" style="flex:1"><div class="ch"><h2>Amazon balance</h2><span class="sub" id="abSub"></span>' +
      '<span class="r"><a href="https://sellercentral.amazon.in/payments/dashboard/index.html" target="_blank" rel="noopener">Open Seller Central payments →</a></span></div><div id="abBody"></div></div>';
    ref.parentNode.insertBefore(row, ref);
    return document.getElementById("abCard");
  }
  var lastKey = "";
  function paint() {
    if (!card()) return;
    var spd = []; try { spd = SPD || []; } catch (e) {}
    var by = {}; spd.forEach(function (d) { if (d && d.account) by[d.account] = d; });
    var accts = ORDER.filter(function (a) { return by[a]; }).concat(Object.keys(by).filter(function (a) { return ORDER.indexOf(a) < 0; }));
    var key = accts.map(function (a) { var b = by[a].bal; return a + ":" + (b ? b.t + "/" + b.at : "-"); }).join("|");
    if (key === lastKey) return; lastKey = key;
    var withBal = accts.filter(function (a) { return by[a].bal; });
    if (!withBal.length) {
      document.getElementById("abSub").textContent = "";
      document.getElementById("abBody").innerHTML = '<div class="ab-wait">' + (accts.length ? "Balances arrive with the next Amazon sync of each account (about 15 min)." : "Loading…") + "</div>";
      return;
    }
    var total = 0, newest = 0, nextAll = 0;
    withBal.forEach(function (a) { var b = by[a].bal; total += +b.t || 0; newest = Math.max(newest, b.at || 0); if (b.next && (!nextAll || b.next < nextAll)) nextAll = b.next; });
    document.getElementById("abSub").textContent = withBal.length + " of " + accts.length + " accounts · updated " + ago(newest);
    document.getElementById("abBody").innerHTML =
      '<div class="ab-tot"><b>' + inr(total) + '</b><span>total with Amazon now' + (nextAll ? " · next payout from ~" + day(nextAll) : "") + "</span></div>" +
      '<div class="ab-g">' + accts.map(function (a) {
        var d = by[a], b = d.bal, nm = NAMES[a] || d.name || a;
        if (!b) return '<div class="ab-t"><div class="ab-n">' + esc(nm) + '</div><div class="ab-v" style="color:#8B909B">—</div><div class="ab-l">Arrives with the next sync</div></div>';
        var L = b.last;
        return '<div class="ab-t"><div class="ab-n">' + esc(nm) + "<small>" + ago(b.at) + "</small></div>" +
          '<div class="ab-v' + (b.t < 0 ? " neg" : "") + '">' + inr(b.t) + "</div>" +
          '<div class="ab-l">' + (b.next ? "Next payout ~<b>" + day(b.next) + "</b>" + (b.start ? " · since " + day(b.start) : "") : "No open balance") + "<br>" +
          (L ? "Last payout <b>" + inr(L.a) + "</b> on " + day(L.d) + (L.st && !/succe/i.test(L.st) ? " (" + esc(L.st.toLowerCase()) + ")" : "") : "No payout in 45 days") + "</div></div>";
      }).join("") + "</div>" +
      '<div class="ab-note">This is Amazon\'s <b>total balance</b> (same as Seller Central). Your <b>available balance</b> = this minus the reserve Amazon holds for returns and claims — Amazon does not share the reserve through its API. A minus amount means fees / refunds are more than sales so far in this cycle.</div>';
  }
  setInterval(paint, 2000); paint();
})();
