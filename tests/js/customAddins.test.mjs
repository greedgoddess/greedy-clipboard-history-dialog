// customAddins.test.mjs — unit tests of the custom add-ins: reading the
// entries, understanding shortcuts and commands, matching windows, the key
// presses for a shortcut, and the window identifier's list.
// Run: node --import ./tests/js/register.mjs --test tests/js/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const {parseAddins, serializeAddins, newAddin, parseShortcut, commandArgv, windowMatches, addinAvailability,
    asTarget, enabledAddinTargets, matchState, hasStates, MAX_STATES} = await import('../../feature/customAddins.js');
const {shortcutAction, shortcutSteps, windowInfo} = await import('../../feature/passwordManagerSwitch.js');
const {addIdentified} = await import('../../feature/windowIdentifier.js');

const entry = fields => JSON.stringify({id: 'custom-1', ...fields});

test('entries: fields get their types and defaults', () => {
    const [addin] = parseAddins([entry({name: ' Calculator ', enabled: true, command: 'gnome-calculator', keepOpen: 'yes'})]);
    assert.deepEqual(addin, {id: 'custom-1', name: 'Calculator', enabled: true, type: 'command',
        command: 'gnome-calculator', shortcut: '', icon: '', window: '', process: '', keepOpen: false,
        stateCommand: '', states: []});
});

test('entries: damaged, foreign and duplicate entries are skipped, the rest kept', () => {
    const addins = parseAddins(['{not json', '"text"', JSON.stringify({id: '1password'}), entry({name: 'A'}),
        entry({name: 'again'}), JSON.stringify({id: 'custom-2', type: 'unknown'})]);
    assert.deepEqual(addins.map(a => [a.id, a.name, a.type]), [['custom-1', 'A', 'command'], ['custom-2', 'Custom add-in', 'command']]);
});

test('entries: saved and read back unchanged; a new one gets a free ID', () => {
    const addins = parseAddins([entry({name: 'A', type: 'shortcut', shortcut: '<Super>n'}), JSON.stringify({id: 'custom-3'})]);
    assert.deepEqual(parseAddins(serializeAddins(addins)), addins);
    assert.equal(newAddin(addins).id, 'custom-4');
    assert.equal(newAddin(parseAddins([JSON.stringify({id: 'custom-2'})])).id, 'custom-3');
    assert.equal(newAddin([]).enabled, false, 'new add-ins start switched off');
});

test('shortcut: GNOME style and plus style, with aliases', () => {
    assert.deepEqual(parseShortcut('<Super><Shift>n'), {modifiers: ['Super_L', 'Shift_L'], key: 'n'});
    assert.deepEqual(parseShortcut('Super+Shift+N'), {modifiers: ['Super_L', 'Shift_L'], key: 'n'});
    assert.deepEqual(parseShortcut('<Control><Shift>space'), {modifiers: ['Control_L', 'Shift_L'], key: 'space'});
    assert.deepEqual(parseShortcut('Ctrl + Alt + Enter'), {modifiers: ['Control_L', 'Alt_L'], key: 'Return'});
    assert.deepEqual(parseShortcut('f5'), {modifiers: [], key: 'F5'});
    assert.deepEqual(parseShortcut('<Primary>XF86AudioPlay'), {modifiers: ['Control_L'], key: 'XF86AudioPlay'});
    assert.deepEqual(parseShortcut('<Ctrl><Control>a'), {modifiers: ['Control_L'], key: 'a'}, 'a modifier once');
});

test('shortcut: not a shortcut', () => {
    for (const text of ['', '   ', '<Super>', 'Super+', '<Hyper>n', 'Hyper+n', '<Super', 'two words'])
        assert.equal(parseShortcut(text), null, text);
});

test('shortcut: keys go down in order and up in reverse; an unknown key is named', () => {
    const values = {Super_L: 1, Shift_L: 2, n: 3};
    assert.deepEqual(shortcutSteps({modifiers: ['Super_L', 'Shift_L'], key: 'n'}, name => values[name]),
        {steps: [[1, true], [2, true], [3, true], [3, false], [2, false], [1, false]]});
    assert.deepEqual(shortcutSteps({modifiers: ['Super_L'], key: 'Nonsense'}, name => values[name]), {unknown: 'Nonsense'});
});

