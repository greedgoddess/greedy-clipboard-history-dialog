#!/usr/bin/env bash
# test_installer.sh — tests install.sh without GNOME (see tests/sandbox.sh):
# first install, untested builds, modes, the old extension, and rollback
# when an install is interrupted.
set -uo pipefail
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=sandbox.sh
source "$ROOT/tests/sandbox.sh"

make_build true first
run "$REPO/install.sh" --yes
check "first install of a tested build" '[[ $? -eq 0 && -f "$EXT_DIR/extension.js" ]]'
check "first install switches both settings on" '[[ $(setting "$NEW_PATH" cursor-follow) == true && $(setting "$NEW_PATH" update-notifications) == true ]]'
check "first install is a user machine" '[[ $(setting "$NEW_PATH" developer-mode) == false ]]'

make_build false untested
run "$REPO/install.sh" --yes
check "untested build refused with --yes alone" '[[ $? -ne 0 ]] && grep -q "// first" "$EXT_DIR/extension.js"'
run "$REPO/install.sh" --yes --allow-untested
check "untested build installed with --allow-untested" '[[ $? -eq 0 ]] && grep -q "// untested" "$EXT_DIR/extension.js"'

make_build true second
run "$REPO/install.sh" --dev --yes
check "--dev makes a developer machine" '[[ $(setting "$NEW_PATH" developer-mode) == true ]]'
run "$REPO/install.sh" --yes
check "a plain install keeps the mode" '[[ $(setting "$NEW_PATH" developer-mode) == true ]]'
run "$REPO/install.sh" --user --yes
check "--user switches back" '[[ $(setting "$NEW_PATH" developer-mode) == false ]]'

echo "['$LEGACY_UUID']" > "$SANDBOX/gs-enabled-extensions"
run "$REPO/install.sh" --yes
check "refused while the old extension is enabled" '[[ $? -ne 0 ]] && grep -q "uninstall-previous-version" "$SANDBOX/out"'
rm -f "$SANDBOX/gs-enabled-extensions"

mkdir -p "$LEGACY_EXT_DIR"; echo original > "$LEGACY_EXT_DIR/extension.js"
make_build true fourth
run "$REPO/install.sh" --yes
check "installing never touches the original extension" 'grep -qx original "$LEGACY_EXT_DIR/extension.js"'
rm -rf "$LEGACY_EXT_DIR"

# ---- Password manager integration: left out unless asked for --------------------
make_build true plain
run "$REPO/install.sh" --yes
check "password manager integration left out by default" '[[ ! -e "$EXT_DIR/passwordManagerSwitch.js" && ! -e "$EXT_DIR/passwordManagers.js" && ! -e "$EXT_DIR/roundedCorners.js" ]] && grep -q "passwordManagers: false" "$EXT_DIR/features.js"'
check "hover preview is always installed" '[[ -f "$EXT_DIR/hoverPreview.js" && -f "$EXT_DIR/hoverPreview.css" ]]'
run "$REPO/install.sh" --yes --with-password-managers
check "--with-password-managers includes it" '[[ -f "$EXT_DIR/passwordManagerSwitch.js" && -f "$EXT_DIR/passwordManagers.js" && -f "$EXT_DIR/roundedCorners.js" ]] && grep -q "passwordManagers: true" "$EXT_DIR/features.js"'
run "$REPO/install.sh" --yes
check "a plain install keeps it" 'grep -q "passwordManagers: true" "$EXT_DIR/features.js"'
dconf write "${NEW_PATH}password-managers" "['1password']"
run "$REPO/install.sh" --yes --without-password-managers
check "--without-password-managers removes it and switches every password manager off" '[[ ! -e "$EXT_DIR/passwordManagerSwitch.js" ]] && grep -q "passwordManagers: false" "$EXT_DIR/features.js" && [[ $(setting "$NEW_PATH" password-managers) == "@as []" ]]'
run "$REPO/install.sh" --yes --with-1password
check "--with-1password still works, as the older name" 'grep -q "passwordManagers: true" "$EXT_DIR/features.js"'
run "$REPO/install.sh" --yes --without-1password

# An installation from before 1.2.0 (1Password integration, its switch on)
# keeps it: 1Password enabled and opened by the second shortcut press.
echo "export const FEATURES = {quickAccess: true, largeSpacing: false};" > "$EXT_DIR/features.js"
dconf write "${NEW_PATH}quick-access" true
run "$REPO/install.sh" --yes
check "the 1Password integration carries over as password managers" 'grep -q "passwordManagers: true" "$EXT_DIR/features.js" && [[ $(setting "$NEW_PATH" password-managers) == "['"'"'1password'"'"']" && $(setting "$NEW_PATH" shortcut-password-manager) == "'"'"'1password'"'"'" && -z $(setting "$NEW_PATH" quick-access) ]]'
run "$REPO/install.sh" --yes --without-password-managers

