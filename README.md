# Seraan Collection v35 — Signature Typography & Icon Polish

A major storefront + operations upgrade for Seraan Collection.


## v35 visual polish

- Replaced all raw directional arrow characters in the customer and admin UI with consistent inline SVG icons.
- Added a shared `UiIcon` component for directional, refresh and search actions.
- Refined typography with a luxury editorial display stack and a cleaner modern body/UI stack, without adding an external font dependency.
- Preserved the v33 catalog, prices, delivery fee, APIs, Neon logic, reviews, checkout behavior and public assets unchanged.

## What v33 adds

### Customer experience
- New cinematic SERAAN entrance animation (shown once per browser session).
- More fluid scroll reveals, floating hero bottle, light sweep, product depth/hover motion and a luxury moving fragrance marquee.
- **Find Your Scent** 4-step recommendation experience that recommends 3 fragrances.
- Expanded fragrance profiles with family, character, Top / Heart / Base notes, longevity, projection, season, occasion and Best For.
- Dedicated SEO-friendly product pages at `/perfumes/<name>` with direct Add to Bag + checkout.
- 40ml remains the recommended size.
- Live stock messaging when inventory tracking is enabled: In Stock / Low Stock / Out of Stock.
- Pakistan checkout now shows an estimated **2–4 working days after dispatch**.
- Optional Cloudflare Turnstile checkout protection with no puzzle CAPTCHA.

### Reviews
- Verified Purchase now requires a matching **delivered** order, not merely any order number.
- Review photos remain supported.
- Visual 5★ to 1★ rating distribution.
- Filter reviews by fragrance and rating.
- Product SEO pages only output AggregateRating / Review structured data when genuine visible reviews actually exist.

### Order automation
- Immediate customer confirmation email when a customer supplies email.
- Customer status emails for Confirmed, Processing, Shipped, Delivered and Cancelled.
- v33 customer confirmation email includes the 2–4 working day delivery estimate.
- Existing owner Gmail alert continues to work.

### Fake-order / abuse protection
- Same-origin server checks.
- Invisible honeypot.
- Pakistani mobile normalization + validation.
- IP order rate limit.
- Phone-number order rate limit.
- 15-minute duplicate-order detection.
- Optional Cloudflare Turnstile server verification.
- Tracked inventory is checked before an order is saved.

### Inventory + profit control
New private page:

`/admin/inventory`

Features:
- Set real unit cost for every 40ml / 50ml bottle.
- Set starting stock for every bottle size.
- Leave stock blank to keep a size untracked while setting up.
- Configure low-stock threshold.
- Confirming an order automatically reduces tracked stock.
- Cancelling a committed order restores tracked stock.
- Checkout blocks quantities that exceed tracked stock.
- Public product modal shows Low Stock / Out of Stock when tracking is active.
- Profit dashboard shows Today Sales, Month Revenue, Delivered Revenue, COGS-aware Gross Profit, Delivery Expense, Top Perfume, Top City and Cancellation Rate.
- Gross profit deliberately stays incomplete until real unit costs are entered rather than inventing business costs.

### SEO / Google
- Dedicated indexable page for all 12 fragrances.
- Individual metadata and canonical URLs.
- Organization structured data retained.
- Product structured data added.
- Breadcrumb structured data added.
- Review / AggregateRating structured data added only from real live review records.
- Sitemap now contains the home page plus all 12 perfume pages.

## Important: fragrance-profile verification
The Top / Heart / Base note descriptions in `lib/catalog.ts` are **editorial scent-profile drafts** created from the current brand positioning and descriptions. Before permanent public launch, compare them with the actual perfume oil/formulation supplied for each Seraan fragrance and adjust any note that differs. The website architecture is complete; the brand should verify the factual fragrance composition.

## Prices in v33
- Atish — 40ml Rs. 2,190 | 50ml Rs. 2,780
- Zaheen — 40ml Rs. 2,140 | 50ml Rs. 2,690
- Bloom — 40ml Rs. 1,890 | 50ml Rs. 2,350
- Jannat — 40ml Rs. 1,690 | 50ml Rs. 2,140
- Wish — 40ml Rs. 1,790 | 50ml Rs. 2,270
- Rooh — 40ml Rs. 1,890 | 50ml Rs. 2,350
- Blush — 40ml Rs. 1,990 | 50ml Rs. 2,500
- Victor — 40ml Rs. 2,050 | 50ml Rs. 2,570
- Ciro — 40ml Rs. 2,040 | 50ml Rs. 2,550
- Atlantis — 40ml Rs. 2,020 | 50ml Rs. 2,530
- Nova — 40ml Rs. 1,890 | 50ml Rs. 2,390
- Vibe — 40ml Rs. 1,990 | 50ml Rs. 2,500

See `VERCEL-SETUP-v33.txt` before deployment and `QA-v33.txt` after deployment.
