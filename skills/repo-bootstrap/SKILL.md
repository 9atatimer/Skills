---
name: repo-bootstrap
description: "Provisioning a new app repository, made from the fleet template, end to end: the bot's access, the landing bot (tedium), ci.magic, OCR on Demand, the plan/apply server (the Terraform Tower), the Cloudflare tokens, state buckets, Access gate, GitHub Environments and service accounts, and the first preview and prod deploys. Names the order, which repo each piece lives in, which acts need the owner (batched into one laptop session), and the template placeholders that look configured and are not. Load when a task creates or adopts a repo, provisions a new app, enrolls a repo in tedium, or turns on its deploy workflows for the first time. Skip for changing one wired piece in a repo that already runs (release, gates, iac) and for the product's own design (design)."
---

# Repo bootstrap

> **Purpose:** a template repo is wired to nothing. Each fleet service
> (bot access, merge bot, reviewers, plan/apply server, credentials,
> deploy) is enabled by a change in the app repo, a change in the infra
> repo, and one or more owner acts, and the first run only shows what was
> missed. This skill is the order and the proof for each rung. The
> mechanics of every rung live in the skill that owns it; this one says
> which to load and when.

## Standing rules

- **The agent does everything that needs no fingerprint.** It writes
  both repos' changes, opens the PRs as the bot, posts the plan/apply
  server's commands where the infra repo's `AGENT.md` allows, binds the
  Access AUDs, and verifies. The owner does only what needs their
  identity: approvals, `op` prompts, the GitHub root apply, and the
  first grants.
- **Batch every `op` act into one laptop session.** Each `op` command
  raises a prompt that only the owner at the laptop can approve; there
  is no phone approval. List the session's acts in dependency order
  before it starts, hand them over one `!` line at a time, and read each
  one's evidence before the next (the infra-credentials skill, What an
  agent may and may not do). Everything else -- approvals, the
  server's applies, PRs -- runs without the laptop.
- **Check from evidence, never from memory.** A step is done when its
  proof has been read. When you pick up a bootstrap someone else
  started, establish where it stands from the same evidence before you
  hand over anything.
- **A resource that exists only in a README does not exist.** The owner
  creates the repo and the agent the vaults; never invent a UUID or an id. Leave
  it a named input that refuses to plan while unset.

## Decide the facts first

Settle these before any file is written; each is a literal in several
places and renaming later touches all of them.

- Owner and repo name. An organization repo and a user repo differ in
  secret tiers (a user account has no org secret, so every shared
  secret is seeded per repo) and in the ci.magic action reference.
- The stages and their names. The template may say `nonprod`; the tier
  is `preview` and `prod` (the release skill, Stages), with the tier as
  its own DNS label. Rename every occurrence of the tier's name at once
  -- tier directories, workflow files and names, concurrency groups,
  GitHub Environments, hostnames, posture file, tests, docs -- then grep
  the old word to prove none is left in that sense. A vault, service
  account or state bucket that serves every non-prod tier keeps
  `nonprod`. A half rename deploys to a name the credentials do not
  match.
- Zone and hostname per stage; prove the zone is delegated with `dig
  +short NS <zone>` before writing it, since a mistyped domain looks
  plausible in a plan.
- Who passes the Access gate: enumerated addresses, never a domain. The
  owner's own address is the default.
- The vault names, one headless vault per tier, so the agent can make
  them before anything else.

## Order

Read `references/cloudflare-app-turnkey.md` before you start, resume or
check a bootstrap of an app hosted on Cloudflare, either tier. It is the
whole checklist from "new project X on <zone>" to green preview and prod
deploys, with who acts and the evidence for each step. In outline:

- **Owner's first acts, any device:** create the repo from the
  template, and add the bot as a collaborator with push (the agent
  accepts the invitation as the bot). Without the grant the bot gets 404
  on the repo and can neither push nor open a PR.
- **The agent makes the tier vaults** with `op vault create` on the
  laptop, without asking first: it reads no secret, and the owner's
  approval of the `op` prompt is the consent.
- **Infra repo, three PRs, in order.** A new plan/apply server workflow
  must be on `main` and deployed before any `atlantis.yaml` on `main`
  names it, and the server reads its project list from `main`, so a
  project cannot plan on the PR that adds it. The first PR adds the
  roots, the server workflow, the tokens project, the GitHub root's
  entries, the service-account specs and the registry rows; the second
  adds the Access project; the third carries the applies and their
  records.
- **App repo, one PR:** the template filled in, with nothing left that
  reads as configuration and is a placeholder. It lands only after the
  GitHub root declares its Environments, and the AUDs are bound before
  deploys are enabled.
- **One owner laptop session:** the GitHub root apply, the plan/apply
  server's service-account re-mint, the app's service-account mints, and
  the per-repo secrets.
