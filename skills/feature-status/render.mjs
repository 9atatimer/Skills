// render.mjs <data.json> --out <page.html> [--previous <older.json>]
// Validate a feature-status/1 file against the verdict rules, count it, and
// write one self-contained page from template.html (the feature-status
// skill). Pure functions are exported for the tests; the CLI only does I/O.
// It never fetches anything.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const VERDICTS = ["delivered", "untested", "absent"];
const URL_RE = /^https?:\/\/[^\s"'<>]+$/;
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isStr = (v) => typeof v === "string" && v.trim() !== "";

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

function checkEvidence(ev, where, out) {
  if (!isObj(ev)) return out.push(`${where}: evidence entry is not an object`);
  if (ev.kind === "test") {
    if (!isStr(ev.path)) out.push(`${where}: test evidence needs a path`);
    if (!isStr(ev.name)) out.push(`${where}: test evidence needs a name`);
    if (typeof ev.drivesSurface !== "boolean") out.push(`${where}: test evidence needs drivesSurface true or false`);
  } else if (ev.kind === "issue") {
    if (!isStr(ev.label)) out.push(`${where}: issue evidence needs a label`);
    if (!isStr(ev.url) || !URL_RE.test(ev.url)) out.push(`${where}: issue evidence needs an http(s) url`);
  } else {
    out.push(`${where}: evidence kind must be "test" or "issue", got ${JSON.stringify(ev.kind)}`);
  }
}

function checkRow(row, surfaces, named, ids, out) {
  const id = isObj(row) && isStr(row.id) ? row.id : null;
  if (!isObj(row)) return out.push("a row is not an object");
  if (id === null) out.push("a row has no id");
  else if (ids.has(id)) out.push(`duplicate id "${id}"`);
  else ids.add(id);
  const where = `row ${id ?? "(no id)"}`;
  if (!isStr(row.feature)) out.push(`${where}: needs a feature`);
  const ev = Array.isArray(row.evidence) ? row.evidence : null;
  if (ev === null) out.push(`${where}: evidence must be an array`);
  else ev.forEach((e) => checkEvidence(e, where, out));

  const hasOne = "verdict" in row;
  const hasMany = "verdicts" in row;
  if (hasOne && hasMany) return out.push(`${where}: give verdict or verdicts, not both`);
  if (!hasOne && !hasMany) return out.push(`${where}: needs a verdict (or verdicts per surface)`);
  if (hasMany && !isObj(row.verdicts)) return out.push(`${where}: verdicts must be an object`);
  if (hasOne && surfaces.length > 1) return out.push(`${where}: several surfaces need verdicts, one per surface`);
  if (hasMany && !named) return out.push(`${where}: verdicts needs surfaces in the file; use verdict`);
  if (hasMany) {
    for (const k of Object.keys(row.verdicts)) {
      if (!surfaces.includes(k)) out.push(`${where}: verdicts key "${k}" is not in surfaces`);
    }
  }
  for (const s of surfaces) {
    const on = s === null ? "" : ` on ${s}`;
    const v = verdictOn(row, s, surfaces);
    if (v === undefined) {
      out.push(`${where}: surface "${s}" has no verdict`);
      continue;
    }
    if (!VERDICTS.includes(v)) {
      out.push(`${where}${on}: unknown verdict ${JSON.stringify(v)}`);
      continue;
    }
    const list = ev || [];
    if (v === "delivered" && !list.some((e) => drivesOn(e, s, surfaces))) {
      const hint = surfaces.length > 1 ? ` (a test names its surface with "surface")` : "";
      out.push(`${where}${on}: delivered needs a test that drives the user surface${hint}`);
    }
    if (v === "untested" && !list.some((e) => isObj(e) && e.kind === "test")) {
      out.push(`${where}${on}: untested needs a test in evidence`);
    }
    if (v === "absent" && !list.some((e) => isObj(e) && e.kind === "issue")) {
      out.push(`${where}${on}: absent needs an issue in evidence`);
    }
  }
}

// One message per problem; an empty list means the data may be rendered.
export function validate(data) {
  const out = [];
  if (!isObj(data)) return ["the data file is not a JSON object"];
  if (data.schema !== "feature-status/1") out.push(`schema must be "feature-status/1"`);
  for (const k of ["project", "label", "commit"]) if (!isStr(data[k])) out.push(`${k} is required`);
  if (!isStr(data.asOf) || !/^\d{4}-\d{2}-\d{2}$/.test(data.asOf)) out.push("asOf must be YYYY-MM-DD");
  if ("repoUrl" in data && (!isStr(data.repoUrl) || !URL_RE.test(data.repoUrl))) out.push("repoUrl must be an http(s) URL");
  if ("summary" in data && typeof data.summary !== "string") out.push("summary must be a string");
  if ("refs" in data) {
    if (!Array.isArray(data.refs)) out.push("refs must be an array");
    else data.refs.forEach((r, i) => {
      if (!isObj(r) || !isStr(r.label) || !isStr(r.url) || !URL_RE.test(r.url)) out.push(`refs[${i}] needs a label and an http(s) url`);
    });
  }
  if ("surfaces" in data && (!Array.isArray(data.surfaces) || !data.surfaces.every(isStr))) out.push("surfaces must be an array of names");
  if (!Array.isArray(data.groups)) {
    out.push("groups must be an array");
    return out;
  }
  const surfaces = Array.isArray(data.surfaces) && data.surfaces.every(isStr) ? surfaceList(data) : [null];
  const named = surfaces[0] !== null;
  const ids = new Set();
  data.groups.forEach((g, i) => {
    if (!isObj(g)) return out.push(`groups[${i}] is not an object`);
    if (!isStr(g.name)) out.push(`groups[${i}] needs a name`);
    if (!Array.isArray(g.rows)) return out.push(`group ${g.name ?? i}: rows must be an array`);
    g.rows.forEach((row) => checkRow(row, surfaces, named, ids, out));
  });
  return out;
}

function eachCell(data, fn) {
  const surfaces = surfaceList(data);
  for (const g of data.groups) for (const row of g.rows) for (const s of surfaces) fn(row, s, verdictOn(row, s, surfaces));
}

// Counts of row x surface cells, per verdict.
export function totals(data) {
  const t = { delivered: 0, untested: 0, absent: 0 };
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

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const safe = (u) => (typeof u === "string" && URL_RE.test(u) ? u : null);
const link = (url, inner) => (safe(url) ? `<a href="${esc(url)}">${inner}</a>` : inner);

const PILL = {
  delivered: ["g", "Delivered"],
  untested: ["y", "Untested"],
  absent: ["r", "Absent"],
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
  const note = row.note ? `<div class="note">${esc(row.note)}</div>` : "";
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
  return `As of <b>${esc(data.asOf)}</b>, commit ${commit}${covers}.`;
}

// Fill template.html's {{placeholders}} from the data. Static HTML: the page
// reads the same with scripts off.
export function render(data, template, previous = null) {
  const t = totals(data);
  const moved = diff(data, previous);
  const total = t.delivered + t.untested + t.absent;
  const tile = (cls, n, text) => `<div class="tile ${cls}"><b>${n}</b>${text}</div>`;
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

function usage(msg) {
  process.stderr.write(`${msg}\nusage: node render.mjs <data.json> --out <page.html> [--previous <older.json>]\n`);
  return 2;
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

export function main(argv) {
  const args = { file: null, out: null, previous: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--out" || a === "--previous") {
      if (i + 1 >= argv.length) return usage(`${a} needs a value`);
      args[a === "--out" ? "out" : "previous"] = argv[++i];
    } else if (a.startsWith("--")) return usage(`unknown argument ${a}`);
    else if (args.file === null) args.file = a;
    else return usage(`unexpected argument ${a}`);
  }
  if (args.file === null) return usage("a data file is required");
  if (args.out === null) return usage("--out is required");

  const cur = readJson(args.file, "data file");
  if (cur.usage) return usage(cur.usage);
  const prev = args.previous ? readJson(args.previous, "previous file") : { data: null };
  if (prev.usage) return usage(prev.usage);

  const problems = [];
  if (cur.invalid) problems.push(cur.invalid);
  else problems.push(...validate(cur.data));
  if (prev.invalid) problems.push(prev.invalid);
  else if (prev.data) problems.push(...validate(prev.data).map((m) => `previous: ${m}`));
  if (problems.length) {
    process.stderr.write(problems.map((m) => `${m}\n`).join(""));
    return 1;
  }
  const template = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "template.html"), "utf8");
  writeFileSync(args.out, render(cur.data, template, prev.data));
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
