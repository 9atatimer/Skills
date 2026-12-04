// chief-of-staff.test.mjs -- the floor is stated twice on purpose: in the
// chief-of-staff skill, for an agent that rules inline, and in the
// chief-of-staff persona, which must hold it when its harness does not
// load the skill. A Decide on a floor action is the harm; two lists that
// drift apart is how it happens.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");

/** The bullets under a "The floor" heading, each joined onto one line. */
function floorBullets(relpath) {
  const text = readFileSync(join(REPO, relpath), "utf8");
  const start = text.search(/^#{2,3} The floor$/m);
  assert.notEqual(start, -1, `${relpath} has no "The floor" heading`);
  const rest = text.slice(start).split("\n").slice(1);
  const end = rest.findIndex((line) => /^#{1,6} /.test(line));
  const section = (end === -1 ? rest : rest.slice(0, end)).join("\n");
  return [...section.matchAll(/^- (.*(?:\n {2}.*)*)/gm)].map((m) => m[1].replace(/\s+/g, " "));
}

test("the persona's floor is the skill's floor, so neither can permit what the other forbids", () => {
  const skill = floorBullets("skills/chief-of-staff/SKILL.md");
  const persona = floorBullets("agents/chief-of-staff.md");
  assert.ok(skill.length > 0, "the skill's floor lists nothing");
  assert.deepEqual(persona, skill);
});
