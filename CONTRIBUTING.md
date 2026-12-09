# Contributing

This project is maintained for the author's own use. Issues and pull requests
are welcome; responses are best effort.

## Developer machine

```bash
./install.sh --dev
```

Same build as a user machine, plus: `./update-test-and-push.sh` may run, and
the update notifications watch Clipboard History releases. GitHub is
accessed over SSH.

## Building and testing

```bash
./build.sh                 # newest tested release; see ./build.sh --help
tests/run-tests.sh         # unit tests, build checks, headless smoke test
```

`tests/run-tests.sh --unit-only` needs no build; `--no-smoke-test` skips the
headless GNOME Shell. The smoke test needs GNOME Shell and may fail on
headless systems, where GNOME Shell may not start; run it on a GNOME
desktop. CI does not run the smoke test: it needs a real GNOME session, so it runs
on a GNOME desktop only. CI runs everything else. The cursor-follow unit tests need Node.js
(`sudo dnf install nodejs`).

Hosted CI on GitHub runs for pull requests, pushes to `main` and runs started
by hand (Actions → CI → Run workflow), not for every push to a branch. Run
`tests/run-tests.sh` and `./build.sh && python3 tests/check_build.py`
locally before each push.

Automated tests cannot see where the panel opens. Before recording a new
GNOME Shell version as verified in the README, go through the
[testing checklist](docs/cursor-follow.md#testing) by hand.

## Adding a tested release

```bash
./update-test-and-push.sh          # build, test, record and commit locally
./update-test-and-push.sh --push   # the same, then publish it
```

Builds the newest Clipboard History release, runs all tests, and only if
they pass, records the release in `tested-releases.json` (with the evidence:
which tests ran) and the README, and commits. Publishing needs `--push`,
works only from `main`, and never without the smoke test.

<a id="manual-checks"></a>
### Manual checks

Some things only a person at a GNOME desktop can check: whether the panel
opens at the pointer, whether 1Password Quick Access lines up, whether the
hover preview looks right. So `--push` asks, after the automated tests have
passed, for the result of each manual checklist:

| Checklist | Where |
| --- | --- |
| Open at mouse pointer | [docs/cursor-follow.md](docs/cursor-follow.md#testing) |
| Private history folder | [docs/private-history.md](docs/private-history.md#testing) |
| Clear unpinned entries at login | [docs/clear-at-login.md](docs/clear-at-login.md#testing) |
| Hover preview | [docs/hover-preview.md](docs/hover-preview.md#testing) |
| Large spacing | [docs/large-spacing.md](docs/large-spacing.md#testing) |
| Password managers (1Password) | [docs/password-managers.md](docs/password-managers.md#testing) |
| Gestures | [docs/gestures.md](docs/gestures.md#testing) |
| Custom add-ins | [docs/custom-addins.md](docs/custom-addins.md#testing) |

Answer `y` if you went through it and it passed, `n` if you did not check it
this time, or `f` if it failed. A failure stops the push with nothing
recorded. The answers are stored with the test record in
`tested-releases.json` (`manual_checks`, and a line in `evidence`), and the
README's tested-releases table shows them, for example "6 of 6 passed" or
"4 of 6 passed (not checked: …)". `--push` needs a terminal for this; records
from before this existed show "not recorded".

Do the checklists on the build being recorded: install it first
(`./build.sh && ./install.sh`, then log out and back in).

## Code tags and docs

Important sections of this project's code start with a tag such as
`[gestures:tap]`, and each tag is explained in the docs under a matching
anchor (`docs/gestures.md#gestures-tap`). `tests/check_doc_tags.py`, part of
every test run and CI, fails when a tag has no entry in the docs or a page
uses an anchor twice. The original's code is not tagged or documented here.

## Scope: companion, not fork

This project fixes its own code: its features, installer, build and patch
scripts, and tests. It does not change the original's clipboard capture,
history storage or pasting; considerations about those are documented in
[docs/upstream-considerations.md](docs/upstream-considerations.md) and
reviewed whenever a new release of the original is tested.

## Releasing

Release tags are signed (SSH signing; the key must be added on GitHub as a
signing key).

1. Update `VERSION` and `CHANGELOG.md`, commit, and record the test with
   `./update-test-and-push.sh --push`, answering the
   [manual checks](#manual-checks); wait for CI.
2. Create a signed tag, check its signature, and push it:

   ```bash
   git tag -s vX.Y.Z -m "Greedy Clipboard History Dialog X.Y.Z"
   git tag -v vX.Y.Z
   git push origin vX.Y.Z
   ```

   `git tag -v` needs `gpg.ssh.allowedSignersFile` set; GitHub shows the
   tag as **Verified** once it is pushed.
3. Pack the release zip from the tested build and attach it, with its
   checksum, to the GitHub release created from that tag (changelog section
   as notes):

   ```bash
   ./release-asset.sh
   gh release create vX.Y.Z --verify-tag --notes-file NOTES.md \
       dist/greedy-clipboard-history-dialog-X.Y.Z.zip \
       dist/greedy-clipboard-history-dialog-X.Y.Z.zip.sha256
   ```

## Screenshots

`docs/images/` holds the screenshots used in the README and the docs, taken
on GNOME Shell 51. Replace them when a change alters what they show, and keep
them free of personal data (use example clipboard entries). They are shown centred, small, and
in rows of a common size: panels 150 px wide, the panel with a hover preview
460 px wide, other screenshots side by side at 230 px high. Store them at
about twice that size (sharp on high-resolution screens): PNG for plain panels, JPEG (quality 90)
for screenshots with a wallpaper gradient, which PNG compresses poorly.

## Pull requests

- Keep the original code unchanged: changes belong in `feature/`, the
  patcher or the scripts.
- Tag new code sections and document them in `docs/`, like the existing
  `[cursor-follow:…]` sections.
- Include the output of `tests/run-tests.sh`, the GNOME Shell version, and,
  for changes to placement, the result of the testing checklist.
- Add a line to `CHANGELOG.md`.

<a id="install-stale-build"></a>
## `install:stale-build`

`./install.sh` installs what is in `build/` and only builds when that folder
is empty. After changing files in `feature/`, run `./build.sh` first. The
installer warns when a source file is newer than the build, because those
changes would otherwise not be installed, without any other sign of it.

<a id="release-asset-zip"></a>
## `release-asset:zip`

`./release-asset.sh` packs `build/` into
`dist/greedy-clipboard-history-dialog-<version>.zip` and writes its SHA-256
to the same name with `.sha256` added. It packs only a build of a tested
release whose `project_version` is the checkout's `VERSION`, and refuses when
source files are newer than the build. The zip has one top folder,
`greedy-clipboard-history-dialog-<version>/`, holding `install.sh`,
`uninstall.sh`, `uninstall-previous-version.sh`, `verify.sh`,
`scripts/common.sh`, `update.sh`, `VERSION`, `NOTICE`, `CHANGELOG.md`,
`README.md` and `build/` with the extension and every optional module. It contains the
original's code with its LICENSE and copyright notices, as described in
NOTICE.

<a id="release-asset-tag"></a>
## `release-asset:tag`

`./release-asset.sh` refuses unless `HEAD` carries the tag `v<VERSION>`.
Together with the version check above, the tag, `VERSION` and the build's
`project_version` then agree, and the zip is made from the tagged commit.

<a id="build-tested-modules"></a>
## `build:tested-modules`

`./build.sh` writes `tested_modules` to `build-info.json`: the optional
modules whose manual check in `tested-releases.json` passed for the release
being built (matched by content SHA-256). Check names map to modules by
their first words: "Password managers", "Custom add-ins", "Quick settings",
"Earbuds", "Gestures", "Large spacing". Earbuds are listed only with the
quick settings. A build of an untested release lists none.

<a id="install-all-tested"></a>
## `install:all-tested`

`./install.sh --with-all-tested` includes every module in the build's
`tested_modules`. A module's own `--with-…` or `--without-…` flag still
decides for that module. A build without `tested_modules` (made before
1.8.0) is refused with this flag. Configuration management can use it
instead of listing the module flags.

<a id="install-from-zip"></a>
## `install:from-zip`

`./install.sh --from-zip FILE` installs a release zip instead of `build/`.
When `FILE.sha256` exists, the zip must match it; otherwise the installer
warns and continues. The zip is unpacked into a temporary folder under
`~/.local/share/greedy-clipboard-history-dialog/`, which is removed
afterwards, and its `build/` is installed with the usual module flags. Run
from an unpacked zip, `./install.sh` installs the zip's own `build/` without
`--from-zip`.

Neither needs network access or a running GNOME Shell. `gsettings` and
`dconf` need a session bus; `dbus-run-session ./install.sh …` provides one.
Without GNOME Shell, `gnome-extensions enable` fails and the UUID is added to
`org.gnome.shell enabled-extensions` instead; the extension starts at the
next login. The version installed is in `build-info.json`
(`project_version`) in the extension folder, readable without a session.

<a id="install-installer-copy"></a>
## `install:installer-copy`

An install from a release zip (`--from-zip`, or a run of an unpacked zip's
`install.sh`, recognised by the missing `.git`) copies the installer scripts
(`install.sh`, `update.sh`, `uninstall.sh`, `uninstall-previous-version.sh`,
`verify.sh`, `scripts/common.sh`) and `VERSION`, `NOTICE`, `CHANGELOG.md` and
`README.md` from the zip to
`~/.local/share/greedy-clipboard-history-dialog/installer/`, replacing an
earlier copy, and sets `checkout-path` to that folder. The preferences'
Update button runs `update.sh` from there, which installs newer releases
([update:from-release](docs/update-notifications.md#update-from-release)).
An install from a git checkout sets `checkout-path` to the checkout and
keeps no copy. `./uninstall.sh --purge` removes the copy with the rest of
that folder.
