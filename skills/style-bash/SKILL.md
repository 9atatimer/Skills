---
name: style-bash
description: "Writing or modifying Bash/shell scripts: function-based file organization (header, helpers, main orchestrator, execution guard), set -euo pipefail discipline and its pipeline-exit gotchas. Load alongside the coding skill for any shell work."
---

# Bash Style Guide for Coding Agents

Follow these instructions whenever you create or edit Bash scripts in this repository.

## General Expectations
- Assume Bash 5.2+ (Homebrew build), unless the repo's CI pins an older floor; then write to that floor. Use the shebang `#!/usr/bin/env bash`
- Enable strict mode at the top of each script: `set -euo pipefail`
- **Exception -- fail-open session hooks:** agent session-start/maintenance
  hooks (template-tools `hooks/`, the repo's agent hook directory --
  in Claude Code, `.claude/hooks/` -- and tds-utils
  `sandbox/`) deliberately use `set -uo pipefail` WITHOUT `-e`: a broken
  provisioning step must never abort the hook and block a session from
  starting. Those scripts guard failures step-by-step and always exit 0.
  Do not "fix" them by adding `-e`; their headers say so explicitly.

## Required Script Layout
Structure every script in clear sections, in this order:
- **Header** -- Shebang and a comment block describing purpose, usage, prerequisites, and side effects
- **Shared Libraries** -- `source` statements for shared helpers (if any)
- **Helper Functions** -- One function per logical operation, short and single-purpose
- **Main Orchestrator** -- A `main()` function that sequences the helpers
- **Execution Guard** -- `main "$@"` at the end of the file

> **Where Bash sits in the architecture.** A shell script is usually an *edge*
> (a mechanism: it shells out to git, curl, the filesystem). That is fine -- but
> the one idea in the coding skill, Section 1 still buys you the Decision test:
> keep each real decision in one named helper function (a policy), not smeared
> across inline `if`/`||` chains, and isolate each external-command call in its
> own helper so the script reads as intent, not plumbing.

## Helper Function Guidelines
- Declare function-local variables with `local`
- Quote all parameter expansions (`"${variable}"`)
- Prefer early returns over deeply nested conditionals
- **Avoid IFS**: Never reassign global IFS
- Use `readarray -t ARR < <(command)` for multi-line array assignment
- Prefer `< <(command)` over `|` (pipe) to prevent subshell variable loss
- Favor descriptive logging inside helpers so the script reads like a narrative when run

## Error Handling and Messaging
- Use structured error messages that tell a human what went wrong and what to check next
- **`! a && b && c` negates only `a`**; it parses as `(! a) && b && c`. For
  "abort if any check fails", write
  `if a && b && c; then :; else abort; fi`, never a leading `!` on a chain.
- **`grep -rl` path prefixes follow the operand, not the platform.** `.`
  yields `./node_modules/x`; `*` or no operand yields bare
  `node_modules/x`. A downstream filter written for one form silently
  matches nothing on the other: exclude at the source with
  `--exclude-dir=node_modules`, or match both (`^(\./)?node_modules/`).
- **`ln -sfn TARGET LINK` does not replace a real directory at LINK.**
  It creates TARGET's basename inside that directory and returns
  success; `-n` guards only a symlink to a directory. Where LINK must be
  a symlink, refuse explicitly when LINK is a directory and not a link.
- Let `main` exit on the first failure by propagating non-zero statuses (`set -e`)
- Provide actionable error messages
- **Under `set -euo pipefail`, redirecting stderr does NOT prevent the
  exit code from propagating.** A pipeline like
  `find /nonexistent ... 2>/dev/null | sort | tail -1` aborts the script
  when `/nonexistent` is missing, before any guard like
  `[[ -z "$RESULT" ]]` below can run. The `2>/dev/null` silences the
  error message but not the non-zero exit, and `pipefail` propagates it.
  Fix one of these ways:
  - Guard the predicate explicitly first: `[[ -d "$DIR" ]] || { echo ...; exit 1; }`
  - Append `|| true` to the whole pipeline:
    `RESULT=$(ls "$DIR"/* 2>/dev/null | head -1 || true)`
  - Use a glob with `shopt -s nullglob` and iterate an array instead of piping.
  Pick the first one when you want a specific friendly error; pick the
  second when "empty result" is a normal path that the caller already
  handles.
