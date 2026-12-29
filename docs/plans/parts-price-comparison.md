# Checking a build against a store

[Open Alderwick locally](http://127.0.0.1:5191/?sample=alderwick&buy) · [Screens and actions](../../README.md#prepare-an-order) · [Original supplier study](../sourcing/README.md)

## Store results

**Brick Service** supplies a price through the [official interface](https://welovewhatyoubuild.com/bricks/shop/ai). The [app connector](../../connector/brick-quote.ts) calls only `quote_list` for a price check. It sends part numbers, colors, quantities, line references and country after the user asks for a price. Opening the panel or looking at a replacement sends nothing to Brick Service. Daily prices do not reserve stock.

The [eligibility check](../../src/build/brick-quote.ts) excludes [printed pieces](https://welovewhatyoubuild.com/faq), ambiguous part and color pairs, and mappings that could refer to a different variant. Each returned reference, part, color and quantity must reconcile. Duplicate lines, missing quantities, conflicting replacements, test data or incorrect totals prevent checkout. A proposed alternative never changes the model. Recheck without substitutions to get a usable quote.

**LEGO Pick a Brick** checks the selected destination through the [regional storefront](https://www.lego.com/es-es/pick-and-build/pick-a-brick). The [connector](../../connector/lego-listings.ts) runs a fixed, read-only search with up to 50 element IDs per request. It sends no project, quantities, personal information, cookies or credentials. This uses the storefront’s search interface. LEGO may change or restrict it. The offline guides use manual links and files.

After a Brick Service quote the app checks [the remaining IDs](../images/lego-spain-quote.png). Choosing LEGO first checks the current build’s needs. Previewing a replacement checks its exact ID. The browser caches listings for 15 minutes by region and ID. Results from another destination never carry over. Only the exact element ID and matching design count, including the individual colors grouped under one search result. The app reads each color’s own availability flag. Missing IDs, incomplete results, conflicting responses and failed requests never imply stock. Search cannot confirm quantities or reserve pieces.

Select a warning to isolate affected pieces. The [smaller CSV](../images/lego-spain-pick-a-brick.png) requests the original quantities for the IDs marked available without reported problems. The complete request stays available alongside it. Use one version. If Brick Service prices two of four helmets, the remaining request contains only two. Changing the build invalidates the split. Recheck or explicitly choose the full file.

A user can select [CSV reports](../images/buy-lego-report.png) with explicit **Element ID**, **Quantity** and **Error** columns. The import checks the requested IDs and counts before applying. Select all the relevant files together. A fresh import replaces the prior report for that request. Each report stays in this browser for up to 24 hours, scoped to the project, country and requested quantities. Reported issues take priority over a general listing. An omitted ID gives no evidence about quantities. The parser has been tested with sample files only.

## Comparing the same build

[Desktop](../images/price-compare-spain.png) · [Phone](../images/price-compare-mobile.png) · [Price for a single element](../images/price-helmet.png)

[Compare prices](../images/price-compare-spain.png) checks every needed element at LEGO and requests or reuses a current Brick Service quote. Select a row for the exact quantities, charges, missing pieces and store lists. Opening the comparison never requests checkout. Fresh checks last 15 minutes. A different project can reuse LEGO unit prices for the same region and element. **Refresh prices** renews the checks.

- **LEGO only** uses every exact regional listing marked available with a valid price.
- **LEGO + Brick Service** starts at LEGO and requests a separate quote for eligible gaps.
- **Brick Service + LEGO** starts with all the exact quantities Brick Service priced and checks the remainder at LEGO.
- **Best price** starts with each store’s cheaper line and includes parts only one store can price. The app requests a new quote for the actual Brick Service quantities, including shipping, handling and duties. It also checks alternatives near the LEGO delivery and handling thresholds and the Brick Service small-order threshold. Every distinct basket needs its own price. Identical recent baskets share a check.

The [selection logic](../../src/build/price-plans.ts) favors the most pieces covered and compares only identical sets of elements and quantities at that coverage. It considers the three standard options and a bounded set of additional splits. The result is the lowest verified cost among those checks. Exhaustive search would require a supplier request for every possible basket. If costs cannot be compared reliably the row explains why.

Each color in a grouped result needs its own price in the destination currency. For example, [four silver helmets](../images/price-helmet.png) at €0.47 each contribute €1.88. The [calculation](../../src/build/comparison.ts) excludes unpriced, unmatched, unverified and reported lines from estimated LEGO totals. An out-of-stock item with a valid list price counts only toward a conditional restock estimate. Select a gap to inspect it in the appropriate list. The comparison’s LEGO CSV includes only the priced LEGO quantities for that option. The standard store screen still offers a full request.

Spain estimates assume one standard LEGO order without discounts. [LEGO Spain’s delivery and handling rates](https://www.lego.com/es-es/page/shipping-handling) include €5.95 delivery below [€55](https://www.lego.com/es-es/page/free-delivery) and €6 handling below €12. Charges are calculated separately for the currently listed pieces and the full request. Other destinations and requests spanning multiple LEGO files show amounts before LEGO delivery and fees. The app keeps different currencies separate and withholds savings when delivery charges are unknown.

## Spain price check on 29 December 2026

The original Alderwick model uses 2,500 pieces across 184 element IDs with no owned pieces. The [per-element price comparison](../sourcing/alderwick-spain-prices-2026-12-29.csv) records the exact quantities, LEGO listings, unit prices and line totals for this example. The app checks the selected build independently.

| Option | Pieces quoted or listed as available | Estimate for those pieces | All 2,500 if restocked at these prices |
| --- | ---: | ---: | ---: |
| LEGO only | 2,497 | €559.36 | €560.79 |
| LEGO + Brick Service | 2,499 | €591.81 | €592.12 |
| Brick Service + LEGO | 2,499 | €802.53 | €802.84 |
| Best price | 2,499 | €545.29 | €545.60 |

LEGO listed two [barrels #6605459](https://www.lego.com/es-es/pick-and-build/pick-a-brick?includeOutOfStock=true&query=6605459) at €0.56 each and one printed head at €0.31 as out of stock. Only the head remains unresolved in the three mixed options.

For LEGO first, Brick Service quoted the two barrels at €0.64 plus €21.81 shipping and €10 handling. The Best price split moves another 774 pieces to Brick Service. Its fresh quote for 776 pieces was €103.05 plus €22.32 shipping, with no small-order fee. The other 1,723 pieces cost €419.92 at LEGO with free standard delivery. Together they cost **€46.52 less** than LEGO first for the same pieces.

### Brick Service coverage

| Result | IDs | Pieces |
| --- | ---: | ---: |
| Priced by Brick Service | 157 | 2,462 |
| No price for the exact part and color | 5 | 8 |
| Printed parts excluded | 17 | 25 |
| Other unverified variants excluded | 5 | 5 |

The [priced pieces](../../output/alderwick/alderwick-castle-brick-service-2462.csv) cost €743.47 plus €23.86 shipping, **€767.33** in this check. The [remaining 38 pieces](../../output/alderwick/alderwick-castle-lego-remaining-38.csv) have no confirmed price in that total. The two example files supersede an earlier website upload test with different elements and the same piece counts. The website uploader had trouble with the black 1 × 2 plate. The official interface priced all six. This pair represents the official quote, without a website-specific exception.

All four [helmets #6037507](https://www.lego.com/es-es/pick-and-build/pick-a-brick?includeOutOfStock=true&query=6037507) received no Brick Service price. The three [printed torsos #6554425](https://www.lego.com/es-es/pick-and-build/pick-a-brick?includeOutOfStock=true&query=6554425) were excluded before sending the request. Both appeared in LEGO Spain as available. Neither search confirmed the requested quantity.

LEGO Spain grouped 27 element IDs into 22 results. All 27 IDs appeared, with 26 marked available. The [37-piece request](../../output/alderwick/alderwick-castle-lego-listed-37.csv) excludes one [printed head #6223923](https://www.lego.com/es-es/pick-and-build/pick-a-brick?includeOutOfStock=true&query=6223923) marked out of stock. The [full list of 38](../../output/alderwick/alderwick-castle-lego-remaining-38.csv) preserves that head. Never combine these two files.

## Reviewing a piece

[Desktop](../images/buy-resolve-dark.png) · [Phone](../images/buy-resolve-mobile.png) · [Model](../images/buy-highlight-dark.png) · [Preview a print](../images/buy-replace-dark.png) · [Remove headwear](../images/buy-remove.png)

**Show in model** uses the editor selection for every occurrence, including individual figure components. Use the arrows to browse the current list. **Back to sourcing** returns to the last part viewed. A cutaway temporarily hides obstructions.

**Try replacement** uses compatible variants from the [catalog](../../src/catalog/stock.ts), based on a dated US Pick a Brick snapshot. Printed artwork is illustrative. The app checks the candidate’s regional LEGO listing. You can also request a separate Brick Service price for the resulting total quantity. The latter includes any existing demand for the same element. A preview never changes a full-build quote. **Original** restores the starting piece. Leaving the preview discards an unconfirmed candidate.

Replacing an element changes every use, including owned pieces. Removal shows what will change before confirmation. Headwear comes off without removing the figure. Removing a required torso affects the complete figure. Fixed assemblies and supporting pieces have additional safeguards. Each change can be undone. Check prices again after editing.

## Saved quotes

The browser keeps up to six [quotes](../../src/build/quote-cache.ts), matched by project, destination and every requested and excluded quantity. Reopening while a price check runs shares that request. A failed refresh preserves the earlier result. Rate limits pause further requests. After 15 minutes a quote remains available for planning only, until 24 hours after the check. Checkout keys, confirmation and payment links stay out of storage.

## Direct checkout

[Quote screen](../images/buy-quote.png) · [Review checkout](../images/buy-checkout.png)

The app uses its own connector for the supplier’s [official MCP interface](https://welovewhatyoubuild.com/bricks/shop/ai). No buyer-side AI agent or MCP setup is required. The user chooses when to request a quote. Checkout is a separate action. The review shows the delivered amount for just the exact quoted quantities and lets the builder save the remaining pieces separately. A suggested substitute first needs a new exact quote. The app requires explicit confirmation, including the number of pieces left out.

**Default mode is simulation.** The [checkout endpoint](../../connector/brick-checkout.ts) validates the request and produces a simulated receipt locally. It makes no supplier call and supplies no payment link. The local browser tests intercept quotes and checkout and run with outside requests blocked. The connector tests use only in-memory supplier replies. Real checkout and payment have not been tested.

The server alone controls the mode. An absent value or any value besides the exact string `live` for the Worker binding `BRICK_CHECKOUT` keeps checkout simulated. A mismatch between the quote’s mode and the Worker stops the request. A fresh quote is required after a mode change or after the app’s 15-minute review window. Keep this setting disabled during development and automated tests.

For the owner’s later manual verification, enabling that binding changes the confirmation to **Create unpaid checkout**. That is a real order. The connector rechecks the exact subset with `quote_list`, verifying the line quantities, identities, delivery country and cost breakdown. A match permits one `place_order` call with a unique request key. It sends no buyer, address, payment details or credentials. Only a verified pending order with matching lines and totals and an HTTPS link on the supplier’s domain can proceed. A failed or changed receipt after submission can mean an unpaid order exists. Check with the supplier before retrying. No order is automatically retried. The private link stays in the open review, and the buyer enters details, accepts terms and pays at the store. Unpaid checkouts expire after 24 hours. Review [the supplier’s terms](https://welovewhatyoubuild.com/bricks/shop/legal/agents) before public rollout.

## Verification

[Unit tests](../../tests/suppliers.test.mjs) read back the example files and reconcile every element and quantity against the castle. [Comparison tests](../../tests/comparison.test.mjs) check totals, restocking, partial quotes, currency boundaries and fees. [LEGO tests](../../tests/lego-listings.test.mjs) verify exact variant prices, caching and selective retry. [Connector tests](../../tests/brick-quote.test.mjs) exercise malformed replies and substitutions. [Local browser checks](../../tools/browser-check.mjs) use simulated supplier responses and block external requests. They cover list navigation, separate reports, partial quantities, expiry, model previews, removal, undo, small screens and checkout simulation.
