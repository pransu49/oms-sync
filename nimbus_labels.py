# nimbus_labels.py
# Builds ONE shipping-label PDF for an SLA date, straight from NimbusPost:
#   - orders come from OMS Guru (Amazon self-ship, chosen SLA date / account)
#   - labels come from NimbusPost (Amazon Shipping labels by direct link, other couriers via the label API)
#   - labels are sorted by courier (ATS, Shadowfax, others), then A->Z by product (single-product orders first, then multi-product)
#   - product name + QTY are printed in the empty part of every label (like the Label Printer tool)
#   - the PDF is saved to Cloud Storage and a 24-hour download link is written back to the console
# Started by the console ("Download labels") through GitHub Actions, so it keeps running even if the
# browser tab is closed.
import json, os, re, sys, time, threading, datetime as dt
from concurrent.futures import ThreadPoolExecutor
import requests, pymupdf
import firebase_admin
from firebase_admin import credentials, firestore, storage

NB = 'https://api-v2.nimbuspost.com/v2'
NBH = {'x-api-key': os.environ['NIMBUS_API_KEY'].strip(), 'x-api-secret': os.environ['NIMBUS_API_SECRET'].strip(),
       'Accept': 'application/json', 'Content-Type': 'application/json'}
BUCKET = 'aikm-shipping-labels'
IST = dt.timezone(dt.timedelta(hours=5, minutes=30))

main_app = firebase_admin.initialize_app(credentials.Certificate(json.loads(os.environ['FIREBASE_SERVICE_ACCOUNT'])), name='main')
oms_app = firebase_admin.initialize_app(credentials.Certificate(json.loads(os.environ['FIREBASE_SERVICE_ACCOUNT_OMS'])), name='oms')
db = firestore.client(main_app)
omsdb = firestore.client(oms_app)

JOB_ID = (os.environ.get('JOB_ID') or '').strip()
job_ref = db.collection('labelJobs').document(JOB_ID or ('manual_' + str(int(time.time()))))


def note(status, **kw):
    kw.update({'status': status, 'updatedAt': firestore.SERVER_TIMESTAMP})
    job_ref.set(kw, merge=True)
    print('>>', status, {k: v for k, v in kw.items() if k not in ('updatedAt', 'url')})


def nid(v):
    return re.sub(r'\s+', '', str(v or '')).lstrip('`').lstrip('#').strip()


def ymd(s):
    s = re.sub(r'\s+\d{1,2}:\d{2}.*$', '', str(s or '')).strip()
    for f in ('%B %d, %Y', '%b %d, %Y', '%Y-%m-%d', '%d-%m-%Y', '%d/%m/%Y', '%d %b %Y', '%d %B %Y'):
        try:
            return dt.datetime.strptime(s, f).strftime('%Y-%m-%d')
        except ValueError:
            pass
    return ''


def account(ch):
    return re.sub(r'\s*-\s*(Amazon|Meesho|Flipkart|Snapdeal|Shopify).*$', '', str(ch or ''), flags=re.I).strip()


# ---------------------------------------------------------------- 1. orders from OMS Guru
def oms_orders(sla, acct, ids=None):
    """ids (set of Amazon order ids) = label job for chosen orders (owner 14 Nov 2026: one-by-one / bulk) - SLA date ignored."""
    by = {}
    for d in omsdb.collection('aikm_admin').document('omsOrders').collection('chunks').stream():
        for o in (d.to_dict() or {}).get('orders') or []:
            if not re.search('amazon', str(o.get('channel') or ''), re.I):
                continue
            oid = nid(o.get('channelOrderId'))
            if not oid:
                continue
            if ids is not None:
                if oid not in ids:
                    continue
            else:
                if ymd(o.get('slaDate')) != sla:
                    continue
                if acct and account(o.get('channel')) != acct:
                    continue
            by.setdefault(oid, []).append(o)
    out = {}
    for oid, lines in by.items():
        if any(re.search('cancel', str(l.get('status') or ''), re.I) for l in lines):
            continue
        items = {}
        for l in lines:
            name = str(l.get('productName') or l.get('sku') or '').strip()
            try:
                q = int(float(l.get('qty') or 1))
            except ValueError:
                q = 1
            items[name] = items.get(name, 0) + q
        out[oid] = {'id': oid, 'acct': account(lines[0].get('channel')), 'items': [[k, v] for k, v in items.items()]}
    return out