- **`grep` exits 1 when it matches nothing -- that is not an error, but
  under `pipefail` it fails the pipeline like one.** A filter stage that
  can legitimately empty (`grep -v '^#'` over lines that are all comments,
  or over no lines at all) takes the script down with no message, and in
  a `var="$(...)"` assignment `set -e` exits before anything is printed.
  Put `|| true` on the filter stage itself so the rest of the pipeline
  still runs: `{ produce | grep -v -E '^#' || true; } | consume`. This
  shipped in a fleet pre-commit hook and blocked ordinary commits
  (template-tools#714).
- **A producer that fails inside `if producer | grep -q x` never aborts
  the script.** `set -e` is off in an `if` condition. With `pipefail` the
  failure makes the condition false; without it the failure is ignored
  and only grep's verdict counts. Either way a fetch that failed reads as
  an answer -- "does not contain `x`", or whatever partial output it
  printed -- and the script goes on as if it knew. Capture the
  producer first, fail on it, then test:
  `body=$(fetch "${name}") || return 1` and then
  `if printf '%s\n' "${body}" | grep -q x`. A fleet tool's guard read a
  rate-limited fetch as "not applicable" this way, and was caught in
  review before it merged (tds-utils PR#434).
- **A function run in a command substitution can neither stop the script
  nor talk to the runner.** `x="$(f)"` runs `f` in a subshell. Bash does
  not carry `set -e` into it (no `inherit_errexit`), so a command that
  fails inside `f` does not stop `f`: `f` runs on, and the caller sees
  only its last command's status, going on with whatever it printed
  whenever that last command succeeded. An `exit` inside `f` leaves only
  the subshell.
  Every line `f` writes to stdout lands in `x`, including a GitHub
  `::add-mask::` line, so the runner never sees it and the value is
  never masked. A helper that must refuse, or must mask, sets a variable
  (`REF=...`) and is called bare, never inside `$(...)`. Both bugs were
  in one helper and were caught before commit, only by running the
  step's script against the real `op` (tds-utils PR#716).
- **Text a CI step prints from a pull request can command the runner.**
  The GitHub Actions runner reads a log line that starts with `::` as a
  workflow command (`::add-mask::`, `::stop-commands::`, `::error::`),
  and a pull request controls its files, paths and titles. Before a step
  writes such text to stdout or stderr, replace its newlines and other
  control characters and give every line a fixed prefix, or wrap the
  output in `::stop-commands::<random token>` and `::<random token>::`.
- **A function called in a condition runs with `set -e` off, for its
  whole call tree:** `if f`, `elif f`, `while f`, `until f`, `! f`, and
  `f` before the last operand of `&&` or `||` (`f || x`, `f && x`). A
  command that fails inside `f`, or inside anything `f` calls, does not
  stop it: `f` runs on and returns its last command's status. So
  `render >"$tmp"` failing inside a helper that then runs
  `mv -f "$tmp" "$out"` installs the partial file and reports success.
  In any function a caller might use as a condition, check each command
  that must stop it:
  `render >"$tmp" || { rm -f "$tmp"; return 1; }`.
- **Under bash 3.2 and `set -u`, `"${arr[@]}"` on an empty array is an
  "unbound variable" error** (fixed in 4.4). A script green on a 5.x
  laptop dies under a CI floor of Apple's `/bin/bash` 3.2 the first time
  the array is empty. Expand with `${arr[@]+"${arr[@]}"}` (tds-utils
  PR#467).

## Testing and Verification
- Document in commit messages whether scripts were executed or only statically inspected
- When possible, add lightweight validation helpers (e.g., verifying required commands exist via `command -v`)
