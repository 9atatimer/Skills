# Runbook: the instruction-file removal report

`scripts/removal-report.mjs` lists what an edit to an agent instruction
file removed. Read this file when the report appears on a PR, when you
want it for an edit before you open the PR, or when you change the
script.

An instruction file is a skill (`skills/**/*.md`, reference files
included), a persona (`agents/**/*.md`), or an `AGENT.md`, `AGENTS.md`,
`CLAUDE.md` or `AGENT.global.md` at any depth. A symlink is skipped.

## What it reports

For each changed instruction file, the script reads the base and head
versions and counts these tokens in each section:

- numbers, such as `80%`, `2,898` or `2026-11-02`
- backticked code spans
- fenced code blocks, each compared whole
- link targets (the URL or path, not the link text)
- negation words: never, not, no, nor, none, nothing, nobody, neither,
  without, cannot, and every word that ends in n't
- condition words: if, unless, only, except, until, when, whenever
- list items and table rows, as a count per section

It reports, by section heading, each token that the base version has
more often than the head version. When the same section in the head
version added tokens of the same class, the report shows them as
"added", so an altered number reads as `80%` lost and `70%` added. When
a lost token occurs in another section of the head version, the report
names that section ("still in"), so a moved rule is easy to tell from a
removed one.

A section is matched by its heading path, for example `Gates > Review-watch
loop > Termination`. When a heading changed, the section is matched to
the unmatched head section that shares the most words with it (at least
half), and the report shows the new name ("now: ..."). A section with no
match is reported as "section gone". A deleted file is reported as
deleted. An added file is not reported, because it removed nothing.

## What it does not do

It counts tokens. It does not judge meaning. A reworded rule that keeps
every counted token passes with no report, for example "Run the tests
before you push" changed to "Run the tests after you push".

These are reported although nothing was lost:

- A rule that moved to another file. The report shows it as lost from
  the first file and does not look in the other files of the PR.
- A fenced block inside a blockquote (a fence on lines that start
  with `>`). The script does not parse blockquotes, so the block is
  read as prose. No skill or persona has one today.

A deliberate removal is reported like an accidental one. The report
informs the reviewer and never fails a PR. The CI step fails only when
the script itself fails.

## On a pull request

The `ci` job in `.github/workflows/ci.yml` runs the report on every pull
request and writes it to the job summary and to the log of the step
named `removal report (instruction files)`. To read it in a browser,
open the PR's Checks tab, select the `ci` job, and scroll to the
summary. The GitHub API does not return a job summary, so an agent
reads the step log: `gh run view <run-id> --log --job <ci-job-id>`.
Both IDs are in the `ci` job's URL that `gh pr checks <pr>` prints,
`.../actions/runs/<run-id>/job/<ci-job-id>`, and the report's lines are
the ones prefixed `removal report (instruction files)`.
When the PR changes no instruction file, or its instruction edits
remove no counted token, the report is empty.

The step compares the PR's merge commit with its first parent
(`HEAD^1`), which is the base branch tip that the merge commit was built
on. So the report shows exactly what the PR changes on the base branch.

For each listed token, the reviewer confirms that the removal was
intended, or that the rule now lives where "still in" says. The
agent-instructions skill asks the author to name where each removed rule
now lives; the report is the list to check that against.

## Run it locally

Report every instruction file your branch changed since it left `main`:

```sh
node scripts/removal-report.mjs --base "$(git merge-base origin/main HEAD)"
```

`--head` defaults to `HEAD`. Both values take any git revision. The
comparison is two-dot (`git diff <base> <head>`), so pass the merge base,
not `origin/main`, when `main` has moved since your branch left it.

Compare two files directly, for example an uncommitted draft against
the committed version (bash or zsh):

```sh
node scripts/removal-report.mjs <(git show HEAD:skills/gates/SKILL.md) skills/gates/SKILL.md
```

Output is Markdown on stdout and is empty when nothing was removed. The
exit status is 0 after a report, 2 for a usage error, and 1 when git or a
file read fails.

## Changing the script

The token lists (`NEGATIONS`, `CONDITIONS`) and the patterns are at the
top of the script. `test/removal-report.test.mjs` has, for each token
class, a case that reports and a control that does not. Add both for a
new class or word, and run `npm test`. The script has no dependency and
makes no network call; keep it that way, because the CI step runs it on
every PR.

The CI step writes the report to the public step log, where a line that
starts with `::` is a workflow command, and the report quotes text from
the PR. So every line the report prints starts with a fixed prefix, and
`formatReport` replaces every character in `UNSAFE` with a space:
control characters other than the newline, plus U+0085, U+2028 and
U+2029, which can also split a line. Keep both when you change the output; the test
"the report prints no control character from a token or a path" checks
them.

The design notes and the token classes come from
[9atatimer/Skills Issue#289](https://github.com/9atatimer/Skills/issues/289).