# ---- Custom add-ins: left out unless asked for; share files with password managers
make_build true plain
run "$REPO/install.sh" --yes
check "custom add-ins left out by default" '[[ ! -e "$EXT_DIR/customAddins.js" && ! -e "$EXT_DIR/windowIdentifier.js" && ! -e "$EXT_DIR/passwordManagerSwitch.js" ]] && grep -q "customAddins: false" "$EXT_DIR/features.js"'
run "$REPO/install.sh" --yes --with-custom-addins
check "--with-custom-addins includes them and the shared switch" '[[ -f "$EXT_DIR/customAddins.js" && -f "$EXT_DIR/windowIdentifier.js" && -f "$EXT_DIR/passwordManagerSwitch.js" && -f "$EXT_DIR/passwordManagers.js" ]] && grep -q "customAddins: true" "$EXT_DIR/features.js"'
dconf write "${NEW_PATH}custom-addins" "['{\"id\":\"custom-1\",\"enabled\":true}']"
dconf write "${NEW_PATH}shortcut-password-manager" "'custom-1'"
run "$REPO/install.sh" --yes
check "a plain install keeps them and the shortcut target, without password managers" 'grep -q "customAddins: true" "$EXT_DIR/features.js" && [[ $(setting "$NEW_PATH" shortcut-password-manager) == "'"'"'custom-1'"'"'" ]]'
run "$REPO/install.sh" --yes --with-password-managers --without-custom-addins
check "--without-custom-addins removes its files, keeps the switch for password managers" '[[ ! -e "$EXT_DIR/customAddins.js" && ! -e "$EXT_DIR/windowIdentifier.js" && -f "$EXT_DIR/passwordManagerSwitch.js" ]]'
check "--without-custom-addins resets the shortcut target but keeps the definitions" '[[ $(setting "$NEW_PATH" shortcut-password-manager) == "'"''"'" && $(setting "$NEW_PATH" custom-addins) == *custom-1* ]]'
run "$REPO/install.sh" --yes --without-password-managers
check "with neither, the shared switch goes too" '[[ ! -e "$EXT_DIR/passwordManagerSwitch.js" && ! -e "$EXT_DIR/passwordManagers.js" ]]'
dconf reset "${NEW_PATH}custom-addins"

# ---- Gestures: left out unless asked for ----------------------------------------
make_build true plain
run "$REPO/install.sh" --yes
check "gestures left out by default" '[[ ! -e "$EXT_DIR/gestures.js" ]] && grep -q "gestures: false" "$EXT_DIR/features.js"'
run "$REPO/install.sh" --yes --with-gestures
check "--with-gestures includes them" '[[ -f "$EXT_DIR/gestures.js" ]] && grep -q "gestures: true" "$EXT_DIR/features.js"'
run "$REPO/install.sh" --yes
check "a plain install keeps them" 'grep -q "gestures: true" "$EXT_DIR/features.js"'
dconf write "${NEW_PATH}gesture-touchscreen-tap" true
run "$REPO/install.sh" --yes --without-gestures
check "--without-gestures removes them and switches them off" '[[ ! -e "$EXT_DIR/gestures.js" && $(setting "$NEW_PATH" gesture-touchscreen-tap) == false ]]'
make_build true plain
run "$REPO/install.sh" --yes
check "quick settings left out by default" '[[ ! -e "$EXT_DIR/quickSettings.js" && ! -e "$EXT_DIR/quickSettings.css" && ! -e "$EXT_DIR/quickControls.js" && -f "$EXT_DIR/addinIcons.js" ]] && grep -q "quickSettings: false" "$EXT_DIR/features.js"'
run "$REPO/install.sh" --yes --with-quick-settings
check "--with-quick-settings includes them" '[[ -f "$EXT_DIR/quickSettings.js" && -f "$EXT_DIR/quickSettings.css" && -f "$EXT_DIR/quickControls.js" ]] && grep -q "quickSettings: true" "$EXT_DIR/features.js"'
run "$REPO/install.sh" --yes
check "a plain install keeps the quick settings" 'grep -q "quickSettings: true" "$EXT_DIR/features.js"'
dconf write "${NEW_PATH}quick-settings" true
dconf write "${NEW_PATH}quick-settings-collapsed" true
run "$REPO/install.sh" --yes --without-quick-settings
check "--without-quick-settings removes them and switches them off, keeping the folded state" '[[ ! -e "$EXT_DIR/quickSettings.js" && $(setting "$NEW_PATH" quick-settings) == false && $(setting "$NEW_PATH" quick-settings-collapsed) == true ]]'
dconf reset "${NEW_PATH}quick-settings-collapsed"

