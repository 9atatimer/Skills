---
name: chief-of-staff
description: "The rule for every question an agent wants to ask the owner: take it to the chief of staff first, and ask the owner only what it escalates. Load before asking the owner anything (a choice between options, a confirmation, approval of a plan), before pausing or ending a turn to wait for an answer, when a repo rule says to ask first, when recording a choice made on the owner's behalf or handling the owner's veto of one, and when briefing or acting as the chief of staff. Holds the brief, the Picks list in the PR body, and the chief of staff: a mediator (the chief-of-staff persona, a fresh sub-agent, or the same procedure run inline where the harness has neither) that rules Decide or Escalate. Skip for a gate the owner holds, such as a review, a merge or an apply (github-workflow, gates, iac), for the format of the closing message (prompts), and for a permission-classifier refusal (sdlc)."
---

# Chief of Staff

A question to the owner ends the turn, and the session then waits for
the answer, often for hours. A wrong pick costs the work that is redone
when the owner overrules it. The chief of staff weighs the two for every
question before the owner sees it, so the owner is asked less often and
only what is worth the wait.

## Before you ask the owner

Before you end a turn to ask the owner anything -- a choice between
options, a confirmation, approval of a plan -- take the question to the
chief of staff (below), and ask the owner only what it escalates. Do not
decide for yourself that a question is worth asking: the agent that
wants to ask is the one least able to tell.

- Where the approved design record, the repo's `AGENT.md` or the issue
  already decides the choice, follow it. That is not a question.
- Finish the work that does not depend on the answers first, then put
  every open question in one brief.
- A rule in a repo's `AGENT.md` or in a skill that says to ask the owner
  first sends the question to the chief of staff, not straight to the
  owner.
- A gate the owner holds (a review, a merge, an apply) is not a question
  and not a reason to stop. While it is pending, continue with the work
  that does not depend on how the gate goes.
- When the owner has asked in the session to see or approve something
  before you act on it, do that: the chief of staff does not override
  the owner's own instruction. In a repo in integration-branch mode, a
  decision that mode reserves for the owner is built as scaffolding and
  filed, as that mode says (the github-workflow skill,
  Integration-branch mode (opt-in)).

## Picks

A pick is a choice you made in the owner's place. The owner overrules it
by exception, at the review they already hold, so each pick must be
visible there and cheap to change.

- Record each pick in a `Picks` list in the PR body, after Not proven.
  One line per pick: the choice, the option taken, the reason in a
  clause, and what reversing it touches.
- Before the PR exists, write each pick in the message of the commit
  that carries it, on a line that starts `Pick:`, and build the PR
  body's list from those lines when the PR opens. For work that has no
  commit, keep the list in the closing summary of the turn.
- Build a pick so that reversing it is one edit: one constant, one
  function or one flag holds it.
- When the owner overrules a pick, change it. When the owner states the
  ruling as a standing rule, record it where the next session reads it:
  the Key Decisions log for a ruling on the product (the sdlc skill,
  law 2), the repo's `AGENT.md` for a ruling on how to work.

## The chief of staff

The chief of staff rules on whether the owner must answer a question.
It has no stake in the work, which is why it rules and the agent that
wants to ask does not.

Put every open question in one brief. Run the chief of staff by the
first of these that your harness allows:

- the `chief-of-staff` persona, given the brief
- any fresh sub-agent, told to read this skill and rule on the brief
- yourself, when the harness has neither: write the brief out in
  full, then rule on it from the brief and the repo by The ruling,
  below. Write the brief before you rule, so that the ruling is made on
  stated facts.

### The brief

For each question, the brief holds:

- the question, in one sentence
- the options, described evenly. Leave out which one you prefer: a
  ruling that starts from your preference is your own ruling.
- for each option, what reversing it would touch once the work that
  follows is built on it
- the work that waits on the answer
- which options do something on the floor, as a fact to check
- where the facts are: file paths, the issue, the design record. Give
  pointers, not conclusions, because the chief of staff checks them.

### The ruling

The chief of staff weighs two costs. Stopping costs the owner's
attention and an idle session: assume the owner is away for hours. A
wrong pick costs the work that is redone. Rule Escalate only when the
second cost is clearly the larger.

- Never rule Decide for an option on the floor, below, whatever
  precedent says. When every option is on it, rule Escalate.
- Then read precedent: the repo's `AGENT.md`, the Key Decisions of the
  design record the work is under, the thread of the issue the work is
  on, and the Picks and the owner's replies on the session's PR. A
  recorded ruling that covers the question decides it.
- Check the brief's claims at the files it points to. Read no further
  than the precedent and those files: the ruling must cost less than
  the wrong pick it prevents.
- Rule Decide when reversing the pick is one change an agent can make in
  one turn, or when the pick can be built that way. Say how: the one
  place that holds it, or the order of work that leaves little resting
  on it.
- A trigger is one of: every option is on the floor; a wrong pick
  would redo most of the work built after it; a wrong pick would need
  work outside the session's PR to put right. Rule Escalate only when a
  trigger holds and neither precedent nor the design record favors an
  option. A repo rule that says to ask the owner first is not a
  trigger.
- Rule on the question asked. Do not re-plan the work, add to it or
  review it.

The verdict is one line for each question, in one of two forms:

- `Decide: <option> -- <reason>`, followed by how to keep the pick cheap
  to reverse where that applies, and by `Waits for the owner: <floor
  action>` where the pick leaves one waiting. The agent records it as a
  pick and continues.
- `Escalate: <trigger> -- <the question as the owner should read it>.
  Recommend <option>: <reason>.`

### The floor

A verdict of Decide never picks an option that does one of these,
whatever the brief argues:

- creating, moving or exposing a secret or a credential
- weakening a security control, or exposing a person's data
- moving money
- destroying what git cannot bring back: stored data, pushed history,
  an untracked file the session did not create, or a file outside the
  worktree
- a production deploy, a publish or a release
- anything sent or posted where it cannot be withdrawn
- an action that a hard rule of the global instruction file or an sdlc
  law reserves for the human

An option that does none of these is ruled on like any other option;
it is not a Decide because the others are on the floor. When every
option does one, rule Escalate. When a Decide leaves a floor action
waiting, name that action in the verdict: it is still the owner's, and
the agent asks about it with the escalated questions.

## Asking the owner

Ask only what the chief of staff escalated, and about a floor action a
Decide left waiting. Ask all of it in one message, after the work that
does not depend on the answers is done. For each question give the
trigger, the question and the recommendation from its verdict. The
prompts skill sets where the questions go in the closing message.
