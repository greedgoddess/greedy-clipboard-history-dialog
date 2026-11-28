/* customAddins.js — add-ins you define yourself: a command or a shortcut
 *
 * SPDX-License-Identifier: GPL-2.0-or-later
 *
 * Optional (./install.sh --with-custom-addins). A custom add-in is one entry
 * you describe in the preferences: a name, what it does (run a command, or
 * press a keyboard shortcut), and optionally which window it opens, so that
 * the window can be placed where the panel was, like 1Password Quick Access.
 * This file holds the parts that need no GNOME Shell: reading the entries,
 * understanding a shortcut, and matching a window. Shared by the extension
 * and its preferences (which run in different processes), so it uses only
 * GLib and Gio. Explained in docs/custom-addins.md.
 */

// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import GLib from 'gi://GLib';

export const ADDIN_ID_PREFIX = 'custom-';
export const ADDIN_TYPES = ['command', 'shortcut'];
/** [custom-addins:place]
 * Where an enabled add-in is shown: as a button in Large spacing's row at
 * the bottom of the panel (the first, and what an add-in without the field
 * gets), as a tile in the quick settings, or nowhere (it can still be
 * started with the second shortcut press).
 * See docs/custom-addins.md#custom-addins-place */
export const ADDIN_PLACES = ['row', 'quick', 'none'];
const DEFAULT_ICON = 'application-x-executable-symbolic';
export const MAX_STATES = 8;

/** [custom-addins:entries]
 * The add-ins stored in the 'custom-addins' setting: one JSON object per
 * entry. Entries that cannot be read, or lack an ID, are skipped, so one
 * damaged entry never takes the others down. Every field gets its type and
 * default here; nothing else reads the raw setting.
 * See docs/custom-addins.md#custom-addins-entries */
export function parseAddins(strings) {
    const addins = [];
    const seen = new Set();
    for (const text of strings ?? []) {
        let raw;
        try {
            raw = JSON.parse(text);
        } catch {
            continue;
        }
        const id = typeof raw?.id === 'string' ? raw.id : '';
        if (!id.startsWith(ADDIN_ID_PREFIX) || seen.has(id))
            continue;
        seen.add(id);
        const field = value => (typeof value === 'string' ? value.trim() : '');
        addins.push({
            id,
            name: field(raw.name) || 'Custom add-in',
            enabled: raw.enabled === true,
            type: ADDIN_TYPES.includes(raw.type) ? raw.type : 'command',
            command: field(raw.command),
            shortcut: field(raw.shortcut),
            icon: field(raw.icon),
            window: field(raw.window),
            process: field(raw.process),
            keepOpen: raw.keepOpen === true,
            place: ADDIN_PLACES.includes(raw.place) ? raw.place : ADDIN_PLACES[0],
            stateCommand: field(raw.stateCommand),
            states: (Array.isArray(raw.states) ? raw.states : []).slice(0, MAX_STATES).map(state => ({
                match: field(state?.match),
                icon: field(state?.icon),
                command: field(state?.command),
                accent: state?.accent === true,
            })),
        });
    }
    return addins;
}

export function serializeAddins(addins) {
    return addins.map(addin => JSON.stringify(addin));
}

/** A new, empty add-in with an ID no existing one has. */
export function newAddin(existing) {
    const used = new Set(existing.map(addin => addin.id));
    let number = existing.length + 1;
    while (used.has(`${ADDIN_ID_PREFIX}${number}`))
        number += 1;
    return parseAddins([JSON.stringify({id: `${ADDIN_ID_PREFIX}${number}`, name: `Add-in ${number}`})])[0];
}

export const EXPORT_FORMAT = 'greedy-clipboard-history-dialog custom add-ins';
export const EXPORT_VERSION = 1;
const MAX_IMPORT = 50;

export const ICON_MAX_BYTES = 512 * 1024;
const ICON_EXTENSIONS = /\.(svg|png)$/i;
const EMBEDDED = 'embedded:';
const MAX_EMBEDDED_ICONS = 100;

const isPath = text => /^(~\/|\/)/.test(text ?? '');
const expandHome = path => (path.startsWith('~/') ? `${GLib.get_home_dir()}${path.slice(1)}` : path);
const collapseHome = (path, homeDir = GLib.get_home_dir()) =>
    (homeDir && path.startsWith(`${homeDir}/`) ? `~${path.slice(homeDir.length)}` : path);

