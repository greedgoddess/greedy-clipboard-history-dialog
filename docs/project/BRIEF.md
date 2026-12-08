Derived from `docs/project/README.md`; that record wins where they disagree.

# Brief

**Decision:** `--with-all-tested` install flag for every tested module (D7), recommended.

**Decision:** `release-asset.sh` checks that the release tag matches `VERSION` (D8), recommended.

1. Next for you: on Fedora, run `tests/run-tests.sh` and `./build.sh && python3 tests/check_build.py` on `feature/release-zip`, then push it (D9).
2. The branch adds the release zip, `install.sh --from-zip`, and updates without notification: a check ten minutes after login, shown in the preferences with an Update button (D6). Nothing of it has run on GNOME yet.
3. Also waiting for you: approval of `CLAUDE.md`, the switch to `[doc:<id>]` tags, a proposal to run hosted CI only on pull requests and merges, the merge, and a release with the zip.
