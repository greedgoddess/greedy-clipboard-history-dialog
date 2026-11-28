// largeSpacing.test.mjs — unit tests of large spacing with a stand-in menu: button
// order, swapping the original entries out and back in, taller tabs.
// Run: node --import ./tests/js/register.mjs --test tests/js/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

import St from 'gi://St';
import Clutter from 'gi://Clutter';
const {LargeSpacing, appIcon, WIDE_GRID_COLUMNS, glassBackground, GLASS_TRANSPARENCY_DEFAULT, marksAccentParts, accentStyle, accentColour, STATE_FOLLOW_UP_MS, TAB_ICONS, findMenuActions, orderButtons} = await import('../../feature/largeSpacing.js');

globalThis.global = {...globalThis.global, stage: {}};

function fakeMenu() {
    const item = text => {
        const entry = new St.Actor({label: {text}});
        entry.activations = 0;
        entry.activate = () => { entry.activations += 1; };
        return entry;
    };
    const tabRow = new St.Actor();
    const tabBar = new St.Actor({style_class: 'clipboard-history-tabbar'});
    for (const name of ['Text', 'Images', 'Emoji', 'Kaomoji', 'Symbols']) {
        const tab = new St.Button({style_class: 'clipboard-history-tab'});
        tab.label = name;
        tabBar.add_child(tab);
    }
    tabRow.add_child(tabBar);
    const emojiRow = new St.Actor({style_class: 'clipboard-history-emoji-row'});
    for (const glyph of ['😀', '😃'])
        emojiRow.add_child(new St.Button({style_class: 'clipboard-history-emoji-button', label: glyph, x_expand: true}));
    tabRow.add_child(emojiRow);
    const scrollView = new St.Actor({style_class: 'clipboard-history-scrollview', y_expand: false});
    const searchRow = new St.Actor({style_class: 'popup-menu-item'});
    searchRow.add_child(new St.Actor({style_class: 'clipboard-history-search'}));
    const separator = new St.Actor({name: 'separator'});
    const clear = item('Clear (except pinned)');
    const settings = item('Extension Settings…');
    const box = new St.Actor();
    [tabRow, searchRow, scrollView, separator, clear, settings].forEach(c => box.add_child(c));
    const menu = new St.Actor({box, isOpen: false, actor: new St.Actor({style_class: 'popup-menu-boxpointer'})});
    return {menu, box, clear, settings, scrollView, tabBar, searchRow, emojiRow};
}
const fakeSettings = values => ({
    handlers: {},
    get_boolean: key => values[key],
    get_int: key => values[key],
    connect(signal, handler) { (this.handlers[signal] ??= []).push(handler); return 1; },
    disconnect() {},
    set(key, value) { values[key] = value; (this.handlers[`changed::${key}`] ?? []).forEach(h => h()); },
});
const buttonsOf = box => box.children.find(c => c.children?.[0]?.has_style_class_name('greedy-spacing-buttons'))
    ?.children[0].children ?? [];

test('the original entries are found by their labels', () => {
    const {box, clear, settings} = fakeMenu();
    assert.deepEqual(findMenuActions(box.get_children()), {settings, clear});
});

test('order: optional entries first, then settings, then clear', () => {
    assert.deepEqual(orderButtons(['1password'], 'settings', 'clear'), ['1password', 'settings', 'clear']);
    assert.deepEqual(orderButtons([], 'settings', 'clear'), ['settings', 'clear']);
});

test('large spacing off: the menu is untouched', () => {
    const {menu, box} = fakeMenu();
    const before = box.get_children();
    const mode = new LargeSpacing(menu, fakeSettings({'large-spacing': false, 'password-managers': []}), 'css', () => null);
    assert.deepEqual(box.get_children(), before);
    mode.destroy();
});

test('large spacing on: buttons replace the entries, in their place, and trigger them', () => {
    const {menu, box, clear, settings} = fakeMenu();
    const mode = new LargeSpacing(menu, fakeSettings({'large-spacing': true, 'password-managers': []}), 'css', () => null);
    assert.ok(!box.children.includes(clear) && !box.children.includes(settings));
    assert.equal(box.children[4].children[0].has_style_class_name('greedy-spacing-buttons'), true);
    const [gear, trash] = buttonsOf(box);
    assert.equal(gear.accessible_name, 'Extension Settings');
    assert.equal(trash.accessible_name, 'Clear (except pinned)');
    gear.emit('clicked'); trash.emit('clicked');
    assert.equal(settings.activations, 1);
    assert.equal(clear.activations, 1);
    mode.destroy();
});

