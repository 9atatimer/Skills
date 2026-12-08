// feature-status.test.mjs -- behavioral tests for skills/feature-status/render.mjs:
// the validation that refuses a chart whose verdicts the evidence cannot
// carry, the totals, the diff against an older snapshot, the page, and the CLI.

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync, mkdirSync, readdirSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { validate, totals, diff, render } from "../skills/feature-status/render.mjs";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = join(REPO, "skills/feature-status/render.mjs");
const TEMPLATE = readFileSync(join(REPO, "skills/feature-status/template.html"), "utf8");
const FIX = join(REPO, "test/fixtures/feature-status");
const load = (f) => JSON.parse(readFileSync(join(FIX, f), "utf8"));
const example = () => load("example.json");
const previous = () => load("previous.json");

const drives = { kind: "test", path: "t/a.gd", name: "a", drivesSurface: true };
const lower = { kind: "test", path: "t/b.gd", name: "b", drivesSurface: false };
const issue = { kind: "issue", label: "Issue#1", url: "https://example.com/i/1" };

// A one-surface file around one row.
const single = (row, extra = {}) => ({
  schema: "feature-status/1", project: "P", label: "l", asOf: "2026-01-02", commit: "abc1234",
  groups: [{ name: "G", rows: [{ id: "r1", feature: "F", ...row }] }],
  ...extra,
});

test("the example file is valid", () => {
  assert.deepEqual(validate(example()), []);
  assert.deepEqual(validate(previous()), []);
});

test("delivered needs a passing test that drives the surface", () => {
  assert.deepEqual(validate(single({ verdict: "delivered", evidence: [drives] })), []);
  assert.match(validate(single({ verdict: "delivered", evidence: [lower] })).join("\n"), /r1.*delivered.*drives/);
  assert.match(validate(single({ verdict: "delivered", evidence: [issue] })).join("\n"), /r1.*delivered/);
  assert.match(validate(single({ verdict: "delivered", evidence: [] })).join("\n"), /r1.*delivered/);
});

test("untested needs a test; absent needs an issue", () => {
  assert.deepEqual(validate(single({ verdict: "untested", evidence: [lower] })), []);
  assert.match(validate(single({ verdict: "untested", evidence: [issue] })).join("\n"), /r1.*untested.*test/);
  assert.deepEqual(validate(single({ verdict: "absent", evidence: [issue] })), []);
  assert.match(validate(single({ verdict: "absent", evidence: [lower] })).join("\n"), /r1.*absent.*issue/);
});

test("with several surfaces a driving test counts only for the surface it names", () => {
  const surfaces = ["2D", "3D"];
  const d2 = { ...drives, surface: "2D" };
  const ok = single({ verdicts: { "2D": "delivered", "3D": "untested" }, evidence: [d2, lower] }, { surfaces });
  assert.deepEqual(validate(ok), []);
  const bad = single({ verdicts: { "2D": "delivered", "3D": "delivered" }, evidence: [d2] }, { surfaces });
  const msgs = validate(bad);
  assert.equal(msgs.length, 1);
  assert.match(msgs[0], /r1.*3D.*delivered/);
  const unnamed = single({ verdicts: { "2D": "delivered", "3D": "untested" }, evidence: [drives] }, { surfaces });
  assert.match(validate(unnamed).join("\n"), /2D/);
});

test("duplicate ids, unknown verdicts and surface mismatches are refused", () => {
  const dup = single({ verdict: "absent", evidence: [issue] });
  dup.groups[0].rows.push({ id: "r1", feature: "G", verdict: "absent", evidence: [issue] });
  assert.match(validate(dup).join("\n"), /duplicate id.*r1/);

  assert.match(validate(single({ verdict: "green", evidence: [issue] })).join("\n"), /unknown verdict.*green/);

  const surfaces = ["2D", "3D"];
  const extra = single({ verdicts: { "2D": "absent", "3D": "absent", "VR": "absent" }, evidence: [issue] }, { surfaces });
  assert.match(validate(extra).join("\n"), /VR.*not in surfaces/);
  const missing = single({ verdicts: { "2D": "absent" }, evidence: [issue] }, { surfaces });
  assert.match(validate(missing).join("\n"), /3D.*no verdict/);
  const both = single({ verdict: "absent", verdicts: { "2D": "absent", "3D": "absent" }, evidence: [issue] }, { surfaces });
  const bothMsgs = validate(both);
  assert.equal(bothMsgs.length, 1);
  assert.match(bothMsgs[0], /r1.*verdict or verdicts, not both/);
  const neither = single({ evidence: [issue] });
  assert.match(validate(neither).join("\n"), /r1.*verdict/);
});

