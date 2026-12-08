// render.mjs <data.json> --out <page.html> [--previous <older.json>]
// Validate a feature-status/1 file against the verdict rules, count it, and
// write one self-contained page from template.html (the feature-status
// skill). Pure functions are exported for the tests; the CLI only does I/O.
// It never fetches anything.
import { readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const VERDICTS = ["delivered", "untested", "absent", "n/a"];
const URL_RE = /^https?:\/\/[^\s"'<>]+$/;
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isStr = (v) => typeof v === "string" && v.trim() !== "";
const isCount = (v) => Number.isInteger(v) && v >= 0;
// A note is one string or an array of strings, one line each.
const noteLines = (n) => (typeof n === "string" ? [n] : Array.isArray(n) ? n : []);
const noteOk = (n) => typeof n === "string" || (Array.isArray(n) && n.every((l) => typeof l === "string"));
const hasNote = (n) => noteOk(n) && noteLines(n).some((l) => l.trim() !== "");

function surfaceList(data) {
  return Array.isArray(data.surfaces) && data.surfaces.length > 0 ? data.surfaces : [null];
}

// The verdict of one row on one surface, or undefined when the row gives none.
function verdictOn(row, surface, surfaces) {
  if (isObj(row.verdicts) && surface !== null) return row.verdicts[surface];
  if (surfaces.length === 1 && "verdict" in row) return row.verdict;
  return undefined;
}

function drivesOn(ev, surface, surfaces) {
  if (!isObj(ev) || ev.kind !== "test" || ev.drivesSurface !== true) return false;
  if (surface === null) return true;
  if (ev.surface === surface) return true;
  return surfaces.length === 1 && !ev.surface;
}

// --- Evidence entries: each returns its problem messages, none mutate. ---

function testEvidenceProblems(ev, where, surfaces, named) {
  const out = [];
  if (!isStr(ev.path)) out.push(`${where}: test evidence needs a path`);
  if (!isStr(ev.name)) out.push(`${where}: test evidence needs a name`);
  if (typeof ev.drivesSurface !== "boolean") out.push(`${where}: test evidence needs drivesSurface true or false`);
  if (named && ev.drivesSurface === true && surfaces.length > 1 && !isStr(ev.surface)) {
    out.push(`${where}: test ${JSON.stringify(ev.name)} drives a surface but names no surface; name one of ${surfaces.join(", ")}`);
  }
  if (named && "surface" in ev && isStr(ev.surface) && !surfaces.includes(ev.surface)) {
    out.push(`${where}: surface ${JSON.stringify(ev.surface)} is not in surfaces`);
  }
  return out;
}

function issueEvidenceProblems(ev, where) {
  const out = [];
  if (!isStr(ev.label)) out.push(`${where}: issue evidence needs a label`);
  if (!isStr(ev.url) || !URL_RE.test(ev.url)) out.push(`${where}: issue evidence needs an http(s) url`);
  return out;
}

function evidenceProblems(ev, where, surfaces, named) {
  if (!isObj(ev)) return [`${where}: evidence entry is not an object`];
  if (ev.kind === "test") return testEvidenceProblems(ev, where, surfaces, named);
  if (ev.kind === "issue") return issueEvidenceProblems(ev, where);
  return [`${where}: evidence kind must be "test" or "issue", got ${JSON.stringify(ev.kind)}`];
}

function evidenceListProblems(row, where, surfaces, named) {
  if (!Array.isArray(row.evidence)) return [`${where}: evidence must be an array`];
  return row.evidence.flatMap((e) => evidenceProblems(e, where, surfaces, named));
}

// --- One row: id, feature, note, evidence, verdict shape, then each surface. ---

const rowId = (row) => (isStr(row.id) ? row.id : null);

function idProblems(id, ids) {
  if (id === null) return ["a row has no id"];
  return ids.has(id) ? [`duplicate id "${id}"`] : [];
}

function labelProblems(row, where) {
  const out = [];
  if (!isStr(row.feature)) out.push(`${where}: needs a feature`);
  if ("note" in row && !noteOk(row.note)) out.push(`${where}: note must be a string or an array of strings`);
  return out;
}

// The one message that stops the row's verdict checks, or null when the shape is usable.
function verdictShapeProblem(row, where, surfaces, named) {
  const hasOne = "verdict" in row;
  const hasMany = "verdicts" in row;
  if (hasOne && hasMany) return `${where}: give verdict or verdicts, not both`;
  if (!hasOne && !hasMany) return `${where}: needs a verdict (or verdicts per surface)`;
  if (hasMany && !isObj(row.verdicts)) return `${where}: verdicts must be an object`;
  if (hasOne && surfaces.length > 1) return `${where}: several surfaces need verdicts, one per surface`;
  if (hasMany && !named) return `${where}: verdicts needs surfaces in the file; use verdict`;
  return null;
}

function verdictKeyProblems(row, where, surfaces) {
  if (!("verdicts" in row)) return [];
  return Object.keys(row.verdicts).filter((k) => !surfaces.includes(k)).map((k) => `${where}: verdicts key "${k}" is not in surfaces`);
}

// The evidence rules, one per verdict. ctx: { where, on, row, list, drives, surfaces }.
function naProblems(ctx) {
  const out = [];
  if (!hasNote(ctx.row.note)) out.push(`${ctx.where}${ctx.on}: n/a needs a note that says why`);
  if (ctx.drives) out.push(`${ctx.where}${ctx.on}: n/a, but a test drives this surface`);
  return out;
}

function deliveredProblems(ctx) {
  if (ctx.drives) return [];
  const hint = ctx.surfaces.length > 1 ? ` (a test names its surface with "surface")` : "";
  return [`${ctx.where}${ctx.on}: delivered needs a test that drives the user surface${hint}`];
}

const hasKind = (list, kind) => list.some((e) => isObj(e) && e.kind === kind);

function untestedProblems(ctx) {
  const out = [];
  if (!hasKind(ctx.list, "test")) out.push(`${ctx.where}${ctx.on}: untested needs a test in evidence`);
  if (ctx.drives) out.push(`${ctx.where}${ctx.on}: untested, but a test drives this surface; the verdict is delivered`);
  return out;
}

function absentProblems(ctx) {
  const out = [];
  if (ctx.drives) out.push(`${ctx.where}${ctx.on}: absent, but a test drives this surface`);
  if (!hasKind(ctx.list, "issue")) out.push(`${ctx.where}${ctx.on}: absent needs an issue in evidence`);
  return out;
}

const VERDICT_RULES = { delivered: deliveredProblems, untested: untestedProblems, absent: absentProblems, "n/a": naProblems };

// One row on one surface: the verdict exists, is known, and the evidence backs it.
function cellProblems(row, s, ctx) {
  const v = verdictOn(row, s, ctx.surfaces);
  if (v === undefined) return [`${ctx.where}: surface "${s}" has no verdict`];
  const on = s === null ? "" : ` on ${s}`;
  if (!VERDICTS.includes(v)) return [`${ctx.where}${on}: unknown verdict ${JSON.stringify(v)}`];
  if (ctx.shapeOnly) return [];
  const list = Array.isArray(row.evidence) ? row.evidence : [];
  const drives = list.some((e) => drivesOn(e, s, ctx.surfaces));
  return VERDICT_RULES[v]({ where: ctx.where, on, row, list, drives, surfaces: ctx.surfaces });
}

function verdictProblems(row, ctx) {
  const shape = verdictShapeProblem(row, ctx.where, ctx.surfaces, ctx.named);
  if (shape !== null) return [shape];
  const keys = verdictKeyProblems(row, ctx.where, ctx.surfaces);
  return [...keys, ...ctx.surfaces.flatMap((s) => cellProblems(row, s, ctx))];
}

// Records the row's id in ids, so a later row with the same id is a duplicate.
function rowProblems(row, ctx, ids) {
  if (!isObj(row)) return ["a row is not an object"];
  const id = rowId(row);
  const idOut = idProblems(id, ids);
  if (id !== null) ids.add(id);
  const where = `row ${id ?? "(no id)"}`;
  const rowCtx = { ...ctx, where };
  const evidence = ctx.shapeOnly ? [] : evidenceListProblems(row, where, ctx.surfaces, ctx.named);
  return [...idOut, ...labelProblems(row, where), ...evidence, ...verdictProblems(row, rowCtx)];
}

// --- The file as a whole. ---

function requiredProblems(data) {
  const out = ["project", "label", "commit"].filter((k) => !isStr(data[k])).map((k) => `${k} is required`);
  if (!isStr(data.asOf) || !/^\d{4}-\d{2}-\d{2}$/.test(data.asOf)) out.push("asOf must be YYYY-MM-DD");
  return out;
}

function headerProblems(data) {
  const out = [];
  if (data.schema !== "feature-status/1") out.push(`schema must be "feature-status/1"`);
  out.push(...requiredProblems(data));
  if ("repoUrl" in data && (!isStr(data.repoUrl) || !URL_RE.test(data.repoUrl))) out.push("repoUrl must be an http(s) URL");
  if ("summary" in data && typeof data.summary !== "string") out.push("summary must be a string");
  return out;
}

const refOk = (r) => isObj(r) && isStr(r.label) && isStr(r.url) && URL_RE.test(r.url);

function refsProblems(data) {
  if (!("refs" in data)) return [];
  if (!Array.isArray(data.refs)) return ["refs must be an array"];
  return data.refs.flatMap((r, i) => (refOk(r) ? [] : [`refs[${i}] needs a label and an http(s) url`]));
}

function surfaceNameProblems(data) {
  if ("surfaces" in data && (!Array.isArray(data.surfaces) || !data.surfaces.every(isStr))) return ["surfaces must be an array of names"];
  if (!Array.isArray(data.surfaces)) return [];
  const dups = new Set(data.surfaces.filter((n, i) => data.surfaces.indexOf(n) !== i));
  return [...dups].map((n) => `surfaces: duplicate name "${n}"`);
}

function suiteProblems(data) {
  if (!("suite" in data)) return [];
  const su = data.suite;
  if (!isObj(su)) return ["suite must be an object"];
  const out = isStr(su.command) ? [] : ["suite.command is required"];
  for (const k of ["passed", "failed", "skipped"]) if (!isCount(su[k])) out.push(`suite.${k} must be a whole number, 0 or more`);
  return out;
}

function groupProblems(g, i, ctx, ids) {
  if (!isObj(g)) return [`groups[${i}] is not an object`];
  const out = isStr(g.name) ? [] : [`groups[${i}] needs a name`];
  if (!Array.isArray(g.rows)) return [...out, `group ${g.name ?? i}: rows must be an array`];
  return [...out, ...g.rows.flatMap((row) => rowProblems(row, ctx, ids))];
}

const hasAnyRow = (groups) => groups.some((g) => isObj(g) && Array.isArray(g.rows) && g.rows.length > 0);

function groupsProblems(data, shapeOnly) {
  const surfaces = Array.isArray(data.surfaces) && data.surfaces.every(isStr) ? surfaceList(data) : [null];
  const ctx = { surfaces, named: surfaces[0] !== null, shapeOnly };
  const ids = new Set();
  const out = data.groups.flatMap((g, i) => groupProblems(g, i, ctx, ids));
  if (ids.size === 0 && !hasAnyRow(data.groups)) out.push("the file has no rows");
  return out;
}

// One message per problem; an empty list means the data may be rendered.
// shapeOnly checks the schema, ids and verdict names but not the evidence
// rules: an older snapshot cannot be re-evidenced after the fact.
export function validate(data, { shapeOnly = false } = {}) {
  if (!isObj(data)) return ["the data file is not a JSON object"];
  const front = [...headerProblems(data), ...refsProblems(data), ...surfaceNameProblems(data), ...suiteProblems(data)];
  if (!Array.isArray(data.groups)) return [...front, "groups must be an array"];
  return [...front, ...groupsProblems(data, shapeOnly)];
}


function eachCell(data, fn) {
  const surfaces = surfaceList(data);
  for (const g of data.groups) for (const row of g.rows) for (const s of surfaces) fn(row, s, verdictOn(row, s, surfaces));
}

// Counts of row x surface cells, per verdict.
export function totals(data) {
  const t = { delivered: 0, untested: 0, absent: 0 }; // n/a is not counted
  eachCell(data, (_row, _s, v) => { if (v in t) t[v]++; });
  return t;
}

export const cellKey = (id, surface) => `${id}|${surface ?? ""}`;

// Cells whose verdict differs from the older snapshot: key -> older verdict.
export function diff(data, previous) {
  const moved = new Map();
  if (!previous) return moved;
  const before = new Map();
  eachCell(previous, (row, s, v) => before.set(cellKey(row.id, s), v));
  eachCell(data, (row, s, v) => {
    const old = before.get(cellKey(row.id, s));
    if (old !== undefined && old !== v) moved.set(cellKey(row.id, s), old);
  });
  return moved;
}

// Escapes markup and writes every character above 0x7E as &#N; so the page is ASCII.
const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;")
    .replace(/[^\x00-\x7e]/gu, (c) => `&#${c.codePointAt(0)};`);
const safe = (u) => (typeof u === "string" && URL_RE.test(u) ? u : null);
const link = (url, inner) => (safe(url) ? `<a href="${esc(url)}">${inner}</a>` : inner);

const PILL = {
  delivered: ["g", "Delivered"],
  untested: ["y", "Untested"],
  absent: ["r", "Absent"],
  "n/a": ["n", "n/a"],
};

function pill(v, was) {
  const [cls, text] = PILL[v] || ["r", String(v)];
  const mark = was ? `<span class="was">was ${esc(was)}</span>` : "";
  return `<td class="s"><span class="pill ${cls}">${text}</span>${mark}</td>`;
}

function evidenceHtml(ev, data) {
  const repo = safe(data.repoUrl) ? data.repoUrl.replace(/\/+$/, "") : null;
  if (ev.kind === "issue") return `<div class="ev">${link(ev.url, esc(ev.label))}</div>`;
  const code = `<code>${esc(ev.path)}</code>`;
  const href = repo ? `${repo}/blob/${encodeURIComponent(data.commit)}/${ev.path.split("/").map(encodeURIComponent).join("/")}` : null;
  const kind = ev.drivesSurface ? `<span class="tag user">user surface</span>` : `<span class="tag low">lower level</span>`;
  const on = ev.surface ? ` <span class="tag">${esc(ev.surface)}</span>` : "";
  return `<div class="ev">${link(href, code)} ${esc(ev.name)} ${kind}${on}</div>`;
}

function rowHtml(row, data, moved) {
  const surfaces = surfaceList(data);
  const cells = surfaces.map((s) => pill(verdictOn(row, s, surfaces), moved.get(cellKey(row.id, s)))).join("");
  const src = row.source ? `<div class="src">${esc(row.source)}</div>` : "";
  const note = noteLines(row.note).filter((l) => l.trim() !== "").map((l) => `<div class="note">${esc(l)}</div>`).join("");
  const ev = row.evidence.map((e) => evidenceHtml(e, data)).join("");
  return `<tr>${cells}<td class="f">${esc(row.feature)}${src}${note}</td><td class="e">${ev}</td></tr>`;
}

function groupHtml(g, data, moved) {
  const surfaces = surfaceList(data);
  const heads = surfaces.map((s) => `<th class="s">${s === null ? "Status" : esc(s)}</th>`).join("");
  const rows = g.rows.map((r) => rowHtml(r, data, moved)).join("\n");
  return `<h2>${esc(g.name)} <span class="count">${g.rows.length}</span></h2>
<div class="scroll"><table>
<thead><tr>${heads}<th>Feature</th><th>Evidence</th></tr></thead>
<tbody>
${rows}
</tbody>
</table></div>`;
}

function stampHtml(data) {
  const repo = safe(data.repoUrl) ? data.repoUrl.replace(/\/+$/, "") : null;
  const sha = `<code>${esc(data.commit)}</code>`;
  const commit = repo ? link(`${repo}/commit/${encodeURIComponent(data.commit)}`, sha) : sha;
  const refs = (data.refs || []).map((r) => link(r.url, esc(r.label)));
  const covers = refs.length ? `; covers ${refs.join(", ")}` : "";
  const su = data.suite;
  const suite = su ? ` Suite <code>${esc(su.command)}</code>: ${su.passed} passed, ${su.failed} failed, ${su.skipped} skipped.` : "";
  return `As of <b>${esc(data.asOf)}</b>, commit ${commit}${covers}.${suite}`;
}

const tile = (cls, n, text) => `<div class="tile ${cls}"><b>${n}</b>${text}</div>`;

// Fill template.html's {{placeholders}} from the data. Static HTML: the page
// reads the same with scripts off.
export function render(data, template, previous = null) {
  const t = totals(data);
  const moved = diff(data, previous);
  const total = t.delivered + t.untested + t.absent;
  const parts = {
    title: `${esc(data.project)} -- ${esc(data.label)}`,
    stamp: stampHtml(data),
    summary: data.summary ? `<p class="summary">${esc(data.summary)}</p>` : "",
    tiles: [
      tile("g", t.delivered, "Delivered and smoketested"),
      tile("y", t.untested, "Present, not smoketested"),
      tile("r", t.absent, "Absent"),
    ].join("\n  "),
    bar: `<span class="g" style="flex:${t.delivered}"></span><span class="y" style="flex:${t.untested}"></span><span class="r" style="flex:${t.absent}"></span>`,
    total: String(total),
    groups: data.groups.map((g) => groupHtml(g, data, moved)).join("\n"),
  };
  return template.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in parts ? parts[k] : m));
}

