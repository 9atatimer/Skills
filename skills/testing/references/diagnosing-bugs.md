# Testing -- diagnosing a bug

The procedure for a bug whose cause is not obvious: a defect someone
reported, a red check you cannot explain, a performance regression, or
a behaviour that fails only sometimes. The testing skill's "Debugging
Failing Tests" section names this file. Work the phases in order, and
skip one only when you can say why it does not apply.

## Redact first

You will show commands, output and captured artifacts. Write
`<REDACTED>` in place of every secret before you show it. Build the loop
against environment variables so that a credential stays in the
environment and out of the output. A captured request carries its auth
headers: quote only the lines that carry the signal. If the redacted
output is not enough to diagnose the bug, say so and ask the human.

## Phase 1 -- build a feedback loop

A pass/fail signal that goes red on this bug is the whole method.
Bisection, hypotheses and instrumentation only consume that signal.
Without one, reading code produces theories you cannot check. Spend most
of the effort here.

Ways to build the loop, roughly in order of preference:

- A failing test at the seam that reaches the bug: unit, integration or
  end-to-end.
- An HTTP script against a running dev server.
- A CLI run on a fixture input, with stdout diffed against a known-good
  snapshot.
- A headless browser script that drives the UI and asserts on the DOM,
  the console or the network.
- A captured trace replayed in isolation: save a real request, payload
  or event log to disk and feed it through the code path.
- A throwaway harness: the smallest subset of the system (one service,
  fakes for the rest) that reaches the code path in one call.
- A property or fuzz loop, for output that is sometimes wrong: run a
  thousand generated inputs and look for the failure.
- A bisection harness, when the bug appeared between two known states:
  automate "build state X, check" and hand it to `git bisect run`.
- A differential loop: the same input through the old and the new
  version, or two configs, with the outputs diffed.
- A human-in-the-loop script, last: when only a person can perform a
  step, drive them with a script (template at the end of this file), so
  the loop stays structured and their answers come back as data.

Then tighten the loop:

- Faster: cache setup, skip unrelated start-up, narrow the scope.
- Sharper: assert on the exact symptom, not "did not crash".
- Deterministic: pin the clock, seed the random generator, isolate the
  filesystem, cut the network.

A slow, flaky loop is little better than none; a deterministic one that
runs in seconds is the goal.

**A bug that fails only sometimes.** Aim for a higher reproduction rate,
not a clean repro. Run the trigger a hundred times, in parallel, under
load, with the timing window narrowed. A bug that fails half the time
can be debugged; one that fails once in a hundred runs cannot yet.

**When no loop can be built.** Stop and say so. List what you tried. Ask
the human for one of: access to an environment that reproduces it; a
redacted captured artifact (HAR file, log dump, core dump, timestamped
screen recording); or permission to add temporary instrumentation where
it reproduces. Do not form hypotheses without a loop.

**Phase 1 is done** when you can name one command that you have already
run at least once (show it and its redacted output), and it is:

- red-capable: it drives the real code path and asserts the symptom the
  human reported, so it goes red on this bug and green once it is fixed;
- deterministic: the same verdict every run, or for an intermittent bug
  a pinned, high reproduction rate;
- fast: seconds, not minutes;
- runnable unattended, or through the human-in-the-loop script only.

If you are reading code to build a theory before that command exists,
stop and go back to building it.

## Phase 2 -- reproduce and minimise

Run the loop and watch it go red. Check that:

- it shows the failure the human described, not a nearby one;
- it reproduces across runs, or at a high enough rate;
- you have captured the exact symptom (message, wrong output, timing),
  so a later phase can prove the fix addresses it.

Then shrink the repro. Remove one input, caller, config value, record or
step at a time, rerun the loop after each cut, and keep only what the
failure needs. Minimising is done when removing any remaining element
turns the loop green. The minimal repro narrows the hypotheses in
Phase 3 and becomes the regression test in Phase 5.

## Phase 3 -- hypothesise

Write three to five ranked hypotheses before testing any of them. One
hypothesis anchors on the first plausible idea. Each one states the
prediction that would falsify it: "If X is the cause, then changing Y
makes the bug disappear, and changing Z makes it worse." A hypothesis
with no prediction is a guess: sharpen it or drop it.

Show the ranked list to the human before you test it; they often know
which one was ruled out already or which change just shipped. Do not
wait for an answer if they are away: proceed in your own order.

## Phase 4 -- instrument

Each probe tests one prediction from Phase 3, and changes one variable.

- Prefer a debugger or REPL where the environment has one.
- Otherwise put targeted logs at the boundaries that tell the hypotheses
  apart. Do not log everything and search the output.
- Tag every debug log with one unique prefix, such as `[DEBUG-a4f2]`, so
  that one search finds every line to remove.
- For a performance regression, logs are usually the wrong tool. Measure
  a baseline first (a timing harness, a profiler, a query plan), then
  bisect.

## Phase 5 -- fix, with a regression test

Write the regression test before the fix, at a seam that reproduces the
bug as it happens at the real call site. A test at a shallower seam (one
caller where the bug needs two, a unit test that cannot reach the chain
that triggered it) passes while the bug survives. If no such seam
exists, that is a finding: record it in the task or issue, because the
design is stopping the bug from being locked down.

With a seam:

- Turn the minimal repro into a failing test at that seam.
- Watch it fail for the reason the bug fails. If you forced the red by
  changing code or a fixture, diff against a clean copy to prove the
  change landed.
- Apply the fix and watch the test pass.
- Rerun the Phase 1 loop against the original, unminimised scenario.

## Phase 6 -- clean up

Before you call the bug fixed:

- The Phase 1 loop no longer reproduces the original scenario.
- The regression test passes, or the missing seam is recorded.
- A search for the debug prefix finds nothing.
- Throwaway harnesses are deleted, or kept in a clearly named debug
  location.
- The commit message or PR body states which hypothesis was right.

## Human-in-the-loop script template

Copy it, edit the steps, and run it; the human answers in their terminal
and the captured values come back as `KEY=VALUE` lines. A captured value
is printed where the agent reads it, so capture observations only and
leave signing in to a `step`.

```bash
#!/usr/bin/env bash
set -euo pipefail

step() {
  printf '\n>>> %s\n' "$1"
  read -r -p "    [Enter when done] " _
}

capture() {
  local var="$1" question="$2" answer
  printf '\n>>> %s\n' "$question"
  read -r -p "    > " answer
  printf -v "$var" '%s' "$answer"
}

# --- edit below ---
step "Open the app at http://localhost:3000 and sign in."
capture ERRORED "Click Export. Did it throw an error? (y/n)"
capture ERROR_MSG "Paste the error message, or 'none':"
# --- edit above ---

printf '\n--- Captured ---\n'
printf 'ERRORED=%s\n' "$ERRORED"
printf 'ERROR_MSG=%s\n' "$ERROR_MSG"
```

## Attribution

Adapted from `skills/engineering/diagnosing-bugs` in
[mattpocock/skills](https://github.com/mattpocock/skills), used under
the MIT License:

Copyright (c) 2026 Matt Pocock

Permission is hereby granted, free of charge, to any person obtaining a
copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be included
in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS
OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
