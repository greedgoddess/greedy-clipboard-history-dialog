#!/usr/bin/env bash
# install.sh — installs the build made by ./build.sh for the current user.
#
# Replaces an installed copy of this extension, keeping one backup of it in
# ~/.local/share/greedy-clipboard-history-dialog/backup/. Never touches the
# clipboard history or existing settings, with one exception: the first time
# it is installed, "Open at mouse pointer" is switched on (later choices in
# the preferences are respected).
#
# Builds first if build/ is empty (the newest tested release, or the newest
# release when none is tested yet).
#
# Optional features are left out unless asked for, and removed again with the
# matching --without-… flag; without either flag, a machine keeps what it has:
#   --with-custom-addins      commands and shortcuts of your own, from the panel
#   --with-gestures           three-finger tap and hold gestures
#   --with-quick-settings     sliders and switches beside the panel
#   --with-earbuds            earbuds column in the quick settings (EarPort)
#   --with-password-managers  password manager integration (third-party
#                             apps; 1Password for now). --with-1password and
#                             --without-1password are older names for it.
#   --with-large-spacing   large spacing: taller tabs and icon buttons
#   --with-all-tested         every module above whose manual check passed
#                             for this release (see tested-releases.json)
#
# --from-zip FILE installs the release zip made by ./release-asset.sh instead
# of build/: no build, no network, and no running GNOME Shell needed (a
# session bus is, for gsettings and dconf; dbus-run-session will do). A
# FILE.sha256 next to it is checked. An unpacked release zip installs with
# its own ./install.sh, without --from-zip.
#
# Both modes install the same build. --dev makes this a developer machine:
# update notifications then watch Clipboard History releases, and
# ./update-test-and-push.sh may run. --user switches back: the preferences
# show new releases of this project, without a notification, and install them
# with their Update button. Without either flag, the machine keeps its current
# mode (user on a first install).
set -euo pipefail
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=scripts/common.sh
source "$ROOT/scripts/common.sh"

usage() {
    say "Usage: ./install.sh [--dev | --user] [--yes]"
    say "Installs the build in build/ for the current user, building it first if needed."
    say "  --dev       developer machine: notifications watch Clipboard History"
    say "              releases; ./update-test-and-push.sh may run"
    say "  --user      user machine: the preferences show new releases of this"
    say "              project and install them with their Update button"
    say "  --with-password-managers"
    say "              include the password manager integration (third-party apps;"
    say "              left out by default; kept on later installs)"
    say "  --without-password-managers"
    say "              leave the password manager integration out (the default;"
    say "              --with-1password and --without-1password still work)"
    say "  --with-custom-addins"
    say "              include custom add-ins: commands and keyboard shortcuts of your"
    say "              own, started from the panel; defined in the preferences"
    say "  --without-custom-addins"
    say "              leave custom add-ins out (the default; your definitions are kept)"
    say "  --with-quick-settings"
    say "              include the quick settings beside the panel: brightness and"
    say "              volume sliders, Wi-Fi, Bluetooth and keyboard backlight switches"
    say "  --without-quick-settings"
    say "              leave the quick settings out (the default)"
    say "  --with-earbuds"
    say "              include the earbuds column in the quick settings, for EarPort"
    say "              (third-party; needs --with-quick-settings)"
    say "  --without-earbuds"
    say "              leave the earbuds column out (the default)"
    say "  --with-gestures"
    say "              include the gestures: three-finger tap (touchscreen) and hold"
    say "              (touchpad) to open the panel; each switched on in the preferences"
    say "  --without-gestures"
    say "              leave the gestures out (the default)"
    say "  --with-large-spacing"
    say "              include large spacing (taller tabs, icon buttons; left out by"
    say "              default; kept on later installs)"
    say "  --without-large-spacing"
    say "              leave large spacing out (the default)"
    say "  --with-all-tested"
    say "              include every optional module whose manual check passed for"
    say "              this release; a --without-… flag still leaves one out"
    say "  --from-zip FILE"
    say "              install a release zip (made by ./release-asset.sh) instead of"
    say "              build/; checks FILE.sha256 when it is there"
    say "  --allow-untested"
    say "              install a build of a release not in tested-releases.json"
    say "              without asking (--yes alone does not allow that)"
    say "              (without either, the machine keeps its current mode)"
    say "  -y, --yes   answer yes to every question"
}