// Reasons an older snapshot may not compare cleanly with the data; the page
// is still rendered, so these are notes and not refusals.
export function previousNotes(data, previous) {
  const notes = [];
  const a = JSON.stringify(data.surfaces ?? []);
  const b = JSON.stringify(previous.surfaces ?? []);
  if (a !== b) notes.push(`previous surfaces ${b} differ from ${a}; cells match by surface name, so some rows may show no change marks`);
  const ids = new Set(data.groups.flatMap((g) => g.rows.map((r) => r.id)));
  if (!previous.groups.some((g) => g.rows.some((r) => ids.has(r.id)))) notes.push("previous shares no row id with the data; nothing is marked as moved");
  return notes;
}

const USAGE = "usage: node render.mjs <data.json> --out <page.html> [--previous <older.json>]";
const FLAGS = { "--out": "out", "--previous": "previous" };

// The argument at i: a field to set and where to resume, or an error message.
function takeArg(args, argv, i) {
  const a = argv[i];
  if (a in FLAGS) return i + 1 >= argv.length ? { error: `${a} needs a value` } : { field: FLAGS[a], value: argv[i + 1], next: i + 2 };
  if (a.startsWith("--")) return { error: `unknown argument ${a}` };
  if (args.file !== null) return { error: `unexpected argument ${a}` };
  return { field: "file", value: a, next: i + 1 };
}

