# A new app on Cloudflare, turnkey

The whole bootstrap of an app hosted on Cloudflare, from "new project X
on <zone>" to preview and prod deploys that are green and verified. Each
step names who acts and the evidence that proves it. A step that needs
an earlier one says so; do not hand over a step before its evidence has
been read.

Contents:

- Who acts
- The worked example
- Before anything: the owner's first acts
- The infra repo: three PRs
- The app repo: one PR
- The owner's laptop session
- The server applies
- Deploy and verify
- Finding where a bootstrap stands

## Who acts

- **agent**: writes both repos' changes, opens the PRs and acts on
  GitHub as the bot (through `asbot` on a laptop session that runs as the
  owner), posts `atlantis plan` and `atlantis apply -p <project>` where
  the infra repo's `AGENT.md` allows it, reads every piece of evidence,
  and makes the tier vaults with `op vault create` (the owner approves
  the `op` prompt; no secret is read).
  Never a bare `atlantis apply`, which applies every planned project.
- **server**: the infra repo's plan/apply server (the Terraform Tower),
  which applies a served root on a mergeable PR when it is told to.
- **owner-phone**: an act the owner can do from any device: approve a
  PR, grant a collaborator in the GitHub
  web UI, retire a service account, dispatch a workflow.
- **owner-laptop**: an act that raises an `op` prompt or needs the
  owner's own GitHub token on the laptop. Every one of them goes in the
  single laptop session below.

When the permission classifier refuses an act this file gives the
agent (an `atlantis apply -p` comment, for one), hand it to the owner
as one `!` line and carry on with the rest.

## The worked example

