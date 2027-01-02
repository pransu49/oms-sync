/* ===== console/proship-tab.js \u2014 Self-Ship \u2192 ProShip (Prozo): ship Amazon self-ship orders straight from the console
   Loaded by the block at the end of console/refund-tab.js (aikmProshipJs). Owner 13 Nov 2026.
   Own side-menu tab "ProShip" (data-tab="proship", link /pages/console?tab=proship), full page width,
   ALL orders waiting to ship listed by default (SLA-date chips filter). The Self-Ship "ProShip" pill just opens this tab.
   No file upload: tick orders \u2192 "Ship via ProShip" \u2192 the server robot (proship.js, workflow proship.yml) creates the
   shipments and writes the AWBs to aikm_admin/proshipIndex (\u2192 OMS Guru \u2192 Amazon, same road as NimbusPost / Zippy).
   Labels: the normal label robot (nimbus-labels.yml) adds ProShip labels of the SLA date by itself.
   Firebase reads: proshipIndex 1 per console load (+1 per robot write); settings + check + 2 "already in a file" docs
   only when this panel is opened; 1 job doc while a job runs. ===== */
(function () {
  var tries = 0;
  var wait = setInterval(function () {
    tries++;
    var base = document.getElementById("mainTabbar") && document.querySelector(".app-content") && document.getElementById("tab-selfship");
    // start after the NimbusPost / Zippy pills exist (so our shortcut pill sits next to them); don't wait for them for ever
    if (base && ((document.getElementById("fsTabNimbus") && document.getElementById("fsTabZippy")) || tries > 40)) { clearInterval(wait); setTimeout(init, 800); }
    else if (tries > 240) clearInterval(wait);
  }, 500);

  function init() {
    if (window.__aikmProshipV1) return; window.__aikmProshipV1 = true;

    /* ---------- styles (re-uses the NimbusPost panel look) ---------- */
    var css = document.createElement("style");
    css.id = "aikm-proship-css";
    css.textContent =
      "@media screen{" +
      "html#aikm body #selfshipProshipPanel .nb-card{padding:22px 24px !important;}" +
      "html#aikm body #tab-proship{max-width:none !important;width:100% !important;}" +
      "html#aikm body #selfshipProshipPanel{width:100%;}" +
      "html#aikm body #selfshipProshipPanel .nb-card{background:var(--x-surface);border:1px solid var(--x-line);border-radius:14px;box-shadow:var(--x-shadow);max-width:none !important;}" +
      "html#aikm body #selfshipProshipPanel .nb-sub{max-width:900px;}" +

      "html#aikm body #psTable{width:100%;}" +
      "html#aikm body #psTable thead th{position:sticky;top:0;z-index:1;background:var(--x-surface-2);}" +
      "html#aikm body #psTable .ps-addr{max-width:340px;white-space:normal;color:var(--x-text-2);font-size:12px;margin-top:2px;line-height:1.4;}" +
      "html#aikm body #psTable .ps-sla{white-space:nowrap;font-weight:600;}" +
      "html#aikm body #psTable .ps-sla.over{color:var(--x-red);}" +
      "html#aikm body #selfshipProshipPanel .nb-card > div.nb-head{display:flex !important;justify-content:space-between;align-items:flex-start;gap:14px;background:transparent !important;border:0 !important;padding:0 !important;margin:0 !important;}" +
      "html#aikm body #selfshipProshipPanel .nb-filter{margin-top:18px;}" +
      "html#aikm body .ps-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:10px;}" +
      "html#aikm body .ps-grid label{display:flex;flex-direction:column;gap:5px;font-size:11.5px;font-weight:600;color:var(--x-muted);}" +
      "html#aikm body .ps-grid label b{color:var(--x-red);}" +
      "html#aikm body .ps-grid input{width:100%;box-sizing:border-box;}" +
      "html#aikm body .ps-grid .ps-wide{grid-column:span 2;}" +
      "html#aikm body .ps-sub{font-size:11px;font-weight:700;letter-spacing:.08em;color:var(--x-muted);margin:4px 0 8px;text-transform:uppercase;}" +
      "html#aikm body .ps-via{height:32px;padding:0 28px 0 12px;border-radius:20px;border:1px solid #C9A227;background:#FBF3DC;color:#1F2A44;font-weight:700;font-size:12px;cursor:pointer;}" +
      "html#aikm body .hs-lg{display:inline-block;margin-left:4px;padding:0 6px;border-radius:8px;font-size:10px;font-weight:700;background:#FBF3DC;color:#8A6A12;}" +
      "html#aikm body .ps-conn{display:inline-flex;align-items:center;gap:8px;white-space:nowrap;font-size:12px;font-weight:600;padding:7px 12px;border-radius:20px;border:1px solid var(--x-line);background:var(--x-surface-2);color:var(--x-text-2);}" +
      "html#aikm body .ps-conn i.dot{width:8px;height:8px;border-radius:50%;background:var(--x-muted);display:inline-block;}" +
      "html#aikm body .ps-conn.ok i.dot{background:var(--x-green);}html#aikm body .ps-conn.bad i.dot{background:var(--x-red);}" +
      "html#aikm body .ps-conn button{all:unset;cursor:pointer;color:var(--x-gold);font-weight:700;}" +
      "html#aikm body details.ps-fold{border:1px solid var(--x-line);border-radius:10px;background:var(--x-surface-2);margin-top:14px;}" +
      "html#aikm body details.ps-fold > summary{cursor:pointer;list-style:none;padding:11px 14px;font-size:12.5px;font-weight:600;color:var(--x-text);display:flex;align-items:center;gap:8px;}" +
      "html#aikm body details.ps-fold > summary::-webkit-details-marker{display:none;}" +
      "html#aikm body details.ps-fold > summary .nb-muted{font-weight:500;}" +
      "html#aikm body details.ps-fold > div{padding:4px 14px 12px;}" +
      "html#aikm body #selfshipProshipPanel button.nb-chip{border-radius:20px !important;padding:6px 12px !important;min-height:0 !important;display:inline-flex;align-items:center;gap:7px;font-weight:600 !important;}" +
      "html#aikm body #selfshipProshipPanel button.nb-chip span{background:var(--x-raise);color:var(--x-text-2);border-radius:20px;padding:0 7px;font-size:11px;line-height:18px;}" +
      "html#aikm body #selfshipProshipPanel button.nb-chip.on{background:var(--x-primary) !important;color:var(--x-primary-ink) !important;border-color:var(--x-primary) !important;}" +
      "html#aikm body #selfshipProshipPanel button.nb-chip.on span{background:rgba(255,255,255,.18);color:inherit;}" +
      "html#aikm body #selfshipProshipPanel button.nb-chip.over:not(.on){color:var(--x-red) !important;}" +
      "html#aikm body #psTable td{vertical-align:top !important;font-size:12.5px;}" +
      "html#aikm body #psTable :is(td,th){padding-left:10px !important;padding-right:10px !important;}" +
      "html#aikm body #psTable input[type=checkbox]{width:16px;height:16px;accent-color:#D4AF37;cursor:pointer;}" +
      "html#aikm body #psTable .cx-awb{font-size:12px;}" +
      "html#aikm body #psTable tr.nb-row-loss td{background:var(--x-red-soft) !important;opacity:1 !important;}" +
      "html#aikm body #psTable tr.nb-row-loss td:first-child{box-shadow:inset 3px 0 0 var(--x-red);}" +
      "html#aikm body #psTable .ps-items div+div{margin-top:4px;}" +
      "html#aikm body #psTable .ps-items b{color:var(--x-gold);font-weight:700;white-space:nowrap;}" +
      "html#aikm body #psTable .nb-w{width:76px !important;min-height:30px !important;}" +
      "html#aikm body #psTable .ps-x{all:unset;cursor:pointer;font-size:11px;color:var(--x-red);text-decoration:underline;margin-top:5px;display:inline-block;}" +
      "html#aikm body .ps-status{margin-top:14px;padding:12px 14px;border-radius:10px;border:1px solid var(--x-line);background:var(--x-surface-2);font-size:12.5px;color:var(--x-text);line-height:1.6;}" +
      "html#aikm body .ps-status.run{border-color:var(--x-gold-line);background:var(--x-gold-soft);}" +
      "html#aikm body .ps-status.ok{border-color:color-mix(in srgb,var(--x-green) 35%,transparent);background:var(--x-green-soft);}" +
      "html#aikm body .ps-status.bad{border-color:color-mix(in srgb,var(--x-red) 35%,transparent);background:var(--x-red-soft);color:var(--x-red);}" +
      "html#aikm body .ps-status a.ps-dl{display:inline-flex;align-items:center;gap:6px;margin-left:10px;padding:6px 14px;border-radius:8px;background:var(--x-gold);color:#1A1405 !important;font-weight:600;text-decoration:none;}" +
      "html#aikm body .ps-rates{width:100%;border-collapse:collapse;font-size:12px;margin-top:4px;}" +
      "html#aikm body .ps-rates :is(td,th){padding:6px 8px !important;text-align:left;border-bottom:1px solid var(--x-line);}" +
      "html#aikm body .ps-rates th{font-size:11px;color:var(--x-muted);font-weight:600;}" +
      "html#aikm body .ps-spin{display:inline-block;animation:psspin 1s linear infinite;}@keyframes psspin{to{transform:rotate(360deg);}}" +
      "html#aikm body #aikmShipHub{width:100%;margin-bottom:16px;}" +
      "html#aikm body #tab-selfship:not(.hub-old-on) > div.wrap{display:none !important;}" +
      "html#aikm body #tab-selfship.hub-old-on > #aikmShipHub{display:none !important;}" +
      "html#aikm body .hub-top{display:flex;align-items:center;gap:10px;flex-shrink:0;}" +
      "html#aikm body button.hub-old{all:unset;white-space:nowrap;display:inline-flex;align-items:center;gap:5px;cursor:pointer;font-size:12px;font-weight:600;color:var(--x-muted);padding:7px 12px;border-radius:20px;border:1px solid var(--x-line);}" +
      "html#aikm body .hub-tabs{display:flex;gap:4px;margin:18px 0 4px;border-bottom:1px solid var(--x-line);overflow-x:auto;}" +
      "html#aikm body .hub-tabs button{all:unset;cursor:pointer;padding:10px 16px;font-size:13px;font-weight:600;color:var(--x-text-2);border-bottom:3px solid transparent;margin-bottom:-1px;white-space:nowrap;display:inline-flex;align-items:center;gap:8px;}" +
      "html#aikm body .hub-tabs button span{font-size:11.5px;font-weight:700;padding:1px 8px;border-radius:20px;background:var(--x-surface-2);color:var(--x-text-2);border:1px solid var(--x-line);}" +
      "html#aikm body .hub-tabs button.on{color:var(--x-text);border-bottom-color:#D4AF37;}" +
      "html#aikm body .hub-tabs button.on span{background:#0F1E35;color:#F3E2A6;border-color:#0F1E35;}" +
      "html#aikm body .hub-tabs button.hold span{color:var(--x-red);}" +
      "html#aikm body #hubShipTable{width:100%;border-collapse:separate;border-spacing:0;}" +
      "html#aikm body #hubShipTable thead th{position:sticky;top:0;z-index:1;background:#FBF9F4 !important;font-size:10.5px !important;letter-spacing:.06em;padding:9px 10px !important;white-space:nowrap;}" +
      "html#aikm body #hubShipTable td{vertical-align:middle !important;font-size:12.5px;padding:7px 10px !important;border-bottom:1px solid #F0ECE2 !important;line-height:1.3;}" +
      "html#aikm body #hubShipTable tbody tr{transition:background .12s;}html#aikm body #hubShipTable tbody tr:hover td{background:#FCFBF7 !important;}" +
      "html#aikm body #hubShipTable tr.hs-on td{background:#FBF5E6 !important;}html#aikm body #hubShipTable tr.hs-on td:first-child{box-shadow:inset 3px 0 0 #C9A24B;}" +
      "html#aikm body #hubShipTable .hs-ck{width:30px;padding-right:0 !important;}html#aikm body #hubShipTable .hs-ck input{accent-color:#0F1E35;width:15px;height:15px;}" +
      "html#aikm body #hubShipTable .hs-nw{white-space:nowrap;}" +
      "html#aikm body #hubShipTable .hs-mono{display:block;font:600 12px ui-monospace,SFMono-Regular,Menlo,monospace;color:#14213D;letter-spacing:.01em;}" +
      "html#aikm body #hubShipTable .hs-acc,html#aikm body #hubShipTable .hs-cour,html#aikm body #hubShipTable .hs-buy span,html#aikm body #hubShipTable .hs-time span{display:block;font-size:10.5px;color:#8B909B;margin-top:2px;letter-spacing:.02em;}" +
      "html#aikm body #hubShipTable .hs-acc{text-transform:uppercase;font-weight:600;}" +
      "html#aikm body #hubShipTable .hs-cour{font-weight:600;color:#B08A36;}" +
      ".hub-cour{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 10px;}" +
      ".hub-cour-l{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#8B909B;margin-right:4px;}" +
      ".hub-cour button{height:30px;padding:0 12px;border-radius:999px;border:1px solid #E3E6EC;background:#fff;color:#1F2A44;font-weight:600;font-size:12.5px;cursor:pointer;}" +
      ".hub-cour button.on{background:#0F1F3D;border-color:#0F1F3D;color:#F5D98B;}" +
      ".hub-cour-h{font-size:11.5px;color:#8B909B;margin-left:6px;}" +
      "html#aikm body #hubShipTable .hs-buy{max-width:200px;}html#aikm body #hubShipTable .hs-buy b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}" +
      "html#aikm body #hubShipTable .hs-buy span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}" +
      "html#aikm body #hubShipTable .hs-it{max-width:340px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:500;}" +
      "html#aikm body #hubShipTable .hs-it em{font-style:normal;font-weight:700;color:#B08A36;}html#aikm body #hubShipTable .hs-more{font-style:normal;font-size:10.5px;font-weight:700;background:#F1F0EC;color:#4A5468;border-radius:10px;padding:1px 6px;}" +
      "html#aikm body #hubShipTable .hs-time{font-size:12px;color:#4A5468;}" +
      "html#aikm body #hubShipTable .hs-sd{display:inline-block;padding:2px 9px;border-radius:20px;font-size:11.5px;font-weight:600;background:var(--x-surface-2);border:1px solid var(--x-line);color:var(--x-text-2);}" +
      "html#aikm body #hubShipTable .hs-sd.late{background:#FEE4E2;border-color:transparent;color:#B42318;}" +
      "html#aikm body #hubShipTable .hs-act{width:1%;white-space:nowrap;text-align:right;}" +
      "html#aikm body #hubShipTable .hs-ib{all:unset;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;height:28px;min-width:28px;padding:0 9px;box-sizing:border-box;border-radius:8px;border:1px solid #E7E1D3;background:#fff;font-size:12px;font-weight:600;color:#0F1E35;margin-left:5px;transition:all .12s;}" +
      "html#aikm body #hubShipTable .hs-ib:hover{background:#0F1E35;border-color:#0F1E35;color:#fff;}html#aikm body #hubShipTable .hs-ib[disabled]{opacity:.6;pointer-events:none;}" +
      "html#aikm body #hubShipTable .hs-cx{padding:0;width:28px;color:#B42318;}html#aikm body #hubShipTable .hs-cx:hover{background:#B42318;border-color:#B42318;color:#fff;}" +
      "html#aikm body #hubLblPill{position:fixed;right:22px;bottom:84px;z-index:2147483000;display:none;align-items:center;gap:10px;background:#0F1E35;color:#fff;border-radius:12px;padding:11px 15px;font:500 12.5px Inter,system-ui,sans-serif;box-shadow:0 12px 34px rgba(15,30,53,.3);border-left:3px solid #C9A24B;max-width:360px;}" +
      "html#aikm body #hubLblPill b{color:#E3C47A;font-variant-numeric:tabular-nums;}html#aikm body #hubLblPill a{color:#E3C47A;font-weight:700;}html#aikm body #hubLblPill .x{cursor:pointer;opacity:.6;margin-left:4px;}" +
      "html#aikm body #hubLblPill .sp{width:14px;height:14px;border:2px solid rgba(255,255,255,.25);border-top-color:#C9A24B;border-radius:50%;animation:hubspin2 .8s linear infinite;flex:none;}@keyframes hubspin2{to{transform:rotate(360deg)}}" +
      "html#aikm body .hub-st{display:inline-block;padding:2px 9px;border-radius:20px;font-size:11px;font-weight:600;white-space:nowrap;background:var(--x-surface-2);border:1px solid var(--x-line);color:var(--x-text-2);}" +
      "html#aikm body .hub-st.t{background:var(--x-gold-soft);color:var(--x-gold);border-color:var(--x-gold-line);}" +
      "html#aikm body .hub-st.d{background:var(--x-green-soft);color:var(--x-green);border-color:transparent;}" +
      "html#aikm body .hub-st.r{background:var(--x-red-soft);color:var(--x-red);border-color:transparent;}" +
      /* premium + aligned (owner 14 Nov 2026) */
      "html#aikm body #aikmShipHub .nb-card{padding:26px 28px !important;border-radius:16px;}" +
      "html#aikm body #aikmShipHub .nb-title{font-size:22px;letter-spacing:-.01em;}" +
      "html#aikm body #aikmShipHub .nb-kpis{grid-template-columns:none !important;grid-auto-flow:column !important;grid-auto-columns:minmax(0,1fr) !important;gap:12px;margin:16px 0 14px;}" +
      /* owner 23 Dec 2026: ProShip + Lorrigo average cards made 7 cards - all KPI cards stay on ONE row, however many (was a fixed 6-column grid) */
      "@media (max-width:1100px){html#aikm body #aikmShipHub .nb-kpis{grid-auto-flow:row !important;grid-template-columns:repeat(4,minmax(0,1fr)) !important;}}" +
      "html#aikm body #aikmShipHub .nb-kpi{padding:12px 16px;border-radius:12px;background:var(--x-surface);}" +
      "html#aikm body #aikmShipHub .nb-kpi-n{font-size:22px;}" +
      "html#aikm body #aikmShipHub .nb-kpi.nb-bad{background:var(--x-surface);border:1px solid color-mix(in srgb,var(--x-red) 35%,transparent);}" +
      "html#aikm body #aikmShipHub .nb-filter-row{gap:10px;}" +
      "html#aikm body #aikmShipHub .nb-filter-row :is(input,select,button){height:38px !important;min-height:38px !important;box-sizing:border-box;}" +
      "html#aikm body #aikmShipHub .table-scroll{border:1px solid var(--x-line);border-radius:12px;overflow:auto;max-height:70vh;}" +
      "html#aikm body #aikmShipHub table.data{border-collapse:separate;border-spacing:0;margin:0 !important;}" +
      "html#aikm body #aikmShipHub table.data thead th{font-size:11px !important;letter-spacing:.06em;text-transform:uppercase;color:var(--x-muted) !important;font-weight:700 !important;padding-top:11px !important;padding-bottom:11px !important;border-bottom:1px solid var(--x-line) !important;white-space:nowrap;}" +
      "html#aikm body #aikmShipHub table.data td{padding-top:12px !important;padding-bottom:12px !important;border-bottom:1px solid var(--x-line) !important;}" +
      "html#aikm body #aikmShipHub table.data tr:last-child td{border-bottom:0 !important;}" +
      "html#aikm body #aikmShipHub table.data tbody tr:hover td{background:var(--x-surface-2);}" +
      "html#aikm body #aikmShipHub :is(th,td).r{text-align:right !important;}" +
      "html#aikm body #aikmShipHub td.r .nb-w{margin-left:auto;display:block;text-align:right;}" +
      "html#aikm body #aikmShipHub .hub-pf{font-weight:700;font-size:13.5px;font-variant-numeric:tabular-nums;white-space:nowrap;}" +
      "html#aikm body #aikmShipHub .hub-pf.ok{color:var(--x-green);}html#aikm body #aikmShipHub .hub-pf.low{color:var(--x-amber);}html#aikm body #aikmShipHub .hub-pf.neg{color:var(--x-red);}" +
      "html#aikm body #aikmShipHub .nb-loss{display:inline-block !important;background:#FEE4E2 !important;color:#B42318 !important;font:700 11.5px Inter,system-ui,sans-serif !important;letter-spacing:.02em;padding:3px 9px !important;border-radius:6px !important;border:1px solid #FECDCA !important;line-height:1.3 !important;white-space:nowrap;box-shadow:none;}" +
      "html#aikm body #aikmShipHub .hub-oms{margin-top:3px;}" +
      "html#aikm body #aikmShipHub .hub-find #psFetch{height:36px;padding:0 14px !important;display:inline-flex;align-items:center;gap:6px;border-radius:10px !important;background:#0B1F3A !important;color:#fff !important;border:0 !important;font-weight:600;font-size:13px;white-space:nowrap;cursor:pointer;}" +
      "html#aikm body #aikmShipHub .hub-find #psFetch:disabled{opacity:.75;cursor:default;}" +
      "html#aikm body #aikmShipHub .hub-sub{font-size:9.5px;font-weight:600;letter-spacing:.04em;text-transform:none;color:var(--x-muted);margin-top:2px;}" +
      "html#aikm body #aikmShipHub .hub-oms{font-size:11.5px;color:var(--x-text-2);margin-top:3px;white-space:nowrap;font-variant-numeric:tabular-nums;}" +
      "html#aikm body #aikmShipHub #psTable tr.nb-row-loss td{background:color-mix(in srgb,var(--x-red-soft) 55%,transparent) !important;}" +
      "html#aikm body #aikmShipHub .nb-actions{position:sticky;bottom:0;background:var(--x-surface);padding:12px 0 2px;margin-top:0;border-top:1px solid var(--x-line);z-index:2;}" +
      "html#aikm body #aikmShipHub .lb-bar{background:var(--x-surface-2) !important;border:1px solid var(--x-line) !important;border-radius:12px !important;padding:10px 14px !important;margin:0 0 12px !important;}" +
      "html#aikm body #aikmShipHub .lb-bar b.lb-loss{color:var(--x-red) !important;}" +
      /* SaaS layout (owner 14 Nov 2026): tabs + tools on one line, chips row, one-line rule bar, tidy top toolbar */
      "html#aikm body #aikmShipHub .hub-bar{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:8px 16px;border-bottom:1px solid var(--x-line);margin:20px 0 0;}" +
      "html#aikm body #aikmShipHub .hub-tabs{border-bottom:0 !important;margin:0 !important;overflow:visible !important;flex-wrap:nowrap !important;}" +
      "html#aikm body #aikmShipHub .hub-tabs button{background:transparent !important;border:0 !important;border-bottom:3px solid transparent !important;border-radius:0 !important;box-shadow:none !important;padding:10px 14px 11px !important;min-height:0 !important;height:auto !important;margin:0 0 -1px !important;color:var(--x-text-2) !important;font-weight:600 !important;}" +
      "html#aikm body #aikmShipHub .hub-tabs button.on{border-bottom-color:#D4AF37 !important;color:var(--x-text) !important;}" +
      "html#aikm body #aikmShipHub .hub-tabs button:hover{color:var(--x-text) !important;}" +
      "html#aikm body #aikmShipHub .hub-tools{display:flex;align-items:center;gap:8px;padding-bottom:8px;flex-wrap:nowrap;}" +
      "html#aikm body #aikmShipHub .hub-tools{margin-left:auto;}" +
      "html#aikm body #aikmShipHub .hub-bar{margin:0 !important;}html#aikm body #selfshipProshipPanel .nb-card{padding-top:10px !important;}" +
      "html#aikm body #aikmShipHub .hub-find{display:flex;align-items:center;gap:8px;margin-left:auto;flex-shrink:0;}" +
      "html#aikm body #aikmShipHub .hub-find select{width:150px !important;border-radius:10px !important;height:36px;}" +
      "html#aikm body #aikmShipHub .hub-find #psRefresh{width:36px !important;height:36px;padding:0 !important;display:inline-flex;align-items:center;justify-content:center;border-radius:10px !important;}" +
      "html#aikm body #aikmShipHub .hub-find .hub-search input{width:220px !important;height:36px;}" +
      "html#aikm body #aikmShipHub .hub-chiprow .nb-chips{flex:1 1 auto;min-width:0;}" +
      "html#aikm body #aikmShipHub .hub-sep{width:1px;height:24px;background:var(--x-line);margin:0 2px;}" +
      "html#aikm body #aikmShipHub .ps-conn{padding:0 6px 0 11px !important;height:36px;box-sizing:border-box;border-radius:10px !important;font-size:12px !important;}" +
      "html#aikm body #aikmShipHub .ps-conn button{font-size:11.5px;padding:4px 8px;border-radius:7px;background:#fff;border:1px solid var(--x-line);color:#0F1E35 !important;}" +
      "html#aikm body #aikmShipHub button.hub-ico{all:unset;cursor:pointer;width:36px;height:36px;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:3px;border-radius:10px;border:1px solid var(--x-line);background:#fff;color:#0F1E35;font-size:16px;position:relative;}" +
      "html#aikm body #aikmShipHub button.hub-ico:hover{background:#0F1E35;color:#fff;border-color:#0F1E35;}" +
      "html#aikm body #aikmShipHub #hubSetWarn:not(:empty){position:absolute;top:-4px;right:-4px;width:9px;height:9px;border-radius:50%;background:#B42318;font-size:0;overflow:hidden;}" +
      "html#aikm body #aikmShipHub .hub-job{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin:12px 0 0;padding:10px 14px;border-radius:12px;border:1px solid var(--x-line);background:#FBF9F4;font-size:12.5px;}" +
      "html#aikm body #aikmShipHub .hub-job.run{border-color:#E6D3A3;background:#FBF5E6;}html#aikm body #aikmShipHub .hub-job.bad{border-left:3px solid #B42318;}html#aikm body #aikmShipHub .hub-job.ok{border-left:3px solid #1E7A4B;}" +
      "html#aikm body #aikmShipHub .hj-t{font-weight:700;color:#14213D;display:inline-flex;align-items:center;gap:6px;}" +
      "html#aikm body #aikmShipHub .hj-n{color:#4A5468;}html#aikm body #aikmShipHub .hj-n b{font:700 15px Lexend,Inter,sans-serif;color:#14213D;margin-left:3px;font-variant-numeric:tabular-nums;}" +
      "html#aikm body #aikmShipHub .hj-n.ok b{color:#1E7A4B;}html#aikm body #aikmShipHub .hj-n.bad b{color:#B42318;}" +
      "html#aikm body #aikmShipHub .hj-bar{flex:0 0 160px;height:6px;border-radius:6px;background:#EFE7D2;overflow:hidden;}html#aikm body #aikmShipHub .hj-bar i{display:block;height:100%;background:#C9A24B;}" +
      "html#aikm body #aikmShipHub .hj-act{margin-left:auto;display:flex;gap:8px;}" +
      "html#aikm body #aikmShipHub .hj-act button{all:unset;cursor:pointer;font-size:12px;font-weight:600;padding:6px 12px;border-radius:8px;border:1px solid var(--x-line);background:#fff;color:#0F1E35;}" +
      "html#aikm body #aikmShipHub .hj-act button.bad{color:#B42318;border-color:#F3B8B1;}html#aikm body #aikmShipHub .hj-act button:hover{background:#0F1E35;color:#fff;border-color:#0F1E35;}" +
      /* console sub-bar above (Sync / Push / Confirm / Rejected): one tidy row, status texts become tooltips */
      "html#aikm body #subtab-selfship:not([style*=\"display: none\"]):not([style*=\"display:none\"]){display:flex !important;align-items:center;gap:8px;flex-wrap:wrap;}" +
      "html#aikm body #subtab-selfship .sn-pushinfo,html#aikm body #subtab-selfship .sn-amzinfo{display:none !important;}" +
      "html#aikm body #subtab-selfship .sn-btn,html#aikm body #subtab-selfship .pe-btn,html#aikm body #subtab-selfship button{height:34px;box-sizing:border-box;border-radius:9px !important;padding:0 13px !important;font-size:12px !important;}" +
      "html#aikm body #subtab-selfship .sn-btn.sn-amz,html#aikm body #subtab-selfship .sn-btn.sn-push{background:#fff !important;color:#0F1E35 !important;border:1px solid var(--x-line) !important;}" +
      "html#aikm body #subtab-selfship .sn-btn.sn-amz .ti{color:#FF9900 !important;}html#aikm body #subtab-selfship .sn-btn.sn-push .ti{color:#C9A24B !important;}" +
      "html#aikm body #subtab-selfship .sn-btn.sn-err-dot::after{content:'';width:7px;height:7px;border-radius:50%;background:#B42318;margin-left:4px;}" +
      "html#aikm body #aikmShipHub .cx-awb{white-space:nowrap;}" +
      "html#aikm body #aikmShipHub .lb-bar:has(b.lb-loss[style*='none']) .lb-row2{border-left:0 !important;padding-left:0 !important;margin-left:0 !important;}" +
      "html#aikm body #aikmShipHub .hub-search{position:relative;display:inline-flex;align-items:center;}" +
      "html#aikm body #aikmShipHub .hub-search i{position:absolute;left:11px;font-size:15px;color:var(--x-muted);pointer-events:none;}" +
      "html#aikm body #aikmShipHub .hub-search input{width:230px !important;padding-left:34px !important;border-radius:10px !important;}" +
      "html#aikm body #aikmShipHub .hub-tools select{width:160px !important;border-radius:10px !important;}" +
      "html#aikm body #aikmShipHub .hub-tools #psRefresh{width:38px !important;padding:0 !important;display:inline-flex;align-items:center;justify-content:center;border-radius:10px !important;}" +
      "html#aikm body #aikmShipHub .hub-chiprow{display:flex !important;align-items:center;gap:12px;margin:14px 0 0 !important;}" +
      "html#aikm body #aikmShipHub .hub-chiprow .nb-chips{margin:0 !important;flex:1;}" +
      "html#aikm body #aikmShipHub .hub-lbl{font-size:11px;font-weight:700;letter-spacing:.08em;color:var(--x-muted);text-transform:uppercase;white-space:nowrap;}" +
      "html#aikm body #aikmShipHub .hub-note{white-space:nowrap;font-size:12px;}" +
      "html#aikm body #aikmShipHub .lb-bar{flex-wrap:wrap !important;gap:8px 10px !important;}" +
      "html#aikm body #aikmShipHub .lb-bar span,html#aikm body #aikmShipHub .lb-bar b{white-space:nowrap;}" +
      "html#aikm body #aikmShipHub .lb-bar .lb-row2{flex-basis:auto !important;flex:1;justify-content:flex-start;border-left:1px solid var(--x-line);padding-left:14px;margin-left:4px;}" +
      "html#aikm body #aikmShipHub .lb-bar .lb-n{margin-left:0 !important;font-size:12px;}" +
      "html#aikm body #aikmShipHub .lb-bar input.lb-q{width:220px !important;}" +
      "html#aikm body #aikmShipHub th.hub-sort{cursor:pointer;user-select:none;}html#aikm body #aikmShipHub th.hub-sort:hover{color:var(--x-text) !important;}" +
      "html#aikm body #aikmShipHub th.hub-sort i{font-size:13px;vertical-align:-2px;}" +
      /* top toolbar of Amazon Self-Ship: one tidy line */
      "html#aikm body #subtab-selfship{display:flex;flex-wrap:wrap;align-items:center;gap:8px !important;max-width:none !important;padding:10px 14px !important;border-style:solid !important;border-color:var(--x-line) !important;background:var(--x-surface) !important;border-radius:14px !important;}" +
      "html#aikm body #subtab-selfship .subtab-label{font-size:15px !important;letter-spacing:0 !important;text-transform:none !important;color:var(--x-text) !important;font-weight:700 !important;margin-right:auto !important;font-family:var(--x-brand-font);}" +
      "html#aikm body #subtab-selfship :is(.sn-pushinfo,.sn-amzinfo){max-width:190px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:11.5px;color:var(--x-muted);}" +
      "html#aikm body #subtab-selfship :is(button,.sn-btn,.pe-btn){height:32px;min-height:32px !important;border-radius:9px !important;}" +
      "@media (max-width:1300px){html#aikm body #aikmShipHub .hub-search input{width:210px !important;}html#aikm body #aikmShipHub .hub-tools select{width:140px !important;}}" +
      "html#aikm body #aikmShipHub .hub-lbl{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:600;color:#0F1E35;padding:5px 10px;border-radius:8px;border:1px solid var(--x-line);background:#fff;white-space:nowrap;}" +
      "html#aikm body #aikmShipHub .ps-cr-bar{grid-column:1/-1;width:100%;flex-basis:100%;padding:10px 14px;border-radius:12px;background:#FEE4E2;color:#7A271A;font-size:12.5px;line-height:1.5;margin-bottom:8px;}" +
      "html#aikm body #aikmShipHub .ps-cr-btn{display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:8px;border:1px solid #B42318;background:#fff;color:#B42318;font:600 11.5px Inter,Arial,sans-serif;cursor:pointer;text-decoration:none;margin-left:6px;}" +
      "html#aikm body #aikmShipHub .ps-cr-btn:hover{background:#B42318;color:#fff;}" +
      "html#aikm body #aikmShipHub .ps-cx-go{background:#B42318;color:#fff;}html#aikm body #aikmShipHub .ps-cx-go:hover{background:#912018;}html#aikm body #aikmShipHub .ps-cr-btn:disabled{opacity:.6;cursor:default;}" +
      "html#aikm body #aikmShipHub .hub-lbl:hover{background:#0F1E35;color:#fff;border-color:#0F1E35;}html#aikm body #aikmShipHub .hub-lbl[disabled]{opacity:.6;pointer-events:none;}" +
      "html#aikm body #aikmShipHub .hub-map{all:unset;cursor:pointer;font-size:11px;font-weight:600;color:var(--x-muted);margin-left:6px;padding:1px 7px;border-radius:6px;border:1px solid var(--x-line);white-space:nowrap;}" +
      "html#aikm body #aikmShipHub .hub-map.need{color:#1A1405;background:#D4AF37;border-color:#D4AF37;}" +
      "@media (max-width:900px){html#aikm body .ps-grid{grid-template-columns:1fr 1fr;}}" +
      "}";
    document.head.appendChild(css);

    /* ---------- helpers ---------- */
    function db() { return typeof fbDb !== "undefined" && fbDb ? fbDb : null; }
    function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
    function num(v) { var n = parseFloat(String(v == null ? "" : v).replace(/[^\d.\-]/g, "")); return isNaN(n) ? 0 : n; }
    function r2(n) { return Math.round(n * 100) / 100; }
    function nid(v) { return String(v || "").replace(/^`+/, "").replace(/^#/, "").replace(/\s+/g, "").trim(); }
    function phone10(p) { var d = String(p || "").replace(/\D/g, ""); if (d.length > 10) d = d.slice(-10); return d; }
    function account(ch) { return String(ch || "").replace(/\s*-\s*(Amazon|Meesho|Flipkart|Snapdeal|Shopify).*$/i, "").trim(); }
    function ymd(s) {
      var d = new Date(String(s || "").replace(/\s+\d{1,2}:\d{2}.*$/, ""));
      if (isNaN(d)) return "";
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }
    function todayYmd() { return ymd(new Date().toDateString()); }
    function ago(ts) { var m = Math.round((Date.now() - ts) / 6e4); if (m < 1) return "just now"; if (m < 60) return m + " min ago"; var h = Math.round(m / 60); return h < 48 ? h + " h ago" : Math.round(h / 24) + " days ago"; }
    function when(ts) { return new Date(ts).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }); }
    function rs(n) { return "\u20b9" + r2(n).toLocaleString("en-IN"); }

    /* ---------- settings (saved for every computer) ---------- */
    var LS_KEY = "aikm_proship_settings_v1";
    var DEF = { name: "", phone: "", email: "", address: "", city: "", state: "", pin: "", gstin: "", weight: 0.5, l: 20, b: 15, h: 10, skuWeights: {} };
    var settings = Object.assign({}, DEF);
    try { Object.assign(settings, JSON.parse(localStorage.getItem(LS_KEY) || "{}")); } catch (e) {}
    var otherWeights = {};
    try {
      Object.assign(otherWeights, (JSON.parse(localStorage.getItem("aikm_nimbus_settings_v1") || "{}").skuWeights) || {});
      Object.assign(otherWeights, (JSON.parse(localStorage.getItem("aikm_zippy_settings_v1") || "{}").skuWeights) || {});
    } catch (e) {}
    var setRef = null, hooked = false, setLoaded = false, inFile = {}, check = null;

    function saveSettings() {
      try { localStorage.setItem(LS_KEY, JSON.stringify(settings)); } catch (e) {}
      if (setRef) setRef.set(settings, { merge: true }).catch(function (e) { console.warn("ProShip settings save failed", e); });
    }
    function pickupReady() {
      var s = settings, miss = [];
      if (!s.name) miss.push("name"); if (phone10(s.phone).length !== 10) miss.push("10-digit phone");
      if (!/@/.test(s.email || "")) miss.push("email"); if (!s.address) miss.push("address");
      if (!s.city) miss.push("city"); if (!s.state) miss.push("state");
      if (!/^\d{6}$/.test(String(s.pin || "").trim())) miss.push("6-digit pincode");
      return miss;
    }
    // opened for the first time: settings (live), connection check (live), "already in a NimbusPost / Zippy file" marks (once)
    function hookPanel() {
      var d = db(); if (hooked || !d) return; hooked = true;
      setRef = d.collection("aikm_admin").doc("proshipSettings");
      setRef.onSnapshot(function (s) {
        if (!s.exists) {
          if (settings.name || settings.address) { setLoaded = true; saveSettings(); pickupNote(); return; }
          // first use: start from the pickup address already typed for Zippy
          Promise.resolve({ exists: false }).then(function (z) {   /* Zippy settings removed (owner 27 Dec 2026) */
            if (!z.exists || settings.address) return; var x = z.data() || {};
            Object.assign(settings, { name: [x.fn, x.ln].filter(Boolean).join(" ").replace(/\s+\.$/, ""), phone: x.phone || "", email: x.email || "", address: [x.a1, x.a2].filter(Boolean).join(", "),
              city: x.city || "", state: x.state || "", pin: x.pin || "", weight: x.weight || DEF.weight, l: x.l || DEF.l, b: x.b || DEF.b, h: x.h || DEF.h });
            setLoaded = true; fillSettings(); pickupNote(); if (isOpen()) build();
          }).catch(function () { setLoaded = true; pickupNote(); });
          return;
        }
        var x = s.data() || {};
        Object.assign(settings, x, { skuWeights: Object.assign({}, settings.skuWeights, x.skuWeights || {}) });
        try { localStorage.setItem(LS_KEY, JSON.stringify(settings)); } catch (e) {}
        setLoaded = true; fillSettings(); pickupNote(); if (isOpen()) build();
      }, function (e) { setLoaded = true; console.warn("ProShip settings sync error", e); });
      d.collection("aikm_admin").doc("proshipCheck").onSnapshot(function (s) { check = s.exists ? s.data() : null; showConn(); }, function () {});
      // Lorrigo pill (owner 22 Dec 2026): last check run of lorrigo.yml - 1 read per load
      // same live listener as ProShip's check (a one-off get() can stall behind the page's other Firestore tabs)
      d.collection("aikm_admin").doc("lorrigoCheck").onSnapshot(function (s) { window.__lgCheck = s.exists ? s.data() : false; paintLg(); }, function (e) { console.log("lorrigoCheck:", e && e.message); });
      loadInFile();
    }
    function loadInFile() {
      var d = db(); if (!d) return;
      [].forEach(function (name) {   /* NimbusPost + Zippy data removed (owner 27 Dec 2026) */
        d.collection("aikm_admin").doc(name).get().then(function (s) {
          var ids = (s.exists && s.data().ids) || {};
          Object.keys(ids).forEach(function (k) { if (!inFile[k] || ids[k] > inFile[k].t) inFile[k] = { t: ids[k], w: name === "nimbusExported" ? "NimbusPost" : "Zippy" }; });
          if (isOpen()) pickRows();
        }).catch(function () {});
      });
    }

    /* ---------- ProShip AWBs (1 small doc, written by the robot) ---------- */
    var idx = {}, idxRef = null;
    function liveShip(id) { var v = idx[id]; return v && v.a && v.s !== "cancelled" ? v : null; }
    // feed ProShip AWBs into the Self-Ship confirmation's tracking lookup (same as Zippy)
    function feedFallback() {
      try {
        var fb = (typeof fallbackIndex !== "undefined" && fallbackIndex) ? fallbackIndex : {}, n = 0;
        Object.keys(idx).forEach(function (k) { var v = idx[k]; if (v && v.a && v.s !== "cancelled" && !fb[k]) { fb[k] = { tracker: v.a, carrier: v.c || "", proship: 1 }; n++; } });
        if (n) fallbackIndex = fb;
      } catch (e) {}
    }
    /* owner 25 Nov 2026: a page left open showed a 28-hour-old copy (the live feed had silently stopped). Now: on a feed error
       re-connect after 30 s, and if no update came for 60 min while the page is visible (the robot writes every 30 min),
       re-connect once (1 read). */
    var idxUnsub = null, idxSnapAt = 0;
    function rehookIdx(why) {
      try { if (idxUnsub) idxUnsub(); } catch (e) {}
      idxUnsub = null; idxRef = null; console.warn("ProShip index: re-connecting (" + why + ")"); hookIdx();
    }
    setInterval(function () { if (idxRef && !document.hidden && idxSnapAt && Date.now() - idxSnapAt > 60 * 60e3) { idxSnapAt = Date.now(); rehookIdx("no update for 60 min"); } }, 5 * 60e3);
    function hookIdx() {
      var d = db(); if (idxRef || !d) return;
      idxRef = d.collection("aikm_admin").doc("proshipIndex");
      idxSnapAt = Date.now();
      idxUnsub = idxRef.onSnapshot(function (s) {
        idxSnapAt = Date.now();
        try { idx = s.exists && s.data().data ? JSON.parse(s.data().data) : {}; } catch (e) { idx = {}; }
        feedFallback(); frMedAt = 0;
        /* shared with Shipment Tracking (no extra Firebase read) */
        window.__psIdx = idx; window.__psIdxAt = s.exists && s.data().updatedAt && s.data().updatedAt.toDate ? s.data().updatedAt.toDate() : new Date();
        try { document.dispatchEvent(new CustomEvent("aikm-proship-idx")); } catch (e) {}
        if (isOpen()) { renderDates(); if (typeof buildPool === "function") setTimeout(buildPool, 0); }
        if (typeof window.__aikmCfRefresh === "function") window.__aikmCfRefresh();
      }, function (e) { console.warn("ProShip index read error", e); setTimeout(function () { rehookIdx("read error"); }, 30000); });
    }
    var idxTimer = setInterval(function () { hookIdx(); if (idxRef) clearInterval(idxTimer); }, 3000);
    setInterval(feedFallback, 30000);

    /* ---------- Shipping dashboard INSIDE Amazon Self-Ship (owner 14 Nov 2026: "make ProShip inside Amazon Self-Ship,
       aggregator dashboard like Shiprocket / NimbusPost"). The old Self-Ship screen (.wrap) is hidden behind "Old tools". ---------- */
    var bar = document.getElementById("mainTabbar"), selfTab = document.getElementById("tab-selfship");
    var tpanel = document.createElement("div");
    tpanel.id = "aikmShipHub";
    selfTab.insertBefore(tpanel, selfTab.firstChild);
    function isOpen() { return selfTab.classList.contains("active"); }
    /* old links /pages/console?tab=proship keep working: a hidden menu item that opens Self-Ship */
    var tbtn = document.createElement("button");
    tbtn.className = "tabbtn"; tbtn.dataset.tab = "proship"; tbtn.style.setProperty("display", "none", "important");
    bar.appendChild(tbtn);
    tbtn.addEventListener("click", function (e) { e.stopImmediatePropagation(); var b = bar.querySelector('.tabbtn[data-tab="selfship"]'); if (b) b.click(); }, true);
    var selfBtn = bar.querySelector('.tabbtn[data-tab="selfship"]');
    if (selfBtn) selfBtn.addEventListener("click", function () { setTimeout(function () { hookPanel(); hookIdx(); fillSettings(); pickupNote(); showConn(); build(); }, 0); });

    /* NimbusPost + Zippy switched off (owner 13 Nov 2026: ProShip ships everything now) — hide their pills, panels and the
       "Upload NimbusPost export" button. Their code stays loaded (other panels read their weight settings). */
    var off = document.createElement("style"); off.id = "aikm-ship-off-css";
    off.textContent = "#fsTabNimbus,#fsTabZippy,#selfshipNimbusPanel,#selfshipZippyPanel,#cfUpload,#cfUpNote{display:none !important;}" +
      /* side-menu items: the menu's own styles use html#aikm ... !important, so this needs the same weight */
      "html#aikm body #mainTabbar .tabbtn[data-tab*=\"zippy\"],html#aikm body .tabbtn[data-tab*=\"zippy\"]{display:none !important;}" +
      /* Shipment Tracking (old NimbusPost tab) shows ProShip now (owner 20 Nov 2026): hide the NimbusPost set-up card */
      "html#aikm body #ndSetup{display:none !important;}";  // NimbusPost / Zippy off (owner 13 Nov 2026) - side-menu items hidden too
    document.head.appendChild(off);
    /* belt and braces: hide the side-menu buttons inline too (beats any menu style), re-checked as other tabs load */
    var hideOff = function () {
      document.querySelectorAll('.tabbtn[data-tab*="zippy"]').forEach(function (b) {
        if (b.style.display !== "none") { b.style.setProperty("display", "none", "important"); if (b.classList.contains("active")) { var c = document.querySelector('.tabbtn[data-tab="courier"]'); if (c) c.click(); } }
      });
    };
    hideOff(); [1500, 4000, 8000, 15000].forEach(function (t) { setTimeout(hideOff, t); });

    /* ---------- panel ---------- */
    var panel = document.createElement("div");
    panel.id = "selfshipProshipPanel";
    function field(id, label, req, cls, type) {
      return '<label class="' + (cls || "") + '"><span>' + label + (req ? " <b>*</b>" : "") + '</span><input type="' + (type || "text") + '" id="' + id + '"' + (type === "number" ? ' step="0.01" min="0.01"' : "") + "></label>";
    }
    panel.innerHTML =
      '<div class="nb-card">' +
        '<div class="hub-bar"><div class="hub-tabs" id="hubTabs"></div>' +
          '<div class="nb-filter-row hub-tools">' +
          '<div class="ps-conn" id="psConn" title="ProShip connection"><i class="dot"></i><span id="psConnTxt">ProShip</span><button type="button" id="psTest" title="Test the ProShip login now">Test</button></div>' +
          '<div class="ps-conn" id="lgConn" title="Lorrigo connection (GitHub -> Actions -> Lorrigo -> Run workflow tests it)"><i class="dot"></i><span>Lorrigo</span></div>' +
          '<select id="psVia" class="ps-via" title="ProShip booking is switched off - all orders ship via Lorrigo."><option value="lorrigo">Ship via Lorrigo</option></select>' +
          '<button type="button" id="hubSet" class="hub-ico" title="Pickup address &amp; default box \u2014 saved online for every computer"><i class="ti ti-settings"></i><span id="hubSetWarn"></span></button>' +
          '<button type="button" id="hubOld" class="hub-ico" title="Old tools: confirmation file, fake ship, manual tracking"><i class="ti ti-tools"></i></button></div></div>' +
        '<div id="hubJobBar" style="display:none;"></div>' +

        '<div id="hubSettings" style="display:none;">' +
        '<details class="ps-fold" id="psSetFold" open><summary><i class="ti ti-building-warehouse"></i>Pickup address &amp; default box <span class="nb-muted" id="psSetNote"></span><span id="psSetSaved" class="nb-muted"></span></summary><div>' +
          '<div class="ps-grid">' +
            field("psName", "Pickup name (company)", 1, "ps-wide") + field("psPhone", "Phone (10 digits)", 1) + field("psEmail", "Email", 1) +
            field("psAddr", "Full pickup address", 1, "ps-wide") + field("psCity", "City", 1) + field("psState", "State", 1) +
            field("psPin", "Pincode", 1) + field("psGst", "GSTIN (optional)", 0) + "<span></span><span></span>" +
          "</div>" +
          '<div class="ps-sub">Default box</div>' +
          '<div class="ps-grid">' +
            field("psW", "Weight (kg)", 0, "", "number") + field("psL", "Length (cm)", 0, "", "number") + field("psB", "Breadth (cm)", 0, "", "number") + field("psH", "Height (cm)", 0, "", "number") +
          "</div>" +
          /* owner 22 Dec 2026: weight disputes are not in ProShip's / Lorrigo's API - typed here, spread over the last 14 days' shipments in the average */
          '<div class="ps-sub">Weight dispute charges · last 14 days (from the ProShip / Lorrigo panel) — added to the average shipping cost</div>' +
          '<div class="ps-grid">' + field("psWdP", "ProShip weight disputes (₹)", 0, "", "number") + field("psWdL", "Lorrigo weight disputes (₹)", 0, "", "number") + "<span></span><span></span></div>" +
          '<div class="nb-muted nb-small">Saved for every computer. Use the same pickup address that is registered in ProShip. Product weights set in the NimbusPost / Zippy file are used here too.</div>' +
        "</div></details>" +
        '<details class="ps-fold" id="psRateFold" style="display:none;"><summary><i class="ti ti-receipt-2"></i><span id="psRateTitle">ProShip rates</span> <span class="nb-muted" id="psRateNote"></span></summary><div id="psRates"></div></details>' +
        "</div>" +

        '<div class="nb-filter hub-chiprow"><span class="hub-lbl" id="hubDateLbl">SLA</span><div class="nb-chips" id="psDates"></div><span class="nb-muted hub-note" id="psPoolNote" style="display:none !important"></span>' +
          '<div class="hub-find"><span class="hub-search"><i class="ti ti-search"></i><input type="text" id="psQ" autocomplete="off" placeholder="Search order, buyer, product, PIN"></span>' +
          '<select id="psAcct"><option value="">All accounts</option></select>' +
          '<button type="button" id="psFetch" class="hub-fetch" title="Fewer orders than expected? Fetch the latest orders from OMS Guru now (2-3 min)"><i class="ti ti-cloud-download"></i> Fetch orders</button>' +
          '<button type="button" id="psRefresh" title="Refresh"><i class="ti ti-refresh"></i></button></div></div>' +
        '<div id="psResult" style="display:none;">' +
          '<div class="nb-kpis" id="psKpis"></div>' +
          '<div id="hubShipWrap" style="display:none;"><div class="table-scroll"><table class="data" id="hubShipTable"><thead><tr>' +
            '<th class="hs-ck"><input type="checkbox" id="hubShipAll" title="Select all (for bulk labels)"></th><th>SLA</th><th>Order</th><th>Buyer</th><th>Items</th><th>AWB \u00b7 courier</th><th>Status</th><th title="Ship Date printed on the ATS label (read from the label every 30 min). Red = later than Amazon ship-by date.">Ship date</th><th>Booked</th><th class="hs-act">Actions</th>' +
          '</tr></thead><tbody id="hubShipBody"></tbody></table></div></div>' +
          '<div id="psPoolWrap"><div class="table-scroll"><table class="data" id="psTable"><thead><tr>' +
            '<th style="width:28px;"><input type="checkbox" id="psAll" title="Select all"></th><th>SLA</th><th>Order</th><th>Buyer &amp; address</th><th>Items</th><th class="r hub-sort" id="hubPSort" title="Sort by profit">Profit <i class="ti ti-arrows-sort" id="hubPSortI"></i><div class="hub-sub">our tool \u00b7 OMS</div></th><th class="r">Weight</th><th>Status</th>' +
          '</tr></thead><tbody id="psBody"></tbody></table></div></div>' +
          '<div class="nb-actions"><button type="button" id="psShip" class="btn-gold"><i class="ti ti-truck-delivery"></i> Ship via ProShip</button>' +
          '<button type="button" id="psLabels"><i class="ti ti-printer"></i> Download labels</button>' +
          '<span id="psNote" class="nb-muted"></span></div>' +
          '<div id="psStatus" class="ps-status" style="display:none;"></div>' +
          '<div id="psLblStatus" class="ps-status" style="display:none;"></div>' +
        "</div>" +
      "</div>";
    tpanel.appendChild(panel);
    function $(id) { return document.getElementById(id); }
    var shipSel = {}, shipShown = [], lblInfo = {};   // Shipped tabs: orders ticked for bulk labels

    var MAP = { psName: "name", psPhone: "phone", psEmail: "email", psAddr: "address", psCity: "city", psState: "state", psPin: "pin", psGst: "gstin", psW: "weight", psL: "l", psB: "b", psH: "h", psWdP: "wdP", psWdL: "wdL" };
    function fillSettings() {
      Object.keys(MAP).forEach(function (id) { var el = $(id); if (el && document.activeElement !== el) el.value = settings[MAP[id]] == null ? "" : settings[MAP[id]]; });
    }
    function pickupNote() {
      var miss = pickupReady();
      $("psSetNote").textContent = !setLoaded && miss.length ? "" : miss.length ? "\u00b7 fill this first" : "\u00b7 " + settings.name + ", " + settings.city + " " + settings.pin;
      $("psSetNote").style.color = miss.length ? "var(--x-red)" : "";
      var w = $("hubSetWarn"); if (w) { w.textContent = miss.length && setLoaded ? "\u00b7 pickup address missing" : ""; w.style.color = "var(--x-red)"; }
    }
    fillSettings();
    Object.keys(MAP).forEach(function (id) {
      $(id).addEventListener("change", function () {
        Object.keys(MAP).forEach(function (k) {
          var v = $(k).value.trim();
          settings[MAP[k]] = /^wd[PL]$/.test(MAP[k]) ? Math.max(0, num(v) || 0) : /^(weight|l|b|h)$/.test(MAP[k]) ? (num(v) || DEF[MAP[k]]) : v;
        });
        if (/^psWd/.test(id)) { settings.wdAt = Date.now(); frMedAt = 0; }
        saveSettings(); pickupNote();
        var s = $("psSetSaved"); s.textContent = " \u00b7 saved"; setTimeout(function () { s.textContent = ""; }, 1500);
      });
    });

    /* ---------- connection + rates (written by the robot's "check" run) ---------- */
    var testing = 0;
    function paintLg() {
      var c = window.__lgCheck, b = document.getElementById("lgConn"); if (!b || c === undefined) return;
      var at = c && c.at && c.at.toDate ? c.at.toDate() : null;
      b.className = "ps-conn " + (c ? (c.ok ? "ok" : "bad") : "");
      b.title = c ? (c.ok ? "Lorrigo connected" : "Lorrigo NOT connected: " + (c.note || "")) + (at ? " \u00b7 tested " + at.toLocaleString() : "") + (c.hub ? " \u00b7 pickup " + (c.hub.name || "") : "") : "Lorrigo not tested yet";
    }
    function showConn() {
      paintLg();
      var box = $("psConn"), txt = $("psConnTxt"), at = check && check.at && check.at.toDate ? check.at.toDate() : null;
      if (testing && (!at || at.getTime() < testing)) { box.className = "ps-conn"; txt.innerHTML = '<i class="ti ti-loader-2 ps-spin"></i> Testing\u2026'; return; }
      testing = 0;
      if (!check) { box.className = "ps-conn"; txt.textContent = "ProShip"; box.title = "ProShip connection not tested yet"; return; }
      box.className = "ps-conn " + (check.ok ? "ok" : "bad");
      txt.textContent = "ProShip"; box.title = (check.ok ? "ProShip connected" : "ProShip NOT connected") + (at ? " \u00b7 tested " + when(at) : "");
      var rates = check.rates || [];
      $("psRateFold").style.display = rates.length || check.note ? "" : "none";
      $("psRateTitle").textContent = check.ok ? "ProShip rates" : "Connection problem";
      if (!check.ok) { $("psRateFold").open = true; $("hubSettings").style.display = ""; }
      if (!rates.length) { $("psRates").innerHTML = '<div class="nb-muted nb-small">' + esc(check.note || "") + "</div>"; $("psRateNote").textContent = ""; return; }
      var by = {}; rates.forEach(function (r) { (by[r.city] = by[r.city] || { city: r.city, to: r.to, zone: r.zone })[r.g] = r; });
      $("psRateNote").textContent = "\u00b7 cheapest courier, incl. GST, from " + (check.from || "");
      $("psRates").innerHTML = '<table class="ps-rates"><thead><tr><th>To</th><th>Zone</th><th>500 g</th><th>1 kg</th><th>Days</th></tr></thead><tbody>' +
        Object.keys(by).map(function (c) {
          var x = by[c], a = x[500], b = x[1000];
          return "<tr><td>" + esc(c) + ' <span class="nb-muted">' + esc(x.to) + "</span></td><td>" + esc(x.zone || "-") + "</td><td>" + (a ? "<b>" + rs(a.p) + '</b> <span class="nb-muted">' + esc(a.c) + "</span>" : "-") + "</td><td>" + (b ? "<b>" + rs(b.p) + '</b> <span class="nb-muted">' + esc(b.c) + "</span>" : "-") + "</td><td>" + esc((a || b || {}).tat || "-") + "</td></tr>";
        }).join("") + "</tbody></table>";
    }
    function dispatch(inputs) {
      if (typeof window.aikmGhDispatch !== "function") return Promise.reject(new Error("Please reload the console (Ctrl + Shift + R) and try again."));
      return window.aikmGhDispatch("proship.yml", inputs);
    }
    $("psTest").addEventListener("click", function () {
      testing = Date.now() - 5000; showConn();
      dispatch({ mode: "check" }).catch(function (e) { testing = 0; showConn(); alert(e.message || e); });
      setTimeout(function () { if (testing) { testing = 0; showConn(); alert("The test did not finish. Try again in a minute; if it repeats, tell Claude."); } }, 240000);
    });

    /* Self-Ship sub-menu: "Sync OMS + NimbusPost now" -> "Sync OMS + ProShip now" (NimbusPost is off, owner 14 Nov 2026) */
    function fixSyncBtn() {
      /* status texts of Push / Confirm become the buttons' tooltips (the texts are hidden by CSS) */
      try {
        var sb = document.getElementById("subtab-selfship");
        if (sb) [[".sn-pushinfo", ".sn-push"], [".sn-amzinfo", ".sn-amz"]].forEach(function (p) {
          var i = sb.querySelector(p[0]), btn = sb.querySelector(p[1]); if (!i || !btn) return;
          var t = (i.textContent || "").trim(); if (t && btn.title !== t) btn.title = t;
          btn.classList.toggle("sn-err-dot", i.classList.contains("sn-err"));
        });
      } catch (e) {}
      var all = [].slice.call(document.querySelectorAll('#subtab-selfship [data-sync-now="oms,nimbus"]'));
      var keep = all.filter(function (x) { return x.dataset.hubFixed; })[0];
      all.forEach(function (x) { if (keep && x !== keep) x.remove(); });
      var b = keep ? null : all[0];
      if (!b) return;
      var n = b.cloneNode(false); n.dataset.hubFixed = "1"; n.className = b.className;
      n.innerHTML = '<i class="ti ti-refresh"></i> Sync OMS + ProShip now'; n.title = "Fetch new OMS Guru orders and refresh ProShip shipment statuses";
      n.addEventListener("click", function () {
        if (typeof window.aikmGhDispatch !== "function") { alert("Please reload the console (Ctrl + Shift + R) and try again."); return; }
        n.disabled = true; n.innerHTML = '<i class="ti ti-loader-2 ps-spin"></i> Syncing\u2026';
        Promise.all([window.aikmGhDispatch("sync-workflow.yml", {}), window.aikmGhDispatch("proship.yml", { mode: "sync" })])
          .then(function () { n.innerHTML = '<i class="ti ti-check"></i> Started \u2014 new data in 2\u20133 min'; })
          .catch(function (e) { alert(e.message || e); })
          .then(function () { setTimeout(function () { n.disabled = false; n.innerHTML = '<i class="ti ti-refresh"></i> Sync OMS + ProShip now'; }, 90000); });
      });
      b.parentNode.replaceChild(n, b);
    }
    fixSyncBtn(); setInterval(fixSyncBtn, 3000);

    if (isOpen()) setTimeout(function () { hookPanel(); hookIdx(); fillSettings(); pickupNote(); showConn(); build(); }, 0);

    /* ---------- pending self-ship pool (same rules as the NimbusPost / Zippy files) ---------- */
    var selCour = "";
    var pool = [], lastRows = [], selDate = "all", selAcct = "", selQ = "", busy = false, jobRes = {};
    var view = "toship", shipRows = [], pSort = 0; // pSort: 0 = default, 1 = profit low->high, -1 = high->low
    var VIEWS = [["toship", "To ship"], ["hold", "On hold"], ["cancelreq", "Cancel requests"], ["failed", "Failed"], ["fake", "Fake ship"], ["shipped", "Shipped"], ["delivered", "Delivered"], ["rto", "RTO / Cancelled"]];
    /* loss rule (same amount as the red Loss bar): flagged orders ship only when profit is above it */
    window.addEventListener("aikm-loss-limit", function () { if (typeof buildPool === "function") setTimeout(buildPool, 0); });
    function lossLimit() { try { var v = localStorage.getItem("aikm_loss_above"); return v === null ? "40" : v; } catch (e) { return "40"; } }
    function profitOk(r) { var l = lossLimit(); return l !== "" && (r.lossVal != null ? r.lossVal : r.profit) > +l; }
    function isHold(r) { return r.state !== "ok" || (r.loss && !profitOk(r)); }
    function poolView() { return view === "toship" || view === "hold" || view === "failed" || view === "fake" || view === "cancelreq"; }
    /* owner 14 Nov 2026: shipped orders leave To ship at once (they are in Shipped); orders the last ship job could NOT ship
       are in their own "Failed" tab with ProShip's reason, so "200 to ship -> 180 shipped, 20 failed" is clear. */
    function failedOf(r) { return !liveShip(r.id) && jobRes[r.id] && jobRes[r.id].e ? jobRes[r.id].e : ""; }
    function poolKind(r) { if (r.cancelReq) return "cancelreq"; if (liveShip(r.id)) return ""; if (failedOf(r)) return "failed"; if (r.fake) return "fake"; return isHold(r) ? "hold" : "toship"; }
    /* shipped side: every ProShip AWB of the last days (one small doc), buyer + items from OMS */
    function stageOf(v) {
      var st = String(v.st || "").toUpperCase();
      if (v.s === "cancelled" || /CANCEL/.test(st) || /RTO|RETURN/.test(st)) return "rto";
      if (/DELIVERED/.test(st)) return "delivered";
      return "shipped";
    }
    /* ProShip status -> bucket (owner 15 Nov 2026: "ProShip shows In transit 176, our tool 800+" - OUT_FOR_PICKUP / AWB_REGISTERED /
       PICKUP_FAILED were counted as in transit) */
    function bucketOf(v) {
      var st = String(v.st || "ORDER_PLACED").toUpperCase().replace(/[\s-]+/g, "_");
      if (/PICKUP_FAIL|NOT_PICKED|PICKUP_EXCEPTION|PICKUP_CANCEL/.test(st)) return "pfail";
      if (/ORDER_PLACED|PICKUP_PENDING|OUT_FOR_PICKUP|AWB_REGISTERED|MANIFEST|BOOKED|PICKUP_SCHEDULED|READY_TO_SHIP|PENDING/.test(st)) return "pickup";
      if (/OUT_FOR_DELIVERY/.test(st)) return "ofd";
      if (/UNDELIVERED|NDR|FAILED|EXCEPTION|LOST|DAMAGE/.test(st)) return "issue";
      return "transit";
    }
    function prettySt(v) {
      if (v.s === "cancelled") return "Cancelled";
      var st = String(v.st || "Booked").replace(/_/g, " ").toLowerCase().replace(/\b\w/g, function (c) { return c.toUpperCase(); });
      return st === "Order Placed" ? "Pickup pending" : st;
    }
    function buildShipRows() {
      var by = {};
      (window.omsOrdersRaw || []).forEach(function (o) { var k = nid(o.channelOrderId); if (k) (by[k] = by[k] || []).push(o); });
      shipRows = Object.keys(idx).filter(function (k) { return idx[k] && idx[k].a; }).map(function (k) {
        var v = idx[k], live = by[k] || [], o = live[0] || {};
        var items = {}; live.forEach(function (x) { var n = x.productName || x.sku || "Item"; items[n] = (items[n] || 0) + (num(x.qty) || 1); });
        return { id: k, v: v, o: o, sla: ymd(o.slaDate), acct: v.ac || account(o.channel), stage: stageOf(v), items: items };
      });
    }
    function weightFor(items) {
      var tot = 0, all = true;
      items.forEach(function (it) { var w = settings.skuWeights[it.sku] || otherWeights[it.sku]; if (w) tot += w * it.qty; else all = false; });
      return all && tot > 0 ? r2(tot) : num(settings.weight) || DEF.weight;
    }
    /* ---------- expected profit from OUR tool (owner 14 Nov 2026) ----------
       listingIndex/<account> (written by every SP-API sync): per SKU cost c, courier k, GST g, Amazon fee fp. Same maths as the
       price robot and the Loss Orders tab: price + 85% of the buyer's shipping - cost - courier - fees - GST on the margin - Rs 3.
       Falls back to OMS Guru's profit when a SKU has no cost mapped. Re-uses the console's copy (__nbLIX) when it is loaded. */
    var myLix = {}, lixUnsub = null;
    function lixAll() { return window.__nbLIX && Object.keys(window.__nbLIX).length ? window.__nbLIX : myLix; }
    function hookLix() {
      var d = db(); if (lixUnsub || !d || (window.__nbLIX && Object.keys(window.__nbLIX).length)) return;
      lixUnsub = true;
      lixUnsub = d.collection("listingIndex").onSnapshot(function (sn) {
        var m = {}; sn.forEach(function (x) { m[x.id] = x.data() || {}; }); myLix = m; if (isOpen()) setTimeout(buildPool, 0);
      }, function (e) { console.warn("Self-Ship: listing index", e); });
    }
    function acctKey(ch) {
      var n = account(ch).toLowerCase().replace(/[^a-z0-9]/g, ""), ks = Object.keys(lixAll());
      return ks.filter(function (k) { return n === k; })[0] || ks.filter(function (k) { return n.indexOf(k) === 0 || k.indexOf(n) === 0; })[0] || "";
    }
    function listingOf(o) {
      var ix = lixAll()[acctKey(o.channel)]; if (!ix) return null;
      var skus = ix.skus || {}, sku = o.sku;
      if (!skus[sku]) { var ol = (ix.orders || {})[nid(o.channelOrderId)] || []; if (ol.length === 1) sku = ol[0].s; }
      var L = skus[sku] || null, asin = String((L && L.a) || o.asin || "").toUpperCase(), P = mapPatch(acctKey(o.channel), asin, ix);
      /* old / relisted SKU without a cost: use another SKU of the SAME ASIN that has one (mapping is saved per ASIN) */
      if ((!L || L.c == null) && asin) { for (var k2 in skus) { var S2 = skus[k2]; if (S2 && S2.c != null && String(S2.a || "").toUpperCase() === asin) { L = Object.assign({}, S2, L || {}, { c: S2.c, k: S2.k, g: S2.g, fp: S2.fp }); break; } } }
      if (!P) return L;
      return Object.assign({ a: asin, g: 5, fp: 2 }, L || {}, { c: P.c, k: L && L.k != null ? L.k : 45 });
    }
    /* Mapping saved just now on this computer: used until the next SP-API sync rebuilds listingIndex with it (max 6 h). */
    function mapPatches() { try { return JSON.parse(localStorage.getItem("aikm_map_patch") || "{}") || {}; } catch (e) { return {}; } }
    function mapPatch(acct, asin, ix) {
      if (!asin) return null; var all = mapPatches(), P = all[acct + "|" + asin]; if (!P) return null;
      var up = 0; try { up = ix && ix.updatedAt && ix.updatedAt.toMillis ? ix.updatedAt.toMillis() : 0; } catch (e) {}
      if (Date.now() - P.at > 6 * 36e5 || (up && up > P.at + 60e3)) return null;
      return P.c != null ? P : null;
    }
    /* Profit of one OMS line WITHOUT the courier (the courier is taken once per order below, from ProShip).
       Buyer shipping: the part above GST is ours - GST on shipping is charged at the item's GST rate (owner 14 Nov 2026:
       "why 15% shipping margin" - it was a flat 15% guess for that GST; now exact per item). OMS shipping is PER UNIT -> x qty. */
    function lineProfit(o) {
      var L = listingOf(o); if (!L || L.c == null || L.k == null) return null;
      var price = num(o.price), q = Math.max(1, num(o.qty) || 1); if (!(price > 0)) return null;
      var g = (L.g != null ? L.g : 5) / 100, fee = L.fp != null ? L.fp : 2;
      /* owner 17 Nov 2026: GST is never paid in cash - input credit (purchase, Amazon fees, courier) is bigger than the GST on sales, so the GST on a sale is paid from credit that would otherwise sit idle -> it is NOT a cost per order. Costs are counted incl. their GST. Set back by GST_CASH=on (robot) / window.AIKM_GST_CASH=true (console) if cash GST starts being paid. */
      var gc = window.AIKM_GST_CASH === true, gst = gc && g > 0 ? (price - L.c) * g / (1 + g) * q : 0, shipNet = num(o.shippingCharge) * q / (gc ? 1 + g : 1);
      return { p: price * q + shipNet - L.c * q - fee * q - gst, /* Rs 3 return buffer removed (owner 17 Nov 2026) */ est: L.k * (1 + 0.25 * (q - 1)) };
    }
    /* Courier cost: the real ProShip freight of this shipment (proshipIndex r, saved at booking); not booked yet = the median
       ProShip freight of this account's recent shipments; no ProShip data yet = the robot's estimate. */
    /* ALL-IN shipping cost (owner 22 Dec 2026, "average incl. weight dispute + RTO"): per shipment booked in the last 14 days =
       freight r + RTO charge rc (only parcels that came back) + that aggregator's typed weight-dispute total / its shipments. Cancelled = not counted. */
    var frMed = {}, frMedL = {}, frMedAt = 0, frAll = null, frAgg = {};
    function freightMedian(acct) {
      if (Date.now() - frMedAt > 60000) {
        frMedAt = Date.now(); var by = {}, all = [], cut = Date.now() - 14 * 864e5, g = { P: { n: 0, fr: 0, rc: 0, rtoN: 0 }, L: { n: 0, fr: 0, rc: 0, rtoN: 0 } }, rows = [];
        Object.keys(idx || {}).forEach(function (k) { var v = idx[k]; if (!v || !(v.r > 0) || v.s === "cancelled" || (v.t || 0) < cut) return;
          var a = v.g === "L" ? "L" : "P", rc = num(v.rc) > 0 ? num(v.rc) : 0; g[a].n++; g[a].fr += v.r; g[a].rc += rc; if (rc) g[a].rtoN++; rows.push([v.ac || "", a, v.r + rc]); });
        var wd = { P: num(settings.wdP) || 0, L: num(settings.wdL) || 0 };
        ["P", "L"].forEach(function (a) { var x = g[a]; x.wd = wd[a]; x.add = x.n ? wd[a] / x.n : 0; x.v = x.n ? (x.fr + x.rc + wd[a]) / x.n : null; });
        rows.forEach(function (r) { var c = r[2] + g[r[1]].add; (by[r[0]] = by[r[0]] || []).push(c); all.push(c); });
        var avg = function (l) { return Math.round(l.reduce(function (a, b) { return a + b; }, 0) / l.length * 100) / 100; };
        frMed = {}; Object.keys(by).forEach(function (a) { if (by[a].length >= 5) frMed[a] = { v: avg(by[a]), n: by[a].length }; });
        /* LORRIGO COST (owner 1 Jan 2027, "we use Lorrigo now, calculate profit as per Lorrigo"): unshipped orders use the Lorrigo all-in average
           (this account's Lorrigo shipments if 5+, else all accounts' Lorrigo); only when Lorrigo has no data the old mixed average. */
        var byL = {}; rows.forEach(function (r) { if (r[1] === "L") (byL[r[0]] = byL[r[0]] || []).push(r[2] + g.L.add); });
        frMedL = {}; Object.keys(byL).forEach(function (a) { if (byL[a].length >= 5) frMedL[a] = { v: avg(byL[a]), n: byL[a].length }; });
        frAll = all.length ? { v: avg(all), n: all.length, by: frMed } : null; frAgg = g;
      }
      if (frMedL[acct]) return frMedL[acct].v;
      if (frAgg.L && frAgg.L.n >= 5 && frAgg.L.v != null) return Math.round(frAgg.L.v * 100) / 100;
      return frMed[acct] ? frMed[acct].v : null;
    }
    function freightIsLorrigo(acct) { freightMedian(acct); return !!(frMedL[acct] || (frAgg.L && frAgg.L.n >= 5)); }
    function freightAvg() { freightMedian(""); return frAll; }
    function isSelfShipPending(o) {
      var st = String(o.status || "").trim();
      /* cancel requests (owner 9 Dec 2026): Self-Ship AND Easy Ship ones (most have an Amazon ATS label already), until Amazon shows Canceled */
      if (cxRes[nid(o.channelOrderId)] && cxRes[nid(o.channelOrderId)].st === "done" && !cxRes[nid(o.channelOrderId)].dry) return false; /* cancelled by our robot */
      if (/amazon/i.test(o.channel || "") && /^cancel init$/i.test(st)) { if (!shipCheckAt) return false; /* wait for Amazon's status, else old shipped ones flash up */ var cc = (shipCheck || {})[nid(o.channelOrderId)]; return !(cc && (cc.v === "cancelled" || /shipped|delivered/i.test(cc.amz || ""))); }  /* Amazon Shipped = picked up, cannot be cancelled any more (9 Dec 2026: 148 old Easy Ship ones) */
      if (!/amazon/i.test(o.channel || "") || String(o.awb || "").trim()) return false;
      /* owner 19 Nov 2026 ("this is an Easy Ship order, why in Self-Ship"): OMS has no Easy Ship flag - Amazon's own order data
         (shipCheck, from the SP-API snapshot) decides: Easy Ship / cancelled on Amazon / real AWB elsewhere -> not Self-Ship */
      var scv0 = (shipCheck || {})[nid(o.channelOrderId)]; if (scv0 && (scv0.v === "cancelled" || scv0.v === "easyship" || scv0.v === "shipped_real")) return false;
      /* owner 19 Nov 2026: "New" orders WITHOUT a buyer phone are shown too (phone box on the row; the robot uses a phone
         saved from the owner's file, else our pickup number) - before they were hidden */
      if (/^(new|ready to ship|pending|confirmed)$/i.test(st)) return true;
      /* owner 18 Nov 2026 ("these orders are not reflecting"): OMS shows "Shipped" but there is NO tracking number in OMS and
         no ProShip shipment - nobody really shipped them. Show them (SLA up to 7 days back), not ticked, with a warning. */
      var scv = (shipCheck || {})[nid(o.channelOrderId)]; if (scv && (scv.v === "cancelled" || scv.v === "easyship" || scv.v === "shipped_real")) return false;
      if (/^shipped$/i.test(st) && !liveShip(nid(o.channelOrderId))) { var d = ymd(o.slaDate); return !!d && d >= ymd(new Date(Date.now() - 7 * 864e5)); }
      return false;
    }
    function makeRow(id, live) {
      var o = live[0], items = {}, order = [];
      live.forEach(function (x) {
        var key = x.sku || x.productName;
        if (!items[key]) { var Lx = listingOf(x); items[key] = { sku: x.sku || "", name: x.productName || x.sku || "Item", qty: 0, price: num(x.price), ship: 0, line: x,
          mapped: !!(Lx && Lx.c != null), asin: String((Lx && Lx.a) || x.asin || "").toUpperCase() }; order.push(key); }
        var q = num(x.qty) || 1; items[key].qty += q; items[key].ship += num(x.shippingCharge) * q;
      });
      var list = order.map(function (k) { return items[k]; });
      var cod = live.reduce(function (s, x) { return s + num(x.codCollectible); }, 0);
      var isCod = cod > 0 || /^cod$/i.test(String(o.orderType || "").trim());
      var total = list.reduce(function (s, it) { return s + it.price * it.qty + it.ship; }, 0);
      var r = { id: id, o: o, sla: ymd(o.slaDate), items: list, isCod: isCod, cod: r2(cod > 0 ? cod : (isCod ? total : 0)), weight: weightFor(list), state: "ok", note: "Ready" };
      var omsLoss = typeof isOmsOrderLoss === "function" && live.some(function (x) { return isOmsOrderLoss(x); });
      r.omsProfit = r2(live.reduce(function (s, x) { return s + (parseFloat(x.profit) || 0); }, 0));
      var ep = 0, est = 0, all = true; live.forEach(function (x) { var p = lineProfit(x); if (p == null) all = false; else { ep += p.p; est = Math.max(est, p.est); } });
      var shp = liveShip(id), med = freightMedian(account(o.channel));
      r.freight = shp && shp.r > 0 ? shp.r : med != null ? med : est;
      r.freightSrc = shp && shp.r > 0 ? (shp.g === "L" ? "Lorrigo charge" : "ProShip charge") : med != null ? (freightIsLorrigo(account(o.channel)) ? "Lorrigo average (all-in)" : "ProShip average") : "estimate";
      ep -= r.freight;
      r.src = all ? "tool" : "oms";
      r.profit = all ? Math.round(ep) : r.omsProfit;
      var orderVal = live.reduce(function (s, x) { return s + num(x.price) * (num(x.qty) || 1) + num(x.shippingCharge); }, 0);
      /* flagged: our tool's profit decides when it can be worked out (under the robot's rule: Rs 15 or 10% of the order);
         OMS Guru's own flag only for orders our tool cannot price (no cost mapped) */
      /* owner 14 Nov 2026 ("loss orders are not reflecting"): a loss order = profit BELOW the owner's own amount on the loss bar
         ("Ship them only when profit is above Rs [40]", localStorage aikm_loss_above); bar empty = the robot's rule (Rs 15 / 10% of order) */
      var lim = lossLimit(), cut = lim === "" ? Math.min(15, 0.1 * orderVal) : +lim;
      /* owner 14 Nov 2026 (later): "calculate profit on OMS - loss below 40" -> the hold / loss decision uses OMS Guru's profit;
         our tool's profit stays on screen (big) for comparison */
      r.lossVal = Math.round(r.omsProfit || 0);
      /* owner 19 Nov 2026 ("why is it showing in loss" - OMS profit Rs 45 / 73 / 112 were tagged LOSS because OMS's own
         low-margin flag was also used): with an amount on the loss bar ONLY "OMS profit below that amount" counts */
      r.loss = lim === "" ? (omsLoss || r.lossVal < cut) : r.lossVal < cut;
      var missing = [];
      var a12 = (String(o.buyerAddress1 || "").trim() + " " + String(o.buyerAddress2 || "").trim()).trim();
      if (!a12 || /^unknown(\s+unknown)?$/i.test(a12)) missing.push("address (OMS shows Unknown)");
      if (!/^\d{6}$/.test(String(o.buyerPincode || "").trim())) missing.push("pincode");
      if (!o.buyerCity) missing.push("city");
      if (!o.buyerState) missing.push("state");
      if (missing.length) { r.state = "bad"; r.note = "Missing " + missing.join(", "); }
      r.noPhone = phone10(o.buyerPhone).length < 10;
      if (r.noPhone && r.state === "ok" && !/^shipped$/i.test(String(o.status || "").trim())) { r.state = "check"; r.omsShipped = true; r.note = "No buyer phone in OMS \u2014 type it below (empty = saved phone, else our pickup number), then tick to ship"; }
      if (/^shipped$/i.test(String(o.status || "").trim())) {
        r.omsShipped = true;
        var sc = (shipCheck || {})[id]; r.fake = !!(sc && sc.v === "amazon_shipped_no_awb");
        var why = sc && sc.v === "amazon_shipped_no_awb" ? "Fake-shipped: Amazon shows Shipped, but no AWB in ProShip / NimbusPost / Zippy \u2014 ship it now"
          : sc && sc.v === "unshipped" ? "Amazon still Unshipped (OMS is wrong) \u2014 ship it now" : "OMS says Shipped, but no AWB \u2014 check, then tick to ship";
        if (r.state === "ok") { r.state = "check"; r.note = why + (r.noPhone ? ". No buyer phone in OMS: type it below (empty = our pickup number)" : ""); }
      }
      if (/^cancel init$/i.test(String(o.status || "").trim()) || ((shipCheck || {})[id] || {}).v === "cancelreq") {
        r.cancelReq = true; r.state = "bad"; r.omsShipped = false; r.sel = false; r.loss = false;
        var shc = liveShip(id), cc = (shipCheck || {})[id] || {}, omsAwb = String(o.awb || "").trim(), shippedAmz = /shipped|delivered/i.test(cc.amz || "");
        r.cancelEs = !!cc.es || /^ats$/i.test(String(o.courier || "").trim());
        r.note = (r.cancelEs ? "Easy Ship \u00b7 " : "Self-ship \u00b7 ") + (shippedAmz ? "Amazon already shows " + cc.amz + " \u2014 too late to cancel; refuse / return the parcel"
          : shc ? "booked on ProShip (AWB " + shc.a + "): cancel that shipment, then cancel on Amazon"
          : r.cancelEs && omsAwb ? "label made (AWB " + omsAwb + "), not picked up yet \u2014 cancel on Amazon now, keep the parcel"
          : "do NOT ship \u2014 cancel on Amazon (reason: Buyer cancelled)") + (cc.amz && !shippedAmz ? " \u00b7 Amazon: " + cc.amz : "") + (cc.bcr ? " \u00b7 Buyer: " + cc.bcr : "");
        r.cxOk = !shippedAmz && !shc; /* robot may cancel it (it re-checks Amazon first) */
      }
      return r;
    }
    /* buyer details saved from the owner's OMS file (aikm_admin/proshipPhones, owner 19 Nov 2026): OMS shows "Unknown" once an
       order is marked Shipped. 1 read per console load; shown on the row so the owner sees the real address before shipping. */
    var savedBuyers = null, shipCheck = {}, shipCheckAt = 0, cxRes = {}, cxLive = null, cxHooked = false;
    /* Amazon cancel robot results (tools/amazon-cancel.js, owner 9 Dec 2026): main aikm_admin/amazonCancel. 1 listener, changes only when the robot runs. */
    function hookCx() {
      var d = db(); if (!d || cxHooked) return; cxHooked = true;
      d.collection("aikm_admin").doc("amazonCancel").onSnapshot(function (x) {
        var v = (x.exists && x.data()) || {}; cxRes = v.r || {}; cxLive = v.live || null;
        if (shipCheckAt) buildPool();
      }, function () { cxHooked = false; });
    }
    function cxStart(ids, dry, btn) {
      var rows = lastRows.filter(function (r) { return ids.indexOf(r.id) >= 0 && r.cxOk; });
      if (!rows.length) { alert("None of these can be cancelled by the robot (already shipped on Amazon or booked on ProShip)."); return; }
      if (rows.length > 100) rows = rows.slice(0, 100);
      if (!dry && !confirm("Cancel " + rows.length + " order(s) on Amazon?\n\nReason sent: Buyer cancelled.\nThis CANNOT be undone.\n\n" + rows.slice(0, 12).map(function (r) { return r.id + "  (" + account(r.o.channel) + ")"; }).join("\n") + (rows.length > 12 ? "\n\u2026and " + (rows.length - 12) + " more" : ""))) return;
      if (typeof window.aikmGhDispatch !== "function") { alert("Please reload the console (Ctrl + Shift + R) and try again."); return; }
      var old = btn.textContent; btn.disabled = true; btn.textContent = "Starting\u2026";
      var who = ""; try { who = (window.firebase && firebase.auth && firebase.auth().currentUser && firebase.auth().currentUser.email) || ""; } catch (e) {}
      window.aikmGhDispatch("amazon-cancel.yml", { orders: rows.map(function (r) { return r.id + ":" + account(r.o.channel); }).join(","), dry: dry ? "true" : "false", requested_by: who || "console" })
        .then(function () { btn.textContent = dry ? "\u2713 Checking \u2014 result here in ~2 min" : "\u2713 Sent to robot \u2014 result here in 2\u201310 min"; })
        .catch(function (e) { alert(e.message || e); btn.textContent = old; })
        .then(function () { setTimeout(function () { btn.disabled = false; btn.textContent = old; }, 120000); });
    }
    function loadSavedBuyers() {
      var d = db(); if (!d || savedBuyers) return; savedBuyers = {};
      d.collection("aikm_admin").doc("proshipPhones").get().then(function (x) { savedBuyers = (x.exists && x.get("p")) || {}; buildPool(); }).catch(function () {});
      /* Amazon's own status for OMS-"Shipped"-without-AWB orders (robot overdue-check.js, every 2 h): aikm_admin/shipCheck. 1 read per load. */
      hookCx();
      d.collection("aikm_admin").doc("shipCheck").get().then(function (x) { shipCheck = (x.exists && x.get("v")) || {}; shipCheckAt = Date.now(); buildPool(); }).catch(function () {});
    }
    function withSaved(o) {
      var sb = savedBuyers && savedBuyers[nid(o.channelOrderId)], b = sb && sb.b;
      var unk = /^unknown$/i.test(String(o.buyerAddress1 || "").trim()) || !String(o.buyerAddress1 || "").trim();
      var x = o;
      if (b && unk) x = Object.assign({}, o, { buyerName: b.n || o.buyerName, buyerAddress1: b.a1 || "", buyerAddress2: b.a2 || "", buyerCity: b.c || o.buyerCity, buyerState: b.s || o.buyerState, buyerPincode: String(b.z || o.buyerPincode || ""), _savedAddr: 1 });
      if (sb && sb.p && phone10(x.buyerPhone).length < 10) { if (x === o) x = Object.assign({}, o); x.buyerPhone = sb.p; x._savedPh = 1; }
      return x;
    }
    function buildPool() {
      hookLix(); loadSavedBuyers();
      var data = window.omsOrdersRaw || [], by = {};
      data.forEach(function (o) { if (!isSelfShipPending(o)) return; var k = nid(o.channelOrderId); if (k) (by[k] = by[k] || []).push(withSaved(o)); });
      var keep = {}; pool.forEach(function (r) { keep[r.id] = r; });
      pool = Object.keys(by).map(function (id) {
        var r = makeRow(id, by[id]), old = keep[id];
        if (old) { if (old.phone) r.phone = old.phone; if (old.wTouched) { r.weight = old.weight; r.wTouched = true; } if (old.touched) { r.sel = old.sel; r.touched = true; } }
        return r;
      });
      var accts = {}; pool.forEach(function (r) { accts[account(r.o.channel)] = 1; });
      var sel = $("psAcct"), cur = sel.value;
      sel.innerHTML = '<option value="">All accounts</option>' + Object.keys(accts).sort().map(function (a) { return "<option" + (a === cur ? " selected" : "") + ">" + esc(a) + "</option>"; }).join("");
      $("psPoolNote").textContent = data.length ? pool.length + " orders waiting" : "OMS data loading\u2026";
      
      renderDates();
    }
    function recentCut() { var c = new Date(); c.setDate(c.getDate() - 6); return ymd(c.toDateString()); }
    function niceDay(k) {
      var t = todayYmd(), p = k.split("-"), d = new Date(+p[0], +p[1] - 1, +p[2]);
      var tm = new Date(); tm.setDate(tm.getDate() + 1);
      var label = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
      if (k === t) return "Today \u00b7 " + label;
      if (k === ymd(tm.toDateString())) return "Tomorrow \u00b7 " + label;
      var yd = new Date(); yd.setDate(yd.getDate() - 1);
      if (k === ymd(yd.toDateString())) return "Yesterday \u00b7 " + label;
      return d.toLocaleDateString("en-IN", { weekday: "short" }) + " \u00b7 " + label;
    }
    function viewBase() {
      if (poolView()) return pool.filter(function (r) { return poolKind(r) === view; });
      return shipRows.filter(function (r) { return r.stage === view; });
    }
    function acctOf(r) { return r.acct || account(r.o.channel); }
    function renderTabs() {
      buildShipRows();
      var n = { toship: 0, hold: 0, cancelreq: 0, failed: 0, fake: 0, shipped: 0, delivered: 0, rto: 0 };
      pool.forEach(function (r) { if (selAcct && acctOf(r) !== selAcct) return; var k = poolKind(r); if (k) n[k]++; });
      shipRows.forEach(function (r) { if (selAcct && acctOf(r) !== selAcct) return; n[r.stage]++; });
      $("hubTabs").innerHTML = VIEWS.map(function (v) {
        return '<button type="button" data-v="' + v[0] + '" class="' + (v[0] === view ? "on " : "") + (v[0] === "hold" || v[0] === "failed" || v[0] === "fake" || v[0] === "cancelreq" ? "hold" : "") + '"' + ((v[0] === "failed" || v[0] === "fake" || v[0] === "cancelreq") && !n[v[0]] ? ' style="display:none"' : "") + '>' + v[1] + " <span>" + n[v[0]] + "</span></button>";
      }).join("");
      document.querySelectorAll("#hubTabs button").forEach(function (b) { b.addEventListener("click", function () { if (view !== b.dataset.v) { view = b.dataset.v; selDate = "all"; renderDates(); } }); });
    }
    function renderDates() {
      renderTabs();
      $("hubDateLbl").textContent = poolView() ? "SLA" : "SLA \u00b7 labels";
      
      var t = todayYmd(), counts = {}, over = 0, tot = 0;
      /* shipped / delivered / RTO tabs (owner 18 Dec 2026: "no option for yesterday labels"): the last 7 days get their own
         date chip (Today, Yesterday, ...) so their labels can be downloaded; older dates are grouped under "Older" */
      var ship = !poolView(), cut = recentCut();
      viewBase().forEach(function (r) { if (selAcct && acctOf(r) !== selAcct) return; tot++; if (r.sla && r.sla < (ship ? cut : t)) over++; else counts[r.sla || "none"] = (counts[r.sla || "none"] || 0) + 1; });
      var keys = Object.keys(counts).sort(), dk = keys.filter(function (k) { return k !== "none"; });
      var dOpt = function (k) { return [k, niceDay(k), counts[k]]; }, noneOpt = counts.none ? [["none", "No SLA date", counts.none]] : [];
      var opts = (tot ? [["all", "All orders", tot]] : []).concat(ship
        ? dk.reverse().map(dOpt).concat(over ? [["overdue", "Older", over]] : []).concat(noneOpt)
        : (over ? [["overdue", "Overdue", over]] : []).concat(dk.map(dOpt)).concat(noneOpt));
      if (!opts.some(function (o) { return o[0] === selDate; })) selDate = "all";
      $("psDates").innerHTML = opts.length ? opts.map(function (o) {
        return '<button type="button" class="nb-chip' + (o[0] === selDate ? " on" : "") + (o[0] === "overdue" && !ship ? " over" : "") + '" data-k="' + o[0] + '">' + esc(o[1]) + " <span>" + o[2] + "</span></button>";
      }).join("") : '<span class="nb-muted">Nothing here right now.</span>';
      document.querySelectorAll("#psDates .nb-chip").forEach(function (b) { b.addEventListener("click", function () { selDate = b.dataset.k; renderDates(); }); });
      pickRows();
    }
    function pickRows() {
      var t = todayYmd();
      var q = selQ.toLowerCase().replace(/\s+/g, " ").trim();
      if (!poolView()) { renderShip(q, t); return; }
      $("hubShipWrap").style.display = "none"; $("psPoolWrap").style.display = ""; $("psShip").style.display = ""; lblBtnText();
      lastRows = viewBase().filter(function (r) {
        if (selAcct && account(r.o.channel) !== selAcct) return false;
        if (q) {
          var o = r.o, hay = [r.id, o.buyerName, o.buyerCity, o.buyerState, o.buyerPincode, o.buyerAddress1, o.buyerAddress2, account(o.channel)]
            .concat(r.items.map(function (it) { return it.name + " " + it.sku; })).join(" ").toLowerCase();
          if (hay.indexOf(q) < 0) return false;
        }
        if (selDate === "all") return true;
        if (selDate === "overdue") return r.sla && r.sla < t;
        if (selDate === "none") return !r.sla;
        return r.sla === selDate;
      }).sort(function (a, b) {
        if (pSort) return pSort * ((a.profit || 0) - (b.profit || 0)) || a.id.localeCompare(b.id);
        /* default: loss / low-profit orders on top, lowest profit first (owner 14 Nov 2026); the rest by SLA date */
        return (b.loss - a.loss) || (a.loss && b.loss ? (a.lossVal || 0) - (b.lossVal || 0) : 0) ||
          (a.sla || "9999").localeCompare(b.sla || "9999") || account(a.o.channel).localeCompare(account(b.o.channel)) || a.id.localeCompare(b.id);
      });
      lastRows.forEach(function (r) {
        r.ship = liveShip(r.id);
        if (!r.touched) r.sel = r.state === "ok" && !inFile[r.id] && (!r.loss || profitOk(r));
        if ((r.state !== "ok" && !(r.omsShipped && r.touched)) || r.ship) r.sel = false;
      });
      render();
    }
    function build() { buildPool(); }

    function renderShip(q, t) {
      $("psPoolWrap").style.display = "none"; $("hubShipWrap").style.display = ""; $("psShip").style.display = "none";
      var rows = viewBase().filter(function (r) {
        if (selAcct && r.acct !== selAcct) return false;
        if (q) {
          var o = r.o, hay = [r.id, r.v.a, r.v.c, o.buyerName, o.buyerCity, o.buyerPincode, r.acct].concat(Object.keys(r.items)).join(" ").toLowerCase();
          if (hay.indexOf(q) < 0) return false;
        }
        if (selDate === "all") return true;
        if (selDate === "overdue") return r.sla && r.sla < recentCut();
        if (selDate === "none") return !r.sla;
        return r.sla === selDate;
      });
      /* owner 23 Dec 2026: courier-wise (ATS / Amazon, Shadowfax, others A-Z) + product name A-Z inside each courier, chips to pick one courier,
         so "tick all -> Download labels" gives all ATS labels at one go, then all Shadowfax ones (label PDF keeps the same order) */
      var cg = function (v) { var c = String(v.c || "").toLowerCase(); return /\bats\b|amazon|amz/.test(c) ? "0ATS" : /shadowfax/.test(c) ? "1Shadowfax" : c ? "2" + (String(v.c).split(/\s+/)[0]) : "9Other"; };
      var cCount = {}; rows.forEach(function (r) { var g = cg(r.v); cCount[g] = (cCount[g] || 0) + 1; });
      if (selCour && !cCount[selCour]) selCour = "";
      if (selCour) rows = rows.filter(function (r) { return cg(r.v) === selCour; });
      var pn = function (r) { var k = Object.keys(r.items); return (k.length > 1 ? "1" : "0") + k.map(function (x) { return x.toLowerCase(); }).sort().join(" | "); };
      rows.sort(function (a, b) { var ga = cg(a.v), gb = cg(b.v); if (ga !== gb) return ga < gb ? -1 : 1; var na = pn(a), nb = pn(b); return na < nb ? -1 : na > nb ? 1 : (b.v.t || 0) - (a.v.t || 0); });
      (function () { var w = $("hubShipWrap"), bar = $("hubCour"); if (!w) return;
        if (!bar) { bar = document.createElement("div"); bar.id = "hubCour"; bar.className = "hub-cour"; w.insertBefore(bar, w.firstChild);
          bar.addEventListener("click", function (e) { var b = e.target.closest("[data-cg]"); if (!b) return; selCour = b.dataset.cg; shipSel = {}; pickRows(); }); }
        var tot = Object.keys(cCount).reduce(function (s, k) { return s + cCount[k]; }, 0);
        bar.innerHTML = '<span class="hub-cour-l">Courier</span><button type="button" data-cg="" class="' + (selCour ? "" : "on") + '">All \u00b7 ' + tot + "</button>" +
          Object.keys(cCount).sort().map(function (g) { return '<button type="button" data-cg="' + esc(g) + '" class="' + (selCour === g ? "on" : "") + '">' + esc(g.slice(1)) + " \u00b7 " + cCount[g] + "</button>"; }).join("") +
          '<span class="hub-cour-h">Sorted courier-wise, then by product. Pick a courier \u2192 tick all \u2192 Download labels.</span>'; })();
      var B = { pickup: 0, pfail: 0, transit: 0, ofd: 0, issue: 0 }; rows.forEach(function (r) { B[bucketOf(r.v)]++; });
      $("psKpis").innerHTML = kpi("Orders", rows.length, "") +
        (view === "shipped" ? kpi("Pickup pending", B.pickup, B.pickup ? "nb-warnk" : "", "Not picked up yet (incl. Out for pickup)") + kpi("In transit", B.transit, "nb-ok") +
          kpi("Out for delivery", B.ofd, "nb-ok") + kpi("Pickup failed / issue", B.pfail + B.issue, B.pfail + B.issue ? "nb-bad" : "") :
          kpi("Accounts", Object.keys(rows.reduce(function (m, r) { m[r.acct] = 1; return m; }, {})).length, "")) +
        avgShipKpi(rows.map(function (r) { return r.v; }));
      $("hubShipBody").innerHTML = rows.length ? rows.slice(0, 1500).map(function (r) {
        var o = r.o, v = r.v, st = prettySt(v), cls = r.stage === "delivered" ? "d" : r.stage === "rto" ? "r" : /pickup pending/i.test(st) ? "" : "t";
        var its = Object.keys(r.items), itTxt = its.map(function (k) { return k + " \u00d7 " + r.items[k]; }).join(" + ");
        var canCancel = r.stage === "shipped" && (bucketOf(v) === "pickup" || bucketOf(v) === "pfail");
        return '<tr' + (shipSel[r.id] ? ' class="hs-on"' : "") + ">" +
          '<td class="hs-ck"><input type="checkbox" class="hub-lsel" data-id="' + esc(r.id) + '"' + (shipSel[r.id] ? " checked" : "") + "></td>" +
          '<td class="hs-nw"><b>' + (r.sla ? esc(niceDay(r.sla)) : "\u2014") + "</b></td>" +
          '<td class="hs-nw"><span class="hs-mono">' + esc(r.id) + '</span><span class="hs-acc">' + esc(r.acct) + "</span></td>" +
          '<td class="hs-buy"><b>' + esc(o.buyerName || "\u2014") + "</b><span>" + esc([o.buyerCity, o.buyerPincode].filter(Boolean).join(" \u00b7 ")) + "</span></td>" +
          '<td class="hs-it" title="' + esc(itTxt) + '">' + (its.length ? esc(its[0]) + ' <em>\u00d7 ' + r.items[its[0]] + "</em>" + (its.length > 1 ? ' <i class="hs-more">+' + (its.length - 1) + "</i>" : "") : "") + "</td>" +
          '<td class="hs-nw"><span class="hs-mono">' + esc(v.a) + '</span><span class="hs-cour">' + esc(v.c || (v.g === "L" ? "Lorrigo" : "ProShip")) + (v.g === "L" ? ' <b class="hs-lg" title="Booked through Lorrigo">Lorrigo</b>' : "") + "</span></td>" +
          '<td><span class="hub-st ' + cls + '">' + esc(st) + "</span></td>" +
          '<td class="hs-nw">' + (v.sd ? '<span class="hs-sd' + (r.sla && v.sd > r.sla ? " late" : "") + '" title="Ship Date on the ATS label' + (r.sla && v.sd > r.sla ? " - LATER than Amazon ship-by " + esc(niceDay(r.sla)) : "") + '">' + esc(niceDay(v.sd)) + "</span>" : '<span class="nb-muted">\u2014</span>') + "</td>" +
          '<td class="hs-nw hs-time">' + (v.t ? esc(when(v.t)) + "<span>" + esc(ago(v.t)) + "</span>" : "") + "</td>" +
          '<td class="hs-act"><button type="button" class="hs-ib hub-lbl" data-id="' + esc(r.id) + '" title="Download this label (PDF)"><i class="ti ti-printer"></i><span>Label</span></button>' +
          (canCancel ? '<button type="button" class="hs-ib hs-cx ps-x" data-awb="' + esc(v.a) + '" data-id="' + esc(r.id) + '" title="Cancel this shipment"><i class="ti ti-x"></i></button>' : "") + "</td></tr>";
      }).join("") : '<tr><td colspan="10" class="nb-muted" style="text-align:center;padding:22px !important;">Nothing here.</td></tr>';
      shipShown = rows.slice(0, 1500).map(function (r) { return r.id; });
      rows.forEach(function (r) { lblInfo[r.id] = { acct: r.acct || "", items: Object.keys(r.items).map(function (k) { return [k, r.items[k]]; }) }; });
      Object.keys(shipSel).forEach(function (k) { if (shipShown.indexOf(k) < 0) delete shipSel[k]; });
      $("hubShipBody").querySelectorAll(".hub-lsel").forEach(function (c) { c.addEventListener("change", function () { if (c.checked) shipSel[c.dataset.id] = 1; else delete shipSel[c.dataset.id]; c.closest("tr").classList.toggle("hs-on", c.checked); lblBtnText(); }); });
      $("hubShipBody").querySelectorAll(".hub-lbl").forEach(function (b) { b.addEventListener("click", function () { labelsFor([b.dataset.id], b); }); });
      var all = $("hubShipAll"); if (all) all.checked = shipShown.length > 0 && shipShown.every(function (k) { return shipSel[k]; });
      lblBtnText();
      $("hubShipBody").querySelectorAll(".ps-x").forEach(function (b) { b.addEventListener("click", function () { cancelShip(b.dataset.id, b.dataset.awb); }); });
      $("psResult").style.display = "block";
      $("psNote").textContent = "Labels: tick orders (or press Label on one), then Download. Nothing ticked = all labels of the SLA date chip.";
    }
    function kpi(l, n, cls, tip) { return '<div class="nb-kpi ' + cls + '"' + (tip ? ' title="' + esc(tip) + '"' : "") + '><div class="nb-kpi-n">' + n + '</div><div class="nb-kpi-l">' + l + "</div></div>"; }
    /* Average ProShip shipping cost (owner 14 Nov 2026): real freight incl. GST that ProShip charged (proshipIndex r) */
    function avgShipKpi(list) {
      freightMedian("");
      if (list) { /* Shipped / Delivered / RTO tabs (owner 22 Dec 2026): ProShip and Lorrigo apart, all-in, for the rows shown */
        var gg = { P: { n: 0, fr: 0, rc: 0, rtoN: 0 }, L: { n: 0, fr: 0, rc: 0, rtoN: 0 } };
        list.forEach(function (v) { if (!v || !(v.r > 0) || v.s === "cancelled") return; var a = v.g === "L" ? "L" : "P", rc = num(v.rc) > 0 ? num(v.rc) : 0; gg[a].n++; gg[a].fr += v.r; gg[a].rc += rc; if (rc) gg[a].rtoN++; });
        var one2 = function (a, name) { var x = gg[a]; if (!x.n) return kpi("Avg shipping \u00b7 " + name, "\u2014", "", "No " + name + " shipments in this list");
          var add = (frAgg[a] && frAgg[a].add) || 0, v = (x.fr + x.rc) / x.n + add;
          return kpi("Avg shipping \u00b7 " + name + " (all-in)", "\u20b9" + v.toFixed(1), "", name + " \u00b7 " + x.n + " shipments shown\nFreight avg \u20b9" + (x.fr / x.n).toFixed(1) +
            "\nRTO charges: \u20b9" + x.rc.toFixed(0) + " on " + x.rtoN + " parcels\nWeight disputes: \u20b9" + add.toFixed(1) + " per shipment (Settings)"); };
        return one2("P", "ProShip") + one2("L", "Lorrigo");
      }
      freightMedian("");
      var one = function (a, name) { var x = frAgg[a]; if (!x || !x.n) return kpi("Avg shipping \u00b7 " + name, "\u2014", "", "No " + name + " shipments in the last 14 days");
        var tip = name + " \u00b7 last 14 days \u00b7 " + x.n + " shipments\nFreight: \u20b9" + x.fr.toFixed(0) + " (avg \u20b9" + (x.fr / x.n).toFixed(1) + ")" +
          "\nRTO charges: \u20b9" + x.rc.toFixed(0) + " on " + x.rtoN + " returned parcels" +
          "\nWeight disputes: \u20b9" + x.wd.toFixed(0) + (x.wd ? "" : " (type them in Settings)") +
          "\nAll-in average = (freight + RTO + disputes) \u00f7 shipments";
        return kpi("Avg shipping \u00b7 " + name + " (all-in)", "\u20b9" + x.v.toFixed(1), "", tip); };
      return one("P", "ProShip") + one("L", "Lorrigo");
    }
    function crCopy(t, btn) {
      var ok = function () { var o = btn.textContent; btn.textContent = "\u2713 Copied"; setTimeout(function () { btn.textContent = o; }, 1500); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, function () { prompt("Copy:", t); }); else prompt("Copy:", t);
    }
    function render() {
      var sel = 0, bad = 0, done = 0, loss = 0, minus = 0;
      var selP = 0; lastRows.forEach(function (r) { if (r.sel) { sel++; selP += r.profit || 0; } if (r.state !== "ok") bad++; if (r.ship) done++; if (r.loss) loss++; if (r.lossVal < 0) minus++; });
      $("psKpis").innerHTML =
        kpi(view === "hold" ? "On hold" : view === "fake" ? "Fake-shipped (Amazon Shipped, no AWB)" : view === "cancelreq" ? "Buyer asked to cancel" : "Orders to ship", lastRows.length, view === "cancelreq" ? "nb-bad" : "") + kpi("Selected to ship", sel, "nb-ok") + kpi("Expected profit (selected)", rs(Math.round(selP)), selP < 0 ? "nb-bad" : "nb-ok") +
        kpi(lossLimit() === "" ? "Loss / low profit" : "OMS profit below \u20b9" + lossLimit(), loss, loss ? "nb-bad" : "", minus + " of them are a real loss in OMS (profit in minus)") + kpi("Need a fix", bad, bad ? "nb-bad" : "") + avgShipKpi();
      if (view === "cancelreq" && lastRows.length) $("psKpis").insertAdjacentHTML("afterbegin", '<div class="ps-cr-bar"><b>Cancel these on Amazon</b> \u2014 Seller Central \u2192 Orders \u2192 open the order \u2192 <b>Cancel order</b> \u2192 reason <b>Buyer cancelled</b>. Sign in to the right account first (account name is under each order ID). They disappear here once Amazon shows them cancelled (within ~40 min).' +
        ' <button type="button" id="psCrCopy" class="ps-cr-btn">\u29c9 Copy ' + lastRows.length + " order IDs</button>" +
        (function () { var n = lastRows.filter(function (r) { return r.cxOk; }).length; return n ? ' <button type="button" id="psCxAll" class="ps-cr-btn ps-cx-go">\u2716 Robot: cancel ' + Math.min(n, 100) + " on Amazon</button>" +
          ' <button type="button" id="psCxDry" class="ps-cr-btn" title="Robot reads each order on Amazon and says if it can be cancelled - sends nothing">Check only</button>' : ""; })() +
        (cxLive ? '<div class="nb-small" style="margin-top:6px">Robot: ' + esc(cxLive.step || "") + " \u00b7 " + when(cxLive.at) + "</div>" : "") + "</div>");
      var body = $("psBody");
      body.innerHTML = lastRows.length ? lastRows.map(function (r, i) {
        var o = r.o, ok = r.state === "ok", sh = r.ship, f = inFile[r.id], err = jobRes[r.id] && jobRes[r.id].e;
        var tag = sh ? "nb-tag-ok" : !ok || err || r.loss ? "nb-tag-bad" : f ? "nb-tag-warn" : "nb-tag-ok";
        var note = sh ? "Shipped \u00b7 " + (sh.c || (sh.g === "L" ? "Lorrigo" : "ProShip")) + (sh.g === "L" ? " \u00b7 Lorrigo" : "") : !ok ? r.note : err ? "Not shipped" : r.loss ? (profitOk(r) ? "Low profit \u00b7 shipping" : r.profit < 0 ? "Real loss \u2014 on hold" : "Profit below \u20b9" + lossLimit() + " \u2014 on hold") : f ? "In " + f.w + " file " + when(f.t) : "Ready";
        var jr = jobRes[r.id] || {};
        var under = sh ? '<div class="cx-awb" style="margin-top:5px;">' + esc(sh.a) + "</div>" +
          (jr.g ? '<div class="nb-muted nb-small">' + (jr.ats ? "ATS \u00b7 " : "") + "sent " + jr.g + " g</div>" : "") +
          (jr.warn ? '<div class="nb-small" style="color:var(--x-red);max-width:240px;white-space:normal;margin-top:3px;">\u26a0 ' + esc(jr.warn) + "</div>" : "") +
          '<div style="display:flex;gap:6px;align-items:center;margin-top:6px;"><button type="button" class="hub-lbl" data-id="' + esc(r.id) + '" title="Download this label (PDF)"><i class="ti ti-printer"></i> Label</button>' +
          '<button type="button" class="ps-x" data-awb="' + esc(sh.a) + '" data-id="' + esc(r.id) + '">Cancel shipment</button></div>'
          : err ? '<div class="nb-muted nb-small" style="margin-top:5px;max-width:220px;white-space:normal;">' + esc(err) + "</div>" : "";
        return '<tr class="' + (r.sel || sh ? "" : "nb-row-out") + (r.loss && !sh ? " nb-row-loss" : "") + '">' +
          '<td><input type="checkbox" class="ps-sel" data-i="' + i + '"' + (r.sel ? " checked" : "") + ((ok || (r.omsShipped && r.state !== "bad")) && !sh ? "" : " disabled") + "></td>" +
          '<td><div class="ps-sla' + (r.sla && r.sla < todayYmd() ? " over" : "") + '">' + (r.sla ? esc(niceDay(r.sla)) : '<span class="nb-muted">\u2014</span>') + "</div>" +
            (r.sla && r.sla < todayYmd() ? '<div class="nb-small" style="color:var(--x-red);">Overdue</div>' : "") + "</td>" +
          '<td><div class="cx-awb">' + esc(r.id) + '</div><div class="nb-muted nb-small">' + esc(account(o.channel)) + "</div>" +
            '<div style="margin-top:6px;">' + (r.isCod ? '<span class="nb-pay nb-cod">COD ' + rs(r.cod) + "</span>" : '<span class="nb-pay">Prepaid</span>') + "</div></td>" +
          '<td><div class="nb-name">' + esc(o.buyerName || "") + "</div>" +
            '<div class="ps-addr">' + esc([o.buyerAddress1, o.buyerAddress2].filter(Boolean).join(", ")) + "</div>" +
            '<div class="nb-muted nb-small">' + esc([o.buyerCity, o.buyerState, o.buyerPincode].filter(Boolean).join(" \u00b7 ")) + "</div></td>" +
          '<td class="ps-items">' + r.items.map(function (it, k) { return "<div>" + esc(it.name) + " <b>\u00d7 " + it.qty + '</b> <span class="nb-muted nb-small">' + rs(it.price) + "</span>" +
            ' <button type="button" class="hub-map' + (it.mapped ? "" : " need") + '" data-i="' + i + '" data-k="' + k + '" title="' + (it.mapped ? "Change the mapping on the Amazon page" : "No cost mapped - map it on the Amazon page") + '">' +
            (it.mapped ? '<i class="ti ti-link"></i> Remap' : '<i class="ti ti-link-plus"></i> Map') + "</button></div>"; }).join("") + "</td>" +
          '<td class="r"><div class="hub-pf ' + (r.src === "tool" && r.profit < 0 ? "neg" : "ok") + '"' +
            (r.src === "oms" ? ' title="No cost mapped for this product in the Amazon tool - OMS Guru profit shown"' : ' title="Our tool: price + 85% shipping - cost - courier - Amazon fees - GST on margin - Rs 3"') + ">" +
            (r.src === "tool" ? rs(r.profit) : '<span class="nb-muted nb-small">no cost</span>') + "</div>" +
            '<div class="hub-oms" title="OMS Guru profit - decides loss / On hold">' + (r.loss ? '<span class="nb-loss">LOSS \u00b7 ' + rs(r.lossVal) + "</span>" : "OMS " + rs(r.lossVal)) + "</div>" +
            (r.src === "tool" ? '<div class="hub-oms" title="Courier cost used: ' + esc(r.freightSrc) + '">ship ' + rs(r.freight) + " \u00b7 " + ({ "ProShip charge": "ProShip", "Lorrigo charge": "Lorrigo", "ProShip average": "ProShip avg", "Lorrigo average (all-in)": "Lorrigo avg" }[r.freightSrc] || "est.") + "</div>" : "") + "</td>" +
          '<td class="r"><input type="number" step="0.01" min="0.01" class="nb-w" data-i="' + i + '" value="' + r.weight + '"' + (sh ? " disabled" : "") + "></td>" +
          '<td><span class="nb-tag ' + tag + '">' + esc(note) + "</span>" + under +
            (r.cancelReq && cxRes[r.id] ? '<div class="nb-small" style="margin-top:6px;max-width:260px;white-space:normal;color:' + (cxRes[r.id].st === "error" ? "var(--x-red)" : cxRes[r.id].st === "skipped" ? "#B54708" : "#067647") + '">Robot' + (cxRes[r.id].dry ? " check" : "") + ": " + esc(cxRes[r.id].msg) + "</div>" : "") +
            (r.cancelReq && r.cxOk ? '<div style="margin-top:6px"><button type="button" class="ps-cr-btn ps-cx-go" data-cx="' + esc(r.id) + '">\u2716 Cancel by robot</button></div>' : "") +
            (r.cancelReq ? '<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap"><a class="ps-cr-btn" target="_blank" rel="noopener" href="https://sellercentral.amazon.in/orders-v3/order/' + encodeURIComponent(r.id) + '">Cancel on Amazon \u2197</a>' +
              '<button type="button" class="ps-cr-btn" data-cp="' + esc(r.id) + '">\u29c9 Copy ID</button></div>' : "") +
            (r.noPhone && !sh ? '<div style="margin-top:6px"><input type="tel" class="nb-ph" data-i="' + i + '" maxlength="14" placeholder="Buyer phone (Seller Central)" value="' + esc(r.phone || "") + '" style="width:170px;height:30px;border:1px solid var(--x-line);border-radius:8px;padding:0 8px;font-size:12px"></div>' : "") + "</td></tr>";
      }).join("") : '<tr><td colspan="8" class="nb-muted" style="text-align:center;padding:22px !important;">' + (pool.length ? "No orders here." : "No self-ship orders waiting right now.") + "</td></tr>";
      body.querySelectorAll(".nb-w").forEach(function (inp) {
        inp.addEventListener("change", function () {
          var r = lastRows[+inp.dataset.i], w = num(inp.value);
          if (!(w > 0)) { inp.value = r.weight; return; }
          r.weight = r2(w); r.wTouched = true;
          if (r.items.length === 1 && r.items[0].sku) { settings.skuWeights[r.items[0].sku] = r2(w / r.items[0].qty); saveSettings(); }
        });
      });
      body.querySelectorAll(".ps-sel").forEach(function (cb) {
        cb.addEventListener("change", function () { var r = lastRows[+cb.dataset.i]; r.sel = cb.checked; r.touched = true; render(); });
      });
      body.querySelectorAll(".nb-ph").forEach(function (inp) {
        inp.addEventListener("change", function () { var r = lastRows[+inp.dataset.i]; r.phone = inp.value.trim(); if (r.phone) { r.sel = true; r.touched = true; render(); } });
      });
      var crc = $("psCrCopy"); if (crc) crc.onclick = function () { crCopy(lastRows.map(function (r) { return r.id; }).join("\n"), crc); };
      body.querySelectorAll(".ps-cr-btn[data-cp]").forEach(function (b) { b.onclick = function () { crCopy(b.dataset.cp, b); }; });
      body.querySelectorAll(".ps-cx-go[data-cx]").forEach(function (b) { b.onclick = function () { cxStart([b.dataset.cx], false, b); }; });
      var cxa = $("psCxAll"); if (cxa) cxa.onclick = function () { cxStart(lastRows.map(function (r) { return r.id; }), false, cxa); };
      var cxd = $("psCxDry"); if (cxd) cxd.onclick = function () { cxStart(lastRows.map(function (r) { return r.id; }), true, cxd); };
      body.querySelectorAll(".ps-x").forEach(function (b) { b.addEventListener("click", function () { cancelShip(b.dataset.id, b.dataset.awb); }); });
      lastRows.forEach(function (r) { if (r.ship) lblInfo[r.id] = { acct: acctOf(r), items: (r.items || []).map(function (x) { return [x.name, x.qty]; }) }; });
      body.querySelectorAll(".hub-lbl").forEach(function (b) { b.addEventListener("click", function () { labelsFor([b.dataset.id], b); }); });
      lblBtnText();
      body.querySelectorAll(".hub-map").forEach(function (b) { b.addEventListener("click", function () { var r = lastRows[+b.dataset.i]; if (r) openMap(r, r.items[+b.dataset.k]); }); });
      var okRows = lastRows.filter(function (r) { return (r.state === "ok" || (r.omsShipped && r.state !== "bad")) && !r.ship && (view === "hold" || view === "fake" || !r.loss || profitOk(r)); });
      $("psAll").checked = okRows.length > 0 && okRows.every(function (r) { return r.sel; });
      $("psResult").style.display = "block";
      $("psShip").disabled = !sel || busy;
      $("psShip").innerHTML = busy ? '<i class="ti ti-loader-2 ps-spin"></i> Shipping\u2026' : '<i class="ti ti-truck-delivery"></i> Ship ' + (sel ? sel + " order" + (sel > 1 ? "s" : "") + " " : "") + viaText();
      $("psNote").textContent = busy ? "" : sel ? "" : done && done === lastRows.length ? "All orders in this view are shipped." : "Tick at least one order.";
    }

    /* ---------- ship ---------- */
    var LAST = "aikm_ps_job", unsub = null;
    /* Ship via (owner 22 Dec 2026, Lorrigo = 2nd aggregator): saved per computer */
    var VIAK = "aikm_ship_via";
    function via() { return "lorrigo"; }   // ProShip booking OFF (owner 1 Jan 2027) - Lorrigo only
    function viaText() { var v = via(); return v === "lorrigo" ? "via Lorrigo" : v === "cheapest" ? "\u00b7 cheapest" : "via ProShip"; }
    function viaName() { var v = via(); return v === "lorrigo" ? "Lorrigo" : v === "cheapest" ? "ProShip or Lorrigo (cheapest for each order)" : "ProShip"; }
    function show(el, html, cls) { var s = $(el); s.style.display = "block"; s.className = "ps-status " + (cls || ""); s.innerHTML = html; }
    function watch(id) {
      var d = db(); if (!d) return;
      if (unsub) unsub();
      unsub = d.collection("proshipJobs").doc(id).onSnapshot(function (doc) {
        if (!doc.exists) { try { localStorage.removeItem(LAST); } catch (e) {} return; }
        var j = doc.data(), st = j.status || "queued";
        var ts = (j.updatedAt || j.createdAt), age = ts && ts.toDate ? Date.now() - ts.toDate().getTime() : 0;
        if ((st === "queued" || st === "running") && age > 150 * 60000) { st = "failed"; j.step = "The server did not finish this job. Check the rows below, then try again."; }
        else if (st !== "queued" && st !== "running" && age > 12 * 3600e3) { // yesterday's job: nothing to show
          try { localStorage.removeItem(LAST); } catch (e) {} busy = false; jobRes = {}; $("psStatus").style.display = "none"; if (unsub) { unsub(); unsub = null; } pickRows(); return;
        }
        if (st === "queued" || st === "running") {
          busy = true; jobRes = j.results || {}; jobBar(j);
          show("psStatus", "<b>" + (j.total || j.count || "") + " orders</b> \u2014 " + esc(j.step || "Starting on the server\u2026") + ' <span class="nb-muted">(about 1 minute per 100 orders \u2014 you can switch tabs or close this page, it keeps running)</span>', "run");
          renderTabs(); render(); return;
        }
        var wasBusy = busy; busy = false; jobRes = j.results || {}; jobBar(j);
        if (st === "failed") show("psStatus", "<b>Could not ship.</b> " + esc(j.step || ""), "bad");
        else {
          var errs = Object.keys(jobRes).filter(function (k) { return jobRes[k].e; });
          show("psStatus", "<b>" + esc(j.step || "Done") + "</b>" + (j.made ? " \u2014 AWBs are going to OMS Guru now; Amazon is confirmed after the next OMS sync. Click <b>Download labels</b> to print." : "") +
            (errs.length ? '<div class="nb-muted nb-small" style="margin-top:6px;">Not shipped: ' + errs.slice(0, 8).map(function (k) { return esc(k) + " (" + esc(jobRes[k].e) + ")"; }).join(" \u00b7 ") + (errs.length > 8 ? " \u2026" : "") + "</div>" : ""), errs.length && !j.made ? "bad" : "ok");
        }
        if (wasBusy) lastRows.forEach(function (r) { r.touched = false; });
        renderDates();
      }, function (e) { busy = false; show("psStatus", "Could not read the job: " + esc(e.message || e), "bad"); render(); });
    }
    /* One clear line for the last ship job: sent · shipped · failed (owner 14 Nov 2026) */
    function jobBar(j) {
      var b = $("hubJobBar"); if (!b) return;
      var res = j.results || {}, ids = Object.keys(res), ok = ids.filter(function (k) { return res[k].a; }).length, bad = ids.filter(function (k) { return res[k].e; }).length;
      var total = j.total || j.count || Object.keys(j.ids || {}).length || ids.length, running = j.status === "queued" || j.status === "running";
      var ts = j.createdAt && j.createdAt.toDate ? j.createdAt.toDate() : null;
      var pct = total ? Math.round(ids.length / total * 100) : 0;
      b.style.display = "flex";
      b.className = "hub-job" + (running ? " run" : bad ? " bad" : " ok");
      b.innerHTML = '<span class="hj-t">' + (running ? '<i class="ti ti-loader-2 ps-spin"></i> Shipping now' : "Last ship job") + (ts ? " \u00b7 " + esc(when(ts.getTime())) : "") + "</span>" +
        '<span class="hj-n">Sent <b>' + total + "</b></span>" +
        '<span class="hj-n ok">\u2713 Shipped <b>' + ok + "</b></span>" +
        '<span class="hj-n bad">\u2715 Failed <b>' + bad + "</b></span>" +
        (running ? '<span class="hj-bar"><i style="width:' + pct + '%"></i></span><span class="hj-n">' + ids.length + " / " + total + "</span>" : "") +
        '<span class="hj-act">' + (ok ? '<button type="button" data-hj="shipped">View shipped</button>' : "") + (bad ? '<button type="button" data-hj="failed" class="bad">View failed</button>' : "") + "</span>";
      b.querySelectorAll("[data-hj]").forEach(function (x) { x.onclick = function () { view = x.dataset.hj; selDate = "all"; renderDates(); }; });
    }
    /* Firestore REST save of a ship job (fallback when the live connection is stuck). Staff token from aikm-auth.js. */
    function fsVal(v) {
      if (v === null || v === undefined) return { nullValue: null };
      if (v instanceof Date) return { timestampValue: v.toISOString() };
      if (typeof v === "boolean") return { booleanValue: v };
      if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
      if (typeof v === "string") return { stringValue: v };
      if (Array.isArray(v)) return { arrayValue: { values: v.map(fsVal) } };
      var f = {}; Object.keys(v).forEach(function (k) { f[k] = fsVal(v[k]); }); return { mapValue: { fields: f } };
    }
    function restSaveJob(id, job) {
      if (typeof window.aikmIdToken !== "function") return Promise.reject(new Error("no sign-in helper"));
      var pid = typeof window.aikmProject === "function" ? window.aikmProject("aikm--order-file") : "aikm--order-file";
      return window.aikmIdToken("aikm--order-file").then(function (tok) {
        if (!tok) throw new Error("not signed in");
        var body = { fields: fsVal(Object.assign({}, job, { createdAt: new Date() })).mapValue.fields };
        return fetch("https://firestore.googleapis.com/v1/projects/" + pid + "/databases/(default)/documents/proshipJobs/" + encodeURIComponent(id),
          { method: "PATCH", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify(body) });
      }).then(function (r) { if (!r.ok) return r.text().then(function (t) { throw new Error("REST save " + r.status + ": " + t.slice(0, 120)); }); return true; });
    }
    function ship() {
      if (busy) return;
      var d = db();
      if (!d) { alert("Still connecting \u2014 try again in a few seconds."); return; }
      var miss = pickupReady();
      if (miss.length) { $("hubSettings").style.display = ""; alert("Fill the pickup address first:\n\u2022 " + miss.join("\n\u2022 ")); $("psName").focus(); return; }
      var rows = lastRows.filter(function (r) { return r.sel && (r.state === "ok" || (r.omsShipped && r.state !== "bad")) && !r.ship; });
      if (!rows.length) return;
      if (rows.length > 2000) { alert("Please ship at most 2,000 orders at a time (" + rows.length + " ticked)."); return; }
      var L = rows.filter(function (r) { return r.loss; });
      if (L.length && !confirm("\u26a0 " + L.length + " LOSS order(s) selected:\n\n" + L.slice(0, 15).map(function (r) { return "\u2022 " + r.id + "  " + rs(r.profit); }).join("\n") + "\n\nShip these loss orders anyway?")) return;
      var again = rows.filter(function (r) { return inFile[r.id]; });
      if (again.length && !confirm(again.length + " selected order(s) were already put in a NimbusPost or Zippy file. If that file was uploaded, they will ship TWICE.\n\nShip them through ProShip anyway?")) return;
      if (!confirm("Create " + rows.length + " shipment" + (rows.length > 1 ? "s" : "") + " in " + viaName() + " now?\n\nShipping charges are taken from the " + (via() === "proship" ? "ProShip wallet" : via() === "lorrigo" ? "Lorrigo wallet" : "ProShip / Lorrigo wallet") + ". Pickup from: " + settings.name + ", " + settings.city + " " + settings.pin)) return;
      // ATS FIRST (owner 2 Jan 2027): the robot books only ATS; orders it held because Lorrigo had no ATS ship by another courier only after this OK
      var held = rows.filter(function (r) { return /ATS not available/.test(failedOf(r)); }), okNonAts = {};
      if (held.length) {
        if (!confirm("\u26a0 ATS is NOT available for " + held.length + " of these order(s).\n\n" + held.slice(0, 12).map(function (r) { return "\u2022 " + r.id; }).join("\n") + (held.length > 12 ? "\n\u2026 and " + (held.length - 12) + " more" : "") + "\n\nShip them by another courier (Shadowfax / Delhivery)?\n\nOK = yes, ship by another courier \u00b7 Cancel = no, keep waiting for ATS")) return;
        held.forEach(function (r) { okNonAts[r.id] = 1; });
      }
      var ids = {}, phones = {}; rows.forEach(function (r) { ids[r.id] = r.weight; if (r.noPhone && phone10(r.phone || "").length === 10) phones[r.id] = phone10(r.phone); });
      busy = true; jobRes = {}; render();
      show("psStatus", "<b>" + rows.length + " orders</b> \u2014 starting on the server\u2026", "run");
      var ref = d.collection("proshipJobs").doc();
      var job = { status: "queued", step: "Waiting for the server\u2026", ids: ids, phones: phones, okNonAts: okNonAts, count: rows.length, sla: selDate, via: via(),
        box: { l: num(settings.l) || DEF.l, b: num(settings.b) || DEF.b, h: num(settings.h) || DEF.h },
        pickup: { name: settings.name, phone: phone10(settings.phone), email: settings.email, address: settings.address, city: settings.city, state: settings.state, pin: String(settings.pin).trim(), gstin: settings.gstin || "" } };
      // a console tab left open for long can lose its Firebase connection: then the save waits for ever (owner 13 Nov 2026;
      // again 8 Dec 2026 - 623 orders, "No connection to the server"). After 8 s the SAME job is also saved over plain HTTPS
      // (Firestore REST + the staff sign-in token), which does not use the stuck live connection. Same id + same data = no double job.
      var saved = false, nudge = setTimeout(function () {
        if (saved) return;
        show("psStatus", "<b>" + rows.length + " orders</b> \u2014 reconnecting to the server\u2026", "run");
        try { d.enableNetwork(); } catch (e) {}
      }, 15000);
      var viaRest = new Promise(function (ok, no) { setTimeout(function () { if (saved) return; restSaveJob(ref.id, job).then(ok, no); }, 8000); });
      var giveUp = new Promise(function (_, rej) { setTimeout(function () { if (!saved) rej(new Error("No connection to the server. If the job reached the server anyway, the backup robot starts it within ~10 minutes. Reload (Ctrl + Shift + R) in 10 minutes and look at \u201cLast ship job\u201d before pressing Ship again.")); }, 60000); });
      var viaSdk = ref.set(Object.assign({}, job, { createdAt: firebase.firestore.FieldValue.serverTimestamp() }));
      Promise.race([viaSdk, viaRest.catch(function () { return viaSdk; }), giveUp])
        .then(function (v) {
          saved = true; clearTimeout(nudge); try { localStorage.setItem(LAST, ref.id); } catch (e) {} watch(ref.id);
          // owner 9 Dec 2026: a 272-order job was saved but the start call never reached GitHub -> try 3 times
          var tries = 0, go = function () { return dispatch({ mode: "ship", job_id: ref.id }).catch(function (e) { if (++tries >= 3) throw e; return new Promise(function (ok) { setTimeout(ok, 3000); }).then(go); }); };
          return go().then(function () {
            if (v === true) show("psStatus", "<b>" + rows.length + " orders</b> \u2014 started on the server (saved through the backup line). This page's live connection is stuck, so progress may not move here: press <b>Ctrl + Shift + R</b> in 2 minutes to see it.", "run");
          });
        })
        .catch(function (e) {
          clearTimeout(nudge);
          busy = false; show("psStatus", "Could not start: " + esc(e.message || e), "bad"); render();
          if (!saved) return;   // a late save is picked up by the backup robot (tools/ship-pickup.js) - see the message
          // saved but the robot could not be started: keep it "queued" - the backup robot starts it within ~10 minutes
          show("psStatus", "<b>" + rows.length + " orders saved</b>, but the robot could not be started from this page (" + esc(e.message || e) + "). The backup robot starts it automatically within ~10 minutes \u2014 <b>do not press Ship again</b>.", "run");
        });
    }
    function cancelShip(id, awb) {
      if (!confirm("Cancel the shipment of order " + id + "?\nAWB " + awb + "\n\nUse this only before the courier picks it up.")) return;
      dispatch({ mode: "cancel", awbs: awb })
        .then(function () { show("psStatus", "Cancelling AWB " + esc(awb) + "\u2026 the order comes back as \u201cReady\u201d in about 1 minute.", "run"); })
        .catch(function (e) { alert(e.message || e); });
    }

    /* ---------- MAP = the SP-API (Amazon page) mapping window, opened INSIDE this screen (owner 14 Nov 2026:
       "use the SP-API one, it has images etc" + "deploy it inside, don't redirect").
       Shopify forbids framing /pages/amazon (frame-ancestors 'none'), so the page HTML is fetched and run in a srcdoc
       iframe (same site, own globals - no clash with the console). Only its mapping window is shown (embed CSS).
       Loaded once per console visit, then reused: window.aikmOpenMap(asin, acct) inside the frame.
       The frame reports back (window.aikmMapEvt): open / close {saved, cost} / error. A saved mapping is applied here at
       once (localStorage aikm_map_patch, until the next SP-API sync has it). Firebase: the Amazon page's normal load
       (~1 per console visit, only when Map is clicked); saving = the Amazon page's own save (spapiAsinLotsMap / ...2). ---------- */
    var MF = null;
    var EMBED_CSS = "html,body{background:transparent!important;overflow:hidden!important}" +
      "body>*:not(#spapiMatchModal):not(#spToast):not(#premiumPromptModal):not(#premiumConfirmModal):not(script):not(style){display:none!important}";
    function mapFrame() {
      if (MF) return MF;
      var ov = document.createElement("div"); ov.id = "hubMapOv";
      ov.style.cssText = "position:fixed;inset:0;z-index:2147482000;display:none;align-items:center;justify-content:center;background:rgba(15,30,53,.45);";
      ov.innerHTML = '<div id="hubMapLoad" style="background:#fff;border-radius:14px;border-top:3px solid #C9A24B;padding:22px 26px;font:500 13.5px Inter,system-ui,sans-serif;color:#14213D;box-shadow:0 24px 70px rgba(15,30,53,.3);display:flex;gap:12px;align-items:center;max-width:420px">' +
        '<span style="width:18px;height:18px;border:2px solid #E7E1D3;border-top-color:#C9A24B;border-radius:50%;animation:hubspin .8s linear infinite;flex:none"></span><span id="hubMapMsg">Opening the mapping window…</span>' +
        '<button type="button" id="hubMapX" style="all:unset;cursor:pointer;margin-left:8px;color:#8B909B;font-size:18px">×</button></div>' +
        '<style>@keyframes hubspin{to{transform:rotate(360deg)}}</style>';
      var f = document.createElement("iframe"); f.title = "Map product";
      f.style.cssText = "position:absolute;inset:0;width:100%;height:100%;border:0;background:transparent;visibility:hidden;";
      f.setAttribute("allowtransparency", "true");
      ov.appendChild(f); document.body.appendChild(ov);
      ov.querySelector("#hubMapX").onclick = function () { closeMapOv(); };
      MF = { ov: ov, f: f, ready: null, cur: null };
      return MF;
    }
    function closeMapOv() { if (!MF) return; MF.ov.style.display = "none"; MF.f.style.visibility = "hidden"; MF.cur = null; }
    function loadMapFrame() {
      var M = mapFrame(); if (M.ready) return M.ready;
      M.ready = fetch("/pages/amazon", { credentials: "same-origin", cache: "no-store" }).then(function (r) {
        if (!r.ok) throw new Error("Amazon page answered " + r.status); return r.text();
      }).then(function (html) {
        var inject = '<base href="' + location.origin + '/"><script>window.AIKM_EMBED=1;<\/script><style>' + EMBED_CSS + "</style>";
        html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, function (m) { return m + inject; }) : inject + html;
        return new Promise(function (ok) { M.f.onload = function () { ok(M.f.contentWindow); }; M.f.srcdoc = html; });
      }).catch(function (e) { M.ready = null; throw e; });
      return M.ready;
    }
    window.aikmMapEvt = function (ev) {
      if (!MF || !ev) return;
      if (ev.type !== "close" && (!MF.cur || (ev.asin && ev.asin !== MF.cur.asin))) return;
      if (ev.type === "open") { MF.f.style.visibility = "visible"; MF.ov.querySelector("#hubMapLoad").style.display = "none"; MF.ov.style.background = "transparent"; return; }
      if (ev.type === "error") { var m = MF.ov.querySelector("#hubMapMsg"); m && (m.textContent = ev.msg || "Mapping window could not open."); return; }
      if (ev.type === "close") {
        closeMapOv();
        if (ev.saved && ev.asin) {
          var all = mapPatches(), key = (ev.acct || (MF.cur && MF.cur.acct) || "") + "|" + String(ev.asin).toUpperCase();
          if (ev.cost != null) { all[key] = { c: Math.round(ev.cost * 100) / 100, at: Date.now(), name: ev.name || "" }; }
          Object.keys(all).forEach(function (k) { if (Date.now() - all[k].at > 6 * 36e5) delete all[k]; });
          try { localStorage.setItem("aikm_map_patch", JSON.stringify(all)); } catch (e) {}
          toastHub(ev.cost != null ? "✓ Mapping saved · cost ₹" + (Math.round(ev.cost * 100) / 100) + " · profit updated" : "✓ Mapping saved · profit updates at the next SP-API sync");
          setTimeout(buildPool, 0);
        } else if (!ev.wasSaved) toastHub("Not saved \u2014 the product shown was only a suggestion. Open Map again and press Save mapping.");
      }
    };
    function toastHub(msg) {
      var t = document.getElementById("hubToast");
      if (!t) { t = document.createElement("div"); t.id = "hubToast"; t.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#0F1E35;color:#fff;font:500 13px Inter,system-ui,sans-serif;padding:11px 18px;border-radius:10px;border-left:3px solid #C9A24B;box-shadow:0 10px 30px rgba(15,30,53,.25);z-index:2147483600;transition:opacity .25s"; document.body.appendChild(t); }
      t.textContent = msg; t.style.opacity = "1"; clearTimeout(t._h); t._h = setTimeout(function () { t.style.opacity = "0"; }, 3500);
    }
    function openMap(r, it) {
      if (!it) return;
      if (!it.asin) { alert("This order has no ASIN yet, so it cannot be mapped here.\n\nMap it in Order Mapper, or wait for the next SP-API sync."); return; }
      var M = mapFrame(), acct = acctKey(it.line.channel) || "";
      M.cur = { asin: it.asin, acct: acct };
      M.f.style.visibility = "hidden"; M.ov.style.background = "rgba(15,30,53,.45)";
      var ld = M.ov.querySelector("#hubMapLoad"); ld.style.display = "flex"; M.ov.querySelector("#hubMapMsg").textContent = M.ready ? "Opening the mapping window…" : "Loading the mapping window (first time takes a few seconds)…";
      M.ov.style.display = "flex";
      loadMapFrame().then(function (w) {
        var tries = 0;
        (function go() {
          if (!M.cur || M.cur.asin !== it.asin) return;
          if (w && typeof w.aikmOpenMap === "function") return void w.aikmOpenMap(it.asin, acct);
          if (++tries < 120) return void setTimeout(go, 500);
          window.aikmMapEvt({ type: "error", msg: "Mapping window did not load. Close and try again." });
        })();
      }).catch(function (e) { window.aikmMapEvt({ type: "error", msg: "Mapping window could not load: " + (e.message || e) }); });
    }

    /* ---------- labels (the normal label robot: NimbusPost + ProShip labels of the SLA date, product name + QTY printed) ---------- */
    var lblUnsub = null, lblBusy = false, lblRowBtn = null;
    function lblBtnText() {
      var b = $("psLabels"); if (!b) return;
      var onShip = view !== "toship" && view !== "hold", n = onShip ? Object.keys(shipSel).length : shippedHere().length;
      b.innerHTML = '<i class="ti ti-printer"></i> ' + (n ? "Download " + n + (onShip ? "" : " shipped") + " label" + (n > 1 ? "s" : "") : "Download labels (SLA date)");
    }
    /* Labels for chosen orders (owner 14 Nov 2026: "download label one by one and in bulk"): same label robot
       (nimbus-labels.yml), job labelJobs/<id> {ids:[...]} -> one PDF with product names stamped. ~25 Firebase reads per job. */
    function labelsFor(ids, rowBtn) {
      ids = (ids || []).filter(Boolean);
      if (!ids.length) return;
      if (ids.length > 2000) { alert("Please choose up to 2,000 orders at a time."); return; }
      /* send the product names with the job, so the robot does not have to read all OMS orders again (faster) */
      var info = {}, all = true; ids.forEach(function (k) { if (lblInfo[k] && lblInfo[k].items.length) info[k] = lblInfo[k]; else all = false; });
      runLabelJob({ ids: ids, sla: "", acct: "", orders: all ? JSON.stringify(info) : "" }, ids.length === 1 ? "Label " + ids[0] : ids.length + " labels", rowBtn);
    }
    window.__aikmLabelsFor = labelsFor;   /* Shipment Tracking "Download labels" (owner 1 Jan 2027) */
    function shippedHere() { return (lastRows || []).filter(function (r) { return r.ship; }).map(function (r) { return r.id; }); }
    function labels() {
      var n = Object.keys(shipSel).length;
      if (n && view !== "toship" && view !== "hold") return labelsFor(Object.keys(shipSel));
      if ((view === "toship" || view === "hold") && shippedHere().length) return labelsFor(shippedHere());
      if (lblBusy) return;
      var d = db(), sla = /^\d{4}-\d{2}-\d{2}$/.test(selDate) ? selDate : "";
      if (!sla) { alert("Labels are made per SLA date.\n\nClick one date chip above (e.g. \u201cToday\u201d), then Download labels."); return; }
      if (!d) { alert("Still connecting \u2014 try again in a few seconds."); return; }
      if (typeof window.aikmGhDispatch !== "function") { alert("Please reload the console (Ctrl + Shift + R) and try again."); return; }
      lblBusy = true; show("psLblStatus", "<b>Labels SLA " + esc(sla) + "</b> \u2014 starting on the server\u2026", "run");
      var ref = d.collection("labelJobs").doc(), fresh = true;
      ref.set({ sla: sla, acct: selAcct, onlyNew: false, status: "queued", step: "Waiting for the server\u2026", createdAt: firebase.firestore.FieldValue.serverTimestamp() })
        .then(function () {
          if (lblUnsub) lblUnsub();
          lblUnsub = ref.onSnapshot(function snap(doc) {
            if (!doc.exists) return;
            var j = doc.data(), st = j.status || "queued", head = "<b>Labels SLA " + esc(j.sla || sla) + "</b> \u2014 ";
            if (fsWait(j, function () { snap(doc); })) { show("psLblStatus", head + "preparing the PDF\u2026", "run"); return; }
            if (st === "queued" || st === "running") { show("psLblStatus", head + esc(j.step || "Starting\u2026"), "run"); return; }
            lblBusy = false;
            if (st === "failed") { show("psLblStatus", head + "could not make the labels. " + esc(j.step || ""), "bad"); return; }
            if (j.url) {
              show("psLblStatus", head + "<b>" + j.count + ' labels ready</b> <a class="ps-dl" href="' + esc(j.url) + '" rel="noopener"' + dlA(j) + '><i class="ti ti-download"></i> Download PDF</a>' +
                (j.noLabel && j.noLabel.length ? '<div class="nb-muted nb-small" style="margin-top:6px;">' + j.noLabel.length + " label(s) not returned: " + esc(j.noLabel.slice(0, 5).join(", ")) + "</div>" : ""), "ok");
              if (fresh) { fresh = false; var x = document.createElement("a"); x.href = j.url; x.rel = "noopener"; if (j.fname) x.download = j.fname; document.body.appendChild(x); x.click(); setTimeout(function () { x.remove(); }, 500); }
            } else show("psLblStatus", head + esc(j.step || "No labels."), "");
          }, function () { lblBusy = false; });
          return window.aikmGhDispatch("nimbus-labels.yml", { job_id: ref.id });
        })
        .catch(function (e) { lblBusy = false; show("psLblStatus", "Could not start: " + esc(e.message || e), "bad"); });
    }

    /* Label PDF kept in Firestore (owner 9 Dec 2026: Cloud Storage refused - Google billing account suspended). The robot gives url
       "fs:<job>" + pieces labelFiles/<job>_<i> {b bytes, i, n, name}; joined here into one PDF (download link with the real file name). */
    var fsDone = {};
    function dlA(j) { return j.fname ? ' download="' + esc(j.fname) + '"' : ""; }
    function fsWait(j, again) {
      if (!j.url || !/^fs:/.test(j.url)) return false;
      var k = j.url, c = fsDone[k];
      if (c && c.u) { j.url = c.u; j.fname = c.name; return false; }
      if (c === "err") { j.url = ""; j.step = "The PDF was made but could not be downloaded \u2014 reload the page and press Label / Download again."; return false; }
      if (!c) {
        fsDone[k] = "wait";
        db().collection("labelFiles").where("job", "==", k.slice(3)).get().then(function (q) {
          var ps = q.docs.map(function (x) { return x.data(); }).sort(function (a, b) { return a.i - b.i; });
          if (!ps.length || ps.length !== ps[0].n) throw new Error("pieces missing");
          var blob = new Blob(ps.map(function (x) { return x.b.toUint8Array(); }), { type: "application/pdf" });
          fsDone[k] = { u: URL.createObjectURL(blob), name: ps[0].name || "Labels.pdf" };
          again();
        }).catch(function (e) { console.warn("label pieces:", e); fsDone[k] = "err"; again(); });
      }
      return true;
    }
    function runLabelJob(job, title, rowBtn) {
      var d = db();
      if (!d) { alert("Still connecting \u2014 try again in a few seconds."); return; }
      if (typeof window.aikmGhDispatch !== "function") { alert("Please reload the console (Ctrl + Shift + R) and try again."); return; }
      if (lblBusy) { alert("A label download is already running \u2014 please wait a moment."); return; }
      lblBusy = true; lblRowBtn = rowBtn || null;
      if (lblRowBtn) { lblRowBtn.disabled = true; lblRowBtn.innerHTML = '<i class="ti ti-loader"></i><span>Making\u2026</span>'; }
      var head = "<b>" + esc(title) + "</b> \u2014 ", fresh = true, t0 = Date.now(), nLbl = (job.ids || []).length || 0;
      var est = nLbl ? Math.round(18 + nLbl * 0.25) : 60, stepTxt = "Starting the label robot\u2026";
      show("psLblStatus", head + "starting on the server (about " + est + " s)\u2026", "run");
      /* floating timer (owner 14 Nov 2026: "deploy time as well"): elapsed seconds + estimate, visible wherever you scroll */
      var pill = document.getElementById("hubLblPill");
      if (!pill) { pill = document.createElement("div"); pill.id = "hubLblPill"; document.body.appendChild(pill); }
      var secs = function () { return Math.round((Date.now() - t0) / 1000); };
      var tick = function () { if (!lblBusy) return; pill.style.display = "flex"; pill.innerHTML = '<span class="sp"></span><span>' + esc(title) + " \u00b7 <b>" + secs() + " s</b> of about " + est + " s<br><span style=\"opacity:.7;font-size:11.5px\">" + esc(stepTxt) + "</span></span>"; };
      var timer = setInterval(tick, 1000); tick();
      var finish = function (html) { clearInterval(timer); pill.style.display = "flex"; pill.innerHTML = html + '<span class="x" title="Close">\u00d7</span>'; pill.querySelector(".x").onclick = function () { pill.style.display = "none"; }; };
      var done = function () { lblBusy = false; clearInterval(timer); if (lblRowBtn) { lblRowBtn.disabled = false; lblRowBtn.innerHTML = '<i class="ti ti-printer"></i><span>Label</span>'; lblRowBtn = null; } };
      var ref = d.collection("labelJobs").doc();
      ref.set(Object.assign({ onlyNew: false, status: "queued", step: "Waiting for the server\u2026", createdAt: firebase.firestore.FieldValue.serverTimestamp() }, job))
        .then(function () {
          if (lblUnsub) lblUnsub();
          lblUnsub = ref.onSnapshot(function snap(doc) {
            if (!doc.exists) return;
            var j = doc.data(), st = j.status || "queued";
            if (fsWait(j, function () { snap(doc); })) { stepTxt = "Preparing the PDF\u2026"; return; }
            if (st === "queued" || st === "running") { stepTxt = j.step || "Starting\u2026"; show("psLblStatus", head + esc(stepTxt), "run"); return; }
            done();
            if (st === "failed") { show("psLblStatus", head + "could not make the labels. " + esc(j.step || ""), "bad"); finish('<span>\u26a0 ' + esc(title) + " failed after " + secs() + " s</span>"); return; }
            if (j.url) finish('<span>\u2713 ' + esc(title) + " ready in <b>" + secs() + ' s</b> \u00b7 <a href="' + esc(j.url) + '" rel="noopener"' + dlA(j) + '>Download again</a></span>');
            else finish("<span>" + esc(j.step || "No labels.") + "</span>");
            if (j.url) {
              show("psLblStatus", head + "<b>" + j.count + ' label' + (j.count > 1 ? "s" : "") + ' ready</b> <a class="ps-dl" href="' + esc(j.url) + '" rel="noopener"' + dlA(j) + '><i class="ti ti-download"></i> Download PDF</a>' +
                (j.noLabel && j.noLabel.length ? '<div class="nb-muted nb-small" style="margin-top:6px;">' + j.noLabel.length + " label(s) not returned by ProShip: " + esc(j.noLabel.slice(0, 5).join(", ")) + "</div>" : "") +
                (j.missingCount ? '<div class="nb-muted nb-small" style="margin-top:6px;">' + j.missingCount + " order(s) have no ProShip shipment: " + esc((j.missing || []).slice(0, 5).join(", ")) + "</div>" : ""), "ok");
              if (fresh) { fresh = false; var x = document.createElement("a"); x.href = j.url; x.rel = "noopener"; if (j.fname) x.download = j.fname; document.body.appendChild(x); x.click(); setTimeout(function () { x.remove(); }, 500); }
            } else show("psLblStatus", head + esc(j.step || "No labels."), "");
          }, function () { done(); });
          return window.aikmGhDispatch("nimbus-labels.yml", { job_id: ref.id });
        })
        .catch(function (e) { done(); show("psLblStatus", "Could not start: " + esc(e.message || e), "bad"); });
    }

    $("psShip").addEventListener("click", ship);
    $("psVia").value = via();
    $("psVia").addEventListener("change", function () { try { localStorage.setItem(VIAK, this.value); } catch (e) {} render(); });
    $("hubShipAll").addEventListener("change", function () {
      var on = this.checked; shipShown.forEach(function (k) { if (on) shipSel[k] = 1; else delete shipSel[k]; });
      $("hubShipBody").querySelectorAll(".hub-lsel").forEach(function (c) { c.checked = on; c.closest("tr").classList.toggle("hs-on", on); }); lblBtnText();
    });
    $("hubPSort").addEventListener("click", function () {
      pSort = pSort === 0 ? 1 : pSort === 1 ? -1 : 0;
      $("hubPSortI").className = "ti " + (pSort === 1 ? "ti-sort-ascending" : pSort === -1 ? "ti-sort-descending" : "ti-arrows-sort");
      pickRows();
    });
    $("hubSet").addEventListener("click", function () { var h = $("hubSettings"); h.style.display = h.style.display === "none" ? "" : "none"; });
    $("hubOld").addEventListener("click", function () {
      selfTab.classList.add("hub-old-on");
      if (!$("hubBack")) {
        var back = document.createElement("button"); back.type = "button"; back.id = "hubBack"; back.className = "hub-old";
        back.style.cssText = "margin:0 0 12px;display:inline-block;"; back.textContent = "\u2190 Back to the new Orders screen";
        back.addEventListener("click", function () { selfTab.classList.remove("hub-old-on"); });
        var w = selfTab.querySelector(":scope > div.wrap"); if (w) w.insertBefore(back, w.firstChild);
      }
    });
    $("psLabels").addEventListener("click", labels);
    $("psRefresh").addEventListener("click", function () { loadInFile(); build(); });
    /* owner 19 Nov 2026: "button to fetch orders manually when fewer orders were fetched" */
    $("psFetch").addEventListener("click", function () {
      var b = $("psFetch");
      if (typeof window.aikmGhDispatch !== "function") { alert("Please reload the console (Ctrl + Shift + R) and try again."); return; }
      b.disabled = true; b.innerHTML = '<i class="ti ti-loader-2 ps-spin"></i> Fetching\u2026';
      Promise.all([window.aikmGhDispatch("sync-workflow.yml", {}), window.aikmGhDispatch("proship.yml", { mode: "sync" })])
        .then(function () { b.innerHTML = '<i class="ti ti-check"></i> Started \u2014 new orders in 2\u20133 min'; })
        .catch(function (e) { alert(e.message || e); b.disabled = false; b.innerHTML = '<i class="ti ti-cloud-download"></i> Fetch orders'; })
        .then(function () { setTimeout(function () { b.disabled = false; b.innerHTML = '<i class="ti ti-cloud-download"></i> Fetch orders'; }, 120000); });
    });
    $("psAcct").addEventListener("change", function (e) { selAcct = e.target.value; renderDates(); });
    var qT; $("psQ").addEventListener("input", function () { clearTimeout(qT); qT = setTimeout(function () { selQ = $("psQ").value; pickRows(); }, 150); });
    $("psAll").addEventListener("change", function (e) {
      /* owner 19 Nov 2026 ("unable to tick in bulk"): the header box also ticks the shippable "check" rows (OMS says Shipped, no AWB) */
      lastRows.forEach(function (r) { var can = r.state === "ok" || (r.omsShipped && r.state !== "bad"); if (can && !r.ship && (view === "hold" || view === "fake" || !r.loss || profitOk(r) || !e.target.checked)) { r.sel = e.target.checked; r.touched = true; } }); render();
    });
    setInterval(function () { if (isOpen() && !busy && document.activeElement && !document.activeElement.classList.contains("nb-w") && document.activeElement.id !== "psQ") buildPool(); }, 60000);
    /* owner 19 Nov 2026 ("I can't see here"): the Failed tab follows the NEWEST ship job of the last 12 h on every computer
       (also jobs started from another browser or by the owner-list robot), not only one started in this browser. 1 read per load. */
    (function () {
      var mine = null; try { mine = localStorage.getItem(LAST); } catch (e) {}
      var lt = setInterval(function () {
        var d = db(); if (!d) return; clearInterval(lt);
        d.collection("proshipJobs").orderBy("createdAt", "desc").limit(1).get().then(function (q) {
          var doc = q.docs[0], ts = doc && doc.get("createdAt"), fresh = ts && ts.toDate && Date.now() - ts.toDate().getTime() < 12 * 3600e3;
          var id = fresh ? doc.id : mine; if (id) { try { localStorage.setItem(LAST, id); } catch (e) {} watch(id); }
        }).catch(function () { if (mine) watch(mine); });
      }, 1500);
    })();
    window.__proshipBuild = build; window.__proshipRows = function () { return lastRows; };
  }
})();

/* ===== Shipment Tracking = ProShip (owner 20 Nov 2026: "deploy ProShip here, we are not using NimbusPost").
   The console's old "Nimbus Tracking" screen (KPIs, date-wise pickup -> in transit, handed-over-not-picked check, product column,
   multi-select, Excel) is fed with ProShip shipments from aikm_admin/proshipIndex - the SAME listener the Self-Ship screen uses,
   so 0 extra Firebase reads. Menu item renamed "Shipment Tracking". ===== */
(function () {
  if (window.__aikmShipTrack) return; window.__aikmShipTrack = true;
  function bucket(v) {
    if (v.s === "cancelled") return "cancelled";
    if (v.s === "delivered") return "delivered";
    if (v.s === "rto_delivered") return "rto_delivered";
    if (v.s === "rto") return "rto";
    var st = String(v.st || "ORDER_PLACED").toUpperCase().replace(/[\s-]+/g, "_");
    if (/CANCEL/.test(st)) return "cancelled";
    if (/^RTO/.test(st)) return /DELIVERED/.test(st) ? "rto_delivered" : "rto";
    if (/DELIVERED/.test(st) && !/UNDELIVERED|OUT_FOR/.test(st)) return "delivered";
    if (/PICKUP_FAIL|NOT_PICKED|PICKUP_EXCEPTION|ORDER_PLACED|PICKUP_PENDING|OUT_FOR_PICKUP|AWB_REGISTERED|MANIFEST|BOOKED|PICKUP_SCHEDULED|READY_TO_SHIP|PENDING/.test(st)) return "pickup";
    if (/OUT_FOR_DELIVERY/.test(st)) return "ofd";
    if (/UNDELIVERED|NDR|FAILED|EXCEPTION|LOST|DAMAGE/.test(st) || v.s === "lost") return "exception";
    return "transit";
  }
  function pretty(v) {
    if (v.s === "cancelled") return "Cancelled";
    var st = String(v.st || "Booked").replace(/_/g, " ").toLowerCase().replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    return st === "Order Placed" ? "Pickup pending" : st;
  }
  var last = null, lastN = -1, lastVia = null;
  /* Aggregator switch (owner 23 Dec 2026, "Lorrigo shipments are not visible" - they were mixed in with ProShip under "ProShip Shipments"):
     All / ProShip / Lorrigo, saved per browser (localStorage aikm_trk_via). Filters the rows handed to the tracking screen. 0 Firebase. */
  function trkVia() { try { return localStorage.getItem("aikm_trk_via") || "all"; } catch (e) { return "all"; } }
  function rowsFrom(idx) {
    var via = trkVia();
    return Object.keys(idx || {}).map(function (k) {
      var v = idx[k] || {}; if (!v.a) return null;
      if (via === "L" && v.g !== "L") return null; if (via === "P" && v.g === "L") return null;
      return { a: String(v.a), o: k, c: (v.c || (v.g === "L" ? "Lorrigo" : "ProShip")) + (v.g === "L" ? " \u00b7 Lorrigo" : ""), st: pretty(v), b: bucket(v), cr: v.t ? new Date(v.t).toISOString() : "", pu: "", ed: "", pt: v.ac || "", f: v.r || "" };
    }).filter(Boolean);
  }
  function inject(force) {
    if (typeof window.__ndInject !== "function" || !window.__psIdx) return;
    var cur = typeof window.__ndRows === "function" ? window.__ndRows() : [];
    if (!force && last === window.__psIdx && cur.length === lastN && lastVia === trkVia()) return;   // nothing new
    var rs = rowsFrom(window.__psIdx); last = window.__psIdx; lastN = rs.length; lastVia = trkVia();
    window.__ndInject(rs, { updatedAt: { toDate: function () { return window.__psIdxAt || new Date(); } }, daysBack: 15 });
  }
  document.addEventListener("aikm-proship-idx", function () { inject(true); });
  /* ATS label "Ship Date" (owner 23 Nov 2026): proshipIndex v.sd (read from the label by tools/ats-shipdate.js) shown in the
     Courier cell of every tracking row; red when it is later than Amazon's ship-by date (OMS slaDate). 0 Firebase. */
  var sdMap = null, sdAt = null;
  function ymdOf(x) { var d = x ? new Date(x) : null; return d && !isNaN(d) ? d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2) : ""; }
  function shortDay(k) { var p = k.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString("en-IN", { day: "numeric", month: "short" }); }
  function shipDates() {
    var tb = document.querySelector("#ndTable tbody"); if (!tb || !window.__psIdx) return;
    if (sdAt !== window.__psIdx) {
      var sla = {}; (window.omsOrdersRaw || []).forEach(function (o) { var k = String(o.channelOrderId || "").replace(/^[`#]+/, "").trim(); if (k && o.slaDate) sla[k] = ymdOf(o.slaDate); });
      sdMap = {}; Object.keys(window.__psIdx).forEach(function (k) { var v = window.__psIdx[k]; if (v && v.a && v.sd) sdMap[String(v.a)] = { sd: v.sd, late: !!(sla[k] && v.sd > sla[k]), sla: sla[k] || "" }; });
      sdAt = window.__psIdx;
    }
    [].slice.call(tb.rows).forEach(function (tr) {
      if (tr.cells.length < 7 || tr.querySelector(".nd-sd")) return;
      var awb = (tr.cells[1].textContent.match(/\d{8,}/) || [""])[0], x = sdMap[awb]; if (!x) return;
      var sp = document.createElement("span"); sp.className = "nd-sd" + (x.late ? " late" : "");
      sp.title = "Ship Date on the ATS label" + (x.late ? " - LATER than Amazon ship-by " + shortDay(x.sla) : "");
      sp.textContent = "Ship " + shortDay(x.sd); tr.cells[5].appendChild(sp);
    });
  }
  setInterval(shipDates, 1500);
  /* DELIVER BY (owner 1 Jan 2027, "here deploy deliver by date as well"): Amazon's "Deliver by" date (main deliverByIndex/<acct>, written by
     spapi-sync publishDeliverByIndex - same source as the labels) in the tracking table's EDD column, renamed "Deliver by" (couriers give no EDD).
     Red = date passed and not delivered, amber = today. Read ONCE per page visit, only when the Tracking table is on screen, refreshed after 60 min
     (~5 docs, ~2 MB). Courier EDD, if any, stays under it. */
  var dbIdx = null, dbAt = 0, dbBusy = false;
  function loadDb() {
    if (dbBusy || (dbIdx && Date.now() - dbAt < 3600e3)) return;
    var d = typeof fbDb !== "undefined" && fbDb ? fbDb : null; if (!d) return;
    dbBusy = true;
    d.collection("deliverByIndex").get().then(function (snap) { var m = {}; snap.forEach(function (x) { Object.assign(m, (x.data() || {}).orders || {}); }); dbIdx = m; dbAt = Date.now(); dbBusy = false;
      [].slice.call(document.querySelectorAll("#ndTable tbody tr[data-db]")).forEach(function (tr) { tr.removeAttribute("data-db"); }); deliverBy(); })
      .catch(function () { dbBusy = false; dbAt = Date.now(); dbIdx = dbIdx || {}; });
  }
  function deliverBy() {
    var tb = document.querySelector("#ndTable tbody"); if (!tb || !tb.offsetParent) return;
    loadDb(); if (!dbIdx) return;
    var ths = [].slice.call(document.querySelectorAll("#ndTable thead th")), ci = -1;
    ths.forEach(function (th, i) { var t = th.textContent.trim(); if (/^(EDD|Deliver by)$/i.test(t)) { ci = i; if (t !== "Deliver by") { th.textContent = "Deliver by"; th.title = "Amazon's Deliver by date for the buyer"; } } });
    if (ci < 0) return;
    var today = ymdOf(Date.now());
    [].slice.call(tb.rows).forEach(function (tr) {
      if (tr.cells.length <= ci || tr.getAttribute("data-db") === "1") return;
      var oid = (tr.cells[2] && tr.cells[2].textContent.match(/\d{3}-\d{7}-\d{7}/) || [""])[0]; tr.setAttribute("data-db", "1");
      var k = oid && dbIdx[oid], c = tr.cells[ci]; if (!k) return;
      var done = /delivered/i.test(tr.cells[6] ? tr.cells[6].textContent : "") && !/undelivered|rto/i.test(tr.cells[6].textContent);
      var cls = done ? "" : k < today ? " late" : k === today ? " today" : "";
      var old = c.textContent.trim(), edd = old && old !== "\u2014" && old !== "-" ? old : "";
      c.innerHTML = '<span class="nd-db' + cls + '" title="Amazon Deliver by ' + k + (cls === " late" ? " - date passed, not delivered" : "") + '">' + shortDay(k) + "</span>" + (edd ? '<span class="nd-edd">EDD ' + edd.replace(/[<>&]/g, "") + "</span>" : "");
    });
  }
  setInterval(deliverBy, 1500);
  /* TRACKING: labels for ticked AWBs + clear search (owner 1 Jan 2027, "download labels for selected AWB, also search option here").
     The console's bulk bar (#ndBulk, shown when rows are ticked) gets "Download N labels": the selection is private to the console, so the
     order ids are taken from its own "Copy order IDs" button (clipboard call caught, nothing copied) and sent to the same label robot as
     Self-Ship (window.__aikmLabelsFor -> labelJobs -> nimbus-labels.yml, ProShip + Lorrigo). Search box #ndSearch gets an icon, is wider and
     stays on top while the list scrolls (.nd-filters sticky). 0 Firebase except the label job. */
  function selOrderIds(bar) {
    var b = bar.querySelector('[data-b="copyo"]'); if (!b) return null;
    var cb = navigator.clipboard, got = null, html = b.innerHTML; if (!cb) return null;
    var had = Object.prototype.hasOwnProperty.call(cb, "writeText"), old = cb.writeText;
    try { cb.writeText = function (t) { got = String(t || ""); return Promise.resolve(); }; b.click(); }
    finally { if (had) cb.writeText = old; else { try { delete cb.writeText; } catch (e) {} } b.innerHTML = html; }
    return got == null ? null : got.split(/\s+/).filter(function (x) { return /\d{3}-\d{7}-\d{7}/.test(x); });
  }
  function trkLabels() {
    var bar = document.getElementById("ndBulk"); if (!bar || bar.style.display === "none") return;
    var n = ((bar.querySelector("b") || {}).textContent || "").match(/\d[\d,]*/); n = n ? +n[0].replace(/,/g, "") : 0;
    var btn = bar.querySelector("[data-trk-lbl]");
    if (!btn) {
      btn = document.createElement("button"); btn.type = "button"; btn.setAttribute("data-trk-lbl", "1"); btn.className = "nd-lbl";
      var ref = bar.querySelector('[data-b="clear"]'); bar.insertBefore(btn, ref || null);
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        var ids = selOrderIds(bar) || [];
        if (!ids.length) { alert("No order IDs found for the ticked AWBs."); return; }
        if (typeof window.__aikmLabelsFor !== "function") { alert("Open Amazon Self-Ship once (left menu), then come back and press Download labels again."); return; }
        if (ids.length > 2000) { alert("Please tick up to 2,000 AWBs at a time."); return; }
        window.__aikmLabelsFor(ids);
      });
    }
    var t = '<i class="ti ti-printer"></i> Download ' + n + " label" + (n === 1 ? "" : "s");
    if (btn.dataset.h !== t) { btn.dataset.h = t; btn.innerHTML = t; }
  }
  setInterval(trkLabels, 700);
  (function () {
    if (document.getElementById("aikm-trk-lbl-css")) return; var st = document.createElement("style"); st.id = "aikm-trk-lbl-css";
    st.textContent = "html#aikm body #ndBulk .nd-lbl{background:linear-gradient(180deg,#D9B65E,#C9A24B)!important;color:#0F1E35!important;border:0!important;font-weight:700!important;border-radius:9px!important;padding:6px 14px!important;cursor:pointer}" +
      "html#aikm body #tab-nimbusdash .nd-filters{position:sticky;top:0;z-index:20;background:var(--x-surface,#fff);padding:8px 0!important;}" +
      "html#aikm body #tab-nimbusdash #ndSearch{min-width:360px!important;height:40px!important;padding-left:38px!important;border:1.5px solid #C9A24B!important;border-radius:10px!important;font-size:14px!important;" +
      "background:#fff url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='18' height='18' fill='none' stroke='%230F1E35' stroke-width='2' viewBox='0 0 24 24'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='m20 20-3.5-3.5'/%3E%3C/svg%3E\") no-repeat 12px center!important}" +
      "html#aikm body #tab-nimbusdash #ndSearch:focus{outline:none!important;box-shadow:0 0 0 3px rgba(201,162,75,.25)!important}";
    document.head.appendChild(st);
  })();
  (function () { if (document.getElementById("aikm-nd-db-css")) return; var st = document.createElement("style"); st.id = "aikm-nd-db-css";
    st.textContent = "html#aikm body #ndTable .nd-db{display:inline-block;padding:1px 8px;border-radius:20px;font-size:11px;font-weight:700;white-space:nowrap;background:#EEF2F7;color:#0F1E35}" +
      "html#aikm body #ndTable .nd-db.late{background:#FEE4E2;color:#B42318}html#aikm body #ndTable .nd-db.today{background:#FEF0C7;color:#93370D}" +
      "html#aikm body #ndTable .nd-edd{display:block;margin-top:2px;font-size:10px;color:var(--x-muted,#667085)}";
    document.head.appendChild(st); })();
  (function () {
    if (document.getElementById("aikm-nd-sd-css")) return;
    var st = document.createElement("style"); st.id = "aikm-nd-sd-css";
    st.textContent = "html#aikm body #ndTable .nd-sd{display:block;width:max-content;margin-top:3px;padding:1px 8px;border-radius:20px;font-size:10.5px;font-weight:600;background:var(--x-surface-2);border:1px solid var(--x-line);color:var(--x-text-2);}" +
      "html#aikm body #ndTable .nd-sd.late{background:#FEE4E2;border-color:transparent;color:#B42318;}";
    document.head.appendChild(st);
  })();
  (function () { if (document.getElementById("trkViaCss")) return; var st = document.createElement("style"); st.id = "trkViaCss";
    st.textContent = ".trk-via{display:inline-flex;gap:0;margin-left:14px;vertical-align:middle;border:1px solid #D0D5DD;border-radius:10px;overflow:hidden;background:#fff}" +
      ".trk-via button{border:0;background:transparent;padding:6px 12px;font:600 13px/1 inherit;color:#344054;cursor:pointer}.trk-via button+button{border-left:1px solid #EAECF0}" +
      ".trk-via button b{font-weight:700;color:#667085;margin-left:3px}.trk-via button.on{background:#0B1F3A;color:#fff}.trk-via button.on b{color:#E5C07B}";
    document.head.appendChild(st); })();
  /* the old NimbusPost listener may answer later with an empty list - put ProShip back */
  setInterval(function () { inject(false); }, 4000);

  function texts() {
    var b = document.querySelector('.tabbtn[data-tab="nimbusdash"]');
    if (b && !b.dataset.psNamed) {
      b.dataset.psNamed = "1";
      [].slice.call(b.childNodes).forEach(function (n) { if (n.nodeType === 3 && /Nimbus/i.test(n.textContent)) n.textContent = "Shipment Tracking"; });
      b.title = "ProShip shipments: pickup, in transit, delivered, RTO";
    }
    var l = document.querySelector("#subtab-nimbusdash .subtab-label");
    var TT = { all: "Shipments · ProShip + Lorrigo", P: "ProShip Shipments", L: "Lorrigo Shipments" }[trkVia()] || "Shipments";
    if (l && l.textContent !== TT) l.textContent = TT;
    if (l && window.__psIdx) {
      var sw = document.getElementById("trkVia");
      if (!sw) { sw = document.createElement("span"); sw.id = "trkVia"; sw.className = "trk-via"; l.parentNode.insertBefore(sw, l.nextSibling);
        sw.addEventListener("click", function (ev) { var b = ev.target.closest("[data-v]"); if (!b) return; try { localStorage.setItem("aikm_trk_via", b.dataset.v); } catch (e) {} texts(); inject(true); }); }
      var nL = 0, nP = 0; Object.keys(window.__psIdx).forEach(function (k) { var v = window.__psIdx[k]; if (!v || !v.a) return; if (v.g === "L") nL++; else nP++; });
      var cur = trkVia(), html = [["all", "All", nL + nP], ["P", "ProShip", nP], ["L", "Lorrigo", nL]].map(function (x) {
        return '<button type="button" data-v="' + x[0] + '" class="' + (cur === x[0] ? "on" : "") + '">' + x[1] + " <b>" + x[2].toLocaleString("en-IN") + "</b></button>"; }).join("");
      if (sw.dataset.h !== html) { sw.dataset.h = html; sw.innerHTML = html; }
    }
    var m = document.querySelector("#ndDaysPanel .nb-muted"); if (m && /NimbusPost/.test(m.textContent)) m.textContent = m.textContent.replace(/NimbusPost/g, "ProShip");
    var e = document.querySelector("#ndBody td.nb-muted"); if (e && /NimbusPost/.test(e.textContent)) e.textContent = window.__psIdx ? "No shipments match these filters." : "Loading ProShip shipments…";
    /* "Sync NimbusPost now" -> "Sync ProShip now" */
    var sb = document.getElementById("subtab-nimbusdash"); if (!sb) return;
    /* the console re-adds its NimbusPost button if it is missing, so hide it (don't remove) and put ours in front */
    sb.querySelectorAll('[data-sync-now="nimbus"]').forEach(function (o) { if (o.style.display !== "none") o.style.setProperty("display", "none", "important"); });
    var old = sb.querySelector('[data-sync-now="nimbus"]');
    if (old && !sb.querySelector("[data-ps-sync]")) {
      var n = document.createElement("button"); n.type = "button"; n.className = old.className; n.dataset.psSync = "1";
      var lab = '<i class="ti ti-refresh"></i> Refresh statuses';
      n.innerHTML = lab; n.title = "Refresh ProShip shipment statuses now (also runs by itself every 30 min)";
      n.addEventListener("click", function () {
        if (typeof window.aikmGhDispatch !== "function") { alert("Please reload the console (Ctrl + Shift + R) and try again."); return; }
        n.disabled = true; n.innerHTML = '<i class="ti ti-loader-2 ps-spin"></i> Syncing…';
        window.aikmGhDispatch("proship.yml", { mode: "sync" })
          .then(function () { n.innerHTML = '<i class="ti ti-check"></i> Started — new statuses in 2–3 min'; })
          .catch(function (er) { alert(er.message || er); })
          .then(function () { setTimeout(function () { n.disabled = false; n.innerHTML = lab; }, 90000); });
      });
      old.parentNode.insertBefore(n, old);
    }
  }
  texts(); setInterval(texts, 2000);

  /* ---------- COMPACT SELF-SHIP (owner 26 Dec 2026, "remove Amazon Self-Ship title + blank space, more compact and clean") ----------
     CSS only: title hidden, top buttons in one slim right-aligned row, tighter card / KPI / table rows, address on one line (full text on hover). 0 Firebase. */
  (function () {
    var P = "html#aikm body #tab-selfship #aikmShipHub ";
    function css() {
      var st = document.getElementById("ssCompactCss");
      if (!st) { st = document.createElement("style"); st.id = "ssCompactCss"; }
      var css_ =
        "html#aikm body #subtab-selfship.subtabbar .subtab-label{display:none!important}" +
        "html#aikm body #subtab-selfship.subtabbar:not([style*=\"display: none\"]):not([style*=\"display:none\"]){display:flex!important;justify-content:flex-end!important;padding:0!important;margin:0 0 -2px!important;min-height:0!important;gap:8px!important;border:0!important;background:transparent!important;box-shadow:none!important}" +
        "html#aikm body #subtab-selfship.subtabbar > .sn-btn{height:32px!important;padding:0 12px!important;font-size:12.5px!important;margin:0!important}" +
        "html#aikm body #tab-selfship{padding-top:6px!important}" +
        P + ".nb-card{padding:8px 16px 14px!important}" +
        P + "#hubJobBar{margin-top:8px!important;padding:5px 12px!important}" +
        P + "#hubJobBar button{height:28px!important;padding:0 10px!important}" +
        P + ".hub-chiprow{margin-top:8px!important}" +
        P + "#psKpis.nb-kpis{margin:10px 0 8px!important;gap:8px!important}" +
        P + "#psKpis .nb-kpi{padding:8px 14px!important;min-height:0!important}" +
        P + "#psKpis .nb-kpi .nb-kpi-n{font-size:20px!important;line-height:1.15!important}" +
        P + "#psKpis .nb-kpi .nb-kpi-l{font-size:11.5px!important;margin-top:2px!important}" +
        P + "#psResult table tbody td{padding:6px 10px!important;line-height:1.3!important}" +
        P + "#psResult table thead th{padding:7px 10px!important}" +
        P + "#psResult .ps-addr{margin:1px 0!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;max-width:360px}" +
        P + "#psResult tbody td button{height:26px!important;padding:0 9px!important;font-size:12px!important}" +
        P + "#psResult tbody td input.nb-w{height:26px!important}" +
        P + "#psResult .nb-actions{padding:6px 0 0!important}" +
        P + "#psStatus{margin-top:8px!important;padding:8px 12px!important}";
      // owner 26 Dec 2026 "why this screen is flickering": never re-append / re-write an unchanged style (every move = full page redraw)
      if (st.textContent !== css_) st.textContent = css_;
      if (!st.parentNode) document.head.appendChild(st);
    }
    function tips() {
      var a = document.querySelectorAll("#aikmShipHub .ps-addr:not([title])");
      for (var i = 0; i < a.length; i++) a[i].title = a[i].innerText;
    }
    css(); var n = 0;
    setInterval(function () { if (n++ < 20) css(); tips(); }, 1500);
  })();

  /* ---------- FULL-SCREEN SELF-SHIP (owner 26 Dec 2026, "make this screen full screen, it is running under one box, align all menus") ----------
     No outer card (border / glass / padding gone), side padding cut to 12 px, the order table fills the window height (worked out live:
     window height - table top - what sits under it), and the 4 console buttons (Sync OMS + ProShip · Push tracking · Rejected · Confirm on
     Amazon) move from their own row INTO the "Last ship job" row (right side). Ship / Labels bar keeps clear of the Robots pill. 0 Firebase. */
  (function () {
    var P = "html#aikm body #tab-selfship ";
    function css() {
      var st = document.getElementById("ssFullCss");
      if (!st) { st = document.createElement("style"); st.id = "ssFullCss"; }
      var css_ =
        "html#aikm body .app-content:has(#tab-selfship.active){padding:4px 12px 8px!important;max-width:none!important}" +
        P + "{padding:0!important;max-width:none!important;width:auto!important}" +
        P + "#aikmShipHub{margin:0!important;max-width:none!important}" +
        P + "#selfshipProshipPanel>.nb-card{border:0!important;background:transparent!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;padding:0!important;border-radius:0!important;margin:0!important}" +
        P + "#aikmShipHub .hub-bar{padding:0 2px!important}" +
        P + ".ss-row2{display:flex;align-items:center;gap:10px;margin-top:8px;min-height:36px}" +
        P + ".ss-row2>#hubJobBar{flex:1 1 auto;min-width:0;margin:0!important}" +
        P + ".ss-row2>#subtab-selfship.subtabbar{display:flex!important;flex:0 0 auto;margin:0 0 0 auto!important;padding:0!important;gap:8px!important;border:0!important;background:transparent!important;box-shadow:none!important;justify-content:flex-end!important}" +
        P + ".ss-row2>#subtab-selfship.subtabbar[style*='display: none'],"+P+".ss-row2>#subtab-selfship.subtabbar[style*='display:none']{display:none!important}" +
        P + ".hub-tools>#subtab-selfship.subtabbar{display:flex!important;flex:0 0 auto;margin:0 4px 0 0!important;padding:0!important;gap:6px!important;border:0!important;background:transparent!important;box-shadow:none!important;min-height:0!important}" +
        P + ".hub-tools>#subtab-selfship.subtabbar[style*='display: none'],"+P+".hub-tools>#subtab-selfship.subtabbar[style*='display:none']{display:none!important}" +
        P + ".hub-tools #subtab-selfship :is(button,.sn-btn,.pe-btn){height:34px!important;min-height:34px!important;padding:0 9px!important;font-size:11.5px!important;margin:0!important;white-space:nowrap}" +
        P + "#aikmShipHub .hub-tools{flex-wrap:nowrap!important;gap:6px!important}" + P + ".hub-tools>#subtab-selfship.subtabbar{flex-wrap:nowrap!important}" +
        P + "#aikmShipHub .hub-tabs button{padding:7px 10px!important}" + P + "#aikmShipHub .hub-tools select#psVia{width:150px!important}" + P + "#aikmShipHub .hub-bar{column-gap:8px!important}" +
        P + "#aikmShipHub .hub-bar{flex-wrap:wrap!important;row-gap:6px}" +
        P + "#aikmShipHub .hub-tools :is(#psConn,#lgConn){display:none!important}" +   /* owner 26 Dec 2026: ProShip + Lorrigo pills removed from the top row (no space) */
        P + ".ss-row2 #subtab-selfship :is(button,.sn-btn,.pe-btn){height:34px!important;min-height:34px!important;padding:0 12px!important;font-size:12.5px!important;margin:0!important;white-space:nowrap}" +
        P + "#aikmShipHub .table-scroll{max-height:var(--ssH,70vh)!important}" +
        P + "#aikmShipHub .nb-actions{display:flex;align-items:center;gap:10px;padding:8px 250px 8px 0!important;background:var(--x-surface,#fff)!important;border-top:1px solid var(--x-line)!important}" +
        P + "#psStatus{margin:6px 0 0!important}" +
        /* NAVY + GOLD MENUS (owner 26 Dec 2026, "make menu options dark colour like dark blue with gold") */
        P + "#aikmShipHub .hub-tabs{background:#0F1E35!important;border-radius:12px!important;padding:4px!important;gap:2px!important;box-shadow:0 4px 14px rgba(15,30,53,.18)!important}" +
        P + "#aikmShipHub .hub-tabs button{color:#E9DFC4!important;border:0!important;border-radius:9px!important;margin:0!important}" +
        P + "#aikmShipHub .hub-tabs button:hover{background:rgba(201,162,75,.16)!important;color:#F3E2A6!important}" +
        P + "#aikmShipHub .hub-tabs button.on{background:linear-gradient(180deg,#D9B65E,#C9A24B)!important;color:#0F1E35!important;font-weight:700!important}" +
        P + "#aikmShipHub .hub-tabs button span{background:rgba(201,162,75,.18)!important;color:#E7C873!important;border:0!important}" +
        P + "#aikmShipHub .hub-tabs button.on span{background:#0F1E35!important;color:#F3E2A6!important}" +
        P + "#aikmShipHub .hub-tabs button.hold span{color:#FDA29B!important}" +
        P + ":is(#subtab-selfship :is(button,.sn-btn,.pe-btn),#hubJobBar button,#aikmShipHub .hub-tools .ps-conn,#aikmShipHub .hub-tools .hub-ico,#aikmShipHub .hub-tools select,#aikmShipHub .hub-chiprow button,#aikmShipHub .hub-chiprow select,#psLabels,#aikmShipHub .nb-actions button:not(.btn-gold),#hubCour button)" +
          "{background:#0F1E35!important;color:#E7C873!important;border:1px solid rgba(201,162,75,.55)!important;box-shadow:none!important}" +
        P + ":is(#aikmShipHub #subtab-selfship,#hubJobBar,#aikmShipHub .hub-tools,#aikmShipHub .hub-chiprow,#aikmShipHub .nb-actions,#hubCour) :is(.ti,svg){color:#E7C873!important;stroke:currentColor}" +
        P + ":is(#subtab-selfship :is(button,.sn-btn,.pe-btn),#hubJobBar button,#aikmShipHub .hub-tools .hub-ico,#aikmShipHub .hub-chiprow button,#psLabels,#hubCour button):hover{background:#1A2F4F!important;color:#F3E2A6!important}" +
        P + ":is(#aikmShipHub .hub-chiprow button,#hubCour button):is(.on,.active,[aria-pressed=true]){background:linear-gradient(180deg,#D9B65E,#C9A24B)!important;color:#0F1E35!important;border-color:#C9A24B!important}" +
        P + ":is(#aikmShipHub .hub-chiprow button,#hubCour button):is(.on,.active) span{background:#0F1E35!important;color:#F3E2A6!important}" +
        P + "#aikmShipHub .hub-chiprow button span{background:rgba(201,162,75,.18)!important;color:#E7C873!important;border:0!important}" +
        P + "#aikmShipHub .hub-bar #subtab-selfship .pe-btn,"+P+"#aikmShipHub .hub-bar #subtab-selfship .pe-btn :is(.ti,svg),"+P+"#aikmShipHub .ss-row2 #subtab-selfship .pe-btn,"+P+"#aikmShipHub .ss-row2 #subtab-selfship .pe-btn :is(.ti,svg){color:#FDA29B!important;border-color:rgba(253,162,155,.6)!important}" +
        P + "#aikmShipHub .hub-tools .ps-conn :is(span,button){color:#E7C873!important;background:transparent!important;border-color:rgba(201,162,75,.45)!important}" +
        P + "#aikmShipHub .hub-tools select option{background:#fff;color:#0F1E35}" +
        P + "#hubJobBar .hj-act button.bad{color:#FDA29B!important}" +
        "@media (max-width:1250px){" + P + ".ss-row2{flex-wrap:wrap}" + P + ".ss-row2>#hubJobBar{flex-basis:100%}}";
      if (st.textContent !== css_) st.textContent = css_;
      if (!st.parentNode) document.head.appendChild(st);   // added once, after the compact block; never moved (moving = flicker)
    }
    function row2() {
      var jb = document.getElementById("hubJobBar"), sb = document.getElementById("subtab-selfship");
      if (!jb || !sb) return;
      var w = jb.parentNode && jb.parentNode.classList.contains("ss-row2") ? jb.parentNode : null;
      if (!w) { w = document.createElement("div"); w.className = "ss-row2"; jb.parentNode.insertBefore(w, jb); w.appendChild(jb); }
      /* owner 26 Dec 2026 "move this menu to top": the 4 buttons sit in the TOP row (start of .hub-tools, before the ProShip pill) */
      var tools = document.querySelector("#aikmShipHub .hub-tools") || document.querySelector("#selfshipProshipPanel .hub-tools");
      if (tools) { if (sb.parentNode !== tools || tools.firstChild !== sb) tools.insertBefore(sb, tools.firstChild); }
      else if (sb.parentNode !== w) w.appendChild(sb);
    }
    function fit() {
      var tab = document.getElementById("tab-selfship"); if (!tab || !tab.classList.contains("active")) return;
      var hub = document.getElementById("aikmShipHub"); if (!hub) return;
      var ts = [].filter.call(hub.querySelectorAll(".table-scroll"), function (x) { return x.offsetParent; })[0]; if (!ts) return;
      var r = ts.getBoundingClientRect(), top = r.top + window.scrollY - (window.scrollY > 0 ? 0 : 0);
      var below = Math.max(0, hub.getBoundingClientRect().bottom - r.bottom);
      var h = Math.max(320, Math.round(window.innerHeight - (r.top + window.scrollY) - below - 10));
      if (window.scrollY > 0) h = Math.max(h, Math.round(window.innerHeight - below - 70));
      var cur = hub.style.getPropertyValue("--ssH");
      if (cur !== h + "px") hub.style.setProperty("--ssH", h + "px");
    }
    css(); var n = 0;
    setInterval(function () { if (n++ < 30) css(); row2(); fit(); }, 1000);
    window.addEventListener("resize", fit);
  })();

  /* ---------- SIMPLE TRACKING SCREEN (owner 23 Dec 2026, "make it simple and aligned for a non-technical person") ----------
     Header in 2 clean rows: [Title · All / ProShip / Lorrigo · updated time] then ONE toolbar [Refresh statuses · Send tracking to OMS ·
     Confirm on Amazon · Rejected]. The long status texts move into the buttons' tooltips. Cards showing 0 are dimmed so the real numbers
     stand out. The date-wise panel uses plain words. Text only - the console's own buttons + handlers are kept. 0 Firebase. */
  (function () {
    if (!document.getElementById("trkSimpleCss")) {
      var st = document.createElement("style"); st.id = "trkSimpleCss";
      st.textContent =
        "#subtab-nimbusdash:not([style*=\"display: none\"]):not([style*=\"display:none\"]){display:flex!important}" +
        "#subtab-nimbusdash{flex-wrap:wrap;align-items:center;gap:10px 10px;padding:6px 0 14px}" +
        "#subtab-nimbusdash .subtab-label{order:1;font-size:28px;font-weight:800;letter-spacing:-.01em;margin:0}" +
        "#subtab-nimbusdash #trkVia{order:2;margin-left:6px}" +
        "#subtab-nimbusdash #ndSynced{order:3;margin-left:auto;font-size:13px;color:#667085}" +
        "#subtab-nimbusdash .trk-br{order:4;flex-basis:100%;height:0}" +
        "#subtab-nimbusdash [data-ps-sync]{order:5}#subtab-nimbusdash .sn-push{order:6}#subtab-nimbusdash .sn-amz{order:7}#subtab-nimbusdash .pe-btn{order:8;margin-left:auto}" +
        "#subtab-nimbusdash .sn-btn,#subtab-nimbusdash .pe-btn{height:40px;padding:0 16px;border-radius:10px;font-size:14px;font-weight:600;display:inline-flex;align-items:center;gap:8px;margin:0!important;float:none!important}" +
        "#subtab-nimbusdash .sn-pushinfo,#subtab-nimbusdash .sn-amzinfo{display:none!important}" +
        "#ndKpis .nd-kpi.nd-zero{opacity:.45;box-shadow:none}#ndKpis .nd-kpi.nd-zero:hover{opacity:.8}" +
        "#ndKpis .nd-kpi .nb-small{display:none}" +
        "html body div#subtab-nimbusdash.subtabbar > button.sn-btn,html body div#subtab-nimbusdash.subtabbar > button.sn-btn.sn-right{margin-left:0!important;margin-right:0!important}" +
        "html body div#subtab-nimbusdash.subtabbar > button.pe-btn{margin-left:auto!important}";
      document.head.appendChild(st);
    }
    function setTx(el, t) { if (el && el.textContent !== t) el.textContent = t; }
    function simple() {
      var sb = document.getElementById("subtab-nimbusdash"); if (!sb) return;
      if (!sb.querySelector(".trk-br")) { var br = document.createElement("span"); br.className = "trk-br"; sb.appendChild(br); }
      var push = sb.querySelector(".sn-push"), pInfo = sb.querySelector(".sn-pushinfo");
      if (push) { var t = push.querySelector(".sn-txt"); if (t && /Push tracking to OMS/.test(t.textContent)) t.textContent = "Send tracking to OMS"; if (push.dataset.label === "Push tracking to OMS") push.dataset.label = "Send tracking to OMS";
        if (pInfo) push.title = "Sends the tracking numbers to OMS Guru (also runs by itself). " + pInfo.textContent.trim(); }
      var amz = sb.querySelector(".sn-amz"), aInfo = sb.querySelector(".sn-amzinfo");
      if (amz && aInfo) amz.title = "Marks shipped orders as Shipped on Amazon with their tracking number (also runs by itself every 10 min). " + aInfo.textContent.trim();
      var syn = document.getElementById("ndSynced");
      if (syn) { var m = syn.textContent.match(/Last synced ([^·]+)/); if (m) setTx(syn, "Updated " + m[1].trim()); }
      /* dim cards that show 0 */
      var k = document.getElementById("ndKpis");
      if (k) [].slice.call(k.querySelectorAll(".nd-kpi")).forEach(function (c) { var n = c.querySelector(".nd-kpi-n"); var z = !!(n && n.textContent.trim() === "0") && !/\ball\b/i.test(c.textContent); if (c.classList.contains("nd-zero") !== z) c.classList.toggle("nd-zero", z); });
      /* date-wise panel in plain words */
      var p = document.getElementById("ndDaysPanel"); if (!p) return;
      setTx(p.querySelector(".nb-kicker"), "PICKUP CHECK · DAY BY DAY");
      setTx(p.querySelector(".nd-days-title"), "Did the courier pick up everything we booked?");
      var mu = p.querySelector(".nd-days-title + .nb-muted") || p.querySelector(".nb-muted");
      if (mu && /Booked =/.test(mu.textContent)) setTx(mu, "Booked = labels made that day  ·  Picked up = left with the courier  ·  Waiting = not picked up yet. Anything still waiting the next day: call the courier.");
      var TH = { "Picked / in transit": "Picked up", "Pickup pending": "Waiting for pickup", "Handed over (scanned)": "Given to courier (scanned)", "Handed over, not picked": "Given, but not picked up" };
      [].slice.call(p.querySelectorAll("thead th")).forEach(function (th) { var t = th.textContent.trim(); if (TH[t]) th.textContent = TH[t]; });
    }
    simple(); setInterval(simple, 1500);
  })();

  /* ---------- "Cancelled" card (owner 21 Nov 2026) - the console's own card list has none, so it is added here.
     Clicking it borrows another card's click (with data-f switched to "cancelled") so the console's own multi-card filter does the work. ---------- */
  function flagCancel() {
    var rs = typeof window.__ndRows === "function" ? window.__ndRows() : [], n = 0;
    rs.forEach(function (x) { if (x.r && x.r.b === "cancelled") { x.flags.cancelled = true; n++; } });
    return n;
  }
  function cancelCard() {
    var k = document.getElementById("ndKpis"); if (!k) return;
    var n = flagCancel(), c = k.querySelector(".nd-kpi-cxl");
    if (!c) {
      c = document.createElement("button"); c.type = "button"; c.className = "nd-kpi nd-k-muted nd-kpi-cxl";
      c.title = "Shipments cancelled in ProShip (not shipped / AWB cancelled)";
      c.addEventListener("click", function () {
        flagCancel();
        var host = k.querySelector('.nd-kpi[data-f]:not([data-f="all"]):not(.nd-kpi-cxl)'); if (!host) return;
        host.dataset.f = "cancelled"; host.click();
      });
      k.appendChild(c);
    }
    var act = document.getElementById("ndActive"), on = !!(act && /cancelled/i.test(act.textContent));
    var html = '<i class="ti ti-ban"></i><div class="nd-kpi-n">' + n.toLocaleString("en-IN") + '</div><div class="nd-kpi-l">Cancelled</div>';
    if (c.dataset.h !== html) { c.dataset.h = html; c.innerHTML = html; }   /* compare our own copy - the card also holds the 'view list' icon (ship-aging.js) */
    c.classList.toggle("on", on);
    /* short labels so every card fits on one line (full text stays as the tooltip) */
    var SHORT = { "Handed over, not picked up": "Not picked up", "Handed over, not picked": "Not picked up", "Delayed delivery": "Late delivery" };
    [].slice.call(k.querySelectorAll(".nd-kpi-l")).forEach(function (l) {
      var t = l.textContent.trim(), s = SHORT[t]; if (!s) return;
      l.textContent = s; var b = l.closest(".nd-kpi"); if (b && !b.title) b.title = t;
    });
    if (act) [].slice.call(act.childNodes).forEach(function (t) { if (t.nodeType === 3 && /\bcancelled\b/.test(t.textContent)) t.textContent = t.textContent.replace(/\bcancelled\b/g, "Cancelled"); });
  }
  var kmo = new MutationObserver(function () { cancelCard(); });
  var kmoT = setInterval(function () { var k = document.getElementById("ndKpis"); if (!k) return; clearInterval(kmoT); kmo.observe(k, { childList: true }); var a2 = document.getElementById("ndActive"); if (a2) kmo.observe(a2, { childList: true, characterData: true, subtree: true }); cancelCard(); }, 1500);
  setInterval(cancelCard, 4000);   /* rows are rebuilt now and then (manifest reload) - put the flag back */

  /* ---------- Picklist of PENDING PICKUP shipments, per booked date (owner 20 Nov 2026) ---------- */
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function nid(v) { return String(v || "").replace(/^`+/, "").replace(/^#/, "").replace(/\s+/g, "").trim(); }
  function dayKey(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function pending(d) {
    var rs = typeof window.__ndRows === "function" ? window.__ndRows() : [];
    return rs.filter(function (x) {
      if (x.r.b !== "pickup" || x.picked) return false;
      if (!d) return true;
      var c = x.r.cr ? new Date(x.r.cr) : null; return c && dayKey(c) === d;
    });
  }
  function openPicklist(d) {
    var list = pending(d);
    if (!list.length) { alert("No pending-pickup shipments for this date."); return; }
    var lines = {}; (window.omsOrdersRaw || []).forEach(function (o) { var k = nid(o.channelOrderId); if (k) (lines[k] = lines[k] || []).push(o); });
    var prods = {}, noItems = [], accts = {};
    list.forEach(function (x) {
      var L = lines[nid(x.r.o)] || [];
      if (!L.length) { noItems.push(x.r.o); return; }
      L.forEach(function (o) {
        if (/cancel/i.test(o.status || "")) return;
        var name = String(o.productName || o.sku || "?").trim(), q = parseInt(o.qty, 10) || 1;
        var p = prods[name] || (prods[name] = { n: name, sku: o.sku || "", q: 0, o: {} });
        p.q += q; p.o[x.r.o] = 1;
        var ac = String(o.channel || "").replace(/\s*-\s*(Amazon|Meesho|Flipkart|Snapdeal|Shopify).*$/i, "").trim(); if (ac) accts[ac] = (accts[ac] || 0) + 1;
      });
    });
    var arr = Object.keys(prods).map(function (k) { return prods[k]; }).sort(function (a, b) { return b.q - a.q; });   // highest qty on top, nothing else (owner 20 Nov 2026)
    var units = arr.reduce(function (s, p) { return s + p.q; }, 0);
    var label = d ? new Date(d + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "All dates";
    var html = '<!doctype html><html><head><meta charset="utf-8"><title>Picklist · Pickup pending · ' + esc(label) + '</title>' +
      '<style>@page{size:A4;margin:7mm}*{box-sizing:border-box}body{font:10px/1.25 Inter,Arial,sans-serif;color:#0B1220;margin:0;padding:12px;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
      '.hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:1.5px solid #0B1220;padding-bottom:4px;margin-bottom:5px}' +
      '.k{font-size:8px;letter-spacing:.12em;font-weight:700;color:#B8912B}.t{font-size:14px;font-weight:700;margin-top:1px}.s{color:#555;font-size:9px}' +
      '.sum{display:flex;gap:12px;font-size:9px;text-align:right}.sum b{font-size:13px;display:block}' +
      'table{width:100%;border-collapse:collapse}th{background:#0B1220;color:#E9CC6E;text-align:left;font-size:8px;letter-spacing:.05em;text-transform:uppercase;padding:3px 5px}' +
      'td{padding:2px 5px;border-bottom:1px solid #e6e6e6;vertical-align:middle}tr:nth-child(even) td{background:#faf8f2}td.q{font-weight:700;font-size:11px;text-align:center;width:38px}' +
      'td.c{width:18px;text-align:center}td.c span{display:inline-block;width:10px;height:10px;border:1.2px solid #0B1220;border-radius:2px}td.n{width:22px;color:#888}' +
      '.sku{color:#888;font-size:8.5px;margin-left:6px}.note{margin-top:6px;font-size:9px;color:#a33}.bar{margin:0 0 8px;display:flex;gap:8px}' +
      'tr{page-break-inside:avoid}thead{display:table-header-group}' +
      '.bar button{font:600 12px Inter,Arial;padding:7px 14px;border-radius:8px;border:1px solid #0B1220;background:#0B1220;color:#E9CC6E;cursor:pointer}' +
      '@media print{.bar{display:none}body{padding:0}}</style></head><body>' +
      '<div class="bar"><button onclick="print()">Print / Save PDF</button></div>' +
      '<div class="hd"><div><div class="k">AIKM · PICKLIST · PICKUP PENDING</div><div class="t">' + esc(label) + '</div>' +
      '<div class="s">ProShip shipments booked' + (d ? " this day" : "") + ' and still waiting for pickup · printed ' + new Date().toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) +
      (Object.keys(accts).length ? " · " + esc(Object.keys(accts).join(", ")) : "") + '</div></div>' +
      '<div class="sum"><div><b>' + list.length + '</b>shipments</div><div><b>' + arr.length + '</b>products</div><div><b>' + units + '</b>units</div></div></div>' +
      '<table><thead><tr><th>#</th><th>Product</th><th>Qty</th><th>✓</th></tr></thead><tbody>' +
      arr.map(function (p, i) { return '<tr><td class="n">' + (i + 1) + '</td><td>' + esc(p.n) + '</td><td class="q">' + p.q + '</td><td class="c"><span></span></td></tr>'; }).join("") +
      "</tbody></table>" +
      (noItems.length ? '<div class="note">' + noItems.length + " shipment(s) have no product details in OMS: " + esc(noItems.slice(0, 20).join(", ")) + (noItems.length > 20 ? " …" : "") + "</div>" : "") +
      "</body></html>";
    var w = window.open("", "_blank");
    if (!w) { alert("Please allow pop-ups for dalbhaat.in to open the picklist."); return; }
    w.document.open(); w.document.write(html); w.document.close();
  }
  window.aikmPendingPicklist = openPicklist;
  /* a "Picklist" link next to every "Pickup pending" number in the date-wise table + one for all dates in its header */
  function addPickBtns() {
    var body = document.getElementById("ndDays"); if (!body) return;
    body.querySelectorAll('.nd-dn[data-k="crw"]').forEach(function (b) {
      if (b.parentNode.querySelector(".pl-btn")) return;
      var x = document.createElement("button"); x.type = "button"; x.className = "pl-btn"; x.dataset.d = b.dataset.d;
      x.innerHTML = '<i class="ti ti-list-check"></i> Picklist'; x.title = "Picklist of the shipments booked this day that are still waiting for pickup";
      x.addEventListener("click", function (e) { e.stopPropagation(); openPicklist(x.dataset.d); });
      b.insertAdjacentElement("afterend", x);
    });
    var head = document.querySelector("#ndDaysPanel .nd-days-head");
    if (head && !head.querySelector(".pl-all")) {
      head.style.display = "flex"; head.style.alignItems = "flex-start"; head.style.justifyContent = "space-between";
      var a = document.createElement("button"); a.type = "button"; a.className = "pl-btn pl-all";
      a.innerHTML = '<i class="ti ti-list-check"></i> Picklist · all pending pickups';
      a.addEventListener("click", function () { openPicklist(null); });
      head.appendChild(a);
    }
  }
  var mo = new MutationObserver(function () { addPickBtns(); });
  var moT = setInterval(function () { var b = document.getElementById("ndDays"); if (!b) return; clearInterval(moT); mo.observe(b, { childList: true }); addPickBtns(); }, 1500);

  /* ---------- compact tables (owner 20 Nov 2026) ---------- */
  var cs = document.createElement("style"); cs.id = "aikm-track-compact";
  cs.textContent = "@media screen{" +
    "html#aikm body #tab-nimbusdash .nd-kpis{gap:8px !important;margin-bottom:12px !important;}" +
    /* ---- KPI strip: ONE line, premium cards (owner 21 Nov 2026) ---- */
    "html#aikm body #tab-nimbusdash .nd-kpis{display:grid !important;grid-template-columns:repeat(12,minmax(104px,1fr)) !important;gap:8px !important;overflow-x:auto;scrollbar-width:thin;padding:2px 2px 6px !important;}" +
    "html#aikm body #tab-nimbusdash .nd-kpi{position:relative;overflow:hidden;min-width:0;padding:10px 12px 9px !important;border-radius:14px !important;border:1px solid var(--x-line) !important;" +
      "background:linear-gradient(160deg,var(--x-surface) 0%,var(--x-surface-2) 100%) !important;box-shadow:0 1px 0 rgba(255,255,255,.04) inset,0 6px 18px -12px rgba(11,18,32,.35) !important;" +
      "transition:transform .15s ease,box-shadow .15s ease,border-color .15s ease !important;column-gap:7px !important;}" +
    "html#aikm body #tab-nimbusdash .nd-kpi::before{content:'';position:absolute;left:0;top:0;right:0;height:3px;background:var(--k,var(--x-line-2));opacity:.9;}" +
    "html#aikm body #tab-nimbusdash .nd-kpi::after{content:'';position:absolute;right:-18px;top:-18px;width:56px;height:56px;border-radius:50%;background:var(--k,transparent);opacity:.08;pointer-events:none;}" +
    "html#aikm body #tab-nimbusdash .nd-kpi:hover{transform:translateY(-2px);box-shadow:0 10px 24px -14px rgba(11,18,32,.5) !important;border-color:var(--k,var(--x-gold-line)) !important;}" +
    "html#aikm body #tab-nimbusdash .nd-kpi.on{border-color:var(--x-gold) !important;box-shadow:0 0 0 2px var(--x-gold-soft),0 10px 24px -14px rgba(184,145,43,.6) !important;background:linear-gradient(160deg,var(--x-gold-soft) 0%,var(--x-surface) 90%) !important;}" +
    "html#aikm body #tab-nimbusdash .nd-kpi .ti{width:24px;height:24px;display:inline-flex !important;align-items:center;justify-content:center;border-radius:8px;font-size:14px !important;color:var(--k,var(--x-text-2)) !important;background:color-mix(in srgb,var(--k,var(--x-text-2)) 14%,transparent);}" +
    "html#aikm body #tab-nimbusdash .nd-kpi-n{font-family:var(--x-brand-font);font-size:19px !important;font-weight:700 !important;letter-spacing:-.02em;font-variant-numeric:tabular-nums;color:var(--x-text) !important;}" +
    "html#aikm body #tab-nimbusdash .nd-kpi-l{margin-top:4px !important;font-size:10.5px !important;font-weight:600 !important;letter-spacing:.01em;color:var(--x-muted) !important;}" +
    "html#aikm body #tab-nimbusdash .nd-kpi .nb-small{display:none !important;}" +
    "html#aikm body #tab-nimbusdash .nd-k-amber{--k:var(--x-amber);}html#aikm body #tab-nimbusdash .nd-k-red{--k:var(--x-red);}" +
    "html#aikm body #tab-nimbusdash .nd-k-blue{--k:#4C8DFF;}html#aikm body #tab-nimbusdash .nd-k-green{--k:var(--x-green);}" +
    "html#aikm body #tab-nimbusdash .nd-k-muted{--k:var(--x-text-2);}html#aikm body #tab-nimbusdash .nd-kpi[data-f=\"all\"]{--k:var(--x-gold);}" +
    "html#aikm body #tab-nimbusdash .nd-kpi.nd-k-red .nd-kpi-n{color:var(--x-red) !important;}" +
    "html#aikm body #tab-nimbusdash .nd-kpi{display:grid !important;grid-template-columns:auto 1fr;column-gap:8px;align-items:center;}" +
    "html#aikm body #tab-nimbusdash .nd-kpi-l{grid-column:1 / -1;font-size:11px !important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}" +
    "html#aikm body #tab-nimbusdash .nd-days-panel{padding:12px 16px !important;margin-bottom:12px !important;}" +
    "html#aikm body #tab-nimbusdash .nd-days-title{font-size:14px !important;margin:2px 0 0 !important;}" +
    "html#aikm body #tab-nimbusdash table.data th{padding:7px 10px !important;font-size:10px !important;}" +
    "html#aikm body #tab-nimbusdash table.data td{padding:5px 10px !important;font-size:12px !important;line-height:1.35 !important;vertical-align:middle !important;}" +
    "html#aikm body #tab-nimbusdash table.nd-days td{padding:4px 10px !important;}" +
    "html#aikm body #tab-nimbusdash table.nd-days button.nd-dn{padding:1px 8px !important;font-size:12px !important;}" +
    "html#aikm body #tab-nimbusdash .nb-small,html#aikm body #tab-nimbusdash .nd-flag{font-size:10.5px !important;margin-top:1px !important;}" +
    "html#aikm body #tab-nimbusdash .nd-pl + .nd-pl{margin-top:2px !important;padding-top:2px !important;}" +
    "html#aikm body #tab-nimbusdash td.nd-prod{font-size:11.5px !important;}" +
    "html#aikm body #tab-nimbusdash .cx-awb{font-size:11.5px !important;}" +
    "html#aikm body #tab-nimbusdash .nd-filters input,html#aikm body #tab-nimbusdash .ms-btn{min-height:34px !important;}" +
    "html#aikm body .pl-btn{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:4px;margin-left:8px;padding:2px 9px;border-radius:7px;font-size:11px;font-weight:600;color:var(--x-gold);background:var(--x-gold-soft);border:1px solid var(--x-gold-line);white-space:nowrap;}" +
    "html#aikm body .pl-btn:hover{background:var(--x-gold);color:#1A1405;}" +
    "html#aikm body .pl-btn.pl-all{padding:6px 12px;font-size:12px;}" +
    "}";
  document.head.appendChild(cs);
})();

/* ===== DO NOT REMOVE - loads the bulk "tick loss orders" bar (console/loss-bulk.js) for the confirmation, ProShip,
   NimbusPost and Zippy tables (owner 13 Nov 2026). Keep this block when replacing proship-tab.js. ===== */
(function () { try { if (document.getElementById("aikmLossBulkJs")) return;
  function add(ref) { if (document.getElementById("aikmLossBulkJs")) return; var s = document.createElement("script"); s.id = "aikmLossBulkJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/loss-bulk.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/loss-bulk.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/loss-bulk.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE - loads "Delayed shipments" (console/ship-aging.js) in Shipment Tracking (owner 6 Dec 2026). Keep this block. ===== */
(function () { try { if (document.getElementById("aikmShipAgingJs")) return;
  function add(ref) { if (document.getElementById("aikmShipAgingJs")) return; var s = document.createElement("script"); s.id = "aikmShipAgingJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/ship-aging.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/ship-aging.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/ship-aging.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE - loads "RTO by courier" (console/rto-courier.js) in Shipment Tracking (owner 31 Dec 2026). Keep this block. ===== */
(function () { try { if (document.getElementById("aikmRtoCourierJs")) return;
  function add(ref) { if (document.getElementById("aikmRtoCourierJs")) return; var s = document.createElement("script"); s.id = "aikmRtoCourierJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/rto-courier.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/rto-courier.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/rto-courier.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();