make_build true plain
run "$REPO/install.sh" --yes
check "earbuds left out by default" '[[ ! -e "$EXT_DIR/earbuds.js" && ! -e "$EXT_DIR/earbuds-left-symbolic.svg" ]] && grep -q "earbuds: false" "$EXT_DIR/features.js"'
run "$REPO/install.sh" --yes --with-earbuds
check "--with-earbuds alone is refused: it needs the quick settings" '[[ $? -ne 0 ]] && grep -q "needs the quick settings" "$SANDBOX/out" && [[ ! -e "$EXT_DIR/earbuds.js" ]]'
run "$REPO/install.sh" --yes --with-quick-settings --with-earbuds
check "--with-quick-settings --with-earbuds includes the column and its icons" '[[ -f "$EXT_DIR/earbuds.js" && -f "$EXT_DIR/earbuds-left-symbolic.svg" && -f "$EXT_DIR/earbuds-mode-anc-symbolic.svg" ]] && grep -q "earbuds: true" "$EXT_DIR/features.js"'
dconf write "${NEW_PATH}quick-settings-earbuds" true
run "$REPO/install.sh" --yes --without-earbuds
check "--without-earbuds removes them and switches the column off, keeping the quick settings" '[[ ! -e "$EXT_DIR/earbuds.js" && ! -e "$EXT_DIR/earbuds-right-symbolic.svg" && -f "$EXT_DIR/quickSettings.js" && $(setting "$NEW_PATH" quick-settings-earbuds) == false ]]'
run "$REPO/install.sh" --yes --without-quick-settings

# ---- Large spacing: left out unless asked for, independent of 1Password ------------
run "$REPO/install.sh" --yes
check "large spacing left out by default" '[[ ! -e "$EXT_DIR/largeSpacing.js" && ! -e "$EXT_DIR/largeSpacing.css" ]] && grep -q "largeSpacing: false" "$EXT_DIR/features.js"'
run "$REPO/install.sh" --yes --with-large-spacing
check "--with-large-spacing includes it, password managers stay out" '[[ -f "$EXT_DIR/largeSpacing.js" && -f "$EXT_DIR/largeSpacing.css" && ! -e "$EXT_DIR/passwordManagerSwitch.js" ]] && grep -q "largeSpacing: true" "$EXT_DIR/features.js"'
run "$REPO/install.sh" --yes --with-password-managers
check "adding password managers keeps large spacing" 'grep -q "passwordManagers: true, largeSpacing: true" "$EXT_DIR/features.js"'
dconf write "${NEW_PATH}large-spacing" true
run "$REPO/install.sh" --yes --without-large-spacing
check "--without-large-spacing removes it and switches it off, password managers stay" '[[ ! -e "$EXT_DIR/largeSpacing.js" && -f "$EXT_DIR/passwordManagerSwitch.js" && $(setting "$NEW_PATH" large-spacing) == false ]]'
run "$REPO/install.sh" --yes --without-password-managers

# An installation from before the rename (touch mode) keeps its choice and switch.
echo "export const FEATURES = {passwordManagers: false, touchMode: true};" > "$EXT_DIR/features.js"
dconf write "${NEW_PATH}touch-mode" true
run "$REPO/install.sh" --yes
check "touch mode carries over as large spacing" 'grep -q "largeSpacing: true" "$EXT_DIR/features.js" && [[ $(setting "$NEW_PATH" large-spacing) == true && -z $(setting "$NEW_PATH" touch-mode) ]]'
run "$REPO/install.sh" --yes --without-large-spacing

# Interrupted install: moving the new copy into place fails.
make_build true third
stub mv 'if [[ "$2" == *staging.* && "$3" == *'"$UUID"' ]]; then exit 1; fi; exec /bin/mv "$@"'
run "$REPO/install.sh" --yes
check "interrupted install fails" '[[ $? -ne 0 ]]'
check "interrupted install restores the previous copy" 'grep -q "// plain" "$EXT_DIR/extension.js"'
check "interrupted install leaves no staging folder" '! ls "$XDG_DATA_HOME/greedy-clipboard-history-dialog" | grep -q staging'
rm -f "$SANDBOX/bin/mv"

