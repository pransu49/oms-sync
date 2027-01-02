# oms-sync — rules for anyone editing this repo

- **Never remove the Bulk Refund loader** at the end of `console/easyship-tab.js` (the block marked
  `DO NOT REMOVE — loads the Bulk Refund tab`). It has been deleted by Easy Ship edits 3 times.
  When you rewrite or replace `easyship-tab.js`, copy that block to the end of the new file.
- Console files are loaded from jsDelivr (`@<commit>`, or `@main?v=<10-min stamp>` when the GitHub lookup is over its 60/hour limit — the browser keeps a plain `@main` copy for 7 days, so EVERY loader must add the `?v=` stamp; owner 14 Nov 2026 saw a stale Self-Ship). `cdn-purge.yml`
  clears the `@main` copy of every changed `console/*` file on push — keep it, or users see old versions (owner 7 Nov 2026).
  It also warms `@<new commit>` (a brand-new commit answers 404 for the first minutes - owner 20 Nov 2026 lost the Bulk Refund menu item that way).
  Every loader's `add(ref)` has `s.onerror` -> retry `@main` (keep it in new loaders).
  jsDelivr's `@main` LAGS hours behind even after a purge (owner 20 Nov 2026: picklist missing; @main still served an older commit with age 15 s),
  so in every loader `ref === "main"` now fetches `raw.githubusercontent.com/.../main/console/<file>` (5-min cache, CORS *) and runs it as a
  Blob URL script; only if that fails it uses jsDelivr `@main?v=`. Copy that `__u` pattern into new loaders.
  The Shopify console template's easyship-tab loader (first link of the chain) does the same: raw GitHub first, then jsDelivr @main, then githack
  (owner pastes page.dalbhaat-admin-console.liquid; sent 20 Nov 2026).
- **Never commit `node_modules`** (owner 20 Nov 2026): jsDelivr serves only repos under 50 MB; a committed node_modules (46 MB, 18 Nov) made new
  console versions + `@main?v=` answer 403 "Package size exceeded" and the Bulk Refund tab vanished. It is in `.gitignore`; workflows `npm install`.
- After any change to `console/easyship-tab.js`, check: `grep -c refund-tab console/easyship-tab.js` must be 1 or more.
- The console page (`page.dalbhaat-admin-console.liquid` on Shopify) also loads the refund tab by itself
  (block `AIKM BULK REFUND LOADER`). Keep that block too when replacing the console template.
- The read saver (`console/read-saver.js`, cuts Firebase reads) is loaded by the block at the very end of
  `console/refund-tab.js` (`aikmReadSaverJs`). Keep that block when replacing `refund-tab.js`.
- The Loss Orders "Fix prices" panel (`console/loss-tab.js`) is loaded by the block at the end of
  `console/refund-tab.js` (`aikmLossJs`). Keep that block when replacing `refund-tab.js`.
- The RTO Check tab was REMOVED (owner 1 Jan 2027, "remove RTO check and NimbusPost completely"): its loader block in `refund-tab.js` is gone,
  `console/rto-tab.js` is not loaded. `rto-sync.js` (aikm_admin/rtoIndex) still runs - Bulk Refund scan (AWB -> order) and pay-recon (rtoReceived) read it.
  NimbusPost leftovers in the Shopify console (setup box "Connect NimbusPost", "Nimbus Tracking" names) are hidden / renamed by the block
  `aikmNoNimbus` at the TOP of page.dalbhaat-admin-console.liquid (style + text rename, runs before any script) - keep it when replacing the template.
