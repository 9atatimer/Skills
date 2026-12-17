# Agent instructions -- evaluating a skill

A skill has to load when it should, and the agent has to do the task
better with it loaded than without it. The agent-instructions
skill's "Writing a skill" section names this file. Read it when you write
a skill, change its description or body, or are asked whether a skill is
worth keeping.

## Loading: tune on one set, judge on another

The skill tree's `evals/loading` harness runs every case in `cases.mjs`
and does not split them. Treat those cases as the train set, and keep a
second set apart:

- The **train** set, in `cases.mjs`, is what you read and tune the
  description against.
- The **validation** set is kept out of `cases.mjs` and never tuned
  against. Run it the same way, with its prompts swapped in, and report
  its score separately. A description edited until the train set passes can fit
  those exact prompts and still miss the next real one; only the
  validation score shows whether it generalises.

Write the cases from real requests:

- Phrase the need the way a user does, without naming the skill or its
  topic word ("CI is red on main and nobody knows why", "the nightly job
  sometimes writes an empty file"), and bury some needs inside a larger
  task.
- Give each case the text or file it refers to. A prompt that promises
  pasted text and contains none measures nothing.
- Record, per case, a one-line note on what it is probing.

Run every case several times. One run can move a skill's score by a
couple of cases, so compare a description change on repeated runs, never
on one.

## Outcome: with the skill against without it

A skill that loads and changes nothing costs tokens and earns nothing.
No harness in the skill tree runs this comparison: run it by hand, two
`claude -p` runs per task, one with the skill's directory removed from
`.claude/skills`. Measure the difference:

- Write a handful of tasks the skill is for. For each, state the
  expected output in one paragraph and a list of assertions: concrete,
  checkable properties of a good answer.
- Run each task twice per run: once with the skill available, once with
  it absent. Same model, same tools, same working directory contents.
- Grade every output with a blind judge: a fresh model call that is not
  told which configuration produced the output, grades each assertion
  pass or fail, and must quote the evidence for every pass. Missing or
  ambiguous evidence is a fail. Spot-check the judge by hand.
- Record, per task, whether the skill actually loaded in the with-skill
  run. A with-skill run where it did not load is a baseline run, and
  says nothing about the skill's content.
- To measure content separately from loading, add runs whose prompt asks
  for the skill by name.
- Report the mean pass rate for each configuration and the difference,
  together with the cost of the difference: time, tokens and money per
  run.

Include at least one control task: input that is already good, where
the right answer is "nothing to change". A skill that invents findings
on a control is adding noise. Where a skill produces review-style
output, also count its length and the number of findings per run; a
pass rate that rises with length may be measuring verbosity.

## Keep the tests honest

- Mark assertions that only check the skill's own output format (a
  heading, a severity label) as format checks. Report them, but do not
  count them as evidence that the skill improves the substance: a
  baseline can be right in different words.
- When a test turns out to be wrong (an assertion that fails a correct
  answer, a control that is not clean), record it as a flaw in the test,
  fix it, and rerun both configurations before comparing with a later
  iteration.
- Keep a dated baseline in `docs/ops/<skill>.md`: the skill version,
  the harness and model versions, the pass rates and costs per
  configuration (from the with-and-without runs above), and the open flaws. A
  later change is judged against it.

## Attribution

The train and validation split, the with-skill and without-skill
comparison, the blind evidence-quoting judge and the baseline record
follow the evaluation method of
[labarba/sciwrite](https://github.com/labarba/sciwrite) by Lorena A.
Barba, licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The method is
restated and changed here.