MODE="$(current_mode)"
ALLOW_UNTESTED=0
# Keep what the installed copy has, unless a flag says otherwise.
# (The password manager integration was the 1Password integration,
# quickAccess, before 1.2.0.)
WITH_PASSWORD_MANAGERS="$(grep -qE '(passwordManagers|quickAccess): true' "$INSTALL_DIR/features.js" 2>/dev/null && echo true || echo false)"
# (Large spacing was called touch mode, touchMode, before 1.2.0.)
WITH_LARGE_SPACING="$(grep -qE '(largeSpacing|touchMode): true' "$INSTALL_DIR/features.js" 2>/dev/null && echo true || echo false)"
WITH_GESTURES="$(grep -q 'gestures: true' "$INSTALL_DIR/features.js" 2>/dev/null && echo true || echo false)"
WITH_CUSTOM_ADDINS="$(grep -q 'customAddins: true' "$INSTALL_DIR/features.js" 2>/dev/null && echo true || echo false)"
WITH_QUICK_SETTINGS="$(grep -q 'quickSettings: true' "$INSTALL_DIR/features.js" 2>/dev/null && echo true || echo false)"
WITH_EARBUDS="$(grep -q 'earbuds: true' "$INSTALL_DIR/features.js" 2>/dev/null && echo true || echo false)"
# A module named by its own --with-/--without- flag keeps that choice even
# with --with-all-tested.
ALL_TESTED=0
declare -A EXPLICIT=()
set_module() {   # set_module MODULE true|false
    local var="WITH_${1//-/_}"
    printf -v "${var^^}" '%s' "$2"
    EXPLICIT["$1"]=1
}
check_earbuds() {   # The earbuds column is part of the quick settings' card.
    if [[ "$WITH_EARBUDS" == true && "$WITH_QUICK_SETTINGS" != true ]]; then
        fail "The earbuds column needs the quick settings: add --with-quick-settings, or leave it out with --without-earbuds."
    fi
}
FROM_ZIP=""
args=()
while (( $# > 0 )); do
    if [[ "$1" == --from-zip ]]; then
        FROM_ZIP="${2:?--from-zip needs a file}"; shift 2
    else
        args+=("$1"); shift
    fi
done
other_args=()
for arg in "${args[@]+"${args[@]}"}"; do
    case "$arg" in
        --dev) MODE=dev ;;
        --user) MODE=user ;;
        --allow-untested) ALLOW_UNTESTED=1 ;;
        --with-all-tested) ALL_TESTED=1 ;;
        --with-1password) set_module password-managers true ;;
        --without-1password) set_module password-managers false ;;
        --with-password-managers|--with-custom-addins|--with-quick-settings|--with-earbuds|--with-gestures|--with-large-spacing)
            set_module "${arg#--with-}" true ;;
        --without-password-managers|--without-custom-addins|--without-quick-settings|--without-earbuds|--without-gestures|--without-large-spacing)
            set_module "${arg#--without-}" false ;;
        *) other_args+=("$arg") ;;
    esac
done
parse_common_options "${other_args[@]+"${other_args[@]}"}"
(( ALL_TESTED )) || check_earbuds

# ---- Checks before anything is changed -------------------------------------

require_command gnome-extensions "It is part of GNOME Shell."
require_command gsettings "Install it with: sudo dnf install glib2"
require_command dconf "Install it with: sudo dnf install dconf"
require_command python3 "Install it with: sudo dnf install python3"

# [install:from-zip] A release zip is unpacked into the working folder and
# its build installed as if it were build/. See CONTRIBUTING.md#install-from-zip
UNPACK_DIR=""
if [[ -n "$FROM_ZIP" ]]; then
    [[ -f "$FROM_ZIP" ]] || fail "No such file: $FROM_ZIP"
    if [[ -f "$FROM_ZIP.sha256" ]]; then
        expected="$(cut -d' ' -f1 "$FROM_ZIP.sha256")"
        actual="$(sha256sum "$FROM_ZIP" | cut -d' ' -f1)"
        [[ "$expected" == "$actual" ]] || fail "$FROM_ZIP does not match $FROM_ZIP.sha256."
        say "Checksum matches $FROM_ZIP.sha256."
    else
        warn "No $FROM_ZIP.sha256 next to the zip; its checksum was not checked."
    fi
    mkdir -p "$WORK_DIR"
    UNPACK_DIR="$(mktemp -d "$WORK_DIR/unpacked.XXXXXX")"
    trap 'rm -rf -- "$UNPACK_DIR"' EXIT
    python3 - "$FROM_ZIP" "$UNPACK_DIR" <<'UNZIP'
import sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as archive:
    for name in archive.namelist():
        if name.startswith('/') or '..' in name.split('/'):
            sys.exit(f'ERROR: unsafe path in the zip: {name}')
    archive.extractall(sys.argv[2])
UNZIP
    BUILT_DIR="$(find "$UNPACK_DIR" -mindepth 3 -maxdepth 3 -type d -path "*/build/$UUID" -print -quit)"
    [[ -n "$BUILT_DIR" && -f "$BUILT_DIR/metadata.json" ]] \
        || fail "$FROM_ZIP is not a release zip of this project (no build/$UUID in it)."
elif [[ ! -f "$BUILT_DIR/metadata.json" ]]; then
    shell_major="$(gnome-shell --version 2>/dev/null | grep -oE '[0-9]+' | head -n1 || true)"
    if python3 "$ROOT/scripts/upstream.py" tested --shell "$shell_major" >/dev/null 2>&1; then
        say "Nothing built yet; building the newest tested release…"
        "$ROOT/build.sh"
    else
        say "Nothing built yet, and no tested release for this GNOME Shell;"
        say "building the newest release (untested)…"
        "$ROOT/build.sh" --latest
    fi
    say
fi
# [install:stale-build] The installer installs what is in build/ and does not
# rebuild it. If source files are newer than the build, say so, because the
# changes in them would not be installed. See CONTRIBUTING.md#install-stale-build
if [[ -z "$FROM_ZIP" && -f "$BUILT_DIR/metadata.json" && -d "$ROOT/feature" ]] \
    && [[ -n "$(find "$ROOT/feature" "$ROOT/scripts/patch_release.py" -newer "$BUILT_DIR/metadata.json" -type f -print -quit 2>/dev/null)" ]]; then
    warn "Source files are newer than the build in build/: this installs the OLDER build."
    warn "To install the current files, run ./build.sh first, then ./install.sh again."
fi
# [install:all-tested] --with-all-tested includes every optional module whose
# manual check passed for this build's release; build.sh records them in
# build-info.json. See CONTRIBUTING.md#install-all-tested
if (( ALL_TESTED )); then
    tested_modules="$(python3 -c 'import json,sys; m=json.load(open(sys.argv[1])).get("tested_modules"); print(" ".join(m) if isinstance(m, list) else "-")' "$BUILT_DIR/build-info.json" 2>/dev/null || echo -)"
    [[ "$tested_modules" != - ]] \
        || fail "The build does not list its tested modules, so --with-all-tested cannot be used. Run ./build.sh again, or name the modules with --with-… flags."
    for module in $tested_modules; do
        case "$module" in
            password-managers|custom-addins|quick-settings|earbuds|gestures|large-spacing)
                [[ -n "${EXPLICIT[$module]:-}" ]] || set_module "$module" true ;;
        esac
    done
    say "Tested modules included: ${tested_modules:-none}"
    check_earbuds
fi
for file in extension.js upstream-extension.js cursorFollow.js prefs.js; do
    [[ -f "$BUILT_DIR/$file" ]] || fail "The build is incomplete (no $file). Run ./build.sh again."
done
# A build of a release that has not been through ./update-test-and-push.sh is
# installed only on explicit request.
if [[ "$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("tested_release", False))' "$BUILT_DIR/build-info.json" 2>/dev/null)" != True ]]; then
    warn "The build in build/ is of a release that is NOT tested (see build/BUILD-INFO)."
    if (( ALLOW_UNTESTED == 0 )); then
        [[ "${ASSUME_YES:-0}" == 1 ]] && fail "Not installing an untested build with --yes alone. Add --allow-untested."
        read -r -p "Install the untested build anyway? [y/N] " answer || answer=""
        [[ "$answer" =~ ^[Yy]([Ee][Ss])?$ ]] || { say "Cancelled. Nothing was changed."; exit 0; }
    fi
fi
built_uuid="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["uuid"])' "$BUILT_DIR/metadata.json")"
[[ "$built_uuid" == "$UUID" ]] || fail "The build has UUID '$built_uuid', expected '$UUID'."

# The original extension, or an earlier version of this fork, must not run
# alongside: both would record the clipboard and show a panel icon.
if legacy_enabled; then
    fail "$LEGACY_UUID is still enabled. Run ./uninstall-previous-version.sh first."
fi

# ---- Build the new copy in a staging folder --------------------------------

