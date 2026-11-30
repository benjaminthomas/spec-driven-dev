// Self-check for bin/escapes.mjs on a throwaway git repo. Run: node scripts/test-escapes.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { traceFixes, escapesText } from "../bin/escapes.mjs";

const CLI = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "bin", "cli.mjs");
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "escapes-test-")));
let day = 0;
const git = (...a) => execFileSync("git", a, { cwd: tmp, stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const write = (f, t) => { fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true }); fs.writeFileSync(path.join(tmp, f), t); };
const lines = (f) => fs.readFileSync(path.join(tmp, f), "utf8").split("\n");
const edit = (f, fn) => { const l = lines(f); fn(l); write(f, l.join("\n")); };
const commit = (msg) => {
  const d = `2026-11-${String(10 + ++day).padStart(2, "0")}T12:00:00Z`;
  git("add", "-A");
  execFileSync("git", ["commit", "-q", "-m", msg], { cwd: tmp, env: { ...process.env, GIT_AUTHOR_DATE: d, GIT_COMMITTER_DATE: d } });
  return git("rev-parse", "HEAD");
};

git("init", "-q"); git("config", "user.name", "Test"); git("config", "user.email", "t@example.com");
write("src/a.js", "a1\na2\na3\na4\na5\n");
write("src/b.js", "b1\nb2\nb3\n");
const c1 = commit("chore: init");
edit("src/a.js", (l) => { l[2] = "a3 bug"; });
const c2 = commit("feat(alpha): add discount");
edit("src/b.js", (l) => { l[1] = "b2 beta"; });
const c3 = commit("feat: beta thing");
edit("src/a.js", (l) => { l[4] = "a5 gamma"; });
const c4 = commit("feat: gamma");
const s = (c) => c.slice(0, 7);
for (const f of ["alpha", "beta", "gamma"]) write(`specs/${f}/README.md`, `# ${f}\n`);
write("specs/beta/log.md", `- shipped ${s(c3)}\n`);
write("specs/gamma/review.md", `**Reviewed:** ${s(c3)}...${s(c4)}\n`);
edit("src/a.js", (l) => { l[2] = "a3 fixed"; l[4] = "a5 fixed"; l.splice(1, 0, "inserted"); });
write("src/new.js", "new\n");
edit("src/b.js", (l) => { l[0] = "  b1  "; }); // whitespace only
const fix = commit("fix: rounding");

const one = (res, sha) => res.fixes[0].introduced_by.find((c) => c.sha === sha);
let r = traceFixes(tmp, [s(fix)], { specsDir: path.join(tmp, "specs") });
assert.equal(r.fixes[0].sha, fix);
assert.deepEqual(r.fixes[0].introduced_by.map((c) => c.sha).sort(), [c1, c2, c4].sort());
assert.equal(one(r, c3), undefined);
assert.deepEqual(one(r, c2).spec, { feature: "alpha", how: "subject" });
assert.deepEqual(one(r, c4).spec, { feature: "gamma", how: "reviewed-range" });
assert.equal(one(r, c1).spec, null);
assert.equal(one(r, c1).adjacent, 1);
assert.equal(one(r, c2).adjacent, 0);
assert.ok(!r.fixes[0].files.some((f) => f.path === "src/new.js" || f.path === "src/b.js"));
assert.ok(!/author|email/i.test(JSON.stringify(r)));

// named beats subject
write("specs/beta/log.md", `- shipped ${s(c3)} and ${s(c2)}\n`);
r = traceFixes(tmp, [fix], { specsDir: path.join(tmp, "specs") });
assert.deepEqual(one(r, c2).spec, { feature: "beta", how: "named" });

// missing specs folder
r = traceFixes(tmp, [fix], { specsDir: path.join(tmp, "nope") });
assert.ok(r.fixes[0].introduced_by.every((c) => c.spec === null));

// errors
assert.throws(() => traceFixes(tmp, ["deadbeef0"]), /deadbeef0/);
assert.throws(() => traceFixes(tmp, [c1]), /has no parent/);

// odd paths, rename, deletion, merge: each fix is its own commit so one failure does not hide the others
const only = (f, sha) => { const x = traceFixes(tmp, [f]).fixes[0]; assert.equal(x.skipped, undefined); assert.deepEqual(x.introduced_by.map((c) => c.sha), [sha]); return x; };
write("my dir/f g.js", "s1\ns2\ns3\n");
write("q\"x.js", "q1\nq2\n");
write("old.js", "o1\no2\no3\n");
write("gone.js", "g1\ng2\n");
write("m.js", "m1\nm2\nm3\n");
const p1 = commit("feat: odd files");
git("mv", "old.js", "moved.js");
commit("refactor: rename");
edit("my dir/f g.js", (l) => { l[1] = "s2 fixed"; });
const fSpace = commit("fix: space");
edit("q\"x.js", (l) => { l[0] = "q1 fixed"; });
const fQuote = commit("fix: quote");
edit("moved.js", (l) => { l[1] = "o2 fixed"; });
const fRename = commit("fix: renamed copy");
fs.rmSync(path.join(tmp, "gone.js"));
const fDelete = commit("fix: delete");
assert.deepEqual(only(fSpace, p1).files.map((f) => f.path), ["my dir/f g.js"]);
assert.deepEqual(only(fQuote, p1).files.map((f) => f.path), ['q"x.js']);
assert.deepEqual(only(fRename, p1).files.map((f) => [f.old_path, f.path]), [["moved.js", "moved.js"]]);
assert.equal(only(fDelete, p1).files[0].status, "D");
const mainBr = git("rev-parse", "--abbrev-ref", "HEAD");
git("checkout", "-q", "-b", "side");
edit("m.js", (l) => { l[2] = "m3 fixed"; });
commit("fix: on side");
git("checkout", "-q", mainBr);
write("other.js", "x\n");
commit("chore: diverge");
git("merge", "-q", "--no-ff", "-m", "merge side", "side");
only(git("rev-parse", "HEAD"), p1);