// A stand-in for the password manager integration, as Large spacing sees it.
function fakePasswordManagers({running = true, enabled = ['1password']} = {}) {
    const opened = [];
    const providers = enabled.map(id => ({id, name: '1Password', windowName: 'Quick Access',
        desktopIds: ['1password.desktop', 'com.onepassword.OnePassword.desktop']}));
    return {opened, enabledProviders: () => providers, isRunning: async () => running,
        open: provider => opened.push(provider.id)};
}
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

test("a password manager's button uses its app icon, from either package", () => {
    const {menu, box} = fakeMenu();
    globalThis.__apps = {'com.onepassword.OnePassword.desktop': 'flatpak-icon'};
    const pm = fakePasswordManagers();
    const mode = new LargeSpacing(menu, fakeSettings({'large-spacing': true, 'password-managers': ['1password']}), 'css', () => pm);
    assert.equal(buttonsOf(box)[0].providerIcon.gicon, 'flatpak-icon');
    mode.destroy();
    globalThis.__apps = {};
});

test('password manager buttons come first, one per enabled password manager, and open it', () => {
    const {menu, box} = fakeMenu();
    const pm = fakePasswordManagers();
    const settings = fakeSettings({'large-spacing': true, 'password-managers': ['1password']});
    const mode = new LargeSpacing(menu, settings, 'css', () => pm);
    const buttons = buttonsOf(box);
    assert.deepEqual(buttons.map(b => b.accessible_name), ['1Password Quick Access', 'Extension Settings', 'Clear (except pinned)']);
    buttons[0].emit('clicked');
    assert.deepEqual(pm.opened, ['1password']);
    mode.destroy();
});

test('clear keeps the panel open', () => {
    const {menu, box, clear} = fakeMenu();
    let closed = false;
    menu.itemActivated = function () { closed = true; };
    const original = menu.itemActivated;
    clear.activate = () => { clear.activations += 1; menu.itemActivated(); };    // As GNOME's menu does
    const mode = new LargeSpacing(menu, fakeSettings({'large-spacing': true, 'password-managers': []}), 'css', () => null);
    buttonsOf(box).at(-1).emit('clicked');
    assert.equal(clear.activations, 1);
    assert.equal(closed, false);
    assert.equal(menu.itemActivated, original, 'restored afterwards');
    mode.destroy();
});

test('password managers that finish loading later still get their buttons', () => {
    const {menu, box} = fakeMenu();
    let pm = null;
    const mode = new LargeSpacing(menu, fakeSettings({'large-spacing': true, 'password-managers': ['1password']}), 'css', () => pm);
    assert.deepEqual(buttonsOf(box).map(b => b.accessible_name), ['Extension Settings', 'Clear (except pinned)']);
    pm = fakePasswordManagers();
    mode.refresh();
    assert.deepEqual(buttonsOf(box).map(b => b.accessible_name), ['1Password Quick Access', 'Extension Settings', 'Clear (except pinned)']);
    mode.destroy();
});

test('a custom add-in gets a button with its own icon and name, and no indicator without a process', async () => {
    const {menu, box} = fakeMenu();
    const opened = [];
    const addin = {id: 'custom-1', name: 'Noise control', windowName: '', custom: true, desktopIds: [],
        iconName: 'audio-headphones-symbolic'};
    const targets = {enabledProviders: () => [addin], isRunning: async () => null, open: t => opened.push(t.id)};
    const mode = new LargeSpacing(menu, fakeSettings({'large-spacing': true, 'password-managers': []}), 'css', () => targets);
    await tick();
    const [button] = buttonsOf(box);
    assert.equal(button.accessible_name, 'Noise control');
    assert.equal(button.providerIcon.gicon.name, 'audio-headphones-symbolic');
    assert.equal(button.providerDot.visible, false);
    button.emit('clicked');
    assert.deepEqual(opened, ['custom-1']);
    mode.destroy();
});

