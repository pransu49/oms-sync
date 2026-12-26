/* AIKM - open menu items + tabs in a NEW browser tab (owner 26 Dec 2026, "open new window in new tab when we click on new option of
   menu, tab"; picked "every click", Amazon page + Console).
   Amazon page (/pages/amazon): tab bar #spapiRtabbar [data-spapi-r] -> ?nt_tab=<r>; side-menu / header group buttons (.smn-p button[id],
   e.g. Add ASIN, Seller ASINs, In loss) -> ?nt_open=<id>. The account (#hash) is kept.
   Console (/pages/console): side-menu tabs .tabbtn[data-tab] -> ?nt_tab=<tab>.
   Only REAL mouse clicks (e.isTrusted) open a new tab - the tool's own code clicks tabs/buttons too, those stay in the same tab.
   The tab already open is not re-opened. Not inside the Self-Ship mapping frame (AIKM_EMBED). Switch off per browser: localStorage aikm_newtab = "off".
   The new tab clicks the wanted tab / button itself once it exists, then removes the nt_ part from the address. 0 Firebase. */
(function () {
  if (window.__aikmNewTab) return; window.__aikmNewTab = 1;
  if (window.AIKM_EMBED || window.top !== window) return;
  function off() { try { return localStorage.getItem("aikm_newtab") === "off"; } catch (e) { return false; } }
  var path = location.pathname;

  function url(k, v) {
    var q = new URLSearchParams(location.search);
    ["nt_tab", "nt_open", "tab", "q", "view"].forEach(function (x) { q.delete(x); });
    q.set(k, v);
    return path + "?" + q.toString() + location.hash;
  }
  function open(u) { var w = window.open(u, "_blank"); if (w) { try { w.opener = null; } catch (e) {} } else location.href = u; }

  /* owner 26 Dec 2026 (later): every click in a new tab was too slow (each new tab loads all data again) -> normal click = SAME tab (instant);
     Ctrl / Cmd / Shift + click or middle (wheel) click = new tab. localStorage aikm_newtab = "always" brings back "every click = new tab". */
  function always() { try { return localStorage.getItem("aikm_newtab") === "always"; } catch (e) { return false; } }
  function handler(e) {
    if (!e.isTrusted || off()) return;
    var mod = e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1;
    if (!(e.button === 0 || e.button === 1)) return;
    if (!mod && !always()) return;
    var t = e.target && e.target.closest ? e.target : null; if (!t) return;
    var b, u = "";
    if ((b = t.closest("#spapiRtabbar [data-spapi-r]"))) {
      if (b.classList.contains("active")) return;
      u = url("nt_tab", b.getAttribute("data-spapi-r"));
    } else if ((b = t.closest(".smn-p button[id], .smn-p a[id]"))) {
      if (b.disabled) return;
      u = url("nt_open", b.id);
    } else if ((b = t.closest(".tabbtn[data-tab]")) && !b.closest("#spapiRtabbar")) {
      if (b.classList.contains("active") || b.getAttribute("aria-selected") === "true") return;
      u = url("nt_tab", b.getAttribute("data-tab"));
    }
    if (!u) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    open(u);
  }
  document.addEventListener("click", handler, true);
  document.addEventListener("auxclick", handler, true);
  document.addEventListener("mousedown", function (e) { if (e.button === 1 && e.target.closest && e.target.closest("#spapiRtabbar [data-spapi-r], .smn-p button[id], .tabbtn[data-tab]")) e.preventDefault(); }, true); /* no auto-scroll circle */

  /* ---- arriving in the new tab: open what was asked ---- */
  var q = new URLSearchParams(location.search), tab = q.get("nt_tab"), op = q.get("nt_open");
  if (!tab && !op) return;
  function clean() { try { var x = new URLSearchParams(location.search); x.delete("nt_tab"); x.delete("nt_open"); var s = x.toString();
    history.replaceState(null, "", path + (s ? "?" + s : "") + location.hash); } catch (e) {} }
  var n = 0, doneAt = 0;
  function find() {
    if (tab) return document.querySelector('#spapiRtabbar [data-spapi-r="' + tab + '"]') || document.querySelector('.tabbtn[data-tab="' + tab + '"]');
    return document.getElementById(op);
  }
  function tick() {
    var el = find();
    if (el) {
      if (tab) {
        if (!el.classList.contains("active")) {
          if (window.switchSpapiSubtabKpi && el.hasAttribute("data-spapi-r")) { try { window.switchSpapiSubtabKpi(tab); } catch (e) { el.click(); } } else el.click();
        }
        if (++doneAt < 10) return setTimeout(tick, 800); /* the page may switch back while its data loads - keep it on the asked tab ~8 s */
        clean(); return;
      }
      /* pop-up buttons: give the page 2 s to load its data first */
      if (!doneAt) { doneAt = 1; return setTimeout(tick, 2000); }
      el.click(); clean(); return;
    }
    if (++n < 120) setTimeout(tick, 500); else clean();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", tick); else tick();
})();
