/* Competitor sellers (owner 19 Dec 2026, "show which seller is selling the same products from our inventory - helps us identify our competitor sellers").
   Third switch on the Competitor Pricing tab (MERGED TABS block in amazon-name-search.js adds the button, it calls window.aikmCompSellers()).
   Data = the page's own last offers check (spapiPricingRaw, open account) - 0 Firebase reads. Our own 5 accounts are left out
   (isMineOfferKpi / MY_SELLER_IDS). Seller names: Amazon's offers API gives only the seller ID, so the name comes from the page's
   saved names (spapiSellerNames, "Name" button = editSpapiSellerName) and the Amazon storefront link shows the real name. */
(function () {
  if (window.__aikmCompSellers) return; window.__aikmCompSellers = 1;
  var NV = "#0F1E35", GD = "#C9A24B";
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (x) { return String(x == null ? "" : x).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var rs = function (v) { return v == null ? "—" : "₹" + Math.round(v).toLocaleString("en-IN"); };
  var L = function (o) { return (+o.price || 0) + (+o.shipping || 0); };
  var flt = "all", q = "", open = {}, sk = "n", sd = -1;   /* owner 19 Dec 2026 "arrange data highest on top for all": every column sorts, highest first */

  function ours(o) {
    if (!o) return false;
    if (o.isMine) return true;
    try { if (typeof isMineOfferKpi === "function" && isMineOfferKpi(o)) return true; } catch (e) {}
    try { if (typeof MY_SELLER_IDS !== "undefined" && MY_SELLER_IDS.has(o.sellerId)) return true; } catch (e) {}
    return false;
  }
  function nameOf(id) { try { return (typeof getSpapiSellerName === "function" && getSpapiSellerName(id)) || ""; } catch (e) { return ""; } }
  function acctName() { try { var b = document.querySelector("#spapiAccountSwitcherWrap button.on"); return b ? b.textContent.trim() : ""; } catch (e) { return ""; } }

  function build() {
    var P = (typeof spapiPricingRaw !== "undefined" ? spapiPricingRaw : []) || [];
    var inv = (typeof spapiInventoryRaw !== "undefined" ? spapiInventoryRaw : []) || [], nm = {}, myP = {};
    inv.forEach(function (i) { if (!i || !i.asin) return; if (!nm[i.asin] && i.name) nm[i.asin] = i.name; if ((i.quantity || 0) > 0 && i.price > 0 && !myP[i.asin]) myP[i.asin] = +i.price; });
    var S = {}, nAsin = 0;
    P.forEach(function (p) {
      if (!p || !p.asin) return;
      var offs = p.offers || [], mine = offs.find(ours), win = offs.find(function (o) { return o.isBuyBoxWinner; });
      var myL = mine ? L(mine) : null, others = offs.filter(function (o) { return o.sellerId && !ours(o); });
      if (!others.length) return; nAsin++;
      others.forEach(function (o) {
        var s = S[o.sellerId] || (S[o.sellerId] = { id: o.sellerId, list: [], bb: 0, cheaper: 0, gap: 0, gapN: 0, fast: 0, fb: null });
        var tl = L(o), isW = !!o.isBuyBoxWinner;
        s.list.push({ asin: p.asin, name: nm[p.asin] || p.name || p.title || "", their: tl, ours: myL, bb: isW, ourBB: !!(win && ours(win)), fba: !!o.fba, prime: !!o.prime, h: o.shipH || null });
        if (isW) s.bb++;
        if (myL != null && tl < myL - 0.5) s.cheaper++;
        if (myL != null) { s.gap += tl - myL; s.gapN++; }
        if (o.fba || o.prime) s.fast++;
        if (o.fb != null) s.fb = o.fb;
      });
    });
    var rows = Object.values(S).map(function (s) { s.n = s.list.length; s.avg = s.gapN ? s.gap / s.gapN : null; s.fastP = Math.round(s.fast / s.n * 100); s.name = nameOf(s.id); return s; });
    return { rows: rows, nAsin: nAsin, nP: P.length };
  }
  window.aikmCompSellersCount = function () { try { return build().rows.length; } catch (e) { return 0; } };

  var css = document.createElement("style"); css.id = "aikmCsCss";
  css.textContent =
    "#csModal{position:fixed;inset:0;z-index:1600;background:rgba(10,23,48,.55);display:none;align-items:flex-start;justify-content:center;padding:3vh 2vw;backdrop-filter:blur(2px)}" +
    "#csModal.on{display:flex}" +
    "#csBox{width:min(1380px,96vw);max-height:94vh;background:#FBF8F2;border-radius:16px;box-shadow:0 30px 80px rgba(10,23,48,.4);display:flex;flex-direction:column;overflow:hidden;font:13px Inter,sans-serif;color:" + NV + "}" +
    "#csBox .cs-h{background:linear-gradient(180deg,#0A1730,#112544);color:#fff;padding:18px 24px;display:flex;align-items:center;gap:16px}" +
    "#csBox .cs-h h3{margin:0;font:600 18px Lexend,Inter,sans-serif;letter-spacing:-.01em}" +
    "#csBox .cs-h .sub{font-size:12px;color:rgba(255,255,255,.62);margin-top:3px}" +
    "#csBox .cs-x{all:unset;cursor:pointer;margin-left:auto;width:34px;height:34px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.08);font-size:18px}" +
    "#csBox .cs-k{display:grid;grid-template-columns:repeat(4,1fr);gap:0;margin:16px 24px 0;background:#fff;border:1px solid #E7E1D3;border-radius:12px}" +
    "#csBox .cs-k div{padding:12px 16px;border-right:1px solid #EFE9DB}#csBox .cs-k div:last-child{border:0}" +
    "#csBox .cs-k b{display:block;font:700 22px Lexend,Inter,sans-serif}#csBox .cs-k span{font-size:11.5px;color:#6B7280}" +
    "#csBox .cs-t{display:flex;gap:8px;align-items:center;padding:14px 24px;flex-wrap:wrap}" +
    "#csBox .cs-t input{height:36px;border:1.33px solid #E7E1D3;border-radius:9px;padding:0 12px;width:280px;font:13px Inter,sans-serif;background:#fff}" +
    "#csBox .cs-c{all:unset;cursor:pointer;height:36px;padding:0 14px;border-radius:9px;border:1.33px solid #E7E1D3;background:#fff;font:600 12.5px Inter,sans-serif;display:inline-flex;align-items:center;gap:7px}" +
    "#csBox .cs-c.on{background:" + NV + ";border-color:" + NV + ";color:#fff}#csBox .cs-c i{font-style:normal;background:#F4EEDF;color:" + NV + ";border-radius:10px;padding:1px 7px;font-size:11px}" +
    "#csBox .cs-c.on i{background:" + GD + "}#csBox .cs-dl{margin-left:auto}" +
    "#csBox .cs-s{overflow:auto;padding:0 24px 22px}" +
    "#csBox table{width:100%;border-collapse:separate;border-spacing:0;background:#fff;border:1px solid #E7E1D3;border-radius:12px;overflow:hidden}" +
    "#csBox th{position:sticky;top:0;background:#F7F3EA;text-align:left;font:600 11px Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#6B7280;padding:10px 12px;border-bottom:1px solid #E7E1D3}" +
    "#csBox td{padding:11px 12px;border-bottom:1px solid #F1ECE0;vertical-align:top}" +
    "#csBox th.srt{cursor:pointer;user-select:none}#csBox th.srt:hover{color:" + NV + "}#csBox th.srt.on{color:" + NV + ";background:#F1E8D2}" +
    "#csBox tr.sr{cursor:pointer}#csBox tr.sr:hover td{background:#FFFCF5}" +
    "#csBox .nm{font-weight:600}#csBox .id{font:11.5px ui-monospace,monospace;color:#8B909B}" +
    "#csBox .lk{color:#1D4ED8;text-decoration:none;font-size:12px;margin-right:10px}#csBox .ed{all:unset;cursor:pointer;font-size:12px;color:#8B6B22}" +
    "#csBox .pl{display:inline-block;padding:2px 9px;border-radius:999px;font:600 11.5px Inter,sans-serif}" +
    "#csBox .red{background:#FEE4E2;color:#B42318}#csBox .grn{background:#DCFCE7;color:#166534}#csBox .gry{background:#F1F0EC;color:#6B7280}#csBox .gld{background:#F4EEDF;color:#7A5B17}" +
    "#csBox tr.sub td{background:#FCFAF5;padding:0}#csBox .il{width:100%;border:0;border-radius:0}#csBox .il td{padding:8px 12px 8px 36px;font-size:12.5px;border-bottom:1px solid #F1ECE0}" +
    "#csBox .num{text-align:right;white-space:nowrap}#csBox .empty{padding:40px;text-align:center;color:#8B909B}";

  function shell() {
    if ($("csModal")) return;
    document.head.appendChild(css);
    var m = document.createElement("div"); m.id = "csModal";
    m.innerHTML = '<div id="csBox"><div class="cs-h"><div><h3>Competitor sellers</h3><div class="sub" id="csSub"></div></div><button type="button" class="cs-x" id="csX">×</button></div>' +
      '<div class="cs-k" id="csK"></div><div class="cs-t" id="csT"></div><div class="cs-s" id="csS"></div></div>';
    document.body.appendChild(m);
    m.addEventListener("click", function (e) {
      if (e.target === m || e.target.closest("#csX")) { m.classList.remove("on"); return; }
      var c = e.target.closest("[data-f]"); if (c) { flt = c.dataset.f; draw(); return; }
      var hh = e.target.closest("th[data-sk]"); if (hh) { if (sk === hh.dataset.sk) sd = -sd; else { sk = hh.dataset.sk; sd = -1; } draw(); return; }
      if (e.target.closest("#csDl")) { dl(); return; }
      var ed = e.target.closest("[data-ed]"); if (ed) { e.stopPropagation(); if (typeof editSpapiSellerName === "function") Promise.resolve(editSpapiSellerName(ed.dataset.ed)).then(function () { setTimeout(draw, 300); }); return; }
      if (e.target.closest("a")) return;
      var r = e.target.closest("tr.sr"); if (r) { open[r.dataset.id] = !open[r.dataset.id]; draw(); }
    });
    m.addEventListener("input", function (e) { if (e.target.id === "csQ") { q = e.target.value.trim().toLowerCase(); var p = e.target.selectionStart; draw(); var n = $("csQ"); n.focus(); try { n.setSelectionRange(p, p); } catch (x) {} } });
  }
  function filtered(D) {
    var list = D.rows;
    if (flt === "bb") list = list.filter(function (s) { return s.bb > 0; });
    if (flt === "cheap") list = list.filter(function (s) { return s.cheaper > 0; });
    if (flt === "fast") list = list.filter(function (s) { return s.fast > 0; });
    if (q) list = list.filter(function (s) { return (s.id + " " + s.name + " " + s.list.map(function (x) { return x.asin + " " + x.name; }).join(" ")).toLowerCase().indexOf(q) >= 0; });
    var val = function (s) { return sk === "gap" ? (s.avg == null ? -1e9 : -s.avg) : sk === "fast" ? s.fastP : sk === "fb" ? (s.fb == null ? -1 : s.fb) : sk === "name" ? 0 : s[sk] || 0; };
    return list.slice().sort(function (a, b) {
      if (sk === "name") return sd * String(b.name || b.id).localeCompare(String(a.name || a.id));
      return sd * (val(a) - val(b)) || b.n - a.n || b.bb - a.bb; });
  }
  function draw() {
    var D = build(), list = filtered(D), R = D.rows;
    $("csSub").textContent = (acctName() ? acctName() + " · " : "") + R.length + " other sellers on " + D.nAsin + " of our " + D.nP + " products · from the last offers check (our own accounts left out)";
    var bbAll = R.reduce(function (a, s) { return a + s.bb; }, 0);
    $("csK").innerHTML = '<div><b>' + R.length + '</b><span>Competitor sellers</span></div><div><b>' + bbAll + '</b><span>Buy Boxes they hold on our products</span></div>' +
      '<div><b>' + R.filter(function (s) { return s.cheaper > 0; }).length + '</b><span>Sellers cheaper than us somewhere</span></div><div><b>' + R.filter(function (s) { return s.fast > 0; }).length + '</b><span>Sellers with FBA / Prime offers</span></div>';
    var ch = function (k, t, n) { return '<button type="button" class="cs-c' + (flt === k ? " on" : "") + '" data-f="' + k + '">' + t + " <i>" + n + "</i></button>"; };
    if (!$("csQ")) $("csT").innerHTML = '<input id="csQ" placeholder="Search seller name / ID, product or ASIN">' + '<span id="csCh"></span><button type="button" class="cs-c cs-dl" id="csDl">⬇ Excel (CSV)</button>';
    $("csCh").innerHTML = ch("all", "All", R.length) + ch("bb", "Hold Buy Box", R.filter(function (s) { return s.bb; }).length) +
      ch("cheap", "Cheaper than us", R.filter(function (s) { return s.cheaper; }).length) + ch("fast", "FBA / Prime", R.filter(function (s) { return s.fast; }).length);
    if (!D.nP) { $("csS").innerHTML = '<div class="empty">Competitor prices are still loading for this account — open this again in a few seconds.</div>'; return; }
    var body = list.slice(0, 300).map(function (s) {
      var gap = s.avg == null ? '<span class="pl gry">—</span>' : s.avg < -0.5 ? '<span class="pl red">₹' + Math.round(-s.avg) + " cheaper</span>" : s.avg > 0.5 ? '<span class="pl grn">₹' + Math.round(s.avg) + " costlier</span>" : '<span class="pl gry">same</span>';
      var h = '<tr class="sr" data-id="' + esc(s.id) + '"><td><div class="nm">' + (open[s.id] ? "▾ " : "▸ ") + esc(s.name || "Name not saved") + '</div><div class="id">' + esc(s.id) + "</div>" +
        '<a class="lk" target="_blank" rel="noopener" href="https://www.amazon.in/sp?seller=' + encodeURIComponent(s.id) + '">Open storefront ↗</a><button type="button" class="ed" data-ed="' + esc(s.id) + '">✎ ' + (s.name ? "Rename" : "Save name") + "</button></td>" +
        '<td class="num"><b>' + s.n + "</b></td>" +
        '<td class="num">' + (s.bb ? '<span class="pl red">' + s.bb + "</span>" : '<span class="pl gry">0</span>') + "</td>" +
        '<td class="num">' + (s.cheaper ? '<span class="pl red">' + s.cheaper + "</span>" : '<span class="pl gry">0</span>') + "</td>" +
        '<td class="num">' + gap + "</td>" +
        '<td class="num">' + (s.fast ? '<span class="pl gld">' + s.fastP + "%</span>" : '<span class="pl gry">0%</span>') + "</td>" +
        '<td class="num">' + (s.fb != null ? s.fb + "%" : "—") + "</td></tr>";
      if (open[s.id]) {
        h += '<tr class="sub"><td colspan="7"><table class="il">' + s.list.slice().sort(function (a, b) { var ga = a.ours == null ? -1e9 : a.ours - a.their, gb = b.ours == null ? -1e9 : b.ours - b.their; return (b.bb - a.bb) || (gb - ga); }).map(function (x) {
          var d = x.ours == null ? "" : x.their < x.ours - 0.5 ? '<span class="pl red">₹' + Math.round(x.ours - x.their) + " below us</span>" : x.their > x.ours + 0.5 ? '<span class="pl grn">₹' + Math.round(x.their - x.ours) + " above us</span>" : '<span class="pl gry">same price</span>';
          return "<tr><td>" + esc((x.name || "").slice(0, 80) || x.asin) + '<div class="id"><a class="lk" target="_blank" rel="noopener" href="https://www.amazon.in/dp/' + esc(x.asin) + '">' + esc(x.asin) + "</a></div></td>" +
            '<td class="num">Them ' + rs(x.their) + (x.fba ? ' <span class="pl gld">FBA</span>' : x.prime ? ' <span class="pl gld">Prime</span>' : "") + (x.h ? ' <span class="id">' + Math.round(x.h / 24) + "d</span>" : "") + "</td>" +
            '<td class="num">Us ' + (x.ours == null ? '<span class="pl gry">not selling</span>' : rs(x.ours)) + "</td><td class=\"num\">" + d + "</td>" +
            '<td class="num">' + (x.bb ? '<span class="pl red">Has Buy Box</span>' : x.ourBB ? '<span class="pl grn">We hold it</span>' : "") + "</td></tr>";
        }).join("") + "</table></td></tr>";
      }
      return h;
    }).join("");
    var th = function (k, t, cl) { return '<th class="' + (cl || "") + ' srt' + (sk === k ? " on" : "") + '" data-sk="' + k + '" title="Click to sort">' + t + (sk === k ? (sd < 0 ? " ▼" : " ▲") : "") + "</th>"; };
    $("csS").innerHTML = '<table><thead><tr>' + th("name", "Seller") + th("n", "Our products they sell", "num") + th("bb", "Buy Boxes they hold", "num") + th("cheaper", "Cheaper than us on", "num") +
      th("gap", "Avg price vs us (incl. ship)", "num") + th("fast", "FBA / Prime", "num") + th("fb", "Rating", "num") + '</tr></thead><tbody>' +
      (body || '<tr><td colspan="7" class="empty">No seller in this filter.</td></tr>') + "</tbody></table>" +
      (list.length > 300 ? '<div class="sub" style="padding:10px;color:#8B909B">Showing top 300 of ' + list.length + " — use search.</div>" : "");
  }
  function dl() {
    var D = build(), q2 = function (v) { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var out = [["Seller ID", "Seller name", "Storefront", "ASIN", "Product", "Their price incl. ship", "Our price incl. ship", "Difference (them - us)", "They hold Buy Box", "FBA", "Prime", "Rating %"]];
    filtered(D).forEach(function (s) { s.list.forEach(function (x) { out.push([s.id, s.name, "https://www.amazon.in/sp?seller=" + s.id, x.asin, x.name, Math.round(x.their), x.ours == null ? "" : Math.round(x.ours),
      x.ours == null ? "" : Math.round(x.their - x.ours), x.bb ? "Yes" : "", x.fba ? "Yes" : "", x.prime ? "Yes" : "", s.fb == null ? "" : s.fb]); }); });
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + out.map(function (r) { return r.map(q2).join(","); }).join("\n")], { type: "text/csv" }));
    a.download = "Competitor sellers " + (acctName() || "") + ".csv"; document.body.appendChild(a); a.click(); a.remove();
  }
  window.aikmCompSellers = function () { shell(); q = ""; var i = $("csQ"); if (i) i.value = ""; $("csModal").classList.add("on"); draw(); };
})();
