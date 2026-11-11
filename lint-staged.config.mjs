/**
 * What runs on staged files, before the pre-commit hook's repository-wide checks.
 *
 * ESLint is run per workspace, not from the root: each workspace has its own `eslint.config.js`
 * bound to its own `tsconfig.json` through `projectService`, and there is no root config to fall
 * back on. Flat config resolves from the working directory, so the only correct way to lint a file
 * is from the workspace that owns it.
 *
 * Warnings are **not** fatal here, so there is no `--max-warnings 0` (doc 14, decision 327). Doc
 * 18's guardrails land loud rules as warnings with a recorded count, so that the count can fall
 * over time, and making warnings fatal on every file you touch conflates two different things:
 * adding one, and editing a file that already had some. Removing a single unused `export` from a
 * long service would demand the service be split before the commit could land, which is how a
 * check gets bypassed rather than obeyed.
 *
 * `scripts/lint-ratchet.mjs` does the ratchet properly instead, against the per-file counts in
 * `.eslint-ratchet.json`: a file's count may fall and may not rise.
 */

import { existsSync } from 'node:fs';

const WORKSPACE = /^(apps|packages)\/[^/]+/;
const CONFIGS = ['eslint.config.js', 'eslint.config.mjs', 'eslint.config.cjs'];

/**
 * The workspace a file belongs to, or null when nothing there can lint it: a repository-level file
 * such as `scripts/dev.sh`, or a workspace with no flat config of its own. Returning a workspace
 * that has no config makes ESLint exit 2 and fails the commit for no reason.
 */
function workspaceOf(file) {
  const workspace = WORKSPACE.exec(file.replace(`${process.cwd()}/`, ''))?.[0] ?? null;

  if (workspace === null) {
    return null;
  }

  return CONFIGS.some((config) => existsSync(`${workspace}/${config}`)) ? workspace : null;
}

function lintByWorkspace(files) {
  const byWorkspace = new Map();

  for (const file of files) {
    const workspace = workspaceOf(file);

    if (workspace) {
      byWorkspace.set(workspace, [...(byWorkspace.get(workspace) ?? []), file]);
    }
  }

  return [...byWorkspace].map(
    ([workspace, owned]) => `pnpm --dir ${workspace} exec eslint ${owned.join(' ')}`,
  );
}

export default {
  '*': 'prettier --write --ignore-unknown',
  '*.{ts,tsx,js,mjs,cjs}': (files) => [
    ...lintByWorkspace(files),
    `node scripts/lint-ratchet.mjs --staged ${files.join(' ')}`,
  ],
};
