# Walkthrough template

Use this shape for `{specs_dir}/{feature}/walkthrough.md`. Fill every field from a saved file or git.

```markdown
# Walkthrough: {feature or branch}

**Change:** {base}...{head short sha}{ + uncommitted} · {files} files, +{add}/−{del} · {YYYY-MM-DD}
{one more **Change:** line per repo, when multi-repo}
**Spec:** {specs/feature/ or "none: built from the diff and git only"}
**Sources:** {which of requirements, verification report, review, log, risk scores were found; name any that are missing}

## Read in this order
1. `path` (+a/−d) — {why it's here}; check {what}
2. `path` (+a/−d) — {why it's here}; check {what}
9. {N} test files (+a/−d) — skim; list in {source}

## Needs human eyes
- {item} ({source})

## Requirements
| Req | Delivered by | Verify | Review |
|---|---|---|---|
| R1 | `path:line` | PASS, {evidence link} | none |
| R2 | ❌ no code | SKIPPED | finding 3 |

## Checked by the pipeline (spot-check one)
- {what was checked} → {evidence link}

## Changed since verify/review
- {file} ({verify|review} ran on {sha})
```

## Key Points

- Leave out sections that are empty or don't apply, such as Requirements when there's no spec.
- `## Read in this order` and `## Needs human eyes` always come first, in that order. `spec-ship` copies them into the PR body.
- Numbers are stable within one guide, so "check item 3" is unambiguous. Re-running the skill rewrites the whole file.
- The `**Change:**` line holds the head short sha (`HEAD`, or the end of the given range or PR), so a reader can tell which commit the guide describes. When uncommitted changes are included, it ends `+ uncommitted`.
- Every bullet names its source (`path:line`, a report row, a finding number, a `log.md` date).
- At most ~80 lines and ~15 numbered items. No pasted code.
