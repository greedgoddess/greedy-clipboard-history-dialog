// passwordManagerSwitch.test.mjs — tests of the switch itself, with
// stand-ins for GNOME Shell: what the second shortcut press and the buttons
// start (a command, a keyboard shortcut), when the panel closes, and placing
// the window a target opens.
// Run: node --import ./tests/js/register.mjs --test tests/js/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const customAddins = await import('../../feature/customAddins.js');
const {PasswordManagerSwitch, STATE_TIMEOUT_MS} = await import('../../feature/passwordManagerSwitch.js');
const {WindowIdentifier, LISTEN_SECONDS} = await import('../../feature/windowIdentifier.js');

function signals() {
    const handlers = new Map();
    let next = 1;
    return {
        handlers,
        connect(signal, handler) { handlers.set(next, [signal, handler]); return next++; },
        disconnect(id) { handlers.delete(id); },
        emit(signal, ...args) { [...handlers.values()].filter(([s]) => s === signal).forEach(([, h]) => h(this, ...args)); },
    };
}

function fakeSettings(values) {
    const bus = signals();
    const get = key => values[key];
    return {
        values, get_string: get, get_strv: key => values[key] ?? [], get_boolean: key => Boolean(values[key]),
        get_int64: key => values[key] ?? 0,
        set_strv(key, value) { values[key] = value; bus.emit(`changed::${key}`); },
        set_int64(key, value) { values[key] = value; bus.emit(`changed::${key}`); },
        reset(key) { delete values[key]; },
        connect: (signal, handler) => bus.connect(signal, handler), disconnect: id => bus.disconnect(id),
    };
}

function fakeWindow({wmClass = '', title = '', appId = null} = {}) {
    const bus = signals();
    const frame = {x: 0, y: 0, width: 400, height: 300};
    return Object.assign(bus, {
        frame, moves: [],
        get_wm_class: () => wmClass, get_wm_class_instance: () => wmClass.toLowerCase(), get_title: () => title,
        get_sandboxed_app_id: () => appId, get_gtk_application_id: () => appId,
        get_frame_rect: () => frame, get_monitor: () => 0,
        move_frame(user, x, y) { frame.x = x; frame.y = y; this.moves.push([x, y]); },
    });
}

function setup(addins, extra = {}) {
    globalThis.__spawned = [];
    globalThis.__stopped = [];
    globalThis.__outputs = {};
    globalThis.__keys = [];
    globalThis.__notifications.length = 0;
    globalThis.__programs = {'gnome-calculator': '/usr/bin/gnome-calculator', gdbus: '/usr/bin/gdbus',
        'earport-get': '/usr/bin/earport-get', 'earport-set': '/usr/bin/earport-set'};
    globalThis.__runTimers();    // Nothing left over from an earlier test
    const display = signals();
    globalThis.global = {get_pointer: () => [400, 800], display, stage: {}};
    const menu = {
        isOpen: true, closed: 0, toggled: 0,
        close() { this.isOpen = false; this.closed += 1; },
        toggle() { this.toggled += 1; },
        box: {get_transformed_position: () => [412, 390], get_transformed_size: () => [345, 410]},
    };
    const settings = fakeSettings({
        'password-managers': [],
        'custom-addins': addins.map(addin => JSON.stringify({id: 'custom-1', enabled: true, ...addin})),
        'shortcut-password-manager': 'custom-1',
        ...extra,
    });
    const sw = new PasswordManagerSwitch(menu, settings, {customAddins});
    return {sw, menu, settings, display, press: () => globalThis.__keybindings['toggle-shortcut']()};
}
const settle = () => new Promise(resolve => setTimeout(resolve, 0));

test('second shortcut press runs the command of the chosen add-in and closes the panel', async () => {
    const {sw, menu, press} = setup([{name: 'Calculator', command: 'gnome-calculator --mode basic'}]);
    press();
    await settle();
    assert.deepEqual(globalThis.__spawned, [['gnome-calculator', '--mode', 'basic']]);
    assert.equal(menu.closed, 1);
    sw.destroy();
});

test('panel closed: the shortcut opens the panel as the original does; nothing runs', async () => {
    const {sw, menu, press} = setup([{command: 'gnome-calculator'}]);
    menu.isOpen = false;
    press();
    await settle();
    assert.equal(menu.toggled, 1);
    assert.deepEqual(globalThis.__spawned, []);
    sw.destroy();
});

test('"keep the panel open": the command runs and the panel stays', async () => {
    const {sw, menu} = setup([{command: 'gdbus call --session', keepOpen: true}]);
    sw.open(sw.enabledProviders()[0]);
    await settle();
    assert.equal(globalThis.__spawned.length, 1);
    assert.equal(menu.closed, 0);
    sw.destroy();
});

test('a shortcut add-in presses its keys after the panel has closed: down in order, up in reverse', async () => {
    const {sw, menu, press} = setup([{name: 'Noise control', type: 'shortcut', shortcut: '<Super><Shift>n'}]);
    press();
    await settle();
    assert.equal(menu.closed, 1);
    assert.deepEqual(globalThis.__keys, [], 'not before the delay');
    assert.ok(Object.values(globalThis.__delays).at(-1) >= 0.25);
    globalThis.__runTimers();
    assert.deepEqual(globalThis.__keys, [[65515, 1], [65505, 1], [110, 1], [110, 0], [65505, 0], [65515, 0]]);
    assert.deepEqual(globalThis.__spawned, []);
    sw.destroy();
});

