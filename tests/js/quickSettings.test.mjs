// Unit tests for the quick settings beside the panel (feature/quickSettings.js),
// with stand-ins for GNOME Shell and for the controls.
// Run: node --import ./tests/js/register.mjs --test tests/js/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

import St from 'gi://St';
import Clutter from 'gi://Clutter';

globalThis.global ??= {};
globalThis.global.stage ??= {grab: () => ({dismiss() {}})};

const {QuickSettings, cardOnLeft, predictArrowSide, tileColumns, groupHeight, verticalBox, valueAt, clamp, inColumns, tilesPerColumn,
    SLIDER_FALLBACK_HEIGHT, SLIDER_STEP, SLIDER_WIDTH, TILE_SIZE, ROW_GAP}
    = await import('../../feature/quickSettings.js');
const {LargeSpacing} = await import('../../feature/largeSpacing.js');
const {shownIn} = await import('../../feature/addinIcons.js');

const tick = () => new Promise(resolve => setTimeout(resolve, 0));

function fakeSettings(values) {
    return {
        values, handlers: {},
        get_boolean: key => Boolean(values[key]),
        get_int: key => values[key],
        get_strv: key => values[key] ?? [],
        set_boolean(key, value) { this.set(key, value); },
        connect(signal, handler) { (this.handlers[signal] ??= []).push(handler); return 1; },
        disconnect() {},
        set(key, value) { values[key] = value; (this.handlers[`changed::${key}`] ?? []).forEach(h => h()); },
    };
}

function fakeMenu() {
    const box = new St.Actor({style_class: 'popup-menu-content'});
    const bin = new St.Bin();
    bin.set_child(box);
    const menu = new St.Actor();
    Object.assign(menu, {box, _boxPointer: {bin, _arrowSide: St.Side.TOP}, isOpen: false});
    menu.open = () => { menu.isOpen = true; menu.emit('open-state-changed', true); };
    menu.close = () => { menu.isOpen = false; menu.emit('open-state-changed', false); };
    return {menu, box, bin};
}

// Controls that remember what they were set to.
function fakeControls(overrides = {}) {
    const control = (value, available = true) => ({
        available, value, sets: [],
        set(next) { this.sets.push(next); this.value = next; },
        destroy() { this.destroyed = true; },
    });
    const controls = {
        sliders: [
            {id: 'brightness', name: 'Brightness', icon: 'b', control: control(0.5)},
            {id: 'volume', name: 'Volume', icon: 'v', control: control(0.25)},
        ],
        switches: [
            {id: 'wifi', name: 'Wi-Fi', icon: 'w', control: control(true)},
            {id: 'bluetooth', name: 'Bluetooth', icon: 'bt', control: control(false)},
            {id: 'keyboard', name: 'Keyboard backlight', icon: 'k', control: control(null, false)},
        ],
        ...overrides,
    };
    return {controls, create: onChange => { controls.onChange = onChange; return controls; }};
}

// The tile area beside the sliders: its rows of tiles, and what is under them.
const rowsOf = card => card.children[1].children[0].children.map(row => row.children);
const names = rows => rows.map(row => row.map(tile => tile.accessible_name));
const SLIDER_HEIGHT = SLIDER_FALLBACK_HEIGHT;    // The stand-ins have no layout: the fallback height counts
const parts = bin => {
    const row = bin.get_child();
    const side = row.children.find(child => child.has_style_class_name('greedy-quick-side'));
    const box = row.children.find(child => child !== side);
    // shape: the card as drawn; card: the box of controls inside it.
    const shape = side.children.find(child => child.has_style_class_name('greedy-quick-card'));
    const handle = shape.children.find(child => child.has_style_class_name('greedy-quick-handle'));
    const card = shape.children.find(child => child.has_style_class_name('greedy-quick-content'));
    return {row, box, side, shape, handle, card};
};

