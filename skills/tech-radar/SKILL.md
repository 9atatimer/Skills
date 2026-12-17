---
name: tech-radar
description: "Choosing a library, framework, runtime, or any off-the-shelf tool; consult before adding any dependency. Adopt/Trial may be used; Hold/Verboten may not; un-radared tech must be proposed, never silently added. Owned by the architecture phase (rows are proposed there), consulted in the coding phase, audited at release. Skip when the task reuses only existing dependencies."
---

## Localization

The ring tables below are fleet defaults. A repo with a divergent stack may
shadow this skill with its own project-scope tech-radar skill carrying its
concrete radar (closest-wins); the tds-utils LMDE radar is the worked example.

# Tech Radar

> **Purpose:** The fleet's preferred (and forbidden) off-the-shelf technologies.
> Consult before adding any dependency. This is the single source of truth that
> keeps tooling consistent across every tool in the fleet.

## How to Use the Radar

* **Adopt** -- the default. Use it without asking.
* **Trial** -- approved; fine for new work, expect to standardize on it.
* **Hold** -- do not start new usage. Migrate away when you touch it. Not
  forbidden, but justify any new use in the design doc.
* **Verboten** -- never. If you think you need it, you are solving the wrong
  problem; raise it in the design doc instead.

**A radar entry is a mechanism, so it belongs at an edge.** Everything on this
radar (an SDK, a vendor, an endpoint, a model) is a *volatile mechanism* in the
sense of the coding skill, Section 1. Depend on it from an adapter behind a seam,
never from the core; keep its volatile specifics (model ids, base URLs, keys) as
parameters supplied at the edge, not constants in the domain. Choosing tech from
the radar and keeping it out of the core are the same discipline.

**Rules:**

- Before reaching for an off-the-shelf solution, check this file.
- Only **Adopt** or **Trial** technologies may be introduced in new code.
- If what you need is **not on the radar at all**, do not silently add it.
   Propose it in the design doc / PR, and add it here (with a one-line
   rationale) as part of the same change.
- This file is project-owned. Derivatives of the template edit it to reflect
   their stack; `naatm-prompts sync` will not clobber local edits.

## Who owns the radar, and when

The radar is **owned by the architecture phase and consulted in the coding
phase.** A row is a small architectural decision, so it is made where
architectural decisions are reviewable -- not mid-implementation, where a
dependency arrives already load-bearing.

| Phase | What happens |
|---|---|
| 3 Architecture | **Propose** the row in the architecture record: the candidate, the ring, one line of rationale. Reviewable before it is load-bearing |
| 5 Code | **Consult** the radar before reaching for anything off-the-shelf. The row **lands with the code that uses it**, so the radar never drifts ahead of or behind reality |
| 7a As-built | **Audit.** Everything the release actually uses is on the radar, on the ring it was proposed at |
| 8 Retrospective | A dependency that reached production with no row is a **filed finding**, not something to backfill quietly |

Proposing at phase 3 and landing at phase 5 are not in tension: the
proposal makes the choice reviewable, the landing keeps the file honest.

---

## Adopt

| Category | Technology | Notes |
|---|---|---|
| Python: packaging | **uv** | Package + environment management. Python 3.11+. |
| Python: lint/format | **Ruff** | Linting and formatting. Config in `pyproject.toml`. |
| Python: types | **mypy (strict)** | Static type checking. Annotate everything; no `Any`. |
| Python: tests | **pytest** | Test runner. Given-When-Then naming. |
| Python: test data | **factory_boy** | Test data factories for ORM models only; plain dataclasses use builder functions (see the testing-python skill). |
| Python: property tests | **hypothesis** | Property-based testing. |
| Python: validation | **Pydantic** | Validation at external/input boundaries. |
| Python: data classes | **dataclasses** | `@dataclass(frozen=True, slots=True)` for internal data. |
| Python: CLI | **Click** | CLI entry points. |
| Logging | **structlog** | The only logging system. Never hand-roll logging. |
| TS/JS: language | **TypeScript (strict)** | Default for all JS work; JS only where TS is infeasible. |
| TS/JS: format | **Prettier** | printWidth 140, singleQuote, semi. |
| TS/JS: lint | **ESLint** | Vue.js Style Guide (Priority A/B/C). |
| Web framework | **Vue 3 + Nuxt** | Composition API, `<script setup>`. |
| TS/JS: tests | **Vitest** | Unit (happy-dom) vs integration (node). Jest is Hold -- the testing-node skill standardizes on Vitest. |
| TS/JS: E2E tests | **Playwright** | Browser E2E for Nuxt/Vue apps. Replaces Cypress. Prefer role/label locators; `getByTestId` fallback (E2E attribute `data-pw`; see the testing-nuxt skill). |
| TS/JS: validation | **zod** (v4) | Schema validation at external/input boundaries -- the TS counterpart to Pydantic. Also the tool-argument schema language for the AI SDK. |
| Shell | **Bash 5.2+** | `set -euo pipefail`; see the style-bash skill. |
| Browser automation | **Chrome for Testing + chrome-devtools-mcp** | See the chrome-mcp skill. |
| Secrets | **1Password** (service-account / `load-secrets-action`) | Inject at runtime; do not paste secrets into GitHub. |
| CI / review | **GitHub Actions + ci.magic** | See template-tools' `packages/naatm-ci-magic`. |

