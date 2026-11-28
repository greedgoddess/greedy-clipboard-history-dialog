/* extension.js — entry point of Greedy Clipboard History Dialog
 *
 * SPDX-License-Identifier: GPL-2.0-or-later
 *
 * The original Clipboard History code is unchanged, in upstream-extension.js.
 * This class extends it and adds "Open at mouse pointer" after it has built
 * its panel button, the hover preview, the optional password manager
 * integration and large spacing, and the update notifications.
 * See docs/cursor-follow.md#cursor-follow-entry-point
 */

// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import UpstreamExtension from './upstream-extension.js';
import {CursorFollow} from './cursorFollow.js';
import {FEATURES} from './features.js';
import {HoverPreview} from './hoverPreview.js';
import {PrivateHistory} from './privateHistory.js';
import {clearAtLogin} from './clearAtLogin.js';
import {UpdateNotifier} from './updateNotifier.js';

// [cursor-follow:entry-point]
export default class GreedyClipboardHistoryExtension extends UpstreamExtension {
    enable() {
        // [clear-at-login:entry-point] Before the original starts and loads
        // the history. See docs/clear-at-login.md#clear-at-login-clear
        try {
            clearAtLogin(this.uuid, this.getSettings());
        } catch (error) {
            console.warn(`${this.uuid}: could not clear the history at login: ${error.message}`);
        }

        // [private-history:entry-point] Before the original starts, so that
        // the folder is already private when it loads the history; applied
        // again below for a folder the original creates for the first time.
        // See docs/private-history.md#private-history-apply
        this._privateHistory = new PrivateHistory(this.uuid, this.getSettings());

        super.enable();
        this._privateHistory.apply();

        // [cursor-follow:find-menu]
        // Panel buttons are registered under the role passed to
        // Main.panel.addToStatusArea(); the original passes its UUID. The
        // original's own field is the fallback.
        // See docs/cursor-follow.md#cursor-follow-find-menu
        const indicator = Main.panel.statusArea[this.uuid] ?? this._indicator;
        this._cursorFollow = new CursorFollow(indicator?.menu, this.getSettings());
        if (!this._cursorFollow.active)
            console.warn(`${this.uuid}: panel menu not found; "Open at mouse pointer" is inactive`);

        // [hover-preview:entry-point] See docs/hover-preview.md#hover-preview-entry-point
        this._hoverPreview = new HoverPreview(indicator?.menu, this.getSettings(),
            this.dir.get_child('hoverPreview.css'));

        this._greedyEnabled = true;

        // [gestures:entry-point] Only when installed with --with-gestures.
        // See docs/gestures.md#gestures-install
        if (FEATURES.gestures && indicator?.menu) {
            const menu = indicator.menu;
            import('./gestures.js').then(({Gestures}) => {
                if (!this._greedyEnabled)
                    return;
                this._gestures = new Gestures(this.getSettings(), {
                    openAt: point => (this._cursorFollow?.active ? this._cursorFollow.openAt(point) : menu.open(true)),
                    open: () => menu.open(true),
                    isOpen: () => menu.isOpen,
                    close: () => menu.close(),
                });
            }).catch(error => console.warn(`${this.uuid}: gestures not loaded: ${error.message}`));
        }

        // [password-manager:entry-point] Only when installed with
        // --with-password-managers; otherwise its files are not there at all.
        // See docs/password-managers.md#password-manager-entry-point
        // [custom-addins:entry-point] The custom add-ins (--with-custom-addins)
        // use the same switch; either of the two loads it.
        // See docs/custom-addins.md#custom-addins-entry-point
        if (FEATURES.passwordManagers || FEATURES.customAddins) {
            Promise.all([
                import('./passwordManagerSwitch.js'),
                FEATURES.customAddins ? import('./customAddins.js') : null,
                FEATURES.customAddins ? import('./windowIdentifier.js') : null,
            ]).then(([{PasswordManagerSwitch}, customAddins, identifier]) => {
                if (!this._greedyEnabled)
                    return;
                this._passwordManagers = new PasswordManagerSwitch(indicator?.menu, this.getSettings(),
                    {customAddins});
                if (identifier)
                    this._windowIdentifier = new identifier.WindowIdentifier(this.getSettings());
                // Both load in the background; if Large spacing was ready
                // first, it adds the buttons now.
                this._largeSpacing?.refresh();
                this._quickSettings?.refresh();
            }).catch(error => console.warn(`${this.uuid}: password managers and custom add-ins not loaded: ${error.message}`));
        }

        // [large-spacing:entry-point] Only when installed with --with-large-spacing.
        // See docs/large-spacing.md#large-spacing-entry-point
        if (FEATURES.largeSpacing) {
            import('./largeSpacing.js').then(({LargeSpacing}) => {
                if (this._greedyEnabled) {
                    this._largeSpacing = new LargeSpacing(indicator?.menu, this.getSettings(),
                        this.dir.get_child('largeSpacing.css'), () => this._passwordManagers ?? null);
                }
            }).catch(error => console.warn(`${this.uuid}: large spacing not loaded: ${error.message}`));
        }

        // [quick-settings:entry-point] Only when installed with --with-quick-settings.
        // See docs/quick-settings.md#quick-settings-install
        if (FEATURES.quickSettings && indicator?.menu) {
            // [earbuds:entry-point] The earbuds column, only when installed
            // with --with-earbuds. See docs/earbuds.md#earbuds-install
            Promise.all([
                import('./quickSettings.js'),
                FEATURES.earbuds ? import('./earbuds.js') : null,
            ]).then(([{QuickSettings}, earbuds]) => {
                if (this._greedyEnabled) {
                    this._quickSettings = new QuickSettings(indicator.menu, this.getSettings(),
                        this.dir.get_child('quickSettings.css'), {
                            targets: () => this._passwordManagers ?? null,
                            createEarbuds: earbuds ? onChange => new earbuds.EarbudsWidget(this.dir, {onChange}) : null,
                        });
                }
            }).catch(error => console.warn(`${this.uuid}: quick settings not loaded: ${error.message}`));
        }

        this._updateNotifier = new UpdateNotifier(this, this.getSettings());
    }

    disable() {
        this._greedyEnabled = false;
        this._updateNotifier?.destroy();
        this._updateNotifier = null;
        this._quickSettings?.destroy();
        this._quickSettings = null;
        this._largeSpacing?.destroy();
        this._largeSpacing = null;
        this._gestures?.destroy();
        this._gestures = null;
        this._windowIdentifier?.destroy();
        this._windowIdentifier = null;
        this._passwordManagers?.destroy();
        this._passwordManagers = null;
        this._hoverPreview?.destroy();
        this._hoverPreview = null;
        this._privateHistory?.destroy();
        this._privateHistory = null;
        this._cursorFollow?.destroy();
        this._cursorFollow = null;
        super.disable();
    }
}
