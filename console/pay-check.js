/* console/pay-check.js — two views inside the Payments & Claims tab (owner 26 Dec 2026: "payment reconciliation tool that helps us
   track correct payment, and lost and damaged shipment"). Loaded by the block at the END of console/pay-not-received.js (aikmPckJs) - keep it.
   1. "Payment correct?" (?tab=paycl&view=pck): paid orders where the robot (pay-recon.js checkAmounts) says ck 'less' (bank amount below
      order total - Amazon fees - tax) or 'fee' (fees above the usual fees of the same product + order value). Rows with an unusual deduction
      (k 'short') are shown here too. Staff marks: payClaims c.<order>.pc raised | got | ok (+ pcAt, pcBy, pcAmt).
   2. "Lost & damaged" (?tab=paycl&view=lost): every lost / damaged / wrong-item parcel, who pays, claim status, money got back.
      Who pays: Easy Ship + damaged buyer returns = Amazon SAFE-T (only when a refund was debited, same rule as pay-claims finalOf);
      self-ship lost / damaged = the courier, through ProShip or Lorrigo. "May be lost" = robot flag ml (30+ days, no courier update 10+ days).
      Staff marks: Amazon rows use the SAFE-T fields (st filed / won / rejected), courier rows c.<order>.lc raised | got | no (+ lcAt, lcBy, lcAmt);
      hand-added parcels lk lost | dmg | wrong; ls = small copy of the row (JSON) so a claim stays on the list after the order is 60 days old.
   Data = window.aikmPayApi (shared, 0 extra reads); 1 write per action (bulk = 1 write). No buyer details are stored. */
