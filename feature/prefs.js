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
import GObject from 'gi://GObject';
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
            if (FEATURES.quickSettings)
                this._addQuickSettingsGroup(page);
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
            // [large-spacing:glass-preference] Only usable with Large spacing on.
            // See docs/large-spacing.md#large-spacing-glass
            const glassRow = new Adw.SwitchRow({
                title: 'Glass look',
                subtitle: 'With Large spacing: a lightly see-through panel with softer shapes and quieter buttons.',
            });
            settings.bind('glass-look', glassRow, 'active', Gio.SettingsBindFlags.DEFAULT);
            settings.bind('large-spacing', glassRow, 'sensitive', Gio.SettingsBindFlags.GET);
            group.add(glassRow);
            const transparencyRow = new Adw.SpinRow({
                title: 'Glass look: transparency',
                subtitle: 'Of the panel\'s background, in per cent. Text and icons stay solid.',
                adjustment: new Gtk.Adjustment({lower: 0, upper: 60, step_increment: 5, page_increment: 10}),
            });
            settings.bind('glass-transparency', transparencyRow, 'value', Gio.SettingsBindFlags.DEFAULT);
            const transparencyUsable = () => {
                transparencyRow.sensitive = settings.get_boolean('large-spacing') && settings.get_boolean('glass-look');
            };
            settings.connect('changed::large-spacing', transparencyUsable);
            settings.connect('changed::glass-look', transparencyUsable);
            transparencyUsable();
            group.add(transparencyRow);
        }

        // [update-notify:preference]
        // See docs/update-notifications.md#update-notify-preference
        const developer = settings.get_boolean('developer-mode');
        const notificationsRow = new Adw.SwitchRow({
            title: developer ? 'Update notifications' : 'Check for updates',
            subtitle: developer
                ? 'Developer machine: notifies once a day at most when Clipboard History publishes a release that is not tested yet.'
                : 'Ten minutes after login, looks for a newer release on GitHub. The result is shown below; there is no notification.',
        });
        settings.bind('update-notifications', notificationsRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        group.add(notificationsRow);
        if (!developer)
            group.add(this._updateRow(settings));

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
     * The "Custom add-ins" group: one row per add-in, with its switch; the
     * row opens the add-in's own page. Also a row to add one, import and
     * export, and the window identifier.
     * A changed field is saved when applied (Enter, or the check mark).
     * See docs/custom-addins.md#custom-addins-preference */
    _addCustomAddinsGroup(page, addins) {
        const settings = this.getSettings();
        const group = new Adw.PreferencesGroup({
            title: 'Custom add-ins',
            description: 'Start something of your own from the clipboard panel: a command, or a keyboard ' +
                'shortcut. An enabled add-in can be chosen for the second shortcut press, and is shown ' +
                'where it says: as a button in the panel, or as a tile in the quick settings.',
        });
        // [custom-addins:add-row] "Add an add-in" is a row of the list, after
        // the add-ins, as lists in GNOME's own settings have it.
        // See docs/custom-addins.md#custom-addins-preference
        let addRow;
        if (Adw.ButtonRow) {
            addRow = new Adw.ButtonRow({title: 'Add an add-in', start_icon_name: 'list-add-symbolic'});
        } else {
            addRow = new Adw.ActionRow({title: 'Add an add-in', activatable: true});
            addRow.add_prefix(new Gtk.Image({icon_name: 'list-add-symbolic'}));
        }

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
        // openId: the add-in whose page is opened after rebuilding the list.
        const rebuild = (openId = null) => {
            [...rows, addRow, transferRow, identifyRow, diagnosticsRow].forEach(row => row.get_parent() && group.remove(row));
            rows = load().map(addin => {
                const row = this._addinRow(addins, addin, change, {
                    remove: () => {
                        save(load().filter(other => other.id !== addin.id));
                        rebuild();
                    },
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
                row._addinId = addin.id;
                return row;
            });
            [...rows, addRow, transferRow, identifyRow, diagnosticsRow].forEach(row => group.add(row));
            exportButton.sensitive = rows.length > 0;
            rows.find(row => row._addinId === openId)?.openPage();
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
            rebuild();
            toast(`Imported ${result.addins.length === 1 ? 'one add-in' : `${result.addins.length} add-ins`}, switched off: ` +
                'check what they run before switching them on');
        }));
        addRow.connect('activated', () => {
            const list = load();
            const added = addins.newAddin(list);
            list.push(added);
            save(list);
            rebuild(added.id);
        });
        rebuild();

        page._customAddinSettings = settings;    // Keep alive with the page
        page.add(group);
    }

    /** [custom-addins:addin-page]
     * One add-in: a row with its name, what it does and its switch. Opening
     * the row shows the add-in's settings on a page of their own, in groups:
     * the add-in, its states (the default state is what it does and shows),
     * miscellaneous, and export and removal.
     * See docs/custom-addins.md#custom-addins-addin-page */
    _addinRow(addins, addin, change, {remove, exportOne, pickIcon}) {
        const row = new Adw.ActionRow({use_markup: false, activatable: true});
        let page = null;    // The add-in's page, built when first opened
        const describe = current => {
            const status = addins.addinAvailability(current);
            row.title = current.name;
            if (page)
                page.title = current.name;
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
        row.add_suffix(new Gtk.Image({icon_name: 'go-next-symbolic'}));

        // Built from the stored add-in each time, so the page shows what is saved.
        row.openPage = () => {
            const window = row.get_root();
            if (!window?.push_subpage)
                return;
            const current = addins.parseAddins(this.getSettings().get_strv('custom-addins'))
                .find(other => other.id === addin.id) ?? addin;
            page = this._addinPage(addins, current, set, enabled, {
                exportOne, pickIcon,
                remove: () => {
                    window.pop_subpage();
                    remove();
                },
            });
            window.push_subpage(page);
        };
        row.connect('activated', () => row.openPage());

        describe(addin);
        return row;
    }

    /** The page of one add-in's settings. set(field, value) saves a field;
     * enabledSwitch is the switch in the list, which the page's switch
     * follows. */
    _addinPage(addins, addin, set, enabledSwitch, {remove, exportOne, pickIcon}) {
        const content = new Adw.PreferencesPage();
        const section = (title, description = null) => {
            const group = new Adw.PreferencesGroup({title});
            if (description)
                group.description = description;
            content.add(group);
            return group;
        };
        const entry = (group, title, field) => {
            const entryRow = new Adw.EntryRow({title, text: addin[field], show_apply_button: true});
            entryRow.connect('apply', () => set(field, entryRow.text.trim()));
            group.add(entryRow);
            return entryRow;
        };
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

        // --- The add-in ---------------------------------------------------
        const general = section('Add-in');
        entry(general, 'Name', 'name');
        const enabledRow = new Adw.SwitchRow({
            title: 'Switched on',
            subtitle: 'Can be started: by the second shortcut press, and from where it is shown.',
        });
        enabledSwitch.bind_property('active', enabledRow, 'active',
            GObject.BindingFlags.BIDIRECTIONAL | GObject.BindingFlags.SYNC_CREATE);
        general.add(enabledRow);
        // [custom-addins:place-preference] Where the add-in is shown.
        // See docs/custom-addins.md#custom-addins-place
        const placeRow = new Adw.ComboRow({
            title: 'Shown',
            subtitle: 'Wherever it is shown, it can be chosen for the second shortcut press.',
            model: Gtk.StringList.new([
                'In the panel, as a button (Large spacing)',
                'In the quick settings, as a tile',
                'Nowhere',
            ]),
            selected: Math.max(addins.ADDIN_PLACES.indexOf(addin.place), 0),
        });
        placeRow.connect('notify::selected', () => set('place', addins.ADDIN_PLACES[placeRow.selected]));
        general.add(placeRow);

        // --- Its states ---------------------------------------------------
        // [custom-addins:states-preference] One list: the default state
        // (what the add-in does and shows when no other state applies, or
        // when it has none), the state command, and the states its output
        // is matched against, one expandable row each, added and removed in
        // place. See docs/custom-addins.md#custom-addins-states
        const statesGroup = section('States',
            'The default state is what the add-in does and shows. Further states are optional: the state ' +
            'command is run when the panel opens, and the first state whose text its output contains ' +
            'decides the icon and, if set, the command.');
        const defaultRow = new Adw.ExpanderRow({use_markup: false, title: 'Default', expanded: addin.states.length === 0});
        const shown = {...addin};    // The default state's fields as last saved
        const describeDefault = () => {
            const does = shown.type === 'shortcut'
                ? (shown.shortcut ? `presses ${shown.shortcut}` : 'no shortcut yet')
                : (shown.command ? `runs ${shown.command}` : 'no command yet');
            defaultRow.subtitle = `${does}, ${shown.icon ? `icon ${shown.icon.split('/').pop()}` : 'standard icon'}`;
        };
        const defaultEntry = (title, field) => {
            const entryRow = new Adw.EntryRow({title, text: addin[field], show_apply_button: true});
            entryRow.connect('apply', () => {
                shown[field] = entryRow.text.trim();
                set(field, shown[field]);
                describeDefault();
            });
            defaultRow.add_row(entryRow);
            return entryRow;
        };
        const typeRow = new Adw.ComboRow({
            title: 'When started',
            model: Gtk.StringList.new(['Runs a command', 'Presses a keyboard shortcut']),
            selected: addins.ADDIN_TYPES.indexOf(addin.type),
        });
        defaultRow.add_row(typeRow);
        const commandRow = defaultEntry('Command, for example: gnome-calculator', 'command');
        const shortcutRow = defaultEntry('Keyboard shortcut, for example: <Super><Shift>n', 'shortcut');
        withPicker(defaultEntry('Icon: an icon name, an app ID, or a file (optional)', 'icon'), path => {
            shown.icon = path;
            set('icon', path);
            describeDefault();
        });
        statesGroup.add(defaultRow);
        entry(statesGroup, 'State command: what it prints picks the state (optional)', 'stateCommand');

        // --- Miscellaneous (added to the page after the states) -----------
        const keepOpenRow = new Adw.SwitchRow({
            title: 'Keep the panel open',
            subtitle: 'For a command that opens no window.',
            active: addin.keepOpen,
        });
        keepOpenRow.connect('notify::active', () => set('keepOpen', keepOpenRow.active));
        const showForType = () => {
            const isCommand = addins.ADDIN_TYPES[typeRow.selected] === 'command';
            commandRow.visible = isCommand;
            keepOpenRow.visible = isCommand;
            shortcutRow.visible = !isCommand;
        };
        typeRow.connect('notify::selected', () => {
            shown.type = addins.ADDIN_TYPES[typeRow.selected];
            set('type', shown.type);
            showForType();
            describeDefault();
        });
        showForType();
        describeDefault();

        const addState = new Gtk.Button({label: 'Add state', valign: Gtk.Align.CENTER});
        statesGroup.header_suffix = addState;
        const states = addin.states.map(state => ({...state}));
        const saveStates = () => set('states', states.map(state => ({...state})));
        let stateRows = [];
        const emptyRow = new Adw.ActionRow({
            title: 'No further states',
            subtitle: 'The add-in always does and shows its default.',
            sensitive: false,
        });
        // expandIndex: the state whose row is open after rebuilding the list.
        const rebuildStates = (expandIndex = -1) => {
            [...stateRows, emptyRow].forEach(stateRow => stateRow.get_parent() && statesGroup.remove(stateRow));
            stateRows = states.map((state, index) => {
                const stateRow = new Adw.ExpanderRow({use_markup: false, expanded: index === expandIndex});
                const describeState = () => {
                    stateRow.title = `State ${index + 1}${state.match ? `: ${state.match}` : ''}`;
                    stateRow.subtitle = state.match
                        ? [state.icon ? `icon ${state.icon.split('/').pop()}` : 'the default icon',
                            state.accent ? 'accent colour' : null,
                            state.command ? 'own command' : null].filter(Boolean).join(', ')
                        : 'Not used until it has a text to look for';
                };
                const stateEntry = (title, field) => {
                    const entryRow = new Adw.EntryRow({title, text: state[field], show_apply_button: true});
                    entryRow.connect('apply', () => {
                        state[field] = entryRow.text.trim();
                        saveStates();
                        describeState();
                    });
                    stateRow.add_row(entryRow);
                    return entryRow;
                };
                stateEntry('When the output contains', 'match');
                withPicker(stateEntry('Icon: an icon name, an app ID, or a file', 'icon'), path => {
                    state.icon = path;
                    saveStates();
                    describeState();
                });
                const accentRow = new Adw.SwitchRow({
                    title: 'Icon in the accent colour',
                    subtitle: 'For example to mark "on". Works with symbolic icons.',
                    active: state.accent,
                });
                accentRow.connect('notify::active', () => {
                    state.accent = accentRow.active;
                    saveStates();
                    describeState();
                });
                stateRow.add_row(accentRow);
                stateEntry('Command instead of the default (optional)', 'command');
                const removeRow = new Adw.ActionRow({title: 'Remove this state'});
                const removeState = new Gtk.Button({
                    icon_name: 'user-trash-symbolic', valign: Gtk.Align.CENTER,
                    tooltip_text: 'Remove this state', css_classes: ['flat'],
                });
                removeState.connect('clicked', () => {
                    states.splice(index, 1);
                    saveStates();
                    rebuildStates();
                });
                removeRow.add_suffix(removeState);
                stateRow.add_row(removeRow);
                describeState();
                return stateRow;
            });
            (stateRows.length ? stateRows : [emptyRow]).forEach(stateRow => statesGroup.add(stateRow));
            addState.sensitive = states.length < addins.MAX_STATES;
        };
        addState.connect('clicked', () => {
            states.push({match: '', icon: '', command: '', accent: false});
            saveStates();
            rebuildStates(states.length - 1);
        });
        rebuildStates();

        // --- Miscellaneous ------------------------------------------------
        const misc = section('Miscellaneous');
        misc.add(keepOpenRow);
        entry(misc, 'Window to place where the panel was: class, app ID or title (empty: none)', 'window');
        entry(misc, 'Process name, to show on the button whether it is running (optional)', 'process');

        // --- Export and removal -------------------------------------------
        const manage = section('Manage');
        const exportRow = new Adw.ActionRow({
            title: 'Export this add-in',
            subtitle: 'As a file, with its icon files, to keep or to share.',
        });
        const exportOneButton = new Gtk.Button({label: 'Export…', valign: Gtk.Align.CENTER});
        exportOneButton.connect('clicked', exportOne);
        exportRow.add_suffix(exportOneButton);
        manage.add(exportRow);
        const removeRow = new Adw.ActionRow({title: 'Remove this add-in'});
        const removeButton = new Gtk.Button({
            label: 'Remove', valign: Gtk.Align.CENTER, css_classes: ['destructive-action'],
        });
        removeButton.connect('clicked', remove);
        removeRow.add_suffix(removeButton);
        manage.add(removeRow);

        const view = new Adw.ToolbarView();
        view.add_top_bar(new Adw.HeaderBar());
        view.content = content;
        return new Adw.NavigationPage({title: addin.name, child: view});
    }

    /** [quick-settings:preference]
     * The "Quick settings" group: the switch for the card beside the panel,
     * whether it is folded away, and the earbuds group.
     * See docs/quick-settings.md#quick-settings-preference */
    _addQuickSettingsGroup(page) {
        const settings = this.getSettings();
        const group = new Adw.PreferencesGroup({
            title: 'Quick settings',
            description: 'A second card beside the clipboard panel: sliders for screen brightness and volume, ' +
                'switches for Wi-Fi, Bluetooth, the keyboard backlight and full screen, and what you switch ' +
                'on below. Controls this computer does not have are left out.',
        });
        const row = (key, title, subtitle) => {
            const switchRow = new Adw.SwitchRow({title, subtitle});
            settings.bind(key, switchRow, 'active', Gio.SettingsBindFlags.DEFAULT);
            group.add(switchRow);
            return switchRow;
        };
        row('quick-settings', 'Quick settings beside the panel', 'Takes effect the next time the panel opens.');
        const dependent = [
            row('quick-settings-collapsed', 'Folded away',
                'Only the handle shows. The handle on the card changes this too, and the choice is kept.'),
        ];
        // [quick-settings:media-preference] See docs/quick-settings.md#quick-settings-media
        dependent.push(row('quick-settings-media', 'Media controls',
            'While a media player is running: previous, play or pause, and next, at the bottom of the card.'));
        // [quick-settings:output-preference] See docs/quick-settings.md#quick-settings-output
        dependent.push(row('quick-settings-output', 'Audio output',
            'While there is more than one: a tile that opens the list of audio outputs to choose from.'));
        // [quick-settings:outputs-preference] Which outputs the list offers,
        // and in which order: one row per output noted so far, with a
        // switch and buttons to move it up or down. The extension notes the
        // outputs; the preferences cannot ask the sound system themselves.
        // See docs/quick-settings.md#quick-settings-output
        const outputsRow = new Adw.ExpanderRow({
            title: 'Audio outputs offered',
            subtitle: 'Switch an output off to leave it out of the list; move it to change the list\'s order.',
        });
        const readOutputs = () => settings.get_strv('quick-settings-outputs-seen').flatMap(text => {
            try {
                const {key, name} = JSON.parse(text);
                return typeof key === 'string' && key ? [{key, name: typeof name === 'string' ? name : key}] : [];
            } catch {
                return [];
            }
        });
        let outputRows = [];
        const fillOutputs = () => {
            outputRows.forEach(outputRow => outputsRow.remove(outputRow));
            const entries = readOutputs();
            const move = (index, by) => {
                const list = readOutputs();
                const target = index + by;
                if (target < 0 || target >= list.length)
                    return;
                [list[index], list[target]] = [list[target], list[index]];
                settings.set_strv('quick-settings-outputs-seen', list.map(entry => JSON.stringify(entry)));
            };
            outputRows = entries.map(({key, name}, index) => {
                const outputRow = new Adw.SwitchRow({
                    title: name, use_markup: false,
                    active: !settings.get_strv('quick-settings-outputs-hidden').includes(key),
                });
                outputRow.connect('notify::active', () => {
                    const hidden = settings.get_strv('quick-settings-outputs-hidden').filter(other => other !== key);
                    settings.set_strv('quick-settings-outputs-hidden', outputRow.active ? hidden : [...hidden, key]);
                });
                for (const [iconName, tooltip, by] of [['go-up-symbolic', 'Move up', -1], ['go-down-symbolic', 'Move down', 1]]) {
                    const button = new Gtk.Button({
                        icon_name: iconName, tooltip_text: tooltip, valign: Gtk.Align.CENTER, css_classes: ['flat'],
                        sensitive: index + by >= 0 && index + by < entries.length,
                    });
                    button.connect('clicked', () => move(index, by));
                    outputRow.add_prefix(button);
                }
                return outputRow;
            });
            if (!outputRows.length) {
                outputRows = [new Adw.ActionRow({
                    title: 'No outputs noted yet',
                    subtitle: 'They appear here once the panel has been opened with "Audio output" on.',
                    sensitive: false,
                })];
            }
            outputRows.forEach(outputRow => outputsRow.add_row(outputRow));
        };
        settings.connect('changed::quick-settings-outputs-seen', fillOutputs);
        fillOutputs();
        group.add(outputsRow);
        dependent.push(outputsRow);
        // [earbuds:preference] See docs/earbuds.md#earbuds-install
        if (FEATURES.earbuds) {
            dependent.push(row('quick-settings-earbuds', 'Earbuds',
                'While EarPort is running: the battery level of each earbud and a tile for each noise control mode.'));
        }
        for (const switchRow of dependent)
            settings.bind('quick-settings', switchRow, 'sensitive', Gio.SettingsBindFlags.GET);
        page._quickSettings = settings;    // Keep alive with the page
        page.add(group);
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

    /** [update-notify:update-button]
     * Not on developer machines: the installed version, the result of the
     * last check, and an Update button that runs update.sh from the folder
     * the extension was installed from (checkout-path). Its output is kept in
     * ~/.local/share/greedy-clipboard-history-dialog/update.log.
     * See docs/update-notifications.md#update-notify-update-button */
    _updateRow(settings) {
        const row = new Adw.ActionRow({title: `Installed version ${this._readBuildInfo().project_version ?? '?'}`});
        const button = new Gtk.Button({label: 'Update', valign: Gtk.Align.CENTER});
        row.add_suffix(button);
        let result = '';
        const describe = () => {
            const available = settings.get_string('update-available');
            const lastCheck = settings.get_int64('update-last-check');
            if (result)
                row.subtitle = result;
            else if (available)
                row.subtitle = `Version ${available} is available.`;
            else if (lastCheck > 0)
                row.subtitle = `Up to date at the last check, ${
                    GLib.DateTime.new_from_unix_local(lastCheck).format('%Y-%m-%d %H:%M')}.`;
            else
                row.subtitle = 'Not checked yet.';
        };
        settings.connect('changed::update-available', describe);
        settings.connect('changed::update-last-check', describe);
        describe();

        button.connect('clicked', () => {
            const folder = settings.get_string('checkout-path');
            const script = folder ? GLib.build_filenamev([folder, 'update.sh']) : '';
            if (!script || !GLib.file_test(script, GLib.FileTest.IS_EXECUTABLE)) {
                result = `update.sh was not found in ${folder || 'the folder the extension was installed from'}. Install the extension again.`;
                describe();
                return;
            }
            let process;
            try {
                process = Gio.Subprocess.new([script, '--yes'],
                    Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_MERGE);
            } catch (error) {
                result = `Update failed: ${error.message}`;
                describe();
                return;
            }
            button.sensitive = false;
            result = 'Updating…';
            describe();
            process.communicate_utf8_async(null, null, (proc, res) => {
                let output = '';
                try {
                    [, output] = proc.communicate_utf8_finish(res);
                } catch (error) {
                    output = error.message;
                }
                const lines = (output ?? '').trim().split('\n');
                const upToDate = lines.find(line => line.startsWith('Up to date'));
                if (!proc.get_successful())
                    result = `Update failed: ${lines.at(-1) || 'no output'} (details in update.log)`;
                else if (upToDate)
                    result = upToDate;
                else
                    result = 'Updated. Log out and back in to use the new version.';
                if (proc.get_successful())
                    settings.set_string('update-available', '');
                this._saveUpdateLog(output);
                button.sensitive = true;
                describe();
            });
        });
        return row;
    }

    _saveUpdateLog(output) {
        try {
            const folder = GLib.build_filenamev([GLib.get_user_data_dir(), 'greedy-clipboard-history-dialog']);
            GLib.mkdir_with_parents(folder, 0o700);
            GLib.file_set_contents(GLib.build_filenamev([folder, 'update.log']), output ?? '');
        } catch (error) {
            console.log(`greedy-clipboard-history-dialog: could not save update.log: ${error.message}`);
        }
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
