/* AIKM Admin Console — Loss Orders: clear summary + "Fix price on Amazon".
   Loaded by refund-tab.js (no Shopify edit needed). Adds a panel on top of the Loss Orders tab:
     • 4 summary cards (loss orders, real loss, money lost, products to fix)
     • products grouped by SKU, worst first, with Amazon price, MRP and a suggested price
     • "Push" sends the new price to Amazon (queued in spapiPriceUpdates; the Amazon sync applies it
       within ~15 min, keeps MRP, and refuses prices above MRP).
   Reads: OMS orders already in the page (0 extra reads), listingIndex (shared with Self-Ship),
   and spapiPriceUpdates (only after this tab is opened). Writes only when you press Push. */
(function () {
  if (window.__aikmLossTab) return; window.__aikmLossTab = 1;

  var FEE_SHARE = 0.75;                 // of every ₹1 price rise, about ₹0.75 reaches profit (GST + Amazon fee)
  var S = { open: {}, view: "fix", days: 7, target: 20, q: "", lix: {}, req: {}, reqUnsub: null, lixUnsub: null, lastSig: "" };
  function db() { return typeof fbDb !== "undefined" && fbDb ? fbDb : null; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function inr(n) { return n == null || isNaN(n) ? "—" : "₹" + Math.round(Number(n)).toLocaleString("en-IN"); }
  function num(v) { var n = parseFloat(String(v == null ? "" : v).replace(/[^0-9.\-]/g, "")); return isNaN(n) ? 0 : n; }
  function when(o) {
    var s = String(o.orderDate || ""), m = s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
    var d = m ? new Date(+m[3], +m[2] - 1, +m[1]) : new Date(s.replace(" ", "T"));
    return isNaN(d) ? 0 : d.getTime();
  }
  function isAmazon(ch) { return /amazon/i.test(ch || ""); }
  function acctName(ch) { return String(ch || "").replace(/\s*-\s*(Amazon|Meesho|Flipkart|Snapdeal|Shopify).*$/i, "").trim(); }
  function lix() { return window.__nbLIX && Object.keys(window.__nbLIX).length ? window.__nbLIX : S.lix; }
  function acctKey(ch) {
    var n = acctName(ch).toLowerCase().replace(/[^a-z0-9]/g, ""), ks = Object.keys(lix());
    return ks.filter(function (k) { return n === k; })[0] || ks.filter(function (k) { return n.indexOf(k) === 0 || k.indexOf(n) === 0; })[0] || "";
  }
  function listing(o) {
    var ak = acctKey(o.channel), ix = lix()[ak]; if (!ix) return null;
    var skus = ix.skus || {}, sku = o.sku;
    if (!skus[sku]) { var ol = (ix.orders || {})[o.channelOrderId] || []; if (ol.length === 1) sku = ol[0].s; }
    var x = skus[sku]; if (!x) return null;
    return { acct: ak, sku: sku, asin: x.a || "", price: x.p, mrp: x.m, img: x.i || "", f: x.f, t: x.t, e: x.e, c: x.c, k: x.k, g: x.g, fp: x.fp };
  }
  var MIN_PROFIT = 15, MIN_PCT = 0.10;   // same as the price robot: a loss order earns under Rs 15 AND under 10% of the order value
  function minFor(o) { return Math.min(MIN_PROFIT, MIN_PCT * (num(o.total) || 0)); }
  // Same maths as the price robot, per order: price + 85% of the buyer's shipping charge - product cost - courier
  // - Amazon fees (Amazon's own estimate) - GST on the margin - Rs 3 kept for returns. null = not enough data.
  function ourProfit(o, L) {
    if (!L || L.c == null || L.k == null) return null;
    var price = num(o.price), q = Math.max(1, num(o.qty) || 1); if (!(price > 0)) return null;
    var g = (L.g != null ? L.g : 5) / 100, fee = L.fp != null ? L.fp : 2;
    var courier = L.k * (1 + 0.25 * (q - 1));
    /* owner 17 Nov 2026: GST is never paid in cash - input credit (purchase, Amazon fees, courier) is bigger than the GST on sales, so the GST on a sale is paid from credit that would otherwise sit idle -> it is NOT a cost per order. Costs are counted incl. their GST. Set back by GST_CASH=on (robot) / window.AIKM_GST_CASH=true (console) if cash GST starts being paid. */
    var gc = window.AIKM_GST_CASH === true, gst = gc && g > 0 ? (price - L.c) * g / (1 + g) * q : 0;
    return Math.round(price * q + (gc ? 0.85 : 1) * num(o.shippingCharge) - L.c * q - courier - fee * q - gst); /* return buffer (Rs 3 per order for RTO) REMOVED by owner 17 Nov 2026 - 'will add later': set RETURN_BUF back to 3 */
  }
  function isLoss(o) { return typeof isOmsOrderLoss === "function" ? isOmsOrderLoss(o) : (!/cancel/i.test(o.status || "") && num(o.profit) < 20); }
  function toast(msg, bad) {
    var t = document.createElement("div"); t.textContent = msg;
    t.style.cssText = "position:fixed;bottom:18px;right:18px;z-index:99999;padding:11px 16px;border-radius:10px;font:600 13px/1.35 inherit;color:#fff;max-width:380px;box-shadow:0 8px 24px rgba(0,0,0,.25);background:" + (bad ? "#B42318" : "#0F1E35");
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 4500);
  }

  /* ---------- styles ---------- */
  var css = document.createElement("style"); css.id = "aikmLossCss";
  css.textContent = [
    "html#aikm body #tab-lossorders .wrap-wide>.panel.lx-oldp{display:none}",
    "html#aikm body #tab-lossorders.lx-old-on .wrap-wide>.panel.lx-oldp{display:block}",
    "html#aikm body #subtab-lossorders>span:not(.subtab-label){display:none !important}",
    "html#aikm body #tab-lossorders #lxPanel{--lx-navy:#0F1E35;--lx-gold:#C9A24A;--lx-gold-d:#A8822F;--lx-cream:#F5E6C4;margin:0 0 18px !important;padding:0 !important;border:1px solid var(--x-line) !important;border-radius:16px !important;background:var(--x-surface) !important;box-shadow:0 1px 2px rgba(15,30,53,.04),0 10px 28px -14px rgba(15,30,53,.16) !important;overflow:hidden}",
    "html#aikm body #tab-lossorders #lxPanel .lx-top{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:18px 22px 16px;border-bottom:1px solid var(--x-line)}",
    "html#aikm body #tab-lossorders #lxPanel .lx-title{display:flex;align-items:center;gap:13px;min-width:0}",
    "html#aikm body #tab-lossorders #lxPanel .lx-ico{width:42px;height:42px;border-radius:12px;display:grid;place-items:center;background:var(--lx-navy);color:var(--lx-gold);flex:none}",
    "html#aikm body #tab-lossorders #lxPanel h2{margin:0 !important;padding:0 !important;font:700 17px/1.25 Lexend,var(--x-brand-font,inherit) !important;color:var(--x-text) !important;letter-spacing:-.01em;border:0 !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-sub{margin-top:3px;font-size:13px;line-height:1.4;color:var(--x-muted)}",
    "html#aikm body #tab-lossorders #lxPanel .lx-help{display:inline-grid;place-items:center;width:17px;height:17px;margin-left:6px;border-radius:50%;border:1px solid var(--x-line);font-size:10.5px;font-weight:700;line-height:1;color:var(--x-muted);cursor:help;vertical-align:1px}",
    "html#aikm body #tab-lossorders #lxPanel .lx-seg{display:inline-flex;gap:2px;padding:3px;border-radius:11px;background:var(--x-surface-2);border:1px solid var(--x-line);flex:none}",
    "html#aikm body #tab-lossorders #lxPanel .lx-seg button{all:unset;box-sizing:border-box !important;background:transparent !important;border:0 !important;box-shadow:none !important;text-transform:none !important;letter-spacing:0 !important;height:32px !important;padding:0 14px !important;border-radius:8px !important;font:600 13px/32px Lexend,var(--x-brand-font,inherit) !important;color:var(--x-text) !important;opacity:.72 !important;cursor:pointer !important;white-space:nowrap !important;transition:background .15s,opacity .15s !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-seg button:hover{opacity:1 !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-seg button.on{opacity:1 !important;background:var(--lx-navy) !important;color:var(--lx-cream) !important;box-shadow:0 1px 3px rgba(15,30,53,.3) !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-seg button .n{margin-left:7px !important;padding:1px 7px !important;border-radius:20px !important;font-size:11.5px !important;background:rgba(15,30,53,.08) !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-seg button.on .n{background:rgba(245,230,196,.18) !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border-bottom:1px solid var(--x-line);margin:0 !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-kpi{display:flex;align-items:center;gap:12px;padding:16px 22px;border:0 !important;border-right:1px solid var(--x-line) !important;border-radius:0 !important;background:transparent !important;min-width:0}",
    "html#aikm body #tab-lossorders #lxPanel .lx-kpi:last-child{border-right:0 !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-kpi i{width:38px;height:38px;border-radius:11px;display:grid;place-items:center;flex:none;background:var(--x-surface-2);color:var(--x-muted);font-style:normal}",
    "html#aikm body #tab-lossorders #lxPanel .lx-kpi.red i{background:var(--x-red-soft);color:var(--x-red)}",
    "html#aikm body #tab-lossorders #lxPanel .lx-kpi.gold i{background:var(--x-gold-soft);color:var(--lx-gold-d)}",
    "html#aikm body #tab-lossorders #lxPanel .lx-kpi b{display:block;font:700 21px/1.15 Lexend,var(--x-brand-font,inherit);color:var(--x-text);font-variant-numeric:tabular-nums}",
    "html#aikm body #tab-lossorders #lxPanel .lx-kpi.red b{color:var(--x-red)}",
    "html#aikm body #tab-lossorders #lxPanel .lx-kpi.gold b{color:var(--lx-gold-d)}",
    "html#aikm body #tab-lossorders #lxPanel .lx-kpi span{display:block;margin-top:2px;font-size:12.5px;color:var(--x-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "@media (max-width:980px){html#aikm body #tab-lossorders #lxPanel .lx-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}html#aikm body #tab-lossorders #lxPanel .lx-kpi:nth-child(2){border-right:0 !important}html#aikm body #tab-lossorders #lxPanel .lx-kpi:nth-child(-n+2){border-bottom:1px solid var(--x-line) !important}}",
    "html#aikm body #tab-lossorders #lxPanel .lx-bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:14px 22px;margin:0 !important}",
    "html#aikm body #tab-lossorders #lxPanel #lxQ{all:unset;box-sizing:border-box !important;flex:1 !important;min-width:220px !important;height:38px !important;padding:0 14px 0 38px !important;border-radius:10px !important;border:1px solid var(--x-line) !important;background:var(--x-surface) url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%238A8F98' stroke-width='2' viewBox='0 0 24 24'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='m20 20-3.5-3.5'/%3E%3C/svg%3E\") no-repeat 13px 50% !important;font-size:14px !important;color:var(--x-text) !important}",
    "html#aikm body #tab-lossorders #lxPanel #lxQ:focus{border-color:var(--lx-gold) !important;box-shadow:0 0 0 3px var(--x-gold-soft) !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-btn{all:unset;box-sizing:border-box !important;text-transform:none !important;letter-spacing:0 !important;display:inline-flex !important;align-items:center !important;gap:7px !important;height:38px !important;padding:0 15px !important;border-radius:10px !important;font:600 13px Lexend,var(--x-brand-font,inherit) !important;cursor:pointer !important;white-space:nowrap !important;transition:background .15s,border-color .15s,color .15s !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-ghost{border:1px solid var(--x-line) !important;background:var(--x-surface) !important;color:var(--x-text) !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-ghost:hover,html#aikm body #tab-lossorders #lxPanel .lx-ghost.on{border-color:var(--lx-gold) !important;color:var(--lx-gold-d) !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-gold{border:0 !important;background:var(--lx-gold) !important;color:var(--lx-navy) !important;font-weight:700 !important;box-shadow:0 2px 8px -2px rgba(201,162,74,.6) !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-gold:hover{background:var(--lx-gold-d) !important;color:#fff !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-gold[disabled]{background:var(--x-surface-2) !important;color:var(--x-muted) !important;box-shadow:none !important;cursor:default !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-wrap{overflow:auto;max-height:74vh;border-top:1px solid var(--x-line)}",
    "html#aikm body #tab-lossorders #lxPanel table{width:100%;border-collapse:separate !important;border-spacing:0;font-size:13.5px;margin:0 !important;border:0 !important;border-radius:0 !important;box-shadow:none !important}",
    "html#aikm body #tab-lossorders #lxPanel table thead th{position:sticky;top:0;z-index:2;background:var(--lx-navy) !important;color:var(--lx-cream) !important;opacity:1 !important;font:600 12.5px/1.2 Lexend,var(--x-brand-font,inherit) !important;text-transform:none !important;letter-spacing:.01em !important;text-align:left;padding:12px 14px !important;border:0 !important;white-space:nowrap}",
    "html#aikm body #tab-lossorders #lxPanel table thead th.num{text-align:right}",
    "html#aikm body #tab-lossorders #lxPanel #lxBody tr:nth-child(n) td{background:var(--x-surface) !important;color:var(--x-text) !important;opacity:1 !important;filter:none !important;padding:14px !important;border:0 !important;border-bottom:1px solid var(--x-line) !important;vertical-align:middle;font-variant-numeric:tabular-nums}",
    "html#aikm body #tab-lossorders #lxPanel #lxBody tr:nth-child(n):hover td{background:var(--x-surface-2) !important}",
    "html#aikm body #tab-lossorders #lxPanel #lxBody tr:last-child td{border-bottom:0 !important}",
    "html#aikm body #tab-lossorders #lxPanel .num{text-align:right;white-space:nowrap}",
    "html#aikm body #tab-lossorders #lxPanel .lx-prod{display:flex;gap:12px;align-items:center;min-width:280px;max-width:440px}",
    "html#aikm body #tab-lossorders #lxPanel .lx-img{width:44px;height:44px;border-radius:10px;background:#fff;border:1px solid var(--x-line);flex:none;display:grid;place-items:center;overflow:hidden;color:#B8BCC4}",
    "html#aikm body #tab-lossorders #lxPanel .lx-img img{width:100%;height:100%;object-fit:contain}",
    "html#aikm body #tab-lossorders #lxPanel .lx-name{font-weight:600;font-size:13.5px;line-height:1.35;color:var(--x-text);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
    "html#aikm body #tab-lossorders #lxPanel #lxBody .lx-ids{margin-top:3px;font-size:12px;color:var(--x-muted) !important;white-space:nowrap}",
    "html#aikm body #tab-lossorders #lxPanel #lxBody .lx-ids a{color:var(--lx-gold-d) !important;text-decoration:none;font-weight:600}",
    "html#aikm body #tab-lossorders #lxPanel .lx-acct{display:inline-block;margin-right:7px;padding:1px 7px;border-radius:6px;background:var(--lx-navy);font-size:10.5px;font-weight:700;letter-spacing:.02em;white-space:nowrap;color:var(--lx-cream);vertical-align:1px}",
    "html#aikm body #tab-lossorders #lxPanel .lx-oc{display:flex;align-items:center;gap:2px;flex-wrap:nowrap;min-width:0}",
    "html#aikm body #tab-lossorders #lxPanel #lxBody .lx-ord{display:inline-block;padding:3px 8px;border-radius:7px;background:var(--x-surface-2);border:1px solid var(--x-line);font:500 12px/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--x-text) !important;text-decoration:none;white-space:nowrap}",
    "html#aikm body #tab-lossorders #lxPanel #lxBody a.lx-ord:hover{border-color:var(--lx-gold);color:var(--lx-gold-d) !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-mini{all:unset;cursor:pointer !important;background:transparent !important;border:0 !important;box-shadow:none !important;height:auto !important;text-transform:none !important;letter-spacing:0 !important;padding:3px 7px !important;border-radius:7px !important;font:600 12px Lexend,var(--x-brand-font,inherit) !important;color:var(--lx-gold-d) !important;white-space:nowrap !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-mini:hover{background:var(--x-gold-soft) !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-ocount{font-size:12px;color:var(--x-muted);margin-bottom:5px}",
    "html#aikm body #tab-lossorders #lxPanel #lxBody td.neg b{color:var(--x-red) !important}",
    "html#aikm body #tab-lossorders #lxPanel #lxBody td.low b{color:var(--x-amber) !important}",
    "html#aikm body #tab-lossorders #lxPanel td b{font-weight:700;font-size:14px}",
    "html#aikm body #tab-lossorders #lxPanel .lx-src{margin-left:6px;padding:1px 6px;border-radius:5px;font-size:10.5px;font-weight:700;background:var(--x-surface-2);color:var(--x-muted);vertical-align:1px}",
    "html#aikm body #tab-lossorders #lxPanel #lxBody .lx-subn{display:block;margin-top:2px;font-size:12px;color:var(--x-muted) !important;font-weight:500}",
    "html#aikm body #tab-lossorders #lxPanel .lx-push{display:flex;flex-direction:column;align-items:flex-end;gap:5px}",
    "html#aikm body #tab-lossorders #lxPanel .lx-join{display:inline-flex;align-items:stretch;border-radius:9px;box-shadow:0 0 0 1px var(--x-line);overflow:hidden}",
    "html#aikm body #tab-lossorders #lxPanel .lx-join:focus-within{box-shadow:0 0 0 1px var(--lx-gold),0 0 0 4px var(--x-gold-soft)}",
    "html#aikm body #tab-lossorders #lxPanel .lx-join span{display:grid;place-items:center;padding:0 0 0 10px;background:var(--x-surface);color:var(--x-muted);font-size:13px}",
    "html#aikm body #tab-lossorders #lxPanel .lx-join input{all:unset;box-sizing:border-box !important;border:0 !important;box-shadow:none !important;outline:0 !important;border-radius:0 !important;width:70px !important;height:34px !important;padding:0 8px 0 3px !important;background:var(--x-surface) !important;color:var(--x-text) !important;font-size:14px !important;font-weight:700 !important;text-align:right !important;font-variant-numeric:tabular-nums !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-join button{all:unset;cursor:pointer !important;border:0 !important;border-radius:0 !important;box-shadow:none !important;text-transform:none !important;letter-spacing:0 !important;height:34px !important;padding:0 15px !important;background:var(--lx-navy) !important;color:var(--lx-cream) !important;font:600 13px/34px Lexend,var(--x-brand-font,inherit) !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-join button:hover{background:#1B2E4D !important}",
    "html#aikm body #tab-lossorders #lxPanel .lx-sug{font-size:12px;color:var(--x-muted);white-space:nowrap}",
    "html#aikm body #tab-lossorders #lxPanel .lx-sug b{color:var(--lx-gold-d);font-size:12px}",
    "html#aikm body #tab-lossorders #lxPanel .lx-tag{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:20px;font-size:12px;font-weight:600;line-height:1.3;text-transform:none !important;letter-spacing:0 !important;max-width:230px}",
    "html#aikm body #tab-lossorders #lxPanel .lx-tag::before{content:\"\";width:6px;height:6px;border-radius:50%;background:currentColor;flex:none}",
    "html#aikm body #tab-lossorders #lxPanel .t-ok{background:var(--x-green-soft);color:var(--x-green)}",
    "html#aikm body #tab-lossorders #lxPanel .t-warn{background:var(--x-amber-soft);color:var(--x-amber)}",
    "html#aikm body #tab-lossorders #lxPanel .t-bad{background:var(--x-red-soft);color:var(--x-red)}",
    "html#aikm body #tab-lossorders #lxPanel .t-mute{background:var(--x-surface-2);color:var(--x-muted)}",
    "html#aikm body #tab-lossorders #lxPanel td.lx-st{min-width:150px}",
    "html#aikm body #tab-lossorders #lxPanel #lxBody td.lx-empty{padding:48px 20px !important;text-align:center;color:var(--x-muted) !important;font-size:13.5px}",
    "html#aikm body #tab-lossorders #lxPanel .lx-foot{padding:12px 22px;border-top:1px solid var(--x-line);font-size:12.5px;color:var(--x-muted);background:var(--x-surface-2)}",
    "html#aikm body #tab-lossorders #lxPanel .lx-foot:empty{display:none}"
  ].join("\n");
  document.head.appendChild(css);
  setTimeout(function () { document.head.appendChild(css); }, 3000); // stay after the console theme

  var IC = {
    trend: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7l6 6 4-4 8 8"/><path d="M21 10v7h-7"/></svg>',
    list: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
    bolt: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
    box: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>',
    down: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 8-8"/><path d="M21 14V7h-7" transform="matrix(1 0 0 -1 0 21)"/></svg>',
    rupee: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h12M6 9h12M14 20 7 13h2a4 4 0 0 0 0-9"/></svg>',
    tag: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>'
  };
  /* ---------- build panel ---------- */
  function mount() {
    var tab = $("tab-lossorders"); if (!tab) return false;
    if ($("lxPanel")) return true;
    var wrap = tab.querySelector(".wrap-wide") || tab, old = wrap.querySelector(".panel");
    var p = document.createElement("div"); p.className = "panel"; p.id = "lxPanel";
    p.innerHTML =
      '<div class="lx-top"><div class="lx-title"><div class="lx-ico">' + IC.trend + '</div><div><h2>Fix loss-making products</h2>' +
      '<div class="lx-sub">Products that earned under ₹15 per order. Set a price and press Push — Amazon updates in about 15 min.' +
      '<span class="lx-help" title="A loss order earns under ₹15 (or under 10% of the order). Profit = price + buyer\'s shipping charge − product cost − courier − Amazon fees, the same maths as the price robot. Where an account is not linked or a cost is not mapped, OMS Guru\'s profit is used (marked OMS). The suggested price earns ₹20 per order and is never above MRP. Prices you push here are left alone by the price robot for 7 days.">?</span></div></div></div>' +
      '<div class="lx-seg" id="lxDays"><button type="button" data-d="1">Today</button><button type="button" class="on" data-d="7">7 days</button><button type="button" data-d="30">30 days</button><button type="button" data-d="0">All</button></div></div>' +
      '<div class="lx-kpis" id="lxKpis"></div>' +
      '<div class="lx-bar"><div class="lx-seg" id="lxView"><button type="button" class="on" data-v="fix">Ready to fix<span class="n">0</span></button><button type="button" data-v="all">All products<span class="n">0</span></button></div>' +
      '<input id="lxQ" placeholder="Search product, SKU, ASIN or order number" autocomplete="off">' +
      '<button type="button" class="lx-btn lx-ghost" id="lxOldBtn" title="Every loss order one by one, with filters and Excel export">' + IC.list + 'Order list &amp; Excel</button>' +
      '<button type="button" class="lx-btn lx-gold" id="lxPushAll">' + IC.bolt + 'Push all suggested</button></div>' +
      '<div class="lx-wrap"><table><thead><tr><th>Product</th><th>Loss orders</th><th class="num">Profit / order</th>' +
      '<th class="num">Price now</th><th class="num">New price</th><th>Status</th></tr></thead><tbody id="lxBody"></tbody></table></div>' +
      '<div class="lx-foot" id="lxMore"></div>';
    wrap.insertBefore(p, old || wrap.firstChild);
    if (old) {
      old.classList.add("lx-oldp");
      var h = old.querySelector("h2"); if (h && h.firstChild && h.firstChild.nodeType === 3) h.firstChild.textContent = "Order list ";
      var hint = old.querySelector("small.hint"); if (hint) hint.textContent = "Every loss order one by one, for checking or Excel export.";
    }
    $("lxOldBtn").addEventListener("click", function () { var on = tab.classList.toggle("lx-old-on"); this.classList.toggle("on", on);
      if (on && old) setTimeout(function () { old.scrollIntoView({ behavior: "smooth", block: "start" }); }, 30); });
    $("lxDays").addEventListener("click", function (e) { var c = e.target.closest("button"); if (!c) return; S.days = +c.dataset.d;
      [].forEach.call($("lxDays").children, function (x) { x.classList.toggle("on", x === c); }); render(true); });
    $("lxView").addEventListener("click", function (e) { var c = e.target.closest("button"); if (!c) return; S.view = c.dataset.v;
      [].forEach.call($("lxView").children, function (x) { x.classList.toggle("on", x === c); }); render(true); });
    $("lxQ").addEventListener("input", function () { S.q = this.value.trim().toLowerCase(); render(true); });
    $("lxPushAll").addEventListener("click", pushAll);
    $("lxBody").addEventListener("click", function (e) {
      var b = e.target.closest(".lx-go"); if (b) return pushOne(b.dataset.k);
      var m = e.target.closest(".lx-omore"); if (m) { S.open[m.dataset.k] = !S.open[m.dataset.k]; return render(true); }
      var c = e.target.closest(".lx-ocopy"); if (c) { var r = ROWS[c.dataset.k], txt = ((r && r.orders) || []).map(function (x) { return x.id; }).join("\n");
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { toast(((r && r.orders) || []).length + " order number(s) copied."); }, function () { window.prompt("Copy the order numbers:", txt.replace(/\n/g, ", ")); }); }
    });
    $("lxBody").addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.classList.contains("lx-np")) pushOne(e.target.dataset.k); });
    return true;
  }

  /* ---------- data ---------- */
  var ROWS = {}, LIST = [];
  function build() {
    var raw = window.omsOrdersRaw || [], cut = S.days ? (S.days === 1 ? new Date().setHours(0, 0, 0, 0) : Date.now() - S.days * 864e5) : 0;
    var g = {}, totals = { n: 0, real: 0, lost: 0 };
    totals.ours = 0;
    raw.forEach(function (o) {
      if (/cancel/i.test(o.status || "")) return;
      var t = when(o); if (cut && (!t || t < cut)) return;
      var L = isAmazon(o.channel) ? listing(o) : null, mine = ourProfit(o, L);
      // our own maths (cost mapping + Amazon fees + courier + GST) where we have it, else OMS Guru's profit
      if (mine != null ? mine >= minFor(o) : !isLoss(o)) return;
      var pr = mine != null ? mine : num(o.profit), qty = Math.max(1, num(o.qty) || 1);
      totals.n++; if (mine != null) totals.ours++; if (pr < 0) { totals.real++; totals.lost += -pr; }
      var key = (L ? L.acct + "|" + L.sku : acctName(o.channel) + "|" + (o.sku || o.productName));
      var r = g[key] || (g[key] = { key: key, name: o.productName || o.sku, sku: (L && L.sku) || o.sku || "", acct: acctName(o.channel), amazon: isAmazon(o.channel), L: L, n: 0, profit: 0, units: 0, total: 0, src: mine != null ? "ours" : "OMS" });
      r.n++; r.profit += pr; r.units += qty; r.total += num(o.total);
      var oid = String(o.channelOrderId || o.orderId || o.orderNo || "").trim();
      if (oid) (r.orders || (r.orders = [])).push({ id: oid, p: pr, t: t });
      if (!r.L && L) r.L = L;
    });
    LIST = Object.keys(g).map(function (k) {
      var r = g[k], L = r.L; r.avg = r.profit / r.n; r.qtyPer = r.units / r.n;
      (r.orders || (r.orders = [])).sort(function (a, b) { return a.p - b.p; });
      r.sug = null; r.note = "";
      if (!r.amazon) r.note = "Change on " + (/flipkart/i.test(r.key) ? "Flipkart" : /meesho/i.test(r.key) ? "Meesho" : "that channel") + " by hand";
      else if (!L) r.note = acctKey(r.key.split("|")[0]) ? "SKU not found on Amazon" : "Account not linked — change by hand";
      else if (/^unmapped/i.test(r.name || "")) r.note = "Not mapped in OMS Guru — profit may be wrong, map it first";
      else if (L.price && L.t != null) {
        // same maths as the price robot: cost + shipping charge paid by the buyer - courier - Amazon fees
        if (L.e >= S.target) r.note = "Earns ₹" + L.e + "/order at today's price — no change needed";
        else if (L.mrp && L.t > L.mrp) r.note = "Needs " + inr(L.t) + " — above MRP " + inr(L.mrp) + ". Check cost / mapping";
        else r.sug = L.t;
      }
      else if (L.price) {
        var need = S.target - r.avg;
        if (need <= 0) r.note = "Profit already at target";
        else {
          var s = Math.ceil(L.price + need / (r.qtyPer * FEE_SHARE));
          if (L.mrp && s > L.mrp) { r.sug = null; r.note = "Needs " + inr(s) + " — above MRP " + inr(L.mrp) + ". Check cost / mapping"; }
          else r.sug = s;
        }
      }
      return r;
    }).sort(function (a, b) { return a.profit - b.profit; });
    ROWS = {}; LIST.forEach(function (r) { ROWS[r.key] = r; });
    return totals;
  }

  function isQueued(r) { var q = r.L && S.req[r.L.acct + "_" + r.L.sku]; return !!(q && (q.status === "pending" || (q.status === "applied" && Date.now() - (q.appliedAt && q.appliedAt.toMillis ? q.appliedAt.toMillis() : 0) < 3 * 864e5))); }
  function statusFor(r) {
    if (!r.L) return '<span class="lx-tag t-mute">' + esc(r.note) + "</span>";
    var q = S.req[r.L.acct + "_" + r.L.sku], ms = function (ts) { return ts && ts.toMillis ? ts.toMillis() : 0; };
    if (q && q.status === "pending") return '<span class="lx-tag t-warn">Queued ' + inr(q.newPrice) + "</span>";
    if (q && q.status === "applied" && q.verified === false) return '<span class="lx-tag t-warn" title="Amazon accepted it. Checking it is live at the next sync.">Checking ' + inr(q.newPrice) + "</span>";
    if (q && q.status === "applied" && Date.now() - ms(q.verifiedAt || q.appliedAt) < 3 * 864e5) return '<span class="lx-tag t-ok">Live on Amazon ' + inr(q.newPrice) + "</span>";
    if (q && q.status === "failed" && Date.now() - ms(q.failedAt) < 3 * 864e5) return '<span class="lx-tag t-bad" title="' + esc(q.error || "") + '">Amazon refused · hover for reason</span>';
    return r.note ? '<span class="lx-tag t-mute">' + esc(r.note) + "</span>" : '<span class="lx-tag t-mute">Not changed</span>';
  }

  var MAX = 120;
  function render(force) {
    if (!mount()) return;
    var raw = window.omsOrdersRaw || [], sig = raw.length + "|" + Object.keys(lix()).length + "|" + JSON.stringify(S.req).length + "|" + S.days + "|" + S.target + "|" + S.q + "|" + JSON.stringify(S.open);
    if (!force && sig === S.lastSig) return; S.lastSig = sig;
    var t = build(), fix = LIST.filter(function (r) { return r.sug; }).length;
    $("lxKpis").innerHTML =
      kpi(t.n.toLocaleString("en-IN"), "Loss orders", "red", IC.box, "Orders that earned under ₹15 (or under 10% of the order)") +
      kpi(t.real.toLocaleString("en-IN"), "Sold below cost", t.real ? "red" : "", IC.down, "Orders with profit under ₹0") +
      kpi(inr(t.lost), "Money lost", t.lost ? "red" : "", IC.rupee, "Total loss on the orders sold below cost") +
      kpi(fix, "Prices ready to fix", "gold", IC.tag, "Amazon listings with a suggested price ready to push");
    var rows = LIST.filter(function (r) { return (S.view === "all" || r.sug || isQueued(r)) && (!S.q || (r.name + " " + r.sku + " " + (r.L ? r.L.asin : "") + " " + r.acct + " " + r.orders.map(function (x) { return x.id; }).join(" ")).toLowerCase().indexOf(S.q) > -1); });
    $("lxView").children[0].querySelector(".n").textContent = LIST.filter(function (r) { return r.sug || isQueued(r); }).length;
    $("lxView").children[1].querySelector(".n").textContent = LIST.length;
    $("lxPushAll").disabled = !fix;
    if (!raw.length) { $("lxBody").innerHTML = '<tr><td colspan="6" class="lx-empty">Waiting for OMS orders to load…</td></tr>'; $("lxMore").textContent = ""; return; }
    if (!rows.length) { $("lxBody").innerHTML = '<tr><td colspan="6" class="lx-empty">' + (LIST.length ? (S.view === "fix" && !S.q ? "No Amazon price to fix right now. Open \u201cAll products\u201d to see the rest." : "No product matches your search.") : "No loss orders in this period — nice.") + "</td></tr>"; $("lxMore").textContent = ""; return; }
    $("lxBody").innerHTML = rows.slice(0, MAX).map(function (r) {
      var L = r.L, k = esc(r.key), cls = r.avg < 0 ? "neg" : "low";
      var ids = '<span class="lx-acct">' + esc(r.acct) + "</span>" + (L && L.asin ? '<a href="https://www.amazon.in/dp/' + esc(L.asin) + '" target="_blank" rel="noopener" title="SKU ' + esc(r.sku || "—") + ' · open on Amazon">' + esc(L.asin) + "</a>" : '<span title="SKU">' + esc(r.sku || "—") + "</span>");
      var img = '<div class="lx-img">' + (L && L.img ? '<img src="' + esc(L.img) + '" alt="" loading="lazy">' : IC.box) + "</div>";
      var price = L ? "<b>" + inr(L.price) + '</b><span class="lx-subn">MRP ' + inr(L.mrp) + "</span>" + (L.e != null ? '<span class="lx-subn">earns ' + inr(L.e) + "/order</span>" : "") : '<span class="lx-subn">—</span>';
      var push = L ? '<div class="lx-push"><div class="lx-join"><span>₹</span><input type="number" min="1" step="1" class="lx-np" data-k="' + k + '" value="' + (r.sug || "") + '" placeholder="Price"><button type="button" class="lx-go" data-k="' + k + '">Push</button></div>' +
        (r.sug ? '<div class="lx-sug">Suggested <b>' + inr(r.sug) + "</b></div>" : "") + "</div>" : '<span class="lx-subn">Change by hand</span>';
      return '<tr><td><div class="lx-prod">' + img + '<div style="min-width:0"><div class="lx-name" title="' + esc(r.name) + '">' + esc(r.name) + '</div><div class="lx-ids">' + ids + "</div></div></div></td>" +
        "<td>" + ordersCell(r) + "</td>" +
        '<td class="num ' + cls + '"><b>' + inr(r.avg) + "</b>" + (r.src === "OMS" ? '<span class="lx-src" title="Profit from OMS Guru - our own maths needs a linked account and a cost mapping">OMS</span>' : "") +
          '<span class="lx-subn">' + inr(r.profit) + " total</span></td>" +
        '<td class="num">' + price + '</td><td class="num">' + push + '</td><td class="lx-st">' + statusFor(r) + "</td></tr>";
    }).join("");
    $("lxMore").textContent = rows.length > MAX ? "Showing the worst " + MAX + " of " + rows.length + " products — search to find the others." : "";
  }
  function ordUrl(r, id) { return r.amazon ? "https://sellercentral.amazon.in/orders-v3/order/" + encodeURIComponent(id) : ""; }
  function ordChip(r, x) {
    var u = ordUrl(r, x.id), tip = esc(x.id + " · profit " + inr(x.p) + (x.t ? " · " + new Date(x.t).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : ""));
    return u ? '<a class="lx-ord" href="' + u + '" target="_blank" rel="noopener" title="' + tip + ' · open in Seller Central">' + esc(x.id) + "</a>"
             : '<span class="lx-ord" title="' + tip + '">' + esc(x.id) + "</span>";
  }
  function ordersCell(r) {
    var os = r.orders || [], open = S.open[r.key], show = open ? os : os.slice(0, 1);
    return '<div class="lx-ocount"><b style="color:var(--x-text);font-size:13px">' + r.n + "</b> order" + (r.n === 1 ? "" : "s") + '</div><div class="lx-oc">' + show.map(function (x) { return ordChip(r, x); }).join("") +
      (os.length > 1 ? '<button type="button" class="lx-mini lx-omore" data-k="' + esc(r.key) + '">' + (open ? "Less" : "+" + (os.length - 1)) + "</button>" : "") +
      (os.length ? '<button type="button" class="lx-mini lx-ocopy" data-k="' + esc(r.key) + '" title="Copy all order numbers">Copy</button>' : "") + "</div>";
  }
  function kpi(v, l, c, ic, tip) { return '<div class="lx-kpi ' + (c || "") + '" title="' + esc(tip || "") + '"><i>' + (ic || "") + '</i><div style="min-width:0"><b>' + v + "</b><span>" + l + "</span></div></div>"; }

  /* ---------- push ---------- */
  function queue(r, price) {
    return db().collection("spapiPriceUpdates").doc(r.L.acct + "_" + r.L.sku).set({
      account: r.L.acct, sku: r.L.sku, asin: r.L.asin || null, oldPrice: r.L.price == null ? null : r.L.price, newPrice: price,
      status: "pending", source: "console", from: "loss-orders", requestedAt: firebase.firestore.FieldValue.serverTimestamp() });
  }
  function check(r, v) {
    if (!(v > 0)) return "Enter a valid price.";
    if (r.L.mrp && v > r.L.mrp) return "₹" + v + " is above MRP " + inr(r.L.mrp) + " — Amazon will refuse it.";
    return "";
  }
  function pushOne(key) {
    var r = ROWS[key]; if (!r || !r.L) return;
    if (!db()) return toast("Firebase not connected yet — wait a few seconds.", true);
    var inp = [].filter.call(document.querySelectorAll("#lxBody .lx-np"), function (x) { return x.dataset.k === key; })[0], v = Math.round(num(inp && inp.value) * 100) / 100;
    var bad = check(r, v); if (bad) return toast(bad, true);
    var msg = "Change Amazon price?\n\n" + r.name + "\n" + r.acct + " · SKU " + r.L.sku + "\n\n" + inr(r.L.price) + "  →  ₹" + v +
      (r.L.price && v < r.L.price ? "\n\n⚠ This LOWERS the price." : "") + "\n\nAmazon updates at the next sync (about 15 min).";
    if (!confirm(msg)) return;
    queue(r, v).then(function () { toast("Queued — Amazon updates in about 15 minutes."); }).catch(function (e) { toast("Not saved — check internet. " + (e.message || e), true); });
  }
  function pushAll() {
    if (!db()) return toast("Firebase not connected yet — wait a few seconds.", true);
    var list = LIST.filter(function (r) { var q = S.req[r.L && r.L.acct + "_" + r.L.sku]; return r.sug && !(q && q.status === "pending"); });
    if (!list.length) return toast("Nothing to push.");
    var preview = list.slice(0, 12).map(function (r) { return "• " + String(r.name).slice(0, 42) + ": " + inr(r.L.price) + " → ₹" + r.sug; }).join("\n");
    if (!confirm("Push " + list.length + " new price(s) to Amazon?\n\n" + preview + (list.length > 12 ? "\n…and " + (list.length - 12) + " more" : "") + "\n\nAll are raises and none is above MRP. Amazon updates within about 15 minutes.")) return;
    var b = db().batch();
    list.slice(0, 450).forEach(function (r) {
      b.set(db().collection("spapiPriceUpdates").doc(r.L.acct + "_" + r.L.sku), { account: r.L.acct, sku: r.L.sku, asin: r.L.asin || null,
        oldPrice: r.L.price == null ? null : r.L.price, newPrice: r.sug, status: "pending", source: "console", from: "loss-orders",
        requestedAt: firebase.firestore.FieldValue.serverTimestamp() });
    });
    b.commit().then(function () { toast(list.length + " price(s) queued — Amazon updates in about 15 minutes."); }).catch(function (e) { toast("Not saved — " + (e.message || e), true); });
  }

  /* ---------- live data (only after the tab is opened) ---------- */
  function hook() {
    if (!db()) return;
    if (!S.reqUnsub) S.reqUnsub = db().collection("spapiPriceUpdates").where("source", "==", "console").onSnapshot(function (s) {
      var m = {}; s.forEach(function (d) { m[d.id] = d.data() || {}; }); S.req = m; if (visible()) render();
    }, function (e) { console.warn("Loss tab: price requests", e); });
    if (!S.lixUnsub && !(window.__nbLIX && Object.keys(window.__nbLIX).length)) S.lixUnsub = db().collection("listingIndex").onSnapshot(function (s) {
      var m = {}; s.forEach(function (d) { m[d.id] = d.data() || {}; }); S.lix = m; if (visible()) render();
    }, function (e) { console.warn("Loss tab: listing index", e); });
  }
  function visible() { var t = $("tab-lossorders"); return t && t.offsetParent !== null; }
  function tick() { if (visible()) { mount(); hook(); render(); } }
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest('[data-tab="lossorders"]'); if (b) setTimeout(function () { hook(); render(true); }, 60); }, true);
  mount(); setInterval(tick, 4000); tick();
})();
