Derived from `docs/project/README.md`; that record wins where they disagree.

# Brief

1. Next for you: install from the checkout in user mode, log in again, and use the Update button in Preferences → Cursor-Follow; it should say "Up to date".
2. Then: open and merge a pull request of `feature/release-zip` (pushed at `fb6cca2`, full CI passed on Fedora), and release 1.8.0. Check the zip install during the release, after `./release-asset.sh` and before `gh release create`; the tag check (D8) allows no zip before the tag.
3. The `[doc:<id>]` switch (D11) runs on 2026-12-10 at 04:00 on `feature/doc-tags`.