def deliver_by_dates():
    """Amazon 'Deliver by' dates saved by the SP-API sync (deliverByIndex/<account>): {orderId: 'YYYY-MM-DD'}"""
    out = {}
    try:
        for d in db.collection('deliverByIndex').stream():
            out.update((d.to_dict() or {}).get('orders') or {})
    except Exception as e:
        print('Deliver-by dates skipped:', e)
    return out


def dd_text(ymd_s):
    try:
        return 'DELIVER BY: ' + dt.datetime.strptime(ymd_s, '%Y-%m-%d').strftime('%a, %d %b %Y').upper()
    except (TypeError, ValueError):
        return ''


# ---------------------------------------------------------------- 2. shipments from NimbusPost

# Label PDF storage (owner 9 Dec 2026: 269 labels failed - Cloud Storage answered 403 "The billing account for the owning project is disabled
# in state delinquent"). First the bucket (signed 24 h link); if that fails, the PDF is kept in main Firestore `labelFiles/<job>_<i>` as
# ~900 KB byte pieces (staff-only rules, deleted after 2 days) and the job gets url "fs:<job>" - console/proship-tab.js joins the pieces.
def save_label_file(job_id, data, fname):
    try:
        blob = storage.bucket(BUCKET, app=main_app).blob(f'labels/{job_id}.pdf')
        blob.upload_from_string(data, content_type='application/pdf')
        return blob.generate_signed_url(version='v4', expiration=dt.timedelta(hours=24), method='GET',
                                        response_disposition=f'attachment; filename="{fname}"')
    except Exception as e:
        print('Cloud Storage upload failed - saving the PDF in Firestore instead:', str(e)[:200])
    try:  # old pieces (> 2 days) go first - buyer names/addresses are on labels
        cut = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=2)
        for d in db.collection('labelFiles').where('at', '<', cut).limit(200).stream():
            d.reference.delete()
    except Exception as e:
        print('labelFiles clean-up skipped:', e)
    size = 900_000
    parts = [data[i:i + size] for i in range(0, len(data), size)] or [b'']
    for i, part in enumerate(parts):
        db.collection('labelFiles').document(f'{job_id}_{i}').set({'b': part, 'i': i, 'n': len(parts), 'name': fname, 'job': job_id,
                                                                   'at': firestore.SERVER_TIMESTAMP})
    print(f'PDF saved in Firestore: {len(parts)} piece(s), {round(len(data) / 1024)} KB')
    return f'fs:{job_id}'

def nb_get(url):
    for i in range(5):
        r = requests.get(url, headers=NBH, timeout=60)
        if r.status_code == 429 or r.status_code >= 500:
            time.sleep(2 * (i + 1)); continue
        return r.json()
    raise RuntimeError('NimbusPost kept failing (rate limit / server error)')


def nimbus_shipments(wanted, sla):
    cutoff = dt.datetime.strptime(sla, '%Y-%m-%d') - dt.timedelta(days=20)
    found = {}
    for page in range(1, 200):
        rows = (nb_get(f'{NB}/orders?limit=100&page={page}') or {}).get('data') or []
        for o in rows:
            on = nid(o.get('order_number'))
            sh = o.get('shipment') or {}
            if on not in wanted or not sh.get('awb'):
                continue
            if str(o.get('order_status') or '').startswith('cancel'):
                continue
            cur = found.get(on)
            if cur and cur['created'] > (o.get('created_at') or ''):
                continue  # keep the newest live shipment
            found[on] = {'oid': o.get('order_id'), 'awb': str(sh.get('awb')), 'courier': sh.get('courier_name') or '',
                         'label': sh.get('label_url') or '', 'created': o.get('created_at') or '', 'status': o.get('order_status')}
        if len(rows) < 100 or len(found) >= len(wanted):
            break
        last = rows[-1].get('created_at') or rows[-1].get('order_date') or ''
        try:
            if dt.datetime.strptime(last[:10], '%Y-%m-%d') < cutoff:
                break
        except ValueError:
            pass
        time.sleep(0.12)
    return found


