/* prefs.js — preferences of Greedy Clipboard History Dialog
 *
 * SPDX-License-Identifier: GPL-2.0-or-later
 *
 * The original preferences are unchanged, in upstream-prefs.js. This class
 * extends them and adds the "Cursor-Follow", "Password managers" and "Custom
 * add-ins" (each when installed) and "About" groups.
 * See docs/cursor-follow.md#cursor-follow-preference
 */

// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';

import {FEATURES} from './features.js';

import UpstreamPreferences from './upstream-prefs.js';

/** The preferences group with the given title, anywhere inside widget. */
function findGroup(widget, title) {
    if (widget instanceof Adw.PreferencesGroup && widget.title === title)
        return widget;
    for (let child = widget.get_first_child?.(); child; child = child.get_next_sibling()) {
        const found = findGroup(child, title);
        if (found)
            return found;
    }
    return null;
}

export default class GreedyClipboardHistoryPreferences extends UpstreamPreferences {
    fillPreferencesWindow(window) {
        // The original may fill the window synchronously or asynchronously.
        const result = super.fillPreferencesWindow(window);
        const addGroups = async () => {
            const page = this._addCursorFollowGroup(window);
            // Loaded only when installed: without the integration its files
            // are not there.
            const passwordManagers = FEATURES.passwordManagers ? await import('./passwordManagers.js') : null;
            const customAddins = FEATURES.customAddins ? await import('./customAddins.js') : null;
            if (passwordManagers)
                this._addPasswordManagerGroup(page, passwordManagers);
            if (customAddins)
                this._addCustomAddinsGroup(page, customAddins);
            if (passwordManagers || customAddins)
                this._addShortcutTargetRow(page, passwordManagers, customAddins);
            if (FEATURES.gestures)
                this._addGesturesGroup(page);
            this._addAboutGroup(page, passwordManagers);
        };
        if (typeof result?.then === 'function')
            return result.then(addGroups);
        return addGroups();
    }