// a removed "-- " line (SQL comment) shows up in the diff as "--- ..." and must stay content
write("q.sql", "-- old comment\nselect 1;\nselect 2;\n");
const sq = commit("feat: sql");
edit("q.sql", (l) => { l.splice(0, 1); l[1] = "select 2 fixed;"; });
const fSql = commit("fix: sql");
const xs = only(fSql, sq);
assert.deepEqual(xs.files.map((f) => [f.path, f.old_path, f.lines]), [["q.sql", "q.sql", 2]]);

// rename plus edit in one commit, then a fix: blame still reaches the commit before the rename
write("r.js", Array.from({ length: 10 }, (_, i) => `r${i}`).join("\n") + "\n");
const pr = commit("feat: r");
git("mv", "r.js", "r2.js");
edit("r2.js", (l) => { l[0] = "r0 edited"; });
commit("refactor: rename and edit");
edit("r2.js", (l) => { l[5] = "r5 fixed"; });
only(commit("fix: r2"), pr);

// a file blame cannot handle (submodule bump) is skipped; the normal edit still traces
fs.mkdirSync(path.join(tmp, "sub"));
git("update-index", "--add", "--cacheinfo", `160000,${c1},sub`);
commit("chore: add sub");
git("update-index", "--cacheinfo", `160000,${c2},sub`);
edit("src/a.js", (l) => { l[0] = "a1 sub-fix"; });
const fSub = commit("fix: bump sub and edit");
const xsub = traceFixes(tmp, [fSub]).fixes[0];
assert.equal(xsub.skipped.length, 1);
assert.equal(xsub.skipped[0].path, "sub");
assert.deepEqual(xsub.introduced_by.map((c) => c.sha), [c1]);
assert.match(escapesText({ fixes: [xsub] }), /skipped/);
assert.ok(!/no earlier commits/.test(escapesText({ fixes: [{ ...xsub, introduced_by: [] }] })));
assert.throws(() => traceFixes(tmp, ["--output=x"]), /Not a commit/);

// end to end through the CLI, in a folder with no .spec-driven.yml
const out = JSON.parse(execFileSync("node", [CLI, "escapes", fix, "--json", `--repo=${tmp}`], { cwd: os.tmpdir() }).toString());
assert.equal(out.fixes[0].sha, fix);
// --repo from another folder: the specs folder is the repo's own, not the current folder's
assert.equal(out.fixes[0].introduced_by.find((c) => c.sha === c2).spec?.feature, "beta");
assert.throws(() => execFileSync("node", [CLI, "escapes"], { cwd: tmp, stdio: "pipe" }), /Use: spec-driven-dev escapes/);
// fixtures: diff.noprefix, --repo=<subfolder>, workspace config above the repo, bad --repo, astral path
const tmp2 = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "escapes-test2-")));
const g2 = (...a) => execFileSync("git", a, { cwd: tmp2, stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const put2 = (f, t) => { fs.mkdirSync(path.dirname(path.join(tmp2, f)), { recursive: true }); fs.writeFileSync(path.join(tmp2, f), t); };
const com2 = (m) => { g2("add", "-A"); g2("commit", "-q", "-m", m); return g2("rev-parse", "HEAD"); };
g2("init", "-q"); g2("config", "user.name", "T"); g2("config", "user.email", "t@example.com"); g2("config", "diff.noprefix", "true");
put2("sub/f.txt", "x1\nx2\nx3\n"); put2('q"\u{1F600}.txt', "e1\ne2\n");
const i1 = com2("feat: intro");
put2("sub/f.txt", "x1\nx2 fixed\nx3\n"); put2('q"\u{1F600}.txt', "e1\ne2 fixed\n");
const f2 = com2("fix: x");
let t2 = traceFixes(tmp2, [f2]).fixes[0];
assert.deepEqual(t2.introduced_by.map((c) => c.sha), [i1]);
assert.deepEqual(t2.files.map((f) => f.path).sort(), ['q"\u{1F600}.txt', "sub/f.txt"]);
assert.equal(t2.skipped, undefined);
t2 = traceFixes(path.join(tmp2, "sub"), [f2]).fixes[0];
assert.deepEqual(t2.introduced_by.map((c) => c.sha), [i1]);
assert.throws(() => traceFixes(path.join(tmp2, "nope"), [f2]), /No such folder: .*nope/);
// workspace folder (not a repo) with the config, member repo beneath it
const ws = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "escapes-ws-")));
fs.mkdirSync(path.join(ws, "specs", "feat1"), { recursive: true });
fs.writeFileSync(path.join(ws, "specs", "feat1", "README.md"), "# feat1\n");
fs.writeFileSync(path.join(ws, "specs", "feat1", "log.md"), `- shipped ${i1.slice(0, 7)}\n`);
fs.renameSync(tmp2, path.join(ws, "member"));
fs.writeFileSync(path.join(ws, ".spec-driven.yml"), "layout: multi-repo\nrepos:\n  - member\nspecs_dir: specs\n");
const w = JSON.parse(execFileSync("node", [CLI, "escapes", f2, "--json"], { cwd: path.join(ws, "member") }).toString());
assert.equal(w.fixes[0].introduced_by[0].spec?.feature, "feat1");
assert.throws(() => execFileSync("node", [CLI, "escapes", f2, "--repo=" + path.join(ws, "nope")], { cwd: ws, stdio: "pipe" }), /No such folder/);
console.log("escapes: ok");