test('disabling before the keys are pressed cancels them', async () => {
    const {sw, press} = setup([{type: 'shortcut', shortcut: '<Super><Shift>n'}]);
    press();
    await settle();
    sw.destroy();
    globalThis.__runTimers();
    assert.deepEqual(globalThis.__keys, []);
});

test('an add-in that cannot run says why instead', async () => {
    const {sw, press} = setup([{name: 'Broken', command: 'missing-tool'}]);
    press();
    await settle();
    assert.deepEqual(globalThis.__spawned, []);
    assert.match(globalThis.__notifications[0].title, /Broken is not available/);
    assert.match(globalThis.__notifications[0].body, /missing-tool/);
    sw.destroy();
});

test('an unknown key name is reported, nothing is pressed', async () => {
    const {sw, press} = setup([{name: 'Odd', type: 'shortcut', shortcut: '<Super>Nonsense'}]);
    press();
    await settle();
    globalThis.__runTimers();
    assert.deepEqual(globalThis.__keys, []);
    assert.match(globalThis.__notifications[0].body, /Nonsense/);
    sw.destroy();
});

test('the window an add-in opens is placed where the panel was; other windows are left alone', async () => {
    const {sw, display, press} = setup([{command: 'gnome-calculator', window: 'calculator'}]);
    press();
    await settle();
    const other = fakeWindow({wmClass: 'firefox', title: 'Mozilla Firefox'});
    display.emit('window-created', other);
    other.emit('shown');
    assert.deepEqual(other.moves, []);
    const calculator = fakeWindow({wmClass: 'org.gnome.Calculator', title: 'Calculator'});
    display.emit('window-created', calculator);
    calculator.emit('shown');
    // Bottom-left corner on the panel's bottom-left corner (412, 800).
    assert.deepEqual(calculator.moves, [[412, 500]]);
    const later = fakeWindow({wmClass: 'org.gnome.Calculator', title: 'Calculator'});
    display.emit('window-created', later);
    assert.equal(later.handlers.size, 0, 'no longer waiting after the first match');
    sw.destroy();
});

test('an add-in without a window entry waits for no window', async () => {
    const {sw, display, press} = setup([{command: 'gdbus call --session'}]);
    press();
    await settle();
    assert.equal(display.handlers.size, 0);
    sw.destroy();
});

const anc = {name: 'Noise control', command: 'earport-set toggle', keepOpen: true, stateCommand: 'earport-get mode',
    states: [{match: "'anc'", icon: 'headphones-on', command: 'earport-set off'},
        {match: "'off'", icon: 'headphones-off', command: 'earport-set anc'}]};

test('state: the state command is run and its output picks the state', async () => {
    const {sw} = setup([anc]);
    const [target] = sw.enabledProviders();
    globalThis.__outputs = {'earport-get': "(<'anc'>,)"};
    assert.equal((await sw.stateOf(target)).icon, 'headphones-on');
    globalThis.__outputs = {'earport-get': "(<'off'>,)"};
    assert.equal((await sw.stateOf(target)).icon, 'headphones-off');
    globalThis.__outputs = {'earport-get': "(<'adaptive'>,)"};
    assert.equal(await sw.stateOf(target), null, 'a state that is not listed');
    assert.deepEqual(globalThis.__notifications, [], 'an unlisted state is no error');
    assert.deepEqual(globalThis.__spawned, [], 'reading the state starts nothing else');
    sw.destroy();
});

test('state: starting the add-in runs the command of the state it is in', async () => {
    const {sw, menu} = setup([anc]);
    globalThis.__outputs = {'earport-get': "(<'anc'>,)"};
    await sw.open(sw.enabledProviders()[0]);
    assert.deepEqual(globalThis.__spawned, [['earport-set', 'off']]);
    assert.equal(menu.closed, 0, 'kept open, as the add-in asks');
    globalThis.__outputs = {'earport-get': "(<'transparency'>,)"};
    await sw.open(sw.enabledProviders()[0]);
    assert.deepEqual(globalThis.__spawned.at(-1), ['earport-set', 'toggle'], "unknown state: the add-in's own command");
    sw.destroy();
});

