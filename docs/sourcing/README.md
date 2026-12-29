# From a creator's design to a box of bricks

**Sourcing and buildability report · 27 December 2026 · US first, international by destination**

> **Implementation update.** This report records the original supplier study. [Buy bricks](../../README.md#prepare-an-order) now offers Brick Service quotes and LEGO Pick a Brick lookups. The [current checks](../plans/parts-price-comparison.md) explain what each store can verify. The [sample files](../../output/alderwick/README.md) and [digital fit checks](../build-checks.md) follow the completed castle.

A builder should be able to start with an empty table, import a model or remix a scene. When they change a wall, a face or a wheel, they should be able to see what will fit, how many pieces it takes, what they already own and what it will cost to finish. Those are the product requirements that matter for sourcing.

**The finding that most affects the product.** Among [49 designs near 2,500 pieces](references.csv), the median design used 535 distinct part and color combinations. In a separate [US price and availability check](retail-summary.csv), the pooled listings matched 2,294 of the 2,504 pieces in a bookshop. A price of $285.88 for those pieces still left 210 unresolved. Show the buyer both numbers, and keep the size control separate from the budget.

The [illustrated report](../../output/pdf/creator-sourcing.pdf) gives the shorter version. The sections below include vendor links, integration details and the data behind the recommendations.

**Recommended launch.** Start with new, genuine LEGO elements and a parts list that works independently of any shop. Offer US customers a [LEGO Pick a Brick](https://www.lego.com/en-us/pick-and-build/pick-a-brick) file for current pieces, a complete [BrickLink Wanted List](https://www.bricklink.com/help.asp?helpID=207) for comparison and hard-to-find items, and [Brick Owl](https://www.brickowl.com/pick_a_brick) as another way to price it. Show a separate list for the balance if the customer buys some pieces elsewhere. Each buyer reviews availability and checks out with their chosen seller.

**Best candidate for “send me my build in one box.”** [We Love What You Build](https://welovewhatyoubuild.com/) (WLWYB) can source a private list of new, genuine, unprinted pieces, consolidate the shipment and [discuss direct fulfillment for apps](https://welovewhatyoubuild.com/build-with-us). Test it alongside the self-service routes. The [exclusion of prints](https://welovewhatyoubuild.com/faq) matters for people, gauges, signs and decorated slopes. Call it a complete kit only if the exact order covers every required piece. This is a shortlist based on published capabilities and price observations. No supplier has been engaged or tested for delivery.

**Best second quote for a gift or personal edition.** [MOCBoxing's parts editor](https://mocboxing.com/pages/xml-editor) accepts a creator's own XML, shows new and used pricing, identifies skipped pieces and offers custom boxes and printed manuals. That gives the app another useful destination for the same export. It requires a manual quote and a check of every skipped part.

**I expect the first sample to need no custom molds.** A builder can make a new vehicle, creature, architectural detail or working bridge by combining existing pieces. Put the creative freedom into editable assemblies and characters. Reserve custom printing for an optional personal touch. Treat a design that needs a new physical shape as a prototype until fit and supply are demonstrated.

[Who to use](#1-who-to-use) · [Global coverage](#2-where-the-order-can-go) · [Costs](#3-what-the-creator-will-pay) · [Catalog evidence](#4-how-large-the-catalog-needs-to-be) · [Custom pieces and people](#5-what-custom-means) · [Product behavior](#6-what-the-builder-should-do) · [Trainset](#7-how-this-fits-trainset) · [Pilot](#8-one-example-among-many) · [Evidence and tests](#9-what-to-verify-before-making-promises)

## 1. Who to use

The best option depends on whether the buyer wants to minimize cost, secure an exact print, or receive one delivery. The choices below prioritize genuine material, acceptance of individual user designs, fulfillment transparency and usefulness to a global app. A shop with the lowest price on one line can still lose on the delivered order.

| Best fit | What the customer can send | Why I would use it | Limit that changes the design |
| --- | --- | --- | --- |
| **LEGO Pick a Brick** · US baseline | [An element-ID list](https://www.lego.com/en-us/pick-and-build/pick-a-brick) in CSV, for example `elementId,quantity` | New, official pieces. Good for current repeat parts, stocked prints and individual figure components. Direct retail pricing. | The US upload page currently says **200 different pieces** per file. A design may need multiple lists. Show the buyer what the site actually accepted, including quantity differences. |
| **BrickLink** · hard-to-find elements and complete figures | [Wanted List XML](https://www.bricklink.com/help.asp?helpID=207) with exact part or figure, color when applicable, quantity and condition | [Wanted Lists](https://www.bricklink.com/help.asp?helpID=1&q=4422350) help match many independent sellers. Compare the entire design once, then price only the remaining needs. Allow used parts by choice. | Several stores may mean several shipping charges, minimum purchases, seller terms and different arrival dates. Some countries lack marketplace access. |
| **Brick Owl** · price comparison and second marketplace | [Pick a Brick CSV or JSON](https://www.brickowl.com/pick_a_brick) up to 300 different parts and 1 MB, or [wishlist import](https://www.brickowl.com/wishlist/import) with an account for other formats including BrickLink XML | Particularly useful for a US comparison. Its quick tool estimates **new parts with delivery** on Brick Owl. Its LEGO comparison uses **parts only**. | Add LEGO service charges and shipping before comparing. LEGO price checks are daily for the US, UK and Germany. Other euro markets use a German proxy. Recheck locally. |
| **WLWYB Brick Service** · consolidated shipping | [Private parts list](https://welovewhatyoubuild.com/) including BrickLink XML or CSV up to 1 MB and 2,000 lines. Studio or LDraw model up to 8 MB | One quote and parcel for the items it can supply. [Proposed alternate molds and shortfalls](https://welovewhatyoubuild.com/bricks/service) are surfaced for review. The closest match to outsourcing picking and packing for arbitrary creations. | [No printed pieces](https://welovewhatyoubuild.com/faq). Ships from Budapest within four weeks after payment, plus transit. A small-order fee applies below €30. Send only the parts list by default. The upload page says uploaded model files are kept until deletion is requested. |
| **MOCBoxing** · personal boxed edition | [Paste BrickLink or Rebrickable XML](https://mocboxing.com/pages/xml-editor) and review the edited file. The customer sends the chosen list to the supplier. | The editor shows new and used totals, skipped parts, rarity and optional costs for a printed box or manual. Useful for a builder making a gift from an original design. | Tiered estimates exclude skipped parts, shipping, taxes, duties and instructions. Confirm availability, prints, rights to the manual and destination in the final quote. This is a manual handoff. |
| **ToyPro** · fill a few known gaps | [Individual new elements](https://www.toypro.com/us/contact) or figure items | A single retailer is useful when it has the few pieces that would otherwise introduce another seller. | Price, quantity and availability vary by exact item. Check stock against the whole missing quantity. See the US comparison below. |
| **WeBrick** · optional compatible build | [Upload a list](https://www.webrick.com/part-list-upload-tool) such as BrickLink XML or a supported CSV | Suitable for a separately labeled compatible alternative if the creator wants one. [Review shortages and substitutes](https://www.webrick.com/buying-and-selling.html) first. | Different manufacturer. Recheck colors, fit and moving joints. Keep the compatible list and price separate, with explicit opt-in. |

**Another one-parcel option if used parts are welcome.** [Brick Isle](https://www.brickisle.com/us/help) describes a single shipment, used LEGO parts and a stock check for BrickLink XML or Rebrickable CSV. It is worth testing for a customer who accepts used pieces. Verify the condition of visible surfaces and moving joints, actual availability and the remedy for a mismatch before including it in a default plan. Its advertised savings have not been independently measured.

### Which company could ship on our behalf?

A supplier that sells its own catalog of creations is a different business from on-demand picking of a single customer's private design. For the latter, WLWYB is the first commercial conversation I would pursue. Its [partner page](https://welovewhatyoubuild.com/build-with-us) describes availability and price data, packing and direct shipping to app customers. No integration or negotiated service level is assumed.

For a **published edition** with repeated copies, [DD Bricks](https://ddbricks.com/faq/) describes a 100-set minimum for its custom production service. [BuildaMOC](https://buildamoc.com/pages/about) works with designers and lists a [$3,500 minimum project value in its business program](https://buildamoc.com/pages/for-business). Those thresholds belong to the named programs. [MOCBoxing](https://mocboxing.com/pages/request-a-moc-parts-quote) is worth comparing when the builder already has a shareable model link. I would keep unpublished creations private.

For a consumer launch, let customers buy from each retailer directly. [LEGO's US shop terms](https://www.lego.com/en-us/page/terms-and-conditions) describe personal consumer purchases and exclude resale and commercial use. Negotiate supply terms before promising our own boxed product. Review rights to branding, prints, models and part imagery separately.

## 2. Where the order can go

Keep **destination** with the shopping plan. A builder in Seattle can share the same project with a builder in Berlin. Each should see a different order proposal while the part placements stay identical.

| Market | Starting route | What must be localized |
| --- | --- | --- |
| United States | LEGO US, BrickLink and Brick Owl. Compare WLWYB for fewer parcels. | [US shipping](https://www.lego.com/en-us/page/shipping-handling) lists $7 service below $14 of qualifying Pick a Brick pieces and $6.95 standard shipping below $35 of qualifying merchandise. Usual standard time is 3–5 business days. Rural, territorial and peak periods can differ. |
| Canada | Local Pick a Brick and eligible sellers | [Canadian terms](https://www.lego.com/en-ca/page/shipping-handling) give C$9.50 service below C$20 and a usual standard time of 3–7 business days. Pick a Brick orders ship from the US. |
| United Kingdom | Local Pick a Brick and marketplace comparisons in pounds | [UK terms](https://www.lego.com/en-gb/page/shipping-handling) give £5.50 service below £15 and nine working days. |
| Germany | [German Pick a Brick](https://www.lego.com/en-de/pick-and-build/pick-a-brick), eligible marketplace sellers and the Budapest consolidator | [German terms](https://www.lego.com/en-de/page/shipping-handling) give €6 service below €12 and seven working days for Pick a Brick. The site warns that unavailable parts may be removed. Reconcile what ships. |
| Australia | Local LEGO storefront and [Bricks Warehouse](https://www.brickswarehouse.com.au/?upload=1), which advertises Australian stock, minifigure components and a list upload | [Australian terms](https://www.lego.com/en-au/page/shipping-handling) give A$15 service below A$40 and 17 working days for Pick a Brick. Check local stock for an earlier build date. |
| Markets with restricted marketplace access | Offer an independent parts list, local options and a direct quote where eligible | [BrickLink lists 35 affected countries effective 31 January 2026](https://www.bricklink.com/help.asp?helpID=2687), including Brazil, India, South Africa, Turkey and the UAE. The [WLWYB destination selector](https://welovewhatyoubuild.com/) offered Brazil, India, Turkey and the UAE when checked. A selectable country is a lead to verify at quotation. |

These are Pick a Brick service fees. Ordinary shipping can be an additional charge. Local assortments, import handling, tax-inclusive pricing, quantities and delivery windows can all change the result. Where a supplier cannot quote a given destination, preserve design, export, instructions and “use my pieces” features. Record currency, whether tax and duties are included, shipping destination, condition and time checked with each offer. Keep “unknown” visible where a cost is missing. Avoid adding taxes twice.

### How to connect the services

1. **Start with downloads.** Produce a human-readable checklist and an inventory of exact needs. Export a full BrickLink XML, and Pick a Brick files split after merging exact mapped elements. Keep a separate exceptions sheet for missing mappings and quantities. A 200-line upload limit says nothing about basket size, maximum quantity or whether repeated uploads merge. Check the current country page before splitting.
2. **Try the Brick Owl handoff for smaller lists.** Its [developer documentation](https://www.brickowl.com/api_docs) describes a hosted cart, local total and number of missing pieces, with up to 300 items and a published quota of 100 requests per day for each cart method. Prefer color-specific Brick Owl item IDs for decorated variants. Verify any ambiguity before sending. A single missing count cannot tell the creator which critical part is absent. Use the actual accepted lines for that. For larger orders, use the wishlist and compare whole-order quotes. Independent carts can duplicate freight.
3. **Keep the design portable.** [BrickLink's developer terms](https://www.bricklink.com/help.asp?helpID=2436) restrict checkout replication and charging for application features that integrate the API. Review [Brick Owl's terms](https://www.brickowl.com/terms) for attribution and content use. Confirm rights and quotas before a commercial connection. Public item pages are useful for research. They do not establish permission for a bulk feed of prices, photographs or models.
4. **Ask a fulfillment partner for a test quote and written scope before launch.** Require per-line quantities, exact vs alternate mold, print handling, price validity, missing-item remedies, privacy and deletion, parcel count, tracking, duties and responsibility for support. Define whether “one box” means mixed loose bricks or numbered bags, figures, instructions and packaging. These are separate promises.

## 3. What the creator will pay

Use a piece-count target for the **experience** and a separate delivered-price target for the **purchase**. A quantity of 16 can mean $0.80 for [small flowers](https://www.lego.com/en-us/pick-and-build/pick-a-brick?query=6212501) or $36.16 for [curved rails](https://www.lego.com/en-us/pick-and-build/pick-a-brick?query=4279717). Both are legitimate design choices.

### How far did one US shop get on real inventories?

I compared **2,783 listing entries across seven US Pick a Brick searches** with the corresponding [Rebrickable inventories](https://rebrickable.com/downloads/). The seven searches overlapped, giving 2,049 unique retailer element IDs. I first considered only an item's own set search. Then I combined the available listings across all seven searches and checked for the exact part, print and color needed in each design.

| US set search | Inventory units | Matched from its own search | Matched across all seven | Still unresolved | Matched parts only |
| --- | ---: | ---: | ---: | ---: | ---: |
| [31202 · mosaic](https://www.lego.com/en-us/pick-and-build/pick-a-brick?appearsIn=31202&perPage=100) | 2,658 | 97.3% | 97.3% | 72 | $183.23 |
| [42215 · excavator](https://www.lego.com/en-us/pick-and-build/pick-a-brick?appearsIn=42215&perPage=100) | 2,359 | 89.1% | 89.1% | 257 | $389.76 |
| [10360 · shuttle carrier](https://www.lego.com/en-us/pick-and-build/pick-a-brick?appearsIn=10360&perPage=100) | 2,417 | 67.0% | 87.1% | 313 | $286.26 |
| [21344 · passenger train](https://www.lego.com/en-us/pick-and-build/pick-a-brick?appearsIn=21344&perPage=100) | 2,544 | 88.9% | 88.9% | 282 | $356.44 |
| [10270 · bookshop](https://www.lego.com/en-us/pick-and-build/pick-a-brick?appearsIn=10270&perPage=100) | 2,504 | 90.7% | 91.6% | 210 | $285.88 |
| [31168 · horse knight castle](https://www.lego.com/en-us/pick-and-build/pick-a-brick?appearsIn=31168&perPage=100) | 1,371 | 97.7% | 97.7% | 31 | $211.78 |
| [10332 · town square](https://www.lego.com/en-us/pick-and-build/pick-a-brick?appearsIn=10332&perPage=100) | 3,308 | 97.2% | 97.2% | 91 | $424.63 |

**Why a shared catalog pays off.** The shuttle carrier gained matches for 484 units when I removed the set filter and combined the seven results. For example, it needs 67 white 1 × 2 plates. [Element 302301](https://www.lego.com/en-us/pick-and-build/pick-a-brick?query=302301) appeared at $0.08 in the bookshop, train and town searches. The aircraft search missed it. A common part from an unrelated scene can eliminate a large apparent shortage. Conversely, [black tread 6325504](https://www.lego.com/en-us/pick-and-build/pick-a-brick?query=6325504) had a price but showed out of stock in the excavator search. That variant alone accounted for 90 unresolved units.

The columns measure **listing matches**. I reconciled page counts, distinct element IDs, prices and availability. I used the exact element and design mapping to Rebrickable, excluded ambiguous matches and counted each required unit once. In the first pass, matching quantities were capped at the quantity attributed to that set. In the combined pass, an available exact listing was assumed able to fill the needed number at the lowest observed matching price. Neither pass tested checkout limits. The difference between the two 97.7% results for 31168 is one piece before rounding.

The last column counts **only the matched units from the combined search**, excluding all unresolved items, fees, delivery and tax. An unresolved item may be available elsewhere on the same store, with a different mold, in another shop or in the creator's collection. The denominators use expanded catalog inventories consistently. For 21344 and 10332 those exceed LEGO's stated counts by four each. See the [underlying counts, prices and links](retail-summary.csv). The seven examples are deliberately varied and cannot predict all user designs.

### Can another supplier be cheaper?

I also recorded a curated sample of [48 US element prices](us-elements.csv) with IDs, descriptions, availability, date and direct product searches. At the time of review, 47 showed as available and one track link was out of stock. All 16 different elements used for the moving deck and two optional figures showed as available. These are status indicators only. The table compares four items to individual US ToyPro listings. All amounts are USD per piece before delivery and tax, for new parts on the pages checked.

| Part | [LEGO US listings](https://www.lego.com/en-us/pick-and-build/pick-a-brick?query=4211385+4211394+6000066+4279717) | ToyPro US | What changes the purchase |
| --- | ---: | ---: | --- |
| Light bluish gray 2 × 4 brick · 4211385 | $0.21 | [$0.26](https://www.toypro.com/us/product/225/brick-2-x-4/light-bluish-gray) | ToyPro showed 18. An order for 60 still needs 42 from somewhere else. |
| Light bluish gray 1 × 4 brick · 4211394 | $0.15 | [$0.28](https://www.toypro.com/us/product/35/brick-1-x-4/light-bluish-gray) | ToyPro showed a restock notification. Exclude that offer from a buy-now total. |
| Light bluish gray 1 × 2 masonry · 6000066 | $0.13 | [$0.27](https://www.toypro.com/us/product/4492/brick-1-x-2-with-masonry-profile/light-bluish-gray) | For 100, that is a $14 difference before fees, assuming quantity is available. |
| Dark bluish gray curved rail · 4279717 | $2.26 | [$2.11](https://www.toypro.com/us/product/1440/train-track-curved/dark-bluish-gray) | Promotional listing grouped two element IDs. Sixteen save $2.40 before any extra parcel. Verify the accepted version. |

### How to show savings without misleading people

- **Compare complete plans.** Add quantities × unit prices, service charges, any necessary extra purchases to meet minima, shipping per seller, tax and import costs that are still due. Account for minimum multiples, coupons and owned stock. Show how much each quote covers and which required parts are missing. Rank complete plans by user preference, such as fewest deliveries or lowest delivered price.
- **Explain a change in context.** In an office facade, replacing 80 of 100 [1 × 4 masonry bricks at $0.22 with plain bricks at $0.15](https://www.lego.com/en-us/pick-and-build/pick-a-brick?query=6314891+4211394) saves $5.60 for the same count. Show the flatter surface in the preview and keep masonry around the entrance. Changing the back of a wall can be acceptable even when a street-facing detail is locked.
- **Separate scale from estimates.** At 2,500 pieces, changing the average by one cent shifts the total by $25. Hypothetical average prices of $0.10, $0.15 and $0.20 yield $250, $375 and $500 for parts. These are arithmetic sensitivities, **not estimates of a specific creation**. A live figure needs a model, destination, quantities and seller quotes.
- **Count what people already have.** If the build requires 60 matching bricks and the builder reserves 20 from their collection, they still need 40. A seller can deliver 18 now, so 22 remain unresolved. Never mark a line fulfilled just because one unit was found. Owning a €100 donor set helps only to the extent that its exact available pieces replace delivered purchases.

A real small-order example shows why fees matter. The [38-piece moving assembly](bridge.md) uses $7.17 of listed US parts. In a single eligible domestic Pick a Brick order, $7.17 + $7 service + $6.95 shipping = **$21.12** before tax. Choosing two additional four-component people adds $7 of parts and clears the $14 threshold. The result is also **$21.12** ($14.17 + $6.95), assuming stock and [the same shipping rules](https://www.lego.com/en-us/page/shipping-handling). This is fee arithmetic, not a checkout quote or a reason to add unwanted items.

## 4. How large the catalog needs to be

A **piece** is one counted unit in a build. A **variant** here means one catalog part number, including any print, paired with a specific color. Forty identical black pins add 40 pieces and one variant. This distinction governs search, list sizes, availability and packing.

I analyzed **838 set inventories** from [Rebrickable's downloadable catalogs](https://rebrickable.com/downloads/). The size groups below are possible choices in the builder. Creators should also be able to type a number or work without a limit. The ranges used here are for comparison only.

| Target pieces | Sample within 10% | Median variants | 10th to 90th percentile | More than 200 variants |
| ---: | ---: | ---: | ---: | ---: |
| 250 | 266 | 106 | 72–139 | 0 |
| 500 | 215 | 173 | 112–226 | 58 |
| 1,000 | 158 | 287.5 | 179–370 | 135 |
| 1,500 | 103 | 363 | 217–501 | 96 |
| 2,500 | 49 | **535** | **285–712** | **48** |
| 4,000 | 37 | 562 | 231–836 | 34 |
| 6,000 | 10 | 855.5 | 215–1,217 | 10 |

**Why this matters.** Among the [49 inventories around 2,500 pieces](references.csv), 43 exceeded 300 variants. The top 200 variants within each set covered a median of 77.3% of its pieces, even assuming perfect supply. A median inventory had 171 variants used just once. The middle of this group would take roughly three 200-line files if every variant mapped to one order line. Retailer mappings, owned pieces and figure bundles can change the number. Design for complete large lists as a normal case.

| Example inventory | Catalog pieces | Variants after expanding figures | Illustrates |
| --- | ---: | ---: | --- |
| 31202 · mosaic | 2,658 | 30 | A handful of parts repeated in large quantities |
| 42215 · excavator | 2,359 | 241 | Repeated mechanical parts with strict fit |
| 910035 · logging railway | 2,731 | 264 | High count, relatively compact assortment |
| 10283 · space shuttle | 2,355 | 522 | Distinct curved surfaces and markings |
| 910047 · seaside market | 2,560 | 536 | 505 variants before adding figure components |
| 21344 · passenger train | 2,544 | 548 | A second railway with a very different mix |
| 10270 · bookshop | 2,504 | 562 | Architecture, figures and street detail |
| 910051 · mushroom village | 2,437 | 823 | An exceptionally varied collection of pieces |

### How much would a common palette cover?

I ranked parts by the number of **different sets** that use them in the 549 earlier inventories (2020–24). I then tested the rankings on 289 separate, newer inventories (2025–26). Each column below has its own ranking. Ignoring color is an optimistic experiment for catalog planning. It cannot authorize recoloring or prove that a part exists in a chosen finish.

| Entries available | Median share of pieces with the part number, ignoring color | Median share with an exact part and color | Median missing exact variants in the second test |
| ---: | ---: | ---: | ---: |
| 100 | 55.7% | 13.3% | 176 |
| 500 | 85.7% | 34.5% | 147 |
| 1,000 | 91.7% | 48.1% | 122 |
| 2,500 | 95.9% | 67.3% | 84 |
| 5,000 | 96.4% | 79.3% | 53 |

None of the 289 later inventories was covered entirely by the top 5,000 exact variants. This measures historical reuse. Start with a useful tray of common forms, load geometry as needed, and keep the wider searchable catalog accessible. Prioritize shared connection rules for plates, bricks, slopes, clips, hinges, pins and axles. Rank specialist suggestions from the task the builder is doing. A mosaic benefits from repeated colors. A vehicle needs a wheel and axle that actually fit.

**Prints deserve a separate check.** I flagged numbers containing `pr` followed by a digit whose catalog description also explicitly mentions a print. This flagged 763 of 838 inventories and 47 of the 49 near 2,500 pieces. All 47 had such a part even before expanding the figure list. The median for that size was 22 flagged variants accounting for 30 pieces. This deliberately narrow rule can miss decorations. It shows where to look for missing artwork without pretending to measure a store's actual coverage. [Results by size](prints.csv) · [Coverage test](coverage.csv) · [100 frequent combinations](frequent.csv)

## 5. What “custom” means

Default to original creations made from stocked elements. Preserve a clear route back to a build made entirely from factory parts, wherever possible. A builder can choose more personalization without losing track of provenance or price.

| What the creator wants | Physical route | What the app should count or warn about |
| --- | --- | --- |
| A novel storefront, animal, turbine, roof or train wheel assembly | **Editable assembly.** Connect ordinary and specialist elements such as clips, arches, bars, hinges, pins and gears. | Count each physical child once. Save a reusable assembly with attachment points. Let the creator open it and change individual pieces. |
| A specific face, instrument tile or uniform | **Existing decorated element.** Locate the exact print, or buy an entire matching figure. | Preserve print and finish alongside color. Offer a plain version only with a visual preview and permission. |
| A name, emblem, shop sign, jersey or control panel | **Printing on a genuine blank.** [Dynamo Bricks](https://dynamobricks.com/products/2x4-tile) listed a single custom 2 × 4 tile at $3. [Minifigs.me](https://minifigs.me/products/custom-lego-torso-designed-by-us/) offers bespoke torso design with capacity and artwork limits. Its listing was sold out when checked. | Label the result third-party decorated. If the printer supplies the tile, replace the blank on the order. Include original artwork, dimensions and orientation. Offer an undecorated or brick-built fallback. |
| Artwork the buyer can apply themselves | **Sticker or decal.** Keep the base part and a separate print sheet with a placement step. | Count the blank as a brick and list the sheet as a consumable. Permit a no-sticker build and avoid placing a sticker across a joint that has to open. |
| A larger track radius or specialized costume | **Existing compatible accessory.** Examples include [TrixBrix R104 track](https://trixbrix.eu/en/p/track/curved-tracks/curved-track-r104/9918-curved-track-r104) and [BrickWarriors equipment](https://www.brickwarriors.com/city-watch/). | Record its real manufacturer, seller, geometry and mating points. Warn about color and clearance. Buying one changes the composition of a genuine-only design. |
| A geometry no catalog can supply | **New manufactured shape.** Try a brick-built substitute. For a genuinely necessary form, quote a [one-off prototype](https://www.xometry.com/manufacturing/capabilities/3d-printing-service/) and investigate [production tooling](https://www.protolabs.com/resources/faqs/) only after testing and demand. | Keep an engineering record with dimensions, tolerances, material, revision, supplier and sample results. Test fit, repeated use and loads. An unvalidated custom axle or load-bearing clip blocks a standard-parts claim. Tooling cost requires actual geometry and volume. |
| A wet road, fog, luminous engine exhaust or moving water | **Digital effect.** Separate lighting, background and effects from physical parts. | Exclude effects from quantities. Provide a physical-only view showing, for example, transparent tiles in place of digital water. A real light kit would be a separate purchased accessory with cable clearances. |

A shape created in [Studio PartDesigner](https://studiohelp.bricklink.com/hc/en-us/articles/5872512112663-What-is-PartDesigner) can have convincing geometry and defined connections. It still needs an independently verified physical source. The same applies to generated meshes and imported designs.

### People are assemblies with their own purchasing options

Support a complete catalog figure or a creator-built combination of legs, torso assembly, head, hair or headgear, neckwear and handheld items. Check clearance when combining a hat with a backpack or a tool with a seated pose. Count an assembled torso as supplied, without charging again for the hands and arms. Show **people**, **component pieces** and **purchase lines** separately.

For example, the [US listings](https://www.lego.com/en-us/pick-and-build/pick-a-brick?query=6554425+6538809+6037507+6283884) gave $1.50 for upper body 6554425, $1.25 for legs 6538809, $0.30 for head 6283884 and $0.45 for helmet 6037507. That is **$3.50 for one guard** before equipment and shipping. Compare [complete figure cas591](https://www.bricklink.com/v2/catalog/catalogitem.page?M=cas591) after confirming components. Choose one fulfillment route per figure. A substitution to a blank face or different uniform always changes the visible design.

**Official personalization.** [LEGO Minifigure Factory in the US](https://www.lego.com/en-us/minifigure-factory) listed $11.99 for a personalized figure with its own torso design options, patterns and text. This could be the creator in their own scene. Offer a link where available and let the user reproduce the design in LEGO's editor. No automatic artwork transfer or guarantee of a particular accessory is assumed. The less customized Create a Minifigure option mixes existing components.

**A real collision between IDs.** The [horse tunic and the vest](https://www.lego.com/en-us/pick-and-build/pick-a-brick?query=6554425+6554504) both carry design 76382 and a white base. Their element IDs are 6554425 and 6554504. Grouping by design and color would merge two different characters. This matters just as much for drivers, astronauts and people modeled after the creator's family.

## 6. What the builder should do

### Keep the user in charge

1. **Start anywhere.** Empty table, imported inventory or model, saved assembly, scene template or AI proposal. A parts list alone provides available pieces, not their positions. Pick a size target, optional hard cap, cost target, preferred condition, destination, display footprint and whether to use the builder's collection.
2. **Make each choice explainable.** On selecting an element, show offered colors, current known quantities, cost, last checked date, connector compatibility and any missing supplier mapping. Let users lock visible colors, faces, prints and mechanisms. Give them control over whether interior colors can vary.
3. **Support both free invention and physical builds.** A free sketch can contain unverified ideas. A physical review highlights unsupported shapes and effects. If a desired curved canopy cannot be bought, propose a segmented roof with stocked panels and show its new silhouette, price and count before making the change.
4. **Preserve user edits.** A suggested change is a preview with undo. Replacing a long plate by two short ones changes seam strength. Recheck support, instructions, part totals and costs on acceptance. Never silently trade function for a higher availability percentage.
5. **Make the scene buildable in order.** Show an ordered parts tray for each step, rotate to expose connection points and identify which assembly receives the part. Keep removable modules, articulated people and moving sections distinct.
6. **Shop from a frozen revision.** Expand assemblies and chosen figure packages once. Subtract reserved owned quantities, then reconcile purchased and backordered lines. Include custom extras separately. If the builder edits the model, show what the next purchase must add and what is left over from the previous order.

### Separate physical identity from seller records

| Record | What it owns | What can go wrong without it |
| --- | --- | --- |
| Part definition | Physical revision, geometry reference, attachment types, insertion axes and spaces that must stay clear | A cross hole grips an axle while a round hole lets it rotate. Two visually similar bricks can disable a mechanism. |
| Variant | Manufacturer, physical form, exact color, decoration, finish and approved equivalents | Two equally white torsos can carry entirely different uniforms. |
| Placed part | Stable ID, variant, transform, parent assembly, step, use and locks | Repeated windows must count every copy, while a saved but unused template counts zero. |
| Supplier mapping | Catalog, external item and color IDs, evidence, mapping status and date | Similar numbers across catalogs can mean different things. A printed variant may be ambiguous. |
| Offer | Supplier and seller, delivery region, condition, quantity, unit or pack price, currency, fees and time checked | A listed item can be expensive, unavailable in quantity or impossible to ship to the buyer. |
| Purchase plan | Project revision, owned reservations, accepted substitutions, orders, shortages and unresolved costs | A complete figure and its components can otherwise be purchased twice. |

For a [transparent light blue 1 × 4 tile](https://www.lego.com/en-us/pick-and-build/pick-a-brick?query=6510178), LEGO lists element **6510178**, design **35371**. The [BrickLink entry](https://www.bricklink.com/v2/catalog/catalogitem.page?ccName=6510178&id=84&idColor=15) is part 2431, color 15. [LDraw](https://library.ldraw.org/documentation/quick-reference-guides/colour-definition-reference) uses 2431 and color 43. The [Rebrickable mapping](https://cdn.rebrickable.com/media/downloads/elements.csv.gz) uses 2431 and color 41. Never pass a color code from one catalog directly to another. In the 2,500-piece sample the median set had **213 variants with multiple catalog element IDs**. An alternate number is a lead to check, not automatic permission to substitute.

### Four independent checks

| Question to answer | Evidence required | Useful error message |
| --- | --- | --- |
| **Can these parts connect?** | Legal attachment types, positions and clearances. Detect interpenetration, unintended loose pieces and stressed fits. | “The window occupies the same space as the hinge. Move it one stud right.” |
| **Can a person build and use it?** | Assembly sequence, insertion paths, support at each step, joint travel and removable module access. Check high or fragile loads in a physical sample. | “Insert the wheel axle before closing the body.” |
| **Can this buyer get everything?** | Exact variant and quantity for every required line, approved equivalents, owned parts and seller eligibility by destination. | “22 gray bricks still needed. Two shops have partial quantities.” |
| **Has the design been tested?** | Identify the revision, digital checks, any unsupported checks and any real build or operating test. | “Clearance checked digitally. The joint has not been tested under load.” |

A single unavailable pin can disable an excavator even at 99.96% coverage. Keep the missing-parts list and the physical validation status visible separately. Reserve “physically verified” for a documented trial of that revision.

For external review, [Studio accepts LDraw files](https://studiohelp.bricklink.com/hc/en-us/articles/6502277722647-Import-formats) and offers [color](https://studiohelp.bricklink.com/hc/en-us/articles/6501160941591-Color-Validator), [collision](https://studiohelp.bricklink.com/hc/en-us/articles/5412820155927-Collision), [connectivity](https://studiohelp.bricklink.com/hc/en-us/articles/6501624386071-Connectivity-check) and [stability](https://studiohelp.bricklink.com/hc/en-us/articles/6501498505111-Stability-check) checks. Its collision documentation describes limitations. These are valuable independent reviews alongside actual assembly and movement tests.

## 7. How this fits Trainset

I inspected the adjacent Trainset project in its current working tree. Keep its browser architecture, editor, draft workflow and rendering techniques. The physical unit is now a **placed catalog element**, with the same representation for a flower, a person, a spacecraft and a house. Scenes are saved projects that users can take apart and change. None of the recommendations below require a castle-specific mode.

| Reuse from Trainset | Adaptation for a user-created set |
| --- | --- |
| [Project format](../../../trainset/src/project/format.ts), [drafts](../../../trainset/src/project/draft.ts), [local storage](../../../trainset/src/project/store.ts), [portable files](../../../trainset/src/project/transfer.ts) | Keep plain versioned project data independent of graphics. Store exact part placements, assembly references, permitted joint poses, build order and per-part locks. Keep price and local ownership outside the shared creation. Preserve revision IDs for the build and shopping exports. |
| [Track design](../../../trainset/src/track/design.ts), [parts](../../../trainset/src/track/parts.ts), [buying logic](../../../trainset/src/track/shopping.ts), [parts page](../../../trainset/src/parts/parts.ts) | Trainset already separates what sits on the table from purchasable packs and dated prices. Extend the same distinction to exact variants, printed and complete figures, packs, multiple sellers and physical vs visual extras. Always derive counts from placements, never from triangles or screenshots. |
| [Scenery placement](../../../trainset/src/world/plots.ts) and [catalog](../../../trainset/src/catalog) | Retain lightweight previews, loading detail on demand and a quick spatial filter. Add precise three-dimensional connectors, solid bodies, insertion paths, moving envelopes and support checks. A footprint can overlap a bridge safely underneath it. Footprints alone miss a rotor hitting a roof above. |
| [AI layouts](../../../trainset/docs/ai-layouts.md), [connector tools](../../../trainset/connector/tools.ts), [worker](../../../trainset/src/box/worker.ts), [unpack](../../../trainset/src/made/unpack.ts) | Let a prompt propose the same placement, assembly and edit operations as the user. Reapply them to a draft through the same checks and show the difference. A procedural shape with no physical decomposition stays in the sketch layer. Never allow a generated price or invented product code into a purchase. |
| [Stage](../../../trainset/src/render/stage.ts), [studio](../../../trainset/src/render/studio.ts), [lighting](../../../trainset/src/render/light.ts), [resolution](../../../trainset/src/render/resolution.ts) | Keep TypeScript, Vite, the UI components, Three.js and the main WebGL canvas. Batch repeated pieces while preserving an instance-to-placement lookup. The train stage skips transparent meshes when picking. Use an explicit selection layer so a clear windshield is selectable and a reflection effect is ignored. |

**Physical coordinates.** Use a precise local brick grid with named connection frames. In the [LDraw convention](https://library.ldraw.org/documentation/ldraw-file-format/ldraw-file-format-specification), a stud pitch is 20 units, a plate is 8 high and a brick is 24 high. Convert to scene coordinates at one boundary, including the vertical-axis flip. Retain hinge angles and special offsets. Rounding every connection to whole studs would break offset and side-facing builds. Preserve file license and attribution data for any geometry used from the [parts library](https://library.ldraw.org/documentation/policies-and-procedures/parts-library-policies-and-faq).

### Lighting and material lessons worth keeping

- **Model what changes the silhouette.** Real studs, molded edge radii, tile gaps and visible undersides give a close-up scale. Use the same physical placements for high detail and distant views. Batch repeated forms, simplify hidden detail and keep exact collision geometry independent of visual simplification.
- **Light the plastic with the environment.** Reuse the workshop reflections, sky fill, directional key and day/dusk controls. Rework the [lacquer material](../../../trainset/src/shaders/lacquer.glsl) for molded plastic, transparent material, metallic finishes and localized print gloss. Preserve the selected plastic color under neutral lighting. A highlight should move as the user turns a piece.
- **Keep contact shadows stable.** Carry over the [depth-aware contact pass](../../../trainset/src/shaders/contact.glsl) and [lens](../../../trainset/src/render/lens.ts) with symmetric samples. Retune radius, shadow bounds and bias at stud scale. Test odd and even viewport widths for dark bands on flat tiles. Update [cached shadows](../../../trainset/src/render/scenery-shadow.ts) at both the old and new positions when a piece moves.
- **Separate presentation from instructions.** Use the eight still samples after the view settles. Invalidate previous samples after an edit or joint motion. Offer a photographic view with selective focus and a neutral assembly view with crisp edges, no obscuring blur and new pieces emphasized. The two views must export identical counts.

[Trainset architecture](../../../trainset/docs/architecture.md) · [Material notes](../../../trainset/docs/finishes.md). The paths in this section refer to the sibling repository and reflect the checkout reviewed. This phase did not modify Trainset.

## 8. One example among many

The adult medieval sample can demonstrate a dense enclosed scene and one working mechanism. At roughly 2,500 pieces I would frame the view through twin gate towers, with a higher keep behind the enclosed village. Place two distinct open-backed shops, a market stall and a winding lane **inside** the walls. Make the rear wall lift off to reach interiors. A continuous moat and one hand-raised drawbridge give the model a strong front silhouette. Recessed windows, alternating roof heights and a limited accent palette add depth without requiring rare pieces everywhere.

For scale, [Lion Knights' Castle](https://www.lego.com/en-us/service/building-instructions/10305) has 4,514 pieces and [Medieval Town Square](https://www.lego.com/en-us/service/building-instructions/10332) has 3,304. A compact courtyard is more credible here than full interiors in every building. [Medieval Horse Knight Castle](https://www.lego.com/en-us/product/medieval-horse-knight-castle-31168) illustrates a working drawbridge and figures with 1,371 pieces. Compare a donor set only after measuring exact overlap with the actual design.

| One possible allocation | Pieces |
| --- | ---: |
| Supported base, banks and water | 360 |
| Walls and perimeter towers | 550 |
| Gatehouse and working bridge | 420 |
| Keep with a removable section | 390 |
| Two village shops and a market stall | 540 |
| Texture, street furniture and planting | 180 |
| Six to eight people and equipment | 60 |
| **Design target** | **2,500** |

**A reusable design trade-off.** A 48 × 48 stud square with a continuous four-stud outer band has 704 studs of surface area (48² − 40²). Before any interruptions, [88 dark blue 2 × 4 tiles at $0.18](https://www.lego.com/en-us/pick-and-build/pick-a-brick?query=4569836) would cost $15.84. [176 transparent light blue 1 × 4 tiles at $0.17](https://www.lego.com/en-us/pick-and-build/pick-a-brick?query=6510178) would cost $29.92. Both tile the band exactly. The first leaves 88 more pieces for detail and saves $14.08 but changes color, transparency and seams. Show that difference. Selective transparent highlights preserve some sparkle. The same calculation helps a harbor, pool or tiled plaza. Neither number includes the supporting base or a bridge.

**Mechanism test.** I made a small independent [moving-deck model and purchase files](bridge.md) to check a reusable hinge principle. Fixed cross holes hold an axle and round holes in the moving member turn around it. The sample uses only 38 existing parts. A crank-operated version would also need a drum, lift line or chain, travel stops and a way to hold the load. Test winding clearance, slack and access before including those parts. The sample is a hand-lift joint, with no crank or latch. The 2,500-piece scene remains a design brief, without a finished model, verified part count or vendor quote.

## 9. What to verify before making promises

Use the same checks on all of the following original test creations. The smallest ones expose different failure modes faster than a large showcase alone.

| Trial | Failure to force | Acceptance condition |
| --- | --- | --- |
| Mosaic or garden | One repeated element is available in only half the requested quantity | The shortage is shown in units, including any pack overage. No automatic color swap. |
| Shop and two people | A printed sign and two torsos share their shape with plain or different prints | Keep unique variants, preview a blank sign and provide either figure or components exactly once. |
| Vehicle or lifting arm | A friction pin replaces a freely rotating bearing, or a side panel traps an axle | Reject the functional change or reorder the step. The motion check includes the swept path. |
| Large creator import | 201, 301 and more than 500 unique mapped lines, repeated instances and an unknown custom piece | No dropped lines. Merging all batches and exceptions recovers every required item and quantity. Preview the actual cost and missing items for each destination. |
| Enclosed display scene | Walls block fingers or a moving section. A rendered effect hides an empty space. | Offer removable modules, a physical-only view and an assembly sequence someone else can reproduce. |

**What I could test offline.** I split and recombined all 838 inventories by their exact catalog pairs, with limits of 200 and 300 lines. All 1,676 trials recovered every quantity. At 200 lines, 381 inventories needed multiple groups. At 300, 225 did. These are counts before supplier mapping. The [file checks](../../tools/verify-lists.mjs) also cover 22 boundary cases, duplicated quantities, separate print IDs, invalid inputs and the arithmetic in the seven-set retail summary. Run `node tools/verify-lists.mjs` with Node 24 from the project root. [The same CSV writer](../../tools/batches.mjs) generates both pilot options. No files were submitted to stores.

**Sequence for the product.** First demonstrate a small editable creation from an empty table with one character, a movable component and an independent physical build. Then verify real imports and price quotes for identical lists in the US, Germany and a market without BrickLink access. Record delivered price, missing quantities, parcels and elapsed time. Only after comparing quoted vs received variants and testing the remedy for shortages should the product promise full fulfillment.

### Data and scope

- **Source files.** [Rebrickable downloads](https://rebrickable.com/downloads/) for sets, inventories, inventory parts, minifigs within inventories, parts and element mappings, retrieved 27 December 2026. The [inventory rows](https://cdn.rebrickable.com/media/downloads/inventory_parts.csv.gz) and [element mappings](https://cdn.rebrickable.com/media/downloads/elements.csv.gz) are historical. The public data can change. No complete source catalog or product photos are redistributed here.
- **Method.** Numeric set IDs ending in `-1`, years 2020–26, within 10% inclusive of one of seven targets, and a nonempty version-1 parts inventory. Exclude marked spares. Expand the listed minifigures by their version-1 component quantities and merge exact Rebrickable part number plus color pairs. This includes non-spare accessories or sheets if present. The nominal count selects a band. Expanded records supply the quantities. The 10th and 90th percentiles use nearest rank. Even-size medians use the arithmetic midpoint. Historical set mixes, especially the small 6,000 group, cannot predict every user creation.
- **Price method.** [US Pick a Brick](https://www.lego.com/en-us/pick-and-build/pick-a-brick) listings observed on the report date, in cents. Sample element IDs were checked against the downloaded element, design, part and color mapping. Blank fields mean a mapping was not recorded. Prices, stock, upload limits, quotations, international eligibility and fulfillment terms can change. No supplier import, checkout, partnership, shipping trial or physical build was performed.
- **Reproduction.** From this repository, run `node tools/inventories.mjs /path/to/csv-folder` with the six uncompressed CSVs named `sets`, `inventories`, `inventory_parts`, `inventory_minifigs`, `parts` and `elements`. The [script](../../tools/inventories.mjs) compares the computed tables to the saved files. Use `--write` only to generate a new snapshot. [Size bands](sizes.csv) · [2,500-piece comparisons](references.csv) · [Prints](prints.csv) · [Catalog coverage](coverage.csv) · [Frequent variants](frequent.csv) · [Element prices](us-elements.csv).