test("an add-in with states: the button shows the state's icon, and the add-in's own when the state is unknown", async () => {
    const {menu, box} = fakeMenu();
    const addin = {id: 'custom-1', name: 'Noise control', windowName: '', custom: true, desktopIds: [],
        iconName: 'audio-headphones-symbolic', hasStates: true};
    let state = {match: 'anc', icon: 'headphones-on'};
    const targets = {enabledProviders: () => [addin], isRunning: async () => null, stateOf: async () => state,
        open: async () => {}};
    const mode = new LargeSpacing(menu, fakeSettings({'large-spacing': true, 'password-managers': []}), 'css', () => targets);
    await tick();
    const [button] = buttonsOf(box);
    assert.equal(button.providerIcon.gicon.name, 'headphones-on');
    assert.ok(!button.providerIcon.has_style_class_name('greedy-spacing-accent'));
    state = {match: 'anc', icon: 'headphones-on', accent: true};
    menu.emit('open-state-changed', true);
    await tick();
    assert.ok(button.providerIcon.has_style_class_name('greedy-spacing-accent'), 'a state can ask for the accent colour');
    state = {match: 'off', icon: 'headphones-off'};
    menu.emit('open-state-changed', true);
    await tick();
    assert.equal(button.providerIcon.gicon.name, 'headphones-off', 'read again when the panel opens');
    assert.ok(!button.providerIcon.has_style_class_name('greedy-spacing-accent'), 'and the colour goes with the state');
    // An icon file that marks parts for the accent colour gets it on those only.
    globalThis.__fs ??= {};
    globalThis.__fs['/icons/shh-symbolic.svg'] = '<svg><path d="M0 0"/><path class="warning" d="M1 1"/></svg>';
    globalThis.__fs['/icons/plain-symbolic.svg'] = '<svg><path d="M0 0"/></svg>';
    const classes = name => ['greedy-spacing-accent', 'greedy-spacing-accent-parts']
        .filter(name => button.providerIcon.has_style_class_name(name));
    for (const [icon, accent, expected] of [
        ['/icons/shh-symbolic.svg', true, ['greedy-spacing-accent-parts']],
        ['/icons/plain-symbolic.svg', true, ['greedy-spacing-accent']],
        ['/icons/missing-symbolic.svg', true, ['greedy-spacing-accent']],
        ['/icons/shh-symbolic.svg', false, []],
    ]) {
        state = {match: 'anc', icon, accent};
        menu.emit('open-state-changed', true);
        await tick();
        assert.deepEqual(classes(), expected, `${icon}, accent ${accent}`);
        assert.equal(button.providerIcon.style, {
            'greedy-spacing-accent-parts': 'warning-color: -st-accent-color;',
            'greedy-spacing-accent': 'color: -st-accent-color;',
        }[expected[0]] ?? null, 'the colour is set on the icon itself too');
    }
    state = null;
    menu.emit('open-state-changed', true);
    await tick();
    assert.equal(button.providerIcon.gicon.name, 'audio-headphones-symbolic');
    mode.destroy();
});

test('icons: a file path is used as a file, with ~ for the home folder; names go to the icon theme', () => {
    assert.equal(appIcon([], '/usr/share/x/icons/nc-anc-symbolic.svg').file.path, '/usr/share/x/icons/nc-anc-symbolic.svg');
    assert.equal(appIcon([], '~/.local/share/icons/on-symbolic.svg').file.path, '/home/user/.local/share/icons/on-symbolic.svg');
    assert.equal(appIcon(['/x/y.svg', '/x/y.svg.desktop'], '/x/y.svg').file.path, '/x/y.svg', 'as a state icon');
    assert.equal(appIcon([], 'audio-headphones-symbolic').name, 'audio-headphones-symbolic');
});

function stateTargets(stateOf) {
    const addin = {id: 'custom-1', name: 'Noise control', windowName: '', custom: true, desktopIds: [], iconName: 'own-icon',
        hasStates: true};
    return {enabledProviders: () => [addin], isRunning: async () => null, stateOf, open: async () => {}};
}

test('after a button was used, the state is read again several times: a tool may report its new state late', async () => {
    const {menu, box} = fakeMenu();
    // Like AirPods: the new state is only reported about a second after the tap.
    let reads = 0;
    let reported = {match: 'anc', icon: 'headphones-on'};
    const mode = new LargeSpacing(menu, fakeSettings({'large-spacing': true, 'password-managers': []}), 'css',
        () => stateTargets(async () => { reads += 1; return reported; }));
    await tick();
    const [button] = buttonsOf(box);
    const before = reads;
    menu.isOpen = true;
    button.emit('clicked');
    await tick();
    assert.deepEqual(Object.values(globalThis.__delays).slice(-3), STATE_FOLLOW_UP_MS.map(ms => ms / 1000));
    reported = {match: 'off', icon: 'headphones-off'};    // Confirmed by the device meanwhile
    globalThis.__runTimers();
    await tick();
    assert.equal(reads, before + STATE_FOLLOW_UP_MS.length);
    assert.equal(button.providerIcon.gicon.name, 'headphones-off', 'the icon follows the state, not one step behind');
    mode.destroy();
});

