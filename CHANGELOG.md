# Changelog

Versions of this project. The Clipboard History release each build is based
on is listed in the README under "Tested releases".

## Unreleased

- Releases: each GitHub release carries a ready-built zip of the extension
  with a SHA-256 checksum, made by `./release-asset.sh`. It installs without
  network access.
- Installer: `./install.sh --from-zip FILE` installs a release zip, checking
  `FILE.sha256` when it is there. An unpacked zip installs with its own
  `./install.sh`. Neither needs a running GNOME Shell; the extension starts
  at the next login. An install from a zip keeps a copy of the installer
  scripts in `~/.local/share/greedy-clipboard-history-dialog/installer/`.
- Updates (except on developer machines): no notification any more. Ten
  minutes after login, the extension checks GitHub for a newer release and
  shows the result in Preferences → Cursor-Follow, with an **Update** button
  that runs `update.sh`. The switch is now called **Check for updates**.
  Unreleased commits on `main` are no longer reported.
- `update.sh`: after an install from a release zip, installs the latest
  release zip from GitHub when it is newer, after checking its SHA-256.
- Installer: `./install.sh --with-all-tested` includes every optional module
  whose manual check passed for the release being installed; a module's own
  `--without-…` flag still leaves it out. Builds record these modules in
  `build-info.json` (`tested_modules`).
- `release-asset.sh` refuses unless the release commit carries the tag
  `v<VERSION>`.

## 1.7.0 — 2026-11-28

- Quick settings: audio output, optional and off by default (Preferences
  → Quick settings → **Audio output**): a tile that opens the list of
  audio outputs to choose from, while there is more than one. The list is
  shown over the clipboard panel and scrolls if needed; a press on the
  quick settings puts it away. The preferences can hide outputs and set
  their order. Outputs are described only by what they say
  about themselves: asking GNOME's sound library for the device behind an
  output can crash GNOME Shell while the output connects, so that call is
  not made, and a test keeps it out.
- Quick settings: media controls, optional and off by default (Preferences
  → Quick settings → **Media controls**): a row at the bottom of the
  card's tiles with previous, play or pause, and next, while a media
  player is running.
- Quick settings: the tiles fill their area from the top; the earbuds
  group and the media row sit at the bottom, with free room between.
- Quick settings: the handle that folds the card away blends into the
  card.
- Preferences: "Add an add-in" is a row of the add-in list instead of a
  button beside the group's description.
- Earbuds: the group in the quick settings is hidden while no earbuds are
  connected, instead of showing dashes.

## 1.6.0 — 2026-11-28

- Quick settings beside the panel, optional and not installed by default
  (`./install.sh --with-quick-settings`; then Preferences → Quick
  settings): a second card beside the clipboard panel, as tall as the
  panel, with sliders for screen brightness and volume, switches for
  Wi-Fi, Bluetooth, the keyboard backlight and full screen (for the window
  in use), and the custom add-ins you choose, as tiles. The tiles adapt to
  the card's height: one wide while that is enough, wider when not. The
  panel is placed as without the card; the card then goes to its right if
  it fits on the screen, otherwise to its left. A handle folds the card
  away; the choice is kept.
- Earbuds group in the quick settings, optional and not installed by
  default (`./install.sh --with-quick-settings --with-earbuds`): for
  earbuds connected through EarPort, the battery level of each earbud and a
  tile for each noise control mode (off, transparency, adaptive, noise
  cancelling), with icons of its own.
- Custom add-ins: each has its own **Shown** setting: as a button in the
  panel, as a tile in the quick settings, or nowhere.
- Glass look, optional and off by default (Preferences → **Glass look**,
  with Large spacing): a lightly see-through panel with a fine outline, a
  tab bar as one rounded strip, a borderless search field and quieter
  buttons. The transparency can be set (0 to 60 %). What is behind the
  panel is not blurred.
- Large spacing: the tab bar, the search field and the buttons at the
  bottom are equally wide.
- Large spacing: emoji and symbols are a centred grid with each glyph
  centred in its cell; kaomoji rows are centred.

## 1.5.0 — 2026-11-28

