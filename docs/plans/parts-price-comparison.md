# Compare LEGO and Brick Owl prices

**Parked on 28 December 2026.** Resume when ordering is revisited. The existing builder and Parts list stay unchanged for now.

## What the builder sees

Add **Find cheapest option** to the existing **Parts list**. Start with new, genuine LEGO pieces and US delivery. Use the same flow for every creation.

1. The builder enters any parts they already own and clicks once to compare prices.
2. Show the LEGO Pick a Brick total, the Brick Owl total and the best complete split found. Highlight the lowest total and savings against LEGO. Show when prices were checked and which delivery costs are included.
3. For each supplier in the winning option, show the piece count, subtotal, **Download CSV** and **Open store**. The builder uploads the list and checks out at each store. If one supplier wins outright, show only that supplier’s shopping file.

Keep the comparison out of the building canvas. Leave seller selection, payments and checkout to the stores. No new customer accounts, price charts, advanced settings or BrickLink price comparison in the first version.

## Example from Alderwick Castle

These are US observations from 28 December 2026 for the original castle before the wall and floor revisions. The [current parts list](../../output/alderwick/alderwick-pick-a-brick.csv) has different quantities. They give us a test case for the design. Prices and stock can change.

| Option | Pieces | Estimated total |
| --- | ---: | ---: |
| LEGO only | 2,500 | $538.54 |
| [Brick Owl only](../../output/prices/evidence/brick-owl-us.png) | 2,500 | $632.66 |
| **Lowest split checked** | **2,500** | **$464.83** |

- **LEGO Pick a Brick** supplied the estimate for 136 curved bricks, 15 plates measuring 16 × 16, nine plates measuring 8 × 16 and 40 components for ten figures. Those 200 pieces totaled **$182.99**.
- **Brick Owl** quoted **$281.84** for the remaining 2,300 pieces across four stores, including shipping to the US.

The split saved **$73.71 (13.7%)** against LEGO alone. This assumes free standard shipping from LEGO and excludes taxes and any import duties. No order was placed.

## How to compare

- Start with the [existing shopping calculation](../../src/build/shopping.ts). Expand assemblies into purchasable elements, deduct owned quantities and preserve exact element IDs, colors, prints and quantities.
- Compare both single-supplier options. Then try keeping specialty pieces with LEGO, followed by a split that also keeps minifigure components and large plates with LEGO. When reliable unit prices and availability are available, try a price-based split too. Use these categories to propose candidates for any set. Do not hard-code the castle split.
- Reprice each proposed Brick Owl list as a whole because shipping and store minimums can change with the mix. Include applicable LEGO service fees and shipping. Identify unknown costs and incomplete quotes. Only rank options that cover every required piece. Describe the winner as the **lowest complete total checked**.
- Generate the two CSVs from the winning allocation. For every element, the two order quantities must add up to the exact quantity still needed. Skip empty orders. Recalculate when the project, owned quantities or destination changes.

## When work resumes

Check the [Brick Owl API documentation](https://www.brickowl.com/api_docs) for current terms, shipping coverage, quotas and exact color-specific identifiers. The proposal uses one server-side operator key and linked Brick Owl attribution. Keep credentials out of the browser and exported files. The documented catalog quote limit at planning time was 300 distinct items per request and 100 requests per day per method. Cache recent quotes by exact quantities, destination and condition, and request fresh quotes only on demand.

Keep the existing shopping downloads available if live pricing is unavailable. If a list exceeds a quote limit or a supplier cannot match a part, explain the gap. Never present an incomplete price as a saving. Do not place orders or modify store carts automatically.

Before release, verify the example above with saved prices, a custom set with owned parts, a single-supplier winner, a fully owned set, and unavailable or oversized quotes. Confirm that combining the downloads reproduces the remaining shopping list exactly.
