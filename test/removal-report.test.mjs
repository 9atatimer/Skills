// removal-report.test.mjs -- behavioral tests for scripts/removal-report.mjs
// (Skills Issue#291, Issue#292). Each token class has a case that reports
// and a control that does not. Git is faked: buildReport takes the git
// runner as a parameter. Same runner deviation as the other tests:
// node:test keeps the package dependency-free.

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  compare,
  formatReport,
  isInstructionFile,
  parseRawDiff,
  buildReport,
  main,
} from "../scripts/removal-report.mjs";

// One finding per (section, kind); return the ones of a kind.
function ofKind(findings, kind) {
  return findings.filter((f) => f.kind === kind);
}

function lostTokens(findings, kind) {
  return ofKind(findings, kind).flatMap((f) => f.lost.map((l) => l.token));
}

const doc = (body) => `# Title\n\n## Rules\n\n${body}\n`;

test("identical input reports nothing", () => {
  const text = doc("Never push to `main` unless 80% of [checks](https://x.test/a) pass.\n\n- one\n- two\n");
  assert.deepEqual(compare(text, text), []);
});

test("the same input gives the same output on every run", () => {
  const before = doc("Never run `apply`, `import` or `destroy`. Minimum 80%.");
  const after = doc("Avoid running terraform.");
  assert.deepEqual(compare(before, after), compare(before, after));
  assert.equal(
    formatReport([{ path: "a.md", status: "M", findings: compare(before, after) }]),
    formatReport([{ path: "a.md", status: "M", findings: compare(before, after) }]),
  );
});

test("a lost number is reported; an unchanged number is not", () => {
  const f = compare(doc("Minimum 80% on those directories, 3 times."), doc("Keep the score high, 3 times."));
  assert.deepEqual(lostTokens(f, "numbers"), ["80%"]);
  assert.deepEqual(compare(doc("Minimum 80%."), doc("At least 80%.")), []);
});

test("a date is one number", () => {
  const f = compare(doc("Read on 2026-11-02."), doc("Read on 2026-11-03."));
  assert.deepEqual(lostTokens(f, "numbers"), ["2026-11-02"]);
});

test("an altered number is reported as lost, with what was added", () => {
  const [f] = ofKind(compare(doc("Minimum 80%."), doc("Minimum 70%.")), "numbers");
  assert.deepEqual(f.lost.map((l) => l.token), ["80%"]);
  assert.deepEqual(f.gained, ["70%"]);
});

test("a lost backticked span is reported; a kept one is not", () => {
  const before = doc("Never run `apply`, `import`, `state mv` or `destroy` from a terminal.");
  const after = doc("Never run `apply` from a terminal.");
  assert.deepEqual(lostTokens(compare(before, after), "code spans"), ["import", "state mv", "destroy"]);
  assert.deepEqual(compare(before, doc("From a terminal, never run `apply`, `import`, `state mv` or `destroy`.")), []);
});

test("a token whose count drops but does not reach zero is reported with both counts", () => {
  const [f] = compare(doc("Run `x`, then `x`, then `x`."), doc("Run `x`."));
  assert.deepEqual(f.lost, [{ token: "x", before: 3, after: 1, elsewhere: [] }]);
});

test("a backticked span wrapped across lines is one token", () => {
  const before = doc("Run `git diff\n--word-diff` first.");
  const after = doc("Run `git diff --word-diff` first.");
  assert.deepEqual(compare(before, after), []);
});

test("a lost fenced block is reported; a kept one is not", () => {
  const block = "```sh\nnpm test\n```";
  const before = doc(`Run this:\n\n${block}\n`);
  const f = compare(before, doc("Run the tests."));
  assert.deepEqual(lostTokens(f, "fenced blocks"), ["sh: npm test"]);
  assert.deepEqual(compare(before, doc(`Now run this:\n\n${block}\n`)), []);
});

test("text inside a fence is not counted as prose, code or a list", () => {
  const before = doc("```\n- never `x` 80% unless\n```");
  const after = doc("```\n- always `y` 90% if\n```");
  const f = compare(before, after);
  assert.deepEqual(
    f.map((x) => x.kind),
    ["fenced blocks"],
  );
});

test("a line that starts with an inline triple-backtick span does not open a fence", () => {
  const before = "# T\n\n```x``` is a span\n\n## Sec\n\nNever do 80% of it.\n";
  const after = "# T\n\n```x``` is a span\n\n## Sec\n\nDo it.\n";
  const f = compare(before, after);
  assert.deepEqual(f.map((x) => [x.section, x.kind]), [["T > Sec", "numbers"], ["T > Sec", "negations"]]);
});

