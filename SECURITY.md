# Security

Please report security problems privately, using **Report a vulnerability**
on this repository's Security tab on GitHub, not as a public issue.
Responses are best effort.

Clipboard history is stored unencrypted in your cache folder; the
**Private history folder** setting (on by default) keeps that folder closed
to other user accounts, and **Clear unpinned entries at login** (off by
default) keeps it short. See docs/private-history.md and
docs/clear-at-login.md.

Considerations about the original's code, which this project uses as it is,
are listed in
[docs/upstream-considerations.md](docs/upstream-considerations.md).

The optional custom add-ins run commands and press keyboard shortcuts that
you define in the preferences, with your own rights and without a shell; see
docs/custom-addins.md. The window identifier notes window titles only while
you ask it to, for 30 seconds. Importing add-ins from a file never switches
them on, and writes the icons it contains only into this extension's own
configuration folder, as SVG or PNG files under plain names.

Relevant here in particular:

- `build.sh` and `scripts/` download and unpack releases from
  extensions.gnome.org or GitHub;
- `install.sh` and the other scripts change files in your home folder and
  GNOME settings;
- the extension contacts GitHub (and, on a developer machine,
  extensions.gnome.org) when its update check is on (see
  docs/update-notifications.md);
- the preferences' Update button runs `update.sh` from the folder the
  extension was installed from, which can download and install a release zip
  from GitHub after checking its SHA-256;
- the optional password manager integration starts the password manager's
  own program and checks whether it runs with `pgrep` (see
  docs/password-managers.md).

Problems in Clipboard History itself belong to its author:
https://github.com/M-ghalevand/gnome-shell-extension-clipboard-history