- Custom add-ins, optional and not installed by default
  (`./install.sh --with-custom-addins`; then Preferences → Custom add-ins):
  start something of your own from the panel, by the second shortcut press
  or, in Large spacing, its own button. An add-in runs a command or presses
  a keyboard shortcut; it can keep the panel open, show an icon, and show
  whether its process is running.
- Add-in states: an optional state command tells which state an add-in is
  in; each state has an icon, shown on the add-in's button when the panel
  opens, and can have a command of its own (for toggles). The state command
  gets 2 seconds; a timeout or failure is shown as a GNOME error
  notification, once until it works again, and never holds the panel up.
  Icons can also be files, for example another extension's own icons, and
  a state can show its icon in the system's accent colour, on the whole
  icon or only on the parts an icon file marks for it (`class="warning"`).
- Each add-in's settings open on a page of their own, in groups; its states
  are a list that is added to and removed from in place.
- Icons can be chosen with a file chooser; the file is copied into this
  extension's configuration folder (removed by `./uninstall.sh --purge`).
- Add-ins can be exported to a file and imported from one, all or one at a
  time, including their icon files. Imported add-ins start switched off,
  and the export does not carry the user's name.
- Window placement works for any target: the window an add-in opens is
  placed where the panel was, recognised by part of its class, app ID or
  title. **Identify a window** in the preferences lists the windows that
  open or get the focus during 30 seconds, with what identifies them.
- The switch behind the password managers is shared by both; **Second
  shortcut press opens** lists password managers and add-ins.
- `./install.sh` warns when source files are newer than the build in
  `build/`, which it installs as it is; run `./build.sh` first.

## 1.4.0 — 2026-11-09

- Gestures, optional and not installed by default
  (`./install.sh --with-gestures`; then Preferences → Keyboard Shortcut and Gestures): a
  three-finger tap on the touchscreen opens the panel at the center of the
  fingers, a three-finger hold on the touchpad opens it at the pointer. Each
  has its own switch, off by default. The tap does nothing while an app on an
  editable blocklist is in focus (drawing and note apps to start with).
