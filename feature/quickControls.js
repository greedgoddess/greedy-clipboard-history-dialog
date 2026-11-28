/* quickControls.js — what the quick settings read and change
 *
 * SPDX-License-Identifier: GPL-2.0-or-later
 *
 * One small object per control, all of the same shape, so the quick settings
 * (quickSettings.js) need not know where a value comes from:
 *   available   whether the computer has it right now
 *   value       sliders: 0 to 1; switches: true or false; null if unknown
 *   set(value)  changes it
 *   destroy()   stops listening
 * Each calls onChange() when its value or availability changes. Everything
 * goes through the services GNOME's own quick settings use; nothing is
 * changed behind their back.
 * Explained in docs/quick-settings.md#quick-settings-controls
 */

// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gvc from 'gi://Gvc';
import Meta from 'gi://Meta';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as Volume from 'resource:///org/gnome/shell/ui/status/volume.js';

const POWER_NAME = 'org.gnome.SettingsDaemon.Power';
const POWER_PATH = '/org/gnome/SettingsDaemon/Power';
const FULLSCREEN_DELAY_MS = 200;       // After the panel closed, before the key is pressed
const FULLSCREEN_FALLBACK_MS = 400;    // How long the app has to react to the key

/** [quick-settings:dbus-property]
 * One property of a D-Bus object, read from the proxy's cache and written
 * with the standard Properties.Set call; onChange() runs when the service
 * reports a change. Until the proxy is there, and if it never comes, the
 * value is null.
 * See docs/quick-settings.md#quick-settings-controls */
