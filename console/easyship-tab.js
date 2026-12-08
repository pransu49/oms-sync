/* AIKM Admin Console — Easy Ship tab. Loaded by one <script> line in page.dalbhaat-admin-console.liquid
   !! The LAST blocks of this file load the Bulk Refund tab and the Meesho + Snapdeal page. NEVER delete them when editing this file. !!
   Design (owner 8 Dec 2026 "easy for all, remove unwanted text, big-brand design"): one navy hero card with the two jobs staff do
   (Download all labels · Picklist PDF), one stat strip, labels + picklist side by side, one "Needs attention" card only when needed.
   Rarely used buttons (Preview, Rebuild labels, Test 1 order, Off days) sit in the "More" menu. Shared .esx styles are used by meesho-tab.js too.
   Direct links: /pages/console?tab=easyship  (Amazon)  ·  /pages/console?tab=meesho  (Meesho + Snapdeal). */
(function(){var st=document.createElement('style');st.id="aikmEsxCss";var P="html#aikm#aikm body ";st.textContent=[
/* top bar */
P+"#subtab-easyship{gap:10px;flex-wrap:wrap;}",
P+".mp-switch button{white-space:nowrap;}",
P+"#subtab-easyship .es-btn-main,"+P+"#subtab-easyship .mp-btn-main{background:var(--x-primary) !important;color:var(--x-primary-ink) !important;border-color:var(--x-primary) !important;font-weight:600;padding-left:16px;padding-right:18px;}",
P+".esx-date{display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 6px 0 12px;border:1px solid var(--x-line-2);border-radius:10px;background:var(--x-surface);font-size:12px;font-weight:600;color:var(--x-muted);}",
P+".esx-date input{border:0 !important;background:transparent !important;box-shadow:none !important;min-height:30px !important;height:30px;padding:0 4px !important;width:138px;font-weight:600;color:var(--x-text);}",
P+".esx-more{position:relative;display:inline-flex;}",
P+".esx-menu{display:none;position:fixed;z-index:3000;width:270px;padding:6px;border:1px solid var(--x-line);border-radius:12px;background:var(--x-surface);box-shadow:0 18px 48px -12px rgba(14,26,46,.35);}",
P+".esx-more.open .esx-menu{display:block;}",
P+".esx-menu button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;padding:9px 10px;border-radius:8px;font-size:13px;font-weight:500;color:var(--x-text);cursor:pointer;}",
P+".esx-menu button i{font-size:17px;color:var(--x-muted);width:18px;text-align:center;}",
P+".esx-menu button:hover{background:var(--x-raise);}",
P+".esx-menu button[disabled]{opacity:.45;pointer-events:none;}",
P+".esx-menu small{display:block;font-size:11.5px;color:var(--x-muted);font-weight:400;margin-top:1px;}",
P+".esx-menu hr{border:0;border-top:1px solid var(--x-line);margin:6px 4px;}",
P+".esx-menu .esx-foot{padding:6px 10px 4px;font-size:11px;line-height:1.5;color:var(--x-muted);}",
P+".mp-switch{display:inline-flex;padding:3px;border:1px solid var(--x-line);border-radius:12px;background:var(--x-raise);}",
P+".mp-switch button{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:7px;padding:8px 15px;border-radius:9px;font-size:13px;font-weight:600;color:var(--x-muted);transition:background .15s,color .15s;}",
P+".mp-switch button.on{background:var(--x-surface);color:var(--x-text);box-shadow:0 1px 3px rgba(14,26,46,.14);}",
/* page */
P+".esx{display:flex;flex-direction:column;gap:16px;}",
P+".esx > div:empty{display:none;}",
P+".esx-hero{position:relative;overflow:hidden;display:flex;align-items:center;gap:16px;flex-wrap:nowrap;padding:10px 12px 10px 20px;min-height:60px;box-sizing:border-box;border-radius:14px;background:radial-gradient(120% 140% at 100% 0%,#1E3558 0%,#0F1E35 55%,#0B1729 100%);color:#fff;border:1px solid rgba(231,200,102,.18);}",
P+".esx-hero:after{display:none;content:'';position:absolute;inset:auto -60px -90px auto;width:260px;height:260px;border-radius:50%;background:radial-gradient(circle,rgba(212,175,55,.16),transparent 70%);pointer-events:none;}",
P+".esx-hero-txt{flex:1;min-width:0;display:flex;align-items:center;gap:14px;flex-wrap:wrap;row-gap:4px;}",
P+".esx-eyebrow{font-size:11px !important;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#E7C866 !important;padding:4px 10px;border-radius:20px;background:rgba(231,200,102,.12);border:1px solid rgba(231,200,102,.28);white-space:nowrap;}",
P+".esx-title{font-size:20px !important;line-height:1.2;font-weight:700;letter-spacing:-.01em;margin:0;color:#fff !important;white-space:nowrap;}",
P+".esx-sub{display:flex;align-items:center;gap:8px;font-size:13px !important;color:#C9D2E0 !important;white-space:nowrap;}",
P+".esx-dot{width:8px;height:8px;border-radius:50%;background:#7C879B;flex:0 0 8px;}",
P+".esx-dot.ok{background:#5FC184;box-shadow:0 0 0 4px rgba(95,193,132,.18);}",
P+".esx-dot.run{background:#E9B04F;box-shadow:0 0 0 4px rgba(233,176,79,.2);animation:esxPulse 1.2s infinite;}",
P+".esx-dot.bad{background:#F0787A;box-shadow:0 0 0 4px rgba(240,120,122,.2);}",
"@keyframes esxPulse{50%{opacity:.35;}}",
P+".esx-acts{display:flex;gap:8px;flex-wrap:nowrap;flex-shrink:0;position:relative;z-index:1;}",
P+".esx-btn{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:9px;height:46px;padding:0 20px;border-radius:12px;font-size:14px;font-weight:600;white-space:nowrap;transition:transform .12s,background .15s,box-shadow .15s;}",
P+".esx-btn i{font-size:18px;}",
P+".esx-btn.esx-gold{background:linear-gradient(180deg,#E7C866,#D4AF37);color:#1A1405;box-shadow:0 8px 22px -10px rgba(212,175,55,.8);}",
P+".esx-btn.esx-gold:hover{transform:translateY(-1px);box-shadow:0 12px 26px -10px rgba(212,175,55,.9);}",
P+".esx-btn.esx-ghost{background:rgba(255,255,255,.08);color:#fff;border:1px solid rgba(255,255,255,.2);}",
P+".esx-btn.esx-ghost:hover{background:rgba(255,255,255,.14);}",
P+".esx-btn[disabled]{opacity:.5;pointer-events:none;}",
P+".esx-prog{position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(255,255,255,.08);overflow:hidden;}",
P+".esx-prog:before{content:'';position:absolute;top:0;bottom:0;width:35%;background:linear-gradient(90deg,transparent,#E7C866,transparent);animation:esxSlide 1.6s infinite;}",
"@keyframes esxSlide{from{left:-35%;}to{left:100%;}}",
P+".esx-note{display:flex;align-items:center;gap:10px;padding:11px 16px;border-radius:12px;font-size:13px;color:var(--x-text-2);background:var(--x-gold-soft);border:1px solid var(--x-gold-line);}",
P+".esx-note i{font-size:17px;color:var(--x-gold);}",
P+".esx-note.bad{background:var(--x-red-soft);border-color:transparent;color:var(--x-red);} "+P+".esx-note.bad i{color:var(--x-red);}",
P+".esx-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid var(--x-line);border-radius:16px;background:var(--x-surface);box-shadow:var(--x-shadow);}",
P+".esx-stat{padding:16px 20px;border-left:1px solid var(--x-line);min-width:0;}",
P+".esx-stat:first-child{border-left:0;}",
P+".esx-stat-l{font-size:13px;font-weight:600;color:var(--x-muted);}",
P+".esx-stat-n{font-size:28px;font-weight:700;letter-spacing:-.02em;color:var(--x-text);margin-top:4px;font-variant-numeric:tabular-nums;line-height:1.1;}",
P+".esx-stat-s{font-size:12.5px;color:var(--x-muted);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}",
P+".esx-stat.bad .esx-stat-n{color:var(--x-red);} "+P+".esx-stat.bad{cursor:pointer;}",
P+".esx-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start;}",
P+".esx-col{display:flex;flex-direction:column;gap:16px;min-width:0;}",
P+".esx-card{border:1px solid var(--x-line);border-radius:16px;background:var(--x-surface);box-shadow:var(--x-shadow);padding:18px 20px;min-width:0;}",
P+".esx-ch{display:flex;align-items:center;gap:10px;margin-bottom:12px;}",
P+".esx-ch h3{margin:0;font-size:16px;font-weight:700;color:var(--x-text);letter-spacing:-.01em;}",
P+".esx-ch .esx-cnt{font-size:13px;font-weight:600;color:var(--x-muted);}",
P+".esx-ch .esx-sp{flex:1;}",
P+".esx-link{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;color:var(--x-gold);padding:6px 10px;border-radius:8px;}",
P+".esx-link:hover{background:var(--x-gold-soft);}",
P+".esx-row{display:flex;align-items:center;gap:14px;padding:11px 0;border-top:1px solid var(--x-line);}",
P+".esx-row:first-child{border-top:0;padding-top:2px;}",
P+".esx-av{width:38px;height:38px;flex:0 0 38px;border-radius:11px;display:flex;align-items:center;justify-content:center;background:var(--x-gold-soft);color:var(--x-gold-2,#9A7614);font-size:13px;font-weight:700;letter-spacing:.02em;}",
P+".esx-row.old .esx-av{background:var(--x-raise);color:var(--x-muted);}",
P+".esx-ri{flex:1;min-width:0;}",
P+".esx-rn{font-size:14.5px;font-weight:600;color:var(--x-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}",
P+".esx-rs{font-size:13px;color:var(--x-muted);margin-top:2px;}",
P+".esx-dl{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:7px;height:34px;padding:0 14px;border-radius:9px;border:1px solid var(--x-line-2);font-size:12.5px;font-weight:600;color:var(--x-text);background:var(--x-surface);}",
P+".esx-dl:hover{border-color:var(--x-gold);color:var(--x-gold);}",
P+".esx-dl i{font-size:16px;}",
P+".esx-dl[disabled]{opacity:.5;pointer-events:none;}",
P+".esx details{margin-top:6px;border-top:1px solid var(--x-line);}",
P+".esx summary{cursor:pointer;list-style:none;padding:12px 0 4px;font-size:12.5px;font-weight:600;color:var(--x-muted);display:flex;align-items:center;gap:6px;}",
P+".esx summary::-webkit-details-marker{display:none;}",
P+".esx summary:before{content:'\\203A';font-size:16px;transition:transform .15s;display:inline-block;}",
P+".esx details[open] summary:before{transform:rotate(90deg);}",
P+".esx-empty{padding:26px 16px;text-align:center;color:var(--x-muted);font-size:13px;}",
P+".esx-empty i{display:block;font-size:26px;margin-bottom:6px;opacity:.6;}",
P+".esx-tbl{max-height:460px;overflow:auto;margin:0 -20px -18px;border-top:1px solid var(--x-line);}",
P+".esx-tbl table{width:100%;border-collapse:collapse;font-size:14px;}",
P+".esx-tbl th{position:sticky;top:0;z-index:1;background:var(--x-surface-2);text-align:left;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--x-muted);padding:10px 12px;border-bottom:1px solid var(--x-line);}",
P+".esx-tbl td{font-size:14px !important;color:var(--x-text) !important;padding:11px 12px;border-bottom:1px solid var(--x-line);color:var(--x-text);vertical-align:top;}",
P+".esx-tbl th:first-child,"+P+".esx-tbl td:first-child{padding-left:20px;} "+P+".esx-tbl th:last-child,"+P+".esx-tbl td:last-child{padding-right:20px;}",
P+".esx-tbl tr:last-child td{border-bottom:0;}",
P+".esx-tbl tbody tr:hover td{background:var(--x-surface-2);}",
P+".esx-tbl td.q{width:54px;text-align:right;font-weight:700;font-variant-numeric:tabular-nums;}",
P+".esx-tbl td.mono{font-family:ui-monospace,Menlo,monospace;font-size:12px;white-space:nowrap;}",
P+".esx-tag{display:inline-block;padding:2px 9px;border-radius:20px;font-size:11.5px;font-weight:600;background:var(--x-red-soft);color:var(--x-red);}",
P+".esx-tag.amber{background:var(--x-amber-soft);color:var(--x-amber);}",
P+".esx-tabs{display:inline-flex;gap:4px;padding:3px;border-radius:10px;background:var(--x-raise);}",
P+".esx-tabs button{all:unset;cursor:pointer;padding:6px 12px;border-radius:8px;font-size:12.5px;font-weight:600;color:var(--x-muted);}",
P+".esx-tabs button.on{background:var(--x-surface);color:var(--x-text);box-shadow:0 1px 2px rgba(14,26,46,.12);}",
P+".esx-days{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px;}",
P+".esx-day{padding:12px 14px;border:1px solid var(--x-line);border-radius:12px;background:var(--x-surface-2);}",
P+".esx-day b{display:block;font-size:20px;font-weight:700;color:var(--x-text);font-variant-numeric:tabular-nums;}",
P+".esx-day span{font-size:13px;color:var(--x-muted);font-weight:600;}",
P+".esx-day.late{border-color:transparent;background:var(--x-red-soft);} "+P+".esx-day.late span,"+P+".esx-day.late b{color:var(--x-red);}",
P+".esx-modal{position:fixed;inset:0;z-index:3500;display:none;align-items:center;justify-content:center;background:rgba(7,12,21,.5);padding:16px;}",
P+".esx-modal.show{display:flex;}",
P+".esx-modal .esx-card{width:100%;max-width:420px;}",
P+".esx-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px;}",
P+".esx-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 6px 5px 11px;border-radius:20px;background:var(--x-raise);font-size:12.5px;font-weight:600;color:var(--x-text);}",
P+".esx-chip a{display:inline-flex;width:20px;height:20px;align-items:center;justify-content:center;border-radius:50%;color:var(--x-muted);text-decoration:none;}",
P+".esx-chip a:hover{background:var(--x-red-soft);color:var(--x-red);}",
/* console button styles override ours - force them (owner 8 Dec 2026: switch looked like 2 boxes, hero buttons lost colour) */
P+"#subtab-easyship{flex-wrap:nowrap !important;align-items:center !important;gap:10px !important;}",
P+"#subtab-easyship > *,"+P+"#mpCtl > *{flex-shrink:0;}",
P+"#subtab-easyship .subbtn,"+P+"#subtab-easyship .esx-date{height:38px !important;min-height:38px !important;box-sizing:border-box !important;margin:0 !important;}",
P+"#subtab-easyship .esx-more-btn{background:var(--x-surface) !important;color:var(--x-text) !important;border:1px solid var(--x-line-2) !important;border-radius:10px !important;padding:0 14px !important;display:inline-flex !important;align-items:center !important;gap:6px !important;font-weight:600 !important;}",
P+".mp-switch{height:38px;box-sizing:border-box;align-items:center;gap:2px;}",
P+".mp-switch button{all:unset !important;box-sizing:border-box !important;cursor:pointer !important;display:inline-flex !important;align-items:center !important;gap:7px !important;height:30px !important;padding:0 14px !important;border-radius:9px !important;font-size:13px !important;font-weight:600 !important;white-space:nowrap !important;color:var(--x-muted) !important;background:transparent !important;border:0 !important;box-shadow:none !important;}",
P+".mp-switch button.on{background:var(--x-surface) !important;color:var(--x-text) !important;box-shadow:0 1px 3px rgba(14,26,46,.16) !important;}",
P+".esx .esx-btn{all:unset !important;box-sizing:border-box !important;cursor:pointer !important;display:inline-flex !important;align-items:center !important;justify-content:center !important;gap:9px !important;height:38px !important;min-height:38px !important;padding:0 14px !important;border-radius:10px !important;font-size:13px !important;font-weight:600 !important;white-space:nowrap !important;}",
P+".esx .esx-btn.esx-gold{background:linear-gradient(180deg,#E7C866,#D4AF37) !important;color:#1A1405 !important;box-shadow:0 8px 22px -10px rgba(212,175,55,.8) !important;}",
P+".esx .esx-btn.esx-ghost{background:rgba(255,255,255,.08) !important;color:#fff !important;border:1px solid rgba(255,255,255,.22) !important;}",
P+".esx .esx-btn i{color:inherit !important;font-size:16px !important;}",
P+".esx .esx-btn[disabled]{opacity:.5 !important;}",
P+".esx .esx-dl{all:unset !important;box-sizing:border-box !important;cursor:pointer !important;display:inline-flex !important;align-items:center !important;gap:7px !important;height:34px !important;padding:0 14px !important;border-radius:9px !important;border:1px solid var(--x-line-2) !important;font-size:12.5px !important;font-weight:600 !important;color:var(--x-text) !important;background:var(--x-surface) !important;}",
P+".esx .esx-dl:hover{border-color:var(--x-gold) !important;color:var(--x-gold) !important;}",
P+".esx-tabs button{all:unset !important;cursor:pointer !important;padding:6px 12px !important;border-radius:8px !important;font-size:12.5px !important;font-weight:600 !important;color:var(--x-muted) !important;background:transparent !important;}",
P+".esx-tabs button.on{background:var(--x-surface) !important;color:var(--x-text) !important;box-shadow:0 1px 2px rgba(14,26,46,.12) !important;}",
P+".esx-menu button{all:unset !important;box-sizing:border-box !important;display:flex !important;align-items:center !important;gap:10px !important;width:100% !important;padding:9px 10px !important;border-radius:8px !important;font-size:13px !important;font-weight:500 !important;color:var(--x-text) !important;background:transparent !important;cursor:pointer !important;}",
P+".esx-menu button:hover{background:var(--x-raise) !important;}",
P+".esx-link{all:unset !important;cursor:pointer !important;display:inline-flex !important;align-items:center !important;gap:6px !important;font-size:12.5px !important;font-weight:600 !important;color:var(--x-gold) !important;padding:6px 10px !important;border-radius:8px !important;}",
P+".esx-why{display:inline-block;max-width:340px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:middle;padding:3px 10px;border-radius:20px;font-size:12px;font-weight:600;background:var(--x-red-soft);color:var(--x-red) !important;}",
P+".esx-why.amber{background:var(--x-amber-soft);color:var(--x-amber) !important;}",
P+".esx-acct{display:inline-block;white-space:nowrap;padding:2px 9px;border-radius:6px;font-size:12px;font-weight:600;background:var(--x-raise);color:var(--x-text-2) !important;}",
P+".esx-oid{font-family:ui-monospace,Menlo,monospace;font-size:13px;font-weight:600;white-space:nowrap;color:var(--x-text) !important;}",
P+".esx-cp{all:unset !important;cursor:pointer !important;margin-left:6px !important;color:var(--x-muted) !important;font-size:14px !important;vertical-align:middle;}",
P+".esx-cp:hover{color:var(--x-gold) !important;}",
P+".esx-sum{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px;}",
P+".esx-sum span{display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:10px;border:1px solid var(--x-line);background:var(--x-surface-2);font-size:12.5px;color:var(--x-text-2);}",
P+".esx-sum b{font-size:14px;color:var(--x-text);}",
P+"#subtab-easyship > .esx-up{flex:1 1 0 !important;min-width:0 !important;}",
P+".esx-up{flex:1;min-width:0;display:flex;align-items:center;gap:6px;overflow-x:auto;scrollbar-width:none;padding:0 6px;}",
P+".esx-up::-webkit-scrollbar{display:none;}",
P+".esx-up-l{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--x-muted) !important;white-space:nowrap;margin-right:2px;}",
P+".esx-upc{all:unset !important;box-sizing:border-box !important;cursor:pointer !important;display:inline-flex !important;align-items:center !important;gap:7px !important;height:38px !important;padding:0 10px !important;border-radius:10px !important;border:1px solid var(--x-line-2) !important;background:var(--x-surface) !important;white-space:nowrap !important;flex-shrink:0;}",
P+".esx-upc span{font-size:12px !important;font-weight:600 !important;color:var(--x-muted) !important;}",
P+".esx-upc b{font-size:15px !important;font-weight:700 !important;color:var(--x-text) !important;font-variant-numeric:tabular-nums;}",
P+".esx-upc:hover{border-color:var(--x-gold) !important;}",
P+".esx-upc.on{border-color:var(--x-gold) !important;background:var(--x-gold-soft) !important;}",
P+".esx-upc.late{background:var(--x-red-soft) !important;border-color:transparent !important;} "+P+".esx-upc.late span,"+P+".esx-upc.late b{color:var(--x-red) !important;}",
/* ===== premium SaaS toolbar (owner 8 Dec 2026) ===== */
P+"#subtab-easyship{background:var(--x-surface) !important;border:1px solid var(--x-line) !important;border-radius:16px !important;padding:6px !important;box-shadow:0 1px 2px rgba(14,26,46,.04),0 8px 24px -16px rgba(14,26,46,.18) !important;margin:0 0 16px !important;gap:8px !important;min-height:54px;box-sizing:border-box;}",
P+".mp-switch{height:42px !important;padding:4px !important;border:0 !important;border-radius:12px !important;background:var(--x-raise) !important;gap:2px !important;}",
P+".mp-switch button{height:34px !important;padding:0 14px !important;border-radius:9px !important;font-size:13px !important;}",
P+".mp-switch button i{font-size:16px !important;color:inherit !important;}",
P+".mp-switch button.on{background:var(--x-surface) !important;color:var(--x-text) !important;box-shadow:0 1px 2px rgba(14,26,46,.08),0 2px 8px -2px rgba(14,26,46,.14) !important;}",
P+".mp-switch button.on i{color:var(--x-gold) !important;}",
P+".mp-switch button:not(.on):hover{color:var(--x-text) !important;}",
P+"#subtab-easyship > .esx-up{position:relative;padding:0 6px 0 14px !important;margin-left:4px;gap:6px !important;}",
P+"#subtab-easyship > .esx-up:before{content:'';position:absolute;left:0;top:8px;bottom:8px;width:1px;background:var(--x-line);}",
P+".esx-up-l{font-size:10.5px !important;letter-spacing:.12em !important;color:var(--x-muted) !important;margin-right:6px !important;}",
P+".esx-upc{flex-direction:column !important;align-items:flex-start !important;justify-content:center !important;gap:1px !important;height:42px !important;min-width:84px;padding:0 12px !important;border-radius:11px !important;border:1px solid transparent !important;background:transparent !important;transition:background .15s,border-color .15s;}",
P+".esx-upc span{font-size:10.5px !important;font-weight:600 !important;letter-spacing:.02em !important;color:var(--x-muted) !important;line-height:1.1 !important;}",
P+".esx-upc b{font-size:16px !important;font-weight:700 !important;line-height:1.15 !important;color:var(--x-text) !important;}",
P+".esx-upc:hover{background:var(--x-raise) !important;border-color:transparent !important;}",
P+".esx-upc.on{background:var(--x-gold-soft) !important;border-color:var(--x-gold-line) !important;box-shadow:inset 0 -2px 0 var(--x-gold) !important;}",
P+".esx-upc.on span{color:var(--x-gold-2,#9A7614) !important;}",
P+".esx-upc.late{background:var(--x-red-soft) !important;}",
P+"#subtab-easyship .esx-date{height:42px !important;min-height:42px !important;gap:8px !important;padding:0 6px 0 12px !important;border:1px solid var(--x-line) !important;border-radius:11px !important;background:var(--x-surface-2) !important;}",
P+".esx-date i{font-size:17px !important;color:var(--x-gold) !important;}",
P+".esx-date span{font-size:10.5px !important;font-weight:700 !important;letter-spacing:.12em !important;color:var(--x-muted) !important;}",
P+".esx-date input{font-size:13.5px !important;font-weight:600 !important;width:128px !important;color:var(--x-text) !important;}",
P+"#subtab-easyship .esx-more-btn{width:42px !important;height:42px !important;min-height:42px !important;padding:0 !important;justify-content:center !important;border:1px solid var(--x-line) !important;border-radius:11px !important;background:var(--x-surface) !important;color:var(--x-text-2) !important;}",
P+"#subtab-easyship .esx-more-btn i{font-size:19px !important;}",
P+"#subtab-easyship .esx-more-btn:hover,"+P+".esx-more.open .esx-more-btn{background:var(--x-raise) !important;color:var(--x-text) !important;}",
P+"#subtab-easyship .es-btn-main,"+P+"#subtab-easyship .mp-btn-main{height:42px !important;min-height:42px !important;padding:0 18px 0 14px !important;border-radius:11px !important;display:inline-flex !important;align-items:center !important;gap:8px !important;font-size:13.5px !important;font-weight:600 !important;background:linear-gradient(180deg,#1B2F52,#0F1E35) !important;color:#fff !important;border:1px solid #0F1E35 !important;box-shadow:0 1px 0 rgba(255,255,255,.08) inset,0 6px 16px -8px rgba(15,30,53,.7) !important;}",
P+"#subtab-easyship .es-btn-main i,"+P+"#subtab-easyship .mp-btn-main i{color:#E7C866 !important;font-size:15px !important;}",
P+"#subtab-easyship .es-btn-main:hover,"+P+"#subtab-easyship .mp-btn-main:hover{filter:brightness(1.12);}",
P+"#subtab-easyship .es-btn-main[disabled],"+P+"#subtab-easyship .mp-btn-main[disabled]{opacity:.55 !important;}",
"@media (max-width:1500px){"+P+".esx-up-l{display:none;}}",
"@media (max-width:1100px){"+P+".esx-grid{grid-template-columns:1fr;}}",
"@media (max-width:720px){"+P+"#subtab-easyship{flex-wrap:wrap !important;} "+P+".mp-switch{width:100%;} "+P+".mp-switch button{flex:1;justify-content:center;padding:8px 6px;} "+P+".esx-stats{grid-template-columns:repeat(2,minmax(0,1fr));} "+P+".esx-stat:nth-child(3){border-left:0;} "+P+".esx-stat:nth-child(n+3){border-top:1px solid var(--x-line);} "+P+".esx-hero{flex-wrap:wrap;padding:14px;} "+P+".esx-acts{width:100%;} "+P+".esx .esx-btn{flex:1;} "+P+".esx-date input{width:120px;}}"
].join("\n");document.head.appendChild(st);})();

