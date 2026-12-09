Derived from `docs/project/README.md`; that record wins where they disagree.

# Brief

**Decision:** when to switch the code tags to `[doc:<id>]` with `docs/CODE.md` (D11, approved): about 230 tags, a large change; held while the usage pace is `SLOW`.

1. Next for you: on Fedora, fetch the newest commit of `feature/release-zip`, run `tests/run-tests.sh` and `./build.sh && python3 tests/check_build.py`, then push (D9).
2. The branch adds the release zip, `install.sh --from-zip`, updates shown in the preferences with an Update button (D6), `--with-all-tested` (D7), the release tag check (D8), hosted CI only for pull requests and `main` (D12), and `CLAUDE.md` (D10). Nothing of it has run on GNOME yet.
3. Then: manual check of a zip install and the Update button, merge, release with the zip.
