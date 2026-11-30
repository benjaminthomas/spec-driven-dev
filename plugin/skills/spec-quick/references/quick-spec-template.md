# Quick spec template

```markdown
# {Title}

## Resume here

- **Stage:** quick spec written, awaiting approval
- **Next:** say "build it"
- **Lane:** quick
- **Open questions:** none
- **Last commit:** none yet
- **Areas:** {area}
```

```markdown
# Requirements: {Title}

## What and why

{2–3 lines: the problem, where it is, the fix.}

## Acceptance Criteria

- [ ] R1: {criterion}
- [ ] R2: {optional}

## Files

- `path/to/file` — {why it changes}

## Test

- `path/to/test` — {the behaviour it pins down; fails before the fix}
  (no test command: `none: no test command; verify checks the criteria`)

## Lane check

{The Step 1 list, including "forced: <reason>" if forced.}
```

```markdown
# Log: {Title}

- {YYYY-MM-DD} spec-quick · Quick spec written. Lane check: fits (or forced: <reason>).
```

## Key Points

- Use at most 3 criteria and 3 non-test files.
- Do not create a `tasks/` folder: other skills use its absence to recognise a quick spec.
- The **Files** list is the scope that review and walkthrough check against.
