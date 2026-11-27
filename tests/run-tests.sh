#!/usr/bin/env bash
# run-tests.sh — the test suite. Exit status 0 only if everything that ran passed.
#
#   1. Unit tests: the patcher, the build swap, the installer, migration and
#      uninstall, the cursor-follow hook and the update notifier (these two
#      need Node.js; skipped without).
#   2. Build checks: build/ against the release it was built from.
#   3. Smoke test: build/ loaded in a headless GNOME Shell.
#
#   --no-smoke-test   skip 3
#   --unit-only       run 1 only (no build needed)
set -uo pipefail
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

SMOKE=1
BUILD_CHECKS=1
for arg in "$@"; do
    case "$arg" in
        --no-smoke-test) SMOKE=0 ;;
        --unit-only) SMOKE=0; BUILD_CHECKS=0 ;;
        *) echo "Unknown option: $arg" >&2; exit 2 ;;
    esac
done

status=0
section() { echo; echo "$1"; }

section "Unit tests: patcher"
python3 -m unittest -q tests/test_patch_release.py 2>&1 | sed 's/^/  /'
(( PIPESTATUS[0] == 0 )) || status=1

section "Unit tests: build swap"
tests/test_build_swap.sh || status=1

section "Unit tests: installer"
tests/test_installer.sh || status=1

section "Unit tests: migration and uninstall"
tests/test_migration.sh || status=1

section "Unit tests: JavaScript (cursor-follow, gestures, custom add-ins, private history, clear at login, password managers, rounded corners, large spacing, hover preview, update notifier)"
if command -v node >/dev/null; then
    node --import ./tests/js/register.mjs --test --test-reporter=dot tests/js/*.test.mjs 2>&1 | sed 's/^/  /'
    (( PIPESTATUS[0] == 0 )) && echo "  pass  all" || status=1
else
    echo "  skipped (Node.js not installed: sudo dnf install nodejs)"
fi

section "Doc tags: every code tag has its doc entry"
tests/check_doc_tags.py || status=1

if (( BUILD_CHECKS == 1 )); then
    section "Build checks"
    python3 tests/check_build.py || status=1
fi

if (( SMOKE == 1 )); then
    section "Smoke test (headless GNOME Shell)"
    tests/smoke-test.sh
    case $? in
        0) ;;
        2) echo "  GNOME Shell did not start, so the smoke test failed; it needs GNOME" >&2
           echo "  and may fail on headless systems." >&2
           status=1 ;;
        *) status=1 ;;
    esac
fi

echo
(( status == 0 )) && echo "All tests passed." || echo "Tests FAILED."
exit $status