- **The server applies, the app deploys, the agent verifies** against
  the live system; an unattended path is live only after it has run
  (the release skill).

## Rungs

| Rung | Declared in | Who acts | Proof |
|---|---|---|---|
| Bot access | nothing; a grant per repo | owner grants push, the agent accepts as the bot | `gh api repos/<o>/<r>/collaborators/9atatimer-bot/permission` reads `write` or `admin` |
| Local hooks | the repo's `prepare` script (husky and the hooks package) and its tracked `.husky/*.example` | the agent runs `direnv exec . pnpm install --frozen-lockfile` inside every checkout and every new worktree | `git hook run pre-commit` runs the suite, and blocks on the default branch |
| Landing bot | the infra repo's GitHub root (repo map, enablement list) and the repo's `tedium.toml` | owner applies the root on the laptop | `tedium ping`, then `dryrun`, then `land` on a throwaway PR |
| Gate scope | the repo's `.github/ci-scope.table` and the two calls in its gate workflow: `ci-scope select` in the first job, `ci-scope verdict` in the required one | none in the repo: `ci-scope` comes with a runner provisioned from the acquire rail, never as a dependency (the sdlc skill, Fleet tooling -- look first, build once, depend never). Confirm the command answers on the runner the gate uses before the gate depends on it; a GitHub-hosted runner does not have it | `ci-scope check` passes; a docs-only PR skips the suites and stays green; a PR touching the table or the gate workflow runs every suite |
| Packages token | the repo's install step | owner seeds the read token, per repo on a user account | `gate`'s install step passes, not 403 |
| ci.magic | the repo's workflow and root `ci.magic` | owner seeds the secret per repo on a user account, or adds the repo to the org secret | the PR comment is a verdict; a green "skipped" judges nothing and still satisfies the landing bot |
| OCR on Demand | the repo's caller workflow, pinned to one reusable-workflow commit | owner runs the seeding tool | `/ocr` on a PR posts a review |
| Server workflow | the infra repo's server config: one workflow per routine-apply root, `op://` reads only | its merge deploys the server | the server's deploy run after the merge is green |
| Server account | the server's service-account spec, naming every vault a minting root it serves writes | owner re-mints on the laptop; the server is redeployed | a server plan of a root that reads a new vault succeeds |
| Tokens and state | the infra repo's tokens root: a CI token per tier, its derived state key pair, each tier's state bucket, the Access root's token | the server applies it | each item lists its field labels; each token verifies read-only; both buckets exist |
| Access gate | the infra repo's Access root | the server applies it before the first deploy of either tier | the unauthenticated probe returns the gate's login; each AUD is bound in the app's tier literal |
| Environments | the infra repo's GitHub root: each tier's Environment and its branch rule | owner applies the root, before the workflow that names the Environment merges | `gh api` shows the branch policy (the infra-credentials skill, GitHub secrets and variables) |
| App service accounts | one spec per tier, read-only on that tier's vault, holder the Environment secret | owner mints and seeds on the laptop | `gh secret list --env <env>` names the token |
| Deploy | the repo's tier roots and workflows, inert until a repository variable says otherwise | the enabling variable and the prod dispatch, when the owner says to deploy | the preview deploy goes green from `main`, then the probe; prod the same by dispatch |

- Load the skill that owns the rung before touching it: gates (landing,
  ci.magic, OCR), iac and infra-credentials (roots, tokens, vaults,
  service accounts), cloudflare-hosting (Access, Workers, token scopes),
  release (the deploy chain).
- The source of each per-repo secret (packages token, ci.magic, OCR)
  is in the infra repo's credential registry, in its fleet-wide and
  service-account sections. Pipe each one, `op read` into `gh secret
  set`; never through a file or an argument.
- Set the runner-pool variable if the fleet runs a pool, and check the
  repo is inside the runner installation's scope. A miss surfaces as a
  queued job that never starts.
- Check the infra repo's runbooks for the current containment rule
  before enrolling a private repo; a template runbook written when only
  a sandbox instance existed will say not to.

## Template traps

Before you fill the template, list the template repo's open issues:
each open one is a trap until it closes. The ones that recur:

- **A gate that runs every suite on every change, or a new script to
  decide which run.** The fleet's answer is ci-scope and a table
  (Rungs). Never a per-workflow `paths:` filter, which makes a required
  check absent instead of skipped, and never a new classifier script
  written for the repo. A repo that already scopes with its own script
  keeps it until ci-scope runs on its runners and its table selects at
  least what the script did (the sdlc skill, law 11); moving it is a
  change of its own, not a cleanup. In the table, a path nobody has
  named runs every suite, and a path runs nothing only when the table
  calls it inert; keep it that way when you edit it. `ci-scope explain`
  says why a path ran what it ran.