# ---- Release zip: packed by release-asset.sh, installed without a build ------------
check "a checkout install updates from the checkout" '[[ $(setting "$NEW_PATH" checkout-path) == "\"$REPO\"" && ! -e "$XDG_DATA_HOME/greedy-clipboard-history-dialog/installer" ]]'

cp -a "$ROOT/release-asset.sh" "$ROOT/update.sh" "$ROOT/verify.sh" "$ROOT/NOTICE" "$ROOT/CHANGELOG.md" "$ROOT/README.md" "$REPO/"
echo "9.8.7" > "$REPO/VERSION"
ZIP="$REPO/dist/greedy-clipboard-history-dialog-9.8.7.zip"
make_build false zipped
echo "built" > "$REPO/build/BUILD-INFO"
echo '{"tested_release": false, "project_version": "9.8.7"}' > "$REPO/build/$UUID/build-info.json"
run "$REPO/release-asset.sh"
check "release-asset.sh refuses an untested build" '[[ $? -ne 0 && ! -e "$ZIP" ]]'
echo '{"tested_release": true, "project_version": "9.8.6"}' > "$REPO/build/$UUID/build-info.json"
run "$REPO/release-asset.sh"
check "release-asset.sh refuses a build of another version" '[[ $? -ne 0 && ! -e "$ZIP" ]]'
echo '{"tested_release": true, "project_version": "9.8.7", "tested_modules": ["earbuds", "gestures", "quick-settings"]}' > "$REPO/build/$UUID/build-info.json"
# A real repository from here on, for the tag check.
rm -rf "$REPO/.git" && git -C "$REPO" init -q && git -C "$REPO" -c user.name=Test -c user.email=test@example.invalid commit -q --allow-empty -m "Release 9.8.7"
run "$REPO/release-asset.sh"
check "release-asset.sh refuses a commit without the tag v<VERSION>" '[[ $? -ne 0 && ! -e "$ZIP" ]] && grep -q "tag v9.8.7" "$SANDBOX/out"'
git -C "$REPO" tag v9.8.7
run "$REPO/release-asset.sh"
check "release-asset.sh packs the zip and its checksum" '[[ $? -eq 0 && -f "$ZIP" ]] && (cd "$REPO/dist" && sha256sum -c --quiet "$(basename "$ZIP").sha256")'
unzip -Z1 "$ZIP" > "$SANDBOX/zip-list"
check "the zip holds the installer and every module" 'grep -qx "greedy-clipboard-history-dialog-9.8.7/install.sh" "$SANDBOX/zip-list" && grep -qx "greedy-clipboard-history-dialog-9.8.7/build/$UUID/earbuds.js" "$SANDBOX/zip-list" && grep -qx "greedy-clipboard-history-dialog-9.8.7/build/$UUID/gestures.js" "$SANDBOX/zip-list"'

mv "$REPO/build" "$SANDBOX/build.packed"
make_build true other
run "$REPO/install.sh" --yes --from-zip "$ZIP" --with-gestures
check "--from-zip installs the zip, not build/" '[[ $? -eq 0 ]] && grep -q "// zipped" "$EXT_DIR/extension.js" && grep -q "gestures: true" "$EXT_DIR/features.js" && [[ ! -e "$EXT_DIR/earbuds.js" ]]'
check "--from-zip checks the checksum and leaves no unpacked folder" 'grep -q "Checksum matches" "$SANDBOX/out" && ! ls "$XDG_DATA_HOME/greedy-clipboard-history-dialog" | grep -q unpacked'
check "--from-zip adds the extension to the enabled list without GNOME Shell" 'grep -q "$UUID" "$SANDBOX/gs-enabled-extensions"'
INSTALLER="$XDG_DATA_HOME/greedy-clipboard-history-dialog/installer"
check "--from-zip keeps the installer, and updates run from there" '[[ -x "$INSTALLER/update.sh" && -x "$INSTALLER/install.sh" && -f "$INSTALLER/scripts/common.sh" && $(setting "$NEW_PATH" checkout-path) == "\"$INSTALLER\"" ]]'
cp "$ZIP" "$SANDBOX/tampered.zip"; echo "0000  tampered.zip" > "$SANDBOX/tampered.zip.sha256"
run "$REPO/install.sh" --yes --from-zip "$SANDBOX/tampered.zip"
check "--from-zip refuses a zip that does not match its checksum" '[[ $? -ne 0 ]] && grep -q "does not match" "$SANDBOX/out"'
run "$REPO/install.sh" --yes --from-zip "$SANDBOX/no-such.zip"
check "--from-zip refuses a missing file" '[[ $? -ne 0 ]]'

