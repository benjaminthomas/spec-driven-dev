# Starter standards

A researched, current set of coding standards for the stack, chosen by the person and saved as short rules. Each rule says how it is enforced. You write context files only. You never write code, folders or tool config.

## 1. When

- On a new project, after `stack-advisor.md` section 6 has saved or held the stack, whether it was recommended or named by the person.
- Skip it if the stack isn't decided.
- It also runs when the person says "refresh the standards" (see section 5, refresh), but only if `{specs_dir}/context/standards.md` exists. If it doesn't, say no standards were set up for this project and stop.

## 2. Offer

Send one message: "Want starter standards for this stack (folder layout, naming, lint and format, errors and logging, tests, security, CI), researched and current?"

If the answer is no, skip the rest. Save nothing. Ask the open question about other conventions and architecture choices from `audit.md` section 2b instead.

## 3. Research

Cover these categories, but only the ones that apply to the project type. A library with no UI has no accessibility category. A single script has no layer rules.

- Folder layout and layer rules (which layer may import which, where tests live)
- Naming (files, types, functions, constants)
- Formatting and linting (the tool and its main settings)
- Types and strictness
- Error handling and logging
- Testing (kinds, layout, what must have a test)
- Security baseline (secrets out of code, input validation at boundaries, dependency audit)
- Git and CI checks (what runs on every change)
- Accessibility (projects with a UI)

With web search, use the stack's official docs and style guides first. Check the current version of each tool you recommend. Record the URL and the date for every fact. Use generic queries only, such as `"<framework> project structure"` or `"<language> lint config recommended"`. Never put company, product or customer names, or plan text, in a query.

Without web search, say: "This comes from my training data, which ends <knowledge cutoff>; check versions before you commit." Mark the versions `unverified`. With or without web search, a `tool:` check you could not confirm from a source (it may not exist, or work differently) ends with `(unverified)` on its rule line.

Prefer the stack's own conventions and the tools the team already knows (from the advisor's gather step) over novelty. Never pick something only because it is popular.

## 4. Recommend and choose

Show one screen with one short block per category. Give 2 to 4 rules in each block. Next to each rule, show how it is enforced:

- `tool: <check>`, a check that fails when the rule is broken, such as a lint rule, a formatter, an import or boundary rule, a type check, a test or a CI job.
- `review`, a rule no tool can check, so a reviewer must look for it.

Say which rules can't be enforced by a tool. Then ask: "Accept all, or change or skip any category?" A change takes the person's own words. Save nothing before the yes.

## 5. Save (only after a yes)

- **CONTEXT.md Conventions:** up to 8 lines in total, counting the stack advisor's, holding the most important rules, such as layer direction, naming, formatter and linter, the test rule, the error and logging rule, and secrets. Date each line and tag it `(<YYYY-MM-DD>, recommended, accepted)`. Where the person changed a rule, tag it `(<YYYY-MM-DD>, you told me)`. Merge with the stack advisor's convention lines instead of repeating them. Keep `CONTEXT.md` within 60 lines.
- **`{specs_dir}/context/standards.md`** (at most 150 lines), from the template below. Add the Areas row, if it isn't there yet, `| standards | — | coding standards and how they're enforced | [standards](context/standards.md) |` if `CONTEXT.md` stays within 60 lines.
- **Write order:** as in `stack-advisor.md`. On a first run, hold the `CONTEXT.md` lines until `audit.md` section 4 writes `CONTEXT.md`. Write `standards.md` after the yes.
- **Refresh:** repeat sections 3 to 5, then show the rules that were added, changed and removed. Save only after a yes, and set `refreshed` in the header to today's date. Move superseded rules to `context/archive.md`, as the context rules say.

## 6. Foundation spec

Offer: "Create the foundation spec now? It sets up the folders, lint and format config, layer rules, a pre-commit hook and CI checks through the normal pipeline."

On a yes, when setup has finished, hand over to spec-create with the feature name `project-foundation`. Its requirements are:

- Every `tool:` rule, each as a check that fails when the rule is broken.
- The folder skeleton.
- A pre-commit hook and a CI job that run the `tool:` checks.
- The `commands` (lint, format, typecheck, test) in `.spec-driven.yml`, updated.

Don't write any of it from spec-setup. On a no, say they can ask for it later ("create the foundation spec").

## 7. Report

One line for each file written. Add how many rules are `tool` and how many are `review`.

## Template for `standards.md`

```markdown
# Standards
<!-- Chosen at setup. Each rule says how it's enforced. Maintained by spec-* skills. -->
Stack: <one line> · chosen <YYYY-MM-DD> · refreshed <never | YYYY-MM-DD>

## Folder layout and layers   <!-- example category -->
- <rule> — tool: <check>
- <rule> — review

## <next category>
- …

## Sources
- <fact> — <URL>, checked <YYYY-MM-DD>   (or: training data to <cutoff>, unverified)
```

Keep one `## <Category>` section for each category you kept. Each rule is one line and ends in `— tool: <check>` (optionally followed by `(unverified)`) or `— review`. Date the sources. Stay within 150 lines.