(function () {
  if (window.__aikmPck) return; window.__aikmPck = 1;
  var DAY = 864e5, PAGE = 40, $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var rs = function (v) { return "₹" + Math.round(Number(v) || 0).toLocaleString("en-IN"); };
  var fmtD = function (t) { return t ? new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—"; };
  var api = function () { return window.aikmPayApi; };
  function toast(m, bad) { if (typeof spToast === "function") spToast(m, bad); }
  function me() { try { var u = firebase.auth && firebase.auth().currentUser; return u && u.email ? u.email.split("@")[0] : ""; } catch (e) { return ""; } }
  function acctOf(k) { return api().ACC.find(function (a) { return a[0] === k; }) || [k, k || "?", "#14213D"]; }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }

  var V = {
    pck: { tiles: [["todo", "Raise a case", "#B42318", "Amazon paid less"], ["raised", "Case raised", "#5B3E9E", "waiting for Amazon"], ["done", "Solved", "#1E7A4B", "money got or checked"], ["ok", "Correct payment", "#1E7A4B", "amount matches"]],
      head: ["Order", "Product", "Buyer paid", "Amazon took", "Should get", "We got", "Short by", ""], tile: "todo", kinds: [["", "All"], ["less", "Less money"], ["fee", "Fee too high"], ["ded", "Extra cut"]] },
    lost: { tiles: [["todo", "Claim now", "#B42318", "ask for the money"], ["maybe", "May be lost", "#A86A12", "ask the courier"], ["raised", "Claim raised", "#5B3E9E", "waiting for reply"], ["got", "Money received", "#1E7A4B", "claim paid"], ["closed", "Closed", "#8B909B", "rejected or no loss"]],
      head: ["Order", "Product", "What happened", "Courier", "Our loss", "Who pays", "Status", ""], tile: "todo", kinds: [["", "All"], ["lost", "Lost"], ["dmg", "Damaged"], ["wrong", "Wrong / missing item"]] }
  };
  var KIND = { lost: ["Lost", "bad"], dmg: ["Damaged", "warn"], wrong: ["Wrong / missing item", "warn"], maybe: ["May be lost", "warn"] };
  var S = { mode: "", acct: "all", data: {}, all: { pck: [], lost: [] }, ok: 0, okAmt: 0, chk: 0, hold: [], old: 0, tile: { pck: "todo", lost: "todo" }, kind: "", q: "", sel: new Set(), list: [], shown: 0 };

  /* ───── data ───── */
  function accts() { return S.acct === "all" ? api().ACC.map(function (a) { return a[0]; }) : [S.acct]; }
  function mkOf(o) { return api().cl().c[o] || {}; }
  function kindOf(r, c) {                               // lost / dmg / wrong / maybe / ""
    if (c.lk) return c.lk;
    var ret = api().ret(), L = (ret.log || {})[r.o] || r.rl, why = L ? String(L[3] || "") : "", rto = L && (L[5] === 1 || /^UND/i.test(why)), rec = (ret.rto || {})[r.o] || {};
    if (L && !rto && /SWITCHEROO|wrong product|MISSING_PARTS|incomplete/i.test(why)) return "wrong";
    if (L && ((+L[2] || 0) > 0 || (!rto && /DEFECTIVE|DAMAGED_BY_CARRIER|broken|damaged/i.test(why)))) return "dmg";
    if (rec.cond === "bad" || c.st === "dmg" || c.st === "dmgfiled") return "dmg";
    if (r.et === "lost" && !r.ok && !L && !rec.r) return /damag/i.test(r.sx || r.ss || "") ? "dmg" : "lost";
    if (r.ml && !r.ok && !L && !rec.r) return "maybe";
    return c.lc && !L && !rec.r ? "lost" : "";
  }
  function lostRow(r, acct) {
    var c = mkOf(r.o), k = kindOf(r, c); if (!k) return null;
    var f = api().final(r), rto = r.et === "rto" || r.ss === "rto_delivered" || r.et === "way";
    var amz = r.e || ((k === "dmg" || k === "wrong") && !rto && r.et !== "lost" && r.rf), who = amz ? "amz" : "cour";
    var x = { r: r, acct: acct, c: c, k: k, who: who, amt: r.rf || r.v || 0, at: c.lkAt || r.ea || r.lu || r.rd || r.p, g: "todo", note: "", left: null };
    if (f.k === "won" || c.st === "won" || c.lc === "got") { x.g = "got"; x.got = c.lcAmt != null ? c.lcAmt : r.k === "won" ? r.am : null; }
    else if (c.lc === "no" || c.st === "rejected") { x.g = "closed"; x.note = "Claim rejected"; }
    else if (c.st === "skip" || c.st === "back") { x.g = "closed"; x.note = c.st === "back" ? "Item found / came back" : "Not a claim"; }
    else if (c.lc === "raised" || c.st === "filed" || c.st === "dmgfiled") x.g = "raised";
    else if (r.am > 0 && !r.rf) { x.g = "closed"; x.note = "No loss · Amazon paid " + rs(r.am); }
    else if (k === "maybe") x.g = "maybe";
    else if (amz && !r.rf) { x.g = "closed"; x.note = "No refund cut from us · SAFE-T not possible"; }
    else if (amz && f.k === "missed") { x.g = "closed"; x.note = "SAFE-T date is over"; }
    else if (amz && f.k === "auto") { x.g = "raised"; x.note = "Amazon pays by itself by " + fmtD(f.au); }
    else if (amz) x.left = f.left;
    return x;
  }
  function payRow(r, acct) {
    var c = mkOf(r.o), ded = !r.ck || r.ck === 1 ? (r.k === "short" && api().final(r).k === "short" ? -(r.x || 0) : 0) : 0, k = r.ck === "less" || r.ck === "fee" ? r.ck : ded > 0 ? "ded" : "";
    if (!k || r.rf) return null;
    return { r: r, acct: acct, c: c, k: k, amt: k === "ded" ? ded : r.g, at: r.dep || r.p, g: c.pc === "raised" || (c.case && !c.pc) ? "raised" : c.pc ? "done" : "todo" };
  }
  function build() {
    var L = [], P = [], seen = {}; S.ok = S.okAmt = S.chk = S.old = 0; S.hold = [];
    accts().forEach(function (a) {
      var d = S.data[a]; if (!d) return; if (d.meta && !(d.meta.v >= 11)) S.old++; if (d.meta && d.meta.stats && d.meta.stats.pcHold) S.hold.push(acctOf(a)[1]);
      (d.rows || []).forEach(function (r) {
        seen[r.o] = 1; var x = lostRow(r, a), y = payRow(r, a); if (x) L.push(x); if (y) P.push(y);
        if (r.ck) S.chk++; if (r.ck === 1 && !y && !r.rf) { S.ok++; S.okAmt += r.am || 0; }
      });
    });
    /* claims older than 60 days: shown from the small copy saved with the claim */
    var C = api().cl().c; Object.keys(C).forEach(function (o) {
      if (seen[o] || !C[o] || !C[o].ls) return; var s; try { s = JSON.parse(C[o].ls); } catch (e) { return; }
      if (S.acct !== "all" && s.acct !== S.acct) return; s.o = o; var x = lostRow(s, s.acct); if (x) L.push(x);
    });
    S.all = { pck: P, lost: L };
  }
  function load(force) {
    var P = api(); if ($("pkRows")) $("pkRows").innerHTML = '<tr><td colspan="9"><div class="pk-more">Loading…</div></td></tr>';
    return Promise.all([P.loadClaims(force)].concat(P.ACC.map(function (a) { return P.loadAcct(a[0], force); }))).then(function (res) { res.slice(1).forEach(function (d, i) { S.data[P.ACC[i][0]] = d; }); build(); render(); });
  }
  function filtered() {
    var q = S.q, t = S.tile[S.mode];
    return S.all[S.mode].filter(function (x) {
      return x.g === t && (!S.kind || x.k === S.kind || (S.kind === "lost" && x.k === "maybe")) && (!q || (x.r.o + " " + x.r.n + " " + x.r.a + " " + (x.r.aw || "") + " " + (x.r.cr || "")).toLowerCase().indexOf(q) >= 0);
    }).sort(function (a, b) { return S.mode === "pck" ? b.amt - a.amt : ((a.left == null ? 999 : a.left) - (b.left == null ? 999 : b.left)) || (a.at - b.at); });
  }

  /* ───── words staff copy ───── */
  function agg(r) { return r.ag === "L" ? "Lorrigo" : "ProShip"; }
  function group(list, f) { var by = {}; list.forEach(function (x) { var k = f(x); (by[k] = by[k] || []).push(x); }); return by; }
  function payText(list) {
    var by = group(list, function (x) { return x.acct; });
    return Object.keys(by).map(function (a) {
      var L = by[a];
      return "Account: " + acctOf(a)[1] + "\nSubject: Order payment is less than it should be\n\nHello Seller Support,\nPlease check the payment of " + (L.length > 1 ? "these " + L.length + " orders" : "this order") + " and pay the difference, or explain the deduction.\n\n" +
        L.map(function (x) { var r = x.r; return "Order " + r.o + ": order value " + rs(r.v) + ", " + (x.k === "less" ? "expected about " + rs(r.ex) + " after your fees and tax, received " + rs(r.am) + ", short by " + rs(x.amt) : x.k === "fee" ? "fee charged " + rs(r.fe && r.fe[0]) + ", usual fee on this product " + rs(r.uf) + ", extra " + rs(x.amt) : "extra deduction " + rs(x.amt) + " (" + (r.xd || []).join(", ") + ")"); }).join("\n") +
        "\n\nTotal: " + rs(L.reduce(function (s, x) { return s + x.amt; }, 0)) + "\nThank you.";
    }).join("\n\n────────\n\n");
  }
  function lostText(list) {
    var by = group(list, function (x) { return x.who === "amz" ? "a|" + x.r.o : "c|" + agg(x.r); });
    return Object.keys(by).map(function (k) {
      var L = by[k];
      if (k[0] === "a") { var x = L[0], r = x.r;
        return "Account: " + acctOf(x.acct)[1] + "\nOrder ID: " + r.o + "\n\n" + (x.k === "lost" ? "The parcel was lost in transit with Amazon Easy Ship." : x.k === "wrong" ? "The buyer returned a wrong or incomplete item." : "The item reached us damaged.") + "\nA refund of " + rs(r.rf) + " was debited from us" + (r.rd ? " on " + fmtD(r.rd) : "") + ".\nPlease reimburse " + rs(x.amt) + " under SAFE-T."; }
      var may = L.every(function (x) { return x.k === "maybe"; }), n = L.length;
      return "To: " + k.slice(2) + " support\nSubject: " + (may ? "No update on " + plural(n, "shipment") : "Claim for " + plural(n, "lost / damaged shipment")) + "\n\nHello,\n" +
        (may ? "These shipments are not delivered and have had no tracking update for a long time. Please share the current status. If a shipment is lost, please mark it lost and start the claim." : "These shipments were lost or damaged with the courier. Please approve the claim and credit the amount.") + "\n\n" +
        L.map(function (x) { return "AWB " + (x.r.aw || "—") + " · " + (x.r.cr || "courier") + " · order " + x.r.o + " · " + (x.k === "maybe" ? "booked " + fmtD(x.r.bk) + ", last update " + fmtD(x.r.lu) : KIND[x.k][0].toLowerCase()) + " · " + rs(x.amt); }).join("\n") +
        "\n\nTotal value: " + rs(L.reduce(function (s, x) { return s + x.amt; }, 0)) + "\nThank you.";
    }).join("\n\n────────\n\n");
  }
  function copy(t, msg) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast(msg || "✓ Copied"); }).catch(function () { prompt("Copy this text:", t); }); }

  /* ───── save ───── */
  function small(x) { var r = x.r, o = { acct: x.acct }; ["p", "e", "v", "n", "a", "q", "cr", "aw", "ss", "et", "ea", "rf", "rd", "ag", "sx", "k", "ml", "bk", "lu", "am"].forEach(function (k) { if (r[k] != null && r[k] !== "") o[k] = r[k]; }); return JSON.stringify(o); }
  function save(list, f, msg) {
    var p = {}; list.forEach(function (x) { p[x.r.o] = f(x); }); api().saveClaims(p, msg); S.sel.clear(); setTimeout(function () { build(); render(); }, 30);
  }
  function raise(list) {
    if (!list.length) return; var now = Date.now(), by = me();
    if (S.mode === "pck") { copy(payText(list)); return save(list, function () { return { pc: "raised", pcAt: now, pcBy: by }; }, "✓ Text copied · " + plural(list.length, "case") + " marked raised"); }
    copy(lostText(list)); var may = list.filter(function (x) { return x.k === "maybe"; }), cl = list.filter(function (x) { return x.k !== "maybe"; });
    if (!cl.length) return toast("✓ Message copied · send it to the courier");
    save(cl, function (x) { return x.who === "amz" ? { st: x.k === "lost" ? "filed" : "dmgfiled", at: now, by: by, ls: small(x), lk: x.k, lkAt: x.at } : { lc: "raised", lcAt: now, lcBy: by, ls: small(x), lk: x.k, lkAt: x.at }; }, "✓ Text copied · " + plural(cl.length, "claim") + " marked raised" + (may.length ? " · " + may.length + " only asked" : ""));
  }
  function solved(list, how, amt) {
    var now = Date.now(), by = me(), each = function (x) { return list.length === 1 && amt != null ? amt : x.amt; };
    save(list, function (x) {
      if (S.mode === "pck") return { pc: how, pcAt: now, pcBy: by, pcAmt: how === "got" ? each(x) : 0 };
      var d = x.who === "amz" ? { st: how === "got" ? "won" : "rejected", at: now, by: by } : { lc: how === "got" ? "got" : "no", lcAt: now, lcBy: by }; d.lcAmt = how === "got" ? each(x) : 0; d.ls = small(x); d.lk = x.k; d.lkAt = x.at; return d;
    }, "✓ Saved");
  }

  /* ───── small window ───── */
  function win(h) { shut(); document.body.insertAdjacentHTML("beforeend", '<div id="pkWin"><div class="bx" role="dialog" aria-modal="true">' + h + "</div></div>"); var w = $("pkWin"); w.onclick = function (e) { if (e.target === w || e.target.closest("[data-x]")) shut(); }; return w; }
  function shut() { var w = $("pkWin"); if (w) w.remove(); }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") shut(); });
  function answerWin(list) {
    var one = list.length === 1, tot = list.reduce(function (s, x) { return s + x.amt; }, 0);
    var w = win("<h3>What was the answer?</h3><p>" + (one ? "Order " + esc(list[0].r.o) : plural(list.length, "order")) + " · " + rs(tot) + "</p>" + (one ? '<label>Money received (₹)<input id="pkAmt" type="number" min="0" value="' + Math.round(tot) + '"></label>' : "") +
      '<div class="ft"><button class="pk-btn" data-x>Cancel</button><button class="pk-btn" data-r="no">' + (S.mode === "pck" ? "Amount was correct" : "Claim rejected") + '</button><button class="pk-btn pri" data-r="got">Money received</button></div>');
    w.querySelectorAll("[data-r]").forEach(function (b) { b.onclick = function () {
      var a = one ? parseFloat($("pkAmt").value) : null; if (b.dataset.r === "got" && one && !(a > 0)) return toast("Enter the money received", true); shut(); solved(list, b.dataset.r === "got" ? "got" : S.mode === "pck" ? "ok" : "no", a); }; });
  }
  function addWin(pre) {
    var w = win('<h3>Add a lost or damaged parcel</h3><p>For a parcel the courier has not marked yet.</p><label>Order ID or AWB<input id="pkId" value="' + esc(pre || "") + '" placeholder="Type or scan here"></label><div class="ks" id="pkKs"><button data-k="lost" class="on">Lost</button><button data-k="dmg">Damaged</button><button data-k="wrong">Wrong / missing item</button></div><div id="pkErr" class="er"></div><div class="ft"><button class="pk-btn" data-x>Cancel</button><button class="pk-btn pri" id="pkAddGo">Add to claims</button></div>'), k = "lost";
    $("pkId").focus();
    $("pkKs").onclick = function (e) { var b = e.target.closest("[data-k]"); if (!b) return; k = b.dataset.k; $("pkKs").querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); }); };
    var go = function () {
      var q = $("pkId").value.trim().toLowerCase(), hit = null; if (!q) return; $("pkErr").textContent = "";
      Object.keys(S.data).some(function (a) { return (S.data[a].rows || []).some(function (r) { if (r.o === q || (r.aw && String(r.aw).toLowerCase() === q)) { hit = { r: r, acct: a, k: k, amt: r.rf || r.v, at: Date.now() }; return true; } return false; }); });
      if (!hit) { $("pkErr").textContent = "Not found in shipped orders of the last 60 days. Check the number."; return; }
      shut(); S.tile.lost = "todo"; save([hit], function (x) { return { lk: k, lkAt: Date.now(), lkBy: me(), ls: small(x) }; }, "✓ Added");
      setTimeout(function () { var x = S.all.lost.find(function (y) { return y.r.o === hit.r.o; }); if (x && x.g !== S.tile.lost) { S.tile.lost = x.g; render(); if (x.note) toast(x.note); } }, 60);
    };
    $("pkAddGo").onclick = go; $("pkId").onkeydown = function (e) { if (e.key === "Enter") go(); };
  }

  /* ───── draw ───── */
  function pill(t, c) { return '<span class="pill p-' + c + '">' + esc(t) + "</span>"; }
  function ordCell(x) { var a = acctOf(x.acct); return '<td><div class="mono">' + esc(x.r.o) + '</div><div class="sub">' + esc(a[1]) + " · " + (x.r.e ? "Easy Ship" : "Self-ship") + "</div></td>"; }
  function prodCell(x) { return '<td><div class="nm">' + esc(x.r.n || "—") + '</div><div class="sub">' + (x.r.q > 1 ? "Qty " + x.r.q + " · " : "") + "ordered " + fmtD(x.r.p) + "</div></td>"; }
  function act(x) {
    if (x.g === "todo") return '<button class="pk-act p" data-a="raise">' + (S.mode === "pck" ? "Raise case" : "Raise claim") + "</button>";
    if (x.g === "maybe") return '<div class="two"><button class="pk-act p" data-a="raise">Ask courier</button><button class="pk-act" data-a="mark">It is lost</button></div>';
    if (x.g === "raised") return '<div class="two"><button class="pk-act p" data-a="ans">Got answer</button><button class="pk-act" data-a="text">Copy text</button></div>';
    return "";
  }
  function rowHtml(x) {
    var r = x.r, on = S.sel.has(r.o), h = '<tr data-id="' + esc(r.o) + '" class="' + (on ? "sel" : "") + '"><td><input type="checkbox" class="cb" data-cb aria-label="Select order"' + (on ? " checked" : "") + "></td>" + ordCell(x) + prodCell(x);
    if (S.mode === "pck") {
      var fe = r.fe || [0, 0, 0], ded = x.k === "ded", took = ded ? r.v - r.am : fe[0] + fe[1] + fe[2];
      h += '<td class="r">' + rs(r.v) + '</td><td class="r">' + rs(took) + '<div class="sub">' + (ded ? "fees and extra cut" : x.k === "fee" ? "usual fee " + rs(r.uf) : "fees and tax") + '</div></td><td class="r">' + rs((r.am || 0) + x.amt) + '</td><td class="r">' + rs(r.am) + '<div class="sub">' + fmtD(r.dep) + '</div></td><td class="r"><b class="neg">' + rs(x.amt) + '</b><div class="sub">' + (x.g === "raised" ? "case raised " + fmtD(x.c.pcAt || x.c.case) : x.g === "done" ? (x.c.pc === "got" ? "got " + rs(x.c.pcAmt) : "amount was correct") : x.k === "less" ? "less money" : x.k === "fee" ? "fee too high" : esc((r.xd || [])[0] || "extra cut")) + "</div></td>";
    } else {
      var K = KIND[x.k], d = Math.max(0, Math.floor((Date.now() - (x.k === "maybe" ? r.lu : x.at)) / DAY));
      h += "<td>" + pill(K[0], K[1]) + '<div class="sub">' + (x.k === "maybe" ? "no update for " + plural(d, "day") : fmtD(x.at) + " · " + (d ? plural(d, "day") + " ago" : "today")) + "</div></td>" +
        "<td>" + esc(r.cr || "—") + '<div class="sub mono">' + esc(r.aw || "") + '</div></td><td class="r"><b>' + rs(x.amt) + "</b></td>" +
        "<td><b>" + (x.who === "amz" ? "Amazon" : esc(agg(r))) + '</b><div class="sub">' + (x.who === "amz" ? "SAFE-T claim" : "courier claim") + "</div></td><td>" +
        (x.g === "todo" ? (x.left != null ? pill(plural(Math.max(0, x.left), "day") + " left", x.left <= 5 ? "bad" : "warn") : pill("Not claimed", "bad")) : x.g === "maybe" ? pill("Not delivered", "warn") + '<div class="sub">sent ' + fmtD(r.bk) + "</div>" : x.g === "raised" ? (x.note ? '<span class="sub">' + esc(x.note) + "</span>" : pill("Raised " + fmtD(x.c.lcAt || x.c.at), "pu")) : x.g === "got" ? pill(x.got != null ? "Got " + rs(x.got) : "Paid", "ok") : '<span class="sub">' + esc(x.note) + "</span>") + "</td>";
    }
    return h + "<td>" + act(x) + "</td></tr>";
  }
  function hero() {
    var A = S.all[S.mode], sum = function (g) { return A.filter(function (x) { return g.indexOf(x.g) >= 0; }).reduce(function (s, x) { return s + x.amt; }, 0); }, n = function (g) { return A.filter(function (x) { return x.g === g; }).length; };
    var got = A.filter(function (x) { return x.g === "got" || (x.g === "done" && x.c.pc === "got"); }).reduce(function (s, x) { return s + (S.mode === "pck" ? +x.c.pcAmt || 0 : x.got != null ? +x.got : 0); }, 0);
    $("pkHero").innerHTML = "<div><b>" + (S.mode === "pck" ? "Did Amazon pay the correct amount?" : "Lost and damaged parcels") + "</b><p>" + (S.mode === "pck" ? "Buyer paid − Amazon fees − tax = money we should get. The tool checks paid orders once a day." : "Every parcel that was lost, damaged or came back wrong, and who has to pay us.") + '</p></div><div class="ms"><div><i>To ' + (S.mode === "pck" ? "ask" : "claim") + '</i><span class="g">' + rs(sum(["todo"])) + "</span></div><div><i>Waiting for reply</i><span>" + rs(sum(["raised"])) + "</span></div><div><i>Received back</i><span>" + rs(got) + "</span></div></div>";
    var w = []; if (S.mode === "pck" && S.old) w.push("The first check runs with the next Amazon robot run. Until then this list is not complete.");
    if (S.mode === "pck" && S.hold.length) w.push("Too many orders of " + S.hold.join(", ") + " looked wrong, so they are hidden until the check is corrected. Tell Prabhat.");
    $("pkNote").textContent = w.join(" "); $("pkNote").style.display = w.length ? "" : "none";
    [["pck", "pkCntP"], ["lost", "pkCntL"]].forEach(function (m) { var c = S.all[m[0]].filter(function (x) { return x.g === "todo"; }).length, e = $(m[1]); if (e) { e.textContent = c; e.style.display = c ? "" : "none"; } });
    $("pkTiles").innerHTML = V[S.mode].tiles.map(function (t) { var ok = t[0] === "ok", c = ok ? S.ok : n(t[0]), a = ok ? S.okAmt : t[0] === "got" ? got : sum([t[0]]);
      return "<" + (ok ? 'div class="pk-t st"' : 'button class="pk-t' + (S.tile[S.mode] === t[0] ? " on" : "") + '" data-t="' + t[0] + '"') + '><div class="l"><span class="d" style="background:' + t[2] + '"></span>' + t[1] + '</div><div class="n">' + c.toLocaleString("en-IN") + '</div><div class="s">' + rs(a) + " · " + t[3] + "</div></" + (ok ? "div>" : "button>"); }).join("");
    $("pkTiles").style.gridTemplateColumns = "repeat(" + V[S.mode].tiles.length + ",1fr)";
  }
  function render() {
    if (!$("pkRows") || !S.mode) return; hero();
    $("pkKinds").innerHTML = V[S.mode].kinds.map(function (k) { return '<button class="pk-chip' + (S.kind === k[0] ? " on" : "") + '" data-k="' + k[0] + '">' + k[1] + "</button>"; }).join("");
    $("pkAcct").innerHTML = '<option value="all">All accounts</option>' + api().ACC.map(function (a) { return '<option value="' + a[0] + '"' + (S.acct === a[0] ? " selected" : "") + ">" + esc(a[1]) + "</option>"; }).join("");
    $("pkAdd").style.display = S.mode === "lost" ? "" : "none";
    $("pkHead").innerHTML = '<th style="width:34px"><input type="checkbox" class="cb" id="pkAll" aria-label="Select all"></th>' + V[S.mode].head.map(function (h) { return "<th" + (/paid|took|Should|got|Short|loss/.test(h) ? ' class="r"' : "") + ">" + h + "</th>"; }).join("");
    $("pkAll").onchange = function (e) { S.list.forEach(function (x) { e.target.checked ? S.sel.add(x.r.o) : S.sel.delete(x.r.o); }); $("pkRows").querySelectorAll("tr[data-id]").forEach(function (tr) { var on = S.sel.has(tr.dataset.id); tr.classList.toggle("sel", on); tr.querySelector("[data-cb]").checked = on; }); syncSel(); };
    S.list = filtered(); S.shown = 0; $("pkRows").innerHTML = ""; $("pkMore").textContent = "";
    if (!S.list.length) $("pkRows").innerHTML = '<tr><td colspan="9"><div class="pk-empty"><b>Nothing here</b>' + (S.q || S.kind ? "Clear the search or choose All." : S.tile[S.mode] === "todo" ? "No open work in this list." : "Choose another box above.") + "</div></td></tr>"; else more();
    syncSel();
  }
  function more() { var nx = S.list.slice(S.shown, S.shown + PAGE); if (!nx.length) return; $("pkRows").insertAdjacentHTML("beforeend", nx.map(rowHtml).join("")); S.shown += nx.length; var l = S.list.length - S.shown; $("pkMore").textContent = l > 0 ? l + " more below" : "All " + S.list.length + " shown"; }
  function selRows() { return S.list.filter(function (x) { return S.sel.has(x.r.o); }); }
  function syncSel() {
    var s = selRows(), t = S.tile[S.mode]; $("pkBulk").classList.toggle("on", s.length > 0);
    $("pkBN").textContent = s.length + " selected · " + rs(s.reduce(function (a, x) { return a + x.amt; }, 0));
    $("pkBGo").style.display = t === "todo" || t === "maybe" ? "" : "none"; $("pkBGo").textContent = t === "maybe" ? "Copy message for courier" : "Copy text and mark raised"; $("pkBAns").style.display = t === "raised" ? "" : "none";
    var a = $("pkAll"); if (a) { a.checked = s.length > 0 && s.length === S.list.length; a.indeterminate = s.length > 0 && s.length < S.list.length; }
  }
  function csv(list) {
    var q = function (v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }, P = S.mode === "pck", tl = function (g) { return V[S.mode].tiles.find(function (t) { return t[0] === g; })[1]; };
    var H = P ? ["Account", "Order ID", "Product", "Buyer paid", "Should get", "We got", "Short by", "Problem", "Paid on", "Status", "Money got back"] : ["Account", "Order ID", "Product", "What happened", "Date", "Courier", "AWB", "Loss", "Who pays", "Status", "Money got back", "Note"];
    var L = list.map(function (x) { var r = x.r; return (P ? [acctOf(x.acct)[1], r.o, r.n, r.v, Math.round((r.am || 0) + x.amt), r.am, x.amt, V.pck.kinds.find(function (k) { return k[0] === x.k; })[1], fmtD(r.dep), tl(x.g), x.c.pcAmt || ""] : [acctOf(x.acct)[1], r.o, r.n, KIND[x.k][0], fmtD(x.at), r.cr, r.aw, x.amt, x.who === "amz" ? "Amazon SAFE-T" : agg(r), tl(x.g), x.got || "", x.note]).map(q).join(","); });
    var u = URL.createObjectURL(new Blob(["\ufeff" + [H.join(",")].concat(L).join("\n")], { type: "text/csv" })), a = document.createElement("a"); a.href = u; a.download = (P ? "Payment_check_" : "Lost_and_damaged_") + new Date().toISOString().slice(0, 10) + ".csv"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
  }

  var R = "#pckRoot ", css = "#pckRoot{display:none}#pcRoot.pck-on>*:not(.rn-sw):not(#pckRoot):not(.pc-top){display:none!important}#pcRoot.pck-on .pc-top>*:not(.rn-sw){display:none!important}#pcRoot.pck-on #pckRoot{display:block}body.pck-open #pcBulk{display:none!important}#pcRoot .rn-sw{flex-wrap:wrap}" +
    R + ".pk-card{background:#fff;border:1px solid #E7E1D3;border-radius:16px;overflow:hidden;font:13px/1.45 Inter,sans-serif;color:#14213D}" +
    R + ".pk-hero{display:flex;align-items:center;gap:24px;padding:16px 18px;background:#0F1E35;color:#fff;flex-wrap:wrap}" + R + ".pk-hero b{font:600 16px Lexend,sans-serif}" + R + ".pk-hero p{margin:3px 0 0;font-size:12.5px;color:#C9D0DC;max-width:560px}" + R + ".ms{margin-left:auto;display:flex;gap:28px}" + R + ".ms i{display:block;font-style:normal;font-size:11.5px;color:#C9D0DC}" + R + ".ms span{font:600 21px Lexend,sans-serif}" + R + ".ms .g{color:#F3DFA9}" +
    R + ".pk-note{padding:9px 18px;background:#FBF1DF;color:#7A4B08;font-size:12.5px;font-weight:500}" +
    R + ".pk-tiles{display:grid;gap:8px;padding:12px 16px;border-bottom:1px solid #F0ECE2}" + R + ".pk-t{all:unset;box-sizing:border-box;cursor:pointer;border:1px solid #E7E1D3;background:#FBF9F4;border-radius:10px;padding:9px 12px;min-width:0}" + R + ".pk-t.on{border-color:#C9A24B;background:#F6EEDB}" + R + ".pk-t.st{cursor:default;background:#F1F7F3;border-color:#D5E8DC}" + R + ".pk-t .l{display:flex;align-items:center;gap:7px;font-size:12.5px;font-weight:600;color:#4A5468}" + R + ".pk-t .d{width:7px;height:7px;border-radius:50%;flex:none}" + R + ".pk-t .n{font:600 21px Lexend,sans-serif;margin-top:3px}" + R + ".pk-t .s{font-size:11.5px;color:#6B7280}" +
    R + ".pk-tools{display:flex;align-items:center;gap:8px;padding:11px 16px;border-bottom:1px solid #F0ECE2;flex-wrap:wrap}" + R + ".pk-in{border:1px solid #E7E1D3;border-radius:9px;padding:8px 11px;font:13px Inter,sans-serif;background:#fff;color:#14213D}" + R + "#pkQ{width:240px}" + R + ".pk-chip{all:unset;cursor:pointer;border:1px solid #E7E1D3;border-radius:8px;padding:7px 11px;font-size:12px;font-weight:500;color:#4A5468}" + R + ".pk-chip.on{background:#0F1E35;border-color:#0F1E35;color:#fff}" +
    ".pk-btn{all:unset;cursor:pointer;border-radius:9px;padding:8px 13px;font:600 12.5px Inter,sans-serif;border:1px solid #E7E1D3;background:#fff;color:#0F1E35;white-space:nowrap}.pk-btn:hover{border-color:#C9A24B}.pk-btn.pri{background:#0F1E35;border-color:#0F1E35;color:#fff}.pk-btn.gold{background:#F6EEDB;border-color:#E6D3A3}#pckRoot button:focus-visible,#pkWin button:focus-visible{outline:2px solid #C9A24B;outline-offset:2px}" +
    R + ".pk-bulk{display:none;align-items:center;gap:8px;padding:9px 16px;background:#F6EEDB;border-bottom:1px solid #EBDDBA;font-weight:600}" + R + ".pk-bulk.on{display:flex}" + R + ".pk-scroll{max-height:calc(100vh - 300px);min-height:280px;overflow:auto}" +
    R + "table{width:100%;border-collapse:separate;border-spacing:0;font-size:13px}" + R + "th{position:sticky;top:0;z-index:2;background:#FBF9F4;text-align:left;font:600 12px Inter,sans-serif;color:#6B7280;padding:10px 12px;border-bottom:1px solid #E7E1D3;white-space:nowrap;text-transform:none;letter-spacing:0}" + R + "tbody tr{opacity:1!important;transform:none!important;cursor:default}" + R + "td{padding:11px 12px;border-bottom:1px solid #F0ECE2;vertical-align:middle;background:#fff}" + R + "tr.sel td{background:#FDFAF1}" + R + "th.r," + R + "td.r{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}" + R + ".cb{width:16px;height:16px;accent-color:#0F1E35;cursor:pointer;margin:0}" +
    R + ".mono{font:12px ui-monospace,Menlo,monospace;color:#14213D;white-space:nowrap}" + R + ".sub{font-size:11.5px;color:#6B7280;margin-top:2px}" + R + ".nm{font-weight:500;line-height:1.35;max-width:270px}" + R + ".neg{color:#B42318}" + R + ".pill{display:inline-flex;border-radius:7px;padding:2px 9px;font-size:12px;font-weight:600;white-space:nowrap}" + R + ".p-bad{background:#FCECEA;color:#B42318}" + R + ".p-warn{background:#FBF1DF;color:#8A5208}" + R + ".p-ok{background:#E6F3EC;color:#1E7A4B}" + R + ".p-pu{background:#EFEAF8;color:#5B3E9E}" +
    R + ".pk-act{all:unset;cursor:pointer;border:1px solid #E7E1D3;border-radius:8px;padding:6px 11px;font-size:12px;font-weight:600;color:#0F1E35;background:#fff;white-space:nowrap}" + R + ".pk-act.p{background:#0F1E35;color:#fff;border-color:#0F1E35}" + R + ".two{display:flex;gap:6px}" + R + ".pk-more{padding:14px;text-align:center;color:#6B7280;font-size:12px}" + R + ".pk-empty{padding:50px 20px;text-align:center;color:#4A5468}" + R + ".pk-empty b{display:block;font:600 15px Lexend,sans-serif;color:#14213D;margin-bottom:4px}" +
    "#pkWin{position:fixed;inset:0;z-index:1500;background:rgba(15,30,53,.45);display:flex;align-items:center;justify-content:center;padding:16px;font:13px/1.45 Inter,sans-serif;color:#14213D}#pkWin .bx{background:#fff;border-radius:16px;padding:22px;width:min(440px,100%);box-sizing:border-box}#pkWin h3{font:600 17px Lexend,sans-serif;margin:0}#pkWin p{margin:4px 0 16px;color:#4A5468}#pkWin label{display:block;font-weight:600}#pkWin input{display:block;width:100%;box-sizing:border-box;margin-top:6px;border:1px solid #D9D2C2;border-radius:9px;padding:10px 12px;font:15px Inter,sans-serif}#pkWin .ks{display:flex;gap:6px;margin-top:12px;flex-wrap:wrap}#pkWin .ks button{all:unset;cursor:pointer;border:1px solid #E7E1D3;border-radius:8px;padding:7px 12px;font-weight:500}#pkWin .ks .on{background:#0F1E35;color:#fff;border-color:#0F1E35}#pkWin .er{color:#B42318;margin-top:10px}#pkWin .ft{display:flex;gap:8px;justify-content:flex-end;margin-top:20px;flex-wrap:wrap}" +
    "@media(max-width:900px){" + R + ".pk-tiles{grid-template-columns:repeat(2,1fr)!important}" + R + ".ms{margin-left:0;gap:18px;flex-wrap:wrap}" + R + "#pkQ{width:100%}" + R + ".nm{min-width:180px}}";

  /* ───── shell ───── */
  function mount() {
    var root = $("pcRoot"), sw = root && root.querySelector(".rn-sw"); if (!sw || !sw.querySelector('[data-sw="pnr"]')) return false; if ($("pckRoot")) return true;
    var st = document.createElement("style"); st.id = "pckCss"; st.textContent = css; document.head.appendChild(st);
    var svg = function (p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + "</svg>"; };
    sw.insertAdjacentHTML("beforeend", '<button data-sw="pck">' + svg('<path d="M4 7h16M4 12h9M4 17h6"/><path d="M15 17l2 2 4-4"/>') + 'Payment correct? <span class="c" id="pkCntP" style="display:none"></span></button><button data-sw="lost">' + svg('<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M12 9v4M12 16v.5"/>') + 'Lost &amp; damaged <span class="c" id="pkCntL" style="display:none"></span></button>');
    root.insertAdjacentHTML("beforeend", '<div id="pckRoot"><div class="pk-card"><div class="pk-hero" id="pkHero"></div><div class="pk-note" id="pkNote" style="display:none"></div><div class="pk-tiles" id="pkTiles"></div>' +
      '<div class="pk-tools"><input class="pk-in" id="pkQ" placeholder="Search order ID, AWB, product" aria-label="Search"><select class="pk-in" id="pkAcct" aria-label="Account"></select><span id="pkKinds" style="display:flex;gap:6px;flex-wrap:wrap"></span><span style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap"><button class="pk-btn gold" id="pkAdd">+ Add parcel</button><button class="pk-btn" id="pkXl">Download list</button><button class="pk-btn" id="pkRef">Refresh</button></span></div>' +
      '<div class="pk-bulk" id="pkBulk"><span id="pkBN" style="margin-right:auto"></span><button class="pk-btn pri" id="pkBGo"></button><button class="pk-btn pri" id="pkBAns">Got answer</button><button class="pk-btn" id="pkBIds">Copy order IDs</button><button class="pk-btn" id="pkBX">Clear</button></div>' +
      '<div class="pk-scroll" id="pkScroll"><table><thead><tr id="pkHead"></tr></thead><tbody id="pkRows"></tbody></table><div class="pk-more" id="pkMore"></div></div></div></div>');
    sw.addEventListener("click", function (e) {
      var b = e.target.closest("[data-sw]"); if (!b) return; var m = V[b.dataset.sw] ? b.dataset.sw : ""; if (m !== S.mode) { S.kind = ""; S.q = ""; $("pkQ").value = ""; S.sel.clear(); } S.mode = m;
      sw.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); }); root.classList.toggle("pck-on", !!m); document.body.classList.toggle("pck-open", !!m);
      if (m) { root.classList.remove("rn-on", "pnr-on"); document.body.classList.remove("rn-open", "pnr-open"); var pb = $("pcBulk"); if (pb) pb.classList.remove("on"); load(); }
    });
    $("pkTiles").onclick = function (e) { var t = e.target.closest("[data-t]"); if (t) { S.tile[S.mode] = t.dataset.t; S.sel.clear(); render(); } };
    $("pkKinds").onclick = function (e) { var t = e.target.closest("[data-k]"); if (t) { S.kind = t.dataset.k; S.sel.clear(); render(); } };
    $("pkAcct").onchange = function (e) { S.acct = e.target.value; S.sel.clear(); build(); render(); };
    $("pkQ").oninput = function (e) { S.q = e.target.value.trim().toLowerCase(); render(); };
    $("pkRef").onclick = function () { load(true); }; $("pkXl").onclick = function () { csv(S.list); }; $("pkAdd").onclick = function () { addWin(S.q); };
    $("pkBGo").onclick = function () { raise(selRows()); }; $("pkBAns").onclick = function () { answerWin(selRows()); }; $("pkBX").onclick = function () { S.sel.clear(); render(); };
    $("pkBIds").onclick = function () { copy(selRows().map(function (x) { return x.r.o; }).join("\n"), "✓ Order IDs copied"); };
    $("pkRows").onclick = function (e) {
      var tr = e.target.closest("tr[data-id]"); if (!tr) return; var id = tr.dataset.id, x = S.list.find(function (y) { return y.r.o === id; }); if (!x) return;
      if (e.target.matches("[data-cb]")) { e.target.checked ? S.sel.add(id) : S.sel.delete(id); tr.classList.toggle("sel", e.target.checked); return syncSel(); }
      var a = e.target.closest("[data-a]"); if (!a) return; a = a.dataset.a;
      if (a === "raise") raise([x]); if (a === "ans") answerWin([x]); if (a === "text") copy(S.mode === "pck" ? payText([x]) : lostText([x]), "✓ Text copied");
      if (a === "mark") save([x], function () { return { lk: "lost", lkAt: Date.now(), lkBy: me(), ls: small(x) }; }, "✓ Moved to Claim now");
    };
    var sc = $("pkScroll"); sc.addEventListener("scroll", function () { if (sc.scrollTop + sc.clientHeight > sc.scrollHeight - 350) more(); });
    var a0 = window.aikmPayAcct && window.aikmPayAcct(); if (a0) S.acct = a0;
    window.addEventListener("aikm-pay-acct", function (e) { S.acct = e.detail || "all"; S.sel.clear(); try { build(); if (S.mode) render(); } catch (er) {} });
    var v = new URLSearchParams(location.search).get("view"); if (V[v]) sw.querySelector('[data-sw="' + v + '"]').click();
    return true;
  }
  function counts() { ["pck", "lost"].forEach(function (m, i) { var c = S.all[m].filter(function (x) { return x.g === "todo"; }).length, e = $(i ? "pkCntL" : "pkCntP"); if (e) { e.textContent = c; e.style.display = c ? "" : "none"; } }); }
  (function wait(n) {
    if (window.aikmPayApi && window.aikmPayApi.final && mount()) {
      setTimeout(function () { if (S.mode) return; var P = api(); P.loadClaims().then(function () { return Promise.all(P.ACC.map(function (a) { return P.loadAcct(a[0]); })); }).then(function (res) { res.forEach(function (d, i) { S.data[P.ACC[i][0]] = d; }); build(); counts(); }); }, 5000);   // after the other views filled the shared cache
      return;
    }
    setTimeout(function () { wait(n + 1); }, n < 240 ? 500 : 5000);
  })(0);
})();