class DBusProperty {
    constructor({bus, name, path, iface, property, signature, onChange}) {
        this._iface = iface;
        this._property = property;
        this._signature = signature;
        this._cancellable = new Gio.Cancellable();
        Gio.DBusProxy.new_for_bus(bus, Gio.DBusProxyFlags.NONE, null, name, path, iface, this._cancellable,
            (source, result) => {
                try {
                    this._proxy = Gio.DBusProxy.new_for_bus_finish(result);
                } catch (error) {
                    if (!error.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                        console.warn(`Quick settings: ${iface} is not available: ${error.message}`);
                    return;
                }
                this._changedId = this._proxy.connect('g-properties-changed', () => onChange());
                this._ownerId = this._proxy.connect('notify::g-name-owner', () => onChange());
                onChange();
            });
    }

    get value() {
        const variant = this._proxy?.get_cached_property(this._property);
        return variant ? variant.unpack() : null;
    }

    set(value) {
        this._proxy?.call('org.freedesktop.DBus.Properties.Set',
            new GLib.Variant('(ssv)', [this._iface, this._property, new GLib.Variant(this._signature, value)]),
            Gio.DBusCallFlags.NONE, -1, null, (proxy, result) => {
                try {
                    proxy.call_finish(result);
                } catch (error) {
                    console.warn(`Quick settings: ${this._property} was not changed: ${error.message}`);
                }
            });
    }

    destroy() {
        this._cancellable.cancel();
        if (this._proxy) {
            this._proxy.disconnect(this._changedId);
            this._proxy.disconnect(this._ownerId);
            this._proxy = null;
        }
    }
}

/** [quick-settings:volume]
 * The volume of the default output, through GNOME Shell's own mixer. Moving
 * the slider above zero also takes the mute off, as GNOME's slider does.
 * See docs/quick-settings.md#quick-settings-controls */
export function volumeControl(onChange) {
    const mixer = Volume.getMixerControl();
    let stream = null;
    let streamId = 0;
    const follow = () => {
        if (stream && streamId)
            stream.disconnect(streamId);
        // Nothing is asked of the mixer before it has heard from the sound service.
        stream = mixer.get_state() === Gvc.MixerControlState.READY ? mixer.get_default_sink() : null;
        streamId = stream ? stream.connect('notify::volume', () => onChange()) : 0;
        onChange();
    };
    const mixerIds = ['default-sink-changed', 'state-changed'].map(signal => mixer.connect(signal, follow));
    follow();
    return {
        get available() { return Boolean(stream); },
        get value() { return stream ? Math.min(stream.volume / mixer.get_vol_max_norm(), 1) : null; },
        set(value) {
            if (!stream)
                return;
            stream.volume = Math.round(value * mixer.get_vol_max_norm());
            if (value > 0 && stream.is_muted)
                stream.change_is_muted(false);
            stream.push_volume();
        },
        destroy() {
            mixerIds.forEach(id => mixer.disconnect(id));
            if (stream && streamId)
                stream.disconnect(streamId);
            stream = null;
        },
    };
}

/** [quick-settings:output]
 * The audio outputs GNOME Shell's mixer knows, and which of them is in use.
 * Each is named and pictured by what the output says about itself.
 * Shape: outputs() returns a list of {id, key, name, icon, active}, where
 * key is the device's lasting name in the sound system (id changes from
 * session to session); select(id) makes one the output in use; destroy().
 * See docs/quick-settings.md#quick-settings-output */
export function outputControl(onChange) {
    const mixer = Volume.getMixerControl();
    // [quick-settings:output-safe-calls] Only the stream's own simple values
    // are read. The mixer's lookup of the "device" behind a stream
    // (lookup_device_from_stream) and a stream's get_port() must NOT be
    // called here: for an output that has ports but no port in use yet (a
    // Bluetooth output while it connects, for one) they follow an empty
    // pointer inside the sound library. That is a crash of GNOME Shell
    // itself, the whole session with it, and nothing in JavaScript can
    // catch it. tests/js/nativeCalls.test.mjs keeps them out.
    // See docs/quick-settings.md#quick-settings-output-safe-calls
    const ICONS = {
        headphone: 'audio-headphones', headset: 'audio-headset', handset: 'audio-headset',
        speaker: 'audio-speakers', tv: 'video-display', hifi: 'audio-speakers', car: 'audio-speakers',
    };
    const describe = sink => ({
        name: sink.get_description() || sink.get_name() || 'Audio output',
        icon: ICONS[sink.get_form_factor()] || sink.get_icon_name() || 'audio-speakers',
    });
    // The mixer answers only once it has heard from the sound service.
    const ready = () => mixer.get_state() === Gvc.MixerControlState.READY;
    const ids = ['default-sink-changed', 'state-changed', 'stream-added', 'stream-removed',
        'output-added', 'output-removed', 'active-output-update']
        .map(signal => mixer.connect(signal, () => onChange()));
    return {
        outputs() {
            if (!ready())
                return [];
            const current = mixer.get_default_sink();
            return mixer.get_sinks().filter(Boolean).map(sink => ({
                id: sink.get_id(),
                key: sink.get_name() || String(sink.get_id()),
                ...describe(sink),
                active: Boolean(current) && sink.get_id() === current.get_id(),
            }));
        },
        select(id) {
            if (!ready())
                return;
            const sink = mixer.get_sinks().filter(Boolean).find(candidate => candidate.get_id() === id);
            if (sink)
                mixer.set_default_sink(sink);
        },
        destroy() { ids.forEach(signalId => mixer.disconnect(signalId)); },
    };
}

/** [quick-settings:brightness]
 * The screen's brightness. Newer GNOME Shell versions have a brightness
 * manager of their own (Main.brightnessManager); older ones leave it to the
 * settings daemon's power service, as a percentage.
 * See docs/quick-settings.md#quick-settings-controls */
export function brightnessControl(onChange) {
    const manager = Main.brightnessManager;
    if (manager) {
        let scale = null;
        let scaleId = 0;
        // The signals are a convenience: the value is also read each time the
        // panel opens, so a version without them still works.
        const connect = (object, signal, handler) => {
            try {
                return object.connect(signal, handler);
            } catch {
                return 0;
            }
        };
        const follow = () => {
            if (scale && scaleId)
                scale.disconnect(scaleId);
            scale = manager.globalScale ?? null;
            scaleId = scale ? connect(scale, 'notify::value', () => onChange()) : 0;
            onChange();
        };
        const managerId = connect(manager, 'changed', follow);
        follow();
        return {
            get available() {
                scale = manager.globalScale ?? scale;    // May only be there later
                return Boolean(scale) && Number.isFinite(scale.value);
            },
            get value() { return this.available ? scale.value : null; },
            set(value) {
                if (scale)
                    scale.value = value;
            },
            destroy() {
                if (managerId)
                    manager.disconnect(managerId);
                if (scale && scaleId)
                    scale.disconnect(scaleId);
                scale = null;
            },
        };
    }
    const property = new DBusProperty({
        bus: Gio.BusType.SESSION, name: POWER_NAME, path: POWER_PATH,
        iface: 'org.gnome.SettingsDaemon.Power.Screen', property: 'Brightness', signature: 'i', onChange,
    });
    return {
        get available() { return Number.isInteger(property.value) && property.value >= 0; },
        get value() { return this.available ? property.value / 100 : null; },
        set(value) { property.set(Math.round(value * 100)); },
        destroy() { property.destroy(); },
    };
}

/** [quick-settings:keyboard-backlight]
 * The keyboard's backlight as a switch: off is 0; on is the brightness it
 * last had while on (full to start with), as in GNOME's own switch.
 * See docs/quick-settings.md#quick-settings-controls */
export function keyboardBacklightControl(onChange) {
    let lastOn = 100;
    const property = new DBusProperty({
        bus: Gio.BusType.SESSION, name: POWER_NAME, path: POWER_PATH,
        iface: 'org.gnome.SettingsDaemon.Power.Keyboard', property: 'Brightness', signature: 'i',
        onChange: () => {
            if (property.value > 0)
                lastOn = property.value;
            onChange();
        },
    });
    return {
        get available() { return Number.isInteger(property.value) && property.value >= 0; },
        get value() { return this.available ? property.value > 0 : null; },
        set(on) { property.set(on ? lastOn : 0); },
        destroy() { property.destroy(); },
    };
}

/** [quick-settings:wifi]
 * Wi-Fi on or off, through NetworkManager.
 * See docs/quick-settings.md#quick-settings-controls */
export function wifiControl(onChange) {
    const common = {
        bus: Gio.BusType.SYSTEM, name: 'org.freedesktop.NetworkManager', path: '/org/freedesktop/NetworkManager',
        iface: 'org.freedesktop.NetworkManager', signature: 'b', onChange,
    };
    const enabled = new DBusProperty({...common, property: 'WirelessEnabled'});
    const hardware = new DBusProperty({...common, property: 'WirelessHardwareEnabled'});
    return {
        // Not offered while a hardware switch keeps Wi-Fi off.
        get available() { return typeof enabled.value === 'boolean' && hardware.value !== false; },
        get value() { return this.available ? enabled.value : null; },
        set(on) { enabled.set(Boolean(on)); },
        destroy() {
            enabled.destroy();
            hardware.destroy();
        },
    };
}

/** [quick-settings:bluetooth]
 * Bluetooth on or off, through the settings daemon's radio switch service,
 * which GNOME's own Bluetooth switch uses: "airplane mode" for Bluetooth on
 * means Bluetooth off.
 * See docs/quick-settings.md#quick-settings-controls */
export function bluetoothControl(onChange) {
    const common = {
        bus: Gio.BusType.SESSION, name: 'org.gnome.SettingsDaemon.Rfkill', path: '/org/gnome/SettingsDaemon/Rfkill',
        iface: 'org.gnome.SettingsDaemon.Rfkill', signature: 'b', onChange,
    };
    const airplane = new DBusProperty({...common, property: 'BluetoothAirplaneMode'});
    const present = new DBusProperty({...common, property: 'BluetoothHasAirplaneMode'});
    const hardware = new DBusProperty({...common, property: 'BluetoothHardwareAirplaneMode'});
    return {
        get available() {
            return typeof airplane.value === 'boolean' && present.value !== false && hardware.value !== true;
        },
        get value() { return this.available ? !airplane.value : null; },
        set(on) { airplane.set(!on); },
        destroy() {
            airplane.destroy();
            present.destroy();
            hardware.destroy();
        },
    };
}

/** [quick-settings:fullscreen]
 * Full screen for the window that is in use: the window that has the focus,
 * or had it last (the clipboard panel itself is not a window). On: that
 * window fills the screen; off: it is as it was before. The change is asked
 * of the app first, with the F11 key, and made by GNOME Shell if the app
 * does not react.
 * See docs/quick-settings.md#quick-settings-controls */
export function fullscreenControl(onChange) {
    let window = null;
    let windowIds = [];
    let timeoutId = 0;
    let keyboard = null;    // A virtual keyboard, made when first needed
    const forget = () => {
        windowIds.forEach(id => window.disconnect(id));
        windowIds = [];
        window = null;
    };
    const follow = () => {
        const focused = global.display.focus_window;
        // Dialogs, menus and the like are not what "the window" means here.
        if (!focused || focused === window || focused.get_window_type() !== Meta.WindowType.NORMAL)
            return;
        if (window)
            forget();
        window = focused;
        windowIds = [
            window.connect('notify::fullscreen', () => onChange()),
            window.connect('unmanaged', () => {
                forget();
                onChange();
            }),
        ];
        onChange();
    };
    // Giving a window the focus needs a current time stamp. Outside the
    // handling of a key or pointer event there is none (it reads as 0, and
    // the request is then ignored), so one is asked for.
    const focus = target => {
        const time = global.get_current_time() || global.display.get_current_time_roundtrip();
        target.activate(time);
    };
    const displayId = global.display.connect('notify::focus-window', follow);
    follow();
    return {
        get available() { return Boolean(window); },
        get value() { return window ? window.is_fullscreen() : null; },
        // The panel has just closed. The window is given the focus, and a
        // moment later the F11 key is pressed for it: the key most apps use
        // for full screen themselves, which is what a full screen key on the
        // keyboard does too. An app that is taken out of full screen from
        // outside can be left with its own full screen hint on the screen.
        // If the app did not react to the key, GNOME Shell changes the
        // window itself.
        set(on) {
            if (!window)
                return;
            const target = window;
            const later = (delay, action) => {
                timeoutId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, delay, () => {
                    timeoutId = 0;
                    if (target === window)    // Not closed meanwhile
                        action();
                    return GLib.SOURCE_REMOVE;
                });
            };
            if (timeoutId)
                GLib.source_remove(timeoutId);
            focus(target);
            later(FULLSCREEN_DELAY_MS, () => {
                focus(target);
                if (target.is_fullscreen() === on)
                    return;
                try {
                    keyboard ??= Clutter.get_default_backend().get_default_seat()
                        .create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
                    const time = Clutter.get_current_event_time() * 1000;
                    keyboard.notify_keyval(time, Clutter.KEY_F11, Clutter.KeyState.PRESSED);
                    keyboard.notify_keyval(time, Clutter.KEY_F11, Clutter.KeyState.RELEASED);
                } catch (error) {
                    console.warn(`Quick settings: the full screen key was not pressed: ${error.message}`);
                }
                later(FULLSCREEN_FALLBACK_MS, () => {
                    if (target.is_fullscreen() === on)
                        return;
                    if (on)
                        target.make_fullscreen();
                    else
                        target.unmake_fullscreen();
                });
            });
        },
        destroy() {
            if (timeoutId)
                GLib.source_remove(timeoutId);
            keyboard = null;
            global.display.disconnect(displayId);
            if (window)
                forget();
        },
    };
}