// { args } or { error }.
function parseArgs(argv) {
  const args = { file: null, out: null, previous: null };
  for (let i = 0; i < argv.length; ) {
    const r = takeArg(args, argv, i);
    if (r.error) return r;
    args[r.field] = r.value;
    i = r.next;
  }
  if (args.file === null) return { error: "a data file is required" };
  if (args.out === null) return { error: "--out is required" };
  return { args };
}

function usage(msg) {
  process.stderr.write(`${msg}\n${USAGE}\n`);
  return 2;
}

// The real path of a file that may not exist yet: its directory's real path plus its name.
function realTarget(file) {
  try {
    return realpathSync(file);
  } catch {
    try {
      return join(realpathSync(dirname(resolve(file))), basename(file));
    } catch {
      return resolve(file);
    }
  }
}

// Action: a message when --out is one of the inputs, else null.
function outputCollision(args, tpl) {
  const target = realTarget(args.out);
  const inputs = [[args.file, "the data file"], [args.previous, "the previous file"], [tpl, "the template"]];
  const hit = inputs.find(([f]) => f && realTarget(f) === target);
  return hit ? `--out ${args.out} is ${hit[1]}; refusing to overwrite it` : null;
}

function readJson(file, what) {
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch (e) {
    return { usage: `cannot read ${what} ${file}: ${e.code || e.message}` };
  }
  try {
    return { data: JSON.parse(text) };
  } catch (e) {
    return { invalid: `${what} ${file} is not JSON: ${e.message}` };
  }
}