The infra repo's `ops/terraform/maddoxopoly-tokens` and
`ops/terraform/maddoxopoly-access`, their READMEs ("Owner acts, in
order"), the service-account specs
`ops/credentials/service-accounts/maddoxopoly-sa-<tier>.yaml`, and the
app's runbooks `docs/ops/preview-deploy.md` and `docs/ops/prod-deploy.md`
in 9atatimer/maddoxopoly. Copy their shape. Do not copy their names,
plan counts or app-specific steps.

## Before anything: the owner's first acts

These need no laptop and no `op`, except the vaults, which the agent
makes in the first `op` prompt; ask for the rest together, at the start.

- **Create the repo** from the template (owner-phone or owner-laptop).
  Evidence: `gh repo view <o>/<r> --json visibility,templateRepository`.
- **Grant the bot push** (owner): `gh api -X PUT
  repos/<o>/<r>/collaborators/9atatimer-bot -f permission=push` as the
  owner, or the repo's collaborator settings on the web. Then the agent
  accepts as the bot: find the id in `asbot gh api
  user/repository_invitations` and `asbot gh api -X PATCH
  user/repository_invitations/<id>`. Evidence: `asbot gh api
  repos/<o>/<r>/collaborators/9atatimer-bot/permission --jq .permission`
  reads `write` or `admin`. Without it the bot reads 404 on the repo and
  can neither push nor open a PR.
- **Make one headless vault per tier** (agent, on the laptop, without
  asking first), named `Infra-Svc-<App>-Nonprod` and
  `Infra-Svc-<App>-Prod`:
  `op vault create <name> --description '<what it serves>' --format json | jq '{id,name}'`.
  The `id` is the vault's UUID. The CLI has no service-account access
  setting; the app service account's mint is the proof that one can
  open the vault. The UUIDs come first
  because every later step names them, and because the server's service
  account can gain a vault only by a re-mint (The owner's laptop
  session), so both vaults must exist before that one re-mint.

## The infra repo: three PRs

All agent work, as the bot. Load the iac and infra-credentials skills
first, and read the infra repo's runbook for its plan/apply server
("Enabling a root", "Rotate the service account").

### PR A: roots, server workflow, specs, records

- **Tokens root** `ops/terraform/<app>-tokens`, credential minting,
  served by the server's `minting` workflow. It mints account-owned
  tokens only (no slot under the user-token cap): per tier a CI token
  (Workers Scripts Write and R2 Storage Write on the account; Workers
  Routes Write, DNS Write and Zone Read on the zone) written as a
  PASSWORD item into that tier's vault, the tier's `terraform-state-r2`
  LOGIN item derived from it (the S3 pair), and the tier's state bucket;
  and the Access root's token, written into the vault the server's
  Access workflow reads. The state buckets live here, not in a state
  root per tier: a bucket needs the account-level credential this root
  already holds, so a separate root adds an apply and no boundary. There
  is no laptop edge token: the laptop reads the CI item with the owner's
  own `op`.
- **Inputs as reviewed code.** Every input the server needs (the vault
  UUIDs, the Access addresses) is in a committed `decisions.auto.tfvars`
  in the root. The server never reads a laptop's gitignored
  `terraform.tfvars`, and an input that is unset fails validation
  instead of planning a placeholder.
- **Access root** `ops/terraform/<app>-access`, routine apply, one
  application per tier hostname sharing one policy, One-Time PIN only
  (the cloudflare-hosting skill, the Access playbook). It reads its
  token only by `op://` reference.
- **Server workflow** for the Access root in the server's config
  (`services/terraform-tower/repos.yaml`): `op read` steps only, no
  literal value, and the workflow named in `allowed_workflows`. The
  merge deploys the server; the workflow must be live before any
  `atlantis.yaml` on `main` names it, or every Atlantis command on every
  PR fails.
- **The tokens project** in `atlantis.yaml`, on the existing `minting`
  workflow. It cannot plan on this PR: the server reads the project list
  from `main`.
- **GitHub root entries** (`ops/terraform/github`): the repo in the
  repo map and the landing bot's enablement list, and both Environments,
  `main` only. The app's CI token is account-wide, so the preview token
  reaches prod's Worker and buckets; a preview Environment open to every
  branch lets any pushed branch that edits the workflow reach prod.
- **Service-account specs**: the server's spec gains both vaults with
  `read_items` and `write_items`; one app spec per tier with
  `read_items` on that tier's vault only and the tier's Environment
  secret as its holder.
- **Records**: the vaults and service accounts in the credential
  registry, a section for the app listing every secret and variable it
  reads, the module index rows (Live: not yet), and the authority table
  in the infra repo's `AGENT.md`.

Evidence: `terraform fmt -check` and `validate` on each new root; the
spec check (`sa.py check <spec>`) needs no `op` and runs in the PR. The
owner approves (owner-phone); the agent lands it. Then the server's
deploy run on `main` is green.

### PR B: the Access project

After PR A's server deploy is green: the Access root's project in
`atlantis.yaml`, on its new workflow. Owner approves (owner-phone); the
agent lands it.

### PR C: the applies and their records

The server applies only a mergeable PR, and plans it as merged with
`main`. Open PR C touching only a path the infra repo's CODEOWNERS
leaves unowned (a line under `docs/`), so it is mergeable without
waiting for an approval. On it, once the laptop session's server
re-mint is live:

- `atlantis plan -p <app>-tokens`, read the plan against the README's
  expected count, then `atlantis apply -p <app>-tokens`.
- `atlantis plan -p <app>-access`, read it, then `atlantis apply -p
  <app>-access`.
- An apply that answers "no current plan status found; run `atlantis
  plan` before apply" has lost its plan: post `atlantis plan -p
  <project>` again, read it, then `atlantis apply -p <project>` again.
- Wait for the server's reply to your comment, not for `gh pr checks
  --watch`: the server sets its pending statuses a few seconds after the
  comment, so a checks watch started at once sees nothing pending and
  returns before the plan exists. The wait is one `run_in_background`
  command that exits on the first comment by the server's bot login (the
  infra repo's server runbook) newer than the one you posted.

Then push the records onto PR C: each root's Live column in the module
index, its registry rows, the apply dates in each README. These paths
are owned, so the owner approves before the agent lands it. Never land
PR C before the applies: the server refuses a closed PR.

## The app repo: one PR

Agent work, as the bot, in a worktree with the Local hooks rung proved.
Load the release and cloudflare-hosting skills.

- The template filled in, every trap in SKILL.md's Template traps
  handled, and each tier's literals set from the infra repo's facts.
  The Access AUDs stay placeholders until the server applies the Access
  root; the placeholder check refuses a deploy until they are bound.
- Deploy workflows: preview deploys on every push to `main`, prod by
  dispatch only, both inert until `DEPLOY_ENABLED` is `true`.
- `op://` references name each vault by UUID.
- The app's runbooks: a "One-time bootstrap" list in the order of this
  file, and Verify, Roll back and Debug sections.

It lands only after the GitHub root apply (an Environment that a
workflow names before it is declared is created open to every branch).
Bind the AUDs in it before it lands, or in a follow-up PR; either way
before deploys are enabled.

## The owner's laptop session

One sitting, after PR A has landed. Before it starts, give the owner the
list below in this order; then hand over one `!` line at a time and read
its evidence before the next. Each command is in the README or runbook
named; copy it from there, do not rebuild it.

- **GitHub root plan, then apply** (owner-laptop: the owner's own GitHub
  token and the root's env file, by its README). It enrolls the repo in
  the landing bot (Protect and Landing rulesets, Landing requiring
  `gate`) and creates both Environments. An Environment that already
  exists is imported first. Evidence: the plan adds exactly the repo's
  rulesets, Environments and branch policies; afterwards `gh api
  repos/<o>/<r>/environments/<env> --jq .deployment_branch_policy`
  shows `custom_branch_policies: true` and the
  `deployment-branch-policies` read lists `main` alone, for each
  Environment.
- **Re-mint the server's service account** (owner-laptop):
  `sa.py check`, then `sa.py mint <spec> | sa.py seed <spec>` on the
  server's spec, by the server runbook's "Rotate the service account".
  A 1Password service account's vaults cannot change after it is
  created, so this is the only way the server can write the new vaults.
  Evidence: the seed reports each holder written.
- **Mint each app service account** (owner-laptop): `sa.py check`, then
  `sa.py mint <spec> | sa.py seed <spec>`, per tier. The seed writes the
  token straight into the Environment secret, so it needs the GitHub
  root applied first. Evidence: `gh secret list --env <env> -R <o>/<r>`
  names `OP_SERVICE_ACCOUNT_TOKEN` for each Environment.
- **Seed the per-repo secrets no root declares** (owner-laptop), each
  piped from `op read` into `gh secret set -R <o>/<r>`, with the source
  reference from the credential registry's sections named here:
  - `GH_PAT_NAATM_PACKAGES_RO` (the fleet-wide section of that name);
    without it `gate`'s install fails 401 or 403. pnpm checks every
    lockfile entry's registry metadata before it installs, even under
    `--filter`, so one `@nine-at-a-time-media/*` package anywhere in the
    lockfile needs it in every job that installs (pnpm 12.18, 9atatimer/g1n1
    PR#226: `401 Unauthorized` on `npm.pkg.github.com`).
  - `CI_MAGIC_OP_SA_TOKEN` (the ci.magic row of Service accounts);
    without it ci.magic posts a green skip that judges nothing, and the
    landing bot accepts it. Add the repo to `EXPECTED_REPO_HOLDERS` in
    `ops/credentials/rotations/ci-magic.conf` in the same change.
  - `ADHERENCE_OP_SA_TOKEN` (the "Adherence gate callers" row of Service
    accounts), when the repo calls `adherence.yml`; without it the judge
    passes and logs "the judged checks are coverage", so no judged
    finding ever blocks. Add the repo to `EXPECTED_REPO_HOLDERS` in the
    infra repo's `ops/credentials/rotations/adherence.conf` in the same
    change: the rotation script stops on a holder the config does not
    name.
  - OCR on Demand: tds-utils `bin/seed-ocr-review` sets
    `OLLAMA_GATEWAY_OP_SA_TOKEN` and its variables (the registry's
    Ollama Gateway section lists the holders; add the repo there).
  On an organization repo, a secret the org already holds needs the
  repo added to its repository list instead.
  Evidence: every name this prints, except `GITHUB_TOKEN`, is in
  `gh secret list -R <o>/<r>`, in the org secrets the repo reads
  (`gh api repos/<o>/<r>/actions/organization-secrets`), or in an
  Environment's list:

  ```bash
  grep -ho 'secrets\.[A-Z0-9_]*' .github/workflows/*.yml | sort -u
  ```

  A missing secret often fails nothing, so run the comparison; a green
  run is no evidence.

After the session, with no laptop:

- **Redeploy the server** so a running instance holds the new token:
  dispatch the server's deploy workflow on `main` (owner-phone, or the
  agent when the owner says to). A running instance keeps the token it
  started with. Evidence: `atlantis plan -p <app>-tokens` on PR C
  passes the `op read` of a new vault; a 403 there means the old
  instance is still running (the server runbook, "Restart the
  container").
- **Retire the old server account** (owner-phone, 1password.com) only
  after that plan is green.
- **Re-sync the landing bot's reviewers** (owner-phone), after the
  GitHub root apply and the bot's push grant: open the landing bot's
  `api/admin/sync-project?project=<repo id>` page (the host is in the
  infra repo's landing-bot runbook; the page is behind Access; the id
  is `gh api repos/<o>/<r> --jq .id`). The landing bot copies who may
  `/land` from GitHub only when this page is opened, so until then the
  bot's `/land` answers "Permission denied". Evidence: the bot's `/land`
  on the app PR is queued, not refused.
- Put each service account's expiry in the registry and the owner's
  calendar; a lapsed account fails every read.

## The server applies

On PR C, by the agent. Evidence after the tokens apply:
`op item get <item> --vault <uuid> --format json` lists `password` on
the CI item and `username` and `password` on `terraform-state-r2`, in
each tier vault (labels only); each token answers `active` on the
account-token verify endpoint, the header on stdin; both buckets exist.
After the Access apply: the root's outputs carry `preview_aud` and
`prod_aud`, and the readiness ladder
(`ops/terraform/access-smoketest.sh <host>` in the infra repo) stops at
its `dns` rung, because no Worker exists yet.

## Deploy and verify

- **Bind the AUDs** (agent): each tier's `access_aud` literal set from
  the Access root's output. Evidence: the placeholder check prints `ok`
  for each tier root.
- **Enable deploys** (the owner says; the agent or owner-phone):
  `gh variable set DEPLOY_ENABLED --body true -R <o>/<r>`. Evidence:
  `gh variable list` shows it.
- **First preview deploy**: the next merge to `main`, or a dispatch on
  `main`; GitHub lists a workflow for dispatch only once it is on
  `main`. Set `DEPLOY_ENABLED` (after the AUDs are bound) before the
  merge that should deploy, or that merge's run is skipped and a
  dispatch is needed. The first probe can fail in two ways, in this
  order, while the new Custom Domain settles: `Could not resolve host`,
  then a TLS failure while the certificate is issued. Wait until `curl
  -s -o /dev/null -w '%{http_code}' https://<host>/` answers `302` (the
  Access login), then `gh run rerun <run id> --failed`.
  Evidence: the run is green, its gate probe included.
- **Verify preview**: the readiness ladder reaches `gate PASS`, and a
  signed-in request to the health endpoint answers `200` with the tier
  and the deployed commit (the cloudflare-hosting skill, Verification
  and diagnosis).
- **Rehearse the rollback**: deploy once more so the Worker has a second
  version, promote the first, check that it serves, promote the second
  again. Record both results with the run URLs in the PR that closes the
  bootstrap.
- **First prod deploy** (the owner says): dispatch the prod workflow on
  `main`, then the same ladder and signed-in check on the prod
  hostname. Evidence: the run URL and the ladder's output.
- **Close out**: the app's runbooks and the infra repo's records name
  every apply and seed with its date; every template defect met on the
  way is an issue on the template repo.

## Finding where a bootstrap stands

When you pick up a bootstrap, read the evidence for every step from the
first, and stop at the first step whose evidence is missing; that step
is the next one to hand over. The evidence that needs no secret and no
`op` prompt:

- the bot's grant: the collaborator permission read
- each infra PR: `gh pr view`, and the server's deploy runs on `main`
- each served root: its plan comment on a PR, and the module index's
  Live column
- the server's service account: a plan of a root that reads a new vault
- the Environments: their branch policy through `gh api`, not their
  existence
- the Environment and repo secrets: `gh secret list`, names only
- the AUDs: the placeholder check on each tier root
- the deploys: `gh run list --workflow <deploy workflow>`

The vaults and items need `op`, so the owner approves each prompt at the
laptop: read them only in the laptop session, field labels only.
