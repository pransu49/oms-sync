/**
 * AIKM - RETURN OTP reader (one copy in each Gmail that gets the return OTP emails)
 * Shows today's return OTP on the console: ATS RTO -> Return OTP.
 * It only READS the OTP emails of Amazon Shipping and Flipkart. It sends nothing, changes nothing, saves nothing.
 * Only signed-in AIKM staff get an answer.
 */
/* in:anywhere = also Trash: unread OTP mails were found deleted there (1 Jan 2027) */
var QUERY = 'in:anywhere (from:shipping.amazon.in OR (from:rmo.flipkart.com subject:OTP)) newer_than:2d';
var DB = 'https://firestore.googleapis.com/v1/projects/aikm--order-file/databases/(default)/documents/aikm_admin/__staffcheck';

function doGet() { return out_({ ok: false, error: 'Open this from the AIKM console.' }); }
function doPost(e) {
  try {
    var b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!staff_(b.idt)) return out_({ ok: false, error: 'Not allowed. Sign in to the console with a staff account.' });
    return out_({ ok: true, mail: Session.getEffectiveUser().getEmail(), at: Date.now(), list: readOtp_() });
  } catch (err) { return out_({ ok: false, error: String(err && err.message || err).slice(0, 200) }); }
}
/* the database itself says who is staff: 200 / 404 = staff, anything else = no */
function staff_(t) {
  if (!t || typeof t !== 'string' || t.length < 100) return false;
  var c = UrlFetchApp.fetch(DB, { headers: { Authorization: 'Bearer ' + t }, muteHttpExceptions: true }).getResponseCode();
  return c === 200 || c === 404;
}
function readOtp_() {
  var L = [];
  GmailApp.search(QUERY, 0, 40).forEach(function (th) {
    th.getMessages().forEach(function (m) {
      if (Date.now() - m.getDate().getTime() > 2 * 864e5) return;
      var x = parseMail_(m.getFrom(), m.getSubject(), m.getBody(), m.getDate().getTime()); if (x) L.push(x);
    });
  });
  return tidy_(L, Date.now());
}
function text_(h) {
  return String(h || '').replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
}
function day_(ms) { return new Date(ms + 5.5 * 36e5).toISOString().slice(0, 10); }
/* one email -> { k: 'otp' | 'done', src, otp, who, ph, n, till, t, p: [[tracking, product, reason]] } */
function parseMail_(from, subject, html, t) {
  var addr = (String(from).match(/<([^>]+)>/) || [0, String(from)])[1].trim().toLowerCase(), s = text_(html), m, p = [];
  if (/@shipping\.amazon\.in$/.test(addr)) {
    (String(html).match(/<tr[\s\S]*?<\/tr>/gi) || []).forEach(function (r) {
      var c = (r.match(/<td[\s\S]*?<\/td>/gi) || []).map(text_), i = c.findIndex(function (v) { return /^\d{9,15}$/.test(v); });
      if (i >= 0 && !p.some(function (q) { return q[0] === c[i]; })) p.push([c[i], (c[i + 1] || '').slice(0, 90), (c[i + 2] || '').slice(0, 40)]);
    });
    if (/delivered with OTP/i.test(subject)) return { k: 'done', src: 'Amazon', t: t, p: p };
    if (!(m = s.match(/\bOTP\s+(\d{4,8})\b/))) return null;
    var a = s.match(/agent\s*\(([^\/)]*)\/?\s*([^)]*)\)/i) || [], n = s.match(/return\s+(\d+)\s+number/i), v = s.match(/valid through\s+(\d\d)-(\d\d)-(\d{4})/i);
    return { k: 'otp', src: 'Amazon', otp: m[1], who: (a[1] || '').trim(), ph: (a[2] || '').trim(), n: n ? +n[1] : p.length, till: v ? v[3] + '-' + v[1] + '-' + v[2] : day_(t), t: t, p: p };
  }
  if (/@rmo\.flipkart\.com$/.test(addr) && /OTP/i.test(subject) && /return/i.test(subject + s) && (m = s.match(/\bOTP\s+(\d{4,8})\b/)))
    return { k: 'otp', src: 'Flipkart', otp: m[1], who: '', ph: '', n: 0, till: day_(t), t: t, p: [] };
  return null;
}
/* keep only OTPs still valid today; same OTP + same agent = the newest email; mark parcels Amazon already confirmed as handed over */
function tidy_(L, now) {
  var by = {}, done = {}, today = day_(now);
  L.forEach(function (x) { if (x.k === 'done') x.p.forEach(function (q) { done[q[0]] = 1; }); });
  L.forEach(function (x) { if (x.k !== 'otp' || x.till < today) return; var k = x.src + x.otp + x.who; if (!by[k] || by[k].t < x.t) by[k] = x; });
  return Object.keys(by).map(function (k) { var x = by[k]; x.got = x.p.filter(function (q) { return done[q[0]]; }).length; return x; }).sort(function (a, b) { return b.t - a.t; });
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* Run this ONCE from the editor (choose testMe, press Run, press Allow). */
function testMe() { Logger.log('Ready. Gmail: ' + Session.getEffectiveUser().getEmail() + '. Return OTPs valid today: ' + readOtp_().length); UrlFetchApp.fetch(DB, { muteHttpExceptions: true }); }
