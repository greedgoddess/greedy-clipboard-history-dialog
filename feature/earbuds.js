/* earbuds.js — an earbuds column in the quick settings, for EarPort
 *
 * SPDX-License-Identifier: GPL-2.0-or-later
 *
 * EarPort (https://github.com/Anoryth/earport, by Anoryth) connects wireless
 * earbuds to the Linux desktop and offers their state over D-Bus. With it
 * running, the quick settings get a group under their switches: the battery
 * level of the left and of the right earbud, and one tile per noise control mode (off,
 * transparency, adaptive, noise cancelling), the one in use filled with the
 * system's accent colour. EarPort itself is not changed and not included;
 * without it, and without connected earbuds, the group is not shown.
 * Explained section by section in docs/earbuds.md.
 */

// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';

import {accentColour} from './addinIcons.js';
import {verticalBox, TILE_SIZE} from './quickSettings.js';

const BUS_NAME = 'io.github.anoryth.EarPort';
const OBJECT_PATH = '/io/github/anoryth/EarPort';
const INTERFACE = 'io.github.anoryth.EarPort1';

/** [earbuds:modes]
 * The noise control modes, in the order of their tiles, with EarPort's name
 * for each. See docs/earbuds.md#earbuds-modes */
export const MODES = [
    {id: 'off', name: 'Noise control off', icon: 'earbuds-mode-off-symbolic.svg'},
    {id: 'transparency', name: 'Transparency', icon: 'earbuds-mode-transparency-symbolic.svg'},
    {id: 'adaptive', name: 'Adaptive', icon: 'earbuds-mode-adaptive-symbolic.svg'},
    {id: 'anc', name: 'Noise cancelling', icon: 'earbuds-mode-anc-symbolic.svg'},
];

/** A battery level as text: "85%", or a dash when it is not known (EarPort
 * reports -1 then). */
export function batteryText(level) {
    return Number.isInteger(level) && level >= 0 && level <= 100 ? `${level}%` : '–';
}

/** [earbuds:state]
 * What the column shows, from EarPort's properties. read(name) returns a
 * property's value, or null if it is not there. Earbuds without noise
 * control offer no modes; those without the adaptive mode, the other three.
 * See docs/earbuds.md#earbuds-state */
export function earbudsState(read) {
    const connected = read('Connected') === true;
    const modes = connected && read('SupportsANC') !== false
        ? MODES.filter(mode => mode.id !== 'adaptive' || read('SupportsAdaptive') !== false).map(mode => mode.id)
        : [];
    return {
        connected,
        name: read('DisplayName') || read('DeviceName') || 'Earbuds',
        left: connected ? batteryText(read('BatteryLeft')) : '–',
        right: connected ? batteryText(read('BatteryRight')) : '–',
        chargingLeft: connected && read('ChargingLeft') === true,
        chargingRight: connected && read('ChargingRight') === true,
        mode: connected ? read('NoiseControlMode') ?? null : null,
        modes,
    };
}

/** [earbuds:shown]
 * Whether the group is shown: only while EarPort runs (state is then not
 * null) and earbuds are connected. Without earbuds there is nothing to show
 * or to switch. See docs/earbuds.md#earbuds-state */
export function groupShown(state) {
    return Boolean(state?.connected);
}

