---
name: feature-status
description: "Producing a project's feature status chart: a dated, self-contained HTML page that shows every product feature as delivered and smoketested (green), present but not smoketested (yellow) or absent (red), each with the test or issue that proves it, rendered by render.mjs from a feature-status/1 JSON file that the script validates. Load when asked what is built, for a status chart, a feature matrix, a green/yellow/red or done/not-done view, a release-point snapshot of features, or to refresh the chart after a PR. Skip for a chart of data or metrics (dataviz), the as-built record of the deployed system (as-built), the layer graph (architecture-views), the drift walk at the end of an implementation (retrospective), and the plan of work (todo-plan)."
---

# SKILL: feature-status -- the green, yellow and red chart

> **Purpose:** one page that answers "what can a user do today, and how do
> we know?" for a project at one commit, so the owner sees the gaps at a
> glance and can compare one release point with the next.
> **Output:** `docs/status/feature-status-<date>-<label>.html` and its
> data file `feature-status-<date>-<label>.json` beside it.
> **Tools:** `render.mjs` and `template.html` in this skill.

---

## The verdicts

Every row gets exactly one verdict per surface. The verdict is a claim
about evidence at the chart's commit, never about effort or intent.

| Verdict | Means | The evidence it needs |
|---|---|---|
| `delivered` (green) | a user can do it, and a test does it the way a user does | at least one passing test that drives the user surface |
| `untested` (yellow) | the code does it, but only lower-level tests show it | at least one passing test, none of which drives the user surface |
| `absent` (red) | a user cannot do it | the issue that tracks it |
| `n/a` (grey) | the feature is not offered on that surface by design | a `note` on the row that says why |

- **The user surface** is what a user touches: the screens and keys of an
  app, the commands of a CLI, the requests of an API. A test drives it
  when it enters through that surface and reads what the user would see.
  A unit test, a use-case test or a test that calls the handler directly
  does not, however thorough it is.
- **A test that bypasses part of the surface** (it emits a button's signal
  instead of pressing the key) still drives the surface when it starts
  from the real screen and asserts what the screen shows. Say so in the
  row's note.
- **A test counts for the surface it names.** With two or more surfaces,
  every driving test names its `surface`; a driving test with no
  `surface` counts only on a chart with at most one surface. The script
  refuses a driving test with no `surface` when there are two or more
  surfaces, refuses a test `surface` that is not in `surfaces`, and
  refuses `untested`, `absent` or `n/a` on a surface that a test drives.
- **`n/a` is not a gap.** Use it only for a surface where the design
  leaves the feature out, never for a feature that is merely missing
  there. It is not counted in the totals.
- **Never round up.** When the evidence is in doubt, the verdict is the
  lower one. A row a sub-agent marked green on unit tests alone is yellow.
- **A row with no evidence cannot be green or yellow.** `render.mjs`
  refuses the file; fix the data, never the check.
- **List first the evidence the verdict rests on.** Other tests and
  issues may follow it.

---

## Where the rows come from

Take the feature list from the project's own records, in this order, and
cite the source in the row:

- The Behaviors tables and Goals of the design records (the design skill).
- The product spec or concept, for what the records do not yet cover.
- The open issues, for features the owner asked for that nothing records.
- A small project with none of these: its README and its issues.

Group rows by domain (trade, travel, money, or the project's own). Name a
feature as a user would ("Pay the loan off in full"), never as a module.

**When a feature differs by surface** (a 2D and a 3D front-end, web and
mobile, CLI and API), list the surfaces once in the data and give each row
a verdict per surface. Do not split one feature into two rows.

---

## Gathering the evidence

- **Find the tests procedurally.** Search the test tree for the feature's
  nouns and its screen or command, and read each candidate test before
  citing it. Never cite a test from memory or from its file name alone.
- **Confirm the tests pass at the chart's commit.** Run the full suite
  once; a test that is skipped, pending or failing is not evidence. Note
  a known flaky test in the row and keep the verdict it earns when it
  passes.
- **Fan out on a large project.** Where the harness offers sub-agents,
  give each domain to a cheaper one, with this skill's verdict table and
  the instruction to report, per row, the test file, the test name, and
  whether it drives the user surface. Then re-check every green claim
  yourself or with one verifier before you render. A sub-agent's report
  is unverified until checked.
- **Record the suite run.** Fill the data file's `suite` object (the
  command, and the passed, failed and skipped counts) from the full run
  the verdicts rest on; the page shows it beside the commit.
- **Red rows link their issue.** A gap with no issue gets one filed first
  (the github-workflow skill); the chart never holds the only record of a
  missing feature.

---

## The data file and the page

- **Schema `feature-status/1`** is documented in `references/schema.md`.
  Read it before writing or editing a data file.
- **Render with the script:** `node <skill dir>/render.mjs <data.json>
  --out <page.html> [--previous <older data.json>]`. It validates the
  data against the verdict table, counts each row once per surface, and
  writes one self-contained page from `template.html`. It exits non-zero
  with a message per invalid row, and exits 2 without writing when
  `--out` resolves to the data file, the `--previous` file or the
  template. It writes the page to a temporary file beside `--out` and
  renames it into place, so a failed write leaves no partial page.
- **The script checks shape and evidence rules only.** Whether a cited
  test passes, and whether it really drives the user surface, are your
  reading of the test; the script cannot judge them.
- **Never count by hand or edit the page.** The totals, the bar and the
  "was absent" marks come from the script. A change is a change to the
  data file, then a re-render.
- **`--previous`** marks each row whose verdict moved since the older
  snapshot ("was absent", "was untested"), so the reader sees what the
  work between the two release points delivered. The older file is
  checked for shape only, because its evidence cannot be redone. When it
  has other surfaces or no matching row ids, the script says so on
  stderr and still renders.

---

## A chart is a dated snapshot

- The page names its date, the commit it was judged at, and the PRs it
  covers. Without the commit, nobody can check a verdict.
- **Once a chart lands it is never edited.** The next state of the
  project is a new pair of files with a new date and label. This keeps
  the chart from becoming a status line that goes stale (the sdlc skill,
  law 4): each page is true of its commit forever.
- Put the files in the repo, under `docs/status/`, and open the page in a
  browser. Never a hosted artifact.

---

## When to produce one

- When the owner asks what is built, or for a chart.
- At the end of a retrospective that changed what a user can do, as a
  new snapshot that passes the previous one to `--previous`.
- Before a release, so the release notes can cite the page.

---

## Related

- `docs/ops/feature-status.md` in the Skills repo -- the runbook for
  whoever revises this skill, its schema or `render.mjs`
- the design skill -- the Behaviors tables the rows come from
- the testing skill -- what makes a test drive the user surface
- the retrospective skill -- the phase that usually asks for a new snapshot
- the as-built skill -- the record of what is deployed, which this page does not replace
- the architecture-views skill -- the same template-plus-script pattern for the layer graph
