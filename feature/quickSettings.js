/* quickSettings.js — quick settings beside the clipboard panel
 *
 * SPDX-License-Identifier: GPL-2.0-or-later
 *
 * With the 'quick-settings' setting on, a second card sits beside the
 * clipboard panel whenever it is open, as tall as the panel and on its far
 * side from the pointer: two sliders above each other (screen brightness,
 * volume), a column of switches (Wi-Fi, Bluetooth, keyboard backlight) and,
 * if wanted, the custom add-ins as tiles. A handle on its outer edge folds
 * the card away and brings it back; that choice is kept.
 * The card lives inside the panel's own popup, next to the panel's box, so
 * using it does not close the panel. The original's code is not changed.
 * Explained section by section in docs/quick-settings.md.
 */

// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {appIcon, accentColour, accentStyle, glassBackground, hasAccentParts, shownIn} from './addinIcons.js';

export const SLIDER_WIDTH = 48;
export const SLIDER_FALLBACK_HEIGHT = 200;    // Until a slider knows its own height
export const TILE_SIZE = 48;
export const TILE_GAP = 12;           // Between tiles and between columns; quickSettings.css
export const CARD_EDGE = 15;          // The card's padding and border, on each side
export const GROUP_EDGE = 6;           // The earbuds group's padding and border, on each side
export const GROUP_GAP = 8;            // Between the rows in the group
export const MEDIA_HEIGHT = TILE_SIZE + 2 * GROUP_EDGE;    // The media row in its card
export const BATTERY_HEIGHT = 46;      // An earbud's icon with its level under it
export const MAX_TILE_COLUMNS = 4;
export const PANEL_HEIGHT = 472;      // Large spacing's panel, until the real height is known
export const SLIDER_STEP = 0.05;      // One scroll step or arrow key press
export const ROW_GAP = 8;               // Between the panel and the card; quickSettings.css
export const MAX_SEEN_OUTPUTS = 24;
const ELLIPSIZE_END = 3;                // Pango.EllipsizeMode.END
export const REVEAL_DELAY_MS = 80;     // After the panel opened: its side is settled by then
export const REVEAL_MS = 180;          // The card's fold-out
const FOLLOW_UP_MS = [400, 1000, 2000];    // An add-in's new state may be reported a moment later

/** [quick-settings:vertical-box]
 * A box that stacks its children. Newer GNOME Shell versions set the
 * direction with "orientation" and no longer have the older "vertical";
 * versions before that only have "vertical".
 * See docs/quick-settings.md#quick-settings-card */
export function verticalBox(styleClass) {
    try {
        return new St.BoxLayout({style_class: styleClass, orientation: Clutter.Orientation.VERTICAL});
    } catch {
        return new St.BoxLayout({style_class: styleClass, vertical: true});
    }
}

/** A value between 0 and 1. */
export function clamp(value) {
    return Number.isFinite(value) ? Math.min(Math.max(value, 0), 1) : 0;
}

/** [quick-settings:slider-value]
 * The value a point on a vertical slider stands for: 1 at the top, 0 at the
 * bottom. y is measured from the slider's top edge.
 * See docs/quick-settings.md#quick-settings-sliders */
export function valueAt(y, height) {
    return height > 0 ? clamp(1 - y / height) : 0;
}

/** [quick-settings:tiles-per-column]
 * How many tiles fit above each other in a card as tall as the panel.
 * See docs/quick-settings.md#quick-settings-card */
export function tilesPerColumn(panelHeight = PANEL_HEIGHT) {
    const inner = (panelHeight > 0 ? panelHeight : PANEL_HEIGHT) - 2 * CARD_EDGE;
    return Math.max(1, Math.floor((inner + TILE_GAP) / (TILE_SIZE + TILE_GAP)));
}

/** [quick-settings:predict-side]
 * The side GNOME Shell will give the popup's arrow, worked out the way it
 * does when it lays the popup out: the preferred side, or the opposite one
 * if the popup does not fit there and does fit on the other side. Known
 * before the first frame. The popup is as wide as the panel alone: the
 * card takes no room in it.
 * source: the left and right edge of what the popup points at (x1, x2);
 * width: the popup's; workArea: the monitor's usable area (x, width).
 * See docs/quick-settings.md#quick-settings-side */
export function predictArrowSide(preferred, source, width, workArea) {
    const right = workArea.x + workArea.width;
    if (preferred === St.Side.LEFT && source.x2 + width > right && width < source.x1 - workArea.x)
        return St.Side.RIGHT;
    if (preferred === St.Side.RIGHT && source.x1 - width < workArea.x && width < right - source.x2)
        return St.Side.LEFT;
    return preferred;
}

/** [quick-settings:side]
 * Which side of the panel the card goes, once the panel has its place: the
 * right, if the card fits there on the screen; otherwise the left, if it
 * fits there; otherwise the right. panel: the panel's left edge and width
 * on the screen; width: the card's, with the gap between the two;
 * workArea: the monitor's usable area (x, width). True for the left.
 * See docs/quick-settings.md#quick-settings-side */
export function cardOnLeft(panel, width, workArea) {
    const fitsRight = panel.x + panel.width + width <= workArea.x + workArea.width;
    const fitsLeft = panel.x - width >= workArea.x;
    return !fitsRight && fitsLeft;
}

/** The keys of the outputs noted so far, in their order (see
 * mergeSeenOutputs); entries that are not {key, name} are skipped. */
export function seenOutputs(seen) {
    return seen.flatMap(text => {
        try {
            const {key, name} = JSON.parse(text);
            return typeof key === 'string' && key ? [{key, name: typeof name === 'string' ? name : key}] : [];
        } catch {
            return [];
        }
    });
}

/** [quick-settings:outputs-hidden]
 * The outputs offered, in the user's order: all but those the user has
 * hidden (by their lasting key), sorted as the list of outputs noted so far
 * is, which the preferences let the user rearrange.
 * See docs/quick-settings.md#quick-settings-output */
export function offeredOutputs(outputs, hidden, seen = []) {
    const order = seenOutputs(seen).map(entry => entry.key);
    const place = output => {
        const index = order.indexOf(output.key);
        return index < 0 ? order.length : index;
    };
    return outputs.filter(output => !hidden.includes(output.key))
        .map((output, index) => ({output, index}))
        .sort((a, b) => place(a.output) - place(b.output) || a.index - b.index)
        .map(({output}) => output);
}

