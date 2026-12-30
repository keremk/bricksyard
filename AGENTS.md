# Bricks Yard

## Dependencies

A package can run any code on this computer and on bricksyard.app. The rules in `pnpm-workspace.yaml` reduce that risk and `pnpm test` checks that they are still there.

- Do not run `pnpm install`, `pnpm add` or other package commands unless the user explicitly asks for it. Prefer the code and packages already here.
- Before adding a package, tell the user what it is for, who publishes it and how many packages come with it.
- Use the pinned pnpm. Do not use `npm`, `npx`, `pnpm dlx` or a script from the web to get around a missing package or a failed check.
- When a version is too new, choose one that is at least seven days old. Do not loosen a rule to make an install succeed. If a security fix cannot wait, ask the user, then exclude that one exact version.
- Do not allow an install script unless the user has approved it. Read the script first.
- Commit `pnpm-lock.yaml` together with `package.json`. Use `pnpm install --frozen-lockfile` when neither has changed.

In `src/`, import zod from `src/build/zod.ts`, which turns off the `eval` test that the site's security policy blocks.
