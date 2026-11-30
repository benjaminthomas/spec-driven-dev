# Escape template

Use this shape for each entry in `{specs_dir}/{feature}/escapes.md`, and for the index row in `{specs_dir}/context/escapes.md`. Fill every field from the CLI output or a saved file.

```markdown
## Escape {fix short sha}: {fix subject} ({YYYY-MM-DD})

- **Fix:** {fix short sha} ({fix date}){, PR #n}{, ticket KEY}
- **Introduced in:** {commit short} {subject} ({date}) · {lines} lines{, n adjacent} · matched {how}
- **Stage missed:** {spec | tests | verify | review | unknown}
- **Evidence:** {quoted sources: requirements.md:12, tasks/task-02-….md Tests, verification-report.md R3 row, review.md finding 4}
- **Rule:** {the line} → {context/<area>.md, saved | declined | not saved: no CONTEXT.md}
```

Index file `{specs_dir}/context/escapes.md`:

```markdown
# Escapes
<!-- One row per escaped bug. Appended by spec-escapes; never edit old rows. -->
| Date | Fix | Introduced in | Spec | Stage | Rule |
|---|---|---|---|---|---|
| 2026-11-30 | abc1234 | def5678 | alpha | tests | saved |
```

## Key Points

- Index Date column = the date the escape was recorded (YYYY-MM-DD).
- Rule field: `saved`, `declined` or `not saved: no CONTEXT.md`. The spec's `log.md` line starts with `- `.
- Append only. Never edit an earlier entry or row.
- One entry per confirmed introducing commit.
- No names of people, anywhere. Commits and stages only.
- For an outside-pipeline commit, write the index row only (Spec is `—`, Stage is `outside-pipeline`).
- Keep the index under 150 lines. When a new row would pass that, move the oldest rows to `context/archive.md` under an `## Escapes` heading.
