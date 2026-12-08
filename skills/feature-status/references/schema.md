# feature-status/1

The data file `render.mjs` reads. One JSON object.

## A minimal example

One group, three rows (one per verdict), one surface.

```json
{
  "schema": "feature-status/1",
  "project": "Example",
  "label": "start",
  "asOf": "2026-12-08",
  "commit": "0123456789abcdef0123456789abcdef01234567",
  "groups": [
    {
      "name": "Trade",
      "rows": [
        {
          "id": "trade.buy",
          "feature": "Buy goods from a merchant",
          "verdict": "delivered",
          "evidence": [
            { "kind": "test", "path": "tests/ui/test_buy.gd", "name": "test_buy_two", "drivesSurface": true }
          ]
        },
        {
          "id": "trade.sell",
          "feature": "Sell goods to a merchant",
          "verdict": "untested",
          "evidence": [
            { "kind": "test", "path": "tests/core/test_sell.gd", "name": "test_sell_totals", "drivesSurface": false }
          ]
        },
        {
          "id": "trade.haggle",
          "feature": "Haggle over a price",
          "verdict": "absent",
          "evidence": [
            { "kind": "issue", "label": "Issue#31", "url": "https://example.com/issues/31" }
          ]
        }
      ]
    }
  ]
}
```

## Top level

| Field | Type | Required | Meaning |
|---|---|---|---|
| `schema` | string | yes | always `"feature-status/1"` |
| `project` | string | yes | the project's name, shown in the title |
| `label` | string | yes | a short name for this snapshot, such as `economics` |
| `asOf` | string | yes | the date judged, `YYYY-MM-DD` |
| `commit` | string | yes | the commit the verdicts are true of (full or short sha) |
| `repoUrl` | string | no | the repository's web URL; with it, every test path links to the file at `commit` |
| `refs` | array | no | the PRs or releases this snapshot covers: `{ "label": "PR#232", "url": "..." }` |
| `summary` | string | no | one sentence under the title |
| `surfaces` | array of strings | no | the user surfaces, such as `["2D", "3D"]`, each name once; omitted means one unnamed surface |
| `suite` | object | no | the full-suite run the verdicts rest on: `command` (string) and `passed`, `failed`, `skipped` (whole numbers, 0 or more), all four required; shown in the stamp line |
| `groups` | array | yes | the domains, in page order |

## A group

| Field | Type | Required | Meaning |
|---|---|---|---|
| `name` | string | yes | the domain, such as `Trade` |
| `rows` | array | yes | the features in that domain |

## A row

| Field | Type | Required | Meaning |
|---|---|---|---|
| `id` | string | yes | stable and unique in the file, such as `trade.pay-loan`; `--previous` matches rows by it |
| `feature` | string | yes | the feature as a user would name it |
| `source` | string | no | where the feature is specified, such as `DESIGN.trade.md TR4` |
| `verdict` | string | one of | `delivered`, `untested`, `absent` or `n/a`; accepted when `surfaces` has zero or one entry, refused when it has two or more |
| `verdicts` | object | one of | surface name -> verdict, one entry per name in `surfaces`; needs `surfaces` in the file |
| `evidence` | array | yes | what proves the verdict, the evidence the verdict rests on first; see below |
| `note` | string or array of strings | no | what the reader needs, one line per string, such as a test that emits a signal instead of a key; required, with some text, when a verdict is `n/a` |

Give `verdict` or `verdicts`, never both. `n/a` means the feature is not
offered on that surface by design; it is shown as a grey pill and is not
counted in the totals. Every other verdict counts once per row and surface.

## Evidence

| Field | Type | Required | Meaning |
|---|---|---|---|
| `kind` | string | yes | `test` or `issue` |
| `path` | string | for a test | the test file, relative to the repo root |
| `name` | string | for a test | the test's name |
| `drivesSurface` | boolean | for a test | true when the test enters through the user surface |
| `surface` | string | for a driving test, when `surfaces` has two or more entries | which surface the test drives |
| `label` | string | for an issue | such as `Issue#223` |
| `url` | string | for an issue | the issue's URL |

## What the script refuses

- A `delivered` verdict on a surface with no `test` evidence that has
  `drivesSurface: true` for that surface. A driving test with no
  `surface` counts only when `surfaces` has at most one entry.
- A `test` evidence item with `drivesSurface: true` and no `surface`,
  when `surfaces` has two or more entries.
- A `test` evidence item whose `surface` is not in `surfaces`, when
  `surfaces` is listed.
- An `untested` verdict with no `test` evidence, or when a test drives
  that surface.
- An `absent` verdict with no `issue` evidence, or when a test drives
  that surface.
- An `n/a` verdict on a row with no non-blank `note`, or on a surface
  that a test drives.
- A duplicate `id`, an unknown verdict, a `verdicts` key not in
  `surfaces`, a `surfaces` name with no verdict in a row, or a duplicate
  name in `surfaces`.
- A file with no rows, an `evidence` that is not an array, a `note` that
  is not a string or an array of strings, and a `refs`, `repoUrl` or
  issue `url` that is not http or https.

The command line refuses (exit 2, nothing written) an `--out` that
resolves to the data file, the `--previous` file or `template.html`. It
writes the page to a temporary file beside `--out` and renames it into
place.

## The older file for `--previous`

The file passed to `--previous` is checked for shape only: the schema
field, the ids and the verdict names. The evidence rules above are not
applied, because an older snapshot cannot be re-evidenced after the fact.
An old `absent` row with no issue is accepted there and refused as the
current file. When its `surfaces` differ from the current file, or it
shares no row id with it, the script prints a note on stderr and still
renders.