// Action: the data and previous files, parsed. { cur, prev } or { error }.
function readInputs(args) {
  const cur = readJson(args.file, "data file");
  if (cur.usage) return { error: cur.usage };
  const prev = args.previous ? readJson(args.previous, "previous file") : { data: null };
  if (prev.usage) return { error: prev.usage };
  return { cur, prev };
}

// Action: the template text, or { error }.
function readTemplate(tpl) {
  try {
    return { template: readFileSync(tpl, "utf8") };
  } catch (e) {
    return { error: `cannot read template ${tpl}: ${e.code || e.message}` };
  }
}

// Every reason the inputs may not be rendered.
function inputProblems(cur, prev) {
  const problems = [cur.invalid ? cur.invalid : validate(cur.data)].flat();
  if (prev.invalid) problems.push(prev.invalid);
  else if (prev.data) problems.push(...validate(prev.data, { shapeOnly: true }).map((m) => `previous: ${m}`));
  return problems;
}

// Action: write beside the target and rename into place, so a failed write leaves no partial page.
function writeAtomically(target, page) {
  const tmp = join(dirname(target), `.${basename(target)}.${process.pid}.tmp`);
  try {
    writeFileSync(tmp, page, { flag: "wx" });
    renameSync(tmp, target);
    return null;
  } catch (e) {
    try { unlinkSync(tmp); } catch { /* never written */ }
    return e.code || e.message;
  }
}