test('values: a point on a slider, limits, columns of tiles', () => {
    assert.equal(valueAt(0, 200), 1, 'top');
    assert.equal(valueAt(200, 200), 0, 'bottom');
    assert.equal(valueAt(50, 200), 0.75);
    assert.equal(valueAt(-30, 200), 1, 'above the slider');
    assert.equal(valueAt(500, 200), 0, 'below the slider');
    assert.equal(valueAt(10, 0), 0, 'no height yet');
    assert.equal(clamp(NaN), 0);
    assert.equal(clamp(1.4), 1);
    assert.deepEqual(inColumns([1, 2, 3, 4, 5, 6, 7], 3), [[1, 2, 3], [4, 5, 6], [7]]);
    assert.deepEqual(inColumns([]), []);
    assert.equal(tilesPerColumn(472), 7, 'a card as tall as Large spacing\'s panel');
    assert.equal(tilesPerColumn(0), 7, 'height not known yet: that panel\'s');
    assert.equal(tilesPerColumn(200), 3);
    assert.equal(tilesPerColumn(30), 1, 'never none');
    assert.equal(SLIDER_WIDTH, TILE_SIZE, 'sliders are as wide as tiles');
});

test('off: the popup is left as it is', () => {
    const {menu, box, bin} = fakeMenu();
    const quick = new QuickSettings(menu, fakeSettings({'quick-settings': false}), 'css', {createControls: fakeControls().create});
    assert.equal(bin.get_child(), box);
    assert.equal(quick.active, false);
    quick.destroy();
});

test('on: the card sits to the right of the panel, inside the popup; off or destroyed puts the box back', async () => {
    const {menu, box, bin} = fakeMenu();
    const settings = fakeSettings({'quick-settings': true});
    const {controls, create} = fakeControls();
    const quick = new QuickSettings(menu, settings, 'css', {createControls: create});
    await tick();
    const {row, side, card} = parts(bin);
    assert.ok(row.has_style_class_name('greedy-quick-row'));
    assert.deepEqual(row.children, [box, side], 'the panel\'s box and, lying on it in the layout, the card');
    assert.equal(card.children.length, 2, 'the column of sliders and the tile area');
    assert.equal(card.children[1].y_align, Clutter.ActorAlign.END, 'the tiles sit at the bottom of the card');
    assert.deepEqual(names(rowsOf(card)), [['Wi-Fi'], ['Bluetooth']], 'the switches this computer has, one to a row');
    assert.equal(card.children[0].children.length, 2, 'brightness above volume');
    assert.equal(side.y_expand, true, 'as tall as the panel');
    assert.ok(globalThis.__theme.loaded.includes('css'));

    settings.set('quick-settings', false);
    assert.equal(bin.get_child(), box, 'switched off: the box is the popup\'s child again');
    assert.equal(box.get_parent(), bin);
    assert.ok(controls.sliders[0].control.destroyed, 'and the controls stop listening');

    settings.set('quick-settings', true);
    await tick();
    assert.notEqual(bin.get_child(), box);
    quick.destroy();
    assert.equal(bin.get_child(), box, 'destroyed: the same');
    assert.ok(!globalThis.__theme.loaded.includes('css'));
});

test('the popup is only rebuilt while the panel is closed', async () => {
    const {menu, box, bin} = fakeMenu();
    const settings = fakeSettings({'quick-settings': false});
    const quick = new QuickSettings(menu, settings, 'css', {createControls: fakeControls().create});
    menu.open();
    settings.set('quick-settings', true);
    assert.equal(bin.get_child(), box, 'not while it is open');
    menu.close();
    await tick();
    assert.notEqual(bin.get_child(), box, 'once it has closed');
    quick.destroy();
});

