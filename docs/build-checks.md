# What the build checks establish

In [Porto Lume](https://bricksyard.app/?sample=porto-lume) or [Alderwick](https://bricksyard.app/?sample=alderwick), choose **Build checks** from the project menu. Select a row to inspect a group on the workbench. The same checks work on new designs.

## Porto Lume

The [source assemblies](../examples/porto-lume) produce 2,380 catalog placements with 2,500 physical components. The same 231 distinct element IDs appear in the MCP inventory and shopping files. Replaying all 223 steps on an empty grid confirms that each part can be inserted in that order. The model has one connected assembly. The narrow-joint check flagged no branch of eight or more components held by one stud.

An independent geometry pass used the [LDraw export](../output/porto-lume/porto-lume.ldr) at a sampling interval of 0.25 LDraw units. It examined 2,560 meshes, 3,668 nearby pairs and 97,556,907 samples. It skipped 58 samples on open or inconsistent surfaces. The 133 nominal intersections were inside window or figure assemblies or at the foot-to-stud connections of minifigures. No additional interference appeared in the sampled geometry. The authoring checks and this separate sampled mesh pass have different scopes. Newly generated sets receive the grid and connection checks automatically.

For a physical trial, start with a section of the elevated terrace, the roof and the bell tower. Check overhangs, roof support, finger access between neighboring buildings, and the grip of the sail, lantern and trees. Neither balance nor the force needed to connect and separate parts has been measured. The display has no motors or electronics. The agent preview and editor simulate the lighting.

## What to try before buying 2,500 pieces

| Try | What to look for |
| --- | --- |
| [Three courses of the round tower](../output/round-tower/README.md) | Fit four quarter-circle bricks on a spare 8 × 8 studded surface. Repeat twice, keeping the square corners together. Check the arcs, seams and grip. All four columns share the plate. |
| [The hand-operated bridge](sourcing/bridge.md) | Assemble the 38-piece unit on its own. Check axle insertion, the resting surface and the swing with a hand supporting the deck. Then check access with the approach and gate in place. |
| A strip of the foundation | Join plates across the seam before adding the next layer. Rest the assembly on a flat table and check flex. Carry a large finished build on a tray. |
| A tree, a decorative post and a roof corner | Try light sideways pressure and test how easily the joint releases. Reinforce a thin trunk or treat the tree as removable if you plan to transport the model. |
| One character and one door | Compare the printed element photos with the intended costume. Check the headwear and foot position. Fit the door inside the frame and try the full swing before filling in its surroundings. |

![A single curved tower element, with step, bag and set quantities and the LEGO color name](images/quarter.png)

## Digital checks on Alderwick

| Check | Result | Boundary |
| --- | --- | --- |
| Purchase accounting | **2,500 pieces**, 2,341 editable placements, 184 element numbers. All have a dated US listing and part/color mapping. | A quantity of 136 on a shopping list does not establish that a retailer has 136 available. |
| Placement | One connected assembly. No unsupported elevated placements or overlapping occupied cells. | This checks a stud grid. Weight, clutch strength and flex remain unmeasured. |
| Build order | All 2,341 placements appear exactly once in 17 named bags. A support or a part under an overhang is scheduled while it remains accessible from above. | A hand, tool or separate mechanism may need more space. The guide installs preassembled kits as units. |
| Narrow supports | **17 groups** with at least eight physical pieces behind a single stud. Fifteen are trees. Two are decorative posts at the great hall. The largest two groups contain 19 pieces each. | A warning identifies where to inspect. Eight pieces is a reporting threshold, not a strength rating. |
| Drawbridge | Four aligned bores, two joined bases, a 15-piece moving deck and one axle. The separate checker samples 901 poses at 0.1° intervals between 0° and 90°. [Another test](../tests/motion.test.mjs) confirms the 15 animated meshes stay inside the reserved space for all four rotations and that neighbors leave that space clear in the castle. | The motion checks use geometric bounds. The axle stays horizontal. There is no winch or positive catch. |
| Marketplace conversion | All 184 element numbers map to BrickLink part and color codes. Six lines merit a closer look. | Five leg colors and a printed head have variant mappings. Check the [sourcing table](../output/alderwick/alderwick-sourcing.csv) and seller pictures. |

### Why a rounded brick can be ordered

The tower is an example of a standard molded part that would be difficult to approximate with rectangular bricks. The [US LEGO listing](https://www.lego.com/en-us/pick-and-build/pick-a-brick?query=6451128) calls it a 4 × 4 quarter circle. Design **2577** identifies the shape. Element **6451128** identifies the Medium Stone Grey version. [Brick Owl](https://www.brickowl.com/catalog/lego-medium-stone-gray-brick-4-x-4-round-corner-2577) lists the same element under its marketplace name.

The digital footprint has 11 usable studs and reserves the outer curved rim against overlap. The [first step in bag 6](http://127.0.0.1:5191/?sample=alderwick&bag=6&step=1) places 12 in three courses. Bag 6 uses 120. The royal spire uses another 16. The [13-piece test](../output/round-tower/README.md) copies all 12 positions and orientations onto a separate plate.

![Four quarters per layer, repeated three times on a single test plate](images/round-layers.png)

### How the editor checks a model

[Board](../src/build/board.ts) records the low and high occupied heights, stud availability and underside attachment points in each grid column. The back left corner of the footprint is the placement origin. A regular brick spans three plates vertically. The editor uses a horizontal 512 × 512 stud workspace and a 500-plate height limit. The current import and edit limits are 10,000 purchased pieces and a cumulative footprint of 500,000 studs across all levels.

A piece can touch the table or connect to a stud below. Smooth tiles cannot support a connection. A long plate can bridge a gap. The mask for a slope leaves only the high row usable. Shaped parts have their own occupied cells. The mask reserves room for the drawbridge swing, a closed door handle, standing arms and projecting toes. A low part can still fit under a hand or banner. The full opening arc of a door is a manual check.

[Connectivity](../src/build/connectivity.ts) counts physical attachments, then looks for a large section held by an individual stud. Independent models sitting beside each other can be a valid layout. **Build checks** lists the separate assemblies. The [instruction planner](../src/build/guide.ts) also checks a different question. A low plant under a flag may need to go in first, even though it supports no part of the flag. The guide can therefore move such a placement into an earlier bag without changing the owner’s editing stages.

[Starter bases](../src/build/base.ts) use a two-dimensional plate layout. The upper face uses the chosen color and favors fewer plates, with US price breaking ties. A second layer spans seams when the surface has multiple plates. The test visits all 1,000 size and color combinations, checks both faces, counts coverage cell by cell, checks each seam and reconciles the order file.

### Independent geometry review

The [LDraw export](../output/alderwick/alderwick.ldr) describes the model in nominal library geometry. Each order component has a `0 !BRICKYARD` record. A purchased torso includes its arms and hands. Purchased legs include several meshes too. The file therefore has **2,560 displayed meshes** and **2,500 order records**. Use the CSV for shopping. Torso and head artwork in the browser is illustrative.

The optional [solid sampling tool](../tools/check-fit.mjs) casts vertical rays through the independent LDraw meshes. With a spacing of 0.5 LDraw units, it examined 3,562 neighboring pairs in the castle. One of 30,090,673 bounding-box samples had an inconsistent surface and was skipped. It reported 190 nominal intersections.

- 144 occurred at stud interfaces with the quarter-circle brick. All 6,052 sampled contacts under those bricks fall inside the supporting studs’ nominal six-unit radius and four-unit height.
- 20 occurred where the ten figures’ feet grip studs.
- 26 were within figure geometry, including the upper arms, headgear and hair. The hair meshes 92081 and 62810 have the largest nominal interference with the reference head in this castle.

I also checked the isolated 13-piece tower at four times the horizontal sampling density in each direction. All 8,605 contact samples fall within the stud cylinders. There are no sampled overlaps between neighboring quarters. These observations need physical interpretation. The method cannot distinguish every intentional press fit from a true interference, and features can fall between rays. During development, it revealed five sets of toes intersecting paving. All five figures now stand on raised plates. Wider paving tiles preserved the overall count.

A second fixture puts one representative of each of the 150 shapes and assemblies on a plate and caps each advertised top stud. It produced 43 nominal contacts at the same kinds of interfaces and at a leaf cluster. A separate [volume check](../tools/check-volumes.mjs) compared 823,227 triangle vertices to their reserved cells. All were inside the modeled envelopes to within 0.05 LDraw units. A vertex check can miss geometry between vertices. Conservative cell masks can also reject plausible close fits.

## Repeat the checks

From the repository root, install the locked dependencies and run the core and browser tests.

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
pnpm sample
pnpm check:browser
node tools/verify-lists.mjs
node tools/bridge.mjs
node tools/verify-bridge.mjs
```

The browser test opens a temporary loopback site and fresh Chrome profiles. It covers desktop, touch, several narrow widths, downloads, the local preview format and offline files with the network disabled. It compares exported contents with expected quantities. The tests do not send data to suppliers.

The [10,000-piece test](../tests/scale.test.mjs) uses a separate design with a 64 × 64 stud base and different layers of color. It checks every placement through import, the build sequence and the order files. The browser test reopened the design, exported the same 10,000 placements, reached the last of 71 automatically divided bags and compared all six CSV downloads. This checks the count limit for a simple design. Detailed assemblies and larger occupied areas can have different performance.

For the geometry checks, place the [official LDraw archive](https://library.ldraw.org/library/updates/complete.zip) on disk. Set the example path to your copy. The test writes temporary files under `.local/`.

```sh
LDRAW=/path/to/complete.zip
mkdir -p .local
cp output/alderwick/alderwick.ldr .local/castle.ldr
python3 tools/solids.py "$LDRAW" .local/castle.ldr
node tools/check-fit.mjs .local/castle.ldr 0.5
cp output/round-tower/round-tower.ldr .local/round-tower.ldr
python3 tools/solids.py "$LDRAW" .local/round-tower.ldr
node tools/check-fit.mjs .local/round-tower.ldr 0.125
node tools/fit-fixture.mjs
python3 tools/solids.py "$LDRAW" .local/fixture.ldr
node tools/check-volumes.mjs
node tools/check-fit.mjs .local/fixture.ldr 0.5
```

For the optional source audit, use the same dated [Rebrickable data](https://rebrickable.com/downloads/) and saved US Pick a Brick listing pages. The [audit script](../tools/verify-stock.py) expects `elements.csv` and listing files named `appears<set>_<page>` or `localtheme<set>_<page>`. It checks the HTML design number, exact product identifier, USD price, availability and color names against the [catalog](sourcing/catalog.csv). The [BrickLink conversion script](../tools/bricklink.py) takes `part_mappings.csv` and `color_mappings.csv` with optional gzip compression. Source archives and retailer HTML are external research inputs. The app and its normal test suite do not need them.

```sh
pnpm offers
python3 tools/verify-stock.py /path/to/observations
python3 tools/bricklink.py /path/to/observations --check
```

Listing details can change. No physical build, live retailer import, order, delivery or supplier agreement was completed.
