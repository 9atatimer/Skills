# GitHub workflow -- integration-branch mode

The rules for a repo in integration-branch mode, named in this skill's
`SKILL.md` under "Integration-branch mode (opt-in)". In this mode an
agent builds a large change on a long-lived integration branch without
the owner's attention at each step. The owner approves once, when the
integration branch merges to the default branch.

Contents:

- Declaring the mode
- Branches
- Who approves a merge
- Merging a topic PR
- Running a topic through a runner agent
- Keeping up with the default branch
- Decisions that are the owner's
- When to stop and ask
- No hygiene until the integration branch is ready
- Stages
- A push to the integration branch is not a security control
- Reporting

## Declaring the mode

- A repo is in this mode only when its agent instruction file names its
  integration branch. Without that line, every default rule in this
  skill holds.
- The repo's file also says when the integration branch is ready to
  merge. Where it states a rule more specifically than this file, the
  repo's rule wins.
- The mode needs a ruleset on the integration branch that lets the bot
  push to it. Repository policy is set in the infra repo, never in the
  repo itself (`SKILL.md`, "Repository policy lives in the infra repo").
  When the push of a merge is refused, the ruleset is missing: stop and
  ask, because the fix is an infrastructure apply.

## Branches

- Cut the integration branch from a fresh fetch of the default branch.
  Open its PR to the default branch as a draft. Only a human merges that
  PR or posts its `/land`.
- Cut every piece of work as a topic branch from a fresh fetch of the
  integration branch, in its own worktree, with its own PR whose base is
  the integration branch. Keep one topic PR open at a time.
- These rules replace One open PR per repo per session for work on the
  integration branch. A topic PR on top of the draft integration PR is
  the intended shape, so the rule against a stacked PR does not apply to
  it.

## Who approves a merge

- A merge that changes the default branch needs a human's approval.
  This mode does not change that.
- A merge into the integration branch needs no human. Its gate is every
  CI check green on the topic PR head and the self-review ledger posted
  on the topic PR (the self-review skill, The epilogue). When both hold,
  the agent merges the topic PR itself.
- Never merge a topic PR with a red check or an open load-bearing
  finding (the gates skill, Spend Review Turns on Load-Bearing Fixes,
  defines load-bearing).
- Green CI counts only if CI runs the tests of every component the topic
  changes. Before the first agent merge, check what the workflows run.
  Where a component has no CI job, add one and make it a required check
  on the integration branch, before any topic that touches that component
  merges. A trial merged seven topics on CI that ran one component's tests
  out of four (sounddating #65).
- Wait for checks with `gh pr checks <pr> --watch`, which follows every
  check on the PR head. Do not collect run IDs once and watch them: a check
  that starts after the list was taken is missed.
- A landing bot may build a topic PR on its own and post its verdict as a
  status. The status is posted once: rerunning the bot's failed build
  does not change it. When the failure is in code the topic does not
  touch and the rerun passes, the red status is stale. Say so on the PR
  with the run, file the failure as a flake (the gates skill), and merge.
  Any other red status blocks the merge.

## Merging a topic PR

- GitHub treats a topic PR as stacked on the draft integration PR. Its
  asynchronous merge (the merge button, `gh pr merge`, auto-merge, a
  merge queue) would also merge the PRs below it, the default branch
  included. Never merge a topic PR through GitHub, and never comment
  `/land` on one.
- Merge it with `git merge --no-ff <topic>` into an up-to-date checkout
  of the integration branch, run the tests, and push the integration
  branch as the bot. GitHub then finds the topic head on the integration
  branch and marks the topic PR merged.
- Confirm the topic PR reads `MERGED` before you cut the next topic
  branch.

## Running a topic through a runner agent

An orchestrator may hand each topic to one sub-agent that builds it,
opens the topic PR, runs the self-review and gets CI green. The
orchestrator keeps the merge.

- Write the runner's standing brief once and point every runner at it.
  State each rule outright, not by reference: a runner skips what the
  brief only implies. In one trial two runners wrote their screen tests
  after the screens, and one skipped the verifier when the panel found
  nothing; each stopped once the brief said it (sounddating PR#139,
  PR#142, PR#144).
- The brief says, at least: tests first at every layer, the screen tests
  included, each seen failing; the verifier runs even when the panel
  finds nothing; never merge; report the final head SHA.
- Before merging, check the runner's report at its source: the PR head
  equals the reported SHA, every check on it is green, and the ledger is
  posted. Merge that SHA, not the branch name.

## Keeping up with the default branch

- When the default branch moves, merge it into the integration branch in
  its own topic PR, under the same gate as any other topic PR.
- Never rebase the integration branch, and never force-push it.

## Decisions that are the owner's

- An open question, an unruled drift item, a capability the design does
  not grant, and a vendor the tech radar does not list are the owner's
  decisions, never the agent's.
- Build such a piece as labelled scaffolding behind its port, file an
  issue labelled `needs-owner`, link the issue in the draft integration
  PR body, and keep building the rest.
- A frozen record changes only by the owner's amendment.

## When to stop and ask

Take a question about one of these to the chief of staff (the
chief-of-staff skill), and ask the owner only what it escalates:

- a credential or an infrastructure apply
- anything that touches prod
- money
- a security defect in something already shipped
- work blocked on a `needs-owner` issue, with nothing else left to build

The agent decides or scaffolds everything else, and continues. This list
grants no new authority: the rules on deploys, secrets and review still
apply.

## No hygiene until the integration branch is ready

Delete nothing and clean nothing up (worktrees, branches, merged topic
branches, build output, stray files) until the integration branch is
ready to merge. A removal trips a harness safety check that only a
person can approve, and that stops the run. Never pause the work for
cleanup; do it in one pass at the end.

## Stages

The repo's CI deploys the integration branch to the preview tier, and
nothing in this mode deploys to prod.

## A push to the integration branch is not a security control

The agent merges into the integration branch with no human review, so
anything a push to that branch can edit guards against accidents only:
a preflight, a guard script, an allowlist in the workflow. A push can
rewrite the workflow and remove it. Its name and comment say so (for
example `accident guard`, never `security check`). What holds against a
bad push is outside the repo: a separate account or vault for preview, a
human reviewer on the deploy Environment, or a ruleset the bot cannot
bypass. Choosing one is the owner's decision: file a `needs-owner` issue
and build the guard as accident-only scaffolding (Decisions that are the
owner's).

## Reporting

The draft integration PR body is the running log: what landed on the
integration branch, what is next, and links to the open `needs-owner`
issues. Update it at every merge into the integration branch.

A topic merged into the integration branch has landed, for the
retrospective skill. Run the retrospective after each significant topic,
or after a few small ones, on its own topic PR. Do not wait for the
integration PR to reach the default branch: by then the drift and the
lessons of every topic are mixed together.
