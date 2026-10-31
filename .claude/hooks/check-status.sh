#!/bin/bash
# Stop hook: reminds Claude once when work has moved on without docs/STATUS.md.

input=$(cat)
if printf '%s' "$input" | grep -Eq '"stop_hook_active"[[:space:]]*:[[:space:]]*true'; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || exit 0

status_file="docs/STATUS.md"
changes=$(git status --porcelain)
stale=false

if [ -n "$changes" ]; then
  # Uncommitted work is stale when it leaves the status file untouched.
  if ! printf '%s\n' "$changes" | grep -q " $status_file\$"; then
    stale=true
  fi
elif git rev-parse HEAD >/dev/null 2>&1; then
  # A clean tree is stale when the last commit skipped the status file.
  if ! git diff-tree --root --no-commit-id --name-only -r HEAD | grep -qx "$status_file"; then
    stale=true
  fi
fi

if [ "$stale" = true ]; then
  printf '%s' '{"hookSpecificOutput":{"hookEventName":"Stop","additionalContext":"docs/STATUS.md is behind the work in this repository. Update it so a new session knows what is built, what is broken and the exact next step, as CLAUDE.md requires."}}'
fi
exit 0
