---
name: retrospective
description: "Phase 8 of the SDLC, and the only thing that closes the loop: walking the frozen design against the shipped code, cutting drift issues, appending Key Decisions, and recording lessons in TODO_PLAN.md; its landing is the record of implementation. Load whenever an implementation lands -- green tests and a clean review are not the end of the work. This phase never elides, including when the change shipped nowhere; for developer tooling (no design to walk) it shrinks to lessons and discovered issues."
---

# SKILL: Retrospective (Phase 8)

> **Purpose:** find out whether you built what was designed, and turn what
> you learned into something the next agent will actually read.
> **Runs:** after Release (and 7a): on the session's PR while it is open,
> else in **one follow-up PR** if there is anything worth recording.
> -> the github-workflow skill, One open PR per repo per session

**A green test suite and a clean bot review say nothing about whether you
built what was designed.** Only this phase does. It is not optional, it is
not "if there is time," and it does not elide.

**Developer tooling runs a short retrospective.** A tool has no design
doc and no as-built (sdlc, "Product or tooling"), so there is nothing to
walk for drift and no Key Decisions to append. Do
the lessons and discovered-issues sections, confirm `docs/ops/<tool>.md`
matches what shipped, and stop.

The retrospective exists so the next session writes better code,
faster. Everything written down costs every later session that reads
it, for as long as it stays, and a note that goes stale misleads each of
them until someone removes it. Write a thing down only when it is
obscure, costly to relearn, or needed for correctness: a lesson with its
mechanism, an owner's ruling, drift the code does not show, a discovered
issue someone will work, a change to a task's plan. Status goes
stale before it is read, so never write into the repo that something
waits on the owner, restate an open issue, or summarize what shipped.
When a task or a plan entry is wrong, fix it; do not add a note beside
it. A retrospective that adds busywork has failed. When nothing
meets that bar and no tracking issue closes, open no PR.

A retrospective is about lessons, not history: not how the sausage was
made, but how not to make a bad batch and what made a better one. Each
kind of thing it writes has one home:

- **Lessons learned** keep a mistake from being repeated.
- **Key Decisions** record the justification for choosing one path over
  another.
- **Tasks** carry short- and medium-term planning from session to
  session (the todo-plan skill).
- **A done task** may say how the work was made, when it turned out to
  be a bad batch. It is rarely read, so it is cheap; spend little time
  or tokens on it.

Commit what meets that bar first, before any drift work, so a session that ends
mid-retrospective has already kept it. Do the work yourself; a sub-agent
has to rebuild the context you already hold.

This phase used to live inside the design skill, where the freeze rule
told implementers not to be. That is why it was skipped: the one checklist
that closes the loop was hidden behind the rule that kept you out of it.

---

## The checklist

Work through the whole checklist. Its doc changes go in their own commit,
never folded into a code commit -- doc changes buried in a code diff do
not get read, and that is exactly how unreviewed decisions ship.

### Cut drift issues

File an issue for each divergence you know of from the work: a ruling
the records do not hold, a rule you bent, something you chose not to
build or built without a record. Give each `file:line` and a concrete
consequence, and cross-link them so the set is reviewable together.
Check the record only where the work changed it or ruled on it; a
section-by-section audit of the whole record costs more than the next
session will spend finding the same drift when it needs it.

| Kind | Example | Action |
|---|---|---|
| Spec'd but not built | A registry entry, a field, an enum variant you dropped | Issue |
| Built but not spec'd | Security flags, a new error type, a timeout policy | Issue **and** record it in `docs/arch/` (phase 7a) |
| Rule violated | Doc says "fail closed, exclude X"; you shipped X anyway | Issue, flagged as a **decision needed** -- the dangerous kind |
| Shape changed | Fields merged, split, or moved from data to behavior | Issue **and** record it in `docs/arch/` |
| Provisional resolved | Doc marks flags "provisional, verify at implementation time" | **Not drift** -- the doc told you to. Record the verified values |

**Recording and accusing are different acts.** For anything the code does
that the design never specified, the as-built records it as fact (that is
its job) *and* an issue asks whether it should have been designed. Doing
only the first launders an unreviewed decision into apparent architecture;
doing only the second leaves the as-built lying by omission.

The "rule violated" row matters most. If your implementation breaks a
stated constraint -- especially a security constraint -- say so out loud in
its own issue, framed as a decision for a human. **Do not soften the rule
in the doc so the code conforms.**

### Append only the owner's Key Decisions

The design doc's Key Decisions table is an append-only log of the handful
of decisions that change what the design can or cannot do. It is the
*only* section an implementer may touch, and it is rarely touched:

- **The choices you made while building are drift, not Key Decisions.**
  Record each in its drift issue and pin it with a test. Do not append a
  row for it.
- **Append a row only for the owner's ruling** on such an issue, when the
  ruling changes what the design can do. The row cites the issue.
- **Append only.** Never rewrite or delete an existing row. A reversed
  decision gets a new row saying so, with the reason.
- **The architecture record's Key Decisions follow the same rule.**

Every other section is frozen until a human amends it. -> the design skill

### Record lessons learned

