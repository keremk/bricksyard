# Designing a set with an agent

Open [Design with AI](https://bricksyard.app/?design) and describe the set. Select the piece count to adjust it. You can start with an idea button or type your own request.

> Build a harbor village in exactly 2,500 pieces. Give it three terraces, boats, a bell tower and a café with striped awnings. Leave room for ten people. Show me the view from the water.

**Claude Code** opens a cloud session in its own window, with your request filled in. The first window moves on to the live page, where the set takes shape. Attach any images in Claude and press send. You don’t need a repository. On first use, choose **Continue with Claude Code** → **Add to Claude**, confirm **Add** in Claude, then choose **Open in Claude Code**. If the connector is already on your account, choose **Already added**.

**ChatGPT**, **Claude Code CLI** and **Codex** have their own connection steps. The browser remembers which apps you connected and offers the last one next time. **Use another app** shows the others. If nothing arrives after a while, the live page offers to copy your request or connect Bricks Yard again. If your browser blocks the new window, choose **Open Claude Code** on the live page. The address for all four is `https://bricksyard.app/mcp`.

## What to expect

1. **Keep the live page open.** It opens by itself when you start on the website. If you start in your AI app instead, the agent sends a link to it. That browser renders the model and supplies checks and pictures.
2. **Agree on the arrangement.** A simple 3D sketch shows the sizes, positions and colors of major volumes. Move the tower, change the target or adjust the footprint in chat. Approve the version you want. If you attached a photo, the agent also lists the details it will match and what it will use where the catalog has no such brick. The sketch has no shopping list.
3. **Watch the build, or leave.** Your approval is the only thing the agent waits for. Keep the live page open and the computer awake, and see [Building while you are away](#building-while-you-are-away). The agent writes named construction sections. The live page rebuilds the set from catalog parts after each change, and new bricks light up for a moment. If a section breaks, the last good model stays visible and the agent gets a list of the errors to fix.
4. **Take the set home.** Choose **Open set** on the finished page. Choose **Instructions** to build by section or **Parts list** to check the required elements. Change it with **Modify with AI**, or adjust the bricks yourself. Keep a project file or an interactive HTML copy as a backup.
5. **Come back for changes.** Choose **Modify with AI** in the editor. The live page shows your set as it is, manual edits included, and every change appears on it. Changes need no layout and no approval. If the agent plans something large, it can still propose a layout, which is drawn see-through over your set. The result is saved as a set of its own and the original remains in **Sets**.

| Proposal sent through MCP | Final set from the same project |
| --- | --- |
| ![Simple volumes show the waterfront layout](images/porto-proposal.jpg) | ![The completed 2,500-piece village](images/porto-lume.jpg) |

## What the connector does

The [optional plugin](../plugin/README.md) contains the guide and manifests. The MCP server works directly with compatible clients. The website hands the prompt to the selected client only on request, and sends just that one set to the connector. The person using the site controls their connection and any conversation or reference images. The website has no embedded model key, agent runtime or software installer.

| Stage | Tools | Result |
| --- | --- | --- |
| Brief | `open_project`, `get_status`, `ask_owner`, `read_guide` | A private project, optional owner questions, a viewing link and revision number |
| Design | `search_bricks`, `propose_layout`, `start_build` | Catalog choices, a footprint in studs and a layout version for approval in chat |
| Construction | `write_assembly`, `read_assembly` | Numbered modules, shared helpers, corrections and source history |
| Review | `check_build`, `look`, `inspect_bricks`, `list_parts` | Support and budget report, rendered views and cutaways, placement details and paginated order lines |
| Handoff | `finish_set` | The verified revision on the owner's live page, ready for local editing and instructions |

Apps that host MCP interfaces can display the [questions and layout card](../connector/card/card.ts). In other clients the conversation and the web preview cover the same decisions. The agent is responsible for waiting for approval in chat. The service requires the current proposed revision to start construction.

### How the parts fit

The [construction kit](../src/build/kit.ts) uses whole studs for X and Z and plates for Y. One stud measures 8 mm horizontally. One plate adds 3.2 mm vertically. Standard brick courses add three plates. Rotation uses clockwise quarter turns.

A single module can build an entire assembly. For example, the following recipe uses a foundation, a hollow shell, a spanning plate and a pitched roof. The 38 pieces are all independently editable.

```js
export default function build(k) {
  k.section('Plinth')
  const y = k.base(16, 16, 71)
  k.section('Pavilion')
  const ceiling = k.shell(15, 4, 4, y, 8, 8, 3)
  const deck = k.plate(72, 4, 4, ceiling, 8, 8)
  k.roof(320, 4, 4, deck, 8, 8)
}
```

Read the `recipes` topic for terraces, stairs, circular sections, arched walks and water. A vehicle or sculpture can start directly on the table. The agent can combine individual catalog placements into new forms. Windows, people and mechanisms expand to the real component count. The kit supports up to 10,000 physical pieces and 500,000 occupied footprint cells per project.

For uninterrupted walls, call `k.wall` once for all rows, or use `k.shell` to alternate the corners of a building. For manual placements, cross the joints below, span both sides of openings, and tie thick walls across their depth. Leave narrow posts intact when they have no neighboring joint to cross.

Check `advisoryCount` and `advisories` in `check_build` even when `ok` is true. The report gives up to 12 suggestions per page and up to eight placement IDs per suggestion. Pass `advisoryStart` of 12, 24 and so on for additional pages. The optional `base` and `cap` fields identify the parts that span the joint. Use `inspect_bricks` near the reported coordinates and `look` below the roof to inspect it. After a repair, check the count and review the appearance again. [Structural advisories](build-checks.md#structural-advisories) do not block completion.

**Exactly** requires the requested number. **At most** enforces the maximum and retains a hard limit in the saved project. **About** allows a difference of 10% or three pieces, whichever is larger. The final review requires a connected assembly, a valid insertion sequence, no unsupported placements or collisions, and no flagged branch of eight or more components held by one stud. See the [limits of these checks](build-checks.md).

### Matching a photo

The agent sends the details that make the photo recognizable with the layout. They stay with the project, so a long conversation can't lose them. `look` photographs the model from the camera that matches the photo. `finish_set` refuses to finish until the agent has looked at the whole final model and given each detail a verdict: matched, substituted or missing. The service never receives the photo, so it can require and record the comparison but can't judge it.

### Building while you are away

Your AI app decides when to ask before it uses a connector. The connector can't switch that off.

- **Claude connectors:** open the connector's settings and choose **Always allow** for its tools, or choose it the first time Claude asks. See [Claude's connector guide](https://claude.com/docs/connectors/).
- **Claude Code:** [auto mode](https://code.claude.com/docs/en/permission-modes) uses connector tools without asking, unless your organization requires it.
- **ChatGPT and Codex:** if they ask, choose the option that allows the tool for the rest of the work, where they offer one.

For contributors: approvals can be remembered by tool name, so a new or renamed tool can ask again in the middle of a build. Add optional fields to the existing tools instead. Keep the names and safety annotations as they are, and each input schema under 5,000 bytes, which is where Codex starts to shorten them. `pnpm check:live` verifies all of this.

### Privacy and storage

- The launch link includes your request. Keep it private, and attach photos in the conversation. Only the app choices are saved in browser preferences. The tab keeps your request until the agent has picked it up or the tab is closed.
- Opening an app creates an online draft. It has a separate editing credential and viewing link. Both are private. The request contains a one-time code. It expires after 30 minutes. The first `get_status` exchanges it for the editing credential. Only the viewing link is meant for sharing with the owner. If the code expires before use, start again from **Modify with AI** or **Design with AI**.
- Cloudflare stores the draft, its layout, optional form replies, any initial model and bounded assembly history. An inactive draft expires 30 days after its last change. Local browser projects and downloaded files are independent. Ownership quantities remain in that browser.
- One Cloudflare Durable Object coordinates a project's revisions and browser connections. A second object counts new projects using daily address hashes. The pilot allows up to 300 new projects across the service per UTC day, up to 100 from one address and 600 project calls per draft per day. See [limits](../connector/limits.ts).
- Assembly code runs in a short-lived worker inside a sandboxed frame with an opaque origin and network access disabled. The website revalidates the returned model using its own catalog and placement checks. The main page and Cloudflare Worker never import the agent's construction modules. `look` returns a rendered view of the model, with the owner's camera restored afterward.
- Website analytics never receive a request, or the name, ID or link of a draft. See [what is counted](analytics.md) and the [privacy notice](https://bricksyard.app/?privacy).
- The [file-based importer](ai-designs.md) still works for local JSON exchanges. An offline HTML guide contains the chosen model and the editor. Online collaboration requires reopening a project in the website.

## Reproducing Porto Lume

Run `pnpm dev` on port 5191 and `pnpm dev:connector` on 5193 in separate terminals. Use a configured local development environment with the locked dependencies and an existing Chrome browser. The browser test uses a separate temporary profile. It intercepts the Claude and ChatGPT launch links and keeps test copies on the local connector. In the interactive development site, opening an app creates the draft on the public connector so your cloud chat can reach it, and the live page follows it there.

```sh
pnpm test
pnpm build
pnpm check:browser
pnpm check:live
pnpm check:live --village --edit-village
```

The replay opens the [original composition](../examples/porto-lume/layout.json), writes a shared module and 14 construction modules, and runs the same checks as a real agent. It inspects the model from multiple angles, obtains the component totals over several requests, finishes the model and downloads it through the live page. The editor test changes one window through **Modify with AI** and reopens its interactive guide with the network disabled. No purchase or external agent configuration is required.

`pnpm sample:village` repeats the original build and regenerates the packed placements and [sample files](../output/porto-lume/README.md). `pnpm build` then produces the portable HTML. The static example loads the verified placements directly. Visiting the home page does not create an online draft.

## Publishing updates

The three Cloudflare deployments have distinct scopes. The static site owns `bricksyard.app`. The connector handles `/mcp` and `/connect/*`. The redirect deployment moves `www` and HTTP visits to the main HTTPS address, preserving paths and queries.

```sh
pnpm deploy:check
pnpm deploy:connector --dry-run
pnpm deploy:production --dry-run
pnpm deploy:www --dry-run
```

The deploy script accepts an existing Cloudflare session or the path to the logged-in Wrangler executable in `BRICKSYARD_WRANGLER`. Account credentials stay out of site assets, CLI arguments and Worker bindings. For a release, apply the connector before the website. Apply the redirect deployment when those rules change.

A release takes a while to reach every Cloudflare location. Until then a new page can ask a location with the previous release for a file that it doesn't have. The build therefore names each file in `/assets/` in `_headers`, and only those may be cached for a year. Any other address there answers 404 with `no-store`, so a reload repairs the page.

Run `pnpm check:site` once the deployment is serving traffic. It verifies the redirects, connector routing, content policies and every deployed file against the local build. Recheck the public flow with `pnpm check:live --production`. Add `--village --edit-village` to verify a full-size revision against the live service. The live browser tests create private test drafts.