# ---------------------------------------------------------------- 2b. shipments from ProShip (proship.js)
PS = (os.environ.get('PROSHIP_BASE') or 'https://proship.prozo.com').rstrip('/')


def proship_shipments(orders, ship):
    """Orders of this date that NimbusPost has NOT shipped but ProShip has (aikm_admin/proshipIndex): adds them to `ship`
    with ProShip's own label link. Any problem here is skipped — NimbusPost labels are never affected."""
    d = db.collection('aikm_admin').document('proshipIndex').get()
    idx = json.loads((d.to_dict() or {}).get('data') or '{}') if d.exists else {}
    want = {nid(k): v for k, v in idx.items() if nid(k) in orders and nid(k) not in ship and (v or {}).get('a') and v.get('s') != 'cancelled'}
    # Lorrigo AWBs (g:'L', owner 22 Dec 2026) live in the same index: their label PDF comes straight from Lorrigo
    lg = {k: v for k, v in want.items() if v.get('g') == 'L'}
    want = {k: v for k, v in want.items() if v.get('g') != 'L'}
    n_lg = lorrigo_labels(lg, ship) if lg else 0
    if not want:
        return n_lg
    user, pw = (os.environ.get('PROSHIP_USERNAME') or '').strip(), os.environ.get('PROSHIP_PASSWORD') or ''
    if not user or not pw:
        print(f'{len(want)} ProShip shipment(s) found but PROSHIP_USERNAME / PROSHIP_PASSWORD are not set — skipped'); return 0
    r = requests.post(PS + '/api/auth/signin', json={'username': user, 'password': pw}, timeout=60)
    tok = (r.json() or {}).get('accessToken')
    if not tok:
        raise RuntimeError(f'ProShip login failed (status {r.status_code})')
    h = {'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json'}
    def link(item):
        k, v = item
        url = ''
        for t in range(4):
            try:
                rr = requests.post(PS + '/api/tools/refresh/url', headers=h, json={'awbNumber': str(v['a']), 'docType': 'LABEL'}, timeout=60)
            except requests.RequestException:
                time.sleep(2 * (t + 1)); continue
            if rr.status_code == 429 or rr.status_code >= 500:
                time.sleep(2 * (t + 1)); continue
            try:
                j = rr.json() or {}
                url = j.get('LABEL') or (j.get('result') or {}).get('LABEL') or ''
            except (ValueError, AttributeError):
                url = ''
            break
        return k, v, url
    # 8 at a time: ~1,500 label links in a few minutes (was one by one)
    with ThreadPoolExecutor(8) as ex:
        for k, v, url in ex.map(link, list(want.items())):
            if not url:
                print('ProShip gave no label link for', k, v['a'])
            ship[k] = {'oid': '', 'awb': str(v['a']), 'courier': v.get('c') or '', 'label': url, 'created': '', 'status': 'proship'}
    return len(want) + n_lg


def lorrigo_labels(lg, ship):
    """Lorrigo label PDF per AWB (POST /shipments/labels/bulk, 1 AWB per call, 8 at a time). Bytes kept in ship[k]['pdf']."""
    key = (os.environ.get('LORRIGO_API_KEY') or '').strip()
    if not key:
        print(f'{len(lg)} Lorrigo shipment(s) found but LORRIGO_API_KEY is not set — skipped'); return 0
    h = {'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json', 'Accept': 'application/pdf'}
    def one(item):
        k, v = item
        for t in range(4):
            try:
                rr = requests.post('https://app.lorrigo.com/api/v2/shipments/labels/bulk', headers=h, json={'awbs': [str(v['a'])], 'format': 'THERMAL'}, timeout=90)
            except requests.RequestException:
                time.sleep(2 * (t + 1)); continue
            if rr.status_code == 429 or rr.status_code >= 500:
                time.sleep(3 * (t + 1)); continue
            return k, v, (rr.content if rr.status_code == 200 and rr.content[:4] == b'%PDF' else None)
        return k, v, None
    with ThreadPoolExecutor(8) as ex:
        for k, v, b in ex.map(one, list(lg.items())):
            if not b:
                print('Lorrigo gave no label for', k, v['a'])
            ship[k] = {'oid': '', 'awb': str(v['a']), 'courier': v.get('c') or '', 'label': '', 'pdf': b, 'created': '', 'status': 'lorrigo'}
    return len(lg)


