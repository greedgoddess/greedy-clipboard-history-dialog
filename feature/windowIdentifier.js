/* windowIdentifier.js — find out what identifies a window
 *
 * SPDX-License-Identifier: GPL-2.0-or-later
 *
 * Part of the optional custom add-ins. To place the window an add-in opens,
 * the add-in needs something that identifies that window: its class, its app
 * ID, or its title. The preferences cannot see other apps' windows (they run
 * in their own process), so when asked there, this listens in GNOME Shell for
 * half a minute, notes every window that opens or gets the focus, and hands
 * the list to the preferences. Nothing is recorded at any other time.
 * Explained in docs/custom-addins.md#window-identifier-listen
 */

// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import GLib from 'gi://GLib';

import {windowInfo} from './passwordManagerSwitch.js';

export const LISTEN_SECONDS = 30;
const MAX_WINDOWS = 8;
// A request older than this was not made just now (for example a leftover
// from an earlier session) and is ignored.
const REQUEST_MAX_AGE_SECONDS = 5;
// The preferences window itself is of no interest.
const OWN_WINDOWS = /^org\.gnome\.Shell\.Extensions$/i;

/** [window-identifier:list]
 * The list with one more window: newest first, each window once (by class,
 * app ID and title), at most eight, never the preferences window itself, and
 * nothing for a window without any identifying text.
 * See docs/custom-addins.md#window-identifier-list */
export function addIdentified(list, info, how) {
    if (OWN_WINDOWS.test(info.wmClass) || OWN_WINDOWS.test(info.appId))
        return list;
    if (!info.wmClass && !info.appId && !info.title)
        return list;
    const same = other => other.wmClass === info.wmClass && other.appId === info.appId && other.title === info.title;
    if (list.some(same))
        return list;
    return [{...info, how}, ...list].slice(0, MAX_WINDOWS);
}

export class WindowIdentifier {
    /** [window-identifier:listen]
     * Waits for the preferences to ask (they write the time into
     * 'identify-windows-request'), then listens for LISTEN_SECONDS.
     * See docs/custom-addins.md#window-identifier-listen */
    constructor(settings) {
        this._settings = settings;
        this._windows = [];
        this._timeoutId = 0;
        this._displayIds = [];
        this._pendingShown = new Map();
        this._requestId = settings.connect('changed::identify-windows-request', () => this._onRequest());
    }

    _onRequest() {
        const asked = this._settings.get_int64('identify-windows-request');
        const now = Math.floor(GLib.get_real_time() / 1e6);
        if (asked <= 0) {
            this._stop();
            return;
        }
        if (Math.abs(now - asked) > REQUEST_MAX_AGE_SECONDS)
            return;
        this._stop();
        this._windows = [];
        this._publish();
        this._displayIds = [
            global.display.connect('window-created', (_display, window) => {
                // A window has no class or title yet when it is created.
                const id = window.connect('shown', () => {
                    window.disconnect(id);
                    this._pendingShown.delete(window);
                    this._record(window, 'opened');
                });
                this._pendingShown.set(window, id);
            }),
            global.display.connect('notify::focus-window', () => {
                if (global.display.focus_window)
                    this._record(global.display.focus_window, 'focused');
            }),
        ];
        this._timeoutId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, LISTEN_SECONDS, () => {
            this._timeoutId = 0;
            this._stop();
            this._settings.set_int64('identify-windows-request', 0);    // Tells the preferences it is over
            return GLib.SOURCE_REMOVE;
        });
    }

    _record(window, how) {
        const next = addIdentified(this._windows, windowInfo(window), how);
        if (next !== this._windows) {
            this._windows = next;
            this._publish();
        }
    }

    _publish() {
        this._settings.set_strv('identified-windows', this._windows.map(info => JSON.stringify(info)));
    }

    _stop() {
        this._displayIds.forEach(id => global.display.disconnect(id));
        this._displayIds = [];
        for (const [window, id] of this._pendingShown)
            window.disconnect(id);
        this._pendingShown.clear();
        if (this._timeoutId) {
            GLib.source_remove(this._timeoutId);
            this._timeoutId = 0;
        }
    }

    /** [window-identifier:cleanup]
     * Stops listening and forgets what was noted: window titles can be
     * private, so the list does not outlive the session.
     * See docs/custom-addins.md#window-identifier-cleanup */
    destroy() {
        this._stop();
        this._settings.disconnect(this._requestId);
        this._settings.reset('identified-windows');
        this._settings.reset('identify-windows-request');
        this._settings = null;
    }
}
