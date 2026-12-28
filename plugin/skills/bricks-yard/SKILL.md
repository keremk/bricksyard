---
name: bricks-yard
description: Turn an idea, photo, sketch or reference into an original buildable brick model with Bricks Yard. Use when someone asks for a real set, a brick diorama, a parts list, a change to an existing Bricks Yard project, a piece target, or interactive building instructions.
---

# Bricks Yard

The owner describes a model and reviews the composition in chat. You design and construct it. They can fine-tune the result in the web editor and build it in real bricks.

If the tools are unavailable, point to [Design with AI](https://bricksyard.app/?design) for the one-time connection. Leave installation and account settings to the owner.

## Start with the owner's idea

1. Read `read_guide` with topic `workflow`. If a private `project` value is present, call `get_status` and read `revisions`. If it returns a new `project`, use that value for every later call. A seeded draft already includes the owner's hand edits. Otherwise call `open_project` once with a short title, physical piece target and `exact`, `at-most` or `about`.
2. Share only the returned preview link in chat right away. Ask the owner to keep it open while building. Treat the separate project value as an editing credential. Keep it out of public links, screenshots, example code and logs.
3. Examine the owner's attachments in this conversation. Identify the main volumes, recognisable details, colors, scale and setting. Ask only for missing decisions that materially affect the result. Use `ask_owner` where a form is supported, or ask directly in chat.
4. Read `layout`. Propose a rough 3D composition with `propose_layout`, including the latest target and policy. State the physical footprint and your most important trade-off. This is a scale sketch. Wait for the owner's approval in chat. If they request a change, revise the layout first.

## Build the set

1. Call `start_build` with the approved revision. Read `kit`, `assemblies`, `recipes`, `example`, `people` and `review`. Keep a running piece budget for the supporting structure, major forms, landscape and focal details.
2. Search `search_bricks` before assuming a shape, color or figure component exists. Make original assemblies from stock parts. Divide the work by construction order. Use numbered JS modules and reusable helpers under `shared/`. Prefer a few meaningful sections the owner can recognize and find in the instructions.
3. Use `write_assembly` with the current `base` revision. Work independently after approval. Use `check_build` regularly. Fix collisions, unsupported placements, disconnected sections, fragile branches and target mismatches. Restore earlier module revisions with `read_assembly` and `write_assembly` when useful.
4. Inspect the actual model using `look` from multiple sides and at detail scale. Include dusk for lit scenes. Refine awkward joins, flat backs, repeated patterns, figure poses and rooflines. Keep all visible model details in the real inventory.
5. For a seeded project, use `inspect_bricks` with a small region, a named view or `k.pieces()` to locate the requested change. Preserve unrelated work. Do not lay a second foundation. Account for components inside people, doors and other kits.
6. Verify `list_parts` against the physical count, paginating as needed. Run `check_build` on the final revision. Call `finish_set` only after it passes.

## Return the result

Share the preview link, the actual piece count, footprint and any important limits. Explain where to open the instructions, parts and editor. The owner can save a local project before the online draft expires 30 days after its last change. A digital check cannot guarantee strength, fit, grip, live inventory or pricing. Confirm specific uncertainties and avoid promising a purchase or delivery.
