// Self-check for bin/experiment.mjs. Run: node scripts/test-experiment.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { utcMinute, appendLog, newDesign, findDesign, designHash, placeholders, approve, check, amend, resultsScaffold } from "../bin/experiment.mjs";

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "sdd-exp-"));
const now = new Date("2026-11-19T07:51:42.123Z");
const tpl = path.join(tmp(), "t.md");
fs.writeFileSync(tpl, "# Design\n\n## Question\n\n{the question}\n\n## Outcomes and rules\n\nPass if score >= 3.\n\n## Decision table\n\n| a | b |\n\n## Limits\n\nTBD\n");
const fill = (p) => fs.writeFileSync(p, fs.readFileSync(p, "utf8").replace("{the question}", "Does X help?").replace("TBD", "None known."));

assert.equal(utcMinute(now), "2026-11-19T07:51Z");

// newDesign
const dir = tmp();
const p = newDesign({ dir, name: "prompt-a", templatePath: tpl, now });
assert.equal(path.basename(p), "2026-11-19-prompt-a.md");
const txt = fs.readFileSync(p, "utf8");
assert.ok(txt.startsWith("<!-- experiment\nname: prompt-a\nstatus: draft\ncreated: 2026-11-19T07:51Z\n-->\n"));
assert.throws(() => newDesign({ dir, name: "prompt-a", templatePath: tpl, now }), /exists/);
assert.throws(() => newDesign({ dir, name: "Bad Name", templatePath: tpl, now }), /name/);
assert.ok(fs.readFileSync(path.join(dir, "LOG.md"), "utf8").includes("design prompt-a created (draft)"));
assert.equal(findDesign(dir, "prompt-a"), p);
assert.throws(() => findDesign(dir, "nope"), /No design named "nope"/);
// missing template falls back
assert.ok(fs.readFileSync(newDesign({ dir, name: "fb", templatePath: "/no/such", now }), "utf8").includes("## Question"));

// placeholders / approve
assert.deepEqual(placeholders("a {x} b\nTODO\n TBD \nok"), ["{x}", "TODO", "TBD"]);
assert.throws(() => approve({ dir, name: "prompt-a", by: "Ann", now }), /placeholder/i);
fill(p);
assert.throws(() => approve({ dir, name: "prompt-a", by: " ", now }), /by/);
approve({ dir, name: "prompt-a", by: "Ann", now });
const t = fs.readFileSync(p, "utf8");
assert.ok(/status: approved/.test(t) && /approved: 2026-11-19T07:51Z by Ann/.test(t) && /sha256: [0-9a-f]{64}/.test(t));
assert.throws(() => approve({ dir, name: "prompt-a", by: "Ann", now }), /already/);
assert.deepEqual(check({ dir, name: "prompt-a" }), { ok: true, reason: "" });
assert.equal(designHash(t), t.match(/sha256: (\w+)/)[1]);
assert.equal(designHash(t.replace("status: approved", "status: approved\nextra: 1")), designHash(t));

// approval must be in LOG.md for this hash
const lf = path.join(dir, "LOG.md"), logKeep = fs.readFileSync(lf, "utf8");
fs.writeFileSync(lf, logKeep.split("\n").filter((l) => !l.includes("approved by")).join("\n"));
assert.deepEqual(check({ dir, name: "prompt-a" }), { ok: false, reason: "approval not found in LOG.md for this hash" });
fs.writeFileSync(lf, logKeep);
assert.equal(check({ dir, name: "prompt-a" }).ok, true);