test('controls: values shown, missing hardware left out, changes passed on', async () => {
    const {menu, bin} = fakeMenu();
    const {controls, create} = fakeControls();
    const quick = new QuickSettings(menu, fakeSettings({'quick-settings': true}), 'css', {createControls: create});
    await tick();
    const {card} = parts(bin);
    const [sliderColumn] = card.children;
    const [brightness, volume] = sliderColumn.children;
    const [[wifi], [bluetooth]] = rowsOf(card);
    const keyboard = {visible: names(rowsOf(card)).flat().includes('Keyboard backlight')};
    const fill = brightness.children[0];
    assert.equal(fill.clip[3], Math.round(0.5 * SLIDER_HEIGHT), 'the fill shows the value');
    assert.equal(volume.children[0].clip[3], Math.round(0.25 * SLIDER_HEIGHT));
    assert.ok(wifi.has_style_class_name('greedy-quick-on'));
    assert.ok(!bluetooth.has_style_class_name('greedy-quick-on'));
    assert.equal(keyboard.visible, false, 'no keyboard backlight on this computer');

    // A press three quarters up the slider.
    brightness.height = SLIDER_HEIGHT;
    brightness.stageY = 100;
    const at = y => ({get_coords: () => [0, y], type: () => Clutter.EventType.BUTTON_PRESS});
    brightness.emit('button-press-event', at(100 + SLIDER_HEIGHT / 4));
    assert.deepEqual(controls.sliders[0].control.sets, [0.75]);
    brightness.emit('motion-event', at(100 + SLIDER_HEIGHT));
    assert.deepEqual(controls.sliders[0].control.sets, [0.75, 0], 'dragged to the bottom');
    assert.equal(fill.visible, false);
    // While dragging, a value reported from outside does not move the slider.
    controls.sliders[0].control.value = 0.9;
    controls.onChange();
    assert.equal(fill.clip[3], 0);
    brightness.emit('button-release-event', at(0));
    controls.onChange();
    assert.equal(fill.clip[3], Math.round(0.9 * SLIDER_HEIGHT), 'after letting go it does');
    assert.deepEqual(fill.clip, [0, SLIDER_HEIGHT - Math.round(0.9 * SLIDER_HEIGHT), SLIDER_WIDTH, Math.round(0.9 * SLIDER_HEIGHT)],
        'shown from the bottom up; the fill itself keeps its size');
    // Laid out, the fill is that share of the size it is drawn at, not of
    // the smallest height the slider reports before that.
    brightness.height = 100;
    brightness.allocated = [48, 300];
    brightness.emit('notify::allocation');
    assert.deepEqual(fill.clip, [0, 30, 48, 270]);
    volume.emit('motion-event', at(0));
    assert.deepEqual(controls.sliders[1].control.sets, [], 'moving over a slider without pressing changes nothing');
    volume.emit('scroll-event', {get_scroll_direction: () => Clutter.ScrollDirection.UP});
    assert.deepEqual(controls.sliders[1].control.sets, [0.25 + SLIDER_STEP]);

    bluetooth.emit('clicked');
    assert.deepEqual(controls.switches[1].control.sets, [true]);
    assert.ok(bluetooth.has_style_class_name('greedy-quick-on'), 'shown at once');
    wifi.emit('clicked');
    assert.deepEqual(controls.switches[0].control.sets, [false]);
    // A switch marked to stay is greyed out while it has nothing to act on.
    const keyboardEntry = controls.switches[2];
    keyboardEntry.staysWhenUnavailable = true;
    controls.onChange();
    const stayed = rowsOf(card).flat().find(tile => tile.accessible_name === 'Keyboard backlight');
    assert.ok(stayed.has_style_class_name('greedy-quick-unavailable'));
    assert.equal(stayed.reactive, false, 'and cannot be pressed');
    assert.deepEqual(names(rowsOf(card)), [['Wi-Fi'], ['Bluetooth'], ['Keyboard backlight']]);
    keyboardEntry.control.available = true;
    keyboardEntry.control.value = true;
    controls.onChange();
    assert.ok(!stayed.has_style_class_name('greedy-quick-unavailable') && stayed.reactive);
    assert.ok(stayed.has_style_class_name('greedy-quick-on'));
    // A switch that changes the window in use closes the panel, then acts.
    menu.open();
    controls.switches[0].closesPanel = true;
    const order = [];
    menu.close = () => { order.push('close'); menu.isOpen = false; };
    controls.switches[0].control.set = value => order.push(`set ${value}`);
    wifi.emit('clicked');
    assert.deepEqual(order, ['close', 'set true']);
    quick.destroy();
});

