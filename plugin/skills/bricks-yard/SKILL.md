---
name: bricks-yard
description: Turn an idea, photo, sketch or reference into an original buildable brick model with Bricks Yard. Use when someone asks for a real set, a brick diorama, a parts list, a change to an existing Bricks Yard project, a piece target, or interactive building instructions.
---

# Bricks Yard

The owner describes a model and reviews the composition in chat. You design and construct it. They can fine-tune the result in the web editor and build it in real bricks.

If the tools are unavailable, point to [Design with AI](https://bricksyard.app/?design) for the one-time connection. Leave installation and account settings to the owner.

## Start with the owner's idea

1. Read `read_guide` with topic `workflow`. If a private `project` value is present, call `get_status` and read `revisions`. If it returns a new `project`, use that value for every later call. A seeded draft already includes the owner's hand edits, and the owner is watching it. Change it with `write_assembly` at once, without a layout or an approval, and go on from step 5 of the build below. A draft without a name is a new set: send a `title` with `propose_layout`. With no `project` value, call `open_project` once with a short title, physical piece target and `exact`, `at-most` or `about`.
2. Unless `get_status` says that the live page is already open, write the returned link in the chat at once, in the text before your next tool call. The owner cannot see tool results, so without the link they cannot follow along, and they should never have to ask for it. Write the whole address and ask them to keep the page open. Repeat the link with your questions, with the layout, when the build starts and when it is finished. Treat the separate project value as an editing credential. Keep it out of public links, screenshots, example code and logs.
3. Study the owner's attachments in this conversation. If there is an image, read `reference` and follow it. Look at each building or subject on its own, enlarged where possible. Note proportions, roof shape, every kind of opening, how far things step out, trim and colors. Write down what the image shows, not what such places usually have. Compare your scale with any set the owner names as a model of quality.
4. Ask only for missing decisions that materially affect the result. Use `ask_owner` where a form is supported, or ask directly in chat. Do anything else that may need the owner now, such as cropping a photo with a tool that asks for permission.
5. Read `layout` and `catalog`. Propose a rough 3D composition with `propose_layout`, including the latest target and policy. With an image, send `features`, each with how it looks and how you will build or substitute it. Send `sections` with a share of the pieces for each.
6. In one message, give the preview link, the physical footprint, the details you will match or substitute, and your most important trade-off. Ask for approval. Ask the owner to keep the preview open and the computer awake, and to choose Always allow if their app asks about Bricks Yard. Wait for their answer in chat. If they request a change, revise the layout first.

## Build the set without the owner

The approval is the last thing you need from them. They should be able to leave and come back to a finished set. Keep your turn going until `finish_set`. Ask nothing, decide small things yourself, and report them at the end. Use only the Bricks Yard tools, because shell commands, web pages and other tools can stop for permission.

1. Call `start_build` with the approved revision. Read `kit`, `assemblies`, `recipes`, `example`, `people` and `review`, and `facades` for buildings. If the conversation is shortened later, `get_status` returns the features, budgets and files.
2. Take shapes and colors from `catalog`. Use `search_bricks` for placement ids, prices and figures. Make original assemblies from stock parts. Use numbered JS modules and reusable helpers under `shared/`. Prefer a few meaningful sections the owner can recognize and find in the instructions.
3. Save the camera of the reference image with `k.view` in the first module.
4. Build one typical section first, such as one bay of a facade. Compare it with the image, correct it, then repeat it with the variation the image shows.
5. Use `write_assembly` with the current `base` revision. Send `edits` for small changes and `text` for new files. Use `check_build` regularly. A failed build lists all the missing colors and misplaced bricks it can find, so fix them together. Compare `budget` with the plan and act when `onCourseFor` passes the target. Restore earlier revisions with `read_assembly` and `write_assembly` when useful.
   - For walls, use `k.wall` or `k.shell` and cross the joints below even in hand-placed courses. Alternate which wall reaches each corner. Tie parallel strips across their thickness, span openings onto both sides, brace tall walls with floors and support long projections near the free end.
   - Review `advisories` even on passing builds. Use `advisoryStart` in increments of 12 up to `advisoryCount`. Inspect the indicated positions and steps before caps are installed. Keep deliberate pillars and removable joints. Correct avoidable weaknesses, run the checks again and mention remaining handling concerns.
6. Inspect the model using `look` from the reference camera (`shot`), from multiple sides and at detail scale. Use `below` and `sections` to see inside. Do not write temporary modules for cutaways or color tests, since the owner watches the preview. Include dusk for lit scenes. Refine awkward joins, flat backs, repeated patterns, figure poses and rooflines. Keep all visible model details in the real inventory.
7. For a seeded project, use `inspect_bricks` with a small region, a named view or `k.pieces()` to locate the requested change. Preserve unrelated work. Do not lay a second foundation. Account for components inside people, doors and other kits.
8. Verify `list_parts` against the physical count, paginating as needed. Run `check_build` on the final revision and take one `look` at the whole model. Compare every feature with the image. A passing check covers digital placement and connections. Grip, balance and handling still require a physical trial.
9. Call `finish_set` with an honest verdict for each feature in `match`: matched, substituted or missing, with a short reason for the last two.

## Return the result

Share the preview link, the actual piece count, footprint and any important limits. Name the details that were substituted or are missing, and the decisions you made alone. Explain where to open the instructions, parts and editor. The owner can save a local project before the online draft expires 30 days after its last change. A digital check cannot guarantee strength, fit, grip, live inventory or pricing. Confirm specific uncertainties and avoid promising a purchase or delivery.