test("top-level and evidence fields are checked, and every problem is reported", () => {
  const d = single({ verdict: "delivered", evidence: [{ kind: "test", drivesSurface: true }, { kind: "issue" }, { kind: "bogus" }] });
  d.schema = "feature-status/2";
  d.asOf = "yesterday";
  delete d.commit;
  const msgs = validate(d);
  const all = msgs.join("\n");
  assert.match(all, /schema/);
  assert.match(all, /asOf/);
  assert.match(all, /commit/);
  assert.match(all, /path/);
  assert.match(all, /name/);
  assert.match(all, /label/);
  assert.match(all, /url/);
  assert.match(all, /kind/);
  assert.ok(msgs.length >= 7);
  assert.deepEqual(validate(null), ["the data file is not a JSON object"]);
  assert.deepEqual(validate({ schema: "feature-status/1" }).filter((m) => /groups/.test(m)), ["groups must be an array"]);
});

test("totals count each row on each surface", () => {
  assert.deepEqual(totals(example()), { delivered: 3, untested: 2, absent: 3 });
  assert.deepEqual(totals(single({ verdict: "delivered", evidence: [drives] })), { delivered: 1, untested: 0, absent: 0 });
});

test("diff lists the cells whose verdict moved, keyed by row id and surface", () => {
  const m = diff(example(), previous());
  assert.equal(m.size, 2);
  assert.equal(m.get("trade.buy-sell|2D"), "untested");
  assert.equal(m.get("travel.sail|2D"), "absent");
  assert.equal(m.has("trade.buy-sell|3D"), false);
  assert.equal(m.has("trade.haggle|2D"), false);
  assert.equal(diff(example(), null).size, 0);
});