test('command: split like a shell, never run by one', () => {
    assert.deepEqual(commandArgv('gdbus call --session --dest io.example.App'), ['gdbus', 'call', '--session', '--dest', 'io.example.App']);
    assert.deepEqual(commandArgv(`notify-send "two words" 'and more'`), ['notify-send', 'two words', 'and more']);
    assert.equal(commandArgv(''), null);
    assert.equal(commandArgv('echo "unfinished'), null);
});

test('window match: class, instance, app ID or title contains the text; empty matches nothing', () => {
    const info = {wmClass: 'org.gnome.Calculator', wmInstance: 'gnome-calculator', appId: 'org.gnome.Calculator', title: 'Calculator'};
    assert.equal(windowMatches('calculator', info), true);
    assert.equal(windowMatches('ORG.GNOME.CALC', info), true);
    assert.equal(windowMatches('firefox', info), false);
    assert.equal(windowMatches('', info), false, 'an add-in without a window entry opens none');
    assert.equal(windowMatches('*', {wmClass: '', title: ''}), true, 'any window');
    assert.equal(windowMatches('x', {}), false);
});

test('window info: read defensively from a window', () => {
    const window = {get_wm_class: () => 'Foo', get_wm_class_instance: () => 'foo', get_sandboxed_app_id: () => null,
        get_gtk_application_id: () => 'org.example.Foo', get_title: () => 'Hello'};
    assert.deepEqual(windowInfo(window), {wmClass: 'Foo', wmInstance: 'foo', appId: 'org.example.Foo', title: 'Hello'});
    assert.deepEqual(windowInfo({}), {wmClass: '', wmInstance: '', appId: '', title: ''});
});

test('availability: a command needs its program, a shortcut needs to be understood', () => {
    globalThis.__programs = {gdbus: '/usr/bin/gdbus'};
    globalThis.__files = {'/opt/tool/run': true};
    const [command] = parseAddins([entry({command: 'gdbus call --session'})]);
    assert.deepEqual(addinAvailability(command), {available: true, argv: ['gdbus', 'call', '--session']});
    assert.equal(addinAvailability({...command, command: '/opt/tool/run now'}).available, true);
    assert.match(addinAvailability({...command, command: 'missing-tool'}).reason, /"missing-tool" was not found/);
    assert.match(addinAvailability({...command, command: ''}).reason, /No command/);
    const shortcut = {...command, type: 'shortcut', shortcut: '<Super><Shift>n'};
    assert.deepEqual(addinAvailability(shortcut).keys, {modifiers: ['Super_L', 'Shift_L'], key: 'n'});
    assert.match(addinAvailability({...shortcut, shortcut: '<Super>'}).reason, /not a keyboard shortcut/);
});

test('targets: only enabled add-ins; usable by the shortcut and the buttons', () => {
    const strings = [entry({name: 'Noise control', enabled: true, type: 'shortcut', shortcut: '<Super><Shift>n', icon: 'audio-headphones-symbolic'}),
        JSON.stringify({id: 'custom-2', name: 'Off', enabled: false})];
    const targets = enabledAddinTargets(strings);
    assert.deepEqual(targets.map(t => t.id), ['custom-1']);
    const [target] = targets;
    assert.equal(target.custom, true);
    assert.equal(`${target.name} ${target.windowName}`.trim(), 'Noise control');
    assert.equal(target.iconName, 'audio-headphones-symbolic');
    assert.equal(target.matchesWindow({wmClass: 'anything'}), false, 'no window entry');
    assert.equal(shortcutAction('custom-1', targets, true).provider, target);
    assert.equal(shortcutAction('custom-2', targets, true).action, 'toggle', 'switched off');
    assert.equal(asTarget(parseAddins([entry({window: 'calc'})])[0]).matchesWindow({title: 'Calculator'}), true);
    assert.equal(asTarget(parseAddins([entry({})])[0]).iconName, 'application-x-executable-symbolic');
});