test("a lost link target is reported; a kept one with new text is not", () => {
  const before = doc("See [the PR](https://github.com/o/r/pull/1) and [x][ref].\n\n[ref]: https://x.test/ref");
  const f = compare(before, doc("See the PR."));
  assert.deepEqual(lostTokens(f, "link targets"), ["https://github.com/o/r/pull/1", "https://x.test/ref"]);
  const kept = doc("Read [this PR](https://github.com/o/r/pull/1) and [x][ref].\n\n[ref]: https://x.test/ref");
  assert.deepEqual(compare(before, kept), []);
});

test("numbers inside a link target or a code span are not counted as numbers", () => {
  const before = doc("See [it](https://x.test/pull/77) and `sleep 30`.");
  const after = doc("See [it](https://x.test/pull/77) and `sleep 30`, twice.");
  assert.deepEqual(compare(before, after), []);
  const f = compare(before, doc("See it."));
  assert.deepEqual(lostTokens(f, "numbers"), []);
});

test("a dropped negation is reported; a kept one is not", () => {
  const f = compare(doc("Never push. Do not merge. You can't skip it."), doc("Avoid pushing. Do merge. You can skip it."));
  assert.deepEqual(lostTokens(f, "negations"), ["never", "not", "can't"]);
  assert.deepEqual(compare(doc("Never push."), doc("Never push to it.")), []);
});

test("a dropped condition word is reported; a kept one is not", () => {
  const before = doc("Re-summon only after a push that carries a load-bearing fix, unless asked.");
  const f = compare(before, doc("Re-summon after a push that carries a fix."));
  assert.deepEqual(lostTokens(f, "conditions"), ["only", "unless"]);
  assert.deepEqual(compare(before, doc("Unless asked, re-summon only after a push that carries a load-bearing fix.")), []);
});

test("a shorter list is reported with both counts; a reworded item is not", () => {
  const seven = Array.from({ length: 7 }, (_, i) => `- precondition ${String.fromCharCode(97 + i)}`).join("\n");
  const six = seven.split("\n").slice(0, 6).join("\n");
  const [f] = ofKind(compare(doc(seven), doc(six)), "list items");
  assert.equal(f.before, 7);
  assert.equal(f.after, 6);
  assert.deepEqual(compare(doc("- one\n- two"), doc("- first\n- second")), []);
});

test("an ordered-list marker is not a number", () => {
  assert.deepEqual(compare(doc("1. a\n2. b"), doc("- a\n- b")), []);
});

test("a thematic break is not a list item", () => {
  assert.deepEqual(compare(doc("a\n\n* * *\n\nb"), doc("a\n\nb")), []);
});

test("a heading's own trailing # is part of its title; a closing sequence is not", () => {
  const body = "Use the compiler with the flag on, always.\n";
  const [f] = compare(`# T\n\n## C#\n\nNever ${body}`, `# T\n\n## C\n\n${body}`);
  assert.equal(f.section, "T > C#");
  assert.equal(f.now, "T > C");
  assert.deepEqual(compare(`# T\n\n## C ##\n\nNever ${body}`, `# T\n\n## C\n\nNever ${body}`), []);
});

test("a shorter table is reported; the separator row is not counted", () => {
  const head = "| a | b |\n|---|---|";
  const [f] = ofKind(compare(doc(`${head}\n| 1x | y |\n| 2x | z |`), doc(`${head}\n| 1x | y |`)), "table rows");
  assert.equal(f.before, 3);
  assert.equal(f.after, 2);
});

test("findings name the section they were lost from", () => {
  const before = "# T\n\n## Alpha\n\nNever do it.\n\n## Beta\n\nAlways fine.\n\n### Gamma\n\nMinimum 80%.\n";
  const after = "# T\n\n## Alpha\n\nDo it.\n\n## Beta\n\nAlways fine.\n\n### Gamma\n\nMinimum most.\n";
  const f = compare(before, after);
  assert.deepEqual(
    f.map((x) => [x.section, x.kind]),
    [
      ["T > Alpha", "negations"],
      ["T > Beta > Gamma", "numbers"],
    ],
  );
});

test("a token moved to another section is reported where it was lost, with where it now is", () => {
  const before = "# T\n\n## Alpha\n\nRun `npm test`.\n\n## Beta\n\nOther.\n";
  const after = "# T\n\n## Alpha\n\nRun it.\n\n## Beta\n\nRun `npm test`.\n";
  const [f] = compare(before, after);
  assert.equal(f.section, "T > Alpha");
  assert.deepEqual(f.lost, [{ token: "npm test", before: 1, after: 0, elsewhere: ["T > Beta"] }]);
});