mkdir -p "$WORK_DIR" "$EXTENSIONS_DIR"
STAGE_DIR="$(mktemp -d "$WORK_DIR/staging.XXXXXX")"
MOVED_OLD_COPY=0
INSTALLED_NEW_COPY=0

# On any failure: remove the staging folder and, if the old copy was already
# moved aside but the new one is not in place, put the old copy back.
on_exit() {
    local status=$?
    rm -rf -- "$STAGE_DIR" "$UNPACK_DIR"
    if (( status != 0 && MOVED_OLD_COPY == 1 && INSTALLED_NEW_COPY == 0 )); then
        warn "Installation failed; restoring the previous copy."
        rm -rf -- "$INSTALL_DIR"
        mv -- "$BACKUP_DIR" "$INSTALL_DIR"
    fi
}
trap on_exit EXIT

cp -a -- "$BUILT_DIR/." "$STAGE_DIR/"

# [password-manager:install] [large-spacing:install-option] Include each
# optional feature, or leave its files out entirely.
# See docs/password-managers.md#password-manager-install and
# docs/large-spacing.md#large-spacing-install-option
cat > "$STAGE_DIR/features.js" <<FEATURES
// Written by install.sh; see feature/features.js.
export const FEATURES = {passwordManagers: $WITH_PASSWORD_MANAGERS, largeSpacing: $WITH_LARGE_SPACING, gestures: $WITH_GESTURES, customAddins: $WITH_CUSTOM_ADDINS, quickSettings: $WITH_QUICK_SETTINGS, earbuds: $WITH_EARBUDS};
FEATURES
if [[ "$WITH_GESTURES" != true ]]; then
    rm -f -- "$STAGE_DIR/gestures.js"
fi
# [custom-addins:install] The password managers and the custom add-ins share
# the switch and its helpers: those go only when neither is installed.
# See docs/custom-addins.md#custom-addins-install
if [[ "$WITH_PASSWORD_MANAGERS" != true && "$WITH_CUSTOM_ADDINS" != true ]]; then
    rm -f -- "$STAGE_DIR/passwordManagerSwitch.js" "$STAGE_DIR/passwordManagers.js" "$STAGE_DIR/roundedCorners.js"
fi
if [[ "$WITH_CUSTOM_ADDINS" != true ]]; then
    rm -f -- "$STAGE_DIR/customAddins.js" "$STAGE_DIR/windowIdentifier.js"
fi
if [[ "$WITH_LARGE_SPACING" != true ]]; then
    rm -f -- "$STAGE_DIR/largeSpacing.js" "$STAGE_DIR/largeSpacing.css"
fi
# [earbuds:install-option] See docs/earbuds.md#earbuds-install
if [[ "$WITH_EARBUDS" != true ]]; then
    rm -f -- "$STAGE_DIR/earbuds.js" "$STAGE_DIR"/earbuds-*-symbolic.svg
fi
# [quick-settings:install-option] See docs/quick-settings.md#quick-settings-install-option
if [[ "$WITH_QUICK_SETTINGS" != true ]]; then
    rm -f -- "$STAGE_DIR/quickSettings.js" "$STAGE_DIR/quickSettings.css" "$STAGE_DIR/quickControls.js"
fi

# ---- Swap the installed copy -----------------------------------------------

gnome-extensions disable "$UUID" >/dev/null 2>&1 || true

if [[ -d "$INSTALL_DIR" ]]; then
    rm -rf -- "$BACKUP_DIR"
    mv -- "$INSTALL_DIR" "$BACKUP_DIR"
    MOVED_OLD_COPY=1
fi
mv -- "$STAGE_DIR" "$INSTALL_DIR"
INSTALLED_NEW_COPY=1

# ---- Settings ---------------------------------------------------------------

# First install only: switch "Open at mouse pointer" on. An empty dconf read
# means the key has never been set, so a deliberate "off" is never overridden.
if [[ -z "$(dconf read "$CURSOR_FOLLOW_KEY")" ]]; then
    dconf write "$CURSOR_FOLLOW_KEY" true
    say "Switched on 'Open at mouse pointer' (first install)."
fi

# ---- Enable -----------------------------------------------------------------