run "$REPO/install.sh" --yes --from-zip "$ZIP" --with-all-tested --without-gestures --with-large-spacing
check "--with-all-tested includes the tested modules; module flags still decide" '[[ $? -eq 0 ]] && grep -q "quickSettings: true" "$EXT_DIR/features.js" && grep -q "earbuds: true" "$EXT_DIR/features.js" && grep -q "gestures: false" "$EXT_DIR/features.js" && grep -q "largeSpacing: true" "$EXT_DIR/features.js" && grep -q "passwordManagers: false" "$EXT_DIR/features.js"'
run "$REPO/install.sh" --yes --with-all-tested
check "--with-all-tested refuses a build that does not list its tested modules" '[[ $? -ne 0 ]] && grep -q "tested modules" "$SANDBOX/out"'

mkdir -p "$SANDBOX/unpacked" && (cd "$SANDBOX/unpacked" && unzip -q "$ZIP")
rm -rf "$EXT_DIR"
run "$SANDBOX/unpacked/greedy-clipboard-history-dialog-9.8.7/install.sh" --yes
check "an unpacked zip installs with its own install.sh" '[[ $? -eq 0 ]] && grep -q "// zipped" "$EXT_DIR/extension.js"'

# ---- update.sh in the installer copy: the latest release from GitHub -----------------
# A newer release, served from files: the answer of releases/latest names
# file:// URLs for its assets.
echo "9.9.0" > "$REPO/VERSION"
make_build true newer
echo "built" > "$REPO/build/BUILD-INFO"
echo '{"tested_release": true, "project_version": "9.9.0"}' > "$REPO/build/$UUID/build-info.json"
git -C "$REPO" -c user.name=Test -c user.email=test@example.invalid commit -q --allow-empty -m "Release 9.9.0" && git -C "$REPO" tag v9.9.0
run "$REPO/release-asset.sh"
NEW_ZIP="$REPO/dist/greedy-clipboard-history-dialog-9.9.0.zip"
release_answer() {   # release_answer TAG ZIP [SHA_FILE]
    printf '{"tag_name": "%s", "assets": [{"name": "%s", "browser_download_url": "file://%s"}, {"name": "%s.sha256", "browser_download_url": "file://%s"}]}' \
        "$1" "$(basename "$2")" "$2" "$(basename "$2")" "${3:-$2.sha256}" > "$SANDBOX/latest.json"
}
export GREEDY_CLIPBOARD_LATEST_RELEASE_URL="file://$SANDBOX/latest.json"
echo "0000  greedy-clipboard-history-dialog-9.9.0.zip" > "$SANDBOX/wrong.sha256"
release_answer v9.9.0 "$NEW_ZIP" "$SANDBOX/wrong.sha256"
run "$INSTALLER/update.sh" --yes
check "update.sh refuses a release that does not match its checksum" '[[ $? -ne 0 ]] && grep -q "does not match" "$SANDBOX/out" && grep -q "// zipped" "$EXT_DIR/extension.js"'
printf '{"tag_name": "v9.9.0", "assets": []}' > "$SANDBOX/latest.json"
run "$INSTALLER/update.sh" --yes
check "update.sh refuses a release without the zip" '[[ $? -ne 0 ]] && grep -q "has no greedy-clipboard-history-dialog-9.9.0.zip" "$SANDBOX/out"'
release_answer v9.9.0 "$NEW_ZIP"
cp "$EXT_DIR/features.js" "$SANDBOX/features.before"
run "$INSTALLER/update.sh" --yes
check "update.sh installs a newer release and keeps the installed modules" '[[ $? -eq 0 ]] && grep -q "// newer" "$EXT_DIR/extension.js" && cmp -s "$SANDBOX/features.before" "$EXT_DIR/features.js"'
check "update.sh leaves the installer copy in place and no download" '[[ -x "$INSTALLER/update.sh" ]] && ! ls "$XDG_DATA_HOME/greedy-clipboard-history-dialog" | grep -q download'
run "$INSTALLER/update.sh" --yes
check "update.sh does nothing when the installed release is the latest" '[[ $? -eq 0 ]] && grep -q "^Up to date: 9.9.0" "$SANDBOX/out"'
release_answer v9.10.0 "$NEW_ZIP"
run "$INSTALLER/update.sh" --yes
check "versions compare as numbers (9.10.0 is newer than 9.9.0)" '[[ $? -ne 0 ]] && grep -q "has no greedy-clipboard-history-dialog-9.10.0.zip" "$SANDBOX/out"'
unset GREEDY_CLIPBOARD_LATEST_RELEASE_URL

(( failures == 0 ))
