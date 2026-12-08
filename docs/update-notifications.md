# Updates

What the extension does about updates depends on the machine's mode, set by
`./install.sh` (`--dev` or `--user`), and on the switch in Preferences →
Cursor-Follow (**Check for updates**, or **Update notifications** on a
developer machine):

| Mode | Checks | When | Shows | Then |
| --- | --- | --- | --- | --- |
| user | the latest release of this project on GitHub | ten minutes after login, once per login | the result in Preferences → Cursor-Follow; no notification | the **Update** button there runs `update.sh` |
| dev | Clipboard History on extensions.gnome.org | once a day | a GNOME notification, once per release not in `tested-releases.json` | `./update-test-and-push.sh --push` |

When the switch is off, no request is made at all, and switching it off
stops a check that is already running. The requests are:

| Mode | Requests (HTTPS GET) |
| --- | --- |
| user | `api.github.com/repos/greedgoddess/greedy-clipboard-history-dialog/releases/latest` |
| dev | `raw.githubusercontent.com/greedgoddess/greedy-clipboard-history-dialog/main/tested-releases.json`, and `extensions.gnome.org/extension-info/?uuid=clipboard-history@manouchehr&shell_version=N` |

The requests contain no identifier of the installation or the user, and no
clipboard content. Like any web request, they reveal the usual connection
details to those servers: your IP address, the time, and request headers,
with the user agent `greedy-clipboard-history-dialog` and, for
extensions.gnome.org, your GNOME Shell major version `N`. When a site is
unreachable, or answers with something unexpected, the check is skipped
until the next one. The **Update** button makes its own requests, through
`update.sh`: see [update-from-release](#update-from-release).

The code is `feature/updateNotifier.js`; each section starts with a tag:

```bash
grep -rn "\[update-notify:" feature/
```

<a id="update-notify-settings"></a>
## `update-notify:settings`

Keys in `feature/settings-keys.xml`: `update-notifications` (the switch,
default off; `install.sh` switches it on at the first install),
`developer-mode` and `checkout-path` (written by `install.sh` on every
install: the folder `update.sh` and `update-test-and-push.sh` are run from),
`update-available` (the newer release found by the last user-mode check, or
empty), and `update-last-check` and `update-notified` (bookkeeping, see
below).

<a id="update-notify-schedule"></a>
## `update-notify:schedule`

Developer mode: the next check is due a day after `update-last-check`, but
never sooner than two minutes after the extension starts. Keeping the time in
the settings matters because GNOME disables and re-enables extensions on
every screen lock.

User mode: one check, ten minutes after the extension starts, once per
login. GNOME Shell keeps the module loaded until it restarts, which on
Wayland is the next login, so a flag in the module survives the disable and
enable of every screen lock. A check cut short by a screen lock, or by
switching the setting off, runs again ten minutes after the next enable.

Switching the setting off stops the timer; switching it on plans the next
check.

<a id="update-notify-toggle"></a>
## `update-notify:toggle`

Each check uses its own cancellable. Switching the setting off cancels it, so
any request still running is abandoned and the check ends without
notifying; switching it on again plans a new check with a fresh one.

<a id="update-notify-developer-check"></a>
## `update-notify:developer-check`

Asks extensions.gnome.org for the newest Clipboard History release for the
running GNOME Shell version, and compares it with the newest release in the
repository's `tested-releases.json` on GitHub.

<a id="update-notify-release-check"></a>
## `update-notify:release-check`

Reads the latest release from GitHub (`tag_name`, such as `v1.8.0`) and
compares it with `project_version` in the installed
[build information](#update-notify-build-info). It stores the newer version
in `update-available`, or an empty string when the installed build is
current, and the time in `update-last-check`. It shows no notification.
Commits on `main` that are not released are not reported.

<a id="update-notify-compare-versions"></a>
## `update-notify:compare-versions`

Versions are dotted numbers compared part by part as numbers (1.10.0 is newer
than 1.9.0); a leading `v` is ignored, and a missing part counts as 0. A
version that is not dotted numbers is never newer.

<a id="update-notify-build-info"></a>
## `update-notify:build-info`

`build.sh` writes `build-info.json` into each build: this project's version
(`project_version`), the original's release number, the release's content
hash, and the newest commit that changed `feature/` in the checkout it was
built from.

<a id="update-notify-notify-once"></a>
## `update-notify:notify-once`

Each update has a key (for example `release:4`). The notification is shown
only if the key differs from `update-notified`, which then stores it, and
only if the check was not cancelled and the setting is still on at that
moment.

<a id="update-notify-preference"></a>
## `update-notify:preference`

The switch in the Cursor-Follow group of the preferences, bound to
`update-notifications`: **Check for updates** in user mode, **Update
notifications** on a developer machine. Its subtitle says what it checks.

<a id="update-notify-update-button"></a>
## `update-notify:update-button`

User mode only. A row in the Cursor-Follow group shows the installed version
and the result of the last check ("Version X is available", "Up to date at
the last check, …" or "Not checked yet"). Its **Update** button runs
`update.sh --yes` from `checkout-path`, whatever the last check found, and
shows the result: "Up to date: …", "Updated. Log out and back in to use the
new version.", or the last line of the output after "Update failed:". The
full output is written to
`~/.local/share/greedy-clipboard-history-dialog/update.log`. A successful run
clears `update-available`. When `update.sh` is not in `checkout-path`, for
example after the checkout was moved, the row says so.

<a id="update-from-release"></a>
## `update:from-release`

What `update.sh` does depends on where it is:

- In a git checkout: `git pull --ff-only`, `./build.sh`, `./install.sh`. It
  stops when the checkout has local changes or commits that are not on
  GitHub.
- In the installer copy that `install.sh` keeps after an install from a
  release zip (`~/.local/share/greedy-clipboard-history-dialog/installer/`,
  see [CONTRIBUTING.md](../CONTRIBUTING.md#install-installer-copy)): it asks
  `api.github.com/repos/greedgoddess/greedy-clipboard-history-dialog/releases/latest`
  for the latest release. When that is newer than the installed
  `project_version`, it downloads the release's
  `greedy-clipboard-history-dialog-<version>.zip` and `.zip.sha256`, refuses
  the zip unless it matches the checksum, and runs the `install.sh` inside
  the zip, which keeps the installed modules and the mode. Otherwise it
  prints "Up to date: … is the latest release." and changes nothing.

The checksum is published in the same release as the zip, so it detects a
damaged download, not a release replaced on GitHub. The new code is loaded at
the next login.

<a id="update-notify-cleanup"></a>
## `update-notify:cleanup`

On `disable()`: cancels the running check, removes the timer and
disconnects from the settings; a check that was running ends silently.

The behaviour above is covered by `tests/js/updateNotifier.test.mjs`.
