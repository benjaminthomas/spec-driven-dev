import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { humanMessages, spans, suggest, timesheetRows, appendTimesheet } from "../bin/timesheet.mjs";
import { claudeDirName } from "../bin/usage.mjs";

const T = (hhmm) => `2026-03-02T${hhmm}:00.000Z`;
const ms = (hhmm) => Date.parse(T(hhmm));
const user = (hhmm, content, extra = {}) => ({ type: "user", timestamp: T(hhmm), message: { content }, ...extra });

const recs = [
  user("09:00", "plain human string"),
  user("09:01", [{ type: "text", text: "text block human" }]),
  user("09:02", [{ type: "tool_result", content: "x" }]),
  user("09:03", "<system-reminder>hi</system-reminder>"),
  user("09:04", "<command-name>/foo</command-name>"),
  user("09:05", "meta", { isMeta: true }),
  user("09:06", "[Request interrupted by user]"),
  user("09:07", "side", { isSidechain: true }),
  user("09:08", "Caveat: the messages below were generated"),
  user("09:10", "summary of earlier work", { isCompactSummary: true }),
  user("09:11", "This session is being continued from a previous conversation that ran out of context."),
  user("09:12", [null, { type: "text", text: "null block ok" }]),
  { type: "assistant", timestamp: T("09:09"), message: { content: "agent" } },
];
assert.deepEqual(humanMessages(recs), [ms("09:00"), ms("09:01"), ms("09:12")]);

// 09:00, 09:20, 10:10, 11:30: gap 30 -> 3 spans; gap 60 -> 2 spans
const times = ["09:00", "09:20", "10:10", "11:30"].map(ms);
const g30 = spans(times, { gapMin: 30 });
assert.equal(g30.length, 3);
assert.equal(g30[0].start, ms("09:00") - 5 * 60000);
assert.equal(g30[0].end, ms("09:20"));
assert.equal(g30[0].messages, 2);
assert.equal(g30[1].end - g30[1].start, 5 * 60000);
const g60 = spans(times, { gapMin: 60 });
assert.equal(g60.length, 2);
assert.equal(g60[0].messages, 3);

const rows = timesheetRows(g30.slice(0, 1), "experiment");
assert.equal(rows[0], "| 2026-03-02 | 08:55–09:20 | experiment | (describe the work) | 0.4 | unconfirmed: from 2 messages |");

// appendTimesheet is append only
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ts-"));
appendTimesheet(tmp, rows);
const first = fs.readFileSync(path.join(tmp, "TIMESHEET.md"), "utf8");
assert.match(first, /## Suggested \d{4}-\d\d-\d\d \(unconfirmed\)/);
appendTimesheet(tmp, rows);
const second = fs.readFileSync(path.join(tmp, "TIMESHEET.md"), "utf8");
assert.ok(second.startsWith(first));
assert.ok(second.length > first.length);

// suggest: subagents, other projects and out-of-window messages are ignored
const base = fs.mkdtempSync(path.join(os.tmpdir(), "proj-"));
const exp = path.join(tmp, "exp");
const d = path.join(base, claudeDirName(exp));
fs.mkdirSync(path.join(d, "s1", "subagents"), { recursive: true });
fs.mkdirSync(path.join(base, "other-project"));
const w = (f, rs) => fs.writeFileSync(f, rs.map((r) => JSON.stringify(r)).join("\n") + "\n");
w(path.join(d, "s1.jsonl"), [user("09:00", "a"), user("09:20", "b"), user("10:10", "c"),
  { ...user("12:00", "after window"), timestamp: "2026-03-03T12:00:00.000Z" }]);
w(path.join(d, "s1", "subagents", "agent-1.jsonl"), [user("09:05", "agent typed")]);
w(path.join(base, "other-project", "x.jsonl"), [user("09:06", "elsewhere")]);
const r = suggest({ projectDirs: [exp], since: "2026-03-02", until: "2026-03-03", gapMin: 30, base });
assert.equal(r.gapRule.length, 2);
assert.equal(r.gapRule[0].messages, 2);
assert.equal(r.hourRule.length, 1);
assert.equal(r.hourRule[0].messages, 3);
assert.equal(r.totalHourH, (ms("10:10") - ms("09:00") + 5 * 60000) / 3600000);
assert.ok(r.totalGapH < r.totalHourH);
assert.throws(() => suggest({ projectDirs: [exp], since: "garbage", base }), /since/);
assert.throws(() => suggest({ projectDirs: [exp], until: "garbage", base }), /until/);
console.log("timesheet tests passed");

// per-span sources: two requested folders counted separately, an unrequested folder never read
{
  const b = fs.mkdtempSync(path.join(os.tmpdir(), "src-"));
  const A = path.join(b, "A"), B = path.join(b, "B"), C = path.join(b, "C");
  for (const [dir, rs] of [[A, [user("09:00", "a1"), user("09:10", "a2"), user("13:00", "a3")]], [B, [user("09:05", "b1")]], [C, [user("09:06", "c1")]]]) {
    fs.mkdirSync(path.join(b, claudeDirName(dir)), { recursive: true });
    w(path.join(b, claudeDirName(dir), "s.jsonl"), rs);
  }
  const x = suggest({ projectDirs: [A, B], since: "2026-03-02", until: "2026-03-03", base: b });
  assert.equal(x.gapRule.length, 2);
  assert.deepEqual(x.gapRule[0].sources, { [A]: 2, [B]: 1 });
  assert.deepEqual(x.gapRule[1].sources, { [A]: 1 });
  assert.equal(x.gapRule[0].messages, 3);
  assert.ok(!JSON.stringify(x).includes(C));
}
{
  // A zone-less time is UTC: the exclusive --until 09:20 leaves out the 09:20 message.
  const pd = fs.mkdtempSync(path.join(os.tmpdir(), "tz-")), cd = path.join(pd, "p");
  fs.mkdirSync(path.join(pd, claudeDirName(cd)), { recursive: true });
  fs.writeFileSync(path.join(pd, claudeDirName(cd), "s.jsonl"), [user("09:00", "a"), user("09:20", "b")].map((r) => JSON.stringify(r)).join("\n") + "\n");
  const n = (o) => suggest({ projectDirs: [cd], base: pd, gapMin: 30, ...o }).gapRule[0]?.messages;
  assert.equal(n({ since: "2026-03-02T09:00", until: "2026-03-02T09:20" }), 1);
  assert.equal(n({ since: "2026-03-02 09:00", until: "2026-03-02T09:21" }), 2);
}
console.log("timesheet source tests passed");