- The Meesho Listing tab on the Amazon page (`console/meesho-listing.js`) is loaded by the block at the end of
  `console/amazon-name-search.js` (`aikmMeeshoListingJs`).
  Owner 12 Nov 2026: it is NOT a tab on the Amazon page any more — it is its own tool on the AIKM dashboard (`/pages/aikm`),
  opened as `/pages/amazon?app=meesho` (Amazon tabs + KPI tiles hidden, same Amazon data). Without `?app=meesho` no Meesho tab is added. (Different from `console/meesho-tab.js`, the Meesho + Snapdeal packing page.) Keep that block when replacing `amazon-name-search.js`.
  Its Amazon details come from `meesho-robot.js` (workflow `meesho-robot.yml`, on command only) -> spapiSnapshots/meesho_<ASIN>.
  Saved templates (owner 7 Nov 2026): every fresh template dropped is kept in main Firebase, one per category — index `aikm_admin/meeshoTplIndex`
  + file parts `aikm_admin/meeshoTpl_<key>_<n>` (base64). 1 read when the tab opens, 1-2 per template opened. Do not delete them.
  Same index doc also holds learned blocked words (`badWords`) and MRPs typed in the review table (`mrp.<ASIN>`, used before Amazon's MRP).
  Products can come from Amazon listings OR the LOTS price list (`lotsVendor.products`, switch at the top of the list): LOTS items are
  `LOTS-<code>` (cost = best LOTS slab, MRP/GST/HSN/photo/stock from LOTS); if mapped 1:1 to an ASIN in spapiAsinLotsMap, the robot also reads that ASIN's details.
  'Add ASINs' button: paste ASINs / Amazon links (not necessarily ours) -> meesho-robot reads Amazon's catalogue -> added to the pick list as EXT items; Fill uses those details (owner does NOT want an Excel download; axExcel() kept unused).
  Review table: editable title + 'Pack of N' per product (cost, MRP, weight x N, stock / N, title gets '(Pack of N)'); saved online in meeshoTplIndex.packs.<key>; MRP typed for a pack saved as mrp.<ASIN>x<N>.
  Meesho rules checked before download (`issues()`): MRP >= price x 1.10, no learned blocked word in Brand, required boxes filled. Only rows that pass are written to the file.
  WDRP (owner 19 Dec 2026 error file "wdrp_discount must be <= 30% of product_price"): Meesho's column is now "Wrong/Defective Return DISCOUNT (₹)"
  (optional, <= 30% of price). A head with "discount" is left EMPTY (old "...Return PRICE" heads still get price - 7); issues() blocks a typed discount > 30%.
- **E-way bill copies** (owner 5 Dec 2026, "suppliers give HARD COPY only, need PDF for Amazon"): block "E-WAY BILLS" at the end of `console/sale-autobill.js`.
  Bill screen strip (above Products) + tab "E-way bills" (bills >= Rs 50,000, missing first): photo/scan -> Purchase Bills Apps Script `photoUpload`
  (Drive, billNo "EWB <no>") -> Supabase kind `ewb` id = bill id {no, files, supplier, billNo, billDate, total}; "Download PDF" merges all pages (pdf-lib, A4).
  No robot can fetch e-way bills from the government portal (captcha + OTP); never build look-alike e-way bill PDFs.
- **Sale invoice safety net / Recycle bin** (owner 26 Dec 2026, "recycle bin only for those deleted automatically, not by hand"): block
  "SALE SAFETY NET" at the end of `console/sale-autobill.js` (keep it). Nothing in the tool deletes sale invoices by itself (only the Delete /
  bulk Delete buttons -> sbDel, which writes a `trash` copy first). Every sale gets a backup copy, Supabase kind `sale_copy` (fy "copy",
  data {u = sale updated_at, fy, inv}), rewritten only when the invoice changed. A copy whose invoice is gone: trash row `sale:<id>:<t>` exists
  = deleted by hand -> copy removed, never shown; no trash row = disappeared on its own -> data.gone -> button "🛡 Recycle bin · N" (red) next to
  Auto sale bills, Restore (refused if the invoice number is used again) / Remove. Check 6 s after the page opens, max every 20 min per browser
  (localStorage `aikm_sg_at`), "Check now" in the pop-up. Page loaders select by kind, so sale_copy never loads with normal data. 0 Firebase.
- Auto sale bills (`console/sale-autobill.js`) is loaded on the Purchase & Sales page (`page.purchase-bills.liquid`)
  by the block `AIKM AUTO SALE BILLS LOADER` just before `</body>`. Keep that block when replacing that template.
  It saves records of kind `autobill_done` and `autobill_map` in Supabase — do not delete them.
- The Amazon robot does NOT change prices (owner, 27 Oct 2026): `spapi-sync.js` runs in suggest-only mode unless the workflow sets
  `PRICE_AUTO=on`. Suggestions go to ONE doc per account, `spapiSnapshots/<acct>_priceSuggest` (quota-safe: 1 read + 1 write per run), and are shown by `console/price-suggest.js`, loaded by the block
  at the end of `console/amazon-name-search.js` (`aikmPriceSuggestJs`). Keep that block. Do not turn PRICE_AUTO on without the owner.
- **SP-API guard** (`sp-guard.js`, owner 28 Oct 2026): every `spClient.callAPI` in `spapi-sync.js` goes through it. It pauses an API for 24 h
  after "no permission" (403), slows down on "too fast" (429), skips SKUs Amazon said don't exist (404) for 3 days, and counts calls in
  `spapiSnapshots/<acct>_guard` (1 read + 1 write per run). Shown as the 🩺 pill on the Amazon page (`console/api-health.js`, block `aikmApiHealthJs`
  at the end of `amazon-name-search.js` — keep it). Keep the client option `auto_request_throttled: false` (the guard does the retries).
  The shipping-label (MFN) test call runs only with env `SPAPI_MFN_TEST=on`.

- Bulk price drop on the Competitor Pricing tab (`console/bulk-price.js`, owner 3 Nov 2026) is loaded by the block at the end of
  `console/amazon-name-search.js` (`aikmBulkPriceJs`) — keep it. It queues owner price pushes in `spapiPriceUpdates` (0 reads, 1 write each);
  `applyPendingPriceUpdates` sends the oldest 150 per sync.

- **Real order fees** (Finance API, owner 6 Nov 2026): `syncOrderFees()` in `spapi-sync.js` (full syncs only) reads `listFinancialEvents`
  (100 orders per call, 15-day windows until caught up, progress in `<acct>_meta.feesPostedAt`) and saves `order.fees`
  `{ ev }` (raw events only, 8 Nov 2026 — the page totals them in `feesOf()`) on each order in the SNAPSHOT only — 0 extra Firebase reads/writes.
  Shown as Referral fee / Closing fee columns on the Orders tab by `console/order-fees.js` (loader block `aikmOrderFeesJs` at the end of `amazon-name-search.js` — keep it once added).

- **Speed rules** (owner 8 Nov 2026 — runs took up to 29 min on a 15-min schedule): the listings report is requested at the START of
  the run (`requestInventoryReport`) and only collected in Step 2; no extra sleeps after listings calls (sp-guard already spaces them);
  snapshot chunks are written 4 at a time; the Orders tab draws 200 rows at a time (`order-fees.js`). Keep these.

- **Amazon payout robot** (`payout-robot.js`, workflow `payout-robot.yml`, owner 12 Nov 2026): SWITCHED OFF — Amazon's Transfers API
  `initiatePayout` supports only EU stores (DE FR IT ES SE NL PL BE); Amazon.in returns "Provided MarketplaceId is invalid". `getPaymentMethods`
  (read-only) does work for Amazon.in. Kept for a manual `check` run / if Amazon adds India. No schedule.

- **Relist fixes** (owner 12 Nov 2026, "Not selling" stuck): the relist robot never relists with a blank price (fallback: old offer's
  `our_price`, then the last relist record's price; none = skip with a note). In suggest-only mode, listings blocked by "below your minimum
  price threshold" are relisted as a new SKU at the SAME price (no price change). "Price too low / may be an error" stays a price suggestion.
  A SKU still in stock in the report but "not found" on Amazon is queued to Add ASIN (`spapiAddAsin`, source `relist-gone`, wantPrice = last
  price) at most once a day per ASIN.

- **Vishal E-Commerce** (3rd Amazon account, owner 12 Nov 2026; first called "Ecommerce Munda", renamed): workflow `spapi-sync-vishal.yml`,
  ACCOUNT_LABEL `vishal`, secrets `SPAPI_REFRESH_TOKEN_VISHAL` + `SPAPI_SELLER_ID_VISHAL`. LIVE since 12 Nov 2026 (full :20 every 2 h,
  quick :05/:35/:50) — same LOTS stock + purchase-bill products as the other accounts, so all robot rules apply. Firebase estimate: ~+2,700 writes/day and
  ~+2,700 deletes/day to the SP-API project.
  Page switcher entry: `EXTRA` list in the "More Amazon accounts" block at the end of `console/amazon-name-search.js` (keep it).
  Own seller IDs of every account live in `spapiSnapshots/ourSellers` {ids:{label:sellerId}} — each sync adds its own; robots + page treat them as "us".

- **Ecommerce Munda** (4th Amazon account, owner 12 Nov 2026): workflow `spapi-sync-munda.yml`, label `munda`, secrets `SPAPI_REFRESH_TOKEN_MUNDA` +
  `SPAPI_SELLER_ID_MUNDA`. LIVE since 12 Nov 2026 (full :45 every 2 h, quick :00/:15/:30) — same LOTS stock, all robot rules apply. In page `EXTRA` list.
  Record names built from SKUs go through `sidSafe()` ("/" -> "%2F"; Munda has SKUs like "MRP-120 Wala/Old-108") — use it for any new `${ACCOUNT_LABEL}_${sku}` id.
  Each account's workflow reports health under its own key (`spapi_vishal`, `spapi_munda`) — don't copy Sasta's.

- **AIKM Pharma** (5th Amazon account, owner 19 Nov 2026): workflow `spapi-sync-aikm.yml`, label `aikm`, secrets `SPAPI_REFRESH_TOKEN_AIKM` +
  `SPAPI_SELLER_ID_AIKM` (the run skips quietly until both exist). Full :32 every 2 h, quick :02/:17/:47. Added to FULL_DUE_MS, INV_ACCOUNTS
  (central inventory), the Amazon page `EXTRA` list, the inventory screen ACC list and the dashboard ACCTS line in page.aikm.liquid (owner pastes).
  Firebase: SP-API project ~+1,500 writes/day, ~+700 deletes/day (was ~11k reads / 6k writes / 3.4k deletes a day on 18 Nov 2026).

- **Duplicate ASIN bulk delete + listing dates** (`console/dup-asin.js`, owner 12 Nov 2026), loader block `aikmDupAsinJs` at the end of
  `amazon-name-search.js` (keep it). "Duplicate ASINs" tile shows listings grouped by ASIN with one KEEP (most sold 30d, then stock, then oldest);
  ticked SKUs are queued in main `spapiListingDeletions` (`<acct>_<sku with / as %2F>`); `applyPendingListingDeletions` deletes max 200 per run.
  Listing date = `openDate` from the listings report, saved in the snapshot only.
  "All 4 accounts" switch (owner 13 Nov 2026): same ASIN in stock on 2+ of our accounts, one KEEP (Buy Box holder via `ourSellers`, else lowest
  price); nothing pre-ticked ("Tick all except KEEP" button); queued per account (source `duplicate-cross-account`). ~25 reads per open, cached 5 min.

- **Amazon page header menu** (owner 13 Nov 2026, block "Premium header menu" at the end of `amazon-name-search.js` — keep it): top row =
  brand · account switch · sync + refresh; second row `.ap-act` = Add ASIN (gold) · Needs attention · Price suggestions · Robot changes, API pill right.
  Buttons are MOVED there by id (aaOpen/atOpen/psOpen/rlOpen/ahPill) and get SVG icons. New header buttons: insert next to a sibling's
  CURRENT parent (`ref.parentNode.insertBefore`), never assume they sit in `.ap-sync`.
- **Tab toolbars** (owner 13 Nov 2026, block "Tab toolbars" at the end of `amazon-name-search.js` — keep it): every Amazon tab has ONE compact
  row: search · filters/actions · count · export (36 px, same button style). Competitor Pricing's bulk-price bar (`#bpBar`, display:contents) is
  INSIDE that row; Buy Box lost + OMS hints became (i) tooltips; OMS auto-map buttons moved into the OMS search row.
  Top search (owner 13 Nov 2026, block "Top search" — keep it): ONE search box `#apTopQ` in the header menu row types into the open tab's own
  (now hidden) `.ap-search input` and fires input/keyup/change. New tabs: keep a `.ap-search input` in `.ap-tools` and it works automatically. The box is NEVER hidden (owner 8 Dec 2026); text typed before the table loads is sent once its search box appears.
- **New listing = NEW product on Amazon** (owner 13 Nov 2026): header button "New listing" (`console/new-listing.js`, loader block `aikmNewListingJs`
  at the end of `amazon-name-search.js` — keep it). Requests in SP-API `spapiNewListingRequests/<acct>_<id>` {v:2, title, brand, barcode, mrp, price,
  cost, lotsCode, gst, hsn, qty, image, bullets, description, productType?, extra{}, create}. Robot `applyPendingNewListings`: barcode already on
  Amazon -> 'exists' (create:true hands it to Add ASIN); else product type from searchDefinitionsProductTypes, full LISTING attributes,
  VALIDATION_PREVIEW first -> 'needs_info' (Amazon's issue list, page asks per attribute -> `extra`) / 'checked' / 'submitted' -> later 'live'
  (ASIN read back, mapped to the LOTS code in spapiAsinLotsMap). Same profit rule as Add ASIN. ~1 read per sync.
- **Fix costs alert** (owner 13 Nov 2026, `console/cost-alerts.js`, loader block `aikmCostAlertsJs` at the end of `amazon-name-search.js` — keep it):
  header button "Fix costs · N" + pop-up once per visit. Checks products sold in 30 days (this account): no cost, pack not counted
  (title "Pack of N"/"x N" vs mapped units incl. LOTS "Pk6"/vendor qty), different product (word overlap < 0.34), size differs, cost above
  what the buyer paid incl. shipping. "Fix mapping" = page's openSpapiMatchModal(asin); "Looks right" = main `aikm_admin/costCheckOk.ok["acct|asin"]`
  (stamp = cost|issues, comes back if the cost changes). 1 read per page open.
- **Loss-order rule bar** (`console/loss-bulk.js`, owner 13 Nov 2026): ONE small red bar above #cfTable (Amazon confirmation), #psTable (ProShip),
  #nbTable (NimbusPost), #zpTable (Zippy): "Ship them only when profit is above ₹[40]". The "LOSS · ₹x" tag shows PROFIT (isLossEntry also
  flags low-profit orders): "₹42" = +42, "₹-43" = real loss. Flagged orders with profit ABOVE the amount are ticked, the rest (incl. every minus)
  unticked (owner 13 Nov 2026 — a first version ignored the minus sign and ticked real losses). Amount always editable, saved per computer (localStorage `aikm_loss_above`, default 40, empty = off). Each order is set
  once per amount (manual tick/untick stays; changing the amount re-applies). Owner asked to REMOVE the extra chips / product-name / account /
  untick buttons — keep it to this one rule. Then (owner 13 Nov 2026, later) asked for a second row back: "Product [name] · Tick N · Untick N"
  (ALL rows whose items text has every typed word, loss or not) + counts "Ship N · Not shipped N" (ticked vs unticked enabled rows). Reads rows from the DOM (tr.nb-row-loss, "LOSS · ₹x") and clicks the table's own checkboxes, so each
  panel's own loss confirmation still runs. FAST: the panel's `<x>Kpis` box is renamed while ticking so each per-tick redraw stops at its first line,
  then ONE normal redraw (if a panel's render() stops starting with its Kpis box, fix the KPI map). Only set text when it changed (body
  MutationObserver would loop). 0 Firebase. Loaded by the block at the end of `console/proship-tab.js` (`aikmLossBulkJs`) — keep it.
- Orders cost (`order-fees.js`): old/relisted SKUs (not in inventory) use the order item's ASIN mapping first (packs, combos, vendor).
- **LOTS-62 stock for Sasta Store** (owner 13 Nov 2026): `spapi-sync-sastastore.yml` sets `LOTS62_STOCK=on` -> the out-of-stock rule and its restock use
  the HIGHER of LOTS-GN and LOTS-62 stock (main `aikm_admin/lots62Catalog`, read only when its savedAt changed; cached in `.cache/lots62-catalog.json`).
  Other accounts stay LOTS-GN only. `loadLotsForGuard` now uses the cached LOTS catalogue (was ~25 fresh reads every run).
  OMS Guru's stock push is shared by all accounts and still uses LOTS-GN only, so (15 Nov 2026) the Sasta robot also RESTOCKS self-ship listings at 0
  whose LOTS-GN is low but LOTS-62 has 10+ (also OMS-managed SKUs; qty = LOTS-62 units, max 50, max 60 per full run; log line "LOTS-62 restock").
- **Quota savers in `spapi-sync.js`** (owner 12 Nov 2026, "ensure all syncs work under free limits"):
  old per-item collections `spapiInventory` / `spapiOrders` / `spapiCompetitivePricing` are NOT written any more (nothing reads them —
  page + robots use the snapshot; `SPAPI_LEGACY_MIRROR=on` brings the writes back). Sent-price checks: max 150 per run, check counts in ONE doc
  `spapiSnapshots/<acct>_priceVerify`, the price record is written only when settled. Relist log: the same "still stuck" status
  (price_issue/blocked/buyable/failed/gone/bb_skip/learn_war) per ASIN is saved at most once a day (`relistState.logged`).
  Relist history is read by document-id range of the own account only (a new account's first run read ~40,000 docs before).
- **Buy Box vs sales check** (owner 28 Nov 2026 "Buy Box count up but sales dipped"): `bb-diag.yml` (manual, read-only, ~30 reads) prints per account orders/day
  (`<acct>_dash`) + today's Buy Box status of the products that SOLD (held / lost / not selling / our other account holds it) and the biggest drops.
  The Buy Box count = number of ASINs held, NOT weighted by sales (Sasta 28 Nov: 391 held, only 91 of them sold in 14 days).
- **Buy Box win list** (owner 19 Dec 2026, sales -27%): `tools/bb-win.js` + `bb-win.yml` (manual) = per account the top sellers now LOST / not selling / no winner, win price (winner landed - Rs 1 - our shipping), profit there (listingIndex c/k/fp, self-ship courier 40). Read-only unless input write=on + pick "acct:ASIN,.." / all-ok (queues spapiPriceUpdates source bb-win). bb-diag now prints landed price + FBA/Prime + delivery hours. ~30 reads per run.
- **Buy Box data refresh** (owner 20 Dec 2026, "Buy Box count same as yesterday - data issue?"): counts WERE fresh (bbDaily written every full run;
  read-only check `bb-daily.yml` prints the last 12 days per account). Lost dropped 19 Dec only because of the duplicate cleanup. Fixed a real gap:
  a pricing row is now re-saved when the Buy Box winner's price / seller or our landed price changes (before: only lowest price, offer count,
  held/lost, our price) - the page showed an old Buy Box price. ~+20-60 more changed rows per full run (same 3 pricing chunks, 0 extra reads).
- **SHARED Buy Box** (owner 20 Dec 2026, "our price is lower, still no Buy Box"): Amazon India marks SEVERAL offers IsBuyBoxWinner (live
  offerscheck: Odomos / Colgate / Kissan Jam / Whisper had us AND a competitor as winners). Robot + page took the FIRST winner, so a shared Buy Box
  often counted as lost. `syncCompetitivePricing` now moves our winning offer to the FRONT of `offers` (others keep isBuyBoxWinner + get `bbShared`),
  `lowest` = min price (offers are no longer strictly price-sorted). Competitor sellers pop-up: "Shared with us" (not "They have it"), shared ones
  not counted in their Buy Boxes. Never use offers[0] as the lowest offer. 0 extra Firebase.
- **Buy Box lost - reasons + safe cut** (owner 20 Dec 2026, "reasons where we don't have Buy Box, how much to drop, never in loss - last week
  above 500"): `tools/bb-lost.js` + `bb-lost.yml` (read-only unless input write=on). Every in-stock non-FBA listing without the Buy Box -> k =
  nobb (no winner at all) / tie (same or cheaper incl. shipping, lost on speed - our handling 48 h vs winners 24 h) / win (cut keeps >= Rs 15) /
  low / loss / nocost / hidden, + TREND (bbDaily kh 14 days). write=on queues SAFE cuts (win + same-total ties, Rs 1 under the winner's total,
  profit >= 15, cut <= 30%, <= MRP; source `bb-lost`) and, for ASINs whose duplicate was deleted 19 Dec and are now not held, the deleted
  listing's old TOTAL price on the kept listing when profit stays >= 15 (source `dup-old-price`). First write 20 Dec 2026: 66 + 96 = 162 queued.
  Findings 20 Dec: held fell 503 -> 417 on 17 Dec (Sasta, cause unknown) and all accounts -137 on 19 Dec (duplicate-cleanup day; 451 of 638
  cleaned ASINs not held by any of our accounts). `tools/dup-bb.js` + `dup-bb.yml` = read-only cleanup vs Buy Box check. ~25 reads (+~600 with write).
- **Buy Box Gained / Lost tiles from the ROBOT** (owner 24 Dec 2026, "gained and lost count always showing same"): the page used to detect changes
  itself (aikm_admin/spapiBuyboxHistory) - only while somebody had the page open, and its saves mostly never landed (Sasta last saved change 15 Dec),
  so each open re-found the same ASINs. Now `spapi-sync.js` (after bbDaily) keeps `spapiSnapshots/<acct>_bbState` {s: JSON {asin:[held 1/0, changed-at]}}
  (stamped by the robot; offer gone = lost; first run stamps 0) and block "Buy Box GAINED / LOST from the ROBOT" in amazon-name-search.js replaces
  window.remarkFor (6-hour window). Read-only check `bbhist-diag.yml` (old history doc). Firebase: robot +1 read + <=1 write per run (SP-API), page 1 read / account / 5 min.
- **Buy Box column split** (owner 28 Nov 2026, "Not selling 225 in the column, KPI 27"): block at the end of `amazon-name-search.js` wraps `cmApply` for
  "pricing": "You're not selling" becomes "Not selling · in stock" (= the KPI: in stock, no active offer) or "Out of stock" (Amazon hides 0-stock offers). Keep it.
- **Max order quantity** (owner 1 Dec 2026, "min and max order quantity", both Add ASIN + existing listings): Amazon has only a MAXIMUM per
  buyer order (offer attribute `max_order_quantity`); there is no MINIMUM in the API (correction 19 Dec 2026: Amazon India sets MOQ 1-12 per SKU via an Excel upload in Seller Central - see MOQ file below). Add ASIN table: "Max / order" column + header
  "Max per order for all" (localStorage `aikm_aa_maxq`) -> doc field `maxQty` -> `applyAddAsinRequests` adds the attribute. Existing listings:
  Inventory tab Price cell "MAX [ ] Set" (block at the end of `amazon-name-search.js`) -> SP-API `spapiMaxQtyUpdates/<acct>_<sku %2F>` {maxQty, 0 = remove}
  -> `applyPendingMaxQty()` (Step 0b, patch replace/delete, VALIDATION_PREVIEW first) -> summary `spapiSnapshots/<acct>_maxQty` {m:{sku:n}}.
  Relists keep it (RELIST_OFFER_ATTRS copies max_order_quantity). Firebase: +1 query per sync run (~480 reads/day SP-API project), page 2 reads per account.
- **Ultra premium skin** (owner 4-5 Dec 2026, picked look "B"): LAST block of `amazon-name-search.js` (`aikmUltraCss`, re-appended as the last <style> for 20 s).
  Dark navy header + borderless menu buttons (gold Add ASIN, red badges for Fix costs / In loss, group dividers before Needs attention + In loss), KPI cards
  as stat strips (one panel, thin dividers), full-width tab bar with gold underline. The page's tabler icon font does NOT load - the block draws KPI/tab/search
  icons as inline SVG (and swaps the In loss / No orders emoji). Keep it the last block; new header buttons get the same style automatically.
- **Manual stock on the Inventory tab** (owner 5 Dec 2026, "update inventory, that will update on Amazon too"): block "Manual stock on EXISTING
  listings" in `amazon-name-search.js` (keep it) adds "[Qty] Set" under the Amazon stock pill -> SP-API `spapiStockUpdates/<acct>_<sku %2F>`
  {qty, hold, status:'pending'} -> `applyPendingStockUpdates()` (Step 0b, max 150/run) sets the quantity and HOLDS the SKU 7 days in
  `spapiSnapshots/<acct>_stockHold` {h:{sku:{q,at,until}}}: central inventory push, out-of-stock rule and both restocks skip held SKUs (`isHeld`).
  CENTRAL (owner 5 Dec 2026, picked "own godown stock"): the typed number is ALSO saved as OWN stock in main `aikm_admin/invCentral`
  own[<LOTS code> | A:<ASIN>] (units x pack size; combos / unmapped skip this). On an "AIKM tool" account there is NO direct push and no hold -
  Central inventory pushes LOTS + own - pending to every listing of the product. OMS Guru accounts: direct push + hold as above.
  "Auto" link = qty -1 = hold removed. OMS Guru's own stock push is outside our control (owner must turn it off for that channel).
  Firebase: +2 reads per sync run (~1,000/day SP-API project, all accounts), page ~2 reads per account, 1 write per change.
- **Mixed combo mapping** (owner 5 Dec 2026, "LOTS item + vendor item in one listing"): block "MIXED COMBO mapping" in `amazon-name-search.js`
  (keep it). A LOTS bundle record may carry `extra` [{vendorName, vendorFull, key, item, qty, unitCost, cost, gst, hsn, mrp}] (purchase-bill
  items). Mapping window: with LOTS items picked, clicking a vendor card ADDS it to the combo; a picked vendor item is kept when a LOTS item is added.
  Page cost (wrapped isBundleRec / bundleMatch) = LOTS + vendor (live bill price), MRP sum, highest GST. Robots: `knownCost` / `knownMrp` add
  `extra` (`extraOf`/`extraCost` in spapi-sync.js), robot-audit too; nightly MRP/HSN fix skips mixed; Central inventory = LOTS stock, plus optional
  own part `A:<ASIN>` (counts only once own stock is typed; manual stock on a mixed listing saves own[A:<ASIN>]). Saving vendor-only / LOTS-only clears `extra`.
- **Buy Box % KPI + responsive layout** (owner 5 Dec 2026): block "Buy Box % KPI + responsive desktop layout" in `amazon-name-search.js` (keep it,
  before the ultra skin). First Buy Box tile = Held ÷ (Held + Not held) from the page tiles, ▲/▼ pts vs yesterday's `pct` that the robot now saves
  in main `aikm_admin/bbDaily.<acct>.<day>` {kh, kn, pct} (same rule, our accounts = ourSellers; written with the existing daily numbers, 0 extra writes);
  days without `pct` fall back to held ÷ (held + lost). Page: 1 read per open (10 min cache). CSS `aikmBbpCss`: header menu on ONE row (search flexes,
  icon-only buttons under 1500 px with tooltips), KPI groups 4:6 (stacked under 1280 px), tables scroll inside their card. COMPACT KPI cards (owner 5 Dec 2026 "too much screen"): ~66 px high, group name in a small left column, 22 px numbers.
- **Dead-save cleaner** (owner 5 Dec 2026, red bar "Your last action has not reached the cloud yet" most of the time): cause = an Order Mapper
  save made SIGNED OUT on 17 Nov waiting in the browser's Firebase queue for ever (signed-out writes never pass the rules). Block "Dead-save cleaner"
  in `amazon-name-search.js` AND at the end of `refund-tab.js` (keep both) deletes signed-out (userId "") queued writes older than 1 h from the
  IndexedDB queues of the live projects + aikm-test, 4 s after load. Never the POS DB (sasta-store-pos has no sign-in). 0 Firebase.
- **Delete listing** (owner 5 Dec 2026, "delete a listing from the tool and Amazon both"): block "Delete listing" in `amazon-name-search.js` (keep it):
  trash button in the LAST column of each Inventory row -> confirm -> main `spapiListingDeletions/<acct>_<sku %2F>` (source `inventory-tab`, same queue
  as Duplicate ASINs; "Undo" deletes the doc while pending). Robot `applyPendingListingDeletions` deletes on Amazon, drops it from SNAP.inventory and
  remembers the SKU 14 days in `spapiSnapshots/<acct>_userDeleted` {s:{sku:{t,a}}}: the listings report parse and the relist robot skip it (`isUserDeleted`),
  so it never comes back. Firebase: +1 read per sync run (~500/day SP-API project), page 1 query per account, 1 write per delete.
- **Amazon-blocked products** (owner 7 Dec 2026, "Not selling - after relisting it always shows the same ASIN"): Tata Tea 500g, Saffola Gold,
  Nescafe 24g etc. answered getItemOffers `NoBuyableOffers` (0 offers from ANY seller - blocked / gated / merged by Amazon) while our own listing
  looked BUYABLE, so the SALES rules (no sale 7/30 days) relisted them every 2-3 days for nothing. Now `NO_BUYABLE` (batch + single offer calls)
  -> pricing `buyBoxStatus: 'no_buyable'`; the relist robot skips them and logs status `no_buyable` (once a day). Page: Buy Box column
  "Amazon blocked · no seller", and they are NOT counted in the "Not selling" KPI (tooltip gives the count). Read-only `spapi-check.yml`
  mode `offerscheck:ASIN1,ASIN2` prints Amazon's offer status + catalog relationships.
- **Search hidden characters** (owner 8 Dec 2026, ASIN B08B8W4N6R "in Amazon inventory but not found in our tool"): the listing WAS in the tool;
  the ASIN copied from Seller Central carried an invisible U+200E mark. Block "Search: drop hidden characters" in `amazon-name-search.js` (keep it)
  strips such marks (+ leading spaces) from every text/search box as you type or paste.
  Same day, 2nd cause: opening the page straight on a tab (`?tab=inventory#sastastore`) sometimes drew the table BEFORE the account's data
  arrived and never redrew ("Nothing here yet" while the tab said 1,520). Block "Empty-table watchdog" (keep it) redraws a visible Inventory /
  Pricing / Orders table showing that message once its data is loaded (spDirty + spRender, every 2 s for 3 min, then every 10 s).
- **Mapping search by barcode** (owner 23 Dec 2026, "deploy barcode product search here as well"): block "Mapping search by BARCODE" in
  amazon-name-search.js (before the FAST SNAPSHOT LOADER - keep it) wraps the page's `topMatchesForSearch`: while the mapping window's box holds
  8-14 digits (or an ASIN), LOTS products (allPrepped `barcode` / `asin`) and vendor bill items (`it.barcode`) with exactly that code come first
  (score 1.5); result header says "✓ N exact barcode matches on top" or "No product with barcode X - showing name matches". 0 Firebase.
- **Amazon weight on the Inventory tab** (owner 23 Dec 2026, "weight available in the Amazon listing - deploy on Amazon listing"): `syncAmazonBrands()`
  now asks searchCatalogItems for `dimensions` too; `<acct>_brands` is v3 {asin: [brand, barcode, grams]} (grams = Amazon PACKAGE weight, else item
  weight, 0 = none; v2 entries re-read once, max 80 calls x 20 ASINs per full run). Block "Amazon weight on the Inventory tab" in amazon-name-search.js
  (before the Premium Inventory block - keep it) adds a "⚖ 1.09 kg" pill under the stock in each Inventory row. Live check 23 Dec: Harpic 1 L 1.09 kg,
  Fortune oil 1 L 0.92 kg, KitKat 0.15 kg; some ASINs (B09SFTT7NY) have no weight on Amazon. Firebase: 0 extra robot ops, page 1 SP-API read / account / 10 min.
- **Premium Inventory table** (owner 5 Dec 2026, "properly aligned like big brands"): block "Premium Inventory table" in `amazon-name-search.js`,
  just BEFORE the ultra skin (style `aikmInvPremCss`, scoped to `#spapiInventoryTable_cards`): fixed column widths, top-aligned cells, joined
  input+button controls (SELL / MAX / MRP / Manual), uniform pills, aligned GST & HSN grid. Design only, 0 Firebase. Keep it.
- **Nightly MRP + GST/HSN auto-fix** (owner 5 Dec 2026, "automatic MRP & HSN update daily at 2 AM if mismatch, all accounts"): `runNightlyTaxMrpFix()` in
  `spapi-sync.js` (after Step 3a2, FULL runs only). Once per IST day per account, first full run 2-9 AM IST: compares the snapshot listings with LOTS via
  SAVED ASIN mappings only (single / pack / combo; no name guesses, no vendor mappings, no FBA) and QUEUES `spapiMrpUpdates` / `spapiHsnUpdates`
  (source 'nightly'); the next sync's Step 0 sends them. MRP: Amazon missing or 0.65-1.35x of LOTS, no Pack-of-N title on a single item, price <= LOTS MRP.
  GST: current slabs only; HSN: Amazon's longer code starting with LOTS' counts as match. Same target max 2 nights (`tries` in `spapiSnapshots/<acct>_autoFix`).
  VENDOR MAPPINGS TOO (owner 27 Dec 2026, "if it is mapped with vendors then also update the same"): vendor (purchase-bill) mappings use the MRP / GST / HSN
  saved with the mapping (vendor.mrp x qty, gst, hsn); mixed combos = LOTS + extra (MRP sum, highest GST + its HSN); Metro Wholesale skipped (not reliable);
  same guards (0.65-1.35x MRP, current GST slabs, 4-8 digit HSN, price <= MRP, 2 tries). Log/Telegram show the vendor-mapped count.
  Max 250 + 250 per account per night; Telegram summary. Outside the window full runs only log a PREVIEW (0 writes). Env `NIGHTLY_FIX=off` stops it.
  Firebase: 1 read + 1 write per account per night + 1 write per queued fix.
- **Failed request retry once a day** (owner 10 Dec 2026, main project "Quota exceeded" at 2:30 AM IST, billing off): full syncs re-read ALL
  `failed` spapiMrpUpdates / spapiHsnUpdates to retry a few; Sasta had ~1,475 failed GST/HSN docs = ~1,500 reads per full run (~18,000/day).
  Now `failRetryDue()`: failed ones are included only on the FIRST applyUserRequests of a full run, max once per 24 h (`<acct>_meta.failRetryAt`).
  Never query a status that keeps growing (failed / applied) on every run.
  On that daily retry, failed GST/HSN requests whose SKU is no longer a listing are closed as status `stale` (check 10 Dec 2026: all
  live Sasta listings had 0 failed pushes - the 1,475 were old relisted/deleted SKUs). Read-only check: `hsn-fail-diag.yml` (SP-API snapshot, ~5 reads).
- **Mid-run request check is LIGHT** (owner 10 Dec 2026, main project hit the 50,000-read day limit): the 9 Dec speed fix calls
  `applyUserRequests()` every ~3 min during long steps (`maybeUserRequests`), and each call re-queried ALL 8 pending queues -
  one Sasta fast run did `main:spapiMrpUpdates r=779`, another `main:spapiHsnUpdates r=97` (a 30-min run = ~10x the reads).
  `applyUserRequests(sellerId, first, light)`: with `light` it applies ONLY price / max qty / stock (what the owner just pressed
  in the tool). MRP, GST/HSN, Add ASIN, new listings and deletions are robot queues and run once per sync (start + end) as before.
  Never add a queue read to the light path. Saves ~15,000-20,000 reads/day on the main project.
- **Download (egress) is what Google bills, not reads** (owner 13 Dec 2026, "again amount billed, I want it free"): reads/writes/deletes were all
  inside the free limits; the whole bill was `Cloud Firestore Internet Data Transfer Out` - 10 GiB/month free, then ~Rs 5.6/GiB. Measured
  ~1 GiB/day (noworry-b7d56 ~0.6, aikm-oms-sync ~0.45), so the free 10 GiB ran out on ~10 Dec and billing started 11 Dec.
  Read-only `egress-diag.yml` (input fields=on also shows which FIELDS fill a chunk) prints the size of every part:
  spapiSnapshots 57.5 MB (sastastore 36.1; orders 30.2, pay 11.0, pricing 9.4, inventory 4.2), oms omsOrders/chunks 9.0 MB +
  omsArchive 18.6 MB, main aikm_admin 11.2 MB + listingIndex 1.1 MB. Inside a chunk: orders.items 47%; inventory lastTaxPush 22% +
  lastStockPush 15% (NO console file reads them); pricing offers 74% + relist 19%.
  Rule: a doc that is rewritten often must be SMALL, and every open browser tab re-downloads each changed doc. Never make a frequently
  changed doc bigger; split it instead. Check with `egress-diag.yml` before shipping anything that grows a snapshot or an index.
- **Free-quota brake** (owner 25 Dec 2026, billing OFF -> SP-API project blocked "RESOURCE_EXHAUSTED: Quota exceeded" 10 AM-1:30 PM IST, all
  syncs + stock push stopped): (1) the watchdog (`robot-audit.js`) re-read ~1,100 spapiPriceUpdates of the last 24 h on every hourly check
  (~26,000 reads/day = the biggest user); it now reads only records applied since its last check and keeps the robot's own ones in its state
  doc (`robotAudit.pu` / `puAt`). (2) `quota.js` + `tools/quota-flush.js`: fb-meter.js / spapi-sync.js write `.fbmeter.jsonl` at exit, the LAST
  step of spapi-sync*.yml, robot-audit.yml, overdue-check.yml, oms-inventory-push.yml adds it to ONE doc `spapiSnapshots/_quota` {day (US Pacific),
  r, w, d, runs}. Robots read it first: SAVE (robot reads >= 30,000 or writes/deletes >= 13,000) = quick syncs every 30 min, full every 2 h,
  watchdog / overdue-check / loss-raise skip; STOP (>= 38,000 / 16,500) = one quick sync per account per hour (minute < 15), checks skip.
  Browser reads are NOT counted (limits leave ~12,000 for them). QUOTA_GUARD=off disables. New robot on the SP-API project: add the quota-flush step.
- **Name-map cache** (owner 26 Dec 2026, main project "Quota exceeded" at ~10:30 AM IST - deletions / mappings stopped): every SP-API sync run of
  every account read ALL of main `aikm_admin/masterMapping/chunks` (100+ docs, one `__spapi_live_` doc per confirmed name) in `loadLotsForGuard`
  = ~137 main reads per FAST run x ~240 runs/day. `loadNameMap()` now keeps the name map in `.cache/lots-catalog.json` (mm + mmAt), re-read at most
  every 6 h. Never read masterMapping/chunks per run again. Read-only checks: `fb-probe.yml` (which project is over quota), `sku-diag.yml` (where an ASIN/SKU still lives).
- **Download meter + doc cache** (owner 27 Dec 2026, "why yesterday billing amount is high" - billing was switched ON again 26 Dec): Google bills
  Firestore DOWNLOAD (Internet Data Transfer Out) past 10 GiB/month, and reads past 50,000/day. Measured 26 Dec (usage-diag.yml, input hours; now also
  prints download MB per API method from serviceruntime response_sizes + label bucket bytes): main 1.64 GB (BatchGet 1.28 GB), SP-API 0.65 GB, OMS
  0.22 GB = ~2.5 GB/day by robots alone (browser listeners not in that metric); main reads 57,800 (cleanup-scan + quota day). fb-meter.js now prints
  `FBBYTES <workflow> | <project:doc> Nx KB` (sizes are counted twice per get - halve them); spapi-sync loads it with FBMETER_NOJSONL (own quota line).
  Biggest repeats per run: proshipIndex 783 KB (confirm, push-tracking, ProShip, full syncs), spapiAsinLotsMap 577 KB (every SP-API run), amazonConfirm
  719 KB, omsTrackingPush 406 KB, omsManagedSkus 341 KB, nimbusIndex 313 KB + zippyIndex 216 KB. Fixes: `cachedGet()` in spapi-sync.js keeps
  spapiAsinLotsMap(2) + omsManagedSkus in `.cache/doc-cache.json` (GitHub cache step in all 5 spapi-sync*.yml) and downloads them only when
  Firestore's updateTime changed (select() query = name + time only, same 1 read); amazon-confirm.js + oms-push-tracking.js no longer read
  nimbusIndex / zippyIndex (NimbusPost + Zippy off since 13 Nov; env OLD_COURIERS=on brings it back). Use cachedGet for any new big, rarely changed doc.
- **Usage meter**: every robot prints `FBMETER ...` (from `fb-meter.js`, first line of each script) and the sync prints
  `FIREBASE OPS` + `FIREBASE OPS BY COLLECTION` — use these to estimate before shipping. `usage-diag.yml` (manual) prints hourly
  Firestore ops per project from Cloud Monitoring.

- **Payments & Claims** (owner 11 Dec 2026, "payment reconciliation - days to payment, payment not received, raise SAFE-T claim"): robot
  `pay-recon.js`, called from `spapi-sync.js` right after writeDashSummary (FULL runs only, once per IST day after 5 AM; while older settlement
  reports wait it runs on every full run; env `PAY_RECON=off` stops it, `PAY_RECON=now` forces a run). Reads Amazon's own SETTLEMENT reports
  (GET_V2_SETTLEMENT_REPORT_DATA_FLAT_FILE_V2, never requested by us, max 12 downloads per run - getReportDocument limit) + order refunds
  (`fees.ev` "R" events) + proshipIndex courier status, and gives each self-ship / Easy Ship order of 60 days ONE status: paid / due / late
  (PAY_LATE_DAYS 14 after delivery, no money) / short (extra deduction) / claim (refund given or lost, item not back - RETURN_WAIT_DAYS 14;
  RTO not back after 21 d; `cb` = claim start) / won (SAFE-T reimbursement row) / back / cod. Saved as JSON in SP-API
  `spapiSnapshots/<acct>_pay_<run>_<i>` (900 KB pieces; also holds the settlement memory `set`, 100 days) + `<acct>_payMeta` {run, n, day,
  backlog, done report ids, stats}. Telegram (cat refunds) once a day: claims with <= 5 days left + late payments (sync steps now get the
  Telegram secrets). Firebase: per account per day ~4 reads + ~4 writes + ~3 deletes (SP-API) + 1 main read (proshipIndex).
  Page: tab "₹ Payments & Claims" on the Amazon page (`console/pay-claims.js`, loader block `aikmPayClaimsJs` in `amazon-name-search.js`
  before the Premium Inventory block - keep it; `?tab=paycl` opens it). Staff actions ONLY in main `aikm_admin/payClaims`
  {c:{orderId:{st filed|rejected|won|back|skip|dmg, id claim ID, who assigned, case raised-at, by, at, cb}}, win SAFE-T window days (default 30,
  US cut it 60 -> 30 on 16 Feb 2026; India rule not confirmed)}. Page reads 1 + (1 + pieces) per account (cached 10 min), 1 write per action.
  RETURN ACCEPTED = NEVER A CLAIM (owner 13 Dec 2026, 408-1491716-3057130: OMS "return received", tool said raise claim): an order whose OMS Guru
  status (main `aikm_admin/omsReturnStatus`, written by sync.js) matches OMS_ACCEPTED (return/RTO received/completed/delivered/accepted, "Returned")
  or that is received in RTO Check (`aikm_admin/rtoReceived` r / oms.s done) is `back` for EVERY order (was only used for Easy Ship), also when
  the courier said lost, and a no-refund one is not "late". The page applies the same rule live (reads those 2 docs with payClaims, 2 extra reads),
  so it is right before the robot's next run; robot meta v3 forces one re-run after this upgrade. Staff "Item damaged?" still turns it into a claim.
  OMS RETURN LOG UPLOAD (owner 13 Dec 2026, sent OMS Guru "Return Logs" export): tab button "⬆ OMS return log" parses the CSV in the browser
  (Amazon channels only, FBA skipped) -> main `aikm_admin/omsReturnLog` {s: JSON {orderId: [received day, good, bad, reason, channel return
  delivered day, 1 = RTO]}, n, from, to, at, by, file} (merged with earlier uploads, 150 days, ~90 KB). RTO = reason UND-* or OMS status
  "Cancelled Return Received" without a CR- reason. Rule (page live + robot, LIABLE regex): in the log = item back; SAFE-T claim only for a buyer
  return with bad qty / CR-SWITCHEROO / MISSING_PARTS / DEFECTIVE / DAMAGED_BY_CARRIER (deadline from channel return delivered day), or an Easy
  Ship RTO with bad qty; self-ship RTO damaged = courier (ProShip) claim note, not SAFE-T. First file: 1,283 Amazon returns 16 Oct-11 Dec 2026.
  Firebase: +1 read per page open and per robot run (main), 1 write per upload. Robot meta v4.
  SAFE-T ONLY WHEN A REFUND WAS DEBITED (owner 19 Dec 2026, 407-6901982-8209109: Amazon rejected the claim "seller not debited"): every SAFE-T claim
  (lost by courier, damaged / wrong return, refund + item not back) now needs a refund on the order (`rf`). Lost with no refund -> `back` + note `cn`
  ("raise with the courier (ProShip), not SAFE-T"); page finalOf applies the same rule live (also to already-filed rows). Robot meta v5.
  RELEASED = PAID (owner 19 Dec 2026, same order: Seller Central "Released ₹269.89 Order Payment", tool said not received - settlement reports
  only arrive when the payout period closes): `readDeferredIds()` in pay-recon.js reads Finances 2024-06-19 listTransactions DEFERRED (max 80 pages,
  order ids from relatedIdentifiers) once per recon run; an order with a posted charge (fees.ev "S" event), no refund, NOT in that list = released
  -> k `due` + `rel` 1 + am = order total ("Released by Amazon · goes to the bank in the next payout"), so it leaves Payment not received. List
  incomplete / no order ids -> check skipped (never marks everything released). 0 Firebase; SP-API ~5-80 calls per account per day. Robot meta v6.
  PROACTIVE REIMBURSEMENT (owner 19 Dec 2026, Seller Central: "reimbursement within 50 days of refund date - not eligible for SAFE-T"): a refunded
  order whose item never came back (refund + not returned / RTO not back / lost + refund; NOT logClaim damaged/wrong returns) is status `auto`
  ("Amazon auto-reimburses", In progress, `au` = refund + AUTO_REIMB_DAYS 50) until then; after 50 days without a reimbursement it becomes a claim
  with `na` 1 (red "NOT AUTO-REIMBURSED" tag, cb = refund + 50 d). Settlement rows with "reimburs" (positive) count as reimbursed (`st`, won).
  Page applies the same rule live; Return-not-received view has the same `auto` group for refunded returns. Robot meta v8.
  NEVER GUESS AUTO (owner 19 Dec 2026, 402-1410245-8759515: refund 13 Nov, tool said "auto-reimburses", SAFE-T page still offered the claim
  form): the page no longer assumes `auto`. Every refunded + not-returned order without a staff mark = `chk` "Check SAFE-T" (no 3-day cut-off;
  "check by <date>" only inside the 3 days). `auto` ONLY when staff pressed "50-day message" (c.sf auto); "Eligible" = claim, deadline = the
  later of refund + 3 d and the check time + 3 d (never instantly "missed"). Return-not-received `auto` group also needs c.sf auto.
  SIMPLE SAFE-T + ACCOUNT LINK (owner 19 Dec 2026, "too confusing, link with every account"): `chk` + `claim` = ONE tile "SAFE-T claims" (`safet`,
  isSafe(), default tile) + ONE gold button "Do SAFE-T claims · N · <account>" -> `safetWizard()` (old checkWizard / fileWizard kept, unused):
  ① open SAFE-T (order ID copied) ② "Claim form" -> claim text copied + "Filed" (c.sf elig + st filed) / "Red 50-day message" (sf auto) / Skip /
  Not a claim. The tab FOLLOWS the Amazon page account (spapiCurrentAccount, checked every 1.5 s) and tells the Return-not-received + Payment-
  not-received views by window event `aikm-pay-acct` (window.aikmPayAcct() for their first draw). "All accounts" chip still works. 0 Firebase.
  RTO DELIVERED = NEVER SAFE-T (owner 19 Dec 2026, 403-6006914-6190722): proshipIndex drops finished shipments after 15 days, so an older
  RTO-delivered order lost its courier status and became "refund + item not back". pay-recon now keeps the last known courier status from its
  previous rows (`prevPs`, self-ship) when the index no longer has the order (robot meta v10). Page finalOf: ss rto_delivered / ReturnedToSeller /
  et rto -> `back` ("RTO delivered back to us"), never chk/claim/auto; damaged item = staff "Item damaged?".
  3-DAY SAFE-T CHECK (owner 19 Dec 2026, "some cases are eligible for SAFE-T, must be filed within 3 days from refund"): there is no API for the
  SAFE-T page's message, so staff read it: refunded + item not back + refund < 3 days (and no staff mark) = status `chk` "Check SAFE-T now"
  (Needs your action). `checkWizard()` in pay-claims.js (header "🔎 Check N refunds on SAFE-T", row "Check SAFE-T" / "Re-check" on auto rows):
  ① copy order ID + open SAFE-T page, ② "ELIGIBLE" -> payClaims c.<o>.sf 'elig' -> claim with deadline refund + 3 days (claim text + Filed in
  the same panel) or "50-day message" -> sf 'auto' -> `auto`. Not checked within 3 days -> the 50-day auto rule. Robot Telegram line counts
  them (robot runs once a day, so a refund shows up to ~1 day late). 1 write per order checked, 0 reads.
  NORMAL FEES ARE NOT "EXTRA" (owner 19 Dec 2026, 407-7981649-6579533: "Amazon Easy Ship Charges -64.90" is correct, tool said Less money): in
  parseSettlement() lines matching NORMAL_FEE (Easy Ship / weight handling / shipping / postage / closing / commission ...) and not EXTRA_FEE
  (adjustment / chargeback / reversal / penalty / claim / A-to-z) go to `fee`, not `x`. Old settlement memory with only-normal reasons is cleared
  on load; page finalOf turns old `short` rows whose reasons are all normal into `paid`. Robot meta v9.
  Easy Ship fee lines in Amazon India settlements are named "Base fee" + "Tax on fee - IGST/CGST/SGST" (owner 19 Dec 2026, Praso Keo Karpin rows
  still "Less money · ₹65 extra") - both are in NORMAL_FEE (robot) and the page's normal-fee regex.
  AUTOMATIC (owner 13 Dec 2026, "I want that automatic, I don't want to upload it daily"): `saveAutoReturnLog()` in `sync.js` (runs inside
  saveReturnStatus: every 10-min OMS sync = 15-day export, and the 60-day archive run 2x a day) adds every Amazon order whose OMS status is a
  RECEIVED return to the same omsReturnLog as [return date, qty, 0, Return Reason, '', RTO flag, 1 = auto]. The order export has NO good / bad
  qty: auto rows count as good; buyer-return CR- reasons still make claims; damaged RTO / damaged buyer returns without a CR- reason need the
  Return Logs file (upload stays optional, its rows win and are never overwritten). Page labels auto rows "auto (item condition not checked)".
  Firebase (main): +1 read per OMS sync run (~150/day), 1 write only when a new return appears.
  FILE CLAIMS ONE BY ONE (owner 13 Dec 2026, asked if the robot can file SAFE-T itself: NO - no SP-API for SAFE-T, only Seller Central / Seller app;
  a Seller Central bot is against Amazon's rules + OTP): `fileWizard()` in pay-claims.js = gold "File N claims one by one" button in the table header,
  bulk-bar "File claims", row "File claim". One order at a time, accounts grouped (most urgent account first, banner "Log in to Seller Central as X"):
  ① copies the order ID + opens sellercentral.amazon.in/safet-claims/ (fallback text: Orders -> Manage SAFE-T Claims), ② copies the claim text
  (wording per reason, no "proof attached"), optional claim ID, ③ "Filed - next" (payClaims st filed, 1 write) / Skip / Not a claim (st skip). 0 reads.

- **Return not received · Easy Ship** (owner 11 Dec 2026, "Easy Ship orders marked RTO or refunded, return not received in our warehouse -
  returns are accepted in OMS Guru"): view inside the Payments & Claims tab (switch at the top of #pcRoot; `?tab=paycl&view=rn` opens it),
  `console/return-not-received.js`, loaded by the block at the END of `console/pay-claims.js` (`aikmRnrJs`) - keep it. pay-claims shares its data
  through `window.aikmPayApi` (keep it). Robot: `pay-recon.js` adds to every Easy Ship row `et` (rto ReturnedToSeller / lost Lost-Damaged / way
  ReturningToSeller-Undeliverable-RejectedByBuyer / ret refunded), `ea` (when Amazon marked it: order `esAt` = time esSt changed, saved by spapi-sync,
  else Amazon LastUpdateDate; refund date for ret), `om` OMS status, `ok` accepted (OMS status /return(ed)? received|returned|return complete|rto
  received|rto complete/ or RTO Check rtoReceived). OMS status comes from main `aikm_admin/omsReturnStatus` {s: JSON {orderId:[status, day]}} written by
  `sync.js` saveReturnStatus() every OMS sync + the 60-day archive run (needs env FIREBASE_SERVICE_ACCOUNT_MAIN = main secret, added to sync-workflow.yml
  + oms-archive.yml). Groups on the page: claim deadline close (<=3 days) / claim now / waiting (< rnWait days) / on the way back / claim raised /
  SELF-SHIP TOO (owner 19 Dec 2026, "Sasta Store return missing"): pay-recon also gives self-ship rows `et` (ProShip rto_delivered -> rto,
  lost -> lost, rto -> way, else refunded -> ret; `ea` = ProShip status time / refund date; robot meta v7). Page: chips All / Easy Ship / Self-ship,
  "Who to claim": Easy Ship + refunded buyer returns = SAFE-T; self-ship RTO / lost = the courier (claim text with AWB, "Copy AWB" button).
  missed (OMS "RTO Delivered" = accepted on this view too, owner 19 Dec 2026 - it used an older, narrower rule); settings `rnWin` (default 15 - seller forum reports, not an official Amazon page) + `rnWait` (5) in main `aikm_admin/payClaims`; staff marks
  = payClaims c.<order>.st filed / won / rejected / back (found). Telegram line in the daily Payments message. Firebase: main +~150 reads/day (sync.js
  1 read per run) + writes only when an OMS return status changes; pay-recon +3 main reads per account per day; page +2 main reads per open (5 min cache).

- **Payment not received · Delivered** (owner 19 Dec 2026, "payment not received orders for all accounts, delivered orders"): 3rd switch in the
  Payments & Claims tab (`?tab=paycl&view=pnr`), `console/pay-not-received.js`, loaded by the block at the END of `console/return-not-received.js`
  (`aikmPnrJs`) - keep it. Rows = pay-recon rows of all 5 accounts (via window.aikmPayApi, 0 extra reads): delivered (`dv`: ProShip / Easy Ship
  delivered, else Amazon's delivery date passed - chip "Confirmed delivered only" hides the assumed ones), no settlement money (`am`), not refunded /
  returned / Easy Ship return (`et`) / COD / claim. ONLY payment date passed (lateDays, default 14 after delivery = DD+7 hold + payout; owner 19 Dec 2026 - no Waiting group). Groups Late / Case raised
  (payClaims c.<order>.case, same field as the main view). Bulk: copy order IDs, Excel, "Copy case text + mark raised" (one Seller Support text per account).

- **Payment correct? + Lost & damaged** (owner 26 Dec 2026, "payment reconciliation tool to track correct payment, and lost and damaged shipment"): two more
  views in the Payments & Claims tab, `console/pay-check.js` (`?tab=paycl&view=pck` / `view=lost`), loaded by the block at the END of
  `console/pay-not-received.js` (`aikmPckJs`) - keep it. pay-claims shares `final` (finalOf) + `ret` (RET) through window.aikmPayApi - keep both.
  ROBOT (pay-recon.js, meta v12): `checkAmounts()` on every paid, not refunded order with Amazon fee events (fees.ev "S"): expected = order total + fees
  - tax 0.6% (TCS 0.5% + TDS 0.1%). Ship-type fees are taken off only when the account's own payments show they are inside the payment (`fit` in the log,
  Easy Ship and self-ship apart; always taking them off hid Easy Ship short payments). Gap > max(Rs 5, 2%) -> row.ck 'less'; fees above the median of the same ASIN + qty + order value
  (5+ orders) by > max(Rs 5, 15%) -> 'fee'; row.g = Rs, ex expected, fe [fees, ship fees, tax], uf usual fee; ck 1 = correct. MORE THAN 10% of an account's
  checked orders wrong = formula problem -> nothing flagged, stats.pcHold 1, page shows a note. Log line "Payment amounts: ...".
  Self-ship rows also: ag 'L' (Lorrigo), sx (courier's LOST / DAMAGED word), ml 1 + bk + lu = may be lost (booked 30+ d, no status change 10+ d, not
  pickup-pending). Telegram adds lost parcels to claim + paid less.
  WHO PAYS: Easy Ship + damaged / wrong buyer returns = SAFE-T (needs a refund debited, same finalOf rule); self-ship lost / damaged RTO = courier.
  Marks in main payClaims c.<order>: pc raised|got|ok (+pcAt, pcBy, pcAmt); lc raised|got|no (+lcAt, lcBy, lcAmt); lk lost|dmg|wrong (+lkAt) hand-added;
  ls = small JSON copy of the row (no buyer data) so a claim stays listed after the order leaves the 60-day window. SAFE-T ones use st filed / dmgfiled / won / rejected.
  Firebase: 0 extra reads (shared cache), 1 write per action; pay pieces ~+10 B per paid order.

## Firebase free quota — check BEFORE deploying any new tool or robot (owner rule, 27 Oct 2026)
Every Firebase project must stay inside the free daily quota: **50,000 reads · 20,000 writes · 20,000 deletes**.
Current daily use is on the console's Firebase usage card (aikm_admin/firebaseUsage). Keep each project **under ~35,000 reads/day**.
Before shipping a change, estimate: *runs per day × documents read per run* (+ open console tabs × documents re-read when a robot writes).
- A workflow started by `workflow_run` runs after EVERY upstream run, even when the upstream gate skipped its work
  (upstream every 10 min = 144 runs/day). Gate it so it only runs after a real upstream run (see `robot-audit.yml`).
- Never read a whole growing collection on every run. Filter in the query (time window, document-id range, status),
  not in code after reading. Example: robot price records (`robot_*` ids) are skipped by id range in `loadManualPrices`.
- Big lists that rarely change (LOTS catalogue ~25 docs, masterMapping): cache between runs (see the LOTS cache in
  `spapi-sync.js` + workflow) or read only when their `savedAt` stamp changed.
- Prefer one shared read per run over one per account / per item.
- Write the estimate in the PR description ("adds ~N reads/day to <project>"). If it would push a project above ~35,000/day,
  redesign first.
- Bulk Refund "🤖 Ready to refund" panel reads `aikm_admin/refundProposals` (OMS Firebase), built hourly 8 AM–10 PM by
  `refund-propose.js` (workflow `refund-propose.yml`). The robot only lines orders up + Telegram; money moves only when
  the owner presses Approve & refund (confirm box). "Don't refund" marks go to main Firebase `aikm_admin/refundSkip`.
- Amazon refund files (Payments → Transaction View → Refund CSV): the UPLOAD option was removed from Bulk Refund (owner 7 Nov 2026, Finance API in use). Older uploads still live in ONE main-Firebase doc
  `aikm_admin/refundUpload` { accts: { <ACCOUNT>: { name, n, from, to, at, orders: { orderId: [date, amount] } } } }.
  Each upload replaces only that account. Console + `refund-propose.js` treat those orders as already refunded (stand-in until the Finance API role).
- **Refund robot amounts** (owner 7 Nov 2026): `refund-robot.js` never sends the console's calculated split. `fixAmounts()` reads each order's
  getOrderItems and sends Amazon's exact ItemPrice/ItemTax/ShippingPrice/ShippingTax (partial item refunds scaled by Amazon's tax ratio);
  cancelled (qty 0) and already-refunded (`refundChecks`) are skipped; promotions / part-refunded go to Failed Refunds for manual refund.
  Input `dry=true` = check only (prints DRYRES lines, sends/saves nothing). Line flag `full:1` = refund item + shipping in full.
- **Refund accounts** (owner 20 Nov 2026): `refund-accounts.js` = the ONE list of Amazon accounts for refund-check + refund-robot (matched by name regex, tokens from env); console ROBOT maps use the same regex. New account: add it there + its token in `refund-check.yml` / `refund-robot.yml`.
- **Find orders sources** (owner 5 Dec 2026, 529 October orders "Not found"): Bulk Refund looks in the 60-day refund list -> saved OMS export -> 15-day OMS -> the 60-day OMS ARCHIVE (`omsArchive` chunks, read only when still missing). The archive (sync.js archiveMain) now also keeps price / shippingCharge / taxRate / orderType. Read-only check: `refund-find-diag.yml` (paste ids).
- **Check status + filters in Review & tick** (owner 5 Dec 2026, "how can I make sure the order is refunded correctly"): filter row (search, account, refund status, check result; rows hidden by a filter are UNTICKED so they are never sent) + "Check status" button -> `refund-verify.yml` (read-only) -> OMS `aikm_admin/refundVerify` {v:{id:{ps,pst,aw,c,src,az,rf,rfAt,at}}, live}: courier status (proshipIndex, else ProShip order list since 12 Nov, else NimbusPost order list - src nimbus, owner 6 Dec 2026), Amazon order status (getOrders, 50/call), Amazon refunds (Finances, ~2 s/order, new ones merged into refundChecks so the robot skips them). AUTO 3x a day (owner 6 Dec 2026, cron `17 2,10,18 * * *` UTC = ~7:47 AM / 3:47 PM / 11:47 PM IST; also a manual run with empty `req`): checks every order on omsRefundOrders + refundProposals + returnScans not yet refunded/cancelled; orders without an account (scanned by order ID) are asked to every account (getOrders) and the found account is saved as `a`. "Check status" button also in the Scan tab (scanned, not refunded). Result pill per row; delivered-to-buyer / cancelled-on-Amazon / already-refunded rows are unticked once. Firebase: console 1 listener (+1 read per robot progress write, ~1 per 25 orders); robot ~5 reads.
- **Returned parcels scan** (owner 6 Dec 2026, "scan AWB, add order IDs + AWBs in bulk, stored in the tool"): panel `#rfScan` in Bulk Refund (above Find orders). Scanner input (Enter) + "Paste many" (AWB / order ID / order ID + AWB per line) -> OMS `aikm_admin/returnScans` {s:{<orderId | AWB:<awb>>:{o,aw,a,t}}}. AWB -> order via refund list, refundVerify, OMS rtoIndex, main proshipIndex (last two read once, only when a scan needs them). Unmatched AWBs are kept as AWB:<awb> and linked when the order ID is pasted with it. Scanned orders get the green "Parcel scanned back" check result; "Load scanned into Review" loads the not-yet-refunded ones; List / CSV. Firebase: 1 listener while the tab is open, 1 write per scan batch.
- **Bulk Refund layout** (owner 6 Dec 2026, "too confusing, make it simpler"): 3 tabs above the left column (`[data-rf-view]`, `#tab-refund[data-rfv]`, remembered in localStorage `aikm_rf_view`): Ready to refund (`#rfReady`) · Scan returns (`#rfScan`) · Find by order ID (`#rfFind`); below them ONE "Review & refund" table with ONE filter row (search, account, `#rfFshow` = safe / do not refund / wait / not checked / pending / refunded, `#rfFdb` Deliver By, Check status). The old Deliver By chip row (`.rf-dbf`) and How it works panel are hidden, not deleted. Each row shows ONE label (check result once checked, else list status). PICKUP PENDING = SAFE (owner 6 Dec 2026, "orders we have not dispatched"): courier status still before pickup (`NOT_PICKED` regex: pickup pending / out for pickup / pickup failed / order placed / AWB registered / manifested / booked / created) or list status `late` -> verdict `pickup` "Not picked up (never dispatched) · safe to refund", in Show = Safe to refund; real in-transit stays "wait". Delivered-to-buyer / cancelled / refunded rows are never pre-ticked.
- **Bulk Refund Date-wise tab** (owner 1 Jan 2027, "how many pending for refund - not handed to courier + RTO, date-wise with summary"): 4th tab `[data-rf-view=days]` / `#rfDays`
  (`renderDays()` in refund-tab.js, called from render()): orders not refunded / cancelled / delivered, grouped by order date (or courier status date `nd`), columns Not handed to courier
  (verdict pickup) / RTO back (back, scanned) / RTO on the way / Lost / Needs a check; summary cards incl. "Safe to refund now"; a number opens those lines in Review & refund (unticked);
  CSV. Same data as the list (0 extra Firebase). Read-only robot check: `refund-pending-report.yml`.
- Failed Refunds (`console/refund-failed.js`, owner 6 Nov 2026) is loaded by the block at the end of `console/refund-tab.js` (`aikmRefundFailedJs`) — keep it.
  It is shown INSIDE the Bulk Refund page ("Failed refunds" button in its top bar), NOT as a side-menu tab (owner 7 Nov 2026).
  It lists robot refund lines Amazon rejected (status "error" in OMS `aikm_admin/refundLog`) with the reason + manual fix; hides ones later refunded
  (robot done / `refundChecks` / main `refundUpload`) or ticked "Mark refunded" (OMS `aikm_admin/refundFailedDone`). ~4 reads per open/page load.
- The Complaints tab (`console/complaints-tab.js`) is loaded by the block at the end of `console/refund-tab.js` (`aikmComplaintsJs`) — keep it.
  Feedback + account health come from `complaints-sync.js` (SP-API reports, 6 runs/day) -> OMS Firebase `aikm_admin/complaintsIndex`.
  All 5 accounts (owner 26 Nov 2026): Sasta Store, Praso, Vishal E-Commerce, Ecommerce Munda, AIKM Pharma — each skipped quietly if its
  `SPAPI_REFRESH_TOKEN_<ACCT>` secret is missing. Names via `short()` in BOTH complaints-sync.js and console/complaints-tab.js. 0 extra Firebase reads per account.
  Buyer messages are NOT in any Amazon API: they come from the per-account Gmail robots (main Firebase collection `amazon_complaints`).
- **LOTS-GN bill check** (`lots-bill-check.js`, workflow `lots-bill-check.yml`, owner 28 Oct 2026): every 10 min 10 AM–8 PM IST (started after "Sync OMS Guru Orders", which cron-job.org runs; GitHub schedule = backup) it reads
  today's (and missed last-3-days) LOTS-GN tax invoice from LOTS' invoice storage (same source as the Purchase Bills page auto-fetch — no login/OTP), matches it to
  the Order Mapper BATCH(ES) it covers in main-Firebase `lotsCartQueue` (LOTS bills each placed batch separately; per batch = robot upload or
  newest "Save my final cart"; older re-sent copies ignored; a batch already on an earlier bill = duplicate-bill alert), compares
  (barcode via lots-price-sync's `lots-item-master.json`, then name), and sends Telegram text + PDF. State: ONE doc `aikm_admin/lotsBillCheck`
  (1 read per run; ~40 reads + 1 write per new bill). Read-only on LOTS — never touches the cart.

- **AIKM dashboard summary** (owner 13 Nov 2026 — OMS Guru will be switched off): every SP-API sync run writes ONE small doc
  `spapiSnapshots/<acct>_dash` (`writeDashSummary()` in `spapi-sync.js`, right after `writeSnapshot`): last 92 days per IST day (was 31; owner 4 Dec 2026 date-wise analysis - dashboard date picker Today/Yesterday/7D/30D/This month/Custom + account filter)
  { o orders, r revenue, u units, c cancelled, s status groups, p top-40 ASINs [units, revenue] } + `names` + `open` { toShip, late, pending }.
  1 write per run (~384 writes/day for 4 accounts).
  NET PROFIT (owner 26 Nov 2026, dashboard "Net profit · Amazon" KPI + "Net profit breakdown" waterfall + "Profit by account"): each day also has
  `f` {n orders counted, m orders without cost, rv, cost, ref, close, es Easy Ship fee, sf other Amazon shipping fees, cour courier, oth, rf refunds,
  gst (18% on ESTIMATED fees only), net} - same maths as order-fees.js (real Finance fees when posted, else feeParts() estimate; Easy Ship estimate
  easyShipFee(kg); self-ship courier = account's average ProShip charge, proshipIndex read on FULL runs only -> `<acct>_meta.shipAvg`).
  Orders without a mapped cost are NOT in profit (only counted in m). Firebase: +1 main read + 1 SP-API write per full run (~60 + 60/day, 5 accounts). The dashboard (`/pages/aikm`, Shopify template `page.aikm.liquid`) reads only these
  4 docs for Amazon (4 reads per open); non-Amazon channels still come from OMS until it is off. Keep the doc small (top 40 products/day).

- **Dashboard: Meesho / Snapdeal / other channels** (owner 8 Dec 2026): `saveChannelDash()` in `sync.js` (every OMS sync, after pushToFirestore) writes ONE doc
  OMS `aikm_admin/channelDash` {days: JSON string {YYYY-MM-DD:{c:{<OMS channel>:{o,r,u,x cancelled,l profit<20}}, s:{status group:n}, p:{product:[u,r]}}}, open:{<channel>:{ship,late,can,ret}}, hash, seeded}.
  Non-Amazon channels only; live 15-day export replaces its days, older days kept (92 max); first run seeded from omsArchive. Written only when the hash changes.
  The dashboard (`page.aikm.liquid`) reads this ONE doc instead of the ~43 OMS order chunks (OMS dates are dd-mm-yyyy - Date.parse misread them).
  Firebase: ~144 reads + <=144 writes/day OMS project; dashboard 1 read per open.
- **ProShip (Prozo) courier for Amazon self-ship** (owner 13 Nov 2026): robot `proship.js`, workflow `proship.yml` (on command only, modes
  check / ship / sync / cancel; secrets `PROSHIP_USERNAME` + `PROSHIP_PASSWORD` = an API user from ProShip -> Settings -> Manage Users).
  Console panel `console/proship-tab.js` — since 14 Nov 2026 (owner: "aggregator dashboard like Shiprocket, ProShip INSIDE Amazon Self-Ship")
  it is the Amazon Self-Ship screen itself: `#aikmShipHub` is the first child of `#tab-selfship`; the old Self-Ship screen (`.wrap`: confirmation
  file, manual tracking) is hidden behind the "Old tools" button. Pickup address + default box + rates sit behind the header "Settings" button
  (`#hubSettings`, hidden; owner 14 Nov 2026: "remove pickup address from the screen, saved in backend" = `aikm_admin/proshipSettings`). The old screen (class `hub-old-on` on #tab-selfship). Status tabs: To ship · On hold (real loss,
  profit at/below the Loss-bar amount `aikm_loss_above`, missing address)
  EXPECTED PROFIT = our tool (owner 14 Nov 2026), not OMS Guru: per OMS line from `listingIndex/<acct>` skus {c cost, k courier, g GST, fp fee}
  — same maths as the price robot / Loss Orders tab (price + 85% buyer shipping − cost − courier − fees − GST on margin − ₹3); OMS profit only when a
  SKU has no cost. Owner 14 Nov 2026: show BOTH - our profit big, "OMS ₹x" under it. Flag (owner 14 Nov 2026 "loss orders not reflecting", then "calculate profit on OMS, loss below 40") = OMS Guru profit (r.lossVal) BELOW the loss-bar amount `aikm_loss_above` (default 40; empty = old rule min(₹15, 10% of order)) -> On hold. With an amount set ONLY OMS profit below it counts (OMS's own loss flag is used only when the amount box is empty; owner 19 Nov 2026 - orders at OMS ₹45-112 were wrongly On hold). LOSS tag = light-red pill (#FEE4E2 bg, dark-red text, owner 19 Nov 2026). Our profit stays big on screen; the "LOSS · ₹x" tag under it = OMS profit (loss-bulk reads it). loss-bulk fires `aikm-loss-limit` on change -> pool rebuilt. KPI "Profit below ₹40" (tooltip: how many in minus). Own "Exp. profit" column
  (the "LOSS · ₹x" tag lives there — loss-bulk reads it). listingIndex: re-uses window.__nbLIX, else 1 listener (4 docs + 1 read per changed account sync).
  MAP BUTTON (owner 14 Nov 2026: "use the SP-API mapping window, it has images etc" + "deploy it inside, don't redirect" - do NOT
  build a separate mapping window): Shopify blocks framing /pages/amazon (X-Frame-Options DENY, frame-ancestors 'none'), so
  proship-tab.js fetches the page HTML and runs it in a srcdoc iframe (own globals, window.AIKM_EMBED, embed CSS shows only
  #spapiMatchModal), loaded once per console visit, reused. Block "Open mapping from Self-Ship" at the end of `amazon-name-search.js`
  (keep it) = window.aikmOpenMap(asin, acct): switches account, calls openSpapiMatchModal(asin), reports parent.aikmMapEvt
  open / close {saved, cost per unit} / error. Saves = the Amazon page's own save (spapiAsinLotsMap, overflow ...2). A saved cost is
  applied in Self-Ship at once via localStorage `aikm_map_patch` {"acct|ASIN":{c,at}} until listingIndex is newer (max 6 h).
  Firebase: the Amazon page's normal load, once per console visit and only when Map is clicked.
  SUGGESTED vs SAVED (owner 14 Nov 2026 "showing mapped but reflecting not mapped"): with no saved record the mapping window pre-fills a
  SUGGESTED product; nothing is saved (robots / listingIndex / profit use only saved records) until "Save mapping". The same block wraps
  openSpapiMatchModal to show "Suggested match only - NOT saved yet" / "Saved mapping" under the title (everywhere on the Amazon page);
  Self-Ship toasts when the window closes without saving. Self-Ship also uses the cost of another SKU of the same ASIN (old/relisted SKUs).
  LABELS one-by-one + bulk (owner 14 Nov 2026): Shipped / Delivered / RTO tabs have a tick box + "Label" button per row; the bottom
  button = "Download N labels" when rows are ticked, else the SLA-date label run. Job labelJobs/<id> {ids:[orderIds]} -> nimbus_labels.py
  Shipped table = compact premium rows (owner 14 Nov 2026): one-line cells, Booked shows time + "N h ago", Actions = Label + red x Cancel;
  floating timer pill #hubLblPill ("Label X · 12 s of about 18 s", then "ready in N s · Download again").
  To ship / On hold: shipped rows get the same Label button; bottom button = "Download N shipped labels" (those rows).
  (ids mode: ProShip labels only, SLA ignored, no picklist/Telegram; file "Label <order>.pdf" / "Self-Ship Labels N orders.pdf"). ~25 reads per job.
  Profit check vs OMS (14 Nov 2026, `profit-diag.yml` manual, read-only ~30 reads): OMS shippingCharge is PER UNIT (x qty, fixed); rest of the gap =
  cost source (LOTS mapping vs OMS Cost of Goods; OMS cogs 0 / wrong pack mappings) + our 15% shipping holdback + Rs 3 by design.
  COURIER + SHIPPING in Self-Ship profit (owner 14 Nov 2026 "why 15% shipping margin, we have ProShip's charge"): buyer shipping counts
  WITHOUT GST at the item's GST rate (ship/(1+g), was flat 0.85); courier taken ONCE per order = ProShip freight `r` (priceAfterTax of the
  cheapest courier at the weight actually sent, saved by proship.js ship into proshipIndex) -> else median `r` of the account (5+ shipments)
  -> else listingIndex estimate k. Shown under the profit as "ship Rs x · ProShip / ProShip avg / est.". (Price robot in spapi-sync still uses 0.85.)
  REAL FREIGHT: ProShip's order list gives merchantPricing.price (= freightTotalWithTax, e.g. 24.78); `sync` (every 30 min) saves it as `r`
  for every live AWB (backfills old ones). KPI "Avg shipping cost · ProShip" on To ship (all accounts, per-account in the tooltip) and on
  the Shipped tabs (rows shown); unshipped orders' profit uses the account's AVERAGE r (5+ shipments).
  LAYOUT (owner 14 Nov 2026 "too messy"): no kicker/title/subtitle. Row 1 = status tabs | ProShip pill (Test) · gear Settings · tools icon
  Old tools. Row 2 = SLA chips | search · account · refresh. Console sub-bar: Push/Confirm status texts hidden -> button tooltips (+ red dot on error).
  SHIP SAVE BACKUP (owner 8 Dec 2026, 623 orders: "Could not start: No connection to the server"): a long-open console tab's live Firestore
  connection can hang. ship() now also saves the SAME job doc (same id) through Firestore REST + the staff token (`restSaveJob`, `fsVal`)
  after 8 s; whichever save finishes first starts the robot. A fresh page saves a 1,090-order job in ~0.7 s (tested 8 Dec 2026).
  CANCEL REQUESTS (owner 9 Dec 2026, "buyer cancellation not shown - we have to cancel those on Amazon"): OMS status "Cancel Init" Amazon
  orders (were dropped from every Self-Ship tab) now form the red tab "Cancel requests" (view `cancelreq`, shown only when > 0, never
  shippable: r.cancelReq, state bad): per row "Cancel on Amazon" (sellercentral.amazon.in/orders-v3/order/<id>) + Copy ID, bar with the
  steps + "Copy N order IDs"; already-booked ones say so (cancel the AWB first). INCLUDES EASY SHIP cancel requests (first live check: all 148 were Easy Ship /
  ATS labels already made, OMS AWB set) - row says Easy Ship / Self-ship + what to do. overdue-check.js checks every "Cancel Init" Amazon order
  (with or without AWB) -> shipCheck {v:'cancelreq'|'cancelled', amz, es, ci}; Amazon 'Canceled' OR 'Shipped' hides the row (picked up = cannot be cancelled; the first check found all 148 OMS Cancel Init orders already Shipped on Amazon, 24 Nov-9 Dec). 0 extra Firebase reads.
  ROBOT CANCEL (owner 9 Dec 2026, "Go ahead"): `tools/amazon-cancel.js` + workflow `amazon-cancel.yml` (on command only, inputs orders "id:account,..", dry, requested_by)
  cancels buyer-requested cancellations on Amazon with feed POST_FLAT_FILE_ORDER_ACKNOWLEDGEMENT_DATA (order-id / cancellation-reason-code BuyerCanceled /
  amazon-order-item-code), after re-reading each order (only Unshipped/PartiallyShipped, never with a live ProShip AWB, max 100). Results -> main
  `aikm_admin/amazonCancel` {live, r:{id:{st done|sent|ok|skipped|error, msg, a, at, feed, dry}}} (30 days). Console Cancel requests tab: per row
  "Cancel by robot" + bar "Robot: cancel N on Amazon" (confirm box) + "Check only" (dry); robot-cancelled rows leave the tab. DETECTION straight from
  Amazon: spapi-sync re-reads getOrderItems for Unshipped MFN orders whose LastUpdateDate changed (`lu`) and saves `bcr` (BuyerCancelReason) on the
  order (snapshot only); overdue-check.js turns an OMS New order with `bcr` into v 'cancelreq' (+ bcr) so it shows before OMS says Cancel Init.
  Firebase: robot 2 reads + ~4 writes per run; console 1 listener (1 read per load + 1 per robot write); sync/overdue-check 0 extra.
  SHIP START BACKUP (owner 9 Dec 2026: a 272-order job was SAVED at 17:22 IST but the console's GitHub start call never arrived): the console
  now tries the start 3x; a saved job it could not start stays "queued" (no longer marked failed / deleted) and `tools/ship-pickup.js`
  (job `pickup` in proship.yml, every OMS-triggered ProShip run ~10 min) starts the OLDEST job still queued 2+ min after saving (max 12 h old,
  once per 30 min per job, only when no ProShip dispatch run is queued/running). 5 reads/run (~720/day main project).
  LABEL PDF FALLBACK (owner 9 Dec 2026: 269 labels failed - Cloud Storage bucket `aikm-shipping-labels` answered 403 "billing account ...
  disabled in state delinquent"): nimbus_labels.py `save_label_file()` tries the bucket first; on failure the PDF goes to main Firestore
  `labelFiles/<job>_<i>` {b bytes ~900 KB, i, n, name, job, at} (pieces > 2 days old deleted at the next fallback save) and the job url = "fs:<job>";
  proship-tab.js `fsWait()` joins the pieces into a Blob download with the real file name. ~5-8 writes + reads per big label job.
  SHIPPED LEAVE "To ship" at once (liveShip -> Shipped tab). Tab "Failed" (shown only when >0) = orders the LAST ship job could not ship,
  reason in Status, can be re-shipped from there. Follows the NEWEST proshipJobs doc of the last 12 h on every computer (1 read per load, owner 19 Nov 2026), else this browser's own last job. #hubJobBar = "Last ship job · time · Sent N · Shipped N · Failed N" (+ progress while running).
  Shipped KPIs by ProShip status bucket (bucketOf, owner 15 Nov 2026): Pickup pending = ORDER_PLACED/PICKUP_PENDING/OUT_FOR_PICKUP/AWB_REGISTERED/...,
  In transit = INTRANSIT/PICKED_UP/..., Out for delivery, Pickup failed / issue. (Before, everything not "pickup pending" counted as in transit.)
  OMS "Shipped" WITHOUT AWB (owner 18 Nov 2026, 11 Praso orders SLA 17 Nov were invisible): if no live ProShip AWB and SLA within 7 days they show
  in On hold, state "check", note "OMS says Shipped, but no AWB", NOT pre-ticked but tickable + shippable. OMS drops the buyer phone once
  Shipped -> phone box on the row; job `phones` {id: phone} (typed, else pickup phone) -> proship.js uses it as buyerPhone. OMS "New" orders WITHOUT a buyer phone are shown too (owner 19 Nov 2026; were hidden) as state "check" with the phone box. Robot phone order: typed in console (job.phones) -> saved phones main `aikm_admin/proshipPhones` {p:{id:{p,t}}} (kept 30 days, filled by ship-ids.yml) -> pickup phone. OMS shows buyer name/address "Unknown" once an order is marked Shipped: such rows are NOT shippable ("Missing address (OMS shows Unknown)", robot refuses too) unless `proshipPhones.p[id].b` {n,a1,a2,c,s,z} holds the address (ship-ids.yml input `buyers` JSON, read from the event file so it is never printed in the log); console reads proshipPhones once per load and shows the saved address on the row. SHIP CHECK (owner 19 Nov 2026 "what are these overdue - check OMS + Amazon"): `tools/overdue-check.js` (workflow `overdue-check.yml`, every 30 min after 'Sync OMS Guru Orders' via workflow_run + gate (:10-:19/:40-:49 UTC) since 9 Dec 2026 - GitHub's hourly timer ran only ~2x/day and Easy Ship orders stayed in Self-Ship for hours; schedule :23 = backup; ~150 reads/run ≈ 7,000/day mostly SP-API project) checks every OMS-Shipped-without-AWB order AND every OMS "New" Amazon order (New ones saved only when easyship / cancelled / shipped_real - OMS has NO Easy Ship flag, owner 19 Nov 2026 saw a Munda Easy Ship order in Self-Ship) against the SP-API order snapshots of all accounts + proship/nimbus/zippy indexes -> main `aikm_admin/shipCheck` {v:{id:{v,acct,amz,sla}}} (v = amazon_shipped_no_awb = fake-shipped / unshipped / easyship / cancelled / shipped_real). Console: easyship / cancelled / shipped_real rows are hidden (any OMS status), amazon_shipped_no_awb rows go to their own tab "Fake ship" (shown only when >0; owner 19 Nov 2026 "if Amazon and OMS show Shipped move them to a Fake ship tab"), the others get a clear note; the header tick box also ticks these shippable "check" rows. ~100 reads per run (mostly OMS chunks + SP-API order chunks), 1 read per console load. First run 19 Nov: 91 orders = 88 fake-shipped (Amazon Shipped, no AWB anywhere) + 3 Munda Easy Ship. "Fetch orders" button (#psFetch, next to refresh) = sync-workflow.yml + proship sync. `ship-ids.yml` (manual, input save_only=true = only save phones) = ship a pasted id list; input `phones` "id:phone,..." (masked in logs) -> job.phones. `unship-diag.yml` (manual, read-only, ~150 reads) = paste the order ids of Amazon's Unshipped Orders report -> per order where it is stuck (confirmed / not sent + reason / no phone / job error / cancelled) + Amazon status from the snapshot (owner 19 Nov 2026: 766 of today's were already confirmed - the confirm robot does 120/account/10 min, so a 786-order job takes ~1 h to show on Amazon; 80 Sasta orders had NO phone + address in OMS -> saved from the owner's report into proshipPhones). `order-lookup.yml` (manual, read-only)
  prints any order ids across OMS / proshipIndex / last jobs / amazonConfirm / omsTrackingPush.
  Sort: loss/low-profit rows on top, lowest profit first; Profit header click = sort all by profit (asc/desc/off).
  "Rejected · N" in the Self-Ship top bar = console's tracking-push alert (OMS 'stuck' Shipped-without-AWB + Amazon confirm errors), click = reasons.
  Sub-menu "Sync OMS + NimbusPost now" is replaced by "Sync OMS + ProShip now" (sync-workflow.yml + proship.yml mode sync). · Shipped · Delivered · RTO / Cancelled (from proshipIndex + OMS buyer data).
  No own side-menu tab any more: a hidden `.tabbtn[data-tab=proship]` keeps old `?tab=proship` links working (opens Self-Ship). NOT built (owner asked,
  declined): fake tracking numbers sent to Amazon for orders we don't ship: tick orders -> job doc main `proshipJobs/<id>` {ids:{orderId:weightKg}, box, pickup}
  -> robot reads the orders FRESH from OMS chunks, skips cancelled / already-AWB (OMS, nimbusIndex, zippyIndex, proshipIndex) and creates the
  shipments (reference = Amazon order id). AWBs live in ONE doc main `aikm_admin/proshipIndex` {data: JSON {orderId:{a,c,s,st,t}}} — same shape as
  zippyIndex; `oms-push-tracking.js` + `amazon-confirm.js` read it (ProShip fills in only where NimbusPost / Zippy have no live AWB) and
  `nimbus_labels.py` adds ProShip labels of the SLA date (ProShip `/api/tools/refresh/url`). Settings `aikm_admin/proshipSettings`, last
  connection test + rates `aikm_admin/proshipCheck`. The panel is loaded by the block at the end of
  `console/refund-tab.js` (`aikmProshipJs`, switched on 13 Nov 2026) — keep it.
  BIG JOBS (owner 13 Nov 2026: ~1,500 orders a day in one go): console allows up to 2,000 per job; robot creates 4 shipments at a time
  (SHIP_PARALLEL), saves new AWBs to proshipIndex every 50 (a stopped run never loses AWBs -> no double shipping on re-run), job progress every 25;
  workflow timeout 120 min (nimbus-labels 60 min, ProShip label links fetched 8 at a time). proshipIndex is ONE doc (1 MB max, ~120 B per AWB):
  kept to the newest 6,500 AWBs / 15 days (MAX_IDX, KEEP_DAYS) — don't raise.
  STATUS REFRESH every 30 min (owner 13 Nov 2026, like NimbusPost; 25 Nov 2026: GitHub's timer only fired every 4-6 h, so the MAIN trigger is now
  workflow_run after 'Sync OMS Guru Orders' (cron-job.org, every 10 min) with a gate job letting only the :00-:09/:30-:39 slots through; schedule = backup.
  Console re-connects its proshipIndex feed on error / after 60 min without an update. Read-only `stat` mode prints index age + counts):
  `proship.yml` runs mode `sync` (ProShip order list,
  updated last 6 days, up to 20,000 rows, stops once all open AWBs are seen; 0 ProShip calls when nothing is live). Sync has its OWN concurrency
  queue (`proship-sync`) so it can never push a waiting ship job out. ProShip's order list sometimes answers 502/503 for a moment (27 Nov 2026) -> `getWithBody` retries 4x (2/4/8 s, re-sign-in on 401). ALL index writes go through `mergeIndex()` (Firestore transaction on the
  fresh doc): ship adds only its own new AWBs, sync changes only statuses (never un-cancels), cancel marks only its AWBs — never write the
  whole in-memory index back. Firebase: ~50 reads + ~100 writes/day (index + syncHealth), console re-reads proshipIndex once per change. amazon-confirm confirms up to 300 per account per run (every 10 min; was 120 until 18 Dec 2026), workflow timeout 40 min.
  Firebase: +1 read per oms-push-tracking / amazon-confirm run (~190/day); per ship job ~4 reads + OMS chunks, ~3 + N/10 writes; console
  1 read per load (proshipIndex) + ~5 when the panel is opened. First real `check` run (13 Nov 2026): `/api/auth/signin` answered 200 "MFA required. OTP sent to registered email" — the user in the secrets has MFA on,
  so no robot login until ProShip switches MFA off for the API user (or the owner adds a user without it). Sandbox practice run (13 Nov 2026): login (no OTP there), pricing, create (awb_number + courier_id + label_url in the answer), find-by-reference,
  label PDF (298 x 420 pt, 1 page) and cancel all work; `/api/order/track_waybill` answers 404, so `sync` reads statuses from the order list
  (`/api/order/external/details`, a GET with the filters in the BODY; a date range is required). LIVE login works since 13 Nov 2026 ~13:50 IST (ProShip switched OTP off for the API user); first live `check` gave NO rates from 206001:
  "No Serviceable Courier Found as per RuleMapping". Pickup pincode is 201301 (Noida); couriers mapped 13 Nov 2026 ~15:00 IST — live rates come back
  (ATS named "ATS", plus Xpressbees, Delhivery). Shipping still untested — first live order is the test.
  TITLE WITHOUT SIZE (owner 18 Dec 2026, written agreement with ProShip; couriers raised weight disputes from "1 L" / "1 kg" in titles):
  `noSize()` in proship.js strips weight/volume words (g, kg, ml, L, ltr ...) from item_name sent to ProShip; the product itself stays named
  (e.g. "Harpic Power Plus Toilet Cleaner"). Packers are unaffected: nimbus_labels.py stamps the FULL OMS name + qty on the label.
  LABEL STAMP WITH MANY PRODUCTS (owner 18 Dec 2026): up to ~8 products fit the normal stamp; when they don't fit even at 5 pt
  (10+ products used to print ONLY the first 3), `stamp_cols()` in nimbus_labels.py prints 2 columns, one line per product (name cut
  with "..", "xN" always shown); still too many -> last line "+N more - see picklist". Tested with 3/5/8/10/12/16 products.
  CONFIRM ALL 5 ACCOUNTS (owner 18 Dec 2026, "shipped all AIKM Pharma orders from the tool, tracking not on Amazon"): amazon-confirm.js had only
  Praso + Sasta Store hard-coded; it now takes every account from refund-accounts.js (channel matched by name regex) and amazon-confirm.yml passes
  the VISHAL / MUNDA / AIKM tokens. First run confirmed the 9 waiting AIKM orders. Read-only check `confirm-gap.yml`: per account, self-ship orders
  with a live ProShip AWB still Unshipped on Amazon + where each is stuck (not in OMS / AWB not in OMS / OMS status / Amazon rejected).
  ATS weight rule (owner 13 Nov 2026): before each create the robot asks ProShip's rates with the real weight; cheapest courier = ATS / Amazon
  -> order sent at 450 g, else the real weight. If ProShip then assigns a different courier the job result gets a `warn` (shown on the row).
  (NimbusPost / Zippy files: courier is picked inside those apps after upload, so the rule can't be applied there before the file is made.)
  Practice run: `proship.yml` mode `selftest` = ProShip's SANDBOX only (proshipdev.prozo.com, secrets `PROSHIP_SANDBOX_USERNAME` + `PROSHIP_SANDBOX_PASSWORD`): one dummy
  order -> label -> track -> cancel, prints ProShip's real answers, touches no Firebase. Never send real buyer data to the sandbox (shared test login);
  every other mode is refused on the sandbox so fake AWBs can't reach proshipIndex / OMS / Amazon.

- **Lorrigo (app.lorrigo.com) = 2nd aggregator** (owner 18 Dec 2026, "integrate Lorrigo like ProShip"): STEP 1 = `lorrigo.js` + `lorrigo.yml`
  (on command only), mode `check`: pickup addresses (proves the key) + live `/shipments/serviceable-couriers` rates for the SAME routes/weights as
  ProShip's check, compared with `aikm_admin/proshipCheck` -> main `aikm_admin/lorrigoCheck` {ok, from, hub, rates[{city,to,g,c,nick,p,tat,ps,psc}], wins}.
  Books nothing. Secret `LORRIGO_API_KEY` (Bearer, lor_sk_...). API = Postman "Lorrigo Public API (v2)", base https://app.lorrigo.com/api/v2, LIVE
  account only (One Click debits the wallet; cancel refunds). Courier nickname AMZ = Amazon. Firebase: 1 read + 1 write per check run.
  Full rate matrix (read-only): `tools/rate-compare.js` + `rate-compare.yml` (25 cities x 6 weights x prepaid/COD, both aggregators).
  STEP 2 LIVE (owner 22 Dec 2026, "deploy Lorrigo everywhere ProShip is available"): module `lorrigo-api.js`. Lorrigo AWBs are written to the SAME
  main `aikm_admin/proshipIndex`, marked `g:'L'` + `lo` (Lorrigo order id), `c` = courier name, `r` = Lorrigo total_charge, `st` in ProShip words
  (COURIER_ASSIGNED/NEW -> PICKUP_PENDING, PICKUP_ERROR -> PICKUP_FAIL) -> Self-Ship tabs, Shipment Tracking, delayed shipments, amazon-confirm,
  oms-push-tracking, pay-recon, refunds, profit all work unchanged. Routed by g:'L': proship.js ship (job `via` = proship | lorrigo | cheapest;
  console select #psVia "Ship via", localStorage `aikm_ship_via`; cheapest = Lorrigo only when strictly cheaper than ProShip's live rate for that
  parcel, Lorrigo booking failure -> ProShip; same ATS 450 g rule when Lorrigo's cheapest is Amazon), sync (`syncLorrigo()`: Lorrigo order list
  updated last 6 days; ProShip's list skips g:'L'), cancel (Lorrigo cancel by AWB), labels (nimbus_labels.py `lorrigo_labels()` = PDF per AWB),
  ATS ship date OCR (tools/ats-shipdate.js reads Lorrigo labels). Secret LORRIGO_API_KEY passed in proship.yml + nimbus-labels.yml. Console:
  Lorrigo pill (#lgConn, aikm_admin/lorrigoCheck, 1 read per load), "Lorrigo" tag on shipped rows + Shipment Tracking courier. 0 extra reads/writes
  for robots (same index writes). Pickup = Lorrigo's ACTIVE pickup address with the Self-Ship settings pincode (201301).
  ALL-IN AVERAGE SHIPPING (owner 22 Dec 2026, "Lorrigo average + incl. weight dispute, RTO"): proshipIndex `rc` = RTO charge (ProShip sync saves
  merchantPricing.rtoCharge; Lorrigo = booking shipment.rto_charge `rq`, else its freight, set when the status turns rto). No API gives weight disputes:
  Self-Ship Settings boxes "ProShip / Lorrigo weight disputes (Rs), last 14 days" (proshipSettings wdP / wdL). To ship KPIs "Avg shipping · ProShip (all-in)"
  + "Avg shipping · Lorrigo (all-in)" = (freight r + rc + disputes) / shipments booked in 14 days (cancelled left out); the per-account average used for
  unshipped orders' profit is the same all-in cost. proship.yml modes `feediag` (read-only: charge fields) + `rcfill` (one-off rc backfill, 30 days).
  COURIER-WISE LABELS (owner 23 Dec 2026, "ATS labels at one go, Shadowfax at one go, product name sorting"): nimbus_labels.py sorts the label PDF by
  courier group (ATS / Amazon -> Shadowfax -> others A-Z) then product A-Z (single-product first). Shipped / Delivered / RTO tabs: chip row #hubCour
  "Courier · All / ATS N / Shadowfax N / ..." (selCour) filters the table; rows sorted the same way. Pick a courier -> tick all -> Download labels. 0 Firebase.
- **NimbusPost + Zippy DATA REMOVED** (owner 27 Dec 2026, "remove nimbus and zippy data from tool"): one-off `tools/courier-cleanup.js` (workflow archived in
  `tools/archived-workflows/courier-cleanup.yml`) deleted main nimbusDash (16 docs), nimbusIndex (2), aikm_admin/nimbusExported, nimbusSettings,
  zippyExported, zippyIndex, zippySettings, zippyShipmentsIndex (24 records, ~2.1 MB). No robot or screen reads them any more: amazon-confirm,
  oms-push-tracking, proship.js ship, overdue-check, complaints-sync use only proshipIndex (ProShip + Lorrigo); proship-tab no longer reads the
  "already in a NimbusPost / Zippy file" marks or Zippy settings; the Zippy file screen loader was removed from refund-tab.js and console/zippy-tab.js
  is an empty stub; nimbus-sync.yml is archived. nimbus-labels.yml / nimbus_labels.py stay (they are the ProShip + Lorrigo label robot - name only).
  Do not add NimbusPost / Zippy reads back. The older "NimbusPost + Zippy switched OFF" notes below are history.
- **ProShip BOOKING OFF** (owner 1 Jan 2027, "not using ProShip, orders got shipped by mistake - remove ship by ProShip only"): console "Ship via"
  has only Lorrigo (`via()` always "lorrigo"); proship.js forces every ship job (console / ship-pickup / ship-ids) to VIA lorrigo, no ProShip fallback,
  unless env PROSHIP_SHIP=on. Everything else stays: ProShip sync, labels, cancel, tracking of old ProShip AWBs, ProShip pill/KPIs.
- **ATS FIRST - other couriers only with the owner's OK** (owner 2 Jan 2027, "if ATS is not working it must take my confirmation first"; on 1 Jan Lorrigo
  offered no ATS and everything went Shadowfax / Delhivery): proship.js Lorrigo pick books ATS (Amazon surface, 450 g rule) whenever Lorrigo offers it, even
  when another courier is cheaper. No ATS -> order NOT booked, result `{e: ATS_HOLD, hold: 1}` ("ATS not available - waiting for your OK...") -> Self-Ship
  Failed tab + Telegram line (TELEGRAM secrets now on the ship step). Shipping a held order again from the console asks "Ship them by another courier?";
  OK -> job.okNonAts {id:1} -> only those ids may take Lorrigo's cheapest non-ATS courier. ship-pickup / ship-ids jobs have no okNonAts = held.
  Env ATS_ONLY=off = old cheapest-courier pick. 0 extra Firebase (1 extra Lorrigo rate call per ATS order, as before).
- **Profit with LORRIGO cost** (owner 1 Jan 2027, "we use Lorrigo, calculate profit as per Lorrigo"): shipped orders = their own charge (r, tag
  "Lorrigo" / "ProShip"); NOT shipped yet = Lorrigo all-in average (this account's Lorrigo shipments of 14 days if 5+, else all accounts' Lorrigo;
  `frMedL` / `freightIsLorrigo()` in proship-tab.js, tag "Lorrigo avg"), old mixed average only when Lorrigo has no data. Same Lorrigo-first average in
  order-fees.js (Orders tab) and spapi-sync.js shipAvg (dashboard net profit, `via` L). Price robot / loss-raise (Rs 40 flat) unchanged. 0 Firebase.
- **NimbusPost + Zippy switched OFF** (owner 13 Nov 2026 — ProShip ships everything): `nimbus-sync.yml` runs only by hand (no schedule / workflow_run);
  `oms-push-tracking.yml` now follows ProShip's scheduled status refresh (workflow_run on 'ProShip', gate = upstream event `schedule`);
  NimbusPost / Zippy pills, panels and the "Upload NimbusPost export" button are hidden by CSS in `console/proship-tab.js` (`aikm-ship-off-css`).
  Their code is still loaded (weight settings are shared) and `nimbus-labels.yml` stays — it is the label robot for ProShip too.
  Owner's choice: orders ProShip can't serve (pincode not served) and non-Amazon orders are shipped by hand outside the console.
  SHIPMENT TRACKING (owner 20 Nov 2026 "deploy ProShip here"): the console's old "Nimbus Tracking" screen (data-tab `nimbusdash`, built in the
  Shopify console JS) is shown again as "Shipment Tracking" and fed with ProShip shipments by the block "Shipment Tracking = ProShip" at the end
  of `console/proship-tab.js` (window.__ndInject with rows from proshipIndex; proship-tab's own listener shares the index as window.__psIdx +
  event `aikm-proship-idx` -> 0 extra reads). "Sync NimbusPost now" there = proship.yml mode sync. Keep that block.
  Same block (owner 20 Nov 2026): "Picklist" button next to every "Pickup pending" number of the date-wise table + "Picklist · all pending
  pickups" (printable compact A4 page from OMS lines, sorted ONLY by qty high to low: product title, qty, tick box - no SKU, no orders column; 0 Firebase) and compact table/KPI CSS (`aikm-track-compact`).
  The console's own "Sync NimbusPost now" button is HIDDEN, not removed (the console re-adds it when missing).
  "Cancelled" KPI card (owner 21 Nov 2026) is added by the same block (the console's CARDS list has none): flags rows with r.b == "cancelled"
  as `cancelled` (re-applied every 4 s, enrich() drops it) and clicks a borrowed card with data-f="cancelled" so the console's own filter runs.
  KPI strip (owner 21 Nov 2026 "one line, premium boxes"): all 12 cards on ONE row (grid of 12, scrolls sideways on small screens), tone accent bar + icon chip;
  two long labels shortened on screen ("Not picked up", "Late delivery", full text as tooltip). CSS in `aikm-track-compact`.
  ATS label "Ship Date" (owner 22 Nov 2026 "future date"): we send NO date to ProShip (buildOrder has none); ATS labels showed Ship Date 22/11 and 24/11
  for orders booked 21 Nov 17:03-17:10 IST with Amazon ship-by 21 Nov -> set by ProShip/ATS (likely their next pickup slot). `label-date-diag.yml` (manual,
  read-only, OCR of the newest ATS labels, every non-date word masked) prints it. Owner to raise it with ProShip (22 Nov 2026).
  DELIVER BY ON TRACKING (owner 1 Jan 2027): proship-tab.js `deliverBy()` fills the tracking table's EDD column (renamed "Deliver by") with Amazon's
  Deliver by date from main deliverByIndex (read once per visit when #ndTable is shown, refresh after 60 min, ~5 reads); red = passed + not delivered, amber = today.
  TRACKING LABELS + SEARCH (owner 1 Jan 2027): ticked rows -> #ndBulk gets gold "Download N labels" (order ids read through the console's own "Copy order IDs"
  button with the clipboard call caught; sent to window.__aikmLabelsFor = Self-Ship labelsFor -> labelJobs -> nimbus-labels.yml). #ndSearch bigger with icon, .nd-filters sticky.
  SHIP DATE ON THE TOOL (owner 23 Nov 2026): `tools/ats-shipdate.js` = step "Read ATS label ship dates" in `proship.yml` after every sync/ship run:
  live ATS AWBs (last 6 days) without `sd` -> label OCR (pdftoppm + tesseract, max 250/run, 2 tries -> `sdx`) -> proshipIndex v.sd "YYYY-MM-DD"
  (own transaction, never fails the run). Shown as "Ship date" column in Self-Ship Shipped table + "Ship 24 Nov" tag in Shipment Tracking's
  Courier cell (red = later than OMS slaDate). Firebase: ~1-3 ops per run. First run: 250 read, 0 unreadable.
  "Rejected · N" = OMS push failures + Amazon confirm failures; amazon-confirm.js keeps only failures of the last 3 days in `amazonConfirm.ids`
  (owner 20 Nov 2026: 109 InvalidCarrier errors from 31 Oct stayed on screen 20 days). Older failures stay in idsJson.

- **Full-screen Self-Ship** (owner 26 Dec 2026, "full screen, it is running under one box, align all menus"): block "FULL-SCREEN SELF-SHIP" in proship-tab.js
  (before SIMPLE TRACKING SCREEN - keep it; style #ssFullCss kept last): no nb-card box, 12 px side padding, table height = window - table top - what is under it
  (`--ssH`, every 1 s + resize), console buttons #subtab-selfship MOVED into a `.ss-row2` with #hubJobBar (one row), Ship/Labels bar padded right for the Robots pill. 0 Firebase.
  TOP ROW BUTTONS (owner 26 Dec 2026, "move this menu to top"): #subtab-selfship (Sync OMS + ProShip / Push tracking / Rejected / Confirm on Amazon) is moved by row2()
  to the START of .hub-tools = same row as the status tabs (tighter tab / button padding so it fits; .hub-bar wraps on narrow screens). #hubJobBar keeps row 2.
  ProShip / Lorrigo connection pills (#psConn, #lgConn) are HIDDEN there (owner 26 Dec 2026, no space) - not deleted; Settings (gear) still has everything.
  NAVY + GOLD MENUS (owner 26 Dec 2026, "menu options dark blue with gold"): same #ssFullCss - status tabs = navy bar, selected tab gold; top / job-bar / tools /
  SLA chips / courier chips / Download labels buttons navy #0F1E35 with gold text + icons, selected chip gold; Rejected keeps a light-red text; Ship button stays gold.
  NO FLICKER (owner 26 Dec 2026, "why this screen is flickering"): measured live - in the first 30 s after load ssFullCss (28x), ssCompactCss (20x),
  aikmAhCss (31x) and the template's aikmScanPremium (11x) kept moving themselves to the end of <head> to "stay last", each move = full page restyle.
  Now these styles are added ONCE, never moved, and their text is only re-written when it changed (premium-theme.js + side-menu.js autoHide too).
  Never add a "keep this <style> last" loop again - win with specificity (html#aikm body #id ...) + !important instead.
  The template's aikmScanPremium (dalbhaat-admin-console.js on Shopify) still re-appends every 2 s for 20 s: premium-theme.js wraps
  document.head.appendChild so that style, once in <head>, is not moved again (guard at the top of the file - keep it).
- **Shipment Tracking: All / ProShip / Lorrigo switch** (owner 23 Dec 2026, "Lorrigo shipments are not visible" - all 356 were there, mixed in under
  "ProShip Shipments"): proship-tab.js `trkVia()` (localStorage `aikm_trk_via`) filters the rows handed to __ndInject; segmented control `#trkVia` next to
  the screen title with counts; title = "Shipments · ProShip + Lorrigo" / "ProShip Shipments" / "Lorrigo Shipments". 0 Firebase.
- **Simple tracking screen** (owner 23 Dec 2026, "make it simple and aligned for a non-technical guy"): block "SIMPLE TRACKING SCREEN" in proship-tab.js
  (after texts()): header = row 1 title + All/ProShip/Lorrigo + "Updated N min ago", row 2 toolbar Refresh statuses · Send tracking to OMS ·
  Confirm on Amazon · Rejected (right); push / Amazon status texts hidden -> button tooltips; 0-cards dimmed (.nd-zero); date panel in plain words
  ("Did the courier pick up everything we booked?", Picked up / Waiting for pickup / Given to courier). Text + CSS only, 0 Firebase. Checked live. The bar's display:flex applies ONLY when the console has not hidden it (inline display:none) - a plain !important showed it on every tab.
- **Compact Self-Ship** (owner 26 Dec 2026, "remove Amazon Self-Ship title + blank space, more compact"): block "COMPACT SELF-SHIP" in proship-tab.js
  (style #ssCompactCss, kept last in head): sub-bar title hidden, its 4 buttons one slim right-aligned row (only when the bar is not hidden), tighter card /
  KPI (~57 px) / table rows, address on one line (full text as tooltip). Design only, 0 Firebase.
- **Delayed shipments** (owner 6 Dec 2026, "late / not delivered after 15, 21, 30 days - raise with courier"): `console/ship-aging.js`, loader block
  `aikmShipAgingJs` at the end of `console/proship-tab.js` (keep it). Button "Delayed shipments · N 15d+" in Shipment Tracking's date-wise panel header ->
  pop-up: age chips 7/15/21/30/45 (+ typed, localStorage `aikm_aging_min`), type chips (not picked up / in transit / out for delivery-NDR / RTO not back /
  lost), courier x age table (7-14 / 15-20 / 21-29 / 30+, click = list), list (age, "No update N d" from proshipIndex `u`), Copy AWBs, Copy message for
  courier, Download for courier (CSV; ticked rows or the shown list). 0 Firebase (window.__psIdx). proship.js `keepIdx()`: OPEN shipments (+ lost) are
  kept 60 days (KEEP_OPEN_DAYS), done ones 15; sync stamps `u` when a status changes. Mode `backfill` (one-off) put back open AWBs booked 15-60 days ago.
  NO TRACKING UPDATE 3+ DAYS (owner 26 Dec 2026): amber button "No tracking update · N 3d+" (#agStuck) next to Delayed shipments opens the same pop-up
  with S.stuck = open parcels whose status has not changed for 3+ days (r.still = days since proshipIndex `u`, else since booking `t`); chip
  "No tracking update 3+ days" in the age row. First count 26 Dec: 554 (ProShip 354, Lorrigo 200 - all Lorrigo ones "Pickup scheduled"). 0 Firebase.
  LAST SCAN (owner 26 Dec 2026, "highlight the last scan details"): proship.js sync saves the NEWEST courier scan of every open parcel
  (ProShip order_history[] max timestamp: currentLocation + remark/orderStatusDescription; Lorrigo trackingEvents[]: location + description)
  in its OWN doc main `aikm_admin/lastScan` {s: JSON {AWB: [time ms, location, remark]}, n, wideAt} - never in proshipIndex (near 1 MB, re-downloaded
  by every open tab). Only open parcels kept; written only when changed. Once a day, if open parcels have no scan yet, the sync reads 30 days
  instead of 6 (`wideAt`). ship-aging.js reads it on Shipment Tracking (1 read, max every 10 min): "Last scan" column (time + "N d ago",
  remark, 📍 location; green < 3 d, amber 3+, red 7+) in the Delayed / No tracking update pop-up AND the KPI card lists; "No update" days count
  from the scan time EXCEPT pickup-pending / pickup-rescheduled scans (`NOISE` regex - not movement; 240 such parcels on 26 Dec) - those keep
  counting from the status change (else booking) and show a red "not moved" tag; CSV + courier message carry it. Read-only check: proship.yml mode `scandiag` (field names only, buyer fields never printed).
  Firebase: sync +1 read + <=1 write per run (~48 + 48/day main), console 1 read per Tracking visit.
  NOT PICKED UP LEFT OUT (owner 26 Dec 2026, "don't consider Not picked up shipments"): the No tracking update button, list and type chips skip
  ty "pickup" (`stuckRow()`); those stay in Delayed shipments / the Pickup pending lists.
- **KPI card lists** (owner 6 Dec 2026, "option to check data under each KPI card"): same file `console/ship-aging.js` adds an eye icon (`.kd-eye`, top-right)
  to every Shipment Tracking card (re-added every 1.2 s, the console redraws the cards). Click = pop-up `#kdModal` with that card's shipments
  (window.__ndRows() flags -> always matches the card number; "Cancelled" card = r.b cancelled): chips by courier / account / booked day, search,
  list, Copy AWBs, Download, "Filter the table below" (clicks the card + scrolls to the table). cancelCard() in proship-tab.js compares `c.dataset.h`
  (not innerHTML) so the icon survives. 0 Firebase.
- **Amazon fees in profit** (owner 17 Nov 2026, order 408-3117078-5273165): Amazon's Product Fees ESTIMATE returns closing fee 0 for all
  self-ship SKUs up to Rs 300, but the Finance API shows Rs 20 + 18% GST (Rs 23.60) is really charged. `feeFor()` in `spapi-sync.js`
  uses the higher of the estimate and the rate card (Sasta Store = `selfShipClosing()`: 20 / 26 / 51 / 61; others `closingFee()`),
  x 1.18 for GST on Amazon fees (not claimed back). Feeds the price robot, listingIndex `fp` and the Self-Ship profit. Don't go back to the raw estimate.
- **GST in profit** (owner 17 Nov 2026): GST is never paid in cash - input credit (purchase + Amazon fees + courier) is larger than the GST
  on sales, so per-order profit does NOT deduct GST on the sale and counts every cost incl. its GST (purchase incl. GST, fees x1.18, courier
  as billed). Robot `gstOnMargin()` = 0 and buyer shipping counted 100% unless env `GST_CASH=on`; console (`proship-tab.js`, `loss-tab.js`,
  `order-fees.js`) the same unless `window.AIKM_GST_CASH = true`. Switch both back if the owner starts paying GST in cash.
- **Return buffer OFF** (owner 17 Nov 2026, 'will add later'): the Rs 3 per order RTO buffer is removed from every profit (robot `RETURN_BUF = 0`,
  proship-tab / loss-tab / order-fees). Amazon page Orders courier = ProShip charge of the order, else account's ProShip average, else Rs 40/kg.
- **Central inventory** (owner 17 Nov 2026, "combined inventory like OMS - OMS will be stopped"): `runCentralInventory()` in `spapi-sync.js`
  (every run, Step 3a). Stock per key (LOTS code, or `A:<ASIN>` for vendor products) = max(LOTS-GN, LOTS-62 if `LOTS62_STOCK`) + own stock
  − pending units of ALL 4 accounts; every listing gets that full stock (`/need` per pack/combo part), < 10 free -> 0 (own-only keys: < 1), cap 500.
  Each account writes `spapiSnapshots/<acct>_pending` {u:{asin:units}} and `<acct>_invPlan` {rows JSON [sku, asin, "code*need+..", target, amz, st], keys JSON {k:[gn,62,own,pending]}, stats}.
  Own stock + switches: main `aikm_admin/invCentral` {own:{k:{q,n,at}}, live:{acct:true}}. It PUSHES to Amazon only for accounts switched to
  "AIKM tool" (max 300 per run, zeros first; stops if 60%+ in-stock would go 0); for those `runStockGuard` (OOS rule + restocks) is skipped.
  Owner must also switch OFF OMS Guru's inventory sync for that channel. Screen: `console/inventory-tool.js` — since 20 Nov 2026 a TAB "Central inventory" on the Amazon page (owner: no separate tool); data loads only when the tab is opened. `/pages/amazon?app=inventory` opens the page on that tab
  (loader block `aikmInventoryJs` at the end of `amazon-name-search.js` — keep it). Not-linked list (owner 26 Nov 2026 "mapped but not getting saved" - the save WAS fine, the list is the robot's plan, ~15 min old):
  a mapping saved after the plan time (page's STORE.asinLotsMap savedAt) shows at once as "✓ Saved · mapped to ..." + "Change" button; after the
  map window closes the tab redraws, and warns "Not saved" if nothing changed. `inv-diag.yml` input `asins` = read-only lookup of ASINs in
  the saved mappings (main + overflow) + plan status. Plan row [8] = time the robot set the listing to 0 on Amazon (lastStockPush / push loop); the tab sorts the newest OOS first (All + Out of stock views) and shows "OOS on Amazon · x ago" (owner 20 Nov 2026). Firebase: ~4 reads + 2 writes per sync run (~1,500 reads, ~770 writes/day all accounts); screen 5 reads per open.
- **Amazon PII (restricted role "Direct-to-Consumer Shipping", applied 17 Nov 2026, retention declared 31-90 days)**: buyer name / address / phone
  may be kept at most 90 days after shipment. Today: OMS live orders 15 days (replaced each sync), proshipIndex 15 days (undelivered ones 60 days; it holds no buyer fields), rtoIndex rebuilt from
  90-day reports, omsArchive has NO buyer fields. Any new store of buyer details MUST drop them within 90 days of shipment, never go into
  git/logs/Telegram, and be readable only by signed-in staff. Code scanning: `codeql.yml` (every push + weekly) + `dependabot.yml`.
- **Security controls for Amazon restricted role** (owner 17 Nov 2026, first application REJECTED for: no test environment, no 30-day scans +
  yearly pen test, no audit logs with 2-weekly review / 12-month retention). Owner does NOT want OMS Guru -> re-apply once all 3 are real:
  `security-scan.yml` (monthly OWASP ZAP baseline of the tool pages, findings -> GitHub issue; fix critical 7 d / high 30 d) + `codeql.yml` (weekly).
  DONE: access log + 2-weekly review (see below); TEST ENVIRONMENT (17 Nov 2026): Firebase project `aikm-test` (Spark, free, asia-south1,
  same staff rules, Google sign-in, dalbhaat.in authorised). Any tool page + `?env=test` -> the sign-in script maps ALL 3 live projects to
  aikm-test (red bar at the bottom, stays per browser tab until `?env=live`; `window.aikmProject(id)` gives the project for REST URLs).
  Practice data: `test-seed.js` (workflow "Test database - refresh practice data", by hand) copies the live collections (max 300 docs each,
  skips complaints/labels/audit/attendance/history) with every buyer field replaced by fake values; refuses to run if the TEST key is not aikm-test.
  Secret `FIREBASE_SERVICE_ACCOUNT_TEST`. `staging-check.yml` = syntax check of every script on every push/PR.
  The sign-in script no longer lists staff emails: who may sign in = the Firestore rules only (staffOk() asks the database once after sign-in).
  SECURITY TEST 18 Nov 2026 (report: Claude Doc "AIKM Security Test Report — Nov 2026", next test due 18 Nov 2027; fix critical 7 d,
  high 30 d, moderate 90 d). Fixed + re-tested: (1) Supabase Purchase & Sales was open to the public key -> RLS "staff only" for
  role authenticated with iss securetoken.google.com/aikm--order-file (Supabase third-party auth = Firebase main project); staff get the
  role claim from workflow "Staff access - Purchase & Sales database" (tools/staff-claims.js, emails typed as input; re-run after a new
  staff account first signs in); Apps Script backup uses Script Property SB_SECRET (sb_secret key, apikey header only).
  (2) Robot Control + (3) Purchase Bills Apps Scripts accept only a staff sign-in: the sign-in script adds `idt` (GET param / POST body)
  and the scripts' staff_() asks Firestore (aikm_admin/__staffcheck: 404/200 = staff, 403 = not). The old keys in the pages are dead.
  On page.purchase-bills the Firebase + sign-in script tags MUST stay at the very top of the template (page loads data at once).
  Console: Robot pill may show "offline" for up to 30 s after opening (inline snippet runs before the deferred sign-in script).
  Open: (4) npm audit 1 high (adm-zip) + 9 moderate -> Dependabot PRs, due 16 Feb 2027.
  Until approved, OMS Guru Order Sync must stay ON (only source of buyer addresses).
  Backup fix 21 Nov 2026: Purchase Bills Apps Script `dailyBackup` failed 19-21 Nov (401) - its SB_KEY still held the public key. Now
  `const SB_KEY = String(getProperty('SB_SECRET')||'').replace(hidden chars)` (the saved property had an invisible character -> "Invalid API key"), no Bearer header.
  POS (`/pages/pos`, own Firebase sasta-store-pos as [DEFAULT]) must NOT load aikm-auth.js; its vendor prices use block
  `AIKM STAFF SIGN-IN FOR VENDOR PRICES` before </body> (named app `aikm_staff`, hidden from firebase.apps, adds the staff token to Supabase calls).
- **Sign-in gate** (owner 17 Nov 2026 — all 3 Firestore DBs were `allow read, write: if true`): `console/aikm-auth.js`, loaded on EVERY tool page
  right after the Firebase SDK tags (app + firestore + **auth** compat 10.12.2), before page scripts, pinned by COMMIT SHA (`@0001fa0…`, tag pushes fail; change the SHA in the
  6 Shopify templates when the file changes: aikm, amazon, complaints, label, dalbhaat-admin-console, purchase-bills). Creates one app per project (main = [DEFAULT], `aikm_spapi`, `aikm_oms`); every later
  `firebase.initializeApp(<same project>, name)` returns that app, so one sign-in covers all tabs (first time per browser: one Google click per project — popups opened together get cancelled;
  safelisting the main client ID in the other projects failed in the Firebase console). Allowed: aikmpharma@gmail.com,
  prabhat786kushwah@gmail.com (same list in the Firestore rules). REST callers send `Authorization: Bearer` from `window.aikmIdToken(projectId)`
  (sale-autobill.js). Robots use firebase-admin -> not affected. The 3 Gmail complaints Apps Scripts (write `amazon_complaints` with the API key only) are NOT in use (owner 17 Nov 2026) ->
  the rules lock that collection too; they must sign in (or use a service account) before they are switched back on.
- **Access log + 2-weekly review** (owner 17 Nov 2026, Amazon restricted-role control "audit logs, reviewed bi-weekly, kept 12 months"):
  `aikm-auth.js` writes ONE record per page open / sign-in / sign-out to OMS `aikm_audit` {e, ev, p, t, ua} by REST (never touches the page's
  Firestore set-up; skipped inside the AIKM_EMBED iframe). OMS rules: `aikm_audit` = create-only by staff with e == own email (no update/delete
  from browsers), `aikm_auditReview` = read-only. `audit-review.js` (workflow `audit-review.yml`, 1st + 15th ~9:47 AM IST): 14-day summary
  per account/page/device + GitHub robot runs + flags (night 11 PM-7 AM IST, new account/device, failed runs) -> Telegram + `aikm_auditReview/<date>`;
  deletes `aikm_audit` older than 400 days. Firebase: ~1 write per page open (OMS project), ~1-3k reads per review.
- **Auto "Show more" on scroll** (owner 20 Nov 2026, "scrolling instead of 100 more, everywhere"): `console/auto-more.js` clicks any visible
  button whose text starts "Show/Load N more" or "Show more (" once it is within 350 px of the visible end, and puts the scroll position back
  (lists redraw their table). Loaded by `aikmAutoMoreJs` blocks at the end of `amazon-name-search.js` and `refund-tab.js` — keep them.
  New lists: keep the "Show N more" wording and it works automatically. 0 Firebase.
- **Other accounts started by the Praso run** (owner 20 Nov 2026, Munda GST/HSN pushes waited 2+ h): only Praso + Sasta are started by
  cron-job.org; GitHub's own timer skipped most Munda/Vishal runs. The first step of `spapi-sync.yml` (job permission `actions: write`)
  dispatches `spapi-sync-munda/vishal/aikm.yml` in mode fast when their newest run is 12+ min old and none is running/waiting
  (the script upgrades to full when FULL_DUE_MS says so). Keep that step until cron-job.org also starts those 3 workflows.
- **Fast mapping save** (owner 21 Nov 2026, "taking too much time in saving mapping"): block "1b. FAST SAVE" in `initMapFix()` of
  `amazon-name-search.js` wraps the page's `saveSpapiBundle` / `saveSpapiVendor`: their `matchMemo.clear()` only forgets the saved ASIN
  (and its listing names), their `spRender()` is deferred 60 ms, so the map window closes at once ("Saving…" toast, then "✓ Saved").
  Before, every save re-matched ~1,000 listings against ~6,700 LOTS items while the window stayed open. Keep it.
  Inside the Self-Ship map frame (window.AIKM_EMBED) there is NO redraw after a save, and the frame's costOf() forgets only that ASIN
  (it used matchMemo.clear() -> 10-20 s before Self-Ship got the 'close' message, owner 21 Nov 2026). Close message sent 30 ms after the window hides.
  FAST SAVE 2 (owner 15 Dec 2026, "mapping taking too much time for saving"): the patched fsMerge("spapiAsinLotsMap") ALSO writes the changed
  `map.<ASIN>` fields + savedAt by Firestore REST PATCH with updateMask (`restMapSave()`, staff token via aikmIdToken) - the Firebase library's
  write waits behind the tab holding the multi-tab "primary lease" when several tool tabs are open. First to finish shows "✓ Saved"; the SDK
  write still runs (overflow fallback to ...2 unchanged; deletes skip REST). Tested live: REST 0.35 s, record read back identical. 0 extra reads.
- **Add ASIN: sale price typed by hand** (owner 23 Nov 2026, "listing has been created in loss"): the robot (`applyAddAsinRequests`) no longer
  picks a price — a request without `wantPrice` gets status `needs_price` (robot-made requests relist-gone / new-listing carry their own).
  Page (`initManualPrice()` in `amazon-name-search.js`): required "Sale price ₹" box in the ASIN/barcode form (replaces the page's add()),
  the name-search "List selected" refuses products without a ₹ price, and `needs_price` rows get a "Set price" button. The ₹15 / 10% rule still applies.
  PER-ASIN PRICES (owner 26 Nov 2026, "multiple ASINs - sale price per ASIN with checking purchase cost"): the single Sale price / Cost / MRP
  boxes are gone; `initManualPrice()` draws `#aapBox` under the form = one row per pasted ASIN/barcode: purchase cost (spapiAsinLotsMap ->
  resolveSpapiLotsMatch -> lotsPriceByCode best slab, else LOTS item by barcode/ASIN; editable), MRP, own Sale price, profit check with the
  robot's orderProfit maths (100% buyer shipping, courier 40 self-ship / 55 Easy Ship, fees x1.18, no GST/return buffer). Red rows (below cost,
  above MRP, under ₹15/10%) can't be queued. "ASIN price" per line (or 2 Excel columns) fills prices; "Same price for all" box. Each doc gets
  its own wantPrice + typed cost/mrp only.
  PREVIOUS PRICE PREFILL (owner 26 Nov 2026, "prefill previous sale prices, we change if required"): empty price boxes are filled with our own
  earlier price for that ASIN from main `listingIndex/<acct>` of all accounts (this account in-stock -> this account any -> lowest in-stock on
  other accounts -> any); barcode rows use the LOTS item's ASIN. Shown as a tinted box + "prev ₹x · account"; typed / pasted prices win, a cleared
  box stays empty. Firebase: ~5 reads per Add ASIN use (cached 10 min).
  SUGGESTED PRICE (owner 27 Nov 2026 "suggested price including profit, so we can do it in bulk"): header box "Suggested price for Rs [20] profit"
  (saved per browser, localStorage aikm_aa_sugp) + "Use for red / empty" + "Use for all"; each row shows "Suggested Rs X · Rs Y profit [Use]" =
  lowest price >= cost earning the chosen profit (never under the Rs 15/10% rule), capped at MRP; if the target can't be reached under MRP the
  lowest SAFE price is shown "(max)"; none -> "No profitable price under MRP". Same maths as check(). 0 Firebase.
  TITLE + MAP (owner 27 Nov 2026 "option for product title and mapping"): each row shows the Amazon title + photo (this account's
  spapiInventoryRaw, else listingIndex `nx` title of any account, read in the same 5 prev-price reads; unknown = not listed by us yet), then
  "Mapped: <LOTS/vendor item> · cost from X" or "Not mapped" + "Map product"/"Change" button = the page's openSpapiMatchModal(asin) raised
  to z-index 1700 above the Add ASIN window (search pre-filled with the title); the row redraws when it closes (cost fills in). 0 extra Firebase.
  REVIEW MODE (owner 26 Nov 2026 "too compact, unable to review"): while ASINs are pasted, `.aa-box.aap-on` widens the window (1320 px, 94vh)
  and hides everything below #aapBox (name search, rule text, request list) so the table fills the window; filter chips All / Ready /
  Need price / No cost / Fix (red); 14 px rows, wrapped names, ASIN links to Amazon. Emptying the paste box brings the normal window back. Do not put this in a Shopify snippet - it lives here (an aikm-aa-multiprice snippet was made by mistake, unused).
- **Listings in loss** (owner 23 Nov 2026, "check for loss and make visible"): `console/loss-listings.js`, loader block `aikmLossListJs` at the end
  of `amazon-name-search.js` (keep it). Header button "📉 In loss · N" (live listings of the open account whose listingIndex `e` < 0 = robot profit
  maths at today's price). Pop-up: chips Live / Robot listings (SKU N-...) / Out of stock / All, safe price `f` (₹15 or 10%) + target `t` (₹20),
  per-row Push (page's spapiPushPriceToAmazon) + "Fix mapping" (page's openSpapiMatchModal; pop-up hides while it is open; remapped rows get no safe price until the next sync) and "Push safe price to N ticked" (spapiPriceUpdates, source loss-list).
  Firebase: 1 read per account per page open (main listingIndex/<acct>, cached 5 min) + 1 write per price queued.
- **No orders view** (owner 26 Nov 2026, "see ASINs with no orders in the last 15 days, on all accounts"): `console/no-orders.js`, loader block
  `aikmNoOrdersJs` at the end of `amazon-name-search.js` (keep it). Header button "💤 No orders 15d · N" (next to In loss; `place()` re-attaches it after #llOpen every 1.5 s for 5 min then every 10 s - the header menu block moves buttons after load and once left it in the hidden old row, owner 26 Nov 2026). Pop-up: in-stock ASINs
  (stock > 0 on any chosen account) with no order in 7/15/30/60 days, all accounts together (newest order across them) or one account; most stock
  first; "New · N d" tag for listings younger than the window; CSV download; "⧉ Copy" per ASIN + "Copy all ASINs" (shown list, one per line); "Relisted [Any / Within / More than] [N typed] days ago" control (owner 26-27 Nov 2026; replaced the 1/2/3/5/10d chips) = newest listing of the ASIN made within / more than N days ago AND it is a relist on THAT account (SKU ends -R1.. / -R<time>, or the same account has an older listing of the ASIN; a listing on another account is NOT a relist); column "Listed / relisted". Data: `publishListingIndex()` writes ONE string field `nx` = JSON {sku:[lo,od,n,fc]} (lo = last order day of
  the ASIN on that account from the 90-day snapshot, '' = none; od = listing date; n = 70-char title; fc 1 = FBA). NOT as map fields under skus:
  that pushed Sasta (~1,500 SKUs) over Firestore's 40,000 index entries per document and its listingIndex stopped updating 26 Nov 2026 17:23-22:00 IST
  ("too many index entries"). Never add more per-SKU map fields to listingIndex - pack new data into a string field. Biggest index (Sasta,
  ~1,500 SKUs) stays well under 1 MB. Firebase: 5 reads per page open (main listingIndex x5, cached 5 min), 0 extra robot reads/writes.
- **Premium console look** (owner 23 Nov 2026, "apply" the Self-Ship redesign): `console/premium-theme.js`, loader block `aikmPremThemeJs` at the end of
  `console/refund-tab.js` (keep it). Design layer only (CSS vars + sidebar groups Ship/Money/Stock/Files + page header, cards, tabs, tables). Opt-in per browser:
  `?theme=premium` / `?theme=classic` (localStorage `aikm_theme`); `AIKM_PREMIUM_DEFAULT` = true since 8 Dec 2026 (owner: "why old view") — on for everyone; ?theme=classic still switches back per browser. 0 Firebase.
  VIEW SWITCH (owner 23 Dec 2026, "why can't I switch to classic view"): the sidebar's "New look · back to classic" button sat below the screen
  (sidebar scrolls) and under the Insert card pill, and classic had no way back. Now `headSwitch()` puts ONE segmented control `#aikmView` "New view |
  Classic view" in the console top bar (before #appThemeToggle) in BOTH looks; #aikmLook is hidden. Styles use html#aikm + !important (the header
  restyles every button). Insert card sits in the same top bar on the console (floating pill only where there is no .app-header).
  GLASS layer (owner 19 Dec 2026, "glass effects"; 2nd try "its not glass effect" - a blur over soft glows shows nothing): coloured ORBS (`--o1..5`, body background; owner 19 Dec 2026 "colours look cheap" -> muted brand tones only: navy, champagne gold, slate - no purple/pink/bright teal; owner then picked option 7 "Arctic pearl" from 14 samples = LIGHT mode: pearl base #EEF2F7, steel-blue + soft gold orbs; every browser switched to light ONCE via localStorage aikm_glass_pick=arctic + dalbhaat_theme=light, sun/moon toggle still works; dark mode keeps Midnight gold) behind the page, frosted see-through cards / header / sidebar
  (backdrop-filter blur, `--g-card` gradient + bright edge `--g-line`), pop-ups stay solid; `prefers-reduced-transparency` falls back to solid. Same file, block "GLASS".
- **Orders freeze fix** (owner 24-25 Nov 2026, "Page Unresponsive"): measured on the live Sasta page (21,000 orders) - every Orders redraw froze
  the page ~22-29 s because `proshipFreight()` in `order-fees.js` re-averaged all ~6,500 proshipIndex AWBs for EACH order without its own AWB.
  Now worked out once per index load + account (`avgFor`/`avgVal`): redraw 364 ms. Never loop over a whole index inside a per-order/per-row function.
  (The 24 Nov "SPEED" block + auto-more interval change were rolled back - they did not help.)
- **Snapshot load fix** (owner 8 Dec 2026, Sasta Store page showed 0 everywhere): 11 empty order-day chunks (`<acct>_orders_s_<i>`) were missing,
  the page's fetchSpapiData threw "chunk changed" and dropped ALL data. Block "Snapshot load fix" in `amazon-name-search.js` (keep it) replaces
  fetchSpapiData: missing chunk = skipped, real errors retry 3x. `writeSnapshot()` checks once a day that every unchanged chunk exists
  (`meta.chunksCheckedAt`, ~95 reads/account/day) and rewrites missing ones; surplus chunks are deleted 20 s after the meta switch (was 0 s).
- **Pushed price wins over a lagging report** (owner 8 Dec 2026, Savlon pushed at 117 - verified live - page kept 118): Amazon's listings report
  can carry the OLD price for hours and the inventory parse overwrote the pushed price. Now the parse keeps our own price for 12 h
  (`manualHold_<acct>` map + `RECENT_PUSH` of this run). +1 read per sync run (~500/day SP-API project).
- **Robot status** (owner 8 Dec 2026, "show what was sent to the robot and what the robot updated - exact status"): header button "Robot status"
  (`console/robot-status.js`, loader block `aikmRobotStatusJs` in `amazon-name-search.js` — keep it). Pop-up per account: every price / MRP / GST-HSN /
  stock / max qty / delete / Add ASIN / new-listing request with its step: Waiting for robot -> Sent to Amazon · checking -> Live / Done, or Failed +
  Amazon's reason / Needs your action; KPI chips, type chips, search, history line ("Waiting 2:10 → Sent 2:16 → Live 2:31"); red badge = failed (7 days).
  Robot side: `actTrack()` in `spapi-sync.js` (prototype wrap like the usage meter) notes every status / verified write on those 8 collections
  (robot's own `robot_*` price moves excluded) and `flushActLog()` (end of run()) saves ONE doc `spapiSnapshots/<acct>_actLog` {j: JSON
  [[t,type,id,status,error,detail]]} (7 days, max 800). Page adds the still-`pending` docs of each list. Firebase: robot +1 read +1 write per run only
  when something happened (≤ ~500 + 500/day SP-API project); page ~10 reads + 1 per waiting request per open (cached 2 min).
- **Amazon balance on the AIKM dashboard** (owner 8 Dec 2026): `fetchBalance()` in `spapi-sync.js` (every run, Finance API `listFinancialEventGroups`,
  60 days, max 4 pages) -> field `bal` v2 in `spapiSnapshots/<acct>_dash`: {v:2, t total of OPEN groups, s:[{t,start,cad,next}] one per payout SERIES
  (an account can have several, e.g. Sasta daily + weekly; series = open group walked back through closed groups whose End = its Start), cad = median
  days of its last 6 closed groups, next = open start + cad; tr = closed groups still Processing ("on the way to bank"), paid30 = Succeeded positive
  transfers in 30 d, last {a,d,st} = newest Succeeded positive, at}. (v1 assumed 7 days + picked Unknown/negative groups = wrong, owner 8 Dec 2026.)
  If the call fails the previous `bal` is kept. Read-only check: `spapi-check.yml` mode `balancecheck` (prints BALGROUP lines).
  Shown by `console/aikm-balance.js` as a navy band BELOW the KPI cards, ABOVE the Performance graph (inserted before `section.row.r1`), from the
  dashboard's own SPD (0 extra reads). Loaded by ONE script line before </body> in `page.aikm.liquid` (owner pastes). Reserve is not in any API.
  COD TO COME (owner 8 Dec 2026): orders now keep `pay` (PaymentMethod COD/Other) + `esSt` (EasyShipShipmentStatus) in the snapshot;
  `refreshCodOrders()` (after fillMissingDeliveryDates, max 4 getOrders-by-id calls/run) fills older orders of 20 days and re-checks open Easy Ship
  COD every 4 h. `writeDashSummary` writes `cod` {n, a, es:[n,a] Easy Ship = Amazon payout, ss:[n,a] self-ship = courier collects, unk not yet
  checked, at} = COD orders of 30 days not delivered / returned / cancelled (self-ship state from proshipIndex on FULL runs, kept in
  `<acct>_meta.codShp`). Band chip "COD to come" + per-account line. 0 extra Firebase reads/writes.
  TOTAL BALANCE = DEFERRED + OPEN (owner 9 Dec 2026, Seller Central Sasta "Total balance Rs 11,17,433" vs tool Rs 0): Amazon India holds each
  order's money until delivery date + 7 days (DD7 / B2B) as DEFERRED transactions; Sasta's DEFERRED sum was exactly 11,17,433.09.
  `fetchDeferred()` (Finances 2024-06-19 listTransactions status DEFERRED, max 30 pages, refreshed at most every 55 min, kept in
  `<acct>_meta.defBal`, +1 meta write/hour/account) -> `bal.def` {t, n, rf refunds, b2b, rel [[IST maturity day, amount]], part, at} and
  `bal.total` = t + def.t. Band: big number = total balance, gold/green split "Held till delivery + 7 days" vs "Ready for payout",
  "Released today" chip, 14-day release bar chart. spapi-check `balancecheck` also prints TXSUM DEFERRED / DEFERRED_RELEASED.- **Sales stopped card** (owner 8 Dec 2026, "products with no sale in 7 days that sold well earlier, exclude out of stock"): `writeDashSummary()`
  writes `stop` in `spapiSnapshots/<acct>_dash` = top 30 [asin, title, units days 8-37, revenue, last sale day, Amazon stock, our price, buy box
  state held/lost/ours/notsell/blocked, buy box price]; rule 0 units in 7 days, >= 5 units in the 30 days before, stock > 0. Shown by
  `console/aikm-stopped.js` (card under the Needs attention / Top products row of /pages/aikm, account chips, top 10 + Show all, sorted by lost
  revenue), loaded by the block at the END of `console/aikm-balance.js` - keep it. 0 extra Firebase reads/writes.
  WHY + FIX (owner 9 Dec 2026, "reason for not having Buy Box or not selling"): stop rows [9] reason, [10] fix, [11] suggested price from
  `stopReason()` in spapi-sync.js (landed price vs Buy Box, FBA/Prime winner, delivery hours, price raised vs the price it sold at, blocked /
  not live / our other account). Offers in the pricing snapshot now also keep fba, prime, shipH, fb (one-time refill of all pricing records,
  snapshot only). Card shows reason + green "Fix" line + "Open in tool" (/pages/amazon?tab=pricing&q=ASIN#acct - the Top search block reads
  `?q=`) + "See all offers" (amazon.in offer listing).
  BULK ACTIONS (owner 9 Dec 2026, "copy all ASINs in bulk and increase price or relist if not selling"): stop rows also carry [12] SKU (in stock,
  most units), [13] lowest safe price (profitOk), [14] profit now, [15] profit at suggested, [16] cost; a suggestion below the safe price is
  dropped. Card: tick boxes + select all, "Copy ASINs" (ticked or all shown), "Change price N % -> Apply to ticked", "Use suggested", per-row
  "New price" box (red below safe min), "Push new prices" -> SP-API `spapiPriceUpdates/<acct>_<sku %2F>` (source dash-stopped) and
  "Relist at new price" -> SP-API `spapiAddAsin/<acct>_<ASIN>` (wantPrice, source dash-relist; robot makes a NEW SKU and deletes the old).
  Written by Firestore REST `documents:commit` with the staff token, confirm box first, rows below the safe price are never sent. 1 write per product.
- **Deliver-by index cap** (owner 22 Dec 2026, Deliver by date missing on labels): `publishDeliverByIndex()` keeps only the newest 12,000 orders per
  account in main `deliverByIndex/<acct>` (Sasta's ~20,000 map fields hit "too many index entries" and the doc stopped updating 14 Dec). Never grow it past that.
- **Parcel insert card print** (owner 22 Dec 2026, "print the Thank-You insert card with the packer name"): `console/insert-card.js` - navy
  "Insert card" pill bottom-left on the AIKM dashboard + console (loader blocks at the END of `aikm-balance.js` and `refund-tab.js` - keep them).
  Pop-up: choose card (thumbnails) · packer name (remembered per computer, localStorage `aikm_packers`) · cards per A4 = 1 (full page) / 2 / 4 / 6 / 8 / 9 / 12 / 16
  (layout() picks the biggest card for its shape; localStorage `aikm_ic_n`) · pages; Print = new window (pop-ups must be allowed), name in Kalam.
  Built-in card `console/assets/insert-card.png` (B/W; QR = amazon.in order history). MANY CARDS (owner 22 Dec 2026, "upload banner images multiple,
  select which one to print"): Upload (several at once) -> shrunk to max 1600 px JPEG < 900 KB -> main `aikm_admin/insertCard_<id>` {b data URL} +
  index `aikm_admin/insertCards` {c: JSON [{id,n,x,y,w,f,nm,r,at}]} (shared by every computer; browser Cache Storage `aikm-ic` keeps images).
  Name spot per card: click on the preview (x centre %, y bottom %), size f = % of card width, switch nm; uploads start with the name OFF.
  NAME DRAWN INTO THE PICTURE (owner 23 Dec 2026, "name printing not aligned, fix permanently"): renderCard() draws card + name on ONE canvas
  at the exact BASELINE (y = baseline %), font = Kalam 700 woff2 from jsDelivr @fontsource loaded via FontFace BEFORE drawing; preview and print use
  the same picture (print = PNG blob, no HTML text, no web font in the print window). Built-in card spot measured on the PNG: dashes x 479-860, line
  y 1435 of 1536 -> x 65.4, y 93.0, w 36, f 4.3. Index rows carry v 2; a saved "default" spot without v 2 (old box rule) is ignored. Never go back to HTML text over the card.
  Firebase: 1 read per pop-up open + 1 per image not cached; 2 writes per upload, 1 per spot change, 2 per delete.
  NAME ALWAYS PRINTED (owner 29 Dec 2026, "name not printed, can't remove previous option"): built-in card nm forced 1 (a saved nm 0 is ignored);
  typing a packer name / pressing Print with a name switches the name ON for that card; the x on a name chip also clears the name box.
- **Speed fixes** (owner 9 Dec 2026, "tool lagging / slow - robot adding, mapping"). Measured first:
  PAGE: Sasta Store's snapshot = ~19 MB in ~96 pieces; the Firebase library (multi-tab persistence shared by ALL open tool tabs, "Failed to obtain
  primary lease") took 1-3 MIN to load it (one piece 8 s). Block "FAST SNAPSHOT LOADER" in `amazon-name-search.js` (keep it) = `window.aikmFastSnap(acct)`:
  Firestore REST batchGet (25 pieces per call, staff token) + browser Cache Storage `aikm-snap` keyed by meta.hashes -> first load ~3 s, repeat ~0.3 s,
  only changed pieces downloaded. Used by the page's fetchSpapiData; the stub `theme-snippets/amazon-fast-load.html` (owner pastes above </body> in
  page.amazon.liquid) makes the FIRST load use it too. Mapping search: block "Mapping search: wait for a short pause" debounces #spapiMatchModalInput
  (was ~200 ms per key re-matching 6,700 LOTS items).
  ROBOT: Sasta full runs took up to 35 min (competitor prices ~20 min, GST/HSN re-read of ~300 SKUs ~7 min because central-inventory STOCK changes marked
  them "changed"). Now GST/HSN is re-read only for new / renamed / re-ASINed / re-categorised listings or missing GST/HSN, and written only when it differs;
  tool requests (`applyUserRequests()`: price, max qty, stock, MRP, GST/HSN, Add ASIN, new listing, delete) also run every ~3 min DURING the competitor-price
  step (`maybeUserRequests()`) and once after it, so a request sent during a full run no longer waits for the next run. ~+2,000 reads/day max SP-API project.
- **Add ASIN search: Amazon status per account** (owner 9 Dec 2026, "show buy box held / lost / not selling / other seller account + last 7, 14, 21,
  30 days sale - helps relisting"): `publishListingIndex()` writes ONE string field `ax` in main `listingIndex/<acct>` = JSON {ASIN:[bb, u7, u14, u21, u30,
  stock, price]} (bb H held / L lost / O our other account holds it / N not selling / B Amazon blocked / S out of stock; units from the order snapshot,
  cancelled + pending left out). Add ASIN name-search rows (`statusHtml()` in `amazon-name-search.js`) show per ASIN (LOTS item's own ASIN + saved
  single-product mappings, incl. Pack of N) one coloured chip per account with the 7/14/21/30-day units; "Not listed on our accounts" when none.
  Firebase: 0 extra robot reads/writes (same listingIndex write), page 5 reads per Add ASIN use (cached 10 min).
- **Pick the ASIN to list** (owner 9 Dec 2026): in the Add ASIN name search each ASIN under a product (`statusHtml()`) is a button (`data-pa`); click =
  product selected + `sel.asin` -> "List selected" saves the request by THAT ASIN (`spapiAddAsin/<acct>_<ASIN>`, barcode null, `lotsBarcode`,
  `pickedAsin:true`) instead of the barcode lookup (which takes the ASIN already listed on the account, else Amazon's first match). Click again = undo.
- **Add ASIN search: tick ASINs + list all** (owner 18 Dec 2026, "option to select ASIN, show which ASIN has buy box / listed / not listed, list all
  visible ASINs"): `statusHtml()` shows up to 6 ASINs per product, each with a tick box (`sel.asins` array, `sel.pk` pack size; packs can't mix
  with singles - one price per product) and a status pill for THIS account first ("Listed · Buy Box ✓ / lost / ..." or "Not listed here"), then
  the other accounts' chips. Bar button "Select all ASINs not listed here" (#aaSelAs) ticks every shown Pack-of-1 ASIN this account doesn't list.
  List selected = one spapiAddAsin request per ticked ASIN (pickedAsin true); no ASIN ticked = barcode request as before. 0 extra Firebase.
- **Loss orders -> price raised** (owner 18 Dec 2026, "any order loss making -> increase the sale price of that ASIN, show details on the tool,
  loss from OMS and our tool both"; limits: self-ship profit < Rs 40, Easy Ship / other < Rs 15; new price = Rs 20 profit price): robot
  `tools/loss-raise.js` = step in `overdue-check.yml` (same cached OMS chunks + snapshot copies; script runs only in the :10-:19 UTC slot = hourly).
  Orders of the last 2 days, not judged before (`aikm_admin/lossRaiseSeen` {s: JSON {orderId: t}}): OMS profit (sum of line `profit`) + our profit
  (Self-Ship lineProfit maths with listingIndex c/fp, courier = ProShip r / account average / k). Loss = BOTH below the limit (one known -> that one).
  Single-product, non-FBA orders only. New price = listingIndex `t`, only if > current price `p` and <= MRP `m`; same SKU max once per 24 h; max 60/run.
  Queue: SP-API spapiPriceUpdates/<acct>_<sku %2F> source `loss-raise`. Log main `aikm_admin/lossRaise` {j: JSON [[t, acct, order, sku, asin, title,
  our, oms, limit, self|easy, from, to, status]], at, limits} 7 days / 800. Page: header button "Loss → price up" (#lrOpen, PRICES & ROBOT group,
  `console/loss-raise.js`, loader block `aikmLossRaiseJs` in amazon-name-search.js - keep it). Hand run of overdue-check: input loss_write=on to save.
  MAP BUTTON (owner 18 Dec 2026): "Needs your fix" rows get "Map product" / "Check mapping" = the page's openSpapiMatchModal(asin) (z 1700, pop-up hidden while open, search pre-filled with the title); saved = "✓ Mapped". Robot: a 'no cost mapped' order is kept as seen[k] < 0 and re-checked every hourly run (no new row while still unmapped); once mapped it is judged again (old row -> 'mapped - re-checked' / 'mapped - profit now ₹x, no rise needed').
  SHIPPING (owner 18 Dec 2026 "Easy Ship charges come from Amazon, self-ship Rs 40 per shipment average"): our profit takes off SELF-SHIP = Rs 40 flat per order; EASY SHIP = Amazon's real fee (snapshot order fees.ev column 2, non-refund events, incl. GST) else estimate (k; Sasta max(k+15, 55)). The Rs 20 price t is moved by (shipping used - k) (`esGap`). Log row [13] = shipping text, shown under Limit. proshipIndex no longer read.
  First dry run 18 Dec 2026: 896 orders / 21 below limit / 3 raises (most self-ship ones earn Rs 20-40 = already at the Rs 20 price).
  Firebase: ~10 main reads per hourly run (listingIndex x5 ~1.1 MB, proshipIndex, state) + writes only on new rows; page 1 read per open.
- **Listed / relisted N days ago in Add ASIN search** (owner 21 Dec 2026): `stLoad()` also reads listingIndex `nx` (od = listing date) + `skus.<sku>.a`
  from the SAME 5 docs -> `stRl[asin][acct]` {d newest listing date, re}. Relist = SKU ends -R<n> or 2+ SKUs of the ASIN on that account. Shown as a
  gold tag in the "Listed · ..." pill (this account) and in every other account's chip ("Relisted 3d ago" / "Listed today"). 0 extra Firebase.
- **Last order in the Add ASIN price table** (owner 21 Dec 2026, "when we received the last order - 1 day, 2 days ago"): `lastHtml()` in the
  per-ASIN price block shows "Last order: N days ago · <account>" (newest of all accounts, each account in the tooltip; amber after 15 days) from
  listingIndex nx[sku][0], read in the same 5 prev-price reads. 0 extra Firebase.
- **Lowest price in Add ASIN search** (owner 18 Dec 2026, "show price of lowest selling across all sellers including shipping"): `ax` rows now
  [bb, u7, u14, u21, u30, stock, price, LOWEST landed (all offers incl. ours, price + shipping), BUY BOX landed] from the account's last offers
  read. `statusHtml()` adds a navy pill per ASIN "Lowest ₹X incl. ship · BB ₹Y" (lowest across our 5 accounts' data); red when below the row's
  safe minimum (single packs only); grey "Lowest price: not known" when none of our accounts lists the ASIN. 0 extra reads; listingIndex ~+15 KB.
- **Add ASIN window big + clean** (owner 18 Dec 2026): CSS in the Add ASIN style list (`amazon-name-search.js`, comment "BIG + CLEAN window"): window
  min(1440px, 96vw); while the name search has 2+ letters `.aa-box.aa-srch-on` (set in `search()`) = 92vh, results fill it, everything after #aaRes
  (request list) hidden until the search is cleared. Roomier rows / 60 px photos / dividers. Design only, 0 Firebase.
- **Approved brands REMOVED** (owner 15 Dec 2026, later the same day, "remove brand approved option from tool"): loader block deleted from
  `amazon-name-search.js` (brandOk() returns null), robot `brandApproved()` returns true, syncAmazonBrands no longer writes brandApproval (still reads
  brands for Auto map barcodes). `brand_not_approved` requests are put back to pending until 18 Dec 2026. `console/brand-approval.js` kept, NOT loaded.
  Do not bring it back unless the owner asks. History of the old feature below.
- **Robot changes merged into Robot status** (owner 15 Dec 2026, "showing twice"): #rlOpen is hidden in the header (CSS in SIMPLE HEADER MENUS, not in
  MENUS); the Robot status pop-up has a "Robot's own changes →" button (#rsRl) that clicks the hidden #rlOpen. Keep #rlOpen in the page (it is the panel).
- **Merged tabs + Needs attention hidden** (owner 15 Dec 2026, "if any duplicate or same functionality is here merge or remove"): block "MERGED TABS"
  in `amazon-name-search.js` (before the ultra skin - keep it). Tabs #bblTab (Buy Box lost) and #omiTab (OMS inventory) are hidden; a switch `.mg-sw`
  at the top of Competitor Pricing / Buy Box lost and Central inventory / OMS inventory panels moves between them. Header #atOpen (Needs attention)
  hidden (same lists as Buy Box lost chips + Auto map). Nothing deleted. 0 Firebase.
- **Approved brands per account** (owner 15 Dec 2026, "approve brand name in each account, so we push only approved products for listing in that
  account"): header button "Approved brands" (`console/brand-approval.js`, loader block `aikmBrandApprovalJs` in `amazon-name-search.js` - keep it).
  Main `aikm_admin/brandApproval` {a:{<acct>:{<key>:{n,at}}}, at}; key = lower case letters+digits. Account WITH a list = only those brands;
  EMPTY list = every brand (old behaviour). Match rule (page `aikmBrands.ok` = robot `brandApproved`): equal, or one starts with the other (4+ letters).
  Pop-up: accounts left (count / "All brands allowed"), add box (paste many), approved chips (x remove, Remove all), Copy from account,
  "Add brands already listed here" (open account's listings -> saved LOTS mappings -> LOTS brand), LOTS catalogue brands as click-to-approve.
  Enforced: Add ASIN name search (`brandOk()` in amazon-name-search.js: red tag "Brand X not approved", row can't be selected; listed products
  = relist, allowed) and the robot (`applyAddAsinRequests`: Amazon catalogue brand -> status `brand_not_approved` + `brand`, except relists /
  FBA / source relist-gone, dash-relist; `applyPendingNewListings`: typed brand). Request list row gets "Approve brand & retry". Pasted ASINs in the
  ASIN box are checked by the robot only (page doesn't know Amazon's brand). Firebase: page 1 main read per open (5 min cache), 1 write per change;
  robot +1 main read per run only when Add ASIN / new-listing requests wait.
  FROM AMAZON (owner 15 Dec 2026, "fetch already approved brand list from Amazon"): there is NO API for Seller Central's approved-brands page
  (Selling application status). `syncAmazonBrands()` in spapi-sync.js (FULL runs, after the nightly fix) reads the Amazon catalogue brand of every
  ASIN the account lists (searchCatalogItems 20/call, only NEW ASINs, max 80 calls/run; memory `spapiSnapshots/<acct>_brands` {b: JSON {asin: brand}})
  -> main brandApproval `amz.<acct>` = JSON [[brand, listings, in stock]] + `amzAt.<acct>` (written only when changed). Pop-up section "Brands live on
  Amazon" (approved = green, else click to approve) + "Approve all N" / "Approve N with stock". Nothing is approved automatically. Env BRAND_SYNC=off stops it.
  Firebase: +1 SP-API read + 1 main read per full run, writes only on change.
  REQUEST LIST CHECK (owner 15 Dec 2026, "brand approved here"): `brandChips()` in brand-approval.js puts a chip under every WAITING row of the Add ASIN
  request list: green "Brand X approved" / red "Brand X not approved · will not be listed" + Approve / grey "no approved list on this account" + Set up.
  Brand = LOTS product brand by the row's barcode / ASIN. 0 extra Firebase reads.
- **Auto map** (owner 15 Dec 2026, "auto map with LOTS and vendor which has exact match, and suggested match where applicable"):
  ROBOT `autoMapExact()` (spapi-sync.js, end of `syncAmazonBrands`, FULL runs): unmapped listings -> LOTS product carrying the ASIN, or Amazon
  barcode = ONE LOTS barcode; skipped when the Amazon title or the LOTS name is a pack (page "check pack"). Saved in spapiAsinLotsMap (overflow
  ...2), source `auto-lots-asin` / `auto-barcode`, ONE write per run only when new; never overwrites. Env AUTO_MAP=off. `<acct>_brands` is now v2
  {asin: [brand, barcode]} (searchCatalogItems includedData summaries + identifiers; old entries re-read once, max 80 calls/run).
  PAGE `console/auto-map.js` (loader block `aikmAutoMapJs` in amazon-name-search.js - keep it): header button "Auto map · N" (N = unmapped listings
  of the open account). On load (exact-only pass, no fuzzy = fast) it saves exact matches incl. VENDOR purchase-bill items with the same barcode.
  Pop-up groups: Exact · check pack (same barcode, Amazon pack, qty pre-filled) / Strong (same size + name score >= 65%) / Possible (>= 50%, size not
  mismatched) / No match / Not this (localStorage `aikm_automap_skip`) / Mapped now. Up to 3 choices per row (page's topMatches over LOTS
  allPrepped + pbPrepped vendors), qty box, Accept / Map by hand (openSpapiMatchModal, z 1700) / Not this, tick + "Accept N ticked", "Tick best
  matches" (same size + 70%+). Name scores are rough (live check: Neopeptine -> Honitus at 62%) - suggestions are NEVER saved without a click.
  Saves build the same records as saveSpapiBundle / saveSpapiVendor (source auto-exact / suggest-accepted) in ONE fsMerge. Firebase: page 1 SP-API read
  per account (10 min cache) + 1 write per batch; robot 0 extra reads.
- **OMS inventory "Not linked" live count** (owner 15 Dec 2026, "mapped too many ASINs by hand but count not reducing"): the list + KPI come from
  the hourly OMS robot (oms-inventory-push.js; gate = 1 real run per hour), so hand mappings only counted after the next run. Block "OMS inventory ->
  Not linked LIVE count" in amazon-name-search.js (keep it, before the "Mapped to vendor" block): KPI card [data-of=unl] shows unlinked minus rows
  whose ASIN now has a saved record in STORE.asinLotsMap + green line "N mapped since the last robot run"; those rows are hidden (switch "Show
  mapped"); count text "N not mapped · M mapped (hidden)"; gold "Auto map these" = window.aikmAutoMapOpen({label, items}) (auto-map.js SRC mode:
  items = still-unmapped rows sorted by 30-day units sold, barcodes from ALL accounts' `<acct>_brands`, skip key "oms|ASIN"). First check
  15 Dec 2026: of 1,429 unlinked only 23 had been hand-mapped (the rest of the owner's mappings were other accounts' listings, not in this list).
  Firebase: 1 + chunks reads per 5 min on the tab; Auto map on this list = 5 SP-API reads.
- **OMS inventory: Discontinued** (owner 15 Dec 2026, "many Not linked products we have discontinued"): block "OMS inventory: DISCONTINUED" in
  `amazon-name-search.js` (keep it, before the "Mapped to vendor" block). Not linked rows get a "Discontinued" button; "No sale 30d -> discontinued" marks
  unmapped rows with 0 units in 30 days on ALL accounts (listingIndex `ax` u30, confirm box); "Discontinued · N" view with Undo. Main
  `aikm_admin/omsDiscontinued` {s:{masterSku:{at,n,by}}}. Robot `oms-inventory-push.js`: those SKUs leave `unlinked` (saved as `disc`) and their OMS
  In Stock is RESET to the blocked qty (= Amazon 0) in the same upload. Firebase: robot +1 main read per run (~24/day); page 1 read per open + 1 write per change.
- **Payments & Claims tab look** (owner 13 Dec 2026, "more premium and aligned"): tab label without the typed "₹" (rupee SVG `ti-currency-rupee` added to
  the ultra-skin icon map), and the "Payments & claims / Return not received · Easy Ship" switch (`.rn-sw` in `return-not-received.js`) is a segmented
  control with SVG icons + red count badge. Design only, 0 Firebase.
  Layout (owner 13 Dec 2026 "more categorised, too unorganised"): ONE white header bar `#pcTop` = view switch (rn-sw is mounted INTO it) | accounts | sync | ? How to use | SAFE-T window | Refresh;
  How-to guide hidden by default (`#pcGuide`, toggle saved in localStorage `aikm_pc_help`); section labels "Money overview" / "Orders by status"; status tiles grouped
  Total | Needs your action (claim, late, short) | In progress (due, filed) | Done (paid, won, back, missed) (`GROUPS`); table card header = selected status name + count.
- **Simple header groups** (owner 15 Dec 2026, "too complicated for my employees, category wise" - then "not liking dropdowns, make visible"): block
  "SIMPLE HEADER MENUS" in `amazon-name-search.js` (just before the ultra skin - keep it). Header buttons are MOVED by id into 3 VISIBLE labelled
  groups (`.smn-p`): LIST (aaOpen, nlOpen, baOpen) · FIX (atOpen, cfOpen, llOpen, amOpen, noOpen) · PRICES & ROBOT (psOpen, rlOpen, rsOpen). NO dropdowns.
  API pill + top search stay. A NEW header button must be added to MENUS there. 0 Firebase.
- **Add ASIN box: joined ASINs + links** (owner 19 Dec 2026, toast "Not an ASIN, barcode or price: B07D6T3BSMB0052Q3KYK"): `parse()` in the Add ASIN
  per-ASIN price block splits a token made only of joined ASINs (B0 + 8 chars each) into separate ASINs and takes the ASIN out of Amazon /dp/ links. 0 Firebase.
- **ONE ASIN = ONE ACCOUNT** (owner 19 Dec 2026, "too many duplicate listings - 1 listing on 1 of our accounts only, prices chase"): check `dup-diag.yml`
  (read-only, 5 main reads) found 499 ASINs in stock on 2+ of our accounts (571 extra listings) + 160 ASINs with 2+ SKUs in one account; almost all
  made by the RELIST robot (our 2nd offer is hidden behind our other account -> "not selling" -> relist; sales rules saw no sales because the other
  account got them). Now: relist robot skips an ASIN when another of OUR sellers (OUR_SELLER_IDS) has an offer on it (`otherOurs`, 0 reads, log
  "NOT relisted - same ASIN live on another of our accounts"); Add ASIN robot refuses an ASIN in stock on another account -> status `other_account`
  (`otherAccountsWith()`, main listingIndex x4 with fieldMask skus, once per run only when requests wait). Cleanup of existing duplicates = owner decision.
  BLOCK OFF (owner 21 Dec 2026, "allow listing, later on we will delete"): Add ASIN no longer refuses `other_account` (env ONE_ASIN_BLOCK=on brings it back);
  old other_account requests are put back to pending (until 28 Dec 2026). The relist robot's otherOurs skip stays on.
  SAME-ACCOUNT DUPLICATES (owner 22 Dec 2026, "if relisting deletes the old listing, how do duplicates come?"): `dup-why.yml` (read-only) found 44 Sasta /
  3 Praso / 2 Munda ASINs with 2 live SKUs, all made on 20-21 Dec by Add ASIN replacing the SAME ASIN twice ~18 min apart (or Add ASIN + relist robot):
  the listings report lags hours, so the 2nd run did not see the 1st new SKU and deleted only the older one. Fix: `spapiSnapshots/<acct>_addMem`
  {m:{asin:[[sku,t]]}} (5 days) = SKUs created by Add ASIN AND the relist robot; Add ASIN treats them as old listings to replace; the relist robot
  skips an ASIN Add ASIN listed in the last 24 h. Firebase: +1 SP-API read per run (only when Add ASIN / relist work waits), 1 write per listing made.
  CLEANUP DONE 19 Dec 2026 (owner "delete which one is not getting sale or old listed"): `tools/dup-clean.js` + `dup-clean.yml` (dry run unless write=on)
  queued 678 deletions (608 cross-account, 70 same-account; sasta 254, praso 149, vishal 154, munda 121), source `one-asin-one-account`.
  Keep rule: most units sold 30 d (listingIndex ax u30), tie -> newest listing; same account -> newest in-stock SKU. FBA never touched.
  SAFE MODE (owner 19 Dec 2026 "safe", after "hope my sale will not be impacted"): any listing that SOLD in 30 d is kept. `dup-safe.yml` cancelled 40
  still-pending deletions (status `cancelled`); 503 were already applied, of which 86 had sales (599 units) -> `dup-restore.yml` queued them back to
  their own account via spapiAddAsin source `safe-restore` (wantPrice = deleted price from spapiDeletedListings; exempt from the `other_account` block).
  Only no-sale duplicates (135 pending + the rest applied) are removed. Read-only check `dup-impact.yml`.
- **Competitor sellers** (owner 19 Dec 2026, "show which seller is selling the same products from our inventory - identify competitor sellers"):
  `console/competitor-sellers.js`, loader block `aikmCompSellersJs` in amazon-name-search.js (after MERGED TABS - keep it). 3rd button "Competitor sellers"
  in the Competitor Pricing switch row (`.mg-sw`, data-cs, added inside MERGED TABS; count window.__csN every 15 s) -> pop-up: per seller ID (our 5
  accounts left out via isMineOfferKpi / MY_SELLER_IDS) products shared, Buy Boxes held, cheaper than us, avg landed gap, FBA/Prime %, rating;
  row click = product list (their vs our landed price; Buy Box holders, then biggest undercut first); every column header sorts, highest first (owner 19 Dec 2026 "highest on top for all"; default = products shared, click again = lowest first); storefront link amazon.in/sp?seller=ID; LOOK (owner 19 Dec 2026 "more clear and premium, properly aligned"): fixed column widths (colgroup), centred numbers, open seller row gold-edged, its products = own sub-table (Product / Their price / Our price / Difference / Buy Box); "Save name" = page's editSpapiSellerName
  (aikm_admin/spapiSellerNames); CSV. Data = open account's spapiPricingRaw. 0 Firebase reads (1 write per name saved).
- **Competitor sellers = working window** (owner 26 Dec 2026, "make this window for working and wider"): #csBox is 98vw x 97vh; each seller's product
  table has a "Set your price" column = price-edit.js's own price box (window.aikmPriceBox / aikmPriceLoad / aikmPriceType, same live profit + Set ->
  spapiPriceUpdates source competitor-pricing) + gold "Beat them · Rs X" (their landed - 1 - our shipping) that fills the box; Esc closes. 0 extra Firebase.
- **Price box on Competitor Pricing** (owner 19 Dec 2026, "option for price update and profit should be visible after price change"): `console/price-edit.js`,
  loader block `aikmPriceEditJs` in amazon-name-search.js (after Competitor sellers - keep it). Adds to every row's "Your price" cell (th data-cm-k "mine"):
  price box + Set, LIVE profit per order while typing ("now ₹x" beside it), Safe ₹f / ₹20-profit ₹t click-to-fill, red above MRP (blocked). Profit = listingIndex
  `e` + slope x (new - p), slope from the robot's own t (20 - e)/(t - p), else fee slabs. SKU = the ASIN's in-stock SKU with most stock on the open account.
  Set = confirm (warns loss / below safe) -> SP-API spapiPriceUpdates/<acct>_<sku %2F> source `competitor-pricing`; row shows "✓ ₹x queued · profit ₹y".
  Firebase: 1 main read per account per open (5 min cache), 1 write per price.
  TYPING FIX (owner 26 Dec 2026, "type 65, it types 56"): while typing, `soft()` keeps the SAME input box and only swaps the button class, profit and
  warnings - never replace a type=number input on each key (the cursor jumps to the front, setSelectionRange does not work on number boxes).
  SIMPLE BUY BOX (owner 19 Dec 2026, "too complicated - just how much higher, suggested Buy Box price, profit"): same file REPLACES the Buy Box column
  (th data-cm-k "bb") with 3 lines: You are higher by ₹gap · Buy Box price ₹(winner landed - 1 - our shipping) · Profit at that price + "Set ₹Y"
  (same confirm/queue as the price box; disabled for loss / above MRP / no cost). Held = "✓ You have the Buy Box"; cheaper but lost = handling-time hint.
  LANDED PRICES (owner 20 Dec 2026, "Buy Box lost but we have the lowest price"): the page's "Lowest price" column + Sellers list showed the ITEM price
  only (Sasta ₹86 + ₹74 shipping = ₹160 = a ₹160 free-delivery seller). `landedFix()` in price-edit.js rewrites both to price + shipping with the split
  under it ("₹86 + ₹74 ship", "free ship") and "You ₹x" when we are not the lowest. 0 Firebase.
- **Side menu on the Amazon page** (owner 19 Dec 2026, "window aligned with side menu like the console, data on full screen"): `console/side-menu.js`,
  loader block `aikmSideMenuJs` in amazon-name-search.js (after the price-box loader - keep it). The dark header `.ap-top` becomes a FIXED LEFT menu (250 px):
  brand, accounts (vertical), sync, search, "Views" = the MOVED tab bar #spapiRtabbar (own handlers kept), then the LIST / FIX / PRICES & ROBOT groups
  (`.smn-p`, still filled by SIMPLE HEADER MENUS), API pill; `.ap-main` gets margin-left 250 px. Body class `aks-on`; style #aikmSideCss kept LAST in head.
  LOOK (owner 19 Dec 2026 "more premium, properly aligned"): one item style for every row (36 px, 12 px inset, 16 px icon slot - rows without an icon get a gold dot),
  section labels ACCOUNT / VIEWS / LIST / FIX / PRICES & ROBOT, active = gold bar + tint, badges right-aligned, gold Add ASIN, sync card, 38 px search.
  "↑ Top menu" (foot of the menu) = localStorage aikm_side=off -> old top header + tab bar put back; "⇤ Side menu" button in the header switches back.
  Off under 900 px wide, in ?app=meesho and in the AIKM_EMBED frame. Design only, 0 Firebase.
  POLISH (owner 22 Dec 2026 "align this side menu properly with premium look"): `polish()` puts each row's label in span.aks-t (cuts with "…",
  so badges never leave the menu; "Buy Box lost · top sellers" -> "Buy Box lost", full text as tooltip), strips emoji, gives every row without an icon
  a line SVG (`icoFor()`: MOQ box, In loss trend-down, No orders moon, Auto map wand, Robot status pulse, ...), hides "-" badges (.aks-nb), scrollbar only on hover.
  ACCOUNT DROPDOWN (owner 21 Dec 2026, "consuming too much space, make it drop down"): `acctDD()` hides the 5 account buttons (class `aks-dd` on
  #spapiAccountSwitcherWrap) and adds select `#aksAcct` (green dot, gold arrow) that clicks the matching button; re-synced every loop tick. Top menu unchanged.
- **List on which account** (owner 19 Dec 2026, "select in which account to list; not selected = default account like now"): block "LIST ON WHICH ACCOUNT"
  in amazon-name-search.js (just before the ultra skin - keep it). Chip row `#aaAcctRow` ("List on") under the Add ASIN window head; nothing picked =
  the open account. Both Add ASIN write paths (name search List selected, ASIN/barcode box) use `window.aikmListAcct()` for the spapiAddAsin doc id +
  `account`; toasts say "queued on <account>". Pick resets when the window closes or the page account changes; amber note when it differs from the open
  account (that request shows in the other account's Add ASIN list). Robot's other_account rule still applies. 0 extra Firebase.
  PER ASIN (owner 20 Dec 2026, "select the account on each ASIN, not selected = default"): the per-ASIN price table has a "List on" dropdown
  per row (edits[id].acct; empty = "Default · <top pick / open account>"); the top chip row is now labelled "Default account" and fires
  `aikm-listacct` so the table redraws. Each row is saved as spapiAddAsin/<row account>_<id>; the profit check uses the row's account
  (Sasta = self-ship maths). Toast shows counts per account.
- **Approved brands BACK as CHECK ONLY** (owner 20 Dec 2026, sent Praso's Seller Central "View selling applications" - "option for checking approved brand on that
  account"): loader block `aikmBrandApprovalJs` in amazon-name-search.js (after price-box loader - keep it) loads `console/brand-approval.js` again; #baOpen
  "Approved brands" is visible again (LIST group in MENUS). NOTHING IS BLOCKED: page brandOk() still returns null, robot brandApproved() still returns true.
  Add ASIN name-search rows show "✓ <brand> approved" / "⚠ <brand> not approved" for the account picked in "List on" (aikmListAcct); request-list chips
  say "not in approved list · check before listing". Praso's list seeded ONCE from the screenshots (PRASO_SEED, flag brandApproval.seedPraso): Domex,
  Surf Excel, Lux, Godrej Magic, Savlon, L'Oreal, Ayur, TAC - The Ayurveda Co., Pril, Cinthol, Boroline, Hansaplast, NW, Palmolive, Fair, Tide, Stanfresh,
  Playgard, Enafix, Joy, Baidyanath, Wild Stone, Tetmosol, Nivea (+ sub category Personal Safety and Household - not a brand). Firebase: 1 main read per open.
- **MOQ file** (owner 19 Dec 2026; rebuilt 2 Jan 2027; NO API for MOQ): `console/moq-file.js`, loader block `aikmMoqJs` in amazon-name-search.js
  (before Competitor sellers - keep it); header button "MOQ file" (#moqOpen, LIST group in MENUS).
  AMAZON RULES (checked 2 Jan 2027, Seller Forums moderators): Easy Ship / FBA / Seller Flex only, NOT Self-Ship; FREE DELIVERY is compulsory (buyer
  shipping becomes Rs 0); price up to Rs 500; MOQ 1-12; price x MOQ up to Rs 1,000; up to 2 business days; upload = Seller Central -> Growth ->
  Minimum Order Quantity (not a Seller Support case any more). The MOQ page has not been tried with our file yet.
  MATHS (free delivery): new price = price + buyer shipping / MOQ, raised further only if needed for Rs 20, never above MRP or today's price + shipping;
  profit = MOQ x (new price - cost - fees at the new price) - Easy Ship fee of the whole parcel x 1.18. Buyer shipping = listingIndex e - p + c + k + fp.
  Weight = spapiInventoryRaw weightKg, else from k. Suggested MOQ = fewest units (2-12) earning Rs 20 inside all limits; chip "MOQ suggested" = profit
  now under Rs 20. Never go back to counting buyer shipping on an MOQ order.
  Search (owner 2 Jan 2027, "why it is not getting searched") looks in ALL listings whatever chip is open; not found -> says out of stock / FBA / not in this
  account. Tag Easy Ship / Self-ship = how the loaded orders (spapiOrdersRaw) were sent; ticked Self-ship-only rows get a red warning (not blocked).
  Download = Amazon's template `console/assets/moq-template.xlsx` (raw GitHub, jsDelivr fallback) filled via xlsx-js-style, sheet "Template" rows 2+:
  A merchant token (SP-API spapiSnapshots/ourSellers ids[acct]) / B title / C Merchant / E ASIN / F SKU / G price NOW / H recommended / I MOQ.
  The tool never changes the price itself. File "MOQ <account> <date>.xlsx". Firebase: 1 main + 1 SP-API read per open (5 min cache), 0 writes.
- **Seller ASINs** (owner 23 Dec 2026, "create a tool to extract sellers ASIN with complete details and deploy it on /pages/amazon"):
  `console/seller-asins.js`, loader block `aikmSellerAsinsJs` in amazon-name-search.js (after Competitor sellers - keep it); button "Seller ASINs"
  (#sxOpen, LIST group in MENUS, icon `store` in side-menu.js). Seller ID / store link -> robot `seller-extract.js` + `seller-extract.yml` (on command only,
  read-only, official SP-API ONLY - never fetch amazon.in pages). Amazon has NO API that lists another seller's store, so ASINs = our 5 accounts' pricing
  snapshot + the seller's earlier saved list + ASINs pasted by hand (Ctrl+A / Ctrl+C of the store page: links read from the pasted HTML) + "Wider search"
  (catalogue search by the seller's brands, max 80 brands x 5 pages, max 3,000 new ASINs), each CONFIRMED by a live getItemOffersBatch. AIKM's token runs
  at full speed, the other 4 at half so the sync robots keep their Amazon limit; 40 min time limit, then saves what it found.
  `sellerx_<SELLER>_seen` {j: JSON {asin: day}} = checked in 14 days, seller not on it -> skipped, so the next run continues with the rest (stats.left).
  First run 23 Dec 2026 (Dev Enterprises): 481 tracked + 423 by wider search = 904 products, 13 min, 15 reads / 90 writes.
  Output SP-API `spapiSnapshots/sellerx_<SELLER>` {run, parts, n, at, stats, miss, ours} + `sellerx_<SELLER>_<run>_<i>` {j JSON rows: a t b r rc k kc m i e g n
  o[[seller, price, ship, total, buybox, fba, hours]] s u} + `sellerx_index` + `sellerx_job_<req>` (progress). Amazon gives no MRP for listings that are not ours (m always empty): LOTS cost / MRP / stock come from the page's lotsVendor by barcode (`lotsFill()`).
  Page: views (incl. "You don't sell, LOTS has stock"), sort, all sellers per product,
  Excel (ASINs + All sellers), copy, "Send to Add ASIN". Firebase: a run ~30 reads + ~60-150 writes (SP-API project), pricing chunks cached between runs; page 1 read
  per open, 1 + parts per list, 1 per 8 s while a run is watched.
- **Seller ASINs = working mode** (owner 26 Dec 2026, "we are selling at this price, need to drop price to get Buy Box, or not selling from us"): #sxBox 98vw x 97vh;
  last column "What to do" (`plan()` / `doHtml()` in seller-asins.js): held / drop (Buy Box winner's total - Rs 1 - our shipping) / low (no winner, cheapest
  other seller) / speed (we are cheaper, lost on delivery) / cheapest / nolive / nosell ("List it in Add ASIN"). Our offer = our Buy Box holder, else our
  cheapest offer, on ITS account: price-edit.js `aikmPriceBox(asin, acc)` / `aikmPriceLoad(acc)` / `aikmPriceInfo` work on any account (box attribute
  data-pe-acct; queue source from the nearest [data-pe-src] = `seller-asins`). Gold "Get Buy Box · Rs X · profit/LOSS" fills the box; Set = confirm -> spapiPriceUpdates.
  New chips Drop price / You have the Buy Box / You are cheaper / Listed not live; Excel adds What to do + price. Firebase: 1 main read per account selling in the list (5 min cache).
- **Seller ASINs: BRAND mode** (owner 26 Dec 2026, "option for brand name fetch details as well"): switch "Seller | Brand" (`.sx-md`, localStorage `aikm_sx_mode`)
  in the Seller ASINs window. Brand -> workflow input `brand` (seller empty) -> seller-extract.js BRAND mode: key `B_<BRAND letters+digits>` used as SELLER
  for the same sellerx_ docs (meta.brand, index nm). ASINs = Amazon catalogue search keywords+brandNames (AIKM token, up to 40 pages x 20) + our accounts'
  `<acct>_brands` listings of the brand + the earlier list; every one checked live (getItemOffersBatch); kept = >= 1 seller and catalogue brand matches
  (`brandOk`: same letters ignoring case/accents/spaces, or one starts with the other at 4+ letters). No wider search / seen memory in brand mode.
  Page: "Their total" -> "Best other seller" (Buy Box winner not ours, else cheapest not ours); What to do / price box as in working mode.
- **Seller ASINs: Map / Auto map** (owner 26 Dec 2026, "deploy an option to map / auto map with LOTS, Metro and vendors"): column "Cost / mapping"
  (`costCell()` in seller-asins.js): saved mapping (`mapInfo()` = STORE.asinLotsMap -> resolveSpapiLotsMatch -> lotsPriceByCode best slab, else rec unitCost)
  wins over the barcode guess; "Map" / "Change" = page's openSpapiMatchModal(asin) at z 1700 (search pre-filled with Amazon's barcode, else the title),
  row refreshes on close. Gold "Auto map" = window.aikmAutoMapOpen({label, noStock, items[{asin,name,img,price,ean}]}) for unmapped rows (amOv raised to z 1600);
  auto-map.js uses item `ean` as the barcode when the account's `<acct>_brands` has none, and shows "Not ours yet" instead of OMS stock (noStock).
  Saves = the page's normal mapping records (robots / Add ASIN cost use them). 0 extra Firebase reads; 1 write per mapping saved.
- **Vendor has stock** (owner 26 Dec 2026, "some products are OOS in LOTS but other vendors can supply them - when we update stock from OMS the robot
  marks them OOS again"): `console/vendor-stock.js` (loader block `aikmVendorStockJs` at the end of `amazon-name-search.js` - keep it) adds "+ Vendor has stock"
  under the stock of every self-ship Inventory row and every OMS inventory row; marked = green pill (× removes). Main `aikm_admin/vendorStock` {s:{ASIN:{at,by,n}}}.
  Robots NEVER change a marked ASIN's stock: spapi-sync.js `loadVendorStock()` -> runStockGuard (OOS rule + both restocks) and runCentralInventory push skip it;
  oms-inventory-push.js skips the whole master SKU when any of its ASINs is marked (no RESET from LOTS). Staff set its stock by hand (OMS Guru / Manual stock)
  and set 0 themselves when the vendor runs out. Firebase: +1 main read per sync run (~500/day) + 1 per OMS robot run; page 1 read per open, 1 write per change.
  ALWAYS LIVE (owner 26 Dec 2026, "marked vendor has stock -> always stock live across all seller accounts, don't consider SKU codes"): `keepVendorStockLive()`
  in spapi-sync.js (Step 3a, EVERY run, every account, after the stock guard) sets VENDOR_KEEP_QTY (env, default 50) on each live self-ship listing of a
  marked ASIN (any SKU incl. new relists) whose Amazon stock is below 5; skips FBA, user-deleted and manual-hold SKUs (typed stock wins 7 days, also 0);
  max 60 per run. To stop = remove the mark (or env VENDOR_KEEP=off). Pill text "Vendor stock · always live". 0 extra Firebase reads.
- **Keyboard moves in every table** (owner 26 Dec 2026, "up and down key - everywhere in tool"): `console/keyboard-nav.js`, loader blocks `aikmKeyNavJs` at the END of
  `amazon-name-search.js`, `refund-tab.js` and `aikm-balance.js` (keep them). Up / Down = gold highlight row by row in the table on screen (the top-most pop-up's table
  wins: elementFromPoint test; one-cell rows like detail / "Show more" skipped; nested tables inside a row ignored); inside a typing box in a row = same box in
  the row above / below (number boxes never step by 1); Space = tick the row's checkbox; Esc = clear; a mouse click sets the row. Search boxes / text areas /
  dropdowns are left alone. Highlight comes back after a list redraws (same row number). New tables need nothing - any <table> with <tbody> works. 0 Firebase.
- **Auto-hide side menu** (owner 23 Dec 2026, "make side menu hidden when not in use"): function `autoHide()` (same code in `premium-theme.js` for the
  console New view and in `side-menu.js` for the Amazon page). Desktop (> 900 px): the menu slides out, the page uses the full width; it slides in when
  the mouse touches the left screen edge (#aikmEdge, 10 px) or the small navy tab on the left edge (#aikmMenuBtn) is clicked, hides 0.4 s after the mouse
  leaves / a menu item is clicked / Esc. Pin icon top-right of the menu (#aikmPin) = keep it open (localStorage `aikm_menu_pin` = 1, shared by both pages).
  Classes on <html>: `aikm-ah` (auto-hide on), `aikm-ah-open`. Design only, 0 Firebase.
- **Sidebar footer cleanup** (owner 26 Dec 2026, "Fetch OMS + Backend / Data useful or not?"): `hideOld()` in premium-theme.js hides (both looks)
  "🔄 Fetch OMS Now" (a plain link to GitHub Actions; OMS sync runs every 10 min, Self-Ship has "Fetch orders") and "⚙ Backend / Data" (old
  browser-only backup / restore / Clear all data / Firebase-config screen, #tab-backup). Not deleted: `window.aikmBackend()` opens it. "Synced" pill stays.
  Same style also hides the "Label Printer" tab (owner 26 Dec 2026 "remove label printer from menu"; labels come from Self-Ship / nimbus_labels;
  tab + /pages/label kept, `?tab=labelprinter` still opens it).
- **Cleanup 26 Dec 2026** (owner: "deep query and cleanup for complete tool, no functionality breakdown"; picked "do safe items directly"):
  13 finished one-off robots moved (not deleted) to `tools/archived-workflows/` (README there; move the .yml back to `.github/workflows/` to restore):
  dup-clean / dup-safe / dup-restore (so the 19 Dec cleanup can never be re-run by mistake), dup-bb / dup-diag / dup-impact / dup-live / dup-why,
  bbhist-diag, profit-diag, label-date-diag, meesho-login-test, telegram-groups. Mentions of those .yml files elsewhere in this file = archived.
  Read-only `cleanup-scan.yml` (tools/cleanup-scan.js): every collection + doc count of the 3 projects (~1-3k reads). First scan 26 Dec: main spapiRelistLog
  95,931 docs (grows forever; robot reads only its own id range, page reads by `at`), legacy mirrors NOT written since 12 Nov and read only by the
  first-run bootstrap (main spapiInventory 1,597 / spapiOrders 2,291 / spapiCompetitivePricing 1,411; SP-API 5,222 / 21,389 / 3,368), spapiHsnUpdates
  7,565, spapiDeletedListings 8,206, aikm_audit 1,481. Unread: main spapiKpiHistory (26), SP-API spapiMeta (1), spapiSnapshots *_debug / omsInventoryTest* /
  sellerx_job_test*. NO data was deleted - deletions wait for the owner's yes. Console screens + code files were clean (every file is loaded / run).
  Dashboard Workspaces links (block at the end of `aikm-balance.js`): Console + Amazon cards now list today's menu (Shipment Tracking, not NimbusPost; no merged tabs).
- **Data cleanup robot** (owner 26 Dec 2026 "yes delete", after the cleanup scan): `tools/data-cleanup.js` + `data-cleanup.yml` (daily 08:47 UTC =
  2:17 PM IST, just after the quota day resets; hand run = dry run unless write=on). Deletes ONLY: main spapiKpiHistory, old copies spapiInventory /
  spapiOrders / spapiCompetitivePricing in BOTH projects (not written since 12 Nov; nothing reads them - SPAPI_LEGACY_MIRROR=on would start filling
  them again), spapiRelistLog older than 60 days (keeps trimming every day), spapiMrpUpdates / spapiHsnUpdates applied/stale not changed for 60 days
  (once per 30 days; pending + failed never), SP-API spapiMeta + test docs (*_debug, omsInventoryTest*, sellerx_job_test*/claudetest*). Budget per
  project per day 16,000 reads+deletes; SP-API part stays under the quota brake (deletes < 11,000 incl. robots). Progress: main aikm_admin/dataCleanup.
  First run 26 Dec 2026: 8,094 deleted (dry run counted ~55,000 in total: relist log 17,981 old of 95,931, old copies ~35,000, MRP/HSN finished ~9,300).
- **Console menu groups** (owner 23 Dec 2026, "Metro sitting under Files, should be in Stock"): premium-theme.js GROUPS lists tab ids per group
  (Stock = lotsproducts, metro, omsorders); `placeLate()` + a MutationObserver move tabs that other files add AFTER the grouping into their group.
  New tab -> add its data-tab id to GROUPS.
- **Metro Products** (owner 23 Dec 2026, "set up metrorrl.com like LOTS"): robot `metro-sync.js` + `metro-sync.yml` (4x a day; first run of a day = full
  catalogue, others = known products only; inputs mode full / dry on) and console tab `console/metro-tab.js` (loader block at the end of
  `refund-tab.js` - keep it; `?tab=metro`). No login: the shop's public feed (Fynd / "JioMart B2B"). ALWAYS price by storeId (455 = Ghaziabad, serves
  Noida): the list price and PIN-only prices come from other cities' stores. Slabs = POST /ext/bff/application/api/v1.0/check-ladders by PIN (201301);
  never GraphQL productLadderPromotion (heavy, other store codes). Metro randomly answers "not serviceable" for ~5% of
  in-stock products: `prices()` re-asks up to 3 times before showing Out of stock - keep it. metrorrl.com's robots rule asks bots to stay away: keep the pauses, never add
  parallel calls. Data = ONE gzip doc main `aikm_admin/metroCatalog` + `metroState` (robot memory). Firebase: 2 reads + 2 writes per run, page 1 read per open.
  First full run 23 Dec 2026: 30,780 products read, 4,013 in stock at Ghaziabad, 1,047 with slabs, 21 min, page record 334 KB.
- **Metro in the Amazon mapping window** (owner 23 Dec 2026, "deploy Metro mapping in mapping window"): `console/metro-map.js`, loader block
  `aikmMetroMapJs` in amazon-name-search.js (after the Auto map loader - keep it). Adds vendor "Metro Wholesale" to the page's `pbVend` (NEW object so
  pbPrepped rebuilds; re-added after every loadPurchaseVendors) from main `aikm_admin/metroCatalog`: items `metro:<code>`, cost = best Metro slab within
  stock, MRP from Metro, no GST/HSN/barcode. Shows in "Search LOTS + all vendors" and under its own chip; cards get photo, stock, slab, "Open Metro".
  Saving = the page's normal saveSpapiVendor record (vendorName "Metro Wholesale", billNo "Metro <code>") -> robots use vendor.cost like any vendor.
  Saved cost does NOT follow later Metro price changes (re-save). Firebase: 1 read of metroCatalog per page visit, only when the mapping window opens.
- **Metro vs LOTS compare** (owner 23 Dec 2026, "Metro prices next to LOTS-GN and LOTS-62"): `console/metro-compare.js`, loader block at the end of
  `console/metro-tab.js` (keep it). Metro cards show Metro / LOTS-GN / LOTS-62 at the SAME quantity (box "Compare at N pcs", localStorage
  `aikm_metro_cmpq`, default 12; a store with less stock than N can't win); LOTS Products cards + table get a "Metro Rs x" line. BEST PRICE is the DEFAULT
  (owner 23 Dec 2026): each store's cheapest slab it has stock for, with the pcs needed under it; "Compare at my quantity" = the same-pcs mode
  (localStorage `aikm_metro_cmpmode`). Metro has no barcodes:
  links are made ONLY by a person (window "Match with LOTS": Same product = same brand + total size + MRP + name score >= .66 and no variant word
  clash; Check these = weaker; search by hand). Never save a suggestion by itself. Main `aikm_admin/metroLotsMap` {m:{metroCode: lotsCode},
  no:{"metro_lots":1}}. LOTS prices = page's lotsVendor + localStorage aikmLots62Cache. Firebase: 1 read per console visit (+1 metroCatalog when the
  LOTS tab is opened and links exist), 1 write per approval batch. First check: 298 same product, 558 to check, of 4,268 in stock.

- **Meesho tab = Meesho WITHOUT OMS Guru** (owner 23 Dec 2026, "start this setup as Meesho on side menu"): console tab "Meesho" (`data-tab meeshodirect`,
  `console/meesho-direct.js`, loader block at the END of `refund-tab.js` - keep it; Ship group in premium-theme.js GROUPS; `?tab=meeshodirect` opens it; `?tab=meesho` opened Easy Ship when checked 26 Dec 2026).
  Meesho blocks cloud servers (Akamai "Access Denied" from GitHub runners), so `meesho-panel.js` (workflow `meesho-panel.yml`) runs on the OFFICE
  WINDOWS PC = self-hosted runner DESKTOP-7C3H54H (C:\aikm-runner\actions-runner, labels self-hosted/Windows/X64, `shell: cmd` - PowerShell scripts
  are blocked there), logged-in browser profile C:\aikm-robot\meesho-<acct> (visible window - Meesho treats headless as signed out).
  Modes: login / check (read-only) / inventory (read-only) / process (accept pending, LIMIT 0 = all, download labels). Status ONE main doc
  `aikm_admin/meeshoDirect` {a:{<acct>:{live, check, run, login}}}; merged label PDF = `labelFiles/meesho_<run>_<i>` (same pieces as ProShip, 2 days).
  ACCOUNTS (owner 23 Dec 2026, "deploy all other accounts"): tab select "Account" + "+ Add Meesho account" (name -> key in meeshoDirect.accts{key:name},
  then a login run); each account = own profile folder + supplier code read from the panel address after sign-in (`setBase()`; Noworry = 1njbs).
  LABELS (same day, "label download for individual orders and in bulk"): Ready-to-ship rows have a tick box + "Label" button; "Download labels · N ticked"
  -> mode `labels` with ORDERS (max 200) -> re-downloads those labels (downloaded before or not), accepts nothing -> same merged PDF under "Last label download".
  Firebase: ~3-5 writes per run, tab 1 listener only while open. Auto-run NOT switched on (label download not proven yet). Old OMS Guru robot
  `marketplace-pack.yml` still packs Meesho at 11:30 - do not run both on the same orders.
- **LOTS titles open the LOTS page** (owner 23 Dec 2026, "like Metro does"): `console/lots-links.js`, loader block at the end of `console/metro-tab.js`
  (keep it). LOTS Products cards + table and the "Match with LOTS" window. LOTS's page address (`slug`) differs from the name for ~75% of products -
  never build it from the name. `lots-price-sync/sync.js` saves main `aikm_admin/lotsLinks` {gz JSON {code: slug}} on every full run, kept OUT of
  lotsCatalog (egress). No slug = LOTS search by name. A few LOTS pages answer "not found" when signed out of LOTS.
  Firebase: 1 read (~100 KB) per console visit when one of those screens opens, 2 writes/day.
- **Metro details: GST, HSN, barcode** (owner 23 Dec 2026, "fetch more product details like GST percentage"): `details()` in metro-sync.js takes them from the
  SAME product list (`_custom_json.tax.igst/cess/hsn`, `external_ids.EANs`, attributes pack-size / shelf-life / food-type, country) - 0 extra Metro calls or
  Firebase ops, page record ~+90 KB. New products get them on the daily FULL run. metroCatalog row [14..21] = gst, cess, hsn, barcodes "a,b", pack, shelf
  months, v|n, country. metro-tab.js: card block, table columns, GST filter, search by barcode / HSN, CSV. metro-compare.js `byBarcode()`: LOTS product
  with the same barcode is suggested first (strong only when pack count, size and MRP agree); still saved only after a person approves.
- **LOTS FIRST, Metro = reference only** (owner 23 Dec 2026, "Metro data is not reliable, keep on priority LOTS"; replaces the older "Metro cheapest"
  rules above): metro-compare.js `cmp()` picks only between LOTS-GN and LOTS-62 ("Buy from ..."), columns LOTS-GN / LOTS-62 / Metro (grey); a lower Metro
  price is only a note "Metro shows Rs x less. Confirm first."; never colour Metro as the winner. metro-map.js: `pbPrepped()` leaves Metro out, so the
  mapping search and Auto map rank LOTS + purchase bills only; Metro's best 3 are added below them. Never let Metro outrank LOTS. 0 Firebase.
- **Metro daily changes like LOTS** (owner 24 Dec 2026, "daily price change update like LOTS and stock update, price up & down"): metro-sync.js saves per product
  `v` [o out | b back | u +50 | d -50, from, to, when] (metroCatalog row [22]) next to the price move w / t; every product whose price moved or that vanished is
  asked a SECOND time a minute later (`suspects()`) - only confirmed changes are saved. metro-tab.js tiles: Price up / down 24h, Stock alerts 24h (out / back / +-50
  chips), New 7 days; up / down lists sort by biggest change; CSV has old price, change %, stock alert. STARTER: GitHub's timer ran only 2 of 4 times, so
  `spapi-sync.yml` (Praso, started by cron-job.org) starts metro-sync when its last run is 4.5+ h old, 7 AM-10 PM IST - keep that step. 0 extra Firebase per run.
- **Same barcode = matched by itself + "Lowest on Metro" box** (owner 24 Dec 2026): replaces "links are made ONLY by a person" for barcodes. metro-compare.js
  `autoMap()` works the link out live from Metro barcodes vs lotsVendor `barcode` (NOT saved; a saved link in metroLotsMap.m wins, "Remove" writes `no`). Left in
  "Check these" by `barSame()`: barcode on 2+ LOTS products, LOTS price above the Metro MRP or 2x apart from Metro (LOTS "Pk3" with the MRP of one), or MRP differs AND pack / size differs, no common word, or MRP over 40% apart (LOTS box of 12 vs one
  piece, wrong barcodes such as Henko powder = Exo liquid). Name-only suggestions still need a person. Never send `m:{}` in a merge set (wipes all links).
  metro-tab.js tile `lw` = Metro in stock and cheaper than BOTH LOTS stores among matched products, biggest % first; table column "LOTS best". LOTS stays the pick. 0 extra Firebase.
- **Metro: only what the website really sells** (owner 24 Dec 2026, item 491538329 "not getting search but our tool is showing"): the stock feed (`productPrice` by storeId)
  also answers for ~3,165 products metrorrl.com does NOT sell at PIN 201301 (search finds nothing, page "Sold Out"). metro-sync.js `orderable()` reads the website's own list
  (`/ext/catalogueDiscovery/api/search/v1.0/products/`, page_type=cursor + page_id = next_id, 100 per page, ~15 calls; page_no is ignored there; other sizes sit in
  `_custom_json.variants`), `markOnline()` sets `y` (metroCatalog row [23]): 1 = sold at our PIN, 0 = not sold online, null = not known. Listed but sold out / dropped from the
  list = out of stock. List unreadable or incomplete = earlier answers kept. metro-tab.js hides y 0 everywhere (tiles, compare, barcode match) behind "Show not sold online (N)";
  metro-map.js skips them. Check 24 Dec: 15 of 15 products outside the list were not orderable, 6 of 6 inside were. 0 extra Firebase.
- **Metro runs ONCE a day at 11 AM IST** (owner 26 Dec 2026; replaces "4x a day" and the 4.5 h starter above): `metro-sync.yml` has no timer of its own. Step "Start the daily
  11 AM Metro price sync" in `spapi-sync.yml` (Praso, every ~15 min by cron-job.org) starts it with mode full on the first run after 11:00; failed = tried again, max 3 a day - keep
  that step. "Sync Metro now" still works any time. metro-tab.js `day()`: the 24h boxes count back from the last update (23 h), not from the clock.
- **Menu items + tabs open in a NEW browser tab** (owner 26 Dec 2026, picked "every click", Amazon page + Console): `console/new-tab.js`, loader blocks
  `aikmNewTabJs` at the END of `amazon-name-search.js` and `refund-tab.js` (keep them). Real mouse clicks only (e.isTrusted - the tool's own .click() calls stay
  in place): Amazon tab bar `#spapiRtabbar [data-spapi-r]` -> `?nt_tab=<r>`, header/side-menu group buttons `.smn-p button[id]` -> `?nt_open=<id>` (clicked 2 s
  after the button appears), console `.tabbtn[data-tab]` -> `?nt_tab=<tab>`; #account hash kept; the active tab is not re-opened; off in AIKM_EMBED / iframes;
  per-browser switch localStorage `aikm_newtab` = "off". CHANGED same day (owner: "new tab takes time to load data again"): normal click = SAME tab; Ctrl / Cmd / Shift + click or middle click = new tab; `aikm_newtab` = "always" = old every-click mode. New menu buttons inside `.smn-p` with an id work automatically. 0 Firebase.
- **Empty toolbar row removed** (owner 26 Dec 2026, "remove this blank space" on Orders): block "Empty toolbar row removed" at the end of `amazon-name-search.js`
  (keep it). A `.ap-tools` row whose only visible item is `.ap-count` (search moved to the top) gets class `ap-onlycnt` (hidden); the count text shows at the
  right end of `#spapiRtabbar` (`#apTabCnt`, top menu) or as a slim `.ap-slimcnt` line (side menu). Rows with buttons/filters unchanged. 0 Firebase.
- **Easy menu words + wide search** (owner 26 Dec 2026, "search wider, not cropping on small screen; menu compact + easy for 12th-pass staff"): block
  "EASY MENU WORDS + WIDE SEARCH" at the end of `amazon-name-search.js` (keep it). NAMES map renames header buttons by id (Add product, New product,
  Min. qty file, Check seller, Allowed brands, Wrong cost, Loss items, Match products, No sale 15 days, Price tips, Price raised, Robot work) + one-line
  tooltips; trailing counts kept; group titles ADD / FIX / PRICE. `.ap-act-in` wraps; `.ap-tsearch` small again (owner 26 Dec 2026 later: flex 0 1 240px, 190-260 px; wraps only if no room). #baOpen (Allowed brands) hidden from the menu (owner 26 Dec 2026).
  Also keeps `#apTabCnt` as the last item of the tab bar. API errors pill `#ahPill` lives in the TOP row inside `.ap-sync` (top menu; back in `.ap-act-in` in side-menu mode) - the Premium header menu block leaves it there. Wrap/search rules use doubled class names to beat aikmBbpCss's nowrap. New header button -> add it to MENUS (SIMPLE HEADER MENUS) AND to NAMES here. 0 Firebase.
- **Today's plan** (owner 26 Dec 2026, "make a tool for this, easily understandable, less human intervention"): robot `tools/growth-plan.js` + `growth-plan.yml`
  (started 3x a day - 7 AM / 1 PM / 7 PM IST - by a step in `spapi-sync.yml`, keep it) -> ONE doc SP-API `spapiSnapshots/growthPlan` {j, at}; screen
  `console/growth-plan.js` (loader block `aikmGrowthPlanJs` in `amazon-name-search.js`, button #gpOpen, group "Today" in MENUS + NAMES). Up to 10 actions over all
  5 accounts, one account per ASIN: relist / cut (keeps >= Rs 15, max 15%) / test (no Buy Box for any seller: small cut keeping >= Rs 20) / raise (Buy Box held alone,
  max 5%) / loss / undo (7 days after a change that earned less). "Needs you" = supplier rates, no cost, stop selling; "Sales falling" = top 20, only proven reasons.
  Approve -> spapiPriceUpdates (source todays-plan) / spapiAddAsin (source dash-relist). Marks + settings main `aikm_admin/growthPlan` {done, extra (packing + return
  Rs per order), auto}. auto = robot does relist / undo / loss / cuts <= 5% itself, max 10 a day; OFF unless the OWNER switches it on in the screen - never set it in code.
  `profitAt()` counts the dearer of Easy Ship and self-ship for the accounts that use both. Logs print counts only (public repo). Pure `plan()` = testable without Firebase.
  Firebase: ~30 reads + 1-2 writes per run (~90 reads/day, pricing chunks cached); page 2 reads per load, 1-2 writes per approval.
- **Competitor sales ESTIMATE** (owner 26 Dec 2026, "show sale amount of my competitor sellers daily"): Amazon has NO API for another seller's sales,
  so `comp-sales.js` (called right after syncCompetitivePricing, FULL runs = every 2 h, env COMP_SALES=off stops it) ESTIMATES them on products we also list:
  Buy Box share per seller per ASIN from this run's offers (shared Buy Box split) x demand per ASIN (our units/day ÷ our Buy Box share EMA where we hold it
  >= 30% and sold >= 3 in 14 d; else Amazon Best Seller Rank from searchCatalogItems salesRanks, once a day per ASIN, max 40 calls/run, converted with a
  log-log curve fitted on those ASINs per display group, default 1500 x rank^-0.6) x their landed price. Robot memory SP-API `<acct>_compObs` {d, o today's
  obs, r ranks, e EMA}; page doc `<acct>_compSales` {days JSON {day:{seller:[units, revenue, products]}} 30 days / top 300, det JSON {seller:[[asin,u,rev,
  share%, S|R|D, price]]} today top 200 x 60, fit, at}. Shown in the Competitor sellers window (`competitor-sellers.js`): KPI "Their est. sales today",
  columns Est. sales today + 7-day avg / day with ▲▼ % (default sort), per-product "Est. sales today", CSV columns, yellow "estimate, not Amazon's real
  figure" note. Firebase: robot 2 reads + 2 writes per full run (~120 + 120/day SP-API, 5 accounts); page 1 read per account per 10 min while open.
- **Seller ASINs: My status + Delete** (owner 26 Dec 2026, "status like Listed, Can't source, Check with vendor, also delete option, store in memory"): every row
  of the Seller ASINs window has a "Set status" dropdown + 🗑 Delete under the product (`stHtml()` in seller-asins.js); ticked rows: "Status for ticked…" +
  "🗑 Delete · N" (confirm). Chips "MY STATUS": No status yet / Listed / Check with vendor / Can't source / Deleted (deleted rows are hidden from every other view;
  ↺ Restore brings them back). Saved per ASIN for ALL sellers and brands in ONE main doc `aikm_admin/sellerAsinMarks` {s:{ASIN:{st listed|vendor|nosrc|del, at, by}}};
  coloured left edge per status, Excel column "My status". Firebase: 1 read per window open (5 min cache), 1 write per change.
- **0 offers = OUR offer hidden, relist it** (owner 26 Dec 2026, "not blocked by Amazon - just relisting will work"; replaces the 7 Dec "Amazon-blocked
  products are never relisted" rule): live offerscheck 26 Dec - Parle Monaco B07HZKRCLD + Maggi Coconut Milk B09QM9SX6M answered NoBuyableOffers, 0 offers,
  we were the only seller and in stock. The relist robot now takes in-stock self-ship listings with NO_BUYABLE + no offers (`nbAll`, max 10 per run, outside the
  30% breaker, not when another of our accounts sells it) as not selling. Guards kept: getListingsRestrictions (brand/category approval -> 'blocked'), 2 relists
  per ASIN per week (then "check Seller Central"). Env RELIST_NOBUY=off = old behaviour. Page: Buy Box column shows "Not selling · in stock" / "Out of stock"
  (no more "Amazon blocked · no seller") and they COUNT in the Not selling KPI again; Add product chips / dashboard Sales stopped say "No live offer".
- **Orders: Order date first + own search in Orders / Inventory** (owner 26 Dec 2026, "add order date in first column, and search button in order,
  inventory"): block "Orders: Order date FIRST + search box" at the end of `amazon-name-search.js` (keep it). A MutationObserver on #spapiOrdersTable
  moves the header cell th[data-cm-k=date] and the same cell of every row (same cell count, marked data-dm) to the FRONT after each redraw - it runs AFTER
  order-fees.js inserted its fee cells (that code finds cells by ORDER_COLS index, so never reorder ORDER_COLS itself). Orders + Inventory toolbars show
  their own .ap-search again (style #aikmOrdSearchCss; the Empty-toolbar block treats that search as a real control so the row is no longer hidden).
  Top search still types into it. 0 Firebase.
- **Search in the tab bar** (owner 26 Dec 2026, "move search option here"): block "SEARCH IN THE TAB BAR" at the end of `amazon-name-search.js` (keep it) MOVES the one
  search box #apTopQ (.ap-tsearch) into #spapiRtabbar (class `ap-tabsrch`, CSS order:99 = far right after the count; never re-move it by DOM order - the count block
  moves #apTabCnt last). Side menu mode: back in `.ap-act-in`. Orders / Inventory toolbars no longer show their own search (replaces that part of the 26 Dec Orders block). 0 Firebase.
  SIDE MENU FIX (owner 26 Dec 2026): EASY MENU's `flex:0 1 240px` (doubled classes) became the search box HEIGHT in the column side menu (~380 px tall box);
  the same block now forces flex:none / 38 px / full width under `html body.aks-on` with tripled classes.
- **Simple stock control - LIVE SCREEN since 27 Dec 2026** (owner "inventory too complicated, clean it up" -> "yes"): the control shows for EVERY browser (on() = true; ?stockctl=0 = old screen in that browser only). Inventory tab = 2 views: "Stock · one row per product" (the ONLY place to change stock: Auto / Live / Stop / + Link) and "Listings · price, MRP, GST" (stock column read-only tag + "Change in Stock view", which opens the Stock view searched to that ASIN). Hidden: Qty/Set box (.sq-wrap), "+ Vendor has stock" pill, Central inventory tab (Owner check button). Stop still only SAVES until stopLive (auto go-live when all linked). Earlier history: (owner 26-27 Dec 2026, "inventory too hard for employees"; "deploy but don't make it live until my
  confirmation"): `console/stock-control.js` (loader block `aikmStockCtlJs` after the vendor-stock loader in `amazon-name-search.js` - keep it). One choice per
  ASIN in every Inventory row: Auto (LOTS decides; Sasta = higher of LOTS-GN / LOTS-62) · Always live (= vendorStock `s`, 50 on all accounts - already live) ·
  Stop selling (vendorStock `x.<ASIN>`) · Not linked (Map to LOTS button). LOOK (owner 27 Dec 2026): "Stock mode" segmented control Auto / Live / Stop (green / blue / red, chosen = solid), unmapped rows show "+ Link" in the Auto slot (opens mapping); while it shows (html.sc-on) the Amazon stock column is widened to 13%. PRODUCT-WIDE (owner 27 Dec 2026, "same product has several ASINs"): ASINs whose saved mapping has the same LOTS code (single/pack) or the same vendor item = ONE product (`keyRec`/`groupAsins`); a choice writes s/x for ALL of them (combos + unlinked stay per ASIN); stateOf = group state. View switch "One row per product" (default, localStorage `aikm_sc_view`) | "Per listing": #scGrp = listings of all 5 accounts from main listingIndex x5 (5 reads per open, cached 5 min; FBA left out), grouped, ASIN lines with Pack of N + stock per account, chips count products, top search filters, 100 rows + Show more; the table is hidden (html.sc-grp). OWNER CHECK (owner 27 Dec 2026): while stock control shows, the Central inventory tab (#invTab) is hidden and opened only by the dashed "Owner check · Central inventory" button in #scBar (it stays the robot's engine). New ASINs linked later do NOT inherit yet - add a robot-side product mark at go-live. Chips All / Auto / Always live / Stopped / Not linked / Vendor mapped with counts.
  SHOWN ONLY after /pages/amazon?stockctl=1 (localStorage `aikm_stockctl`, ?stockctl=0 = off) or when vendorStock.`ctlLive` = true. ROBOT: Stop selling is
  enforced ONLY when vendorStock.`stopLive` = true (loadVendorStock adds x marks with stop:1 -> keepVendorStockLive sets 0 on every account; OOS rule /
  restocks / Central / oms-inventory-push leave them alone). To go live (owner's OK): set vendorStock ctlLive = true + stopLive = true. AUTO GO-LIVE (owner 27 Dec 2026, "when all listings get mapped then make it live"): `map-count.yml` runs daily 03:47 UTC with GO_LIVE=on -> Telegram "N of M still need linking" and, once 0 live self-ship listings are left without a mapping or a Live / Stop mark (and > 100 listings were read), sets ctlLive + stopLive ONCE (liveBy auto-all-mapped). Central inventory push per account and OMS Guru's own stock sync are NOT changed by it. 0 extra robot reads.
  Mapping count: read-only `map-count.yml` (tools/map-count.js, 8 main reads). First count 26 Dec 2026: 2,978 live self-ship listings - 2,021 LOTS-mapped,
  363 vendor-mapped, 594 not mapped (122 of them sold in 30 days, 704 units; Munda 324).
- **Stock counts follow new mappings at once** (owner 27 Dec 2026, "mapped some products but count is not reducing"): stock-control.js groups()
  cached the "one row per product" list on a stamp that only changed when kidx() ran, so Not linked / Auto counts stayed old. `mapSig()` (number of
  saved mappings + newest savedAt, re-checked every 3 s) is now part of the groups + kidx cache key. 0 Firebase.
- **Name links are NOT shown as linked** (owner 27 Dec 2026): products matched to LOTS only BY NAME (Order Mapper / order scanner, masterMapping)
  stay "Not linked" on the stock screen. Two tries were removed the same night: saving them as ASIN mappings, then showing them as linked -
  owner: "that mapping is wrong, it does not count combo and pack of". A name link has no pack size / combo parts; only a saved ASIN mapping
  (mapping window: Pack of N, Split LOTS pack, Combo) counts. Do not bring either back without the owner.
- **Mapping window vendor list** (owner 27 Dec 2026, "vendor name search, alphabets ascending, premium"): block "VENDOR LIST: search + A-Z + premium look" at the END of `amazon-name-search.js` (keep it) wraps the page's renderVendorList(): spVendors sorted A-Z ignoring "M/S" / dots / case, search box #mmvQ above #mmvList (Enter = pick the first shown, Esc = clear), 2-column chip grid with bill count. WIDER window (owner 27 Dec 2026): same style makes #spapiMatchModal .mm-wide 97vw (max 1880 px) x 95vh, columns 1.6fr / 460px+. 0 Firebase.
- **Auto map everywhere - OFF until the owner confirms** (owner 27 Dec 2026 "don't make any feature live"; env AUTO_MAP_MORE=on switches (1) + (2) on; old exact ASIN / barcode auto-map unchanged) (owner 27 Dec 2026, "deploy auto map if it happens anywhere - order scanner, relisting, new listing creation"): mapping is per ASIN,
  so relisted SKUs keep their mapping. (1) Add ASIN: the page sends `lotsCode` + `lotsPk` for products picked in the LOTS name search; applyAddAsinRequests
  saves the ASIN -> LOTS mapping after listing when the ASIN has none (source `auto-addasin`, 1 write). (2) autoMapExact (full runs) also maps by names
  staff confirmed in the Order Mapper / order scanner (masterMapping name map, LOTS only, no packs; source `auto-namemap`). (3) New listing already maps
  (source `new-listing`). Never overwrites a saved mapping.
- **Sales rank + newest listing first** (owner 27 Dec 2026, "deploy latest listing to be shown on top, also show sales rank in listing"): robot
  `syncSalesRanks()` (spapi-sync.js, after syncAmazonBrands, FULL runs) reads Amazon Best Seller Rank (searchCatalogItems salesRanks, each ASIN
  once per IST day, max RANK_CALLS 40 calls = 800 ASINs per run) -> SP-API `spapiSnapshots/<acct>_ranks` {r: JSON {asin:[main rank, main category,
  sub rank, sub category, day]}}. Env RANK_SYNC=off stops it. Page: block "Sales rank + newest listing first" at the end of amazon-name-search.js
  (keep it) wraps cmApply for "inventory": no column sort chosen = newest openDate first (a column sort still wins); blue "RANK #1,234 in <category>
  · #12 in <sub-category>" line under each Listings row; window.aikmRankOf / aikmRankHtml shared with stock-control.js, whose "one row per product"
  view now sorts by the product's newest listing date (listingIndex nx od) and shows the rank next to each ASIN ("newest listed" in the meta line).
  Firebase: robot +1 SP-API read + <=1 write per full run; page 1 SP-API read per account per 10 min (5 on the product view).
- **Minimum profit Rs 10 per order** (owner 28 Dec 2026, "change profit to 10rs per order for all orders"; picked "Minimum only", Self-Ship stays Rs 40):
  the minimum rule is now Rs 10 OR 10% of the order value (whichever is lower), was Rs 15. Changed: spapi-sync.js FLOOR_RS (price robot, Buy Box cuts,
  relist / Add ASIN profit check, listingIndex safe price `f`), amazon-name-search.js Add ASIN check (RULE + minAt x2), bulk-price.js, loss-tab.js,
  loss-alerts.js, tools/bb-lost.js + bb-win.js defaults, tools/growth-plan.js MIN, tools/loss-raise.js Easy Ship / other limit (self-ship 40 kept),
  and the on-screen texts. NOT changed: target Rs 20 (TARGET_PROFIT, t price), Self-Ship "On hold" Rs 40 (aikm_loss_above), Meesho % rules.
  Older notes in this file that say "Rs 15" describe the rule before this date.
- **Live = typed quantity** (owner 29 Dec 2026, "option to mention quantity that we make it live"): in the Stock view, Live (and "Live · N" again /
  "change qty") asks for a quantity 1-999 (askQty in stock-control.js) -> main vendorStock s.<ASIN> {at, by, q} for every ASIN of the product.
  Robot keepVendorStockLive(): target = mark q (else VENDOR_KEEP_QTY 50); tops up when Amazon stock < min(5, q), and applies a quantity typed after
  the listing's last push once even when stock is above that (mark.at > lastStockPush.at). Marks without q (old "+ Vendor has stock") stay 50. 0 extra Firebase.

- **Stock view ASINs clickable** (owner 29 Dec 2026, "ASIN is not clickable"): in stock-control.js "one row per product" each ASIN is a link to
  amazon.in/dp/<ASIN> (new tab) + a ⧉ copy button (data-sgcp). 0 Firebase.
- **Vendor-mapped rows say so** (owner 29 Dec 2026, Sensodyne mouthwash mapped to a vendor "showing LOTS"): the Stock view's first button on a
  vendor-mapped product said "LOTS" (= link to LOTS instead). Now "✓ Vendor" (click = change mapping) + "Mapped to <vendor>" in the line and meta.
- **Live quantity = SHARED STOCK** (owner 29 Dec 2026, "inventory should be deducted from this available quantity, we have this quantity only";
  replaces the top-up rule of "Live = typed quantity"): a Live mark with q is the product's real stock for ALL accounts. Marks now carry g (product id =
  first ASIN of the group, sorted) + pk (pack size); the page adds them once to older marks (fillGroups). keepVendorStockLive(): each account saves
  units sold (orders since mark.at, not cancelled / FBA) in main vendorStock u.<acct> = {ASIN:[units, mark at]} (update only when changed, <= ~1 write
  per run); left = q - sum(units x pk) of the group on all accounts; every self-ship listing = floor(left / pk), 0 when sold out. New qty typed = new
  stock (new at -> count restarts). Marks without q keep the old 50 top-up. Stock view shows "Live · <left>" + "N left of Q · S sold".
  Accounts sync ~every 15 min, so a sale shows on the OTHER accounts within ~15 min (small oversell risk on the last pieces).
- **Old Live marks get deduction** (owner 31 Dec 2026, "deploy inventory deduction where we have entered quantity"; Keo Karpin showed
  "Always 50", Munda 153 / 0): stock-control.js fillGroups() turns every Live mark WITHOUT q into shared stock q 50 counted from NOW (at = now,
  same stamp for the product's ASINs, g + pk, conv "old-mark") once, 4 s after an Amazon page load. Never count from the old mark date (would zero it).
- **Removed from LOTS** (owner 1 Jan 2027, approved "Yes, publish the removed-from-LOTS fix"): a mapped LOTS code missing from the catalogue was skipped,
  so its listings kept old stock. lots-price-sync sets `lotsCatalog.complete` (every category loaded); spapi-sync `lotsGoneCodes()` counts a mapped code as
  removed only when missing from a COMPLETE catalogue on 2 saves 12 h+ apart (memory `gone` in .cache/lots-catalog.json) -> runStockGuard treats it as LOTS
  stock 0 (reason "LOTS no longer sells this product"); Live / Stop / hold / vendor win, same 60% breaker. stock-control.js: code not in lotsVendor.products
  (3,000+ loaded) = red "Removed from LOTS · link again", state Not linked, "+ Link". 0 Firebase.
- **Low stock pop-up** (owner 29 Dec 2026, "pop up notification when inventory goes below 5"): robot `lowStockRows()` in `publishListingIndex()` (spapi-sync.js,
  every run) = self-ship ASINs with Amazon stock 1-4, or 0 if sold in 30 days ("Stop selling" ones left out; max 400 per account) -> main `aikm_admin/lowStock`
  {a:{<acct>: JSON [[asin, qty, sku, since, u7, u30, title]]}} + the same string in `listingIndex/<acct>.lw` (its memory). Page `console/low-stock.js`
  (loader block `aikmLowStockJs` in amazon-name-search.js - keep it): card bottom-right for products that went low since "Got it" on that computer
  (localStorage `aikm_low_seen`), header button "Low stock · N" (#lsOpen, FIX group) = full list, "Change stock" opens the Stock view on that ASIN.
  Firebase: robot 0 extra reads, <= 1 write per run (~250-450/day main); page 1 read per open + 1 per 10 min while the tab is visible.
- **Purchase cost on Competitor Pricing** (owner 29 Dec 2026, "deploy here purchase cost as well"): price-edit.js paint() adds "Purchase cost ₹c · MRP ₹m"
  (listingIndex c / m of the listing, packs included) under the LOTS match column; "No purchase cost · map product" in red when c is missing. 0 extra Firebase.

- **RTO by courier** (owner 31 Dec 2026, "how many shipments get RTO delivered from Amazon shipping, Xpressbees, Delhivery" + "also Amazon Easy Ship"):
  button "RTO by courier" (#rcOpen) in Shipment Tracking next to Delayed shipments, `console/rto-courier.js`, loader block `aikmRtoCourierJs` at the end of
  `console/proship-tab.js` (keep it). Per courier: picked up / delivered / RTO on the way / RTO delivered / RTO % (finished parcels only) / days to come back /
  RTO charges / "Not accepted here" (RTO delivered 2+ days ago with no OMS return, RTO Check or Scan returns record). 30/60/90 days, account, ProShip / Lorrigo / Easy Ship.
  proshipIndex keeps finished parcels only 15 days, so NEVER count RTO delivered from it. Data = ONE gzip doc main `aikm_admin/rtoReport` made by proship.js mode
  `rtoreport` (own workflow `rto-report.yml`, own queue, input dry=on = check only; rules in `rto-report.js`): ProShip order list by booking day + Lorrigo list,
  Easy Ship from main `aikm_admin/rtoSrc_<acct>` (gzip, order ids + status only) written by spapi-sync.js `writeRtoSource()` on FULL runs. Started after 8 AM and
  4 PM IST by a step in `spapi-sync.yml` (keep it) + the Refresh button. Easy Ship RTO charge is not known ("-"). First run 31 Dec 2026: 10,770 courier parcels
  since 13 Nov, 333 RTO delivered. Firebase: report 9 main + 1 OMS read + 1 write per run (~2 MB download), sync ~60 writes/day (main), page 1 read per open (10 min cache).
  EASY SHIP STATUS CATCH-UP (same day): `esSt` is saved only since 8 Dec 2026, so older orders had none (Praso 1,044, Vishal 1,001). `refreshEasyShip()` in spapi-sync.js
  (FULL runs, max 6 getOrders calls = 300 orders) fills them and re-checks open / returning ones every 2 days (`esChk` on the order, snapshot only, 0 extra reads).
  Until then code `U` = left out, and the screen shows "N Easy Ship orders are not counted yet".
  BY DATE + YESTERDAY POP-UP (owner 31 Dec 2026, "date wise like yesterday delivered, pop-up yesterday these shipments delivered"): switch "By courier | By date" in the
  window; rtoReport also holds `days` [end day, acc, courier, via, delivered to buyer, RTO delivered] and `del` (parcels delivered to buyers, last 7 days). End day = courier's
  last scan (Easy Ship: Amazon LastUpdateDate, esAt). Card `#rcCard` on the console once a day per computer after that day's report (localStorage `aikm_rto_day`);
  until "Got it" 1 read per console load / 30 min. 0 extra robot reads / writes.
  DATES CHECKED 31 Dec 2026 (rto-report.yml input mode=rtodates, read-only): 342 RTO delivered on 30 Dec is REAL - Amazon hands RTO back in bulk drops (4, 11, 30 Dec; ProShip scans
  and Easy Ship agree). RTO day = FIRST "RTO Delivered" scan (`rtoBack()`), not the later "RETURN Accepted".
  EASY SHIP TRACKING IDS (owner 31 Dec 2026, "tracking IDs not visible"): Amazon's API gives none; `saveOmsAwb()` in sync.js (OMS archive run, 2x a day) saves main
  `aikm_admin/omsAwb` {gz {orderId:[AWB, order day]}} (no Sasta, 100 days), read by mode rtoreport. "Not in OMS" = OMS has none. The new ATS return label number (515...) is NOT in any API.
  Firebase main: ~2 reads + 2 writes/day + 1 read per report. All styles in rto-courier.js get !important at the end (console styles every <button> with !important).
  DELIVERED TIME + LAST LOCATION (owner 31 Dec 2026): rows / del carry [10] "HH:MM" IST and [11] place = newest scan with a place (ProShip currentLocation, Lorrigo event location). Easy Ship:
  time = Amazon LastUpdateDate (rtoSrc es row [4]), no place in any API -> "Track on Amazon" (copies the ID, opens track.amazon.in). Column "Courier status"; not accepted within 2 days = "Not scanned yet".
  COLUMN FILTERS + AGGREGATOR (owner 31 Dec 2026): column "Aggregator" (ProShip (Prozo) / Lorrigo / Easy Ship) and a filter drop-down under each heading (`COLS`, state `F`): list, Copy AWBs
  and Download only; cleared when a button / date / account above changes. New list column = add it to COLS and keep the nth-child numbers of the right-aligned columns right. 0 Firebase.
  SIDE MENU TAB "ATS RTO" (owner 31 Dec 2026, "deploy with name ATS RTO in left side menu, below RTO Check"): `mount()` in rto-courier.js adds tab `atsrto` (`?tab=atsrto`; Ship group in premium-theme.js
  GROUPS, after rto). ONE window element #rcModal: class `pg` = inside #tab-atsrto, else the pop-up (button in Shipment Tracking, renamed ATS RTO too). Shows ALL couriers, not only ATS. 0 extra Firebase.
  DELIVERED ON = TYPED (owner 31 Dec 2026, "option to paste time manually instead of selecting"): COLS type "typed" = text box (`readTime` / `timeOk`): 10:57 PM, 10 PM (whole hour), 6 PM to 11 PM, 22:57,
  30 Dec, 30 Dec 10:57 PM; the times in the list are only suggestions (datalist). Do not bring back the fixed "Before 12 PM / After 4 PM" choices. 0 Firebase.
  ACCEPTED IN OMS, LIVE (owner 31 Dec 2026, "accepted too many shipments in OMS in the last 1-2 hours, not showing accepted here"): the report + the archive (orders older than 15 days) ran only 2x a day.
  Now sync.js: `freshExport()` waits for the NEW export file by its download number (~10 s; the page shows the PREVIOUS export first - before this the live sync was one run behind) and skips PDFs / other
  exports; every 30 min (7 AM - midnight) `returnsMain()` also reads the orders of day 15-60 (3 windows, ~1 min) -> omsReturnStatus + omsReturnLog + new small doc main `aikm_admin/omsAccepted`
  {m JSON {orderId: day}, at} (14 days). Page reads it on open + every 5 min on screen (`loadAcc`), button "Check OMS now" = workflow `oms-returns.yml` (mode check = read-only counts).
  OMS's "Return Delivered Date" filter is EMPTY for most RTOs - never use it alone. Never save an export as live orders without the date checks in main(). Never print OMS page content to the logs (public repo).
  Firebase (main): ~+200 reads + ~200 small writes/day; page 1 read per open + 1 per 5 min.
  LABEL NAMES (owner 31 Dec 2026, "not scanned yet, no record - is both same"): column "In our warehouse" = Accepted / "Pending (under 2 days)" (was "Not scanned yet") /
  "Missing (2+ days)" (was "No record"; also when the courier gave no return date). Rule unchanged (`missing()`, WAIT 2 days). 0 Firebase.
  FULL SCREEN + SIMPLE FOR STAFF (owner 31 Dec 2026, "make this screen full screen, more premium and easy to operate for all our employees"): the screen has 3 views in the navy bar (S.m):
  p = Parcels (opens first), c = By courier, d = By date (tables only; a blue number opens Parcels with that courier / date). Parcels = 5 boxes (S.v: miss / pend / acc / back / way; with a day
  chosen the last one is del) + steps line + ONE list. `state(r)` = the one status of a parcel, `scope()` = date / period / account / courier filters, `counts()` = numbers in the boxes.
  Search looks at EVERY parcel (all dates, accounts, boxes). COLS row = [filter key, heading, value, kind, cell, right-aligned] - a new column needs only a row there. "Courier status" column removed (the box
  says it); column "In our warehouse" is now "Status". `fit()` sets --rcH so the card fills the window and the list scrolls inside with fixed headings; phones scroll the page. Header buttons:
  "Update courier status" (was Refresh, 10 min) and "Check OMS now" (2 min). 0 extra Firebase.
  8 AM + 9 PM, ORDER VALUE, AWB STATUS (owner 31 Dec 2026, "add for 9 PM and skip for 4 PM, also add order value amount, AWB status as per courier"): the report starts after 8 AM and after 9 PM IST (step in
  `spapi-sync.yml`; the older "8 AM and 4 PM" above is history). rows / del carry [12] order value in Rs (Amazon order total, else item prices; spapi-sync writeRtoSource `ea` / `sa` = same order as es / ss, FULL
  runs) and [13] the courier's own status word (ProShip orderStatus, Lorrigo status, Easy Ship EasyShipShipmentStatus; `word()` on the page makes it plain English). Never save scan remarks here (may hold names).
  FILTER BAR FILLED (owner 1 Jan 2027, "fill that menu bar with colour, more premium"): .rc-f = navy-to-slate band joined under the header (gold bottom line), gold label,
  white boxes, chips light-on-navy, selected chip gold. CSS only, 0 Firebase.
  List line shows the total order value of the parcels in the list (each order counted once). 0 extra Firebase reads / writes, rtoSrc docs a little bigger (dropped to ids only above 950 KB).
  HEADING MENUS (owner 1 Jan 2027, "make this more premium like big brands SaaS software"): the second heading row of drop-downs is gone. ONE heading line (`headCell`); a click opens the panel `#rcPop`
  (on document.body, own CSS prefix P) with Sort + tick boxes (several values, counts, search box when 8+) or the typed time box (Delivered on; same `readTime` / `timeOk`). F[key] = ARRAY of values (typed = text),
  S.so = [key, 1 | -1] (also used for Copy AWBs / Download). Active filters = chips above the list (`chips()`). COLS row [3] "id" = sort only, [6] = sort value. `quiet`: drawList restores the sideways
  scroll, which must not close the open panel. 0 Firebase.
  TODAY VIEW (owner 1 Jan 2027, "can we track how many shipments will be RTO delivered today, from which account"): 4th button "Today" in the navy bar (S.m "t", `drawToday`) = 5 boxes + table per account:
  Coming today / In Noida, any day / Came back today / Still on the way / Easy Ship returning (Amazon gives no date). A number opens Parcels with that account + column "Expected" (`EXC`, shown only on the
  "RTO on the way" list). Rule `exp()`: out-for-delivery-for-RTO scan TODAY and courier NOT Amazon Shipping = today; any such scan or last place Noida = hub. Measured on 342 past returns (rto-report.yml mode
  rtosoon, read-only): Xpressbees / Delhivery same day 84 of 88; ATS only 35 of 254 and 11 of 251 within 48 h of reaching Noida (bulk drops) - never call an ATS parcel "today".
  Live data: proship.js `writeRtoToday()` in every 30-min sync -> main `aikm_admin/rtoToday` {j JSON {awb: [order, acct, courier, via, booked ms, W|B, ms, ofd ms, hub 1, status]}, at}; page `useLive()` puts it over the
  2x-a-day report (new returns, parcels back since, latest scan). rows [14] ofd ms, [15] hub. Firebase main: ~48 reads + 48 writes/day (14 KB doc), page +1 read per open and per 5 min on screen.
  COURIER NAME "ATS - SELF SHIP" (owner 1 Jan 2027; was "3rd Party" for a few minutes): on the ATS RTO screen Amazon Shipping (ATS) is SHOWN as "ATS - SELF SHIP" (`ATSN` in rto-courier.js, swapped when the
  report loads). The report and robots keep the old name; the "never today" rule and Track on Amazon button use ATSN. Menu name ATS RTO, Amazon Easy Ship and other screens not changed. 0 Firebase.
  DARK HEADING ROW (owner 1 Jan 2027, "change this menu option in dark colour"): every table heading on ATS RTO = navy #16294A, light text, gold bottom line; a heading with an active filter = gold. CSS only, 0 Firebase.
  COMPACT BY DATE (owner 1 Jan 2027, "make this compact, too much blank space"): short rows (28 px); from 1,180 px width the dates are shown in 2 tables side by side (`.rc-2`, `part()`). Courier columns = RTO delivered to us.
  RETURN OTP VIEW (owner 1 Jan 2027, "deploy return OTP that we need to share with delivery boy"): button "Return OTP" in the navy bar (S.m "o", `drawOtp`). Checked first (rto-report.yml mode=otpdiag, field names
  only): ProShip (1,168 rows, 265 returns) and Lorrigo (1,500) give NO OTP; Amazon Shipping has an OTP webhook only for the integrator (ProShip / Lorrigo must ask Amazon for it). The OTP comes by EMAIL
  from no-reply@shipping.amazon.in ("OTP for delivery of packages", valid that day; "Packages delivered with OTP" = handed over) and no-reply@rmo.flipkart.com. `tools/return-otp-mail.gs` = Google Apps Script web app,
  one per Gmail, reads those mails only when asked; answers only a staff sign-in (`staff_()` asks Firestore __staffcheck with the idt that aikm-auth.js adds). Links: main `aikm_admin/otpMail` {links:[{u, at}]}
  (only script.google.com/macros/s/.../exec is accepted). The OTP, agent name and phone are NEVER saved, logged or sent to Telegram. Amazon's mail says: do NOT tell the OTP to the delivery boy, type it on his device
  yourself - keep that line on the screen. Gmail asked every 60 s only while the view is open. Firebase: 1 read per view open, 1 write per link change.
  OTP MAILS IN TRASH (1 Jan 2027): 23-30 Dec OTP mails of prabhat786kushwah@gmail.com were in Trash, unread -> QUERY has in:anywhere; keep it. Old mail text stays only in Gmail.
  COMPACT + PREMIUM (owner 1 Jan 2027, "make this screen more premium, and compact"): CSS block "COMPACT + PREMIUM" in rto-courier.js, only from 901 px width (phones keep the big touch sizes): one-line header,
  slim filter band, the 5 boxes = one strip (notes moved to the tooltip), 32 px rows, every cell vertically centred (`tbody td{vertical-align:middle}` - the console's own top alignment made text and pills uneven),
  52 px space under the list so the Robots pill never covers the last rows. Later size changes go INTO that block. 0 Firebase.
- **Move listing to another account** (owner 1 Jan 2027, "move any ASIN from one account to another, listing deleted from the previous one, pick all details
  from the previous listing"): `console/move-listing.js` (loader block `aikmMoveJs` after the stock-control loader in amazon-name-search.js - keep it): arrow button
  in the last column of every self-ship Inventory row -> pop-up (pick account) -> SP-API spapiAddAsin/<to>_<ASIN> {source 'move', moveFrom {a, sku}, moveFromA,
  wantPrice = old price, mrp, qty = old stock, maxQty from <from>_maxQty}. applyAddAsinRequests on the TARGET lists it (same checks; qty kept as is, 0 stays 0) and
  ONLY after it is live queues main spapiListingDeletions/<from>_<sku> (source 'move'); the old account's robot deletes it. Failed move = nothing deleted.
  Row tag: Moving -> X / Moved to X · deleting here / Move failed (reason). Firebase: page 1 SP-API query per account open, 1 read + 1 write per move; robot +1 write per move.
- **Packing Scan** (owner 2 Jan 2027, "detect which packing boy packed the order, fully automatic, staff notified"): Shopify page `/pages/packing`
  (template `page.packing.liquid`, whole tool in the template, loads aikm-auth.js). One USB scanner per table, all on one PC; each scanner has a PREFIX
  T1- / T2- / T3- (BonKaso 9601D: Add Prefix, 1084 1049|1050|1051 1045, Finish Setting, Output Setting). Prefix -> table -> packer (Packers tab, or badge QR
  `AIKM-PACKER:<name>` scanned at the table = moves that packer, names swap). Once a prefixed scan was seen on a PC, a scan WITHOUT prefix is refused
  (half of two mixed scans) - keep that rule. While NO prefix was seen on a PC: packer = name on that PC's table in the Packers tab (`link()` in paint), badge / tap changes that table (owner 2 Jan 2027, screen said Anoop on Krishna's table). AWB -> order from OMS omsOrders chunks of 7 days (REST, hash first, only changed chunks downloaded).
  Data (main): `aikm_admin/packLog_<YYYYMMDD>_S<table>` {d, s, e:{<AWB>: JSON string {a,p,s,t,o,c,ch,i,m}}} (JSON strings = few index entries; NO buyer fields),
  `packSettings` {packers, tables}, `packAlerts` {chat, sent}.
  Robot `packing-alerts.js` (`packing-alerts.yml`, after the OMS sync, gate = 1 pm / 4 pm / 7:30 pm IST, each sent once): Telegram count per packer +
  Amazon AWBs (OMS omsReadyToConfirm) not scanned in the last 4 days. Quiet on days without scans. Group = any Telegram group with "packing" in its name
  that has the bot (found by getUpdates, saved in packAlerts.chat). Firebase: robot ~45 main reads + 3 writes + 3 OMS reads/day; page per PC ~60 reads per
  open + 1 write per parcel (~600/day) + up to ~50 OMS reads per order refresh (at most every 20 min while scanning).
  REPORT: DELETE / CLEAR / MANIFEST / NOT PICKED UP (owner 2 Jan 2027, "clear the data, delete specific AWB, push to manifest tab, highlight not picked"): all in
  `page.packing.liquid`. Delete per row / ticked / "Clear this list" (shown rows only, Undo until the page is closed). "Add N to manifest" writes main
  `aikm_admin/data/courierScansByAwb/<AWB>` {awb, groupKey, date, scannedAt, src "packing"} (scannedAt must be later than courierState.clearedAt, else the console drops it)
  and marks the packLog entry `mf` = time added. Status per parcel (`state()`): in manifestHistory (Save & Clear) = handed over; courier moved = picked up; handed over on
  an earlier day and still waiting = NOT PICKED UP (red). Courier status: proshipIndex by AWB, Easy Ship rtoSrc_<acct> code P by order id; other couriers have no pickup status.
  Cancel always has the focus in confirm boxes (a stray scan ends with Enter). Never read the whole courierScansByAwb list (1 read per AWB).
  Firebase main: Report open = 1 + pickups of the last 3 days; proshipIndex max every 15 min, rtoSrc every 30 min (only when older parcels are shown); 1 write per AWB added.
  SQUARE CODES SKIPPED (owner 2 Jan 2027, "square barcodes on the ATS label are not for our use"): the 4 Data Matrix codes on an ATS label hold Amazon's routing code
  (SE8rhs0jfl_001_v), never the AWB. Scanner text with "_" that is no known AWB is never saved: "Scan the long barcode" on screen + voice, silent within 2 s of a saved AWB at
  that table. Camera formats have no data_matrix. Scanner setting Data Matrix OFF = QR text ^#SC^1003240 (YHD 96D manual); keep QR ON (packer badges).
  CANCELLED PARCELS (owner 2 Jan 2027, "it is scanning cancelled shipments"): `pack-cancel.js` writes ONE small doc main `aikm_admin/packCancel` {o JSON [AWB] = cancelled in OMS
  (sync.js, every OMS sync), c JSON {AWB: first seen} = cancelled at ProShip / Lorrigo (proship.js mergeIndex; kept 20 days, because a rebooking overwrites the old AWB in proshipIndex)}.
  The page listens to it (`cancelled(a)`): red stop, never saved, NO "Save anyway" (also when the parcel was packed earlier; Report tag Cancelled, left out of Add to manifest).
  AWB not in OMS = orders of 15 days are read again (max once per 5 min), then red "Check this label" + button "Label is correct, save it"; without a fresh order list (60+ min old) it is saved as before.
  Firebase main: sync.js +1 read per run (~150/day), proship.js +1 read per run that changes the index, writes only on change; page 1 read per open + 1 per change. OMS: ~96 reads per re-read.
  FULL-SCREEN LOOK + BIG ALERTS (owner 2 Jan 2027, "more premium like big brands, fill the screen", "screen is far from the packing station"): Scan screen fills the window (height = window - header `--top`):
  navy band (all tables + 3 tables, gold line = table in use), result panel that turns green / yellow / red as a whole, list "Last parcels" (from packLog, 0 extra reads), one bottom row of controls.
  Every scan also covers the whole window (`big()` called by show(); words in `BIG`, `ft` = table of the scan): Scanned 2.5 s, Already scanned 4 s, red ones stay until the SAME table
  scans again or a click; one part per table (`bigs`, key = table, 0 = no table code, 5 s), 2-3 tables at once = split screen. Voice messages queue (max 4). Button "Big alerts: on" = localStorage `aikmPack_big` per PC. New message in show(): add its words to BIG. 0 Firebase.
- **Bulk bar back on Competitor Pricing** (owner 2 Jan 2027, "copy all ASINs in bulk was there earlier"): the Empty-toolbar block hid the whole row because `#bpBar` is display:contents (no size) -> `useful()` now judges a display:contents element by its children. Keep it.
- **Copy ASIN on Competitor Pricing** (owner 2 Jan 2027, "copy option is not visible"): price-edit.js `addCopy()` (own 1.5 s timer - the first try
  lived inside paint() after its listingIndex wait and never showed) puts a gold "⧉ Copy" button AFTER the ASIN link in the product cell (cell found by
  .pcell, not by column number - the table has a tick-box column first); never inside an <a>. Click = clipboard (prompt fallback). 0 Firebase.
  AUTOMATIC MANIFEST (owner 2 Jan 2027, "scanned AWB should be added auto in manifest tab"): flush() writes the packLog entry + `courierScansByAwb/<AWB>` in ONE batch (x.mf = time of upload, always later than
  courierState.clearedAt, which the page listens to); Undo deletes both. Cancelled / Check label parcels are never added; "Label is correct, save it" goes under "Needs courier". The Report button
  "Add N to manifest" stays for older scans. Firebase main: +1 write per parcel (~600/day), +1 read per open + 1 per Save & Clear.
  LIVE REPORT (owner 2 Jan 2027, "auto refresh so that we can check live data of scanned packets"): the open Report updates by itself from the Scan screen's own listener (`live()` -> `gather()` merges st.logs into
  the loaded days `docs`; new rows green 8 s; filters, ticks and scroll stay; waits while text in the list is selected). Tag `#rL` = Live / Not live / Past dates. Save & Clear updates the manifest status at once,
  else `again()` every 30 min while the report is on screen. listen() re-connects every 30 min and moves the report to the new day after midnight. Any code that deletes rows must delete from st.logs AND `docs`.
  Firebase main: 0 reads per scan refresh, ~10 reads per 30 min per open page.
  LOADS NEW VERSIONS BY ITSELF (owner 2 Jan 2027; 40 parcels missed the manifest because the packing PC still ran the old page): `checkV()` fetches the page every 5 min and compares its main script with the
  running one; `pull()` reloads only after 2 min without a scan / key / click (30 min if a red alert, pop-up, camera, ticks, Undo or typed text is open), never with unsent scans or offline, max once per 30 min;
  the open tab is kept (sessionStorage `aikmPack_tab`). A change in CSS / HTML only is NOT noticed - change the script too. 0 Firebase except a normal page open.
  COURIER-WISE HANDOVER (owner 2 Jan 2027, MANIFEST chat): the block "COURIER-WISE HANDOVER" at the end of Shopify `assets/dalbhaat-admin-console.js` (keep it) closes ONE courier: manifestHistory record (`partial`)
  + `courierState.closedAwbs` {awb: time, 10 days} + `printedAt` {courier: time}; clearedAt is NOT changed. The packing Report re-reads the manifest when clearedAt OR closedAwbs changes (`clrK`), not on printedAt.
