// removal-report.mjs -- what an edit to an agent instruction file removed.
//
// A trim or reword of a skill, persona or AGENT.md can drop a rule while
// the diff reads as copy-editing: "never" becomes "avoid", an "unless"
// clause goes, "80%" becomes "most", a list loses an item. This script
// counts rule-bearing tokens in the base and head versions of each file
// and lists, by section, what the base has and the head lacks
// (Skills Issue#289, Issue#291):
//
//   numbers        80%, 2,898, 2026-11-02
//   code spans     `apply`, `docs/ops/`
//   fenced blocks  each block, whole
//   link targets   the URL or path of a link, not its text
//   negations      never, not, no, nor, none, nothing, without, cannot, -n't
//   conditions     if, unless, only, except, until, when, whenever
//   list items     the count per section
//   table rows     the count per section, separator rows excluded
//
// It counts tokens. It does not judge meaning: a reworded rule that keeps
// every counted token is not listed, and a listed removal may be the point
// of the edit. So it informs a reviewer and never fails on a finding; it
// exits non-zero only on its own error. No model, no network, no
// dependency: the same input gives the same output.
//
// A section is matched by its heading path; a section whose heading
// changed is matched to the unmatched head section whose words overlap
// most (Jaccard >= 0.5). A token lost from one section and present in
// another is listed with where it now is.
//
// Usage:
//   node scripts/removal-report.mjs <before.md> <after.md>
//   node scripts/removal-report.mjs --base <rev> [--head <rev>]
// The second form reports every changed instruction file between two
// commits (two-dot: `git diff <base> <head>`). Output is Markdown on
// stdout, empty when nothing was removed. Runbook: docs/ops/removal-report.md.

import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// --- pure core (exported for tests) ---------------------------------------

const TOKEN_KINDS = ["numbers", "code spans", "fenced blocks", "link targets", "negations", "conditions"];
const COUNT_KINDS = ["list items", "table rows"];
// Tokens that name something, so a move to another section is worth showing.
const IDENTITY_KINDS = new Set(["numbers", "code spans", "fenced blocks", "link targets"]);

const NEGATIONS = new Set(["never", "not", "no", "nor", "none", "nothing", "nobody", "neither", "without", "cannot"]);
const CONDITIONS = new Set(["if", "unless", "only", "except", "until", "when", "whenever"]);

const TOP = "(top of file)";
const RENAME_SIMILARITY = 0.5;

const FENCE_OPEN = /^(\s*)(`{3,}|~{3,})(.*)$/;
// The title keeps a trailing # with no space before it ("C#"); a closing
// sequence after a space is dropped.
const HEADING = /^ {0,3}(#{1,6})\s+(.*)$/;
const HEADING_CLOSE = /(?:^|\s+)#+\s*$/;
const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)])\s+\S/;
const ORDERED_MARKER = /^(\s*)\d+[.)](?=\s)/;
const THEMATIC_BREAK = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/;
const TABLE_ROW = /^\s*\|/;
const TABLE_SEPARATOR = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;
// An opening backtick run not touching another backtick, the shortest
// content, and a closing run of the same length.
const CODE_SPAN = /(?<!`)(`+)(?!`)([\s\S]*?[^`])\1(?!`)/g;
// Inline link or image, reference definition, autolink.
const LINK =
  /\[((?:[^[\]]|\[[^\]]*\])*)\]\(\s*<?([^()\s<>]+(?:\([^()\s]*\)[^()\s<>]*)*)>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)|^ {0,3}\[[^\]]+\]:[ \t]*<?([^\s>]+)>?.*$|<((?:https?|mailto):[^>\s]+)>/gm;