test("the page carries the counts, the stamp and the links built from repoUrl", () => {
  const html = render(example(), TEMPLATE, null);
  assert.match(html, /Example Trader/);
  assert.match(html, /economics/);
  assert.match(html, /2026-12-08/);
  assert.match(html, /<b>3<\/b>\s*Delivered and smoketested/);
  assert.match(html, /<b>2<\/b>\s*Present, not smoketested/);
  assert.match(html, /<b>3<\/b>\s*Absent/);
  assert.match(html, /href="https:\/\/github\.com\/example\/example-trader\/commit\/0123456789abcdef0123456789abcdef01234567"/);
  assert.match(html, /href="https:\/\/github\.com\/example\/example-trader\/blob\/0123456789abcdef0123456789abcdef01234567\/tests\/ui2d\/test_deal_page\.gd"/);
  assert.match(html, /href="https:\/\/github\.com\/example\/example-trader\/pull\/12"[^>]*>PR#12</);
  assert.match(html, /href="https:\/\/github\.com\/example\/example-trader\/issues\/31"[^>]*>Issue#31</);
  assert.match(html, /user surface/);
  assert.match(html, /lower level/);
  assert.match(html, /test_buy_two_mules/);
  assert.match(html, /The 3D test calls the handler directly\./);
  for (const g of ["Trade", "Travel", "Money"]) assert.match(html, new RegExp(`<h2>${g}`));
  assert.match(html, /<th[^>]*>2D<\/th>/);
  assert.match(html, /<th[^>]*>3D<\/th>/);
  assert.ok(!/\{\{/.test(html), "every placeholder is filled");
});

test("without repoUrl nothing is linked to a repo and the commit is plain text", () => {
  const d = example();
  delete d.repoUrl;
  const html = render(d, TEMPLATE, null);
  assert.ok(!/\/blob\//.test(html));
  assert.ok(!/\/commit\//.test(html));
  assert.match(html, /0123456789abcdef/);
  assert.match(html, /tests\/ui2d\/test_deal_page\.gd/);
});

test("a hostile feature name, note and url are escaped", () => {
  const d = single({ verdict: "absent", evidence: [{ ...issue, url: "javascript:alert(1)", label: "<i>x</i>" }],
    feature: '<script>alert(1)</script>"><img src=x onerror=y>', note: "<b>n</b>" });
  d.project = "<u>P</u>";
  d.repoUrl = 'https://example.com/"onmouseover="z';
  const html = render(d, TEMPLATE, null);
  assert.ok(!html.includes("<script>alert(1)"));
  assert.ok(!html.includes("<img src=x"));
  assert.ok(!html.includes("<b>n</b>"));
  assert.ok(!html.includes("<u>P</u>"));
  assert.ok(!html.includes("<i>x</i>"));
  assert.ok(!/href="javascript:/.test(html));
  assert.ok(!html.includes('"onmouseover="z'));
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});

test("--previous marks the cells that moved", () => {
  const html = render(example(), TEMPLATE, previous());
  assert.equal((html.match(/was untested/g) || []).length, 1);
  assert.equal((html.match(/was absent/g) || []).length, 1);
  assert.ok(!/was (untested|absent|delivered)/.test(render(example(), TEMPLATE, null)));
});

test("the page is ASCII and fetches nothing", () => {
  const html = render(example(), TEMPLATE, previous());
  assert.ok(!/[^\x09\x0a\x0d\x20-\x7e]/.test(html));
  assert.ok(!/<script[^>]*\ssrc=|<link[^>]*href=|@import|url\(/i.test(html));
});

// ---- the CLI

function run(args) {
  return spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });
}
function scratch() {
  return mkdtempSync(join(tmpdir(), "feature-status-"));
}

test("CLI: a valid file writes the page, with --previous marks", () => {
  const dir = scratch();
  try {
    const out = join(dir, "page.html");
    const r = run([join(FIX, "example.json"), "--out", out, "--previous", join(FIX, "previous.json")]);
    assert.equal(r.status, 0, r.stderr);
    const html = readFileSync(out, "utf8");
    assert.match(html, /<b>3<\/b>\s*Delivered/);
    assert.match(html, /was untested/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("CLI: invalid data exits 1, prints every message and writes nothing", () => {
  const dir = scratch();
  try {
    const bad = single({ verdict: "delivered", evidence: [lower] });
    bad.groups[0].rows.push({ id: "r2", feature: "H", verdict: "absent", evidence: [] });
    const data = join(dir, "bad.json");
    writeFileSync(data, JSON.stringify(bad));
    const out = join(dir, "page.html");
    const r = run([data, "--out", out]);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /r1/);
    assert.match(r.stderr, /r2/);
    assert.equal(existsSync(out), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("CLI: unparseable JSON exits 1 and an invalid --previous writes nothing", () => {
  const dir = scratch();
  try {
    const junk = join(dir, "junk.json");
    writeFileSync(junk, "{nope");
    const out = join(dir, "page.html");
    assert.equal(run([junk, "--out", out]).status, 1);
    assert.equal(run([join(FIX, "example.json"), "--out", out, "--previous", junk]).status, 1);
    assert.equal(existsSync(out), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("CLI: usage errors exit 2", () => {
  assert.equal(run([]).status, 2);
  assert.equal(run([join(FIX, "example.json")]).status, 2);
  assert.equal(run([join(FIX, "example.json"), "--out"]).status, 2);
  assert.equal(run([join(FIX, "example.json"), "--out", "x.html", "--frob"]).status, 2);
  assert.equal(run([join(FIX, "missing.json"), "--out", "x.html"]).status, 2);
});

// ---- review round: refusals, n/a, notes, suite, previous, escaping, I/O

const text = (data) => validate(data).join("\n");
const two = ["2D", "3D"];

test("untested is refused when a test drives that surface; absent likewise", () => {
  assert.match(text(single({ verdict: "untested", evidence: [drives, lower] })), /r1.*untested.*drives/);
  assert.match(text(single({ verdict: "absent", evidence: [issue, drives] })), /r1.*absent.*drives/);
  const d2 = { ...drives, surface: "2D" };
  assert.deepEqual(validate(single({ verdicts: { "2D": "delivered", "3D": "untested" }, evidence: [d2, lower] }, { surfaces: two })), []);
  assert.match(text(single({ verdicts: { "2D": "untested", "3D": "absent" }, evidence: [d2, lower, issue] }, { surfaces: two })), /2D.*untested.*drives/);
  assert.deepEqual(validate(single({ verdicts: { "2D": "delivered", "3D": "absent" }, evidence: [d2, issue] }, { surfaces: two })), []);
  assert.match(text(single({ verdicts: { "2D": "absent", "3D": "absent" }, evidence: [d2, issue] }, { surfaces: two })), /2D.*absent.*drives/);
});

test("with two or more surfaces a driving test with no surface counts for none", () => {
  const m = text(single({ verdicts: { "2D": "delivered", "3D": "delivered" }, evidence: [drives] }, { surfaces: two }));
  assert.match(m, /2D.*delivered/);
  assert.match(m, /3D.*delivered/);
  assert.match(m, /surface/);
  assert.deepEqual(validate(single({ verdict: "delivered", evidence: [drives] }, { surfaces: ["2D"] })), []);
});

test("verdict is accepted with zero or one surface; verdicts needs surfaces", () => {
  assert.deepEqual(validate(single({ verdict: "delivered", evidence: [drives] }, { surfaces: ["2D"] })), []);
  assert.deepEqual(validate(single({ verdict: "delivered", evidence: [drives] }, { surfaces: [] })), []);
  assert.deepEqual(validate(single({ verdicts: { "2D": "delivered" }, evidence: [{ ...drives, surface: "2D" }] }, { surfaces: ["2D"] })), []);
  assert.match(text(single({ verdicts: { x: "absent" }, evidence: [issue] })), /r1.*verdicts needs surfaces/);
  assert.match(text(single({ verdict: "absent", evidence: [issue] }, { surfaces: two })), /r1.*several surfaces need verdicts/);
});

test("duplicate surface names and a file with no rows are refused", () => {
  assert.match(text(single({ verdict: "absent", evidence: [issue] }, { surfaces: ["2D", "2D"] })), /surfaces.*duplicate.*2D/);
  const empty = single({ verdict: "absent", evidence: [issue] });
  empty.groups = [{ name: "G", rows: [] }];
  assert.match(text(empty), /no rows/);
  empty.groups = [];
  assert.match(text(empty), /no rows/);
});

test("non-http urls and a non-array evidence are refused with a precise message", () => {
  assert.match(text(single({ verdict: "absent", evidence: [{ ...issue, url: "ftp://x.example/1" }] })), /r1: issue evidence needs an http\(s\) url/);
  assert.match(text(single({ verdict: "absent", evidence: [{ ...issue, url: "javascript:alert(1)" }] })), /http\(s\) url/);
  assert.match(text(single({ verdict: "absent", evidence: [issue] }, { repoUrl: "file:///etc" })), /repoUrl must be an http\(s\) URL/);
  assert.match(text(single({ verdict: "absent", evidence: [issue] }, { refs: [{ label: "PR#1", url: "ssh://x" }] })), /refs\[0\] needs a label and an http\(s\) url/);
  assert.match(text(single({ verdict: "absent", evidence: [issue] }, { refs: "PR#1" })), /refs must be an array/);
  assert.match(text(single({ verdict: "absent", evidence: issue })), /r1: evidence must be an array/);
  assert.match(text(single({ verdict: "absent", evidence: [issue] }, { surfaces: "2D" })), /surfaces must be an array of names/);
});

test("n/a needs a note, is a grey pill and is not counted", () => {
  const ok = single({ verdicts: { "2D": "delivered", "3D": "n/a" }, evidence: [{ ...drives, surface: "2D" }], note: "3D has no shop by design." }, { surfaces: two });
  assert.deepEqual(validate(ok), []);
  const bare = single({ verdicts: { "2D": "delivered", "3D": "n/a" }, evidence: [{ ...drives, surface: "2D" }] }, { surfaces: two });
  assert.match(text(bare), /r1.*3D.*n\/a needs a note/);
  const blank = single({ verdicts: { "2D": "delivered", "3D": "n/a" }, evidence: [{ ...drives, surface: "2D" }], note: "  " }, { surfaces: two });
  assert.match(text(blank), /n\/a needs a note/);
  assert.deepEqual(validate(single({ verdict: "n/a", evidence: [], note: ["Not sold here.", "By design."] })), []);
  assert.deepEqual(totals(ok), { delivered: 1, untested: 0, absent: 0 });
  const html = render(ok, TEMPLATE, null);
  assert.match(html, /<span class="pill n">n\/a<\/span>/);
  assert.match(html, /<b>1<\/b>\s*Delivered/);
  assert.match(html, /aria-label="[^"]*out of 1"/);
  assert.match(html, /3D has no shop by design\./);
});

test("a note is a string or an array of strings, one line each", () => {
  const html = render(single({ verdict: "absent", evidence: [issue], note: ["first <b>line</b>", "second line"] }), TEMPLATE, null);
  assert.match(html, /<div class="note">first &lt;b&gt;line&lt;\/b&gt;<\/div>\s*<div class="note">second line<\/div>/);
  assert.match(render(single({ verdict: "absent", evidence: [issue], note: "one line" }), TEMPLATE, null), /<div class="note">one line<\/div>/);
  assert.match(text(single({ verdict: "absent", evidence: [issue], note: 5 })), /r1: note must be a string or an array of strings/);
  assert.match(text(single({ verdict: "absent", evidence: [issue], note: ["ok", 3] })), /r1: note must be a string or an array of strings/);
});

test("suite is checked and shown in the stamp line", () => {
  const suite = { command: "npm test", passed: 120, failed: 0, skipped: 3 };
  const d = single({ verdict: "absent", evidence: [issue] }, { suite });
  assert.deepEqual(validate(d), []);
  const html = render(d, TEMPLATE, null);
  assert.match(html, /class="stamp"[^>]*>[^]*<code>npm test<\/code>[^]*120 passed[^]*0 failed[^]*3 skipped/);
  assert.ok(!/class="stamp"[^>]*>[^<]*passed/.test(render(single({ verdict: "absent", evidence: [issue] }), TEMPLATE, null)));
  assert.match(text(single({ verdict: "absent", evidence: [issue] }, { suite: "x" })), /suite must be an object/);
  assert.match(text(single({ verdict: "absent", evidence: [issue] }, { suite: { ...suite, passed: -1 } })), /suite.passed/);
  assert.match(text(single({ verdict: "absent", evidence: [issue] }, { suite: { ...suite, failed: 1.5 } })), /suite.failed/);
  assert.match(text(single({ verdict: "absent", evidence: [issue] }, { suite: { ...suite, command: "" } })), /suite.command/);
  assert.match(text(single({ verdict: "absent", evidence: [issue] }, { suite: { command: "x" } })), /suite.passed/);
});

test("previous is checked for shape only", () => {
  const old = single({ verdict: "absent", evidence: [] });
  assert.match(text(old), /absent needs an issue/);
  assert.deepEqual(validate(old, { shapeOnly: true }), []);
  assert.match(validate(single({ verdict: "green", evidence: [] }), { shapeOnly: true }).join("\n"), /unknown verdict/);
  const dup = single({ verdict: "absent", evidence: [] });
  dup.groups[0].rows.push({ id: "r1", feature: "G", verdict: "absent", evidence: [] });
  assert.match(validate(dup, { shapeOnly: true }).join("\n"), /duplicate id/);
  const bad = single({ verdict: "absent", evidence: [] });
  bad.schema = "x";
  assert.match(validate(bad, { shapeOnly: true }).join("\n"), /schema/);
});

test("non-ASCII data is written as numeric character references", () => {
  const d = single({
    verdict: "delivered", feature: "Caf\u00e9 \u2603 \ud83d\ude80",
    note: "n\u00f6te",
    evidence: [{ ...drives, name: "t\u00e9st \u2014 n\u00e4me", path: "t/\u00e9.gd" }],
  }, { commit: "abc\u00e9123", summary: "s\u00fcm" });
  assert.deepEqual(validate(d), []);
  const html = render(d, TEMPLATE, null);
  assert.ok(!/[^\x09\x0a\x0d\x20-\x7e]/.test(html));
  assert.match(html, /Caf&#233; &#9731; &#128640;/);
  assert.match(html, /n&#246;te/);
  assert.match(html, /t&#233;st &#8212; n&#228;me/);
  assert.match(html, /abc&#233;123/);
});

test("a hostile commit and test path cannot break out of a link", () => {
  const d = single({ verdict: "delivered", evidence: [{ ...drives, path: 'a"b/<c>/../d e.gd' }] },
    { repoUrl: "https://example.com/r", commit: 'ab"onmouseover="x' });
  const html = render(d, TEMPLATE, null);
  assert.ok(!html.includes('"onmouseover="x'));
  assert.ok(!html.includes('a"b'));
  assert.ok(!html.includes("<c>"));
  assert.match(html, /href="https:\/\/example\.com\/r\/commit\/ab%22onmouseover%3D%22x"/);
  assert.match(html, /\/blob\/ab%22onmouseover%3D%22x\/a%22b\/%3Cc%3E\/\.\.\/d%20e\.gd"/);
});

// ---- CLI, review round

test("CLI: --previous with other surfaces or no shared ids renders and says so on stderr", () => {
  const dir = scratch();
  try {
    const out = join(dir, "page.html");
    const prev = previous();
    prev.surfaces = ["2D"];
    for (const g of prev.groups) for (const r of g.rows) { r.verdict = r.verdicts["2D"]; delete r.verdicts; }
    const f1 = join(dir, "p1.json");
    writeFileSync(f1, JSON.stringify(prev));
    let r = run([join(FIX, "example.json"), "--out", out, "--previous", f1]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /^note: .*surfaces/m);
    assert.ok(existsSync(out));

    const other = previous();
    for (const g of other.groups) for (const row of g.rows) row.id = `old.${row.id}`;
    const f2 = join(dir, "p2.json");
    writeFileSync(f2, JSON.stringify(other));
    r = run([join(FIX, "example.json"), "--out", out, "--previous", f2]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /^note: .*no row id/m);
    assert.ok(!/was (untested|absent)/.test(readFileSync(out, "utf8")));

    r = run([join(FIX, "example.json"), "--out", out, "--previous", join(FIX, "previous.json")]);
    assert.equal(r.stderr, "");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("CLI: an old snapshot with an absent row and no issue is accepted as --previous, refused as the file", () => {
  const dir = scratch();
  try {
    const old = previous();
    old.groups[0].rows[0].verdicts = { "2D": "absent", "3D": "absent" };
    old.groups[0].rows[0].evidence = [];
    const f = join(dir, "old.json");
    writeFileSync(f, JSON.stringify(old));
    const out = join(dir, "page.html");
    const r = run([join(FIX, "example.json"), "--out", out, "--previous", f]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(readFileSync(out, "utf8"), /was absent/);
    const r2 = run([f, "--out", join(dir, "b.html")]);
    assert.equal(r2.status, 1);
    assert.match(r2.stderr, /absent needs an issue/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("CLI: a previous file that fails validation exits 1 with a previous: prefix", () => {
  const dir = scratch();
  try {
    const bad = previous();
    bad.schema = "feature-status/9";
    const f = join(dir, "bad.json");
    writeFileSync(f, JSON.stringify(bad));
    const out = join(dir, "page.html");
    const r = run([join(FIX, "example.json"), "--out", out, "--previous", f]);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /^previous: .*schema/m);
    assert.equal(existsSync(out), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("CLI: I/O errors exit 2 with one message and no stack trace", () => {
  const dir = scratch();
  try {
    const data = join(FIX, "example.json");
    const check = (r, re) => {
      assert.equal(r.status, 2, r.stderr);
      assert.match(r.stderr, re);
      assert.ok(!/\n\s+at /.test(r.stderr), r.stderr);
    };
    check(run([data, "--out", join(dir, "no", "such", "page.html")]), /cannot write/);
    check(run([data, "--out", dir]), /cannot write/);
    check(run([data, "--out", join(dir, "p.html"), "--previous", join(dir, "gone.json")]), /cannot read previous/);

    const lone = join(dir, "render.mjs");
    writeFileSync(lone, readFileSync(SCRIPT));
    const r = spawnSync(process.execPath, [lone, data, "--out", join(dir, "p.html")], { encoding: "utf8" });
    check(r, /cannot read template/);
    assert.equal(existsSync(join(dir, "p.html")), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---- review round 2: surface naming, n/a on a driven surface, atomic write, symlinks

test("with several surfaces a driving test must name its surface, and the name must be listed", () => {
  const rows = { verdicts: { "2D": "delivered", "3D": "untested" } };
  const m = text(single({ ...rows, evidence: [{ ...drives, surface: "2D" }, drives, lower] }, { surfaces: two }));
  assert.match(m, /r1.*test "a".*names no surface/);
  const bad = text(single({ ...rows, evidence: [{ ...drives, surface: "VR" }, { ...drives, surface: "2D" }, lower] }, { surfaces: two }));
  assert.match(bad, /r1.*surface "VR" is not in surfaces/);
  assert.match(text(single({ verdict: "delivered", evidence: [{ ...drives, surface: "VR" }] }, { surfaces: ["2D"] })), /r1.*surface "VR" is not in surfaces/);
  assert.deepEqual(validate(single({ verdict: "delivered", evidence: [drives] }, { surfaces: ["2D"] })), []);
});

test("n/a is refused on a surface that a test drives", () => {
  const d2 = { ...drives, surface: "2D" };
  const bad = single({ verdicts: { "2D": "n/a", "3D": "absent" }, evidence: [d2, issue], note: "by design" }, { surfaces: two });
  assert.match(text(bad), /r1.*2D.*n\/a, but a test drives this surface/);
  assert.match(text(single({ verdict: "n/a", evidence: [drives], note: "x" })), /r1.*n\/a, but a test drives/);
  const ok = single({ verdicts: { "2D": "delivered", "3D": "n/a" }, evidence: [d2], note: "by design" }, { surfaces: two });
  assert.deepEqual(validate(ok), []);
});

test("CLI: --out may not be the data file, the previous file or the template; nothing is written", () => {
  const dir = scratch();
  try {
    const data = join(dir, "d.json");
    const prev = join(dir, "p.json");
    writeFileSync(data, readFileSync(join(FIX, "example.json")));
    writeFileSync(prev, readFileSync(join(FIX, "previous.json")));
    const before = readFileSync(data, "utf8");
    let r = run([data, "--out", data]);
    assert.equal(r.status, 2, r.stderr);
    assert.equal(readFileSync(data, "utf8"), before);
    r = run([data, "--out", prev, "--previous", prev]);
    assert.equal(r.status, 2, r.stderr);
    assert.equal(readFileSync(prev, "utf8"), readFileSync(join(FIX, "previous.json"), "utf8"));
    const link = join(dir, "link.json");
    symlinkSync(data, link);
    assert.equal(run([data, "--out", link]).status, 2);
    assert.equal(readFileSync(data, "utf8"), before);
    const copy = join(dir, "copy");
    mkdirSync(copy);
    writeFileSync(join(copy, "render.mjs"), readFileSync(SCRIPT));
    writeFileSync(join(copy, "template.html"), TEMPLATE);
    const r3 = spawnSync(process.execPath, [join(copy, "render.mjs"), data, "--out", join(copy, "template.html")], { encoding: "utf8" });
    assert.equal(r3.status, 2, r3.stderr);
    assert.equal(readFileSync(join(copy, "template.html"), "utf8"), TEMPLATE);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("CLI: a failed write leaves no partial page and no temporary file", () => {
  const dir = scratch();
  try {
    const out = join(dir, "page.html");
    writeFileSync(out, "OLD");
    mkdirSync(join(dir, "blocked"));
    // rename onto a non-empty directory fails after the temporary file is written
    writeFileSync(join(dir, "blocked", "x"), "x");
    const r = run([join(FIX, "example.json"), "--out", join(dir, "blocked")]);
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /cannot write/);
    assert.deepEqual(readdirSync(dir).sort(), ["blocked", "page.html"]);
    assert.equal(readFileSync(out, "utf8"), "OLD");
    assert.equal(run([join(FIX, "example.json"), "--out", out]).status, 0);
    assert.match(readFileSync(out, "utf8"), /Example Trader/);
    assert.deepEqual(readdirSync(dir).sort(), ["blocked", "page.html"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("CLI: runs through a symlinked directory", () => {
  const dir = scratch();
  try {
    const real = join(dir, "real");
    mkdirSync(real);
    writeFileSync(join(real, "render.mjs"), readFileSync(SCRIPT));
    writeFileSync(join(real, "template.html"), TEMPLATE);
    const link = join(dir, "link");
    symlinkSync(real, link);
    const out = join(dir, "page.html");
    const r = spawnSync(process.execPath, [join(link, "render.mjs"), join(FIX, "example.json"), "--out", out], { encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    assert.match(readFileSync(out, "utf8"), /Example Trader/);
    const skillLink = join(dir, "skill");
    symlinkSync(join(REPO, "skills/feature-status"), skillLink);
    const out2 = join(dir, "page2.html");
    const r2 = spawnSync(process.execPath, [join(skillLink, "render.mjs"), join(FIX, "example.json"), "--out", out2], { encoding: "utf8" });
    assert.equal(r2.status, 0, r2.stderr);
    assert.ok(existsSync(out2));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