/** [quick-settings:media]
 * The media player in use, through MPRIS, the D-Bus interface players offer
 * on the session bus (names starting org.mpris.MediaPlayer2.). The player
 * that is playing counts; if none is, the one that played last, or else the
 * newest. Shape: available (there is a player), playing, canNext,
 * canPrevious, playPause(), next(), previous(), destroy().
 * See docs/quick-settings.md#quick-settings-media */
export function mediaControl(onChange) {
    const PREFIX = 'org.mpris.MediaPlayer2.';
    const bus = Gio.DBus.session;
    const players = new Map();    // Bus name → {proxy, ids, cancellable}; newest last
    let lastPlaying = null;

    const read = (proxy, property) => proxy?.get_cached_property(property)?.unpack() ?? null;
    const remove = name => {
        const player = players.get(name);
        if (!player)
            return;
        player.cancellable.cancel();
        player.ids.forEach(id => player.proxy.disconnect(id));
        players.delete(name);
        if (lastPlaying === name)
            lastPlaying = null;
    };
    const add = name => {
        if (players.has(name))
            return;
        const player = {proxy: null, ids: [], cancellable: new Gio.Cancellable()};
        players.set(name, player);
        Gio.DBusProxy.new_for_bus(Gio.BusType.SESSION, Gio.DBusProxyFlags.NONE, null, name,
            '/org/mpris/MediaPlayer2', 'org.mpris.MediaPlayer2.Player', player.cancellable, (source, result) => {
                try {
                    player.proxy = Gio.DBusProxy.new_for_bus_finish(result);
                } catch (error) {
                    if (!error.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                        players.delete(name);
                    return;
                }
                player.ids = [player.proxy.connect('g-properties-changed', () => onChange())];
                onChange();
            });
    };
    const current = () => {
        const ready = [...players].filter(([, player]) => player.proxy);
        const playing = ready.find(([, player]) => read(player.proxy, 'PlaybackStatus') === 'Playing');
        if (playing)
            lastPlaying = playing[0];
        return (playing ?? ready.find(([name]) => name === lastPlaying) ?? ready.at(-1))?.[1].proxy ?? null;
    };
    const call = method => current()?.call(method, null, Gio.DBusCallFlags.NONE, -1, null, (proxy, result) => {
        try {
            proxy.call_finish(result);
        } catch (error) {
            console.warn(`Quick settings: the player did not take ${method}: ${error.message}`);
        }
    });

    const subscription = bus.signal_subscribe('org.freedesktop.DBus', 'org.freedesktop.DBus', 'NameOwnerChanged',
        '/org/freedesktop/DBus', PREFIX.slice(0, -1), Gio.DBusSignalFlags.MATCH_ARG0_NAMESPACE,
        (connection, sender, path, iface, signal, parameters) => {
            const [name, , newOwner] = parameters.deepUnpack();
            if (!name.startsWith(PREFIX))
                return;
            if (newOwner)
                add(name);
            else
                remove(name);
            onChange();
        });
    bus.call('org.freedesktop.DBus', '/org/freedesktop/DBus', 'org.freedesktop.DBus', 'ListNames', null,
        new GLib.VariantType('(as)'), Gio.DBusCallFlags.NONE, -1, null, (connection, result) => {
            try {
                const [names] = connection.call_finish(result).deepUnpack();
                names.filter(name => name.startsWith(PREFIX)).forEach(add);
            } catch (error) {
                console.warn(`Quick settings: media players not listed: ${error.message}`);
            }
        });

    return {
        get available() { return Boolean(current()); },
        get playing() { return read(current(), 'PlaybackStatus') === 'Playing'; },
        get canNext() { return read(current(), 'CanGoNext') !== false; },
        get canPrevious() { return read(current(), 'CanGoPrevious') !== false; },
        playPause() { call('PlayPause'); },
        next() { call('Next'); },
        previous() { call('Previous'); },
        destroy() {
            bus.signal_unsubscribe(subscription);
            [...players.keys()].forEach(remove);
        },
    };
}

/** [quick-settings:control-failure]
 * One control that cannot be set up (a service or a part of GNOME Shell that
 * is not there, or works differently in this version) is left out and named
 * in the log; the others still work.
 * See docs/quick-settings.md#quick-settings-controls */
function safely(name, create, onChange) {
    try {
        return create(onChange);
    } catch (error) {
        console.warn(`Quick settings: ${name} left out: ${error.message}`);
        return {available: false, value: null, set() {}, destroy() {}};
    }
}

/** The controls of the quick settings, in the order they are shown. */
export function createControls(onChange) {
    const entry = (id, name, icon, create, extra = {}) => ({id, name, icon, control: safely(name, create, onChange), ...extra});
    return {
        sliders: [
            entry('brightness', 'Brightness', 'display-brightness-symbolic', brightnessControl),
            entry('volume', 'Volume', 'audio-volume-high-symbolic', volumeControl),
        ],
        switches: [
            entry('wifi', 'Wi-Fi', 'network-wireless-symbolic', wifiControl),
            entry('bluetooth', 'Bluetooth', 'bluetooth-active-symbolic', bluetoothControl),
            entry('keyboard', 'Keyboard backlight', 'keyboard-brightness-symbolic', keyboardBacklightControl),
            entry('fullscreen', 'Full screen', 'view-fullscreen-symbolic', fullscreenControl,
                {closesPanel: true, staysWhenUnavailable: true}),
        ],
        output: (() => {
            try {
                return outputControl(onChange);
            } catch (error) {
                console.warn(`Quick settings: audio outputs left out: ${error.message}`);
                return null;
            }
        })(),
        media: (() => {
            try {
                return mediaControl(onChange);
            } catch (error) {
                console.warn(`Quick settings: media controls left out: ${error.message}`);
                return null;
            }
        })(),
    };
}