test('window identifier: newest first, each window once, at most eight, never the preferences', () => {
    let list = [];
    list = addIdentified(list, {wmClass: 'A', appId: '', title: 'one'}, 'opened');
    const same = addIdentified(list, {wmClass: 'A', appId: '', title: 'one'}, 'focused');
    assert.equal(same, list, 'unchanged for a window already listed');
    list = addIdentified(list, {wmClass: 'B', appId: 'org.b', title: ''}, 'focused');
    assert.deepEqual(list.map(w => [w.wmClass, w.how]), [['B', 'focused'], ['A', 'opened']]);
    assert.equal(addIdentified(list, {wmClass: 'org.gnome.Shell.Extensions', appId: '', title: 'Preferences'}, 'focused'), list);
    assert.equal(addIdentified(list, {wmClass: '', appId: '', title: ''}, 'opened'), list);
    for (let i = 0; i < 12; i++)
        list = addIdentified(list, {wmClass: `W${i}`, appId: '', title: ''}, 'opened');
    assert.equal(list.length, 8);
    assert.equal(list[0].wmClass, 'W11');
});

const ancStates = [{match: "'anc'", icon: 'audio-headphones-symbolic', command: 'earport-set off', accent: true},
    {match: "'off'", icon: 'audio-volume-muted-symbolic', command: 'earport-set anc', accent: false}];

test('states: read with their fields, damaged ones tolerated, at most eight', () => {
    const [addin] = parseAddins([entry({stateCommand: ' earport-get ', states: [...ancStates, null, {match: 7}, 'text']})]);
    assert.equal(addin.stateCommand, 'earport-get');
    assert.deepEqual(addin.states.slice(0, 2), ancStates);
    assert.deepEqual(addin.states.slice(2), Array(3).fill({match: '', icon: '', command: '', accent: false}));
    assert.equal(parseAddins([entry({states: [{match: 'x', accent: 'yes'}]})])[0].states[0].accent, false, 'only true counts');
    const many = parseAddins([entry({states: Array(20).fill({match: 'x'})})])[0];
    assert.equal(many.states.length, MAX_STATES);
    assert.deepEqual(parseAddins([entry({states: 'no list'})])[0].states, []);
});

test('states: the first state whose text the output contains, without regard to case', () => {
    assert.equal(matchState(ancStates, "(<'anc'>,)\n"), ancStates[0]);
    assert.equal(matchState(ancStates, "(<'OFF'>,)"), ancStates[1]);
    assert.equal(matchState(ancStates, "(<'transparency'>,)"), null, 'an unknown state');
    assert.equal(matchState(ancStates, ''), null);
    assert.equal(matchState([{match: '', icon: 'x', command: ''}], 'anything'), null, 'a state without text never matches');
    assert.equal(matchState([{match: 'a', icon: '1'}, {match: 'anc', icon: '2'}], 'anc').icon, '1', 'the first match counts');
});

test('states: an add-in has states only with a readable state command and a state with text', () => {
    const [addin] = parseAddins([entry({stateCommand: 'earport-get', states: ancStates})]);
    assert.equal(hasStates(addin), true);
    assert.equal(asTarget(addin).hasStates, true);
    assert.equal(hasStates({...addin, stateCommand: ''}), false);
    assert.equal(hasStates({...addin, states: [{match: '', icon: 'x', command: ''}]}), false);
});

test("states: a state's own command runs instead of the add-in's", () => {
    globalThis.__programs = {'earport-set': '/usr/bin/earport-set', toggle: '/usr/bin/toggle'};
    const [addin] = parseAddins([entry({command: 'toggle', states: ancStates})]);
    assert.deepEqual(addinAvailability(addin, ancStates[0]).argv, ['earport-set', 'off']);
    assert.deepEqual(addinAvailability(addin, null).argv, ['toggle'], 'unknown state: the add-in\'s command');
    assert.deepEqual(addinAvailability(addin, {match: 'x', icon: 'i', command: ''}).argv, ['toggle']);
    const shortcut = {...addin, type: 'shortcut', shortcut: '<Super>n'};
    assert.deepEqual(addinAvailability(shortcut, ancStates[1]).argv, ['earport-set', 'anc'], 'also for a shortcut add-in');
});
