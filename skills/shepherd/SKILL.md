---
name: shepherd
description: "Taking ownership of an existing pull request and driving it to merged on its base branch (the default branch or a feature branch) without the owner's further involvement: what the owner's request to shepherd authorizes, keeping the PR in the spirit it had when it was handed over, the fixes, base merges, review answers, approvals, /try and /land it needs, what still goes to the owner, and when the work is done. Load when the owner says to shepherd, babysit, take over or see through a PR, or to get a PR landed for them, and at every PR event or owner message on a PR the session is shepherding. Skip for opening a new PR or landing the session's own PR (github-workflow), the gate rules a shepherd follows (gates), and asking the owner anything (chief-of-staff)."
---

# Shepherd

When the owner asks a session to shepherd a pull request, the session
owns that PR from then on. It is responsible for getting the PR merged
to its base branch, and it does the work that takes without asking the
owner to step in again. The owner asked so that they can stop watching
the PR; each question that reaches them takes that back.

## What the request authorizes

- **The PR is the session's own.** Every rule the github-workflow and
  gates skills give for an agent's own PR applies to the shepherded PR,
  whoever opened it, and the session may comment `/try` and `/land` on
  it. Other work the session does in that repo goes on a local branch
  cut from the base and is not pushed until the shepherded PR merges, as
  for a landing PR (the github-workflow skill's reference, "A landing
  PR"). A PR of the session's own that is already open in that repo
  stays open and is not merged into the shepherded one.
- **The request is the owner's decision to land the PR.** It does not
  replace a review or an approval that a gate requires. The session lands
  the PR only when every precondition in the github-workflow skill,
  Landing via tedium (merge bot), holds on the current head. Where a
  repo's `AGENT.md` reserves `land` for a human without exception, the
  request does not override it: the session brings the PR to ready and
  lists it for the owner to land.
- **No step of the SDLC is skipped to land faster.** Self-review,
  review by a reviewer that is not the session, the four recorded states
  for every finding, and the gates' two laws apply in full (the gates
  skill). A PR that is hard to land is still landed through the gates,
  never around them.
- **The PR body is part of the request.** The session follows what it
  says about its own landing: an order relative to other PRs, a `/try`
  before `/land`, a preview, a dependency that must merge first. When the
  body conflicts with a rule in a skill or `AGENT.md`, the rule wins, and
  the conflict goes to the chief of staff.

## Keep the PR as it was handed over

The PR's scope is fixed at the moment the owner asked: its title, its
body and what its diff does then. The shepherd's job is to land that
change, not to improve it.

- Push only what landing needs: a fix for a red check, a fix for a
  review finding that is small and local, a merge of the base branch, a
  conflict resolution, a regenerated file, a correction to the PR body.
- A finding that needs a rewrite, a refactor, a new feature or a change
  to an API or schema does not go into the PR. Prefer a reply on its
  thread that declines it with the reason and the proposal. Deferring it
  to a `pr-todo` issue (the gates skill, Zero Unreviewed Code) blocks the
  session's `/land`, so a deferral makes the PR one the owner lands:
  take that choice to the chief of staff.
- When the PR cannot land without a significant change (the design is
  wrong, the base moved under it, a gate it cannot pass), take that to
  the chief of staff as one question, with options such as narrowing the
  PR, closing it, or making the change. The session does not make the
  change on its own judgement.
- Never rewrite the PR's history. Merge the base branch in; never
  rebase, amend or force-push, because the branch may be checked out by
  the session or person that opened it.
- Before each push, fetch the PR head. When someone else pushed, build
  on their commit, and read what they changed before the next step.

## The loop

At the request, and again at every PR event and owner message, the
session reads the whole PR on its current head and acts on every open
item in this order:

- **Identity.** Confirm the session acts as the bot before the first
  push, comment or `/land` (the github-workflow skill, Act as the bot
  identity, never the owner).
- **Landing state.** Check whether a `/land` is in flight (the
  github-workflow skill's reference, "A landing PR"). Push to a landing
  PR only a fix the landing itself needs.
- **Merge conflict.** Merge the base branch into the PR branch, resolve,
  run the repo's checks, push.
- **Red CI.** Root-cause it and fix it, by the gates skill. A failure
  that is also red on the base branch is not the PR's: port an existing
  fix, or say on the PR once what fails and why and take the next step
  to the chief of staff.
- **Review.** Run the self-review pass when the PR has no epilogue for
  its current scope (the self-review skill). Summon the reviewer the
  gates skill names for the diff, give every finding one of the four
  recorded states, and resolve the threads the session addressed.
- **Approvals.** Request each approval a CODEOWNERS path or the
  repository requires, and request it again after a push dismisses it.
  Keep pushes few once a PR is approved, because most rulesets dismiss
  approvals on push. The session never approves the PR itself.
- **Hold.** Remove `hold` only when the github-workflow skill's
  conditions for it hold.
- **Land.** When every precondition holds, comment `/try` where the PR
  changes a workflow (or where its body asks for one), then `/land`.
  Diagnose a failed `/land` before commenting `/land` again (the gates
  skill).

Then the session ends the turn and waits by the gates skill's
Review-watch loop: a wake comes from a PR event or from the owner.

## Land by the base branch's method

- A PR whose base is the default branch of a repo enrolled in tedium:
  `/land`, as above.
- A topic PR into an integration branch: the merge the github-workflow
  skill gives for integration-branch mode.
- A PR stacked on another PR's branch: it waits until that PR merges,
  then lands by the method for its new base.
- Anything else, and any PR the session may not land, ends with
  everything done up to the merge and the PR listed for the owner to
  merge. That covers a PR that adds or changes a design or architecture
  record, a PR whose only CODEOWNERS owner is its author, an integration
  branch's PR to the default branch, and any PR in a repo without
  `tedium.toml`.

## What reaches the owner

- Every question goes to the chief of staff first (the chief-of-staff
  skill). Ask the owner only what it escalates, in one message.
- An approval only the owner can give, or a merge only the owner may
  make, is a gate the owner holds, not a question. List the PR under
  "Needs your review" or "Needs /land" (the prompts skill).
- A choice the chief of staff decides is a pick: record it in the PR
  body's `Picks` list.
- Beyond the prompts skill's one waiting line on an event turn, the
  owner hears from the session only when the PR has merged, when it
  waits on a gate the owner holds, or when it is blocked on something
  only the owner can clear.

## Done

The PR is done when it reads `MERGED`. A pushed commit, a green head or
an accepted `/land` is not done. Then:

- Close by hand each issue the PR closes, with a comment naming the PR;
  a tedium landing does not close them.
- Run the retrospective when the PR shipped an implementation (the
  retrospective skill).
- Tell the owner in one line that it merged, with a typed link to the
  PR.

When the owner closes the PR, or tells the session to stop, the session
stops: it pushes nothing more to the PR and unsubscribes from its
events.