/** [custom-addins:icon-store]
 * Where icons chosen in the preferences are kept: a folder of this
 * extension in the user's configuration folder, next to its other settings
 * and independent of where the original file was.
 * See docs/custom-addins.md#custom-addins-icon-store */
export function iconStoreDir(uuid) {
    return GLib.build_filenamev([GLib.get_user_config_dir(), uuid, 'icons']);
}

/** A safe file name for a stored icon, or null if it is not an icon file:
 * only the name itself (no folders), plain characters, .svg or .png. */
export function iconFileName(name) {
    const base = String(name ?? '').split('/').pop().replace(/[^\w.-]+/g, '-').replace(/-{2,}/g, '-')
        .replace(/^[.-]+/, '');
    return ICON_EXTENSIONS.test(base) ? base : null;
}

/** [custom-addins:icon-numbering]
 * An icon file name with a number, for a second icon of the same name. The
 * number goes before "-symbolic": GNOME Shell only treats a file as a
 * symbolic icon (and gives it the theme's and the accent colour) if its name
 * still ends in -symbolic.svg.
 * See docs/custom-addins.md#custom-addins-icon-numbering */
export function numberedIconName(fileName, number) {
    const [, stem, ending] = fileName.match(/^(.*?)((?:-symbolic)?\.[^.]+)$/i) ?? [null, fileName, ''];
    return `${stem}-${number}${ending}`;
}

/** Puts an icon into the store and returns its path there (with ~/), or
 * null if it is not an icon file, is empty or is larger than ICON_MAX_BYTES.
 * The same icon stored again is kept once; another icon of the same name
 * gets a number. bytes is a Uint8Array. */
export function storeIcon(dir, name, bytes) {
    const fileName = iconFileName(name);
    if (!fileName || !bytes?.length || bytes.length > ICON_MAX_BYTES)
        return null;
    GLib.mkdir_with_parents(dir, 0o700);
    for (let number = 1; number <= 1000; number++) {
        const candidate = number === 1 ? fileName : numberedIconName(fileName, number);
        const path = GLib.build_filenamev([dir, candidate]);
        if (!GLib.file_test(path, GLib.FileTest.EXISTS)) {
            GLib.file_set_contents(path, bytes);
            return collapseHome(path);
        }
        const [, existing] = GLib.file_get_contents(path);
        if (existing.length === bytes.length && existing.every((byte, i) => byte === bytes[i]))
            return collapseHome(path);
    }
    return null;
}

/** An icon file's contents, or null if the path is not a readable icon file
 * of at most ICON_MAX_BYTES. */
export function readIconFile(path) {
    if (!isPath(path) || !ICON_EXTENSIONS.test(path))
        return null;
    try {
        const [, contents] = GLib.file_get_contents(expandHome(path));
        return contents.length > 0 && contents.length <= ICON_MAX_BYTES ? contents : null;
    } catch {
        return null;
    }
}

/** [custom-addins:export]
 * Add-ins as the text of an export file: a JSON object naming the format and
 * its version, and the add-ins without their IDs and switch (both belong to
 * the installation, not to the add-in). Icons that are files are included in
 * the file itself, so an export is complete on its own; an icon file that
 * cannot be read keeps its path, written with ~/ inside the home folder, so
 * that the file does not carry the user's name.
 * See docs/custom-addins.md#custom-addins-export */
export function exportAddins(addins, {homeDir = GLib.get_home_dir(), readIcon = readIconFile} = {}) {
    const icons = {};
    const names = new Map();    // icon path -> its name in the file
    const portable = value => {
        if (!isPath(value))
            return value;
        if (!names.has(value)) {
            const bytes = Object.keys(icons).length < MAX_EMBEDDED_ICONS ? readIcon(value) : null;
            let name = bytes ? iconFileName(value) : null;
            if (name) {
                for (let number = 2; name in icons; number++)
                    name = numberedIconName(iconFileName(value), number);
                icons[name] = GLib.base64_encode(bytes);
            }
            names.set(value, name);
        }
        const name = names.get(value);
        return name ? `${EMBEDDED}${name}` : collapseHome(value, homeDir);
    };
    return `${JSON.stringify({
        format: EXPORT_FORMAT,
        version: EXPORT_VERSION,
        addins: addins.map(({id: _id, enabled: _enabled, ...addin}) => ({
            ...addin,
            icon: portable(addin.icon),
            states: addin.states.map(state => ({...state, icon: portable(state.icon)})),
        })),
        icons,
    }, null, 2)}\n`;
}