Record a lesson only when it meets that bar: what surprised you or bit
you, with its mechanism, so the next agent does not repeat it. Put it **at the
narrowest layer whose readers need it** (the sdlc skill, law 15). A lesson
that is already settled goes straight to its durable layer: a code
comment for a file-local implementation trap, `docs/arch/` for a component constraint -- only if the component
actually shipped (the folder law: the as-built holds deployed facts
only; until it ships, the lesson waits in `TODO_PLAN.md`) -- the repo's
`AGENT.md` for something every session in the repo must know first, a
shared skill for a fleet-universal lesson. `TODO_PLAN.md`'s Lessons
Learned takes only what is still *unsettled* about the work in progress.
An issue is never a lesson's home: issues are transitory and vanish when
the root cause is fixed.

**Label every lesson with `about:` as you write it** -- the layer it is
for, decided now rather than at some later triage that will not have your
context. `wip` is the only value that means "stays in `TODO_PLAN.md`";
every other value names where the lesson goes, so route it there in this
same pass. -> the todo-plan skill for the field and its values.

Then run the todo-plan skill's graduation triage over the **whole**
existing Lessons Learned list -- promote/keep/delete every entry, not
only what this work added -- so settled entries from earlier work do not
accumulate. Entries predating the field get one now; assigning it is the
triage.

**A lesson needs the mechanism, not the symptom.** "X inherits the global
config and starts OAuth flows" beats "X was noisy." The symptom tells the
next agent they will suffer; the mechanism tells them how to avoid it.

Good lessons share a shape: *what you expected, what actually happened, and
the causal reason for the gap.* If you cannot state the third part, you
have not finished diagnosing -- say so honestly rather than writing a
lesson that only records confusion.

### Record discovered issues

Anything you found that is *not* drift: pre-existing bugs, deferred work
the doc names as future, follow-ups you chose not to do. File each one
worth doing; a follow-up nobody will do is noise. Do not leave them in a
PR description, where they die when the PR merges.

### Turn change failures into checks

If a deploy went red, the release needed a rollback or a hotfix, or a
scheduled path it depends on did not run, find the earliest point that
would have caught it, and file the check that goes there -- a hook, a
`gate` job, a deploy preflight, a probe. A check beats a lesson. -> the release skill, "Shift
release failures left"

### Update the plan and the tasks

Move shipped tasks into `tasks/done/`, and cut the outstanding drift as
new task files (`kind: bug`) named in `TODO_PLAN.md`'s "Now", so the work
stays **visibly incomplete** until they are settled. Then prune
`tasks/done/`: delete every entry whose work has shipped and whose lessons
have graduated. -> the todo-plan skill

### Land it

**The retrospective's landing is the record of implementation.** Its PR
merging, and the tracking issue closing with it, is what says the design
shipped; no line in the design record says so (the design skill,
Lifecycle is metadata). Write no status line, and never ask a human to
approve or move one. The retrospective does not land, and does not close
the tracking issue, while drift cut from it is open.

State plainly in the PR: what shipped, what drifted, and what is still
open.

---

## The virtuous cycle

The retrospective is not an archive. Its output is the input to the next
loop, and each artifact has a destination that determines whether anyone
ever reads it:

| What you learned | Where it goes | Which phase reads it |
|---|---|---|
| The design was wrong about the problem | An issue, or a new concept note | 1 Concept |
| A decision needs revisiting | Design doc Key Decisions + an issue | 2 Design |
| The shape of the code fights us | `docs/arch/` "lessons the shape taught us" | 3 Architecture |
| An estimate was badly off | `TODO_PLAN.md` Lessons Learned, while unsettled (law 15) | 3b Planning |
| A test class was missing | The testing skill, or the repo's test conventions | 4 Behaviors |
| A gate missed something it should have caught | The gates skill, or the repo's CI config | 6 Gates |

**Context goes where the work will read it, not into a session summary.**
A session gets archived and nobody re-reads it. Something the person
picking up issue #N needs is a comment on #N; something about the repo's
conventions goes in its agent instruction file; something about how agents
should work goes in the relevant skill.

**An issue routes work; it never holds a lesson.** Issues are transitory
-- they vanish the moment the root cause is addressed, taking anything
parked in them along. The rows above that point at an issue are routing
*pending decisions and work*; the lesson itself, once settled, lives at
its layer (the sdlc skill, law 15).

**When the same lesson recurs, the lesson is not the deliverable -- the
skill change is.** A third repetition means the doctrine is wrong or
missing, not that agents keep being careless. Propose the change.

---

## Exit gate

The loop is closed when: every divergence the work knows of is filed, any owner's ruling is
a Key Decisions row citing its issue, every lesson sits at its layer
(unsettled ones in `TODO_PLAN.md` alongside the open drift), everything
written passes the bar above, and the PR, if anything passed it, is open
for a human to land.

Shipping code is not the same as shipping what was designed.

## Related

- the design skill -- the frozen doc this phase walks against
- the as-built skill -- phase 7a, which records what this phase accuses
- the architecture skill -- phase 3, the second frozen record this phase walks
- the todo-plan skill -- where lessons and open drift live
- the github-workflow skill -- issue anatomy for the drift issues you cut
