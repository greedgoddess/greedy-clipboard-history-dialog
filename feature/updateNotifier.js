/* updateNotifier.js — update notifications for Greedy Clipboard History Dialog
 *
 * SPDX-License-Identifier: GPL-2.0-or-later
 *
 * When 'update-notifications' is on:
 *  - developer mode: once a day, checks for a Clipboard History release that
 *    is not in this project's tested-releases.json yet and shows a GNOME
 *    notification, once per release (run ./update-test-and-push.sh);
 *  - otherwise: ten minutes after GNOME Shell starts, once per login, checks
 *    for a newer release of this project on GitHub and stores the result in
 *    'update-available' for the preferences, without a notification. The
 *    preferences' Update button runs update.sh.
 * Explained section by section in docs/update-notifications.md.
 */

// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Soup from 'gi://Soup?version=3.0';

import * as Config from 'resource:///org/gnome/shell/misc/config.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

Gio._promisify(Soup.Session.prototype, 'send_and_read_async');
Gio._promisify(Gio.File.prototype, 'load_contents_async');

const REPOSITORY = 'greedgoddess/greedy-clipboard-history-dialog';
const TESTED_RELEASES_URL = `https://raw.githubusercontent.com/${REPOSITORY}/main/tested-releases.json`;
const LATEST_RELEASE_URL = `https://api.github.com/repos/${REPOSITORY}/releases/latest`;
const ORIGINAL_INFO_URL =
    'https://extensions.gnome.org/extension-info/?uuid=clipboard-history%40manouchehr&shell_version=';

const CHECK_INTERVAL_SECONDS = 24 * 60 * 60;
const FIRST_CHECK_DELAY_SECONDS = 2 * 60;
const RELEASE_CHECK_DELAY_SECONDS = 10 * 60;

// GNOME Shell keeps a module loaded until it restarts, which on Wayland
// means until the next login; disabling and enabling the extension, as every
// screen lock does, does not reset this. So the release check runs once per
// login.
let releaseCheckedThisLogin = false;

/** For the tests: start as if just logged in. */
export function resetLoginForTests() {
    releaseCheckedThisLogin = false;
}

/** [update-notify:compare-versions]
 * Whether version a ("1.10.0", or a tag "v1.10.0") is newer than b. Parts are
 * compared as numbers; a version that is not dotted numbers is never newer.
 * See docs/update-notifications.md#update-notify-compare-versions */
export function isNewerVersion(a, b) {
    const parse = v => /^v?\d+(\.\d+)*$/.test(v ?? '') ? v.replace(/^v/, '').split('.').map(Number) : null;
    const [x, y] = [parse(a), parse(b)];
    if (!x || !y)
        return false;
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
        if ((x[i] ?? 0) !== (y[i] ?? 0))
            return (x[i] ?? 0) > (y[i] ?? 0);
    }
    return false;
}

function logSkipped(error) {
    // Offline, or a site not answering: the next check tries again.
    console.log(`greedy-clipboard-history-dialog: update check skipped: ${error.message}`);
}

export class UpdateNotifier {
    constructor(extension, settings) {
        this._extension = extension;
        this._settings = settings;
        this._shellMajor = Config.PACKAGE_VERSION.split('.')[0];
        this._session = new Soup.Session({timeout: 30, user_agent: 'greedy-clipboard-history-dialog'});
        this._cancellable = new Gio.Cancellable();
        this._timeoutId = 0;
        this._destroyed = false;

        this._settingsId = settings.connect('changed::update-notifications', () => this._onToggled());
        this._schedule();
    }

    /** [update-notify:toggle]
     * Switching notifications off cancels a check that is already running,
     * so that it can neither finish its requests nor notify; switching them
     * on plans the next check.
     * See docs/update-notifications.md#update-notify-toggle */
    _onToggled() {
        if (!this._enabled()) {
            this._cancellable.cancel();
            this._cancellable = new Gio.Cancellable(); // For checks after switching on again
        }
        this._schedule();
    }

    _enabled() {
        return !this._destroyed && this._settings.get_boolean('update-notifications');
    }

    /** [update-notify:schedule]
     * Plans the next check. Developer mode: a day after the last one, stored
     * in the settings because every screen lock disables and re-enables the
     * extension, but never sooner than two minutes after enabling. Otherwise:
     * ten minutes after enabling, once per login.
     * See docs/update-notifications.md#update-notify-schedule */
    _schedule() {
        if (this._timeoutId) {
            GLib.source_remove(this._timeoutId);
            this._timeoutId = 0;
        }
        if (!this._enabled())
            return;

        if (!this._settings.get_boolean('developer-mode')) {
            if (releaseCheckedThisLogin)
                return;
            this._timeoutId = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, RELEASE_CHECK_DELAY_SECONDS, () => {
                this._timeoutId = 0;
                this._checkRelease(this._cancellable);
                return GLib.SOURCE_REMOVE;
            });
            return;
        }

