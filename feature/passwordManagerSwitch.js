/* passwordManagerSwitch.js — from the clipboard panel to another tool
 *
 * SPDX-License-Identifier: GPL-2.0-or-later
 *
 * Shared by two optional integrations: the password managers and the custom
 * add-ins. GNOME closes a panel menu as soon as another window takes the
 * keyboard, and a search window (such as 1Password Quick Access) hides as
 * soon as it loses it, so the two cannot be open at the same time. The second
 * press of the clipboard shortcut while the panel is open closes the panel
 * and starts the target chosen in the preferences: a password manager's
 * search window, or a custom add-in (a command, or a keyboard shortcut). If
 * the target opens a window, it is placed where the panel was. The buttons in
 * Large spacing start any enabled target the same way.
 * Explained section by section in docs/password-managers.md and
 * docs/custom-addins.md.
 */

// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {PROVIDERS, availability, isProviderWindow, isRunning} from './passwordManagers.js';
import {CornerRounder} from './roundedCorners.js';

Gio._promisify(Gio.Subprocess.prototype, 'communicate_utf8_async');

// The original extension's keybinding, in its settings schema.
const SHORTCUT_KEY = 'toggle-shortcut';
// A search window can take several seconds to appear; give up waiting after this.
const WINDOW_WAIT_SECONDS = 15;
// If the app moves its window itself right after showing it, put it back
// during this long.
const KEEP_IN_PLACE_MS = 1500;
// A custom shortcut is pressed this long after the panel starts closing, so
// that the panel no longer holds the keyboard; its keys follow this far apart.
const SHORTCUT_DELAY_MS = 250;
const SHORTCUT_KEY_STAGGER_MS = 15;
// An add-in's state command gets this long to answer; then it is stopped.
export const STATE_TIMEOUT_MS = 2000;

/** [password-manager:enabled]
 * The enabled password managers, in the order of PROVIDERS: the ones whose
 * IDs are in the 'password-managers' setting. Any number, or all.
 * See docs/password-managers.md#password-manager-settings */
export function enabledProviders(enabledIds) {
    return PROVIDERS.filter(provider => enabledIds.includes(provider.id));
}

/** [password-manager:shortcut-action]
 * What the shortcut does: 'switch' to the target chosen for the shortcut, if
 * it is among the enabled targets and the panel is open; otherwise 'toggle'
 * the panel, as the original does. targets are the enabled password managers
 * and custom add-ins. Returns {action, provider}.
 * See docs/password-managers.md#password-manager-shortcut */
export function shortcutAction(shortcutId, targets, panelOpen) {
    const provider = (shortcutId && targets.find(target => target.id === shortcutId)) || null;
    return provider && panelOpen ? {action: 'switch', provider} : {action: 'toggle', provider: null};
}

/** [window-placement:info]
 * What identifies a window: its class and class instance (X11 and XWayland),
 * its app ID (Wayland, Flatpak) and its title. Used to recognise the window a
 * target opens, and by the window identifier.
 * See docs/custom-addins.md#window-placement-info */
export function windowInfo(window) {
    return {
        wmClass: window.get_wm_class?.() ?? '',
        wmInstance: window.get_wm_class_instance?.() ?? '',
        appId: window.get_sandboxed_app_id?.() ?? window.get_gtk_application_id?.() ?? '',
        title: window.get_title?.() ?? '',
    };
}

/** [custom-addins:keys]
 * The key presses and releases for a shortcut, in order: modifiers down, key
 * down, key up, modifiers up in reverse. keys is {modifiers, key} with X key
 * names; keyval(name) gives a key's value or undefined. Returns
 * {steps: [[keyval, pressed], …]} or {unknown: name}.
 * See docs/custom-addins.md#custom-addins-shortcut */
