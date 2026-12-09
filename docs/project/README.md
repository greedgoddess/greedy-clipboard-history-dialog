# Project record

The record of this project: map, state, plan, decisions and history. It is
the source for `BRIEF.md`. Created 2026-11-29 from the repository and the
conversation of that day; facts not checked against the repository are marked
"unverified".

## Map

- **What it is:** a GNOME Shell extension that adds features to Clipboard
  History (`clipboard-history@manouchehr`) without changing its code. UUID
  `greedy-clipboard-history-dialog@greedgoddess`. Overview in `README.md`.
- **Repository:** https://github.com/greedgoddess/greedy-clipboard-history-dialog,
  default branch `main`. Local folder
  `/home/dev/.t3/projects/greedy-clipboard-history-dialog`.
- **Folders:** `feature/` (extension code), `scripts/` (patcher, upstream
  lookup, shared shell helpers), `tests/`, `docs/` (one page per feature,
  `docs/images/`), `docs/project/` (this record). Root scripts: `build.sh`,
  `install.sh`, `release-asset.sh`, `verify.sh`, `update.sh`, `uninstall.sh`,
  `uninstall-previous-version.sh`, `update-test-and-push.sh`.
- **Documents:** `CONTRIBUTING.md` (build, test, release, script tags),
  `SECURITY.md`, `NOTICE`, `CHANGELOG.md`, `tested-releases.json` (tested
  releases of the original and their manual checks).
- **Local tools (git-ignored):** `.tools/` holds Node.js 22.11.0 and
  ShellCheck 0.10.0, downloaded 2026-12-08 so the JS tests and ShellCheck run
  in this environment. Put them on `PATH` from there; `zip`,
  `glib-compile-schemas` and GNOME Shell are not available here.
- **Outside the folder:** `.claude/handover.md` (local, not in Git; the
  repository wins where they disagree); the agent's memory under
  `~/.claude/projects/` for this folder. On machines it is installed on:
  `~/.local/share/gnome-shell/extensions/<UUID>/`,
  `~/.local/share/greedy-clipboard-history-dialog/`, `~/.cache/<UUID>/`,
  `~/.config/<UUID>/`, dconf path
  `/org/gnome/shell/extensions/greedy-clipboard-history-dialog/`.
- **Threads:** this project's developer thread (Claude). Linked by exception
  E2 to the kohaku-ph3nix-private developer thread, which installs this
  extension on the Chromebook through `ph3nix-base-private`
  (`ansible/tasks/clipboard.yml`, as reported by that thread on 2026-11-29;
  unverified here).

## State

As of 2026-11-29.

- Released: 1.7.0, tag `v1.7.0` on commit `b9e9a0c` (= `origin/main`,
  checked 2026-11-29). Ten of ten manual checks recorded as passed on
  2026-11-28 on GNOME Shell 51.1; GNOME Shell 46 to 50 untested.
- Merged into `main` on 2026-12-09 (`6a5ccb2`, pull request #1, from
  `feature/release-zip` at `2d9049f`; hosted CI passed on `2d9049f`). The
  full local CI passed on Fedora at `fb6cca2` (owner's report: `./build.sh`,
  `tests/run-tests.sh` with the smoke test, `tests/check_build.py`); later
  commits change only this record. Not yet released; `VERSION` is 1.7.0.
  Contents:
  - `release-asset.sh` packs a tested build into a release zip with a
    SHA-256 file; `install.sh --from-zip FILE` installs it without network or
    a running GNOME Shell and keeps an installer copy (D2 to D5).
  - User-mode updates without notification: check ten minutes after login,
    result and Update button in the preferences, `update.sh` installs the
    latest release zip after an install from a zip (D6).
  - `install.sh --with-all-tested` (D7), the tag check in
    `release-asset.sh` (D8), hosted CI only for pull requests, `main` and
    manual runs (D12), and `CLAUDE.md` committed (D10).
  - Verified on 2026-12-08 in this environment: syntax checks, ShellCheck,
    patcher, installer, migration and JavaScript tests, doc-tag check. Not run
    here: the build-swap test and the CI build step (they need `zip` and
    `glib-compile-schemas`; the build-swap test fails the same way on
    untouched `main`), the smoke test, and the preferences page, which has
    no unit test. Nothing of this branch has run on GNOME.
- Verified on 2026-12-09 in this environment for D7, D8 and D12: installer
  tests (64 passed), ShellCheck, bash syntax, doc-tag check, and the
  `tested_modules` code of `build.sh` run alone against
  `tested-releases.json`. Not run: `build.sh` itself, the build check.