# ---------------------------------------------------------------- 3. label PDFs
def fetch(url):
    for i in range(4):
        try:
            r = requests.get(url, timeout=90)
            if r.status_code == 200 and r.content[:4] == b'%PDF':
                return r.content
        except requests.RequestException:
            pass
        time.sleep(1.5 * (i + 1))
    return None


ORDER_RE = re.compile(r'Order\s*No\s*:?\s*([0-9]{3}-?[0-9]{7}-?[0-9]{7})', re.I)


def batch_labels(order_uuid_to_id):
    """NimbusPost label API (non-Amazon couriers). Returns {orderId: [pdf, pageIndex]}"""
    pages = {}
    uuids = list(order_uuid_to_id)
    for i in range(0, len(uuids), 50):
        part = uuids[i:i + 50]
        for t in range(4):
            r = requests.post(f'{NB}/shipments/labels', headers=NBH, data=json.dumps({'order_ids': part}), timeout=120)
            if r.status_code == 429 or r.status_code >= 500:
                time.sleep(3 * (t + 1)); continue
            break
        j = r.json()
        url = ((j or {}).get('data') or {}).get('url')
        if not url:
            print('label API said:', json.dumps(j)[:300]); continue
        b = fetch(url)
        if not b:
            continue
        doc = pymupdf.open(stream=b, filetype='pdf')
        left = set(order_uuid_to_id[u] for u in part)
        for p in range(len(doc)):
            m = ORDER_RE.search(doc[p].get_text())
            if m:
                k = m.group(1)
                if '-' not in k:
                    k = f'{k[:3]}-{k[3:10]}-{k[10:]}'
                if k in left and k not in pages:
                    pages[k] = [doc, p]
        time.sleep(0.5)
    return pages


# ---------------------------------------------------------------- 4. stamping
def blank_band(page):
    """Largest fully-white horizontal strip in the lower 60% of the label (points from top)."""
    zoom = 1.0
    pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), colorspace=pymupdf.csGRAY, alpha=False)
    w, h, s = pix.width, pix.height, pix.samples
    x0, x1 = int(w * 0.04), int(w * 0.96)
    blank = []
    for y in range(h):
        row = s[y * pix.stride + x0: y * pix.stride + x1]
        blank.append(min(row) > 200)
    best, cur, start = (0, 0), 0, 0
    top_limit = int(h * 0.40)
    for y in range(top_limit, h):
        if blank[y]:
            if cur == 0:
                start = y
            cur += 1
            if cur > best[1] - best[0]:
                best = (start, y + 1)
        else:
            cur = 0
    a, b = best
    return a / zoom, b / zoom


