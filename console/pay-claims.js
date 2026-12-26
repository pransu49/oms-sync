/* console/pay-claims.js — "Payments & Claims" tab on the Amazon page (owner 11 Dec 2026).
   Data: robot pay-recon.js (spapi-sync full runs, once a day) -> SP-API spapiSnapshots/<acct>_payMeta + <acct>_pay_<run>_<i>.
   Staff actions (claim filed / rejected / won, item back, damaged, not a claim, case raised, assigned to) ->
   main aikm_admin/payClaims {c:{<orderId>:{st, id, who, note, by, at}}, win}. Never written by the robot.
   Firebase per open: 1 + (1 meta + ~2-4 pieces) per account shown (cached 10 min), 1 write per action (bulk = 1 write). */
(function () {
  if (window.__aikmPayClaims) return; window.__aikmPayClaims = 1;
  var ID = "paycl", ACC = [["praso", "Praso", "#1F4E8C"], ["sastastore", "Sasta Store", "#1E7A4B"], ["vishal", "Vishal", "#5B3E9E"], ["munda", "Munda", "#A86A12"], ["aikm", "AIKM", "#B08A36"]];
  var DAY = 864e5, PAGE = 40, ALERT = 5;
  var ST = {
    claim: { l: "Claim money (SAFE-T)", s: "Claim money", c: "cl", d: "#B42318", sub: "refund given, item not back" },
    late: { l: "Late payment", c: "lt", d: "#A86A12", sub: "no money after 14+ days" },
    short: { l: "Less money received", s: "Less money", c: "sh", d: "#C9A24B", sub: "extra deduction by Amazon" },
    chk: { l: "Check SAFE-T now", s: "Check SAFE-T", c: "cl", d: "#B42318", sub: "refunded · item not back · 3 days" },
    safet: { l: "SAFE-T claims", s: "SAFE-T claims", c: "cl", d: "#B42318", sub: "refund given · item not back" },
    auto: { l: "Amazon auto-reimburses", s: "Auto-reimburse", c: "du", d: "#1F4E8C", sub: "within 50 days of refund" },
    due: { l: "Waiting for payment", s: "Waiting", c: "du", d: "#1F4E8C", sub: "normal, no action" },
    filed: { l: "Claim filed", c: "fi", d: "#5B3E9E", sub: "waiting for Amazon" },
    won: { l: "Claim won", c: "wo", d: "#1E7A4B", sub: "money reimbursed" },
    paid: { l: "Paid", c: "pa", d: "#1E7A4B", sub: "money in bank" },
    back: { l: "Return / refund", s: "Returns", c: "bk", d: "#8B909B", sub: "refund given, item back" },
    missed: { l: "Claim deadline missed", s: "Missed", c: "ms", d: "#4A5468", sub: "too late to claim" }
  };
  var TILES = ["all", "claim", "late", "short", "due", "filed", "won", "paid", "back", "missed"];
  var S = { acct: "all", tile: "safet", q: "", ship: "", date: 60, amt: 0, sort: "urgent", shown: 0, sel: new Set(), list: [], rows: [], who: "" };
  var DATA = {}, CL = { c: {}, win: 30 }, clLoaded = false, loading = null;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var rs = function (v) { v = Number(v) || 0; return (v < 0 ? "−" : "") + "₹" + Math.abs(Math.round(v)).toLocaleString("en-IN"); };
  var fmtD = function (t) { return t ? new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—"; };
  var acctOf = function (k) { return ACC.find(function (a) { return a[0] === k; }) || [k, k, "#14213D"]; };
  var dbS = function () { return typeof fbDbSpapi !== "undefined" ? fbDbSpapi : null; };
  var dbM = function () { return typeof fbDb !== "undefined" ? fbDb : null; };
  function toast(m, bad) { if (typeof spToast === "function") return spToast(m, bad); var t = $("pcToast"); t.textContent = m; t.classList.add("on"); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove("on"); }, 2400); }

  /* ───── styles ───── */
  var css = "#pcRoot{--n:#0F1E35;--n2:#1A2C4A;--n3:#243A5E;--g:#C9A24B;--g2:#B08A36;--gs:#F6EEDB;--gl:#EBDDBA;--cr:#FBF9F4;--ln:#E7E1D3;--ln2:#F0ECE2;--ink:#14213D;--ink2:#4A5468;--mu:#8B909B;--gr:#1E7A4B;--grs:#E6F3EC;--rd:#B42318;--rds:#FCECEA;--am:#A86A12;--ams:#FBF1DF;--bl:#1F4E8C;--bls:#E8EEF7;--pu:#5B3E9E;--pus:#EFEAF8;font:13px/1.45 Inter,system-ui,sans-serif;color:var(--ink)}" +
    "#pcRoot *{box-sizing:border-box}" +
    "#pcRoot .pc-guide{display:none;grid-template-columns:auto repeat(3,1fr);background:#fff;border:1px solid var(--ln);border-radius:16px;overflow:hidden;margin-bottom:12px}" +
    "#pcRoot .pc-gh{padding:12px 16px;background:linear-gradient(135deg,var(--n),var(--n3));color:#fff;display:flex;flex-direction:column;justify-content:center;min-width:160px}#pcRoot .pc-gh b{font:600 14px Lexend,sans-serif}#pcRoot .pc-gh span{font-size:11.5px;opacity:.7}" +
    "#pcRoot .pc-step{padding:11px 16px;display:flex;gap:11px;border-left:1px solid var(--ln2)}#pcRoot .pc-step i{flex:none;width:24px;height:24px;border-radius:50%;background:var(--gs);color:var(--g2);font:600 12px Lexend,sans-serif;display:flex;align-items:center;justify-content:center;font-style:normal;border:1px solid var(--gl)}#pcRoot .pc-step b{display:block;font-size:12.5px}#pcRoot .pc-step span{font-size:11.5px;color:var(--ink2)}" +
    "#pcRoot .pc-guide.on{display:grid}" +
    "#pcRoot .pc-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:16px;background:#fff;border:1px solid var(--ln);border-radius:14px;padding:8px 10px;box-shadow:0 1px 2px rgba(15,30,53,.04)}#pcRoot .pc-top .rn-sw{margin:0}#pcRoot .pc-top .pc-seg{background:#F3EEE2;border:1px solid var(--ln)}#pcRoot .pc-top .rn-sw+.pc-seg{margin-left:4px;position:relative}#pcRoot .pc-top .rn-sw+.pc-seg:before{content:'';position:absolute;left:-8px;top:6px;bottom:6px;width:1px;background:var(--ln)}#pcRoot .pc-gh2.on{border-color:var(--g);background:var(--gs)}" +
    "#pcRoot .pc-sh{display:flex;align-items:center;gap:10px;margin:2px 2px 8px;font:600 11px Lexend,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:var(--g2)}#pcRoot .pc-sh i{flex:1;height:1px;background:linear-gradient(90deg,var(--gl),transparent)}" +
    "#pcRoot .pc-th{display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid var(--ln2);background:linear-gradient(180deg,#fff,var(--cr))}#pcRoot .pc-th b{font:600 15px Lexend,sans-serif;color:var(--ink)}#pcRoot .pc-th span#pcTblS{margin-left:10px;font-size:12px;color:var(--mu)}" +
    "#pcRoot .pc-seg{display:flex;background:#EBE6DA;border-radius:11px;padding:3px;gap:2px;overflow:auto}#pcRoot .pc-seg button{all:unset;cursor:pointer;padding:7px 13px;border-radius:9px;font-size:12.5px;font-weight:500;color:var(--ink2);white-space:nowrap}#pcRoot .pc-seg button.on{background:#fff;color:var(--ink);font-weight:600;box-shadow:0 1px 3px rgba(15,30,53,.12)}" +
    "#pcRoot .pc-sync{margin-left:auto;font-size:12px;color:var(--mu);display:flex;gap:8px;align-items:center}#pcRoot .pc-sync i{width:7px;height:7px;border-radius:50%;background:#22A05B;box-shadow:0 0 0 3px rgba(34,160,91,.15)}" +
    "#pcRoot .pc-money{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:18px}" +
    "#pcRoot .pc-m{position:relative;background:#fff;border:1px solid var(--ln);border-radius:16px;padding:14px 16px;overflow:hidden;opacity:0;transform:translateY(8px);animation:pcUp .5s ease forwards}#pcRoot .pc-m:nth-child(2){animation-delay:.06s}#pcRoot .pc-m:nth-child(3){animation-delay:.12s}#pcRoot .pc-m:nth-child(4){animation-delay:.18s}" +
    "#pcRoot .pc-m:before{content:'';position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--c)}#pcRoot .pc-m .l{font:600 10.5px Lexend,sans-serif;letter-spacing:.09em;text-transform:uppercase;color:var(--mu)}#pcRoot .pc-m .v{font:600 26px Lexend,sans-serif;letter-spacing:-.02em;margin-top:4px;color:var(--c);font-variant-numeric:tabular-nums}#pcRoot .pc-m .s{font-size:12px;color:var(--ink2)}#pcRoot .pc-m .bar{height:5px;border-radius:5px;background:var(--ln2);margin-top:9px;overflow:hidden}#pcRoot .pc-m .bar i{display:block;height:100%;background:var(--c);width:0;transition:width 1s ease .3s}" +
    "@keyframes pcUp{to{opacity:1;transform:none}}" +
    "#pcRoot .pc-card{background:#fff;border:1px solid var(--ln);border-radius:16px;overflow:hidden}" +
    "#pcRoot .pc-tiles{display:flex;gap:10px;margin-bottom:18px;align-items:stretch}#pcRoot .pc-g{background:#fff;border:1px solid var(--ln);border-radius:16px;padding:10px;min-width:0;position:relative;overflow:hidden}#pcRoot .pc-g:before{content:'';position:absolute;left:0;right:0;top:0;height:3px;background:var(--c)}#pcRoot .pc-gall{flex:0 0 150px}" +
    "#pcRoot .pc-g .gl{display:flex;align-items:center;gap:8px;font:600 10.5px Lexend,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--c);margin:2px 4px 8px}#pcRoot .pc-g .gl em{font-style:normal;margin-left:auto;font:600 11px Inter,sans-serif;letter-spacing:0;color:var(--mu)}#pcRoot .pc-g .gt{display:grid;gap:7px}" +
    "#pcRoot .pc-t{all:unset;cursor:pointer;border:1px solid var(--ln2);background:var(--cr);border-radius:12px;padding:9px 11px;position:relative;transition:.15s;min-width:0}#pcRoot .pc-t:hover{background:#fff;border-color:var(--ln);transform:translateY(-1px)}#pcRoot .pc-t.on{border-color:var(--g);background:var(--gs);box-shadow:0 0 0 3px rgba(201,162,75,.16)}" +
    "#pcRoot .pc-t .l{display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:600;color:var(--ink2);white-space:nowrap}#pcRoot .pc-t .d{width:7px;height:7px;border-radius:50%}#pcRoot .pc-t .n{font:600 21px Lexend,sans-serif;margin-top:3px;font-variant-numeric:tabular-nums}#pcRoot .pc-t .s{font-size:10.5px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#pcRoot .pc-t .u{position:absolute;top:7px;right:8px;font-size:9.5px;font-weight:700;color:#fff;background:var(--rd);border-radius:10px;padding:1px 6px}" +
    "#pcRoot .pc-fbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 12px;border-top:1px solid var(--ln2);border-bottom:1px solid var(--ln2)}" +
    "#pcRoot .ap-search{position:relative;flex:0 1 300px}#pcRoot .ap-search input{width:100%;border:1px solid var(--ln);background:var(--cr);border-radius:10px;padding:8px 12px 8px 32px;font-size:12.5px;outline:none}#pcRoot .ap-search input:focus{border-color:var(--g);background:#fff;box-shadow:0 0 0 3px rgba(201,162,75,.15)}#pcRoot .ap-search svg{position:absolute;left:10px;top:50%;transform:translateY(-50%);color:var(--mu)}" +
    "#pcRoot .pc-sel{border:1px solid var(--ln);border-radius:10px;padding:7px 26px 7px 10px;font-size:12.5px;background:#fff url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%238B909B' stroke-width='1.5' fill='none'/%3E%3C/svg%3E\") no-repeat right 9px center;appearance:none;cursor:pointer;outline:none}" +
    "#pcRoot .pc-gh2{all:unset;cursor:pointer;font-size:12px;font-weight:600;padding:7px 12px;border-radius:9px;border:1px solid var(--ln);background:#fff;white-space:nowrap;display:inline-flex;gap:6px;align-items:center}#pcRoot .pc-gh2:hover{border-color:var(--g);background:var(--gs)}" +
    "#pcRoot .pc-cnt{margin-left:auto;font-size:12px;color:var(--mu);white-space:nowrap}#pcRoot .pc-cnt b{color:var(--ink)}" +
    "#pcRoot .pc-chips{display:flex;gap:6px;flex-wrap:wrap;padding:8px 12px 0}#pcRoot .pc-chips:empty{display:none}#pcRoot .pc-fc{display:inline-flex;align-items:center;gap:6px;background:var(--gs);border:1px solid var(--gl);border-radius:20px;padding:3px 6px 3px 11px;font-size:11.5px;font-weight:500}#pcRoot .pc-fc button{all:unset;cursor:pointer;width:16px;height:16px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:var(--g2)}#pcRoot .pc-fc button:hover{background:#fff;color:var(--rd)}" +
    "#pcRoot .pc-scroll{max-height:calc(100vh - 250px);min-height:300px;overflow:auto;margin-top:8px}" +
    "#pcRoot table{width:100%;border-collapse:separate;border-spacing:0;font-size:12.5px}#pcRoot thead th{position:sticky;top:0;z-index:3;background:var(--cr);text-align:left;font:600 10.5px Inter,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--mu);padding:10px 12px;border-bottom:1px solid var(--ln);white-space:nowrap}" +
    "#pcRoot tbody td{padding:11px 12px;border-bottom:1px solid var(--ln2);vertical-align:top;background:#fff}#pcRoot tbody tr{cursor:pointer;opacity:0;transform:translateY(8px);transition:opacity .35s ease,transform .35s ease}#pcRoot tbody tr.in{opacity:1;transform:none}#pcRoot tbody tr:hover td{background:#FCFBF7}#pcRoot tbody tr.sel td{background:#FBF6E8}#pcRoot tbody tr.sel td:first-child{box-shadow:inset 3px 0 0 var(--g)}" +
    "#pcRoot .r{text-align:right}#pcRoot .cb{width:17px;height:17px;accent-color:var(--n);cursor:pointer;margin:0}#pcRoot .mono{font-family:ui-monospace,Menlo,monospace;font-size:11.5px;color:var(--ink2)}#pcRoot .nm{font-weight:500;max-width:260px;line-height:1.35}#pcRoot .sub{font-size:11px;color:var(--mu);margin-top:2px}" +
    "#pcRoot .ac{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:600;color:var(--ink2);white-space:nowrap}#pcRoot .ac i{width:22px;height:22px;border-radius:7px;display:inline-flex;align-items:center;justify-content:center;color:#fff;font:600 10px Lexend,sans-serif;font-style:normal}" +
    ".pc-pill{display:inline-flex;align-items:center;gap:5px;border-radius:20px;padding:3px 10px;font-size:11.5px;font-weight:600;white-space:nowrap}.pc-pill i{width:6px;height:6px;border-radius:50%;background:currentColor}" +
    ".pc-pa,.pc-wo{background:#E6F3EC;color:#1E7A4B}.pc-du{background:#E8EEF7;color:#1F4E8C}.pc-lt{background:#FBF1DF;color:#A86A12}.pc-sh{background:#FFF4DA;color:#8A6410}.pc-cl{background:#FCECEA;color:#B42318}.pc-fi{background:#EFEAF8;color:#5B3E9E}.pc-bk,.pc-ms{background:#F1F0EC;color:#4A5468}" +
    "#pcRoot .why{font-size:11.5px;color:var(--ink2);max-width:260px;margin-top:5px;line-height:1.4}#pcRoot .days{font:600 14px Lexend,sans-serif}#pcRoot .dbar{width:70px;height:4px;border-radius:4px;background:var(--ln2);margin-top:5px;overflow:hidden}#pcRoot .dbar i{display:block;height:100%}" +
    ".pc-cd{font:600 12px Lexend,sans-serif;border-radius:8px;padding:4px 9px;display:inline-block;white-space:nowrap}.pc-cd.red{background:#B42318;color:#fff;animation:pcPulse 1.6s ease-in-out infinite}.pc-cd.amb{background:#FBF1DF;color:#A86A12}.pc-cd.ok{background:#FBF9F4;color:#4A5468;border:1px solid #E7E1D3}@keyframes pcPulse{50%{box-shadow:0 0 0 5px rgba(180,35,24,.12)}}" +
    ".pc-btn{all:unset;cursor:pointer;font-size:12px;font-weight:600;padding:6px 11px;border-radius:8px;white-space:nowrap;display:inline-flex;gap:6px;align-items:center;transition:.15s}.pc-btn.pri{background:#0F1E35;color:#fff}.pc-btn.pri:hover{background:#243A5E}.pc-btn.sec{border:1px solid #E7E1D3;background:#fff;color:#0F1E35}.pc-btn.sec:hover{border-color:#C9A24B;background:#F6EEDB}.pc-btn.gold{background:linear-gradient(135deg,#E3C47A,#C9A24B);color:#0F1E35}" +
    "#pcRoot .todo{display:flex;flex-direction:column;gap:5px;align-items:flex-start}#pcRoot .tt{font-size:11px;color:var(--mu)}#pcRoot .neg{color:var(--rd);font-weight:600}#pcRoot .pos{color:var(--gr);font-weight:600}" +
    "#pcRoot .pc-load{padding:20px;text-align:center;color:var(--mu);font-size:12px}#pcRoot .spin{display:inline-block;width:15px;height:15px;border:2px solid var(--ln);border-top-color:var(--g);border-radius:50%;animation:pcSp .8s linear infinite;vertical-align:-3px;margin-right:8px}@keyframes pcSp{to{transform:rotate(360deg)}}" +
    "#pcRoot .pc-empty{padding:56px 20px;text-align:center;color:var(--ink2)}#pcRoot .pc-empty b{display:block;font:600 15px Lexend,sans-serif;color:var(--ink);margin-bottom:4px}" +
    ".pc-bulk{position:fixed;left:50%;bottom:22px;transform:translate(-50%,170%);z-index:1400;background:#0F1E35;color:#fff;border-radius:16px;padding:10px 12px 10px 18px;display:flex;align-items:center;gap:10px;box-shadow:0 20px 50px rgba(15,30,53,.35);border:1px solid rgba(201,162,75,.4);transition:transform .35s cubic-bezier(.2,.9,.3,1.2);max-width:calc(100% - 24px);overflow-x:auto;font:13px Inter,sans-serif}.pc-bulk.on{transform:translate(-50%,0)}" +
    ".pc-bulk .n{font:600 14px Lexend,sans-serif;white-space:nowrap}.pc-bulk .n small{display:block;font:500 11px Inter,sans-serif;color:rgba(255,255,255,.6)}.pc-bulk .dv{width:1px;height:30px;background:rgba(255,255,255,.15);flex:none}" +
    ".pc-bulk .b{all:unset;cursor:pointer;font-size:12.5px;font-weight:600;padding:8px 12px;border-radius:10px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);white-space:nowrap}.pc-bulk .b:hover{background:rgba(201,162,75,.25);border-color:rgba(201,162,75,.6)}.pc-bulk .b.g{background:linear-gradient(135deg,#E3C47A,#C9A24B);color:#0F1E35;border:0}.pc-bulk .x{all:unset;cursor:pointer;width:30px;height:30px;border-radius:9px;display:flex;align-items:center;justify-content:center;color:rgba(255,255,255,.7);font-size:18px;flex:none}" +
    ".pc-ov{position:fixed;inset:0;background:rgba(15,30,53,.4);backdrop-filter:blur(2px);z-index:1450;opacity:0;pointer-events:none;transition:opacity .25s}.pc-ov.on{opacity:1;pointer-events:auto}" +
    ".pc-dr{position:fixed;top:0;right:0;bottom:0;width:min(500px,100%);background:#fff;z-index:1460;transform:translateX(105%);transition:transform .35s cubic-bezier(.2,.9,.3,1);display:flex;flex-direction:column;box-shadow:-20px 0 60px rgba(15,30,53,.2);border-left:3px solid #C9A24B;font:13px/1.45 Inter,sans-serif;color:#14213D}.pc-dr.on{transform:none}" +
    ".pc-dr .dh{padding:18px 22px 12px;border-bottom:1px solid #F0ECE2;display:flex;gap:12px}.pc-dr .k{font:600 10.5px Lexend,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#B08A36}.pc-dr h3{font:600 16px Lexend,sans-serif;margin:4px 0 6px}.pc-dr .dx{all:unset;cursor:pointer;margin-left:auto;width:34px;height:34px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:20px;flex:none}.pc-dr .dx:hover{background:#FBF9F4}" +
    ".pc-dr .db{flex:1;overflow:auto;padding:14px 22px}.pc-dr .sec{margin-bottom:16px}.pc-dr h4{font:600 11px Lexend,sans-serif;letter-spacing:.09em;text-transform:uppercase;color:#8B909B;margin:0 0 8px}" +
    ".pc-dr .tl{position:relative;padding-left:20px}.pc-dr .tl:before{content:'';position:absolute;left:6px;top:6px;bottom:6px;width:2px;background:#E7E1D3}.pc-dr .tl div{position:relative;padding:3px 0 9px}.pc-dr .tl div:before{content:'';position:absolute;left:-18px;top:7px;width:10px;height:10px;border-radius:50%;background:#fff;border:2px solid var(--c,#1E7A4B)}.pc-dr .tl small{display:block;color:#8B909B;font-size:11px}" +
    ".pc-dr .brk{background:#FBF9F4;border:1px solid #F0ECE2;border-radius:12px;padding:4px 14px}.pc-dr .brk div{display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px dashed #E7E1D3}.pc-dr .brk div:last-child{border:0;font-weight:600}" +
    ".pc-dr .chk div{display:flex;gap:9px;padding:5px 0}.pc-dr .chk i{width:18px;height:18px;border-radius:50%;flex:none;display:inline-flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;font-style:normal}.pc-dr .y{background:#E6F3EC;color:#1E7A4B}.pc-dr .no{background:#FCECEA;color:#B42318}" +
    ".pc-dr .ct{background:#0F1E35;color:#E9E4D6;border-radius:12px;padding:12px 14px;font-size:12px;line-height:1.55;white-space:pre-wrap}.pc-dr .df{padding:12px 22px;border-top:1px solid #F0ECE2;display:flex;gap:8px;flex-wrap:wrap}.pc-dr input.f{border:1px solid #E7E1D3;border-radius:9px;padding:8px 10px;font-size:12.5px;width:100%;outline:none}.pc-dr input.f:focus{border-color:#C9A24B}" +
    ".pc-dr.pw{width:min(560px,100%)}.pw-bar{height:6px;border-radius:6px;background:#F0ECE2;margin-top:8px;overflow:hidden}.pw-bar i{display:block;height:100%;background:linear-gradient(90deg,#E3C47A,#C9A24B);transition:width .4s}" +
    ".pw-acct{display:flex;gap:12px;align-items:center;background:#0F1E35;color:#fff;border-radius:12px;padding:12px 14px;margin-bottom:12px}.pw-acct i{width:30px;height:30px;border-radius:9px;display:inline-flex;align-items:center;justify-content:center;font:600 13px Lexend,sans-serif;font-style:normal;color:#fff}.pw-acct small{display:block;color:rgba(255,255,255,.65);font-size:11.5px}" +
    ".pw-ord{border:1px solid #E7E1D3;border-radius:14px;padding:14px 16px;margin-bottom:12px;background:#FBF9F4}.pw-id{font:600 17px ui-monospace,Menlo,monospace;letter-spacing:.02em}.pw-nm{font-weight:500;margin-top:3px}.pw-meta{margin-top:8px;display:flex;gap:8px;align-items:center}.pw-why{margin-top:6px;font-size:12px;color:#4A5468}" +
    ".pw-step{all:unset;cursor:pointer;display:flex;gap:12px;align-items:center;width:calc(100% - 28px);border:1.5px solid #E7E1D3;border-radius:12px;padding:12px 14px;margin-bottom:8px;background:#fff;transition:.15s}.pw-step:hover{border-color:#C9A24B;background:#F6EEDB}.pw-step span{width:30px;height:30px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;background:#0F1E35;color:#fff;font:600 14px Lexend,sans-serif}.pw-step b{display:block;font-size:13.5px}.pw-step small{color:#8B909B;font-size:11.5px}.pw-step.ok{border-color:#1E7A4B;background:#E6F3EC}.pw-step.ok span{background:#1E7A4B}" +
    ".pw-lbl{display:block;font-size:12px;font-weight:600;color:#4A5468}.pw-lbl i{font-weight:400;color:#8B909B}.pw-lbl input{margin-top:5px}.pw-hint{font-size:11.5px;color:#8B909B;margin:10px 0 0}.pw-big{padding:10px 18px;font-size:13.5px}.pw-end{font-size:16px;padding:20px 0}" +
    ".pc-neg{color:#B42318;font-weight:600}.pc-pos{color:#1E7A4B;font-weight:600}" +
    "#pcToast{position:fixed;top:84px;left:50%;transform:translate(-50%,-20px);opacity:0;background:#0F1E35;color:#fff;padding:10px 16px;border-radius:10px;font:500 12.5px Inter,sans-serif;z-index:2000;transition:.25s;border-left:3px solid #C9A24B;pointer-events:none}#pcToast.on{opacity:1;transform:translate(-50%,0)}" +
    "@media(max-width:1300px){#pcRoot .pc-tiles{flex-wrap:wrap}#pcRoot .pc-g{flex:1 1 45%!important}}@media(max-width:1000px){#pcRoot .pc-money{grid-template-columns:repeat(2,1fr)}#pcRoot .pc-guide{grid-template-columns:1fr}#pcRoot .pc-step{border-left:0;border-top:1px solid var(--ln2)}}";

  /* ───── data ───── */
  function loadAcct(a, force) {
    var c = DATA[a]; if (c && !force && Date.now() - c.t < 10 * 6e4) return Promise.resolve(c);
    var db = dbS(); if (!db) return Promise.resolve({ rows: [], meta: null, t: Date.now() });
    var col = db.collection("spapiSnapshots");
    return col.doc(a + "_payMeta").get().then(function (m) {
      if (!m.exists || !m.data().run) return (DATA[a] = { rows: [], meta: null, t: Date.now() });
      var meta = m.data();
      return Promise.all(Array.from({ length: meta.n || 0 }, function (_, i) { return col.doc(a + "_pay_" + meta.run + "_" + i).get(); })).then(function (ds) {
        var rows = [];
        try { rows = JSON.parse(ds.map(function (d) { return d.exists ? d.data().d || "" : ""; }).join("")).rows || []; } catch (e) { console.warn("pay pieces", e); }
        rows.forEach(function (r) { r.acct = a; });
        return (DATA[a] = { rows: rows, meta: meta, t: Date.now() });
      });
    }).catch(function (e) { console.warn("pay load " + a, e); return (DATA[a] = { rows: [], meta: null, t: Date.now(), err: 1 }); });
  }
  function loadClaims(force) {
    if (clLoaded && !force) return Promise.resolve(CL);
    var db = dbM(); if (!db) return Promise.resolve(CL);
    var A = db.collection("aikm_admin");
    /* OMS Guru return status (sync.js -> omsReturnStatus) + RTO Check receipts (rtoReceived): an item accepted back there is never a claim
       (owner 13 Dec 2026: 408-1491716-3057130 "OMS shows return received, tool says raise claim"). 2 extra reads, cached with the claims doc. */
    A.doc("omsReturnStatus").get().then(function (d) { try { RET.oms = d.exists ? JSON.parse(d.data().s || "{}") : {}; } catch (e) { RET.oms = {}; } }).catch(function () {})
      .then(function () { return A.doc("rtoReceived").get(); }).then(function (d) { RET.rto = (d && d.exists && d.data().m) || {}; })
      .then(function () { return A.doc("omsReturnLog").get(); }).then(function (d) { try { RET.log = d && d.exists ? JSON.parse(d.data().s || "{}") : {}; RET.logMeta = d && d.exists ? d.data() : null; } catch (e) { RET.log = {}; } RET.ok = 1; if (S.rows && S.rows.length) { build(); render(); } }).catch(function () {});
    return A.doc("payClaims").get().then(function (d) { var x = d.exists ? d.data() : {}; CL = { c: x.c || {}, win: +x.win || 30, rnWin: +x.rnWin || 15, rnWait: x.rnWait != null ? +x.rnWait : 5 }; clLoaded = true; return CL; }).catch(function () { return CL; });
  }
  function saveClaims(patch, msg) {
    var db = dbM(); if (!db) return toast("⚠ Not saved — page not ready", true);
    var c = {}; Object.keys(patch).forEach(function (id) { CL.c[id] = Object.assign({}, CL.c[id] || {}, patch[id]); c[id] = patch[id]; });
    db.collection("aikm_admin").doc("payClaims").set({ c: c, savedAt: new Date().toISOString() }, { merge: true })
      .then(function () { toast(msg || "✓ Saved"); }).catch(function (e) { toast("⚠ Not saved — " + (e.message || e), true); });
    build(); render();
  }
  /* shared with console/return-not-received.js (Easy Ship returns not received) - same data, no extra reads */
  window.aikmPayApi = { ACC: ACC, loadAcct: loadAcct, loadClaims: loadClaims, cl: function () { return CL; }, saveClaims: function (p, m) { saveClaims(p, m); },
    setCl: function (k, v) { CL[k] = v; }, final: function (r) { return finalOf(r); }, ret: function () { return RET; },   /* final + ret: console/pay-check.js */
    refresh: function () { if ($("pcRows")) { build(); render(); } } };
  function me() { try { var u = firebase.auth && firebase.auth().currentUser; return u && u.email ? u.email.split("@")[0] : ""; } catch (e) { return ""; } }

  /* robot status + staff actions -> final status */
  /* item accepted back in OMS Guru / RTO Check / robot flag -> text, else "" */
  var RET = { oms: {}, rto: {}, log: {} }, ACCEPT = /(return|rto)\w*[\s_-]*(received|recieved|complete|completed|delivered|accepted|done)|^returned$|returned to (seller|warehouse|origin)/i;
  /* OMS Guru Return Log (owner 13 Dec 2026, uploaded on this tab -> main aikm_admin/omsReturnLog {s: JSON {orderId: [received YYYY-MM-DD,
     good, bad, reason, channel return delivered YYYY-MM-DD, 1 = RTO]}}). RTO = reason UND-* or OMS status "Cancelled Return Received" without a CR- reason. Rule: received = item back. Claim only when Amazon is liable:
     buyer return (not UND-*) with bad qty or CR-SWITCHEROO / MISSING_PARTS / DEFECTIVE / DAMAGED_BY_CARRIER, or an Easy Ship RTO with bad qty.
     A self-ship RTO with bad qty is the courier's (ProShip) problem, not SAFE-T. */
  var LIABLE = /^CR-(SWITCHEROO|MISSING_PARTS|DEFECTIVE|DAMAGED_BY_CARRIER)|wrong product|defective|incomplete|broken|damaged/i;
  function logOf(r) {
    var L = RET.log[r.o]; if (!L) return null;
    var rto = L[5] === 1 || /^UND/i.test(L[3] || ""), bad = +L[2] || 0, why = "", claim = false, at = Date.parse(L[4] || L[0]) || Date.now();
    if (!rto && (bad > 0 || LIABLE.test(L[3] || ""))) { claim = true; why = "Buyer returned " + (/SWITCHEROO|wrong/i.test(L[3]) ? "a wrong item" : /MISSING|incomplete/i.test(L[3]) ? "an incomplete item" : "a damaged item") + " (OMS: " + bad + " bad · " + (L[3] || "no reason") + ")"; }
    else if (rto && bad > 0 && r.e) { claim = true; why = "Easy Ship RTO came back damaged (OMS: " + bad + " bad)"; }
    var txt = L[6] === 1 ? "Return received in OMS Guru · " + L[0] + (L[3] ? " · " + L[3] : "") + " · auto (item condition not checked)"
      : "Return received in OMS Guru · " + L[0] + " · " + (+L[1] || 0) + " good" + (bad ? ", " + bad + " bad" : "") + (L[3] ? " · " + L[3] : "");
    if (rto && bad > 0 && !r.e) txt += " — courier claim with ProShip, not SAFE-T";
    return { claim: claim, why: why, at: at, txt: txt };
  }
  function accepted(r) {
    var lg = logOf(r); if (lg) return lg.txt;
    var om = RET.oms[r.o], rr = RET.rto[r.o] || {}, st = om ? om[0] : r.om || "";
    if (st && ACCEPT.test(st)) return "Return received in OMS Guru · " + st + (om && om[1] ? " (" + om[1] + ")" : "");
    if (rr.r) return "Received in RTO Check · " + rr.r + (rr.cond === "bad" ? " · damaged" : "");
    if (rr.oms && rr.oms.s === "done") return "Return accepted in OMS Guru";
    if (r.ok) return "Return received in OMS Guru";
    return "";
  }
  function parseCsv(t) {
    var out = [], row = [], f = "", q = false;
    for (var i = 0; i < t.length; i++) {
      var ch = t[i];
      if (q) { if (ch === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
      else if (ch === '"') q = true; else if (ch === ",") { row.push(f); f = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && t[i + 1] === "\n") i++; row.push(f); f = ""; if (row.length > 1 || row[0]) out.push(row); row = []; }
      else f += ch;
    }
    if (f || row.length) { row.push(f); out.push(row); }
    return out;
  }
  function ymd(s) { var t = Date.parse(String(s || "").replace(/ (AM|PM)$/, " $1")); return isFinite(t) ? new Date(t + 5.5 * 3600e3).toISOString().slice(0, 10) : ""; }
  function uploadReturnLog(file) {
    var rd = new FileReader();
    rd.onload = function () {
      var rows = parseCsv(String(rd.result || "").replace(/^\ufeff/, "")), H = (rows.shift() || []).map(function (h) { return h.trim().toLowerCase(); }), ix = function (n) { return H.indexOf(n); };
      var C = { ch: ix("channel name"), o: ix("order number"), g: ix("good qty"), b: ix("bad qty"), why: ix("return reason"), on: ix("received on"), dd: ix("channel return delivered date"), st: ix("order status") };
      if (C.o < 0 || C.on < 0 || C.g < 0) return toast("⚠ This is not the OMS Guru Return Logs export (needs Order Number, Good Qty, Received On)", true);
      var m = {}, n = 0, bad = 0, skip = 0;
      rows.forEach(function (r) {
        if (!/amazon/i.test(r[C.ch] || "") || /fba/i.test(r[C.ch] || "")) { skip++; return; }
        var id = String(r[C.o] || "").replace(/^'/, "").trim(); if (!/^\d{3}-\d{7}-\d{7}$/.test(id)) { skip++; return; }
        var on = ymd(r[C.on]); if (!on) { skip++; return; }
        var prev = m[id], g = +r[C.g] || 0, b = +r[C.b] || 0;
        if (prev) { prev[1] += g; prev[2] += b; return; }               // several lines of one order = one entry
        var why = String(r[C.why] || "").trim().slice(0, 40), st = String(r[C.st] || "");
        m[id] = [on, g, b, why, ymd(r[C.dd]), /^UND/i.test(why) || (/^cancelled/i.test(st) && !/^CR-/i.test(why)) ? 1 : 0]; n++;   // [5] 1 = RTO (never delivered)
      });
      Object.keys(m).forEach(function (k) { if (m[k][2] > 0) bad++; });
      if (!n) return toast("⚠ No Amazon returns found in this file", true);
      var keep = new Date(Date.now() - 150 * DAY).toISOString().slice(0, 10), all = Object.assign({}, RET.log || {}), days = Object.keys(m).map(function (k) { return m[k][0]; }).sort();
      Object.keys(m).forEach(function (k) { all[k] = m[k]; });
      Object.keys(all).forEach(function (k) { if (all[k][0] < keep) delete all[k]; });
      var db = dbM(); if (!db) return toast("⚠ Page not ready", true);
      var doc = { s: JSON.stringify(all), n: Object.keys(all).length, from: days[0], to: days[days.length - 1], at: Date.now(), by: me(), file: file.name };
      db.collection("aikm_admin").doc("omsReturnLog").set(doc).then(function () {
        RET.log = all; RET.logMeta = doc; build(); render();
        toast("✓ OMS return log saved · " + n + " Amazon returns (" + days[0] + " to " + days[days.length - 1] + ") · " + bad + " with bad items · " + skip + " other lines skipped");
      }).catch(function (e) { toast("⚠ Not saved — " + (e.message || e), true); });
    };
    rd.readAsText(file);
  }
  function finalOf(r) {
    var c = CL.c[r.o] || {}, k = r.k, x = { k: k, cw: r.cw, cb: r.cb, left: null }, acc = accepted(r), lg = logOf(r);
    if (acc) x.rcv = acc;
    if (acc && (k === "claim" || k === "late")) k = "back";
    if (lg && lg.claim && r.rf && k !== "won") { k = "claim"; x.cw = lg.why; x.cb = lg.at; }
    /* SAFE-T only when a refund was DEBITED from us (owner 19 Dec 2026, 407-6901982-8209109: Amazon rejected "seller not debited") */
    if (k === "claim" && !r.rf) { k = "back"; x.cn = r.cn || (r.e ? "No refund debited - not a SAFE-T claim" : "No refund debited - not a SAFE-T claim; courier loss goes to ProShip"); }
    if (r.cn) x.cn = r.cn;
    /* COURIER / AMAZON SAYS RTO DELIVERED = item back, never SAFE-T (owner 19 Dec 2026, 403-6006914-6190722). Damaged? staff press "Item damaged?". */
    if ((r.ss === "rto_delivered" || /^returnedtoseller$/i.test(r.ss || "") || r.et === "rto") && !(lg && lg.claim) && (k === "claim" || k === "auto" || k === "chk" || (k === "back" && r.bw))) { k = "back"; x.rcv = x.rcv || (r.e ? "Amazon: returned to seller (RTO delivered)" : "Courier: RTO delivered back to us"); }
    /* Amazon's proactive reimbursement: refunded + item not back = Amazon pays itself within 50 days of the refund (owner 19 Dec 2026) */
    /* 3-DAY SAFE-T CHECK (owner 19 Dec 2026): some refunded-not-returned orders ARE eligible for SAFE-T and must be filed within 3 days of the
       refund; others show Amazon's "reimbursement within 50 days" message. Staff check the SAFE-T page (checkWizard) and mark c.sf elig / auto. */
    if (r.rf && r.rd && !acc && !x.rcv && !(lg && lg.claim) && (k === "claim" || k === "auto" || (k === "back" && r.bw && c.st !== "back"))) {
      if (c.sf === "elig") { k = "claim"; x.cw = "SAFE-T eligible (checked on the SAFE-T page) · file within 3 days of refund"; x.cb = r.rd; x.dl3 = Math.max(r.rd + 3 * DAY, (c.sfAt || 0) + 3 * DAY); }
      else if (c.sf === "auto") { if (k !== "claim" || !r.na) { k = "auto"; x.au = r.rd + 50 * DAY; } }
      /* NEVER GUESS auto (owner 19 Dec 2026, 402-1410245-8759515: refund 13 Nov, SAFE-T page still offers the claim form): only the SAFE-T page
         knows, so every unchecked refunded-not-returned order = "Check SAFE-T" until staff mark it eligible / 50-day message */
      else { k = "chk"; x.dl = Date.now() < r.rd + 3 * DAY ? r.rd + 3 * DAY : 0; }
    }
    if (k === "auto") x.au = x.au || r.au;
    if (c.st === "won" || k === "won") x.k = "won";
    else if (c.st === "dmg" && r.rf && (k === "back" || k === "paid" || k === "short")) { x.k = "claim"; x.cw = "Damaged / wrong item returned"; x.cb = c.cb || c.at || r.rd || Date.now(); }
    else if (k === "claim" && (c.st === "back" || c.st === "skip")) x.k = "back";
    else x.k = k;
    if (x.k === "claim" && (c.st === "filed" || c.st === "rejected" || c.st === "dmgfiled")) x.k = "filed";
    if (x.k === "claim") { x.left = x.dl3 ? Math.ceil((x.dl3 - Date.now()) / DAY) : CL.win - Math.floor((Date.now() - x.cb) / DAY); if (x.left <= 0) x.k = "missed"; }
    if (x.k === "chk") x.left = x.dl ? Math.max(0, Math.ceil((x.dl - Date.now()) / DAY)) : null;
    if (k === "cod") x.k = "due";
    /* Easy Ship / shipping charges are normal fees, not "extra" (owner 19 Dec 2026) - fixes old robot rows until its next run */
    if (x.k === "short" && (r.xd || []).length && (r.xd || []).every(function (d) { return /easy\s*ship|weight\s*handling|shipping|postage|closing|commission|referral|base\s*fee|tax\s*on\s*fee|[ics]gst/i.test(d) && !/adjust|charge\s*back|penalt/i.test(d); })) x.k = "paid";
    return x;
  }
  function build() {
    var rows = [];
    (S.acct === "all" ? ACC.map(function (a) { return a[0]; }) : [S.acct]).forEach(function (a) { (DATA[a] && DATA[a].rows || []).forEach(function (r) { r.f = finalOf(r); rows.push(r); }); });
    S.rows = rows;
  }
  function base() {
    var from = Date.now() - S.date * DAY, q = S.q;
    return S.rows.filter(function (r) {
      return r.p >= from && (!S.ship || (S.ship === "E") === !!r.e) && (!S.amt || r.v > S.amt) && (!S.who || (CL.c[r.o] || {}).who === S.who) &&
        (!q || (r.o + " " + r.n + " " + r.aw + " " + r.a).toLowerCase().indexOf(q) >= 0);
    });
  }
  function filtered() {
    var l = base(); if (S.tile !== "all") l = l.filter(function (r) { return S.tile === "safet" ? isSafe(r) : r.f.k === S.tile; });
    var pr = { chk: 0, claim: 0, late: 1, short: 2, filed: 3, due: 4, missed: 5, back: 6, won: 7, paid: 8 };
    var srt = {
      urgent: function (a, b) { return (pr[a.f.k] - pr[b.f.k]) || ((a.f.left == null ? 99 : a.f.left) - (b.f.left == null ? 99 : b.f.left)) || (b.d - a.d); },
      new: function (a, b) { return b.p - a.p; }, old: function (a, b) { return a.p - b.p; }, amt: function (a, b) { return (b.rf || b.v) - (a.rf || a.v); }, days: function (a, b) { return b.d - a.d; }
    }[S.sort];
    return l.sort(srt);
  }

  /* SIMPLE SAFE-T (owner 19 Dec 2026, "too confusing"): "Check SAFE-T" + "Claim money" are ONE list + ONE button */
  function isSafe(r) { return r.f.k === "chk" || r.f.k === "claim"; }
  /* ───── draw ───── */
  function drawMoney() {
    var b = base(), sum = function (ks, f) { return b.filter(function (r) { return ks.indexOf(r.f.k) >= 0; }).reduce(function (a, r) { return a + f(r); }, 0); }, cnt = function (ks) { return b.filter(function (r) { return ks.indexOf(r.f.k) >= 0; }).length; };
    var paid = b.filter(function (r) { return r.f.k === "paid"; }), avg = paid.length ? (paid.reduce(function (a, r) { return a + r.d; }, 0) / paid.length).toFixed(1) : "—";
    var urg = b.filter(function (r) { return r.f.k === "claim" && r.f.left <= ALERT; }).length, tot = Math.max(1, b.reduce(function (a, r) { return a + (r.v || 0); }, 0));
    var recv = sum(["paid", "won", "short"], function (r) { return r.am || 0; }), wait = sum(["due"], function (r) { return r.v || 0; }),
      late = sum(["late"], function (r) { return r.v || 0; }) + sum(["short"], function (r) { return -(r.x || 0); }), claim = sum(["claim", "chk"], function (r) { return r.rf || r.v || 0; });
    var cards = [["#1E7A4B", "Money received", recv, cnt(["paid", "won", "short"]) + " orders · paid in <b>" + avg + " days</b> on average", recv / tot],
      ["#1F4E8C", "Waiting · normal", wait, cnt(["due"]) + " orders · no action needed", wait / tot],
      ["#A86A12", "Late or less paid", late, cnt(["late", "short"]) + " orders · raise a case", late / tot * 5],
      ["#B42318", "Money to claim", claim, cnt(["claim", "chk"]) + " orders" + (urg ? " · <b style='color:#B42318'>" + urg + " due in " + ALERT + " days</b>" : ""), claim / tot * 5]];
    $("pcMoney").innerHTML = cards.map(function (c) { return '<div class="pc-m" style="--c:' + c[0] + '"><div class="l">' + c[1] + '</div><div class="v" data-v="' + Math.round(c[2]) + '">₹0</div><div class="s">' + c[3] + '</div><div class="bar"><i data-w="' + Math.min(100, Math.max(3, c[4] * 100)) + '"></i></div></div>'; }).join("");
    $("pcMoney").querySelectorAll(".v").forEach(function (el) { var to = +el.dataset.v, t0 = performance.now(); (function f(t) { var k = Math.min(1, (t - t0) / 700); el.textContent = rs(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); })(t0); });
    requestAnimationFrame(function () { $("pcMoney").querySelectorAll(".bar i").forEach(function (i) { i.style.width = i.dataset.w + "%"; }); });
  }
  var GROUPS = [["Needs your action", "#B42318", ["safet", "late", "short"]], ["In progress", "#1F4E8C", ["due", "auto", "filed"]], ["Done", "#1E7A4B", ["paid", "won", "back", "missed"]]];
  function drawTiles() {
    var b = base(), c = function (k) { return k === "all" ? b.length : b.filter(function (r) { return r.f.k === k; }).length; }, urg = b.filter(function (r) { return r.f.k === "claim" && r.f.left <= ALERT; }).length;
    c = (function (c0) { return function (k) { return k === "safet" ? b.filter(isSafe).length : c0(k); }; })(c);
    var tile = function (k) {
      var s = ST[k] || { l: "All orders", d: "#14213D", sub: "last " + S.date + " days" };
      return '<button class="pc-t' + (S.tile === k ? " on" : "") + '" data-t="' + k + '">' + (k === "safet" && urg ? '<span class="u">' + urg + " urgent</span>" : "") + '<div class="l"><span class="d" style="background:' + s.d + '"></span>' + (s.s || s.l) + '</div><div class="n">' + c(k).toLocaleString("en-IN") + '</div><div class="s">' + s.sub + "</div></button>";
    };
    $("pcTiles").innerHTML = '<div class="pc-g pc-gall"><div class="gl" style="--c:#14213D">Total</div><div class="gt">' + tile("all") + "</div></div>" +
      GROUPS.map(function (g) {
        var ks = g[2].filter(function (k) { return k !== "missed" || c(k) > 0 || S.tile === "missed"; });
        var n = ks.reduce(function (a, k) { return a + c(k); }, 0);
        return '<div class="pc-g" style="--c:' + g[1] + ';flex:' + ks.length + '"><div class="gl" style="--c:' + g[1] + '">' + g[0] + "<em>" + n.toLocaleString("en-IN") + '</em></div><div class="gt" style="grid-template-columns:repeat(' + ks.length + ',1fr)">' + ks.map(tile).join("") + "</div></div>";
      }).join("");
    var ca = $("pcChkAll"); if (ca) ca.style.display = "none";
    var fa = $("pcFileAll"), nCl = base().filter(isSafe).length; if (fa) { fa.style.display = nCl ? "" : "none"; fa.textContent = "🛡 Do SAFE-T claims · " + nCl + (S.acct === "all" ? "" : " · " + acctOf(S.acct)[1]); }
    var cur = ST[S.tile]; $("pcTblT").textContent = cur ? cur.l : "All orders"; $("pcTblS").textContent = cur ? cur.sub : "last " + S.date + " days";
  }
  function drawChips() {
    var c = [];
    if (S.tile !== "all") c.push(["tile", ST[S.tile].l]); if (S.ship) c.push(["ship", S.ship === "E" ? "Easy Ship" : "Self-ship"]);
    if (S.amt) c.push(["amt", "Above ₹" + S.amt]); if (S.date !== 60) c.push(["date", "Last " + S.date + " days"]); if (S.q) c.push(["q", '"' + S.q + '"']); if (S.who) c.push(["who", "👤 " + S.who]);
    $("pcChips").innerHTML = c.map(function (x) { return '<span class="pc-fc">' + esc(x[1]) + '<button data-c="' + x[0] + '" title="Remove">×</button></span>'; }).join("");
  }
  function daysCell(r) {
    var f = r.f;
    if (f.k === "claim") { var cls = f.left <= ALERT ? "red" : f.left <= 12 ? "amb" : "ok"; return '<span class="pc-cd ' + cls + '">' + f.left + " day" + (f.left > 1 ? "s" : "") + ' left</span><div class="sub">file by ' + fmtD(f.cb + CL.win * DAY) + "</div>"; }
    if (f.k === "missed") return '<span class="pc-cd ok">Missed</span><div class="sub">deadline ' + fmtD(f.cb + CL.win * DAY) + "</div>";
    if (f.k === "paid" || f.k === "short" || f.k === "won") return '<span class="days">' + (r.d != null ? r.d : "—") + '</span> <span class="sub" style="display:inline">days</span><div class="sub">in bank ' + fmtD(r.dep) + "</div>";
    if (f.k === "filed" || f.k === "back") return '<span class="days">' + r.d + '</span> <span class="sub" style="display:inline">days</span>';
    var pct = Math.min(100, r.d / 14 * 100), col = f.k === "late" ? "#A86A12" : "#1F4E8C";
    return '<span class="days" style="color:' + col + '">' + r.d + '</span> <span class="sub" style="display:inline">days waiting</span><div class="dbar"><i style="width:' + pct + "%;background:" + col + '"></i></div>' + (r.dep ? '<div class="sub">in bank ' + fmtD(r.dep) + "</div>" : "");
  }
  function statusCell(r) {
    var f = r.f, s = ST[f.k], c = CL.c[r.o] || {}, why = "";
    if (f.k === "claim" || f.k === "missed") why = (r.na ? "<span style='display:inline-block;background:#B42318;color:#fff;border-radius:6px;padding:1px 7px;font-size:10.5px;font-weight:700;margin-bottom:3px'>⚠ NOT AUTO-REIMBURSED</span><br>" : "") + "<b>" + esc(f.cw || "") + "</b>" + (r.rd ? "<br>Refund " + rs(r.rf) + " on " + fmtD(r.rd) : "");
    else if (f.k === "filed") why = (c.st === "rejected" ? "<b style='color:#B42318'>Rejected by Amazon</b>" : "Filed " + fmtD(c.at)) + (c.id ? " · ID " + esc(c.id) : "");
    else if (f.k === "late") why = (r.dv ? "Delivered " + fmtD(r.dv) : "Shipped, delivery date unknown") + ". Amazon pays ~7 days after delivery.";
    else if (f.k === "short") why = "Amazon took " + rs(-(r.x || 0)) + " extra: " + esc((r.xd || []).join(", ") || "adjustment");
    else if (f.k === "back" && f.cn && !f.rcv) why = "<b style='color:#A86A12'>" + esc(f.cn) + "</b>";
    else if (f.k === "back") why = f.rcv ? "Refund " + rs(r.rf || 0) + " · <b style='color:#1E7A4B'>" + esc(f.rcv) + "</b>" : r.bw && c.st !== "back" ? "Refund " + rs(r.rf) + " · return on the way" : "Refund " + rs(r.rf || 0) + " · item came back";
    else if (f.k === "chk") why = "Refund " + rs(r.rf || 0) + " on " + fmtD(r.rd) + " · item not back · <b style='color:#B42318'>" + (f.dl ? "check the SAFE-T page by " + fmtD(f.dl) : "check the SAFE-T page now") + "</b> (claim form shown = file it)";
    else if (f.k === "auto") why = "Refund " + rs(r.rf || 0) + " on " + fmtD(r.rd) + " · Amazon reimburses by itself by <b>" + fmtD(f.au) + "</b> — no claim needed";
    else if (r.k === "cod") why = "COD · money comes from the courier, not Amazon";
    else if (f.k === "due" && r.rel) why = "<b style='color:#1E7A4B'>Released by Amazon</b> · goes to the bank in the next payout";
    else if (f.k === "due" && r.dep) why = "Released by Amazon · reaches bank " + fmtD(r.dep);
    if (c.case && (f.k === "late" || f.k === "short")) why += "<br><span style='color:#5B3E9E'>Case raised " + fmtD(c.case) + "</span>";
    var lbl = f.k === "filed" && c.st === "rejected" ? "Claim rejected" : s.l;
    return '<span class="pc-pill pc-' + s.c + '"><i></i>' + lbl + "</span>" + (why ? '<div class="why">' + why + "</div>" : "");
  }
  function amtCell(r) {
    var k = r.f.k;
    if (k === "paid" || k === "won") return '<span class="pos">+' + rs(r.am) + '</span><div class="sub">order ' + rs(r.v) + "</div>";
    if (k === "short") return '<span style="font-weight:600">' + rs(r.am) + '</span><div class="sub neg">−' + rs(-(r.x || 0)).replace("−", "") + " extra</div>";
    if (k === "claim" || k === "filed" || k === "missed") return '<span style="font-weight:600;color:#B42318">' + rs(r.rf || r.v) + '</span><div class="sub">to claim</div>';
    if (k === "back") return '<span style="font-weight:600">' + rs(r.v) + '</span><div class="sub neg">refund ' + rs(r.rf || 0) + "</div>";
    return '<span style="font-weight:600">' + rs(r.v) + '</span><div class="sub">expected</div>';
  }
  function todoCell(r) {
    var k = r.f.k, c = CL.c[r.o] || {}, t = {
      claim: ['<button class="pc-btn pri" data-a="open">🛡 Do SAFE-T</button>', "File within " + r.f.left + " days"],
      late: ['<button class="pc-btn sec" data-a="case">✉ ' + (c.case ? "Case text again" : "Raise case") + "</button>", "Ask Seller Support"],
      short: ['<button class="pc-btn sec" data-a="case">✉ Dispute deduction</button>', "Copy case text"],
      filed: ['<button class="pc-btn sec" data-a="open">Update result</button>', c.st === "rejected" ? "Appeal if you have proof" : "Check in Seller Central"],
      back: [r.bw && c.st !== "back" && !r.f.rcv ? "" : '<button class="pc-btn sec" data-a="dmg">Item damaged?</button>', r.bw && c.st !== "back" && !r.f.rcv ? "Wait for the parcel" : "Only if wrong / used"],
      chk: ['<button class="pc-btn pri" data-a="chk">🛡 Do SAFE-T</button>', '<b style="color:#B42318">' + (r.f.left == null ? "Claim form may still be open" : r.f.left + " day(s) left") + "</b>"],
      auto: ['<button class="pc-btn sec" data-a="chk">Re-check</button>', "Amazon pays by " + fmtD(r.f.au)],
      missed: ["", "Too late to claim"], due: ["", '<span style="color:#1E7A4B">✓ Nothing to do</span>'], won: ["", '<span style="color:#1E7A4B">✓ Done</span>'], paid: ["", '<span style="color:#1E7A4B">✓ Done</span>']
    }[k];
    return '<div class="todo">' + t[0] + '<span class="tt">' + t[1] + (c.who ? " · 👤 " + esc(c.who) : "") + "</span></div>";
  }
  function rowHtml(r) {
    var a = acctOf(r.acct), on = S.sel.has(r.o);
    return '<tr data-id="' + r.o + '" class="' + (on ? "sel" : "") + '"><td><input type="checkbox" class="cb" data-cb' + (on ? " checked" : "") + '></td>' +
      '<td><div class="mono">' + r.o + '</div><div class="sub">' + (r.dv ? "Delivered " + fmtD(r.dv) : "Ordered " + fmtD(r.p)) + " · " + (r.e ? "Easy Ship" : "Self-ship") + "</div></td>" +
      '<td><div class="nm">' + esc(r.n || "—") + '</div><div class="sub">' + (r.aw ? "AWB " + esc(r.aw) + " · " : "") + esc(r.cr || "") + "</div></td>" +
      '<td><span class="ac"><i style="background:' + a[2] + '">' + a[1][0] + "</i>" + a[1] + "</span></td>" +
      "<td>" + statusCell(r) + '</td><td class="r">' + amtCell(r) + "</td><td>" + daysCell(r) + "</td><td>" + todoCell(r) + "</td></tr>";
  }
  var io = null, more_io = null;
  function more() {
    var next = S.list.slice(S.shown, S.shown + PAGE); if (!next.length) return;
    var tb = $("pcRows"); tb.insertAdjacentHTML("beforeend", next.map(rowHtml).join(""));
    Array.prototype.slice.call(tb.querySelectorAll("tr:not(.in)")).forEach(function (r, i) { r.style.transitionDelay = Math.min(i, 12) * 22 + "ms"; io.observe(r); });
    S.shown += next.length; loaderText();
  }
  function loaderText() { var left = S.list.length - S.shown; $("pcSent").innerHTML = !S.list.length ? "" : left > 0 ? '<span class="spin"></span>Loading more · ' + left.toLocaleString("en-IN") + " left" : "✓ All " + S.list.length.toLocaleString("en-IN") + " orders shown"; }
  function render() {
    if (!$("pcRows")) return;
    S.list = filtered(); S.shown = 0; $("pcRows").innerHTML = "";
    drawTiles(); drawChips(); drawMoney();
    $("pcCount").innerHTML = "<b>" + S.list.length.toLocaleString("en-IN") + "</b> orders · " + rs(S.list.reduce(function (a, r) { return a + (r.rf || r.v || 0); }, 0));
    var tc = $("pcTabCnt"); if (tc) { var n = S.rows.filter(function (r) { return r.f.k === "claim" || r.f.k === "late"; }).length; tc.textContent = n || "·"; }
    if (!S.list.length) {
      var none = !S.rows.length, waiting = (S.acct === "all" ? ACC.map(function (a) { return a[0]; }) : [S.acct]).every(function (a) { return !DATA[a] || !DATA[a].meta; });
      $("pcRows").innerHTML = '<tr class="in"><td colspan="8"><div class="pc-empty"><b>' + (none && waiting ? "Waiting for the first payment check" : S.tile === "claim" ? "No claims to raise 🎉" : "No orders here") + "</b>" +
        (none && waiting ? "The Amazon robot reads the settlement reports once a day (first full sync after 5 AM). Old reports are read in batches, so the first full picture can take a few runs." : "Try another filter, or clear filters.") + "</div></td></tr>";
      loaderText(); syncSel(); return;
    }
    more(); syncSel();
  }
  function syncInfo() {
    var ms = (S.acct === "all" ? ACC.map(function (a) { return a[0]; }) : [S.acct]).map(function (a) { return DATA[a] && DATA[a].meta; }).filter(Boolean);
    var at = ms.length ? Math.min.apply(null, ms.map(function (m) { return m.at; })) : 0, bl = ms.reduce(function (a, m) { return a + (m.backlog || 0); }, 0);
    $("pcSyncTxt").innerHTML = at ? "Checked " + new Date(at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) + (bl ? " · " + bl + " older reports still loading" : "") : "Not checked yet";
  }

  /* ───── selection + bulk ───── */
  function selRows() { return S.rows.filter(function (r) { return S.sel.has(r.o); }); }
  function syncSel() {
    var ids = S.list.map(function (r) { return r.o; }), n = ids.filter(function (i) { return S.sel.has(i); }).length, all = $("pcAll");
    if (all) { all.checked = n > 0 && n === ids.length; all.indeterminate = n > 0 && n < ids.length; }
    var sr = selRows(); $("pcBN").textContent = sr.length;
    var kinds = {}; sr.forEach(function (r) { kinds[(ST[r.f.k] || {}).s || (ST[r.f.k] || {}).l] = 1; });
    $("pcBAmt").textContent = rs(sr.reduce(function (a, r) { return a + (r.rf || r.v || 0); }, 0)) + (sr.length ? " · " + Object.keys(kinds).join(", ") : "");
    $("pcBulk").classList.toggle("on", sr.length > 0 && isOpen());
  }
  function clearSel() { S.sel.clear(); Array.prototype.forEach.call($("pcRows").querySelectorAll("tr.sel"), function (r) { r.classList.remove("sel"); var c = r.querySelector("[data-cb]"); if (c) c.checked = false; }); syncSel(); }

  /* ───── texts ───── */
  function claimText(r) {
    var w = r.f.cw || "", amt = rs(r.rf || r.v), L = (RET.log || {})[r.o], t;
    if (/lost/i.test(w)) t = "The courier marked this parcel as lost / damaged in transit, so it never reached the buyer or came back to us.";
    else if (/wrong/i.test(w)) t = "The buyer returned a different / wrong item instead of the product we sent.";
    else if (/incomplete|missing/i.test(w)) t = "The buyer returned the product with parts or quantity missing.";
    else if (/damaged/i.test(w)) t = "The item came back to us damaged / used and cannot be resold.";
    else t = "The buyer was refunded but the item has not been returned to us.";
    return "Order ID: " + r.o + "\n" + t +
      (r.rf ? "\nRefund of " + rs(r.rf) + " was given to the buyer" + (r.rd ? " on " + fmtD(r.rd) : "") + "." : "") +
      (L && L[0] ? "\nReturn received in our warehouse on " + L[0] + "." : "") +
      (r.aw ? "\nCourier: " + (r.cr || "") + ", tracking " + r.aw + "." : "") +
      "\nPlease reimburse " + amt + " under SAFE-T.";
  }
  function caseText(list) {
    var by = {}; list.forEach(function (r) { (by[r.acct] = by[r.acct] || []).push(r); });
    return Object.keys(by).map(function (a) {
      var L = by[a], late = L.filter(function (r) { return r.f.k === "late"; }), sh = L.filter(function (r) { return r.f.k === "short"; });
      var t = "Account: " + acctOf(a)[1] + "\n\n";
      if (late.length) t += "Payment not received for " + late.length + " delivered order" + (late.length > 1 ? "s" : "") + " (more than 14 days after delivery):\n" + late.map(function (r) { return "• " + r.o + " · " + rs(r.v) + (r.dv ? " · delivered " + fmtD(r.dv) : ""); }).join("\n") + "\nPlease check and release the payment.\n\n";
      if (sh.length) t += "Extra deductions we do not understand on " + sh.length + " order" + (sh.length > 1 ? "s" : "") + ":\n" + sh.map(function (r) { return "• " + r.o + " · " + rs(-(r.x || 0)) + " · " + (r.xd || []).join(", "); }).join("\n") + "\nPlease explain or reverse these deductions.\n";
      return t.trim();
    }).join("\n\n────────\n\n");
  }
  function copy(t, msg) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast(msg || "✓ Copied"); }).catch(function () { prompt("Copy this text:", t); }); }
  function csv(list, name) {
    var H = ["Account", "Order ID", "Product", "Status", "Shipping", "Order value", "Received", "Refund", "Extra deduction", "Days", "Days left to claim", "Delivered", "In bank", "Courier", "AWB", "Assigned to", "Claim ID"];
    var q = function (v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var L = list.map(function (r) { var c = CL.c[r.o] || {}; return [acctOf(r.acct)[1], r.o, r.n, ST[r.f.k].l, r.e ? "Easy Ship" : "Self-ship", r.v, r.am || "", r.rf || "", r.x || "", r.d, r.f.left == null ? "" : r.f.left, r.dv ? fmtD(r.dv) : "", r.dep ? fmtD(r.dep) : "", r.cr, r.aw, c.who || "", c.id || ""].map(q).join(","); });
    var b = new Blob(["﻿" + [H.join(",")].concat(L).join("\n")], { type: "text/csv" }), u = URL.createObjectURL(b), a = document.createElement("a");
    a.href = u; a.download = name + "_" + new Date().toISOString().slice(0, 10) + ".csv"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
    toast("⬇ " + list.length + " orders downloaded");
  }

  /* ───── drawer ───── */
  function openDrawer(id) {
    var r = S.rows.find(function (x) { return x.o === id; }); if (!r) return;
    var a = acctOf(r.acct), f = r.f, s = ST[f.k], c = CL.c[r.o] || {}, steps = [["Ordered", fmtD(r.p), "#8B909B"]];
    if (r.dv) steps.push(["Delivered", fmtD(r.dv), "#1E7A4B"]);
    if (r.rd || r.rf) steps.push(["Refund given to buyer", (r.rd ? fmtD(r.rd) + " · " : "") + rs(r.rf), "#B42318"]);
    if (f.k === "claim" || f.k === "missed") steps.push([f.cw, "checked daily by the robot", "#B42318"]);
    if (r.dep) steps.push([f.k === "won" ? "SAFE-T money paid" : "Money in bank", fmtD(r.dep) + (r.d != null && (f.k === "paid" || f.k === "short") ? " · " + r.d + " days after " + (r.dv ? "delivery" : "order") : ""), "#1E7A4B"]);
    if (c.st === "filed" || c.st === "rejected") steps.push([c.st === "rejected" ? "Claim rejected" : "SAFE-T filed", fmtD(c.at) + (c.id ? " · ID " + c.id : "") + (c.by ? " · by " + c.by : ""), "#5B3E9E"]);
    if (f.rcv) steps.push(["Item came back", f.rcv, "#1E7A4B"]);
    if (c.case) steps.push(["Seller Support case raised", fmtD(c.case), "#5B3E9E"]);
    var body = "";
    if (f.k === "claim") body += '<div class="sec"><span class="pc-cd ' + (f.left <= ALERT ? "red" : "amb") + '" style="font-size:13px;padding:8px 12px">⏰ ' + f.left + " days left to file · by " + fmtD(f.cb + CL.win * DAY) + "</span></div>";
    body += '<div class="sec"><h4>What happened</h4><div class="tl">' + steps.map(function (x) { return '<div style="--c:' + x[2] + '">' + esc(x[0]) + "<small>" + esc(x[1]) + "</small></div>"; }).join("") + "</div></div>";
    body += '<div class="sec"><h4>Money</h4><div class="brk"><div><span>Order value (incl. shipping)</span><b>' + rs(r.v) + "</b></div>" +
      (r.am != null ? "<div><span>" + (f.k === "won" ? "SAFE-T reimbursed" : "Paid by Amazon (after fees)") + '</span><b class="pc-pos">' + rs(r.am) + "</b></div>" : "<div><span>Paid by Amazon</span><b>not yet</b></div>") +
      (r.x ? "<div><span>Extra deduction · " + esc((r.xd || []).join(", ")) + '</span><b class="pc-neg">' + rs(r.x) + "</b></div>" : "") +
      (r.rf ? '<div><span>Refund to buyer</span><b class="pc-neg">−' + rs(r.rf) + "</b></div>" : "") +
      "<div><span>Net so far</span><b>" + rs((r.am || 0) - (f.k === "won" ? 0 : (r.rf || 0))) + "</b></div></div></div>";
    if (f.k === "claim" || f.k === "filed") {
      body += '<div class="sec"><h4>Proof checklist</h4><div class="chk"><div><i class="y">✓</i>Order ID and refund date — in the text below</div><div><i class="' + (r.aw ? "y" : "no") + '">' + (r.aw ? "✓" : "!") + "</i>Courier tracking" + (r.aw ? " — AWB " + esc(r.aw) + " (" + esc(r.cr) + ")" : " — not found, add a screenshot") + '</div><div><i class="no">!</i>Packing / unboxing video or photos — add if you have them</div></div></div>' +
        '<div class="sec"><h4>Claim text · copy and paste</h4><div class="ct">' + esc(claimText(r)) + "</div></div>" +
        '<div class="sec"><h4>Claim ID (after filing)</h4><input class="f" id="pcClaimId" placeholder="e.g. 78530-23252-3350252" value="' + esc(c.id || "") + '"></div>';
    }
    if (f.k === "late" || f.k === "short") body += '<div class="sec"><h4>Seller Support case text</h4><div class="ct">' + esc(caseText([r])) + "</div></div>";
    body += '<div class="sec"><h4>Assigned to</h4><input class="f" id="pcWho" placeholder="Employee name" value="' + esc(c.who || "") + '"></div>';
    var btn = function (k, t, cls) { return '<button class="pc-btn ' + (cls || "sec") + '" data-d="' + k + '">' + t + "</button>"; }, foot = "";
    if (f.k === "claim") foot = btn("copy", "📋 Copy claim text", "gold") + btn("sc", "Open order in Seller Central ↗") + btn("filed", "✓ Mark filed") + btn("back", "Item came back") + btn("skip", "Not a claim");
    else if (f.k === "filed") foot = btn("won", "✓ Claim won", "gold") + btn("rejected", "Rejected") + btn("copy", "Copy claim text") + btn("sc", "Seller Central ↗");
    else if (f.k === "late" || f.k === "short") foot = btn("casecopy", "✉ Copy case text", "gold") + btn("sc", "Open order ↗");
    else if (f.k === "back" && !(r.bw && c.st !== "back" && !f.rcv)) foot = btn("dmg", "Item damaged / wrong — claim it", "gold");
    else if (f.k === "back") foot = btn("backok", "✓ Item came back");
    foot += btn("save", "Save", "sec") + btn("close", "Close", "sec");
    $("pcDr").innerHTML = '<div class="dh"><div><div class="k">' + a[1] + " · " + (r.e ? "Easy Ship" : "Self-ship") + "</div><h3>" + esc(r.n || "Order") + '</h3><span class="mono" style="font:11.5px ui-monospace,Menlo,monospace;color:#4A5468">' + r.o + '</span> <span class="pc-pill pc-' + s.c + '" style="margin-left:6px"><i></i>' + (f.k === "filed" && c.st === "rejected" ? "Claim rejected" : s.l) + '</span></div><button class="dx" data-d="close">×</button></div><div class="db">' + body + '</div><div class="df">' + foot + "</div>";
    $("pcOv").classList.add("on"); $("pcDr").classList.add("on");
    $("pcDr").onclick = function (e) {
      var b = e.target.closest("[data-d]"); if (!b) return; var k = b.dataset.d, who = ($("pcWho") || {}).value, cid = ($("pcClaimId") || {}).value, by = me(), now = Date.now(), base = { by: by, who: who || c.who || "" };
      if (k === "close") return closeDrawer();
      if (k === "copy") return copy(claimText(r), "✓ Claim text copied");
      if (k === "casecopy") { copy(caseText([r]), "✓ Case text copied"); return saveClaims(mk(r.o, Object.assign(base, { case: now })), "✓ Case text copied · marked as raised"); }
      if (k === "sc") return window.open("https://sellercentral.amazon.in/orders-v3/order/" + r.o, "_blank");
      var map = { filed: "filed", won: "won", rejected: "rejected", back: "back", skip: "skip", dmg: "dmg", backok: "back", save: c.st || "" };
      var p = Object.assign(base, { st: map[k], at: k === "save" ? c.at || now : now }); if (cid != null) p.id = cid.trim();
      if (k === "dmg") p.cb = now;
      closeDrawer(); saveClaims(mk(r.o, p), { filed: "✓ Marked as filed", won: "✓ Claim won", rejected: "Marked rejected", back: "✓ Item came back", skip: "Removed from claims", dmg: "✓ Added to claims", backok: "✓ Item came back", save: "✓ Saved" }[k]);
    };
  }
  function mk(id, p) { var o = {}; o[id] = p; return o; }
  function closeDrawer() { $("pcOv").classList.remove("on"); $("pcDr").classList.remove("on"); }
  /* ───── File claims one by one (owner 13 Dec 2026: "make it as simple as possible") ─────
     Amazon has no API to file SAFE-T claims, so staff file them in Seller Central. This walks through them one at a time:
     ① copy order ID + open SAFE-T page  ② copy claim text  ③ Filed → next. Grouped by account (log in once per account). */
  var SAFET_URL = "https://sellercentral.amazon.in/safet-claims/";
  function fileWizard(list) {
    var mn = {}; list.forEach(function (r) { mn[r.acct] = Math.min(mn[r.acct] == null ? 999 : mn[r.acct], r.f.left); });   // most urgent account first
    list = list.slice().sort(function (a, b) { return (mn[a.acct] - mn[b.acct]) || String(a.acct).localeCompare(String(b.acct)) || (a.f.left - b.f.left); });
    var W = { i: 0, done: {}, n: { filed: 0, skip: 0, no: 0 } };
    function step() {
      if (W.i >= list.length) {
        $("pcDr").innerHTML = '<div class="dh"><div><div class="k">File SAFE-T claims</div><h3>All done 🎉</h3></div><button class="dx" data-w="close">×</button></div><div class="db"><div class="pw-end"><b>' + W.n.filed + '</b> filed · <b>' + W.n.skip + '</b> skipped · <b>' + W.n.no + '</b> not a claim</div><p class="pw-hint">Filed claims move to <b>Claim filed</b>. When Amazon replies, open the order and press Claim won / Rejected.</p></div><div class="df"><button class="pc-btn pri" data-w="close">Close</button></div>';
        return;
      }
      var r = list[W.i], a = acctOf(r.acct), prev = list[W.i - 1], newAcct = !prev || prev.acct !== r.acct, d = W.done[r.o] || {}, pct = Math.round(W.i / list.length * 100);
      $("pcDr").innerHTML = '<div class="dh"><div style="flex:1"><div class="k">File SAFE-T claims · ' + (W.i + 1) + ' of ' + list.length + '</div><div class="pw-bar"><i style="width:' + pct + '%"></i></div></div><button class="dx" data-w="close" title="Stop (you can continue later)">×</button></div>' +
        '<div class="db">' +
        (newAcct ? '<div class="pw-acct"><span class="ac"><i style="background:' + a[2] + '">' + a[1][0] + '</i></span><div><b>Log in to Seller Central as ' + esc(a[1]) + '</b><small>' + list.filter(function (x) { return x.acct === r.acct; }).length + ' claim(s) for this account</small></div></div>' : '') +
        '<div class="pw-ord"><div class="pw-id">' + r.o + '</div><div class="pw-nm">' + esc(r.n || "") + '</div><div class="pw-meta"><b class="pc-neg">' + rs(r.rf || r.v) + '</b> to claim · <span class="pc-cd ' + (r.f.left <= ALERT ? 'red' : 'amb') + '">' + r.f.left + ' days left</span></div><div class="pw-why">' + esc(r.f.cw || "") + '</div></div>' +
        '<button class="pw-step' + (d.a ? ' ok' : '') + '" data-w="a"><span>' + (d.a ? '✓' : '1') + '</span><div><b>Copy order ID &amp; open SAFE-T page</b><small>In Seller Central: File new claim → paste the order ID (Ctrl+V)</small></div></button>' +
        '<button class="pw-step' + (d.b ? ' ok' : '') + '" data-w="b"><span>' + (d.b ? '✓' : '2') + '</span><div><b>Copy claim text</b><small>Paste it in the claim description · no photos needed</small></div></button>' +
        '<div class="ct" style="margin:8px 0 12px">' + esc(claimText(r)) + '</div>' +
        '<label class="pw-lbl">Claim ID from Amazon <i>(optional)</i><input class="f" id="pwId" placeholder="e.g. 78530-23252-3350252"></label>' +
        '<p class="pw-hint">SAFE-T page not opening? In Seller Central go to <b>Orders → Manage SAFE-T Claims</b>.</p></div>' +
        '<div class="df"><button class="pc-btn gold pw-big" data-w="filed">③ Filed ✓ — next</button><button class="pc-btn sec" data-w="skip">Skip</button><button class="pc-btn sec" data-w="no">Not a claim</button></div>';
      setTimeout(function () { var x = $("pwId"); x && x.addEventListener("keydown", function (e) { if (e.key === "Enter") $("pcDr").querySelector('[data-w="filed"]').click(); }); }, 0);
    }
    $("pcOv").classList.add("on"); $("pcDr").classList.add("on", "pw"); step();
    $("pcDr").onclick = function (e) {
      var b = e.target.closest("[data-w]"); if (!b) return; var k = b.dataset.w, r = list[W.i];
      if (k === "close") { $("pcDr").classList.remove("pw"); closeDrawer(); if (W.n.filed + W.n.no) { build(); render(); } return; }
      var d = W.done[r.o] || (W.done[r.o] = {});
      if (k === "a") { copy(r.o, "✓ Order ID copied — paste it in Seller Central"); window.open(SAFET_URL, "aikm_safet"); d.a = 1; return step(); }
      if (k === "b") { copy(claimText(r), "✓ Claim text copied — paste it as the description"); d.b = 1; return step(); }
      if (k === "filed" || k === "no") {
        var id = (($("pwId") || {}).value || "").trim(), p = { st: k === "filed" ? "filed" : "skip", at: Date.now(), by: me() }; if (id) p.id = id;
        var db = dbM(); CL.c[r.o] = Object.assign({}, CL.c[r.o] || {}, p); S.sel.delete(r.o);
        db && db.collection("aikm_admin").doc("payClaims").set({ c: mk(r.o, p), savedAt: new Date().toISOString() }, { merge: true }).catch(function (er) { toast("⚠ Not saved — " + (er.message || er), true); });
        W.n[k === "filed" ? "filed" : "no"]++;
      } else W.n.skip++;
      W.i++; step();
    };
  }
  /* 3-DAY SAFE-T CHECK (owner 19 Dec 2026): one order at a time - open the SAFE-T page, read Amazon's message, press what it says.
     "Eligible" -> c.sf elig (claim, file within 3 days of refund; the claim text + Filed button follow right here);
     "50-day message" -> c.sf auto (Amazon reimburses by itself; a claim comes back only if nothing is paid after 50 days). 1 write per order. */
  function checkWizard(list) {
    list = list.slice().sort(function (a, b) { return String(a.acct).localeCompare(String(b.acct)) || ((a.f.dl || 0) - (b.f.dl || 0)); });
    var W = { i: 0, el: false, n: { elig: 0, auto: 0, skip: 0 } };
    function save(o, p) { var db = dbM(); CL.c[o] = Object.assign({}, CL.c[o] || {}, p); db && db.collection("aikm_admin").doc("payClaims").set({ c: mk(o, p), savedAt: new Date().toISOString() }, { merge: true }).catch(function (er) { toast("⚠ Not saved — " + (er.message || er), true); }); }
    function step() {
      if (W.i >= list.length) {
        $("pcDr").innerHTML = '<div class="dh"><div><div class="k">Check SAFE-T</div><h3>All checked 🎉</h3></div><button class="dx" data-w="close">×</button></div><div class="db"><div class="pw-end"><b>' + W.n.elig + '</b> eligible (filed) · <b>' + W.n.auto + '</b> Amazon auto-reimburses · <b>' + W.n.skip + '</b> skipped</div></div><div class="df"><button class="pc-btn pri" data-w="close">Close</button></div>';
        return;
      }
      var r = list[W.i], a = acctOf(r.acct), prev = list[W.i - 1], newAcct = !prev || prev.acct !== r.acct, pct = Math.round(W.i / list.length * 100);
      var dl = r.rd ? r.rd + 3 * DAY : 0, left = dl ? Math.ceil((dl - Date.now()) / DAY) : 0;
      $("pcDr").innerHTML = '<div class="dh"><div style="flex:1"><div class="k">Check SAFE-T · ' + (W.i + 1) + ' of ' + list.length + '</div><div class="pw-bar"><i style="width:' + pct + '%"></i></div></div><button class="dx" data-w="close" title="Stop (continue later)">×</button></div>' +
        '<div class="db">' +
        (newAcct ? '<div class="pw-acct"><span class="ac"><i style="background:' + a[2] + '">' + a[1][0] + '</i></span><div><b>Log in to Seller Central as ' + esc(a[1]) + '</b><small>' + list.filter(function (x) { return x.acct === r.acct; }).length + ' order(s) to check for this account</small></div></div>' : '') +
        '<div class="pw-ord"><div class="pw-id">' + r.o + '</div><div class="pw-nm">' + esc(r.n || "") + '</div><div class="pw-meta"><b class="pc-neg">Refund ' + rs(r.rf || 0) + '</b> on ' + fmtD(r.rd) + ' · <span class="pc-cd ' + (left <= 1 ? 'red' : 'amb') + '">' + Math.max(0, left) + ' day(s) left to file</span></div></div>' +
        '<button class="pw-step" data-w="a"><span>1</span><div><b>Copy order ID &amp; open SAFE-T page</b><small>File new claim → paste the order ID → look at the product box</small></div></button>' +
        (W.el ?
          '<button class="pw-step ok" data-w="b"><span>2</span><div><b>Copy claim text</b><small>Paste it in the claim description · no photos needed</small></div></button>' +
          '<div class="ct" style="margin:8px 0 12px">' + esc(claimText(r)) + '</div>' +
          '<label class="pw-lbl">Claim ID from Amazon <i>(optional)</i><input class="f" id="pwId" placeholder="e.g. 78530-23252-3350252"></label></div>' +
          '<div class="df"><button class="pc-btn gold pw-big" data-w="filed">③ Filed ✓ — next</button><button class="pc-btn sec" data-w="back">Back</button></div>'
        :
          '<div style="font:600 13px Lexend,sans-serif;margin:14px 0 8px">2 · What does Amazon show for this order?</div>' +
          '<button class="pw-step" data-w="elig" style="border-color:#1E7A4B"><span style="background:#1E7A4B">✓</span><div><b>I can tick the product — it is ELIGIBLE</b><small>File the claim now (within 3 days of the refund)</small></div></button>' +
          '<button class="pw-step" data-w="auto"><span style="background:#1F4E8C">50</span><div><b>Red message: "reimbursement within 50 days of refund date"</b><small>Amazon pays by itself · no claim needed</small></div></button></div>' +
          '<div class="df"><button class="pc-btn sec" data-w="skip">Skip for now</button></div>');
    }
    $("pcOv").classList.add("on"); $("pcDr").classList.add("on", "pw"); step();
    $("pcDr").onclick = function (e) {
      var b = e.target.closest("[data-w]"); if (!b) return; var k = b.dataset.w, r = list[W.i];
      if (k === "close") { $("pcDr").classList.remove("pw"); closeDrawer(); build(); render(); return; }
      if (k === "a") { copy(r.o, "✓ Order ID copied — paste it in Seller Central"); window.open(SAFET_URL, "aikm_safet"); return; }
      if (k === "b") return copy(claimText(r), "✓ Claim text copied — paste it as the description");
      if (k === "elig") { save(r.o, { sf: "elig", sfAt: Date.now(), by: me() }); W.el = true; return step(); }
      if (k === "back") { W.el = false; return step(); }
      if (k === "auto") { save(r.o, { sf: "auto", sfAt: Date.now(), by: me() }); W.n.auto++; }
      else if (k === "filed") { var id = (($("pwId") || {}).value || "").trim(), p = { st: "filed", at: Date.now(), by: me() }; if (id) p.id = id; save(r.o, p); W.n.elig++; }
      else W.n.skip++;
      W.el = false; W.i++; step();
    };
  }
  function bulkTexts(list) { return safetWizard(list); }
  /* ONE SAFE-T WIZARD (owner 19 Dec 2026): per order ① open SAFE-T (order ID copied) ② press what Amazon shows:
     claim form -> claim text + Filed (c.sf elig + st filed) · red 50-day message -> c.sf auto · Skip / Not a claim (st skip). 1 write per order. */
  function safetWizard(list) {
    list = list.slice().sort(function (a, b) { return String(a.acct).localeCompare(String(b.acct)) || ((a.f.left == null ? 99 : a.f.left) - (b.f.left == null ? 99 : b.f.left)); });
    var W = { i: 0, form: false, n: { filed: 0, auto: 0, skip: 0, no: 0 } };
    function save(o, p) { var db = dbM(); CL.c[o] = Object.assign({}, CL.c[o] || {}, p); S.sel.delete(o); db && db.collection("aikm_admin").doc("payClaims").set({ c: mk(o, p), savedAt: new Date().toISOString() }, { merge: true }).catch(function (er) { toast("⚠ Not saved — " + (er.message || er), true); }); }
    function step() {
      var D = $("pcDr");
      if (W.i >= list.length) {
        D.innerHTML = '<div class="dh"><div><div class="k">SAFE-T claims</div><h3>All done 🎉</h3></div><button class="dx" data-w="close">×</button></div><div class="db"><div class="pw-end"><b>' + W.n.filed + '</b> filed · <b>' + W.n.auto + '</b> Amazon pays by itself · <b>' + W.n.skip + '</b> skipped · <b>' + W.n.no + '</b> not a claim</div><p class="pw-hint">Filed claims move to <b>Claim filed</b>. When Amazon replies, open the order and press Claim won / Rejected.</p></div><div class="df"><button class="pc-btn pri" data-w="close">Close</button></div>';
        return;
      }
      var r = list[W.i], a = acctOf(r.acct), pct = Math.round(W.i / list.length * 100), left = r.f.left;
      var dl = left == null ? "File as soon as possible" : left <= 0 ? "Deadline today" : left + " day(s) left to file";
      D.innerHTML = '<div class="dh"><div style="flex:1"><div class="k">SAFE-T claims · ' + (W.i + 1) + ' of ' + list.length + '</div><div class="pw-bar"><i style="width:' + pct + '%"></i></div></div><button class="dx" data-w="close" title="Stop (continue later)">×</button></div>' +
        '<div class="db">' +
        '<div class="pw-acct"><span class="ac"><i style="background:' + a[2] + '">' + a[1][0] + '</i></span><div><b>Seller Central account: ' + esc(a[1]) + '</b><small>Make sure Seller Central is logged in to ' + esc(a[1]) + '</small></div></div>' +
        '<div class="pw-ord"><div class="pw-id">' + r.o + '</div><div class="pw-nm">' + esc(r.n || "") + '</div><div class="pw-meta"><b class="pc-neg">Refund ' + rs(r.rf || r.v) + '</b>' + (r.rd ? ' on ' + fmtD(r.rd) : '') + ' · <span class="pc-cd ' + (left != null && left <= ALERT ? 'red' : 'amb') + '">' + dl + '</span></div></div>' +
        '<button class="pw-step" data-w="a"><span>1</span><div><b>Open SAFE-T page</b><small>Order ID is copied · File new claim → paste it (Ctrl+V)</small></div></button>' +
        (W.form ?
          '<div style="font:600 13px Lexend,sans-serif;margin:14px 0 8px">2 · Tick the product, press Next, paste this text</div>' +
          '<button class="pw-step ok" data-w="b"><span>⧉</span><div><b>Copy claim text again</b><small>Already copied once · no photos needed</small></div></button>' +
          '<div class="ct" style="margin:8px 0 12px">' + esc(claimText(r)) + '</div>' +
          '<label class="pw-lbl">Claim ID from Amazon <i>(optional)</i><input class="f" id="pwId" placeholder="e.g. 78530-23252-3350252"></label></div>' +
          '<div class="df"><button class="pc-btn gold pw-big" data-w="filed">✓ Filed — next order</button><button class="pc-btn sec" data-w="back">Back</button></div>'
        :
          '<div style="font:600 13px Lexend,sans-serif;margin:14px 0 8px">2 · What does Amazon show?</div>' +
          '<button class="pw-step" data-w="form" style="border-color:#1E7A4B"><span style="background:#1E7A4B">✓</span><div><b>Claim form — product with a tick box</b><small>You can file · next we give you the claim text</small></div></button>' +
          '<button class="pw-step" data-w="auto"><span style="background:#1F4E8C">50</span><div><b>Red message — "reimbursement within 50 days"</b><small>Amazon pays by itself · nothing to file</small></div></button></div>' +
          '<div class="df"><button class="pc-btn sec" data-w="skip">Skip for now</button><button class="pc-btn sec" data-w="no">Not a claim</button></div>');
      setTimeout(function () { var x = $("pwId"); x && x.addEventListener("keydown", function (e) { if (e.key === "Enter") $("pcDr").querySelector('[data-w="filed"]').click(); }); }, 0);
    }
    $("pcOv").classList.add("on"); $("pcDr").classList.add("on", "pw"); step();
    $("pcDr").onclick = function (e) {
      var b = e.target.closest("[data-w]"); if (!b) return; var k = b.dataset.w, r = list[W.i];
      if (k === "close") { $("pcDr").classList.remove("pw"); closeDrawer(); build(); render(); return; }
      if (k === "a") { copy(r.o, "✓ Order ID copied — paste it in Seller Central"); window.open(SAFET_URL, "aikm_safet"); return; }
      if (k === "b") return copy(claimText(r), "✓ Claim text copied");
      if (k === "form") { W.form = true; copy(claimText(r), "✓ Claim text copied — paste it as the description"); return step(); }
      if (k === "back") { W.form = false; return step(); }
      if (k === "filed") { var id = (($("pwId") || {}).value || "").trim(), p = { st: "filed", sf: "elig", sfAt: Date.now(), at: Date.now(), by: me() }; if (id) p.id = id; save(r.o, p); W.n.filed++; }
      else if (k === "auto") { save(r.o, { sf: "auto", sfAt: Date.now(), by: me() }); W.n.auto++; }
      else if (k === "no") { save(r.o, { st: "skip", at: Date.now(), by: me() }); W.n.no++; }
      else W.n.skip++;
      W.form = false; W.i++; step();
    };
  }
  /* ───── page ───── */
  function isOpen() { var p = $("spapiRpanel-" + ID); return !!(p && p.classList.contains("active")); }
  function shell() {
    var st = document.createElement("style"); st.id = "pcCss"; st.textContent = css; document.head.appendChild(st);
    ["pcBulk", "pcOv", "pcDr", "pcToast"].forEach(function (id) { if ($(id)) return; var d = document.createElement(id === "pcDr" ? "aside" : "div"); d.id = id; d.className = { pcBulk: "pc-bulk", pcOv: "pc-ov", pcDr: "pc-dr", pcToast: "" }[id]; document.body.appendChild(d); });
    $("pcBulk").innerHTML = '<div class="n"><span id="pcBN">0</span> selected<small id="pcBAmt">₹0</small></div><div class="dv"></div><button class="b g" data-b="safet">🛡 File claims</button><button class="b" data-b="filed">✓ Mark filed</button><button class="b" data-b="case">✉ Raise case</button><button class="b" data-b="assign">👤 Assign to</button><button class="b" data-b="xl">⬇ Excel</button><button class="x" data-b="clear" title="Clear selection">×</button>';
    $("pcOv").onclick = closeDrawer; document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeDrawer(); });
    $("pcBulk").onclick = function (e) {
      var b = e.target.closest("[data-b]"); if (!b) return; var k = b.dataset.b, sel = selRows();
      if (k === "clear") return clearSel();
      if (k === "safet") { var cl = sel.filter(isSafe); if (!cl.length) return toast("Pick orders in \"SAFE-T claims\" first", true); return safetWizard(cl); }
      if (k === "filed") { var c2 = sel.filter(isSafe); if (!c2.length) return toast("Pick orders in \"SAFE-T claims\" first", true); var p = {}, by = me(), now = Date.now(); c2.forEach(function (r) { p[r.o] = { st: "filed", at: now, by: by }; }); clearSel(); return saveClaims(p, "✓ " + c2.length + " marked as filed"); }
      if (k === "case") { var c3 = sel.filter(function (r) { return r.f.k === "late" || r.f.k === "short"; }); if (!c3.length) return toast("Pick Late payment or Less money orders", true); copy(caseText(c3), "✓ Case text copied"); var p3 = {}, n3 = Date.now(); c3.forEach(function (r) { p3[r.o] = { case: n3, by: me() }; }); return saveClaims(p3, "✓ Case text copied for " + c3.length + " orders · marked as raised"); }
      if (k === "assign") { var who = prompt("Assign " + sel.length + " orders to which employee?", S.who || ""); if (!who) return; var p4 = {}; sel.forEach(function (r) { p4[r.o] = { who: who.trim() }; }); clearSel(); return saveClaims(p4, "✓ " + sel.length + " orders assigned to " + who.trim()); }
      if (k === "xl") return csv(sel, "Payments_selected");
    };
    var panel = $("spapiRpanel-" + ID);
    panel.innerHTML = '<div id="pcRoot">' +
      '<div class="pc-top" id="pcTop"><div class="pc-seg" id="pcAcct"></div><span class="pc-sync"><i></i><span id="pcSyncTxt">Loading…</span></span><button class="pc-gh2" id="pcHelp" title="How to use">? How to use</button><button class="pc-gh2" id="pcWin" title="SAFE-T filing window">⚙ SAFE-T window</button><button class="pc-gh2" id="pcRetUp" title="Upload the Return Logs export from OMS Guru (Returns → Return Logs → Export)">⬆ OMS return log</button><input type="file" id="pcRetFile" accept=".csv,text/csv" hidden><button class="pc-gh2" id="pcRef">↻ Refresh</button></div>' +
      '<section class="pc-guide" id="pcGuide"><div class="pc-gh"><b>How to use</b><span>3 steps · every morning</span></div>' +
      '<div class="pc-step"><i>1</i><div><b>Pick the account at the top of the page</b><span>Log in to the SAME account in Seller Central.</span></div></div>' +
      '<div class="pc-step"><i>2</i><div><b>Press "Do SAFE-T claims"</b><span>One order at a time: open SAFE-T → claim form? file it · red 50-day message? press that.</span></div></div>' +
      '<div class="pc-step"><i>3</i><div><b>Then "Late payment"</b><span>Tick all → "Raise case" copies one Seller Support text per account.</span></div></div></section>' +
      '<div class="pc-sh"><span>Money overview</span><i></i></div>' +
      '<section class="pc-money" id="pcMoney"></section>' +
      '<div class="pc-sh"><span>Orders by status</span><i></i></div>' +
      '<section class="pc-tiles" id="pcTiles"></section>' +
      '<section class="pc-card"><div class="pc-th"><div><b id="pcTblT">Orders</b><span id="pcTblS"></span></div><span style="display:flex;gap:10px;align-items:center"><button class="pc-btn pri" id="pcChkAll" style="display:none">🔎 Check SAFE-T</button><button class="pc-btn gold" id="pcFileAll" style="display:none">🛡 File claims one by one</button><span class="pc-cnt" id="pcCount"></span></span></div>' +
      '<div class="pc-fbar ap-tools"><label class="ap-search"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="pcQ" placeholder="Search order ID, product, AWB…"></label>' +
      '<select class="pc-sel" id="pcShip"><option value="">All shipping</option><option value="S">Self-ship</option><option value="E">Easy Ship</option></select>' +
      '<select class="pc-sel" id="pcDate"><option value="60">Last 60 days</option><option value="30">Last 30 days</option><option value="7">Last 7 days</option></select>' +
      '<select class="pc-sel" id="pcAmt"><option value="0">Any amount</option><option value="500">Above ₹500</option><option value="200">Above ₹200</option></select>' +
      '<select class="pc-sel" id="pcWhoF"><option value="">Anyone</option></select>' +
      '<select class="pc-sel" id="pcSort"><option value="urgent">Sort: Most urgent first</option><option value="new">Newest first</option><option value="old">Oldest first</option><option value="amt">Highest amount first</option><option value="days">Most days waiting</option></select>' +
      '<button class="pc-gh2" id="pcClear">Clear filters</button><button class="pc-gh2" id="pcXl">⬇ Excel</button></div>' +
      '<div class="pc-chips" id="pcChips"></div>' +
      '<div class="pc-scroll" id="pcScroll"><table><thead><tr><th style="width:36px"><input type="checkbox" class="cb" id="pcAll" title="Select all shown"></th><th>Order</th><th>Product</th><th>Account</th><th>Status</th><th class="r">Amount</th><th>Days</th><th>What to do</th></tr></thead><tbody id="pcRows"></tbody></table><div class="pc-load" id="pcSent"></div></div></section></div>';
    io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }); }, { root: $("pcScroll") });
    more_io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) more(); }, { root: $("pcScroll"), rootMargin: "300px" }); more_io.observe($("pcSent"));
    $("pcAcct").innerHTML = [["all", "All accounts"]].concat(ACC).map(function (a) { return '<button data-a="' + a[0] + '" class="' + (a[0] === S.acct ? "on" : "") + '">' + a[1] + "</button>"; }).join("");
    $("pcAcct").onclick = function (e) { var b = e.target.closest("[data-a]"); if (!b) return; S.acct = b.dataset.a; Array.prototype.forEach.call($("pcAcct").children, function (x) { x.classList.toggle("on", x === b); }); clearSel(); load(); try { window.dispatchEvent(new CustomEvent("aikm-pay-acct", { detail: S.acct })); } catch (er) {} };
    $("pcTiles").onclick = function (e) { var t = e.target.closest("[data-t]"); if (t) { S.tile = t.dataset.t; render(); } };
    var qt; $("pcQ").oninput = function (e) { clearTimeout(qt); qt = setTimeout(function () { S.q = e.target.value.trim().toLowerCase(); render(); }, 200); };
    $("pcShip").onchange = function (e) { S.ship = e.target.value; render(); };
    $("pcDate").onchange = function (e) { S.date = +e.target.value; render(); };
    $("pcAmt").onchange = function (e) { S.amt = +e.target.value; render(); };
    $("pcWhoF").onchange = function (e) { S.who = e.target.value; render(); };
    $("pcSort").onchange = function (e) { S.sort = e.target.value; render(); };
    $("pcChips").onclick = function (e) {
      var b = e.target.closest("[data-c]"); if (!b) return; var k = b.dataset.c;
      if (k === "tile") S.tile = "all"; if (k === "ship") { S.ship = ""; $("pcShip").value = ""; } if (k === "amt") { S.amt = 0; $("pcAmt").value = "0"; }
      if (k === "date") { S.date = 60; $("pcDate").value = "60"; } if (k === "q") { S.q = ""; $("pcQ").value = ""; } if (k === "who") { S.who = ""; $("pcWhoF").value = ""; } render();
    };
    $("pcClear").onclick = function () { Object.assign(S, { tile: "all", q: "", ship: "", amt: 0, date: 60, who: "" }); ["pcQ", "pcShip", "pcWhoF"].forEach(function (i) { $(i).value = ""; }); $("pcAmt").value = "0"; $("pcDate").value = "60"; render(); };
    $("pcXl").onclick = function () { csv(S.list, "Payments_" + (S.acct === "all" ? "all" : acctOf(S.acct)[1].replace(/\s+/g, "_"))); };
    $("pcRef").onclick = function () { load(true); };
    $("pcChkAll").onclick = function () { var l = (S.rows || S.list).filter(function (r) { return r.f.k === "chk"; }); if (l.length) checkWizard(l); };
    $("pcFileAll").onclick = function () { var l = base().filter(isSafe); if (l.length) safetWizard(l); };
    $("pcRetUp").onclick = function () { $("pcRetFile").value = ""; $("pcRetFile").click(); };
    $("pcRetFile").onchange = function (e) { var f = e.target.files && e.target.files[0]; if (f) uploadReturnLog(f); };
    var hk = "aikm_pc_help", hOn = function () { try { return localStorage.getItem(hk) === "1"; } catch (e) { return false; } };
    $("pcGuide").classList.toggle("on", hOn()); $("pcHelp").classList.toggle("on", hOn());
    $("pcHelp").onclick = function () { var on = !$("pcGuide").classList.contains("on"); $("pcGuide").classList.toggle("on", on); this.classList.toggle("on", on); try { localStorage.setItem(hk, on ? "1" : "0"); } catch (e) {} };
    $("pcWin").onclick = function () {
      var v = prompt("SAFE-T filing window in days (Amazon's deadline to raise a claim). Check Seller Central's current rule.", CL.win); if (v == null) return; var n = parseInt(v, 10); if (!(n >= 7 && n <= 120)) return toast("Enter 7 to 120 days", true);
      CL.win = n; var db = dbM(); db && db.collection("aikm_admin").doc("payClaims").set({ win: n }, { merge: true }).then(function () { toast("✓ SAFE-T window set to " + n + " days"); }); build(); render();
    };
    $("pcAll").onchange = function (e) {
      S.list.forEach(function (r) { e.target.checked ? S.sel.add(r.o) : S.sel.delete(r.o); });
      Array.prototype.forEach.call($("pcRows").querySelectorAll("tr[data-id]"), function (r) { r.classList.toggle("sel", e.target.checked); r.querySelector("[data-cb]").checked = e.target.checked; });
      syncSel(); if (e.target.checked && S.list.length > S.shown) toast("All " + S.list.length + " orders selected (including ones not yet scrolled)");
    };
    $("pcRows").onclick = function (e) {
      var tr = e.target.closest("tr[data-id]"); if (!tr) return; var id = tr.dataset.id;
      if (e.target.matches("[data-cb]")) { e.target.checked ? S.sel.add(id) : S.sel.delete(id); tr.classList.toggle("sel", e.target.checked); return syncSel(); }
      var a = e.target.closest("[data-a]"), r = S.rows.find(function (x) { return x.o === id; });
      if (a && a.dataset.a === "case" && r) { copy(caseText([r]), "✓ Case text copied"); return saveClaims(mk(id, { case: Date.now(), by: me() }), "✓ Case text copied · marked as raised"); }
      if (a && a.dataset.a === "dmg" && r && !confirm("Item came back damaged, used or wrong?\nIt moves to \"Claim money\" so you can raise a SAFE-T claim.")) return;
      if (a && a.dataset.a === "open" && r && r.f.k === "claim") return safetWizard([r]);
      if (a && a.dataset.a === "chk" && r) return safetWizard([r]);
      if (a && a.dataset.a === "dmg") return saveClaims(mk(id, { st: "dmg", at: Date.now(), cb: Date.now(), by: me() }), "✓ Added to claims");
      openDrawer(id);
    };
  }
  function whoOptions() { var s = {}; Object.values(CL.c).forEach(function (c) { if (c && c.who) s[c.who] = 1; }); var cur = S.who; $("pcWhoF").innerHTML = '<option value="">Anyone</option>' + Object.keys(s).sort().map(function (w) { return '<option' + (w === cur ? " selected" : "") + ">" + esc(w) + "</option>"; }).join(""); }
  function load(force) {
    if (loading && !force) return loading;
    $("pcRows").innerHTML = '<tr class="in"><td colspan="8"><div class="pc-load"><span class="spin"></span>Loading payments…</div></td></tr>'; $("pcSent").innerHTML = "";
    var accts = S.acct === "all" ? ACC.map(function (a) { return a[0]; }) : [S.acct];
    loading = Promise.all([loadClaims(force)].concat(accts.map(function (a) { return loadAcct(a, force); }))).then(function () { loading = null; build(); whoOptions(); syncInfo(); render(); });
    return loading;
  }
  /* FOLLOW THE PAGE ACCOUNT (owner 19 Dec 2026, "when we switch to a particular account it shows the details"):
     the Amazon page's account switch (spapiCurrentAccount) picks the account here + in the 2 other views (event aikm-pay-acct). */
  function pageAcct() { try { var a = spapiCurrentAccount; return ACC.some(function (x) { return x[0] === a; }) ? a : ""; } catch (e) { return ""; } }
  var lastPage = "";
  function followPage(force) {
    var a = pageAcct(); if (!a || (a === lastPage && !force)) return; lastPage = a;
    if (S.acct === a && !force) return; S.acct = a;
    if ($("pcAcct")) { Array.prototype.forEach.call($("pcAcct").children, function (x) { x.classList.toggle("on", x.dataset.a === a); }); clearSel(); load(); }
    try { window.dispatchEvent(new CustomEvent("aikm-pay-acct", { detail: a })); } catch (e) {}
  }
  window.aikmPayAcct = function () { return S.acct; };
  setInterval(function () { followPage(false); }, 1500);
  function setup() {
    var bar = $("spapiRtabbar"), last = $("spapiRpanel-pricing"); if (!bar || !last || $("pcTab")) return !!$("pcTab");
    bar.insertAdjacentHTML("beforeend", '<button class="rtabbtn" id="pcTab" data-spapi-r="' + ID + '"><i class="ti ti-currency-rupee"></i>Payments &amp; Claims <span class="rtab-count" id="pcTabCnt" title="Claims + late payments">·</span></button>');
    last.insertAdjacentHTML("afterend", '<div class="rpanel" id="spapiRpanel-' + ID + '"></div>');
    var built = false, sw = window.switchSpapiSubtabKpi;
    window.switchSpapiSubtabKpi = function (n) { sw.apply(this, arguments); if (n === ID) { if (!built) { built = true; var pa = pageAcct(); if (pa) { S.acct = pa; lastPage = pa; } shell(); } load(); } syncSel && $("pcBulk") && syncSel(); };
    var qs = new URLSearchParams(location.search); if (qs.get("tab") === ID) setTimeout(function () { window.switchSpapiSubtabKpi(ID); }, 600);
    return true;
  }
  (function wait(n) { if (typeof window.switchSpapiSubtabKpi === "function" && setup()) return; if (n < 120) setTimeout(function () { wait(n + 1); }, 500); })(0);
})();

