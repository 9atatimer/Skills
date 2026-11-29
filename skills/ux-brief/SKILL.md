---
name: ux-brief
description: "Writing a UX brief: the self-contained request a coding session hands to a design session (a Claude Design canvas or another design agent) so it can draw one UX concept -- screens for a TUI, a web GUI, or both -- for an idea in phase 1. Covers what the brief holds (roles, moments, what the user sees, realistic sample data, states, surface facts, look references, open choices the designer decides), what it must leave out (mechanism, scope, pre-drawn layouts), where it lives (docs/concepts/<idea>/UX-BRIEF.<surface>.md) and how the returned concept is recorded. Load when a task asks for a UX brief, mockups, screens, wireframes, a TUI or web UI concept, or a request to a design agent. Skip for the statement of work and stories themselves (concept), design records (design), reviewing a concept document (designomatic), building the UI in code (coding), and developer tooling (sdlc, Product or tooling)."
---

# UX Brief

A UX brief asks a design session to draw what an idea could look like
to the people who use it. The design session returns one UX concept: a
canvas of screens in a single direction it commits to. The brief
and the concept are phase 1 artifacts (the concept skill). They express
intent; they do not design or architect, and nothing downstream may
cite them as authority (sdlc, law 3).

The reader is a design agent that has not seen the repo, the session or
the human. It cannot open a path or ask a question. It acts on every
sentence, and it fills each gap with a generic default, which is the
most common way a UX concept comes back bland.

## Standing rules

- **Self-contained.** Inline everything the design session needs: the
  idea, the stories, the sample data. A repo path or a link to
  `CONCEPT.md` is a pointer for humans, never the content.
- **Experience and environment, never mechanism.** Say what the user
  sees, does and is trying to finish, and the facts of where they do it
  (an 80-column tmux pane over ssh, a phone in one hand). Leave out
  components, frameworks, endpoints, tables and state models. A TUI
  library or web framework appears only when the human already chose
  it, as a Settled line, because it limits what can be drawn.
- **Do not pre-draw.** "A sidebar on the left with a list" is a layout
  decision, and making layout decisions is the job you are handing
  off. Write the layout only when the human said it, and mark it
  Settled.
- **Ask for one concept.** The human wants the design, not a set of
  options to choose between, so the brief asks the design session to
  commit to a single direction. Do not ask for directions, tracks,
  variants or alternatives to choose between. List the open choices
  the designer decides (dense dashboard vs one thing at a time;
  modal vs inline editing), and ask it to say what it chose for each
  and why. Do not pick the answer in the brief.
- **Settled and open, labelled.** Every constraint is either something
  the human decided in front of you (Settled, in their words) or open.
  Never decide on the human's behalf, including what is out of scope.
- **Realistic sample data.** Real-looking names, counts, dates and
  lengths, including the worst case: the longest title, the list with
  four hundred rows, the empty account, the failed job. Lorem ipsum and
  "Item 1, Item 2" produce screens that hide every real problem. Data
  you invented is fine; say it is illustrative.
- **Plain prose, ASCII.** The markdown skill's rules apply. Bullet
  lists, never ordered lists.

## What a brief holds

Read `references/template.md` when you write the brief; it has the
skeleton and the surface checklists. The sections, and why the design
session needs each:

| Section | What the design session does with it |
|---|---|
| The idea | sets the tone and the point of every screen |
| Who | picks density, vocabulary and how much to explain: an expert at a daily task wants different screens from a first-time visitor |
| Moments | decides which screens exist; each moment is a story plus where the user comes from, what they are trying to finish, what good feels like, and how often it happens |
| What the user sees | the nouns on screen, what the user knows about each, how many there are, and what they can do to them |
| Sample data | fills the screens so problems show |
| States | draws empty, first run, busy, partial failure and too much, not only the happy path |
| Surfaces | the environment facts for TUI and web (checklists in the template) |
| Look | references the human likes and dislikes, each with the reason, and any existing visual identity to match |
| Open choices | the questions the designer decides, naming its answer to each |
| Settled | the human's decisions the concept must respect |
| Ask | which moments to draw on which surface, the fidelity, and whether the TUI and web versions must be the same application |

Drop a section that has nothing real in it, except Moments, Sample
data and Ask, which every brief needs.

## TUI and web

The surfaces are not one design rendered twice. State for each moment
whether it appears on one surface or both, and when both, whether the
human wants the same structure on each or the best version for each.

- **TUI.** The design session draws on a fixed grid of monospace cells.
  It needs the target size and whether the screen must reflow, the
  colour depth and terminal background, which glyphs are allowed, the
  input the user expects (keys only or mouse too, vim or emacs or arrow
  conventions), and whether the program takes the full screen or
  prints inline in a shell.
- **Web.** It needs the range of devices and viewports, the input
  (touch, mouse, keyboard-heavy), light and dark, any design system to
  use, and any access need the human named.

## Writing the brief with the human

Start from the concept's `CONCEPT.md` and `STORIES.*.md` when they
exist. A brief with no concept behind it is valid; capture the idea in
its first section and offer to open a concept beside it.

- Ask about the experience, one question at a time, in plain text. The
  concept skill, "Running a concept session", governs the questions.
- Ask for references by name: tools the human uses daily and which part
  of each they like or hate. A named reference with a reason is worth
  more than any adjective.
- Pick the moments with the human. Three to six moments make a useful
  canvas; a brief that asks for every story gets thin screens for all
  of them.
- Ask which moments go on which surface, whether the two surfaces share
  one structure, and the fidelity. Write an answer the human did not
  give as "unknown -- pick a default and say which"; never fill it in.
- Read the open choices back to the human before you hand off. They
  are where the human's uncertainty is, and they should recognise it.

## Hand-off and return

- The brief lives at `docs/concepts/<idea>/UX-BRIEF.<surface>.md`, or
  in the concept tree the repo's `AGENT.md` names. `<surface>` is `tui`,
  `web`, or `both` when one brief covers both. It is disposable like the
  rest of the concept tree.
- The human pastes the brief into the design session, or attaches the
  file. Give them the path and say the brief is ready; do not summarise
  it back.
- When the concept returns, record in `CONCEPT.md` Notes the link to
  the canvas, what the human kept and what they want changed, and any new
  story the screens surfaced. The canvas is evidence of what the human
  wants, like a spike finding: phase 2 re-derives the design from the
  concept and that record, and never copies a layout as spec.
- A second round is a new brief or an amended one in the same file,
  naming what to keep from the concept and what to change.
