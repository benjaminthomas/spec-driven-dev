// Self-check for bin/ledger.mjs: builds fake run folders in a temp dir. Run: node scripts/test-ledger.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildLedger, ledgerTsv, ledgerTotals, writeLedger } from "../bin/ledger.mjs";

const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "ledger-test-")));
const write = (rel, data) => {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), typeof data === "string" ? data : JSON.stringify(data));
};
const metrics = (o) => ({ cost_usd: 0, input_tokens: 0, output_tokens: 0, turns: 0, error: "", ...o });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

// Run A: string arm specs (pinned "A:off:opus", tiered "B:on:tiered"), one failed result, and a re-measure copy that must be ignored.
const runA = "risk-eval-2026-11-12T10-00-00Z";
write(`${runA}/results.json`, { meta: { repo: "/work/demo-repo", model: "sonnet", arms: ["A:off:opus", "B:on:tiered"] }, results: [
  { ticket: 0, arm: "A", run: 1, exit: 0, metrics: metrics({ cost_usd: 1.2, input_tokens: 100, output_tokens: 10, turns: 5 }) },
  { ticket: 0, arm: "B", run: 1, exit: 1, metrics: metrics({ cost_usd: 0.3, input_tokens: 50, output_tokens: 5, turns: 2, error: "exit 1" }) },
  { ticket: 1, arm: "A", run: 1, exit: 0, metrics: metrics({ cost_usd: 0.5, input_tokens: 40, output_tokens: 4, turns: 3 }) },
] });
write(`${runA}/results-v2.json`, { meta: { model: "sonnet" }, results: [{ ticket: 0, arm: "A", run: 9, exit: 0, metrics: metrics({ cost_usd: 99 }) }] });

// Run B: object arm specs, as risk-eval stores its parsed arms in results.json.
const runB = "risk-eval-2026-11-13T09-30-00Z";
write(`${runB}/results.json`, { meta: { experiment: "alpha", repo: "/work/demo-repo", model: "sonnet", arms: [{ name: "on", risk: true, model: null }, { name: "off", risk: false, model: "opus" }] }, results: [
  { ticket: 0, arm: "on", run: 1, exit: 0, metrics: metrics({ cost_usd: 0.4, input_tokens: 60, output_tokens: 6, turns: 4 }) },
  { ticket: 0, arm: "off", run: 1, exit: 0, metrics: metrics({ cost_usd: 0.6, input_tokens: 70, output_tokens: 7, turns: 4 }) },
] });

// Malformed file: reported in skipped, not fatal.
const bad = path.join(dir, "misc-run", "results.json");
write("misc-run/results.json", "{ not json");

// buildLedger: row count, models per arm, status, sort order, skipped list.
const { rows, skipped } = buildLedger(dir);
assert.equal(rows.length, 5);
assert.deepEqual(skipped, [bad]);
assert.deepEqual(rows.map((r) => `${r.arm}:${r.model}:${r.status}:${r.cost_usd}`), [
  "A:opus:ok:1.2", "A:opus:ok:0.5", "B:sonnet:failed:0.3", "off:opus:ok:0.6", "on:sonnet:ok:0.4",
]);
assert.ok(rows.every((r) => r.repo === "demo-repo"));
assert.deepEqual(rows.map((r) => r.experiment), ["", "", "", "alpha", "alpha"]);

// ledgerTotals: counts, sums by model and by day.
const t = ledgerTotals(rows);
assert.equal(t.rows, 5);
assert.equal(t.ok, 4);
assert.equal(t.failed, 1);
near(t.cost, 3.0);
near(t.byModel.opus, 2.3);
near(t.byModel.sonnet, 0.7);
assert.deepEqual(Object.keys(t.byDay).sort(), ["2026-11-12", "2026-11-13"]);
assert.equal(t.byDay["2026-11-12"].runs, 3);
assert.equal(t.byDay["2026-11-12"].ok, 2);
near(t.byDay["2026-11-12"].cost, 2.0);
assert.equal(t.byDay["2026-11-13"].runs, 2);
assert.equal(t.byDay["2026-11-13"].ok, 2);
near(t.byDay["2026-11-13"].cost, 1.0);

// writeLedger: file content matches ledgerTsv, twice gives identical bytes, skipped reaches totals.
const first = writeLedger(dir);
assert.equal(first.path, path.join(dir, "cost-ledger.tsv"));
const bytes1 = fs.readFileSync(first.path, "utf8");
assert.equal(bytes1, ledgerTsv(rows));
const second = writeLedger(dir);
assert.equal(fs.readFileSync(second.path, "utf8"), bytes1);
assert.deepEqual(second.totals.skipped, [bad]);
const lines = bytes1.trimEnd().split("\n");
assert.equal(lines.length, 6);
assert.equal(lines[0], "run_dir\tmodel\trepo\tarm\trun\tstatus\tcost_usd\tinput_tokens\toutput_tokens\tturns\texperiment");
assert.equal(lines[1], [runA, "opus", "demo-repo", "A", 1, "ok", 1.2, 100, 10, 5, ""].join("\t"));

// string and missing metrics are coerced
write("coerce-2026-11-14T08-00-00Z/results.json", { meta: {}, results: [{ ticket: 0, run: 1, exit: 0, metrics: { cost_usd: "1.5", turns: "x" } }] });
const cr = buildLedger(dir).rows.find((r) => r.run_dir.startsWith("coerce"));
assert.deepEqual([cr.cost_usd, cr.turns, cr.input_tokens, cr.arm], [1.5, 0, 0, ""]);

fs.rmSync(dir, { recursive: true, force: true });
console.log("✓ test-ledger: all checks passed");
