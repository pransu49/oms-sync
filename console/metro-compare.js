/* Metro vs LOTS-GN vs LOTS-62 price compare (owner 23 Dec 2026). Works on the Metro Products tab (console/metro-tab.js) and adds a Metro line on LOTS Products.
   SAME BARCODE = linked by itself (owner 24 Dec 2026), worked out live by autoMap(), never saved. Everything else is linked only after a person approves it.
   Links: main aikm_admin/metroLotsMap {m:{<Metro code>:"<LOTS code>"}, no:{"<Metro code>_<LOTS code>":1}}. 1 read per console visit, 1 write per approval batch. */
(function () {
  if (window.__aikmMetroCmp) return; window.__aikmMetroCmp = 1;
  var $ = function (i) { return document.getElementById(i); };
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function inr(n) { return n == null ? "—" : "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 }); }
  function num(n) { return Number(n || 0).toLocaleString("en-IN"); }
  function key(c) { return String(c == null ? "" : c).trim().replace(/^0+(?=\d)/, ""); }

  /* ---------- 1) name -> size, pack, words ---------- */
  var U = { kg: ["g", 1000], kgs: ["g", 1000], g: ["g", 1], gm: ["g", 1], gms: ["g", 1], gram: ["g", 1], grams: ["g", 1], l: ["ml", 1000], lt: ["ml", 1000], ltr: ["ml", 1000], ltrs: ["ml", 1000], litre: ["ml", 1000], liter: ["ml", 1000], ml: ["ml", 1] };
  var UR = "(kgs?|gms?|grams?|g|ml|ltrs?|litre|liter|lt|l)";
  function size(name) {
    var s = " " + String(name || "").toLowerCase().replace(/,/g, " ") + " ", q = null, u = null, n = 1, m;
    if ((m = s.match(new RegExp("(\\d+)\\s*[x*]\\s*(\\d+(?:\\.\\d+)?)\\s*" + UR + "\\b")))) { n = +m[1]; q = +m[2]; u = m[3]; }
    else if ((m = s.match(new RegExp("(\\d+(?:\\.\\d+)?)\\s*" + UR + "\\s*[x*]\\s*(\\d+)")))) { q = +m[1]; u = m[2]; n = +m[3]; }
    else if ((m = s.match(new RegExp("(\\d+(?:\\.\\d+)?)\\s*" + UR + "\\b")))) { q = +m[1]; u = m[2]; }
    if (n === 1) {
      if ((m = s.match(/\b(?:pk|pack|po|set)\s*(?:of\s*)?(\d+)\s*(?:\+\s*(\d+))?/))) n = +m[1] + (+m[2] || 0);
      else if ((m = s.match(/buy\s*(\d+)\s*get\s*(\d+)/))) n = +m[1] + +m[2];
      else if (!q && (m = s.match(/\b(\d+)\s*(?:n|u|pcs?|pieces?|pads?|tablets?|bags?|sheets?|pgs|pages)\b/))) return { u: "n", t: +m[1], n: 1 };
    }
    if (!q) return { u: "", t: n > 1 ? n : 0, n: n };
    return { u: U[u][0], t: Math.round(q * U[u][1] * n * 10) / 10, n: n };
  }
  var STOP = {}; "the of and with for in by a an pack pk po buy get free pet pouch bottle box jar tin wrp cbd sp promo new combo set each gm g kg ml l ltr n u pcs pc x mrp rs offer extra".split(" ").forEach(function (w) { STOP[w] = 1; });
  var SAME = { bar: "soap", bathing: "", bath: "", beauty: "", flavour: "", flavor: "", flvr: "", disinfectant: "", tc: "toilet", masala: "masala", noodle: "noodles", cleanser: "cleaner", pwr: "power", pls: "plus" };
  // words that make it a DIFFERENT product when only one side has them
  var VAR = {}; ("lemon lime floral marine jasmine rose rosa orange pine lavender sandal sandalwood neem aloe vera mint pudina garlic onion cheese cheesy chilli chili tomato spicy original cool icy menthol pink blue red green black white gold silver " +
    "herbal charcoal kids baby men women dark milk coconut almond honey turmeric saffron kesar elaichi strawberry chocolate choco vanilla mango apple guava litchi pineapple mixed fruit classic salted sweet sour cream butter daily shine hairfall dandruff " +
    "intense repair smooth strong refill liquid powder paste gel spray oil conditioner shampoo lotion ketchup sauce atta maida besan sooji salt sugar unscented sensitive whitening fresh light diet zero ultra xl xxl large medium small tadka teekha aloo bikaneri fiesta chana moong toor urad masoor besan khatta meetha nimbu punjabi hing ajwain jeera methi pudding wafer cookie cream").split(" ").forEach(function (w) { VAR[w] = 1; });
  function words(name) {
    var o = [], seen = {};
    String(name || "").toLowerCase().replace(/&/g, " and ").replace(/\bno\.?\s*1\b/g, " no1 ").replace(new RegExp("\\d+(?:\\.\\d+)?\\s*" + UR + "\\b", "g"), " ").replace(/[^a-z0-9]+/g, " ").split(" ").forEach(function (w) {
      if (SAME[w] !== undefined) w = SAME[w]; if (w.length < 2 || STOP[w] || (/\d/.test(w) && w !== "no1")) return;
      if (w.length > 4 && /[^s]s$/.test(w)) w = w.slice(0, -1); if (!seen[w]) { seen[w] = 1; o.push(w); }
    }); return o;
  }
  function bones(w) { return w[0] + w.slice(1).replace(/[aeiouy]/g, "").replace(/(.)\1+/g, "$1"); }
  function like(a, b) { if (a === b) return 1; var s = a.length < b.length ? a : b, l = s === a ? b : a; if (s.length >= 4 && l.indexOf(s) === 0) return .9; var x = bones(a), y = bones(b); return x.length >= 3 && x === y ? .85 : 0; }

  /* ---------- 2) suggestions ---------- */
  function prep(name, brand, code, mrp) { return { c: code, w: words(name), z: size(name), b: words(brand)[0] || "", m: Number(mrp) || 0 }; }
  function buildMatcher(lots) {
    var P = lots.map(function (p) { return prep(p.name, p.brand, key(p.code), p.mrp); }), by = {}, df = {};
    P.forEach(function (p, i) { var k = p.z.u + ":" + Math.round(p.z.t); (by[k] = by[k] || []).push(i); p.w.forEach(function (w) { df[w] = (df[w] || 0) + 1; }); });
    function idf(w) { return Math.log(1 + P.length / (1 + (df[w] || 0))); }
    function score(a, b) {
      var ta = 0, tb = 0, hit = 0, clash = 0, used = {};
      b.w.forEach(function (w) { tb += idf(w); });
      a.w.forEach(function (w) { var v = idf(w), best = 0, bi = -1; ta += v; b.w.forEach(function (x, i) { if (used[i]) return; var l = like(w, x); if (l > best) { best = l; bi = i; } }); if (bi >= 0 && best) { used[bi] = 1; hit += best * (v + idf(b.w[bi])) / 2; } else if (VAR[w]) clash++; });
      b.w.forEach(function (x, i) { if (!used[i] && VAR[x]) clash++; });
      return { s: ta + tb ? 2 * hit / (ta + tb) : 0, clash: clash };
    }
    return function (r) {
      var a = prep(r.n, r.b, r.c, r.m), t = a.z.t, ks = [], out = [];
      for (var d = -Math.max(1, Math.round(t * .015)); d <= Math.max(1, Math.round(t * .015)); d++) ks.push(a.z.u + ":" + (Math.round(t) + d));
      if (a.z.u === "n" || !t) ks = [a.z.u + ":" + Math.round(t)];
      var first = a.b || a.w[0];
      ks.forEach(function (k) { (by[k] || []).forEach(function (i) {
        var b = P[i], brandOk = b.w.some(function (w) { return like(w, first); }) || (b.b && (like(b.b, first) || a.w.some(function (w) { return like(w, b.b); }))); if (!brandOk) return;
        var x = score(a, b), dm = a.m && b.m ? Math.abs(a.m - b.m) / Math.max(a.m, b.m) : 1; if (x.s < .4 || dm > .3) return;
        if ((!t || a.z.u === "n") && dm > .01) return;
        out.push({ l: b.c, s: x.s, clash: x.clash, dm: dm, pk: a.z.n !== b.z.n });
      }); });
      out.sort(function (x, y) { return (y.s - y.clash * .12 - y.dm) - (x.s - x.clash * .12 - x.dm); });
      var o = out[0], n = out[1];
      return { list: out.slice(0, 3), strong: !!o && !o.clash && !o.pk && o.dm <= .011 && o.s >= .66 && (!n || o.s - o.clash * .12 - o.dm - (n.s - n.clash * .12 - n.dm) >= .06) };
    };
  }
  window.__aikmMetroMatch = { size: size, words: words, build: buildMatcher };
  if (typeof document === "undefined") return;

  /* ---------- 3) data ---------- */
  var M = null, map = null, no = {}, lots = {}, l62 = {}, lotsN = -1, sugg = null, qty = 12, best = true, want = "", busyMap = false;
  try { qty = Math.max(1, parseInt(localStorage.getItem("aikm_metro_cmpq"), 10) || 12); best = localStorage.getItem("aikm_metro_cmpmode") !== "qty"; } catch (e) {}
  function db() { try { return typeof fbDb !== "undefined" && fbDb ? fbDb : null; } catch (e) { return null; } }
  function lotsList() { try { return (typeof lotsVendor !== "undefined" && lotsVendor.products) || []; } catch (e) { return []; } }
  function ref() { return db().collection("aikm_admin").doc("metroLotsMap"); }
  var l62ok = false, l62at = 0, cc = null; // cc = cmp() results of this redraw (fresh() per row made one redraw take 8 s)
  function fresh() {
    var L = lotsList(); if (L.length !== lotsN) { lotsN = L.length; lots = {}; L.forEach(function (p) { lots[key(p.code)] = p; }); sugg = null; }
    if (!l62ok && Date.now() - l62at > 3000) try { l62at = Date.now(); ((JSON.parse(localStorage.getItem("aikmLots62Cache") || "{}")).products || []).forEach(function (p) { l62[key(p.code)] = p; l62ok = true; }); } catch (e) {}
  }
  function loadMap() {
    if (map || busyMap) return Promise.resolve(); if (!db()) return new Promise(function (ok) { setTimeout(ok, 800); }).then(loadMap);
    busyMap = true;
    return ref().get().then(function (s) { var d = s.exists ? s.data() : {}; map = d.m || {}; no = d.no || {}; }).catch(function (e) { console.warn("Metro links read failed", e); setTimeout(function () { loadMap().then(redraw); }, 15000); }).then(function () { busyMap = false; });
  }
  function save(links, nos) { // links {metro: lots | null}
    var o = { at: Date.now() }, D = firebase.firestore.FieldValue.delete();
    if (links && Object.keys(links).length) { o.m = {}; /* never send an empty m: a merge with {} wipes every saved link */ Object.keys(links).forEach(function (k) { o.m[k] = links[k] == null ? D : links[k]; }); }
    if (nos) { o.no = {}; nos.forEach(function (k) { o.no[k] = 1; }); }
    return ref().set(o, { merge: true }).then(function () { cc = null;
      if (links) Object.keys(links).forEach(function (k) { if (links[k] == null) delete map[k]; else map[k] = links[k]; }); if (nos) nos.forEach(function (k) { no[k] = 1; });
    });
  }
  function at(sl, q, base) { var a = (sl || []).slice().sort(function (x, y) { return x[0] - y[0]; }), p = a.length ? a[0][2] : base; a.forEach(function (x) { if (x[0] <= q) p = x[2]; }); return p == null ? null : p; }
  // mode "best" (default, owner 23 Dec 2026 "price comparison at best price"): each store's cheapest slab whose qty it has in stock; "qty" = all at the same pcs
  function bestOf(sl, base, stock) { var a = (sl || []).slice().sort(function (x, y) { return x[0] - y[0]; }); if (!a.length) return { p: base == null ? null : base, f: 1 }; var o = { p: a[0][2], f: a[0][0] }; a.forEach(function (x) { if (x[2] < o.p && (stock == null || x[0] <= Number(stock))) o = { p: x[2], f: x[0] }; }); return o; }
  function price(sl, base, stock) { return best ? bestOf(sl, base, stock) : { p: at(sl, qty, base), f: qty }; }
  function mPr(r) { return price(r.l, r.p, r.q); }
  function lPr(p) { return p ? price((p.slabs || []).map(function (s) { return [s.min, s.max, s.price]; }), null, p.qty) : { p: null, f: 1 }; }
  function lotsAt(p) { return lPr(p).p; }
  function atTxt() { return best ? "best price" : "at " + qty + " pcs"; }
  function need(x) { return best ? Math.max(1, x[3]) : qty; }
  function cmp(r) {
    if (!map) return null; if (!cc) { fresh(); autoMap(); cc = {}; setTimeout(function () { cc = null; }, 0); }
    return cc[r.c] !== undefined ? cc[r.c] : (cc[r.c] = cmp1(r));
  }
  function cmp1(r) {
    var code = linkOf(r.c); if (!code) return null;
    var g = lots[key(code)], h = l62[key(code)], x0 = mPr(r), x1 = lPr(g), x2 = lPr(h), a = [["Metro", x0.p, r.q, x0.f], ["LOTS-GN", x1.p, g ? g.qty : 0, x1.f], ["LOTS-62", x2.p, h ? h.qty : 0, x2.f]];
    // LOTS FIRST (owner 23 Dec 2026, "Metro data is not reliable, keep on priority LOTS"): the pick is always LOTS-GN / LOTS-62; Metro is only a reference
    var can = function (x) { return x[1] != null && (x[2] == null || Number(x[2]) >= need(x)); }, ok = a.slice(1).filter(can), low = ok.length ? Math.min.apply(null, ok.map(function (x) { return x[1]; })) : null, others = ok.filter(function (x) { return x[1] > low + .1; });
    var odd = low != null && r.m > 0 && low > r.m * 1.5; // LOTS price far above the MRP of one = LOTS sells a multi-pack, prices can't be compared
    var mOk = !r.no && can(a[0]) && r.q > 0, less = !odd && mOk && low != null && low - a[0][1] > .1 ? Math.round((low - a[0][1]) * 100) / 100 : 0;
    return { a: a, low: low, win: low == null ? [] : ok.filter(function (x) { return x[1] <= low + .1; }).map(function (x) { return x[0]; }), save: others.length ? others[0][1] - low : 0, mOk: mOk, odd: odd, less: less, pct: less ? Math.round(less / low * 1000) / 10 : 0, code: code, name: g && g.name };
  }
  // SAME BARCODE = SAME PRODUCT (owner 24 Dec 2026 "if barcode is same it should automatch"). Kept back for a person ("Check these"): the barcode is on 2+ LOTS
  // products, or the MRP differs AND (pack/size differs, no word in common, or MRP over 40% apart) = LOTS box of 12 vs one piece, or a wrong barcode in a catalogue.
  var bars = null, barsN = -1, au = null, auK = "";
  function bare(b) { return String(b || "").replace(/^0+/, ""); }
  function barHits(r) {
    if (!r.ea || !r.ea.length) return [];
    if (!bars || barsN !== lotsN) { bars = {}; barsN = lotsN; lotsList().forEach(function (p) { var b = bare(p.barcode); if (b.length >= 8) (bars[b] = bars[b] || []).push(p); }); }
    var hit = []; r.ea.forEach(function (e) { (bars[bare(e)] || []).forEach(function (p) { if (hit.indexOf(p) < 0) hit.push(p); }); }); return hit;
  }
  function barSame(r, p) {
    var lp0 = bestOf((p.slabs || []).map(function (q) { return [q.min, q.max, q.price]; }), null, null).p, mp0 = r.best; if (lp0 && ((r.m && lp0 > r.m * 1.02) || (mp0 && Math.max(lp0, mp0) / Math.min(lp0, mp0) > 2))) return false; // LOTS price is for a multi-pack (Aashirvaad 10 kg Pk3, MRP of one)
    var a = Number(r.m) || 0, b = Number(p.mrp) || 0, dm = a && b ? Math.abs(a - b) / Math.max(a, b) : null; if (dm != null && dm <= .025) return true;
    var x = size(r.n), y = size(p.name), both = x.t && y.t && x.u === y.u && x.u;
    if (both ? Math.abs(x.t - y.t) / Math.max(x.t, y.t) > .1 : x.n !== y.n) return false; if (dm != null && dm > .4) return false;
    var w = words(p.name); return words(r.n).some(function (i) { return w.some(function (j) { return i.slice(0, 3) === j.slice(0, 3); }); });
  }
  function autoMap() {
    var k = lotsN + ":" + (M.S.at || 0) + ":" + Object.keys(no).length; if (au && auK === k) return au; auK = k; au = {};
    if (lotsN > 0) (M.S.rows || []).forEach(function (r) { var h = barHits(r); if (h.length === 1 && !no[r.c + "_" + key(h[0].code)] && barSame(r, h[0])) au[r.c] = key(h[0].code); });
    return au;
  }
  function linkOf(c) { return map[c] || (cc && au ? au : autoMap())[c] || null; }
  function byBarcode(r, x) {
    var hit = barHits(r); if (!hit.length) return x;
    var ids = hit.map(function (p) { return key(p.code); }), p = hit[0], dm = p.mrp && r.m ? Math.abs(p.mrp - r.m) / Math.max(p.mrp, r.m) : 1;
    return { list: hit.map(function (p) { return { l: key(p.code), s: 1, clash: 0, dm: dm, pk: false, bar: 1 }; }).concat(x.list.filter(function (y) { return ids.indexOf(y.l) < 0; })).slice(0, 3), strong: false, bar: 1 };
  }
  var suggAt = 0;
  function suggest() { fresh(); if (!M || !M.S.rows || !map || !lotsN || lotsN < 1) return null;
    if (sugg && suggAt === M.S.at) return sugg; suggAt = M.S.at; var f = buildMatcher(lotsList()), o = {};
    M.S.rows.forEach(function (r) { if (!(r.q > 0)) return; var x = byBarcode(r, f(r)); if (x.list.length) o[r.c] = x; }); return (sugg = o); }
  function queue(kind) {
    var s = suggest() || {}; return M.S.rows.filter(function (r) {
      if (kind === "done") return !!linkOf(r.c); if (linkOf(r.c) || !s[r.c]) return false;
      var l = s[r.c].list.filter(function (x) { return !no[r.c + "_" + x.l]; }); return l.length && (kind === "strong" ? s[r.c].strong && l[0] === s[r.c].list[0] : !(s[r.c].strong && l[0] === s[r.c].list[0]));
    });
  }

  /* ---------- 4) Metro tab ---------- */
  var CSS = "#tab-metro .mc{border:1px solid var(--x-line);border-radius:9px;overflow:hidden}#tab-metro .mc-g{display:grid;grid-template-columns:repeat(3,1fr)}#tab-metro .mc-g>div{padding:6px 7px;min-width:0}#tab-metro .mc-g>div+div{border-left:1px solid var(--x-line)}" +
    "#tab-metro .mc-g i{display:block;font-style:normal;font-size:10.5px;font-weight:600;color:var(--x-muted);white-space:nowrap}#tab-metro .mc-g b{font-size:13px;font-weight:600;color:var(--x-text);font-variant-numeric:tabular-nums}#tab-metro .mc-g u{display:block;text-decoration:none;font-size:10.5px;color:var(--x-muted);white-space:nowrap}#tab-metro .mc-g .w{background:var(--x-green-soft)}#tab-metro .mc-g .w b,#tab-metro .mc-g .w i{color:var(--x-green)}#tab-metro .mc-g .no b{color:var(--x-muted);font-weight:500}" +
    "#tab-metro .mc-t{display:flex;justify-content:space-between;gap:6px;padding:5px 7px;border-top:1px solid var(--x-line);font-size:11px;color:var(--x-text-2)}#tab-metro .mc-t b{font-weight:600;color:var(--x-green)}#tab-metro .mc-t em{font-style:normal;color:var(--x-amber)}#tab-metro .mc-t>span{flex:1;min-width:0}html#aikm body #tab-metro .mc-t .mc-l{flex:none !important;white-space:nowrap !important;align-self:flex-start !important}" +
    "html#aikm body #tab-metro .mc-l,html#aikm body #mcBox .mc-l{background:none !important;border:0 !important;box-shadow:none !important;padding:0 !important;min-height:0 !important;color:var(--x-gold) !important;font-size:11.5px !important;font-weight:600 !important;cursor:pointer;text-align:left;width:auto}" +
    "#tab-metro .mc-q{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--x-text-2);white-space:nowrap}html#aikm body #tab-metro .mc-q input{width:62px !important;min-width:0 !important;min-height:36px;margin:0;text-align:center}" +
    "#mcBg{position:fixed;inset:0;z-index:4000;background:rgba(10,18,34,.55);display:flex;align-items:center;justify-content:center;padding:18px}#mcBox,#mcBox *{font-family:'Lexend','Inter',system-ui,sans-serif;box-sizing:border-box}#mcBox{width:min(1120px,100%);height:min(860px,94vh);display:flex;flex-direction:column;background:var(--x-surface,#fff);border-radius:16px;overflow:hidden;color:var(--x-text,#0F1E35)}" +
    "#mcBox .h{display:flex;align-items:center;gap:12px;padding:15px 20px;background:#0F1E35;color:#fff}#mcBox .h b{font-size:17px;font-weight:600;color:#D4AF37}#mcBox .h span{font-size:12.5px;color:#cfd7e4;flex:1}" +
    "#mcBox .t{display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:12px 20px;border-bottom:1px solid var(--x-line)}html#aikm body #mcBox .bt{display:inline-flex;align-items:center;justify-content:center;min-height:36px !important;padding:6px 13px !important;border-radius:9px !important;border:1px solid var(--x-line) !important;background:var(--x-surface) !important;color:var(--x-text) !important;font-size:12.5px !important;font-weight:600 !important;cursor:pointer;box-shadow:none !important;width:auto}html#aikm body #mcBox .bt.on{background:var(--x-gold-soft) !important;border-color:var(--x-gold-line) !important;color:var(--x-gold) !important}html#aikm body #mcBox .bt.go{background:#D4AF37 !important;border-color:#D4AF37 !important;color:#0F1E35 !important}html#aikm body #mcBox .bt:disabled{opacity:.5;cursor:default}" +
    "html#aikm body #mcBox input[type=text]{min-height:36px;margin:0;flex:1;min-width:200px}html#aikm body #mcBox input[type=checkbox],html#aikm body #mcBox input[type=radio]{width:17px;height:17px;margin:0;accent-color:#B8901F;flex:none}" +
    "#mcL{flex:1;overflow:auto;padding:4px 20px 20px}#mcL .r{display:grid;grid-template-columns:24px minmax(0,1fr) minmax(0,1.25fr) 104px;gap:14px;align-items:center;padding:13px 0;border-bottom:1px solid var(--x-line)}#mcL .p{display:flex;gap:11px;align-items:center;min-width:0}#mcL .im{width:52px;height:52px;flex:none;border-radius:8px;background:#fff;border:1px solid var(--x-line);display:flex;align-items:center;justify-content:center;overflow:hidden;font-size:9px;color:#8a93a3;text-align:center}#mcL .im img{max-width:100%;max-height:50px}" +
    "#mcL .nm{font-size:13px;font-weight:500;line-height:1.35}#mcL .sm{font-size:11.5px;color:var(--x-muted);margin-top:2px}#mcL .sm em{font-style:normal;color:var(--x-red);font-weight:600}#mcL label.p{cursor:pointer;padding:5px 0;margin:0}#mcL .ac{display:flex;flex-direction:column;gap:6px;align-items:stretch}#mcL .hd{position:sticky;top:0;background:var(--x-surface);z-index:1;font-size:12px;font-weight:600;color:var(--x-text-2);padding:10px 0}" +
    "#mcBox .f{display:flex;gap:10px;align-items:center;padding:12px 20px;border-top:1px solid var(--x-line);font-size:12.5px;color:var(--x-text-2)}#mcBox .em{padding:50px 10px;text-align:center;font-size:13.5px;color:var(--x-text-2);line-height:1.6}" +
    "#tab-lotsproducts .mtl{display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-top:4px;padding:6px 9px;border:1px solid var(--x-line);border-radius:8px;font-size:11.5px;color:var(--x-text-2)}#tab-lotsproducts .mtl b{font-weight:600;color:var(--x-text)}#tab-lotsproducts .mtl.w{background:var(--x-green-soft)}#tab-lotsproducts .mtl.w em{font-style:normal;font-weight:600;color:var(--x-green)}#tab-lotsproducts .mtl em{font-style:normal}" +
    "@media(max-width:760px){#mcBg{padding:0}#mcBox{height:100vh;border-radius:0}#mcL .r{grid-template-columns:22px 1fr}#mcL .r>*{grid-column:2}#mcL .r>:first-child{grid-column:1;grid-row:1}}";
  function winTxt(c) { return c.win.length === 1 ? c.win[0] : c.win.length ? "LOTS (both same)" : c.mOk ? "LOTS out of stock, Metro has it" : "Out of stock"; }
  function verdict(c) {
    if (!c.win.length) return (best ? "LOTS out of stock" : "LOTS does not have " + qty + " pcs") + (c.mOk ? " · Metro has it" : "");
    if (c.odd) return "<em>LOTS price looks like a multi-pack. Check this match.</em>";
    return "<b>Buy from " + (c.win.length === 1 ? c.win[0] : "LOTS (both same)") + "</b>" + (c.less ? '<br><em>Metro shows ' + inr(c.less) + " (" + c.pct + "%) less. Confirm first.</em>" : "");
  }
  var F = { "": ["Compare with LOTS: all"], lots: ["Buy from LOTS (any)", function (c) { return c && c.win.length > 0; }], gn: ["Buy from LOTS-GN", function (c) { return c && c.win.length === 1 && c.win[0] === "LOTS-GN"; }], l62: ["Buy from LOTS-62", function (c) { return c && c.win.length === 1 && c.win[0] === "LOTS-62"; }], metro: ["Lowest on Metro", function (c) { return c && c.less > 0; }], only: ["LOTS out of stock, Metro has it", function (c) { return c && !c.win.length && c.mOk; }], done: ["Matched with LOTS", function (c) { return !!c; }], not: ["Not matched", function (c) { return !c; }] };
  var X = {
    low: function (r) { var c = cmp(r); return c && c.less > 0 ? c.pct : 0; }, // "Lowest on Metro" box: Metro in stock and under both LOTS stores
    linked: function (r) { return !!cmp(r); },
    cell: function (r) { var c = cmp(r); if (!c) return map ? '<button type="button" class="mc-l" data-mc="' + esc(r.c) + '">Match</button>' : "—"; return (c.low == null ? '<span class="mt-m">Out of stock</span>' : "<b>" + inr(c.low) + '</b><div class="mt-m">' + (c.odd ? "multi-pack? Check match" : winTxt(c)) + "</div>") + (c.less ? '<div class="mt-m" style="color:var(--x-amber)">Metro ' + inr(c.less) + " less</div>" : ""); },
    pass: function (r) { return !want || F[want][1](cmp(r)); },
    card: function (r) {
      if (!map) return ""; var c = cmp(r); if (!c) return '<button type="button" class="mc-l" data-mc="' + esc(r.c) + '">Match with LOTS</button>';
      return '<div class="mc" title="' + esc("LOTS: " + (c.name || c.code)) + '"><div class="mc-g">' + [c.a[1], c.a[2], c.a[0]].map(function (x) { var w = c.win.indexOf(x[0]) >= 0, short = x[1] != null && x[2] != null && Number(x[2]) < need(x); return '<div class="' + (w ? "w" : x[0] === "Metro" || x[1] == null || short ? "no" : "") + '"' + (short ? ' title="Only ' + num(Math.max(0, x[2])) + ' in stock"' : "") + "><i>" + x[0] + "</i><b>" + inr(x[1]) + "</b>" + (best && x[1] != null ? "<u>" + (short ? "no stock" : x[3] > 1 ? num(x[3]) + "+ pcs" : "any qty") + "</u>" : "") + "</div>"; }).join("") + "</div>" +
        '<div class="mc-t"><span>' + verdict(c) + '</span><button type="button" class="mc-l" data-mc="' + esc(r.c) + '">Change</button></div></div>';
    },
    head: ["Compared at", "LOTS code", "LOTS-GN price", "LOTS-GN from pcs", "LOTS-62 price", "LOTS-62 from pcs", "Metro price (reference)", "Metro from pcs", "Buy from", "Metro lower by"],
    csv: function (r) { var c = cmp(r); var m = mPr(r); return c ? [atTxt(), c.code, c.a[1][1], c.a[1][3], c.a[2][1], c.a[2][3], m.p, m.f, winTxt(c), c.less || ""] : [atTxt(), "", "", "", "", "", m.p, m.f, "Not matched", ""]; },
    ready: function () { if (!M) attach(); loadMap().then(redraw); if (!lotsList().length) waitLots(0); }
  };
  function waitLots(i) { if (lotsList().length) return redraw(); if (i < 60) setTimeout(function () { waitLots(i + 1); }, 1000); } // LOTS list arrives after Metro: match again
  function redraw() { cc = null; if (M) { bar(); M.render(); } lotsTab(); }
  function bar() {
    var s = $("mtX"); if (!s) return;
    if (!s.dataset.b) { s.dataset.b = 1; s.style.display = "contents";
      s.innerHTML = '<select id="mcF" aria-label="Compare with LOTS"></select><select id="mcM" aria-label="Compare at"><option value="best">Compare at best price</option><option value="qty">Compare at my quantity</option></select><label class="mc-q" id="mcQL"><input type="number" id="mcQ" min="1" max="9999" value="' + qty + '" aria-label="Pieces"> pcs</label><button type="button" class="mt-b" id="mcOpen">Match with LOTS</button>';
      $("mcF").addEventListener("change", function () { want = this.value; M.render(); });
      function mode() { $("mcM").value = best ? "best" : "qty"; $("mcQL").style.display = best ? "none" : ""; } mode();
      $("mcM").addEventListener("change", function () { best = this.value === "best"; try { localStorage.setItem("aikm_metro_cmpmode", this.value); } catch (e) {} mode(); redraw(); });
      $("mcQ").addEventListener("change", function () { qty = Math.max(1, parseInt(this.value, 10) || 1); this.value = qty; try { localStorage.setItem("aikm_metro_cmpq", qty); } catch (e) {} redraw(); });
      $("mcOpen").addEventListener("click", function () { open("strong"); });
      $("tab-metro").addEventListener("click", function (e) { var b = e.target.closest("[data-mc]"); if (b) byHand(b.dataset.mc); }); }
    if (!M.S.rows || !map) return; fresh();
    var n = {}; M.S.rows.forEach(function (r) { if (r.oth && !M.S.oth) return; var c = cmp(r); Object.keys(F).forEach(function (k) { if (k && F[k][1](c)) n[k] = (n[k] || 0) + 1; }); });
    $("mcF").innerHTML = Object.keys(F).map(function (k) { return '<option value="' + k + '">' + F[k][0] + (k ? " (" + num(n[k]) + ")" : "") + "</option>"; }).join(""); $("mcF").value = want;
  }

  /* ---------- 5) approve window ---------- */
  var W = { kind: "strong", q: "", tick: {}, pick: {}, shown: 40, hand: null, wait: false };
  function lp(code) { return lots[key(code)] || { code: code, name: "LOTS " + code, slabs: [] }; }
  function im(u) { return '<span class="im">' + (u ? '<img loading="lazy" src="' + esc(u) + '" alt="" onerror="this.remove()">' : "No photo") + "</span>"; }
  function mP(r) { var u = r.g ? (/^https?:/.test(r.g) ? r.g : M.S.meta.img + r.g) : ""; return '<div class="p">' + im(/comingsoon/i.test(u) ? "" : u) + '<div><div class="nm"><a class="lots-go" href="https://www.metrorrl.com/product/' + encodeURIComponent(r.s) + '" target="_blank" rel="noopener" title="Open on Metro">' + esc(r.n) + '</a></div><div class="sm">MRP ' + inr(r.m) + " · Metro " + inr(mPr(r).p) + "</div></div></div>"; }
  function lP(code, r) { var p = lp(code), d = p.mrp && r.m && Math.abs(p.mrp - r.m) > 1; return im(p.img) + '<div><div class="nm" data-lots="' + esc(p.code) + '">' + esc(p.name) + '</div><div class="sm">' + (d ? "<em>MRP " + inr(p.mrp) + "</em>" : "MRP " + inr(p.mrp)) + " · LOTS-GN " + inr(lotsAt(p)) + (l62[key(code)] ? " · LOTS-62 " + inr(lotsAt(l62[key(code)])) : "") + " · " + esc(p.code) + (sameBar(p, r) ? ' · <b style="color:var(--x-green);font-weight:600">Same barcode</b>' : "") + "</div></div>"; }
  function sameBar(p, r) { var b = String(p.barcode || "").replace(/^0+/, ""); return b.length >= 8 && (r.ea || []).some(function (e) { return e.replace(/^0+/, "") === b; }); }
  function box() { var b = $("mcBg"); if (b) return b; b = document.createElement("div"); b.id = "mcBg"; b.innerHTML = '<div id="mcBox" role="dialog" aria-label="Match Metro with LOTS"><div class="h"><b>Match Metro with LOTS</b><span id="mcS"></span><button type="button" class="bt" data-a="x">Close</button></div><div class="t" id="mcT"></div><div id="mcL"></div><div class="f" id="mcB"></div></div>'; document.body.appendChild(b);
    b.addEventListener("click", onClick); b.addEventListener("change", onChange); document.addEventListener("keydown", onKey); if (window.aikmLotsLinks) new MutationObserver(window.aikmLotsLinks.soon).observe($("mcL"), { childList: true, subtree: true }); return b; }
  function onKey(e) { if (e.key === "Escape" && $("mcBg")) close(); }
  function close() { var b = $("mcBg"); if (b) b.remove(); document.removeEventListener("keydown", onKey); W.hand = null; redraw(); }
  function open(kind) { if (!M.S.rows || !map) return void alert("Metro prices are still loading. Try again in a few seconds."); W = { kind: kind, q: "", tick: {}, pick: {}, shown: 40, hand: null, wait: false }; box(); $("mcL").innerHTML = '<div class="em">Finding matches…</div>'; setTimeout(function () { tools(); draw(); }, 30); }
  function byHand(code) { var r = M.S.rows.filter(function (x) { return x.c === code; })[0]; if (!r) return; fresh(); W = { kind: "hand", q: "", tick: {}, pick: {}, shown: 40, hand: r, wait: false }; box(); tools(); draw(); }
  function tools() {
    if (W.hand) { $("mcT").innerHTML = '<input type="text" id="mcQs" autocomplete="off" placeholder="Search LOTS by name, code or barcode">'; $("mcQs").focus(); $("mcQs").addEventListener("input", function () { W.q = this.value; draw(); }); return; }
    $("mcT").innerHTML = [["strong", "Same product"], ["maybe", "Check these"], ["done", "Matched"]].map(function (k) { return '<button type="button" class="bt' + (W.kind === k[0] ? " on" : "") + '" data-k="' + k[0] + '">' + k[1] + " · " + num(queue(k[0]).length) + "</button>"; }).join("") + '<input type="text" id="mcQs" autocomplete="off" placeholder="Search Metro products" value="' + esc(W.q) + '">';
    $("mcQs").addEventListener("input", function () { W.q = this.value; W.shown = 40; draw(); });
  }
  function rowsNow() { var w = W.q.toLowerCase().split(/\s+/).filter(Boolean); return queue(W.kind).filter(function (r) { return w.every(function (x) { return r.h.indexOf(x) >= 0; }); }); }
  function draw() {
    if (!$("mcL")) return;
    if (W.hand) return drawHand();
    if (!lotsN || lotsN < 1) { $("mcL").innerHTML = '<div class="em">LOTS products are still loading. Close this and try again in a few seconds.</div>'; return; }
    var a = rowsNow(), v = a.slice(0, W.shown), s = sugg || {};
    $("mcS").textContent = W.kind === "strong" ? "Same brand, size and MRP. Check the pictures, tick, then approve." : W.kind === "maybe" ? "The name, pack, size or MRP differs. Pick the right one." : "Same barcode is matched by itself. The rest you approved.";
    $("mcL").innerHTML = !a.length ? '<div class="em">' + (W.q ? "Nothing matches your search." : W.kind === "done" ? "Nothing matched yet. Start with “Same product”." : "All done here.") + "</div>" :
      '<div class="r hd"><span></span><span>Metro</span><span>LOTS</span><span></span></div>' + v.map(function (r) {
        var c = esc(r.c);
        if (W.kind === "done") return '<div class="r"><span></span>' + mP(r) + '<div class="p">' + lP(linkOf(r.c), r) + '</div><div class="ac"><button type="button" class="bt" data-u="' + c + '">Remove</button></div></div>';
        var l = s[r.c].list.filter(function (x) { return !no[r.c + "_" + x.l]; }); if (W.kind === "strong") l = l.slice(0, 1); var pk = W.pick[r.c] || l[0].l;
        return '<div class="r"><input type="checkbox" data-t="' + c + '" aria-label="Tick"' + (W.tick[r.c] ? " checked" : "") + ">" + mP(r) + "<div>" + l.map(function (x) { return l.length > 1 ? '<label class="p"><input type="radio" name="mc' + c + '" data-r="' + c + '" value="' + esc(x.l) + '"' + (x.l === pk ? " checked" : "") + ">" + lP(x.l, r) + "</label>" : '<div class="p">' + lP(x.l, r) + "</div>"; }).join("") + '</div><div class="ac"><button type="button" class="bt go" data-ok="' + c + '">Approve</button><button type="button" class="bt" data-no="' + c + '">Not same</button></div></div>';
      }).join("") + (a.length > v.length ? '<div style="text-align:center;padding:14px"><button type="button" class="bt" data-more>Show ' + Math.min(40, a.length - v.length) + " more</button></div>" : "");
    foot(a);
  }
  function foot(a) {
    if (W.kind === "done") { var h = a.filter(function (r) { return map[r.c]; }).length; $("mcB").innerHTML = num(a.length - h) + " matched by barcode · " + num(h) + " approved by you"; return; }
    var n = a.filter(function (r) { return W.tick[r.c]; }).length;
    $("mcB").innerHTML = "<span>" + num(n) + ' ticked</span><span style="flex:1"></span><button type="button" class="bt" data-a="all">Tick shown (' + Math.min(W.shown, a.length) + ')</button><button type="button" class="bt go" data-a="ok"' + (n ? "" : " disabled") + ">Approve " + num(n) + " ticked</button>";
  }
  function drawHand() {
    var r = W.hand, w = W.q.toLowerCase().split(/\s+/).filter(Boolean), cur = linkOf(r.c), L;
    if (w.length) L = lotsList().filter(function (p) { var h = (p.name + " " + p.brand + " " + p.code + " " + (p.barcode || "")).toLowerCase(); return w.every(function (x) { return h.indexOf(x) >= 0; }); }).slice(0, 60).map(function (p) { return key(p.code); });
    else L = (lotsN > 0 ? buildMatcher(lotsList())(r).list : []).map(function (x) { return x.l; });
    if (cur && L.indexOf(key(cur)) < 0 && !w.length) L.unshift(key(cur));
    $("mcS").textContent = "Pick the same product and pack size at LOTS.";
    $("mcL").innerHTML = '<div style="padding:14px 0;border-bottom:1px solid var(--x-line)">' + mP(r) + "</div>" + (L.length ? L.map(function (c) { var on = cur && key(cur) === c; return '<div class="r" style="grid-template-columns:minmax(0,1fr) 120px"><div class="p">' + lP(c, r) + '</div><div class="ac">' + (on ? '<button type="button" class="bt" data-u="' + esc(r.c) + '">Remove</button>' : '<button type="button" class="bt go" data-h="' + esc(c) + '">Same product</button>') + "</div></div>"; }).join("") : '<div class="em">' + (w.length ? "Nothing at LOTS matches this search." : "No suggestion for this one. Type the name above to search LOTS.") + "</div>");
    $("mcB").innerHTML = "";
  }
  function run(p, then) { W.wait = true; p.then(then).catch(function (e) { alert("Not saved: " + (e.message || e)); }).then(function () { W.wait = false; }); }
  function chosen(c) { var l = sugg[c].list.filter(function (x) { return !no[c + "_" + x.l]; }); return W.pick[c] || l[0].l; }
  function after() { var t = $("mcL").scrollTop; tools(); draw(); $("mcL").scrollTop = t; }
  function onClick(e) {
    if (e.target.id === "mcBg") return close(); var b = e.target.closest("button"); if (!b) return; var d = b.dataset, o = {};
    if (d.a === "x") return close(); if (W.wait) return;
    if (d.k) { W.kind = d.k; W.shown = 40; W.tick = {}; tools(); draw(); $("mcL").scrollTop = 0; }
    else if (d.more !== undefined) { W.shown += 40; var t = $("mcL").scrollTop; draw(); $("mcL").scrollTop = t; }
    else if (d.ok) { o[d.ok] = chosen(d.ok); run(save(o), after); }
    else if (d.no) { var l = sugg[d.no].list; run(save(null, (W.kind === "strong" ? l.slice(0, 1) : l).map(function (x) { return d.no + "_" + x.l; })), after); }
    else if (d.u) { var cu = linkOf(d.u); if (map[d.u]) o[d.u] = null; run(save(o, [d.u + "_" + key(cu)]), after); } // also "not same", else the barcode would link it again
    else if (d.h) { o[W.hand.c] = d.h; run(save(o), close); }
    else if (d.a === "all") { rowsNow().slice(0, W.shown).forEach(function (r) { W.tick[r.c] = 1; }); var y = $("mcL").scrollTop; draw(); $("mcL").scrollTop = y; }
    else if (d.a === "ok") { rowsNow().forEach(function (r) { if (W.tick[r.c]) o[r.c] = chosen(r.c); }); run(save(o), function () { W.tick = {}; after(); }); }
  }
  function onChange(e) { var t = e.target; if (t.dataset.t) { if (t.checked) W.tick[t.dataset.t] = 1; else delete W.tick[t.dataset.t]; foot(rowsNow()); } else if (t.dataset.r) W.pick[t.dataset.r] = t.value; }

  /* ---------- 6) Metro line on LOTS Products ---------- */
  var rev = null, revN = "", lt = 0;
  function reverse() { var k = Object.keys(map).length + ":" + Object.keys(autoMap()).length + ":" + (M.S.at || 0) + ":" + (best ? "b" : qty); if (rev && revN === k) return rev; revN = k; rev = {}; M.S.rows.forEach(function (r) { var l = linkOf(r.c), x = l && key(l); if (x && (!rev[x] || mPr(r).p < mPr(rev[x]).p)) rev[x] = r; }); return rev; }
  function line(p) {
    fresh(); var r = reverse()[key(p.code)]; if (!r) return ""; var c = cmp(r); if (!c) return "";
    return '<div class="mtl" title="' + esc(r.n + " · Metro price is for reference only") + '"><span>Metro (reference) ' + inr(c.a[0][1]) + (best ? (c.a[0][3] > 1 ? " at " + num(c.a[0][3]) + "+ pcs" : "") : " at " + qty + " pcs") + "</span><em>" + (r.q > 0 ? c.less ? inr(c.less) + " less, confirm first" : num(r.q) + " in stock" : "Out of stock") + "</em></div>";
  }
  function lotsTab() {
    var tab = $("tab-lotsproducts"); if (!tab || !tab.classList.contains("active") || !M) return;
    if (!map) return void loadMap().then(function () { if (map) lotsTab(); });
    if (!M.S.rows) return void M.load(false).then(function () { if (M.S.rows) lotsTab(); });
    var page; try { page = getFilteredLotsProducts().slice(lotsProductsPage * LOTS_PAGE_SIZE, (lotsProductsPage + 1) * LOTS_PAGE_SIZE); } catch (e) { return; }
    function put(box, p, old) { var h = p ? line(p) : ""; if ((box.dataset.mtl || "") === h && (!h || old)) return; box.dataset.mtl = h; if (old) old.remove(); return h; }
    tab.querySelectorAll("#lotsCards .lx-card").forEach(function (c, i) { var p = page[i], n = c.querySelector(".lx-name"); if (!p || !n || n.textContent.trim() !== String(p.name).trim()) p = null; var h = put(c, p, c.querySelector(".mtl")); if (h) { var a = c.querySelector(".l62-card") || n; a.insertAdjacentHTML("afterend", h); } });
    tab.querySelectorAll("#lotsProductsBody tr").forEach(function (t, i) { var td = t.querySelector("td.l62-td"); if (!td) return; var h = put(td, page[i], td.querySelector(".mtl")); if (h) td.insertAdjacentHTML("beforeend", h); });
  }
  function soon() { clearTimeout(lt); lt = setTimeout(lotsTab, 350); }

  function attach() { M = window.aikmMetro; if (!M || !$("tab-metro")) { M = null; return void setTimeout(attach, 500); }
    if (!$("aikmMetroCmpCss")) { var s = document.createElement("style"); s.id = "aikmMetroCmpCss"; s.textContent = CSS; document.head.appendChild(s); }
    M.X = X; if (M.S.rows) X.ready();
    var t = $("tab-lotsproducts"); if (t && !t.dataset.mcO) { t.dataset.mcO = 1; new MutationObserver(soon).observe(t, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] }); soon(); } }
  window.__aikmMetroCmpTest = { autoMap: autoMap, suggest: suggest, queue: queue, setMap: function (m) { map = m; redraw(); }, noSave: function () { save = function (l, n) { if (l) Object.keys(l).forEach(function (k) { if (l[k] == null) delete map[k]; else map[k] = l[k]; }); if (n) n.forEach(function (k) { no[k] = 1; }); return Promise.resolve(); }; } }; // preview / test only
  attach();
})();