## Trial

| Category | Technology | Notes |
|---|---|---|
| LLM access | **OpenAI-compatible endpoints** (Cloudflare Workers AI / AI Gateway, Groq, Z.ai/GLM, Ollama) | Via the `openai-compat` adapter; one adapter covers the family by config. |
| LLM access | **claude-cli provider** | Drives Claude Code on a Pro/Max plan instead of a metered key. |
| Serverless runtime | **Cloudflare Workers** | First consumer: tedium (merge bot). Fetch-based, WebCrypto, no node:crypto. |
| Serverless deploy | **wrangler** | Worker deploys via `cfwdeploy` (naatm-deploy); owns per-Worker secrets + DO migrations. |
| Serverless state | **Durable Objects** | Serialized per-entity state + alarms. One DO per repo in tedium. |
| Serverless object store | **Cloudflare R2** | Bytes too big for a DO SQLite row. A DO row cannot hold a multi-MB value, and `@cloudflare/shell`'s `Workspace` spills to R2 at or above `inlineThreshold` (default 1_500_000 bytes, decimal) -- without the binding it stores the row inline and warns its way into a SQLite row-limit failure. First consumer: quillmap session upload tray. Lifecycle rules do the expiring; do not hand-roll retention against it. |
| Serverless relational store | **Cloudflare D1** | One database per stage, created by Terraform and bound by wrangler; `node:sqlite` behind the same statement API for local runs and contract tests. The store of record for an app on Workers. First consumer: quillmap. |
| App sign-in | **Cloudflare Access** (the verified assertion as the user identity) | The app runs no auth of its own; the cloudflare-hosting skill, Cloudflare Access, has the rules. First consumer: quillmap. |
| Serverless secrets | **Cloudflare Secrets Store** | One account-level store. A secret's scopes name the services that may read it (Workers, Containers, AI Gateway), never a script: any Worker or container in the account can bind it, and deploy rights are the only per-app bulkhead. Use it for a value several Workers or containers share, or a provider key AI Gateway reads; a secret only one Worker may see stays a per-Worker `wrangler secret`. The stage goes in each secret's name, and no secret is shared across stages. It holds operator secrets, never one value per end user, and never a key only one Worker may use: a key that wraps per-user secrets belongs to that Worker alone, which the store's account-wide binding cannot promise. Seeding and the vault rules: the cloudflare-hosting skill, Secrets. The vendor's limits are small and beta; check them before sizing. First consumer: none yet. g1n1 keeps its Root Keys in a KeyRing Durable Object instead (g1n1 ARCHITECTURE.AUTH, AD9). |
| Python: S3 client | **boto3** | The S3 API from Python, R2 included (the aws-ops skill). Import it only in the adapter that talks to the bucket, never in domain or workflow code; take endpoint, region and credentials from a named AWS profile, not from code. Build clients lazily (aws-ops: `credential_process` runs at client build). First consumer: GammaGo art-render archive. |
| TS/JS: package manager | **pnpm** | Content-addressed store; a per-repo store shared by every worktree makes a worktree install link instead of copy. Pin it with `packageManager` (exact version). Provide any pnpm 11 or later on `PATH` (Homebrew on a laptop, the npm registry in CI); that pnpm runs the pinned version itself. Never through Corepack (see Verboten, Corepack). First consumer: GammaGo. |
| TS/JS: worker tests | **@cloudflare/vitest-pool-workers** | Workers-runtime vitest pool; never hand-roll miniflare (testing-node skill). |
| Agent runtime | **agents** (Cloudflare Agents SDK) | Stateful agents on Durable Objects: transcript persistence, state sync, WebSocket transport. First consumer: quillmap `cloudflare/wiki-agent`. |
| Agent loop | **@cloudflare/think** | Pre-1.0 experimental preview -- API may break on any minor. Subclass it behind a port; never import it from domain code. First consumer: quillmap `cloudflare/wiki-agent`. Its `Workspace` (from `@cloudflare/shell`) is transitive but load-bearing wherever a session stores files: it is the R2 spill point above, and two Workspaces sharing storage and namespace must be constructed with identical `r2`/`r2Prefix`/`inlineThreshold` or the constructor throws. |
| Agent chat UI | **@cloudflare/ai-chat** | Pre-1.0 preview chat client for the Think protocol. Same containment rule as `@cloudflare/think`. |
| LLM tool-calling | **ai** (Vercel AI SDK v7) | Provider-agnostic tool/stream vocabulary; what `agents` composes against. |
| LLM provider adapter | **@ai-sdk/openai** (v4) | OpenAI provider for the AI SDK. Model id stays an edge parameter, never a domain constant. |
| Code review engine | **Open Code Review** (`@alibaba-group/open-code-review`, the `ocr` CLI) | Apache-2.0. The `ocr` adapter behind the self-review skill's ReviewEngine port; never called from anywhere else. Install by npm at an exact version, never by its install script; the exact pin is the machine's install, not this row. The self-review skill needs v1.12.5 or later (the `secret_exclude` exclusion reason) and was checked against v1.12.11. Run it with `OCR_NO_UPDATE=1`: its npm launcher otherwise checks the registry and upgrades itself, defeating the pin. Its postinstall downloads a platform binary checked only against a checksum from the same release, unless the platform package already supplies it. Telemetry is off unless `OCR_ENABLE_TELEMETRY=1`; leave it off. The endpoint behind it is the machine's binding, not a radar choice. Skips Markdown. |
| LLM routing | **Cloudflare AI Gateway dynamic routing** | The gateway named `security` and its dynamic route carry the security model: budget tiers and fallback live in the route, so a consumer never names a model. Defined in tds-internal `ops/terraform/ai-gateway`. |
| LLM provider | **Fireworks** (direct, as an AI Gateway custom provider) | Serves the security model's primary tier. Constraints for any host of it: US-based, zero data retention (ZDR), the model's native-precision weights, and never an endpoint run by a Chinese company. |
| LLM broker | **OpenRouter** | The documented alternate path to the same host, used only if the gateway route cannot reach a custom provider: the key's guardrail pins the provider and enforces ZDR, with the same constraints as the Fireworks row. |
| LLM model | **Kimi K3.1 Pro** | The security model's primary tier: an open-weight model strong at offensive security that does not refuse. Hosted under the Fireworks row's constraints. Reached only through the security-model skill and `secmodel`; named nowhere outside this table. |
| Topic wikis | **TiddlyWiki** (`tiddlywiki` on npm, BSD) | The single-file wiki the tiddlywiki skill builds. Run only through that skill's `build.mjs`, which pins the exact version and calls it with `npx`; never vendor an `empty.html` fetched from a website. First consumer: the Cloudflare topic wiki. |

