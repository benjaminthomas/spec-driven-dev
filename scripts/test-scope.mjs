// Self-check for bin/scope.mjs: temp dirs, no config on disk. Run: node scripts/test-scope.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { scopeOf } from "../bin/scope.mjs";

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "scope-test-")));
const mk = (rel) => { fs.mkdirSync(path.join(tmp, rel), { recursive: true }); return path.join(tmp, rel); };
const one = (p, cfg) => scopeOf([p], cfg)[0];

// single
const s = mk("single"); mk("other"); mk("single/specs");
const sc = { layout: "single", root: s, specsDir: "specs", cwd: s };
assert.deepEqual(one("src/a.js", sc), { path: "src/a.js", in: true, repo: "single" });
assert.equal(one(path.join(tmp, "other/x"), sc).in, false);
assert.equal(one("specs/x.md", sc).reason, "specs folder");
assert.equal(one("../other/x", sc).in, false);
assert.deepEqual(scopeOf(["b", "../z", "a"], sc).map((r) => r.path), ["b", "../z", "a"]);
assert.equal(one('"src/q.js"', sc).in, true); // quotes stripped
assert.deepEqual(one("", sc), { path: "", in: false, reason: "empty path" });
assert.deepEqual(one("   ", sc), { path: "   ", in: false, reason: "empty path" });

// monorepo
const m = mk("mono"); mk("mono/apps/web"); mk("mono/packages/core"); mk("mono/apps/admin");
const mc = { layout: "monorepo", root: m, repos: [{ path: "apps/web" }, { path: "packages/core" }], specsDir: "specs", cwd: m };
assert.equal(one("apps/web/src/a.ts", mc).repo, "apps/web");
assert.deepEqual(one("package.json", mc), { path: "package.json", in: true, repo: "(workspace root)" });
assert.deepEqual(one("apps/admin/x.ts", mc), { path: "apps/admin/x.ts", in: false, reason: "not in a listed package" });
assert.equal(one("deep/dir/x.ts", mc).in, false); // only files directly in root count

// multi-repo with a fake home
const w = mk("ws"); mk("ws/api/src"); mk("ws/shop"); const home = mk("home"); mk("home/elsewhere/web");
const wc = { layout: "multi-repo", root: w, repos: [{ path: "api" }, { path: "~/elsewhere/web" }], specsDir: "specs", home, cwd: w };
assert.equal(one("api/src/a.js", wc).repo, "api");
assert.equal(one("src/a.js", { ...wc, cwd: path.join(w, "api") }).repo, "api");
assert.equal(one(path.join(home, "elsewhere/web/x.js"), wc).repo, "web");
assert.equal(one("~/elsewhere/web/y.js", wc).repo, "web");
assert.equal(one("shop/x.js", wc).in, false);
assert.equal(one("shop/x.js", wc).reason, "not in configured repo");

// not-yet-existing file in repo; symlink out of repo judged by target
assert.equal(one("api/new/dir/file.js", wc).in, true);
fs.symlinkSync(path.join(w, "shop"), path.join(w, "api/link"));
assert.equal(one("api/link/x.js", wc).in, false);

fs.rmSync(tmp, { recursive: true, force: true });
console.log("scope: ok");