- Update button checked by the owner on GNOME 51 on 2026-12-09 with a
  user-mode install from the checkout (`--with-all-tested`): "works"
  (owner's report; expected result "Up to date").
- Next steps: the owner releases 1.8.0 (CONTRIBUTING.md, Releases). The zip install is checked during
  the release, between packing the zip and `gh release create`: D8 lets
  `release-asset.sh` pack only a commit tagged `v<VERSION>`, so no zip of
  this branch can be made before. Then tell the kohaku developer thread the
  version and `--with-all-tested`.
- Deferred: the switch to `[doc:<id>]` tags with `docs/CODE.md` (D11),
  approved 2026-12-09, not started; about 230 tags in the code and their
  entries in `docs/*.md` and `CONTRIBUTING.md`. Held because the usage pace
  was `SLOW` on 2026-12-09. The owner asked for it after 04:00; a T3 Code
  scheduled task runs it in this thread on 2026-12-10 at 04:00 (CET) on a
  new branch `feature/doc-tags`, unless the pace is then `SLOW` or `STOP`.
- Waiting for the owner: the 1.8.0 release with the zip attached.
- Other open items: confirm that the GitHub release page of v1.7.0 exists
  (not checked: `gh` is not installed in this environment); README
  screenshots show 1.2.0; the README table "Verified GNOME Shell versions"
  lacks columns for gestures, add-ins, quick settings and earbuds.

## Plan

- Goal: a tested, optional set of features for Clipboard History on GNOME
  Shell, installable by hand and by configuration management.
- Next milestone: a release with an offline-installable zip. Exit criteria:
  full test suite and CI commands pass; the zip of
  the release is installed with `--from-zip` on a GNOME 51 machine, the
  Update button updates it from a newer release, and the manual checks pass; the zip and `.sha256` are attached to the release.
- Out of scope: changes to the original's code; a KDE Plasma rebuild, on hold
  by the owner's decision until KDE Plasma ships native, customisable touch
  gestures (from the handover; unverified here).

## Decisions

Decisions before 2026-11-29 are summarised in `.claude/handover.md`
("Project rules") and are not yet numbered here.

- **D1 (2026-11-29, owner, relayed by the kohaku developer thread):** for
  ph3nix releases, components are installed from release artifacts. In the
  owner's words: "bundle a pinned dependency release with the installer at
  ph3nix release, but pre-archive it and default to live-downloading the
  newest release, if network is available". Replaces the install from a
  developer checkout of `main`.
- **D2 (2026-11-29, owner):** Ansible does not pin this extension. In the
  owner's words: "ansible should not pin the install, just cache a fresh
  release, to make sure offline install is possible."
- **D3 (2026-11-29, owner):** each release carries a ready-built extension
  zip with a published SHA-256, not a source archive. Owner's answer to the
  proposal: "approved".
- **D4 (2026-11-29, owner):** the zip may contain the original's code, with
  its licence and copyright notices; NOTICE says so. Owner's answer: "yes.
  agreed".
- **D5 (2026-11-29, owner):** `install.sh --from-zip FILE` installs a release
  zip without a running GNOME Shell. Owner's answer: "yes".
- **D6 (2026-12-08, owner):** user-mode installs, from a checkout or a zip,
  show no update notification. They check GitHub ten minutes after login and
  show the result in the preferences, with an Update button that runs
  `update.sh`. Developer installs keep their notifications. In the owner's
  words: "no update notice. add automatic, 10 minutes after start-up update
  checks and manual updates (button) to the settings ui. should trigger
  update.sh, so the user does not have to search for it". Asked whether a
  found release installs by itself: "Only show it in settings". Asked whether
  this applies to checkout installs too: "all installs, except for the dev
  install". Replaces the user-mode notification for new tested releases or
  `feature/` commits on `main`.
- **D7 (2026-12-09, owner):** `install.sh --with-all-tested` includes every
  optional module whose manual check passed for the release; a module's own
  flag still decides for it. `build.sh` records the modules in
  `build-info.json` (`tested_modules`). Requested by the kohaku developer
  thread on 2026-11-29 so that configuration management no longer reads the
  flags out of `install.sh`. Owner's answer to the recommendation:
  "approved".
- **D9 (2026-12-08, owner):** the full local CI runs on the owner's Fedora
  machine, which then pushes `feature/release-zip`; this environment cannot
  run the build step. Owner's answer to the proposal: "approved".
- **D8 (2026-12-09, owner):** `release-asset.sh` refuses when `HEAD` has no
  tag `v<VERSION>`, so the tag, `VERSION` and `project_version` always
  agree. Owner's answer: "approved".
- **D10 (2026-12-09, owner):** `CLAUDE.md` (written 2026-11-29) is approved
  and committed. Owner's answer: "approved".
- **D11 (2026-12-09, owner):** code tags switch to the global form
  `[doc:<id>]`, with one entry per tag in `docs/CODE.md` and a test that
  tags and entries match. Replaces the per-feature tags such as
  `[gestures:tap]` with anchors on the feature pages. Owner's answer:
  "approved". Not started (see State).
- **D12 (2026-12-09, owner):** hosted CI runs for pull requests, pushes to
  `main` and manual runs, no longer for every push to every branch. Owner's
  answer: "approved".
- **D13 (2026-12-09, owner):** the developer thread merged pull request #1
  on the owner's instruction, "you merge", after hosted CI passed on its
  head commit. Applies to that pull request only.

## History

- 2026-11-05: first version (`a2d8630`).
- 2026-11-08: 1.0.2 (`6de4be3`), 1.1.0 (`fd7abae`).
- 2026-11-09: 1.2.0 (`f00d4e7`), 1.3.0 (`809e7de`), 1.3.1 (`25ac8bd`),
  1.3.2 (`37784b1`), 1.4.0 (`ece5f09`).
- 2026-11-28: 1.5.0 (`a510ac2`), 1.6.0 (`21d7ed1`), 1.7.0 (`b9e9a0c`).
  Release contents: `CHANGELOG.md`.
- 2026-11-29: install guidance sent to the kohaku developer thread; project
  record created; release zip and `--from-zip` on branch
  `feature/release-zip` (`e5d1ff6`). Kohaku told: the first install from the
  zip must pass `--user` to leave developer mode.
- 2026-12-08: D6 and D9 decided. User-mode updates and the installer copy
  added on `feature/release-zip` (`16db017`).
- 2026-12-09: D7, D8, D10, D11 and D12 decided; D7, D8, D10 and D12
  implemented on `feature/release-zip` (`fb6cca2`). The branch reached
  Fedora over SSH; the owner ran the full CI there and pushed `fb6cca2`.
  Pull request #1 opened and merged into `main` (`6a5ccb2`).