export function shortcutSteps(keys, keyval) {
    const names = [...keys.modifiers, keys.key];
    const values = [];
    for (const name of names) {
        const value = keyval(name);
        if (typeof value !== 'number')
            return {unknown: name};
        values.push(value);
    }
    return {steps: [...values.map(v => [v, true]), ...values.toReversed().map(v => [v, false])]};
}

/** [password-manager:anchor]
 * The corner the search window is placed against: the visible panel's
 * bottom-left corner when the panel is to the right of the pointer, its
 * bottom-right corner when it was flipped to the left. Without a panel, the
 * pointer. A GNOME panel menu is an invisible outer box around the visible
 * one, which is why the visible panel, not the pointer, is used: then the
 * window sits exactly where the panel was, at the same distance from the
 * pointer. pointer is {x, y}; panel is the visible box or null.
 * See docs/password-managers.md#password-manager-placement */
export function panelAnchor(pointer, panel) {
    if (!panel)
        return {x: pointer.x, y: pointer.y, side: 'right', fromPanel: false};
    const leftOfPointer = panel.x + panel.width <= pointer.x;
    return leftOfPointer
        ? {x: panel.x + panel.width, y: panel.y + panel.height, side: 'left', fromPanel: true}
        : {x: panel.x, y: panel.y + panel.height, side: 'right', fromPanel: true};
}

/** [password-manager:placement]
 * Where the search window goes: its bottom-left corner on the anchor (side
 * 'right'), or its bottom-right corner (side 'left'). Anchored at the
 * pointer, it goes to the left instead when there is no room on the right,
 * like the panel; anchored at the panel, it stays against the panel. Either
 * way it is then moved only as far as needed to stay inside the monitor's
 * work area. window and workArea are {x, y, width, height}.
 * See docs/password-managers.md#password-manager-placement */
export function placeWindow(anchor, window, workArea) {
    const clamp = (value, low, high) => Math.max(low, Math.min(value, high));
    const right = workArea.x + workArea.width;
    let x = anchor.side === 'left' ? anchor.x - window.width : anchor.x;
    if (!anchor.fromPanel && anchor.side !== 'left' && x + window.width > right)
        x = anchor.x - window.width;
    return {
        x: clamp(x, workArea.x, right - window.width),
        y: clamp(anchor.y - window.height, workArea.y, workArea.y + workArea.height - window.height),
    };
}

export class PasswordManagerSwitch {
    /** [password-manager:shortcut]
     * Takes over the original's shortcut with the same settings and action
     * modes, so that its handler can decide between toggling the panel and
     * switching to a password manager.
     * See docs/password-managers.md#password-manager-shortcut */
    constructor(menu, settings, {customAddins = null} = {}) {
        this._menu = menu;
        this._settings = settings;
        // The customAddins.js module, or null when custom add-ins are not
        // installed (the file is then not there to import).
        this._customAddins = customAddins;
        this._keyTimeoutIds = new Set();
        this._stateTimeoutIds = new Set();
        // Add-ins whose state could not be read last time: told once, not at
        // every opening of the panel, until reading works again.
        this._stateFailures = new Set();
        this._virtualKeyboard = null;
        this._cancellable = new Gio.Cancellable();
        this._windowCreatedId = 0;
        this._waitTimeoutId = 0;
        this._cornerRounder = new CornerRounder();
        this.active = false;
        if (!menu)
            return;

        Main.wm.removeKeybinding(SHORTCUT_KEY);
        Main.wm.addKeybinding(SHORTCUT_KEY, settings, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
            Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW | Shell.ActionMode.POPUP,
            () => this._onShortcut());
        this.active = true;
    }

    /** [password-manager:targets]
     * Everything that can be started from the panel: the enabled password
     * managers, then the enabled custom add-ins. For the shortcut and the
     * buttons in Large spacing.
     * See docs/password-managers.md#password-manager-settings */
    enabledProviders() {
        return [
            ...enabledProviders(this._settings.get_strv('password-managers')),
            ...this._customAddins?.enabledAddinTargets(this._settings.get_strv('custom-addins')) ?? [],
        ];
    }