// A date or version is one token: 2026-11-02, 0.7.0, 2,898.
const NUMBER = /(?<![A-Za-z0-9_.])\d+(?:[.,-]\d+)*%?/g;
const WORD = /[a-z]+(?:'[a-z]+)?/g;

// A section as split: its heading title, its prose lines as written, and
// its fenced blocks. Lines are classified later, in tokenize.
function emptySection(key, title = "") {
  return { key, title, lines: [], fences: [] };
}

// The fence a line opens, or null. A backtick fence's info string holds no
// backtick: "```x``` is" is an inline span, not a fence.
function openFence(line) {
  const open = line.match(FENCE_OPEN);
  if (!open || (open[2][0] === "`" && open[3].includes("`"))) return null;
  return { indent: open[1].length, marker: open[2], lang: open[3].trim().split(/\s+/)[0] || "", body: [] };
}

function closesFence(line, fence) {
  const close = line.match(/^\s*(`{3,}|~{3,})\s*$/);
  return Boolean(close) && close[1][0] === fence.marker[0] && close[1].length >= fence.marker.length;
}

// A fence body line, less the opening fence's indentation.
function fenceLine(line, fence) {
  return line.slice(Math.min(fence.indent, line.length - line.trimStart().length));
}

// The new section a heading opens. `stack` holds the open headings and
// `seen` counts each key, so a repeated path gets " (2)"; both are updated.
function headingSection(h, stack, seen) {
  const level = h[1].length;
  const title = h[2].replace(HEADING_CLOSE, "").trim();
  while (stack.length && stack[stack.length - 1].level >= level) stack.pop();
  stack.push({ level, title });
  const path = stack.map((s) => s.title).join(" > ");
  const n = (seen.get(path) ?? 0) + 1;
  seen.set(path, n);
  return emptySection(n > 1 ? `${path} (${n})` : path, title);
}

// Split a file into sections by ATX heading, outside fenced blocks. A
// section's key is its heading path ("Title > Section > Sub"); text before
// the first heading is TOP. Heading text is part of its section's prose.
function splitSections(text) {
  const sections = [emptySection(TOP)];
  const stack = [];
  const seen = new Map();
  let fence = null;
  for (const line of text.split("\n")) {
    const cur = sections[sections.length - 1];
    if (fence && closesFence(line, fence)) {
      cur.fences.push(fenceToken(fence));
      fence = null;
    } else if (fence) {
      fence.body.push(fenceLine(line, fence));
    } else if ((fence = openFence(line))) {
      continue;
    } else if (HEADING.test(line)) {
      sections.push(headingSection(line.match(HEADING), stack, seen));
    } else {
      cur.lines.push(line);
    }
  }
  if (fence) sections[sections.length - 1].fences.push(fenceToken(fence));
  return sections;
}

function fenceToken({ lang, body }) {
  const content = body.join("\n").trim();
  return lang ? `${lang}: ${content}` : content;
}

// Pull the counted tokens out of one section's prose, in order of
// appearance. Code spans come out first so a bracket or digit inside one
// is not read as a link or a number; link targets come out before numbers
// for the same reason.
function tokenize(section) {
  // A thematic break is neither prose nor a list item. An ordered-list
  // marker is counted as a list item, not as a number.
  const lines = section.lines.filter((l) => !THEMATIC_BREAK.test(l));
  const listItems = lines.filter((l) => LIST_ITEM.test(l)).length;
  const tableRows = lines.filter((l) => TABLE_ROW.test(l) && !TABLE_SEPARATOR.test(l)).length;
  let prose = [section.title, ...lines.map((l) => l.replace(ORDERED_MARKER, "$1"))].join("\n");
  const code = [];
  prose = prose.replace(CODE_SPAN, (_, _ticks, content) => {
    code.push(content.replace(/\s+/g, " ").trim());
    return " ";
  });
  const links = [];
  prose = prose.replace(LINK, (_, text, inline, ref, auto) => {
    links.push(inline ?? ref ?? auto);
    return text ?? " ";
  });
  const numbers = prose.match(NUMBER) ?? [];
  const words = prose.toLowerCase().match(WORD) ?? [];
  return {
    key: section.key,
    numbers,
    "code spans": code,
    "fenced blocks": section.fences,
    "link targets": links,
    negations: words.filter((w) => NEGATIONS.has(w) || w.endsWith("n't")),
    conditions: words.filter((w) => CONDITIONS.has(w)),
    "list items": listItems,
    "table rows": tableRows,
    words: new Set(words),
  };
}

function extract(text) {
  return splitSections(text).map(tokenize);
}

// token -> count, in order of first appearance.
function tally(tokens) {
  const m = new Map();
  for (const t of tokens) m.set(t, (m.get(t) ?? 0) + 1);
  return m;
}

function jaccard(a, b) {
  if (!a.size && !b.size) return 0;
  let both = 0;
  for (const w of a) if (b.has(w)) both++;
  return both / (a.size + b.size - both);
}

// base key -> head section (or null), by heading path, then by content.
function pairSections(base, head) {
  const byKey = new Map(head.map((s) => [s.key, s]));
  const used = new Set();
  const pairs = new Map();
  for (const s of base) {
    const h = byKey.get(s.key);
    if (h) {
      pairs.set(s.key, h);
      used.add(h.key);
    }
  }
  for (const s of base) {
    if (pairs.has(s.key)) continue;
    let best = null;
    let bestScore = RENAME_SIMILARITY;
    for (const h of head) {
      if (used.has(h.key)) continue;
      const score = jaccard(s.words, h.words);
      if (score >= bestScore && (best === null || score > bestScore)) {
        best = h;
        bestScore = score;
      }
    }
    if (best) used.add(best.key);
    pairs.set(s.key, best);
  }
  return pairs;
}

// What `before` has and `after` lacks. One finding per (section, kind), in
// base section order then kind order:
//   token kinds: { section, now, kind, lost: [{ token, before, after,
//                  elsewhere }], gained: [token] }
//   count kinds: { section, now, kind, before, after }
// `now` is the matched head section's key, or null when none matched.
// `gained` is what the matched section added of the same kind, so an
// altered token reads as one: 80% lost, 70% gained.
export function compare(before, after) {
  const base = extract(before);
  const head = extract(after);
  const pairs = pairSections(base, head);
  const findings = [];
  for (const s of base) {
    const h = pairs.get(s.key);
    const now = h ? h.key : null;
    for (const kind of TOKEN_KINDS) {
      const was = tally(s[kind]);
      const is = tally(h ? h[kind] : []);
      const lost = [];
      for (const [token, n] of was) {
        const m = is.get(token) ?? 0;
        if (m >= n) continue;
        const elsewhere = IDENTITY_KINDS.has(kind)
          ? head.filter((x) => x !== h && x[kind].includes(token)).map((x) => x.key)
          : [];
        lost.push({ token, before: n, after: m, elsewhere });
      }
      if (!lost.length) continue;
      const gained = [...is].filter(([t, m]) => m > (was.get(t) ?? 0)).map(([t]) => t);
      findings.push({ section: s.key, now, kind, lost, gained });
    }
    for (const kind of COUNT_KINDS) {
      const n = h ? h[kind] : 0;
      if (n < s[kind]) findings.push({ section: s.key, now, kind, before: s[kind], after: n });
    }
  }
  return findings;
}

const DISPLAY_MAX = 100;
// Every control character but the newline, and the Unicode line breaks.
// The report reaches the CI step log, where a line starting "::" is a
// workflow command; a character a viewer may break a line on, taken from a
// PR's file, could start one (Skills Issue#301).
const UNSAFE = /[\u0000-\u0009\u000b-\u001f\u007f\u0085\u2028\u2029]/g;
const ELSEWHERE_MAX = 2;

// One token as inline code: a fence one backtick longer than any run
// inside it, padded when it holds a backtick. A multi-line token shows its
// first line and its line count.
function code(token) {
  const lines = token.split("\n");
  let shown = lines[0];
  if (shown.length > DISPLAY_MAX) shown = `${shown.slice(0, DISPLAY_MAX)}...`;
  const runs = shown.match(/`+/g) ?? [];
  const ticks = "`".repeat(Math.max(0, ...runs.map((r) => r.length)) + 1);
  const pad = runs.length ? " " : "";
  const more = lines.length > 1 ? ` (${lines.length} lines)` : "";
  return `${ticks}${pad}${shown}${pad}${ticks}${more}`;
}

function lostLine(l) {
  let out = code(l.token);
  if (l.before > 1 || l.after > 0) out += ` (${l.before} -> ${l.after})`;
  if (l.elsewhere.length) {
    const more = l.elsewhere.length - ELSEWHERE_MAX;
    const named = l.elsewhere.slice(0, ELSEWHERE_MAX).join("; ");
    out += ` (still in: ${named}${more > 0 ? ` and ${more} more` : ""})`;
  }
  return out;
}

const PREAMBLE = [
  "## Instruction-file removal report",
  "",
  "For each changed instruction file, the numbers, code spans, fenced blocks, link targets,",
  "negation and condition words, list items and table rows that the base version has and the",
  "head version lacks, by section. It counts tokens and does not judge meaning: a reworded rule",
  "that keeps every counted token is not listed, and a listed removal may be deliberate.",
  "Runbook: `docs/ops/removal-report.md` in 9atatimer/Skills.",
];

// entries: [{ path, oldPath?, status: "M" | "R" | "D", findings }].
// Returns "" when no entry has anything to report.
export function formatReport(entries) {
  const out = [];
  for (const e of entries) {
    if (e.status === "D") {
      out.push("", `### ${code(e.path)} -- deleted; every rule in it is gone unless it moved`);
      continue;
    }
    if (!e.findings.length) continue;
    const renamed = e.status === "R" && e.oldPath && e.oldPath !== e.path ? ` (renamed from ${code(e.oldPath)})` : "";
    out.push("", `### ${code(e.path)}${renamed}`, "");
    let section = null;
    for (const f of e.findings) {
      if (f.section !== section) {
        section = f.section;
        const now = f.now === null ? " (section gone)" : f.now !== f.section ? ` (now: ${f.now})` : "";
        out.push(`- ${f.section}${now}`);
      }
      if (COUNT_KINDS.includes(f.kind)) {
        out.push(`  - ${f.kind}: ${f.before} -> ${f.after}`);
      } else {
        const gained = f.gained.length ? `; added: ${f.gained.map(code).join(", ")}` : "";
        out.push(`  - ${f.kind}: ${f.lost.map(lostLine).join(", ")}${gained}`);
      }
    }
  }
  return out.length ? `${[...PREAMBLE, ...out].join("\n").replace(UNSAFE, " ")}\n` : "";
}

// Skills (and their reference files), personas, and AGENT/CLAUDE files at
// any depth, the machine-global AGENT.global.md included.
export function isInstructionFile(path) {
  return (
    /^skills\/.+\.md$/.test(path) || /^agents\/.+\.md$/.test(path) || /(^|\/)(AGENTS?|CLAUDE)(\.global)?\.md$/.test(path)
  );
}

// Parse `git diff --raw -z` into the instruction files it touches. A
// symlink (mode 120000) on either side is skipped: its blob is a path, and
// CLAUDE.md and AGENTS.md are symlinks to AGENT.md here.
export function parseRawDiff(raw) {
  const fields = raw.split("\0");
  const out = [];
  for (let i = 0; i < fields.length; i++) {
    const meta = fields[i];
    if (!meta.startsWith(":")) continue;
    const [srcMode, dstMode, , , score] = meta.slice(1).split(" ");
    const status = score[0];
    const first = fields[++i];
    const second = status === "R" || status === "C" ? fields[++i] : null;
    if (srcMode === "120000" || dstMode === "120000") continue;
    const path = second ?? first;
    const oldPath = status === "A" || status === "C" ? null : first;
    if (!isInstructionFile(path) && !(oldPath && isInstructionFile(oldPath))) continue;
    out.push({ status, oldPath, path });
  }
  return out;
}

// The report for every instruction file changed between two commits.
// `git(args)` runs git and returns its stdout; tests pass a fake. An added
// or copied file removed nothing and is skipped.
export function buildReport({ base, head, git }) {
  const entries = [];
  for (const c of parseRawDiff(git(["diff", "--raw", "-z", "-M", "--no-abbrev", base, head]))) {
    if (c.status === "D") {
      entries.push({ path: c.path, status: "D", findings: [] });
    } else if (c.status === "M" || c.status === "R") {
      const before = git(["show", `${base}:${c.oldPath}`]);
      const after = git(["show", `${head}:${c.path}`]);
      entries.push({ path: c.path, oldPath: c.oldPath, status: c.status, findings: compare(before, after) });
    }
  }
  return formatReport(entries);
}

// --- I/O --------------------------------------------------------------------

function runGit(args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
}

const USAGE = "usage: removal-report.mjs <before.md> <after.md> | --base <rev> [--head <rev>]\n";

// Remove `name` and its value from `args`; return the value, or undefined
// when `name` is absent.
function takeOption(args, name) {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const [, value] = args.splice(i, 2);
  if (value === undefined) throw new Error(`${name} needs a value`);
  return value;
}

// Exit 0 after a report (a removal is not a failure), 2 on a usage error,
// 1 when git or a file read fails. Effects are injected for tests.
export function main(argv, { git, readFile, stdout, stderr }) {
  try {
    const args = [...argv];
    const base = takeOption(args, "--base");
    const head = takeOption(args, "--head") ?? "HEAD";
    if (base !== undefined && args.length === 0) {
      stdout(buildReport({ base, head, git }));
      return 0;
    }
    if (base === undefined && args.length === 2 && !args.some((a) => a.startsWith("--"))) {
      const [a, b] = args;
      stdout(formatReport([{ path: b, status: "M", findings: compare(readFile(a), readFile(b)) }]));
      return 0;
    }
    stderr(USAGE);
    return 2;
  } catch (err) {
    stderr(`removal-report: ${err.message}\n`);
    return 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2), {
    git: runGit,
    readFile: (p) => readFileSync(p, "utf8"),
    stdout: (s) => process.stdout.write(s),
    stderr: (s) => process.stderr.write(s),
  });
}
