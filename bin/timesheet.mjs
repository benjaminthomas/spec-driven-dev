// Suggested work spans from the person's own typed messages in Claude Code's session files.
// Only human-typed messages count: never agent, tool, subagent or system records. Suggestions are always unconfirmed.
// shortcut: Claude Code only. Codex and OpenCode keep session files too; add readers when we can test them.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { claudeDirName, readJsonl } from "./usage.mjs";

const MIN = 60000;

// Timestamps (ms, sorted) of messages a person typed in one main session file.
export function humanMessages(records) {
  const out = [];
  for (const rec of records) {
    if (rec.type !== "user" || rec.isMeta || rec.isSidechain || rec.isCompactSummary) continue;
    const c = rec.message?.content;
    let text;
    if (typeof c === "string") text = c;
    else if (Array.isArray(c) && !c.some((b) => b?.type === "tool_result")) text = c.filter((b) => b?.type === "text").map((b) => b.text).join("\n");
    else continue;
    const t = text.trimStart();
    if (!t || t.startsWith("<") || t.startsWith("[Request interrupted") || t.startsWith("Caveat:") || t.startsWith("This session is being continued from a previous conversation")) continue;
    const ts = Date.parse(rec.timestamp);
    if (!Number.isNaN(ts)) out.push(ts);
  }
  return out.sort((a, b) => a - b);
}

// Messages closer than gapMin share a span; a span starts leadMin before its first message and ends at its last.
export function spans(times, { gapMin = 30, leadMin = 5 } = {}) {
  const out = [];
  let cur = null;
  for (const t of [...times].sort((a, b) => a - b)) {
    if (cur && t - cur.last < gapMin * MIN) { cur.last = t; cur.messages++; }
    else { cur = { start: t - leadMin * MIN, last: t, messages: 1 }; out.push(cur); }
  }
  return out.map((s) => ({ start: s.start, end: s.last, messages: s.messages }));
}

const hours = (list) => list.reduce((n, s) => n + (s.end - s.start), 0) / (60 * MIN);

export function suggest({ projectDirs, since, until, gapMin = 30, base = path.join(os.homedir(), ".claude", "projects") }) {
  const labels = new Map(projectDirs.map((d) => [claudeDirName(path.resolve(d)), path.resolve(d)]));
  const names = new Set(labels.keys());
  // A time with no zone is read as UTC, not the machine's local time.
  const utc = (s) => (s && /[T ]\d\d:\d\d/.test(s) && !/(Z|[+-]\d\d:?\d\d)$/i.test(s) ? `${s.replace(" ", "T")}Z` : s);
  since = utc(since); until = utc(until);
  const lo = since ? Date.parse(since) : -Infinity, hi = until ? Date.parse(until) : Infinity;
  if (Number.isNaN(lo)) throw new Error(`Invalid since date "${since}"`);
  if (Number.isNaN(hi)) throw new Error(`Invalid until date "${until}"`);
  const items = [];
  let dirs = [];
  try { dirs = fs.readdirSync(base).filter((n) => names.has(n)); } catch {}
  for (const n of dirs) {
    let files = [];
    try { files = fs.readdirSync(path.join(base, n)).filter((f) => f.endsWith(".jsonl")); } catch { continue; }
    for (const f of files) {
      let recs = [];
      try { recs = readJsonl(path.join(base, n, f)); } catch { continue; }
      for (const t of humanMessages(recs)) if (t >= lo && t < hi) items.push({ t, src: labels.get(n) });
    }
  }
  const times = items.map((i) => i.t);
  // Spans are disjoint and ordered, so each message belongs to the first span whose last message is at or after it.
  const withSources = (list) => { const sorted = [...items].sort((a, b) => a.t - b.t); let k = 0; return list.map((s) => { const sources = {}; for (; k < sorted.length && sorted[k].t <= s.end; k++) sources[sorted[k].src] = (sources[sorted[k].src] || 0) + 1; return { ...s, sources }; }); };
  const gapRule = withSources(spans(times, { gapMin })), hourRule = withSources(spans(times, { gapMin: 60 }));
  return { gapRule, hourRule, totalGapH: hours(gapRule), totalHourH: hours(hourRule) };
}

const iso = (ms) => new Date(ms).toISOString();

export const timesheetRows = (list, category = "experiment") =>
  list.map((s) => `| ${iso(s.start).slice(0, 10)} | ${iso(s.start).slice(11, 16)}–${iso(s.end).slice(11, 16)} | ${category} | (describe the work) | ${((s.end - s.start) / (60 * MIN)).toFixed(1)} | unconfirmed: from ${s.messages} messages |`);

// Append only: existing content is never touched.
export function appendTimesheet(dir, rows) {
  const file = path.join(dir, "TIMESHEET.md");
  fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(file)) fs.writeFileSync(file, "# Timesheet\n\nHours people spent. Suggested rows stay unconfirmed until a person confirms them.\n");
  const head = "| Date | Time (UTC) | Category | Work | Hours | Note |\n|---|---|---|---|---|---|";
  fs.appendFileSync(file, `\n## Suggested ${iso(Date.now()).slice(0, 10)} (unconfirmed)\n\n${head}\n${rows.join("\n")}\n`);
}
