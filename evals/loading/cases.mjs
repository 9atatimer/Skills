// cases.mjs -- the loading cases (skill-creator's method): for each skill,
// ten prompts that should load it and ten near-misses that should not.
// A near-miss belongs to a neighbouring skill, named in the comment, so a
// description that overreaches shows up as a falseLoad. Started with the
// four skills whose descriptions Skills PR#90 made overlap.

const yes = (skill, prompts) => prompts.map((prompt) => ({ skill, expect: true, prompt }));
const no = (skill, prompts) => prompts.map((prompt) => ({ skill, expect: false, prompt }));

export const CASES = [
  ...yes("plannotator-install", [
    "Plannotator is not on PATH. Install it.",
    "My hook says plannotator: command not found. Fix the install.",
    "Build Plannotator from the latest published release tag.",
    "Update the installed Plannotator binary to a stable release.",
    "Release the rebuilt Plannotator binary on this laptop.",
    "Rebuild our Plannotator fork at a release point.",
    "The Plannotator executable is broken. Diagnose its installation.",
    "How do I roll back the installed Plannotator binary?",
    "Before installing Plannotator, how do I verify the candidate build?",
    "Which commit should I use to build the Plannotator CLI?",
  ]),
  ...no("plannotator-install", [
    "Open this Markdown file for annotation in Plannotator.", // plannotator-annotate
    "Review my current diff in Plannotator.", // plannotator-review
    "Annotate the last assistant message in Plannotator.", // plannotator-last
    "How do I export a Plannotator guided review?", // plannotator
    "List live Plannotator sessions.", // plannotator
    "Review a GitHub pull request for bugs.", // gates
    "Build an architecture view for this repo.", // architecture-views
    "Install the skill-creator skill.", // skill-installer
    "Write a release runbook for our worker.", // release
    "Design a new document review feature.", // design
  ]),
  ...yes("gates", [
    "CI is red on my PR. What do I do?",
    "Copilot left five review comments on my pull request. How should I triage them?",
    "Can I lower the coverage threshold so my PR goes green?",
    "The review-settled status is failing on my PR. Why, and what now?",
    "How many times am I allowed to re-request a Copilot review on one PR?",
    "The gitleaks pre-commit hook fails because there's no docker daemon here. How do I commit?",
    "I fixed a typo Copilot flagged. Do I request another review?",
    "A review bot's finding looks wrong to me. How do I respond to it?",
    "Should a PR that only changes the README get a Copilot review?",
    "Copilot's review body has a 'Previously missed' section with no threads. Does it matter?",
  ]),
  ...no("gates", [
    "Push my branch to my fork and open a PR against upstream.", // github-workflow
    "Write unit tests for this parser.", // testing
    "Record the lesson from this bug in TODO_PLAN.md.", // todo-plan
    "Run a reviewer panel over my design doc draft.", // designomatic
    "Replace the em-dashes in this README with ASCII.", // markdown
    "What should I name my feature branch?", // github-workflow
    "Deploy this worker to production.", // release
    "File a GitHub issue for the bug I just found.", // github-workflow
    "Set up a terraform backend for this module.", // iac
    "Break this approved design into phased tasks.", // planning
  ]),
  ...yes("self-review", [
    "Review my diff for bugs before I open the PR.",
    "Run an adversarial review of the changes on my branch.",
    "I wrote this code. Check it for defects before Copilot sees it.",
    "Is Open Code Review set up as my review engine, and how do I bind it?",
    "How many review dimensions should I run on a 50-line change?",
    "Post the self-review ledger on my PR.",
    "A finder flagged a possible null dereference. How do I verify it before fixing?",
    "My self-review found a typo. Do I re-review after fixing it?",
    "My own review of my branch turned up twelve findings. How do I triage them?",
    "Review my changes to a skill file before I PR them.",
  ]),
  ...no("self-review", [
    "Copilot left comments on my PR. How do I handle them?", // gates
    "Get a reviewer panel's opinion on my design record.", // designomatic
    "Open a pull request for my branch.", // github-workflow
    "Write tests for the new endpoint first.", // testing
    "Make this markdown file ASCII-only.", // markdown
    "CI failed on my PR with a lint error.", // gates
    "Should we adopt this new library? Check the radar.", // tech-radar
    "Record the as-built for the component we just shipped.", // as-built
    "Run the retrospective for the feature that landed.", // retrospective
    "Turn the approved design into a task plan.", // planning
  ]),
  ...yes("github-workflow", [
    "Push my branch and open a PR.",
    "What's the branch naming rule for agents here?",
    "Set up my fork as origin and the main repo as upstream.",
    "File a GitHub issue for this defect.",
    "How do I link a PR in chat so it's unambiguous?",
    "My PR already merged but I have two more commits. What do I do with them?",
    "Should I open my PR as a draft?",
    "Which gh command creates the pull request?",
    "What goes in the body of a bug issue?",
    "My PR is green and approved. How does it land on a tedium repo?",
  ]),
  ...no("github-workflow", [
    "CI went red after my last push.", // gates
    "Copilot asked for changes on my PR. Triage them.", // gates
    "Adversarially review my diff before the PR.", // self-review
    "Review my design doc with a panel.", // designomatic
    "Write the failing test first for this bug.", // testing
    "Convert the curly quotes in this doc to straight ones.", // markdown
    "Ship this release to production.", // release
    "Add a Cloudflare R2 bucket in terraform.", // iac
    "Sequence these tasks with blocked_by.", // planning
    "The lint hook rejects my commit. How do I fix it?", // gates
  ]),
  ...yes("designomatic", [
    "Review my design doc draft before I ask a human to read it.",
    "Run a reviewer panel on docs/design/DESIGN.CACHE.md.",
    "Which panel do I use for a seam review?",
    "Get a second opinion on the design record I just wrote.",
    "My design draft promises nothing checkable. Test whether its goals are falsifiable.",
    "The panel run failed partway. Where are its outputs?",
    "Add a security-minded persona to our design review panel.",
    "Check my phase-3 seam map before I request approval.",
    "Is this early design sketch worth continuing? Give it a quick panel pass.",
    "Can an agent amend a merged design record with the panel?",
  ]),
  ...no("designomatic", [
    "Write a design doc for the new sync feature.", // design
    "Review my code diff for bugs.", // self-review
    "Copilot reviewed my PR; triage its comments.", // gates
    "Open a PR for the design doc.", // github-workflow
    "Fix the em-dashes in the design doc.", // markdown
    "Write tests for the cache layer.", // testing
    "Name the seams this change adds.", // architecture
    "Break the approved design into phases.", // planning
    "Turn my rough idea into a statement of work.", // concept
    "Walk the frozen design against what shipped.", // retrospective
  ]),
  ...yes("lmde-daemons", [
    "Add a LaunchAgent so my local webhook listener starts at login and restarts if it crashes.",
    "My launchd service pops up Keychain password dialogs every time it restarts. How do I stop that?",
    "Where should a laptop daemon keep the API token it needs at login, when 1Password is still locked?",
    "Write the setup.sh install and uninstall for a new LMDE component.",
    "HAProxy under launchd tops out at about 100 connections. Why?",
    "Run the local model server under sandbox-exec so it cannot read ~/.ssh.",
    "My launcher script retries in a loop when its config file is missing. What should it do instead?",
    "cloudflared started a tunnel I did not expect when its token was empty. How should its launcher prevent that?",
    "I'm adding a second ollama instance on the laptop. How do I prove the everyday one is left alone?",
    "The sandbox profile looks right to me. Can the launcher skip the probe and just start the service?",
  ]),
  ...no("lmde-daemons", [
    "Add the Access application and service token for the laptop tunnel's hostname.", // lmde-tunnels
    "Build a Grafana dashboard for the gateway's request counts.", // lmde-dashboards
    "Mint a new Cloudflare API token for the deploy workflow.", // infra-credentials
    "Write the GitHub Actions workflow that deploys the worker to preview.", // release
    "Set up a Cloudflare Worker with a KV binding.", // cloudflare-hosting
    "Restructure this bash script into header, helpers and a main function.", // style-bash
    "Should we add Redis as a dependency? Check the radar first.", // tech-radar
    "Plan the terraform for a new R2 bucket.", // iac
    "Rotate the service-account token the CI workflow reads from 1Password.", // infra-credentials
    "Make the tunnel's ingress admit only /v1/models.", // lmde-tunnels
  ]),
  ...yes("lmde-tunnels", [
    "Expose my laptop's local API to GitHub Actions through a Cloudflare tunnel.",
    "Write the cloudflared ingress rules so only /v1/chat/completions gets through.",
    "Add a second consumer with its own service token to the laptop gateway's Access policy.",
    "Revoke the CI caller's access to the endpoint served from my laptop.",
    "Callers of my laptop endpoint get a 524 after 100 seconds on a cold model load. What should the route do?",
    "Which 1Password vault should the tunnel's run token go in?",
    "Can the Access policy in front of my laptop tunnel just use any_valid_service_token?",
    "What hostname should the new laptop webhook endpoint get, and does it need a preview tier?",
    "How do I check that the tunnel's origin port still reaches the proxy layer and not some other listener?",
    "The human just applied the new tunnel module. What do I verify, and how?",
  ]),
  ...no("lmde-tunnels", [
    "Give the cloudflared LaunchAgent a throttled restart on crash.", // lmde-daemons
    "Deploy the Nuxt app to Cloudflare Workers on a custom domain.", // cloudflare-hosting
    "Gate the preview Worker's hostname with Cloudflare Access.", // cloudflare-hosting
    "Move this terraform root to a new directory with an empty plan.", // iac
    "Keep the daemon's runtime credential in the Keychain without ever raising a dialog.", // lmde-daemons
    "Add a GitHub secret for the 1Password service account.", // infra-credentials
    "Diagnose why the deploy workflow's op:// reference resolves empty.", // release
    "Add an R2 bucket for the archive in terraform.", // iac
    "Sandbox the local inference server so it cannot read my home directory.", // lmde-daemons
    "Wire a Think chat assistant into the product's worker.", // cloudflare-think
  ]),
  ...yes("cloudflare-one-devices", [
    "Tailscale on my Mac is stuck at starting since I enrolled it in our Zero Trust org with WARP.",
    "Move this laptop's WARP client from one Cloudflare One organization to another.",
    "Add Tailscale's DERP relays to the WARP split-tunnel exclude list.",
    "MagicDNS names stop resolving whenever WARP is connected. What do I add?",
    "warp-cli says Account type: Free after I enrolled. Why isn't it in the team?",
    "I changed the default device profile's split tunnel but my phone still has the old list.",
    "Which IP range does Gateway hand out for a private hostname route to my cloudflared tunnel?",
    "Should I delete the onboarding device profile the dashboard created?",
    "tailscale netcheck shows UDP false while Cloudflare WARP is on.",
    "Write the terraform for the WARP device profile's local domain fallback list.",
  ]),
  ...no("cloudflare-one-devices", [
    "Publish the laptop's webhook receiver to the internet through cloudflared behind Access.", // lmde-tunnels
    "Put the staging marketplace Worker behind a Cloudflare Access login.", // cloudflare-hosting
    "Bind a D1 database to my Worker and deploy it to preview.", // cloudflare-hosting
    "Split this terraform root into one directory per tier.", // iac
    "Create a scoped Cloudflare token for the Access terraform root.", // infra-credentials
    "Keep the cloudflared connector on my laptop running after a reboot.", // lmde-daemons
    "Import the hand-made DNS record into terraform without recreating it.", // iac
    "Read the signed-in user's email from the Access JWT inside the Worker.", // cloudflare-hosting
    "Allow only the /health path through the laptop tunnel's ingress.", // lmde-tunnels
    "Seed the 1Password service-account token as a GitHub environment secret.", // infra-credentials
  ]),
  ...yes("agent-instructions", [
    "Write a new skill for running database migrations.",
    "Our AGENT.md is 700 lines. Trim it.",
    "Add a rule to AGENT.md that agents open one PR per repo per session.",
    "The gates skill doesn't load when I ask about review turns. Fix its description.",
    "How long should a SKILL.md be before I split it into reference files?",
    "Should I write IMPORTANT in capitals so the agent stops skipping this rule in CLAUDE.md?",
    "Review this change to the global agent instruction file before I land it.",
    "This skill section tells the story of the incident that caused the rule. Is that right?",
    "Does this rule go in AGENT.md, in a skill, or in a hook?",
    "Write a new persona under agents/ for a database reviewer.",
  ]),
  ...no("agent-instructions", [
    "Add this unsettled lesson to TODO_PLAN.md's Lessons Learned.", // todo-plan
    "Convert the numbered list in this design doc to bullets.", // markdown
    "Write the PR description for this branch.", // technical-writing
    "Write a runbook for rotating the signing key.", // technical-writing
    "Route the lessons from this retrospective to the right layer.", // retrospective
    "Write the system prompt our product's support assistant sends to the model.", // coding
    "Add a codex overlay hook that sets its MCP servers at launch.", // clai
    "Choose the reviewer personas for the panel over my design doc draft.", // designomatic
    "A review bot flagged my PR. Do I fix it or reject it on the thread?", // gates
    "Should this yes/no judgement be a rule, a classifier or an LLM call?", // decision-models
  ]),
  ...yes("tiddlywiki", [
    "Make me a tiddlywiki that covers every Cloudflare product.",
    "Build a single-file reference wiki for Kubernetes where each concept links to the ones it depends on.",
    "Turn this product graph JSON into a navigable wiki I can open in a browser.",
    "I want one place to browse every AWS service with links to its docs and tutorials.",
    "Create a topic wiki for Postgres extensions that an agent can also navigate.",
    "Rebuild the Cloudflare tiddlywiki; the source map was updated.",
    "Add the tutorials links to the topic wiki for Stripe.",
    "Make a browsable map of the Rust async ecosystem, one page per crate, linked both ways.",
    "Give me a copy-paste command that starts a Claude session over my topic wiki.",
    "Why does the Workers tiddler in my wiki have no tutorials section?",
  ]),
  ...no("tiddlywiki", [
    "Let users upload their PDFs and ask questions about them.", // knowledge-base
    "Draw the layer graph of this repo as an HTML diagram.", // architecture-views
    "Deploy this worker to Cloudflare.", // cloudflare-hosting
    "Write a runbook for restoring the database.", // technical-writing
    "Add a Think chat assistant to the product.", // cloudflare-think
    "Write the as-built record for the API server.", // as-built
    "Fix the broken links in this README.", // markdown
    "Write a design doc for the wiki editing feature in our app.", // design
    "Choose a vector store for retrieval over our docs.", // knowledge-base
    "Should we adopt this new charting library?", // tech-radar
  ]),
  ...yes("chief-of-staff", [
    "The design does not say whether the smuggling odds are shown before the player chooses. Do I stop and ask the owner, or pick one?",
    "The owner is asleep and I have three small open questions about this feature. Should I end my turn and wait for the answers?",
    "This repo's AGENT.md says to ask the owner before coding any game rule. This rule is trivial to reverse. Do I still have to ask?",
    "Nobody specified a default page size, so I chose 50. Where do I record that choice so the owner can overrule it?",
    "Act as the chief of staff. Here is a brief with two open questions; rule on each one.",
    "Should I get the owner's confirmation before I pick the name of this internal helper, or just pick it?",
    "I cannot tell whether choosing the storage schema is a decision I can make myself or one the owner has to make.",
    "Write the brief a mediator needs to decide whether my question really needs the owner.",
    "I have four questions for the owner. How do I ask them so that one reply answers all of them?",
    "The owner overruled a choice I made on their behalf. What do I do with that ruling?",
  ]),
  ...no("chief-of-staff", [
    "The PR is green and waiting on the owner's review. Is it ready to land?", // github-workflow
    "End my response with the Actions-for-you block and the status line.", // prompts
    "The permission classifier refused my commit. What now?", // sdlc
    "Who runs terraform apply for this module, me or the human?", // iac
    "A review bot's finding looks wrong to me. Do I fix it or reject it on the thread?", // gates
    "The approved design and the code disagree. Which one do I change?", // design
    "Run a reviewer panel over my design draft before the owner reads it.", // designomatic
    "Should this yes/no judgement in our product be a rule, a classifier or an LLM call?", // decision-models
    "File a GitHub issue for the bug I found in passing.", // github-workflow
    "Turn the owner's rough idea into a statement of work and user stories.", // concept
  ]),
  ...yes("shepherd", [
    "Shepherd PR#212 in this repo until it lands.",
    "Take over the open PR on feat/login and get it merged to main.",
    "See PR#88 through to merged. I don't want to hear about it until it lands.",
    "You own this PR now. Do whatever /try and /land it needs.",
    "Get the stalled PR#40 landed on the feature branch it targets.",
    "Babysit this pull request until it merges.",
    "Another session opened PR#301 and went away. Finish landing it.",
    "Shepherd the dependency bump PR; CI is red and it has a conflict.",
    "I'm shepherding PR#17 and a reviewer wants a rewrite of the parser. Do I do it?",
    "The PR I'm shepherding got approved; what do I still owe before I /land it?",
  ]),
  ...no("shepherd", [
    "Open a PR for the branch I just pushed.", // github-workflow
    "The lint job failed on my PR after I renamed a module. How do I fix it?", // gates
    "Copilot left three comments on my PR. How do I triage them?", // gates
    "Run the adversarial review pass on my branch before anyone reads it.", // self-review
    "Should I stop and ask the owner which option to pick?", // chief-of-staff
    "My PR merged; walk the design against what shipped.", // retrospective
    "Close the issues my merged PR fixed.", // github-workflow
    "Deploy the merged change to preview.", // release
    "My own PR is green and approved. What do I comment to land it through tedium?", // github-workflow
    "Can I disable the flaky test so the gate goes green?", // gates
  ]),
  ...yes("feature-status", [
    "What features does this project have working today? Give me a status chart.",
    "Make a green/yellow/red chart of which features are done.",
    "Build a feature matrix for the 2D and 3D front-ends showing what is delivered.",
    "Refresh the feature status chart now that PR#232 landed.",
    "Which features are built but not smoketested?",
    "Give me a release-point snapshot of what a user can do today and the test that proves each.",
    "Show done versus not-done for every feature in the design records.",
    "Compare the feature status now with last week's chart and mark what moved.",
    "Produce a dated HTML page listing every feature with its evidence.",
    "I need to see the gaps at a glance: which features are absent, which are untested?",
  ]),
  ...no("feature-status", [
    "Write the as-built record for the component we just deployed.", // as-built
    "Draw the layer graph for this repo.", // architecture-views
    "Walk the frozen design against the shipped code and cut drift issues.", // retrospective
    "Add a task to the plan for the missing loan feature.", // todo-plan
    "Cut a release and write the release notes.", // release
    "Write a failing test for the new trade rule first.", // testing
    "Chart monthly revenue as a bar chart with a legend.", // built-in dataviz
    "Which skill documents the runtime topology of this service?", // architecture-views
    "Prune the finished tasks out of TODO_PLAN.md.", // todo-plan
    "Record the lessons from the feature that landed in the retrospective.", // retrospective
  ]),
  ...yes("sideload-builds", [
    "Build the debug APK and put it in the Dropbox folder so I can install it on my phone.",
    "Add a script that delivers our Android debug build through Dropbox.",
    "My phone refuses to install the new APK over the old one. Why?",
    "Plan an epic for getting this game onto my Android phone as an APK.",
    "Where should the APK delivery folder be configured for this repo?",
    "The APK script says JAVA_HOME is not set. Fix it.",
    "Write the runbook for building and sideloading the Android build.",
    "How many old APK builds should the delivery script keep in Dropbox?",
    "Sideload the latest build onto the S22U.",
    "The phone installed yesterday's APK even though I just built a new one.",
  ]),
  ...no("sideload-builds", [
    "Publish the app to the Play Store with the release key.", // release
    "Deploy the web build to preview.", // release
    "Tag version 2.1 and write its release notes.", // release
    "Mint a signing credential for the store release.", // infra-credentials
    "Add set -euo pipefail and an execution guard to tools/export.sh.", // style-bash
    "The gate job failed on my APK script PR. Triage it.", // gates
    "Write the Terraform for the preview Worker.", // iac
    "Set up the Cloudflare Worker that serves the web export.", // cloudflare-hosting
    "Open a draft PR for the export preset change.", // github-workflow
    "Write a runbook for rotating the deploy token.", // technical-writing
  ]),
  ...yes("testing", [
    "Users say the export button sometimes does nothing. Find out why.",
    "The nightly job writes an empty file about one run in ten. Track it down.",
    "Search got three times slower since last week's release. Diagnose it.",
    "CI is red on main and nobody knows why; the failing test passes locally.",
    "This test passes alone but fails when the whole suite runs.",
    "A customer reports totals off by one cent on some invoices. Find the cause.",
    "Write the failing test first for the new discount rule.",
    "Replace the mocks in these tests with fakes.",
    "Our unit tests hang on CI sometimes. Fix the suite.",
    "Debug why the websocket reconnects every thirty seconds.",
  ]),
  ...no("testing", [
    "The deploy to preview failed. Roll it back.", // release
    "Add OpenTelemetry tracing to the checkout service.", // release
    "Copilot flagged a bug on my PR. Do I fix it or reply?", // gates
    "Review my diff before I open the PR.", // self-review
    "File an issue for the crash we saw this morning.", // github-workflow
    "Write up this bug as a task with blocked_by edges.", // todo-plan
    "Lower the coverage threshold in CI to 70 percent.", // gates
    "Rewrite this skill's description so it loads more reliably.", // agent-instructions
    "Refactor the domain layer so it no longer imports fetch.", // coding
    "Write the retrospective for the feature that just landed.", // retrospective
  ]),
];