test("a renamed heading is matched to its section by content; a word lost from the heading is reported", () => {
  const body = "Run it in place, in the repo root, with the flag.\n";
  assert.deepEqual(compare(`# T\n\n## Old name\n\n${body}`, `# T\n\n## New name\n\n${body}`), []);
  const [f] = compare(`# T\n\n## Never cd\n\n${body}`, `# T\n\n## Avoid cd\n\n${body}`);
  assert.equal(f.section, "T > Never cd");
  assert.equal(f.now, "T > Avoid cd");
  assert.deepEqual(f.lost.map((l) => l.token), ["never"]);
});

test("a section that is gone reports what it held", () => {
  const f = compare("# T\n\n## Keep\n\nKeep this.\n\n## Drop\n\nNever do that.\n", "# T\n\n## Keep\n\nKeep this.\n");
  assert.deepEqual(f.map((x) => [x.section, x.kind, x.now]), [["T > Drop", "negations", null]]);
});

test("text before the first heading, frontmatter included, is its own section", () => {
  const before = '---\nname: x\ndescription: "Never load for y."\n---\n\n# X\n';
  const after = '---\nname: x\ndescription: "Load for y."\n---\n\n# X\n';
  const [f] = compare(before, after);
  assert.equal(f.section, "(top of file)");
  assert.equal(f.kind, "negations");
});

test("the instruction files are skills, personas and AGENT files", () => {
  for (const p of [
    "skills/gates/SKILL.md",
    "skills/release/references/deploy-mechanics.md",
    "agents/sre.md",
    "AGENT.md",
    "clai.d/AGENT.global.md",
    "sub/AGENTS.md",
    "CLAUDE.md",
  ]) {
    assert.ok(isInstructionFile(p), p);
  }
  for (const p of ["README.md", "docs/ops/agent-instructions.md", "scripts/skill-lint.mjs", "skills/tiddlywiki/build.mjs"]) {
    assert.ok(!isInstructionFile(p), p);
  }
});

test("the raw diff keeps instruction files and drops symlinks and other files", () => {
  const raw = z(
    ":100644 100644 aaa bbb M", "skills/gates/SKILL.md",
    ":100644 100644 aaa bbb M", "README.md",
    ":120000 120000 aaa bbb M", "CLAUDE.md",
    ":000000 100644 000 bbb A", "skills/new/SKILL.md",
    ":100644 000000 aaa 000 D", "agents/old.md",
    ":100644 100644 aaa bbb R087", "skills/a/old.md", "skills/a/new.md",
  );
  assert.deepEqual(parseRawDiff(raw), [
    { status: "M", oldPath: "skills/gates/SKILL.md", path: "skills/gates/SKILL.md" },
    { status: "A", oldPath: null, path: "skills/new/SKILL.md" },
    { status: "D", oldPath: "agents/old.md", path: "agents/old.md" },
    { status: "R", oldPath: "skills/a/old.md", path: "skills/a/new.md" },
  ]);
});

// `git diff --raw -z` output: NUL after every field.
function z(...fields) {
  return fields.map((f) => `${f}\0`).join("");
}

function fakeGit(files, raw) {
  const calls = [];
  const git = (args) => {
    calls.push(args.join(" "));
    if (args[0] === "diff") return raw;
    if (args[0] === "show") {
      const spec = args[1];
      if (!(spec in files)) throw new Error(`fatal: path not in ${spec}`);
      return files[spec];
    }
    throw new Error(`unexpected git ${args.join(" ")}`);
  };
  return { git, calls };
}

test("a range that changes no instruction file produces an empty report", () => {
  const { git } = fakeGit({}, z(":100644 100644 aaa bbb M", "README.md"));
  assert.equal(buildReport({ base: "B", head: "H", git }), "");
});

test("a range whose instruction edits remove nothing produces an empty report", () => {
  const text = doc("Never push.");
  const { git } = fakeGit({ "B:AGENT.md": text, "H:AGENT.md": `${text}\nMore.\n` }, z(":100644 100644 a b M", "AGENT.md"));
  assert.equal(buildReport({ base: "B", head: "H", git }), "");
});

