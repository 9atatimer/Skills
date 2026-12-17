---
name: security-model
description: "Using the security model, the fleet's inference role for offensive-security reasoning, through the secmodel tool: red-team review, attack-path analysis, exploit reproduction against our own systems, and threat modelling that wants an adversary's view. Load when a task needs that view and the session's own model declines it or does it weakly. Skip for general coding and ordinary code review (coding, gates), for the threat model's boundaries and mitigations (the security-architect), and for the tests and controls that close a weakness (the security-engineer)."
---

# The Security Model

"The security model" is a role: an inference endpoint for security work
that takes an attacker's point of view. The role has a name, not a
vendor. The owner changes the provider, the model, the budget and the
fallback behind it, so never name or assume any of them in a skill, a
persona, a script or a prompt. This skill says when to use the role and
how to behave when you do.

## Rules of use

- Use it only against our own systems and code, for work the owner has
  authorized.
- Anything with a working exploit path against a deployed system goes to
  a human before it goes anywhere else.
- Do not use it for evasion, or against anything we do not own.
- Its output is unverified input. Give it to a human or a Claude
  reviewer, and never treat it as a verdict on its own.
- Do not send it a secret, a credential value or personal data. Send the
  smallest slice of code or design the question needs.

## When to use it

Use it for offensive-security reasoning that the session's own model
declines or does weakly: an attack-path analysis of a design, a red-team
pass over a diff, a proof of concept or RED test that reproduces a
weakness in our own system, or a threat model that needs the attacker's
view. Try the session's own model first when the task is only reading
code for defects. Do not use it for general coding, writing fixes or
ordinary review.

## How to call it

Run `secmodel` (tds-utils `bin/secmodel`; its runbook is tds-utils
`docs/ops/secmodel.md`, which has the options). It reads the consumer's
credential at the moment of use, so never place a token in a file, an
environment variable or a log. The consumer's stable name tags the spend.
A response says which model served it. You may log that value, but never
change what you do because of it: the role may be backed by a model that
refuses offensive work when the primary budget is spent, so treat a
refusal as a result to report, not as a reason to rephrase around it.

| Result | Meaning | Do |
|---|---|---|
| success | The role answered | Treat the text as unverified input (Rules of use) |
| 429 | The budget is exhausted for every tier | Stop and report "security model budget exhausted". Do not retry in a loop and do not route the question to another model |
| 401 or 403 | The credential is wrong or revoked | Report it and name the 1Password item `ai-gateway-security-<consumer>` |
| any other non-2xx | A gateway or upstream failure | Report the status and the body, then stop |

## The credential and the infrastructure

Each consumer has its own 1Password item, `ai-gateway-security-<consumer>`,
so each can be revoked and its spend seen separately. Consumers never
share one. The gateway is defined in tds-internal `ops/terraform/ai-gateway`;
change the role there, not in a consumer.
