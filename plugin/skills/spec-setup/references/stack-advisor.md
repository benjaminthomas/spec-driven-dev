# Stack advisor

The procedure for a **new** project, followed from `audit.md` section 2b instead of just asking
"what stack do you plan to use?". It reads the plan and budget, checks current options, and
recommends a stack. It runs its own short rounds (gather, corrections, choose) on purpose.
**Nothing is written to `CONTEXT.md` or `context/` until the user confirms.**

## 1. Offer

Say in one message: "This is a new project. I can recommend a stack from your plan and budget, with
current versions and costs checked on the web, or you can tell me the stack you've chosen."

If they name a stack, skip to section 6 and save it as `(you told me)`. Do no research. You may
note anything that is clearly outdated, but don't argue. If they want neither (not decided yet),
save nothing and move on.

## 2. Gather

Ask in **one plain-text message**, never a menu. The user replies in their own words, or "skip" for
any item:

- The description, PRD or plan: a file path, a link, or pasted text. Read a file or link only if
  the user gave it.
- Hosting budget per month.
- Team size, and the languages and tools they already know.
- Timeline to the first release.
- Expected scale: users, data volume, traffic peaks.
- Hard constraints: must-use cloud, compliance (health, payment, personal data), on-prem, offline,
  mobile platforms.

List every skipped item as an assumption. Never guess one silently.

## 3. Requirements

Show a short table and ask once for corrections, then continue:

| Need | From | Notes |
|---|---|---|

Rows: project type, scale, real-time needs, data and storage, compliance and privacy,
integrations, team skills, budget band, timeline. **From** is `plan file`, `your answer`, or
`assumption`.

## 4. Research

- Shortlist 2-4 candidate stacks that fit the requirements. Favour what the team already knows
  when it fits: existing skills cut cost and risk.
- With web search, never recommend from memory alone. Without it, training data is the only
  exception, and everything from it is labelled `unverified` (see below). Never pick a stack because it is popular or a default.
- **With web search** (if your host has it), for each main part check:
  - the latest stable version (official release page or package registry),
  - the maintenance signal: last release date, release cadence, project status. Deprecated or
    archived is a stop,
  - hosting and managed-service pricing at the user's scale (official pricing pages).
  - Record the URL and the date checked for every fact.
- **Privacy.** Search with generic terms only, such as "managed database pricing" or
  "<framework> latest release". Never put the company, product, customer names or plan text in a
  query.
- **No web search on this host.** Say: "I can't search the web here, so this comes from my
  training data, which runs to <date>. Versions and prices are marked unverified; check them
  before you commit." Mark every such version and cost `unverified`.

## 5. Recommend

Give **one recommended stack and 1-2 alternatives**, in one screen. For each:

- the parts: language, framework, data store, hosting, and auth, queue or other key pieces only if
  needed,
- why it fits, naming the requirement that drove the choice,
- trade-offs,
- rough monthly cost at each budget level the user gave (small, medium and large if none), with
  the sources and dates, or `unverified`.

Then ask: "Go with the recommended stack, pick an alternative, change something, or name your own?"

## 6. Save (only after a yes)

- **CONTEXT.md Decisions**, one line:
  `- Stack: <parts>; chosen for <main reason> (<YYYY-MM-DD>, recommended, accepted)`. Use
  `(you told me)` when the user named their own stack.
- **CONTEXT.md Conventions**: up to 3 lines of rules that follow from the stack (language version,
  package manager, test runner), with the same tag.
- **`{specs_dir}/context/stack.md`** (new, at most 150 lines, a free-form area file), only when
  research was done. Contents: requirements table, chosen stack with versions, sources with dates
  checked, alternatives and why not, cost table, assumptions, open questions. Add the Areas row
  `| stack | — | chosen stack and why | [stack](context/stack.md) |` if `CONTEXT.md` stays within 60
  lines. Otherwise link it from the Decisions line. On the `(you told me)` path write only the
  Decisions and Conventions lines, no `stack.md`.
- Keep `CONTEXT.md` within 60 lines. If it would go over, merge duplicates or archive per
  `context-template.md`.
- Save the budget as a band only (small, medium, large, or a range) unless the user agrees to
  exact figures. Never save the plan text itself or customer names without asking.

## 7. Report

List the files written and the one-line decision. Add: "Re-run spec-setup's refresh later; the
stack is re-checked only if you ask."