export class EarbudsWidget {
    /** [earbuds:widget]
     * dir: the extension's folder, for the icons; onChange: called when the
     * column appears or disappears, so the card can adapt.
     * See docs/earbuds.md#earbuds-widget */
    constructor(dir, {onChange = () => {}} = {}) {
        this._onChange = onChange;
        // [earbuds:group] One group with a background of its own, lighter
        // under the pointer, so that the levels and the modes read as one
        // thing. See docs/earbuds.md#earbuds-widget
        this.actor = verticalBox('greedy-quick-group greedy-quick-earbuds');
        this.actor.reactive = true;
        this.actor.track_hover = true;
        this.actor.visible = false;    // Until EarPort answers

        const icon = file => new Gio.FileIcon({file: dir.get_child(file)});
        const battery = (file, name) => {
            const label = new St.Label({
                style_class: 'greedy-quick-battery-label', text: '–', x_align: Clutter.ActorAlign.CENTER,
            });
            const cell = verticalBox('greedy-quick-battery');
            cell.accessible_name = name;
            cell.add_child(new St.Icon({
                style_class: 'greedy-quick-battery-icon', gicon: icon(file), x_align: Clutter.ActorAlign.CENTER,
            }));
            cell.add_child(label);
            cell.set_width(TILE_SIZE);
            return {cell, label};
        };
        this._left = battery('earbuds-left-symbolic.svg', 'Left earbud');
        this._right = battery('earbuds-right-symbolic.svg', 'Right earbud');

        this._tiles = MODES.map(mode => {
            const actor = new St.Button({
                style_class: 'greedy-quick-tile', can_focus: true, accessible_name: mode.name,
                child: new St.Icon({style_class: 'greedy-quick-tile-icon', gicon: icon(mode.icon)}),
            });
            actor.set_size(TILE_SIZE, TILE_SIZE);
            actor.connect('clicked', () => this._setMode(mode.id));
            return {mode, actor};
        });
        this.layout(1);

        this._cancellable = new Gio.Cancellable();
        Gio.DBusProxy.new_for_bus(Gio.BusType.SESSION, Gio.DBusProxyFlags.DO_NOT_AUTO_START, null,
            BUS_NAME, OBJECT_PATH, INTERFACE, this._cancellable, (source, result) => {
                try {
                    this._proxy = Gio.DBusProxy.new_for_bus_finish(result);
                } catch (error) {
                    if (!error.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                        console.warn(`Earbuds: EarPort is not available: ${error.message}`);
                    return;
                }
                this._proxyIds = ['g-properties-changed', 'notify::g-name-owner']
                    .map(signal => this._proxy.connect(signal, () => this.sync()));
                this.sync();
            });
    }

    /** [earbuds:set-mode]
     * Asks EarPort for a mode and shows it at once; EarPort reports the mode
     * itself once the earbuds have confirmed it, usually within a second.
     * See docs/earbuds.md#earbuds-modes */
    _setMode(id) {
        if (!this._proxy)
            return;
        this._showMode(id);
        this._proxy.call('SetNoiseControlMode', new GLib.Variant('(s)', [id]), Gio.DBusCallFlags.NONE, -1, null,
            (proxy, result) => {
                try {
                    proxy.call_finish(result);
                } catch (error) {
                    console.warn(`Earbuds: the mode was not changed: ${error.message}`);
                    this.sync();
                }
            });
    }

    _showMode(id) {
        const colour = accentColour();
        for (const {mode, actor} of this._tiles) {
            const on = mode.id === id;
            if (on)
                actor.add_style_class_name('greedy-quick-on');
            else
                actor.remove_style_class_name('greedy-quick-on');
            actor.style = on && colour ? `background-color: ${colour};` : null;
        }
    }

    /** How many mode tiles the group shows. */
    get modesShown() {
        return this._tiles.filter(tile => tile.actor.visible).length;
    }

    /** [earbuds:layout]
     * Arranges the group for an area "columns" tiles wide: one wide, the two
     * levels and the modes are above each other; wider, the levels are side
     * by side and the modes fill rows of that many tiles. Called by the
     * quick settings; nothing is rebuilt while the arrangement stays the
     * same. See docs/earbuds.md#earbuds-layout */
    layout(columns = this._columns ?? 1) {
        this._columns = Math.max(columns, 1);
        const shown = this._tiles.filter(tile => tile.actor.visible);
        const arrangement = `${this._columns}:${shown.map(tile => tile.mode.id).join(',')}`;
        if (arrangement === this._arrangement)
            return;
        this._arrangement = arrangement;
        const parts = [this._left.cell, this._right.cell, ...this._tiles.map(tile => tile.actor)];
        for (const part of parts)
            part.get_parent()?.remove_child(part);
        for (const box of this.actor.get_children())
            box.destroy();
        // Rows start at the left, so a row that is not full stays on the grid.
        const row = () => new St.BoxLayout({style_class: 'greedy-quick-tile-row', x_align: Clutter.ActorAlign.START});
        const batteries = this._columns < 2 ? verticalBox('greedy-quick-battery-stack') : row();
        if (this._columns < 2)
            batteries.x_align = Clutter.ActorAlign.CENTER;
        batteries.add_child(this._left.cell);
        batteries.add_child(this._right.cell);
        this.actor.add_child(batteries);
        for (let i = 0; i < shown.length; i += this._columns) {
            const modes = row();
            shown.slice(i, i + this._columns).forEach(tile => modes.add_child(tile.actor));
            this.actor.add_child(modes);
        }
    }

    /** [earbuds:sync]
     * Shows what EarPort reports. The group is there while EarPort runs
     * and reports connected earbuds (groupShown). See docs/earbuds.md#earbuds-state */
    sync() {
        const state = this._proxy?.g_name_owner
            ? earbudsState(name => this._proxy.get_cached_property(name)?.unpack() ?? null) : null;
        const running = groupShown(state);
        const wasVisible = this.actor.visible;
        const modesBefore = this.modesShown;
        this.actor.visible = running;
        if (running) {
            const show = ({cell, label}, text, charging) => {
                label.text = text;
                if (charging)
                    cell.add_style_class_name('greedy-quick-charging');
                else
                    cell.remove_style_class_name('greedy-quick-charging');
            };
            show(this._left, state.left, state.chargingLeft);
            show(this._right, state.right, state.chargingRight);
            for (const {mode, actor} of this._tiles)
                actor.visible = state.modes.includes(mode.id);
            this._showMode(state.mode);
            this.layout();
        }
        // The card is laid out anew when the group comes, goes or changes size.
        if (wasVisible !== running || modesBefore !== this.modesShown)
            this._onChange();
    }

    destroy() {
        this._cancellable.cancel();
        if (this._proxy) {
            this._proxyIds.forEach(id => this._proxy.disconnect(id));
            this._proxy = null;
        }
        this.actor.destroy();
    }
}