test('folding away: only the handle shows, and the choice is kept in the settings', async () => {
    const {menu, bin} = fakeMenu();
    const settings = fakeSettings({'quick-settings': true, 'quick-settings-collapsed': true});
    const quick = new QuickSettings(menu, settings, 'css', {createControls: fakeControls().create});
    await tick();
    const {shape, handle, card} = parts(bin);
    assert.equal(card.visible, false, 'starts folded, as it was left');
    assert.ok(shape.has_style_class_name('greedy-quick-collapsed'));
    assert.deepEqual(shape.children, [card, handle], 'the handle is part of the card');
    assert.equal(handle.child.icon_name, 'pan-end-symbolic');
    handle.emit('clicked');
    assert.equal(settings.values['quick-settings-collapsed'], false);
    assert.equal(card.visible, true);
    assert.equal(handle.child.icon_name, 'pan-start-symbolic');
    handle.emit('clicked');
    assert.equal(settings.values['quick-settings-collapsed'], true);
    assert.equal(card.visible, false);
    quick.destroy();
});

test('the card goes beside the panel: right if it fits on the screen, otherwise left; the handle is outermost', async () => {
    const workArea = {x: 0, width: 1920};
    assert.equal(cardOnLeft({x: 400, width: 345}, 200, workArea), false, 'room on the right');
    assert.equal(cardOnLeft({x: 1500, width: 345}, 200, workArea), true, 'none on the right, room on the left');
    assert.equal(cardOnLeft({x: 100, width: 1800}, 200, workArea), false, 'room on neither side: the right');

    const {menu, box, bin} = fakeMenu();
    box.get_theme_node = () => ({get_background_color: () => ({red: 40, green: 40, blue: 44})});
    Object.assign(box, {stageX: 400, width: 345});
    const settings = fakeSettings({'quick-settings': true, 'glass-look': true, 'large-spacing': true, 'glass-transparency': 30});
    const quick = new QuickSettings(menu, settings, 'css', {createControls: fakeControls().create});
    await tick();
    const {row, side, shape, card, handle} = parts(bin);
    side.get_preferred_width = () => [200, 200];
    assert.deepEqual(row.children, [box, side], 'the card lies on the box in the layout: it takes no room');
    menu.open();
    assert.equal(side.translation_x, 345 + ROW_GAP, 'drawn to the right of the panel');
    assert.deepEqual(shape.children, [card, handle], 'the handle is outermost');
    assert.equal(handle.child.icon_name, 'pan-start-symbolic', 'folds towards the panel');
    assert.equal(shape.style, 'background-color: rgba(40, 40, 44, 0.7);', 'the panel\'s background, see-through with the glass look');
    assert.equal(side.opacity, 0, 'unseen until the panel is in its place');
    globalThis.__runTimers();
    assert.equal(side.opacity, 255, 'then it folds out');
    menu.close();

    // The panel near the right edge: no room for the card on its right.
    settings.set('glass-look', false);
    box.stageX = 1500;
    menu.open();
    globalThis.__runTimers();
    assert.equal(side.translation_x, -(200 + ROW_GAP), 'drawn to the left of the panel; the panel has not moved');
    assert.deepEqual(row.children, [box, side]);
    assert.deepEqual(shape.children, [handle, card], 'and the handle is on its left edge');
    assert.deepEqual(side.pivot, [1, 0.5], 'folding out from the panel\'s edge');
    assert.equal(handle.child.icon_name, 'pan-end-symbolic');
    assert.equal(shape.style, 'background-color: rgba(40, 40, 44, 1);');
    // Folded away it would fit on the right, but it stays where it will
    // unfold: the side is chosen for the unfolded card.
    side.get_preferred_width = () => [card.visible ? 200 : 30, card.visible ? 200 : 30];
    handle.emit('clicked');
    assert.equal(settings.values['quick-settings-collapsed'], true);
    assert.equal(card.visible, false);
    assert.equal(side.translation_x, -(30 + ROW_GAP), 'folded: just left of the panel, on the same side');
    assert.equal(handle.child.icon_name, 'pan-start-symbolic', 'folded on the left: the arrow points away from the panel');
    menu.close();
    menu.open();
    globalThis.__runTimers();
    assert.equal(side.translation_x, -(30 + ROW_GAP), 'opened folded: on the left from the start');
    handle.emit('clicked');
    assert.equal(side.translation_x, -(200 + ROW_GAP), 'unfolding does not change sides');
    quick.destroy();
    assert.equal(bin.get_child(), box);
});