test("a range reports each changed instruction file against its base version", () => {
  const files = {
    "B:skills/a/SKILL.md": doc("Never push."),
    "H:skills/a/SKILL.md": doc("Avoid pushing."),
    "B:skills/a/old.md": doc("Minimum 80%."),
    "H:skills/a/new.md": doc("Minimum most."),
    "B:agents/gone.md": doc("Never."),
  };
  const raw = z(
    ":100644 100644 a b M", "skills/a/SKILL.md",
    ":100644 100644 a b R090", "skills/a/old.md", "skills/a/new.md",
    ":100644 000000 a 0 D", "agents/gone.md",
    ":000000 100644 0 b A", "skills/b/SKILL.md",
  );
  const { git, calls } = fakeGit(files, raw);
  const report = buildReport({ base: "B", head: "H", git });
  assert.equal(calls[0], "diff --raw -z -M --no-abbrev B H");
  assert.match(report, /skills\/a\/SKILL\.md/);
  assert.match(report, /never/);
  assert.match(report, /skills\/a\/new\.md.*renamed from.*skills\/a\/old\.md/);
  assert.match(report, /80%/);
  assert.match(report, /agents\/gone\.md.*deleted/);
  assert.doesNotMatch(report, /skills\/b\/SKILL\.md/);
});

test("the report says it counts tokens and does not judge meaning", () => {
  const out = formatReport([{ path: "a.md", status: "M", findings: compare(doc("Never."), doc("Ok.")) }]);
  assert.match(out, /does not judge meaning/);
});

test("a token still in many sections names two and counts the rest", () => {
  const before = "# T\n\n## A\n\nUse `x`.\n\n## B\n\nUse `x`.\n\n## C\n\nUse `x`.\n\n## D\n\nUse `x`.\n";
  const after = before.replace("## A\n\nUse `x`.", "## A\n\nUse it.");
  const out = formatReport([{ path: "a.md", status: "M", findings: compare(before, after) }]);
  assert.match(out, /`x` \(still in: T > B; T > C and 1 more\)/);
});

test("a token holding a backtick is rendered as valid inline code", () => {
  const out = formatReport([
    { path: "a.md", status: "M", findings: compare(doc("Use ``a ` b`` here."), doc("Use it here.")) },
  ]);
  assert.match(out, /`` a ` b ``/);
});

// The command line, with every effect injected.
function cli(argv, { files = {}, git = () => "" } = {}) {
  let out = "";
  let err = "";
  const code = main(argv, {
    git,
    readFile: (p) => {
      if (!(p in files)) throw new Error(`ENOENT: ${p}`);
      return files[p];
    },
    stdout: (s) => (out += s),
    stderr: (s) => (err += s),
  });
  return { code, out, err };
}

test("the command line compares two files and exits 0, even when it reports a removal", () => {
  const r = cli(["a.md", "b.md"], { files: { "a.md": doc("Never."), "b.md": doc("Ok.") } });
  assert.equal(r.code, 0);
  assert.match(r.out, /never/);
});

test("the command line reports a range and exits 0; an empty report prints nothing", () => {
  const { git } = fakeGit({}, z(":100644 100644 a b M", "README.md"));
  const r = cli(["--base", "B"], { git });
  assert.deepEqual(r, { code: 0, out: "", err: "" });
});

test("the command line exits 1 when git or a file read fails, and says why", () => {
  const failing = () => {
    throw new Error("fatal: bad revision");
  };
  const r = cli(["--base", "nosuch"], { git: failing });
  assert.equal(r.code, 1);
  assert.match(r.err, /bad revision/);
  assert.equal(cli(["a.md", "missing.md"], { files: { "a.md": "" } }).code, 1);
  assert.equal(cli(["--base", "B", "--head"]).code, 1);
});

test("the command line exits 2 on a usage error", () => {
  for (const argv of [[], ["one.md"], ["a", "b", "c"], ["--bogus", "x"]]) {
    assert.equal(cli(argv).code, 2, argv.join(" "));
  }
});

// Issue#301: the report reaches the CI step log, where a line that starts
// with "::" is a workflow command. A control character from a PR file must
// not reach the output, so no forged line can start there.
test("the report prints no control character from a token or a path", () => {
  const evil = "x\r::warning::injected\u0085::error::a\u2028::debug::b\u0007";
  const before = `# T\n\n## S\n\n\`\`\`\n${evil}\n\`\`\`\n\nNever.\n`;
  const after = `# T\n\n## S\n\n\`\`\`\n${evil}y\n\`\`\`\n`;
  const out = formatReport([
    { path: `skills/a\r::error::p.md`, oldPath: `skills/b\r.md`, status: "R", findings: compare(before, after) },
    { path: `agents/c\r::warning::d.md`, status: "D", findings: [] },
  ]);
  assert.match(out, /injected/);
  assert.doesNotMatch(out, /[\u0000-\u0009\u000b-\u001f\u007f\u0085\u2028\u2029]/);
  for (const line of out.split("\n")) assert.ok(!line.startsWith("::"), line);
});
