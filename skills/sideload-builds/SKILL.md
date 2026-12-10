---
name: sideload-builds
description: "Delivering a debug build of a mobile app to the owner's own devices outside any store: an Android APK built on the laptop, signed with the machine's debug key, and dropped into a synced Dropbox folder the phone installs from. Covers the delivery script and its local config, build naming and pruning, debug signing, the runbook, the toolchain pins, the on-device check, and the gotchas collected from every repo that does it. Load when a task builds, delivers, installs or debugs a sideloaded APK, adds APK delivery to a repo, or plans an epic for one. Skip for store releases, release signing and TestFlight (release), web deploys (release, cloudflare-hosting), and CI pipelines in general (gates)."
---

# Sideload builds

A sideload build is a debug build of a mobile app that reaches the owner's
own devices without a store. The laptop builds it, signs it with the
machine's debug key, and copies it into a folder that Dropbox syncs; the
Dropbox app on the phone opens the file and Android installs it. It is
for playing and testing the product on real hardware, never for users.

This skill is the fleet's one place for how to do that and for what has
gone wrong doing it. When a sideload build teaches you something, add it
to Gotchas below in the same piece of work.

## What it is and is not

- It is developer tooling: a script and a runbook at
  `docs/ops/runbook.<app>-apk.md`, no design record and no as-built (the
  sdlc skill, Product or tooling). The script's tests and the runbook land
  in the PR that adds the script.
- When the APK is the product on a platform the records do not grant,
  the records change first. A design or architecture record that says
  "web only" is amended through the design process, and the owner's merge
  approves it, before the export or the script is built.
- It is not a release. There is no store, no release key, no version
  promise and no users beyond the owner's devices. A build headed for a
  store, or for anyone else's phone, goes through the release skill.
- Run the delivery script when the owner asks for a build. It writes only
  to the owner's own folder, so it is not a deploy, but it replaces what
  the phone installs next.

## The delivery script

One script per repo, at `scripts/<app>-apk.sh` or `tools/<app>_apk`,
following the repo's script conventions (the style-bash skill). Its
contract:

- It builds the debug APK with the repo's own toolchain: the Gradle
  wrapper for a native app, the pinned engine's headless export for a
  game engine.
- It reads its settings from `localdev.conf` at the repo root, which is
  gitignored; `localdev.conf.example` is committed and documents each one:
  - `<APP>_APK_DIR`, required: the Dropbox folder the phone installs from.
  - `<APP>_APK_KEEP`, optional, default 5: how many builds to keep.
  - `JAVA_HOME` and `ANDROID_HOME`, optional overrides for the JDK and
    the Android SDK.
- It copies the APK twice: as `<app>-<version>-<sha>.apk`, with `-dirty`
  appended when the app's sources have uncommitted changes, and as
  `<app>-latest.apk`. The versioned name says exactly what is on the
  phone; the latest copy gives the phone one stable file to open.
- It prunes all but the newest `<APP>_APK_KEEP` versioned builds, and
  never prunes the latest copy.
- It fails before building, with a message that names the setting to
  fix, when the folder, the JDK, the SDK or the export templates are
  missing.
- It prints the path it delivered. The owner waits for Dropbox on the
  laptop to finish syncing before opening the file on the phone.
- Naming and pruning have tests that need no SDK and no device.

## Signing

- A sideload build is signed with the machine's debug keystore,
  `~/.android/debug.keystore`. It is never committed, never stored in the
  vault, and never named in an export preset or build file that is
  committed.
- Android refuses to update an installed app with an APK signed by a
  different key. A build from a second laptop, or after the debug
  keystore is regenerated, needs the old app uninstalled first, which
  deletes its local data. The runbook says so.
- A release key is out of scope here; it belongs to a store release and
  to the infra-credentials skill.

## Toolchain pins

- The runbook names the JDK version, the Android SDK platform and
  build-tools versions, and how to install each through a package
  manager (never a downloaded installer script).
- Whatever the build downloads is pinned and checked: the Gradle wrapper
  by `distributionSha256Sum`, an engine's export templates by a committed
  checksum, as the repo already checks its web templates.

## The runbook

`docs/ops/runbook.<app>-apk.md` (the technical-writing skill sets its
wording) holds, in this order:

- One-time setup on the laptop: the JDK, the SDK, `localdev.conf`.
- Build and deliver: the one command, what it writes, waiting for sync.
- Install on the phone: allow installs from the Dropbox app, open
  `<app>-latest.apk`, and what Android shows on a first install and on an
  update.
- Connecting the phone to a local service, when the app needs one
  (`adb reverse` and its ports), if the app has a backend.
- Troubleshooting: each gotcha below that applies to this app.

## On the device

A human at the phone checks each new kind of build, and records the
result as an issue when something fails, with a screenshot or the
`adb logcat` lines:

- It installs from the Dropbox app and starts.
- The app's main loop runs by touch.
- Its saved state survives the app being killed from the recents list.
- Its layout fits the phone's screen, notch and cutout.

## Planning it

Plan sideload delivery for a repo as one epic issue with sub-issues, each
blocked by the one before (the github-workflow skill): the records when
the platform is new; the build target (an export preset or a Gradle
module) with debug signing and pinned templates; the delivery script and
its runbook; the on-device check.

## Gotchas

Add an entry when a sideload build surprises you: what happened, why,
and what to do. Keep the mechanism; leave out the incident.

- macOS `/usr/libexec/java_home` does not find Homebrew's keg-only
  `openjdk@NN`, because it is not registered with the system. Set
  `JAVA_HOME` to its prefix in `localdev.conf`.
- Stock macOS bash is 3.2 and has no `mapfile`. Read the build list with
  a `while read` loop so the script runs on it.
- The phone opens the file Dropbox has synced. Opening
  `<app>-latest.apk` before the laptop's Dropbox finishes uploading
  installs the previous build.
- Debug builds allow plain HTTP only where the app's network security
  config allows it. A debug build that talks to a laptop service over
  `adb reverse` needs `127.0.0.1` and `localhost` allowed, and nothing
  wider.

## Related

- release (store releases and distribution), style-bash (the script),
  technical-writing (the runbook), sdlc (Product or tooling),
  infra-credentials (release keys), github-workflow (the epic and its
  sub-issues)
