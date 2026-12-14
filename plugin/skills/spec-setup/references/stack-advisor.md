# Stack advisor

The procedure for a **new** project, followed from `audit.md` section 2b instead of just asking
"what stack do you plan to use?". It reads the plan and budget, checks current options, and
recommends a stack. It runs its own short rounds (gather, corrections, choose) on purpose.
**Nothing is written to `CONTEXT.md` or `context/` until the user confirms.**

## 1. Offer

Say in one message: "This is a new project. I can recommend a stack from your plan and budget, with
current versions and costs checked on the web, or you can tell me the stack you've chosen."

If they name a stack, skip to section 6 and save it as `(<YYYY-MM-DD>, you told me)`. Do no research. Because the
gather is skipped, `audit.md` 2b asks the product question itself. You may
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
`assumption`. In chat you may show the user's own figures. What gets saved is covered in section 6.

## 4. Research

- Shortlist 2-4 candidate stacks that fit the requirements. Favour what the team already knows
  when it fits: existing skills cut cost and risk.
- If your host has web search, use it. Don't recommend from memory alone. If it has none, training
  data is all you have, and everything taken from it is marked `unverified` (see below).
- Never pick a stack because it is popular or a default.
- **With web search** (if your host has it), for each main part check:
  - the latest stable version (official release page or package registry),
  - the maintenance signal: last release date, release cadence, project status. Deprecated or
    archived is a stop,
  - hosting and managed-service pricing at the user's scale (prefer official pricing pages; if
    only third-party sources are found, say so next to the figure).
  - Record the URL and the date checked for every fact.
- **Privacy.** Search with generic terms only, such as "managed database pricing" or
  "<framework> latest release". Never put the company, product, customer names or plan text in a
  query.
- **No web search on this host.** Say: "I can't search the web here, so this comes from my
  training data, which ends at <knowledge cutoff>. Versions and prices are marked unverified;
  check them before you commit." Fill <knowledge cutoff> with the date your training data ends,
  never today's date. If you don't know it, say so instead of guessing. Mark every such version
  and cost `unverified`.

## 5. Recommend

Give **one recommended stack and 1-2 alternatives**, in one screen. For each:

- the parts: language, framework, data store, hosting, and auth, queue or other key pieces only if
  needed,
- why it fits, naming the requirement that drove the choice,
- trade-offs,
- rough monthly cost at each budget level the user gave (small, medium and large if none), with
  the sources and dates, or `unverified`. The chat answer may use the user's own figure.

Then ask: "Go with the recommended stack, pick an alternative, change something, or name your own?"
If they aren't ready to choose ("not decided"), save nothing and move on.

## 6. Save (only after a yes)

- **CONTEXT.md Decisions**, one line:
  `- Stack: <parts>; chosen for <main reason> (<YYYY-MM-DD>, recommended, accepted)`. Use
  `(<YYYY-MM-DD>, you told me)` when the user named their own stack.
- **CONTEXT.md Conventions**: up to 3 lines of rules that follow from the stack (language version,
  package manager, test runner), with the same date and tag. On the `you told me` path, tag only
  what the user actually said as `(<YYYY-MM-DD>, you told me)`. Propose any rule you derived from
  the named stack (such as a test runner or package manager they didn't name), and save it only
  once confirmed, tagged `(<YYYY-MM-DD>, recommended, accepted)`.
- **`{specs_dir}/context/stack.md`** (new, at most 150 lines, a free-form area file), only when
  research was done. Contents: requirements table, chosen stack with versions, sources with dates
  checked, alternatives and why not, cost table, assumptions, open questions. Add the Areas row
  `| stack | — | chosen stack and why | [stack](context/stack.md) |` if `CONTEXT.md` stays within 60
  lines. Otherwise link it from the Decisions line. On the `you told me` path write only the
  Decisions and Conventions lines, no `stack.md`.
- Keep `CONTEXT.md` within 60 lines. If it would go over, merge duplicates or archive per
  `context-template.md`.
- **Write order.** If `CONTEXT.md` doesn't exist yet (the usual first run), hold the Decisions and
  Conventions lines and the Areas row, and write them when `audit.md` section 4 writes `CONTEXT.md`
  from the template. Write `stack.md` after the user's yes. If `CONTEXT.md` already exists, append
  the lines now.
- **What is saved.** Use band labels (small, medium, large, or a range), not the user's exact
  figure, in `stack.md`'s requirements and cost tables and in `CONTEXT.md`, unless the user agrees
  to exact figures. Summarise requirements generically ("regulated personal data", "about 10k
  users"). Ask before saving anything that identifies the business or its customers. Never save
  the plan text itself.

## 7. Report

Before the report, follow `starter-standards.md` in this folder.

One report at the end. If `audit.md` section 4 is still to run, fold this into its report.
List the files written, including any standards files, and the one-line decision. Add: "Re-run spec-setup's refresh later; the
stack is re-checked only if you ask."
