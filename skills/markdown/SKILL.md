---
name: markdown
description: "Writing or surgically editing Markdown files, especially design docs: ASCII-only rules (straight quotes, -- not em dash, -> not arrows), stable AST structure, structural edits with ast-mcp. ASCII output rules apply to all newly written or edited prose, in any file type; they do not mandate churn in untouched existing content."
---

# Markdown Editing Skills

> Guidelines for writing and surgically editing Markdown files, especially design docs.

## Write for the LLM reader

Fleet docs are read far more often by agents than by humans. Write so an
agent acts correctly on the first read; keep it legible to a human.

- Record pitfalls and decisions, not descriptions the code already gives.
- Terse, imperative, specific: symptom -> cause -> action.
- No narrative, no throat-clearing, no history unless it prevents a
  repeat.

## Formatting Rules (for stable AST parsing)

### Characters

- **No smart quotes**: Use straight quotes (`"` and `'`), never curly quotes (left/right double U+201C/U+201D, left/right single U+2018/U+2019)
- **No smart arrows**: Use `->` instead of right arrow (U+2192), use `<-` instead of left arrow (U+2190)
- **No em-dashes**: Use double hyphen (`--`) instead of em dash (U+2014)
- **ASCII only in prose**: Avoid Unicode symbols that might render inconsistently

### Structure

- **Blank line after headings**: Always put a blank line between a heading and its content
- **Blank line before lists**: Always put a blank line before any list
- **Bullet lists only -- never an ordered list**: write `-`, never `1.` `2.` `3.`.
  This is a hard rule, not a preference. A numbered list claims a sequence
  the content usually does not have, and every insertion or deletion
  renumbers items that other documents may already cite. Bugs, todos and
  lessons especially are never presented as a numbered sequence -- they are
  an unordered set that grows and shrinks. Where order genuinely matters,
  say so in the prose ("do this before that") or name the dependency;
  where identity matters, give the item a stable identifier. The one
  exception mirrors the identifier carve-out below: ordered markup may
  stay on a step list whose numbers other text actually cites (e.g. a
  workflow whose prose says "proceed to step 3") -- there the number is
  the step's name, and a citation into it must never dangle.
- **Stable identifiers are not lists**: a minted, cross-referenced id --
  `task-023`, a `D14` key-decision row, a `Q2` open question -- is a name,
  and stays. The rule above bans ordered *list markup* and the practice of
  numbering items by position, not the practice of naming them.
- **Numbers must earn their place -- everywhere, not just in lists**: a
  number belongs in prose only when it carries value nothing else can -- a
  measured quantity, a minted identifier, a section or step number that
  other text actually cites. Everything else rots: a count in a lead-in
  ("the five rules follow") goes stale on the next insertion; a numbered
  heading nobody cites is a renumber waiting to happen; "the third option"
  breaks when an option is added above it. Refer to things by name, not by
  position or tally, and when in doubt leave the number out.
- **Consistent heading levels**: Don't skip levels (e.g., H2 -> H4)
- **No duplicate headings**: Each heading at the same level should be unique within its parent

### Frontmatter (optional)

If using YAML frontmatter:
```yaml
---
title: "Document Title"
date: 2025-12-22
related:

  - path/to/other/doc.md
---
```

- Frontmatter goes at the very top of the file
- Use quotes around titles with special characters
- Keep it minimal -- only metadata that tools will read

## Reading a large Markdown file

When the ast-mcp tools are connected, read a Markdown or HTML file with
`get_outline`, then `read_node` for the sections the task needs, rather
than reading the whole file. The outline costs a fraction of the file,
and most tasks need one or two sections. A skill's `SKILL.md` is the
exception: read it whole, once per session (the sdlc skill).

## Surgical Editing with ast-mcp

ast-mcp edits one node of a Markdown or HTML file without reading or
rewriting the rest. A node is one block, such as a heading, a paragraph,
a list, a table or a code block; `update_section` (Markdown only) also
replaces a heading together with every block beneath it.

### When to use ast-mcp

- One or a few changes in a large file. Find the node with
  `get_outline`, read it with `read_node`, then replace it with
  `update_node`, or replace a heading and every block beneath it with
  `update_section`.
- Adding or removing a node: `insert_node` before or after an anchor
  node, `delete_node`. To move a node, delete it and insert its content
  at the new anchor.

### When to use a text-replacement tool instead

- Several scattered changes in a small or medium file (under about 300
  lines), or a rewrite of more than about 30% of the file.
- YAML frontmatter: the outline has no node for it.
- Any edit after which `git diff` shows changes outside the node you
  addressed (see AST editors rewrite what you did not touch).
- The ast-mcp tools are not connected.

### update_section replaces one section

`update_section` replaces the addressed heading's range, from the
heading to the next heading of the same or shallower depth, with your
content as given. Subsections are part of that range: restate every
subsection you want to keep, because one you leave out is deleted. A
heading of the same or shallower depth inside your content becomes a new
section; it does not replace the section that follows, so the file ends
up with two. Rewrite two adjacent sections with two calls, or with
`update_section` on the first and `update_node` on the second's body
blocks.

### AST editors rewrite what you did not touch

An AST editor (ast-mcp's `update_node`, and any tool that parses the
file and writes it back) may re-serialize the whole document, not splice
the one node. Untouched nodes then change in ways only a serializer
would make: one `update_node` on a single list in a `TODO_PLAN.md`
(2026-10-16) turned every `-` bullet in the file into `*` and escaped a
line-leading `#76` as `\#76`. After every AST-tool edit, run
`git diff` on the file. If anything outside the node you meant changed,
restore the file and make the edit with a text-replacement tool, so the
diff carries only your change.

### AST editor node IDs die with your own edits

ast-mcp node IDs are content hashes, and one edit can retire IDs well
outside the node you addressed, including in sections you never touched.
After any mutation, treat every ID from an earlier outline as unverified:
use the IDs the mutation returned (`ids.current`), or re-run `get_outline`
when the response carries none.

## Pre-edit checklist

Before editing a Markdown file:

- Check for smart quotes: `perl -CSD -ne 'print "$.: $_" if /[\x{2018}\x{2019}\x{201C}\x{201D}]/' file.md`
- If found, convert them first: `perl -CSD -i -pe 's/[\x{201C}\x{201D}]/"/g; s/[\x{2018}\x{2019}]/\x27/g' file.md`
- Decide: surgical edit or full rewrite?
- If surgical: use the ast-mcp workflow above
- If rewrite: read the file and write it whole with your file-writing tool

## Design doc conventions

For project design docs:

- Use YAML frontmatter for metadata (title, date, related; never a status -- the design skill, Lifecycle is metadata)
- Start content at H2 (title is in frontmatter)
- Use `(decision)` suffix on headings that record architectural decisions
- Keep a Review Log section at the bottom with dated entries
- Reference other design docs by relative path, and point into one by
  section name or anchor, never by line number: a line reference drifts
  as soon as the target is edited
- Cite `AGENT.md`, not `CLAUDE.md`: `CLAUDE.md` is a symlink, and review
  bots that do not resolve symlinks flag the reference as broken