        const sinceLastCheck = GLib.get_real_time() / 1e6 - this._settings.get_int64('update-last-check');
        const delay = Math.max(FIRST_CHECK_DELAY_SECONDS, Math.ceil(CHECK_INTERVAL_SECONDS - sinceLastCheck));
        this._timeoutId = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, delay, () => {
            this._timeoutId = 0;
            this._check(this._cancellable).finally(() => this._schedule());
            return GLib.SOURCE_REMOVE;
        });
    }

    /** One developer-mode check. Every request in it uses the cancellable it
     * started with, so that switching notifications off stops exactly this
     * check. */
    async _check(cancellable) {
        this._settings.set_int64('update-last-check', Math.floor(GLib.get_real_time() / 1e6));
        try {
            const tested = await this._newestTestedRelease(cancellable);
            if (cancellable.is_cancelled())
                return;
            await this._checkOriginal(tested, cancellable);
        } catch (error) {
            // Offline, or a site not answering: try again at the next check.
            if (!cancellable.is_cancelled())
                logSkipped(error);
        }
    }

    /** [update-notify:developer-check]
     * Developer mode: is there a Clipboard History release for this GNOME
     * Shell that is newer than the newest tested one?
     * See docs/update-notifications.md#update-notify-developer-check */
    async _checkOriginal(tested, cancellable) {
        const info = await this._fetchJson(ORIGINAL_INFO_URL + this._shellMajor, cancellable);
        const latest = info?.shell_version_map?.[this._shellMajor]?.version ?? info?.version;
        if (!Number.isInteger(latest))
            throw new Error('extensions.gnome.org answered without a release number');
        if (!tested || latest > tested.version) {
            this._notifyOnce(cancellable, `release:${latest}`,
                `Clipboard History release ${latest} is out`,
                `Run ./update-test-and-push.sh --push in ${this._checkoutPath()} to build, test and publish it.`);
        }
    }

    /** [update-notify:release-check]
     * Otherwise: is the latest release of this project on GitHub newer than
     * the installed build? The answer goes to 'update-available' (the
     * version, or '' when there is none); no notification is shown.
     * See docs/update-notifications.md#update-notify-release-check */
    async _checkRelease(cancellable) {
        try {
            const installed = await this._installedBuild(cancellable);
            const release = await this._fetchJson(LATEST_RELEASE_URL, cancellable);
            const latest = typeof release?.tag_name === 'string' ? release.tag_name.replace(/^v/, '') : '';
            if (!/^\d+(\.\d+)*$/.test(latest))
                throw new Error('GitHub answered without a release version');
            if (cancellable.is_cancelled() || !this._enabled())
                return;
            this._settings.set_int64('update-last-check', Math.floor(GLib.get_real_time() / 1e6));
            this._settings.set_string('update-available',
                isNewerVersion(latest, installed.project_version) ? latest : '');
        } catch (error) {
            if (!cancellable.is_cancelled())
                logSkipped(error);
        } finally {
            // A cancelled check (switched off, or the screen locked) runs
            // again when enabled; a finished or failed one waits for the
            // next login.
            if (!cancellable.is_cancelled())
                releaseCheckedThisLogin = true;
        }
    }

    /** The newest release in tested-releases.json for this GNOME Shell, or
     * null. Entries that do not have the expected shape are ignored; a file
     * that is not a list makes the check skip. */
    async _newestTestedRelease(cancellable) {
        const releases = await this._fetchJson(TESTED_RELEASES_URL, cancellable);
        if (!Array.isArray(releases))
            throw new Error('tested-releases.json is not a list');
        const usable = releases.filter(r => Number.isInteger(r?.version) &&
            Array.isArray(r.shell_versions) && r.shell_versions.includes(this._shellMajor));
        return usable.sort((a, b) => b.version - a.version)[0] ?? null;
    }

    /** [update-notify:build-info]
     * What build.sh recorded about the installed build.
     * See docs/update-notifications.md#update-notify-build-info */
    async _installedBuild(cancellable) {
        const file = Gio.File.new_for_path(GLib.build_filenamev([this._extension.path, 'build-info.json']));
        const [contents] = await file.load_contents_async(cancellable);
        return JSON.parse(new TextDecoder().decode(contents));
    }

    async _fetchJson(url, cancellable) {
        const message = Soup.Message.new('GET', url);
        const bytes = await this._session.send_and_read_async(message, GLib.PRIORITY_LOW, cancellable);
        if (message.get_status() !== Soup.Status.OK)
            throw new Error(`${url} answered ${message.get_status()}`);
        return JSON.parse(new TextDecoder().decode(bytes.get_data()));
    }

    /** [update-notify:notify-once]
     * Shows the notification unless this exact update was notified before,
     * or the check was cancelled, or notifications are off by now.
     * See docs/update-notifications.md#update-notify-notify-once */
    _notifyOnce(cancellable, key, title, body) {
        if (cancellable.is_cancelled() || !this._enabled())
            return;
        if (this._settings.get_string('update-notified') === key)
            return;
        this._settings.set_string('update-notified', key);
        Main.notify(title, body);
    }

    _checkoutPath() {
        return this._settings.get_string('checkout-path') || 'your checkout';
    }

    /** [update-notify:cleanup]
     * Stops the timer and any request in progress.
     * See docs/update-notifications.md#update-notify-cleanup */
    destroy() {
        this._destroyed = true;
        this._cancellable.cancel();
        if (this._timeoutId) {
            GLib.source_remove(this._timeoutId);
            this._timeoutId = 0;
        }
        this._settings.disconnect(this._settingsId);
        this._session.abort();
        this._session = null;
        this._settings = null;
        this._extension = null;
    }
}
