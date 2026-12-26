/* ===== Keyboard moves in every table (owner 26 Dec 2026, "keyboard functionality like up and down button with up and down key - everywhere in tool")
   ↑ / ↓        = highlight the row above / below in the table on screen (the pop-up's table when a window is open). Page scrolls with it.
   ↑ / ↓ inside a box in a table row (price, qty, MRP ...) = jump to the SAME box in the row above / below, text selected (like Excel).
   Space        = tick / untick the highlighted row's tick box.          Esc = remove the highlight.
   A click on a row makes it the highlighted row, so the keys go on from there. Not used while typing in a search box, text area or dropdown.
   Loaded by blocks at the end of console/amazon-name-search.js, console/refund-tab.js and console/aikm-balance.js (aikmKeyNavJs). 0 Firebase. ===== */
(function () {
  if (window.__aikmKeyNav) return; window.__aikmKeyNav = true;
  var css = document.createElement("style"); css.id = "aikmKeyNavCss";
  css.textContent =
    "tr.aikm-kn>td{background:#FFF4D6!important;box-shadow:inset 0 1px 0 #D8B45E,inset 0 -1px 0 #D8B45E}" +
    "tr.aikm-kn>td:first-child{box-shadow:inset 3px 0 0 #C9A24B,inset 0 1px 0 #D8B45E,inset 0 -1px 0 #D8B45E}" +
    "html.aikm-dark tr.aikm-kn>td,[data-theme=dark] tr.aikm-kn>td{background:rgba(201,162,75,.18)!important}" +
    "#aikmKnTip{position:fixed;right:18px;bottom:18px;z-index:99999;background:#0F1E35;color:#fff;font:600 12.5px Inter,sans-serif;padding:10px 14px;border-radius:10px;box-shadow:0 10px 30px rgba(10,23,48,.35);pointer-events:none;opacity:0;transition:opacity .25s}" +
    "#aikmKnTip b{color:#F0D795}#aikmKnTip.on{opacity:1}";
  document.head.appendChild(css);

  var st = { tbl: null, row: null, idx: -1 };
  var vis = function (el) { if (!el || !el.isConnected) return false; var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  function rowsOf(t) {   // the table's own rows (not a table inside a cell), skipping one-cell rows ("Show more", detail rows, "Nothing here")
    var out = []; if (!t) return out;
    for (var b = 0; b < t.tBodies.length; b++) { var rs = t.tBodies[b].rows; for (var i = 0; i < rs.length; i++) { var r = rs[i]; if (r.cells.length > 1 && r.offsetHeight > 0) out.push(r); } }
    return out;
  }
  function onTop(t) {   // is the table really visible (not under a pop-up)? test the middle of its visible part
    var r = t.getBoundingClientRect(), top = Math.max(r.top, 0), bot = Math.min(r.bottom, innerHeight), lf = Math.max(r.left, 0), rt = Math.min(r.right, innerWidth);
    if (bot - top < 20 || rt - lf < 40) return 0;
    var pts = [[(lf + rt) / 2, (top + bot) / 2], [lf + 30, top + 12], [(lf + rt) / 2, bot - 8]];
    for (var i = 0; i < pts.length; i++) { var e = document.elementFromPoint(pts[i][0], pts[i][1]); if (e && t.contains(e)) return (bot - top) * (rt - lf); }
    return 0;
  }
  function pickTable() {
    if (st.tbl && st.tbl.isConnected && onTop(st.tbl) && rowsOf(st.tbl).length) return st.tbl;
    var best = null, ba = 0;
    document.querySelectorAll("table").forEach(function (t) {
      if (t.parentElement && t.parentElement.closest("tbody")) return;   // a small table inside a row
      if (rowsOf(t).length < 1) return; var a = onTop(t); if (a > ba) { ba = a; best = t; }
    });
    return best;
  }
  function scrollParent(el) { for (var p = el.parentElement; p && p !== document.body; p = p.parentElement) { var s = getComputedStyle(p); if (/(auto|scroll)/.test(s.overflowY) && p.scrollHeight > p.clientHeight + 2) return p; } return null; }
  function show(row) {
    document.querySelectorAll("tr.aikm-kn").forEach(function (r) { if (r !== row) r.classList.remove("aikm-kn"); });
    if (!row) return; row.classList.add("aikm-kn");
    try { row.scrollIntoView({ block: "nearest" }); } catch (e) {}
    var sp = scrollParent(row), t = row.closest("table"), h = t && t.tHead ? t.tHead.getBoundingClientRect().height : 0;   // keep it clear of a sticky header
    var top = sp ? sp.getBoundingClientRect().top : 0, rr = row.getBoundingClientRect();
    if (rr.top < top + h) { if (sp) sp.scrollTop -= (top + h - rr.top + 4); else scrollBy(0, -(top + h - rr.top + 4)); }
  }
  function set(t, rows, i) { st.tbl = t; st.idx = i; st.row = rows[i] || null; show(st.row); }
  function current(t, rows) {   // the highlighted row still in the table? (most lists redraw their rows)
    if (st.row && st.row.isConnected && st.row.closest("table") === t) { var k = rows.indexOf(st.row); if (k > -1) return k; }
    return st.idx > -1 && (st.tbl === t || !(st.tbl && st.tbl.isConnected)) ? Math.min(st.idx, rows.length - 1) : -1;
  }
  var tipped = false; try { tipped = localStorage.getItem("aikm_kn_tip") === "1"; } catch (e) {}
  function tip() { if (tipped) return; tipped = true; try { localStorage.setItem("aikm_kn_tip", "1"); } catch (e) {}
    var d = document.createElement("div"); d.id = "aikmKnTip"; d.innerHTML = "<b>↑ ↓</b> move · <b>Space</b> tick · <b>Esc</b> clear"; document.body.appendChild(d);
    requestAnimationFrame(function () { d.classList.add("on"); }); setTimeout(function () { d.classList.remove("on"); setTimeout(function () { d.remove(); }, 400); }, 4500); }

  var TYPING = /^(text|search|number|tel|email|url|password|date|)$/;
  function boxJump(e, inp) {   // same box, next / previous row
    var td = inp.closest("td"), tr = td && td.parentElement, t = tr && tr.closest("table"); if (!t || !tr.parentElement || tr.parentElement.tagName !== "TBODY") return false;
    var cellBoxes = function (c) { return c ? Array.prototype.filter.call(c.querySelectorAll("input"), function (x) { return TYPING.test(x.type) && !x.disabled && vis(x); }) : []; };
    var k = cellBoxes(td).indexOf(inp), ci = td.cellIndex, rows = rowsOf(t), i = rows.indexOf(tr), d = e.key === "ArrowDown" ? 1 : -1;
    if (k < 0 || i < 0) return false;
    for (var j = i + d, n = 0; j >= 0 && j < rows.length && n < 60; j += d, n++) {
      var b = cellBoxes(rows[j].cells[ci])[k]; if (!b) continue;
      e.preventDefault(); b.focus(); try { b.select(); } catch (x) {} set(t, rows, j); return true;
    }
    if (inp.type === "number") e.preventDefault();   // no row left: don't let the arrow change the number by 1
    return true;
  }

  document.addEventListener("keydown", function (e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    var k = e.key; if (k !== "ArrowDown" && k !== "ArrowUp" && k !== " " && k !== "Escape") return;
    var a = document.activeElement, tag = a && a.tagName;
    if (tag === "INPUT" && TYPING.test(a.type)) { if (k === "ArrowDown" || k === "ArrowUp") boxJump(e, a); return; }
    if (tag === "TEXTAREA" || tag === "SELECT" || (a && a.isContentEditable)) return;
    if (k === "Escape") { if (st.row) { show(null); st.row = null; st.idx = -1; } return; }
    if (k === " ") {   // tick the highlighted row (not when a button / link has the focus: Space presses that)
      if (!st.row || !st.row.isConnected || (tag && /^(BUTTON|A|INPUT|SUMMARY)$/.test(tag))) return;
      var cb = st.row.querySelector('input[type=checkbox]:not([disabled])'); if (!cb) return;
      e.preventDefault(); var r = st.row, t0 = st.tbl, i0 = st.idx; cb.click();
      setTimeout(function () { if (!r.isConnected && t0 && t0.isConnected) { var rs = rowsOf(t0); if (rs[i0]) set(t0, rs, i0); } }, 60); return;
    }
    if (tag === "INPUT" && a.type === "radio") return;   // radio groups use the arrows themselves
    var t = pickTable(); if (!t) return; var rows = rowsOf(t); if (!rows.length) return;
    var i = current(t, rows), n = i < 0 ? (k === "ArrowDown" ? firstVisible(rows) : lastVisible(rows)) : Math.max(0, Math.min(rows.length - 1, i + (k === "ArrowDown" ? 1 : -1)));
    e.preventDefault(); if (tag === "BUTTON" || tag === "A" || tag === "INPUT") a.blur();
    set(t, rows, n); tip();
  });
  function firstVisible(rows) { for (var i = 0; i < rows.length; i++) { var r = rows[i].getBoundingClientRect(); if (r.bottom > 60 && r.top < innerHeight) return i; } return 0; }
  function lastVisible(rows) { for (var i = rows.length - 1; i >= 0; i--) { var r = rows[i].getBoundingClientRect(); if (r.top < innerHeight - 20 && r.bottom > 0) return i; } return rows.length - 1; }

  // a click on a row makes it the highlighted row
  document.addEventListener("mousedown", function (e) {
    var tr = e.target.closest && e.target.closest("tbody > tr"); if (!tr || tr.cells.length < 2) return;
    var t = tr.closest("table"); if (t.parentElement && t.parentElement.closest("tbody")) { tr = t.parentElement.closest("tbody > tr"); t = tr && tr.closest("table"); if (!t) return; }
    var rows = rowsOf(t), i = rows.indexOf(tr); if (i < 0) return;
    st.tbl = t; st.idx = i; st.row = tr; document.querySelectorAll("tr.aikm-kn").forEach(function (r) { if (r !== tr) r.classList.remove("aikm-kn"); }); tr.classList.add("aikm-kn");
  }, true);
  // lists redraw their rows: put the highlight back on the same place
  setInterval(function () {
    if (st.idx < 0 || !st.tbl) return;
    if (st.row && st.row.isConnected) { if (!st.row.classList.contains("aikm-kn")) st.row.classList.add("aikm-kn"); return; }
    if (!st.tbl.isConnected) { var nt = pickTable(); if (!nt) return; st.tbl = nt; }   // whole table drawn again
    if (!vis(st.tbl)) { st.idx = -1; st.row = null; return; }
    var rows = rowsOf(st.tbl); if (rows[st.idx]) { st.row = rows[st.idx]; st.row.classList.add("aikm-kn"); }
  }, 500);
})();