# On Wayland, GNOME Shell only notices a newly added extension folder at the
# next login, so 'gnome-extensions enable' can fail for a first install. In
# that case the UUID is added to the enabled list directly, and GNOME enables
# the extension when it starts.
enable_at_next_login() {
    python3 - "$UUID" <<'PY'
import ast, subprocess, sys
uuid = sys.argv[1]

def read(key):
    value = subprocess.run(['gsettings', 'get', 'org.gnome.shell', key],
                           capture_output=True, text=True, check=True).stdout.strip()
    return [] if value.startswith('@as') else ast.literal_eval(value)

def write(key, items):
    subprocess.run(['gsettings', 'set', 'org.gnome.shell', key, str(items)], check=True)

enabled = read('enabled-extensions')
if uuid not in enabled:
    write('enabled-extensions', enabled + [uuid])
try:
    disabled = read('disabled-extensions')
    if uuid in disabled:
        write('disabled-extensions', [u for u in disabled if u != uuid])
except subprocess.CalledProcessError:
    pass  # Older GNOME Shell without a disabled-extensions key
PY
}

if ! gnome-extensions enable "$UUID" >/dev/null 2>&1; then
    enable_at_next_login
fi

# ---- Mode, password manager integration and update notifications --------------

# Without the integration, its setting is switched off, so that installing
# it again later starts from off.
# The 1Password switch of before 1.2.0 becomes: 1Password enabled, and opened
# by the second shortcut press. The old key goes.
old_quick_access="$(dconf read "${SETTINGS_PATH}quick-access")"
if [[ -n "$old_quick_access" ]]; then
    if [[ "$old_quick_access" == true ]]; then
        dconf write "${SETTINGS_PATH}password-managers" "['1password']"
        dconf write "${SETTINGS_PATH}shortcut-password-manager" "'1password'"
    fi
    dconf reset "${SETTINGS_PATH}quick-access"
fi
if [[ "$WITH_QUICK_SETTINGS" != true ]]; then
    dconf write "${SETTINGS_PATH}quick-settings" false
fi
if [[ "$WITH_EARBUDS" != true ]]; then
    dconf write "${SETTINGS_PATH}quick-settings-earbuds" false
fi
if [[ "$WITH_GESTURES" != true ]]; then
    dconf write "${SETTINGS_PATH}gesture-touchscreen-tap" false
    dconf write "${SETTINGS_PATH}gesture-touchpad-hold" false
fi
# What the second shortcut press starts is reset when its kind is not
# installed: a custom add-in (IDs start with custom-) or a password manager.
# The add-ins' definitions themselves are kept for a later --with-custom-addins.
shortcut_target="$(dconf read "${SETTINGS_PATH}shortcut-password-manager")"
if [[ "$WITH_PASSWORD_MANAGERS" != true ]]; then
    dconf write "${SETTINGS_PATH}password-managers" "@as []"
    [[ "$shortcut_target" == "'custom-"* ]] || dconf write "${SETTINGS_PATH}shortcut-password-manager" "''"
fi
if [[ "$WITH_CUSTOM_ADDINS" != true && "$shortcut_target" == "'custom-"* ]]; then
    dconf write "${SETTINGS_PATH}shortcut-password-manager" "''"
fi
# Large spacing was called touch mode before: carry its switch over once. The
# old key only exists until the first install with the new name, so it holds
# the current choice.
old_touch_mode="$(dconf read "${SETTINGS_PATH}touch-mode")"
if [[ -n "$old_touch_mode" ]]; then
    dconf write "${SETTINGS_PATH}large-spacing" "$old_touch_mode"
    dconf reset "${SETTINGS_PATH}touch-mode"
fi
[[ "$WITH_LARGE_SPACING" == true ]] || dconf write "${SETTINGS_PATH}large-spacing" false

# The extension reads these settings; see docs/update-notifications.md.
# GVariant text accepts a JSON string literal for a string value.
gvariant_string() { python3 -c 'import json, sys; print(json.dumps(sys.argv[1]))' "$1"; }
dconf write "${SETTINGS_PATH}developer-mode" "$([[ "$MODE" == dev ]] && echo true || echo false)"

