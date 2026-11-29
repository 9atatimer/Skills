# UX brief template

Copy the skeleton, fill it, and delete any section the ux-brief skill
lets you drop. Text in angle brackets is a placeholder. Every sentence
is for a design agent that has seen nothing else.

## Contents

- Skeleton
- TUI checklist
- Web checklist
- Examples of open choices

## Skeleton

```markdown
# UX brief: <idea> -- <surface>

> **Phase:** 1 -- CONCEPT. A request for one UX concept, not a design.
> **Date:** <date>  **Author:** <human> (captured with AI assistance)
> **Surfaces:** <TUI | web | both>

## The idea

<Two or three paragraphs in the human's voice: the problem or the
aspiration, and why it matters to the people in Who.>

## Who

- **<role>** -- <who they are, how expert, where they are when they use
  this, what else they are doing, how often they come back>

## Moments

- **<short name>** -- As a <role>, I can <story>.
  - Arrives from: <what they were doing just before>
  - Trying to finish: <the outcome, in their terms>
  - Good feels like: <what they notice when it goes well>
  - How often: <daily, once, under pressure, ...>

## What the user sees

- **<noun>** -- <what the user knows about it; how many there usually
  are and at most; what they can do to it>

## Sample data

<Illustrative. A realistic set for every noun above, as a table or
list, including the longest value, the largest count, an empty case
and a failed or stale case.>

## States

- <empty / first run / busy or long-running / partial failure /
  too much / offline or unreachable -- only those that apply, with
  what the user should understand in each>

## Surfaces

<The TUI and web checklist answers that apply. Write "unknown -- pick
a sensible default and say which" for any the human did not answer.>

## Look

- Like: <reference> -- <the part they like and why>
- Dislike: <reference> -- <the part they dislike and why>
- Identity: <existing palette, type, design system or screens to
  match; or "none -- the designer's choice">
- Feel: <the human's own words, if they used any>

## Open choices

- <question>: <pole> vs <pole>
- Decide each of these yourself and say what you chose and why.

## Settled

- <a decision the human made, in their words>

## Ask

- Draw: <moments> on <surface>; <moments> on <surface>.
- Parity: <same structure on both | best version for each>.
- Fidelity: <wireframe | styled static | clickable between screens>.
- Deliver one concept, not alternatives to choose between. Give it a
  one-line name and the bet it makes.
```

## TUI checklist

- Size: target columns x rows, the smallest size it must survive, and
  whether it reflows or scrolls.
- Colour: monochrome, 16, 256 or truecolor; dark, light or both
  terminal backgrounds; must it read with colour off.
- Glyphs: ASCII only, box drawing, or a patched icon font.
- Input: keys only or mouse too; vim, emacs or arrow conventions;
  single keys or a command line; is there a help key the user expects.
- Mode: full screen, a pane in tmux, or inline output in the shell
  that returns to the prompt.
- Context: local or over ssh; run once and leave, or left open all day.
- Activity: anything long-running the user watches, and whether they
  can keep working while it runs.

## Web checklist

- Devices: phone, tablet, desktop; the narrowest and widest viewport
  that matter.
- Input: touch, mouse, keyboard-heavy (shortcuts expected or not).
- Theme: light, dark, or both.
- Identity: a design system, brand colours or fonts to use, or none.
- Access: any need the human named (screen reader, large text,
  reduced motion, colour-blind safe).
- Context: a page people visit once, or a tool left open in a tab all
  day; signed in or anonymous.

## Examples of open choices

Open choices differ by idea; these show the shape, not a list to copy.

- One thing at a time vs everything at a glance.
- Edit in place vs a separate edit screen or modal.
- Navigate by list and detail vs by search and command palette.
- Guide the newcomer vs get out of the expert's way.
- Show the system's work as it happens vs show only results.
