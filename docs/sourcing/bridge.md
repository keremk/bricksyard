# Small moving deck · 38 pieces

This optional feasibility study tests one pivot that could also be used for a vehicle ramp or loading dock. It has an 8 × 12 stud base and a 6 × 8 stud moving leaf. The leaf lifts by hand. The model has no winch, chain, counterweight or open-position lock.

[Back to the sourcing report](README.md) · [LDraw model](bridge.mpd) · [LEGO CSV](bridge-pick-a-brick.csv) · [BrickLink XML](bridge-bricklink.xml) · [Alternative LEGO CSV with two guards](bridge-and-guards-pick-a-brick.csv)

## How to read the files

- The LDraw MPD contains the base and a nested leaf with its origin on the pivot, plus building steps. Use [Studio's import guidance](https://studiohelp.bricklink.com/hc/en-us/articles/6502277722647-Import-formats) for independent inspection. The CSV and new-condition Wanted List XML describe the same 38 placements.
- The alternative CSV already includes the bridge. It adds two each of four [figure components](https://www.lego.com/en-us/pick-and-build/pick-a-brick?query=6554425+6538809+6037507+6283884), taking the list to 46 pieces and 16 distinct elements. The people are optional shopping examples and are not placed in the MPD. **Use one list only.**
- The [US element listings](https://www.lego.com/en-us/pick-and-build/pick-a-brick?query=4211408+4211194+4211395+4211111+6510178+4211356+370726+4211385+4211088+6178919+4569836+6397821) were recorded on 27 December 2026. Parts total $7.17 or $14.17 with both guards, before service, delivery and tax. Confirm exact color and quantity at the supplier. [Price observations](us-elements.csv)

## Assembly plan to test

Hold the base with the hinge at the far end. Count rows 1–12 from back to front and columns 1–8 from left to right.

1. Lay two light gray 6 × 8 plates side by side along their eight-stud edges. The seam runs across the base between rows 6 and 7.
2. Connect them with four dark blue 2 × 4 tiles running lengthwise across rows 5–8. Add two transparent 1 × 4 tiles across row 9.
3. Build the two pivots on the outer columns, rows 3–4. Put a dark gray 1 × 2 brick under each **cross-hole** Technic brick. Face the holes across the width of the base.
4. Make the landing at rows 10–11 with two side-by-side 2 × 4 bricks. Stack two layers of 2 × 4 plates, then tile the top with four 1 × 4 tiles. The smooth surface allows the leaf to lift freely.
5. On the underside of the separate 6 × 8 medium nougat plate, put a **round-hole** Technic brick along each outer edge at the rear two rows. Cover the top with six parallel lines of two reddish brown 1 × 4 tiles. The bearings belong to the moving leaf.
6. Rest the leaf between the piers, over columns 2–7 and rows 3–10. Align all four bores and slide the black 8L axle in from the side. The exterior cross holes restrain the axle. The two round holes let the deck rotate. In a larger structure, install the axle before enclosing the sides.

## Evidence and limits

Run `node tools/bridge.mjs` to check model generation, counts and prices. Then run `node tools/verify-bridge.mjs` to parse the MPD and compare the two CSVs and XML independently. From the project root, `xmllint --noout docs/sourcing/bridge-bricklink.xml` checks XML syntax.

The independent checker found one connected assembly with 22 fixed body pieces, 15 moving pieces and one axle, four aligned bores, a nominal side insertion path and a smooth 6 × 1 stud rest. It sampled 901 poses at 0.1° intervals from 0° through 90° without a nominal body intersection. It uses simplified rectangular envelopes, connector centers and nominal stud heights.

This is a **digital test of one assembly**. The design has not been opened in Studio, imported at a retailer or assembled physically. It does not establish exact molded clearance, friction, strength, balance or safe retention when raised. Physically check that the axle slides in without forcing, the supports stay attached while the leaf moves, the leaf clears the landing, and the base remains rigid across its seam. Recheck clearance with the neighboring structure installed. A supported hand should hold the raised leaf during a trial.
