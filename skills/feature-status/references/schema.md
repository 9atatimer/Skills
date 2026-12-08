# feature-status/1

The data file `render.mjs` reads. One JSON object.
A complete example: test/fixtures/feature-status/example.json in the Skills repo.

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
| `surfaces` | array of strings | no | the user surfaces, such as `["2D", "3D"]`; omitted means one unnamed surface |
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
| `verdict` | string | one of | `delivered`, `untested` or `absent`, when there is one surface |
| `verdicts` | object | one of | surface name -> verdict, one entry per name in `surfaces` |
| `evidence` | array | yes | what proves the verdict; see below |
| `note` | string | no | one line the reader needs, such as a test that emits a signal instead of a key |

## Evidence

| Field | Type | Required | Meaning |
|---|---|---|---|
| `kind` | string | yes | `test` or `issue` |
| `path` | string | for a test | the test file, relative to the repo root |
| `name` | string | for a test | the test's name |
| `drivesSurface` | boolean | for a test | true when the test enters through the user surface |
| `surface` | string | no | which surface a test drives, when there are several |
| `label` | string | for an issue | such as `Issue#223` |
| `url` | string | for an issue | the issue's URL |

## What the script refuses

- A `delivered` verdict on a surface with no `test` evidence that has
  `drivesSurface: true` for that surface (or for no named surface).
- An `untested` verdict with no `test` evidence.
- An `absent` verdict with no `issue` evidence.
- A duplicate `id`, an unknown verdict, a `verdicts` key not in
  `surfaces`, or a `surfaces` name with no verdict in a row.
