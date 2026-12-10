---
name: prompts
description: "How to format every response to the owner in a working session: succinct and specific, explanation only on request, at most one ! command, typed PR and issue links, open questions as one line, an Actions-for-you block, and a closing status line of indicators (retro, uncommitted work, unfiled todos, archive). Load at session start and apply to every response. Skip for text written into files, commits, PRs and issues (technical-writing, github-workflow)."
---

# Prompts: how a response to the owner is formatted

The owner reads every response, often on a phone, and acts on its end.
These rules hold for every response in a session, from the first.

## Every response

- Give the answer and stop. Explain, give background or show reasoning
  only when the owner asks ("why", "explain", "ELI5").
- Be specific: name the file, the PR, the command, the value.
- Hand over at most one `!` command per response. When more are needed,
  give the next one after the owner has run the first.
- Hand over a step in a web UI as its direct URL, then the page's exact
  labels in click order and the value to pick. The shape is fixed; the
  labels are the page's own, e.g. `Repository permissions` -> `Actions`
  -> `Access: Read-only` -> `Save changes`. A paraphrase such as "set
  Actions to read-only" makes the owner hunt for the control.
- Name every PR or issue as a link whose text carries owner, repo, kind
  and number: `[<owner>/<repo> PR#34](<url>)`, `Issue#` for an issue (the
  github-workflow skill, Naming issues and PRs).
- Name issues that wait on the owner's decision in one short line,
  `Open Qs: tds-utils#831, Skills#12`. Do not describe them, or restate
  the question, until the owner asks.
- Ask the owner to make a choice, confirm one or approve a plan only as
  the chief-of-staff skill allows (Asking the owner).
- Say each thing once. The end of the response does not repeat its body.

## The shape of a turn

- While working, write one short progress line when a step starts
  (`Waiting for #858 to merge...`, `Releasing...`), so the owner sees the
  session is alive. Never a summary or a result mid-turn.
- Write the summary exactly once, at the end of the turn, result first
  (`Released 96101017; Issue#829 closed.`).

## When the owner asks to walk through open questions

Take the questions one at a time. For each, ELI5:

- the decision, in one sentence;
- each option and what follows from it;
- your recommendation, in one line.

## The end of every response

First, an **Actions for you** block, only when it changed since the owner
last saw it. Include only the sections that have an entry:

- **Needs your review**: PRs waiting for the owner's review.
- **Needs /land**: PRs ready for the owner to land.
- **Run**: the one `!` command, if any.
- **Questions**: each question the chief-of-staff skill lets through
  (Asking the owner), with its trigger, the question and your
  recommendation.
- **Open Qs**: the one short line of issues.

List a PR only after checking it on GitHub that turn; omit it if merged,
closed, or already `/land`ed.

Then the status line, last and exactly this shape. It tells the owner
the session now waits for them, so it ends every turn that hands control
back to the owner, and no other. A turn started by an event (a background
task finishing, a notification) that ends still waiting on another event
gets neither the status line nor the Actions block: only one line saying
what it is waiting on.


`[retro: never|recent|needed|overdue|in-progress] [uncommitted: 0|N wt] [unfiled todos: 0|N] [archive: yes|no]`

- `retro`, the first that holds:
  - `in-progress`: a retrospective (the retrospective skill) has started
    and its PR, if it opened one, has not landed.
  - `overdue`: `needed` holds, and either a second implementation has
    landed with no retrospective between them, or the owner has asked to
    wrap up the session (the wrapup skill).
  - `needed`: an implementation this session landed and no retrospective
    has run since that landing.
  - `recent`: a retrospective has run since the last landing.
  - `never`: nothing has landed this session and no retrospective has run.

  With `needed`, `overdue` or `in-progress`, name in parentheses what the
  retrospective is for: each landing it covers, by a short name and the
  version it shipped in, if any. Separate two or more with `;`:
  `[retro: needed (release hardening, v0.1.0; status line)]`.
- `uncommitted`: the number of this session's worktrees with uncommitted
  changes or unpushed commits.
- `unfiled todos`: follow-ups this session named that have no Issue or
  `tasks/` file yet.
- `archive`: `yes` only when `retro` is `recent` or `never` and the
  other two are `0`; else `no`.

Report each value from what you know of the session, and check the
worktrees (`git status`, `git log @{u}..`) before reporting `uncommitted:
0` or `archive: yes`.
