# Self-review -- sources

The measurements behind the rules in this skill's `SKILL.md`. Read
"Why these rules" when a rule is questioned.

## Why these rules

Sources as read on 2026-10-01. Directions agree across them; the
magnitudes are soft, and vendor numbers are marked as such.

- **Fresh context:** fresh-session review scored F1 28.6 against 24.6 for
  same-session self-review; a sub-agent given the author's context scored
  23.8, no better than self-review. Song, "Cross-Context Review" (2026),
  https://arxiv.org/abs/2603.12123
- **Noise in production:** in Greptile's data 19% of comments were
  addressed, 79% were nits and 2% were wrong (vendor-reported),
  https://www.zenml.io/llmops-database/improving-ai-code-review-bot-comment-quality-through-vector-embeddings
- **Precision on a benchmark:** on AACR-Bench, Claude Code reviewing with Opus 4.6 posted 5,980
  comments of which 7.2% matched an expert-annotated defect; Open Code
  Review on the same model reached 33.9% precision, 20.0% recall, about a
  ninth of the tokens (Alibaba, self-reported),
  https://arxiv.org/abs/2608.09290
- **Evidence over votes:** ten reviewers unanimously endorsed a nonexistent
  OpenSSL padding oracle; one empirical test killed it. "Refute-or-Promote"
  (2026), https://arxiv.org/abs/2604.19049
- **Verification:** Anthropic's code-review plugin validates each finding
  in a separate sub-agent and drops what does not validate,
  https://github.com/anthropics/claude-code/tree/main/plugins/code-review ;
  Cloudflare's reviewers feed one strong coordinator that drops the
  speculative findings, with cheaper models on trivial diffs,
  https://blog.cloudflare.com/ai-code-review/ -- the shape of one verifier
  over the panel's whole decision.
- **Lenses, not personas:** personas in system prompts did not improve
  task performance. Zheng et al., Findings of EMNLP 2024,
  https://aclanthology.org/2024.findings-emnlp.888/ . A lens is a question
  asked of the change, not a character to play.
- **A panel that deliberates:** model instances that see and answer each
  other's reasoning reached more accurate answers than any one alone. Du
  et al., "Improving Factuality and Reasoning in Language Models through
  Multiagent Debate" (2023), https://arxiv.org/abs/2305.14325 . A blind
  first round, as in the Delphi method, keeps the first view from
  anchoring the rest.
- **Silos lose the shared view:** on a private infrastructure PR
  (2026-10-14) two single-class finders wrote up the same sentence apart,
  a third reported nothing about it, and the verifier saw one row alone;
  the panel had no decision to hand on. Skills issue#124.
- **One round:** a reported review loop went 37, 39, 35, 54, 52, 46, 45, 45
  findings per cycle because each fix pass added the text the next round
  reviewed, https://github.com/daniel-ospina/agent-infra/issues/1089
- **Triage isolation:** rebuttals pushed models from a correct answer to an
  incorrect one in 14.66% of cases (SycEval, https://arxiv.org/abs/2502.08177);
  models endorse a counterargument more readily as a follow-up than when
  both sides are shown at once, https://arxiv.org/abs/2509.16533