# [install:installer-copy] An install from a release zip (--from-zip, or a
# run from an unpacked zip, which has no .git) keeps a copy of the installer
# scripts in the working folder, so that update.sh, which the preferences'
# Update button runs, is there after the zip is gone. A git checkout is its
# own installer. See CONTRIBUTING.md#install-installer-copy
UPDATE_FROM="$ROOT"
if [[ -n "$FROM_ZIP" || ! -e "$ROOT/.git" ]]; then
    source_dir="$ROOT"
    [[ -n "$FROM_ZIP" ]] && source_dir="$(dirname -- "$(dirname -- "$BUILT_DIR")")"
    copy_dir="$(mktemp -d "$WORK_DIR/installer.new.XXXXXX")"
    mkdir -p "$copy_dir/scripts"
    for file in install.sh update.sh uninstall.sh uninstall-previous-version.sh verify.sh \
                scripts/common.sh VERSION NOTICE CHANGELOG.md README.md; do
        [[ -f "$source_dir/$file" ]] && cp -- "$source_dir/$file" "$copy_dir/$file"
    done
    chmod 755 "$copy_dir"/*.sh
    chmod 755 "$copy_dir"
    rm -rf -- "$INSTALLER_DIR"
    mv -- "$copy_dir" "$INSTALLER_DIR"
    UPDATE_FROM="$INSTALLER_DIR"
fi
dconf write "${SETTINGS_PATH}checkout-path" "$(gvariant_string "$UPDATE_FROM")"
rm -f -- "$MODE_FILE"
if [[ -z "$(dconf read "${SETTINGS_PATH}update-notifications")" ]]; then
    dconf write "${SETTINGS_PATH}update-notifications" true
    say "Switched on update notifications (first install)."
fi

# An earlier version checked for releases with a systemd timer; the extension
# does that itself now.
OLD_UNIT="greedy-clipboard-history-upstream-check"
OLD_UNIT_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
if [[ -f "$OLD_UNIT_DIR/$OLD_UNIT.timer" ]]; then
    systemctl --user disable --now "$OLD_UNIT.timer" >/dev/null 2>&1 || true
    rm -f -- "$OLD_UNIT_DIR/$OLD_UNIT.timer" "$OLD_UNIT_DIR/$OLD_UNIT.service"
    systemctl --user daemon-reload 2>/dev/null || true
    say "Removed the old release-check timer (the extension checks itself now)."
fi

if [[ "$MODE" == dev ]]; then
    remote_url="$(git -C "$ROOT" remote get-url origin 2>/dev/null || true)"
    [[ "$remote_url" == git@github.com:* || "$remote_url" == ssh://* ]] \
        || warn "This checkout's origin is not an SSH remote; ./update-test-and-push.sh will refuse to push."
    gnome-shell --help 2>&1 | grep -q -- '--headless' \
        || warn "This GNOME Shell has no --headless mode; the smoke test cannot run here."
fi

# ---- Summary ----------------------------------------------------------------

say
say "Installed $UUID ($(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["version-name"])' "$INSTALL_DIR/metadata.json")) to:"
say "  $INSTALL_DIR"
if (( MOVED_OLD_COPY == 1 )); then
    say "The copy it replaced is kept in:"
    say "  $BACKUP_DIR"
fi
say "Clipboard history and settings were not changed."
if [[ "$MODE" == dev ]]; then
    say "Mode: dev. Update notifications watch Clipboard History releases; ./update-test-and-push.sh is available."
else
    say "Mode: user. Updates: Preferences → Cursor-Follow shows new releases; its Update button installs them."
fi
say "Password manager integration: $([[ "$WITH_PASSWORD_MANAGERS" == true ]] && echo "installed (switch password managers on in Preferences → Password managers)" || echo "not installed (add it with --with-password-managers)")"
say "Custom add-ins: $([[ "$WITH_CUSTOM_ADDINS" == true ]] && echo "installed (define them in Preferences → Custom add-ins)" || echo "not installed (add them with --with-custom-addins)")"
say "Quick settings: $([[ "$WITH_QUICK_SETTINGS" == true ]] && echo "installed (switch them on in Preferences → Quick settings)" || echo "not installed (add them with --with-quick-settings)")"
say "Earbuds: $([[ "$WITH_EARBUDS" == true ]] && echo "installed (switch the column on in Preferences → Quick settings)" || echo "not installed (add them with --with-earbuds)")"
say "Gestures: $([[ "$WITH_GESTURES" == true ]] && echo "installed (switch them on in Preferences → Keyboard Shortcut and Gestures)" || echo "not installed (add them with --with-gestures)")"
say "Large spacing: $([[ "$WITH_LARGE_SPACING" == true ]] && echo "installed (switch it on in Preferences → Cursor-Follow)" || echo "not installed (add it with --with-large-spacing)")"
say "$([[ "$MODE" == dev ]] && echo "Notifications" || echo "Check for updates"): $([[ "$(dconf read "${SETTINGS_PATH}update-notifications")" == true ]] && echo on || echo off) (Preferences → Cursor-Follow)"
say
say "Log out and back in now. GNOME Shell keeps running the code it loaded"
say "at login until then. Afterwards, check the result with ./verify.sh"