/** [custom-addins:import]
 * The add-ins in an export file's text, ready to be added to the existing
 * ones: each read like a stored entry (same types and defaults), given a
 * free ID, and switched off, so that a command from a file never runs
 * before it was looked at. Icons included in the file are handed to
 * storeIcon(name, bytes), which returns where it put them (or null: then
 * the add-in has no icon). Returns {addins} or {error}.
 * See docs/custom-addins.md#custom-addins-import */
export function importAddins(text, existing, storeIconFile = null) {
    let data;
    try {
        data = JSON.parse(text);
    } catch {
        return {error: 'The file is not an add-in export (it is not JSON).'};
    }
    if (data?.format !== EXPORT_FORMAT || !Array.isArray(data.addins))
        return {error: 'The file is not an add-in export.'};
    if (!(data.version <= EXPORT_VERSION))
        return {error: 'The file was written by a newer version of this extension.'};
    const embedded = data.icons && typeof data.icons === 'object' ? data.icons : {};
    const stored = new Map();    // name in the file -> where it was stored
    const icon = value => {
        if (typeof value !== 'string' || !value.startsWith(EMBEDDED))
            return value;
        const name = value.slice(EMBEDDED.length);
        if (!stored.has(name)) {
            let path = null;
            if (stored.size < MAX_EMBEDDED_ICONS && typeof embedded[name] === 'string' && storeIconFile) {
                try {
                    path = storeIconFile(name, GLib.base64_decode(embedded[name]));
                } catch {
                    path = null;
                }
            }
            stored.set(name, path ?? '');
        }
        return stored.get(name);
    };
    const all = [...existing];
    const imported = [];
    for (const raw of data.addins.slice(0, MAX_IMPORT)) {
        if (!raw || typeof raw !== 'object')
            continue;
        const {id} = newAddin(all);
        const states = Array.isArray(raw.states)
            ? raw.states.map(state => (state && typeof state === 'object' ? {...state, icon: icon(state.icon)} : state))
            : raw.states;
        const [addin] = parseAddins([JSON.stringify({...raw, icon: icon(raw.icon), states, id, enabled: false})]);
        all.push(addin);
        imported.push(addin);
    }
    return imported.length ? {addins: imported} : {error: 'The file contains no add-ins.'};
}

const MODIFIERS = {
    control: 'Control_L', ctrl: 'Control_L', primary: 'Control_L',
    shift: 'Shift_L',
    alt: 'Alt_L', mod1: 'Alt_L',
    super: 'Super_L', meta: 'Super_L', mod4: 'Super_L', win: 'Super_L',
};
const KEY_ALIASES = {
    space: 'space', enter: 'Return', return: 'Return', esc: 'Escape', escape: 'Escape',
    tab: 'Tab', backspace: 'BackSpace', delete: 'Delete', del: 'Delete', insert: 'Insert',
    home: 'Home', end: 'End', pageup: 'Page_Up', pagedown: 'Page_Down',
    up: 'Up', down: 'Down', left: 'Left', right: 'Right', plus: 'plus', minus: 'minus',
};

/** [custom-addins:shortcut]
 * Understands a shortcut written as "<Super><Shift>n" (as GNOME writes them)
 * or "Super+Shift+N". Returns {modifiers, key} with X key names, such as
 * {modifiers: ['Super_L', 'Shift_L'], key: 'n'}, or null if it is not a
 * shortcut: no key, or an unknown modifier. Whether the key name exists is
 * checked when the shortcut is pressed.
 * See docs/custom-addins.md#custom-addins-shortcut */
export function parseShortcut(text) {
    let rest = String(text ?? '').trim();
    const modifiers = [];
    const addModifier = name => {
        const key = MODIFIERS[name.trim().toLowerCase()];
        if (key && !modifiers.includes(key))
            modifiers.push(key);
        return Boolean(key);
    };
    for (let match = /^<([^<>]+)>/.exec(rest); match; match = /^<([^<>]+)>/.exec(rest)) {
        if (!addModifier(match[1]))
            return null;
        rest = rest.slice(match[0].length).trim();
    }
    const parts = rest.split('+').map(part => part.trim());
    let key = parts.pop();
    if (!key || /[<>\s]/.test(key) || !parts.every(addModifier))
        return null;
    key = KEY_ALIASES[key.toLowerCase()] ?? (key.length === 1 ? key.toLowerCase() : key);
    if (/^f\d{1,2}$/i.test(key))
        key = key.toUpperCase();
    return {modifiers, key};
}