test('state: a command that does not answer is stopped after the time limit, with one error notification', async () => {
    const {sw} = setup([anc]);
    const [target] = sw.enabledProviders();
    globalThis.__outputs = {'earport-get': {hangs: true}};
    const pending = sw.stateOf(target);
    await settle();
    assert.equal(Object.values(globalThis.__delays).at(-1), STATE_TIMEOUT_MS / 1000);
    assert.deepEqual(globalThis.__stopped, [], 'not stopped before the time is up');
    globalThis.__runTimers();
    assert.equal(await pending, null);
    assert.deepEqual(globalThis.__stopped, [['earport-get', 'mode']]);
    assert.equal(globalThis.__notifications.length, 1);
    assert.equal(globalThis.__notifications[0].error, true, 'a GNOME error notification');
    assert.match(globalThis.__notifications[0].title, /Noise control: state not available/);
    assert.match(globalThis.__notifications[0].body, /did not answer within 2 seconds/);

    const again = sw.stateOf(target);
    await settle();
    globalThis.__runTimers();
    await again;
    assert.equal(globalThis.__notifications.length, 1, 'told once, not at every opening');

    globalThis.__outputs = {'earport-get': "(<'anc'>,)"};
    assert.equal((await sw.stateOf(target)).icon, 'headphones-on');
    globalThis.__outputs = {'earport-get': {hangs: true}};
    const third = sw.stateOf(target);
    await settle();
    globalThis.__runTimers();
    await third;
    assert.equal(globalThis.__notifications.length, 2, 'told again after it had worked in between');
    sw.destroy();
});

test('state: a failing or missing state command is reported, and the add-in still starts', async () => {
    const {sw} = setup([anc]);
    globalThis.__outputs = {'earport-get': {fails: true}};
    await sw.open(sw.enabledProviders()[0]);
    assert.match(globalThis.__notifications[0].body, /state command failed/);
    assert.deepEqual(globalThis.__spawned, [['earport-set', 'toggle']]);
    sw.destroy();

    const second = setup([{...anc, name: 'Other'}]);
    globalThis.__outputs = {'earport-get': {cannotStart: true}};
    assert.equal(await second.sw.stateOf(second.sw.enabledProviders()[0]), null);
    assert.match(globalThis.__notifications[0].body, /could not be started/);
    second.sw.destroy();
});

test('state: disabling while a state command runs leaves no timer and no notification', async () => {
    const {sw} = setup([anc]);
    globalThis.__outputs = {'earport-get': {hangs: true}};
    const pending = sw.stateOf(sw.enabledProviders()[0]);
    await settle();
    sw.destroy();
    assert.equal(globalThis.__runTimers(), 0, 'the time limit was removed');
    globalThis.__stopped.length = 0;
    assert.deepEqual(globalThis.__notifications, []);
    void pending;
});

test('diagnostics: with the setting on, state reads and runs are logged; off, nothing is', async () => {
    const lines = [];
    const original = console.log;
    console.log = line => lines.push(line);
    try {
        const {sw, settings} = setup([anc]);
        globalThis.__outputs = {'earport-get': "(<'anc'>,)"};
        await sw.open(sw.enabledProviders()[0]);
        assert.deepEqual(lines, []);
        settings.values['addin-diagnostics'] = true;
        await sw.open(sw.enabledProviders()[0]);
        assert.match(lines[0], /^add-in: "Noise control": state command printed "\(<'anc'>,\)"; matched state 1/);
        assert.match(lines[1], /^add-in: "Noise control": running \["earport-set","off"\]/);
        sw.destroy();
    } finally {
        console.log = original;
    }
});

test('state: targets without states are not asked', async () => {
    const {sw} = setup([{command: 'gnome-calculator'}]);
    assert.equal(await sw.stateOf(sw.enabledProviders()[0]), null);
    assert.equal(await sw.stateOf({id: '1password', name: '1Password'}), null);
    sw.destroy();
});

test('without the custom add-ins installed, their entries are ignored', () => {
    const {sw, settings, menu} = setup([{command: 'gnome-calculator'}]);
    sw.destroy();
    const plain = new PasswordManagerSwitch(menu, settings);
    assert.deepEqual(plain.enabledProviders(), []);
    plain.destroy();
});

test('window identifier: listens only when asked, notes opened and focused windows, stops by itself', () => {
    const display = signals();
    globalThis.global = {display};
    globalThis.__now = 5000;
    const settings = fakeSettings({});
    const identifier = new WindowIdentifier(settings);
    assert.equal(display.handlers.size, 0, 'not listening until asked');

    settings.set_int64('identify-windows-request', 4000);
    assert.equal(display.handlers.size, 0, 'an old request is ignored');

    settings.set_int64('identify-windows-request', 5000);
    assert.equal(display.handlers.size, 2);
    const opened = fakeWindow({wmClass: 'org.gnome.Calculator', title: 'Calculator'});
    display.emit('window-created', opened);
    opened.emit('shown');
    display.focus_window = fakeWindow({wmClass: 'firefox', title: 'Mozilla Firefox', appId: 'org.mozilla.firefox'});
    display.emit('notify::focus-window');
    const noted = settings.values['identified-windows'].map(text => JSON.parse(text));
    assert.deepEqual(noted.map(w => [w.wmClass, w.appId, w.how]),
        [['firefox', 'org.mozilla.firefox', 'focused'], ['org.gnome.Calculator', '', 'opened']]);

    assert.equal(Object.values(globalThis.__delays).at(-1), LISTEN_SECONDS);
    globalThis.__runTimers();
    assert.equal(display.handlers.size, 0, 'stopped after the time is up');
    assert.equal(settings.values['identify-windows-request'], 0);

    identifier.destroy();
    assert.equal(settings.values['identified-windows'], undefined, 'the list does not outlive the session');
});
