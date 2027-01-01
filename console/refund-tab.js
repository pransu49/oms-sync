/* AIKM Admin Console — Bulk Refund tab (Amazon Order Adjustment file).
   Loaded by easyship-tab.js (no Shopify edit needed).
   Data: aikm_admin/omsRefundOrders in "aikm-oms-sync" — SELF-SHIP orders whose latest NimbusPost / ProShip shipment is RTO / lost / pickup missed (last 60 days),
   refreshed once a day by refund-sync.yml. Read ONCE when the tab is opened (1 Firebase read).
   Orders not found there are looked up in the 15-day OMS data (only when needed), or in an OMS export file
   uploaded here (that file is read in the browser only — nothing is saved). */
(function(){var st=document.createElement('style');st.textContent="\
html#aikm body #tab-refund .rf-grid{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:16px;}\
html#aikm body #tab-refund textarea#rfIds{width:100%;min-height:96px;resize:vertical;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12.5px;}\
html#aikm body #tab-refund .rf-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px;}\
html#aikm body #tab-refund .rf-meta{font-size:12px;color:var(--x-muted);}\
html#aikm body #tab-refund .rf-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 11px;border-radius:20px;border:1px solid var(--x-line);background:var(--x-surface-2);font-size:12px;font-weight:600;color:var(--x-text-2);cursor:pointer;}\
html#aikm body #tab-refund .rf-chip.on{background:var(--x-gold-soft);color:var(--x-gold);border-color:var(--x-gold-line);}\
html#aikm body #tab-refund td.num,html#aikm body #tab-refund th.num{text-align:right;font-variant-numeric:tabular-nums;}\
html#aikm body #tab-refund td.num b{font-weight:600;}\
html#aikm body #tab-refund td.num,html#aikm body #tab-refund td.num .rf-meta{white-space:nowrap;}\
html#aikm body #tab-refund .rf-tag{display:inline-block;padding:1px 8px;border-radius:20px;font-size:11px;font-weight:600;background:var(--x-amber-soft);color:var(--x-amber);white-space:nowrap;}\
html#aikm body #tab-refund .rf-tag.red{background:var(--x-red-soft);color:var(--x-red);}\
html#aikm body #tab-refund .rf-tag.green{background:var(--x-green-soft,rgba(46,160,90,.14));color:var(--x-green);}\
html#aikm body #tab-refund .rf-acc{display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid var(--x-line);border-radius:10px;background:var(--x-surface-2);margin-bottom:8px;}\
html#aikm body #tab-refund .rf-acc-info{flex:1;min-width:0;}\
html#aikm body #tab-refund .rf-acc-name{font-weight:600;font-size:13.5px;color:var(--x-text);}\
html#aikm body #tab-refund .rf-acc-sub{font-size:12px;color:var(--x-muted);margin-top:2px;}\
html#aikm body #tab-refund .rf-empty{padding:18px;text-align:center;color:var(--x-muted);font-size:13px;border:1px dashed var(--x-line-2);border-radius:10px;}\
html#aikm body #tab-refund .rf-miss{margin-top:10px;padding:10px 12px;border-radius:10px;background:var(--x-red-soft);color:var(--x-red);font-size:12.5px;line-height:1.6;word-break:break-all;}\
html#aikm body #tab-refund .rf-rule{font-size:12px;color:var(--x-muted);line-height:1.65;}\
html#aikm body #tab-refund .rf-rule b{color:var(--x-text-2);}\
html#aikm body #subtab-refund .rf-btn-main{background:var(--x-primary) !important;color:var(--x-primary-ink) !important;border-color:var(--x-primary) !important;}\
html#aikm body #tab-refund .rf-ready{border:1px solid var(--x-gold-line);background:linear-gradient(0deg,var(--x-gold-soft),var(--x-gold-soft)),var(--x-surface);}\
html#aikm body #tab-refund .rf-ready h2{color:var(--x-gold) !important;}\
html#aikm body #tab-refund .rf-dbf{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px;}\
html#aikm body #tab-refund .rf-dbf input[type=date]{min-height:32px;padding:4px 8px;border-radius:8px;border:1px solid var(--x-line-2);background:var(--x-surface-2);color:var(--x-text);}\
html#aikm body #tab-refund .rf-db-late{color:var(--x-red);font-weight:600;}\
html#aikm body #tab-refund .rf-link{background:none !important;border:0 !important;color:var(--x-muted) !important;text-decoration:underline;padding:0 !important;min-height:0 !important;font-size:11.5px;box-shadow:none !important;cursor:pointer;}\
@media (max-width:1100px){html#aikm body #tab-refund .rf-grid{grid-template-columns:1fr;}}\
html#aikm body #tab-refund .rf-grid{grid-template-columns:minmax(0,1fr) 380px;align-items:start;}\
html#aikm body #tab-refund .rf-side{position:sticky;top:12px;}\
html#aikm body #tab-refund .rf-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));background:var(--x-surface);border:1px solid var(--x-line);border-radius:14px;margin-bottom:16px;overflow:hidden;}\
html#aikm body #tab-refund .rf-kpi{padding:14px 18px;border-left:1px solid var(--x-line);min-width:0;}\
html#aikm body #tab-refund .rf-kpi:first-child{border-left:0;}\
html#aikm body #tab-refund .rf-kpi-l{font-size:11.5px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--x-muted);}\
html#aikm body #tab-refund .rf-kpi-n{font-size:24px;font-weight:700;color:var(--x-text);margin-top:4px;font-variant-numeric:tabular-nums;line-height:1.15;}\
html#aikm body #tab-refund .rf-kpi-s{font-size:12px;color:var(--x-muted);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}\
html#aikm body #tab-refund .rf-kpi.gold .rf-kpi-n{color:var(--x-gold);}\
html#aikm body #tab-refund .rf-kpi.green .rf-kpi-n{color:var(--x-green);}\
html#aikm body #tab-refund .panel h2{display:flex;align-items:center;gap:10px;}\
html#aikm body #tab-refund .rf-step{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--x-primary);color:var(--x-primary-ink);font-size:12px;font-weight:700;flex:none;}\
html#aikm body #tab-refund .rf-ready{background:var(--x-surface);border:1px solid var(--x-line);}\
html#aikm body #tab-refund .rf-ready h2{color:var(--x-text) !important;}\
html#aikm body #tab-refund table.rf-at{width:100%;border-collapse:collapse;font-size:13px;}\
html#aikm body #tab-refund table.rf-at th{font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--x-muted);text-align:left;padding:8px 10px;border-bottom:1px solid var(--x-line);white-space:nowrap;}\
html#aikm body #tab-refund table.rf-at td{padding:11px 10px;border-bottom:1px solid var(--x-line);vertical-align:middle;}\
html#aikm body #tab-refund table.rf-at tr:last-child td{border-bottom:0;}\
html#aikm body #tab-refund table.rf-at .r{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;}\
html#aikm body #tab-refund table.rf-at tr.zero td{color:var(--x-muted);}\
html#aikm body #tab-refund table.rf-at tr.tot td{font-weight:700;background:var(--x-surface-2);}\
html#aikm body #tab-refund .rf-acts{display:flex;gap:6px;justify-content:flex-end;flex-wrap:nowrap;}\
html#aikm body #tab-refund .rf-acts button{min-height:32px;padding:5px 11px;white-space:nowrap;}\
html#aikm body #tab-refund .rf-pill{display:inline-block;padding:2px 9px;border-radius:20px;font-size:11.5px;font-weight:600;background:var(--x-surface-2);color:var(--x-text-2);margin-right:4px;white-space:nowrap;}\
html#aikm body #tab-refund .rf-pill.red{background:var(--x-red-soft);color:var(--x-red);}\
html#aikm body #tab-refund .rf-pill.amber{background:var(--x-amber-soft);color:var(--x-amber);}\
html#aikm body #tab-refund .rf-side table.rf-at td,html#aikm body #tab-refund .rf-side table.rf-at th{padding-left:6px;padding-right:6px;}\
html#aikm body #subtab-refund{display:none !important;}\
html#aikm body #tab-refund .rf-tools{margin-left:auto;display:flex;align-items:center;gap:8px;font-weight:400;}\
html#aikm body #tab-refund .rf-tools button,html#aikm body #tab-refund .rf-upl{min-height:32px;padding:5px 11px;font-size:12.5px;white-space:nowrap;display:inline-flex;align-items:center;gap:6px;cursor:pointer;}\
html#aikm body #tab-refund #ffOpen.on{background:var(--x-gold-soft) !important;color:var(--x-gold) !important;border-color:var(--x-gold-line) !important;}\
html#aikm body #tab-refund .rf-upl{margin-left:auto;}\
html#aikm body #tab-refund .rf-flt{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px;padding:10px;border:1px solid var(--x-line);border-radius:10px;background:var(--x-surface-2);}\
html#aikm body #tab-refund .rf-flt input,html#aikm body #tab-refund .rf-flt select{min-height:34px;padding:4px 10px;border-radius:8px;border:1px solid var(--x-line-2);background:var(--x-surface);color:var(--x-text);font-size:12.5px;}\
html#aikm body #tab-refund .rf-flt input{flex:1;min-width:150px;}\
html#aikm body #tab-refund .rf-flt button{min-height:34px;white-space:nowrap;}\
html#aikm body #tab-refund .rf-ver{display:inline-block;margin-top:0;padding:2px 8px;border-radius:8px;font-size:11.5px;font-weight:600;line-height:1.35;max-width:230px;}\
html#aikm body #tab-refund .rf-ver.good{background:var(--x-green-soft,rgba(46,160,90,.14));color:var(--x-green);}\
html#aikm body #tab-refund .rf-ver.bad{background:var(--x-red-soft);color:var(--x-red);}\
html#aikm body #tab-refund .rf-ver.warn{background:var(--x-amber-soft);color:var(--x-amber);}\
html#aikm body #tab-refund .rf-ver.mute{background:var(--x-surface-2);color:var(--x-muted);border:1px solid var(--x-line);}\
html#aikm body #tab-refund .rf-scrow{display:flex;gap:8px;}\
html#aikm body #tab-refund #rfScIn{flex:1;min-height:44px;font-size:16px;padding:8px 14px;border-radius:10px;border:2px solid var(--x-gold-line);background:var(--x-surface);color:var(--x-text);font-family:ui-monospace,Menlo,Consolas,monospace;}\
html#aikm body #tab-refund #rfScTa{width:100%;min-height:90px;margin-top:8px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12.5px;}\
html#aikm body #tab-refund .rf-scmsg{margin-top:8px;padding:8px 12px;border-radius:8px;font-size:13px;font-weight:600;}\
html#aikm body #tab-refund .rf-scmsg.ok{background:var(--x-green-soft,rgba(46,160,90,.14));color:var(--x-green);}\
html#aikm body #tab-refund .rf-scmsg.warn{background:var(--x-amber-soft);color:var(--x-amber);}\
html#aikm body #tab-refund .rf-tabs{display:flex;gap:4px;margin-bottom:12px;border-bottom:1px solid var(--x-line);}\
html#aikm body #tab-refund .rf-tabs button{background:none !important;border:0 !important;border-bottom:3px solid transparent !important;border-radius:0 !important;padding:10px 16px !important;font-size:14px;font-weight:600;color:var(--x-muted) !important;box-shadow:none !important;min-height:0;cursor:pointer;}\
html#aikm body #tab-refund .rf-tabs button.on{color:var(--x-text) !important;border-bottom-color:var(--x-gold) !important;}\
html#aikm body #tab-refund .rf-tabs b{display:inline-block;min-width:20px;margin-left:6px;padding:1px 7px;border-radius:20px;background:var(--x-surface-2);font-size:12px;color:var(--x-text-2);}\
html#aikm body #tab-refund .rf-tabs b:empty{display:none;}\
html#aikm body #tab-refund:not([data-rfv=ready]) #rfReady,html#aikm body #tab-refund:not([data-rfv=scan]) #rfScan,html#aikm body #tab-refund:not([data-rfv=find]) #rfFind,html#aikm body #tab-refund:not([data-rfv=days]) #rfDays{display:none !important;}\
html#aikm body #tab-refund .rf-dsum{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin-bottom:14px;}\
html#aikm body #tab-refund .rf-dsum>div{position:relative;overflow:hidden;border:1px solid rgba(15,30,53,.08);border-radius:14px;padding:14px 16px 13px 18px;cursor:pointer;background:#fff;box-shadow:0 1px 2px rgba(15,30,53,.04),0 4px 14px rgba(15,30,53,.05);transition:transform .15s,box-shadow .15s;}\
html#aikm body #tab-refund .rf-dsum>div::before{content:'';position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--t,#16294A);}\
html#aikm body #tab-refund .rf-dsum>div:hover{transform:translateY(-1px);box-shadow:0 6px 20px rgba(15,30,53,.10);}\
html#aikm body #tab-refund .rf-dsum>div.on{box-shadow:0 0 0 2px #C9A227,0 6px 20px rgba(15,30,53,.10);}\
html#aikm body #tab-refund .rf-dsum span{display:block;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#6B7688;}\
html#aikm body #tab-refund .rf-dsum b{display:block;font-size:26px;line-height:1.15;font-weight:800;color:#0F1E35;margin-top:6px;font-variant-numeric:tabular-nums;}\
html#aikm body #tab-refund .rf-dsum i{font-style:normal;font-size:13px;font-weight:600;color:#3B475A;font-variant-numeric:tabular-nums;}\
html#aikm body #tab-refund .rf-dsum .safe{background:linear-gradient(135deg,#ECF8F1,#fff 70%);}\
html#aikm body #tab-refund .rf-dsum .safe b{color:#157347;}\
html#aikm body #tab-refund .rf-dwrap{border:1px solid rgba(15,30,53,.10);border-radius:14px;overflow:auto;max-height:560px;background:#fff;box-shadow:0 1px 2px rgba(15,30,53,.04),0 6px 18px rgba(15,30,53,.06);}\
html#aikm body #tab-refund table.rf-dt{width:100%;border-collapse:separate;border-spacing:0;font-size:13px;font-variant-numeric:tabular-nums;}\
html#aikm body #tab-refund table.rf-dt th{position:sticky;top:0;z-index:1;background:#16294A;color:#E8ECF3;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;padding:10px 10px;line-height:1.3;text-align:center;border-bottom:2px solid #C9A227;white-space:normal;}\
html#aikm body #tab-refund table.rf-dt th em{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:var(--t);vertical-align:1px;}\
html#aikm body #tab-refund table.rf-dt th:first-child,html#aikm body #tab-refund table.rf-dt td:first-child{text-align:left;padding-left:18px;}\
html#aikm body #tab-refund table.rf-dt th:last-child,html#aikm body #tab-refund table.rf-dt td:last-child{text-align:right;padding-right:18px;}\
html#aikm body #tab-refund table.rf-dt td{padding:8px 10px;text-align:center;border-bottom:1px solid #EEF1F5;white-space:nowrap;color:#0F1E35;}\
html#aikm body #tab-refund table.rf-dt tbody tr:nth-child(even) td{background:#FAFBFC;}\
html#aikm body #tab-refund table.rf-dt tbody tr:hover td{background:#FFF8E6;}\
html#aikm body #tab-refund table.rf-dt td.dd b{font-weight:700;}\
html#aikm body #tab-refund table.rf-dt td.dd small{display:block;font-size:11px;color:#8A94A6;margin-top:1px;}\
html#aikm body #tab-refund table.rf-dt a{display:inline-block;min-width:30px;padding:3px 10px;border-radius:999px;cursor:pointer;font-weight:700;text-decoration:none;color:var(--t);background:var(--tb);border:1px solid transparent;transition:all .12s;}\
html#aikm body #tab-refund table.rf-dt a:hover{border-color:var(--t);transform:scale(1.06);}\
html#aikm body #tab-refund table.rf-dt a.tot{color:#0F1E35;background:#EEF1F6;}\
html#aikm body #tab-refund table.rf-dt .z{color:#C9CFD8;}\
html#aikm body #tab-refund table.rf-dt td.am{font-weight:700;}\
html#aikm body #tab-refund table.rf-dt tfoot td{position:sticky;bottom:0;background:#0F1E35;color:#fff;font-weight:700;border-top:2px solid #C9A227;border-bottom:0;padding:11px 14px;}\
html#aikm body #tab-refund table.rf-dt tfoot a{background:rgba(255,255,255,.12);color:#fff;}\
html#aikm body #tab-refund table.rf-dt tfoot a.tot{background:#C9A227;color:#0F1E35;}\
html#aikm body #tab-refund table.rf-dt tfoot .rf-meta{color:#C9D2E0 !important;font-weight:600;font-size:11px;margin-top:3px;}\
html#aikm body #tab-refund table.rf-dt tfoot td.am{color:#F2D37A;font-size:14px;}\
html#aikm body #tab-refund .rf-dbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px;}\
html#aikm body #tab-refund .rf-dbar select{min-height:36px;border-radius:10px;}\
@media (max-width:900px){html#aikm body #tab-refund .rf-dsum{grid-template-columns:repeat(2,minmax(0,1fr));}}\
html#aikm body #tab-refund .rf-dbf,html#aikm body #tab-refund .rf-howp{display:none !important;}\
html#aikm body #tab-refund .rf-ok{color:var(--x-green);font-weight:600;}\
html#aikm body #tab-refund details.rf-how summary{cursor:pointer;font-weight:600;font-size:13px;color:var(--x-text-2);list-style:none;}\
html#aikm body #tab-refund details.rf-how summary::before{content:'ⓘ  ';color:var(--x-muted);}\
html#aikm body #tab-refund details.rf-how[open] summary{margin-bottom:10px;}\
@media (max-width:1100px){html#aikm body #tab-refund .rf-grid{grid-template-columns:1fr;}html#aikm body #tab-refund .rf-side{position:static;}html#aikm body #tab-refund .rf-kpis{grid-template-columns:repeat(2,minmax(0,1fr));}}\
";document.head.appendChild(st);})();