test('custom add-ins: each is a tile in the card, a button in Large spacing, or shown nowhere', async () => {
    const place = {};    // Where each add-in says it is shown; the button row if it does not say
    const addin = n => ({id: `custom-${n}`, name: `Add-in ${n}`, custom: true, desktopIds: [], iconName: `icon-${n}`,
        hasStates: n === 1, windowName: '', get place() { return place[n]; }});
    const providers = [{id: '1password', name: '1Password', windowName: '', desktopIds: [], iconName: 'pm'}, addin(1), addin(2), addin(3), addin(4)];
    const opened = [];
    const targets = {
        enabledProviders: () => providers, isRunning: async () => null,
        stateOf: async provider => (provider.id === 'custom-1' ? {icon: 'state-on', accent: true} : null),
        open: async provider => { opened.push(provider.id); },
    };
    const {menu, bin} = fakeMenu();
    const settings = fakeSettings({'quick-settings': true});
    const quick = new QuickSettings(menu, settings, 'css', {targets: () => targets, createControls: fakeControls().create});
    await tick();
    const {card} = parts(bin);
    assert.deepEqual(names(rowsOf(card)), [['Wi-Fi'], ['Bluetooth']], 'none says quick settings: no add-in tiles');

    Object.assign(place, {1: 'quick', 2: 'quick', 3: 'quick', 4: 'quick'});
    settings.set('custom-addins', []);    // The add-ins changed
    assert.deepEqual(names(rowsOf(card)),
        [['Wi-Fi'], ['Bluetooth'], ['Add-in 1'], ['Add-in 2'], ['Add-in 3'], ['Add-in 4']],
        'the add-ins only, after the switches, in one column while it fits');
    menu.box.height = 200;    // A short panel: two tiles wide
    menu.open();
    await tick();
    const rows = rowsOf(card);
    assert.deepEqual(names(rows), [['Wi-Fi', 'Bluetooth'], ['Add-in 1', 'Add-in 2'], ['Add-in 3', 'Add-in 4']],
        'wider when one column would be too tall');
    assert.ok(card.children[1].children[0].children.every(row => row.x_align === Clutter.ActorAlign.START),
        'rows start at the left: a row that is not full stays on the grid');
    assert.equal(rows[1][0].child.gicon.name, 'state-on', 'the icon of the state it is in');
    assert.equal(rows[1][1].child.gicon.name, 'icon-2');
    rows[2][1].emit('clicked');
    assert.deepEqual(opened, ['custom-4']);
    // One each way: only the one that says so is a tile.
    Object.assign(place, {1: 'row', 2: 'quick', 3: 'none', 4: undefined});
    menu.close();
    settings.set('custom-addins', []);
    assert.deepEqual(names(rowsOf(card)).flat(), ['Wi-Fi', 'Bluetooth', 'Add-in 2']);
    quick.destroy();

    const pm = {id: '1password'};
    assert.deepEqual([shownIn(pm, 'row', true), shownIn(pm, 'quick', true)], [true, false], 'password managers: the row');
    assert.deepEqual([shownIn(addin(2), 'row', true), shownIn(addin(2), 'quick', true)], [false, true]);
    assert.deepEqual([shownIn(addin(2), 'row', false), shownIn(addin(2), 'quick', false)], [true, false],
        'no quick settings: its add-ins are buttons in the row, not gone');
    assert.deepEqual([shownIn(addin(3), 'row', true), shownIn(addin(3), 'quick', true)], [false, false], 'nowhere');

    // Large spacing leaves them out of its row while they are shown here.
    const rowNames = values => {
        const items = ['Extension Settings…', 'Clear (except pinned)'].map(text => {
            const entry = new St.Actor({label: {text}});
            entry.activate = () => {};
            return entry;
        });
        const box = new St.Actor();
        items.forEach(item => box.add_child(item));
        const panel = new St.Actor();
        Object.assign(panel, {box, actor: new St.Actor(), isOpen: false});
        const mode = new LargeSpacing(panel, fakeSettings({'large-spacing': true, ...values}), 'css', () => targets);
        const row = box.children.find(child => child.children?.[0]?.has_style_class_name('greedy-spacing-buttons'));
        const result = row.children[0].children.map(button => button.accessible_name);
        mode.destroy();
        return result;
    };
    assert.deepEqual(rowNames({'quick-settings': true}),
        ['1Password', 'Add-in 1', 'Add-in 4', 'Extension Settings', 'Clear (except pinned)'],
        'the row: those that say so or say nothing');
    assert.equal(rowNames({'quick-settings': false}).length, 6,
        'quick settings off: its add-in is a button too; the one shown nowhere stays out');
});

