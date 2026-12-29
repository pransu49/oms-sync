/* ===== AIKM · PARCEL INSERT CARD with packer name (owner 22 Dec 2026) =====
   Button "Insert card" (bottom-left) on the AIKM dashboard + console; window.aikmInsertCard() opens it.
   MANY CARDS (owner 22 Dec 2026, "upload banner images multiple, ask to select which one to print"):
   - Built-in card = console/assets/insert-card.png (Thank-You card, QR = amazon.in order history).
   - "+ Upload" adds more banners (JPG/PNG, several at once). Each is shrunk to max 1600 px JPEG (< 900 KB) and SHARED with every
     computer in main Firebase: index aikm_admin/insertCards {c: JSON [{id, n name, x, y, w, f, nm, r ratio, at}]} + one doc per image
     aikm_admin/insertCard_<id> {b: data URL}. Images are cached in the browser (Cache Storage "aikm-ic") so each is downloaded once.
   - Name spot per card: click on the big preview where the packer name should go (x = centre %, y = bottom %), size slider f
     (% of card width), "Print packer name" switch nm. Saved in the index (1 write). Built-in card's spot can be changed too (id "default").
   - Print: A4, 1 / 2 / 4 / 6 / 8 / 9 / 12 / 16 cards per page (owner 22 Dec 2026); layout() picks the column count giving the biggest card for its shape.
     Choice remembered per computer (localStorage aikm_ic_n, default 4).
   Packer names remembered per computer (localStorage aikm_packers); last card picked = localStorage aikm_ic_pick.
   Firebase: 1 read per pop-up open (index) + 1 read per card image NOT yet cached; 2 writes per upload, 1 per spot change, 2 deletes per delete.
   Loaded by the blocks at the end of console/aikm-balance.js (dashboard) and console/refund-tab.js (console). ===== */
