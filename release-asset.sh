#!/usr/bin/env bash
# release-asset.sh — packs the build in build/ into the release zip that is
# attached to a GitHub release, with its SHA-256 checksum next to it.
#
# The zip installs without network access and without a checkout: unpack it
# and run its install.sh, or run ./install.sh --from-zip FILE from any copy
# of this project. It holds the extension with every optional module (the
# installer leaves out what was not asked for), the installer and its
# helpers, and the notices. See CONTRIBUTING.md#release-asset-zip
set -euo pipefail
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=scripts/common.sh
source "$ROOT/scripts/common.sh"

usage() {
    say "Usage: ./release-asset.sh"
    say "Packs build/ into dist/greedy-clipboard-history-dialog-<version>.zip"
    say "and writes its SHA-256 checksum to the same name with .sha256 added."
}
parse_common_options "$@"

require_command python3 "Install it with: sudo dnf install python3"
require_command sha256sum "It is part of coreutils."

VERSION="$(tr -d '[:space:]' < "$ROOT/VERSION")"
NAME="greedy-clipboard-history-dialog-$VERSION"
DIST_DIR="$ROOT/dist"
ZIP="$DIST_DIR/$NAME.zip"

# [release-asset:zip] Only a tested build of this checkout's version is
# packed: the asset must be what update-test-and-push.sh recorded.
[[ -f "$BUILT_DIR/metadata.json" && -f "$BUILT_DIR/build-info.json" ]] \
    || fail "No build in build/. Run ./build.sh first."
read -r tested built_version < <(python3 -c 'import json,sys; b=json.load(open(sys.argv[1])); print(b.get("tested_release", False), b.get("project_version", "?"))' "$BUILT_DIR/build-info.json")
[[ "$tested" == True ]] || fail "The build in build/ is of an untested release; only tested builds are released."
[[ "$built_version" == "$VERSION" ]] \
    || fail "The build in build/ is of version $built_version, this checkout is $VERSION. Run ./build.sh first."
if [[ -d "$ROOT/feature" ]] \
    && [[ -n "$(find "$ROOT/feature" "$ROOT/scripts/patch_release.py" -newer "$BUILT_DIR/metadata.json" -type f -print -quit 2>/dev/null)" ]]; then
    fail "Source files are newer than the build in build/. Run ./build.sh first."
fi

# [release-asset:tag] The release is made from the commit its tag names, so
# the tag, VERSION and the build's project_version agree.
# See CONTRIBUTING.md#release-asset-tag
require_command git "Install it with: sudo dnf install git"
git -C "$ROOT" tag --points-at HEAD 2>/dev/null | grep -qx "v$VERSION" \
    || fail "The tag v$VERSION is not on this commit. Tag the release commit first, then run ./build.sh and this script on it."

mkdir -p "$DIST_DIR"
rm -f -- "$ZIP" "$ZIP.sha256"
# Written with Python's zipfile: no zip tool needed, and the entries are in a
# stable order with the executable bit kept for the scripts.
python3 - "$ROOT" "$NAME" "$ZIP" "$UUID" <<'PY'
import os, pathlib, sys, zipfile
root, name, target, uuid = pathlib.Path(sys.argv[1]), sys.argv[2], sys.argv[3], sys.argv[4]
files = ['install.sh', 'update.sh', 'uninstall.sh', 'uninstall-previous-version.sh', 'verify.sh',
         'scripts/common.sh', 'VERSION', 'NOTICE', 'CHANGELOG.md', 'README.md', 'build/BUILD-INFO']
build = root / 'build' / uuid
files += sorted(str(p.relative_to(root)) for p in build.rglob('*') if p.is_file())
with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as archive:
    for rel in files:
        path = root / rel
        if not path.is_file():
            sys.exit(f'ERROR: {rel} is missing')
        info = zipfile.ZipInfo.from_file(path, f'{name}/{rel}')
        info.compress_type = zipfile.ZIP_DEFLATED
        info.external_attr = (0o755 if os.access(path, os.X_OK) else 0o644) << 16
        archive.writestr(info, path.read_bytes())
PY
(cd "$DIST_DIR" && sha256sum "$NAME.zip" > "$NAME.zip.sha256")

say "Packed $ZIP"
say "Checksum: $(cut -d' ' -f1 "$ZIP.sha256")"
say "Attach both files to the GitHub release v$VERSION."
