// Unit tests for the earbuds column (feature/earbuds.js): what is shown for
// which state EarPort reports, and the column's place in the quick settings.
// Run: node --import ./tests/js/register.mjs --test tests/js/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';

import St from 'gi://St';

globalThis.global ??= {};
globalThis.global.stage ??= {grab: () => ({dismiss() {}})};

const {earbudsState, groupShown, batteryText, MODES} = await import('../../feature/earbuds.js');
const {QuickSettings} = await import('../../feature/quickSettings.js');

const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const reader = properties => name => properties[name] ?? null;

test('battery levels: per cent, or a dash when not known', () => {
    assert.equal(batteryText(85), '85%');
    assert.equal(batteryText(0), '0%');
    assert.equal(batteryText(100), '100%');
    assert.equal(batteryText(-1), '–', 'EarPort reports -1 for unknown');
    assert.equal(batteryText(null), '–');
    assert.equal(batteryText(140), '–');
});

test('connected earbuds: levels, charging, the mode in use and the modes offered', () => {
    const state = earbudsState(reader({
        Connected: true, DisplayName: 'My buds', BatteryLeft: 80, BatteryRight: -1, ChargingLeft: true,
        NoiseControlMode: 'anc', SupportsANC: true, SupportsAdaptive: true,
    }));
    assert.deepEqual(state, {
        connected: true, name: 'My buds', left: '80%', right: '–', chargingLeft: true, chargingRight: false,
        mode: 'anc', modes: ['off', 'transparency', 'adaptive', 'anc'],
    });
    assert.deepEqual(MODES.map(mode => mode.id), ['off', 'transparency', 'adaptive', 'anc'], 'the names EarPort uses');
});

test('earbuds without the adaptive mode, without noise control, and none connected', () => {
    const base = {Connected: true, BatteryLeft: 50, BatteryRight: 60, NoiseControlMode: 'off'};
    assert.deepEqual(earbudsState(reader({...base, SupportsANC: true, SupportsAdaptive: false})).modes,
        ['off', 'transparency', 'anc']);
    assert.deepEqual(earbudsState(reader({...base, SupportsANC: false})).modes, []);
    const none = earbudsState(reader({Connected: false, BatteryLeft: 70, NoiseControlMode: 'anc'}));
    assert.deepEqual([none.left, none.right, none.mode, none.modes], ['–', '–', null, []], 'nothing stale is shown');
    assert.equal(earbudsState(reader({})).name, 'Earbuds');
    assert.equal(groupShown(none), false, 'no earbuds connected: the group is hidden');
    assert.equal(groupShown(null), false, 'EarPort not running: hidden');
    assert.equal(groupShown(earbudsState(reader(base))), true);
});

test('every icon the column uses is there, symbolic and fill-only', () => {
    const dir = new URL('../../feature/', import.meta.url);
    const files = readdirSync(dir).filter(name => name.startsWith('earbuds-') && name.endsWith('.svg'));
    const wanted = ['earbuds-left-symbolic.svg', 'earbuds-right-symbolic.svg', ...MODES.map(mode => mode.icon)];
    assert.deepEqual(files.sort(), [...wanted].sort());
    for (const file of files) {
        const text = readFileSync(new URL(file, dir), 'utf8');
        assert.ok(file.endsWith('-symbolic.svg'), `${file}: named as a symbolic icon`);
        assert.ok(!/stroke=/.test(text), `${file}: no strokes, GNOME Shell recolours fills only`);
        assert.ok(/<path /.test(text));
    }
});

test('the group sits under the tiles while its setting is on, and is told how wide the area is', async () => {
    const box = new St.Actor({style_class: 'popup-menu-content'});
    const bin = new St.Bin();
    bin.set_child(box);
    const menu = new St.Actor();
    Object.assign(menu, {box, _boxPointer: {bin, _arrowSide: St.Side.LEFT}, isOpen: false});
    const values = {'quick-settings': true, 'quick-settings-earbuds': false};
    const settings = {
        handlers: {}, get_boolean: key => Boolean(values[key]), get_int: key => values[key], get_strv: () => [],
        connect(signal, handler) { (this.handlers[signal] ??= []).push(handler); return 1; },
        disconnect() {},
        set(key, value) { values[key] = value; (this.handlers[`changed::${key}`] ?? []).forEach(h => h()); },
    };
    const control = () => ({available: true, value: 0.5, set() {}, destroy() {}});
    const controls = {
        sliders: [{id: 'b', name: 'B', icon: 'b', control: control()}],
        switches: [{id: 'w', name: 'W', icon: 'w', control: {...control(), value: true}}],
    };
    const created = [];
    const createEarbuds = () => {
        const widget = {actor: new St.Actor({style_class: 'greedy-quick-earbuds'}), synced: 0, modesShown: 4, widths: [],
            layout(columns) { this.widths.push(columns); },
            sync() { this.synced += 1; }, destroy() { this.destroyed = true; this.actor.destroy(); }};
        created.push(widget);
        return widget;
    };
    const quick = new QuickSettings(menu, settings, 'css', {createControls: () => controls, createEarbuds});
    await tick();
    const content = () => bin.get_child().children.find(child => child.has_style_class_name('greedy-quick-side'))
        .children[0].children.find(child => child.has_style_class_name('greedy-quick-content'))
        .children.find(child => child.has_style_class_name('greedy-quick-columns'));
    assert.equal(created.length, 0, 'off: not created');
    settings.set('quick-settings-earbuds', true);
    assert.equal(created.length, 1);
    const area = () => content().children[1];
    assert.equal(content().children.length, 2, 'sliders and the tile area: no column of its own');
    assert.deepEqual(area().children.map(child => child === created[0].actor), [false, false, true],
        'the tiles, free room, then the group at the bottom');
    assert.equal(created[0].widths.at(-1), 1, 'one switch and the group fit above each other');
    menu.isOpen = true;
    menu.emit('open-state-changed', true);
    assert.equal(created[0].synced, 1, 'read again when the panel opens');
    // In a short panel they are too tall above each other: two wide.
    menu.isOpen = false;
    menu.emit('open-state-changed', false);
    box.height = 320;
    menu.isOpen = true;
    menu.emit('open-state-changed', true);
    assert.equal(created[0].widths.at(-1), 2);
    menu.isOpen = false;
    settings.set('quick-settings-earbuds', false);
    assert.ok(created[0].destroyed);
    assert.equal(area().children.length, 2, 'the tiles and the free room are left');
    settings.set('quick-settings-earbuds', true);
    quick.destroy();
    assert.ok(created[1].destroyed, 'gone with the quick settings');
});
