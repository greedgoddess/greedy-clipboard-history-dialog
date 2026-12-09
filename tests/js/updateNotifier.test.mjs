// updateNotifier.test.mjs — unit tests of feature/updateNotifier.js, with
// stand-ins for GLib timers, Soup requests and GNOME notifications.
// Run: node --import ./tests/js/register.mjs --test tests/js/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const {UpdateNotifier, isNewerVersion, resetLoginForTests} = await import('../../feature/updateNotifier.js');

const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const COMMIT = 'a'.repeat(40);

function fakeSettings(values) {
    const handlers = [];
    return {
        values,
        get_boolean: key => values[key], get_int64: key => values[key] ?? 0, get_string: key => values[key] ?? '',
        set_int64: (key, value) => { values[key] = value; }, set_string: (key, value) => { values[key] = value; },
        connect: (signal, handler) => handlers.push(handler), disconnect() {},
        toggle(on) { values['update-notifications'] = on; handlers.forEach(h => h()); },
    };
}

function setup({developer = true, enabled = true} = {}) {
    globalThis.__now = 1_000_000;
    globalThis.__notifications.length = 0;
    globalThis.__pending.length = 0;
    globalThis.__runTimers();
    globalThis.__buildInfo = {upstream_version: 3, feature_commit: COMMIT, project_version: '1.8.0'};
    resetLoginForTests();
    const settings = fakeSettings({'update-notifications': enabled, 'developer-mode': developer,
        'checkout-path': '/home/user/repo'});
    const notifier = new UpdateNotifier({uuid: 'test', path: '/ext'}, settings);
    return {settings, notifier};
}
const tested = version => [{version, shell_versions: ['51']}];

test('off: no check is scheduled and no request is made', () => {
    const {notifier} = setup({enabled: false});
    assert.equal(globalThis.__runTimers(), 0);
    assert.equal(globalThis.__pending.length, 0);
    notifier.destroy();
});

test('developer machine: a new untested release is notified once', async () => {
    const {notifier} = setup();
    globalThis.__runTimers();
    globalThis.__answer('tested-releases', tested(3)); await tick();
    globalThis.__answer('extension-info', {shell_version_map: {51: {version: 4}}}); await tick();
    assert.equal(globalThis.__notifications.length, 1);
    assert.match(globalThis.__notifications[0].title, /release 4/);

    globalThis.__now += 2 * 86400;
    globalThis.__runTimers();
    globalThis.__answer('tested-releases', tested(3)); await tick();
    globalThis.__answer('extension-info', {shell_version_map: {51: {version: 4}}}); await tick();
    assert.equal(globalThis.__notifications.length, 1, 'the same release is not notified again');
    notifier.destroy();
});

test('switching off during a check cancels it: no notification', async () => {
    const {settings, notifier} = setup();
    globalThis.__runTimers();
    globalThis.__answer('tested-releases', tested(3)); await tick();
    settings.toggle(false);
    globalThis.__answer('extension-info', {shell_version_map: {51: {version: 4}}}); await tick();
    assert.equal(globalThis.__notifications.length, 0);
    assert.equal(globalThis.__runTimers(), 0, 'no further check is scheduled');
    notifier.destroy();
});

test('switching on again after cancelling checks normally', async () => {
    const {settings, notifier} = setup();
    globalThis.__runTimers();
    settings.toggle(false);
    globalThis.__answer('tested-releases', tested(3)); await tick();
    settings.toggle(true);
    globalThis.__now += 86400;
    globalThis.__runTimers();
    globalThis.__answer('tested-releases', tested(3)); await tick();
    globalThis.__answer('extension-info', {shell_version_map: {51: {version: 4}}}); await tick();
    assert.equal(globalThis.__notifications.length, 1);
    notifier.destroy();
});

test('user machine: ten minutes after start, a newer release is stored, not notified', async () => {
    const {settings, notifier} = setup({developer: false});
    assert.deepEqual(globalThis.__timerDelays(), [600]);
    globalThis.__runTimers(); await tick();
    globalThis.__answer('releases/latest', {tag_name: 'v1.10.0'}); await tick();
    assert.equal(settings.values['update-available'], '1.10.0');
    assert.equal(settings.values['update-last-check'], 1_000_000);
    assert.equal(globalThis.__notifications.length, 0);
    notifier.destroy();
});

test('user machine: the installed release is the latest, nothing available', async () => {
    const {settings, notifier} = setup({developer: false});
    settings.values['update-available'] = '1.7.9';
    globalThis.__runTimers(); await tick();
    globalThis.__answer('releases/latest', {tag_name: 'v1.8.0'}); await tick();
    assert.equal(settings.values['update-available'], '');
    notifier.destroy();
});

test('user machine: once per login, also across disable and enable', async () => {
    const {settings, notifier} = setup({developer: false});
    globalThis.__runTimers(); await tick();
    globalThis.__answer('releases/latest', {tag_name: 'v1.8.0'}); await tick();
    notifier.destroy();
    const again = new UpdateNotifier({uuid: 'test', path: '/ext'}, settings);
    assert.equal(globalThis.__runTimers(), 0, 'no second check after the screen is unlocked');
    again.destroy();
});

test('user machine: a check cut short by the screen lock runs again after unlocking', async () => {
    const {settings, notifier} = setup({developer: false});
    globalThis.__runTimers(); await tick();
    notifier.destroy();
    globalThis.__answer('releases/latest', {tag_name: 'v1.9.0'}); await tick();
    assert.equal(settings.values['update-available'], undefined, 'the cancelled check stores nothing');
    const again = new UpdateNotifier({uuid: 'test', path: '/ext'}, settings);
    assert.deepEqual(globalThis.__timerDelays(), [600]);
    again.destroy();
});

test('user machine: an answer without a version is skipped', async () => {
    const {settings, notifier} = setup({developer: false});
    globalThis.__runTimers(); await tick();
    globalThis.__answer('releases/latest', {tag_name: 'latest'}); await tick();
    assert.equal(settings.values['update-available'], undefined);
    notifier.destroy();
});

test('version comparison is numeric and ignores a leading v', () => {
    assert.equal(isNewerVersion('1.10.0', '1.9.0'), true);
    assert.equal(isNewerVersion('v1.8.0', '1.8.0'), false);
    assert.equal(isNewerVersion('1.8.1', '1.8'), true);
    assert.equal(isNewerVersion('1.8.0', undefined), false);
    assert.equal(isNewerVersion('next', '1.0'), false);
});

test('unexpected answers are skipped, not notified', async () => {
    const {notifier} = setup();
    globalThis.__runTimers();
    globalThis.__answer('tested-releases', {not: 'a list'}); await tick(); await tick();
    assert.equal(globalThis.__notifications.length, 0);
    globalThis.__now += 86400;
    globalThis.__runTimers();
    globalThis.__answer('tested-releases', tested(3)); await tick();
    globalThis.__answer('extension-info', {shell_version_map: {51: {version: 'four'}}}); await tick();
    assert.equal(globalThis.__notifications.length, 0);
    notifier.destroy();
});

test('disabling the extension during a check: no notification, nothing scheduled', async () => {
    const {notifier} = setup();
    globalThis.__runTimers();
    globalThis.__answer('tested-releases', tested(3)); await tick();
    notifier.destroy();
    globalThis.__answer('extension-info', {shell_version_map: {51: {version: 4}}}); await tick();
    assert.equal(globalThis.__notifications.length, 0);
    assert.equal(globalThis.__runTimers(), 0);
});