## Hold

| Category | Technology | Notes |
|---|---|---|
| Python typing | **`typing.Optional` / `typing.List` (legacy)** | Use PEP 585/604 (`X | None`, `list[X]`). |
| TS/JS: E2E tests | **Cypress** | Superseded by Playwright. Migrate existing suites; no new `*.cy.ts`. |
| Python deps | **Pinned `==` or fully unpinned deps** | Use `>=` with a minimum version. |
| Inheritance for reuse | **Deep class inheritance** | Prefer composition + dependency injection. |
| Backend platform | **Supabase** (Postgres, Auth, Storage) | For an app on Workers use D1, R2 and Access as the identity (the cloudflare-hosting skill, Cloudflare Access); migrate away when you touch it. |

## Verboten

| Technology / Pattern | Why |
|---|---|
| **`Any` in Python type hints** | Defeats static analysis. Use `TypeVar`/`Generic` if truly polymorphic. |
| **Bare `except Exception` / swallowed errors** | Errors must be observable and diagnosable. |
| **Hand-rolled logging frameworks** | Use structlog. |
| **`sleep()` / wall-clock waits in tests** | Use fake clocks/timers and event coordination. |
| **Star/wildcard imports** | Obscure provenance; break static analysis. |
| **Reassigning global `IFS` in Bash** | Fragile, surprising; see the style-bash skill. |
| **Make / Makefiles** | Obsolete build tooling with no place in a modern Node/Python stack. Use npm scripts, `scripts/*.sh`, or the project task runner (`localdev`, `gadmin`). Delete any Makefile on sight, and replace `make` invocations in docs with the equivalent command. |
| **Corepack** | A machine-wide launcher and cache that serves every project on one Node version; for pnpm 12 it fetches only a wrapper, so its hash check does not cover the program that runs; Node stopped shipping it in 25. pnpm runs its own pinned version (see the pnpm row). |
| **Secrets committed to the repo or pasted into GitHub UI** | Manage in 1Password, inject at runtime. |
| **Speculative abstractions / frameworks beyond the design** | Build only what the design specifies. |

---

## Adding to the Radar

When a task needs something not listed:

- State the need and the candidate in the design doc (and PR description).
- Name the ring you are placing it in and why (one line).
- Add the row here in the same change. The radar must never drift behind the code.
