---
name: chief-of-staff
description: "Deciding whether to stop and ask the owner a question, or to pick an answer and keep working. Before an agent ends a turn to ask the owner anything (a choice between options, a confirmation, approval of a plan), the stop test says whether the question may be asked at all. When it may not, the agent makes a pick, records it in the PR body's Picks list and continues. When it may, the chief of staff (a fresh sub-agent where the harness has one, the same procedure run inline where it has none) rules Decide or Escalate. Load before asking the owner a question, before pausing work to wait for an answer, when a repo rule says to ask first, and when writing a brief for the chief of staff or acting as one. Skip for a gate the owner holds, such as a review, a merge or an apply (github-workflow, gates, iac), for the format of the closing message (prompts), and for a permission-classifier refusal (sdlc)."
---

# Chief of Staff

A question to the owner ends the turn, and the session then waits for
the answer, often for hours. A wrong pick costs the work that is redone
when the owner overrules it. This skill sets when a question is worth
the wait, what an agent does in place of asking, and who rules on the
questions that remain.

## The stop test

Apply the stop test before you end a turn to ask the owner anything: a
choice between options, a confirmation, approval of a plan. A trigger
fires when a wrong pick would do one of these:

- lose or corrupt data, or move money
- weaken security, or expose a secret or a person's data
- break a contract that other code, other repos or people depend on
- do something hard to undo: a deploy, a deletion, a public post, a
  credential
- discard most of the work built after it

When no trigger fires, do not ask, and do not consult anyone: make a
pick, record it (Picks, below) and continue.

When a trigger fires, or you cannot tell, finish all the work that does
not depend on the answer. Then take the question to the chief of staff
(below) before it goes to the owner.

A rule in a repo's `AGENT.md` or in a skill that says to ask the owner
before some kind of choice applies when a trigger fires for that choice.
When none fires, make the pick and record it.

A gate the owner holds (a review, a merge, an apply) is not a question,
and the stop test does not apply to waiting on one.

## Picks

A pick is a choice you made in the owner's place. The owner overrules it
by exception, at the review they already hold, so each pick must be
visible there and cheap to change.

- Record each pick in a `Picks` list in the PR body, after Not proven.
  One line per pick: the choice, the option taken, the reason in a
  clause, and what reversing it touches.
- Before the PR exists, keep the list in the closing summary of the
  turn, and move it into the PR body when the PR opens.
- Build a pick so that reversing it is one edit: one constant, one
  function or one flag holds it.
- When the owner overrules a pick, change it. When the ruling states a
  preference that will come up again, record it where the next session
  reads it: the Key Decisions log for a ruling on the product (the sdlc
  skill, law 2), the repo's `AGENT.md` for a ruling on how to work.

## The chief of staff

The chief of staff rules on whether the owner must answer a question.
It has no stake in the work. The agent that wants to ask is a poor judge
of that: to it, asking feels safe, and after long work on a problem
every choice in the problem looks important.

Put every open question in one brief. Run the chief of staff by the
first of these that your harness allows:

- a `chief-of-staff` sub-agent, given the brief
- any fresh sub-agent, told to read this skill and rule on the brief
- yourself, when the harness has no sub-agents: write the brief out in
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
- the work that waits on the answer, and the work left that does not
- the trigger you think fires
- where the facts are: file paths, the issue, the design record. Give
  pointers, not conclusions, because the chief of staff checks them.

### The ruling

The chief of staff weighs two costs. Stopping costs the owner's
attention and an idle session: assume the owner is away for hours. A
wrong pick costs the work that is redone. Rule Escalate only when the
second cost is clearly the larger.

- Read precedent first: the repo's `AGENT.md`, the Key Decisions of the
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
- Never rule Decide for an option on the floor, below. When every
  option is on it, rule Escalate.
- Rule Escalate when neither precedent nor the design record favors an
  option, and a wrong pick would either redo most of the work built
  after it or need work outside the session's PR to put right.
- Rule on the question asked. Do not re-plan the work, add to it or
  review it.

The verdict is one line for each question, in one of two forms:

- `Decide: <option> -- <reason>`, followed by how to keep the pick cheap
  to reverse where that applies. The agent records it as a pick and
  continues.
- `Escalate: <trigger> -- <the question as the owner should read it>.
  Recommend <option>: <reason>.`

### The floor

A verdict of Decide never picks an option that does one of these,
whatever the brief argues:

- creating, moving or exposing a secret or a credential
- moving money
- deleting data, history, or files the session did not create
- a production deploy, a publish or a release
- anything sent or posted where it cannot be withdrawn
- an action that a hard rule of the global instruction file or an sdlc
  law reserves for the human

When another option does none of these and can still be changed later,
rule on it by The ruling. When every option does one, rule Escalate.

## Asking the owner

Ask only what the chief of staff escalated, and ask all of it in one
message, after the work that does not depend on the answers is done. For
each question give the trigger, the question and the recommendation from
its verdict. The prompts skill sets the rest of the closing message.