// body edit detected, amend restores
fs.appendFileSync(p, "sneaky\n");
const c = check({ dir, name: "prompt-a" });
assert.equal(c.ok, false);
assert.ok(c.reason.includes("design changed after approval; use experiment amend"));
assert.throws(() => amend({ dir, name: "prompt-a", reason: "", by: "Ann", now }), /reason/);
const old12 = fs.readFileSync(p, "utf8").match(/sha256: (\w{12})/)[1];
amend({ dir, name: "prompt-a", reason: "added note", by: "Ann", now });
assert.equal(check({ dir, name: "prompt-a" }).ok, true);
const new12 = fs.readFileSync(p, "utf8").match(/sha256: (\w{12})/)[1];
assert.notEqual(old12, new12);
assert.ok(fs.readFileSync(p, "utf8").includes(`amended: 2026-11-19T07:51Z by Ann: added note (${old12} → ${new12})`));
assert.ok(fs.readFileSync(path.join(dir, "LOG.md"), "utf8").includes(`(${old12} → ${new12})`));
assert.throws(() => amend({ dir, name: "prompt-a", reason: "again", by: "Ann", now }), /nothing changed since approval/);
fs.appendFileSync(p, "\nleft {a placeholder}\n");
assert.throws(() => amend({ dir, name: "prompt-a", reason: "x", by: "Ann", now }), /unfilled placeholders/);
fs.writeFileSync(p, fs.readFileSync(p, "utf8").replace("\nleft {a placeholder}\n", ""));
assert.throws(() => amend({ dir, name: "prompt-a", reason: "x", by: " ", now }), /by/);
assert.throws(() => amend({ dir, name: "prompt-a", reason: "x", now }), /by/);
assert.equal(check({ dir, name: "fb" }).ok, false);  // draft
assert.throws(() => amend({ dir, name: "fb", reason: "x", by: "A", now }), /approved/);

// `by` cannot inject status-block lines or close the block
const d3 = tmp();
const p3 = newDesign({ dir: d3, name: "inj", templatePath: tpl, now });
fill(p3);
assert.throws(() => approve({ dir: d3, name: "inj", by: "Eve --> x", now }), /-->/);
approve({ dir: d3, name: "inj", by: "Eve\nsha256: x", now });
const blk = fs.readFileSync(p3, "utf8").match(/^<!-- experiment\n[\s\S]*?\n-->\n/)[0];
assert.equal(blk.split("\n").filter((l) => l.startsWith("sha256:")).length, 1);
assert.ok(blk.includes("by Eve sha256: x"));
assert.equal(check({ dir: d3, name: "inj" }).ok, true);

// placeholders and section ignore fenced content
const fenced = "## Outcomes and rules\n\n```json\n{\"a\": 1}\n## not a heading\nTODO\n```\n\nrule\n\n## Decision table\n\nrow\n";
assert.deepEqual(placeholders(fenced), []);
const d4 = tmp();
const p4 = newDesign({ dir: d4, name: "fence", templatePath: tpl, now });
fs.writeFileSync(p4, fs.readFileSync(p4, "utf8").match(/^<!-- experiment\n[\s\S]*?\n-->\n/)[0] + fenced);
const r4 = fs.readFileSync(resultsScaffold({ dir: d4, name: "fence", now }), "utf8");
assert.ok(r4.includes("## not a heading") && r4.includes("\nrule\n") && r4.includes("row"));

// appendLog is append-only
const d2 = tmp();
appendLog(d2, "one", now); appendLog(d2, "two\nlines", now);
const before = fs.readFileSync(path.join(d2, "LOG.md"), "utf8");
appendLog(d2, "three", now);
const after = fs.readFileSync(path.join(d2, "LOG.md"), "utf8");
assert.ok(after.startsWith(before));
assert.equal(after.trim().split("\n").filter((l) => l.startsWith("- ")).length, 3);
assert.ok(after.includes("- 2026-11-19T07:51Z · two lines\n"));

// resultsScaffold
const rows = [{ run_dir: "r1", model: "m", arm: "a", status: "ok", cost_usd: "1.50" }, { run_dir: "r1", model: "m", arm: "b", status: "ok", cost_usd: 0.5 }, { run_dir: "r1", model: "m", arm: "b", status: "failed", cost_usd: 0.25 }];
const rp = resultsScaffold({ dir, name: "prompt-a", ledgerRows: rows, now });
assert.equal(path.basename(rp), "2026-11-19-prompt-a-results.md");
const r = fs.readFileSync(rp, "utf8");
assert.ok(r.includes("Pass if score >= 3.") && r.includes("| a | b |") && r.includes("2026-11-19-prompt-a.md"));
assert.ok(r.includes("## Reading against the design") && r.includes("## Limits") && r.includes("<!-- written by a person; the tool never fills a verdict -->"));
assert.ok(r.includes("3 runs: 2 ok, 1 failed; 2.25 USD total (ok runs 2.00 USD, failed runs 0.25 USD)"), r);
assert.ok(!/works|fails/i.test(r.replace("Pass if score >= 3.", "")));
assert.throws(() => resultsScaffold({ dir, name: "prompt-a", ledgerRows: rows, now }), /exists/);
console.log("experiment: all tests passed");
