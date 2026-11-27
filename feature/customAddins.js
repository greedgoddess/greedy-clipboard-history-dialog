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
        hasStates: hasStates(addin),
        matchesWindow: info => windowMatches(addin.window, info),
    };
}

/** The enabled add-ins, as targets, in the order they are listed. */
export function enabledAddinTargets(strings) {
    return parseAddins(strings).filter(addin => addin.enabled).map(asTarget);
}
