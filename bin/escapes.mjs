// Traces a bug fix to the commits that introduced the lines it changed, and to the spec that shipped each. Git only; never reads author data.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const git = (repo, argv) => execFileSync("git", ["-c", "core.quotepath=off", ...argv], { cwd: repo, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }).toString();
const ok = (repo, argv) => { try { git(repo, argv); return true; } catch { return false; } };
const day = (t) => new Date(Number(t) * 1000).toISOString().slice(0, 10);
const resolve = (repo, rev) => { try { return git(repo, ["rev-parse", "--verify", `${rev}^{commit}`]).trim(); } catch { return ""; } };

// A path from a diff header: git C-quotes names with `"`, `\\` or control bytes, and appends a TAB after names with spaces.
function unquote(p) {
  p = p.replace(/\t$/, "");
  if (!p.startsWith('"') || !p.endsWith('"') || p.length < 2) return p;
  const bytes = [];
  const esc = { t: 9, n: 10, r: 13, a: 7, b: 8, f: 12, v: 11, '"': 34, "\\": 92 };
  const inner = p.slice(1, -1);
  const chars = [...inner]; // by code point, so astral characters stay whole
  for (let i = 0; i < chars.length; i++) {
    const m = chars[i] === "\\" && /^[0-7]{3}/.exec(chars.slice(i + 1, i + 4).join(""));
    if (m) { bytes.push(parseInt(m[0], 8)); i += 3; }
    else if (chars[i] === "\\" && chars[i + 1] in esc) bytes.push(esc[chars[++i]]);
    else bytes.push(...Buffer.from(chars[i]));
  }
  return Buffer.from(bytes).toString("utf8");
}

// Changed files of a fix with the old-side line ranges to blame. Added files are skipped (no history).
function changedRanges(repo, parent, sha) {
  const out = git(repo, ["diff", "-U0", "--no-color", "--src-prefix=a/", "--dst-prefix=b/", "--no-ext-diff", "--no-textconv", "-w", "--find-renames", parent, sha]);
  const files = []; let f = null;
  for (const line of out.split("\n")) {
    if (line.startsWith("diff --git ")) { f = { status: "M", old_path: "", path: "", ranges: [] }; files.push(f); }
    else if (!f || (f.hunk && !line.startsWith("@@"))) continue; // inside a hunk every line is content, even "--- x"
    else if (line.startsWith("new file mode")) f.status = "A";
    else if (line.startsWith("deleted file mode")) f.status = "D";
    else if (line.startsWith("rename from ")) { f.status = "R"; f.old_path = unquote(line.slice(12)); }
    else if (line.startsWith("rename to ")) f.path = unquote(line.slice(10));
    else if (line.startsWith("--- ")) { const p = unquote(line.slice(4)); if (p !== "/dev/null" && !f.old_path) f.old_path = p.slice(2); }
    else if (line.startsWith("+++ ")) { const p = unquote(line.slice(4)); if (p !== "/dev/null" && !f.path) f.path = p.slice(2); }
    else {
      const m = /^@@ -(\d+)(?:,(\d+))? \+/.exec(line);
      if (m) { f.hunk = true; const a = +m[1], b = m[2] === undefined ? 1 : +m[2]; if (b > 0) f.ranges.push([a, a + b - 1, false]); else if (a >= 1) f.ranges.push([a, a, true]); }
    }
  }
  for (const x of files) if (x.status === "D") x.path = x.old_path;
  return files.filter((x) => x.status !== "A" && x.old_path);
}

// Spec folders that have a README.md, with the text of the files that can name a commit.
function loadSpecs(specsDir) {
  let names = [];
  try { names = fs.readdirSync(specsDir).sort(); } catch { return []; }
  return names.filter((n) => fs.existsSync(path.join(specsDir, n, "README.md"))).map((n) => {
    const rd = (f) => { try { return fs.readFileSync(path.join(specsDir, n, f), "utf8"); } catch { return ""; } };
    const text = ["README.md", "log.md", "review.md", "verification-report.md", "walkthrough.md"].map(rd).join("\n");
    return { feature: n, text, review: rd("review.md") };
  });
}

function matchSpec(repo, specs, c) {
  for (const s of specs) {
    const toks = s.text.replace(/[0-9a-f]{7,40}\.{2,3}[0-9a-f]{7,40}/g, " ").match(/\b[0-9a-f]{7,40}\b/g) || [];
    if (toks.some((t) => c.sha.startsWith(t))) return { feature: s.feature, how: "named" };
  }
  for (const s of specs) if (c.subject.includes(`(${s.feature})`)) return { feature: s.feature, how: "subject" };
  for (const s of specs) {
    for (const [x, y] of s.ranges) {
      if (ok(repo, ["merge-base", "--is-ancestor", c.sha, y]) && !ok(repo, ["merge-base", "--is-ancestor", c.sha, x])) return { feature: s.feature, how: "reviewed-range" };
    }
  }
  return null;
}

