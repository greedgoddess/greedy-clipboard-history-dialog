Derived from `docs/project/README.md`; that record wins where they disagree.

# Brief

**Decision:** update notice for installs from a release zip (D6): none (recommended), or one saying the system configuration updates the extension.

**Decision:** `--with-all-tested` install flag for every tested module (D7), recommended.

**Decision:** `release-asset.sh` checks that the release tag matches `VERSION` (D8), recommended.

1. Released: 1.7.0 on `b9e9a0c`. Only GNOME Shell 51.1 is tested.
2. In progress: branch `feature/release-zip` adds a release zip and `install.sh --from-zip`. Sandbox tests pass; not yet built from a real build or installed on GNOME.
3. Also waiting for you: approval of `CLAUDE.md`, the switch to `[doc:<id>]` tags, the merge, and a release with the zip.
