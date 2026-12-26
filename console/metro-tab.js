/* Metro Products tab (owner 23 Dec 2026): Metro Wholesale / JioMart B2B prices, slabs, stock of one store, same look as LOTS Products.
   Data = ONE zipped record aikm_admin/metroCatalog written by metro-sync.js. 1 Firebase read per tab open (kept 30 min). */
(function () {
  if (window.__aikmMetroTab) return; window.__aikmMetroTab = 1;
  var $ = function (i) { return document.getElementById(i); }, DAY = 864e5, PAGE = 60;
  var S = { rows: null, meta: null, q: "", brand: "", cat: "", f: "in", oth: false, sort: "", view: "cards", shown: PAGE, at: 0, busy: false };
  try { S.view = localStorage.getItem("aikm_metro_view") || "cards"; } catch (e) {}
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function inr(n) { return "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 }); }
  function num(n) { return Number(n || 0).toLocaleString("en-IN"); }
  function ago(t) { var m = Math.round((Date.now() - t) / 6e4); return m < 60 ? m + " min ago" : m < 2880 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " days ago"; }
  function mainDb() { try { return typeof fbDb !== "undefined" && fbDb ? fbDb : null; } catch (e) { return null; } }

  var CSS = "#tab-metro,#tab-metro *{font-family:'Lexend','Inter',system-ui,sans-serif;box-sizing:border-box}" +
    "#tab-metro .mt-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}" +
    "html#aikm body #tab-metro .mt-bar input[type=text]{flex:1 !important;min-width:220px !important;max-width:380px !important;min-height:36px !important;margin:0 !important}" +
    "html#aikm body #tab-metro .mt-bar select{width:auto !important;min-width:140px !important;max-width:210px !important;min-height:36px !important;margin:0 !important}" +
    "#tab-metro .mt-count{margin-left:auto;font-size:11.5px;color:var(--x-muted)}" +
    "html#aikm body #tab-metro .mt-b{display:inline-flex !important;align-items:center !important;gap:6px !important;min-height:36px !important;padding:6px 13px !important;border-radius:9px !important;border:1px solid var(--x-line) !important;background:var(--x-surface) !important;color:var(--x-text) !important;font-size:12px !important;font-weight:600 !important;cursor:pointer !important;box-shadow:none !important}" +
    "html#aikm body #tab-metro .mt-b.gold{background:#D4AF37 !important;border-color:#D4AF37 !important;color:#0F1E35 !important}" +
    "html#aikm body #tab-metro .mt-b.on{background:var(--x-gold-soft) !important;border-color:var(--x-gold-line) !important;color:var(--x-gold) !important}" +
    "#tab-metro .mt-k{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));border:1px solid var(--x-line);border-radius:12px;background:var(--x-surface);overflow:hidden;margin-bottom:14px}" +
    "html#aikm body #tab-metro .mt-k button{display:flex !important;flex-direction:column !important;align-items:flex-start !important;gap:3px !important;padding:11px 14px !important;margin:0 !important;border:0 !important;border-right:1px solid var(--x-line) !important;border-radius:0 !important;background:transparent !important;cursor:pointer !important;text-align:left !important;box-shadow:none !important;min-height:0 !important}" +
    "html#aikm body #tab-metro .mt-k button:last-child{border-right:0 !important}" +
    "html#aikm body #tab-metro .mt-k button.on{background:var(--x-gold-soft) !important;box-shadow:inset 0 -2px 0 var(--x-gold) !important}" +
    "#tab-metro .mt-k span{font-size:11.5px;font-weight:500;color:var(--x-text-2)}#tab-metro .mt-k b{font-size:20px;font-weight:600;color:var(--x-text);font-variant-numeric:tabular-nums;line-height:1.15}" +
    "#tab-metro .mt-k .g b{color:var(--x-green)}#tab-metro .mt-k .r b{color:var(--x-red)}#tab-metro .mt-k .a b{color:var(--x-amber)}#tab-metro .mt-k .o b{color:var(--x-gold)}" +
    "#tab-metro .mt-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}" +
    "#tab-metro .mt-c{display:flex;flex-direction:column;gap:9px;padding:13px;border:1px solid var(--x-line);border-radius:13px;background:var(--x-surface)}" +
    "#tab-metro .mt-i{height:112px;border-radius:9px;background:#fff;display:flex;align-items:center;justify-content:center;overflow:hidden;color:#8a93a3;font-size:11.5px}" +
    "#tab-metro .mt-i img{max-width:100%;max-height:108px;object-fit:contain}" +
    "#tab-metro .mt-n{font-size:13.5px;font-weight:500;line-height:1.35;color:var(--x-text);min-height:36px}#tab-metro .mt-n a{color:inherit;text-decoration:none}#tab-metro .mt-n a:hover{text-decoration:underline}" +
    "#tab-metro .mt-ch{display:flex;gap:4px;flex-wrap:wrap;font-style:normal}#tab-metro .mt-ch u{text-decoration:none;font-size:11px;font-weight:600;padding:1px 6px;border-radius:6px;background:var(--x-surface-2);color:var(--x-text-2);white-space:nowrap}#tab-metro .mt-ch u.r{color:var(--x-red)}#tab-metro .mt-ch u.g{color:var(--x-green)}#tab-metro .mt-ch u.on{box-shadow:inset 0 0 0 1px var(--x-gold)}" +
    "#tab-metro .mt-sa{font-size:11.5px;font-weight:600;color:var(--x-text-2)}#tab-metro .mt-sa.o{color:var(--x-red)}#tab-metro .mt-sa.b{color:var(--x-green)}" +
    "#tab-metro .mt-d{display:grid;grid-template-columns:1fr 1.25fr;gap:7px 10px;padding-top:9px;border-top:1px solid var(--x-line)}#tab-metro .mt-d span{display:block;font-size:10.5px;color:var(--x-muted);margin-bottom:1px}#tab-metro .mt-d b{display:block;font-size:12px;font-weight:500;color:var(--x-text);font-variant-numeric:tabular-nums}#tab-metro .mt-d .w{grid-column:1/-1}#tab-metro .mt-d .x{font-size:11.5px;color:var(--x-text-2)}" +
    "#tab-metro .mt-v{display:inline-block;width:9px;height:9px;margin-right:6px;border:1.5px solid #1E7B4F;border-radius:2px;background:radial-gradient(#1E7B4F 45%,transparent 50%);vertical-align:-1px}#tab-metro .mt-v.n{border-color:#B3261E;background:radial-gradient(#B3261E 45%,transparent 50%)}" +
    "#tab-metro .mt-m{font-size:11.5px;color:var(--x-muted)}" +
    "#tab-metro .mt-p{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}#tab-metro .mt-p b{font-size:19px;font-weight:600;color:var(--x-text);font-variant-numeric:tabular-nums}#tab-metro .mt-p s{font-size:12px;color:var(--x-muted)}#tab-metro .mt-p em{font-style:normal;font-size:12px;font-weight:600;color:var(--x-green)}" +
    "#tab-metro .mt-s{display:flex;gap:6px;flex-wrap:wrap}#tab-metro .mt-s span{flex:1;min-width:60px;display:flex;flex-direction:column;align-items:center;padding:5px 4px;border:1px solid var(--x-line);border-radius:8px;white-space:nowrap}" +
    "#tab-metro .mt-s b{font-size:12.5px;font-weight:600;color:var(--x-text)}#tab-metro .mt-s i{font-style:normal;font-size:10.5px;color:var(--x-muted)}#tab-metro .mt-s .best{background:var(--x-gold-soft);border-color:var(--x-gold-line)}#tab-metro .mt-s .best b{color:var(--x-gold)}" +
    "#tab-metro .mt-f{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:auto;padding-top:9px;border-top:1px solid var(--x-line);font-size:11.5px;color:var(--x-muted)}" +
    "#tab-metro .mt-st{font-weight:600;white-space:nowrap}#tab-metro .mt-st.ok{color:var(--x-green)}#tab-metro .mt-st.low{color:var(--x-amber)}#tab-metro .mt-st.out{color:var(--x-red)}" +
    "#tab-metro .mt-mv{font-size:11.5px;font-weight:600}#tab-metro .mt-mv.up{color:var(--x-red)}#tab-metro .mt-mv.dn{color:var(--x-green)}" +
    "#tab-metro .mt-w{overflow-x:auto}html#aikm body #tab-metro table{width:100%;border-collapse:collapse;font-size:12.5px}html#aikm body #tab-metro th{text-align:left;padding:9px 10px;font-size:11.5px;font-weight:600;white-space:nowrap}html#aikm body #tab-metro td{padding:8px 10px;border-top:1px solid var(--x-line);vertical-align:middle;color:var(--x-text)}#tab-metro td.n,#tab-metro th.n{text-align:right !important;font-variant-numeric:tabular-nums;white-space:nowrap}" +
    "#tab-metro .mt-e{padding:44px 16px;text-align:center;color:var(--x-text-2);font-size:13.5px;line-height:1.6}" +
    "@media(max-width:900px){#tab-metro .mt-k{grid-template-columns:repeat(3,1fr)}#tab-metro .mt-count{margin-left:0;width:100%}}@media(max-width:560px){#tab-metro .mt-k{grid-template-columns:repeat(2,1fr)}#tab-metro .mt-g{grid-template-columns:1fr 1fr;gap:8px}#tab-metro .mt-c{padding:9px}}";

  var A = window.aikmMetro = { S: S, X: null, render: function () { render(); }, load: load }; // console/metro-compare.js plugs in here (A.X)
  function row(a) {
    var l = a[7] || [], best = a[5], low = a[5], at = 1; // best = cheapest slab you can really buy (slab qty not above the stock); low = cheapest slab of all (price moves)
    l.forEach(function (x) { if (x[2] < low) low = x[2]; if (x[2] < best && (x[0] === l[0][0] || x[0] <= a[6])) { best = x[2]; at = x[0]; } });
    return { c: String(a[0]), n: a[1], b: a[2], k: a[3], m: a[4], p: a[5], q: a[6], l: l, best: best, low: low, at: at, g: a[8], s: a[9], w: a[10], t: a[11], f: a[12], gt: a[14] == null ? null : a[14], cs: a[15] || 0, hs: a[16] || "", ea: a[17] ? String(a[17]).split(",") : [], pk: a[18] || "", sh: a[19] || 0, fd: a[20] || "", co: a[21] || "", v: a[22] || null, no: a[23] === 0, // no = only in Metro's store feed, the website does not sell it at our PIN
     
      off: a[4] > 0 ? Math.round((1 - best / a[4]) * 1000) / 10 : 0, oth: /^others?$/i.test(a[3] || ""), h: (a[1] + " " + a[2] + " " + a[0] + " " + a[3] + " " + (a[16] || "") + " " + (a[17] || "")).toLowerCase() };
  }
  function day(t) { return ((S.meta && S.meta.at) || Date.now()) - t < 23 * 36e5; } // changes of the latest daily update (runs once a day at 11 AM), so the boxes never go empty while the next one runs
  function mv(r) { return r.w && r.t && day(r.t) ? (r.low > r.w ? 1 : r.low < r.w ? -1 : 0) : 0; }
  // daily changes like LOTS Products (owner 24 Dec 2026): v = [o out | b back | u up | d down, from, to, when]
  function sa(r) { return r.v && day(r.v[3]) ? r.v[0] : ""; }
  function isNew(r) { return r.f > 1798027200000 && Date.now() - r.f < 7 * DAY; } // first seen on the set-up day (23 Dec 2026, before 12:00 UTC) = not new
  function pct(r) { return mv(r) ? Math.round((r.low / r.w - 1) * 1000) / 10 : 0; }
  function saTxt(r) { var t = sa(r), f = r.v && num(r.v[1]), n = r.v && num(r.v[2]); return !t ? "" : t === "o" ? "Went out of stock (was " + f + ")" : t === "b" ? "Back in stock (" + n + " units)" : "Stock " + (t === "u" ? "+" : "−") + num(Math.abs(r.v[2] - r.v[1])) + " (" + f + " → " + n + ")"; }
  function saH(r) { var t = sa(r); return t ? '<span class="mt-sa ' + t + '" title="' + ago(r.v[3]) + '">' + saTxt(r) + "</span>" : ""; }
  var F = {
    in: ["In stock", "g", function (r) { return r.q > 0; }], out: ["Out of stock", "r", function (r) { return !(r.q > 0); }],
    up: ["Price up · 24h", "r", function (r) { return mv(r) > 0; }], down: ["Price down · 24h", "g", function (r) { return mv(r) < 0; }],
    al: ["Stock alerts · 24h", "a", function (r) { return !!sa(r); }], nw: ["New · 7 days", "o", function (r) { return isNew(r); }],
    lw: ["Lowest on Metro", "g", function (r) { return !!A.X && A.X.low(r) > 0; }], // Metro cheaper than both LOTS stores (owner 24 Dec 2026)
    slab: ["With slab price", "o", function (r) { return r.q > 0 && r.l.length > 0; }], off: ["20%+ off MRP", "o", function (r) { return r.q > 0 && r.off >= 20; }],
    aO: ["out", "r", function (r) { return sa(r) === "o"; }, 1], aB: ["back", "g", function (r) { return sa(r) === "b"; }, 1], aC: ["±50", "", function (r) { return sa(r) === "u" || sa(r) === "d"; }, 1]
  };
  function pool() { return (S.rows || []).filter(function (r) { return S.oth || !r.oth; }); }
  function list() {
    var w = S.q.toLowerCase().split(/\s+/).filter(Boolean);
    var a = pool().filter(function (r) { return (!S.brand || r.b === S.brand) && (!S.cat || r.k === S.cat) && (!S.gst || gTxt(r) === S.gst) && (!S.f || F[S.f][2](r)) && (!A.X || A.X.pass(r)) && w.every(function (x) { return r.h.indexOf(x) >= 0; }); });
    var c = { lw: function (x, y) { return A.X.low(y) - A.X.low(x); }, chg: function (x, y) { return Math.abs(pct(y)) - Math.abs(pct(x)); }, off: function (x, y) { return y.off - x.off; }, lo: function (x, y) { return x.best - y.best; }, hi: function (x, y) { return y.best - x.best; }, q: function (x, y) { return y.q - x.q; } }[S.sort || (S.f === "lw" ? "lw" : S.f === "up" || S.f === "down" ? "chg" : "")] || function (x, y) { return x.n.localeCompare(y.n); };
    return a.sort(c);
  }
  function img(r) { var u = r.g ? (/^https?:/.test(r.g) ? r.g : S.meta.img + r.g) : ""; return u && !/comingsoon/i.test(u) ? '<img loading="lazy" src="' + esc(u) + '" alt="" onerror="this.replaceWith(\'No photo\')">' : "No photo"; }
  function rng(x) { return x[1] == null || x[1] >= 900 ? x[0] + "+ pcs" : x[0] === x[1] ? x[0] + " pc" : x[0] + "–" + x[1] + " pcs"; }
  function stk(r) { return r.no ? '<span class="mt-st out">Not sold online</span>' : r.q > 0 ? '<span class="mt-st ' + (r.q < 10 ? "low" : "ok") + '">' + num(r.q) + " in stock</span>" : '<span class="mt-st out">Out of stock</span>'; }
  function move(r) { var m = mv(r); return m ? '<span class="mt-mv ' + (m > 0 ? "up" : "dn") + '">' + (m > 0 ? "▲ " : "▼ ") + inr(r.w) + " → " + inr(r.low) + " (" + (m > 0 ? "+" : "−") + Math.abs(pct(r)) + "%) · " + ago(r.t) + "</span>" : ""; }
  function slabH(r) { return r.l.length ? '<div class="mt-s">' + r.l.map(function (x) { return '<span class="' + (x[2] === r.best && r.l.length > 1 ? "best" : "") + '"><b>' + inr(x[2]) + "</b><i>" + rng(x) + "</i></span>"; }).join("") + "</div>" : ""; }
  function link(r) { return '<a href="https://www.metrorrl.com/product/' + encodeURIComponent(r.s) + '" target="_blank" rel="noopener" title="Open on Metro">' + esc(r.n) + "</a>"; }
  function gTxt(r) { return r.gt == null ? "" : r.gt + "%" + (r.cs ? " + " + r.cs + "% cess" : ""); }
  function veg(r) { return r.fd ? '<i class="mt-v ' + r.fd + '" title="' + (r.fd === "v" ? "Veg" : "Non-veg") + '"></i>' : ""; }
  function extra(r) { return [r.pk && "Pack " + r.pk, r.sh && "Shelf life " + r.sh + (r.sh === 1 ? " month" : " months"), r.co && !/^india$/i.test(r.co) && "Made in " + r.co].filter(Boolean).join(" · "); }
  function det(r) {
    if (r.gt == null && !r.hs && !r.ea.length) return "";
    var x = extra(r), more = r.ea.length > 1 ? ' title="All barcodes: ' + esc(r.ea.join(", ")) + '"' : "";
    return '<div class="mt-d"><div><span>GST</span><b>' + (gTxt(r) || "—") + "</b></div><div><span>HSN</span><b>" + esc(r.hs || "—") + '</b></div><div class="w"' + more + "><span>Barcode</span><b>" + esc(r.ea[0] || "—") + (r.ea.length > 1 ? " +" + (r.ea.length - 1) : "") + "</b></div>" + (x ? '<div class="w x">' + esc(x) + "</div>" : "") + "</div>";
  }
  function card(r) {
    return '<div class="mt-c"><div class="mt-i">' + img(r) + '</div><div class="mt-n">' + link(r) + '</div><div class="mt-m">' + veg(r) + esc(r.b) + " · " + esc(r.k) + "</div>" +
      '<div class="mt-p"><b>' + inr(r.best) + "</b><s>" + (r.m ? inr(r.m) : "") + "</s>" + (r.off > 0 ? "<em>" + r.off + "% off</em>" : "") + (r.at > 1 ? '<span class="mt-m">at ' + num(r.at) + "+ pcs</span>" : "") + "</div>" + move(r) + saH(r) + slabH(r) + (A.X ? A.X.card(r) : "") + det(r) +
      '<div class="mt-f"><span>Code ' + esc(r.c) + "</span>" + stk(r) + "</div></div>";
  }
  function tr(r) {
    return "<tr><td>" + link(r) + '<div class="mt-m">' + veg(r) + esc(r.b) + " · " + esc(r.k) + (extra(r) ? " · " + esc(extra(r)) : "") + "</div></td><td>" + esc(r.c) + '<div class="mt-m">' + esc(r.ea[0] || "") + '</div></td><td class="n">' + (gTxt(r) || "—") + "</td><td>" + esc(r.hs || "—") + '</td><td class="n">' + (r.m ? inr(r.m) : "—") + '</td><td class="n"><b>' + inr(r.best) + "</b>" + (move(r) ? "<div>" + move(r) + "</div>" : "") + "</td>" + (A.X ? '<td class="n">' + A.X.cell(r) + "</td>" : "") + "<td>" + (r.l.length ? r.l.map(function (x) { return inr(x[2]) + " (" + rng(x) + ")"; }).join(" · ") : "—") + '</td><td class="n">' + (r.off > 0 ? r.off + "%" : "—") + '</td><td class="n">' + stk(r) + (saH(r) ? "<div>" + saH(r) + "</div>" : "") + "</td></tr>";
  }
  function opts(sel, first, key, cur) {
    var c = {}; pool().forEach(function (r) { if (r[key]) c[r[key]] = (c[r[key]] || 0) + 1; });
    sel.innerHTML = '<option value="">' + first + " (" + num(Object.keys(c).length) + ")</option>" + Object.keys(c).sort(function (a, b) { return a.localeCompare(b); }).map(function (k) { return '<option value="' + esc(k) + '">' + esc(k) + " (" + c[k] + ")</option>"; }).join("");
    sel.value = cur; if (sel.value !== cur) { sel.value = ""; S[key === "b" ? "brand" : "cat"] = ""; }
  }
  function gsts() {
    var c = {}; pool().forEach(function (r) { var g = gTxt(r); if (g) c[g] = (c[g] || 0) + 1; }); var k = Object.keys(c).sort(function (a, b) { return parseFloat(a) - parseFloat(b) || a.localeCompare(b); });
    var el = $("mtGst"); el.style.display = k.length ? "" : "none";
    el.innerHTML = '<option value="">All GST rates</option>' + k.map(function (g) { return '<option value="' + g + '">GST ' + g + " (" + num(c[g]) + ")</option>"; }).join(""); el.value = S.gst || ""; if (el.value !== (S.gst || "")) { el.value = ""; S.gst = ""; }
  }
  function render(keep) {
    var box = $("mtList"); if (!box) return;
    if (!S.rows) { box.innerHTML = '<div class="mt-e">' + (S.msg || "Loading Metro prices…") + "</div>"; return; }
    if (!keep) {
      S.shown = PAGE; var p = pool();
      var nOf = function (k) { return num(p.filter(F[k][2]).length); };
      $("mtK").innerHTML = Object.keys(F).filter(function (k) { return !F[k][3]; }).map(function (k) {
        var sub = k === "al" ? '<i class="mt-ch">' + ["aO", "aB", "aC"].map(function (x) { return '<u data-f="' + x + '" class="' + F[x][1] + (S.f === x ? " on" : "") + '">' + nOf(x) + " " + F[x][0] + "</u>"; }).join("") + "</i>" : k === "lw" && A.X ? '<i class="mt-ch"><u title="Metro products matched with LOTS">of ' + num(p.filter(A.X.linked).length) + " matched</u></i>" : "";
        return '<button type="button" data-f="' + k + '" class="' + F[k][1] + (S.f === k || (k === "al" && /^a[OBC]$/.test(S.f)) ? " on" : "") + '"><span>' + F[k][0] + "</span><b>" + nOf(k) + "</b>" + sub + "</button>"; }).join("");
      var hid = S.rows.length - S.rows.filter(function (r) { return !r.oth; }).length;
      $("mtOth").textContent = (S.oth ? "Hide" : "Show") + " uncategorised (" + num(hid) + ")"; $("mtOth").classList.toggle("on", S.oth);
      var nOff = (S.all || []).filter(function (r) { return r.no; }).length; $("mtOff").style.display = nOff ? "" : "none"; $("mtOff").textContent = (S.off ? "Hide" : "Show") + " not sold online (" + num(nOff) + ")"; $("mtOff").classList.toggle("on", !!S.off);
      document.querySelectorAll("#tab-metro [data-v]").forEach(function (b) { b.classList.toggle("on", b.dataset.v === S.view); });
    }
    var a = list(), v = a.slice(0, S.shown), more = a.length - v.length;
    $("mtCount").textContent = num(a.length) + " products";
    box.innerHTML = !a.length ? '<div class="mt-e">Nothing matches. Clear the search or pick another box above.</div>' :
      (S.view === "cards" ? '<div class="mt-g">' + v.map(card).join("") + "</div>" : '<div class="mt-w"><table class="data"><thead><tr><th>Product</th><th>Code · Barcode</th><th class="n">GST</th><th>HSN</th><th class="n">MRP</th><th class="n">Best price</th>' + (A.X ? '<th class="n">LOTS best</th>' : "") + '<th>Slab prices</th><th class="n">Off MRP</th><th class="n">Stock</th></tr></thead><tbody>' + v.map(tr).join("") + "</tbody></table></div>") +
      (more > 0 ? '<div style="text-align:center;padding:14px"><button type="button" class="mt-b" data-more>Show ' + Math.min(PAGE, more) + " more</button></div>" : "");
  }
  function info() { var m = S.meta; $("mtInfo").textContent = m ? "Metro " + m.storeName + " · reference prices, buy from LOTS first · updated " + ago(m.at) : ""; }
  function unzip(bytes) { return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).json(); }
  function online() { S.rows = S.all.filter(function (r) { return S.off || !r.no; }); } // owner 24 Dec 2026: show only what metrorrl.com really sells at our PIN
  function use(meta, arr) { S.meta = meta; S.all = arr.map(row); S.at = Date.now(); online(); opts($("mtBrand"), "All brands", "b", S.brand); opts($("mtCat"), "All categories", "k", S.cat); gsts(); info(); render(); if (A.X) A.X.ready(); }
  function load(force) {
    if (S.busy || (!force && S.rows && Date.now() - S.at < 30 * 6e4)) return Promise.resolve();
    var d = mainDb(); if (!d) { setTimeout(function () { load(force); }, 800); return Promise.resolve(); }
    S.busy = true;
    return d.collection("aikm_admin").doc("metroCatalog").get().then(function (s) {
      if (!s.exists) { S.msg = "No Metro prices yet. The first sync takes about 15–20 minutes."; render(); return; }
      var m = s.data(); return unzip(m.gz.toUint8Array()).then(function (a) { use(m, a); });
    }).catch(function (e) { S.msg = "Could not load Metro prices: " + esc(e.message || e) + ". Press Reload prices to try again."; if (!S.rows) render(); })
      .then(function () { S.busy = false; });
  }
  function bcTxt(v) { return v ? { t: v } : ""; } // barcodes: Excel must keep every digit
  function csv() {
    if (!S.rows) return;
    var q = function (v) { if (v && v.t) return '"=""' + v.t + '"""'; v = String(v == null ? "" : v); if (/^[=+\-@]/.test(v) && isNaN(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    var t = [["Code", "Product", "Brand", "Category", "MRP", "Single price", "Best price", "Off MRP %", "Slab prices", "Stock", "GST %", "Cess %", "HSN", "Barcode", "Other barcodes", "Pack size", "Shelf life (months)", "Food type", "Country", "Old price (24h)", "Price change %", "Stock alert (24h)"].concat(A.X ? A.X.head : [])].concat(list().map(function (r) { return [r.c, r.n, r.b, r.k, r.m, r.p, r.best, r.off, r.l.map(function (x) { return x[2] + " (" + rng(x) + ")"; }).join(" | "), r.q, r.gt, r.cs || "", r.hs, bcTxt(r.ea[0]), bcTxt(r.ea.slice(1).join(" ")), r.pk, r.sh || "", r.fd === "v" ? "Veg" : r.fd === "n" ? "Non-veg" : "", r.co, mv(r) ? r.w : "", mv(r) ? pct(r) : "", saTxt(r)].concat(A.X ? A.X.csv(r) : []); }));
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + t.map(function (r) { return r.map(q).join(","); }).join("\r\n")], { type: "text/csv" }));
    a.download = "Metro products " + new Date(Date.now() + 198e5).toISOString().slice(0, 10) + ".csv"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function syncNow() {
    if (typeof window.aikmGhDispatch !== "function") return void alert("Please reload the console (Ctrl + Shift + R) and try again.");
    var b = $("mtSync"), old = b.textContent; b.disabled = true; b.textContent = "Starting…";
    Promise.resolve(window.aikmGhDispatch("metro-sync.yml", {})).then(function () { b.textContent = "Started · press Reload prices in 5 min"; setTimeout(function () { b.disabled = false; b.textContent = old; }, 3e5); })
      .catch(function (e) { b.disabled = false; b.textContent = old; alert("Could not start the Metro sync: " + (e.message || e)); });
  }
  function mount() {
    var bar = $("mainTabbar"), content = document.querySelector(".app-content"); if (!bar || !content || $("tab-metro")) return;
    var st = document.createElement("style"); st.id = "aikmMetroCss"; st.textContent = CSS; document.head.appendChild(st);
    var b = document.createElement("button"); b.className = "tabbtn"; b.dataset.tab = "metro"; b.innerHTML = '<i class="ti ti-building-store tab-ic"></i>Metro Products';
    var after = bar.querySelector('[data-tab="lotsproducts"]'); after ? after.insertAdjacentElement("afterend", b) : bar.appendChild(b);
    var sub = document.createElement("div"); sub.className = "subtabbar no-print"; sub.id = "subtab-metro"; sub.style.display = "none"; sub.innerHTML = '<span class="subtab-label">Metro Products</span>'; content.insertBefore(sub, content.firstChild);
    var p = document.createElement("div"); p.id = "tab-metro"; p.className = "tabpanel";
    p.innerHTML = '<div class="panel"><div class="mt-bar"><input type="text" id="mtQ" autocomplete="off" placeholder="Search name, brand, item code, barcode or HSN"><select id="mtBrand" aria-label="Brand"></select><select id="mtCat" aria-label="Category"></select><select id="mtGst" aria-label="GST rate"></select>' +
      '<select id="mtSort" aria-label="Sort"><option value="">Sort: A to Z</option><option value="off">Highest % off MRP</option><option value="lo">Lowest price</option><option value="hi">Highest price</option><option value="q">Most stock</option><option value="chg">Biggest price change</option></select>' +
      '<button type="button" class="mt-b" id="mtOth"></button><button type="button" class="mt-b" id="mtOff" title="In the Metro stock feed, but metrorrl.com does not sell them at your PIN"></button><button type="button" class="mt-b" data-v="cards">Cards</button><button type="button" class="mt-b" data-v="table">Table</button><span class="mt-count" id="mtCount"></span></div>' +
      '<div class="mt-bar"><span id="mtX"></span><span class="mt-m" id="mtInfo"></span><span style="flex:1"></span><button type="button" class="mt-b" id="mtReload">Reload prices</button><button type="button" class="mt-b" id="mtSync">Sync Metro now</button><button type="button" class="mt-b gold" id="mtCsv">Export Excel (CSV)</button></div>' +
      '<div class="mt-k" id="mtK"></div><div id="mtList"></div></div>';
    content.appendChild(p);
    b.addEventListener("click", function () {
      document.querySelectorAll(".tabbtn").forEach(function (x) { x.classList.remove("active"); }); document.querySelectorAll(".tabpanel").forEach(function (x) { x.classList.remove("active"); });
      document.querySelectorAll(".subtabbar").forEach(function (x) { x.style.display = "none"; });
      b.classList.add("active"); p.classList.add("active"); sub.style.display = "flex";
      try { document.body.classList.remove("sidebar-open"); $("appSidebarBackdrop").classList.remove("show"); } catch (e) {}
      render(); load(false);
    });
    var d; $("mtQ").addEventListener("input", function () { clearTimeout(d); d = setTimeout(function () { S.q = $("mtQ").value; render(); }, 180); });
    [["mtBrand", "brand"], ["mtCat", "cat"], ["mtSort", "sort"], ["mtGst", "gst"]].forEach(function (x) { $(x[0]).addEventListener("change", function () { S[x[1]] = this.value; render(); }); });
    $("mtOth").addEventListener("click", function () { S.oth = !S.oth; opts($("mtBrand"), "All brands", "b", S.brand); opts($("mtCat"), "All categories", "k", S.cat); gsts(); render(); });
    $("mtOff").addEventListener("click", function () { if (!S.all) return; S.off = !S.off; online(); S.at++; opts($("mtBrand"), "All brands", "b", S.brand); opts($("mtCat"), "All categories", "k", S.cat); gsts(); render(); if (A.X) A.X.ready(); });
    $("mtReload").addEventListener("click", function () { load(true); }); $("mtSync").addEventListener("click", syncNow); $("mtCsv").addEventListener("click", csv);
    p.addEventListener("click", function (e) {
      var t = e.target.closest("[data-f],[data-v],[data-more]"); if (!t) return;
      if (t.dataset.f) { S.f = S.f === t.dataset.f ? "" : t.dataset.f; render(); }
      else if (t.dataset.v) { S.view = t.dataset.v; try { localStorage.setItem("aikm_metro_view", S.view); } catch (x) {} render(); }
      else { S.shown += PAGE; render(true); }
    });
    if (/[?&]tab=metro\b/.test(location.search) && !window.__aikmMetroPreview) setTimeout(function () { b.click(); }, 300);
  }
  window.__aikmMetroUse = function (meta, arr) { use(meta, arr); S.at = Date.now() + 9e8; }; // preview / test only
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();

/* ===== Loader: Metro vs LOTS price compare (console/metro-compare.js) - keep this block when replacing this file ===== */
(function () {
  if (window.__aikmMetroCmpLoader || window.__aikmMetroPreview) return; window.__aikmMetroCmpLoader = true;
  var f = "console/metro-compare.js", R = "pransu49/oms-sync", v = Math.floor(Date.now() / 6e5);
  function js(u) { var s = document.createElement("script"); s.src = u; document.body.appendChild(s); }
  fetch("https://raw.githubusercontent.com/" + R + "/main/" + f + "?t=" + Math.floor(Date.now() / 6e4), { cache: "no-store" }).then(function (r) { if (!r.ok) throw 0; return r.text(); })
    .then(function (t) { js(URL.createObjectURL(new Blob([t], { type: "text/javascript" }))); })
    .catch(function () { js("https://cdn.jsdelivr.net/gh/" + R + "@main/" + f + "?v=" + v); });
})();

/* ===== Loader: LOTS product titles open the LOTS page (console/lots-links.js) - keep this block when replacing this file ===== */
(function () {
  if (window.__aikmLotsLinksLoader) return; window.__aikmLotsLinksLoader = true;
  var f = "console/lots-links.js", R = "pransu49/oms-sync", v = Math.floor(Date.now() / 6e5);
  function js(u) { var s = document.createElement("script"); s.src = u; document.body.appendChild(s); }
  fetch("https://raw.githubusercontent.com/" + R + "/main/" + f + "?t=" + Math.floor(Date.now() / 6e4), { cache: "no-store" }).then(function (r) { if (!r.ok) throw 0; return r.text(); })
    .then(function (t) { js(URL.createObjectURL(new Blob([t], { type: "text/javascript" }))); })
    .catch(function () { js("https://cdn.jsdelivr.net/gh/" + R + "@main/" + f + "?v=" + v); });
})();
