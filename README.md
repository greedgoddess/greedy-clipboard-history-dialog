# greedy-clipboard-history-dialog

![License: GPL-2.0-or-later](https://img.shields.io/badge/license-GPL--2.0--or--later-blue)
![Maintained for personal use](https://img.shields.io/badge/maintained-for%20personal%20use-orange)

**Clipboard History for GNOME Shell, with an option to open the panel at the mouse pointer.**

<p align="center">
  <img src="docs/images/large-spacing-hover-preview.jpg" alt="The clipboard panel, opened at the mouse pointer in Large spacing, with a hover preview showing an entry's full text next to it" width="460">
</p>

An independently maintained GNOME Shell extension based on
[Clipboard History](https://github.com/M-ghalevand/gnome-shell-extension-clipboard-history)
by Manouchehr Ghalevand. It adds a **Cursor-Follow** section to the
preferences:

- **Open at mouse pointer:** the panel opens to the right of the pointer
  with its bottom edge level with it, or to the left when there is no room
  on the right.
- **Private history folder** (on by default): keeps the folder that
  stores your clipboard history closed to other user accounts; see
  [private history folder](docs/private-history.md).
- **Clear unpinned entries at login** (off by default): each login starts
  with only your pinned entries; see
  [clear at login](docs/clear-at-login.md).
- **Preview on hover:** resting the pointer on a text entry shows up to
  512 characters of it next to the panel; see
  [hover preview](docs/hover-preview.md).
- **Password managers** (optional, not installed by default): open a
  password manager's search window from the panel, with the second press of
  the shortcut or, in Large spacing, a button. Supported for now:
  [1Password](https://1password.com/) and its Quick Access window. Install
  it with `./install.sh --with-password-managers`; see
  [password managers](docs/password-managers.md). Thanks to 1Password for a
  native Linux app.
- **Custom add-ins** (optional, not installed by default): start something
  of your own from the panel, a command or a keyboard shortcut, defined in
  the preferences; a window it opens is placed where the panel was. Install
  them with `./install.sh --with-custom-addins`; see
  [custom add-ins](docs/custom-addins.md).
- **Quick settings** (optional, not installed by default): a second card
  beside the panel with sliders for screen brightness and volume, switches
  for Wi-Fi, Bluetooth, the keyboard backlight and full screen, the custom
  add-ins you choose, as tiles, and, if switched on, media controls and a
  list of audio outputs; it can be folded away. Install them
  with `./install.sh --with-quick-settings`; see
  [quick settings](docs/quick-settings.md).
- **Earbuds** (optional, not installed by default): a group in the quick
  settings for wireless earbuds connected through
  [EarPort](https://github.com/Anoryth/earport): the battery level of each
  earbud and a tile for each noise control mode. Install it with
  `./install.sh --with-quick-settings --with-earbuds`; see
  [earbuds](docs/earbuds.md). Thanks to Anoryth for EarPort.
- **Gestures** (optional, not installed by default): a three-finger tap on
  the touchscreen opens the panel at the center of the fingers, a
  three-finger hold on the touchpad at the pointer; each switchable, with a
  blocklist for drawing apps. Install them with
  `./install.sh --with-gestures`; see [gestures](docs/gestures.md).
- **Large spacing** (optional, not installed by default): a compact
  fixed-size panel with icon tabs, icon buttons (password managers,
  settings, clear) instead of the menu entries at the bottom, and rounded
  corners shared with the password manager windows. Install it with
  `./install.sh --with-large-spacing`; see [large spacing](docs/large-spacing.md).
- **Updates:** a check for a newer release ten minutes after login, shown in
  the preferences with an Update button; developer machines get notifications
  about new releases of the original instead. See
  [updates](docs/update-notifications.md).

This repository contains the additions and the tooling to build and maintain
them against tested releases of Clipboard History; it does not keep a
modified copy of the original source. `./install.sh` downloads a tested
release and adds them without editing the original code; see
[how it works](docs/cursor-follow.md).

## Screenshots

On GNOME Shell 51, with Large spacing, the password manager integration and
the hover preview switched on. The panel with a hover preview is shown at the
top.

<p align="center">
  <img src="docs/images/large-spacing-images.png" alt="The Images tab with one copied image" width="150">
  <img src="docs/images/large-spacing-emoji.png" alt="The Emoji tab, eight emoji per row, lined up from the left" width="150">
  <img src="docs/images/large-spacing-symbols.png" alt="The Symbols tab, symbols lined up from the left in each category" width="150">
  <img src="docs/images/large-spacing-kaomoji.png" alt="The Kaomoji tab" width="150">
  <br><sub>Images · Emoji · Symbols · Kaomoji</sub>
</p>

<p align="center">
  <img src="docs/images/preferences.jpg" alt="The preferences window with the original settings and the Cursor-Follow group" height="230">
  <img src="docs/images/preferences-password-managers-and-about.jpg" alt="The Password managers and About groups in the preferences" height="230">
  <img src="docs/images/password-manager-1password-quick-access.png" alt="1Password Quick Access opened where the panel was, with rounded corners" height="230">
  <br><sub>Preferences · Password managers and About · 1Password Quick Access</sub>
</p>

## Relationship with Clipboard History

- Built from releases of Clipboard History; all of its functionality is kept
  as released.
- The additions are maintained here, independently.
- Installed under its own ID (`greedy-clipboard-history-dialog@greedgoddess`),
  with its own settings and clipboard history; the two never share data.
- **Not affiliated with or endorsed by the original author.** Attribution and
  licensing: [NOTICE](NOTICE).

**Where to report problems:**

| Problem | Where |
| --- | --- |
| Open at mouse pointer, update notifications, building, installing, GNOME Shell compatibility | [This repository](https://github.com/greedgoddess/greedy-clipboard-history-dialog/issues) |
| History, search, pinning, emoji, pasting: anything that also happens with the original | [Clipboard History](https://github.com/M-ghalevand/gnome-shell-extension-clipboard-history/issues) |
| Not sure | Here first; check whether the original shows the same problem |

Maintained for the author's own use and shared as is: issues are welcome,
fixes are best effort.


Considerations about the original's code, documented rather than patched:
[appendix](docs/upstream-considerations.md).

## Install

```bash
git clone https://github.com/greedgoddess/greedy-clipboard-history-dialog.git
cd greedy-clipboard-history-dialog
./install.sh
```

With SSH set up for GitHub, `git@github.com:greedgoddess/greedy-clipboard-history-dialog.git`
works the same. This installs the latest state of `main`; for the latest
release instead, add `--branch` and its tag (see
[Releases](https://github.com/greedgoddess/greedy-clipboard-history-dialog/releases)).
`install.sh` builds first if needed. Log out and back in, then check with
`./verify.sh`. The first install switches **Open at mouse pointer** and
**Check for updates** on, and **Private history folder** is on by
default; everything else starts off. The preferences
can change all of them.

The installer installs what is in `build/` and only builds when that folder
is empty. After updating the source files, run `./build.sh` before
`./install.sh`; the installer warns when the source files are newer than the
build.

**From a release zip, without network access:** each release after 1.7.0
has `greedy-clipboard-history-dialog-<version>.zip` and its `.sha256`
attached. `./install.sh --from-zip FILE` installs it from any copy of this
project, or unpack it and run its own `./install.sh`. No build, no network and
no running GNOME Shell are needed; run it inside `dbus-run-session` when there
is no session bus. See
[CONTRIBUTING.md](CONTRIBUTING.md#install-from-zip).

**From Clipboard History or an earlier version of this project:** run
`./uninstall-previous-version.sh` before `./install.sh`. It copies your
history and settings over, then removes the old extension.

**Optional features:** `./install.sh --with-password-managers` adds the
password manager integration, `--with-custom-addins` custom add-ins,
`--with-gestures` the gestures, and `--with-large-spacing` large spacing;
`--without-…` removes them. All are left out by default, and each is kept
by later installs. (`--with-1password` is the older name for the first.)
`--with-all-tested` includes every module whose manual check passed for
the release; a `--without-…` flag still leaves one out.

**Update:** Preferences → Cursor-Follow shows the installed version and,
when **Check for updates** is on, whether a newer release was found ten
minutes after login; there is no notification. Its **Update** button runs
`update.sh`: in a git checkout it pulls this repository, builds the newest
tested release and installs it; after an install from a release zip it
installs the latest release zip from GitHub. Log out and back in afterwards.
On a developer machine (`--dev`), notifications report new releases of the
original instead, and there is no Update button.

**Uninstall:** `./uninstall.sh` keeps history and settings; add `--purge`
to delete them too.

## Compatibility

### Tested releases

`./build.sh` builds the newest of these that supports the running GNOME
Shell, and refuses a download that differs from what was tested. A build of
any other release is marked untested, and `install.sh` asks before
installing it.

<!-- tested-releases:start -->
| Release | GNOME Shell (release) | Tested on | Manual checks | Date |
| --- | --- | --- | --- | --- |
| 1.0 (3) | 46, 47, 48, 49, 50, 51 | GNOME Shell 51.1 | 10 of 10 passed | 2026-11-28 |
<!-- tested-releases:end -->

### What is verified where

| What | Where | How |
| --- | --- | --- |
| Source syntax, ShellCheck, unit tests, build integrity | GitHub Actions (CI), on every push | Automatically; a green CI run means only this |
| The extension loads in GNOME Shell without errors | A GNOME desktop | Smoke test; required before a release is recorded as tested |
| Opens at the pointer, flips at screen edges | A GNOME desktop | By hand, with the [testing checklist](docs/cursor-follow.md#testing) |
| Large spacing: taller tabs, icon buttons that work | A GNOME desktop | By hand, with [its checklist](docs/large-spacing.md#testing) |
| Password managers: switches to 1Password Quick Access, where the panel was | A GNOME desktop with 1Password | By hand, with [its checklist](docs/password-managers.md#testing) |
| Hover preview | A GNOME desktop | By hand, with [its checklist](docs/hover-preview.md#testing) |
| Gestures | A GNOME desktop with a touchscreen and touchpad | By hand, with [its checklist](docs/gestures.md#testing) |
| Custom add-ins: commands, shortcut presses, window placement | A GNOME desktop | By hand, with [its checklist](docs/custom-addins.md#testing); checked by hand for 1.5.0: command add-ins, states and their icons, export and import |
| Earbuds group: battery levels, noise control modes | A GNOME desktop with EarPort and earbuds | By hand, with [its checklist](docs/earbuds.md#testing); seen working for 1.7.0: levels and the mode in use, hidden without earbuds |
| Quick settings: sliders, switches, folding away, placement | A GNOME desktop | By hand, with [its checklist](docs/quick-settings.md#testing); checked by hand for 1.7.0: placement, folding, sliders, switches, media controls, audio output |

### Verified GNOME Shell versions

A release lists the GNOME Shell versions the *original* supports. This
project is verified only where marked here:

| GNOME Shell | Builds | Activates (smoke test) | Opens at pointer | Flips at screen edge | Password managers: 1Password (optional) | Large spacing (optional) | Hover preview |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 51 | yes | yes | yes, by hand | yes, by hand | yes, by hand (1.2.0) | yes, by hand (1.2.0) | yes, by hand (1.2.0) |
| 46–50 | not tested | not tested | not tested | not tested | not tested | not tested | not tested |

The smoke test needs GNOME and may fail on headless systems; it runs on a
GNOME desktop, not in CI. The manual checks are
in [the testing checklist](docs/cursor-follow.md#testing).

## Versions

This project's version is in [`VERSION`](VERSION) and the
[changelog](CHANGELOG.md); releases are tagged `vX.Y.Z` on GitHub. The
installed extension shows both versions, for example
`1.7.0 (Clipboard History 1.0, release 3)`; `build/BUILD-INFO` and the
`build-info.json` inside each build record the full provenance.

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md): developer machines
(`./install.sh --dev`), testing, and adding a tested release with
`./update-test-and-push.sh --push`, which also asks for and records the
[manual checks](CONTRIBUTING.md#manual-checks). Security issues: [SECURITY.md](SECURITY.md).

The additions were written largely by an AI assistant (Claude, by
Anthropic), directed and tested by the author.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| No change after installing or updating | Log out and back in |
| Build: no tested release for this GNOME Shell | Wait for one, or `./build.sh --latest` and test it |
| Build: release differs from the tested one | The download changed; a developer machine re-tests it with `./update-test-and-push.sh --force --push` |
| Build warns, or the panel opens below its icon | See [what can break](docs/cursor-follow.md#what-can-break-and-what-happens-then) |
| Two clipboard icons in the panel | The old extension is enabled again; run `./uninstall-previous-version.sh` |
| No newer release shown, or no notification on a developer machine | Check the switch in Preferences → Cursor-Follow, and the last check in `./verify.sh` |
| Anything else | `journalctl -f -o cat /usr/bin/gnome-shell` |

## License

GPL-2.0-or-later, like Clipboard History; see [NOTICE](NOTICE). Each build
includes the original's `LICENSE` and copyright notices unchanged.
