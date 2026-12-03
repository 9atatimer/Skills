# Reviewer mechanics

Per-reviewer surface for the review-watch loop: how each
human-summoned reviewer is summoned, how its queue reads, where it files
findings outside threads, and when it counts as stalled. Who may summon
whom is policy and stays in `SKILL.md` (Reviewer Selection); this file
is the vendor surface that section points at, and it stands until a
`gadmin` verb carries these signals as tested code.

## Copilot (human-summoned)

- **Summon (human only).** A Copilot review request on the PR:
  `gh pr edit <N> --add-reviewer @copilot` (the `gh` CLI special-cases
  `@copilot`; the plain `requested_reviewers` REST API rejects it as "not
  a collaborator") or the MCP `request_copilot_review`. The agent never
  fires either. Copilot does not review drafts and does not re-review on
  `synchronize`.
- **In flight.** `copilot-pull-request-reviewer[bot]` in the requested
  reviewers (`gh pr view <N> --json state,reviewRequests,reviews`, or
  `mcp__github__pull_request_read method=get` -> `.requestedReviewers`).
  Judge by that bot, not by an empty list: a human reviewer request
  keeps the list non-empty after Copilot is done.
- **Done.** That bot absent from the requested reviewers and its review
  posted. It consumes the request near-instantly, so an empty
  `reviewRequests` right after the human fires it is normal. Observed
  response window ~4-6 min.
- **Body-only findings.** The review body carries a collapsed
  `Suppressed comments` block beside the surfaced findings. On
  template-tools PR#485, across three rounds, the suppressed entries were
  the more serious findings every time (a silently ignored config field,
  a validation that ran mid-run instead of at preflight) while one
  surfaced finding was a misdiagnosis. Findings in code unchanged since
  its previous review go under `Previously missed`, with no thread; on
  [Skills PR#77](https://github.com/9atatimer/Skills/pull/77) the fifth
  review's only finding was body-only and the PR merged with it
  unanswered. Triage the whole body, and weigh each finding on the code,
  not on where the bot filed it.

## Codex (human-summoned)

- **Summon (human only).** A PR comment containing `@codex review`,
  posted by the human. The agent never posts it. `@codex` text not
  starting with `review` is a cloud task, run only where the repo has a
  Codex Cloud environment the bot's refusal links to.
- **In flight.** `eyes` on the trigger comment (a reactions fetch on the
  comment). Codex posts a `codex-review-state` summary comment at start and
  edits it only at completion.
- **Done.** A posted review, or `+1` on the trigger comment with no
  review (no suggestions). Neither reaction: not picked up; say so.
- **Stall.** A dead job leaves `status: running` and `eyes` on forever
  (observed: 2 h, 2026-10-25). `running` with the state comment's
  `updated_at` older than 15 minutes: report the sha and timestamp, stop,
  leave the re-trigger to the human.

## Greptile (human-invited)

Never summoned, never re-requested, never awaited. Its reviews are events
to triage, not a queue to poll; the loop ends as soon as its review is
fully triaged.