- Preferences: **Second shortcut press opens** sits directly under the
  keyboard shortcut, and the gestures join the same group (**Keyboard
  Shortcut and Gestures**, in the shortcut's original place).
- Tests: every tag in the code must have its entry in the docs (checked in
  CI).

## 1.3.2 — 2026-11-09

- Private history folder: switching it off restores the permissions the
  folder had before it was made private, instead of a fixed 755, which could
  be more permissive. With nothing to restore, the folder is left as it is.
- Docs: the appendix about the original states more precisely what it cleans
  up when disabled, and that the history-path point is a local
  data-integrity concern, not a remote attack.

## 1.3.1 — 2026-11-09

- The private history folder is applied before the original loads the
  history, not only after.
- Password managers: handlers on windows that appear while waiting for the
  search window are removed when the wait ends.
- Docs: an appendix of considerations about the original's code,
  documented rather than patched
  ([docs/upstream-considerations.md](docs/upstream-considerations.md)), and
  the project's scope as a companion, not a fork, in CONTRIBUTING.md.

## 1.3.0 — 2026-11-09

- Private history folder (Preferences → Cursor-Follow, on by default): the
  folder that stores the clipboard history is restricted to your user
  account (permissions 700). The original stores the history unencrypted
  with default permissions.
- Clear unpinned entries at login (Preferences → Cursor-Follow, off by
  default): each login starts with only the pinned entries; unlocking the
  screen does not count as a login.
- `verify.sh` shows both new settings.
- `update-test-and-push.sh --push` asks for the result of each manual
  checklist (passed, not checked, failed) and records it with the test; the
  README's tested-releases table shows it. A failure stops the push.
- Docs: screenshots of the panel, its tabs, the hover preview, the
  preferences and 1Password Quick Access, in the README and the docs.

## 1.2.0 — 2026-11-09

Tested on GNOME Shell 51.1 (Fedora 45) with Clipboard History 1.0 (release
3): unit tests, build checks and smoke test, plus the manual checklists for
large spacing, the password manager integration and the hover preview.

- Large spacing, optional and not installed by default
  (`./install.sh --with-large-spacing`; then Preferences → Cursor-Follow):
  a compact panel with one fixed size on every tab, icons instead of names
  in the tab bar, compact entries, emoji lined up from the left, and icon
  buttons instead of the menu entries at the bottom: one per enabled password
  manager, settings, and clear. The buttons trigger the original entries.
  Rounded corners on the panel (15 px) and, with the password manager
  integration, on the search window (18 px, which looks the same), drawn by
  GNOME Shell without changing the password manager (GNOME Shell 51's
  Clutter.ShaderEffect, or Shell.GLSLEffect on older versions). All sizes
  are fixed in largeSpacing.css. (Called touch mode during development; an
  earlier choice carries over.)
- The 1Password integration becomes the password manager integration
  (`./install.sh --with-password-managers`; `--with-1password` still works),
  with 1Password as the only supported password manager for now. Any number
  of password managers can be enabled; a drop-down chooses which one the
  second shortcut press opens, or none. In Large spacing, each enabled
  password manager has a button, greyed out with a red dot while its app is
  not running (still clickable). An earlier 1Password setup carries over.
- Preview on hover (Preferences → Cursor-Follow, off by default): up to 512
  characters of a text entry in an overlay next to the panel, with the
  original layout and with Large spacing.
- `verify.sh` no longer reports a different build when optional features
  are installed, and shows the message line of warnings, not only their
  stack trace.

## 1.1.0 — 2026-11-08

Tested on GNOME Shell 51.1 (Fedora 45) with Clipboard History 1.0 (release
3): unit tests, build checks and smoke test, plus the manual checklists for
pointer placement and for 1Password Quick Access.

- 1Password Quick Access, optional and not installed by default
  (`./install.sh --with-1password`; then Preferences → Cursor-Follow):
  pressing the shortcut again while the panel is open switches to Quick
  Access, placed like the panel: bottom-left corner at the pointer, or to
  the left of it when there is no room on the right. Can only be switched on
  while 1Password is installed and running. Without the flag, none of its
  code is installed. With it, About links to 1Password.
- CI no longer runs the smoke test: it needs a real GNOME session, which a
  container does not have. It runs on a GNOME desktop, where
  `update-test-and-push.sh` requires it.
- CI: actions updated to versions running on Node.js 24; jobs pinned to
  Ubuntu 24.04.
- Docs: signed release tags; HTTPS cloning; what CI verifies and what is
  verified on a GNOME desktop.

## 1.0.2 — 2026-11-08

- Switching update notifications off now stops a check that is already
  running; it can no longer notify afterwards.
- `update-test-and-push.sh` commits locally by default; publishing needs
  `--push`, only from `main`, and only with the full test suite. Test
  records list which tests ran.
- Tests for the update notifier (switching off mid-check, notify once,
  user and developer checks, unexpected answers).
- CI: the smoke-test job checks the GNOME Shell internals. The smoke test
  needs GNOME and may fail on headless systems such as the CI container;
  this is now stated in its output and the documentation.
- Python caches are ignored by Git, so running the tests no longer blocks
  `update-test-and-push.sh`.

## 1.0.1 — 2026-11-08

- Builds are swapped in by directory renames, so a failed or interrupted
  build always leaves the previous one in place.
- Migration copies the history into a temporary folder first, so an
  interrupted migration leaves nothing half-copied.
- The patcher handles schema files with several schemas, comments containing
  `</schema>`, and any attribute order, quoting and spacing.
- Update checks skip, instead of failing, on unexpected answers from GitHub
  or extensions.gnome.org.
- `verify.sh` shows the time of the last update check correctly.
- Tests: build swap, migration and uninstall (the original extension's files,
  history and settings are never touched), more patcher and hook cases.
- Smoke test reports "could not run" separately from extension failures; CI
  fixes (ShellCheck directive, system D-Bus for the container smoke test).

## 1.0.0 — 2026-11-08

- Open at mouse pointer (Preferences → Cursor-Follow).
- Update notifications: user machines watch this repository, developer
  machines watch Clipboard History releases.
- About section in the preferences, with attribution and links.
- Builds from tested Clipboard History releases without editing the original
  code; own UUID, settings and clipboard history.
- Safe unpacking of downloaded releases; provenance recorded in each build.
- Installer: user and developer mode, builds when needed, asks before
  installing an untested build, restores the previous copy if interrupted.
- Tests: patcher and installer unit tests, cursor-follow unit tests, build
  checks, headless GNOME Shell smoke test, continuous integration.