(function () {
  if (window.__aikmInsertCard) return; window.__aikmInsertCard = true;
  var IMG = "https://raw.githubusercontent.com/pransu49/oms-sync/main/console/assets/insert-card.png";
  var IMG2 = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@main/console/assets/insert-card.png";
  var PID = "aikm--order-file", LS = "aikm_packers", LSP = "aikm_ic_pick";
  var DEF = { id: "default", n: "Thank You card", x: 65.4, y: 93.0, w: 36, f: 4.3, nm: 1, r: 1.5, v: 2, builtIn: true };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var names = function () { try { return JSON.parse(localStorage.getItem(LS) || "[]"); } catch (e) { return []; } };
  var saveName = function (n) { try { var a = names().filter(function (x) { return x.toLowerCase() !== n.toLowerCase(); }); a.unshift(n); localStorage.setItem(LS, JSON.stringify(a.slice(0, 20))); } catch (e) {} };
  var dropName = function (n) { try { localStorage.setItem(LS, JSON.stringify(names().filter(function (x) { return x !== n; }))); } catch (e) {} };
  var PRN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/></svg>';
  var UP = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M6 10l6-6 6 6"/><path d="M4 20h16"/></svg>';
  var DEL = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  /* ---------- Firestore REST (main project, staff token) ---------- */
  var base = function () { return "https://firestore.googleapis.com/v1/projects/" + (window.aikmProject ? window.aikmProject(PID) : PID) + "/databases/(default)/documents/aikm_admin/"; };
  async function tok() { if (!window.aikmIdToken) throw new Error("Not signed in - reload the page"); var t = await window.aikmIdToken(PID); if (!t) throw new Error("Not signed in - reload the page"); return t; }
  async function getDoc(id) {
    var r = await fetch(base() + id, { headers: { Authorization: "Bearer " + (await tok()) } });
    if (r.status === 404) return null; if (!r.ok) throw new Error("Read failed (" + r.status + ")");
    var j = await r.json(), f = j.fields || {}, o = {}; Object.keys(f).forEach(function (k) { var v = f[k]; o[k] = v.stringValue != null ? v.stringValue : v.integerValue != null ? +v.integerValue : v.doubleValue; }); return o;
  }
  async function setDoc(id, obj) {
    var fields = {}; Object.keys(obj).forEach(function (k) { var v = obj[k]; fields[k] = typeof v === "number" ? { doubleValue: v } : { stringValue: String(v) }; });
    var r = await fetch(base() + id, { method: "PATCH", headers: { Authorization: "Bearer " + (await tok()), "Content-Type": "application/json" }, body: JSON.stringify({ fields: fields }) });
    if (!r.ok) throw new Error("Save failed (" + r.status + ")");
  }
  async function delDoc(id) { var r = await fetch(base() + id, { method: "DELETE", headers: { Authorization: "Bearer " + (await tok()) } }); if (!r.ok && r.status !== 404) throw new Error("Delete failed (" + r.status + ")"); }

  var CARDS = [Object.assign({}, DEF)], IDX_LOADED = false, SRC = {};   // SRC[id] = data URL
  async function loadIndex() {
    var d = await getDoc("insertCards"), list = [];
    try { list = d && d.c ? JSON.parse(d.c) : []; } catch (e) { list = []; }
    var defOv = list.filter(function (c) { return c.id === "default" && c.v === 2; })[0];   // older spots used the old (box) rule - ignored
    CARDS = [Object.assign({}, DEF, defOv || {}, { builtIn: true, n: DEF.n, nm: 1 })].concat(list.filter(function (c) { return c.id !== "default"; }));
    IDX_LOADED = true;
  }
  async function saveIndex() {
    var out = CARDS.map(function (c) { return { id: c.id, n: c.n, x: c.x, y: c.y, w: c.w, f: c.f, nm: c.nm, r: c.r, v: 2, at: c.at || 0 }; });
    await setDoc("insertCards", { c: JSON.stringify(out), at: Date.now() });
  }
  async function srcOf(c) {
    if (c.builtIn) return IMG; if (SRC[c.id]) return SRC[c.id];
    var key = "https://aikm.local/ic/" + c.id + "?" + (c.at || 0), cache = null;
    try { cache = await caches.open("aikm-ic"); var hit = await cache.match(key); if (hit) { SRC[c.id] = await hit.text(); return SRC[c.id]; } } catch (e) {}
    var d = await getDoc("insertCard_" + c.id); if (!d || !d.b) throw new Error("Image missing");
    SRC[c.id] = d.b; try { if (cache) await cache.put(key, new Response(d.b)); } catch (e) {}
    return d.b;
  }
  function shrink(file) {   // -> {b dataURL jpeg, r ratio}
    return new Promise(function (ok, bad) {
      var fr = new FileReader(); fr.onerror = function () { bad(new Error("Could not read " + file.name)); };
      fr.onload = function () {
        var im = new Image(); im.onerror = function () { bad(new Error(file.name + " is not a picture")); };
        im.onload = function () {
          var mx = 1600, s = Math.min(1, mx / Math.max(im.width, im.height)), w = Math.round(im.width * s), h = Math.round(im.height * s);
          var cv = document.createElement("canvas"); cv.width = w; cv.height = h; var g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
          var q = 0.9, b = cv.toDataURL("image/jpeg", q); while (b.length > 900000 && q > 0.4) { q -= 0.1; b = cv.toDataURL("image/jpeg", q); }
          if (b.length > 1000000) { bad(new Error(file.name + " is too big")); return; }
          ok({ b: b, r: h / w });
        }; im.src = fr.result;
      }; fr.readAsDataURL(file);
    });
  }

  /* ---------- styles ---------- */
  var css = document.createElement("style"); css.id = "aikmIcCss";
  css.textContent = [
    "#icBtn{position:fixed;left:16px;bottom:16px;z-index:900;display:inline-flex;align-items:center;gap:7px;height:38px;padding:0 14px;border-radius:20px;border:1px solid rgba(201,162,75,.55);background:#0F1E35;color:#F4EEDD;font:600 12.5px Inter,system-ui,sans-serif;cursor:pointer;box-shadow:0 8px 20px -8px rgba(15,30,53,.6)}",
    "#icBtn:hover{background:#16294A}#icBtn svg{color:#E3C47A}",
    "#icBtn.in-head{position:static;box-shadow:none;height:34px;border-radius:10px;margin-right:8px;flex:none}",
    "html#aikm body #icBtn.in-head{background:#0F1E35 !important;color:#F4EEDD !important;border:1px solid rgba(201,162,75,.55) !important;box-shadow:none !important;padding:0 13px !important;}",
    "#icOv{position:fixed;inset:0;z-index:4000;background:rgba(10,18,32,.55);display:flex;align-items:center;justify-content:center;padding:16px}",
    "#icBox{background:#fff;border-radius:16px;width:min(980px,100%);max-height:94vh;overflow:auto;display:grid;grid-template-columns:320px 1fr;box-shadow:0 30px 60px -20px rgba(0,0,0,.5);font:13px Inter,system-ui,sans-serif;color:#1F2937}",
    "#icBox .pv{background:#F4F1EA;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:18px;border-radius:16px 0 0 16px}",
    "#icBox .card{position:relative;width:100%;background:#fff;box-shadow:0 6px 18px -8px rgba(0,0,0,.35);cursor:crosshair;line-height:0}",
    "#icBox .card img{width:100%;display:block}",
    "#icBox .nm{position:absolute;display:flex;align-items:flex-end;justify-content:center;font-family:'Kalam','Patrick Hand',cursive;font-weight:700;color:#000;white-space:nowrap;line-height:1;pointer-events:none;overflow:hidden}",
    "#icBox .nm.edit{outline:1.5px dashed #C9A24B;outline-offset:2px;background:rgba(227,196,122,.15);color:#8A6D2B}",
    "#icBox .pvh{font-size:11.5px;color:#6B7280;text-align:center;line-height:1.4}",
    "#icBox .fm{padding:20px 22px;display:flex;flex-direction:column;gap:14px;min-width:0}",
    "#icBox h3{margin:0;font:600 17px Lexend,Inter,sans-serif;color:#0F1E35;display:flex;align-items:center;gap:8px}#icBox h3 svg{color:#C9A24B}",
    "#icBox label,#icBox .lb{font:600 11px Inter,sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#6B7280;display:block;margin-bottom:6px}",
    "#icBox input[type=text],#icBox select,#icBox input[type=number]{width:100%;height:42px;border:1px solid #E3DCCB;border-radius:10px;padding:0 12px;font:600 15px Inter,sans-serif;color:#0F1E35;box-sizing:border-box;background:#FBF8F1}",
    "#icBox input:focus,#icBox select:focus{outline:2px solid #C9A24B;outline-offset:-1px}",
    "#icBox .th{display:flex;gap:10px;overflow-x:auto;padding:8px 8px 6px 2px}",
    "#icBox .th .t{position:relative;flex:0 0 86px;border:2px solid #E5E7EB;border-radius:10px;background:#F9FAFB;cursor:pointer;padding:4px;display:flex;flex-direction:column;gap:4px;align-items:center}",
    "#icBox .th .t img{width:100%;height:92px;object-fit:contain;background:#fff;border-radius:6px}",
    "#icBox .th .t span{font:600 10.5px Inter,sans-serif;color:#374151;width:100%;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#icBox .th .t.on{border-color:#0F1E35;background:#fff;box-shadow:0 0 0 3px rgba(201,162,75,.35)}",
    "#icBox .th .t .x{position:absolute;top:-7px;right:-7px;width:20px;height:20px;border-radius:50%;border:0;background:#B42318;color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer}",
    "#icBox .th .up{justify-content:center;border-style:dashed;color:#8A6D2B;min-height:118px;background:#FBF8F1}#icBox .th .up b{font:600 11px Inter,sans-serif}#icBox .th .up span{color:#9CA3AF;font-weight:500}",
    "#icBox .th .ld{height:92px;width:100%;border-radius:6px;background:linear-gradient(90deg,#F3F4F6,#E5E7EB,#F3F4F6);background-size:200% 100%;animation:icsh 1.2s linear infinite}",
    "@keyframes icsh{to{background-position:-200% 0}}",
    "#icBox .chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}",
    "#icBox .chips span{display:inline-flex;align-items:center;gap:6px;padding:5px 6px 5px 11px;border-radius:20px;background:#F3F4F6;font:600 12px Inter,sans-serif;cursor:pointer}",
    "#icBox .chips span.on{background:#0F1E35;color:#fff}#icBox .chips i{font-style:normal;opacity:.5;padding:0 4px}#icBox .chips i:hover{opacity:1}",
    "#icBox .row2{display:grid;grid-template-columns:1fr 1fr;gap:10px}",
    "#icBox .spot{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:12px;color:#374151;background:#F9FAFB;border:1px solid #EEF0F3;border-radius:10px;padding:8px 10px}",
    "#icBox .spot input[type=range]{flex:1;min-width:120px;accent-color:#0F1E35}#icBox .spot .sv{font-weight:600;color:#8A6D2B;min-width:28px}",
    "#icBox .hint{font-size:12px;color:#6B7280;line-height:1.5}#icBox .msg{font-size:12px;font-weight:600;color:#027A48;min-height:16px}#icBox .msg.err{color:#B42318}",
    "#icBox .act{display:flex;gap:8px;margin-top:auto}",
    "#icBox .act button{height:44px;border-radius:11px;font:600 14px Inter,sans-serif;cursor:pointer;border:1px solid #E3DCCB;background:#fff;color:#0F1E35;padding:0 16px}",
    "#icBox .act .go{flex:1;background:#0F1E35;border-color:#0F1E35;color:#fff;display:inline-flex;align-items:center;justify-content:center;gap:8px}#icBox .act .go svg{color:#E3C47A}",
    "#icBox .act .go:disabled{opacity:.5;cursor:default}",
    "@media (max-width:720px){#icBox{grid-template-columns:1fr}#icBox .pv{border-radius:16px 16px 0 0;padding:14px}#icBox .card{width:200px}#icBtn{left:10px;bottom:76px}}"
  ].join("");
  document.head.appendChild(css);
  var font = document.createElement("link"); font.rel = "stylesheet"; font.href = "https://fonts.googleapis.com/css2?family=Kalam:wght@700&display=swap"; document.head.appendChild(font);

  /* NAME IS DRAWN INTO THE PICTURE (owner 23 Dec 2026, "name printing not aligned, fix it permanently"):
     before, the name was HTML text laid over the card - its position depended on the font's line box and on whether the
     handwriting font had loaded in the print window, so it printed above / beside the dotted line. Now ONE canvas draws the
     card + the name on its exact BASELINE (y = baseline % of card height, x = centre %, w = max width %, f = size % of width),
     with the font file loaded first. Preview and print use the same picture, so what you see is what prints. */
  var FONT = "AikmKalam", FONT_P = null;
  function fontReady() {
    if (FONT_P) return FONT_P;
    FONT_P = new Promise(function (ok) {
      try {
        var ff = new FontFace(FONT, "url(https://cdn.jsdelivr.net/npm/@fontsource/kalam@5/files/kalam-latin-700-normal.woff2) format('woff2')", { weight: "700" });
        var t = setTimeout(ok, 6000);
        ff.load().then(function (f) { document.fonts.add(f); clearTimeout(t); ok(); }, function () { clearTimeout(t); ok(); });
      } catch (e) { ok(); }
    });
    return FONT_P;
  }
  var IMGS = {};
  function loadImg(src) {
    if (IMGS[src]) return IMGS[src];
    IMGS[src] = new Promise(function (ok, bad) {
      var tries = [src].concat(src === IMG ? [IMG2] : []), i = 0;
      (function go() {
        var im = new Image(); if (!/^data:/.test(tries[i])) im.crossOrigin = "anonymous";
        im.onload = function () { ok(im); };
        im.onerror = function () { if (++i < tries.length) go(); else { delete IMGS[src]; bad(new Error("Card picture did not load")); } };
        im.src = tries[i];
      })();
    });
    return IMGS[src];
  }
  async function renderCard(c, src, name, maxW, ghost) {
    var im = await loadImg(src); if (name) await fontReady();
    var s = Math.min(1, maxW / im.naturalWidth), W = Math.round(im.naturalWidth * s), H = Math.round(im.naturalHeight * s);
    var cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    var g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.drawImage(im, 0, 0, W, H);
    if (name) {
      var fs = W * c.f / 100, maxw = W * c.w / 100;
      g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = ghost ? "#B08A3A" : "#000";
      for (var k = 0; k < 40; k++) { g.font = "700 " + fs.toFixed(2) + "px " + FONT + ", Kalam, 'Patrick Hand', cursive"; if (g.measureText(name).width <= maxw) break; fs *= 0.94; }
      g.fillText(name, W * c.x / 100, H * c.y / 100);
    }
    return cv;
  }
  /* n cards per A4 (printable 202 x 285 mm, gaps 4 x 3 mm): try every column count, keep the biggest card */
  var COUNTS = [1, 2, 4, 6, 8, 9, 12, 16];
  function layout(c, n) {
    var r = c.r || 1.5, best = null;
    for (var cols = 1; cols <= n; cols++) {
      var rows = Math.ceil(n / cols), W = Math.min((202 - (cols - 1) * 4) / cols, ((285 - (rows - 1) * 3) / rows) / r);
      if (!best || W > best.W) best = { cols: cols, rows: rows, W: W, H: W * r, n: n };
    }
    return best;
  }

  /* ---------- pop-up ---------- */
  function open() {
    if (document.getElementById("icOv")) return;
    var pick = localStorage.getItem(LSP) || "default";
    var ov = document.createElement("div"); ov.id = "icOv";
    ov.innerHTML = '<div id="icBox" role="dialog" aria-label="Print insert card">' +
      '<div class="pv"><div class="card" id="icCard" title="Click where the packer name should go"><img id="icImg" alt="Selected card"><div class="nm" id="icNm"></div></div>' +
        '<div class="pvh" id="icPvh"></div></div>' +
      '<div class="fm"><h3>' + PRN + 'Parcel insert card</h3>' +
        '<div><span class="lb">1 · Choose card</span><div class="th" id="icTh"></div><input type="file" id="icFile" accept="image/*" multiple hidden></div>' +
        '<div class="spot"><label style="display:flex;align-items:center;gap:6px;margin:0;text-transform:none;letter-spacing:0;font:600 12px Inter,sans-serif;color:#0F1E35"><input type="checkbox" id="icNmOn"> Print packer name on this card</label>' +
          '<span>Size</span><input type="range" id="icFs" min="2" max="9" step="0.1"><span class="sv" id="icFsV"></span></div>' +
        '<div><label for="icName">2 · Packer name</label><input id="icName" type="text" maxlength="24" placeholder="e.g. Ramesh" autocomplete="off">' +
        '<div class="chips" id="icChips"></div></div>' +
        '<div class="row2"><div><label for="icSize">3 · Cards per A4 page</label><select id="icSize"></select></div>' +
        '<div><label for="icPages">A4 pages</label><input id="icPages" type="number" min="1" max="50" value="1"></div></div>' +
        '<div class="hint" id="icHint"></div><div class="msg" id="icMsg"></div>' +
        '<div class="act"><button type="button" id="icClose">Close</button><button type="button" class="go" id="icPrint">' + PRN + 'Print</button></div>' +
      "</div></div>";
    document.body.appendChild(ov);
    var $ = function (id) { return document.getElementById(id); };
    $("icName").value = names()[0] || "";
    var perN = +(localStorage.getItem("aikm_ic_n") || 4); if (COUNTS.indexOf(perN) < 0) perN = 4;
    $("icSize").innerHTML = COUNTS.map(function (n) { return '<option value="' + n + '"' + (n === perN ? " selected" : "") + ">" + n + "</option>"; }).join("");
    var cur = function () { return CARDS.filter(function (c) { return c.id === pick; })[0] || CARDS[0]; };
    var msg = function (t, err) { $("icMsg").textContent = t || ""; $("icMsg").className = "msg" + (err ? " err" : ""); };
    var saveT = null;
    function saveSoon() { clearTimeout(saveT); saveT = setTimeout(function () { saveIndex().then(function () { msg("✓ Name spot saved for every computer"); }).catch(function (e) { msg(e.message, true); }); }, 700); }

    function thumbs() {
      $("icTh").innerHTML = CARDS.map(function (c) {
        return '<div class="t' + (c.id === pick ? " on" : "") + '" data-id="' + esc(c.id) + '">' +
          (c.builtIn || SRC[c.id] ? '<img src="' + (c.builtIn ? IMG : SRC[c.id]) + '" alt="">' : '<div class="ld"></div>') +
          '<span title="' + esc(c.n) + '">' + esc(c.n) + "</span>" +
          (c.builtIn ? "" : '<button type="button" class="x" data-del="' + esc(c.id) + '" title="Delete this card">' + DEL + "</button>") + "</div>";
      }).join("") + '<div class="t up" id="icUp" title="Upload one or more banner images">' + UP + "<b>Upload</b><span>JPG / PNG</span></div>";
      CARDS.forEach(function (c) { if (!c.builtIn && !SRC[c.id]) srcOf(c).then(function () { if (document.getElementById("icOv")) { thumbs(); if (c.id === pick) draw(); } }).catch(function () {}); });
    }
    var drawTok = 0;
    function draw() {
      var c = cur(), img = $("icImg"), nm = $("icNm");
      var s = c.builtIn ? IMG : SRC[c.id];
      $("icNmOn").checked = !!c.nm; $("icFs").value = c.f; $("icFsV").textContent = (+c.f).toFixed(1);
      var n = $("icName").value.trim();
      nm.style.display = "none";
      if (s) { var tk = ++drawTok; renderCard(c, s, c.nm ? (n || "Packer name") : "", 720, !n).then(function (cv) { if (tk === drawTok) img.src = cv.toDataURL("image/jpeg", 0.9); }).catch(function (e) { msg(e.message, true); }); }
      var pp = layout(c, +$("icSize").value), pg = Math.max(1, Math.min(50, +$("icPages").value || 1));
      [].forEach.call($("icSize").options, function (o) { var n = +o.value, L = layout(c, n); o.textContent = (n === 1 ? "1 per page · full A4" : n + " per page") + " · " + Math.round(L.W) + " × " + Math.round(L.H) + " mm"; });
      $("icHint").innerHTML = "<b>" + pp.n * pg + " cards</b> of “" + esc(c.n) + "”" + (c.nm ? " with " + (n ? "“" + esc(n) + "”" : "an empty name") : ", no name") + " · " + Math.round(pp.W) + " × " + Math.round(pp.H) + " mm each.";
      $("icPvh").textContent = c.nm ? "Click on the card where the packer name should go." : "Packer name is off for this card.";
      $("icPrint").disabled = !s;
      chips();
    }
    function chips() {
      var v = $("icName").value.trim().toLowerCase();
      $("icChips").innerHTML = names().map(function (n) { return '<span data-n="' + esc(n) + '" class="' + (n.toLowerCase() === v ? "on" : "") + '">' + esc(n) + '<i data-x="' + esc(n) + '" title="Remove">×</i></span>'; }).join("");
    }

    $("icTh").addEventListener("click", function (e) {
      var d = e.target.closest("[data-del]");
      if (d) {
        e.stopPropagation(); var id = d.getAttribute("data-del"), c = CARDS.filter(function (x) { return x.id === id; })[0];
        if (!c || !confirm("Delete the card “" + c.n + "” for every computer?")) return;
        CARDS = CARDS.filter(function (x) { return x.id !== id; }); if (pick === id) pick = "default";
        Promise.all([saveIndex(), delDoc("insertCard_" + id)]).then(function () { msg("✓ Card deleted"); }).catch(function (er) { msg(er.message, true); });
        thumbs(); draw(); return;
      }
      if (e.target.closest("#icUp")) { $("icFile").click(); return; }
      var t = e.target.closest("[data-id]"); if (!t) return;
      pick = t.getAttribute("data-id"); try { localStorage.setItem(LSP, pick); } catch (er) {}
      thumbs(); draw();
    });
    $("icFile").addEventListener("change", async function () {
      var files = [].slice.call(this.files || []); this.value = ""; if (!files.length) return;
      var done = 0;
      for (var i = 0; i < files.length; i++) {
        msg("Uploading " + (i + 1) + " of " + files.length + "…");
        try {
          var s = await shrink(files[i]), id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at = Date.now();
          var c = { id: id, n: files[i].name.replace(/\.[^.]+$/, "").slice(0, 40), x: 50, y: 95, w: 60, f: 4.3, nm: 0, r: Math.round(s.r * 1000) / 1000, at: at };
          await setDoc("insertCard_" + id, { b: s.b, at: at });
          SRC[id] = s.b; CARDS.push(c); await saveIndex(); pick = id; done++;
          try { localStorage.setItem(LSP, pick); } catch (er) {}
          thumbs(); draw();
        } catch (er) { msg(er.message, true); return; }
      }
      msg("✓ " + done + " card" + (done > 1 ? "s" : "") + " uploaded for every computer. Want the packer name on it? Tick “Print packer name” and click on the card.");
    });
    $("icCard").addEventListener("click", function (e) {
      var c = cur(); if (!c.nm) return;
      var r = this.getBoundingClientRect();
      c.x = Math.max(c.w / 2, Math.min(100 - c.w / 2, (e.clientX - r.left) / r.width * 100));
      c.y = Math.max(5, Math.min(99.5, (e.clientY - r.top) / r.height * 100));   // where you click = bottom of the letters
      draw(); saveSoon();
    });
    $("icNmOn").addEventListener("change", function () { cur().nm = this.checked ? 1 : 0; draw(); saveSoon(); });
    $("icFs").addEventListener("input", function () { cur().f = +this.value; draw(); saveSoon(); });
    $("icName").addEventListener("input", function () { var c = cur(); if (this.value.trim() && !c.nm) { c.nm = 1; saveSoon(); } draw(); }); $("icSize").addEventListener("change", function () { try { localStorage.setItem("aikm_ic_n", this.value); } catch (e) {} draw(); }); $("icPages").addEventListener("input", draw);
    $("icChips").addEventListener("click", function (e) {
      var x = e.target.closest("[data-x]"); if (x) { var xn = x.getAttribute("data-x"); dropName(xn); if ($("icName").value.trim().toLowerCase() === xn.toLowerCase()) $("icName").value = ""; draw(); $("icName").focus(); return; }
      var c = e.target.closest("[data-n]"); if (c) { $("icName").value = c.getAttribute("data-n"); draw(); }
    });
    $("icClose").onclick = function () { ov.remove(); };
    ov.addEventListener("click", function (e) { if (e.target === ov) ov.remove(); });
    $("icPrint").onclick = function () {
      var c = cur(), n = $("icName").value.trim();
      if (n && !c.nm) { c.nm = 1; saveSoon(); draw(); }   // owner 29 Dec 2026: a typed packer name is always printed
      if (c.nm && n) saveName(n);
      printCards(c, c.builtIn ? IMG : SRC[c.id], c.nm ? n : "", +$("icSize").value, Math.max(1, Math.min(50, +$("icPages").value || 1)));
    };
    fontReady().then(draw);
    thumbs(); draw(); setTimeout(function () { $("icName").focus(); }, 50);
    if (!IDX_LOADED) {
      msg("Loading saved cards…");
      loadIndex().then(function () { if (!CARDS.some(function (c) { return c.id === pick; })) pick = "default"; msg(""); thumbs(); draw(); })
        .catch(function (e) { msg("Saved cards not loaded: " + e.message, true); });
    }
  }

  function printCards(c, src, name, perN, pages) {
    var wdw = window.open("", "_blank");   // opened at the click, else the browser blocks it
    if (!wdw) { alert("Please allow pop-ups for this site to print the cards."); return; }
    wdw.document.write("<p style='font:16px sans-serif;padding:30px'>Preparing cards…</p>");
    var p = layout(c, perN), W = p.W, H = p.H;
    renderCard(c, src, name, 2000, false).then(function (cv) {
      return new Promise(function (ok) { cv.toBlob(function (b) { ok(URL.createObjectURL(b)); }, "image/png"); });
    }).then(function (url) {
      var card = '<div class="c"><img src="' + url + '"></div>';
      var page = '<section class="p">' + new Array(p.n + 1).join(card) + "</section>";
      var html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Insert cards · ' + esc(c.n) + (name ? " · " + esc(name) : "") + "</title>" +
        "<style>@page{size:A4;margin:0}html,body{margin:0;padding:0;background:#fff}" +
        ".p{width:210mm;height:297mm;box-sizing:border-box;display:grid;grid-template-columns:repeat(" + p.cols + "," + W.toFixed(2) + "mm);grid-auto-rows:" + H.toFixed(2) + "mm;gap:3mm 4mm;justify-content:center;align-content:center;page-break-after:always;break-after:page}" +
        ".p:last-child{page-break-after:auto;break-after:auto}" +
        ".c{width:" + W.toFixed(2) + "mm;height:" + H.toFixed(2) + "mm;outline:0.2mm dashed #bbb;overflow:hidden}.c img{width:100%;height:100%;display:block}" +
        "@media screen{body{background:#888}.p{background:#fff;margin:10px auto;box-shadow:0 2px 10px rgba(0,0,0,.3)}}</style></head><body>" +
        new Array(pages + 1).join(page) +
        "<script>(function(){var imgs=[].slice.call(document.images),left=imgs.length;function go(){setTimeout(function(){window.print()},200)}" +
        "imgs.forEach(function(i){if(i.complete)left--;else{i.onload=i.onerror=function(){if(--left<=0)go()}}});if(left<=0)go()})()<\/script></body></html>";
      wdw.document.open(); wdw.document.write(html); wdw.document.close();
    }).catch(function (e) { try { wdw.document.body.innerHTML = "<p style='font:16px sans-serif;padding:30px;color:#B42318'>Could not prepare the cards: " + esc(e.message) + "</p>"; } catch (x) {} });
  }

  window.aikmInsertCard = open;
  /* Console: the button sits in the TOP BAR (owner 23 Dec 2026 - the floating pill covered the sidebar's bottom, incl. the view switch).
     Pages without the console top bar (AIKM dashboard) keep the floating pill bottom-left. */
  function place() {
    var b = document.getElementById("icBtn");
    if (!b) {
      b = document.createElement("button"); b.id = "icBtn"; b.type = "button"; b.title = "Print a parcel insert card with the packer's name";
      b.innerHTML = PRN + "<span>Insert card</span>"; b.onclick = open;
    }
    var hd = document.querySelector(".app-header");
    if (hd) {
      var anchor = document.getElementById("aikmView") || document.getElementById("appThemeToggle");
      if (anchor && anchor.parentNode && b.nextSibling !== anchor) anchor.parentNode.insertBefore(b, anchor);
      else if (!anchor && b.parentNode !== hd) hd.appendChild(b);
      b.classList.add("in-head");
    } else if (!b.parentNode) document.body.appendChild(b);
  }
  function placeLoop() { place(); var n = 0, t = setInterval(function () { place(); if (++n > 30) clearInterval(t); }, 1000); }
  if (document.body) placeLoop(); else document.addEventListener("DOMContentLoaded", placeLoop);
})();