test('follow-up reads stop when the panel is closed or the extension is disabled', async () => {
    const {menu, box} = fakeMenu();
    let reads = 0;
    const mode = new LargeSpacing(menu, fakeSettings({'large-spacing': true, 'password-managers': []}), 'css',
        () => stateTargets(async () => { reads += 1; return null; }));
    await tick();
    menu.isOpen = true;
    buttonsOf(box)[0].emit('clicked');
    await tick();
    const before = reads;
    menu.isOpen = false;
    globalThis.__runTimers();
    await tick();
    assert.equal(reads, before, 'nothing is read for a closed panel');
    menu.isOpen = true;
    buttonsOf(box)[0].emit('clicked');
    await tick();
    mode.destroy();
    assert.equal(globalThis.__runTimers(), 0, 'no timers left');
});

test('an older, slower read never overwrites the answer of a later one', async () => {
    const {menu, box} = fakeMenu();
    const answers = [];
    const mode = new LargeSpacing(menu, fakeSettings({'large-spacing': true, 'password-managers': []}), 'css',
        () => stateTargets(() => new Promise(resolve => answers.push(resolve))));
    menu.emit('open-state-changed', true);
    await tick();
    const [button] = buttonsOf(box);
    const [first, second] = answers.slice(-2);
    second({match: 'off', icon: 'new-state'});
    await tick();
    first({match: 'anc', icon: 'old-state'});
    await tick();
    assert.equal(button.providerIcon.gicon.name, 'new-state');
    mode.destroy();
});

test('no password manager enabled: no extra button', () => {
    const {menu, box} = fakeMenu();
    const pm = fakePasswordManagers({enabled: []});
    const mode = new LargeSpacing(menu, fakeSettings({'large-spacing': true, 'password-managers': []}), 'css', () => pm);
    assert.deepEqual(buttonsOf(box).map(b => b.accessible_name), ['Extension Settings', 'Clear (except pinned)']);
    mode.destroy();
});

test('not running: the icon is greyed out and the red dot shows; the button stays clickable', async () => {
    const {menu, box} = fakeMenu();
    const pm = fakePasswordManagers({running: false});
    const mode = new LargeSpacing(menu, fakeSettings({'large-spacing': true, 'password-managers': ['1password']}), 'css', () => pm);
    await tick();
    const [button] = buttonsOf(box);
    assert.equal(button.providerDot.visible, true);
    assert.ok(button.providerIcon.opacity < 255);
    assert.ok(button.providerIcon.get_effect('greedy-greyed-out'), 'colours removed');
    button.emit('clicked');
    assert.deepEqual(pm.opened, ['1password'], 'still opens: indicator only');
    mode.destroy();
});

test('running: full icon, no dot; checked again whenever the panel opens', async () => {
    const {menu, box} = fakeMenu();
    const pm = fakePasswordManagers({running: true});
    const mode = new LargeSpacing(menu, fakeSettings({'large-spacing': true, 'password-managers': ['1password']}), 'css', () => pm);
    await tick();
    const [button] = buttonsOf(box);
    assert.equal(button.providerDot.visible, false);
    assert.equal(button.providerIcon.opacity, 255);
    assert.equal(button.providerIcon.get_effect('greedy-greyed-out'), null);
    pm.isRunning = async () => false;
    menu.emit('open-state-changed', true);
    await tick();
    assert.equal(button.providerDot.visible, true);
    mode.destroy();
});

test("the trash can shows exactly when the original's Clear entry does", () => {
    const {menu, box, clear} = fakeMenu();
    const mode = new LargeSpacing(menu, fakeSettings({'large-spacing': true, 'password-managers': []}), 'css', () => null);
    const trash = buttonsOf(box).at(-1);
    assert.equal(trash.visible, true);
    clear.visible = false; clear.emit('notify::visible');
    assert.equal(trash.visible, false);
    clear.visible = true; clear.emit('notify::visible');
    assert.equal(trash.visible, true);
    mode.destroy();
});