const writeLines = (lines) => process.stderr.write(lines.map((m) => `${m}\n`).join(""));

export function main(argv) {
  const parsed = parseArgs(argv);
  if (parsed.error) return usage(parsed.error);
  const { args } = parsed;
  const tpl = join(dirname(fileURLToPath(import.meta.url)), "template.html");
  const collision = outputCollision(args, tpl);
  if (collision) return usage(collision);
  const read = readInputs(args);
  if (read.error) return usage(read.error);
  const problems = inputProblems(read.cur, read.prev);
  if (problems.length) {
    writeLines(problems);
    return 1;
  }
  const tplRead = readTemplate(tpl);
  if (tplRead.error) return usage(tplRead.error);
  if (read.prev.data) writeLines(previousNotes(read.cur.data, read.prev.data).map((n) => `note: ${n}`));
  const page = render(read.cur.data, tplRead.template, read.prev.data);
  const failure = writeAtomically(realTarget(args.out), page);
  return failure ? usage(`cannot write ${args.out}: ${failure}`) : 0;
}

// Compare real paths: a symlinked directory (macOS /tmp) must still run the CLI.
const isMain = () => {
  try {
    return pathToFileURL(realpathSync(process.argv[1])).href === pathToFileURL(realpathSync(fileURLToPath(import.meta.url))).href;
  } catch {
    return false;
  }
};
if (process.argv[1] && isMain()) {
  process.exitCode = main(process.argv.slice(2));
}
