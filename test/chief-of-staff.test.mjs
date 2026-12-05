// chief-of-staff.test.mjs -- the floor is stated twice on purpose: in the
// chief-of-staff skill, for an agent that rules inline, and in the
// chief-of-staff persona, which must hold it when its harness does not
// load the skill. A Decide on a floor action is the harm; two statements
// that drift apart is how it happens. The whole section is compared, not
// only its list: the sentences after the list say what to do when one
// option is on the floor and another is not.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");

/** The text under a "The floor" heading, up to the next heading, as one line. */
function floorSection(relpath) {
  const text = readFileSync(join(REPO, relpath), "utf8");
  const start = text.search(/^#{2,3} The floor$/m);
  assert.notEqual(start, -1, `${relpath} has no "The floor" heading`);
  const rest = text.slice(start).split("\n").slice(1);
  const end = rest.findIndex((line) => /^#{1,6} /.test(line));
  return (end === -1 ? rest : rest.slice(0, end)).join(" ").replace(/\s+/g, " ").trim();
}

test("the persona's floor is the skill's floor, so neither can permit what the other forbids", () => {
  const skill = floorSection("skills/chief-of-staff/SKILL.md");
  const persona = floorSection("agents/chief-of-staff.md");
  assert.match(skill, / - /, "the skill's floor lists nothing");
  assert.equal(persona, skill);
});