/** [quick-settings:outputs-seen]
 * The list of outputs noted so far, for the preferences, which cannot ask
 * the sound system themselves: JSON texts {key, name}. The order is the
 * user's (the preferences rearrange it) and is kept: a known output keeps
 * its place and gets its current name; a new one is added at the end. Over
 * MAX_SEEN_OUTPUTS, entries that are not connected go first. Returns the
 * same list object if nothing changed, so that nothing is written then.
 * See docs/quick-settings.md#quick-settings-output */
export function mergeSeenOutputs(seen, outputs) {
    const names = new Map(outputs.map(output => [output.key, output.name]));
    let entries = seenOutputs(seen).map(entry => ({...entry, name: names.get(entry.key) ?? entry.name}));
    const known = new Set(entries.map(entry => entry.key));
    for (const output of outputs) {
        if (!known.has(output.key)) {
            known.add(output.key);
            entries.push({key: output.key, name: output.name});
        }
    }
    while (entries.length > MAX_SEEN_OUTPUTS) {
        const gone = entries.findIndex(entry => !names.has(entry.key));
        entries = entries.filter((entry, index) => index !== (gone < 0 ? 0 : gone));
    }
    const merged = entries.map(({key, name}) => JSON.stringify({key, name}));
    return merged.length === seen.length && merged.every((text, index) => text === seen[index]) ? seen : merged;
}

/** An icon name in its symbolic form, which takes the theme's colour. */
export function symbolicName(name) {
    if (!name)
        return 'audio-speakers-symbolic';
    return name.endsWith('-symbolic') ? name : `${name}-symbolic`;
}

/** An icon and a text beside it, for a row in a list in the card. The text
 * is cut short with an ellipsis where the row is too narrow. */
function choiceContent(iconName, text) {
    const content = new St.BoxLayout({style_class: 'greedy-quick-choice-content'});
    content.add_child(new St.Icon({style_class: 'greedy-quick-choice-icon', icon_name: iconName}));
    const label = new St.Label({
        style_class: 'greedy-quick-choice-label', text, y_align: Clutter.ActorAlign.CENTER, x_expand: true,
    });
    if (label.clutter_text)
        label.clutter_text.ellipsize = ELLIPSIZE_END;
    content.add_child(label);
    return content;
}

/** Changes an actor's properties with a short animation where GNOME Shell
 * offers one, and at once otherwise. */