test('large spacing on: fixed-size layout class on the panel, the list takes the remaining height', () => {
    const {menu, box, scrollView} = fakeMenu();
    const mode = new LargeSpacing(menu, fakeSettings({'large-spacing': true, 'password-managers': []}), 'css', () => null);
    assert.ok(box.has_style_class_name('greedy-large-spacing'));
    assert.ok(menu.actor.has_style_class_name('greedy-large-spacing-panel'), 'rounded panel corners');
    assert.equal(scrollView.y_expand, true);
    mode.destroy();
});

test('tabs show icons instead of names, and keep their names for screen readers', () => {
    const {menu, tabBar} = fakeMenu();
    const mode = new LargeSpacing(menu, fakeSettings({'large-spacing': true, 'password-managers': []}), 'css', () => null);
    for (const tab of tabBar.children) {
        assert.ok(tab.child.gicon.names.length > 0, `${tab.label} has an icon`);
        assert.equal(tab.accessible_name, tab.label);
    }
    assert.deepEqual(tabBar.children[2].child.gicon.names, TAB_ICONS.Emoji);
    mode.destroy();
});

test('emoji keep their natural width, lined up from the left, and get it back when switched off', () => {
    const {menu, emojiRow} = fakeMenu();
    const settings = fakeSettings({'large-spacing': true, 'password-managers': []});
    const mode = new LargeSpacing(menu, settings, 'css', () => null);
    assert.deepEqual(emojiRow.children.map(b => b.x_expand), [false, false]);
    settings.set('large-spacing', false);
    assert.deepEqual(emojiRow.children.map(b => b.x_expand), [true, true]);
    mode.destroy();
});

test("the search field's row gets the full-width class, and loses it again", () => {
    const {menu, searchRow} = fakeMenu();
    const settings = fakeSettings({'large-spacing': true, 'password-managers': []});
    const mode = new LargeSpacing(menu, settings, 'css', () => null);
    assert.ok(searchRow.has_style_class_name('greedy-spacing-search-row'));
    assert.ok(searchRow.has_style_class_name('greedy-spacing-flush-row'), 'no side padding, like the other rows');
    settings.set('large-spacing', false);
    assert.ok(!searchRow.has_style_class_name('greedy-spacing-search-row'));
    mode.destroy();
});

test('switching off, or disabling, puts the entries and layout back exactly', () => {
    const {menu, box, scrollView, tabBar} = fakeMenu();
    const before = box.get_children();
    const settings = fakeSettings({'large-spacing': true, 'password-managers': []});
    const mode = new LargeSpacing(menu, settings, 'css', () => null);
    settings.set('large-spacing', false);
    assert.deepEqual(box.get_children(), before);
    assert.ok(!box.has_style_class_name('greedy-large-spacing'));
    assert.ok(!menu.actor.has_style_class_name('greedy-large-spacing-panel'));
    assert.equal(scrollView.y_expand, false);
    assert.deepEqual(tabBar.children.map(t => t.child.text), ['Text', 'Images', 'Emoji', 'Kaomoji', 'Symbols']);
    settings.set('large-spacing', true);
    mode.destroy();
    assert.deepEqual(box.get_children(), before);
    assert.equal(globalThis.__theme.loaded.length, 0, 'stylesheet unloaded');
});

test('marksAccentParts: the class "warning" on an element, alone or among others', () => {
    assert.ok(marksAccentParts('<path class="warning" d=""/>'));
    assert.ok(marksAccentParts("<path class='shape warning' d=''/>"));
    assert.ok(marksAccentParts('<path class = "warning other"/>'));
    assert.ok(!marksAccentParts('<path class="warnings"/>'));
    assert.ok(!marksAccentParts('<path d=""/><!-- warning -->'));
    assert.ok(!marksAccentParts(null));
});

test("accent style: the system's colour written out, on the marked parts or the whole icon", () => {
    globalThis.__accent = [{red: 145, green: 65, blue: 172}, {red: 255, green: 255, blue: 255}];
    assert.equal(accentColour(), '#9141ac');
    assert.equal(accentStyle(true, true), 'warning-color: #9141ac;');
    assert.equal(accentStyle(true, false), 'color: #9141ac;');
    assert.equal(accentStyle(false, true), null);
    globalThis.__accent = undefined;
    assert.equal(accentColour(), null, 'not available: left to the stylesheet keyword');
    assert.equal(accentStyle(true, true), 'warning-color: -st-accent-color;');
});

