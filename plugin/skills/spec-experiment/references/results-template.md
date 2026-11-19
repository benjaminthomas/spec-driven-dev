# Results note: how to read it

`spec-driven-dev experiment results <name>` writes the scaffold. A good results note has these parts, in this order.

1. **Question and design**: the question, the design file name, the approved hash and any amendments with their reasons.
2. **Runs**: runs per arm, how many failed and were excluded (with the reason), total cost and cost per arm. Take these from the ledger, not from memory.
3. **Outcomes against the rules**: each outcome measure, the number for each arm, and the rule it was fixed against in the design. Quote the rule as written.
4. **Decision table row**: name the row the numbers fall in and quote it, including its "next".
5. **Reading**: a few plain sentences on what the numbers show and what they do not. Include what went against the hypothesis.
6. **Does not fit**: if the result fits no row, or the mechanism contradicts the row, say so plainly here. Do not follow the row's "next" anyway, and do not rewrite the table afterwards. A change to the design goes through `amend` and is dated.
7. **Limits and next steps**: the limits from the design plus anything learned, and what the person decides to do.

Rules:

- The reading follows the decision table row. It does not replace it.
- Never fill in a verdict the numbers do not support.
- Leave a slot empty rather than guess.
- Times are UTC with a trailing `Z`.
