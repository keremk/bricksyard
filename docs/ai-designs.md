# Import an existing design file

For the live conversation and 3D approval workflow, use [Design with AI](https://bricksyard.app/?design) and the [remote connector](ai-sets.md). This page describes the separate file importer.

Open the [design kit](https://bricksyard.app/?assist) to preview an editable set from a file, pasted JSON or a local connector. You can try it without an AI account. Choose **Try the harbor beacon**. It has 24 pieces in three stages and one connected assembly.

![A preview of an original harbor beacon before adding it to a set](images/proposal.png)

## Share a design kit with your assistant

1. Open the project menu, choose **Help & shortcuts**, then **Open the design kit**. Describe the scene, set a target and choose **Download kit**.
2. Give the kit to your chosen assistant with a sketch or a brief. Ask for a single `brickyard/design@1` JSON object using the catalog’s exact item strings. Request separate stages for the base, structures and details.
3. In Bricks Yard, use **Open JSON** or paste the result and choose **Check & preview**. **Open file** in My sets reads the same file. The first invalid entry identifies the stage and instruction. If a placement fails, correct that entry or send the error back to the assistant.
4. Rotate the model and inspect the piece count, footprint, connected groups, support warnings and estimated US total. **Insert** attaches an editable copy to the cursor in your current build. **Open as new set** creates a separate project with the proposed stages. **Back** leaves the existing set alone.

The browser does not send anything to an AI service. The kit contains the request you entered, target, instructions, part choices, figure options and an example. The person using the app chooses whether to share it. A kit is input for creating a proposal. A proposal is the separate file the editor can check.

[Open the harbor beacon JSON](beacon.design.json) · [See the tower test](../output/round-tower/round-tower.design.json)

## A small example

The 16 × 16 green plate supports a short red wall. Four courses use shorter end bricks on alternate rows. The model takes 15 pieces. Copy this object into **Check & preview**.

```json
{
  "format": "brickyard/design@1",
  "name": "Garden wall",
  "target": 20,
  "limit": true,
  "stages": [
    {
      "name": "Lawn",
      "parts": [
        { "item": "6397826", "x": 0, "z": 0 }
      ]
    },
    {
      "name": "Wall",
      "parts": [
        {
          "item": "300121", "x": 2, "z": 4,
          "repeat": { "across": 3, "high": 4, "stagger": true }
        }
      ]
    }
  ]
}
```

`item` names an exact catalog choice. For example, `300121` is a red 2 × 4 brick and `3001` alone is its shape number. The proposal does not supply prices, meshes or scripts. Bricks Yard obtains them locally. Normal bricks, windows, figures and the moving bridge use the same price and placement logic as manual edits.

| Field | Meaning |
| --- | --- |
| `x`, `z` | Integer stud position of the left and back edges after rotation. Positive x is right. Positive z points to the front. |
| `y` | Optional bottom height in plates. Zero is the table. Omit for automatic placement on the surface below. |
| `r` | Clockwise quarter turns viewed from above, from 0 to 3. Odd values swap width and depth. |
| `repeat` | Total copies including the original. Fields are `across`, `deep`, `high`, horizontal `gap`, `left`, `back` and `stagger`. |
| `lit` | Optional simulated glow for supported windows and clear elements. |
| `target`, `limit` | A target of 1–10,000 purchased pieces. With the limit on, a proposal over target is rejected. |

Use the supplied component slots for a custom figure. Put the legs, torso, head and headwear IDs in that order after `person`, separated by colons. Every component counts, including the individual printed elements.

## Local connector

The optional [connector](../connector/tools.mjs) follows the proposal workflow from Trainset. It uses Model Context Protocol over standard input and output. It does not expose a network service or install itself into an assistant. Start Bricks Yard with `pnpm dev` in this directory. Configure an MCP client that can launch a local process. A typical entry is below. Substitute the absolute path to your copy.

```json
{
  "mcpServers": {
    "brickyard": {
      "command": "node",
      "args": ["/absolute/path/to/this/repository/connector/index.mjs"]
    }
  }
}
```

Use Node.js 24 and install the locked dependencies. To run the transport from the project directory, use `pnpm --silent connector`. A compatible client communicates with the process over its input and output streams.

| Tool | Purpose |
| --- | --- |
| `design_guide` | Return the format, directions and valid example. Set `figures` to true to include component IDs. |
| `search_bricks` | Look up shape, color or element number with `query`. Use `offset` and `limit` for additional matches. |
| `propose_set` | Validate a `design` and return a local 3D preview link and totals. Set `includeParts` to true for element quantities. |

The preview link contains a compressed copy of the proposed design after the `#`. Anyone with the link can read the proposal. It opens on the computer running the local site on port 5191. Use a design file or a standalone interactive guide when another person does not have the same local setup.

The application checks the format, parts, contact with studs, overlap and placement order. It cannot certify balance, strength, stock or shipping. Review [the build checks](build-checks.md) for what still needs a hands-on test.