test('columns stack with "orientation", as GNOME Shell 51 needs', () => {
    const column = verticalBox('greedy-quick-column');
    assert.equal(column.orientation, Clutter.Orientation.VERTICAL);
    assert.ok(!('vertical' in column), 'the removed property is not used');
    assert.throws(() => new St.BoxLayout({vertical: true}), /No property vertical/, 'the stand-in refuses it like the real one');
});

test('the card\'s side is chosen for where the panel is going to be, before it is drawn', async () => {
    const workArea = {x: 0, width: 1920};
    const at = x => ({x1: x, x2: x + 1});
    assert.equal(predictArrowSide(St.Side.LEFT, at(400), 345, workArea), St.Side.LEFT, 'room on the right');
    assert.equal(predictArrowSide(St.Side.LEFT, at(1700), 345, workArea), St.Side.RIGHT, 'no room on the right, room on the left');
    assert.equal(predictArrowSide(St.Side.LEFT, at(300), 1800, workArea), St.Side.LEFT, 'fits on neither side: stays');
    assert.equal(predictArrowSide(St.Side.RIGHT, at(200), 345, workArea), St.Side.LEFT);
    assert.equal(predictArrowSide(St.Side.TOP, at(1900), 345, workArea), St.Side.TOP, 'under the top bar: as it is');

    const open = async pointerX => {
        const {menu, box, bin} = fakeMenu();
        const source = new St.Actor();
        Object.assign(source, {stageX: pointerX, width: 1});
        box.width = 345;
        box.stageX = 0;    // Where it was last: not what counts
        Object.assign(menu._boxPointer, {_sourceActor: source, _userArrowSide: St.Side.LEFT, _arrowSide: St.Side.LEFT,
            get_preferred_width: () => [345, 345]});
        const quick = new QuickSettings(menu, fakeSettings({'quick-settings': true}), 'css', {createControls: fakeControls().create});
        await tick();
        const {side} = parts(bin);
        side.get_preferred_width = () => [200, 200];
        menu.open();
        const shift = side.translation_x;
        quick.destroy();
        return shift;
    };
    assert.equal(await open(400), 345 + ROW_GAP, 'panel right of the pointer, card right of the panel');
    assert.equal(await open(1500), -(200 + ROW_GAP),
        'near the edge the panel still fits right of the pointer; only the card goes left');
    assert.equal(await open(1700), 345 + ROW_GAP,
        'the panel itself goes left of the pointer, which leaves room for the card on its right');
    assert.equal(await open(1900), -(200 + ROW_GAP), 'right at the edge: no room on the panel\'s right');
});

test('the tile area is as narrow as holds everything in the card\'s height', () => {
    assert.equal(tileColumns(3), 1, 'three switches');
    assert.equal(tileColumns(7), 1, 'seven tiles fill one column of Large spacing\'s panel');
    assert.equal(tileColumns(8), 2);
    assert.equal(tileColumns(0, 4), 1, 'the earbuds group alone, one tile wide');
    assert.equal(tileColumns(3, 4), 2, 'switches and the group: too tall for one column');
    assert.equal(tileColumns(4, 4), 2, 'one add-in more fills the second row: still two wide, not three');
    assert.equal(tileColumns(3, 4, 900), 1, 'a tall panel takes them above each other');
    assert.equal(tileColumns(40, 4), 4, 'never wider than four');
    assert.ok(groupHeight(2, 4) < groupHeight(1, 4), 'two wide, the group is shorter');
    assert.equal(groupHeight(2, 0), groupHeight(3, 0), 'no modes: just the two levels side by side');
});
