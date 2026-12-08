// feature-status.test.mjs -- behavioral tests for skills/feature-status/render.mjs:
// the validation that refuses a chart whose verdicts the evidence cannot
// carry, the totals, the diff against an older snapshot, the page, and the CLI.

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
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
  assert.ok(validate(both).length > 0);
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
  assert.deepEqual(validate(null).length > 0, true);
  assert.ok(validate({ schema: "feature-status/1" }).length > 0);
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