/** [custom-addins:command]
 * The command as a list of program and arguments, split the way a shell
 * splits words and quotes, or null if it is empty or its quotes do not
 * match. No shell runs it: pipes, variables and redirections are not
 * understood (use `sh -c '…'` for those).
 * See docs/custom-addins.md#custom-addins-command */
export function commandArgv(command) {
    if (!command?.trim())
        return null;
    try {
        const [, argv] = GLib.shell_parse_argv(command);
        return argv?.length ? argv : null;
    } catch {
        return null;
    }
}

/** [custom-addins:window-match]
 * Whether a window is the one an add-in opens. pattern is what the user
 * entered: empty matches nothing (the add-in opens no window), "*" matches
 * any window, anything else matches when the window's class, class instance,
 * app ID or title contains it, without regard to case. info is
 * {wmClass, wmInstance, appId, title}.
 * See docs/custom-addins.md#custom-addins-window-match */
export function windowMatches(pattern, info) {
    const wanted = String(pattern ?? '').trim().toLowerCase();
    if (!wanted)
        return false;
    if (wanted === '*')
        return true;
    return [info?.wmClass, info?.wmInstance, info?.appId, info?.title]
        .some(value => typeof value === 'string' && value.toLowerCase().includes(wanted));
}

/** [custom-addins:availability]
 * Whether an add-in can run, and if not, why: a command needs a program that
 * exists, a shortcut needs to be understood. Returns {available, reason} and,
 * for use, {argv} or {keys}. state is the state the add-in is in, if known:
 * a state with a command of its own runs that instead of the add-in's.
 * See docs/custom-addins.md#custom-addins-availability */
export function addinAvailability(addin, state = null) {
    if (state?.command)
        addin = {...addin, type: 'command', command: state.command};
    if (addin.type === 'shortcut') {
        const keys = parseShortcut(addin.shortcut);
        return keys
            ? {available: true, keys}
            : {available: false, reason: addin.shortcut ? `"${addin.shortcut}" is not a keyboard shortcut.` : 'No keyboard shortcut entered yet.'};
    }
    const argv = commandArgv(addin.command);
    if (!argv)
        return {available: false, reason: addin.command ? 'The command could not be read (check its quotes).' : 'No command entered yet.'};
    const program = argv[0].includes('/')
        ? GLib.file_test(argv[0], GLib.FileTest.IS_EXECUTABLE)
        : Boolean(GLib.find_program_in_path(argv[0]));
    return program
        ? {available: true, argv}
        : {available: false, reason: `The program "${argv[0]}" was not found.`};
}

/** [custom-addins:state-match]
 * The state an add-in is in, from what its state command printed: the first
 * state whose text is contained in the output, without regard to case. A
 * state without text never matches. Returns the state or null (unknown).
 * See docs/custom-addins.md#custom-addins-states */
export function matchState(states, output) {
    const text = String(output ?? '').toLowerCase();
    return states.find(state => state.match && text.includes(state.match.toLowerCase())) ?? null;
}

/** Whether an add-in has states to read: a state command that can be read
 * and at least one state with text. */
export function hasStates(addin) {
    return Boolean(commandArgv(addin.stateCommand)) && addin.states.some(state => state.match);
}

/** [custom-addins:target]
 * An add-in in the shape the switch and the buttons work with, the same as a
 * built-in password manager: id, name, the icon to show, and how to
 * recognise its window.
 * See docs/custom-addins.md#custom-addins-target */
export function asTarget(addin) {
    return {
        id: addin.id,
        name: addin.name,
        windowName: '',
        custom: true,
        addin,
        // An icon name from the icon theme, or an app's desktop file ID.
        desktopIds: addin.icon ? [addin.icon, `${addin.icon}.desktop`] : [],
        iconName: addin.icon || DEFAULT_ICON,
        processName: addin.process,
        place: addin.place,
        hasStates: hasStates(addin),
        matchesWindow: info => windowMatches(addin.window, info),
    };
}

/** The enabled add-ins, as targets, in the order they are listed. */
export function enabledAddinTargets(strings) {
    return parseAddins(strings).filter(addin => addin.enabled).map(asTarget);
}