    /** [cursor-follow:preference]
     * Adds the "Cursor-Follow" group, with "Open at mouse pointer" and the
     * update notifications, to the page the original shows first, or to a
     * page of its own if there is none.
     * See docs/cursor-follow.md#cursor-follow-preference */
    _addCursorFollowGroup(window) {
        const settings = this.getSettings();
        window._cursorFollowSettings = settings; // Keep alive with the window

        const group = new Adw.PreferencesGroup({title: 'Cursor-Follow'});

        const cursorFollowRow = new Adw.SwitchRow({
            title: 'Open at mouse pointer',
            subtitle: 'Opens the panel next to the pointer instead of below the panel icon.',
        });
        settings.bind('cursor-follow', cursorFollowRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        group.add(cursorFollowRow);

        // [private-history:preference] See docs/private-history.md#private-history-setting
        const privateRow = new Adw.SwitchRow({
            title: 'Private history folder',
            subtitle: 'Only your user account can open the folder that stores the clipboard history.',
        });
        settings.bind('private-history', privateRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        group.add(privateRow);

        // [clear-at-login:preference] See docs/clear-at-login.md#clear-at-login-setting
        const clearRow = new Adw.SwitchRow({
            title: 'Clear unpinned entries at login',
            subtitle: 'At each login, removes everything except pinned entries. Unlocking the screen does not count.',
        });
        settings.bind('clear-at-login', clearRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        group.add(clearRow);

        // [hover-preview:preference] See docs/hover-preview.md#hover-preview-setting
        const hoverRow = new Adw.SwitchRow({
            title: 'Preview on hover',
            subtitle: 'Shows up to 512 characters of a text entry while the pointer rests on it.',
        });
        settings.bind('hover-preview', hoverRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        group.add(hoverRow);

        // [large-spacing:preference] Only when installed with --with-large-spacing.
        // See docs/large-spacing.md#large-spacing-preference
        if (FEATURES.largeSpacing) {
            const spacingRow = new Adw.SwitchRow({
                title: 'Large spacing',
                subtitle: 'A compact fixed-size panel with icon tabs, icon buttons instead of the menu entries at the bottom, and rounded corners matching the password manager windows.',
            });
            settings.bind('large-spacing', spacingRow, 'active', Gio.SettingsBindFlags.DEFAULT);
            group.add(spacingRow);
        }

        // [update-notify:preference]
        // See docs/update-notifications.md#update-notify-preference
        const developer = settings.get_boolean('developer-mode');
        const notificationsRow = new Adw.SwitchRow({
            title: 'Update notifications',
            subtitle: developer
                ? 'Developer machine: notifies once a day at most when Clipboard History publishes a release that is not tested yet.'
                : 'Notifies once a day at most when this build has an update on GitHub.',
        });
        settings.bind('update-notifications', notificationsRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        group.add(notificationsRow);

        let page = window.visible_page;
        if (!page) {
            page = new Adw.PreferencesPage({title: 'Cursor-Follow', icon_name: 'input-mouse-symbolic'});
            window.add(page);
        }
        page.add(group);
        return page;
    }

    /** [about:attribution]
     * Who made what: the original extension and its author, and this project,
     * with links and the versions of the installed build.
     * See docs/cursor-follow.md#about-attribution */
    _addAboutGroup(page, passwordManagers) {
        const build = this._readBuildInfo();
        const providers = passwordManagers?.PROVIDERS ?? [];
        const group = new Adw.PreferencesGroup({
            title: 'About',
            description: providers.length
                ? `Not affiliated with or endorsed by the author of Clipboard History, or by ${
                    providers.map(p => p.name).join(', ')}.`
                : 'Not affiliated with or endorsed by the author of Clipboard History.',
        });

        group.add(this._linkRow(
            'Clipboard History',
            `Original extension by Manouchehr Ghalevand · ${build.upstream_version_name ?? '?'} ` +
            `(release ${build.upstream_version ?? '?'}) · GPL-2.0-or-later`,
            'https://github.com/M-ghalevand/gnome-shell-extension-clipboard-history'));
        group.add(this._linkRow(
            'Clipboard History on extensions.gnome.org',
            'Where the original is published',
            'https://extensions.gnome.org/extension/10613/clipboard-history/'));
        group.add(this._linkRow(
            'Greedy Clipboard History Dialog',
            `Cursor-Follow and update notifications by greedgoddess · ${build.project_version ?? '?'} · ` +
            'GPL-2.0-or-later',
            'https://github.com/greedgoddess/greedy-clipboard-history-dialog'));

        // [password-manager:about] Only when the password manager integration
        // is installed: each supported password manager, with links.
        // See docs/password-managers.md#password-manager-about
        for (const provider of providers) {
            group.add(this._linkRow(
                provider.name,
                `Third-party password manager by ${provider.vendor}; ${provider.thanks}`,
                provider.links.home));
            group.add(this._linkRow(
                `${provider.name} for Linux`,
                `Installing ${provider.name} on Linux`,
                provider.links.linux));
        }

        page.add(group);
    }

    /** [password-manager:preference]
     * The "Password managers" group: one switch per supported password
     * manager (any number may be on), and the drop-down for which one the
     * second press of the shortcut opens. A switch can be turned on only
     * while its app is installed and running; otherwise it says why, and
     * "Check again" looks once more. It can always be turned off.
     * See docs/password-managers.md#password-manager-preference */
    _addPasswordManagerGroup(page, {PROVIDERS, availability}) {
        const settings = this.getSettings();
        const group = new Adw.PreferencesGroup({
            title: 'Password managers',
            description: `Open a password manager's search window from the clipboard panel. ` +
                `Supported for now: ${PROVIDERS.map(p => p.name).join(', ')}.`,
        });

        const enabled = () => settings.get_strv('password-managers');
        const setEnabled = (id, on) => {
            const ids = enabled().filter(other => other !== id);
            settings.set_strv('password-managers', on ? [...ids, id] : ids);
        };

        for (const provider of PROVIDERS) {
            const row = new Adw.SwitchRow({title: provider.name, subtitle: `Checking for ${provider.name}…`});
            const checkButton = new Gtk.Button({label: 'Check again', valign: Gtk.Align.CENTER});
            row.add_suffix(checkButton);
            let updating = false;
            const update = async () => {
                updating = true;
                row.active = enabled().includes(provider.id);
                updating = false;
                checkButton.sensitive = false;
                const status = await availability(provider);
                row.subtitle = status.available
                    ? `Its ${provider.windowName} can be opened from the panel.`
                    : status.reason;
                row.sensitive = status.available || enabled().includes(provider.id);
                checkButton.visible = !status.available;
                checkButton.sensitive = true;
            };
            row.connect('notify::active', () => {
                if (!updating)
                    setEnabled(provider.id, row.active);
            });
            checkButton.connect('clicked', () => update().catch(logError));
            settings.connect('changed::password-managers', () => update().catch(logError));
            update().catch(logError);
            group.add(row);
        }

        page._passwordManagerSettings = settings;    // Keep alive with the page
        page.add(group);
    }

    /** [password-manager:shortcut-preference]
     * Which enabled target the second press of the shortcut starts, or none:
     * a password manager or a custom add-in. Directly under the shortcut
     * itself, in the original's "Keyboard Shortcut" group; in a group of its
     * own if a release of the original no longer has that one.
     * See docs/password-managers.md#password-manager-preference */
    _addShortcutTargetRow(page, passwordManagers, customAddins) {
        const settings = this.getSettings();
        const shortcutRow = new Adw.ComboRow({
            title: 'Second shortcut press opens',
            subtitle: 'Pressing the shortcut again while the panel is open.',
        });
        const targets = () => [
            ...(passwordManagers?.PROVIDERS ?? [])
                .filter(provider => settings.get_strv('password-managers').includes(provider.id)),
            ...customAddins?.enabledAddinTargets(settings.get_strv('custom-addins')) ?? [],
        ];
        let choices = [];
        let filling = false;
        const fill = () => {
            filling = true;
            const enabled = targets();
            choices = ['', ...enabled.map(target => target.id)];
            shortcutRow.model = Gtk.StringList.new(
                ['Nothing (closes the panel)', ...enabled.map(t => `${t.name} ${t.windowName}`.trim())]);
            const current = choices.indexOf(settings.get_string('shortcut-password-manager'));
            shortcutRow.selected = current >= 0 ? current : 0;
            filling = false;
        };
        shortcutRow.connect('notify::selected', () => {
            if (!filling)
                settings.set_string('shortcut-password-manager', choices[shortcutRow.selected] ?? '');
        });
        for (const key of ['password-managers', 'custom-addins', 'shortcut-password-manager'])
            settings.connect(`changed::${key}`, fill);
        fill();

        let group = findGroup(page, 'Keyboard Shortcut');
        if (!group) {
            group = new Adw.PreferencesGroup({title: 'Second shortcut press'});
            page.add(group);
        }
        group.add(shortcutRow);
        page._shortcutTargetSettings = settings;    // Keep alive with the page
    }

    /** [custom-addins:preference]
     * The "Custom add-ins" group: one expandable row per add-in, with its
     * switch and its fields, a button to add one, and the window identifier.
     * A changed field is saved when applied (Enter, or the check mark).
     * See docs/custom-addins.md#custom-addins-preference */
    _addCustomAddinsGroup(page, addins) {
        const settings = this.getSettings();
        const group = new Adw.PreferencesGroup({
            title: 'Custom add-ins',
            description: 'Start something of your own from the clipboard panel: a command, or a keyboard ' +
                'shortcut. An enabled add-in can be chosen for the second shortcut press and, in Large ' +
                'spacing, gets a button.',
        });
        const addButton = new Gtk.Button({label: 'Add', valign: Gtk.Align.CENTER});
        group.header_suffix = addButton;

        const load = () => addins.parseAddins(settings.get_strv('custom-addins'));
        const save = list => settings.set_strv('custom-addins', addins.serializeAddins(list));
        const change = (id, field, value) => {
            const list = load();
            const addin = list.find(other => other.id === id);
            if (!addin)
                return null;
            addin[field] = value;
            save(list);
            return addin;
        };

        const identifyRow = this._identifyWindowsRow(settings);
        // [custom-addins:diagnostics-preference]
        // See docs/custom-addins.md#custom-addins-diagnostics
        const diagnosticsRow = new Adw.SwitchRow({
            title: 'Log add-in activity',
            subtitle: 'Writes what the add-ins read, show and run to the system log, to find out why one misbehaves.',
        });
        settings.bind('addin-diagnostics', diagnosticsRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        // [custom-addins:transfer-preference] Import add-ins from a file, or
        // export all of them; each add-in's row can export just that one.
        // See docs/custom-addins.md#custom-addins-export
        const transferRow = new Adw.ActionRow({
            title: 'Import and export',
            subtitle: 'Add-ins as a file, to keep or to share. Imported add-ins start switched off.',
        });
        const toast = message => group.get_root()?.add_toast?.(new Adw.Toast({title: message}));
        const iconDir = addins.iconStoreDir(this.metadata.uuid);
        const exportToFile = (list, name) => this._saveTextFile(group, name, addins.exportAddins(list),
            error => toast(error ? `Not exported: ${error}` : `Exported ${list.length === 1 ? 'the add-in' : `${list.length} add-ins`}`));
        const importButton = new Gtk.Button({label: 'Import…', valign: Gtk.Align.CENTER});
        const exportButton = new Gtk.Button({label: 'Export all…', valign: Gtk.Align.CENTER});
        transferRow.add_suffix(importButton);
        transferRow.add_suffix(exportButton);
        exportButton.connect('clicked', () => exportToFile(load(), 'clipboard-addins.json'));

        let rows = [];
        // expandId: the add-in whose row is open again after rebuilding.
        const rebuild = (expandId = null) => {
            [...rows, transferRow, identifyRow, diagnosticsRow].forEach(row => row.get_parent() && group.remove(row));
            rows = load().map(addin => {
                const row = this._addinRow(addins, addin, change, {
                    remove: () => {
                        save(load().filter(other => other.id !== addin.id));
                        rebuild();
                    },
                    reopen: () => rebuild(addin.id),
                    // [custom-addins:icon-picker] Choose an icon file; it is
                    // copied into this extension's configuration folder.
                    // See docs/custom-addins.md#custom-addins-icon-store
                    pickIcon: done => this._openIconFile(group, (name, bytes, error) => {
                        const path = error ? null : addins.storeIcon(iconDir, name, bytes);
                        if (path)
                            done(path);
                        else
                            toast(`Icon not used: ${error ?? 'it must be an SVG or PNG file of at most 512 KB.'}`);
                    }),
                    exportOne: () => {
                        const current = load().find(other => other.id === addin.id);
                        const fileName = `${current.name.replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'addin'}.json`;
                        exportToFile([current], fileName);
                    },
                });
                row.expanded = addin.id === expandId;
                return row;
            });
            [...rows, transferRow, identifyRow, diagnosticsRow].forEach(row => group.add(row));
            exportButton.sensitive = rows.length > 0;
        };
        importButton.connect('clicked', () => this._openTextFile(group, (text, error) => {
            if (error) {
                toast(`Not imported: ${error}`);
                return;
            }
            const list = load();
            const result = addins.importAddins(text, list, (name, bytes) => addins.storeIcon(iconDir, name, bytes));
            if (result.error) {
                toast(`Not imported: ${result.error}`);
                return;
            }
            save([...list, ...result.addins]);
            rebuild(result.addins[0].id);
            toast(`Imported ${result.addins.length === 1 ? 'one add-in' : `${result.addins.length} add-ins`}, switched off: ` +
                'check what they run before switching them on');
        }));
        addButton.connect('clicked', () => {
            const list = load();
            list.push(addins.newAddin(list));
            save(list);
            rebuild();
            rows.at(-1).expanded = true;
        });
        rebuild();

        page._customAddinSettings = settings;    // Keep alive with the page
        page.add(group);
    }

    /** One add-in: its switch, and its fields when expanded. */
    _addinRow(addins, addin, change, {remove, reopen, exportOne, pickIcon}) {
        const row = new Adw.ExpanderRow({use_markup: false});
        const describe = current => {
            const status = addins.addinAvailability(current);
            row.title = current.name;
            if (!status.available)
                row.subtitle = status.reason;
            else if (current.type === 'shortcut')
                row.subtitle = `Presses ${current.shortcut}`;
            else
                row.subtitle = `Runs ${current.command}`;
        };
        const set = (field, value) => {
            const current = change(addin.id, field, value);
            if (current)
                describe(current);
        };

        const enabled = new Gtk.Switch({active: addin.enabled, valign: Gtk.Align.CENTER});
        enabled.connect('notify::active', () => set('enabled', enabled.active));
        row.add_suffix(enabled);

        const entry = (title, field) => {
            const entryRow = new Adw.EntryRow({title, text: addin[field], show_apply_button: true});
            entryRow.connect('apply', () => set(field, entryRow.text.trim()));
            row.add_row(entryRow);
            return entryRow;
        };
        entry('Name', 'name');
        const typeRow = new Adw.ComboRow({
            title: 'What it does',
            model: Gtk.StringList.new(['Runs a command', 'Presses a keyboard shortcut']),
            selected: addins.ADDIN_TYPES.indexOf(addin.type),
        });
        row.add_row(typeRow);
        const commandRow = entry('Command, for example: gnome-calculator', 'command');
        const shortcutRow = entry('Keyboard shortcut, for example: <Super><Shift>n', 'shortcut');
        const keepOpenRow = new Adw.SwitchRow({
            title: 'Keep the panel open',
            subtitle: 'For a command that opens no window.',
            active: addin.keepOpen,
        });
        keepOpenRow.connect('notify::active', () => set('keepOpen', keepOpenRow.active));
        row.add_row(keepOpenRow);
        entry('Window to place where the panel was: class, app ID or title (empty: none)', 'window');
        // A button in an icon field: choose a file instead of typing a name.
        const withPicker = (entryRow, apply) => {
            const button = new Gtk.Button({
                icon_name: 'document-open-symbolic', valign: Gtk.Align.CENTER,
                tooltip_text: 'Choose an icon file…', css_classes: ['flat'],
            });
            button.connect('clicked', () => pickIcon(path => {
                entryRow.text = path;
                apply(path);
            }));
            entryRow.add_suffix(button);
        };
        withPicker(entry('Icon: an icon name, an app ID, or a file (optional)', 'icon'), path => set('icon', path));
        entry('Process name, to show whether it is running (optional)', 'process');

        // [custom-addins:states-preference] The state command and the states
        // its output is matched against, each with an icon and, if wanted, a
        // command of its own. See docs/custom-addins.md#custom-addins-states
        entry('State command (optional): what it prints picks the state', 'stateCommand');
        const states = addin.states.map(state => ({...state}));
        const saveStates = () => set('states', states.map(state => ({...state})));
        states.forEach((state, index) => {
            const stateEntry = (title, field) => {
                const entryRow = new Adw.EntryRow({title, text: state[field], show_apply_button: true});
                entryRow.connect('apply', () => {
                    state[field] = entryRow.text.trim();
                    saveStates();
                });
                row.add_row(entryRow);
                return entryRow;
            };
            const matchRow = stateEntry(`State ${index + 1}: when the output contains`, 'match');
            const removeState = new Gtk.Button({
                icon_name: 'user-trash-symbolic', valign: Gtk.Align.CENTER,
                tooltip_text: 'Remove this state', css_classes: ['flat'],
            });
            removeState.connect('clicked', () => {
                states.splice(index, 1);
                saveStates();
                reopen();
            });
            matchRow.add_suffix(removeState);
            withPicker(stateEntry(`State ${index + 1}: icon`, 'icon'), path => {
                state.icon = path;
                saveStates();
            });
            stateEntry(`State ${index + 1}: command instead of the add-in's (optional)`, 'command');
            const accentRow = new Adw.SwitchRow({
                title: `State ${index + 1}: icon in the accent colour`,
                subtitle: 'For example to mark "on". Works with symbolic icons.',
                active: state.accent,
            });
            accentRow.connect('notify::active', () => {
                state.accent = accentRow.active;
                saveStates();
            });
            row.add_row(accentRow);
        });
        const addStateRow = new Adw.ActionRow({
            title: 'Add a state',
            subtitle: 'The first state whose text the output contains counts.',
        });
        const addState = new Gtk.Button({label: 'Add', valign: Gtk.Align.CENTER, sensitive: states.length < addins.MAX_STATES});
        addState.connect('clicked', () => {
            states.push({match: '', icon: '', command: '', accent: false});
            saveStates();
            reopen();
        });
        addStateRow.add_suffix(addState);
        row.add_row(addStateRow);

        const showForType = () => {
            const isCommand = addins.ADDIN_TYPES[typeRow.selected] === 'command';
            commandRow.visible = isCommand;
            keepOpenRow.visible = isCommand;
            shortcutRow.visible = !isCommand;
        };
        typeRow.connect('notify::selected', () => {
            set('type', addins.ADDIN_TYPES[typeRow.selected]);
            showForType();
        });
        showForType();

        const exportRow = new Adw.ActionRow({title: 'Export this add-in'});
        const exportOneButton = new Gtk.Button({
            icon_name: 'document-save-symbolic', valign: Gtk.Align.CENTER,
            tooltip_text: 'Export', css_classes: ['flat'],
        });
        exportOneButton.connect('clicked', exportOne);
        exportRow.add_suffix(exportOneButton);
        row.add_row(exportRow);

        const removeRow = new Adw.ActionRow({title: 'Remove this add-in'});
        const removeButton = new Gtk.Button({
            icon_name: 'user-trash-symbolic', valign: Gtk.Align.CENTER,
            tooltip_text: 'Remove', css_classes: ['flat'],
        });
        removeButton.connect('clicked', remove);
        removeRow.add_suffix(removeButton);
        row.add_row(removeRow);

        describe(addin);
        return row;
    }

    /** Asks where to save, then writes the text there; done(error) gets a
     * message if it did not work, nothing if it did or was cancelled. */
    _saveTextFile(widget, name, text, done) {
        const dialog = new Gtk.FileDialog({title: 'Export add-ins', initial_name: name});
        dialog.save(widget.get_root(), null, (_dialog, result) => {
            let file;
            try {
                file = dialog.save_finish(result);
            } catch {
                return;    // Cancelled
            }
            try {
                file.replace_contents(new TextEncoder().encode(text), null, false,
                    Gio.FileCreateFlags.REPLACE_DESTINATION, null);
                done(null);
            } catch (error) {
                done(error.message);
            }
        });
    }

    /** Asks for an icon file and reads it; done(name, bytes, error). */
    _openIconFile(widget, done) {
        const filter = new Gtk.FileFilter({name: 'Icons (SVG, PNG)'});
        filter.add_pattern('*.svg');
        filter.add_pattern('*.png');
        const filters = new Gio.ListStore({item_type: Gtk.FileFilter});
        filters.append(filter);
        const dialog = new Gtk.FileDialog({title: 'Choose an icon', filters});
        dialog.open(widget.get_root(), null, (_dialog, result) => {
            let file;
            try {
                file = dialog.open_finish(result);
            } catch {
                return;    // Cancelled
            }
            try {
                const [, contents] = file.load_contents(null);
                done(file.get_basename(), contents, null);
            } catch (error) {
                done(null, null, error.message);
            }
        });
    }

    /** Asks for a file and reads it as text; done(text, error). Files larger
     * than 1 MB are refused: an export is a few kilobytes. */
    _openTextFile(widget, done) {
        const filter = new Gtk.FileFilter({name: 'Add-in exports (JSON)'});
        filter.add_pattern('*.json');
        const filters = new Gio.ListStore({item_type: Gtk.FileFilter});
        filters.append(filter);
        const dialog = new Gtk.FileDialog({title: 'Import add-ins', filters});
        dialog.open(widget.get_root(), null, (_dialog, result) => {
            let file;
            try {
                file = dialog.open_finish(result);
            } catch {
                return;    // Cancelled
            }
            try {
                const [, contents] = file.load_contents(null);
                if (contents.length > 1024 * 1024)
                    done(null, 'the file is too large to be an add-in export.');
                else
                    done(new TextDecoder().decode(contents), null);
            } catch (error) {
                done(null, error.message);
            }
        });
    }

    /** [window-identifier:preference]
     * "Identify a window": asks the extension to listen for half a minute and
     * lists the windows it notes, each with what identifies it and a button
     * that copies that text, for an add-in's window field.
     * See docs/custom-addins.md#window-identifier-listen */
    _identifyWindowsRow(settings) {
        const LISTEN_SECONDS = 30;
        const idle = 'Lists the windows that open or get the focus during the next 30 seconds, with what ' +
            'identifies them.';
        const row = new Adw.ExpanderRow({title: 'Identify a window', subtitle: idle});
        const startButton = new Gtk.Button({label: 'Start', valign: Gtk.Align.CENTER});
        row.add_suffix(startButton);

        let rows = [];
        const fill = () => {
            rows.forEach(resultRow => row.remove(resultRow));
            rows = settings.get_strv('identified-windows').map(text => {
                let info = {};
                try {
                    info = JSON.parse(text);
                } catch {
                    // Shown as an unnamed window.
                }
                const best = info.appId || info.wmClass || info.title || '';
                const resultRow = new Adw.ActionRow({
                    use_markup: false,
                    title: best || 'Window without a name',
                    subtitle: [`Class: ${info.wmClass || '—'}`, `App ID: ${info.appId || '—'}`,
                        `Title: ${info.title || '—'}`, info.how === 'opened' ? 'opened' : 'focused'].join(' · '),
                    subtitle_selectable: true,
                });
                const copy = new Gtk.Button({
                    icon_name: 'edit-copy-symbolic', valign: Gtk.Align.CENTER,
                    tooltip_text: 'Copy for the window field', css_classes: ['flat'], sensitive: Boolean(best),
                });
                copy.connect('clicked', () => copy.get_clipboard().set(best));
                resultRow.add_suffix(copy);
                row.add_row(resultRow);
                return resultRow;
            });
        };

        let fallbackId = 0;
        let answered = false;
        const finish = message => {
            if (fallbackId)
                GLib.source_remove(fallbackId);
            fallbackId = 0;
            startButton.sensitive = true;
            startButton.label = 'Start';
            row.subtitle = message;
        };
        startButton.connect('clicked', () => {
            answered = false;
            startButton.sensitive = false;
            startButton.label = 'Listening…';
            row.subtitle = 'Listening: now open the window, or click on it.';
            row.expanded = true;
            settings.set_int64('identify-windows-request', Math.floor(GLib.get_real_time() / 1e6));
            // The extension ends the listening itself; this is for when it
            // does not answer (not running, or still the code from before).
            fallbackId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, LISTEN_SECONDS + 5, () => {
                fallbackId = 0;
                finish(answered ? idle : 'No answer from the extension. After installing, log out and back in.');
                return GLib.SOURCE_REMOVE;
            });
        });
        settings.connect('changed::identified-windows', () => {
            answered = true;
            fill();
        });
        settings.connect('changed::identify-windows-request', () => {
            if (settings.get_int64('identify-windows-request') === 0 && !startButton.sensitive)
                finish(idle);
        });
        row.connect('destroy', () => fallbackId && GLib.source_remove(fallbackId));
        fill();
        return row;
    }

    /** [gestures:preference]
     * The "Gestures" group: one switch per trigger, and the blocklist of apps
     * in which the three-finger tap does nothing, with a picker of installed
     * apps and a field for any app ID or window class.
     * See docs/gestures.md#gestures-preference */
    _addGesturesGroup(page) {
        const settings = this.getSettings();
        // [gestures:shortcut-group] The gestures join the original's
        // "Keyboard Shortcut" group, which keeps its place; without that
        // group (a future release of the original), they get their own.
        // See docs/gestures.md#gestures-preference
        let group = findGroup(page.get_root?.() ?? page, 'Keyboard Shortcut') ?? findGroup(page, 'Keyboard Shortcut');
        if (group) {
            group.title = 'Keyboard Shortcut and Gestures';
            group.description = 'The key, and the gestures switched on below, that open or close the clipboard history panel.';
        } else {
            group = new Adw.PreferencesGroup({
                title: 'Gestures',
                description: 'More ways to open the panel. Each is off until switched on here.',
            });
            page.add(group);
        }

        const tapRow = new Adw.SwitchRow({
            title: 'Three-finger tap on the touchscreen',
            subtitle: 'Opens the panel at the center of the three fingers.',
        });
        settings.bind('gesture-touchscreen-tap', tapRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        group.add(tapRow);

        const holdRow = new Adw.SwitchRow({
            title: 'Three-finger hold on the touchpad',
            subtitle: 'Rest three fingers for a moment, then lift them: opens the panel at the pointer.',
        });
        settings.bind('gesture-touchpad-hold', holdRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        group.add(holdRow);

        const blocked = new Adw.ExpanderRow({
            title: 'Apps where the tap does nothing',
            subtitle: 'For drawing apps and the like, where three fingers are part of the work.',
        });
        settings.bind('gesture-touchscreen-tap', blocked, 'sensitive', Gio.SettingsBindFlags.GET);
        group.add(blocked);

        const list = () => settings.get_strv('gesture-blocklist');
        const add = id => {
            id = id.trim().replace(/\.desktop$/, '');
            if (id && !list().some(other => other.toLowerCase() === id.toLowerCase()))
                settings.set_strv('gesture-blocklist', [...list(), id]);
        };

        // Installed apps, by name, to pick from.
        const apps = Gio.AppInfo.get_all()
            .filter(app => app.should_show() && app.get_id())
            .sort((a, b) => a.get_display_name().localeCompare(b.get_display_name()));
        const picker = new Adw.ComboRow({
            title: 'Add an installed app',
            model: Gtk.StringList.new(apps.map(app => app.get_display_name())),
        });
        const pickButton = new Gtk.Button({label: 'Add', valign: Gtk.Align.CENTER});
        pickButton.connect('clicked', () => {
            const app = apps[picker.selected];
            if (app)
                add(app.get_id());
        });
        picker.add_suffix(pickButton);

        const entry = new Adw.EntryRow({title: 'Add an app ID or window class', show_apply_button: true});
        entry.connect('apply', () => {
            add(entry.text);
            entry.text = '';
        });

        let rows = [];
        const fill = () => {
            rows.forEach(row => blocked.remove(row));
            rows = list().map(id => {
                const row = new Adw.ActionRow({title: id});
                const remove = new Gtk.Button({
                    icon_name: 'user-trash-symbolic', valign: Gtk.Align.CENTER,
                    tooltip_text: 'Remove', css_classes: ['flat'],
                });
                remove.connect('clicked', () => settings.set_strv('gesture-blocklist', list().filter(x => x !== id)));
                row.add_suffix(remove);
                return row;
            });
            [...rows, picker, entry].forEach(row => blocked.add_row(row));
            rows.push(picker, entry);
        };
        settings.connect('changed::gesture-blocklist', fill);
        fill();

        page._gestureSettings = settings;    // Keep alive with the page
    }

    _linkRow(title, subtitle, uri) {
        const row = new Adw.ActionRow({title, subtitle, activatable: true, tooltip_text: uri});
        row.add_suffix(new Gtk.Image({icon_name: 'adw-external-link-symbolic'}));
        row.connect('activated', () => {
            new Gtk.UriLauncher({uri}).launch(row.get_root(), null, null);
        });
        return row;
    }

    _readBuildInfo() {
        try {
            const [, contents] = GLib.file_get_contents(GLib.build_filenamev([this.path, 'build-info.json']));
            return JSON.parse(new TextDecoder().decode(contents));
        } catch {
            return {};
        }
    }
}