def clear_amazon_marks(page):
    """Amazon Shipping labels (NimbusPost / ProShip): white out the black "VA" box and the
    "amazon shipping" logo at the bottom, so the product name gets a big empty space.
    Only acts when the black VA box is found; any other label is left untouched."""
    pix = page.get_pixmap(colorspace=pymupdf.csGRAY, alpha=False)
    w, h, s, st = pix.width, pix.height, pix.samples, pix.stride
    W, H = page.rect.width, page.rect.height
    kx, ky = W / w, H / h
    dark = lambda x, y: s[y * st + x] < 110
    xa, xb = int(w * 0.55), int(w * 0.90)
    rows = [y for y in range(int(h * 0.60), int(h * 0.95))
            if sum(1 for x in range(xa, xb, 2) if dark(x, y)) > 0.5 * (xb - xa) / 2]
    if not rows:
        return False
    # tallest solid run = the black box
    runs, r0, r1 = [], rows[0], rows[0]
    for y in rows[1:]:
        if y - r1 > 2:
            runs.append((r0, r1)); r0 = y
        r1 = y
    runs.append((r0, r1))
    y0, y1 = max(runs, key=lambda t: t[1] - t[0])
    if y1 - y0 < 10 * h / H:
        return False
    # box edges: columns that are dark on most rows of the box (white "VA" / "P" inside don't matter)
    cols = [x for x in range(w) if sum(1 for y in range(y0, y1 + 1) if dark(x, y)) > 0.6 * (y1 - y0 + 1)]
    if not cols:
        return False
    cols = [c for c in cols if c > w * 0.3]
    if not cols:
        return False
    xl, xr = min(cols), max(cols)
    if (xr - xl) < w * 0.25:
        return False
    page.draw_rect(pymupdf.Rect(xl * kx - 2, y0 * ky - 2, xr * kx + 2, (y1 + 1) * ky + 2), color=None, fill=(1, 1, 1), overlay=True)
    # routing boxes below the VA box end with a long horizontal line; the logo is everything below that line
    xs = range(int(w * 0.03), int(w * 0.97), 2)
    n = len(xs)
    lines = [y for y in range(y1 + 1, h) if sum(1 for x in xs if dark(x, y)) > 0.45 * n]
    if lines and lines[-1] > h * 0.80:
        page.draw_rect(pymupdf.Rect(0, (lines[-1] + 1) * ky, W, H), color=None, fill=(1, 1, 1), overlay=True)
    return True


def fit(text, size, maxw):
    words, lines, cur = text.split(' '), [], ''
    for wd in words:
        if pymupdf.get_text_length(wd, fontname='hebo', fontsize=size) > maxw:
            return None
        t = (cur + ' ' + wd).strip()
        if pymupdf.get_text_length(t, fontname='hebo', fontsize=size) <= maxw:
            cur = t
        else:
            lines.append(cur); cur = wd
    if cur:
        lines.append(cur)
    return lines


def clean(s):
    s = str(s).replace('₹', 'Rs ').replace('×', 'x')
    s = re.sub(r'[‘’`´]', "'", s); s = re.sub(r'[“”]', '"', s); s = re.sub(r'[–—]', '-', s)
    s = re.sub(r'[^\x20-\x7E]', '', s)
    return re.sub(r'\s+', ' ', s).strip()