    /** Whether the target's app is running, for the buttons' indicator;
     * null (unknown, no indicator) for an add-in without a process name. */
    isRunning(provider) {
        if (!provider.processName)
            return Promise.resolve(null);
        return isRunning(provider, this._cancellable);
    }

    /** Starts the target where the panel is, as the second press of the
     * shortcut does; used by the buttons in Large spacing. The promise
     * resolves when the target has been started. */
    open(provider) {
        return this._switchTo(provider).catch(error => console.warn(`${provider.name}: ${error.message}`));
    }

    /** [custom-addins:state-read]
     * The state a custom add-in is in: runs its state command, without a
     * shell, and matches what it prints against the add-in's states. The
     * command gets STATE_TIMEOUT_MS; after that it is stopped, so a tool
     * that does not answer never holds anything up. A timeout, a command
     * that cannot be started and a command that fails are reported as a
     * GNOME error notification, once until reading works again. Returns the
     * state, or null when the add-in has none or it could not be read.
     * See docs/custom-addins.md#custom-addins-states */
    async stateOf(provider) {
        if (!provider.custom || !provider.hasStates)
            return null;
        const addin = provider.addin;
        const fail = reason => {
            if (!this._stateFailures.has(addin.id)) {
                this._stateFailures.add(addin.id);
                (Main.notifyError ?? Main.notify)(`${addin.name}: state not available`, reason);
            }
            return null;
        };
        let process;
        try {
            process = Gio.Subprocess.new(this._customAddins.commandArgv(addin.stateCommand),
                Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE);
        } catch (error) {
            return fail(`Its state command could not be started: ${error.message}`);
        }
        let timedOut = false;
        const timeoutId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, STATE_TIMEOUT_MS, () => {
            this._stateTimeoutIds.delete(timeoutId);
            timedOut = true;
            process.force_exit();
            return GLib.SOURCE_REMOVE;
        });
        this._stateTimeoutIds.add(timeoutId);
        let output = '';
        let failure = null;
        try {
            [output] = await process.communicate_utf8_async(null, this._cancellable);
        } catch (error) {
            failure = error;
        }
        if (this._stateTimeoutIds.delete(timeoutId))
            GLib.source_remove(timeoutId);
        if (this._cancellable.is_cancelled())
            return null;
        if (timedOut)
            return fail(`Its state command did not answer within ${STATE_TIMEOUT_MS / 1000} seconds and was stopped.`);
        if (failure || !process.get_successful())
            return fail(`Its state command failed${failure ? `: ${failure.message}` : '.'}`);
        this._stateFailures.delete(addin.id);
        const state = this._customAddins.matchState(addin.states, output);
        this.diagnose(`"${addin.name}": state command printed ${JSON.stringify(output.trim().slice(0, 200))}; ` +
            `matched state ${state ? `${addin.states.indexOf(state) + 1} (${JSON.stringify(state.match)})` : 'none'}`);
        return state;
    }

    /** [custom-addins:diagnostics]
     * With the 'addin-diagnostics' setting on, writes what the add-ins read,
     * show and run to the system log, each line starting with "add-in:".
     * See docs/custom-addins.md#custom-addins-diagnostics */
    diagnose(message) {
        if (this._settings?.get_boolean('addin-diagnostics'))
            console.log(`add-in: ${message}`);
    }

    _onShortcut() {
        const {action, provider} = shortcutAction(this._settings.get_string('shortcut-password-manager'),
            this.enabledProviders(), this._menu.isOpen);
        if (action === 'switch')
            this.open(provider);
        else
            this._menu.toggle();
    }

    /** [password-manager:switch]
     * Notes where the pointer and the visible panel are, closes the panel,
     * checks that the target can be started, then starts it and, if it opens
     * a window, waits for that window. A custom add-in that runs a command
     * can ask for the panel to stay open.
     * See docs/password-managers.md#password-manager-switch */
    async _switchTo(provider) {
        const [x, y] = global.get_pointer();
        let panel = null;
        if (this._menu.isOpen) {
            const [px, py] = this._menu.box.get_transformed_position();
            const [width, height] = this._menu.box.get_transformed_size();
            panel = {x: px, y: py, width, height};
        }
        const anchor = panelAnchor({x, y}, panel);
        const addin = provider.custom ? provider.addin : null;
        if (!(addin?.keepOpen && addin.type === 'command'))
            this._menu.close();

        const label = `${provider.name} ${provider.windowName}`.trim();
        // An add-in with states is asked for its state first: a state can
        // have a command of its own (for example "off" while it is on).
        const status = addin
            ? this._customAddins.addinAvailability(addin, await this.stateOf(provider))
            : await availability(provider, this._cancellable);
        if (this._cancellable.is_cancelled())
            return;
        if (!status.available) {
            Main.notify(`${label} is not available`, status.reason);
            return;
        }

        // [window-placement:wait] Built-in targets are recognised by their
        // window class, custom add-ins by what the user entered; an add-in
        // without a window entry opens none, so nothing is waited for.
        // See docs/custom-addins.md#window-placement-wait
        if (!addin)
            this._placeNextWindow(info => isProviderWindow(provider, info.wmClass), anchor, {round: true});
        else if (addin.window)
            this._placeNextWindow(provider.matchesWindow, anchor, {round: false});

        if (status.keys) {
            this.diagnose(`"${label}": pressing ${JSON.stringify(status.keys)}`);
            this._pressShortcut(status.keys, label);
            return;
        }
        if (addin)
            this.diagnose(`"${label}": running ${JSON.stringify(status.argv)}`);
        try {
            Gio.Subprocess.new(status.command ?? status.argv, Gio.SubprocessFlags.NONE);
        } catch (error) {
            this._stopWaiting();
            Main.notify(`${label} could not be started`, error.message);
        }
    }

    /** [custom-addins:press]
     * Presses a keyboard shortcut through a virtual keyboard, the way GNOME's
     * on-screen keyboard and the original's paste do: after a short delay,
     * so that the closing panel no longer holds the keyboard, and with the
     * keys slightly apart. GNOME Shell and the focused app receive it like a
     * shortcut pressed by hand.
     * See docs/custom-addins.md#custom-addins-shortcut */
    _pressShortcut(keys, label) {
        const {steps, unknown} = shortcutSteps(keys, name => Clutter[`KEY_${name}`]);
        if (!steps) {
            Main.notify(`${label}: unknown key`, `"${unknown}" is not the name of a key.`);
            return;
        }
        if (!this._virtualKeyboard) {
            const backend = global.stage.context?.get_backend
                ? global.stage.context.get_backend()
                : Clutter.get_default_backend();
            this._virtualKeyboard = backend.get_default_seat()
                .create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
        }
        steps.forEach(([keyval, pressed], index) => {
            const id = GLib.timeout_add(GLib.PRIORITY_DEFAULT,
                SHORTCUT_DELAY_MS + index * SHORTCUT_KEY_STAGGER_MS, () => {
                    this._keyTimeoutIds.delete(id);
                    this._virtualKeyboard?.notify_keyval(Clutter.get_current_event_time() * 1000, keyval,
                        pressed ? Clutter.KeyState.PRESSED : Clutter.KeyState.RELEASED);
                    return GLib.SOURCE_REMOVE;
                });
            this._keyTimeoutIds.add(id);
        });
    }

    /** [window-placement:place]
     * Moves the next window that matches to its place at the anchor, and
     * keeps it there briefly in case the app moves it itself. matches gets a
     * window's info (see windowInfo) and says whether it is the one. A
     * window has no class yet when it is created, so each new window is
     * checked when it is shown. Only windows GNOME manages can be placed:
     * not menus or panels another extension draws inside GNOME Shell.
     * See docs/custom-addins.md#window-placement-place */
    _placeNextWindow(matches, anchor, {round}) {
        this._stopWaiting();
        // [password-manager:pending-windows] Windows created while waiting
        // that were not shown yet; their 'shown' handlers are disconnected
        // when waiting stops, so none outlives the wait.
        // See docs/password-managers.md#password-manager-switch
        this._pendingShown = new Map();
        this._windowCreatedId = global.display.connect('window-created', (_display, window) => {
            const shownId = window.connect('shown', () => {
                window.disconnect(shownId);
                this._pendingShown?.delete(window);
                if (!this._windowCreatedId || !matches(windowInfo(window)))
                    return;
                this._stopWaiting();
                this._keepInPlace(window, anchor);
                // Rounded corners are part of Large spacing, for the built-in
                // targets' windows.
                if (round && this._settings.get_boolean('large-spacing')) {
                    try {
                        if (!this._cornerRounder.round(window))
                            console.warn('Password manager: this GNOME Shell has no shader API for rounded corners');
                    } catch (error) {
                        console.warn(`Password manager: corners not rounded: ${error.message}`);
                    }
                }
            });
            this._pendingShown.set(window, shownId);
        });
        this._waitTimeoutId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, WINDOW_WAIT_SECONDS, () => {
            this._waitTimeoutId = 0;
            this._stopWaiting();
            return GLib.SOURCE_REMOVE;
        });
    }

    _keepInPlace(window, anchor) {
        const target = () => {
            const frame = window.get_frame_rect();
            const monitor = window.get_monitor();
            const workArea = Main.layoutManager.getWorkAreaForMonitor(
                monitor >= 0 ? monitor : global.display.get_current_monitor());
            return placeWindow(anchor, frame, workArea);
        };
        const move = () => {
            const {x, y} = target();
            const frame = window.get_frame_rect();
            if (frame.x !== x || frame.y !== y)
                window.move_frame(true, x, y);
        };
        move();
        // Moves by the app itself, and size changes, are corrected for a
        // short while; after that, the user may move the window freely.
        const ids = ['position-changed', 'size-changed'].map(signal => window.connect(signal, move));
        const unmanagedId = window.connect('unmanaged', () => stop());
        let timeoutId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, KEEP_IN_PLACE_MS, () => {
            timeoutId = 0;
            stop();
            return GLib.SOURCE_REMOVE;
        });
        let stopped = false;
        const stop = () => {
            if (stopped)
                return;
            stopped = true;
            ids.forEach(id => window.disconnect(id));
            window.disconnect(unmanagedId);
            if (timeoutId)
                GLib.source_remove(timeoutId);
            timeoutId = 0;
            this._stopKeeping = null;
        };
        this._stopKeeping = stop;
    }

    _stopWaiting() {
        for (const [window, id] of this._pendingShown ?? [])
            window.disconnect(id);
        this._pendingShown?.clear();
        if (this._windowCreatedId) {
            global.display.disconnect(this._windowCreatedId);
            this._windowCreatedId = 0;
        }
        if (this._waitTimeoutId) {
            GLib.source_remove(this._waitTimeoutId);
            this._waitTimeoutId = 0;
        }
    }

    /** [password-manager:cleanup]
     * Stops waiting for a window and cancels a running check. The shortcut
     * itself is removed by the original's disable(), which runs next.
     * See docs/password-managers.md#password-manager-cleanup */
    destroy() {
        this._cancellable.cancel();
        this._stopWaiting();
        this._stopKeeping?.();
        for (const id of [...this._keyTimeoutIds, ...this._stateTimeoutIds])
            GLib.source_remove(id);
        this._keyTimeoutIds.clear();
        this._stateTimeoutIds.clear();
        this._virtualKeyboard = null;
        this._cornerRounder.destroy();
        this._menu = null;
        this._settings = null;
    }
}