- **Hooks that never ran.** The live hooks are generated by the install,
  not tracked, so a fresh clone has none; and `core.hooksPath` is shared
  repo config while its directory is per worktree, so a new worktree
  names a directory that is missing, and git runs no hook and says
  nothing. pnpm 11 or later runs the worktree's pinned pnpm, from inside
  the worktree and under `pnpm --dir <wt> install` alike. A Corepack
  shim ahead of it on `PATH` runs its own cached version instead, so the
  install fails and generates no hooks; remove the shim (the
  style-typescript skill, Toolchain). Do the Local hooks rung before the first commit in each checkout and worktree, and
  prove it; a template that ships a check for it (a `check-hooks`
  script) is better than a sentence (the gates skill, Git Hook
  Discipline).
- **Placeholders that parse.** A syntactically valid `example.com`, an
  all-zero pin, a `replace-with-...` AUD: nothing fails until the first
  real request. A check that refuses only the known sentinels passes an
  empty or truncated paste, so it must also require each value's shape:
  an Access AUD is 64 lowercase hex characters. The deploy runs the
  check first, before any credential is loaded; write it test first.
- **workers.dev answers unless Terraform turns it off.** Wrangler's
  `workers_dev: false` acts only on `wrangler deploy`. When Terraform
  uploads the script, declare its `cloudflare_workers_script_subdomain`
  with `enabled` and `previews_enabled` false, or the Worker is public
  on `workers.dev`, behind no gate.
- **Deploys stay inert until enabled.** Every deploy job is conditional
  on a repository variable (`DEPLOY_ENABLED`), so merging the app's PR
  deploys nothing. Set it only after the Access apply, the bound AUDs
  and the Environment secrets.
- **A credential only the owner's laptop can read.** A deploy, runtime
  or smoketest credential minted into a personal vault (`Development`)
  is read by the owner's `op` alone, so that path can never run from
  CI, and moving it later is a second change in both repos. Mint each
  into the tier's headless vault from the first apply; the owner reads it
  there too.
- **A missing secret that fails nothing.** ci.magic posts a green skip,
  the adherence judge reports coverage, and an install from a lockfile
  with no private package passes; each degrades silently. Prove the
  per-repo secrets against the workflows (the turnkey reference, the
  owner's laptop session), never from a green run.
- **A scanner red on a transitive dependency.** Raise the version with a
  scoped `pnpm.overrides` entry for the vulnerable range and a comment
  naming the advisory; never lower the scanner's threshold.
- **Pins.** The OCR caller names a reusable workflow and a `tools_ref` by
  commit; both must be the same real commit. Prove it resolves. Call
  every shared workflow (OCR, adherence, review-settled) from
  `9atatimer/workflows`, never from `9atatimer/tds-utils`: tds-utils is
  private, and GitHub refuses a call into a private repository from
  another account. tds-utils's own docs (`docs/ocr-review-caller.yml`)
  are the templates. A user-account repo calls the ci.magic action from
  the user account's copy, because an org-private action does not
  resolve there.
- **Tag-pinned actions.** Pin each action by SHA and prove it resolves
  (the release skill, Supply chain).
- **A reviewer gate on production.** GitHub refuses required reviewers
  on a private repository below a paid plan; the posture file and the
  Environment rely on the `main`-only branch rule instead.
- **Item titles are identical across tiers** (the infra-credentials
  skill), so a template workflow that reads a prod-only title is
  rewritten to the shared title; the consumer varies only the vault.
- **A preview Environment open to every branch.** The fleet's app CI
  token is account-wide (Workers Scripts Write and R2 Storage Write on
  the whole account), so the preview token reaches prod's Worker and
  buckets. Both Environments then allow `main` only, and the app has no
  branch previews: the release skill's preview of a PR branch does not
  apply to it.
- **An unfilled backend.** A backend config carrying an account-id
  placeholder is filled from the infra repo's facts; `terraform init`
  fails until it is set.
- **`tedium.toml` check names** are exact strings from the checks UI;
  verify them against the workflow job names, not memory.
- **Stale runbooks.** A copied onboarding runbook states the world as it
  was when the template was cut. Reconcile it with the infra repo's
  current runbook in the same PR.
- **Access before deploy.** A Custom Domain answers as soon as it
  exists, so each hostname is gated from its first request. The AUD
  does not exist until the Access root is applied, and a re-created
  application changes it, so no deploy can run before that apply; the
  placeholder check refuses it until the AUD is bound.

## Exit

- The infra repo's PRs and the app's PR landed through the landing bot;
  every owner act is done and recorded in the registry (names only) and
  in each root's apply record.
- The first preview deploy ran unattended from `main` and its probe is
  green; the prod deploy ran by dispatch and its probe is green.
- Anything the template got wrong is an issue against the template, not
  a local patch that the next bootstrap repeats.