def stamp(page, items, seq, total, dd=''):
    W, H = page.rect.width, page.rect.height
    top, bot = blank_band(page)
    pad = 3
    if bot - top < 18:  # no room: thin strip at the very bottom
        top, bot = H - 30, H - 2
    top, bot = top + pad, min(bot - pad, top + pad + (90 if dd else 74))
    if dd:  # Amazon "Deliver by" date: plain black text (no background, no border), above the product name
        if bot - top >= 36:
            sh = 10
            fs = 7
            while pymupdf.get_text_length(dd, 'hebo', fs) > W * 0.9 and fs > 5:
                fs -= 0.5
            page.insert_text((W / 2 - pymupdf.get_text_length(dd, 'hebo', fs) / 2, top + sh - 3.5), dd, fontname='hebo', fontsize=fs, color=(0, 0, 0))
            top += sh + 3
        else:  # label too full: small tag in the top-left corner
            fs = 6
            tw = pymupdf.get_text_length(dd, 'hebo', fs) + 6
            page.insert_text((5, 8), dd, fontname='hebo', fontsize=fs, color=(0, 0, 0))
    band_h = bot - top
    multi = len(items) > 1
    total_q = sum(q for _, q in items)
    # QTY (right): plain black text, no box
    box_w = min(70 if multi else 58, W * 0.22)
    box_h = min(band_h, 46)
    bx = W * 0.96 - box_w
    by = top + (band_h - box_h) / 2
    lab = 'TOTAL PCS' if multi else 'QTY'
    ls = 7 if multi else 8
    page.insert_text((bx + (box_w - pymupdf.get_text_length(lab, 'hebo', ls)) / 2, by + ls + 3), lab, fontname='hebo', fontsize=ls, color=(0, 0, 0))
    qs = str(total_q); ns = max(8, min(20, box_h - ls - 8))
    while pymupdf.get_text_length(qs, 'hebo', ns) > box_w - 6:
        ns -= 1
    page.insert_text((bx + (box_w - pymupdf.get_text_length(qs, 'hebo', ns)) / 2, by + box_h - 5), qs, fontname='hebo', fontsize=ns, color=(0, 0, 0))
    # product text (left)
    x0, x1 = W * 0.04, bx - 8
    entries = [((f'{i + 1}. ' if multi else '') + clean(n), q) for i, (n, q) in enumerate(items)]
    for size in [x / 2 for x in range(20, 9, -1)]:  # 10pt .. 5pt
        qw = pymupdf.get_text_length('QTY 999', 'hebo', size * 0.8) + 8 if multi else 0
        blocks, ok, hh = [], True, 0
        for name, q in entries:
            ln = fit(name, size, (x1 - x0) - qw)
            if not ln:
                ok = False; break
            blocks.append((ln, q)); hh += len(ln) * size * 1.15
        hh += (len(entries) - 1) * size * 0.3
        if ok and hh <= band_h:
            break
    else:
        # Too many products for one column even at 5 pt (owner 18 Dec 2026: 10+ products printed only the first 3).
        # Two columns, one line per product (name cut to fit, QTY always shown); anything that still does not fit
        # ends with "+N more - see picklist" so the packer knows the label is incomplete.
        stamp_cols(page, entries, top, band_h, x0, x1)
        _seq(page, W, seq, total)
        return
    y = top + (band_h - hh) / 2 + size * 0.85
    for ln, q in blocks:
        for li, t in enumerate(ln):
            page.insert_text((x0, y), t, fontname='hebo', fontsize=size, color=(0, 0, 0))
            if multi and li == len(ln) - 1:
                qt = f'QTY {q}'; s2 = size * 0.8; w2 = pymupdf.get_text_length(qt, 'hebo', s2) + 6
                page.insert_text((x1 - w2 + 3, y), qt, fontname='hebo', fontsize=s2, color=(0, 0, 0))
            y += size * 1.15
        y += size * 0.3
    _seq(page, W, seq, total)


def _seq(page, W, seq, total):
    t = f'Label {seq} of {total}'
    page.insert_text((W - pymupdf.get_text_length(t, 'helv', 5.5) - 4, 8), t, fontname='helv', fontsize=5.5, color=(0.4, 0.4, 0.4))


def _cut(text, size, maxw):
    if pymupdf.get_text_length(text, 'hebo', size) <= maxw:
        return text
    while text and pymupdf.get_text_length(text + '..', 'hebo', size) > maxw:
        text = text[:-1]
    return text.rstrip() + '..'


