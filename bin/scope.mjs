// Decides whether a path is inside the repos/packages configured in .spec-driven.yml. Pure: no config on disk needed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// realpath, or for a path that doesn't exist yet: the nearest existing parent's realpath plus the rest.
function real(p) {
  const rest = [];
  for (let q = p; ; q = path.dirname(q)) {
    try { return path.join(fs.realpathSync(q), ...rest.reverse()); } catch { /* keep climbing */ }
    if (path.dirname(q) === q) return p;
    rest.push(path.basename(q));
  }
}
const inside = (p, dir) => p === dir || p.startsWith(dir + path.sep);

export function scopeOf(paths, { layout, root, repos = [], specsDir = "specs", cwd = root, home = os.homedir() }) {
  const expand = (p) => p.replace(/^~(?=$|[\\/])/, home);
  const rootR = real(root);
  const roots = layout === "single" ? [{ name: path.basename(rootR), dir: rootR }]
    : repos.map((r) => ({ name: layout === "multi-repo" ? path.basename(String(r.path)) : String(r.path), dir: real(path.resolve(root, expand(String(r.path)))) }));
  const specs = real(path.resolve(root, expand(specsDir)));
  const hit = (p) => roots.filter((r) => inside(p, r.dir)).sort((a, b) => b.dir.length - a.dir.length)[0]
    || (layout === "monorepo" && path.dirname(p) === rootR ? { name: "(workspace root)" } : null);
  return paths.map((input) => {
    const clean = String(input).trim().replace(/^(["'])(.*)\1$/, "$2").trim();
    if (!clean) return { path: input, in: false, reason: "empty path" }; // else it resolves to cwd and comes back in
    const p = real(path.resolve(cwd, expand(clean)));
    if (inside(p, specs)) return { path: input, in: false, reason: "specs folder" };
    let r = hit(p);
    // multi-repo: a relative path may be meant from the workspace folder rather than from inside a repo
    if (!r && layout === "multi-repo" && !path.isAbsolute(expand(clean))) r = hit(real(path.resolve(root, clean)));
    if (r) return { path: input, in: true, repo: r.name };
    return { path: input, in: false, reason: layout === "monorepo" && inside(p, rootR) ? "not in a listed package" : "not in configured repo" };
  });
}
