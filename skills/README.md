# Skills (canonical source)

This tree is the canonical source of agent skills for the fleet, in the open
SKILL.md format: one directory per skill, containing a `SKILL.md` with YAML
frontmatter (`name`, `description`). The format is natively supported by
Claude Code, Codex CLI, Gemini CLI, Copilot, OpenCode, Cursor, and others;
each agent's lazy skill discovery replaces the old hand-rolled
`SKILL.INDEX.md` dispatch.

## The phase spine

The skills are organized around the eight-phase SDLC. The `sdlc` skill is
the spine -- the always-in-effect laws and which skill owns which phase --
and is the one to load first when unsure:

| Phase | Skill |
|---|---|
| 1 Concept | `concept` (+ `ux-brief`) |
| 2 Design | `design` |
| 3 Architecture | `architecture` |
| 3b Planning | `planning` (+ `todo-plan`) |
| 4 Behaviors | `testing` + `testing-{node,nuxt,python}` |
| 5 Code | `coding` + `style-{bash,python,typescript}` |
| 6 Gates | `gates` |
| 7 Release | `release` |
| 7a As-built | `as-built` |
| 8 Retrospective | `retrospective` |

`github-workflow`, `markdown`, `tech-radar`, `wrapup` (the session
epilogue, typically invoked as `/wrapup`), and the tool skills
(`architecture-views`, `chrome-mcp`, `clai`, `decision-models`, `knowledge-base`,
`lmde-dashboards`, `tiddlywiki`) are not phases -- they
are loaded whenever their subject comes up. `chief-of-staff` is also
not a phase: it is loaded when an agent is about to ask the owner a
question, and holds the Picks list and the chief of staff that rules
Decide or Escalate on the brief it is given. `shepherd` is loaded when
the owner hands a session an existing PR to drive to merged; it makes
that PR the session's own under the `github-workflow` and `gates` rules.

Neither are the platform skills. `iac` is the umbrella for declared
infrastructure (where Terraform lives, authority, state); the Cloudflare
pair hangs under it: `cloudflare-hosting` for anything served from a
Cloudflare account and `cloudflare-think` for an AI assistant built on
`@cloudflare/think`. `iac` and `cloudflare-hosting` are the sre's
territory (phase 7 and the as-built); `cloudflare-think` is loaded by
whoever is coding the assistant (phase 5). Three more hang under `iac`:
`gcp-ops` and `aws-ops` carry one provider surface each, and
`infra-credentials` carries provisioning and governing credentials (the
`release` skill carries consuming them). `infra-handoff` is the
`/infra-handoff` command that ends an infra change with the block the
human applies from. `cloudflare-one-devices` carries devices enrolled in a
Zero Trust organization with the WARP client: device profiles, the split
tunnel and fallback domains, private hostname routes, and running
Tailscale beside WARP.

`sideload-builds` hangs under `release`: a debug APK delivered to the
owner's own devices through Dropbox, outside any store, with the gotchas
every repo that does it has collected.

The laptop has two platform skills of its own. `lmde-daemons` carries a
long-lived LMDE service under launchd: supervision, the Keychain as a
daemon's runtime copy of a vault credential, never raising a dialog
unattended, and Seatbelt confinement gated by a probe. `lmde-tunnels`
carries exposing one off the laptop through a Cloudflare tunnel and
Access; its edge is terraform under `iac` and `infra-credentials`, and
its connector is an `lmde-daemons` daemon. Both name the tested
mechanics in tds-utils `lmde/components/` rather than restating them.

## How it is consumed

Two components split the job, and the boundary between them matters:

- **lmde owns acquisition.** `lmde acquire` installs the published
  `@nine-at-a-time-media/skills` package and leaves the payload at the
  boundary path `~/.local/lib/node_modules/@nine-at-a-time-media/skills`.
- **clai owns configuration.** `clai provision` reads that path and syncs
  the tree into every agent's skill directory at each new session --
  symlinks on a laptop, copies in ephemeral sandboxes (the containers are
  discarded, so symlink sources would not survive).

See
[LMDE.DESIGN.md](https://github.com/9atatimer/tds-utils/blob/master/docs/design/LMDE.DESIGN.md)
section 2 for that boundary and
[PROVISION.DESIGN.md](https://github.com/9atatimer/tds-utils/blob/master/docs/design/PROVISION.DESIGN.md)
for the sync itself.

Skills float to registry latest -- there is no version to pin and no human
rollout step -- but they are **not** unpublished. This repository publishes
the payload on every merge to `main`, and that publish is the rollout.

## Before authoring a skill

Fetch `main` and grep it for the topic first (`git fetch origin main &&
git grep -il '<topic>' origin/main -- skills agents`). Sessions run in
parallel and skills float to registry latest, so a skill on the same
subject may have landed since your session started -- the provisioner's
session-resume report lists new skill directories, and that list is
your signal. When one exists, extend it or hang a narrower skill under
it; two umbrellas for one subject leave every consumer loading the wrong
one. The infra work of 2026-09 authored `infra` and `cloudflare-ops`
against a main that had just gained `iac` and `cloudflare-hosting`; both
were retired unpublished.

## Pure-shared and machine-overwritten

Provision owns this managed skill set and overwrites it freely on every run.
Do NOT customize a shared skill in place in a consuming repo -- provision
warns loudly on unexpected local edits (straggler detector) and the next run
replaces them. Repo-specific customization goes through two mechanisms, per
PROVISION.DESIGN.md:

- Parametric (repo owner, default branch, merge style, ...): the shared skill
  stays pure logic and either **derives** the fact at runtime (`gh repo view`,
  pinned to the origin URL) or reads it from the consuming repo's agent
  instruction file (`AGENT.md` / `AGENTS.md` / `CLAUDE.md`), which is the
  canonical home for repo policy. **Nothing repo-owned goes inside
  a skill directory** -- provision owns that tree and overwrites it.
- Behavioral (a repo whose flow genuinely diverges): the repo commits its own
  skill of the same name at project scope; native skill precedence (project
  shadows managed) makes closest-win.

An earlier design had the shared skill read a repo-owned `LOCAL.md` sibling
file inside the skill directory. That is retired -- it cannot work when skills
are provisioned as symlinks to one shared tree. See "The LOCAL.md misstep" in
`TODO_PLAN.md`.

## Legacy channel

`packages/naatm-prompts` (the flat `prompts/*.md` files plus
`naatm-prompts sync`) remains available as a legacy channel for existing
template-base consumers during the migration. As of tds-utils#179 the flat
payload is a strict content-subset of this `skills/` tree: every unique
rule was ported up here, new content lands ONLY here, and the flat files
must not be edited independently. The retirement decision for
naatm-prompts is design Open Question 4.