def stamp_cols(page, entries, top, band_h, x0, x1):
    n, gap = len(entries), 6
    colw = (x1 - x0 - gap) / 2
    for size in [x / 2 for x in range(12, 7, -1)]:  # 6 .. 4 pt
        rows = int(band_h // (size * 1.2))
        if rows * 2 >= n or size == 4:
            break
    rows = max(1, int(band_h // (size * 1.2)))
    cap = rows * 2
    show = entries if n <= cap else entries[:cap - 1]
    qs = size * 0.85
    for i, (name, q) in enumerate(show):
        c, r = divmod(i, rows)
        cx = x0 + c * (colw + gap)
        y = top + size + r * size * 1.2
        qt = f'x{q}'
        qw = pymupdf.get_text_length(qt, 'hebo', qs) + 3
        page.insert_text((cx, y), _cut(name, size, colw - qw - 2), fontname='hebo', fontsize=size, color=(0, 0, 0))
        page.insert_text((cx + colw - qw, y), qt, fontname='hebo', fontsize=qs, color=(0, 0, 0))
    if n > cap:
        i = cap - 1; c, r = divmod(i, rows)
        page.insert_text((x0 + c * (colw + gap), top + size + r * size * 1.2), f'+{n - cap + 1} more - see picklist', fontname='hebo', fontsize=size, color=(0, 0, 0))


# ---------------------------------------------------------------- main
def main():
    job = (job_ref.get().to_dict() or {}) if JOB_ID else {}
    sla = (job.get('sla') or os.environ.get('SLA') or '').strip()
    acct = (job.get('acct') if JOB_ID else os.environ.get('ACCT')) or ''
    only_new = False  # always include every label — re-downloading the same SLA date must always work
    pick_ids = set(nid(x) for x in (job.get('ids') or []) if nid(x)) if JOB_ID else set()
    if not pick_ids and not re.match(r'^\d{4}-\d{2}-\d{2}$', sla):
        raise RuntimeError('No SLA date given')
    note('running', step='Reading OMS Guru orders…', sla=sla, acct=acct)

    orders = {}
    if pick_ids and job.get('orders'):   # console sent the product names: skip reading every OMS order (saves ~15 s)
        try:
            for k, v in (json.loads(job['orders']) or {}).items():
                if nid(k) in pick_ids:
                    orders[nid(k)] = {'id': nid(k), 'acct': v.get('acct') or '', 'items': [[str(n), int(float(q or 1))] for n, q in (v.get('items') or [])]}
        except Exception as e:
            print('Console order list not usable, reading OMS:', e); orders = {}
    if not orders:
        orders = oms_orders(sla, acct, pick_ids or None)
    if not orders:
        note('done', step='These orders were not found in OMS Guru (or are cancelled).' if pick_ids else 'No orders for this SLA date.', count=0, url='', missing=[]); return
    if pick_ids:   # chosen orders: ProShip only (NimbusPost is switched off)
        ship = {}
    else:
        note('running', step=f'{len(orders)} orders · finding their NimbusPost shipments…')
        ship = nimbus_shipments(set(orders), sla)
    print(f'{len(orders)} OMS orders, {len(ship)} shipped in NimbusPost')
    ps_count = 0
    try:
        ps_count = proship_shipments(orders, ship)
        if ps_count:
            print(f'+ {ps_count} shipped in ProShip')
    except Exception as e:
        print('ProShip labels skipped:', e)
    missing = sorted(set(orders) - set(ship))

    printed_ref = db.collection('aikm_admin').document('labelPrinted')
    printed = (printed_ref.get().to_dict() or {}).get('ids') or {}
    ids = [k for k in ship if not (only_new and k in printed)]
    skipped_old = len(ship) - len(ids)

    # owner 23 Dec 2026: courier-wise first (all ATS / Amazon labels together, then Shadowfax, then the rest A-Z),
    # inside each courier A->Z by product name (single-product orders first), so packers work one courier pile at a time
    def cgroup(oid):
        c = str((ship.get(oid) or {}).get('courier') or '').lower()
        if re.search(r'\bats\b|amazon|amz', c): return (0, 'ats')
        if 'shadowfax' in c: return (1, 'shadowfax')
        if not c: return (9, '')
        return (2, re.sub(r'\s.*', '', c))
    def key(oid):
        it = orders[oid]['items']
        names = ' | '.join(sorted(clean(n).lower() for n, _ in it))
        return (cgroup(oid), 1 if len(it) > 1 else 0, names, sum(q for _, q in it), oid)
    ids.sort(key=key)
    if not ids:
        note('done', step='Nothing new to print.' if skipped_old else 'None of these orders are shipped in NimbusPost or ProShip yet.', count=0, url='',
             missing=missing[:300], missingCount=len(missing), skippedPrinted=skipped_old); return

    note('running', step=f'Downloading {len(ids)} labels…')
    srcs = {}
    for k in ids:   # Lorrigo labels are already downloaded (bytes)
        if ship[k].get('pdf'):
            srcs[k] = [pymupdf.open(stream=ship[k]['pdf'], filetype='pdf'), 0]
    direct = [k for k in ids if ship[k]['label'] and k not in srcs]
    with ThreadPoolExecutor(8) as ex:
        for k, b in zip(direct, ex.map(lambda k: fetch(ship[k]['label']), direct)):
            if b:
                d = pymupdf.open(stream=b, filetype='pdf')
                srcs[k] = [d, 0]
    rest = {ship[k]['oid']: k for k in ids if k not in srcs and ship[k]['oid']}
    if rest:
        srcs.update(batch_labels(rest))
    no_label = [k for k in ids if k not in srcs]

    dds = deliver_by_dates()
    note('running', step=f'Printing product names + deliver-by dates on {len(srcs)} labels…')
    out = pymupdf.open()
    final = [k for k in ids if k in srcs]
    TW, TH = 283.92, 426.0  # NimbusPost 4x6 label — Amazon Shipping's A4 labels are scaled to fit
    for i, k in enumerate(final):
        d, p = srcs[k]
        r = d[p].rect
        if abs(r.width - TW) < 4 and abs(r.height - TH) < 4:
            out.insert_pdf(d, from_page=p, to_page=p)
        else:
            np_ = out.new_page(width=TW, height=TH)
            np_.show_pdf_page(np_.rect, d, p, keep_proportion=True)
        try:
            clear_amazon_marks(out[-1])
        except Exception as e:
            print('Amazon label clean-up skipped for', k, e)
        stamp(out[-1], orders[k]['items'], i + 1, len(final), dd_text(dds.get(k)))
    data = out.tobytes(garbage=3, deflate=True)

    stamp_ist = dt.datetime.now(IST).strftime('%d-%m-%Y %H%M')
    fname = (f'Label {final[0]} ({stamp_ist}).pdf' if len(final) == 1 else f'Self-Ship Labels {len(final)} orders ({stamp_ist}).pdf') if pick_ids \
        else f"{'Self-Ship' if ps_count else 'NimbusPost'} Labels SLA {sla} ({stamp_ist}).pdf"
    url = save_label_file(job_ref.id, data, fname)
    now = int(time.time() * 1000)
    keep = {k: v for k, v in printed.items() if now - int(v) < 20 * 864e5}
    for k in final:
        keep[k] = now
    if JOB_ID:  # manual test runs don't count as printed
        printed_ref.set({'ids': keep})
    # picklist (premium PDF made by picklist-pdf.js in the next workflow step -> Telegram) - not for one-by-one / chosen-order labels
    try:
        if pick_ids:
            raise RuntimeError('chosen orders - no picklist')
        rows = {}
        for k in final:
            for n, q in orders[k]['items']:
                nm = clean(n)
                r = rows.setdefault(nm, {'name': nm, 'qty': 0, 'accounts': {}})
                r['qty'] += q
                ac = orders[k]['acct'] or 'Amazon'
                r['accounts'][ac] = r['accounts'].get(ac, 0) + q
        units = sum(r['qty'] for r in rows.values())
        with open('picklist.json', 'w') as f:
            json.dump({'title': 'Amazon Self-Ship (NimbusPost)' + (f' - {acct}' if acct else ''), 'date': sla, 'orders': len(final),
                       'rows': list(rows.values()), 'note': f'SLA date {sla}' + (f' - account {acct}' if acct else ' - all accounts'),
                       'fileName': f'Picklist_Amazon_SelfShip_SLA-{sla}.pdf', 'cat': 'orders',
                       'caption': f'🧾 Picklist — Amazon Self-Ship — SLA {sla}\n{len(final)} orders · {units} units · {len(rows)} products'}, f)
        print('picklist.json written:', len(rows), 'products')
    except Exception as e:
        print('Picklist skipped:', e)
    note('done', step=f'{len(final)} labels ready.', count=len(final), url=url, missing=missing[:300], missingCount=len(missing),
         noLabel=no_label[:300], skippedPrinted=skipped_old, sizeKb=round(len(data) / 1024))


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        note('failed', step='Failed: ' + str(e)[:300])
        raise