(function () {
  if (window.__aikmEasyShip) return; window.__aikmEasyShip = true;
  var REPO = "pransu49/oms-sync", WF = "easyship.yml", TK = "aikm_gh_sync_token";

  /* ---------- 1. sidebar item, top bar and page ---------- */
  function mount() {
    var bar = document.getElementById("mainTabbar"), content = document.querySelector(".app-content");
    if (!bar || !content || document.getElementById("tab-easyship")) return;
    var b = document.createElement("button");
    b.className = "tabbtn"; b.dataset.tab = "easyship";
    b.innerHTML = '<i class="ti ti-truck-loading tab-ic"></i>Easy Ship<span class="rtab-count" id="esSideCount" style="display:none"></span>';
    var after = bar.querySelector('[data-tab="selfship"]');
    after ? after.insertAdjacentElement("afterend", b) : bar.appendChild(b);

    var sub = document.createElement("div");
    sub.className = "subtabbar no-print"; sub.id = "subtab-easyship"; sub.style.display = "none";
    sub.innerHTML = '<span class="subtab-label">Amazon Easy Ship</span>' +
      '<div class="esx-up" id="esUpcoming" title="Easy Ship orders waiting in OMS New, by SLA date — click a date to pick it"></div>' +
      '<label class="esx-date" for="esDate"><i class="ti ti-calendar-event"></i><span>SLA</span><input type="date" id="esDate"></label>' +
      '<div class="esx-more"><button type="button" class="subbtn esx-more-btn" title="More: Preview, Rebuild labels, Test 1 order, Off days" aria-label="More"><i class="ti ti-dots"></i></button><div class="esx-menu">' +
        '<button type="button" id="esDryBtn"><i class="ti ti-eye"></i><span>Preview<small>See what would be packed — packs nothing</small></span></button>' +
        '<button type="button" id="esLabelsBtn"><i class="ti ti-refresh"></i><span>Rebuild labels<small>For orders already packed in OMS</small></span></button>' +
        '<button type="button" id="esTestBtn"><i class="ti ti-flask"></i><span>Test 1 order</span></button>' +
        '<hr><button type="button" id="esOffOpen"><i class="ti ti-calendar-off"></i><span>Off days</span></button>' +
        '<div class="esx-foot">Auto 11:30 AM, Mon–Sat, for the next working day · pickup 2–4 PM on the SLA date</div>' +
      '</div></div>' +
      '<button type="button" class="subbtn es-btn-main" id="esRunBtn"><i class="ti ti-player-play-filled"></i> Run now</button>';
    content.insertBefore(sub, content.firstChild);

    var p = document.createElement("div");
    p.id = "tab-easyship"; p.className = "tabpanel";
    p.innerHTML = '<div class="esx">' +
      '<section class="esx-hero"><div class="esx-hero-txt"><div class="esx-eyebrow" id="esEyebrow">Amazon Easy Ship</div>' +
        '<div class="esx-title" id="esTitle">Loading…</div><div class="esx-sub"><span class="esx-dot" id="esDot"></span><span id="esSub">Connecting…</span></div></div>' +
        '<div class="esx-acts"><button type="button" class="esx-btn esx-ghost" id="esPickPdfBtn" style="display:none !important;background:rgba(255,255,255,.08) !important;color:#fff !important;border:1px solid rgba(255,255,255,.28) !important;"><i class="ti ti-list-check"></i> Picklist PDF</button>' +
        '<button type="button" class="esx-btn esx-gold" id="esAllBtn" style="display:none !important;background:linear-gradient(180deg,#E7C866,#D4AF37) !important;color:#1A1405 !important;border:0 !important;"><i class="ti ti-download"></i> Download all labels</button></div>' +
        '<div class="esx-prog" id="esProg" style="display:none"></div></section>' +
      '<div id="esNote"></div>' +
      '<div class="esx-stats" id="esStats"></div>' +
      '<section class="esx-card" id="esIssues" style="display:none"></section>' +
      '<div class="esx-grid"><div class="esx-col">' +
        '<section class="esx-card"><div class="esx-ch"><h3>Labels</h3><span class="esx-cnt" id="esLabelsFor"></span></div><div id="esLabels"></div></section>' +
      '</div><div class="esx-col">' +
        '<section class="esx-card"><div class="esx-ch"><h3>Picklist</h3><span class="esx-cnt" id="esPickCount"></span></div><div id="esPick"></div></section>' +
      "</div></div></div>" +
      '<div class="esx-modal" id="esOffModal"><section class="esx-card"><div class="esx-ch"><h3>Off days</h3><span class="esx-sp"></span><button type="button" class="esx-link" id="esOffClose"><i class="ti ti-x"></i></button></div>' +
        '<div class="esx-rs" style="margin-bottom:12px">No auto-run and no pickup on these dates. Sundays are always off.</div>' +
        '<div style="display:flex;gap:8px;"><input type="date" id="esOffInput" style="flex:1;"><button type="button" class="esx-dl" id="esOffAdd"><i class="ti ti-plus"></i> Add</button></div>' +
        '<div id="esOffList" class="esx-chips"></div><div class="esx-rs" id="esNextWork" style="margin-top:12px;"></div></section></div>';
    content.appendChild(p);

    var di = document.getElementById("esDate"); di.value = today(); di.min = today();
    di.addEventListener("change", function () { di.dataset.touched = "1"; });
    function pick() { return di.value || today(); }
    $("esRunBtn").addEventListener("click", function () { var d = pick(); runNow({ dry_run: "false", limit: "0", sla_date: d }, "Pack ALL Easy Ship orders with SLA " + nice(d) + (d === today() ? " (plus overdue)" : "") + "?\nPickup: " + nice(d < today() ? today() : d) + ", 2:00–4:00 PM."); });
    $("esTestBtn").addEventListener("click", function () { var d = pick(); runNow({ dry_run: "false", limit: "1", sla_date: d }, "Pack just 1 Easy Ship order with SLA " + nice(d) + " as a test?"); });
    $("esLabelsBtn").addEventListener("click", function () { runNow({ dry_run: "false", limit: "0", sla_date: pick(), collect: "true" }); });
    $("esDryBtn").addEventListener("click", function () { runNow({ dry_run: "true", limit: "0", sla_date: pick() }); });
    $("esOffOpen").addEventListener("click", function () { listenOff(); renderOff(); $("esOffModal").classList.add("show"); });
    $("esOffClose").addEventListener("click", function () { $("esOffModal").classList.remove("show"); });
    $("esOffModal").addEventListener("click", function (e) { if (e.target === this) this.classList.remove("show"); });
    deepLink();
  }
  mount(); document.addEventListener("DOMContentLoaded", mount);

  /* direct link: /pages/console?tab=easyship or ?tab=meesho opens this page */
  function deepLink() {
    var q = ""; try { q = (new URLSearchParams(location.search).get("tab") || "").toLowerCase(); } catch (e) {}
    if (!/^(easyship|easy-ship|meesho|snapdeal)$/.test(q)) return;
    try { localStorage.setItem("aikm_es_mode", /meesho|snapdeal/.test(q) ? "meesho" : "amazon"); } catch (e) {}
    var n = 0, t = setInterval(function () { var b = document.querySelector('.tabbtn[data-tab="easyship"]'); if (b && document.readyState !== "loading") { b.click(); clearInterval(t); } if (++n > 40) clearInterval(t); }, 300);
  }

  document.addEventListener("click", function (e) {
    var c = e.target.closest("[data-esx-sla]"); if (!c) return;
    var di = $("esDate"); di.value = c.dataset.esxSla; di.dataset.touched = "1";
    document.querySelectorAll(".esx-upc").forEach(function (x) { x.classList.toggle("on", x === c); });
  });
  /* "More" menus (also used by the Meesho page) */
  document.addEventListener("click", function (e) {
    var btn = e.target.closest(".esx-more-btn"), box = btn && btn.parentNode;
    document.querySelectorAll(".esx-more.open").forEach(function (m) { if (m !== box) m.classList.remove("open"); });
    if (!btn) return;
    var open = box.classList.toggle("open");
    if (open) { var r = btn.getBoundingClientRect(), m = box.querySelector(".esx-menu"); m.style.top = (r.bottom + 6) + "px"; m.style.right = Math.max(8, window.innerWidth - r.right) + "px"; }
  });
  window.addEventListener("scroll", function () { document.querySelectorAll(".esx-more.open").forEach(function (m) { m.classList.remove("open"); }); }, true);

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function today() { return new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10); }
  function addDays(iso, n) { var d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  var offList = [], offUnsub = null;
  function offDays() { return offList.slice().sort(); }
  function listenOff() {
    if (offUnsub || !mainDb()) return;
    offUnsub = mainDb().collection("aikm_admin").doc("easyShipSettings").onSnapshot(function (d) { offList = (d.exists && d.data().offDays) || []; renderOff(); if (data) render(); }, function () {});
  }
  function isWorking(iso) { return new Date(iso + "T00:00:00Z").getUTCDay() !== 0 && offDays().indexOf(iso) < 0; }
  function nextWorking(iso) { var d = addDays(iso, 1); for (var i = 0; i < 30 && !isWorking(d); i++) d = addDays(d, 1); return d; }
  function renderOff() {
    var el = $("esOffList"); if (!el) return;
    var od = offDays().filter(function (d) { return d >= today(); });
    el.innerHTML = od.length ? od.map(function (d) { return '<span class="esx-chip">' + day(d) + ' <a href="#" data-es-off-del="' + d + '" title="Remove">×</a></span>'; }).join("") : '<span class="esx-rs">No extra off days.</span>';
    $("esNextWork").innerHTML = "Next auto-run packs <b>SLA " + day(nextWorking(today())) + "</b>" + (isWorking(today()) ? "" : " · today is off, no run today");
  }
  async function saveOff(list) {
    if (!mainDb()) return toast("Still connecting — try again.", true);
    try { await mainDb().collection("aikm_admin").doc("easyShipSettings").set({ offDays: list, updatedAt: new Date().toISOString() }, { merge: true }); toast("Off days saved."); } catch (e) { toast("Could not save: " + e.message, true); }
  }
  document.addEventListener("click", function (e) {
    if (e.target.closest("#esOffAdd")) {
      var v = $("esOffInput").value; if (!v) return toast("Pick a date first.", true);
      var l = offDays(); if (l.indexOf(v) < 0) l.push(v);
      saveOff(l.filter(function (d) { return d >= addDays(today(), -30); })); $("esOffInput").value = "";
    }
    var del = e.target.closest("[data-es-off-del]");
    if (del) { e.preventDefault(); saveOff(offDays().filter(function (d) { return d !== del.dataset.esOffDel; })); }
  });
  function nice(iso) { if (!iso) return "–"; var d = new Date(iso + "T00:00:00Z"); return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }); }
  function day(iso) { if (!iso) return "–"; return new Date(iso + "T00:00:00Z").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }); }
  function when(ts) { if (!ts) return ""; var d = new Date(ts); return d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }); }
  function toast(msg, warn) {
    var t = document.createElement("div"); t.className = "mh-toast" + (warn ? " warn" : ""); t.textContent = msg;
    document.body.appendChild(t); requestAnimationFrame(function () { t.classList.add("show"); });
    setTimeout(function () { t.classList.remove("show"); setTimeout(function () { t.remove(); }, 300); }, 4500);
  }
  function pname(s) { s = String(s || ""); var k = s.indexOf(" - "); return k > 0 ? s.slice(k + 3) : s; }
  function initials(a) { var w = String(a || "").replace(/[^A-Za-z ]/g, " ").trim().split(/\s+/); return ((w[0] || "?")[0] + ((w[1] || "")[0] || "")).toUpperCase(); }
  function kb(n) { return n > 1024 ? (n / 1024).toFixed(1) + " MB" : n + " KB"; }

  /* shared look, also used by meesho-tab.js through window.aikmEsx */
  function tbl(head, rows) {
    return '<div class="esx-tbl"><table><thead><tr>' + head.map(function (h) { return "<th" + (h === "Qty" ? ' style="text-align:right"' : "") + ">" + h + "</th>"; }).join("") + "</tr></thead><tbody>" + rows.join("") + "</tbody></table></div>";
  }
  function empty(icon, txt) { return '<div class="esx-empty"><i class="ti ' + icon + '"></i>' + txt + "</div>"; }
  function stat(label, n, sub, bad, jump) { return '<div class="esx-stat' + (bad ? " bad" : "") + '"' + (jump ? ' data-esx-jump="' + jump + '"' : "") + '><div class="esx-stat-l">' + label + '</div><div class="esx-stat-n">' + n + '</div><div class="esx-stat-s">' + (sub || "&nbsp;") + "</div></div>"; }
  function labelRow(acc, pages, size, extra, attrs, old) {
    return '<div class="esx-row' + (old ? " old" : "") + '"><div class="esx-av">' + initials(acc) + '</div><div class="esx-ri"><div class="esx-rn">' + esc(acc) + '</div><div class="esx-rs">' +
      pages + " labels" + (size ? " · " + kb(size) : "") + (extra || "") + '</div></div><button type="button" class="esx-dl" ' + attrs + '><i class="ti ti-download"></i>' + (old ? "" : " PDF") + "</button></div>";
  }
  function pickTable(pk) {
    var rows = pk.slice().sort(function (a, b) { return b.qty - a.qty || pname(a.sku).localeCompare(pname(b.sku)); });
    return tbl(["Qty", "Product"], rows.map(function (x) { return '<tr><td class="q">' + x.qty + "</td><td>" + esc(pname(x.sku)) + "</td></tr>"; }));
  }
  function why(r) {
    r = String(r || "").replace(/\\n/g, " ").replace(/\s+/g, " ").trim();
    if (/502|bad gateway|could not be satisfied|cloudfront/i.test(r)) return "OMS server busy — run again";
    if (/no label after/i.test(r)) return "No label after 15 min — check in OMS";
    if (/timeslot/i.test(r)) return "Amazon pickup slot not available";
    if (/box size|weight|dead_weight|dimension/i.test(r)) return "Box size / weight missing in OMS";
    return r.length > 70 ? r.slice(0, 67) + "…" : r;
  }
  function oidCell(id) { return '<td><span class="esx-oid">' + esc(id) + '</span><button type="button" class="esx-cp" title="Copy" data-esx-copy="' + esc(id) + '"><i class="ti ti-copy"></i></button></td>'; }
  function whyCell(r, amber) { return '<td><span class="esx-why' + (amber ? " amber" : "") + '" title="' + esc(String(r || "").replace(/\\n/g, " ")) + '">' + esc(why(r)) + "</span></td>"; }
  function acctCell(a) { return '<td><span class="esx-acct">' + esc(a) + "</span></td>"; }
  document.addEventListener("click", function (e) {
    var c = e.target.closest("[data-esx-copy],[data-esx-copyall]"); if (!c) return;
    var t = c.getAttribute("data-esx-copy") || c.getAttribute("data-esx-copyall") || "";
    try { navigator.clipboard.writeText(t).then(function () { toast(t.split("\n").length + " order ID" + (t.indexOf("\n") > 0 ? "s" : "") + " copied."); }); } catch (x) {}
  });
  /* "Needs attention" card: groups = [{key,label,rows:[...], head:[...], row:fn}] */
  var issueTab = {};
  function issues(elId, groups) {
    var el = $(elId); if (!el) return;
    var g = groups.filter(function (x) { return x.rows.length; });
    if (!g.length) { el.style.display = "none"; el.innerHTML = ""; return; }
    var on = issueTab[elId]; if (!g.some(function (x) { return x.key === on; })) on = g[0].key; issueTab[elId] = on;
    var cur = g.filter(function (x) { return x.key === on; })[0], n = g.reduce(function (a, x) { return a + x.rows.length; }, 0);
    el.style.display = "";
    var cnt = {}; cur.rows.forEach(function (r) { var w = why(r.reason); cnt[w] = (cnt[w] || 0) + 1; });
    var sum = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).map(function (w) { return "<span><b>" + cnt[w] + "</b>" + esc(w) + "</span>"; }).join("");
    el.innerHTML = '<div class="esx-ch"><h3>Needs attention</h3><span class="esx-cnt">' + n + ' orders</span><span class="esx-sp"></span><div class="esx-tabs">' +
      g.map(function (x) { return '<button type="button" data-esx-it="' + elId + "|" + x.key + '" class="' + (x.key === on ? "on" : "") + '">' + x.label + " · " + x.rows.length + "</button>"; }).join("") + "</div>" +
      '<button type="button" class="esx-dl" data-esx-copyall="' + esc(cur.rows.map(function (r) { return r.orderId; }).join("\n")) + '"><i class="ti ti-copy"></i> Copy IDs</button></div>' +
      (cur.hint ? '<div class="esx-rs" style="margin:-4px 0 10px">' + cur.hint + "</div>" : "") + '<div class="esx-sum">' + sum + "</div>" + tbl(cur.head, cur.rows.map(cur.row));
    el._groups = groups;
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-esx-it]"); if (t) { var p = t.dataset.esxIt.split("|"); issueTab[p[0]] = p[1]; var el = $(p[0]); if (el && el._groups) issues(p[0], el._groups); return; }
    var j = e.target.closest("[data-esx-jump]"); if (j) { var c = $(j.dataset.esxJump); if (c && c.style.display !== "none") c.scrollIntoView({ behavior: "smooth", block: "start" }); }
  });
  function hero(pfx, o) {
    $(pfx + "Eyebrow").textContent = o.eyebrow; $(pfx + "Title").textContent = o.title; $(pfx + "Sub").textContent = o.sub;
    $(pfx + "Dot").className = "esx-dot " + (o.state || ""); $(pfx + "Prog").style.display = o.state === "run" ? "" : "none";
  }
  window.aikmEsx = { oidCell: oidCell, whyCell: whyCell, acctCell: acctCell, tbl: tbl, empty: empty, stat: stat, labelRow: labelRow, pickTable: pickTable, issues: issues, hero: hero, pname: pname, day: day, when: when, esc: esc };

  /* ---------- 2. live data (reads only while this page is open) ---------- */
  var unsub = null, data = null, esDb = null;
  // Easy Ship data lives in the "aikm-oms-sync" Firebase project (its own free quota)
  var OMS_CFG = { apiKey: "AIzaSyCKvAQr48JeVTJzvwcCg0YBNf7SBdaCVsk", authDomain: "aikm-oms-sync.firebaseapp.com", projectId: "aikm-oms-sync",
    storageBucket: "aikm-oms-sync.firebasestorage.app", messagingSenderId: "464184383750", appId: "1:464184383750:web:4fb422b90e519a87d76687" };
  function db() {
    if (esDb) return esDb;
    if (typeof firebase === "undefined" || !firebase.initializeApp || !firebase.firestore) return null;
    try { var app = (firebase.apps || []).filter(function (a) { return a.name === "omsSync" || (a.options && a.options.projectId === "aikm-oms-sync"); })[0] || firebase.initializeApp(OMS_CFG, "omsSync"); esDb = app.firestore(); } catch (e) { return null; }
    return esDb;
  }
  function mainDb() { return typeof fbDb !== "undefined" && fbDb ? fbDb : null; }
  function listen() {
    if (unsub || !db()) return;
    unsub = db().collection("aikm_admin").doc("easyShip").onSnapshot(function (d) { data = d.exists ? d.data() : {}; render(); }, function () { hero("es", { eyebrow: "Amazon Easy Ship", title: "Could not load", sub: "Could not read Easy Ship data — refresh the page", state: "bad" }); });
  }
  function stop() { if (unsub) { unsub(); unsub = null; } if (offUnsub) { offUnsub(); offUnsub = null; } }
  document.addEventListener("click", function (e) {
    var t = e.target.closest(".tabbtn[data-tab]"); if (!t) return;
    if (t.dataset.tab === "easyship") {
      // switch to this tab ourselves (the console binds its tab buttons before this script loads)
      document.querySelectorAll(".tabbtn").forEach(function (x) { x.classList.toggle("active", x.dataset.tab === "easyship"); });
      document.querySelectorAll(".tabpanel").forEach(function (x) { x.classList.toggle("active", x.id === "tab-easyship"); });
      document.querySelectorAll(".subtabbar").forEach(function (x) { x.style.display = x.id === "subtab-easyship" ? "flex" : "none"; });
      document.body.classList.remove("sidebar-open"); var bd = document.getElementById("appSidebarBackdrop"); if (bd) bd.classList.remove("show");
      var w = setInterval(function () { if (db()) { clearInterval(w); listen(); } }, 500); listen();
    }
    else stop();
  });
  document.addEventListener("visibilitychange", function () {
    var open = document.querySelector('.tabbtn.active[data-tab="easyship"]');
    if (document.hidden) stop(); else if (open) listen();
  });

  function render() {
    if (!$("tab-easyship") || !data) return;
    var live = data.live || {}, last = data.last || null, dry = data.lastDry || null;
    listenOff();
    var di = $("esDate"); if (di && !di.dataset.touched) di.value = nextWorking(today());
    var running = live.state === "running" && Date.now() - new Date(live.updatedAt).getTime() < 12 * 60000;
    ["esRunBtn", "esTestBtn", "esDryBtn", "esLabelsBtn"].forEach(function (id) { if ($(id)) $(id).disabled = running; });
    var showDry = dry && (!last || dry.finishedAt > last.finishedAt);
    var cur = showDry ? dry : last;

    // hero = labels of the last real run
    var lf = (last && last.labelFiles) || {}, accs = Object.keys(lf);
    var nLab = accs.reduce(function (a, k) { return a + (lf[k].pages || 0); }, 0);
    var pk = (last && last.picklist) || [], units = pk.reduce(function (a, x) { return a + x.qty; }, 0);
    var trig = last ? (last.trigger === "schedule" ? "auto 11:30 AM" : "started by hand") : "";
    hero("es", {
      eyebrow: last ? "SLA " + day(last.target) + "  ·  Pickup 2–4 PM" : "Amazon Easy Ship",
      title: running ? "Packing orders…" : nLab ? nLab + " labels ready" : "No labels yet",
      sub: running ? (live.step || "Working") : live.state === "failed" ? "Last run failed — " + (live.step || "") : last ? "Packed " + when(last.finishedAt) + " · " + trig : "Pick the SLA date and tap Run now",
      state: running ? "run" : live.state === "failed" ? "bad" : last ? "ok" : ""
    });
    $("esAllBtn").style.setProperty("display", (nLab && !running) ? "inline-flex" : "none", "important");
    $("esPickPdfBtn").style.setProperty("display", (pk.length && !running) ? "inline-flex" : "none", "important");

    $("esNote").innerHTML = showDry ? '<div class="esx-note"><i class="ti ti-eye"></i><span><b>Preview</b> (nothing packed) · ' + (dry.preview || []).length + " orders ready for SLA " + day(dry.target) + " · " + when(dry.finishedAt) + "</span></div>" : "";

    // stats
    var failed = (cur && cur.failed) || [], check = (cur && cur.check) || [], skip = (cur && cur.skipped) || [];
    var att = failed.length + check.length + skip.length;
    var up = (cur && cur.upcoming) || {}, nxt = nextWorking(today()), nx = up[nxt] || { total: 0 };
    $("esStats").innerHTML =
      stat(showDry ? "Ready to pack" : "Orders packed", cur ? (showDry ? (cur.preview || []).length : cur.packed || 0) : "–", cur ? (showDry ? "preview" : "of " + (cur.found || 0) + " due") : "") +
      stat("Units to pick", last ? units : "–", last ? pk.length + " products" : "") +
      stat("Needs attention", cur ? att : "–", att ? "tap to see" : cur ? "all clear" : "", att > 0, att ? "esIssues" : "") +
      stat("Due " + nice(nxt), cur ? nx.total : "–", "next working day");
    var sc = $("esSideCount"); if (sc) { sc.textContent = failed.length + check.length; sc.style.display = failed.length + check.length ? "" : "none"; }

    issues("esIssues", [
      { key: "f", label: "Not packed", rows: failed, hint: "Fix in OMS Guru, then Run now again.", head: ["Order", "Account", "Product", "Reason"],
        row: function (f) { return "<tr>" + oidCell(f.orderId) + acctCell(f.account) + "<td>" + esc(pname(f.sku)) + "</td>" + whyCell(f.reason) + "</tr>"; } },
      { key: "s", label: "Bulky COD", rows: skip, hint: "COD orders over 4 units or 3 kg — ship these yourself.", head: ["Order", "Account", "Product", "Why"],
        row: function (f) { return "<tr>" + oidCell(f.orderId) + acctCell(f.account) + "<td>" + esc(pname(f.sku)) + "</td>" + whyCell(f.reason, 1) + "</tr>"; } },
      { key: "c", label: "Check", rows: check, hint: "Could not tell if these are Easy Ship — check in OMS.", head: ["Order", "Account", "SLA", "Reason"],
        row: function (f) { return "<tr>" + oidCell(f.orderId) + acctCell(f.account) + "<td>" + nice(f.sla) + "</td>" + whyCell(f.reason, 1) + "</tr>"; } }
    ]);

    // labels
    $("esLabelsFor").textContent = last ? "SLA " + nice(last.target) : "";
    var h = accs.map(function (a) { return labelRow(a, lf[a].pages, lf[a].sizeKB, "", 'data-es-dl="' + esc(a) + '"'); }).join("");
    var old = "", oldN = 0;
    (data.history || []).slice(1).forEach(function (r) {
      Object.keys(r.labelFiles || {}).forEach(function (a) { oldN++; old += labelRow(a, r.labelFiles[a].pages, 0, " · SLA " + nice(r.target), 'data-es-dl="' + esc(a) + '" data-es-run="' + esc(r.runId) + '"', true); });
    });
    $("esLabels").innerHTML = (h || empty("ti-file-off", "No labels yet")) + (oldN ? "<details><summary>Earlier runs · " + oldN + " files</summary>" + old + "</details>" : "");

    // picklist
    $("esPickCount").textContent = pk.length ? units + " units · " + pk.length + " products" : "";
    $("esPick").innerHTML = pk.length ? pickTable(pk) : empty("ti-list-check", "Shows after orders are packed");

    // coming up
    var days = Object.keys(up).filter(function (k) { return k !== "unknown"; }).sort().slice(0, 6);
    $("esUpcoming").innerHTML = days.length ? '<span class="esx-up-l">Coming up</span>' + days.map(function (k) {
      return '<button type="button" class="esx-upc' + (k < today() ? " late" : "") + ($("esDate").value === k ? " on" : "") + '" data-esx-sla="' + k + '"><span>' + (k < today() ? "Overdue " + nice(k) : k === today() ? "Today" : day(k).replace(",", "")) + "</span><b>" + up[k].total + "</b></button>";
    }).join("") : "";
  }

  /* ---------- 3. download a label PDF (stored in parts) ---------- */
  document.addEventListener("click", async function (e) {
    var btn = e.target.closest("[data-es-dl]"); if (!btn || !db()) return;
    var acc = btn.dataset.esDl, runId = btn.dataset.esRun;
    var src = runId ? (data.history || []).filter(function (h) { return h.runId === runId; })[0] : data.last;
    var f = src && src.labelFiles && src.labelFiles[acc]; if (!f) return;
    var old = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<i class="ti ti-loader"></i>';
    try {
      var parts = await Promise.all(f.docIds.map(function (id) { return db().collection("aikm_admin").doc("easyShip").collection("labels").doc(id).get(); }));
      var bytes = parts.map(function (d) { var b = d.get("data"); return b && b.toUint8Array ? b.toUint8Array() : new Uint8Array(0); });
      saveBlob(new Blob(bytes, { type: "application/pdf" }), f.fileName || ("EasyShip_" + acc + ".pdf"));
    } catch (err) { toast("Download failed: " + err.message, true); }
    btn.disabled = false; btn.innerHTML = old;
  });

  /* ---------- 3b. one PDF with every account's labels ---------- */
  var libs = {};
  function loadLib(url, test) {
    if (test()) return Promise.resolve();
    if (libs[url]) return libs[url];
    libs[url] = new Promise(function (res, rej) { var sc = document.createElement("script"); sc.src = url; sc.onload = function () { res(); }; sc.onerror = function () { delete libs[url]; rej(new Error("could not load " + url)); }; document.head.appendChild(sc); });
    return libs[url];
  }
  async function labelBytes(f) {
    var parts = await Promise.all(f.docIds.map(function (id) { return db().collection("aikm_admin").doc("easyShip").collection("labels").doc(id).get(); }));
    var arrs = parts.map(function (d) { var b = d.get("data"); return b && b.toUint8Array ? b.toUint8Array() : new Uint8Array(0); });
    var n = arrs.reduce(function (a, x) { return a + x.length; }, 0), out = new Uint8Array(n), o = 0;
    arrs.forEach(function (x) { out.set(x, o); o += x.length; });
    return out;
  }
  function saveBlob(blob, name) {
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  document.addEventListener("click", async function (e) {
    var btn = e.target.closest("#esAllBtn"); if (!btn || !db() || !data.last) return;
    var lf = data.last.labelFiles || {}, accs = Object.keys(lf); if (!accs.length) return;
    var old = btn.innerHTML; btn.disabled = true;
    try {
      btn.innerHTML = '<i class="ti ti-loader"></i> Loading…';
      await loadLib("https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js", function () { return window.PDFLib; });
      var out = await PDFLib.PDFDocument.create(), pages = 0;
      for (var i = 0; i < accs.length; i++) {
        btn.innerHTML = '<i class="ti ti-loader"></i> ' + (i + 1) + " of " + accs.length + "…";
        var src = await PDFLib.PDFDocument.load(await labelBytes(lf[accs[i]]), { ignoreEncryption: true });
        var cp = await out.copyPages(src, src.getPageIndices());
        cp.forEach(function (pg) { out.addPage(pg); }); pages += cp.length;
      }
      btn.innerHTML = '<i class="ti ti-loader"></i> Saving…';
      var bytes = await out.save({ useObjectStreams: true });
      saveBlob(new Blob([bytes], { type: "application/pdf" }), "EasyShip_ALL_SLA-" + (data.last.target || today()) + ".pdf");
      toast(pages + " labels in one PDF.");
    } catch (err) { toast("Download failed: " + err.message, true); }
    btn.disabled = false; btn.innerHTML = old;
  });

  /* ---------- 3c. premium compact A4 picklist PDF (also used by the Meesho page: window.aikmPicklistPdf) ---------- */
  async function picklistPdf(o) {
    await loadLib("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js", function () { return window.jspdf; });
    await loadLib("https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js", function () { return window.jspdf && window.jspdf.jsPDF && window.jspdf.jsPDF.API && window.jspdf.jsPDF.API.autoTable; });
    var NAVY = [14, 26, 46], GOLD = [201, 162, 74], CREAM = [250, 246, 236], INK = [20, 33, 58], MUTE = [107, 115, 133];
    var doc = new jspdf.jsPDF({ unit: "mm", format: "a4", compress: true }), W = 210, M = 10;
    var pk = o.pk.slice(), units = pk.reduce(function (a, x) { return a + x.qty; }, 0), lf = o.accounts || {};
    var gen = new Date().toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });
    pk.sort(function (a, b) { return pname(a.sku).localeCompare(pname(b.sku)); }); // shelf order
    var rows = pk.map(function (x, i) { return [i + 1, pname(x.sku), x.qty, ""]; });
    function header() {
      doc.setFillColor.apply(doc, NAVY); doc.rect(0, 0, W, 22, "F");
      doc.setFillColor.apply(doc, GOLD); doc.rect(0, 22, W, 0.8, "F");
      doc.setTextColor.apply(doc, GOLD); doc.setFont("helvetica", "bold"); doc.setFontSize(12.5);
      doc.text("AIKM PHARMA PRIVATE LIMITED", M, 10);
      doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "normal"); doc.setFontSize(8.5);
      doc.text(o.title + "  ·  Picklist", M, 16);
      doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor.apply(doc, GOLD);
      doc.text(o.dateLabel, W - M, 10, { align: "right" });
      doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(220, 224, 232);
      doc.text((o.pickup ? o.pickup + "  ·  " : "") + "Generated " + gen, W - M, 16, { align: "right" });
    }
    header();
    var y = 27, boxes = [["PRODUCTS", String(pk.length)], ["UNITS", String(units)], ["ORDERS", String(o.orders || 0)]], bw = 30;
    boxes.forEach(function (b, i) {
      var x = M + i * (bw + 3);
      doc.setFillColor.apply(doc, CREAM); doc.setDrawColor.apply(doc, GOLD); doc.setLineWidth(0.25); doc.roundedRect(x, y, bw, 12, 1.5, 1.5, "FD");
      doc.setFontSize(6.5); doc.setTextColor.apply(doc, MUTE); doc.setFont("helvetica", "bold"); doc.text(b[0], x + 3, y + 4.2);
      doc.setFontSize(12); doc.setTextColor.apply(doc, INK); doc.text(b[1], x + 3, y + 10);
    });
    var lx = M + 3 * (bw + 3) + 4;
    doc.setFontSize(7.5); doc.setTextColor.apply(doc, MUTE); doc.setFont("helvetica", "bold"); doc.text("LABELS BY ACCOUNT", lx, y + 3.4);
    doc.setFont("helvetica", "normal"); doc.setTextColor.apply(doc, INK);
    Object.keys(lf).forEach(function (a, i) { doc.text(a + "  " + lf[a], lx + (i % 2) * 52, y + 7.6 + Math.floor(i / 2) * 3.6); });
    doc.autoTable({
      startY: y + 16 + Math.max(0, Math.ceil(Object.keys(lf).length / 2) - 2) * 3.6, margin: { left: M, right: M, top: 26, bottom: 12 },
      head: [["#", "Product", "Qty", "Picked"]], body: rows,
      theme: "plain", styles: { font: "helvetica", fontSize: 7.6, cellPadding: { top: 0.85, bottom: 0.85, left: 1.6, right: 1.6 }, textColor: INK, lineColor: [230, 224, 210], lineWidth: { bottom: 0.15 }, overflow: "ellipsize" },
      headStyles: { fillColor: NAVY, textColor: GOLD, fontStyle: "bold", fontSize: 7, cellPadding: { top: 2, bottom: 2, left: 1.6, right: 1.6 } },
      alternateRowStyles: { fillColor: [252, 250, 245] },
      columnStyles: { 0: { cellWidth: 8, halign: "right", textColor: MUTE }, 1: { cellWidth: 154 }, 2: { cellWidth: 14, halign: "right", fontStyle: "bold", fontSize: 8.6 }, 3: { cellWidth: 14, halign: "center" } },
      didDrawCell: function (d) { if (d.section === "body" && d.column.index === 3) { doc.setDrawColor.apply(doc, MUTE); doc.setLineWidth(0.25); doc.rect(d.cell.x + d.cell.width / 2 - 1.6, d.cell.y + d.cell.height / 2 - 1.6, 3.2, 3.2); } },
      didDrawPage: function (d) { if (d.pageNumber > 1) header(); }
    });
    var fy = doc.lastAutoTable.finalY + 4;
    if (fy < 285) { doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor.apply(doc, INK); doc.text("Total units: " + units, W - M, fy, { align: "right" }); }
    var n = doc.getNumberOfPages();
    for (var i = 1; i <= n; i++) {
      doc.setPage(i); doc.setFontSize(6.8); doc.setTextColor.apply(doc, MUTE); doc.setFont("helvetica", "normal");
      doc.text("Picked by ____________________     Checked by ____________________", M, 292);
      doc.text("Page " + i + " of " + n, W - M, 292, { align: "right" });
    }
    doc.save(o.file);
  }
  window.aikmPicklistPdf = picklistPdf;
  document.addEventListener("click", async function (e) {
    var btn = e.target.closest("#esPickPdfBtn"); if (!btn || !data.last) return;
    var L = data.last, pk = L.picklist || []; if (!pk.length) return;
    var acc = {}; Object.keys(L.labelFiles || {}).forEach(function (a) { acc[a] = L.labelFiles[a].pages; });
    var old = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<i class="ti ti-loader"></i> Building…';
    try { await picklistPdf({ title: "Amazon Easy Ship", dateLabel: "SLA " + nice(L.target), pickup: "Pickup 2:00–4:00 PM", pk: pk, orders: L.packed, accounts: acc, file: "Picklist_EasyShip_SLA-" + (L.target || today()) + ".pdf" }); }
    catch (err) { toast("Picklist PDF failed: " + err.message, true); }
    btn.disabled = false; btn.innerHTML = old;
  });

  /* ---------- 4. Run now (same shared GitHub token as the other Sync-now buttons) ---------- */
  async function getToken() {
    var t = "";
    try { if (mainDb()) { var d = await mainDb().collection("aikm_admin").doc("ghSync").get(); t = (d.exists && d.data().token) || ""; } } catch (e) {}
    if (!t) try { t = localStorage.getItem(TK) || ""; } catch (e) {}
    return String(t).replace(/^\s*bearer\s+/i, "").trim();
  }
  async function runNow(inputs, confirmMsg) {
    if (!db()) { toast("Still connecting — try again in a few seconds.", true); return; }
    if (confirmMsg && !confirm(confirmMsg + "\n\nThis books Amazon pickups and cannot be undone.")) return;
    var tok = await getToken();
    if (!tok) { toast("GitHub token missing — click any 'Sync OMS now' button once to set it up, then try again.", true); return; }
    inputs.trigger = "console"; inputs.sla_date = inputs.sla_date || "";
    hero("es", { eyebrow: $("esEyebrow").textContent, title: "Starting…", sub: "Asking the robot to start", state: "run" });
    try {
      var r = await fetch("https://api.github.com/repos/" + REPO + "/actions/workflows/" + WF + "/dispatches", {
        method: "POST", headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + tok, "Content-Type": "application/json" },
        body: JSON.stringify({ ref: "main", inputs: inputs }) });
      if (r.status !== 204) throw new Error("GitHub said " + r.status);
      toast(inputs.collect === "true" ? "Rebuilding labels — about 3–10 minutes." : inputs.dry_run === "true" ? "Preview started — results in about 2–4 minutes." : "Easy Ship run started — labels appear here when done (5–20 minutes).");
      listen();
    } catch (err) { hero("es", { eyebrow: "Amazon Easy Ship", title: "Could not start", sub: err.message, state: "bad" }); toast("Could not start: " + err.message, true); }
  }
})();


