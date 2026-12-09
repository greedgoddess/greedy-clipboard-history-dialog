#!/usr/bin/env bash
# update.sh — updates the installed extension.
#
# In a git checkout: pulls this project's latest commits, builds from the
# newest tested release of the original extension, and installs the result.
# Only fast-forwards: if this checkout has local commits or changes that are
# not on GitHub, it stops instead of merging. If the build fails, the
# installed extension is left as it is.
#
# Anywhere else (the installer copy that install.sh keeps for an install from
# a release zip): downloads the latest release zip from GitHub when it is
# newer than the installed build, checks its SHA-256, and runs the install.sh
# inside it. The preferences' Update button runs this script.
set -euo pipefail
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=scripts/common.sh
source "$ROOT/scripts/common.sh"

usage() {
    say "Usage: ./update.sh [--yes]"
    say "In a git checkout: runs 'git pull --ff-only', ./build.sh, then ./install.sh."
    say "Otherwise: installs the latest release zip from GitHub if it is newer."
    say "  -y, --yes   passed on to ./install.sh"
}
parse_common_options "$@"

if [[ -e "$ROOT/.git" ]]; then
    require_command git "Install it with: sudo dnf install git"

    remote_url="$(git -C "$ROOT" remote get-url origin 2>/dev/null || true)"
    [[ -n "$remote_url" ]] || fail "This checkout has no 'origin' remote."
    # HTTPS is fine for pulling; developer machines push over SSH.
    if [[ "$(current_mode)" == dev && "$remote_url" != git@github.com:* && "$remote_url" != ssh://* ]]; then
        warn "origin is not an SSH remote ($remote_url). This project is pushed and pulled over SSH."
    fi

    [[ -z "$(git -C "$ROOT" status --porcelain)" ]] \
        || fail "This checkout has uncommitted changes. Commit or discard them first."

    git -C "$ROOT" pull --ff-only
    "$ROOT/build.sh"
    "$ROOT/install.sh" "$@"
    exit 0
fi

# [update:from-release] The latest release on GitHub, its zip and checksum.
# See docs/update-notifications.md#update-from-release
require_command python3 "Install it with: sudo dnf install python3"
require_command sha256sum "It is part of coreutils."
installed="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("project_version", ""))' "$INSTALL_DIR/build-info.json" 2>/dev/null || true)"
# The tests point this at a file:// copy of a release.
LATEST_URL="${GREEDY_CLIPBOARD_LATEST_RELEASE_URL:-https://api.github.com/repos/$GITHUB_REPOSITORY/releases/latest}"
mkdir -p "$WORK_DIR"
DOWNLOAD_DIR="$(mktemp -d "$WORK_DIR/download.XXXXXX")"
trap 'rm -rf -- "$DOWNLOAD_DIR"' EXIT

say "Looking up the latest release on GitHub…"
latest="$(python3 - "$LATEST_URL" "$installed" "$DOWNLOAD_DIR" <<'PY'
import json, re, sys, urllib.error, urllib.request
latest_url, installed, folder = sys.argv[1:]

def get(url):
    request = urllib.request.Request(url, headers={'User-Agent': 'greedy-clipboard-history-dialog'})
    try:
        with urllib.request.urlopen(request, timeout=60) as answer:
            return answer.read()
    except (urllib.error.URLError, OSError) as error:
        sys.exit(f'ERROR: could not download {url}: {error}')

def version(text):
    return tuple(int(p) for p in text.split('.')) if re.fullmatch(r'\d+(\.\d+)*', text or '') else None

release = json.loads(get(latest_url))
latest = str(release.get('tag_name', '')).removeprefix('v')
if version(latest) is None:
    sys.exit('ERROR: GitHub answered without a release version.')
if version(installed) is not None and version(latest) <= version(installed):
    print(f'= {latest}')
    sys.exit(0)
assets = {a.get('name'): a.get('browser_download_url') for a in release.get('assets', [])}
name = f'greedy-clipboard-history-dialog-{latest}.zip'
if name not in assets or f'{name}.sha256' not in assets:
    sys.exit(f'ERROR: release {latest} has no {name} with its .sha256 attached.')
for file in (name, f'{name}.sha256'):
    with open(f'{folder}/{file}', 'wb') as out:
        out.write(get(assets[file]))
print(f'+ {latest}')
PY
)"
if [[ "$latest" == "= "* ]]; then
    say "Up to date: ${latest#= } is the latest release."
    exit 0
fi
latest="${latest#+ }"
ZIP="$DOWNLOAD_DIR/greedy-clipboard-history-dialog-$latest.zip"
(cd "$DOWNLOAD_DIR" && sha256sum -c --quiet "$(basename -- "$ZIP").sha256") \
    || fail "The downloaded zip does not match its checksum; nothing was changed."
python3 - "$ZIP" "$DOWNLOAD_DIR/unpacked" <<'PY'
import sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as archive:
    for name in archive.namelist():
        if name.startswith('/') or '..' in name.split('/'):
            sys.exit(f'ERROR: unsafe path in the zip: {name}')
    archive.extractall(sys.argv[2])
PY
installer="$DOWNLOAD_DIR/unpacked/greedy-clipboard-history-dialog-$latest/install.sh"
[[ -f "$installer" ]] || fail "The release zip has no install.sh."
say "Installing release $latest${installed:+ over $installed}…"
bash "$installer" "$@"
