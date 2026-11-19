// Experiment bookkeeping: dated design, approval hash, run gate, append-only log, results scaffold. Pure file I/O, no CLI.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const BLOCK = /^<!-- experiment\n[\s\S]*?\n-->\n/;
const FALLBACK = "# Experiment design\n\n## Question\n\n{the question}\n\n## Why the outcome is not knowable in advance\n\n{prior-art check}\n\n## Arms\n\n{arms}\n\n## Outcomes and rules\n\n{measures and decision rules, fixed in advance}\n\n## Harm controls\n\n{harm controls}\n\n## Decision table\n\n{decision table}\n\n## Cost estimate\n\n{cost estimate}\n\n## Gates\n\n{gates}\n\n## Limits\n\n{limits}\n";

export const utcMinute = (date = new Date()) => date.toISOString().slice(0, 16) + "Z";
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");

export function appendLog(dir, text, now) {
  const f = path.join(dir, "LOG.md");
  fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(f)) fs.appendFileSync(f, "# Experiment log\n\nAppend-only. Times are UTC.\n\n");
  fs.appendFileSync(f, `- ${utcMinute(now)} · ${String(text).replace(/\s*\n\s*/g, " ")}\n`);
}

export function findDesign(dir, name) {
  const d = path.join(dir, "designs");
  const hit = fs.existsSync(d) && fs.readdirSync(d).find((f) => /^\d{4}-\d{2}-\d{2}-/.test(f) && f.slice(11) === `${name}.md`);
  if (!hit) throw new Error(`No design named "${name}" in ${d}`);
  return path.join(d, hit);
}

export function newDesign({ dir, name, templatePath, now = new Date() }) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name || "")) throw new Error(`Invalid name "${name}": use lowercase letters, digits and dashes`);
  try { findDesign(dir, name); throw new Error(`A design named "${name}" already exists`); } catch (e) { if (!/^No design/.test(e.message)) throw e; }
  let body = FALLBACK;
  try { body = fs.readFileSync(templatePath, "utf8"); } catch { /* minimal built-in template */ }
  const p = path.join(dir, "designs", `${now.toISOString().slice(0, 10)}-${name}.md`);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, `<!-- experiment\nname: ${name}\nstatus: draft\ncreated: ${utcMinute(now)}\n-->\n${body}`);
  appendLog(dir, `design ${name} created (draft)`, now);
  return p;
}

// The status block is excluded so approving/amending never changes the hash.
export const designHash = (text) => sha(text.replace(BLOCK, ""));