function ease(actor, properties, delay = 0) {
    if (typeof actor.ease === 'function') {
        actor.ease({...properties, delay, duration: REVEAL_MS, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
        return;
    }
    Object.assign(actor, properties);
}

/** How tall rows of tiles are, with the gaps between them. */
function rowsHeight(rows, gap = TILE_GAP) {
    return rows > 0 ? rows * TILE_SIZE + (rows - 1) * gap : 0;
}

/** [quick-settings:group-height]
 * How tall the earbuds group is when it is "columns" tiles wide: one wide,
 * the two levels and the modes are above each other; wider, the levels are
 * side by side and the modes fill rows.
 * See docs/quick-settings.md#quick-settings-responsive */
export function groupHeight(columns, modes) {
    const rows = columns < 2 ? modes : Math.ceil(modes / columns);
    const batteries = columns < 2 ? 2 * BATTERY_HEIGHT + GROUP_GAP : BATTERY_HEIGHT;
    return 2 * GROUP_EDGE + batteries + (rows ? GROUP_GAP + rowsHeight(rows, GROUP_GAP) : 0);
}

/** [quick-settings:tile-columns]
 * How many tiles wide the area beside the sliders is: as few as hold
 * everything in the card's height. The switches and add-ins fill rows from
 * the top; the earbuds group (modes: how many mode tiles it shows, null
 * without the group) comes under them, as wide as the area.
 * See docs/quick-settings.md#quick-settings-responsive */
export function tileColumns(tiles, modes = null, panelHeight = PANEL_HEIGHT) {
    const available = (panelHeight > 0 ? panelHeight : PANEL_HEIGHT) - 2 * CARD_EDGE;
    for (let columns = 1; columns < MAX_TILE_COLUMNS; columns++) {
        const rows = Math.ceil(tiles / columns);
        const group = modes === null ? 0 : groupHeight(columns, modes) + (rows ? TILE_GAP : 0);
        if (rowsHeight(rows) + group <= available)
            return columns;
    }
    return MAX_TILE_COLUMNS;
}

/** Items in columns of at most perColumn, filled from the top. */
export function inColumns(items, perColumn = tilesPerColumn()) {
    const columns = [];
    for (let i = 0; i < items.length; i += perColumn)
        columns.push(items.slice(i, i + perColumn));
    return columns;
}

export class QuickSettings {
    /** [quick-settings:install]
     * menu: the original's panel menu; stylesheet: quickSettings.css;
     * targets: a function returning the PasswordManagerSwitch (for the
     * add-in tiles), or null; createControls: for tests.
     * See docs/quick-settings.md#quick-settings-install */
    constructor(menu, settings, stylesheet, {targets = () => null, createControls = null, createEarbuds = null} = {}) {
        this._menu = menu;
        this._settings = settings;
        this._targets = targets;
        this._createControls = createControls;
        this._createEarbuds = createEarbuds;
        this._timeouts = new Set();
        if (!menu?.box || !menu._boxPointer?.bin)
            return;

        this._theme = St.ThemeContext.get_for_stage(global.stage).get_theme();
        this._stylesheet = stylesheet;
        this._theme.load_stylesheet(stylesheet);

        this._settingsIds = ['changed::quick-settings', 'changed::quick-settings-collapsed',
            'changed::quick-settings-earbuds', 'changed::quick-settings-media', 'changed::quick-settings-output',
            'changed::quick-settings-outputs-hidden', 'changed::quick-settings-outputs-seen',
            'changed::custom-addins']
            .map(signal => settings.connect(signal, () => this._update()));
        this._openStateId = menu.connect('open-state-changed', (_menu, open) => {
            if (open)
                this._onPanelOpened();
            else
                this._update();    // Changes held back while the panel was open
        });
        this._update();
    }

    /** True while the card is part of the panel's popup. */
    get active() {
        return Boolean(this._row);
    }

    /** Rebuilds the add-in tiles, for example once the custom add-ins have
     * finished loading after the quick settings. */
    refresh() {
        if (this.active)
            this._rebuildAddins();
    }

    _update() {
        const on = this._settings.get_boolean('quick-settings');
        // The popup's structure is only changed while the panel is closed.
        if (on && !this.active && !this._menu.isOpen)
            this._attach();
        else if (!on && this.active && !this._menu.isOpen)
            this._detach();
        if (!this.active)
            return;
        this._syncMedia();
        this._syncOutput();
        this._updateEarbuds();
        this._applyCollapsed({animate: Boolean(this._unfolding)});
        this._rebuildAddins();
    }

    /** [quick-settings:earbuds]
     * The earbuds group (earbuds.js, only when installed), under the tiles,
     * while its setting is on. See docs/earbuds.md#earbuds-widget */
    _updateEarbuds() {
        const wanted = Boolean(this._createEarbuds && this._settings.get_boolean('quick-settings-earbuds'));
        if (wanted && !this._earbuds && this._tileArea) {    // The area comes with the controls
            try {
                this._earbuds = this._createEarbuds(() => {
                    if (!this.active)
                        return;
                    this._layoutTiles();
                    this._applyCollapsed();
                });
                // After the tiles and the free room, above the media row.
                this._tileArea.insert_child_at_index(this._earbuds.actor, 2);
            } catch (error) {
                console.warn(`Quick settings: earbuds left out: ${error.message}`);
                this._earbuds = null;
            }
        } else if (!wanted && this._earbuds) {
            this._earbuds.destroy();
            this._earbuds = null;
        }
        this._layoutTiles();
    }

    /** [quick-settings:attach]
     * A popup shows one child: the panel's box. That child becomes a row
     * holding the box and, to its right, the card. Being inside the popup is
     * what lets the card be used without the panel closing: GNOME Shell
     * closes a popup on any press outside it.
     * See docs/quick-settings.md#quick-settings-attach */
    _attach() {
        const bin = this._menu._boxPointer.bin;
        const box = this._menu.box;
        if (bin.get_child() !== box) {
            console.warn('Quick settings: the panel is not built as expected; quick settings are inactive');
            return;
        }
        // The row is exactly as large as the panel's box. The card lies on
        // the box in the layout and is drawn shifted to one side of it, so
        // it takes no room: GNOME Shell places the popup as it would the
        // panel alone.
        this._row = new St.Widget({style_class: 'greedy-quick-row', layout_manager: new Clutter.BinLayout()});
        this._buildCard();
        bin.set_child(null);
        this._row.add_child(box);
        this._row.add_child(this._side);
        bin.set_child(this._row);
        this._widthId = this._side.connect('notify::width', () => this._positionSide());
        this._onLeft = false;
        this._placeSide(false);
    }

    /** [quick-settings:detach] Puts the panel's box back as the popup's only
     * child. See docs/quick-settings.md#quick-settings-attach */
    _detach() {
        if (this._widthId && this._side)
            this._side.disconnect(this._widthId);
        this._widthId = 0;
        this._cancelTimeouts();
        this._earbuds?.destroy();
        this._earbuds = null;
        this._tileArea = null;
        this._grid = null;
        this._layout = null;
        if (this._laterId) {
            GLib.source_remove(this._laterId);
            this._laterId = 0;
        }
        this._destroyControls();
        const bin = this._menu._boxPointer?.bin;
        const box = this._menu.box;
        if (bin && box && this._row) {
            this._row.remove_child(box);
            bin.set_child(box);
        }
        this._row?.destroy();
        this._row = null;
        this._side = null;
        this._card = null;
        this._content = null;
        this._columns = null;
        this._mediaRow = null;
        this._outputTile = null;
        this._chooser = null;
        this._sliders = [];
        this._switches = [];
        this._addinTiles = [];
    }

    /** [quick-settings:card]
     * The card, as tall as the panel, and the handle on its outer edge. In
     * the card: a column with the two sliders above each other, and beside
     * it the tile area: the switches and the add-ins in rows, and the
     * earbuds group under them (_layoutTiles).
     * See docs/quick-settings.md#quick-settings-card */
    _buildCard() {
        this._side = new St.BoxLayout({
            style_class: 'greedy-quick-side', y_expand: true, x_align: Clutter.ActorAlign.START,
        });
        this._handleIcon = new St.Icon({style_class: 'greedy-quick-handle-icon'});
        this._handle = new St.Button({
            style_class: 'greedy-quick-handle', can_focus: true, child: this._handleIcon,
            y_expand: true,
        });
        this._handle.connect('clicked', () => {
            this._unfolding = true;    // Animate the change that follows
            this._settings.set_boolean('quick-settings-collapsed', !this._settings.get_boolean('quick-settings-collapsed'));
            this._unfolding = false;
            this._placeSide();    // The same side; the card's place follows its new width
        });
        // One shape: the controls and, on the outer edge, the handle. Folded
        // away, the controls are hidden and the shape is just the handle.
        this._card = new St.BoxLayout({style_class: 'greedy-quick-card', x_expand: true});
        // The controls: the columns (sliders, tile area).
        this._content = verticalBox('greedy-quick-content');
        this._columns = new St.BoxLayout({style_class: 'greedy-quick-columns', y_expand: true});
        this._content.add_child(this._columns);
        this._card.add_child(this._content);
        this._card.add_child(this._handle);
        this._side.add_child(this._card);

        this._sliders = [];
        this._switches = [];
        this._addinTiles = [];
        const onChange = () => this._syncControls();
        Promise.resolve(this._createControls
            ? this._createControls(onChange)
            : import('./quickControls.js').then(module => module.createControls(onChange)))
            .then(controls => {
                if (!this._card) {    // Switched off meanwhile
                    [...controls.sliders, ...controls.switches].forEach(entry => entry.control.destroy());
                    return;
                }
                this._controls = controls;
                this._sliders = controls.sliders.map(entry => this._slider(entry));
                this._sliderColumn = verticalBox('greedy-quick-column');
                this._sliderColumn.y_expand = true;
                this._switches = controls.switches.map(entry => this._switchTile(entry));
                this._sliders.forEach(slider => this._sliderColumn.add_child(slider.actor));
                this._tileArea = verticalBox('greedy-quick-column greedy-quick-tile-area');
                // [quick-settings:top-and-bottom] The tiles fill the area from
                // the top; the earbuds group and, under it, the media row
                // sit at the bottom. The room between them is left free,
                // for more tiles.
                // See docs/quick-settings.md#quick-settings-responsive
                this._tileArea.y_expand = true;
                this._grid = verticalBox('greedy-quick-column');
                this._tileArea.add_child(this._grid);
                this._tileArea.add_child(new St.Widget({style_class: 'greedy-quick-free', y_expand: true}));
                this._columns.add_child(this._sliderColumn);
                this._columns.add_child(this._tileArea);
                this._buildMedia(controls.media ?? null);
                this._buildOutput(controls.output ?? null);
                this._updateEarbuds();
                this._rebuildAddins();
                this._applyCollapsed();
                this._syncControls();
            })
            .catch(error => console.warn(`Quick settings: controls not loaded: ${error.message}\n${error.stack ?? ''}`));
    }

    /** [quick-settings:sliders]
     * A tall slider: a track with a fill that grows from the bottom and the
     * control's icon at its foot. Pressed or touched, it follows the pointer
     * or the finger up and down (also when it leaves the slider); the
     * scroll wheel and the arrow keys move it in steps.
     * See docs/quick-settings.md#quick-settings-sliders */
    _slider(entry) {
        const actor = new St.Widget({
            style_class: 'greedy-quick-slider', reactive: true, can_focus: true, track_hover: true,
            layout_manager: new Clutter.BinLayout(), accessible_name: entry.name,
        });
        // As wide as a tile; the two sliders share the card's height.
        actor.set_width(SLIDER_WIDTH);
        actor.y_expand = true;
        // The fill is as large as the track and shown from the bottom up to
        // the value (a clip). Its size never changes, so a slider's value
        // has no effect on how the two sliders share the card's height.
        const fill = new St.Widget({style_class: 'greedy-quick-slider-fill', x_expand: true, y_expand: true});
        const icon = new St.Icon({
            style_class: 'greedy-quick-slider-icon', icon_name: entry.icon,
            x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.END, x_expand: true, y_expand: true,
        });
        actor.add_child(fill);
        actor.add_child(icon);
        const slider = {entry, actor, fill, value: 0, dragging: false, grab: null};

        const setFromEvent = event => {
            const [, y] = event.get_coords();
            const [, top] = actor.get_transformed_position();
            const [, height] = actor.get_transformed_size();
            this._setSlider(slider, valueAt(y - top, height), true);
        };
        const start = event => {
            slider.dragging = true;
            try {
                slider.grab = global.stage.grab(actor);
            } catch {
                slider.grab = null;    // Without a grab it still follows while over the slider
            }
            setFromEvent(event);
            return Clutter.EVENT_STOP;
        };
        const stop = () => {
            slider.dragging = false;
            slider.grab?.dismiss();
            slider.grab = null;
            return Clutter.EVENT_STOP;
        };
        actor.connect('button-press-event', (_actor, event) => start(event));
        actor.connect('button-release-event', () => (slider.dragging ? stop() : Clutter.EVENT_PROPAGATE));
        actor.connect('motion-event', (_actor, event) => {
            if (!slider.dragging)
                return Clutter.EVENT_PROPAGATE;
            setFromEvent(event);
            return Clutter.EVENT_STOP;
        });
        actor.connect('touch-event', (_actor, event) => {
            const type = event.type();
            if (type === Clutter.EventType.TOUCH_BEGIN)
                return start(event);
            if (type === Clutter.EventType.TOUCH_UPDATE && slider.dragging) {
                setFromEvent(event);
                return Clutter.EVENT_STOP;
            }
            if (type === Clutter.EventType.TOUCH_END || type === Clutter.EventType.TOUCH_CANCEL)
                return stop();
            return Clutter.EVENT_PROPAGATE;
        });
        actor.connect('scroll-event', (_actor, event) => {
            const direction = event.get_scroll_direction();
            let step = 0;
            if (direction === Clutter.ScrollDirection.UP)
                step = SLIDER_STEP;
            else if (direction === Clutter.ScrollDirection.DOWN)
                step = -SLIDER_STEP;
            else if (direction === Clutter.ScrollDirection.SMOOTH)
                step = -event.get_scroll_delta()[1] * SLIDER_STEP;
            if (step)
                this._setSlider(slider, slider.value + step, true);
            return Clutter.EVENT_STOP;
        });
        actor.connect('key-press-event', (_actor, event) => {
            const key = event.get_key_symbol();
            if (key !== Clutter.KEY_Up && key !== Clutter.KEY_Down)
                return Clutter.EVENT_PROPAGATE;
            this._setSlider(slider, slider.value + (key === Clutter.KEY_Up ? SLIDER_STEP : -SLIDER_STEP), true);
            return Clutter.EVENT_STOP;
        });
        actor.connect('destroy', () => {
            slider.grab?.dismiss();
            slider.grab = null;
        });
        // The fill is a share of the slider's height, which is only known
        // once the card is laid out, and changes with the panel's height.
        // Every change of the slider's place or size, not only of its height:
        // the first layout after it was shown can come without one.
        actor.connect('notify::allocation', () => this._setSlider(slider, slider.value, false));
        return slider;
    }

    /** Shows a value on a slider and, if the user set it, passes it on. */
    _setSlider(slider, value, byUser) {
        slider.value = clamp(value);
        // The size the slider is drawn at; before it has been laid out,
        // "height" would only be the smallest it can be.
        const laidOut = slider.actor.has_allocation?.() ? slider.actor.get_allocation_box() : null;
        const size = (allocated, own, fallback) => (allocated > 0 ? allocated : own > 0 ? own : fallback);
        const full = size(laidOut?.get_height(), laidOut ? 0 : slider.actor.height, SLIDER_FALLBACK_HEIGHT);
        const width = size(laidOut?.get_width(), laidOut ? 0 : slider.actor.width, SLIDER_WIDTH);
        const height = Math.round(slider.value * full);
        slider.fill.set_clip(0, full - height, width, height);
        slider.fill.visible = height > 0;
        if (byUser)
            slider.entry.control.set(slider.value);
    }

    /** [quick-settings:media-row]
     * The media row at the bottom of the tile area, under the earbuds
     * group: previous, play or pause, and next, for the media player in
     * use. The three buttons share the area's width. The row
     * is only there while its setting is on and there is a player.
     * See docs/quick-settings.md#quick-settings-media */
    _buildMedia(media) {
        this._media = media;
        if (!media)
            return;
        const button = (name, action) => {
            const icon = new St.Icon({style_class: 'greedy-quick-tile-icon'});
            const actor = new St.Button({
                style_class: 'greedy-quick-tile greedy-quick-media-button', can_focus: true,
                accessible_name: name, child: icon, x_expand: true,
            });
            actor.set_height(TILE_SIZE);
            actor.connect('clicked', action);
            return {actor, icon};
        };
        this._playButton = button('Play or pause', () => {
            media.playPause();
            this._showPlaying(!this._playing);    // At once; the player's answer follows
        });
        this._nextButton = button('Next', () => media.next());
        this._nextButton.icon.icon_name = 'media-skip-forward-symbolic';
        this._previousButton = button('Previous', () => media.previous());
        this._previousButton.icon.icon_name = 'media-skip-backward-symbolic';
        // A card of its own around the buttons, like the earbuds group's.
        this._mediaRow = new St.BoxLayout({
            style_class: 'greedy-quick-group greedy-quick-media', reactive: true, track_hover: true,
        });
        this._mediaRow.add_child(this._previousButton.actor);
        this._mediaRow.add_child(this._playButton.actor);
        this._mediaRow.add_child(this._nextButton.actor);
        this._tileArea.add_child(this._mediaRow);    // At the very bottom
        this._syncMedia();
        this._syncOutput();
    }

    _showPlaying(playing) {
        this._playing = Boolean(playing);
        this._playButton.icon.icon_name = this._playing
            ? 'media-playback-pause-symbolic' : 'media-playback-start-symbolic';
        this._playButton.actor.accessible_name = this._playing ? 'Pause' : 'Play';
    }

    /** Whether the media row is shown: its setting is on and there is a player. */
    _syncMedia() {
        if (!this._mediaRow)
            return false;
        let shown = false;
        try {
            shown = this._settings.get_boolean('quick-settings-media') && Boolean(this._media.available);
            if (shown) {
                this._showPlaying(this._media.playing);
                // Greyed out while the player has nothing to skip to.
                for (const [button, can] of [[this._nextButton, this._media.canNext],
                    [this._previousButton, this._media.canPrevious]]) {
                    button.actor.reactive = Boolean(can);
                    button.actor.can_focus = Boolean(can);
                    if (can)
                        button.actor.remove_style_class_name('greedy-quick-unavailable');
                    else
                        button.actor.add_style_class_name('greedy-quick-unavailable');
                }
            }
        } catch (error) {
            if (!this._mediaFailed)
                console.warn(`Quick settings: media controls left out: ${error.message}`);
            this._mediaFailed = true;
        }
        this._mediaRow.visible = shown;
        return shown;
    }

    /** [quick-settings:output-tile]
     * The audio output tile, after the switches: it shows the icon of the
     * output in use and opens the list of outputs (_showChooser). Only
     * there while its setting is on and there is more than one output.
     * See docs/quick-settings.md#quick-settings-output */
    _buildOutput(output) {
        this._output = output;
        if (!output)
            return;
        const icon = new St.Icon({style_class: 'greedy-quick-tile-icon', icon_name: 'audio-speakers-symbolic'});
        const actor = new St.Button({
            style_class: 'greedy-quick-tile', can_focus: true, accessible_name: 'Audio output', child: icon,
        });
        actor.set_size(TILE_SIZE, TILE_SIZE);
        actor.visible = false;
        actor.connect('clicked', () => this._showChooser());
        this._outputTile = {entry: {id: 'output', name: 'Audio output'}, actor, icon};
        this._syncOutput();
    }

    _syncOutput() {
        if (!this._outputTile)
            return;
        let outputs = [];
        try {
            if (this._settings.get_boolean('quick-settings-output')) {
                const all = this._output.outputs();
                // For the preferences: which outputs there are to hide.
                const seen = this._settings.get_strv('quick-settings-outputs-seen');
                const merged = mergeSeenOutputs(seen, all);
                if (merged !== seen)
                    this._settings.set_strv('quick-settings-outputs-seen', merged);
                outputs = offeredOutputs(all, this._settings.get_strv('quick-settings-outputs-hidden'), merged);
            }
        } catch (error) {
            if (!this._outputFailed)
                console.warn(`Quick settings: audio outputs left out: ${error.message}`);
            this._outputFailed = true;
        }
        const active = outputs.find(output => output.active);
        this._outputTile.actor.visible = outputs.length > 1;
        this._outputTile.icon.icon_name = symbolicName(active?.icon);
        this._outputTile.actor.accessible_name = active ? `Audio output: ${active.name}` : 'Audio output';
        if (this._chooser)
            this._fillChooser(outputs);
    }

    /** [quick-settings:output-chooser]
     * The list of audio outputs, shown over the clipboard panel, exactly its
     * size: a back row and one row per output, the one in use filled with
     * the system's accent colour. Choosing one makes it the output in use
     * and puts the list away; so do the back row and a press anywhere on
     * the quick settings card.
     * See docs/quick-settings.md#quick-settings-output */
    _showChooser() {
        if (this._chooser || !this._output)
            return;
        this._chooser = verticalBox('greedy-quick-chooser');
        this._chooser.y_expand = true;
        const back = new St.Button({
            style_class: 'greedy-quick-choice greedy-quick-chooser-back', can_focus: true,
            accessible_name: 'Back', x_expand: true,
            child: choiceContent('go-previous-symbolic', 'Audio output'),
        });
        back.connect('clicked', () => this._hideChooser());
        this._chooser.add_child(back);
        // The list scrolls if there are more outputs than fit.
        this._chooserList = verticalBox('greedy-quick-chooser-list');
        const scroll = new St.ScrollView({
            style_class: 'greedy-quick-chooser-scroll', y_expand: true, overlay_scrollbars: true,
            hscrollbar_policy: St.PolicyType.NEVER, vscrollbar_policy: St.PolicyType.AUTOMATIC,
        });
        scroll.set_child(this._chooserList);
        this._chooser.add_child(scroll);
        // Over the clipboard panel, exactly its size: the row is as large
        // as the panel's box, and the list fills the row. The quick
        // settings stay as they are beside it.
        this._chooser.x_expand = true;
        this._chooser.style = this._solidBackground ?? null;
        this._row.add_child(this._chooser);
        // A press or touch anywhere on the quick settings card puts the
        // list away, and does nothing else.
        this._dismissId = this._card.connect('captured-event', (_actor, event) => {
            const type = event.type();
            if (type !== Clutter.EventType.BUTTON_PRESS && type !== Clutter.EventType.TOUCH_BEGIN)
                return Clutter.EVENT_PROPAGATE;
            this._hideChooser();
            return Clutter.EVENT_STOP;
        });
        this._syncOutput();
    }

    _fillChooser(outputs) {
        for (const row of this._chooserList.get_children())
            row.destroy();
        const colour = accentColour();
        for (const output of outputs) {
            const row = new St.Button({
                style_class: 'greedy-quick-choice', can_focus: true, accessible_name: output.name, x_expand: true,
                child: choiceContent(symbolicName(output.icon), output.name),
            });
            if (output.active) {
                row.add_style_class_name('greedy-quick-on');
                row.style = colour ? `background-color: ${colour};` : null;
            }
            row.connect('clicked', () => {
                this._output.select(output.id);
                this._hideChooser();
            });
            this._chooserList.add_child(row);
        }
    }

    _hideChooser() {
        if (!this._chooser)
            return;
        if (this._dismissId) {
            this._card.disconnect(this._dismissId);
            this._dismissId = 0;
        }
        this._chooser.destroy();
        this._chooser = null;
        this._chooserList = null;
        this._syncOutput();    // The tile's icon up to date
    }

    /** [quick-settings:switches]
     * A switch as a square tile with the control's icon: filled with the
     * system's accent colour while on.
     * See docs/quick-settings.md#quick-settings-switches */
    _switchTile(entry) {
        const actor = new St.Button({
            style_class: 'greedy-quick-tile', can_focus: true, accessible_name: entry.name,
            child: new St.Icon({style_class: 'greedy-quick-tile-icon', icon_name: entry.icon}),
        });
        actor.set_size(TILE_SIZE, TILE_SIZE);
        const tile = {entry, actor, on: false};
        actor.connect('clicked', () => {
            const on = !tile.on;
            // [quick-settings:closing-switch] A switch that changes the
            // window in use (full screen) closes the panel first: the window
            // gets the focus back, and the change is what is seen next.
            // See docs/quick-settings.md#quick-settings-switches
            if (entry.closesPanel)
                this._menu.close();
            entry.control.set(on);
            this._showSwitch(tile, on);    // At once; the service's answer follows
        });
        return tile;
    }

    _showSwitch(tile, on) {
        tile.on = Boolean(on);
        if (tile.on)
            tile.actor.add_style_class_name('greedy-quick-on');
        else
            tile.actor.remove_style_class_name('greedy-quick-on');
        const colour = tile.on ? accentColour() : null;
        tile.actor.style = colour ? `background-color: ${colour};` : null;
    }

    /** [quick-settings:sync]
     * Shows what the controls report: values, and only the controls this
     * computer has. A slider being dragged is left alone.
     * See docs/quick-settings.md#quick-settings-controls */
    _syncControls() {
        const each = (items, show) => {
            for (const item of items ?? []) {
                try {
                    const {control} = item.entry;
                    // [quick-settings:unavailable] A control marked to stay
                    // is shown greyed out, and cannot be pressed, while
                    // there is nothing for it to act on; the others are
                    // left out. See docs/quick-settings.md#quick-settings-switches
                    const available = Boolean(control.available);
                    const stays = Boolean(item.entry.staysWhenUnavailable);
                    item.actor.visible = available || stays;
                    item.actor.reactive = available;
                    item.actor.can_focus = available;
                    if (available || !stays)
                        item.actor.remove_style_class_name('greedy-quick-unavailable');
                    else
                        item.actor.add_style_class_name('greedy-quick-unavailable');
                    if (available)
                        show(item, control);
                    else if (stays)
                        show(item, {value: false});
                } catch (error) {
                    item.actor.visible = false;
                    if (!item.failed)
                        console.warn(`Quick settings: ${item.entry.name} left out: ${error.message}`);
                    item.failed = true;
                }
            }
        };
        each(this._sliders, (slider, control) => {
            if (!slider.dragging)
                this._setSlider(slider, control.value ?? 0, false);
        });
        each(this._switches, (tile, control) => this._showSwitch(tile, control.value === true));
        this._syncMedia();
        this._syncOutput();
        this._layoutTiles();
    }

    /** [quick-settings:addins]
     * The enabled custom add-ins as tiles, in columns of three, if they are
     * to be shown here (each add-in's "place"). A tile starts its add-in and
     * shows the icon of the state it is in, like the button in Large spacing.
     * See docs/quick-settings.md#quick-settings-addins */
    _rebuildAddins() {
        if (!this._card)
            return;
        for (const tile of this._addinTiles ?? [])
            tile.actor.destroy();
        this._addinTiles = [];
        this._accentParts = new Map();
        const targets = this._targets();
        const providers = (targets?.enabledProviders() ?? []).filter(provider => shownIn(provider, 'quick', true));
        for (const provider of providers) {
            const icon = new St.Icon({
                style_class: 'greedy-quick-tile-icon', gicon: appIcon(provider.desktopIds, provider.iconName),
            });
            const actor = new St.Button({
                style_class: 'greedy-quick-tile greedy-quick-addin', can_focus: true,
                accessible_name: provider.name, child: icon,
            });
            actor.set_size(TILE_SIZE, TILE_SIZE);
            const tile = {provider, actor, icon, read: 0};
            actor.connect('clicked', () => {
                Promise.resolve(this._targets()?.open(provider)).then(() => this._refreshAddinsSoon());
            });
            this._addinTiles.push(tile);
        }
        this._layout = null;    // New tiles: lay out even if the arrangement is the same
        this._layoutTiles();
        if (this._menu.isOpen)
            this._refreshAddins();
    }

    /** [quick-settings:layout-tiles]
     * Lays the tile area out for what there is to show and for the card's
     * height (tileColumns): the switches this computer has, then the
     * add-ins, in rows of as many tiles as the area is wide; under them the
     * earbuds group, as wide as the area. Nothing is rebuilt while the
     * layout stays the same.
     * See docs/quick-settings.md#quick-settings-responsive */
    _layoutTiles() {
        if (!this._grid)
            return;
        const tiles = [...(this._switches ?? []).filter(tile => tile.actor.visible),
            ...(this._outputTile?.actor.visible ? [this._outputTile] : []), ...this._addinTiles ?? []];
        const group = this._earbuds?.actor.visible ? this._earbuds : null;
        // The media row at the top takes its height from what the tiles have.
        const media = this._mediaRow?.visible ? MEDIA_HEIGHT + TILE_GAP : 0;
        const panel = this._menu.box.height > 0 ? this._menu.box.height : PANEL_HEIGHT;
        // The media row's three buttons need an area two tiles wide.
        const columns = Math.max(tileColumns(tiles.length, group ? group.modesShown : null, panel - media),
            media ? 2 : 1);
        const layout = `${columns}:${media}:${group ? group.modesShown : '-'}:${tiles.map(tile => tile.entry?.id ?? tile.provider.id).join(',')}`;
        if (layout === this._layout)
            return;
        this._layout = layout;
        const hidden = [...this._switches ?? [], ...(this._outputTile ? [this._outputTile] : [])]
            .filter(tile => !tile.actor.visible);
        for (const tile of [...tiles, ...hidden])
            tile.actor.get_parent()?.remove_child(tile.actor);
        for (const row of this._grid.get_children())
            row.destroy();
        for (const rowTiles of inColumns(tiles, columns)) {
            // Rows start at the left, so a row that is not full stays on the grid.
            const row = new St.BoxLayout({style_class: 'greedy-quick-tile-row', x_align: Clutter.ActorAlign.START});
            rowTiles.forEach(tile => row.add_child(tile.actor));
            this._grid.add_child(row);
        }
        // With the earbuds group under them, the tiles line up with the
        // tiles inside the group's card.
        if (group || media)
            this._grid.add_style_class_name('greedy-quick-inset');
        else
            this._grid.remove_style_class_name('greedy-quick-inset');
        this._grid.visible = tiles.length > 0;
        this._tileArea.visible = tiles.length > 0 || Boolean(group) || Boolean(media);
        this._earbuds?.layout?.(columns);
    }

    async _refreshAddins() {
        await Promise.all((this._addinTiles ?? []).map(tile => this._refreshAddin(tile)));
    }

    async _refreshAddin(tile) {
        const targets = this._targets();
        const read = tile.read += 1;
        const state = await (targets?.stateOf?.(tile.provider) ?? null);
        if (!this._addinTiles?.includes(tile) || tile.read !== read)
            return;    // Rebuilt meanwhile, or a later read counts
        tile.icon.gicon = state?.icon
            ? appIcon([state.icon, `${state.icon}.desktop`], state.icon)
            : appIcon(tile.provider.desktopIds, tile.provider.iconName);
        const parts = Boolean(state?.accent) && hasAccentParts(this._accentParts, state.icon);
        tile.icon.style = accentStyle(Boolean(state?.accent), parts);
    }

    _refreshAddinsSoon() {
        this._cancelTimeouts();
        for (const delay of FOLLOW_UP_MS) {
            const id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, delay, () => {
                this._timeouts.delete(id);
                if (this._menu?.isOpen)
                    this._refreshAddins();
                return GLib.SOURCE_REMOVE;
            });
            this._timeouts.add(id);
        }
    }

    _cancelTimeouts() {
        for (const id of this._timeouts)
            GLib.source_remove(id);
        this._timeouts.clear();
    }

    /** [quick-settings:collapse]
     * Folded away, the controls are hidden and the card is just its handle,
     * next to the panel; the handle's arrow points the way the card will go.
     * The popup is then only as wide as the panel and the handle, so near
     * a screen edge the panel is placed for that width; unfolding there can
     * move it. The choice is the 'quick-settings-collapsed'
     * setting, so it is kept.
     * See docs/quick-settings.md#quick-settings-collapse */
    _applyCollapsed({animate = false} = {}) {
        const collapsed = this._settings.get_boolean('quick-settings-collapsed');
        // Folded away, the card takes only the handle's width: the popup is
        // as narrow as it looks, also for where GNOME Shell places it.
        this._content.visible = !collapsed;
        // The card folds towards the panel and unfolds away from it.
        const towardsPanel = this._onLeft ? 'pan-end-symbolic' : 'pan-start-symbolic';
        const awayFromPanel = this._onLeft ? 'pan-start-symbolic' : 'pan-end-symbolic';
        this._handleIcon.icon_name = collapsed ? awayFromPanel : towardsPanel;
        this._handle.accessible_name = collapsed ? 'Show the quick settings' : 'Hide the quick settings';
        if (collapsed)
            this._card.add_style_class_name('greedy-quick-collapsed');
        else
            this._card.remove_style_class_name('greedy-quick-collapsed');
        this._positionSide();
        if (animate && !collapsed) {
            this._content.opacity = 0;
            ease(this._content, {opacity: 255});
        } else {
            this._content.opacity = 255;
        }
    }

    /** [quick-settings:place-side]
     * Puts the card beside the panel: on the right if it fits there on the
     * screen, otherwise on the left (cardOnLeft), with the handle on the
     * card's outer edge. The panel is never moved for the card.
     * onLeft: the side, if already known.
     * See docs/quick-settings.md#quick-settings-side */
    _placeSide(onLeft = this._sideByRoom()) {
        if (!this.active)
            return;
        this._onLeft = onLeft;
        const order = (parent, children) => children.forEach((child, index) => {
            if (parent.get_children()[index] !== child)
                parent.set_child_at_index(child, index);
        });
        order(this._card, this._onLeft ? [this._handle, this._content] : [this._content, this._handle]);
        // For the stylesheet: which edge of the card the handle is on.
        if (this._onLeft)
            this._card.add_style_class_name('greedy-quick-on-left');
        else
            this._card.remove_style_class_name('greedy-quick-on-left');
        this._applyCollapsed();
        this._positionSide();
    }

    /** [quick-settings:position-side]
     * Draws the card beside the panel's box: shifted right by the box's
     * width and the gap, or left by its own width and the gap. A shift
     * changes no layout, so nothing else moves.
     * See docs/quick-settings.md#quick-settings-attach */
    _positionSide() {
        if (!this._side)
            return;
        const natural = actor => actor.get_preferred_width?.(-1)?.[1] ?? 0;
        const sideWidth = this._side.width > 0 ? this._side.width : natural(this._side);
        const boxWidth = this._menu.box.width > 0 ? this._menu.box.width : natural(this._menu.box);
        this._side.translation_x = this._onLeft ? -(sideWidth + ROW_GAP) : boxWidth + ROW_GAP;
    }

    /** Where the panel's box is, or will be, on the screen (left edge and
     * width): from the popup's own place once it is laid out; before that,
     * from the side GNOME Shell is going to choose (predictArrowSide). */
    _panelPlace(predict) {
        const box = this._menu.box;
        const natural = actor => actor.get_preferred_width(-1)[1];
        const width = box.width > 0 ? box.width : natural(box);
        const boxPointer = this._menu._boxPointer;
        const source = predict ? boxPointer._sourceActor : null;
        if (!source)
            return {x: box.get_transformed_position()[0], width};
        const [x] = source.get_transformed_position();
        const [sourceWidth] = source.get_transformed_size();
        const edges = {x1: x, x2: x + sourceWidth};
        const workArea = Main.layoutManager.getWorkAreaForMonitor(Main.layoutManager.findIndexForActor(source));
        const popupWidth = natural(boxPointer);
        const side = predictArrowSide(boxPointer._userArrowSide, edges, popupWidth, workArea);
        if (side === St.Side.LEFT)
            return {x: Math.min(edges.x2, workArea.x + workArea.width - popupWidth), width};
        if (side === St.Side.RIGHT)
            return {x: Math.max(edges.x1 - popupWidth, workArea.x), width};
        return {x: box.get_transformed_position()[0], width};    // Under the top bar: where it was last
    }

    /** The side with room for the card (cardOnLeft); the right if that
     * cannot be worked out. */
    _sideByRoom(predict = false) {
        try {
            const panel = this._panelPlace(predict);
            // [quick-settings:unfolded-width] The side is chosen for the card
            // unfolded, also while it is folded away: the handle is then
            // already where the card will fold out, and does not change
            // sides when it does. See docs/quick-settings.md#quick-settings-side
            const shown = this._content.visible;
            this._content.visible = true;
            const width = this._side.get_preferred_width(-1)[1] + ROW_GAP;
            this._content.visible = shown;
            const workArea = Main.layoutManager.getWorkAreaForMonitor(
                Main.layoutManager.findIndexForActor(this._menu.box));
            return cardOnLeft(panel, width, workArea);
        } catch {
            return false;
        }
    }

    /** [quick-settings:opened]
     * Each time the panel opens: the card takes the panel's background
     * (see-through with the glass look), its tiles are laid out for the
     * panel's height, and it shows the current values. GNOME Shell places
     * the popup as it would the panel alone. The card's side is chosen for
     * where the panel is going to be, before anything is drawn; the card
     * stays unseen for a moment, then its side is checked against where the
     * panel really is, and it folds out.
     * See docs/quick-settings.md#quick-settings-opened */
    _onPanelOpened() {
        if (!this.active)
            return;
        let background = null;
        try {
            const colour = this._menu.box.get_theme_node().get_background_color();
            const glass = this._settings.get_boolean('glass-look') && this._settings.get_boolean('large-spacing');
            // The box's own colour is already see-through with the glass
            // look; its alpha is not read, so the same amount is applied once.
            background = glassBackground(colour, glass ? this._settings.get_int('glass-transparency') : 0);
            // For what is drawn over the panel (the list of outputs): solid,
            // so that the history under it does not show through.
            this._solidBackground = glassBackground(colour, 0);
        } catch {
            // Colour not available: the stylesheet's fallback is used
        }
        this._card.style = background;
        this._hideChooser();    // Each opening starts with the controls
        this._layoutTiles();
        this._placeSide(this._sideByRoom(true));
        this._side.opacity = 0;
        if (this._laterId)
            GLib.source_remove(this._laterId);
        this._laterId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, REVEAL_DELAY_MS, () => {
            this._laterId = 0;
            if (this.active) {
                if (this._menu.isOpen)
                    this._placeSide();
                this._reveal();
            }
            return GLib.SOURCE_REMOVE;
        });
        this._syncControls();
        this._earbuds?.sync();
        this._refreshAddins();
    }

    /** [quick-settings:reveal]
     * The card folds out from the panel's edge: it grows from that edge and
     * fades in. See docs/quick-settings.md#quick-settings-opened */
    _reveal() {
        // Laid out by now: the sliders show their values at their real size.
        this._layoutTiles();
        for (const slider of this._sliders ?? [])
            this._setSlider(slider, slider.value, false);
        this._side.set_pivot_point?.(this._onLeft ? 1 : 0, 0.5);
        this._side.scale_x = 0.85;
        ease(this._side, {opacity: 255, scale_x: 1});
    }

    _destroyControls() {
        for (const entry of [...this._controls?.sliders ?? [], ...this._controls?.switches ?? []])
            entry.control.destroy();
        this._controls?.media?.destroy();
        this._controls?.output?.destroy();
        this._controls = null;
    }

    /** [quick-settings:cleanup]
     * See docs/quick-settings.md#quick-settings-install */
    destroy() {
        if (this._settingsIds) {
            this._settingsIds.forEach(id => this._settings.disconnect(id));
            this._settingsIds = null;
        }
        if (this._openStateId) {
            this._menu.disconnect(this._openStateId);
            this._openStateId = 0;
        }
        if (this.active)
            this._detach();
        if (this._stylesheet) {
            this._theme.unload_stylesheet(this._stylesheet);
            this._stylesheet = null;
        }
        this._menu = null;
        this._settings = null;
    }
}
