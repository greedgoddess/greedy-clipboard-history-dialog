// Guards against calls into GNOME's sound library that can crash GNOME Shell
// itself: a crash in native code ends the whole session, and no try/catch in
// JavaScript can stop it. See docs/quick-settings.md#quick-settings-output-safe-calls
// Run: node --import ./tests/js/register.mjs --test tests/js/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';

// What must not be called, and why.
const FORBIDDEN = [
    [/\blookup_device_from_stream\s*\(/, 'follows an empty pointer for a stream that has ports but none in use'],
    [/\.get_port\s*\(/, 'a stream without a port in use: an empty answer the library itself trips over'],
];

// The code without its comments, which may name these calls to warn about them.
function code(text) {
    return text.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map(line => line.replace(/^\s*\/\/.*$/, '')).join('\n');
}

test('our code does not call the sound library functions that can crash GNOME Shell', () => {
    const dir = new URL('../../feature/', import.meta.url);
    const files = readdirSync(dir).filter(name => name.endsWith('.js') && !name.startsWith('upstream-'));
    assert.ok(files.includes('quickControls.js'), 'the file that talks to the sound library is checked');
    for (const file of files) {
        const text = code(readFileSync(new URL(file, dir), 'utf8'));
        for (const [pattern, why] of FORBIDDEN)
            assert.ok(!pattern.test(text), `${file} calls ${pattern.source}: ${why}`);
    }
});

test('the check itself finds such a call, and leaves comments about it alone', () => {
    assert.ok(FORBIDDEN[0][0].test(code('const d = mixer.lookup_device_from_stream(sink);')));
    assert.ok(FORBIDDEN[1][0].test(code('sink.get_port()')));
    assert.ok(!FORBIDDEN[0][0].test(code('// never call lookup_device_from_stream(sink)\nconst a = 1;')));
    assert.ok(!FORBIDDEN[0][0].test(code('/* lookup_device_from_stream(x) */ const a = 1;')));
    assert.ok(!FORBIDDEN[1][0].test(code('device.get_ports()')));
});
