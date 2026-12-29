# Bricks Yard

Describe your idea in Claude Code, ChatGPT or Codex. Attach a photo or sketch in the conversation, set a target and review a rough 3D layout. Once you approve it, your agent builds the model from catalog parts. Watch in the browser, make a final adjustment if you like, and follow the instructions in real bricks.

[Open Bricks Yard](https://bricksyard.app/) · [Design with AI](https://bricksyard.app/?design) · [Italian Coastal Village](https://bricksyard.app/?sample=porto-lume) · [Village at dusk](https://bricksyard.app/?sample=porto-lume&light=dusk) · [Alderwick Castle](https://bricksyard.app/?sample=alderwick) · [Istanbul Waterfront Houses](https://bricksyard.app/?sample=arnavutkoy)

![Bricks Yard with the live Porto Lume model and the Design with AI button](docs/images/porto-home.png)

## Design in conversation

1. Choose **Design with AI** and describe the set. Tap the piece count to choose **About**, **Exactly** or **At most**.
2. Choose an app. **Claude Code** opens in the cloud. The first time, choose **Connect Claude Code**, then **Add to Claude**. Choose **Add** in Claude and return to **Open in Claude Code**. Pick **No repository**, attach any reference images and send the request. You can also choose **ChatGPT**, **Claude Code CLI** or **Codex**.
3. Keep the private preview open. Refine the layout in chat. After approval, the agent writes construction sections, checks connections, inspects views, corrects errors and finishes the model.
4. Choose **Open set** when it is finished. **Modify with AI** is the quickest way to change it and works on a private copy, including your manual changes. You can also edit any brick yourself. Use **Buy bricks** to get shopping lists for the finished model. **Instructions** and **Parts list** follow the same edits.

Ready-made sets open the same way. Your first change to one saves a copy in **My sets**, so the original stays as it is and later releases never touch your work.

Online drafts expire after 30 days without changes. My sets is local to the current browser and site. Download the project or interactive guide to take it elsewhere. Read the [agent workflow, privacy and deployment notes](docs/ai-sets.md) or inspect the [optional plugin](plugin/README.md).

## Porto Lume, Italian Coastal Village

Explore the harbor, café, terraced houses, bell tower, lighthouse and lemon grove. Ten minifigures, a fishing boat and a sailboat are included. Five close-up views accompany the overview.

| What the checks counted | Result |
| --- | --- |
| Real components, including all kits | 2,500 |
| Editable placements | 2,380 |
| Distinct LEGO element numbers | 230 |
| Footprint | 56 × 40 studs, approximately 44.8 × 32 cm |
| Interactive instructions | 30 named sections, 223 steps |
| US parts estimate on December 27, 2026 | $470.29 before tax, shipping and fees |

The [source modules](examples/porto-lume) ran through the same MCP server and isolated browser workshop available to creators. A replay checks every placement and inventory line against the downloadable set. It forms one connected assembly with a valid insertion order. No branch of eight or more components was found hanging from a single stud. Physical stability, access and seller stock still need verification.

[Complete download](output/porto-lume.zip) · [Interactive guide](output/porto-lume/porto-lume-interactive.html) · [Editable project](output/porto-lume/porto-lume.brickyard.json) · [Orders and LDraw files](output/porto-lume/README.md)

## Run it

Use a recent browser with WebGL 2. The public website needs no local server. To develop locally, use Node.js 24 and pnpm 10.14 with the locked dependencies. Run these commands in separate terminals.

```sh
pnpm dev
pnpm dev:connector
```

The [local site](http://127.0.0.1:5191/) uses port 5191. Its local MCP endpoint is `http://127.0.0.1:5193/mcp`. Refresh to pick up source edits. Run `pnpm build` to prepare the static website, [standalone editor](dist/brickyard.html) and interactive guides. Browser-only editing, instructions and order files work offline. The quote button needs the online editor and the connector. Release both together for live pricing.

## Fine-tune a set by hand

1. **Start a set.** Choose **New set**, give it a name and choose a piece target. A target is a reminder unless you turn on **Stop adding pieces at the target**. Every part in a person, window or bridge counts. Start empty or choose a studded base. Width and depth range from 8 to 64 studs each, with ten surface colors. Where several plates meet, another layer spans the seams.
2. **Place parts.** Search by shape, color, design or element number. Try `2x4`, `dark red slope`, or `#6451128`. Click a brick and then the table to make several copies. Drag it from the library for one. Turn with **R**. A red preview explains an overlap or missing connection. Select a person to choose their legs, torso, head and headwear.
3. **Work at the scale of a scene.** Shift-click to select more parts. **U** adds pieces that would lose their support if the selection moved. **Repeat selection** makes rows, floors and stacks. Straight brick walls can use staggered joints when matching half-length ends exist in that color. The paint menu can change one color across the set. Preview the changes, cost and any unavailable shapes before applying.
4. **Reuse your work.** Select an assembly and choose **Save as set**. In [My sets](http://127.0.0.1:5191/?sets), choose **Insert** to place an editable copy beside another build. You can also copy and paste across open sets in the same tab. **X** hides upper layers while you work inside. Hidden pieces still count and block overlaps.
5. **Keep a copy.** Bricks Yard saves projects in this browser. Download the project as `.brickyard.json` for backup or to move to a different browser. Opening a downloaded file creates an independent copy. Use **Save interactive guide** to give someone a self-contained HTML file with the model, editor, parts and instructions. Your other projects and owned quantities stay behind.

Open **Build checks → Structural advisories** in the project menu to highlight long seams, corners, thin walls and overhangs. Each suggestion includes a location, a repair and, when available, the instruction step to inspect. A single post can use identical bricks throughout. For a wall, try to span the joints between neighboring stacks. See [the checks and the three revised sets](docs/build-checks.md#structural-advisories).

[Try a small harbor beacon](https://bricksyard.app/?assist) or use [the older, file-based design exchange](docs/ai-designs.md) to bring a proposal into the editor.

## Follow the instructions

Open **Instructions**. Choose a numbered bag or tap a part on the model to find its bag. Bags are virtual sorting groups. Suppliers may deliver pieces in a different arrangement. Tap the bag icon to gather just those pieces. The checkboxes for sorting and building are independent.

![Alderwick tower instructions with four real curved pieces repeated over three layers](docs/images/tower.png)

- **Play step** shows parts landing on the connecting studs. Turn the model to see behind a wall. Earlier pieces appear pale. **Show only new parts** hides them.
- **One at a time** shows an individual [position diagram](docs/images/placement-detail.png) and the height in plates. Three plates equal one ordinary brick. **Assembly guide** opens the smaller steps for a kit such as the bridge.
- **View part** gives the real element number, an interactive close-up, the LEGO color name, quantities, estimates and a retailer link. Try [the round brick from the tower](http://127.0.0.1:5191/?sample=alderwick&bag=6&step=1&part=6451128).
- **Edit step** or **Edit bag** selects the displayed group in the builder. The pencil next to **Play step** on the first tower step selects all twelve quarters. You can save the group for another scene. If a group has unsupported parts, include their supports before copying.
- Check off a placement, step or bag. Simply looking ahead leaves earlier steps unchecked. A different element, location or rotation clears that placement’s progress.
- Use **Build stages** in the project menu to organize custom builds. Long unnamed sections split into smaller bags automatically. If pieces move forward to keep them accessible, a short reminder appears on that step. Try [the bell tower section](https://bricksyard.app/?sample=porto-lume&bag=13&step=1).

## Alderwick Castle

A 56 × 56 stud display model with a tiled moat, a hand-lifted drawbridge, gatehouse, round towers, a keep, three village buildings, market stalls, a fountain, trees and ten people. Its nominal base is about 44.8 × 44.8 cm. The model uses existing catalog elements throughout. No bespoke mold or print is required.

| Quantity | What it counts |
| --- | --- |
| 2,500 | Purchased pieces, including all kit components |
| 2,341 | Editable placements |
| 184 | Distinct LEGO element numbers |
| 17 | Named bags in the illustrated guide |
| $538.88 | Estimated US parts total on 27 December 2026, before tax, delivery and fees |

In the [tower step](http://127.0.0.1:5191/?sample=alderwick&bag=6&step=1), four standard quarter-circle bricks make an eight-stud circle. Build three layers with twelve bricks. The full model uses 136 of [element 6451128](https://www.lego.com/en-us/pick-and-build/pick-a-brick?query=6451128), design 2577. At the observed US price of $0.61 each, that line contributes $82.96. Verify the quantity the store will accept.

Try [the 13-piece round tower study](output/round-tower/README.md) on one plate before committing to the large build. The [two-step guide](output/round-tower/round-tower-interactive.html) works offline. Its two shopping lines are a separate practice order.

[Download the castle and tower study together](output/alderwick.zip). Each folder has its own instructions and parts list. The twelve quarters for the study are already in the castle order.

[Offline instructions](output/alderwick/alderwick-interactive.html) · [All sample files](output/alderwick/README.md) · [Editable project](output/alderwick/alderwick.brickyard.json) · [LDraw geometry](output/alderwick/alderwick.ldr) · [Pick a Brick CSV](output/alderwick/alderwick-pick-a-brick.csv) · [BrickLink XML](output/alderwick/alderwick-bricklink.xml) · [Checklist](output/alderwick/alderwick-checklist.csv)

![The village square in the dark theme](docs/images/village-dusk.png)

## Arnavutköy, Istanbul Waterfront Houses

Two timber houses on the Bosphorus, designed in a conversation from photos of the real street. The floors lift off to show a kitchen, a bay window salon, a music room and a painter's attic. A coast road, a quay, a fishing boat and five people complete the scene.

| What the checks counted | Result |
| --- | --- |
| Real components, including all kits | 4,321 |
| Editable placements | 4,209 |
| Distinct LEGO element numbers | 216 |
| Footprint | 56 × 48 studs, approximately 44.8 × 38.4 cm |
| Interactive instructions | 16 named sections, 368 steps |
| US parts estimate on December 27, 2026 | $861.64 before tax, shipping and fees |

It is one connected assembly with a valid insertion order and has not been built in real bricks. Run `node tools/pack-set.mjs <project.brickyard.json> arnavutkoy` to repack it from a downloaded project.

## Prepare an order

1. Choose **Buy bricks**, select a store and set **Ship to**. The app remembers your preference. It subtracts any quantities you entered in **Parts list**.
   Choose [**Compare prices**](docs/images/price-compare-spain.png) in the online editor for LEGO only, LEGO first, Brick Service first and Best price. Select a row to see its charges, missing pieces and exact lists. **Best price** favors covering the most pieces and compares delivered costs for the same quantities. It requires known delivery rates and a common currency. Choose **Refresh prices** for fresh checks.
2. With **Brick Service**, choose **Check price** in the online editor. The app sends eligible part numbers, colors, quantities and the country through its own connector. Open **Outside quote** to see what the price leaves out and why. Printed parts and uncertain variants are excluded up front.
3. The online editor automatically checks [regional prices](docs/images/price-helmet.png) and listings for the remaining element IDs at **LEGO Pick a Brick**. Choose LEGO first to check the whole request. Click an [out-of-stock warning](docs/images/lego-spain-sold-out.png) to jump to those pieces. The smaller CSV requests only IDs listed as available without reported problems. The full file includes everything in the current request. Upload just one version and check the quantities on LEGO.com.
4. Choose **Show in model** to highlight every use. The arrows move through the current list. **Try replacement** previews a compatible catalog element. Compare it with **Original** before applying it to every use. Confirm removal only after checking what else it affects. Edits are undoable and require a new price check.
5. The **Checkout preview** shows the exact quantities in the Brick Service quote and what remains outside it. Simulation creates no order. Check prices, prints, quantities and shipping with the store before paying.

[Open locally](http://127.0.0.1:5191/?sample=alderwick&buy) · [Brick Service](docs/images/buy-quote.png) · [LEGO](docs/images/buy-lego.png) · [Model preview](docs/images/buy-replace-dark.png) · [Checkout](docs/images/buy-checkout.png) · [Verification and limitations](docs/plans/parts-price-comparison.md)

**Saved quotes** reopen for the same project, country and quantities. Up to six recent quotes stay in the browser. After 15 minutes you can still inspect the breakdown for up to 24 hours from the check. Refresh to see a current price. Failed checks preserve the previous quote. Offline guides support LEGO lookups and files.

**Parts list** accepts a CSV with `elementId` and `quantity` columns, or a checklist with **Owned** filled in. Review matches, excess quantities and unknown numbers before applying. Owned quantities stay with this project in this browser. Select **Estimate** to sort by cost, or click a quantity under **Used** to see how many pieces go in each bag. For example, [split the 136 tower bricks](http://127.0.0.1:5191/?sample=alderwick&parts=6451128) into 120 for the lookout and 16 for the royal spire. [See the breakdown](docs/images/where-used.png).

The editor offers 884 preset shape and color choices across 150 shapes and assemblies, plus customizable people. The [source table](docs/sourcing/catalog.csv) contains 921 US listings, including individual components and alternative parts. The library uses a dated US snapshot. **Compare prices** uses regional LEGO listings and the Brick Service quote. Neither store check reserves stock or confirms warehouse counts. The six flagged BrickLink lines for Alderwick need a variant check. Use the exact LEGO IDs in the checklist for printed parts.

**Physical limits.** The editor checks a stud grid, collision masks, support and connections. It supports upright parts, quarter turns, and a small set of explicit assemblies. The drawbridge moves by hand. The glow in the dark theme is a visual effect. Figure artwork is illustrative. Review [the physical checks and limitations](docs/build-checks.md) before buying. The digital castle is connected and has 17 groups to inspect for single-stud support. It has not been built in real bricks.

## Controls

| Action | Mouse or key |
| --- | --- |
| Orbit, pan, zoom | Drag, right-drag, scroll. Use two fingers to pan or zoom on touchscreens. |
| Focus, home, top | Double-click a part, **F**, **T** |
| Select, pan, paint, pick a part, erase | **V**, **H**, **B**, **I**, **E** |
| Rotate, move, duplicate, delete | **R**, **M**, **D**, **Delete** |
| Add to selection, include supported parts, nudge | **Shift-click**, **U**, arrow keys |
| Layers, lower, raise | **X**, **[**, **]** |
| Undo, redo, copy, paste | **⌘ Z**, **⇧ ⌘ Z**, **⌘ C**, **⌘ V**. Use **Ctrl** on Windows or Linux. |
| Library search, grid, light or dark theme, focus mode | **/**, **G**, **L**, **Shift F** |
| Previous or next instruction, return to bags | **←**, **→**, **Esc** |

## How it fits Trainset

Both projects use Vite, TypeScript, Three.js 0.180, UI SDK and native Node tests. The editor follows Trainset’s split between plain project data, catalog definitions, placement rules, interaction and rendering. The workbench reuses the studio reflection cards, soft shadows, contact shading, post-processing, steady-camera sampling, catalog photographer and standalone export approach. The main changes are stud-scale coordinates, plastic materials, instanced molds and a build sequence that expands to shopping IDs.

| Responsibility | Files |
| --- | --- |
| Design handoff, private preview and deterministic workshop | [home](src/start/home.ts), [design](src/start/design.ts), [live page](src/live/page.ts), [sandbox](src/box/worker.ts), [construction kit](src/build/kit.ts) |
| MCP service, revisions, checks and agent instructions | [tools](connector/tools.ts), [rooms](connector/room.ts), [reports](src/live/check.ts), [guide](connector/guide.ts) |
| Reproducible sample | [Porto Lume modules](examples/porto-lume), [replay](tools/check-live.mjs), [packing](tools/pack-village.mjs) |
| Versioned project, undo history, browser storage and interchange | [format](src/project/format.ts), [draft](src/project/draft.ts), [store](src/project/store.ts), [transfer](src/project/transfer.ts), [LDraw](src/project/ldraw.ts) |
| Parts, colors, assemblies and component transforms | [catalog](src/catalog/parts.ts), [prices](src/catalog/stock.ts), [layout](src/parts/layout.ts) |
| Connections, grouping, stages, instructions and purchasing | [build](src/build), [castle authoring](src/sets/alderwick.ts) |
| Interaction, camera, environment, finished surfaces and shaders | [desk](src/interface/desk.ts), [builder](src/interface/builder.ts), [render](src/render), [shaders](src/shaders) |
| Optional design exchange and offline packaging | [connector](connector/tools.mjs), [design parser](src/build/design.ts), [portable guide](src/project/portable.ts), [build tool](tools/offline.mjs) |

## Verification and sources

```sh
pnpm test
pnpm build
pnpm sample
pnpm check:browser
pnpm check:live
pnpm check:live --mobile
pnpm sample:village
```

The browser check uses an isolated profile in an existing Chrome browser and a temporary loopback preview on port 5192. The live test and village replay need the two local servers above. Run `pnpm check:live --village --edit-village` to test a complete rebuild, change one window and verify an offline export. See the [independent geometry and catalog checks](docs/build-checks.md).

- [Supplier and fulfillment research](docs/sourcing/README.md) and [illustrated supplier report](output/pdf/creator-sourcing.pdf)
- [Seven US inventory checks](docs/sourcing/retail-summary.csv), [48 retail observations](docs/sourcing/us-elements.csv) and [49 comparable inventories](docs/sourcing/references.csv)
- [38-piece mechanism and order files](docs/sourcing/bridge.md)
- [LDraw contributors and licenses](public/ldraw-credits.txt) and [software credits](public/third-party.txt)

## License

Bricks Yard is available under the [MIT License](LICENSE). Bundled third-party material keeps its own terms, including the LDraw part geometry, the Archivo typeface and the software listed in the credits above.

Bricks Yard is independent of the LEGO Group and of the retailers named above.
