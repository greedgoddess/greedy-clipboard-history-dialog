Derived from `docs/project/README.md`; that record wins where they disagree.

# Brief

1. Next for you: merge the pull request of `feature/release-zip` (full CI passed on Fedora at `fb6cca2`; Update button checked on GNOME 51).
2. Then release 1.8.0. Check the zip install during the release, after `./release-asset.sh` and before `gh release create`; the tag check (D8) allows no zip before the tag.
3. The `[doc:<id>]` switch (D11) runs on 2026-12-10 at 04:00 on `feature/doc-tags`.
