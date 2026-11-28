// gnome-stubs.mjs — lets Node load this project's GNOME Shell modules for unit
// tests: gi:// and resource:/// imports resolve to the small stand-ins below.
export async function resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('gi://') || specifier.startsWith('resource:///'))
        return {url: `stub:${specifier}`, shortCircuit: true};
    return nextResolve(specifier, context);
}

const STUBS = {
    'gi://St': `
        // A minimal actor tree: children, style classes, heights.
        class Actor {
            constructor(props = {}) {
                Object.assign(this, props);
                this.children = []; this.height = -1; this.visible = props.visible ?? true; this.handlers = {};
                this.destroyed = false;
            }
            add_child(child) { this.children.push(child); child.parent = this; }
            insert_child_at_index(child, index) { this.children.splice(index, 0, child); child.parent = this; }
            remove_child(child) { this.children = this.children.filter(c => c !== child); child.parent = null; }
            get_children() { return [...this.children]; }
            set_child_at_index(child, index) {
                this.children = this.children.filter(c => c !== child);
                this.children.splice(index, 0, child);
            }
            set_width(width) { this.width = width; }
            set_clip(x, y, width, height) { this.clip = [x, y, width, height]; }
            has_allocation() { return this.allocated !== undefined; }
            get_allocation_box() { return {get_width: () => this.allocated[0], get_height: () => this.allocated[1]}; }
            set_pivot_point(x, y) { this.pivot = [x, y]; }
            get_parent() { return this.parent ?? null; }
            has_style_class_name(name) { return (this.style_class ?? '').split(' ').includes(name); }
            add_style_class_name(name) { this.style_class = [this.style_class, name].filter(Boolean).join(' '); }
            remove_style_class_name(name) {
                this.style_class = (this.style_class ?? '').split(' ').filter(c => c && c !== name).join(' ');
            }
            set_height(height) { this.height = height; }
            set_size(width, height) { this.width = width; this.height = height; }
            get_transformed_position() { return [this.stageX ?? 0, this.stageY ?? 0]; }
            get_transformed_size() { return [this.width ?? 0, this.height ?? 0]; }
            add_effect_with_name(name, effect) { (this.effects ??= {})[name] = effect; }
            get_effect(name) { return this.effects?.[name] ?? null; }
            remove_effect_by_name(name) { if (this.effects) delete this.effects[name]; }
            get_preferred_height() { return [0, this.natural ?? 30]; }
            connect(signal, handler) { (this.handlers[signal] ??= []).push(handler); return signal + this.handlers[signal].length; }
            disconnect() {}
            emit(signal, ...args) { (this.handlers[signal] ?? []).forEach(h => h(this, ...args)); }
            destroy() { this.destroyed = true; this.parent?.remove_child(this); }  // As Clutter does
        }
        // St.Widget: an actor that can also be placed and is taken out of
        // Main.uiGroup when destroyed.
        class Widget extends Actor {
            constructor(props = {}) { super(props); this.x = 0; this.y = 0; }
            set_position(x, y) { this.x = x; this.y = y; }
            destroy() { super.destroy(); globalThis.__uiGroup?.delete(this); }
        }
        // St.Button: setting label replaces the child with a label, as St does.
        class Button extends Actor {
            set_child(child) { this.child = child; }
            get label() { return this._label; }
            set label(text) { this._label = text; this.child = {text}; }
        }
        class Icon extends Actor {}
        class Label extends Actor {}
        class ScrollView extends Actor {
            set_child(child) { this.child = child; this.add_child(child); }
        }
        // As on GNOME 51: "orientation" sets the direction; "vertical" is gone.
        class BoxLayout extends Actor {
            constructor(props = {}) {
                if ('vertical' in props && !globalThis.__oldBoxLayout)
                    throw new Error('No property vertical on StBoxLayout');
                super(props);
            }
            get orientation() { return this._orientation ?? 0; }
            set orientation(value) { this._orientation = value; }
        }
        // St.Bin: one child, replaced by set_child.
        class Bin extends Actor {
            set_child(child) {
                if (this.child) this.remove_child(this.child);
                this.child = child ?? null;
                if (child) this.add_child(child);
            }
            get_child() { return this.child ?? null; }
        }
        const theme = {loaded: [], load_stylesheet(f) { this.loaded.push(f); }, unload_stylesheet(f) { this.loaded = this.loaded.filter(x => x !== f); }};
        globalThis.__theme = theme;
        const ThemeContext = {get_for_stage: () => ({get_theme: () => theme,
            get_accent_color: () => globalThis.__accent ?? (() => { throw new Error('no accent colour'); })()})};
        export default {Widget, Actor, Button, Icon, Label, ScrollView, BoxLayout, Bin, ThemeContext,
            PolicyType: {ALWAYS: 0, AUTOMATIC: 1, NEVER: 2, EXTERNAL: 3}, Side: {TOP: 0, RIGHT: 1, BOTTOM: 2, LEFT: 3}};`,
    'gi://GObject': `
        export default {registerClass: (meta, klass) => klass ?? meta};`,
    'gi://Cogl': `
        export default {
            SnippetHook: {FRAGMENT: 1},
            Snippet: {new: (hook, declarations, post) => ({hook, declarations, post})},
        };`,
    // As in GNOME Shell 51: no Shell.GLSLEffect.
    'gi://Shell': `
        // AppSystem knows the apps in globalThis.__apps: {desktopId: icon}.
        const AppSystem = {get_default: () => ({
            lookup_app: id => (globalThis.__apps?.[id] ? {get_icon: () => globalThis.__apps[id]} : null),
        })};
        export default {AppSystem, ActionMode: {NORMAL: 1, OVERVIEW: 2, POPUP: 4}};`,
    // As in GNOME Shell 51: Clutter.ShaderEffect with a static snippet and
    // uniforms set by name; records what it is given, so tests can check it.
    'gi://Clutter': `
        class ShaderEffect {
            constructor() { this.uniforms = {}; }
            set_uniform_float(name, components, value) { this.uniforms[name] = value; }
            queue_repaint() {}
        }
        // As GJS does on GNOME 51: looking up the unimplemented virtual
        // function on ShaderEffect itself throws.
        Object.defineProperty(ShaderEffect.prototype, 'vfunc_get_static_snippet', {
            configurable: true,
            get() {
                throw new Error("Virtual function not implemented: Class ClutterShaderEffect doesn't implement get_static_snippet");
            },
        });
        class BinLayout {}
        class DesaturateEffect { constructor(props) { Object.assign(this, props); } }
        export default {
            ShaderEffect, BinLayout, DesaturateEffect,
            Action: class Action { _init() {} },
            // A few keys by name, as Clutter.KEY_<name>, and the virtual
            // keyboard, which records what it is asked to press.
            KEY_Super_L: 65515, KEY_Shift_L: 65505, KEY_Control_L: 65507, KEY_Alt_L: 65513, KEY_n: 110, KEY_space: 32,
            KeyState: {RELEASED: 0, PRESSED: 1},
            InputDeviceType: {KEYBOARD_DEVICE: 1},
            get_current_event_time: () => 0,
            get_default_backend: () => ({get_default_seat: () => ({
                create_virtual_device: () => ({
                    notify_keyval: (time, keyval, state) => (globalThis.__keys ??= []).push([keyval, state]),
                }),
            })}),
            EventPhase: {CAPTURE: 0, BUBBLE: 1},
            TouchpadGesturePhase: {BEGIN: 0, UPDATE: 1, END: 2, CANCEL: 3},
            ActorAlign: {FILL: 0, START: 1, CENTER: 2, END: 3},
            EventType: {MOTION: 3, LEAVE: 5, SCROLL: 9, BUTTON_PRESS: 6,
                TOUCH_BEGIN: 11, TOUCH_UPDATE: 12, TOUCH_END: 13, TOUCH_CANCEL: 14, TOUCHPAD_HOLD: 20},
            PickMode: {REACTIVE: 1},
            EVENT_PROPAGATE: false, EVENT_STOP: true,
            Orientation: {HORIZONTAL: 0, VERTICAL: 1},
            AnimationMode: {EASE_OUT_QUAD: 3},
            ScrollDirection: {UP: 0, DOWN: 1, SMOOTH: 4},
            KEY_Up: 65362, KEY_Down: 65364,
        };`,
    'gi://Pango': `
        export default {WrapMode: {WORD_CHAR: 2}, EllipsizeMode: {NONE: 0, END: 3}};`,
    'resource:///org/gnome/shell/ui/popupMenu.js': `
        import St from 'gi://St';
        export class PopupBaseMenuItem extends St.Actor {}`,
    'resource:///org/gnome/shell/ui/main.js': `
        globalThis.__uiGroup = new Set();
        globalThis.__notifications = [];
        export const uiGroup = {add_child: actor => globalThis.__uiGroup.add(actor)};
        export const notify = (title, body) => globalThis.__notifications.push({title, body});
        export const notifyError = (title, body) => globalThis.__notifications.push({title, body, error: true});
        // Keybindings registered with Main.wm, by name, for tests to press.
        globalThis.__keybindings = {};
        export const wm = {
            removeKeybinding: name => { delete globalThis.__keybindings[name]; },
            addKeybinding: (name, settings, flags, modes, handler) => { globalThis.__keybindings[name] = handler; },
        };
        export const layoutManager = {getWorkAreaForMonitor: () => ({x: 0, y: 32, width: 1920, height: 1048}),
            findIndexForActor: () => 0};`,
    'gi://Meta': `
        export default {KeyBindingFlags: {IGNORE_AUTOREPEAT: 1}};`,
    'resource:///org/gnome/shell/misc/config.js': `
        export const PACKAGE_VERSION = '51.1';`,
    // Timers run only when a test calls globalThis.__runTimers().
    'gi://GLib': `
        const timers = new Map();
        let nextId = 1;
        globalThis.__runTimers = () => {
            const due = [...timers.entries()];
            timers.clear();
            for (const [, callback] of due) callback();
            return due.length;
        };
        globalThis.__timerDelays = () => [...timers.keys()].map(id => globalThis.__delays[id]);
        globalThis.__delays = {};
        globalThis.__programs = {};
        globalThis.__files = {};
        export default {
            PRIORITY_LOW: 300, PRIORITY_DEFAULT: 0, PRIORITY_DEFAULT_IDLE: 200, SOURCE_REMOVE: false,
            FileTest: {IS_EXECUTABLE: 1, IS_DIR: 2, EXISTS: 4},
            find_program_in_path: name => globalThis.__programs[name] ?? null,
            // __files: paths that exist; __fs: an in-memory file system with
            // contents, for clearing the history at login.
            file_test: path => Boolean(globalThis.__files[path]) || path in (globalThis.__fs ?? {}),
            get_user_runtime_dir: () => '/run/user/1000',
            get_home_dir: () => '/home/user',
            // Splits words and quotes like a shell; throws on unmatched quotes.
            shell_parse_argv(command) {
                const argv = [];
                const pattern = /"([^"]*)"|'([^']*)'|(\\S+)/g;
                if ((command.match(/"/g) ?? []).length % 2 || (command.match(/'/g) ?? []).length % 2)
                    throw new Error('Text ended before matching quote was found');
                for (const match of command.matchAll(pattern))
                    argv.push(match[1] ?? match[2] ?? match[3]);
                return [true, argv];
            },
            mkdir_with_parents: () => 0,
            // Text stays text, bytes stay bytes; a missing file throws, as in GLib.
            file_set_contents: (path, contents) => {
                globalThis.__fs[path] = typeof contents === 'string' ? contents : Uint8Array.from(contents);
                return true;
            },
            file_get_contents: path => {
                if (!(path in globalThis.__fs))
                    throw new Error('No such file or directory');
                const contents = globalThis.__fs[path];
                return [true, typeof contents === 'string' ? new TextEncoder().encode(contents) : contents];
            },
            base64_encode: bytes => Buffer.from(bytes).toString('base64'),
            base64_decode: text => Uint8Array.from(Buffer.from(text, 'base64')),
            get_user_config_dir: () => '/home/user/.config',
            unlink: path => { delete globalThis.__fs[path]; return 0; },
            get_user_data_dir: () => '/home/user/.local/share',
            get_user_cache_dir: () => '/home/user/.cache',
            timeout_add_seconds(priority, seconds, callback) {
                const id = nextId++; timers.set(id, callback); globalThis.__delays[id] = seconds; return id;
            },
            timeout_add(priority, milliseconds, callback) {
                const id = nextId++; timers.set(id, callback); globalThis.__delays[id] = milliseconds / 1000; return id;
            },
            idle_add(priority, callback) {
                const id = nextId++; timers.set(id, callback); globalThis.__delays[id] = 0; return id;
            },
            source_remove(id) { timers.delete(id); },
            get_real_time: () => globalThis.__now * 1e6,
            build_filenamev: parts => parts.join('/'),
        };`,
    'gi://Gio': `
        class Cancellable {
            constructor() { this.cancelled = false; }
            cancel() { this.cancelled = true; }
            is_cancelled() { return this.cancelled; }
        }
        // Subprocess: pgrep "finds" 1Password when globalThis.__running is true.
        // Commands with an entry in globalThis.__outputs are state commands:
        // a string is what they print, {fails: true} exits unsuccessfully,
        // {hangs: true} never answers until it is stopped with force_exit().
        class Subprocess {
            static new(argv) {
                const answer = globalThis.__outputs?.[argv[0]];
                if (answer?.cannotStart)
                    throw new Error('No such file or directory');
                if (argv[0] !== 'pgrep' && answer === undefined)
                    (globalThis.__spawned ??= []).push(argv);
                return new Subprocess(argv, answer);
            }
            constructor(argv, answer) { this.argv = argv; this.answer = answer; this.stopped = false; }
            communicate_utf8_async() {
                if (this.answer?.hangs)
                    return new Promise(resolve => { this.finish = () => resolve(['', '']); });
                return Promise.resolve([typeof this.answer === 'string' ? this.answer : '', '']);
            }
            force_exit() { this.stopped = true; (globalThis.__stopped ??= []).push(this.argv); this.finish?.(); }
            get_successful() { return !this.stopped && !this.answer?.fails; }
            async wait_check_async() {
                if (this.argv[0] === 'pgrep' && !globalThis.__running)
                    throw new Error('exit status 1');
                return true;
            }
        }
        class ThemedIcon {
            constructor(props) { Object.assign(this, props); }
            static new_from_names(names) { return new ThemedIcon({names}); }
        }
        export default {
            _promisify() {},
            Cancellable,
            Subprocess,
            ThemedIcon,
            DesktopAppInfo: {new: () => null},
            SubprocessFlags: {NONE: 0, STDOUT_SILENCE: 1, STDERR_SILENCE: 2, STDOUT_PIPE: 4},
            IOErrorEnum: {CANCELLED: 19},
            FileQueryInfoFlags: {NOFOLLOW_SYMLINKS: 1},
            // Files: build-info.json for the update notifier; folders with a
            // mode in globalThis.__modes for the private history folder.
            FileIcon: class FileIcon { constructor(props) { Object.assign(this, props); } },
            File: {new_for_path: path => ({
                path,
                load_contents_async: async () => [new TextEncoder().encode(JSON.stringify(globalThis.__buildInfo))],
                query_exists: () => path in (globalThis.__modes ?? {}),
                set_attribute_uint32: (name, value) => { globalThis.__modes[path] = value; },
                query_info: () => ({get_attribute_uint32: () => 0o40000 | globalThis.__modes[path]}),
            })},
        };`,
    // Requests wait until the test answers them with globalThis.__answer(urlPart, json).
    'gi://Soup?version=3.0': `
        globalThis.__pending = [];
        globalThis.__answer = (urlPart, json, status = 200) => {
            const index = globalThis.__pending.findIndex(r => r.message.url.includes(urlPart));
            const [request] = globalThis.__pending.splice(index, 1);
            request.message.status = status;
            request.finish(json);
        };
        class Session {
            send_and_read_async(message, priority, cancellable) {
                return new Promise((resolve, reject) => {
                    globalThis.__pending.push({message, finish: json => {
                        if (cancellable.is_cancelled())
                            reject(Object.assign(new Error('cancelled'), {matches: () => true}));
                        else
                            resolve({get_data: () => new TextEncoder().encode(JSON.stringify(json))});
                    }});
                });
            }
            abort() {}
        }
        export default {
            Session,
            Message: {new: (method, url) => ({url, status: 0, get_status() { return this.status; }})},
            Status: {OK: 200},
        };`,
};

export async function load(url, context, nextLoad) {
    if (url.startsWith('stub:'))
        return {format: 'module', source: STUBS[url.slice(5)] ?? 'export default {};', shortCircuit: true};
    return nextLoad(url, context);
}