(function () {
  if (window.__aikmRefund) return; window.__aikmRefund = true;
  var REPO = "pransu49/oms-sync", WF = "refund-sync.yml", TK = "aikm_gh_sync_token";
  var REASONS = [["CustomerCancel", "Buyer Cancelled"], ["CustomerReturn", "Customer Return"], ["CouldNotShip", "Could Not Ship"], ["NoInventory", "No Inventory"], ["GeneralAdjustment", "General Adjustment"]];
  var HEAD = ["order-id", "order-item-id", "adjustment-reason-code", "currency", "item-price-adj", "item-tax-adj", "shipping-price-adj", "shipping-tax-adj", "gift-wrap-price-adj", "gift-wrap-tax-adj", "item-promotion-adj", "item-promotion-id", "ship-promotion-adj", "ship-promotion-id"];

  /* ---------- 1. sidebar item + page ---------- */
  function mount() {
    var bar = document.getElementById("mainTabbar"), content = document.querySelector(".app-content");
    if (!bar || !content || document.getElementById("tab-refund")) return;
    var b = document.createElement("button");
    b.className = "tabbtn"; b.dataset.tab = "refund";
    b.innerHTML = '<i class="ti ti-receipt-refund tab-ic"></i>Bulk Refund';
    var after = bar.querySelector('[data-tab="easyship"]') || bar.querySelector('[data-tab="selfship"]');
    after ? after.insertAdjacentElement("afterend", b) : bar.appendChild(b);

    var sub = document.createElement("div");
    sub.className = "subtabbar no-print"; sub.id = "subtab-refund"; sub.style.display = "none";
    sub.innerHTML = '<span class="subtab-label">Amazon Bulk Refund</span>' +
      '<span class="rf-meta" id="rfSyncLine"></span>' +
      '<span style="flex:1"></span>' +
      '<label class="subbtn" style="cursor:pointer;" title="Order older than 60 days? Upload an OMS Guru export (zip / csv / xlsx). Saved for all devices until the next upload."><i class="ti ti-upload"></i> Upload OMS export<input type="file" id="rfFile" accept=".zip,.csv,.xlsx,.xls" style="display:none"></label>' +
      '<button type="button" class="subbtn" id="rfSyncBtn" title="Pull the latest 60 days from OMS Guru now (about 3–6 minutes)"><i class="ti ti-refresh"></i> Update now</button>';
    content.insertBefore(sub, content.firstChild);

    var p = document.createElement("div");
    p.id = "tab-refund"; p.className = "tabpanel";
    p.innerHTML =
      '<div class="rf-kpis">' +
        kpi("rfKpiAvail", "Refund pending", "rfKpiAvailSub") + kpi("rfKpiAcc", "Ready to approve", "rfKpiAccSub", "gold") +
        kpi("rfKpiSel", "Selected now", "rfKpiSelSub") + kpi("rfKpiAmt", "Selected amount", "rfKpiAmtSub", "green") +
      "</div>" +
      '<div class="rf-grid"><div>' +
        '<div class="rf-tabs"><button type="button" class="on" data-rf-view="ready">Ready to refund <b id="rfTabReady"></b></button><button type="button" data-rf-view="scan">Scan returns <b id="rfTabScan"></b></button><button type="button" data-rf-view="find">Find by order ID</button><button type="button" data-rf-view="days">Date-wise <b id="rfTabDays"></b></button></div>' +
        '<div class="panel rf-ready" id="rfReady"><h2><span class="rf-meta" id="rfReadyAt"></span></h2><div id="rfReadyBody"><div class="rf-empty">Loading…</div></div></div>' +
        '<div class="panel" id="rfScan"><h2><span>Scan returned parcels</span><span class="rf-meta" id="rfScStats"></span>' +
          '<span class="rf-tools"><button type="button" class="secondary" id="rfScChk" title="Check courier status, Amazon status and refunds of every scanned order now (also runs by itself 3 times a day)">Check status</button><button type="button" class="secondary" id="rfScList">List</button><button type="button" class="secondary" id="rfScCsv" title="Download all scans (CSV)"><i class="ti ti-download"></i></button><button type="button" class="btn-gold" id="rfScLoad" title="Load every scanned order that is not refunded yet into the list below">Refund scanned orders</button></span></h2>' +
          '<div class="rf-scrow"><input id="rfScIn" placeholder="Scan AWB or order ID here — press Enter" autocomplete="off"><button type="button" class="secondary" id="rfScBulkBtn">Paste many</button></div>' +
          '<div id="rfScBulk" style="display:none"><textarea id="rfScTa" placeholder="One per line: AWB, or order ID, or order ID + AWB"></textarea><div class="rf-row"><button type="button" class="btn-gold" id="rfScAdd">Add all</button><span class="rf-meta">Saved for every device.</span></div></div>' +
          '<div id="rfScMsg"></div><div id="rfScTbl" style="display:none"></div></div>' +
        '<div class="panel" id="rfDays"><h2><span>Refund pending · date-wise</span><span class="rf-meta" id="rfDaysAt"></span></h2>' +
          '<div class="rf-dbar"><select id="rfDacc"><option value="">All accounts</option></select><select id="rfDby"><option value="d">By order date</option><option value="nd">By courier status date</option></select>' +
          '<button type="button" class="secondary" id="rfDcsv"><i class="ti ti-download"></i> Download</button><span class="rf-meta">Click any number to open those orders below.</span></div>' +
          '<div id="rfDaysBody"><div class="rf-empty">Loading…</div></div></div>' +
        '<div class="panel" id="rfFind"><h2>Find by order ID</h2>' +
          '<textarea id="rfIds" placeholder="Paste Amazon order IDs (one per line)"></textarea>' +
          '<div class="rf-row"><button type="button" class="btn-gold" id="rfFindBtn"><i class="ti ti-search"></i> Find orders</button>' +
          '<span class="rf-meta">or load:</span>' +
          '<span class="rf-chip" data-rf-show="rto">Returned (RTO)</span><span class="rf-chip" data-rf-show="late">Pickup missed</span><span class="rf-chip" data-rf-show="lost">Lost / damaged</span><span class="rf-chip" data-rf-show="all">All refund pending</span>' +
          '<button type="button" class="secondary" id="rfClearBtn"><i class="ti ti-x"></i> Clear</button></div>' +
          '<div id="rfMiss"></div></div>' +
        '<div class="panel"><h2>Review &amp; refund <span class="rf-meta" id="rfCount"></span>' +
          '<label class="rf-meta" style="margin-left:auto;display:flex;align-items:center;gap:6px;"><input type="checkbox" id="rfShipChk" checked> Refund shipping too</label></h2>' +
          '<div class="rf-dbf"><span class="rf-meta"><b>Deliver By:</b></span>' +
            '<span class="rf-chip on" data-rf-dbf="all">All</span><span class="rf-chip" data-rf-dbf="passed">Passed</span><span class="rf-chip" data-rf-dbf="today">Today</span><span class="rf-chip" data-rf-dbf="next3">Next 3 days</span>' +
            '<span class="rf-meta">or</span><input type="date" id="rfDbFrom" title="Deliver By from"><span class="rf-meta">to</span><input type="date" id="rfDbTo" title="Deliver By to">' +
            '<span class="rf-meta" id="rfDbNote"></span></div>' +
          '<div class="rf-flt"><input type="search" id="rfFq" placeholder="Search order, product, AWB">' +
            '<select id="rfFacc"><option value="">All accounts</option><option value="sasta">SASTA STORE</option><option value="praso">PRASO ENTERPRISES</option><option value="vishal">Vishal E commerce</option><option value="munda">E Commerce Munda</option><option value="aikm">AIKM Pharma</option></select>' +
            '<select id="rfFshow"><option value="">Show: all</option><option value="safe">Safe to refund</option><option value="dont">Do not refund</option><option value="wait">Wait / not found</option><option value="unchecked">Not checked yet</option><option value="pend">Refund pending (list)</option><option value="done">Already refunded</option></select>' +
            '<select id="rfFdb"><option value="all">Deliver By: any</option><option value="passed">Deliver By passed</option><option value="today">Deliver By today</option><option value="next3">Deliver By next 3 days</option></select>' +
            '<button type="button" class="btn-gold" id="rfVerBtn" title="Robot checks every loaded order: courier status, Amazon order status and whether Amazon already refunded it"><i class="ti ti-shield-check"></i> Check status</button>' +
            '<span class="rf-meta" id="rfVerLive"></span></div>' +
          '<div id="rfTable" style="margin-top:10px"><div class="rf-empty">Paste order IDs above, or pick Returned / Pickup missed / Lost / All.</div></div></div>' +
      '</div><div class="rf-side">' +
        '<div class="panel"><h2>Send to Amazon</h2>' +
          '<label class="rf-meta" for="rfReason" style="display:block;margin-bottom:6px;">Reason</label>' +
          '<select id="rfReason" style="width:100%;min-height:36px;margin-bottom:12px;">' + REASONS.map(function (r) { return '<option value="' + r[0] + '">' + r[1] + "</option>"; }).join("") + "</select>" +
          '<div id="rfFiles"><div class="rf-empty">Select orders first.</div></div></div>' +
        /* Amazon refund-file upload removed (owner 7 Nov 2026): Finance API access now marks refunded orders. Older uploads are still read. */
        '<div class="panel"><h2>Refund robot <span class="rf-meta" id="rfRobotState"></span></h2><div id="rfRobot"><div class="rf-empty">No robot refunds yet.</div></div></div>' +
        '<div class="panel rf-howp"><details class="rf-how"><summary>How it works</summary><div class="rf-rule">' +
          "<b>All 5 accounts:</b> tick orders → check amounts → <b>Refund now</b>. The robot sends it to Amazon and shows Refunded / Failed below.<br><br><b>By hand (if the robot fails):</b><br>" +
          "<b>1.</b> Download the file for an account.<br>" +
          "<b>2.</b> Log into <b>that account</b> in Seller Central.<br>" +
          "<b>3.</b> Orders → <b>Upload Order Related Files</b> → <b>Order Adjustment</b> → upload.<br>" +
          "<b>4.</b> Check <b>Review File Status</b> → should say Done, 0 errors.<br><br>" +
          "<b>Refund pending when:</b> shipment returned (any RTO stage), lost/damaged, or not picked up after Amazon\'s Deliver By date.<br>" +
          "<b>Self-ship only:</b> status comes from ProShip (OMS often still says Shipped). Easy Ship orders are never listed.<br>" +
          "<b>Safe:</b> Amazon never refunds more than the customer paid — an order already refunded is rejected, not paid twice.<br>" +
          "<b>Older than 60 days?</b> Find orders also searches the 60-day OMS archive; older still: <b>Upload OMS export</b> (top right)." +
        "</div></details></div>" +
      "</div></div>";
    content.appendChild(p);
    var v0 = "ready"; try { v0 = localStorage.getItem("aikm_rf_view") || "ready"; } catch (e) {} setView(v0);
    // Top bar removed (owner 5 Dec 2026): "Updated" + Failed refunds + Update now sit in the Ready to refund header, Upload OMS export next to Find orders.
    (function () {
      var h2 = p.querySelector("#rfReady h2"), tools = document.createElement("div"); tools.className = "rf-tools"; h2.appendChild(tools);
      var put = function (el) { if (!el || el.parentNode === tools) return; if (el.tagName === "BUTTON" || el.tagName === "LABEL") el.className = el.className.replace(/\bsubbtn\b/, "secondary"); tools.appendChild(el); };
      put($("rfSyncLine")); put($("rfSyncBtn"));
      var up = $("rfFile") && $("rfFile").parentNode; if (up) { up.className = "secondary rf-upl"; $("rfClearBtn").parentNode.insertBefore(up, $("rfClearBtn")); }
      var grab = function () { var f = $("ffOpen"); if (f && f.parentNode !== tools) { f.className = f.className.replace(/\bsubbtn\b/, "secondary"); tools.insertBefore(f, $("rfSyncBtn")); } };
      grab(); new MutationObserver(grab).observe(sub, { childList: true });
    })();

    b.addEventListener("click", function () {
      document.querySelectorAll(".tabbtn").forEach(function (x) { x.classList.remove("active"); });
      document.querySelectorAll(".tabpanel").forEach(function (x) { x.classList.remove("active"); });
      document.querySelectorAll(".subtabbar").forEach(function (x) { x.style.display = "none"; });
      b.classList.add("active"); p.classList.add("active"); sub.style.display = "flex";
      try { document.body.classList.remove("sidebar-open"); document.getElementById("appSidebarBackdrop").classList.remove("show"); } catch (e) {}
      load(false);
    });

    $("rfFindBtn").addEventListener("click", find);
    $("rfIds").addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) find(); });
    $("rfClearBtn").addEventListener("click", function () { $("rfIds").value = ""; sel = []; missing = []; chip(""); render(); });
    $("rfShipChk").addEventListener("change", render);
    $("rfReason").addEventListener("change", render);
    $("rfSyncBtn").addEventListener("click", syncNow);
    $("rfFile").addEventListener("change", uploadExport);
    ["rfDbFrom", "rfDbTo"].forEach(function (id) { $(id).addEventListener("change", function () { setDbf("range", $("rfDbFrom").value, $("rfDbTo").value); }); });
    p.addEventListener("click", function (e) {
      var c = e.target.closest("[data-rf-show]"); if (c) { showStatus(c.dataset.rfShow); return; }
      if (e.target.closest("#rfVerBtn")) { runVerify(); return; }
      var vw = e.target.closest("[data-rf-view]"); if (vw) { setView(vw.dataset.rfView); return; }
      var dk = e.target.closest("[data-rf-dk]"); if (dk) { openDay(dk.dataset.rfDk); return; }
      if (e.target.closest("#rfDcsv")) { daysCsv(); return; }
      var pa = e.target.closest("[data-rf-pacc]"); if (pa) { showStatus("all", pa.dataset.rfPacc); return; }
      var d = e.target.closest("[data-rf-dl]"); if (d) { download(d.dataset.rfDl); return; }
      var rn = e.target.closest("[data-rf-now]"); if (rn) { refundNow(rn.dataset.rfNow); return; }
      var x = e.target.closest("[data-rf-x]"); if (x) { sel = sel.filter(function (o) { return o.i !== x.dataset.rfX; }); render(); return; }
      var f = e.target.closest("[data-rf-dbf]"); if (f) { setDbf(f.dataset.rfDbf, "", ""); return; }
      var rv = e.target.closest("[data-rf-review]"); if (rv) { reviewReady(rv.dataset.rfReview, false); return; }
      var ap = e.target.closest("[data-rf-approve]"); if (ap) { reviewReady(ap.dataset.rfApprove, true); return; }
      var sk = e.target.closest("[data-rf-skip]"); if (sk) { skipOrder(sk.dataset.rfSkip); return; }
    });
    var fqT = null; p.addEventListener("input", function (e) { if (e.target.id === "rfFq") { clearTimeout(fqT); fqT = setTimeout(setFlt, 250); } });
    p.addEventListener("change", function (e) {
      if (e.target.id === "rfAll") { var on = e.target.checked; sel.forEach(function (o) { var k = verdict(o); o.off = !on || !dbOk(o) || !!refunded(o.i) || k === "cancelled" || k === "delivered"; }); render(); }
      else if (/^rfF(acc|show)$/.test(e.target.id)) setFlt();
      else if (e.target.id === "rfDacc" || e.target.id === "rfDby") renderDays();
      else if (e.target.id === "rfFdb") setDbf(e.target.value, "", "");
      else if (e.target.dataset && e.target.dataset.rfOn) { var o = sel.filter(function (x) { return x.i === e.target.dataset.rfOn; })[0]; if (o) { o.off = !e.target.checked; render(); } }
    });
  }
  function setView(v) {
    var t = document.getElementById("tab-refund"); if (!t) return; t.setAttribute("data-rfv", v);
    t.querySelectorAll("[data-rf-view]").forEach(function (b) { b.classList.toggle("on", b.dataset.rfView === v); });
    try { localStorage.setItem("aikm_rf_view", v); } catch (e) {}
    if (v === "scan") setTimeout(function () { var i = document.getElementById("rfScIn"); if (i) i.focus(); }, 50);
  }
  function kpi(id, label, subId, tone) {
    return '<div class="rf-kpi ' + (tone || "") + '"><div class="rf-kpi-l">' + label + '</div><div class="rf-kpi-n" id="' + id + '">–</div><div class="rf-kpi-s" id="' + subId + '">&nbsp;</div></div>';
    return '<div class="cx-kpi"><div class="cx-kpi-label">' + label + '</div><div class="cx-kpi-num" id="' + id + '">–</div><div class="cx-kpi-sub" id="' + subId + '">&nbsp;</div></div>';
  }
  mount(); document.addEventListener("DOMContentLoaded", mount);

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function r2(n) { return Math.round((n + 1e-9) * 100) / 100; }
  function f2(n) { return (Math.round(n * 100) / 100).toFixed(2); }
  function inr(n) { return "₹" + Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function num(v) { var n = parseFloat(String(v == null ? "" : v).replace(/[^0-9.\-]/g, "")); return isNaN(n) ? 0 : n; }
  function cleanId(v) { return String(v == null ? "" : v).replace(/^[`'\s]+/, "").trim(); }
  function today() { return new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10); }
  function when(ts) { if (!ts) return ""; var d = ts.toDate ? ts.toDate() : new Date(ts); return d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }); }
  function toast(msg, warn) {
    var t = document.createElement("div"); t.className = "mh-toast" + (warn ? " warn" : ""); t.textContent = msg;
    document.body.appendChild(t); requestAnimationFrame(function () { t.classList.add("show"); });
    setTimeout(function () { t.classList.remove("show"); setTimeout(function () { t.remove(); }, 300); }, 4500);
  }
  function chip(k) { document.querySelectorAll("#tab-refund [data-rf-show]").forEach(function (c) { c.classList.toggle("on", c.dataset.rfShow === k); }); }
  function isAmazon(ch) { return /amazon/i.test(ch || "") && !/fba/i.test(ch || ""); }
  function accName(ch) { return String(ch || "").replace(/\s*-\s*amazon\s*$/i, "").trim() || "Amazon"; }

  // Same split as Seller Central: per-unit price without tax (2 decimals) × qty, tax = rest.
  function split(gross, qty, rate) {
    var unitNet = r2(gross / (1 + rate / 100)), net = r2(unitNet * qty), tax = r2(gross * qty - net);
    return [net, tax];
  }
  function calc(o) {
    var it = split(o.p, o.q, o.t), sh = $("rfShipChk").checked ? split(o.s, o.q, o.t) : [0, 0];
    return { ip: it[0], it: it[1], sp: sh[0], stx: sh[1], tot: r2(it[0] + it[1] + sh[0] + sh[1]) };
  }

  /* ---------- 2. data (read once per tab open) ---------- */
  var store = [], storeAt = null, loaded = false, loading = null, extra = {}, fifteen = null;
  var sel = [], missing = [];
  var OMS_CFG = { apiKey: "AIzaSyCKvAQr48JeVTJzvwcCg0YBNf7SBdaCVsk", authDomain: "aikm-oms-sync.firebaseapp.com", projectId: "aikm-oms-sync",
    storageBucket: "aikm-oms-sync.firebasestorage.app", messagingSenderId: "464184383750", appId: "1:464184383750:web:4fb422b90e519a87d76687" };
  var rfDb = null;
  function db() {
    if (rfDb) return rfDb;
    if (typeof firebase === "undefined" || !firebase.initializeApp || !firebase.firestore) return null;
    try { var app = (firebase.apps || []).filter(function (a) { return a.name === "omsSync" || (a.options && a.options.projectId === "aikm-oms-sync"); })[0] || firebase.initializeApp(OMS_CFG, "omsSync"); rfDb = app.firestore(); } catch (e) { return null; }
    return rfDb;
  }
  function mainDb() { return typeof fbDb !== "undefined" && fbDb ? fbDb : null; }
  function load(force) {
    if (loaded && !force) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise(function (res) {
      var w = setInterval(function () {
        if (!db()) return; clearInterval(w);
        var ref = db().collection("aikm_admin").doc("omsRefundOrders");
        function timed(p, ms) { return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error("timeout")); }, ms); })]); }
        // the console's idle-pause can leave Firebase switched off -> switch it on and try again
        timed(ref.get(), 12000).catch(function () { try { db().enableNetwork(); } catch (e) {} return timed(ref.get(), 25000); })
          .then(function (d) { var x = d.exists ? d.data() : {}; store = x.orders || []; storeAt = x.at || null; loaded = true; learn(store); return Promise.all([loadReady(), loadUpMeta(), loadAmzRef(), loadApiRef()]); })
          .catch(function () { toast("Could not read refund data — check internet, then click the tab again.", true); })
          .then(function () { loading = null; render(); res(); });
      }, 300);
    });
    return loading;
  }
  // Refund robot log (aikm_admin/refundLog) — listened to only while this tab is open
  var rlog = { entries: [] }, unsubLog = null;
  function refunded(i) {
    var r = (rlog.entries || []).filter(function (e) { return e.i === i && e.status === "done" && !e.probe; })[0];
    if (r) return r;
    var oid = iToO[i], c = apiRef[oid];
    if (c) return { at: c.at, amt: c.r, amz: 1, api: 1 };
    var x = amzRef[oid]; return x ? { at: x[0], amt: x[1], amz: 1 } : null;
  }
  var iToO = {}, apiRef = {};
  // Amazon's own refund records (Finances API, refund-check.yml) — 1 read per tab open
  function loadApiRef() { return db().collection("aikm_admin").doc("refundChecks").get().then(function (d) { apiRef = (d.exists && d.data().orders) || {}; }).catch(function () {}); }
  function learn(list) { (list || []).forEach(function (o) { if (o && o.i) iToO[o.i] = o.o; }); }
  function listenLog() {
    listenVer(); listenScan(); bindScan();
    if (unsubLog || !db()) return;
    unsubLog = db().collection("aikm_admin").doc("refundLog").onSnapshot(function (d) { rlog = d.exists ? d.data() : { entries: [] }; render(); }, function () {});
  }
  function stopLog() { if (unsubLog) { unsubLog(); unsubLog = null; } if (unsubVer) { unsubVer(); unsubVer = null; } if (unsubScan) { unsubScan(); unsubScan = null; } }
  document.addEventListener("click", function (e) {
    var t = e.target.closest(".tabbtn[data-tab]"); if (!t) return;
    if (t.dataset.tab === "refund") { load(false); var w = setInterval(function () { if (db()) { clearInterval(w); listenLog(); } }, 500); }
    else stopLog();
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stopLog(); else if (document.querySelector('.tabbtn.active[data-tab="refund"]')) listenLog();
  });

  /* ---------- Robot: ready to refund (self-ship RTO started / received) ---------- */
  var ready = { items: [], at: null }, skipM = {}, dbIdx = null;
  function loadReady() {
    var a = db().collection("aikm_admin").doc("refundProposals").get().then(function (d) { var x = d.exists ? d.data() : {}; ready = { items: x.items || [], at: x.at || null }; learn(ready.items); }).catch(function () {});
    var b = mainDb() ? mainDb().collection("aikm_admin").doc("refundSkip").get().then(function (d) { skipM = (d.exists && d.data().m) || {}; }).catch(function () {}) : null;
    return Promise.all([a, b]);
  }
  function readyItems() { return ready.items.filter(function (o) { return !refunded(o.i) && !skipM[o.o]; }); }
  function renderReady() {
    if (!$("rfReadyBody")) return;
    $("rfReadyAt").textContent = ""; $("rfReadyBody").title = ready.at ? "Robot checked " + when(ready.at) : "";
    var it = readyItems();
    if (!loaded) return;
    var by = {};
    it.forEach(function (o) { var b = by[o.a] = by[o.a] || { o: {}, back: {}, amt: 0 }; b.o[o.o] = 1; if (o.nb === "rto_delivered") b.back[o.o] = 1; b.amt = r2(b.amt + calc(o).tot); });
    // every Amazon account, always shown (owner 20 Nov 2026: "all accounts not visible")
    var pend = {};
    store.forEach(function (o) { if (refunded(o.i)) return; var k = accKey(o.a), p = pend[k] = pend[k] || { o: {}, rto: {}, late: {}, lost: {} };
      p.o[o.o] = 1; if (/^rto/.test(o.nb)) p.rto[o.o] = 1; else if (o.nb === "late") p.late[o.o] = 1; else if (o.nb === "lost") p.lost[o.o] = 1; });
    var nk = function (m) { return Object.keys(m || {}).length; };
    var tRdy = 0, tAmt = 0, tPend = 0;
    var rows = ACC_LIST.map(function (A) {
      var a = Object.keys(by).filter(function (x) { return accKey(x) === A.k; })[0], b = a && by[a], p = pend[A.k] || {};
      var n = b ? Object.keys(b.o).length : 0, back = b ? Object.keys(b.back).length : 0, tot = nk(p.o);
      tRdy += n; tAmt += b ? b.amt : 0; tPend += tot;
      if (!n && !tot) return '<tr class="zero"><td><b>' + esc(A.n) + '</b></td><td class="r">—</td><td class="r">—</td><td>—</td><td>—</td><td class="r"><span class="rf-ok">✓ Nothing pending</span></td></tr>';
      return "<tr><td><b>" + esc(A.n) + "</b></td>" +
        '<td class="r">' + (n ? "<b>" + n + "</b>" : '<span class="rf-meta">0</span>') + "</td>" +
        '<td class="r">' + (n ? "<b>" + inr(b.amt) + "</b>" : '<span class="rf-meta">—</span>') + "</td>" +
        "<td>" + (n ? '<span class="rf-pill">Received ' + back + '</span><span class="rf-pill">On the way ' + (n - back) + "</span>" : '<span class="rf-meta">—</span>') + "</td>" +
        "<td>" + (tot ? (nk(p.rto) ? '<span class="rf-pill red">' + nk(p.rto) + " returned</span>" : "") + (nk(p.late) ? '<span class="rf-pill amber">' + nk(p.late) + " pickup missed</span>" : "") + (nk(p.lost) ? '<span class="rf-pill red">' + nk(p.lost) + " lost</span>" : "") : '<span class="rf-meta">—</span>') + "</td>" +
        '<td><div class="rf-acts">' +
          (tot ? '<button type="button" class="secondary" data-rf-pacc="' + A.k + '" title="Load all ' + tot + ' pending orders of this account into step 2"><i class="ti ti-list-search"></i> Show all ' + tot + "</button>" : "") +
          (n ? '<button type="button" class="secondary" data-rf-review="' + esc(a) + '" title="Load the ready orders into step 2 and check them"><i class="ti ti-list-check"></i> Review</button><button type="button" class="btn-gold" data-rf-approve="' + esc(a) + '" title="Refund the ready orders now (confirm box first)"><i class="ti ti-circle-check"></i> Approve &amp; refund</button>' : "") +
        "</div></td></tr>";
    }).join("");
    $("rfKpiAcc").textContent = tRdy || "0"; if ($("rfTabReady")) $("rfTabReady").textContent = tRdy || "";
    $("rfKpiAccSub").textContent = tRdy ? inr(tAmt) : "nothing waiting";
    $("rfReadyBody").innerHTML =
      '<div class="table-scroll"><table class="rf-at"><thead><tr><th>Account</th><th class="r">Ready</th><th class="r">Amount</th><th>RTO status</th><th>All pending</th><th class="r">Action</th></tr></thead><tbody>' + rows +
      '<tr class="tot"><td>Total</td><td class="r">' + tRdy + '</td><td class="r">' + inr(tAmt) + '</td><td></td><td>' + tPend + ' pending</td><td></td></tr></tbody></table></div>';
  }
  var ACC_LIST = [{ k: "sasta", n: "SASTA STORE" }, { k: "praso", n: "PRASO ENTERPRISES" }, { k: "vishal", n: "Vishal E commerce" }, { k: "munda", n: "E Commerce Munda" }, { k: "aikm", n: "AIKM Pharma" }];
  function accKey(a) { var m = String(a || "").match(/sasta|praso|vishal|munda|aikm/i); return m ? m[0].toLowerCase() : String(a || ""); }
  function reviewReady(acc, approve) {
    chip(""); missing = []; setDbf("all", "", "", true);
    sel = []; addSel(readyItems().filter(function (o) { return o.a === acc; }));
    sel.forEach(function (o) { o.off = !!refunded(o.i) || !!(VER[verdict(o)] || [])[2]; }); // delivered / cancelled / refunded never pre-ticked
    render();
    try { $("rfTable").scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
    if (approve) setTimeout(function () { refundNow(acc); }, 350); // shows the confirm box with the total first
    else toast(sel.length + " line(s) ticked for " + acc + " — check, then press Refund now on the right.");
  }
  function skipOrder(id) {
    if (!mainDb()) { toast("Not connected — try again.", true); return; }
    if (!confirm("Don't refund " + id + "?\n\nThe robot will stop suggesting it. (You can still refund it by pasting the ID.)")) return;
    skipM[id] = { at: new Date().toISOString() };
    var m = {}; m[id] = skipM[id];
    mainDb().collection("aikm_admin").doc("refundSkip").set({ m: m }, { merge: true }).catch(function (e) { toast("Not saved: " + e.message, true); });
    sel = sel.filter(function (o) { return o.o !== id; }); render();
  }

  /* ---------- Deliver By filter ---------- */
  var dbf = { mode: "all", from: "", to: "" };
  function addDays(d, n) { var x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
  /* ---------- Check status (refund-verify.yml) + filters (owner 5 Dec 2026) ---------- */
  var ver = {}, verLive = null, verSeen = {}, unsubVer = null, flt = { q: "", acc: "", show: "" };
  var NOT_PICKED = /pickup|order[ _]placed|awb[ _]registered|manifest|booked|created|^new$|not[ _]picked|ready[ _]to[ _]ship/i;
  var SHOW = { safe: { back: 1, rto: 1, lost: 1, scanned: 1, pickup: 1, bkc: 1 }, dont: { delivered: 1, cancelled: 1, pscancel: 1 }, wait: { transit: 1, noship: 1, old: 1, pwait: 1 }, unchecked: { unchecked: 1 } };
  function verdict(o) {
    var v = ver[o.o]; if (!v) return refunded(o.i) ? "refunded" : scans[o.o] ? "scanned" : o.nb === "late" ? "pickup" : o.nb === "wait" ? "pwait" : o.nb === "bookcancel" ? "bkc" : "unchecked";
    if (v.az === "Canceled") return "cancelled";
    if (v.rf > 0 || refunded(o.i)) return "refunded";
    if (scans[o.o]) return "scanned";
    // owner 1 Jan 2027: booked but not picked up 2+ days, Deliver By not passed = wait; booking cancelled = never shipped
    if (o.nb === "bookcancel" && (v.ps === "cancelled" || v.ps === "none" || !v.ps)) return "bkc";
    if (o.nb === "wait" && (v.ps === "ok" && NOT_PICKED.test(String(v.pst || "")) || !v.ps || v.ps === "none")) return "pwait";
    // never picked up by the courier = we never dispatched it -> safe to refund (owner 6 Dec 2026)
    if (v.ps === "ok" && NOT_PICKED.test(String(v.pst || ""))) return "pickup";
    return { rto_delivered: "back", rto: "rto", lost: "lost", delivered: "delivered", ok: "transit", cancelled: "pscancel", before: "old", none: "noship" }[v.ps] || "noship";
  }
  // label, tone, untick automatically?
  var VER = { back: ["Returned to us · safe to refund", "good"], rto: ["Return on the way · safe to refund", "good"], lost: ["Lost / damaged · safe to refund", "good"],
    delivered: ["Delivered to buyer · do NOT refund", "bad", 1], transit: ["In transit with courier · wait", "warn"], pickup: ["Not picked up (never dispatched) · safe to refund", "good"], pscancel: ["ProShip booking cancelled · never shipped", "warn"], pwait: ["Not picked up yet · Deliver By not passed · chase courier", "warn"], bkc: ["Courier booking cancelled · never shipped · safe to refund", "good"],
    old: ["No courier record found", "warn"], noship: ["No courier record found (ProShip / NimbusPost)", "warn"], cancelled: ["Cancelled on Amazon · no refund needed", "bad", 1],
    refunded: ["Already refunded on Amazon", "good", 1], scanned: ["📦 Parcel scanned back · safe to refund", "good"], unchecked: ["Not checked yet", "mute"] };
  function fOk(o) {
    if (flt.acc && accKey(o.a) !== flt.acc) return false;
    if (flt.show) { var rf = !!refunded(o.i);
      if (flt.show === "done" ? !rf : flt.show === "pend" ? (rf || !o.nb) : !SHOW[flt.show][verdict(o)]) return false; }
    if (flt.q) { var q = flt.q.toLowerCase(); if ((o.o + " " + (o.n || "") + " " + (o.aw || "") + " " + (o.i || "")).toLowerCase().indexOf(q) < 0) return false; }
    return true;
  }
  function setFlt() {
    flt = { q: $("rfFq").value.trim(), acc: $("rfFacc").value, show: $("rfFshow").value };
    sel.forEach(function (o) { if (!fOk(o)) o.off = true; }); // hidden rows are never sent
    render();
  }
  function isoDay(s) {
    s = String(s || "").trim(); if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    var hasYear = /\b20\d\d\b/.test(s), d = new Date(hasYear ? s : s + " " + new Date().getFullYear());
    if (isNaN(d)) return ""; if (!hasYear && d > new Date()) d.setFullYear(d.getFullYear() - 1);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }
  function listenVer() {
    if (unsubVer || !db()) return;
    unsubVer = db().collection("aikm_admin").doc("refundVerify").onSnapshot(function (d) {
      var x = d.exists ? d.data() : {}; ver = x.v || {}; verLive = x.live || null;
      Object.keys(ver).forEach(function (id) { var v = ver[id]; if (v.rf > 0 && !apiRef[id]) apiRef[id] = { r: v.rf, at: v.rfAt || v.at }; });
      // results untick delivered / cancelled / refunded orders once (a later manual tick stays)
      sel.forEach(function (o) { var v = ver[o.o]; if (!v || verSeen[o.i] === v.at) return; verSeen[o.i] = v.at; if ((VER[verdict(o)] || [])[2]) o.off = true; });
      render();
    }, function () {});
  }
  async function runVerify(list) {
    var byO = {}; (list || sel).forEach(function (o) { if (o && o.o && !byO[o.o]) byO[o.o] = { a: o.a || "", o: o.o, d: isoDay(o.d) }; });
    var req = Object.keys(byO).map(function (k) { return byO[k]; });
    if (!req.length) { toast("Load orders first (step 1).", true); return; }
    if (req.length > 1300) { toast("Too many orders for one check (" + req.length + ") — filter by account first.", true); return; }
    if (verLive && verLive.state === "running" && Date.now() - new Date(verLive.updatedAt).getTime() < 15 * 60000) { toast("A status check is already running.", true); return; }
    if (!confirm("Check status of " + req.length + " order(s)?\n\nThe robot reads ProShip, Amazon order status and Amazon refunds. Nothing is changed. About " + Math.max(1, Math.round(req.length * 2.3 / 60)) + " min.")) return;
    var tok = await getToken();
    if (!tok) { toast("GitHub token missing — click any 'Sync OMS now' button once to set it up, then try again.", true); return; }
    try {
      var r = await fetch("https://api.github.com/repos/" + REPO + "/actions/workflows/refund-verify.yml/dispatches", {
        method: "POST", headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + tok, "Content-Type": "application/json" },
        body: JSON.stringify({ ref: "main", inputs: { req: JSON.stringify(req), requested_by: "console" } }) });
      if (r.status !== 204) throw new Error("GitHub said " + r.status);
      verLive = { state: "running", step: "Starting…", done: 0, total: req.length, updatedAt: new Date().toISOString() }; render();
      toast("Status check started for " + req.length + " order(s). Results appear in the table as they come in.");
    } catch (e) { toast("Could not start: " + e.message, true); }
  }
  function dbOk(o) {
    if (!fOk(o)) return false;
    if (dbf.mode === "all") return true;
    var d = o.db || "", t = today();
    if (!d) return false;
    if (dbf.mode === "passed") return d < t;
    if (dbf.mode === "today") return d === t;
    if (dbf.mode === "next3") return d >= t && d <= addDays(t, 3);
    return (!dbf.from || d >= dbf.from) && (!dbf.to || d <= dbf.to);
  }
  function setDbf(mode, from, to, quiet) {
    dbf = { mode: mode, from: from, to: to };
    document.querySelectorAll("#tab-refund [data-rf-dbf]").forEach(function (c) { c.classList.toggle("on", c.dataset.rfDbf === mode); });
    if (mode !== "range" && $("rfDbFrom")) { $("rfDbFrom").value = ""; $("rfDbTo").value = ""; }
    if ($("rfFdb") && $("rfFdb").value !== mode && mode !== "range") $("rfFdb").value = mode;
    if (quiet) return;
    // rows outside the filter are unticked (never refunded by mistake); rows inside are ticked
    fillDeliverBy().then(function () { sel.forEach(function (o) { o.off = !dbOk(o) || !!refunded(o.i) || (mode === "all" && o.off); }); render(); });
  }
  // Deliver By for lines that came without it (pasted IDs, uploaded export): 2 reads, once per page load
  function fillDeliverBy() {
    var need = sel.some(function (o) { return !o.db; });
    if (!need) return Promise.resolve();
    var go = dbIdx ? Promise.resolve() : (mainDb() ? mainDb().collection("deliverByIndex").get().then(function (snap) { dbIdx = {}; snap.forEach(function (d) { Object.assign(dbIdx, (d.data() || {}).orders || {}); }); }).catch(function () { dbIdx = {}; }) : Promise.resolve());
    return go.then(function () { if (dbIdx) sel.forEach(function (o) { if (!o.db && dbIdx[o.o]) o.db = dbIdx[o.o]; }); });
  }

  // 15-day OMS data — only read when a pasted order is not in the 60-day refund list
  function loadFifteen() {
    if (fifteen) return Promise.resolve(fifteen);
    return db().collection("aikm_admin").doc("omsOrders").collection("chunks").get().then(function (snap) {
      fifteen = {};
      snap.forEach(function (d) { (d.data().orders || []).forEach(function (o) {
        if (!isAmazon(o.channel) || !o.channelOrderId) return;
        (fifteen[o.channelOrderId] = fifteen[o.channelOrderId] || []).push({ a: accName(o.channel), o: o.channelOrderId, i: o.channelSubOrderId, q: num(o.qty) || 1,
          p: num(o.price), s: num(o.shippingCharge), t: num(o.taxRate), st: o.status || "", d: o.orderDate || "", ty: o.orderType || "", n: o.productName || o.sku || "" });
      }); });
      return fifteen;
    });
  }

  // OMS 60-day shipped archive (oms-archive.yml) — only read when a pasted order is in none of the above (owner 5 Dec 2026:
  // 529 October orders were "Not found" because the uploaded export covered only a few recent days)
  var archive = null;
  function loadArchive() {
    if (archive) return Promise.resolve(archive);
    return db().collection("aikm_admin").doc("omsArchive").collection("chunks").get().then(function (snap) {
      archive = {};
      snap.forEach(function (d) { (d.data().orders || []).forEach(function (o) {
        var id = cleanId(o.channelOrderId); if (!isAmazon(o.channel) || !id) return;
        (archive[id] = archive[id] || []).push({ a: accName(o.channel), o: id, i: cleanId(o.channelSubOrderId), q: num(o.qty) || 1,
          p: num(o.price), s: num(o.shippingCharge), t: num(o.taxRate), st: o.status || "", d: o.orderDate || "", ty: o.orderType || "", n: String(o.productName || o.sku || "").slice(0, 60), arc: 1 });
      }); });
      return archive;
    });
  }
  function indexBy(list) { var m = {}; list.forEach(function (o) { (m[o.o] = m[o.o] || []).push(o); }); return m; }
  function addSel(lines) {
    var have = {}; sel.forEach(function (o) { have[o.i] = 1; }); learn(lines);
    lines.forEach(function (o) { if (o.i && !have[o.i]) { have[o.i] = 1; var x = Object.assign({}, o, { off: !o.nb || !!refunded(o.i) }); if ((VER[verdict(x)] || [])[2]) { x.off = true; if (ver[x.o]) verSeen[x.i] = ver[x.o].at; } sel.push(x); } }); // not refund pending / already refunded -> unticked
  }

  /* ---------- Returned parcels: scan / paste AWB or order ID (owner 6 Dec 2026) ----------
     OMS aikm_admin/returnScans { s: { <orderId | "AWB:<awb>">: { o, aw, a, t } } } — 1 listener while the tab is open, 1 write per scan batch.
     AWB -> order: refund list, Check status results, RTO index (OMS, 1 read), ProShip index (main, 1 read) — the last two only when needed. */
  var scans = {}, scanRaw = {}, unsubScan = null, awbMap = null, awbLoading = null;
  function listenScan() {
    if (unsubScan || !db()) return;
    unsubScan = db().collection("aikm_admin").doc("returnScans").onSnapshot(function (d) {
      scanRaw = (d.exists && d.data().s) || {}; scans = {};
      Object.keys(scanRaw).forEach(function (k) { var x = scanRaw[k]; if (x && x.o) scans[x.o] = x; });
      renderScan(); render();
    }, function () {});
  }
  function normAwb(v) { return String(v || "").replace(/[^0-9A-Za-z]/g, "").toUpperCase(); }
  function addAwb(m, aw, o, a) { aw = normAwb(aw); if (aw && o && !m[aw]) m[aw] = { o: o, a: a || "" }; }
  function loadAwbMap() {
    if (awbMap) return Promise.resolve(awbMap);
    if (awbLoading) return awbLoading;
    var m = {};
    store.forEach(function (o) { addAwb(m, o.aw, o.o, o.a); });
    Object.keys(ver).forEach(function (id) { addAwb(m, ver[id].aw, id, ""); });
    var a = db() ? db().collection("aikm_admin").doc("rtoIndex").get().then(function (d) { try { JSON.parse((d.exists && d.data().rows) || "[]").forEach(function (r) { addAwb(m, r.a, r.o, r.acc); }); } catch (e) {} }).catch(function () {}) : null;
    var useIdx = function (idx) { Object.keys(idx || {}).forEach(function (id) { var v = idx[id]; if (v && v.a) addAwb(m, v.a, id, v.ac); }); };
    var b = window.__psIdx ? Promise.resolve(useIdx(window.__psIdx)) : mainDb() ? mainDb().collection("aikm_admin").doc("proshipIndex").get().then(function (d) { try { useIdx(JSON.parse((d.exists && d.data().data) || "{}")); } catch (e) {} }).catch(function () {}) : null;
    awbLoading = Promise.all([a, b]).then(function () { awbMap = m; awbLoading = null; return m; });
    return awbLoading;
  }
  function accOfOrder(id) { var l = store.filter(function (o) { return o.o === id; })[0] || sel.filter(function (o) { return o.o === id; })[0]; return l ? l.a : ""; }
  async function addScans(lines) {
    if (!db()) { toast("Not connected — try again.", true); return; }
    var map = await loadAwbMap(), up = {}, ok = 0, miss = 0, dup = 0, last = "";
    lines.forEach(function (line) {
      line = String(line || "").trim(); if (!line) return;
      var oid = (line.match(/\d{3}-\d{7}-\d{7}/) || [])[0] || "";
      var rest = line.replace(oid, " ").split(/[\s,;\t]+/).map(normAwb).filter(function (x) { return x.length >= 6; })[0] || "";
      var hit = !oid && rest ? map[rest] : null;
      var o = oid || (hit && hit.o) || "", aw = rest || (o && (scans[o] || {}).aw) || "";
      if (!o && !aw) return;
      var key = o || "AWB:" + aw;
      if (scanRaw[key] || up[key]) { dup++; last = (o || aw) + " already scanned"; return; }
      up[key] = { o: o, aw: aw, a: (hit && hit.a) || accOfOrder(o), t: new Date().toISOString() };
      if (o && scanRaw["AWB:" + aw]) up["AWB:" + aw] = firebase.firestore.FieldValue.delete(); // AWB scanned earlier, now matched
      if (o) { ok++; last = "✓ " + o + (up[key].a ? " · " + up[key].a : ""); } else { miss++; last = "Saved AWB " + aw + " — order not found yet (paste the order ID next to it to link)"; }
    });
    if (Object.keys(up).length) { try { await db().collection("aikm_admin").doc("returnScans").set({ s: up }, { merge: true }); } catch (e) { toast("Not saved: " + e.message, true); return; } }
    var msg = lines.length > 1 ? ok + " matched · " + miss + " AWB only · " + dup + " already scanned" : last;
    $("rfScMsg").innerHTML = msg ? '<div class="rf-scmsg ' + (miss || (!ok && dup) ? "warn" : "ok") + '">' + esc(msg) + "</div>" : "";
  }
  function renderScan() {
    if (!$("rfScStats")) return;
    var keys = Object.keys(scanRaw), t = today(), nToday = 0, nMiss = 0;
    keys.forEach(function (k) { var x = scanRaw[k] || {}; if (!x.o) nMiss++; if (String(x.t || "").slice(0, 10) === new Date(Date.now()).toISOString().slice(0, 10)) nToday++; });
    if ($("rfTabScan")) $("rfTabScan").textContent = Object.keys(scans).filter(function (id) { return !apiRef[id]; }).length || "";
    $("rfScStats").textContent = keys.length ? "Today " + nToday + " · Total " + keys.length + (nMiss ? " · " + nMiss + " not matched" : "") : "";
    if ($("rfScTbl").style.display !== "none") {
      var rows = keys.map(function (k) { return [k, scanRaw[k] || {}]; }).sort(function (a, b) { return String(b[1].t).localeCompare(String(a[1].t)); }).slice(0, 200);
      $("rfScTbl").innerHTML = '<div class="table-scroll" style="max-height:300px;margin-top:10px"><table class="rf-at"><thead><tr><th>Scanned</th><th>Order</th><th>AWB</th><th>Account</th><th>Status</th><th></th></tr></thead><tbody>' +
        rows.map(function (r) { var x = r[1], c = x.o && apiRef[x.o], v = x.o && ver[x.o], k = x.o && v ? verdict({ o: x.o, i: "", nb: "" }) : "";
          var st = c ? '<span class="rf-ok">Refunded ₹' + c.r + "</span>" : k && k !== "scanned" ? "<span class='rf-ver " + VER[k][1] + "'>" + esc(VER[k][0]) + "</span>" : x.o ? '<span class="rf-meta">Not checked yet</span>' : "—";
          return "<tr><td>" + esc(when(x.t)) + "</td><td>" + (x.o ? esc(x.o) : '<span class="rf-pill amber">Not matched</span>') + "</td><td>" + esc(x.aw || (v && v.aw) || "—") + "</td><td>" + esc(x.a || (v && v.a) || "—") + "</td><td>" + st + '</td><td><button type="button" class="secondary" data-rf-scdel="' + esc(r[0]) + '" style="padding:2px 7px;min-height:0">×</button></td></tr>'; }).join("") + "</tbody></table></div>";
    }
  }
  function scanCsv() {
    var rows = [["Scanned at", "Order ID", "AWB", "Account", "Refunded"]];
    Object.keys(scanRaw).forEach(function (k) { var x = scanRaw[k] || {}, c = x.o && apiRef[x.o]; rows.push([x.t || "", x.o || "", x.aw || "", x.a || "", c ? c.r : ""]); });
    var csv = rows.map(function (r) { return r.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(","); }).join("\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "Returned parcels scanned.csv"; a.click();
  }
  function bindScan() {
    var inp = $("rfScIn"); if (!inp || inp.dataset.b) return; inp.dataset.b = 1;
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); var v = inp.value; inp.value = ""; addScans([v]); } });
    $("rfScBulkBtn").addEventListener("click", function () { var b = $("rfScBulk"); b.style.display = b.style.display === "none" ? "" : "none"; });
    $("rfScAdd").addEventListener("click", function () { var v = $("rfScTa").value; $("rfScTa").value = ""; addScans(v.split(/\n/)); });
    $("rfScList").addEventListener("click", function () { var t = $("rfScTbl"); t.style.display = t.style.display === "none" ? "" : "none"; renderScan(); });
    $("rfScCsv").addEventListener("click", scanCsv);
    $("rfScChk").addEventListener("click", function () { runVerify(Object.keys(scans).filter(function (id) { return !apiRef[id]; }).map(function (id) { return { o: id, a: scans[id].a || "" }; })); });
    $("rfScLoad").addEventListener("click", function () {
      var ids = Object.keys(scans).filter(function (id) { return !apiRef[id]; });
      if (!ids.length) { toast("No scanned order is waiting for a refund.", true); return; }
      $("rfIds").value = ids.join("\n"); find();
    });
    $("rfScTbl").addEventListener("click", function (e) { var d = e.target.closest("[data-rf-scdel]"); if (!d) return; if (!confirm("Remove this scan?")) return; var u = {}; u[d.dataset.rfScdel] = firebase.firestore.FieldValue.delete(); db().collection("aikm_admin").doc("returnScans").set({ s: u }, { merge: true }); });
  }
  async function find() {
    var ids = ($("rfIds").value.match(/\d{3}-\d{7}-\d{7}/g) || []).filter(function (v, i, a) { return a.indexOf(v) === i; });
    if (!ids.length) { toast("No Amazon order IDs found in the box (format 123-1234567-1234567).", true); return; }
    $("rfFindBtn").disabled = true; chip("");
    try {
      await load(false);
      var m = indexBy(store);
      if (ids.some(function (id) { return !m[id] && !extra[id]; })) await loadUpParts();
      var ext = extra, left = [];
      ids.forEach(function (id) { var l = m[id] || ext[id]; if (l) addSel(l); else left.push(id); });
      if (left.length && db()) {
        $("rfMiss").innerHTML = '<div class="rf-meta" style="margin-top:10px">Looking in the last 15 days of OMS data…</div>';
        var f = await loadFifteen(); var still = [];
        left.forEach(function (id) { if (f[id]) addSel(f[id]); else still.push(id); });
        left = still;
      }
      if (left.length && db()) {
        $("rfMiss").innerHTML = '<div class="rf-meta" style="margin-top:10px">Looking in the 60-day OMS archive…</div>';
        var ar = await loadArchive(); var rest = [];
        left.forEach(function (id) { if (ar[id] && ar[id][0].i) addSel(ar[id]); else rest.push(id); });
        left = rest;
      }
      missing = left;
    } catch (e) { toast("Lookup failed: " + e.message, true); }
    $("rfFindBtn").disabled = false; await fillDeliverBy(); render();
  }
  async function showStatus(k, acc) {
    await load(false); chip(acc ? "" : k); sel = []; missing = [];
    addSel(store.filter(function (o) {
      return !refunded(o.i) && (!acc || accKey(o.a) === acc) && (k === "all" ? true : k === "rto" ? /^rto/.test(o.nb) : o.nb === k);
    }));
    if (acc) try { $("rfTable").scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
    sel.forEach(function (o) { o.off = true; }); // nothing ticked until you choose
    await fillDeliverBy(); render();
    toast(sel.length + " refund-pending line(s) shown — tick the ones to refund.");
  }

  /* ---------- 2b. Date-wise view (owner 1 Jan 2027: "how many orders pending for refund - not handed to courier + RTO, date-wise with summary") ---------- */
  var DK = [["np", "Not picked up · refund now", 1], ["pw", "Not picked up · waiting", 0], ["bc", "Booking cancelled", 1], ["rb", "RTO received back", 1], ["rw", "RTO on the way back", 0], ["lo", "Lost / damaged", 0], ["ck", "Needs a check", 0]];
  var TONE = { "": ["#16294A", "#EEF1F6"], safe: ["#157347", "#E3F4EA"], np: ["#157347", "#E3F4EA"], pw: ["#3B5BA9", "#E6ECF8"], bc: ["#7A4E9E", "#F1E8F7"], rb: ["#0E7C86", "#DFF3F4"], rw: ["#B26A00", "#FDF0DC"], lo: ["#C0362C", "#FCE6E4"], ck: ["#5B6678", "#EEF0F4"] };
  function tv(k) { var t = TONE[k] || TONE[""]; return "--t:" + t[0] + ";--tb:" + t[1]; }
  var dSel = null, dRows = [];
  function isoDay(d) { d = String(d || ""); if (/^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10); var t = Date.parse(d + (/\d{4}$/.test(d) ? " UTC" : "")); return t ? new Date(t).toISOString().slice(0, 10) : ""; }
  function dKind(o) {
    var k = verdict(o);
    if (k === "refunded" || k === "cancelled" || k === "delivered") return "";
    if (k === "pickup") return "np";
    if (k === "pwait") return "pw";
    if (k === "bkc") return "bc";
    if (k === "back" || k === "scanned") return "rb";
    if (k === "rto") return "rw";
    if (k === "lost") return "lo";
    if (k === "unchecked") return o.nb === "late" ? "np" : o.nb === "wait" ? "pw" : o.nb === "bookcancel" ? "bc" : o.nb === "rto_delivered" ? "rb" : o.nb === "rto" ? "rw" : o.nb === "lost" ? "lo" : "ck";
    return "ck"; // in transit / no courier record / booking cancelled
  }
  function dData() {
    var acc = ($("rfDacc") || {}).value || "", by = ($("rfDby") || {}).value || "d", ord = {};
    store.forEach(function (o) {
      if (refunded(o.i)) return;
      var x = ord[o.o] || (ord[o.o] = { o: o.o, a: o.a, day: isoDay(by === "nd" ? o.nd : o.d) || "no date", amt: 0, lines: [] });
      x.amt += (num(o.p) + num(o.s)) * (num(o.q) || 1); x.lines.push(o);
    });
    return Object.keys(ord).map(function (id) { var x = ord[id]; x.k = dKind(x.lines[0]); return x; })
      .filter(function (x) { return x.k && (!acc || accKey(x.a) === acc); });
  }
  function rs(n) { return "₹" + Math.round(n).toLocaleString("en-IN"); }
  function renderDays() {
    var box = $("rfDaysBody"); if (!box) return;
    var sa = $("rfDacc");
    if (sa && sa.options.length < 2 && loaded) { var seen = {}; store.forEach(function (o) { var k = accKey(o.a); if (!seen[k]) { seen[k] = o.a; } });
      Object.keys(seen).sort().forEach(function (k) { var op = document.createElement("option"); op.value = k; op.textContent = seen[k]; sa.appendChild(op); }); }
    if (!loaded) { box.innerHTML = '<div class="rf-empty">Loading…</div>'; return; }
    dRows = dData();
    var tot = {}, byDay = {}, sum = [0, 0];
    dRows.forEach(function (x) { (tot[x.k] = tot[x.k] || [0, 0]); tot[x.k][0]++; tot[x.k][1] += x.amt; sum[0]++; sum[1] += x.amt;
      var d = byDay[x.day] || (byDay[x.day] = {}); (d[x.k] = d[x.k] || [0, 0]); d[x.k][0]++; d[x.k][1] += x.amt; });
    if ($("rfTabDays")) $("rfTabDays").textContent = sum[0] || "";
    $("rfDaysAt").textContent = "Courier status checked " + (verLive && verLive.updatedAt ? when(verLive.updatedAt) : "—") + " · refunded and cancelled orders left out";
    var cols = DK.filter(function (c) { return c[0] !== "ck" || tot.ck; });
    var g0 = function (k, i) { return tot[k] ? tot[k][i] : 0; }, safe = g0("np", 1) + g0("rb", 1) + g0("bc", 1), safeN = g0("np", 0) + g0("rb", 0) + g0("bc", 0);
    var card = function (k, label, n, a, cls) { return '<div class="' + (cls || "") + (dSel === k ? " on" : "") + '" style="' + tv(k) + '" data-rf-dk="all|' + k + '"><span>' + label + "</span><b>" + n + "</b><i>" + rs(a) + "</i></div>"; };
    var h = '<div class="rf-dsum">' + card("", "Total pending", sum[0], sum[1]) + card("safe", "Safe to refund now", safeN, safe, "safe") +
      card("rw", "RTO on the way back", tot.rw ? tot.rw[0] : 0, tot.rw ? tot.rw[1] : 0) + card("lo", "Lost / damaged", tot.lo ? tot.lo[0] : 0, tot.lo ? tot.lo[1] : 0) +
      card("pw", "Not picked up · waiting", g0("pw", 0), g0("pw", 1)) + "</div>";
    if (!sum[0]) { box.innerHTML = h + '<div class="rf-empty">Nothing pending. 🎉</div>'; return; }
    var cell = function (day, k, v, tcls) { return v && v[0] ? '<a class="' + (tcls || "") + '" style="' + tv(k) + '" data-rf-dk="' + day + "|" + k + '" title="' + rs(v[1]) + ' · click to open">' + v[0] + "</a>" : '<span class="z">·</span>'; };
    var days = Object.keys(byDay).sort().reverse();
    h += '<div class="rf-dwrap"><table class="rf-dt"><thead><tr><th>' + (($("rfDby") || {}).value === "nd" ? "Courier status date" : "Order date") + "</th>" +
      cols.map(function (c) { return '<th style="' + tv(c[0]) + '"><em></em>' + c[1] + "</th>"; }).join("") + "<th>Total</th><th>Amount</th></tr></thead><tbody>" +
      days.map(function (d) { var r = byDay[d], n = 0, a = 0; cols.forEach(function (c) { if (r[c[0]]) { n += r[c[0]][0]; a += r[c[0]][1]; } });
        var dt = d === "no date" ? null : new Date(d + "T00:00:00");
        var lbl = dt ? "<b>" + dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) + "</b><small>" + dt.toLocaleDateString("en-IN", { weekday: "long" }) + "</small>" : "<b>No date</b>";
        return '<tr><td class="dd">' + lbl + "</td>" + cols.map(function (c) { return "<td>" + cell(d, c[0], r[c[0]]) + "</td>"; }).join("") + "<td>" + cell(d, "", [n, a], "tot") + '</td><td class="am">' + rs(a) + "</td></tr>"; }).join("") +
      "</tbody><tfoot><tr><td>Total · " + days.length + " days</td>" + cols.map(function (c) { return "<td>" + cell("all", c[0], tot[c[0]]) + "<div class='rf-meta'>" + (tot[c[0]] ? rs(tot[c[0]][1]) : "") + "</div></td>"; }).join("") +
      "<td>" + cell("all", "", sum, "tot") + '</td><td class="am">' + rs(sum[1]) + "</td></tr></tfoot></table></div>";
    box.innerHTML = h;
  }
  async function openDay(key) {
    var p = key.split("|"), day = p[0], k = p[1];
    dSel = day === "all" ? k : dSel;
    var pick = dRows.filter(function (x) { return (day === "all" || x.day === day) && (!k || (k === "safe" ? (x.k === "np" || x.k === "rb" || x.k === "bc") : x.k === k)); });
    var lines = []; pick.forEach(function (x) { lines = lines.concat(x.lines); });
    chip(""); sel = []; missing = []; addSel(lines);
    sel.forEach(function (o) { o.off = true; });
    await fillDeliverBy(); render();
    try { $("rfTable").scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
    toast(pick.length + " order(s) opened below — tick the ones to refund.");
  }
  function daysCsv() {
    var lab = {}; DK.forEach(function (c) { lab[c[0]] = c[1]; });
    var out = [["Date", "Order ID", "Account", "Status", "Amount"]];
    dRows.slice().sort(function (a, b) { return b.day.localeCompare(a.day); }).forEach(function (x) { out.push([x.day, x.o, x.a, lab[x.k], Math.round(x.amt)]); });
    var csv = out.map(function (r) { return r.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(","); }).join("\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "Refund pending date-wise " + today() + ".csv"; a.click();
  }

  /* ---------- 3. render ---------- */
  function render() {
    if (!$("tab-refund")) return;
    $("rfSyncLine").textContent = loaded ? "Updated " + (when(storeAt) || "never") : "";
    $("rfSyncLine").title = "Self-ship · ProShip · last 60 days" + (upMeta ? " · OMS export saved: " + upMeta.name + " (" + Number(upMeta.lines || 0).toLocaleString("en-IN") + " lines, " + when(upMeta.at) + ")" : "");
    var pend = store.filter(function (o) { return !refunded(o.i); });
    var amzDone = store.filter(function (o) { var r = refunded(o.i); return r && r.amz; }).length;
    $("rfKpiAvail").textContent = loaded ? pend.length : "–";
    $("rfKpiAvailSub").textContent = loaded ? pend.filter(function (o) { return /^rto/.test(o.nb); }).length + " returned · " + pend.filter(function (o) { return o.nb === "late"; }).length + " pickup missed · " + pend.filter(function (o) { return o.nb === "lost"; }).length + " lost" : "loading…";
    $("rfKpiAvailSub").title = amzDone ? amzDone + " line(s) already refunded on Amazon are not counted" : "";

    $("rfMiss").innerHTML = missing.length ? '<div class="rf-miss"><b>Not found (' + missing.length + "):</b> " + missing.map(esc).join(", ") +
      '<br><span style="opacity:.85">Not found in OMS' + (upMeta ? " or in the saved export (" + esc(upMeta.name) + ")" : "") + ' — older? Upload a newer OMS export (top right); it replaces the saved one.</span></div>' : "";

    sel.forEach(function (o) { if (refunded(o.i) || !dbOk(o)) o.off = true; });
    var on = sel.filter(function (o) { return !o.off; }), vis = sel.filter(dbOk);
    $("rfCount").textContent = sel.length ? "· " + on.length + " of " + sel.length + " ticked" + (vis.length < sel.length ? " · showing " + vis.length : "") : "";
    var vl = verLive, vrun = vl && vl.state === "running" && Date.now() - new Date(vl.updatedAt).getTime() < 15 * 60000;
    $("rfVerLive").textContent = vrun ? "Checking… " + (vl.step || "") + (vl.total ? " · " + (vl.done || 0) + " / " + vl.total : "") : vl && vl.state === "error" ? "Check failed: " + vl.step : vl && vl.state === "done" ? "Last check " + when(vl.updatedAt) : "";
    $("rfVerBtn").disabled = !!vrun; $("rfVerBtn").innerHTML = '<i class="ti ti-shield-check"></i> ' + (vrun ? "Checking…" : "Check status" + (sel.length ? " (" + Object.keys(sel.reduce(function (m, o) { m[o.o] = 1; return m; }, {})).length + ")" : ""));
    $("rfDbNote").textContent = dbf.mode !== "all" && sel.length ? vis.length + " line(s) match" + (sel.some(function (o) { return !o.db; }) ? " · " + sel.filter(function (o) { return !o.db; }).length + " without a Deliver By date hidden" : "") : "";
    renderReady(); renderAmz(); try { renderDays(); } catch (e) { console.warn("date-wise view", e); }
    if (sel.length && !vis.length) { $("rfTable").innerHTML = '<div class="rf-empty">No lines with that Deliver By date. Pick another date or All.</div>'; }
    else if (!sel.length) { $("rfTable").innerHTML = '<div class="rf-empty">Paste order IDs above, or pick Returned / Pickup missed / Lost / All.</div>'; }
    else {
      var rows = vis.map(function (o) {
        var c = calc(o);
        var dd = function (x) { return x ? x.slice(8, 10) + "/" + x.slice(5, 7) : ""; };
        var rf = refunded(o.i);
        if (rf) o.off = true;
        var tag = rf ? "rf-tag green" : o.nb ? "rf-tag red" : "rf-tag";
        var nsTxt = rf ? "Refunded ✓ " + new Date(rf.at).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) + (rf.api ? " · Amazon" : rf.amz ? " · Amazon file" : "") : o.nb ? "Refund pending" : "Not refund pending";
        var why = /^rto/.test(o.nb || "") ? "Shipment returned · " + o.ns.replace(/^rto/i, "RTO")
          : o.nb === "late" ? "Not picked up · Deliver By " + dd(o.db) + " passed"
          : o.nb === "lost" ? (/damage/i.test(o.ns) ? "Damaged" : "Lost") + " in transit"
          : "Not RTO / lost / late in ProShip";
        return "<tr" + (o.off ? ' style="opacity:.5"' : "") + "><td><input type='checkbox' data-rf-on='" + esc(o.i) + "'" + (o.off ? "" : " checked") + (rf ? " disabled title='" + (rf.amz ? "Already refunded — found in the uploaded Amazon refund file" : "Already refunded by the robot") + "'" : "") + "></td>" +
          "<td class='cx-awb'>" + esc(o.o) + "<div class='rf-meta'>" + esc(o.i) + "</div></td><td>" + esc(o.a) + "</td>" +
          "<td style='white-space:nowrap'>" + (o.db ? "<span class='" + (o.db < today() ? "rf-db-late" : "") + "'>" + esc(new Date(o.db + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short" })) + "</span>" + (o.db < today() ? "<div class='rf-meta'>passed</div>" : o.db === today() ? "<div class='rf-meta'>today</div>" : "") : "<span class='rf-meta'>—</span>") + "</td>" +
          "<td style='max-width:220px'><div style='white-space:nowrap;overflow:hidden;text-overflow:ellipsis' title='" + esc(o.n) + "'>" + esc(o.n) + "</div><div class='rf-meta'>Qty " + o.q + " · " + esc(o.ty) + "</div></td>" +
          "<td>" + (function () { var k = verdict(o), V = VER[k], v = ver[o.o];
            // ONE label per row (owner 6 Dec 2026 "too confusing"): the check result once checked, else the list status
            var pill = k === "unchecked" ? "<span class='" + tag + "'>" + esc(nsTxt) + "</span>" : "<span class='rf-ver " + V[1] + "'>" + esc(V[0]) + "</span>";
            var tip = (why ? why + " · " : "") + (o.aw ? "AWB " + o.aw : "") + (v ? " · " + (v.src === "nimbus" ? "NimbusPost: " : "ProShip: ") + (v.pst || v.ps || "—") + " · Amazon: " + (v.az || "—") + (v.rf ? " · refunded ₹" + v.rf : "") : "");
            return "<div title='" + esc(tip) + "'>" + pill + "<div class='rf-meta' style='white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:230px'>" + esc(why) + "</div></div>"; })() + (o.robot && !rf ? "<button type='button' class='rf-link' data-rf-skip='" + esc(o.o) + "'>Don't refund</button>" : "") + "</td>" +
          "<td class='num'>" + f2(c.ip) + "<div class='rf-meta'>+" + f2(c.it) + " tax</div></td>" +
          "<td class='num'>" + f2(c.sp) + "<div class='rf-meta'>+" + f2(c.stx) + " tax</div></td>" +
          "<td class='num'><b>" + inr(c.tot) + "</b></td>" +
          "<td><button type='button' class='secondary' data-rf-x='" + esc(o.i) + "' title='Remove' style='padding:2px 7px;min-height:0'><i class='ti ti-x'></i></button></td></tr>";
      });
      var allOn = vis.length && vis.every(function (o) { return !o.off || refunded(o.i); });
      $("rfTable").innerHTML = '<div class="table-scroll" style="max-height:520px;"><table class="data"><thead><tr><th><input type="checkbox" id="rfAll"' + (allOn ? " checked" : "") + '></th>' +
        "<th>Order / item ID</th><th>Account</th><th>Deliver By</th><th>Product</th><th>Status</th><th class='num'>Item</th><th class='num'>Shipping</th><th class='num'>Refund</th><th></th></tr></thead><tbody>" + rows.join("") + "</tbody></table></div>";
    }

    // per-account files
    var by = {};
    on.forEach(function (o) { var c = calc(o); var b = by[o.a] = by[o.a] || { n: 0, amt: 0, orders: {} }; b.n++; b.amt = r2(b.amt + c.tot); b.orders[o.o] = 1; });
    var accs = Object.keys(by).sort(), total = accs.reduce(function (s, a) { return s + by[a].amt; }, 0);
    $("rfKpiSel").textContent = sel.length ? on.length : "–";
    $("rfKpiSelSub").textContent = sel.length ? "of " + sel.length + " lines" : "—";
    $("rfKpiAmt").textContent = on.length ? inr(total) : "–";
    $("rfKpiAmtSub").textContent = on.length ? accs.length + " account(s)" : "—";
    $("rfFiles").innerHTML = accs.length ? '<table class="rf-at"><thead><tr><th>Account</th><th class="r">Amount</th><th class="r"></th></tr></thead><tbody>' + accs.map(function (a) {
      return '<tr><td><b>' + esc(a) + '</b><div class="rf-meta">' + Object.keys(by[a].orders).length + ' order(s)</div></td><td class="r"><b>' + inr(by[a].amt) + '</b></td><td><div class="rf-acts">' +
        (ROBOT[a] ? '<button type="button" class="btn-gold" data-rf-now="' + esc(a) + '" title="Robot sends this refund to Amazon now (confirm box first)"><i class="ti ti-send"></i> Refund now</button>' : "") +
        '<button type="button" class="secondary" data-rf-dl="' + esc(a) + '" title="Download the Order Adjustment file (refund by hand in Seller Central)" style="padding:5px 9px"><i class="ti ti-download"></i></button></div></td></tr>';
    }).join("") + (accs.length > 1 ? '<tr class="tot"><td>Total<div class="rf-meta">' + accs.reduce(function (s2, a) { return s2 + Object.keys(by[a].orders).length; }, 0) + ' order(s)</div></td><td class="r">' + inr(total) + '</td><td></td></tr>' : "") + "</tbody></table>" 
      : '<div class="rf-empty">Tick orders in step 2 — they appear here per account.</div>';
    renderRobot();
  }

  /* ---------- Refund robot (only on your command) ---------- */
  var ROBOT = /* all 5 Amazon accounts use the robot (owner 20 Nov 2026, Finance access for all) */ new Proxy({}, { get: function (t, k) { return /sasta|praso|vishal|munda|aikm/i.test(String(k)) ? 1 : 0; } }), RWF = "refund-robot.yml";
  async function refundNow(acc) {
    var reason = $("rfReason").value, reasonTxt = $("rfReason").selectedOptions[0].textContent;
    var lines = sel.filter(function (o) { return !o.off && o.a === acc && !refunded(o.i); });
    if (!lines.length) return;
    var live = rlog.live || {};
    if (live.state === "running" && Date.now() - new Date(live.updatedAt).getTime() < 25 * 60000) { toast("The robot is still working on the last refund — wait for it to finish.", true); return; }
    var amt = lines.reduce(function (s, o) { return s + calc(o).tot; }, 0);
    var orders = {}; lines.forEach(function (o) { orders[o.o] = 1; });
    if (!confirm("REFUND NOW — " + acc + "\n\n" + Object.keys(orders).length + " order(s) · " + lines.length + " line(s) · " + inr(amt) + "\nReason: " + reasonTxt +
      "\n\nThe robot sends this to Amazon now. Money goes back to the customers and cannot be undone.\nAll details checked?")) return;
    var payload = lines.map(function (o) { var c = calc(o); return { a: o.a, o: o.o, i: o.i, r: reason, ip: c.ip, it: c.it, sp: c.sp, stx: c.stx }; });
    var json = JSON.stringify(payload);
    if (json.length > 60000) { toast("Too many lines for one go (" + lines.length + ") — untick some and send in two parts.", true); return; }
    var tok = await getToken();
    if (!tok) { toast("GitHub token missing — click any 'Sync OMS now' button once to set it up, then try again.", true); return; }
    try {
      var r = await fetch("https://api.github.com/repos/" + REPO + "/actions/workflows/" + RWF + "/dispatches", {
        method: "POST", headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + tok, "Content-Type": "application/json" },
        body: JSON.stringify({ ref: "main", inputs: { lines: json, requested_by: "console" } }) });
      if (r.status !== 204) throw new Error("GitHub said " + r.status);
      rlog.live = { state: "running", step: acc + ": starting…", updatedAt: new Date().toISOString() };
      render(); listenLog();
      toast("Refund robot started for " + acc + " — results show here in about 2–5 minutes.");
    } catch (err) { toast("Could not start the robot: " + err.message, true); }
  }
  function renderRobot() {
    if (!$("rfRobot")) return;
    var live = rlog.live || {}, running = live.state === "running" && Date.now() - new Date(live.updatedAt).getTime() < 25 * 60000;
    $("rfRobotState").textContent = running ? "· working: " + (live.step || "") : "";
    var ent = (rlog.entries || []).filter(function (e) { return !e.probe; }).slice(0, 40);
    $("rfRobot").innerHTML = ent.length ? '<div class="table-scroll" style="max-height:300px;"><table class="data"><tbody>' + ent.map(function (e) {
      var t = e.status === "done" ? "rf-tag green" : e.status === "skipped" ? "rf-tag" : "rf-tag red";
      return "<tr><td class='cx-awb'>" + esc(e.o) + "<div class='rf-meta'>" + esc(e.a) + " · " + new Date(e.at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "numeric", minute: "2-digit" }) + "</div></td>" +
        "<td class='num'>" + inr(e.amt || 0) + "</td><td><span class='" + t + "'>" + (e.status === "done" ? "Refunded" : e.status === "skipped" ? "Skipped" : "Failed") + "</span>" +
        (e.status !== "done" ? "<div class='rf-meta' style='white-space:normal;max-width:220px'>" + esc(e.msg) + "</div>" : "") + "</td></tr>";
    }).join("") + "</tbody></table></div>" : '<div class="rf-empty">' + (running ? "Working… results appear here." : "No robot refunds yet.") + "</div>";
  }

  /* ---------- 4. the Amazon file ---------- */
  function download(acc) {
    var reason = $("rfReason").value, reasonTxt = $("rfReason").selectedOptions[0].textContent;
    var lines = sel.filter(function (o) { return !o.off && o.a === acc; });
    if (!lines.length) return;
    var amt = lines.reduce(function (s, o) { return s + calc(o).tot; }, 0);
    if (!confirm("Refund file for " + acc + "\n\n" + lines.length + " order line(s) · " + inr(amt) + "\nReason: " + reasonTxt +
      "\n\nMoney moves only when you upload this file in Seller Central (log into " + acc + ").")) return;
    var rows = [HEAD.join("\t")];
    lines.forEach(function (o) { var c = calc(o);
      rows.push([o.o, o.i, reason, "INR", f2(c.ip), f2(c.it), c.sp || c.stx ? f2(c.sp) : "", c.sp || c.stx ? f2(c.stx) : "", "", "", "", "", "", ""].join("\t")); });
    var blob = new Blob([rows.join("\r\n") + "\r\n"], { type: "text/plain" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = "Refund_" + acc.replace(/[^A-Za-z0-9]+/g, "_") + "_" + today() + ".txt";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    toast("Downloaded — upload it in Seller Central → Upload Order Related Files → Order Adjustment.");
  }

  /* ---------- 5. OMS export upload (fallback for older orders) ---------- */
  function loadScript(src) { return new Promise(function (res, rej) { var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  async function uploadExport(e) {
    var file = e.target.files && e.target.files[0]; e.target.value = ""; if (!file) return;
    try {
      var rows;
      if (/\.zip$/i.test(file.name)) {
        if (typeof JSZip === "undefined") await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js");
        var zip = await JSZip.loadAsync(file), entry = Object.values(zip.files).filter(function (f) { return /\.(csv|xlsx?)$/i.test(f.name); })[0];
        if (!entry) throw new Error("no CSV/Excel file inside the zip");
        rows = sheetRows(XLSX.read(await entry.async("uint8array"), { type: "array", raw: true }));
      } else {
        rows = sheetRows(XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: "array", raw: true }));
      }
      var n = 0, fresh = {};
      rows.forEach(function (r) {
        var ch = pick(r, ["Channel Name"]); if (!isAmazon(ch)) return;
        var o = { a: accName(ch), o: cleanId(pick(r, ["Channel Order Id"])), i: cleanId(pick(r, ["Channel Sub Order Id"])), q: num(pick(r, ["Qty"])) || 1,
          p: num(pick(r, ["Selling Price Per Item"])), s: num(pick(r, ["Shipping Charge Per Item"])), t: num(pick(r, ["Tax Rate"])),
          st: pick(r, ["Order Status"]), d: pick(r, ["Order Date"]), ty: pick(r, ["Order Type"]), n: pick(r, ["Product Name"]).slice(0, 60) };
        if (!o.o || !o.i) return;
        var l = fresh[o.o] = fresh[o.o] || []; if (!l.some(function (x) { return x.i === o.i; })) { l.push(o); n++; }
      });
      if (!n) throw new Error("no Amazon orders found — is this an OMS Guru 'Export Data' file?");
      extra = fresh; upLoaded = true;
      toast(n + " Amazon order line(s) loaded from " + file.name + " — saving for all devices…");
      saveUpload(file.name, n);
    } catch (err) { toast("Could not read that file: " + err.message, true); }
  }
  /* ---------- Amazon refund files (Seller Central → Payments → Transaction View → Refund, CSV) ----------
     One doc in main Firebase: aikm_admin/refundUpload = { accts: { "<ACCOUNT>": { name, at, n, from, to, orders: { orderId: [date, amount] } } } }.
     Each account's file replaces only that account's previous file. Read: 1 doc per tab open. */
  var ACCTS = ["SASTA STORE", "PRASO ENTERPRISES", "E Commerce Munda", "Vishal E commerce", "AIKM PHARMA PRIVATE LIMITED"];
  var amzDoc = {}, amzRef = {}, amzAcc = "";
  function rebuildAmz() { amzRef = {}; Object.keys(amzDoc).forEach(function (a) { var m = (amzDoc[a] || {}).orders || {}; Object.keys(m).forEach(function (id) { amzRef[id] = m[id]; }); }); }
  function loadAmzRef() {
    if (!mainDb()) return Promise.resolve();
    return mainDb().collection("aikm_admin").doc("refundUpload").get().then(function (d) { amzDoc = (d.exists && d.data().accts) || {}; rebuildAmz(); }).catch(function () {});
  }
  function renderAmz() {
    if (!$("rfAmzList")) return;
    var names = ACCTS.slice(); store.forEach(function (o) { if (o.a && names.indexOf(o.a) < 0) names.push(o.a); });
    $("rfAmzList").innerHTML = names.map(function (a) {
      var f = amzDoc[a], sub = f ? esc(f.name) + " · " + Number(f.n || 0).toLocaleString("en-IN") + " refunds · " + dmy(f.from) + " – " + dmy(f.to) + " · uploaded " + when(f.at) : "No file yet";
      return '<div class="rf-acc"><div class="rf-acc-info"><div class="rf-acc-name">' + esc(a) + '</div><div class="rf-acc-sub">' + sub + "</div></div>" +
        '<button type="button" class="' + (f ? "secondary" : "btn-gold") + '" data-rf-amzup="' + esc(a) + '"><i class="ti ti-upload"></i> ' + (f ? "Replace" : "Upload") + "</button></div>";
    }).join("");
  }
  function dmy(x) { return x ? new Date(x + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—"; }
  function csvRows(text) {
    var out = [], row = [], cur = "", q = false;
    for (var k = 0; k < text.length; k++) {
      var ch = text[k];
      if (q) { if (ch === '"') { if (text[k + 1] === '"') { cur += '"'; k++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === ",") { row.push(cur); cur = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[k + 1] === "\n") k++; row.push(cur); out.push(row); row = []; cur = ""; }
      else cur += ch;
    }
    if (cur || row.length) { row.push(cur); out.push(row); }
    return out.filter(function (r) { return r.some(function (c) { return String(c).trim(); }); });
  }
  async function uploadAmzRefunds(e) {
    var file = e.target.files && e.target.files[0]; e.target.value = ""; if (!file) return;
    var acc = amzAcc;
    try {
      var rows = csvRows((await file.text()).replace(/^\uFEFF/, ""));
      var hi = rows.findIndex(function (r) { return r.some(function (c) { return /order id/i.test(c); }); });
      if (hi < 0) throw new Error("no 'Order ID' column — download the CSV from Payments → Transaction View");
      var H = rows[hi].map(function (c) { return c.trim().toLowerCase(); });
      var col = function (re) { return H.findIndex(function (h) { return re.test(h); }); };
      var cId = col(/^order id$/), cDate = col(/^date/), cType = col(/transaction type/), cProd = col(/product charges/), cOther = col(/^other$/), cTot = col(/^total/);
      var orders = {}, n = 0, from = "", to = "";
      rows.slice(hi + 1).forEach(function (r) {
        var id = (String(r[cId] || "").match(/\d{3}-\d{7}-\d{7}/) || [])[0]; if (!id) return;
        if (cType >= 0 && !/refund/i.test(r[cType] || "")) return;
        var m = String(r[cDate] || "").match(/(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/), d = m ? m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2) : "";
        var amt = cProd >= 0 ? -(num(r[cProd]) + (cOther >= 0 ? num(r[cOther]) : 0)) : -num(r[cTot]);
        var cur = orders[id]; orders[id] = [cur && cur[0] > d ? cur[0] : d, r2((cur ? cur[1] : 0) + amt)];
        n++; if (d && (!from || d < from)) from = d; if (d && d > to) to = d;
      });
      var ids = Object.keys(orders);
      if (!ids.length) throw new Error("no refund rows found in this file");
      // which account do these orders belong to? (orders we know: 60-day list, ready list, pasted, saved export)
      var hits = {}; ids.forEach(function (id) { var l = indexBy(store)[id] || extra[id]; if (l && l[0]) hits[l[0].a] = (hits[l[0].a] || 0) + 1; });
      var best = Object.keys(hits).sort(function (a, b) { return hits[b] - hits[a]; })[0];
      if (best && best !== acc && hits[best] > (hits[acc] || 0)) {
        if (!confirm("This file looks like " + best + " (" + hits[best] + " of its orders match), not " + acc + ".\n\nOK = save it for " + best + "\nCancel = save it for " + acc + " anyway")) {} else acc = best;
      }
      if (!confirm("Save Amazon refund file for " + acc + "?\n\n" + file.name + "\n" + ids.length + " refunded order(s) · " + dmy(from) + " – " + dmy(to) + "\n\nIt replaces " + acc + "'s previous file and is shown on every device.")) return;
      var data = { name: file.name, n: ids.length, from: from, to: to, at: new Date().toISOString(), orders: orders };
      var size = JSON.stringify(Object.assign({}, amzDoc, (function () { var o = {}; o[acc] = data; return o; })())).length;
      if (size > 900000) throw new Error("too many refunds to save (" + ids.length + ") — download a shorter date range");
      var ref = mainDb().collection("aikm_admin").doc("refundUpload");
      var snap = await ref.get();
      if (snap.exists) {
        if (firebase.firestore && firebase.firestore.FieldPath) await ref.update(new firebase.firestore.FieldPath("accts", acc), data);
        else { var u = {}; u["accts." + acc] = data; await ref.update(u); }
      }
      else { var init = { accts: {} }; init.accts[acc] = data; await ref.set(init); }
      amzDoc[acc] = data; rebuildAmz(); render();
      var pendNow = store.filter(function (o) { return o.a === acc && !refunded(o.i); }).length;
      toast(acc + ": " + ids.length + " refunded order(s) saved. Refund pending for " + acc + " is now " + pendNow + ".");
    } catch (err) { toast("Could not read that file: " + err.message, true); }
  }

  /* Uploaded OMS export is kept in the main Firebase until the next upload, so every device / person sees it.
     aikm_admin/omsUpload = { name, lines, parts, at }, parts in aikm_admin/omsUpload_0 … _N (≈700 KB each).
     Read: 1 doc when the tab opens; the parts only when a pasted order is not found elsewhere. */
  var upMeta = null, upLoaded = false, upLoading = null;
  function loadUpMeta() {
    if (!mainDb()) return Promise.resolve();
    return mainDb().collection("aikm_admin").doc("omsUpload").get().then(function (d) { upMeta = d.exists ? d.data() : null; }).catch(function () {});
  }
  function loadUpParts() {
    if (upLoaded || !upMeta || !upMeta.parts || !mainDb()) return Promise.resolve();
    if (upLoading) return upLoading;
    var ps = []; for (var k = 0; k < upMeta.parts; k++) ps.push(mainDb().collection("aikm_admin").doc("omsUpload_" + k).get());
    upLoading = Promise.all(ps).then(function (docs) {
      var merged = {};
      docs.forEach(function (d) { var x = d.exists ? d.data() : {}; if (x.stamp !== upMeta.stamp) return; (JSON.parse(x.rows || "[]")).forEach(function (o) { (merged[o.o] = merged[o.o] || []).push(o); }); });
      Object.keys(extra).forEach(function (k) { merged[k] = extra[k]; }); // anything uploaded on this device wins
      extra = merged; upLoaded = true; upLoading = null;
    }).catch(function () { upLoading = null; });
    return upLoading;
  }
  async function saveUpload(name, n) {
    if (!mainDb()) { toast("Loaded here only — not connected, so other devices won't see it.", true); return; }
    var all = []; Object.keys(extra).forEach(function (k) { all = all.concat(extra[k]); });
    var parts = [], cur = [], size = 0;
    all.forEach(function (o) { var j = JSON.stringify(o).length + 1; if (size + j > 700000 && cur.length) { parts.push(cur); cur = []; size = 0; } cur.push(o); size += j; });
    if (cur.length) parts.push(cur);
    if (parts.length > 25) { toast("File too big to save (" + all.length + " lines) — loaded on this device only. Export fewer days from OMS Guru.", true); return; }
    var stamp = Date.now() + "_" + Math.random().toString(36).slice(2, 7), col = mainDb().collection("aikm_admin");
    try {
      for (var k = 0; k < parts.length; k++) await col.doc("omsUpload_" + k).set({ stamp: stamp, rows: JSON.stringify(parts[k]) });
      var old = (upMeta && upMeta.parts) || 0;
      upMeta = { name: name, lines: n, orders: Object.keys(extra).length, parts: parts.length, stamp: stamp, at: new Date().toISOString() };
      await col.doc("omsUpload").set(upMeta);
      for (var x = parts.length; x < old; x++) await col.doc("omsUpload_" + x).delete();
      render(); toast("Saved for all devices — " + n + " line(s) from " + name + ". Kept until the next upload.");
    } catch (err) { toast("Loaded here, but not saved for other devices: " + err.message, true); }
    if (missing.length) find();
  }
  function sheetRows(wb) { return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: "", raw: false }); }
  function pick(r, names) {
    var keys = Object.keys(r);
    for (var i = 0; i < names.length; i++) { var k = keys.filter(function (x) { return x.trim().toLowerCase() === names[i].toLowerCase(); })[0]; if (k && r[k] !== "") return String(r[k]); }
    return "";
  }

  /* ---------- 6. Update now (GitHub job) ---------- */
  async function getToken() {
    var t = "";
    try { if (mainDb()) { var d = await mainDb().collection("aikm_admin").doc("ghSync").get(); t = (d.exists && d.data().token) || ""; } } catch (e) {}
    if (!t) try { t = localStorage.getItem(TK) || ""; } catch (e) {}
    return String(t).replace(/^\s*bearer\s+/i, "").trim();
  }
  async function syncNow() {
    var tok = await getToken();
    if (!tok) { toast("GitHub token missing — click any 'Sync OMS now' button once to set it up, then try again.", true); return; }
    $("rfSyncBtn").disabled = true;
    try {
      var r = await fetch("https://api.github.com/repos/" + REPO + "/actions/workflows/" + WF + "/dispatches", {
        method: "POST", headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + tok, "Content-Type": "application/json" },
        body: JSON.stringify({ ref: "main" }) });
      if (r.status !== 204) throw new Error("GitHub said " + r.status);
      toast("Updating from OMS Guru — takes about 3–6 minutes. Reopen this tab after that.");
      setTimeout(function () { load(true); }, 6 * 60000);
    } catch (err) { toast("Could not start: " + err.message, true); }
    setTimeout(function () { $("rfSyncBtn").disabled = false; }, 60000);
  }
})();

/* ===== Loads the Loss Orders "Fix prices" panel (console/loss-tab.js). Keep this block. ===== */
(function () { try { if (document.getElementById("aikmLossJs")) return;
  function add(ref) { if (document.getElementById("aikmLossJs")) return; var s = document.createElement("script"); s.id = "aikmLossJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/loss-tab.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/loss-tab.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/loss-tab.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== Loads the Firebase read saver (console/read-saver.js) — keeps order-entry saves from rewriting
   every piece. Keep this block when replacing refund-tab.js. ===== */
(function () { try { if (document.getElementById("aikmReadSaverJs")) return;
  function add(ref) { if (document.getElementById("aikmReadSaverJs")) return; var s = document.createElement("script"); s.id = "aikmReadSaverJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/read-saver.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/read-saver.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/read-saver.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* Zippy file + Zippy tracking upload REMOVED (owner 27 Dec 2026, "remove nimbus and zippy data from tool"). console/zippy-tab.js is an empty stub. */

/* RTO Check tab REMOVED (owner 1 Jan 2027, "remove RTO check and NimbusPost completely"). console/rto-tab.js is no longer loaded. */

/* ===== DO NOT REMOVE — loads the LOTS Products "Price mismatch" button (console/price-mismatch.js). Keep this block when replacing refund-tab.js. ===== */
(function () { try { if (document.getElementById("aikmPriceMismatchJs")) return;
  function add(ref) { if (document.getElementById("aikmPriceMismatchJs")) return; var s = document.createElement("script"); s.id = "aikmPriceMismatchJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/price-mismatch.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/price-mismatch.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/price-mismatch.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads the Complaints tab (console/complaints-tab.js). Keep this block when replacing refund-tab.js. ===== */
(function () { try { if (document.getElementById("aikmComplaintsJs")) return;
  function add(ref) { if (document.getElementById("aikmComplaintsJs")) return; var s = document.createElement("script"); s.id = "aikmComplaintsJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/complaints-tab.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/complaints-tab.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/complaints-tab.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads the Failed Refunds tab (console/refund-failed.js). Keep this block when replacing refund-tab.js. ===== */
(function () { try { if (document.getElementById("aikmRefundFailedJs")) return;
  function add(ref) { if (document.getElementById("aikmRefundFailedJs")) return; var s = document.createElement("script"); s.id = "aikmRefundFailedJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/refund-failed.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/refund-failed.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/refund-failed.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads the ProShip panel in Self-Ship (console/proship-tab.js). Keep this block when replacing refund-tab.js. ===== */
(function () { try { if (document.getElementById("aikmProshipJs")) return;
  function add(ref) { if (document.getElementById("aikmProshipJs")) return; var s = document.createElement("script"); s.id = "aikmProshipJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/proship-tab.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/proship-tab.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/proship-tab.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads auto "Show more" on scroll (console/auto-more.js, owner 20 Nov 2026: lists load while scrolling
   instead of "Show 100 more" buttons, everywhere in the tool). Keep this block when replacing this file. ===== */
(function () { try { if (document.getElementById("aikmAutoMoreJs")) return;
  function add(ref) { if (document.getElementById("aikmAutoMoreJs")) return; var s = document.createElement("script"); s.id = "aikmAutoMoreJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/auto-more.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/auto-more.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/auto-more.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads the premium console look (console/premium-theme.js, owner 23 Nov 2026; switch with ?theme=premium / ?theme=classic).
   Keep this block when replacing this file. ===== */
(function () { try { if (document.getElementById("aikmPremThemeJs")) return;
  function add(ref) { if (document.getElementById("aikmPremThemeJs")) return; var s = document.createElement("script"); s.id = "aikmPremThemeJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/premium-theme.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/premium-theme.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/premium-theme.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== Dead-save cleaner (owner 5 Dec 2026, "why am I getting this red alert most of the time"): the red bar "Your last action has not
   reached the cloud yet" came from an Order Mapper save made SIGNED OUT on 17 Nov (before the sign-in gate). Signed-out writes can never
   pass the Firestore rules, so they wait in the browser forever and keep the bar red. This removes signed-out writes older than 1 hour
   from the browser's Firebase queues of our 3 live projects (+ test) - never the POS (no sign-in there). 0 Firebase. Keep this block. ===== */
(function () { try {
  if (window.__aikmDeadClean || !window.indexedDB || !indexedDB.databases) return; window.__aikmDeadClean = 1;
  setTimeout(function () {
    indexedDB.databases().then(function (list) {
      (list || []).map(function (d) { return d.name || ""; })
        .filter(function (n) { return /^firestore\//.test(n) && /aikm--order-file|noworry-b7d56|aikm-oms-sync|aikm-test/.test(n) && !/sasta-store-pos/.test(n); })
        .forEach(function (name) {
          var rq = indexedDB.open(name); rq.onsuccess = function () { var db = rq.result;
            try {
              if (!db.objectStoreNames.contains("mutations")) return db.close();
              var stores = ["mutations"].concat(db.objectStoreNames.contains("documentMutations") ? ["documentMutations"] : []);
              var tx = db.transaction(stores, "readwrite"), M = tx.objectStore("mutations"), dead = {}, n = 0;
              var g = M.getAll(); g.onsuccess = function () {
                (g.result || []).forEach(function (m) { if (m && m.userId === "" && Date.now() - (m.localWriteTimeMs || 0) > 3600e3) { dead[m.batchId] = 1; M.delete(m.batchId); n++; } });
                if (n && stores.length > 1) { var c = tx.objectStore("documentMutations").openCursor(); c.onsuccess = function () { var cur = c.result; if (!cur) return;
                  var k = cur.key; if (Array.isArray(k) && k[0] === "" && dead[k[k.length - 1]]) cur.delete(); cur.continue(); }; }
              };
              tx.oncomplete = function () { db.close(); if (n) console.log("AIKM: removed " + n + " old signed-out save(s) from " + name); };
              tx.onerror = function () { db.close(); };
            } catch (e) { try { db.close(); } catch (x) {} }
          };
        });
    }).catch(function () {});
  }, 4000);
} catch (e) {} })();


/* ===== Loader: Parcel insert card print (console/insert-card.js, owner 22 Dec 2026) - keep this block when replacing this file ===== */
(function () {
  if (window.__aikmIcLoader) return; window.__aikmIcLoader = true;
  var f = "console/insert-card.js", R = "pransu49/oms-sync", v = Math.floor(Date.now() / 6e5);
  function js(u) { var s = document.createElement("script"); s.src = u; document.body.appendChild(s); }
  fetch("https://raw.githubusercontent.com/" + R + "/main/" + f + "?t=" + Math.floor(Date.now() / 6e4), { cache: "no-store" }).then(function (r) { if (!r.ok) throw 0; return r.text(); })
    .then(function (t) { js(URL.createObjectURL(new Blob([t], { type: "text/javascript" }))); })
    .catch(function () { js("https://cdn.jsdelivr.net/gh/" + R + "@main/" + f + "?v=" + v); });
})();


/* ===== Loader: Metro Products tab (console/metro-tab.js, owner 23 Dec 2026) - keep this block when replacing this file ===== */
(function () {
  if (window.__aikmMetroLoader) return; window.__aikmMetroLoader = true;
  var f = "console/metro-tab.js", R = "pransu49/oms-sync", v = Math.floor(Date.now() / 6e5);
  function js(u) { var s = document.createElement("script"); s.src = u; document.body.appendChild(s); }
  fetch("https://raw.githubusercontent.com/" + R + "/main/" + f + "?t=" + Math.floor(Date.now() / 6e4), { cache: "no-store" }).then(function (r) { if (!r.ok) throw 0; return r.text(); })
    .then(function (t) { js(URL.createObjectURL(new Blob([t], { type: "text/javascript" }))); })
    .catch(function () { js("https://cdn.jsdelivr.net/gh/" + R + "@main/" + f + "?v=" + v); });
})();

/* ===== Loader: Meesho tab - straight from the Supplier Panel, robot on the office PC (console/meesho-direct.js, owner 23 Dec 2026) - keep this block when replacing this file ===== */
(function () {
  if (window.__aikmMeeshoDirectLoader) return; window.__aikmMeeshoDirectLoader = true;
  var f = "console/meesho-direct.js", R = "pransu49/oms-sync", v = Math.floor(Date.now() / 6e5);
  function js(u) { var s = document.createElement("script"); s.id = "aikmMeeshoDirectJs"; s.src = u; document.body.appendChild(s); }
  fetch("https://raw.githubusercontent.com/" + R + "/main/" + f + "?t=" + Math.floor(Date.now() / 6e4), { cache: "no-store" }).then(function (r) { if (!r.ok) throw 0; return r.text(); })
    .then(function (t) { js(URL.createObjectURL(new Blob([t], { type: "text/javascript" }))); })
    .catch(function () { js("https://cdn.jsdelivr.net/gh/" + R + "@main/" + f + "?v=" + v); });
})();

/* ===== DO NOT REMOVE — loads keyboard moves in every table (console/keyboard-nav.js, owner 26 Dec 2026: Up / Down keys, Space ticks).
   Keep this block when replacing this file. ===== */
(function () { try { if (document.getElementById("aikmKeyNavJs")) return;
  function add(ref) { if (document.getElementById("aikmKeyNavJs")) return; var s = document.createElement("script"); s.id = "aikmKeyNavJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/keyboard-nav.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/keyboard-nav.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/keyboard-nav.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads "open menu items + tabs in a NEW browser tab" (console/new-tab.js, owner 26 Dec 2026). Keep this block when replacing this file. ===== */
(function () { try { if (document.getElementById("aikmNewTabJs")) return;
  function add(ref) { if (document.getElementById("aikmNewTabJs")) return; var s = document.createElement("script"); s.id = "aikmNewTabJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/new-tab.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/new-tab.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/new-tab.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();