export function traceFixes(repo, shas, { specsDir } = {}) {
  if (!fs.existsSync(repo)) throw new Error(`No such folder: ${repo}`);
  try { repo = git(repo, ["rev-parse", "--show-toplevel"]).trim() || repo; } catch { /* not a repo: later calls report it */ }
  const specs = loadSpecs(specsDir ?? path.join(repo, "specs"));
  for (const s of specs) { // resolve each reviewed range once, not per commit
    s.ranges = [...s.review.matchAll(/\b([0-9a-f]{7,40})\.{2,3}([0-9a-f]{7,40})\b/g)].map((m) => [resolve(repo, m[1]), resolve(repo, m[2])]).filter(([x, y]) => x && y);
  }
  const fixes = shas.map((input) => {
    if (input.startsWith("-")) throw new Error(`Not a commit: ${input}`);
    const sha = resolve(repo, input);
    if (!sha) throw new Error(`Not a commit: ${input}`);
    const parent = resolve(repo, `${sha}^1`);
    if (!parent) throw new Error(`Commit ${input} has no parent`);
    const marks = new Map(); // "file\0line" -> { sha, adj, file }; a changed line beats an adjacent mark
    const meta = new Map();  // commit sha -> { subject, time }
    const files = [], skipped = [];
    for (const f of changedRanges(repo, parent, sha)) {
      try {
        const inRange = (n) => f.ranges.filter(([s, e]) => n >= s && n <= e);
        let cur = null;
        const L = f.ranges.flatMap(([s, e]) => ["-L", `${s},${e}`]);
        for (const line of git(repo, ["blame", "-w", "--porcelain", ...L, parent, "--", f.old_path]).split("\n")) {
          const h = /^([0-9a-f]{40}) \d+ (\d+)/.exec(line);
          if (h) {
            cur = { sha: h[1] };
            if (!meta.has(cur.sha)) meta.set(cur.sha, {});
            const adj = inRange(+h[2]).every((r) => r[2]);
            const k = `${f.old_path}\0${h[2]}`;
            if (!marks.get(k) || marks.get(k).adj) marks.set(k, { sha: cur.sha, adj, file: f.old_path });
          } else if (cur && line.startsWith("summary ")) meta.get(cur.sha).subject = line.slice(8);
          else if (cur && line.startsWith("committer-time ")) meta.get(cur.sha).time = line.slice(15);
        }
      } catch (err) {
        for (const [k, v] of marks) if (v.file === f.old_path) marks.delete(k);
        skipped.push({ path: f.path, reason: String(err.stderr || err.message).trim().split("\n")[0] });
        continue;
      }
      const mine = [...marks.values()].filter((v) => v.file === f.old_path);
      files.push({ path: f.path, old_path: f.old_path, status: f.status, lines: mine.length, adjacent: mine.filter((v) => v.adj).length });
    }
    const by = new Map();
    for (const v of marks.values()) {
      const c = by.get(v.sha) || { sha: v.sha, short: v.sha.slice(0, 7), subject: meta.get(v.sha).subject, date: day(meta.get(v.sha).time), lines: 0, adjacent: 0, files: [] };
      c.lines++; if (v.adj) c.adjacent++;
      const p = files.find((x) => x.old_path === v.file).path;
      if (!c.files.includes(p)) c.files.push(p);
      by.set(v.sha, c);
    }
    const introduced_by = [...by.values()].sort((a, b) => b.lines - a.lines || (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    for (const c of introduced_by) c.spec = matchSpec(repo, specs, c);
    const info = git(repo, ["show", "-s", "--format=%ct%n%s", sha]).split("\n");
    return { sha, short: sha.slice(0, 7), subject: info[1], date: day(info[0]), files, ...(skipped.length && { skipped }), introduced_by };
  });
  return { repo, specs_dir: specsDir ?? path.join(repo, "specs"), fixes };
}

export function escapesText(res) {
  const out = [];
  for (const f of res.fixes) {
    out.push(`fix ${f.short} ${f.date} ${f.subject}`);
    for (const c of f.introduced_by) {
      const n = `${c.lines} line${c.lines === 1 ? "" : "s"}${c.adjacent ? ` (${c.adjacent} adjacent)` : ""}`;
      out.push(`  ${c.short} ${c.date} ${c.subject}   ${n} ${c.files.join(",")}   spec: ${c.spec ? `${c.spec.feature} (${c.spec.how})` : "—"}`);
    }
    for (const x of f.skipped || []) out.push(`  skipped ${x.path}: ${x.reason}`);
    if (!f.introduced_by.length && !(f.skipped || []).length) out.push("  (no earlier commits found for the changed lines)");
  }
  return out.join("\n");
}