/* ===== "Return not received · Easy Ship" view inside Payments & Claims (owner 11 Dec 2026) - keep this block ===== */
(function () { try { if (document.getElementById("aikmRnrJs")) return;
  function add(ref) { if (document.getElementById("aikmRnrJs")) return; var s = document.createElement("script"); s.id = "aikmRnrJs"; s.defer = true;
    var __u = "https://cdn.jsdelivr.net/gh/pransu49/oms-sync@" + ref + "/console/return-not-received.js" + (ref === "main" ? "?v=" + Math.floor(Date.now() / 6e5) : ""); if (ref === "main") { fetch("https://raw.githubusercontent.com/pransu49/oms-sync/main/console/return-not-received.js?t=" + Math.floor(Date.now() / 6e4)).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { s.src = URL.createObjectURL(new Blob([t], { type: "text/javascript" })); }).catch(function () { s.src = __u; }); } else s.src = __u; s.onerror = function () { if (ref !== "main") { s.remove(); add("main"); } }; document.head.appendChild(s); }
  var done = false, t = setTimeout(function () { if (!done) { done = true; add("main"); } }, 4000);
  fetch("https://api.github.com/repos/pransu49/oms-sync/commits?path=console/return-not-received.js&per_page=1")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (done) return; done = true; clearTimeout(t); add(j && j[0] && j[0].sha ? j[0].sha : "main"); })
    .catch(function () { if (!done) { done = true; clearTimeout(t); add("main"); } });
} catch (e) {} })();