test('glass look: classes and a see-through background while switched on, gone when off', async () => {
    const {menu, box} = fakeMenu();
    box.get_theme_node = () => ({get_background_color: () => ({red: 54, green: 54, blue: 58, alpha: 255})});
    const settings = fakeSettings({'large-spacing': true, 'glass-look': true, 'password-managers': []});
    const mode = new LargeSpacing(menu, settings, 'css', () => null);
    await tick();
    assert.ok(box.has_style_class_name('greedy-glass'));
    assert.equal(box.style, 'background-color: rgba(54, 54, 58, 0.75);', 'the default transparency');
    settings.set('glass-transparency', 40);
    await tick();
    assert.equal(box.style, 'background-color: rgba(54, 54, 58, 0.6);', 'the chosen transparency');
    settings.set('glass-look', false);
    await tick();
    assert.ok(!box.has_style_class_name('greedy-glass'), 'switched off: the look goes');
    assert.equal(box.style ?? null, null);
    assert.ok(box.has_style_class_name('greedy-large-spacing'), 'Large spacing itself stays');
    mode.destroy();
});

test('glass look: without a readable theme colour the background stays solid', async () => {
    const {menu, box} = fakeMenu();
    const mode = new LargeSpacing(menu, fakeSettings({'large-spacing': true, 'glass-look': true, 'password-managers': []}), 'css', () => null);
    await tick();
    assert.ok(box.has_style_class_name('greedy-glass'));
    assert.equal(box.style ?? null, null);
    assert.equal(glassBackground(null), null);
    assert.equal(glassBackground({red: 300, green: 0, blue: 0}), null);
    assert.equal(GLASS_TRANSPARENCY_DEFAULT, 25);
    assert.equal(glassBackground({red: 250.4, green: 250, blue: 250}, 50), 'background-color: rgba(250, 250, 250, 0.5);');
    assert.equal(glassBackground({red: 0, green: 0, blue: 0}, 95), 'background-color: rgba(0, 0, 0, 0.4);', 'never more than 60 %');
    mode.destroy();
});

test('emoji and symbols: a centred grid, narrower cells for many columns; kaomoji rows centred', () => {
    const {menu, box} = fakeMenu();
    const grid = (columns, rowLengths) => {
        const actor = new St.Actor();
        for (const length of rowLengths) {
            const row = new St.Actor({style_class: 'clipboard-history-emoji-row'});
            for (let i = 0; i < Math.min(length, columns); i++)
                row.add_child(new St.Button({style_class: 'clipboard-history-emoji-button', label: 'x', x_expand: true}));
            actor.add_child(row);
        }
        box.add_child(actor);
        return actor;
    };
    const emoji = grid(8, [8, 3]);
    const symbols = grid(10, [10, 4]);
    const flow = new St.Actor();
    const kaomojiRow = new St.Actor({style_class: 'clipboard-history-emoji-row'});
    kaomojiRow.add_child(new St.Button({style_class: 'clipboard-history-kaomoji-button', label: '(^_^)'}));
    flow.add_child(kaomojiRow);
    box.add_child(flow);

    const settings = fakeSettings({'large-spacing': true, 'password-managers': []});
    const mode = new LargeSpacing(menu, settings, 'css', () => null);
    const narrow = actor => actor.children.map(row => row.has_style_class_name('greedy-spacing-narrow-cells'));
    assert.equal(WIDE_GRID_COLUMNS, 8);
    assert.equal(emoji.x_align, Clutter.ActorAlign.CENTER, 'the grid is centred');
    assert.deepEqual(narrow(emoji), [false, false]);
    assert.deepEqual(narrow(symbols), [true, true], 'the short last row too: it stays in the columns');
    assert.equal(kaomojiRow.x_align, Clutter.ActorAlign.CENTER, 'each kaomoji row is centred');
    assert.notEqual(flow.x_align, Clutter.ActorAlign.CENTER);
    settings.set('large-spacing', false);
    assert.notEqual(emoji.x_align, Clutter.ActorAlign.CENTER, 'put back when switched off');
    assert.notEqual(kaomojiRow.x_align, Clutter.ActorAlign.CENTER);
    assert.deepEqual(narrow(symbols), [false, false]);
    mode.destroy();
});
