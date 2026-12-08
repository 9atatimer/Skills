# Runbook: the feature-status tooling

Read this file before you change the `feature-status` skill, its schema
or `skills/feature-status/render.mjs`.

## What it is

The skill produces a dated page, `docs/status/feature-status-<date>-<label>.html`,
from a data file in the `feature-status/1` schema
(`skills/feature-status/references/schema.md`). `render.mjs` checks the
data, counts it and fills `template.html`. A complete example is
`test/fixtures/feature-status/example.json`.

## Why the verdicts are mechanical

- A sub-agent once marked rows green on unit tests alone. A green row
  now needs a test that drives the user surface, and the script refuses
  the file without one. Never relax that check to make a file pass.
- The totals were once recounted by hand and drifted from the rows. The
  script counts each row on each surface, and nobody edits the page.
- One feature was once split into two rows because only its surface
  differed (a 2D and a 3D front-end). The schema lists the surfaces once
  and gives each row a verdict per surface.

## Why a chart is a dated snapshot

A page that is edited after it lands turns into a status line, and a
status line is stale before it is read. Each page is true of one commit.
The next state of the project is a new pair of files, and the older data
file goes to `--previous` so the new page marks what moved.

## Run it

```sh
node skills/feature-status/render.mjs <data.json> --out <page.html> [--previous <older.json>]
```

- Exit 0: the page is written.
- Exit 1: the data is invalid. Every problem is printed, one per line,
  and nothing is written.
- Exit 2: a usage error or an I/O error (a missing argument, an
  unreadable data, previous or template file, an output path that cannot
  be written, an `--out` that resolves to the data file, the `--previous`
  file or the template). One message, no stack trace; nothing is written.
- The page is written to a temporary file beside `--out` and renamed into
  place, so a failed write leaves no partial page under the `--out` name.
- A note on stderr (`note: ...`) with exit 0: `--previous` has other
  surfaces or no row id in common with the data.
- The script never fetches anything, and the page needs no network and
  no script.

## Test it

```sh
npm test
```

`test/feature-status.test.mjs` covers `validate`, `totals`, `diff`,
`render` and the CLI, against `test/fixtures/feature-status/`. Add a
failing test for a changed rule first, then change the script. When you
change the page, render the fixture to a scratch path outside the repo
and open it in a browser at phone width and in dark mode.
