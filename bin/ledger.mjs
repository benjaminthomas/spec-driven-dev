// Cost ledger for an experiments folder: one row per agent run, rebuilt from every <dir>/<run>/results.json.
import fs from "node:fs";
import path from "node:path";

const HEADER = ["run_dir", "model", "repo", "arm", "run", "status", "cost_usd", "input_tokens", "output_tokens", "turns", "experiment"];

// Arms are stored as spec strings ("A:off:opus") or as parsed objects ({ name, risk, model }); "tiered" means no pin.
function modelFor(meta, arm) {
  const specs = Array.isArray(meta.arms) ? meta.arms : [];
  const spec = specs.find((a) => (typeof a === "string" ? a.split(":")[0].trim() : a?.name) === arm);
  const pinned = typeof spec === "string" ? spec.split(":")[2]?.trim() : spec?.model;
  return pinned && pinned !== "tiered" ? pinned : String(meta.model || "");
}

const byKey = (k) => (a, b) => (a[k] > b[k]) - (a[k] < b[k]);

export function buildLedger(dir) {
  const rows = [], skipped = [];
  const runs = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  for (const run of runs) {
    const file = path.join(dir, run, "results.json");
    if (!fs.existsSync(file)) continue;
    let data = null;
    try { data = JSON.parse(fs.readFileSync(file, "utf8")); } catch { /* reported below */ }
    if (!data || !Array.isArray(data.results) || data.results.some((r) => !r || typeof r !== "object")) { skipped.push(file); continue; }
    const meta = data.meta && typeof data.meta === "object" ? data.meta : {};
    const repo = path.basename(String(meta.repo || ""));
    for (const r of data.results) {
      const m = r.metrics || {};
      rows.push({
        run_dir: run, model: modelFor(meta, r.arm), repo, arm: String(r.arm ?? ""), run: r.run,
        status: m.error ? "failed" : "ok", cost_usd: Number(m.cost_usd) || 0, input_tokens: Number(m.input_tokens) || 0,
        output_tokens: Number(m.output_tokens) || 0, turns: Number(m.turns) || 0, experiment: String(meta.experiment ?? ""),
      });
    }
  }
  rows.sort((a, b) => byKey("run_dir")(a, b) || byKey("arm")(a, b) || byKey("run")(a, b));
  return { rows, skipped };
}

export const ledgerTsv = (rows) =>
  [HEADER.join("\t"), ...rows.map((r) => HEADER.map((k) => r[k]).join("\t"))].join("\n") + "\n";

export function ledgerTotals(rows) {
  const t = { rows: rows.length, ok: 0, failed: 0, cost: 0, byModel: {}, byDay: {} };
  for (const r of rows) {
    const ok = r.status === "ok";
    const day = (/(\d{4}-\d{2}-\d{2})T/.exec(r.run_dir) || [])[1] || "unknown";
    const model = r.model || "unknown";
    t[ok ? "ok" : "failed"]++;
    t.cost += r.cost_usd;
    t.byModel[model] = (t.byModel[model] || 0) + r.cost_usd;
    const d = t.byDay[day] || (t.byDay[day] = { runs: 0, ok: 0, cost: 0 });
    d.runs++; if (ok) d.ok++;
    d.cost += r.cost_usd;
  }
  return t;
}

export function writeLedger(dir) {
  const { rows, skipped } = buildLedger(dir);
  const file = path.join(dir, "cost-ledger.tsv");
  fs.writeFileSync(file, ledgerTsv(rows));
  return { path: file, totals: { ...ledgerTotals(rows), skipped } };
}