/* ===== DO NOT REMOVE — loads the Bulk Refund tab (console/refund-tab.js). =====
   Keep this block at the end of this file when editing the Easy Ship tab.
   (A second copy also lives in page.dalbhaat-admin-console.liquid; the id check stops double loading.)
   Loads the exact latest version (by commit) so updates show at once; falls back to @main. */
(function () { try { if (document.getElementById("aikmRefundJs")) return;
  function add(ref) { if (document.getElementById("aikmRefundJs")) return; var s = document.createElement("script"); s.id = "aikmRefundJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/refund-tab.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/refund-tab.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/refund-tab.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();

/* ===== AIKM LINK GUARD — Amazon links + file downloads skip the "Are you sure you want to leave Dal Bhaat?" page.
   Runs first (window, capture phase) so nothing else can catch the click. Also covers the Label Printer frame. ===== */
(function () { try {
  if (window.__aikmLinkGuard) return; window.__aikmLinkGuard = true;
  function isExt(a, w) { try { var u = new URL(a.href, w.location.href); return /^https?:$/.test(u.protocol) && u.host !== location.host; } catch (e) { return false; } }
  function guard(w) {
    try {
      if (!w || w.__aikmLG) return; w.__aikmLG = true;
      w.addEventListener("click", function (e) {
        var a = e.target && e.target.closest && e.target.closest("a[href]"); if (!a) return;
        var h = a.getAttribute("href") || "";
        if (a.hasAttribute("download") || /^(blob|data):/i.test(h)) { e.stopImmediatePropagation(); return; } // file download: let the browser save it
        if (isExt(a, w) && !e.defaultPrevented && e.button === 0) { e.preventDefault(); e.stopImmediatePropagation(); window.open(a.href, "_blank", "noopener"); }
      }, true);
    } catch (x) {}
  }
  guard(window);
  function frames() { var f = document.getElementsByTagName("iframe"); for (var i = 0; i < f.length; i++) { try { guard(f[i].contentWindow); } catch (e) {} } }
  frames(); setInterval(frames, 1500);
} catch (e) {} })();

/* ===== DO NOT REMOVE — loads the Meesho + Snapdeal section of the Easy Ship tab (console/meesho-tab.js). =====
   Keep this block at the end of this file when editing the Easy Ship tab. Loads the latest version (by commit); falls back to @main. */
(function () { try { if (document.getElementById("aikmMeeshoJs")) return;
  function add(ref) { if (document.getElementById("aikmMeeshoJs")) return; var s = document.createElement("script"); s.id = "aikmMeeshoJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/meesho-tab.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { /* jsDelivr @main can lag hours behind (owner 20 Nov 2026): take the file straight from GitHub (5-min cache), CDN if that fails */ fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/meesho-tab.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; /* brand-new version not on the CDN yet -> latest saved copy */ document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/meesho-tab.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();