const FENCE = /^\s*```/;

export function placeholders(text) {
  const out = [];
  let fenced = false;
  for (const line of text.replace(BLOCK, "").split("\n")) {
    if (FENCE.test(line)) { fenced = !fenced; continue; }
    if (fenced) continue;
    if (/^\s*(TODO|TBD)\s*$/.test(line)) out.push(line.trim());
    out.push(...(line.match(/\{[^{}\n]+\}/g) || []));
  }
  return out;
}

const field = (text, key) => (text.match(BLOCK)?.[0].match(new RegExp(`^${key}: (.*)$`, "m")) || [])[1];
const editBlock = (text, fn) => text.replace(BLOCK, (b) => fn(b.replace(/\n-->\n$/, "")) + "\n-->\n");
const setLine = (b, key, val) => (new RegExp(`^${key}: .*$`, "m").test(b) ? b.replace(new RegExp(`^${key}: .*$`, "m"), `${key}: ${val}`) : `${b}\n${key}: ${val}`);

// `by` lands in the status block, so it must stay one line and cannot close the block.
function cleanBy(by, cmd) {
  const s = String(by ?? "").replace(/\s+/g, " ").trim();
  if (!s) throw new Error(`${cmd} needs --by="<person>"`);
  if (s.includes("-->")) throw new Error(`--by must not contain "-->"`);
  return s;
}

export function approve({ dir, name, by, now = new Date() }) {
  by = cleanBy(by, "approve");
  const p = findDesign(dir, name), text = fs.readFileSync(p, "utf8");
  if (field(text, "status") === "approved") throw new Error(`"${name}" is already approved; use experiment amend`);
  const ph = placeholders(text);
  if (ph.length) throw new Error(`"${name}" still has unfilled placeholders: ${ph.slice(0, 5).join(", ")}`);
  const h = designHash(text);
  fs.writeFileSync(p, editBlock(text, (b) => setLine(setLine(setLine(b, "status", "approved"), "approved", `${utcMinute(now)} by ${by}`), "sha256", h)));
  appendLog(dir, `design ${name} approved by ${by} (sha256 ${h.slice(0, 12)})`, now);
}

export function check({ dir, name }) {
  const text = fs.readFileSync(findDesign(dir, name), "utf8");
  if (field(text, "status") !== "approved") return { ok: false, reason: `design "${name}" is not approved` };
  if (designHash(text) !== field(text, "sha256")) return { ok: false, reason: "design changed after approval; use experiment amend" };
  // raises the bar, not tamper-proof: LOG.md and the design are plain files
  const h12 = field(text, "sha256").slice(0, 12), log = path.join(dir, "LOG.md");
  const logged = fs.existsSync(log) && fs.readFileSync(log, "utf8").split("\n").some((l) => l.includes(`design ${name} `) && l.includes(h12) && /approved|amended/.test(l));
  if (!logged) return { ok: false, reason: "approval not found in LOG.md for this hash" };
  return { ok: true, reason: "" };
}

export function amend({ dir, name, reason, by, now = new Date() }) {
  const p = findDesign(dir, name), text = fs.readFileSync(p, "utf8");
  if (field(text, "status") !== "approved") throw new Error(`"${name}" is not approved; nothing to amend`);
  if (!reason || !reason.trim()) throw new Error("amend needs --reason=\"…\"");
  by = cleanBy(by, "amend");
  const ph = placeholders(text);
  if (ph.length) throw new Error(`"${name}" still has unfilled placeholders: ${ph.slice(0, 5).join(", ")}`);
  const old = field(text, "sha256"), h = designHash(text);
  if (h === old) throw new Error(`"${name}": nothing changed since approval`);
  const line = `amended: ${utcMinute(now)} by ${by}: ${reason.replace(/\s*\n\s*/g, " ")} (${old.slice(0, 12)} → ${h.slice(0, 12)})`;
  fs.writeFileSync(p, editBlock(text, (b) => setLine(b, "sha256", h) + "\n" + line));
  appendLog(dir, `design ${name} ${line}`, now);
}

function section(text, word) {
  const lines = text.replace(BLOCK, "").split("\n"), head = new RegExp(`^## ${word}`, "i");
  let fenced = false, start = -1, end = lines.length;
  for (let i = 0; i < lines.length; i++) {
    if (FENCE.test(lines[i])) fenced = !fenced;
    if (fenced || !lines[i].startsWith("## ")) continue;
    if (start >= 0) { end = i; break; }
    if (head.test(lines[i])) start = i;
  }
  return start >= 0 ? lines.slice(start, end).join("\n").trimEnd() : `## ${word}\n\n(not found in the design)`;
}

export function resultsScaffold({ dir, name, ledgerRows = [], now = new Date() }) {
  const design = findDesign(dir, name), text = fs.readFileSync(design, "utf8");
  const out = path.join(dir, `${now.toISOString().slice(0, 10)}-${name}-results.md`);
  if (fs.existsSync(out)) throw new Error(`${out} already exists; not overwriting`);
  const cost = (rs) => rs.reduce((s, r) => s + (Number(r.cost_usd) || 0), 0);
  const bad = ledgerRows.filter((r) => r.status === "failed"), good = ledgerRows.filter((r) => r.status !== "failed");
  const table = ledgerRows.length
    ? ["| run | model | arm | status | cost (USD) |", "|---|---|---|---|---|", ...ledgerRows.map((r) => `| ${r.run_dir} | ${r.model} | ${r.arm} | ${r.status} | ${(Number(r.cost_usd) || 0).toFixed(2)} |`)].join("\n")
    : "(no runs recorded for this experiment yet)";
  const note = "<!-- written by a person; the tool never fills a verdict -->";
  fs.writeFileSync(out, `# Results: ${name}\n\nDesign: [designs/${path.basename(design)}](designs/${path.basename(design)})\n\n${section(text, "Outcomes and rules")}\n\n${section(text, "Decision table")}\n\n## Runs and costs\n\n${table}\n\nTotals: ${ledgerRows.length} runs: ${good.length} ok, ${bad.length} failed; ${cost(ledgerRows).toFixed(2)} USD total (ok runs ${cost(good).toFixed(2)} USD, failed runs ${cost(bad).toFixed(2)} USD)\n\n## Reading against the design\n\n${note}\n\n## Limits\n\n${note}\n`);
  appendLog(dir, `results scaffold for ${name}`, now);
  return out;
}
