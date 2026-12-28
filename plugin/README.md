# Bricks Yard connector

This folder mirrors Trainset’s plugin layout. It contains the [assistant workflow](skills/bricks-yard/SKILL.md) and the [remote MCP endpoint](https://bricksyard.app/mcp). No project credentials are included.

- `plugin.json` and `mcp.json` describe the OpenAI plugin.
- `.claude-plugin/plugin.json` and `.mcp.json` describe the Claude plugin.
- The remote connector also delivers its own workflow and construction guide through `read_guide`. The plugin is optional.

Open [Design with AI](https://bricksyard.app/?design) to choose Claude Code in the cloud, ChatGPT, Claude Code CLI or Codex. Attach reference images inside your conversation. The first 3D composition is a sketch for approval. The finished set contains catalog placements and can be saved, edited, built and exported.

Try asking for a blue-roofed garden pavilion in under 100 pieces or a fishing village in exactly 2,500 pieces. Check out [Porto Lume](https://bricksyard.app/?sample=porto-lume) for the second example.
