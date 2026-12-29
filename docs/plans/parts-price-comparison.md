# Checking a build against a store

[Open Alderwick locally](http://127.0.0.1:5191/?sample=alderwick&buy) · [Screens and actions](../../README.md#prepare-an-order) · [Original supplier study](../sourcing/README.md)

## Store results

**Brick Service** supplies a price through the [official interface](https://welovewhatyoubuild.com/bricks/shop/ai). The [app connector](../../connector/brick-quote.ts) calls only `quote_list` for a price check. It sends part numbers, colors, quantities, line references and country after the user asks for a price. Opening the panel or looking at a replacement sends nothing to Brick Service. Daily prices do not reserve stock.

The [eligibility check](../../src/build/brick-quote.ts) excludes [printed pieces](https://welovewhatyoubuild.com/faq), ambiguous part and color pairs, and mappings that could refer to a different variant. Each returned reference, part, color and quantity must reconcile. Duplicate lines, missing quantities, conflicting replacements, test data or incorrect totals prevent a price. A proposed alternative never changes the model. Recheck without substitutions to get a usable quote.

**LEGO Pick a Brick** checks the selected destination through the [regional storefront](https://www.lego.com/es-es/pick-and-build/pick-a-brick). The [connector](../../connector/lego-listings.ts) runs a fixed, read-only search with up to 50 element IDs per request. It sends no project, quantities, personal information, cookies or credentials. This uses the storefront’s search interface. LEGO may change or restrict it. The offline guides use manual links and files.

**Check prices** asks both stores about the whole list at once. Trying a replacement checks its exact ID at LEGO. The browser caches listings for 15 minutes by region and ID. Results from another destination never carry over. Only the exact element ID and matching design count, including the individual colors grouped under one search result. The app reads each color’s own availability flag. Missing IDs, incomplete results, conflicting responses and failed requests never imply stock. They show as **Not checked** and can be retried on their own. Search cannot confirm quantities or reserve pieces.

[The parts table](../images/buy-parts.png) sorts parts by where they are available: at neither store, at one, or at both. Each store’s filter isolates what it is missing. If Brick Service prices two of four helmets, the row says so and the comparison covers the other two at LEGO. Changing a part that was priced greys out every price until a new check. Printed parts were never in the Brick Service request, so replacing one with another keeps its quote.

Under **Order**, choose **LEGO rejected some parts?** and select CSV reports with explicit **Element ID**, **Quantity** and **Error** columns. The import checks the requested IDs and counts before applying. Select all the relevant files together. A rejected part shows as **Rejected** in the table and the comparison looks for it at Brick Service. Each report stays in this browser for up to 24 hours, scoped to the project, country and requested quantities. It takes priority over a general listing. An omitted ID gives no evidence about quantities. The parser has been tested with sample files only.

## Comparing the same build

[Stores step](../images/buy-stores.png)

The builder sees up to three options: **Both stores**, **LEGO only** and **Brick Service only**. Select one for its charges and missing pieces. **Refresh** renews every price.

- **LEGO only** uses every exact regional listing marked available with a valid price.
- **Brick Service only** uses every exact quantity Brick Service priced.
- **Both stores** starts with each store’s cheaper line and includes parts only one store can price. The app requests a new quote for the actual Brick Service quantities, including shipping, handling and duties. It also checks LEGO first with Brick Service for the gaps, Brick Service first with LEGO for the rest, and alternatives near the LEGO delivery and handling thresholds and the Brick Service small-order threshold. Only the lowest is shown. Every distinct basket needs its own price. Identical recent baskets share a check.

When delivery or currency rules out a fair comparison, nothing is marked **Best price** or selected. The builder chooses, and sees what the extra pieces of **Both stores** cost.

The [selection logic](../../src/build/price-plans.ts) favors the most pieces covered and compares only identical sets of elements and quantities at that coverage. It considers the splits above and a bounded set of additional splits. The result is the lowest verified cost among those checks. Exhaustive search would require a supplier request for every possible basket. If costs cannot be compared reliably the row explains why.

Each color in a grouped result needs its own price in the destination currency. For example, four silver helmets at €0.47 each contribute €1.88. The [calculation](../../src/build/comparison.ts) excludes unpriced, unmatched, unverified and reported lines from estimated LEGO totals. An out-of-stock item with a valid list price counts only toward a conditional restock estimate. Select a gap to inspect it in the appropriate list. The comparison’s LEGO CSV includes only the priced LEGO quantities for that option. The standard store screen still offers a full request.

Spain estimates assume one standard LEGO order without discounts. [LEGO Spain’s delivery and handling rates](https://www.lego.com/es-es/page/shipping-handling) include €5.95 delivery below [€55](https://www.lego.com/es-es/page/free-delivery) and €6 handling below €12. Charges are calculated separately for the currently listed pieces and the full request. Other destinations and requests spanning multiple LEGO files show amounts before LEGO delivery and fees. The app keeps different currencies separate and withholds savings when delivery charges are unknown.

## Spain price check on 29 December 2026

The original Alderwick model uses 2,500 pieces across 184 element IDs with no owned pieces. The [per-element price comparison](../sourcing/alderwick-spain-prices-2026-12-29.csv) records the exact quantities, LEGO listings, unit prices and line totals for this example. The app checks the selected build independently.

The table includes the two splits the app checks but no longer lists as separate choices.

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

[Part on the model](../images/buy-row.png) · [Try a replacement](../images/buy-replace.png) · [Phone](../images/buy-mobile.png)

Selecting a row lights up every use on the model, including individual figure components, then leaves a frame around the part in its own color. The arrow keys move through the list. A cutaway temporarily hides obstructions, and the label on the model says so. Closing the row restores the whole model.

**Replace** offers compatible variants from the [catalog](../../src/catalog/stock.ts), based on a dated US Pick a Brick snapshot. Printed artwork is illustrative. Each choice shows its regional LEGO price. You can also request a separate Brick Service price for the resulting total quantity, which includes any existing demand for the same element. Trying a part never changes the set or a full-build quote. **Cancel** or Escape discards it. A part that neither store has can be tried but not chosen. **Put back** restores only the pieces that were replaced. **Review** in the order lists replaced parts first and shows what each one replaced, for as long as the page stays open.

Replacing an element changes every use, including owned pieces. Removal shows what will change before confirmation. Headwear comes off without removing the figure. Removing a required torso affects the complete figure. Fixed assemblies and supporting pieces have additional safeguards. Each change can be undone. Check prices again after editing.

## Saved quotes

The browser keeps up to six [quotes](../../src/build/quote-cache.ts), matched by project, destination and every requested quantity. Reopening while a price check runs shares that request. A failed refresh preserves the earlier result. Rate limits pause further requests. After 15 minutes a price is no longer shown as current and ordering asks for a new check.

## Ordering at the stores

[Order step](../images/buy-order.png)

The app never places an order. It has no checkout endpoint and asks for no name, address, card or account. The [connector](../../connector/brick-quote.ts) uses the supplier’s [official interface](https://welovewhatyoubuild.com/bricks/shop/ai) for prices and availability only. Its single supported call is `quote_list`.

Both stores work the same way: review the parts, download the list, upload it on the store’s site, then order and pay there.

- **LEGO** takes the CSV on its [Pick a Brick page](https://www.lego.com/es-es/pick-and-build/pick-a-brick) and lists rejected parts with an element ID, quantity and error. LEGO doesn’t document what that quantity means. The app treats the whole line as unavailable at LEGO and says how many pieces moved.
- **Brick Service** takes a CSV on its [quote page](https://welovewhatyoubuild.com/bricks/shop/quote) with the columns `part,colour,qty` in BrickLink numbers, up to 2,000 lines. The buyer chooses the country again there. The store keeps uploaded files until asked to delete them.

An upload to either site has not been tested with this version. Their page confirms the final price.

**Ask LEGO for the missing piece too** adds parts LEGO doesn’t offer to its list. The review, piece count and file always contain the same lines. The browser remembers the chosen option and the last LEGO list for 24 hours per project and country, so an error report still matches after the panel was closed.

## Verification

[Unit tests](../../tests/suppliers.test.mjs) read back the example files and reconcile every element and quantity against the castle. [Comparison tests](../../tests/comparison.test.mjs) check totals, restocking, partial quotes, currency boundaries and fees. [LEGO tests](../../tests/lego-listings.test.mjs) verify exact variant prices, caching and selective retry. [Connector tests](../../tests/brick-quote.test.mjs) exercise malformed replies and substitutions. [Local browser checks](../../tools/browser-check.mjs) use simulated supplier responses and block external requests. They cover gaps by store, highlighted uses, exact split quotes, separate order files, reports, partial quantities, failed stores, expiry, replacements, removal, undo, small screens and the lists for both stores.
