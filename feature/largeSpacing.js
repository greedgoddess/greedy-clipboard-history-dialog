/* largeSpacing.js — larger touch targets for the clipboard panel
 *
 * SPDX-License-Identifier: GPL-2.0-or-later
 *
 * With the 'large-spacing' setting on, the panel gets one fixed size on every
 * tab, a compact tab bar with icons instead of names, and rounded corners that
 * match a password manager's search window (sizes in largeSpacing.css), and
 * the menu entries at the bottom ("Extension Settings…", "Clear (except
 * pinned)") are replaced by a row of icon buttons. The buttons trigger the
 * original entries, so they behave exactly as before. Buttons for the enabled
 * password managers come first.
 * Explained section by section in docs/large-spacing.md.
 */

// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';

import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import {appIcon, accentColour, accentStyle, glassBackground, hasAccentParts, marksAccentParts, shownIn,
    GLASS_TRANSPARENCY_DEFAULT, GLASS_TRANSPARENCY_MAX} from './addinIcons.js';

// Shared with the quick settings; kept here under their old names too.
export {appIcon, accentColour, accentStyle, glassBackground, marksAccentParts, GLASS_TRANSPARENCY_DEFAULT, GLASS_TRANSPARENCY_MAX};

const CLEAR_LABEL = /^Clear\b/;
const SETTINGS_LABEL = /^Extension Settings/;
const SCROLL_VIEW_CLASS = 'clipboard-history-scrollview';
const SEARCH_CLASS = 'clipboard-history-search';
const SEARCH_ROW_CLASS = 'greedy-spacing-search-row';
const TAB_BAR_CLASS = 'clipboard-history-tabbar';
const PANEL_CLASS = 'greedy-large-spacing-panel';
const LARGE_SPACING_CLASS = 'greedy-large-spacing';
const GLASS_CLASS = 'greedy-glass';
const GLASS_PANEL_CLASS = 'greedy-glass-panel';
const FLUSH_ROW_CLASS = 'greedy-spacing-flush-row';

/** [large-spacing:tab-icons]
 * Icon for each tab, by the tab's name; each with fallbacks, the first one
 * the icon theme has is used. Tabs with other names keep their text.
 * See docs/large-spacing.md#large-spacing-tab-icons */
export const TAB_ICONS = {
    Text: ['text-x-generic-symbolic', 'format-text-plaintext-symbolic', 'edit-paste-symbolic'],
    Images: ['image-x-generic-symbolic', 'camera-photo-symbolic'],
    Emoji: ['emoji-people-symbolic', 'face-smile-symbolic'],
    Kaomoji: ['face-wink-symbolic', 'face-smile-big-symbolic', 'emoji-body-symbolic'],
    Symbols: ['emoji-symbols-symbolic', 'insert-text-symbolic'],
};
const EMOJI_BUTTON_CLASS = 'clipboard-history-emoji-button';
const EMOJI_ROW_CLASS = 'clipboard-history-emoji-row';
const KAOMOJI_BUTTON_CLASS = 'clipboard-history-kaomoji-button';
const NARROW_CELLS_CLASS = 'greedy-spacing-narrow-cells';
export const WIDE_GRID_COLUMNS = 8;    // Grids with more columns get narrower cells
// After a button was used, its state is read again at these times: a tool
// may report its new state only once a device has confirmed it (AirPods take
// up to about a second), and one early read would show the old state.
export const STATE_FOLLOW_UP_MS = [400, 1000, 2000];

/** [large-spacing:find-actions]
 * The original's two menu entries, recognised by their labels.
 * items: the menu's children; each may have a label with text.
 * See docs/large-spacing.md#large-spacing-find-actions */
export function findMenuActions(items) {
    const byLabel = pattern => items.find(item => pattern.test(item?.label?.text ?? '')) ?? null;
    return {settings: byLabel(SETTINGS_LABEL), clear: byLabel(CLEAR_LABEL)};
}

/** [large-spacing:button-order]
 * Optional entries first, then settings, then clear.
 * See docs/large-spacing.md#large-spacing-button-order */
export function orderButtons(optional, settings, clear) {
    return [...optional, settings, clear];
}

function findByStyleClass(actor, styleClass) {
    if (actor.has_style_class_name?.(styleClass))
        return actor;
    for (const child of actor.get_children?.() ?? []) {
        const found = findByStyleClass(child, styleClass);
        if (found)
            return found;
    }
    return null;
}

function findAllByStyleClass(actor, styleClass, found = []) {
    if (actor.has_style_class_name?.(styleClass))
        found.push(actor);
    for (const child of actor.get_children?.() ?? [])
        findAllByStyleClass(child, styleClass, found);
    return found;
}

function setStyleClass(actor, name, on) {
    if (on)
        actor.add_style_class_name(name);
    else
        actor.remove_style_class_name(name);
}

/** For the activity log: the colours GNOME Shell has worked out for an icon,
 * and the system's accent colour, to tell where a colour goes missing. */
function resolvedColours(icon) {
    const hex = colour => colour
        ? `#${[colour.red, colour.green, colour.blue].map(part => Math.round(part).toString(16).padStart(2, '0')).join('')}`
        : 'unknown';
    try {
        const colours = icon.get_theme_node().get_icon_colors();
        const [accent] = St.ThemeContext.get_for_stage(global.stage).get_accent_color?.() ?? [];
        return `icon colours: normal ${hex(colours.foreground)}, marked parts ${hex(colours.warning)}; ` +
            `system accent ${hex(accent)}`;
    } catch (error) {
        return `icon colours not available (${error.message})`;
    }
}

export class LargeSpacing {
    /** [large-spacing:install]
     * menu: the original's panel menu; stylesheet: largeSpacing.css;
     * passwordManagers: a function returning the PasswordManagerSwitch, or
     * null when that integration is not installed or not loaded yet.
     * See docs/large-spacing.md#large-spacing-install */
    constructor(menu, settings, stylesheet, passwordManagers) {
        this._menu = menu;
        this._settings = settings;
        this._passwordManagers = passwordManagers;
        this._applied = false;
        this.active = Boolean(menu);
        if (!menu)
            return;

        this._theme = St.ThemeContext.get_for_stage(global.stage).get_theme();
        this._stylesheet = stylesheet;
        this._theme.load_stylesheet(stylesheet);

        this._settingsIds = ['changed::large-spacing', 'changed::glass-look', 'changed::glass-transparency', 'changed::password-managers', 'changed::custom-addins',
            'changed::quick-settings']
            .map(signal => settings.connect(signal, () => this._update()));
        // [large-spacing:provider-indicator] Whether each password manager is
        // running is checked whenever the panel opens.
        // See docs/large-spacing.md#large-spacing-provider-buttons
        this._openId = menu.connect('open-state-changed', (_menu, open) => {
            if (open)
                this._refreshProviderButtons();
        });
        this._update();
    }

    /** Rebuilds the button row, for example once the password manager
     * integration has finished loading after Large spacing. */
    refresh() {
        if (this.active)
            this._update();
    }

    _update() {
        const on = this._settings.get_boolean('large-spacing');
        if (this._applied)
            this._unapply();
        if (on)
            this._apply();
    }

    /** [large-spacing:apply]
     * Takes the two original entries out of the menu (keeping them, and their
     * places) and puts the row of buttons there instead.
     * See docs/large-spacing.md#large-spacing-apply */
    _apply() {
        this._accentParts = null;    // Icon files are read again after a rebuild
        const children = this._menu.box.get_children();
        const {settings, clear} = findMenuActions(children);
        if (!settings || !clear) {
            console.warn('Large spacing: the original menu entries were not found; large spacing is inactive');
            return;
        }
        this._originals = [settings, clear]
            .map(item => ({item, index: children.indexOf(item)}))
            .sort((a, b) => a.index - b.index);
        for (const {item} of this._originals)
            this._menu.box.remove_child(item);

        const buttons = new St.BoxLayout({style_class: 'greedy-spacing-buttons', x_expand: true});
        // [large-spacing:provider-buttons] One button per enabled password
        // manager, with its app icon.
        // See docs/large-spacing.md#large-spacing-provider-buttons
        const passwordManagers = this._passwordManagers?.();
        // [large-spacing:addins-elsewhere] Each custom add-in says where it
        // is shown; one that is a tile in the quick settings, or shown
        // nowhere, gets no button here.
        // See docs/custom-addins.md#custom-addins-place
        const quickSettingsOn = Boolean(this._settings.get_boolean('quick-settings'));
        this._providerButtons = (passwordManagers?.enabledProviders() ?? [])
            .filter(provider => shownIn(provider, 'row', quickSettingsOn)).map(provider => {
            const button = this._providerButton(provider, () => {
                // If the panel stays open, the button shows the new state.
                Promise.resolve(this._passwordManagers?.()?.open(provider)).then(() => this._refreshSoon());
            });
            return {provider, button};
        });
        const optional = this._providerButtons.map(({button}) => button);
        const settingsButton = this._button(new Gio.ThemedIcon({name: 'emblem-system-symbolic'}),
            'Extension Settings', () => settings.activate(null));
        // [large-spacing:clear-keeps-open] Clearing runs the original's
        // action, but the panel stays open: GNOME closes a menu when one of
        // its entries is activated, which is skipped for this one call.
        // See docs/large-spacing.md#large-spacing-apply
        const clearButton = this._button(new Gio.ThemedIcon({name: 'user-trash-symbolic'}),
            'Clear (except pinned)', () => {
                const menu = this._menu;
                const own = Object.hasOwn(menu, 'itemActivated') ? menu.itemActivated : null;
                menu.itemActivated = () => {};
                try {
                    clear.activate(null);
                } finally {
                    if (own)
                        menu.itemActivated = own;
                    else
                        delete menu.itemActivated;
                }
            });
        // As in the original design: the trash can shows exactly when the
        // original shows "Clear", which it hides when there is nothing to
        // clear (all pinned, or a tab without history).
        clearButton.visible = clear.visible;
        this._clearVisibleId = clear.connect('notify::visible', () => {
            clearButton.visible = clear.visible;
        });
        this._clearItem = clear;
        for (const button of orderButtons(optional, settingsButton, clearButton))
            buttons.add_child(button);

        this._row = new PopupMenu.PopupBaseMenuItem({reactive: false, can_focus: false});
        this._row.add_child(buttons);
        this._menu.box.insert_child_at_index(this._row, this._originals[0].index);

        // [large-spacing:layout] Fixed sizes from largeSpacing.css; the list takes
        // the remaining height, so the panel keeps its size when a tab hides
        // the search row. See docs/large-spacing.md#large-spacing-layout
        this._menu.box.add_style_class_name(LARGE_SPACING_CLASS);
        // [large-spacing:corners] The panel's rounded corners, matching a
        // password manager's search window. See docs/large-spacing.md#large-spacing-corners
        this._menu.actor?.add_style_class_name(PANEL_CLASS);
        // [large-spacing:glass] The glass look, if switched on: a lightly
        // see-through panel with softer shapes (largeSpacing.css). The
        // background is the theme's own colour, read before the look is
        // applied, so it fits a dark and a light style.
        // See docs/large-spacing.md#large-spacing-glass
        if (this._settings.get_boolean('glass-look')) {
            let background = null;
            try {
                background = glassBackground(this._menu.box.get_theme_node().get_background_color(),
                    this._settings.get_int('glass-transparency'));
            } catch {
                // Colour not available: the background stays solid
            }
            this._menu.box.add_style_class_name(GLASS_CLASS);
            this._menu.actor?.add_style_class_name(GLASS_PANEL_CLASS);
            this._menu.box.style = background;
            this._glass = true;
        }
        // The search field's row has no class of its own; it gets one so that
        // its side padding can go and the field spans the list's width.
        this._searchRow = findByStyleClass(this._menu.box, SEARCH_CLASS)?.get_parent() ?? null;
        this._searchRow?.add_style_class_name(SEARCH_ROW_CLASS);
        // [large-spacing:same-width] The tab bar's row, the search field's
        // row and the button row lose their side padding, so all three are
        // as wide as each other (their margins are equal in largeSpacing.css).
        // See docs/large-spacing.md#large-spacing-same-width
        this._flushRows = [findByStyleClass(this._menu.box, TAB_BAR_CLASS)?.get_parent(), this._searchRow]
            .filter(Boolean);
        [...this._flushRows, this._row].forEach(row => row.add_style_class_name(FLUSH_ROW_CLASS));
        this._swapTabLabels();
        this._scrollView = findByStyleClass(this._menu.box, SCROLL_VIEW_CLASS);
        if (this._scrollView) {
            this._scrollViewExpand = this._scrollView.y_expand;
            this._scrollView.y_expand = true;
        }
        // [large-spacing:emoji-rows] Emoji and symbols form a grid of cells
        // of one fixed width (largeSpacing.css), each glyph centred in its
        // cell, and the grid centred in the panel; a short last row stays in
        // the grid's columns. Grids with more than WIDE_GRID_COLUMNS columns
        // (symbols) get narrower cells, so both grids are equally wide.
        // Kaomoji differ in width, so each of their rows is centred.
        // See docs/large-spacing.md#large-spacing-emoji-rows
        this._emojiButtons = findAllByStyleClass(this._menu.box, EMOJI_BUTTON_CLASS)
            .map(button => ({button, xExpand: button.x_expand}));
        for (const {button} of this._emojiButtons)
            button.x_expand = false;
        this._centred = [];    // Actors whose alignment was changed, with the old one
        const centre = actor => {
            if (!actor || this._centred.some(entry => entry.actor === actor))
                return;
            this._centred.push({actor, xAlign: actor.x_align});
            actor.x_align = Clutter.ActorAlign.CENTER;
        };
        this._narrowRows = [];
        const rows = findAllByStyleClass(this._menu.box, EMOJI_ROW_CLASS);
        for (const row of rows) {
            const cells = row.get_children?.() ?? [];
            if (cells[0]?.has_style_class_name?.(KAOMOJI_BUTTON_CLASS)) {
                centre(row);
                continue;
            }
            const grid = row.get_parent?.();
            const columns = Math.max(...rows.filter(other => other.get_parent?.() === grid)
                .map(other => other.get_children?.().length ?? 0));
            if (columns > WIDE_GRID_COLUMNS) {
                row.add_style_class_name(NARROW_CELLS_CLASS);
                this._narrowRows.push(row);
            }
            centre(grid);
        }
        this._applied = true;
        this._refreshProviderButtons();
    }

    /** A button with the password manager's icon, and a small red dot in its
     * corner that shows while the app is not running. */
    _providerButton(provider, onClick) {
        const icon = new St.Icon({
            gicon: appIcon(provider.desktopIds, provider.iconName),
            style_class: 'greedy-spacing-icon',
        });
        const dot = new St.Widget({
            style_class: 'greedy-spacing-indicator',
            x_align: Clutter.ActorAlign.END,
            y_align: Clutter.ActorAlign.START,
            visible: false,
        });
        const content = new St.Widget({layout_manager: new Clutter.BinLayout(), x_expand: true});
        content.add_child(icon);
        content.add_child(dot);
        const button = this._button(null, `${provider.name} ${provider.windowName}`.trim(), onClick, content);
        return Object.assign(button, {providerIcon: icon, providerDot: dot});
    }

    /** Greys out each password manager's icon and shows its red dot while
     * the app is not running. Indicator only: the buttons stay clickable,
     * and the shortcut keeps working. */
    async _refreshProviderButtons() {
        await Promise.all((this._providerButtons ?? []).map(entry => this._refreshProviderButton(entry)));
    }

    async _refreshProviderButton(entry) {
        const passwordManagers = this._passwordManagers?.();
        // [large-spacing:provider-state] A custom add-in with states shows
        // the icon of the state it is in; read when the panel opens, with a
        // time limit, while the panel is already usable.
        // See docs/large-spacing.md#large-spacing-provider-buttons
        const read = entry.read = (entry.read ?? 0) + 1;
        const [running, state] = await Promise.all([
            passwordManagers?.isRunning(entry.provider),
            passwordManagers?.stateOf?.(entry.provider) ?? null,
        ]);
        if (!this._providerButtons?.includes(entry))
            return;    // Rebuilt or switched off meanwhile
        if (entry.read !== read)
            return;    // A later read was started: its answer counts, not this older one
        const off = running === false;
        const icon = entry.button.providerIcon;
        icon.gicon = state?.icon
            ? appIcon([state.icon, `${state.icon}.desktop`], state.icon)
            : appIcon(entry.provider.desktopIds, entry.provider.iconName);
        // [large-spacing:state-accent] A state can ask for the system's
        // accent colour, for example to mark "on" (symbolic icons only): on
        // the parts the icon marks for it, otherwise on the whole icon.
        // See docs/large-spacing.md#large-spacing-state-accent
        const parts = Boolean(state?.accent) && this._hasAccentParts(state.icon);
        setStyleClass(icon, 'greedy-spacing-accent', Boolean(state?.accent) && !parts);
        setStyleClass(icon, 'greedy-spacing-accent-parts', parts);
        // The colour is also set on the icon itself, so it does not depend
        // on the stylesheet or on a theme's rules for icons.
        icon.style = accentStyle(Boolean(state?.accent), parts);
        if (entry.provider.hasStates) {
            passwordManagers?.diagnose?.(`"${entry.provider.name}": button shows ` +
                `${state?.icon ? `state icon ${state.icon}` : `its own icon ${entry.provider.iconName}`} ` +
                `(read ${read}, panel ${this._menu?.isOpen ? 'open' : 'closed'}); ` +
                `accent colour: ${state?.accent ? (parts ? 'on the marked parts' : 'on the whole icon') : 'not asked for'}; ` +
                resolvedColours(icon));
        }
        // Greyed out: colours removed and faded; colours back when running.
        if (off && !icon.get_effect('greedy-greyed-out'))
            icon.add_effect_with_name('greedy-greyed-out', new Clutter.DesaturateEffect({factor: 1.0}));
        else if (!off)
            icon.remove_effect_by_name('greedy-greyed-out');
        icon.opacity = off ? 140 : 255;
        entry.button.providerDot.visible = off;
    }

    _hasAccentParts(iconName) {
        this._accentParts ??= new Map();
        return hasAccentParts(this._accentParts, iconName);
    }

    /** [large-spacing:state-follow-up]
     * Reads the buttons' states again after one was used, several times
     * (STATE_FOLLOW_UP_MS), while the panel is open: the new state may only
     * be reported a moment later.
     * See docs/large-spacing.md#large-spacing-provider-state */
    _refreshSoon() {
        this._cancelFollowUps();
        if (!this._applied)
            return;
        this._followUpIds = new Set();
        for (const delay of STATE_FOLLOW_UP_MS) {
            const id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, delay, () => {
                this._followUpIds?.delete(id);
                if (this._menu?.isOpen)
                    this._refreshProviderButtons();
                return GLib.SOURCE_REMOVE;
            });
            this._followUpIds.add(id);
        }
    }

    _cancelFollowUps() {
        for (const id of this._followUpIds ?? [])
            GLib.source_remove(id);
        this._followUpIds = null;
    }

    /** Replaces each tab's name with its icon; the name stays as the
     * accessible name, and is put back by _unapply(). */
    _swapTabLabels() {
        const tabBar = findByStyleClass(this._menu.box, TAB_BAR_CLASS);
        this._tabLabels = [];
        for (const tab of tabBar?.get_children() ?? []) {
            const label = tab.label;
            const names = TAB_ICONS[label];
            if (!names)
                continue;
            this._tabLabels.push({tab, label, accessibleName: tab.accessible_name});
            tab.set_child(new St.Icon({
                gicon: Gio.ThemedIcon.new_from_names(names),
                style_class: 'greedy-spacing-tab-icon',
            }));
            tab.accessible_name = label;
        }
    }

    _button(gicon, name, onClick, child = null) {
        const button = new St.Button({
            style_class: 'greedy-spacing-button',
            child: child ?? new St.Icon({gicon, style_class: 'greedy-spacing-icon'}),
            accessible_name: name,
            can_focus: true,
            x_expand: true,
        });
        button.connect('clicked', onClick);
        return button;
    }

    /** [large-spacing:unapply]
     * Puts the original entries back in their places and the panel back to
     * the original's sizes.
     * See docs/large-spacing.md#large-spacing-unapply */
    _unapply() {
        if (this._clearItem && this._clearVisibleId)
            this._clearItem.disconnect(this._clearVisibleId);
        this._clearVisibleId = 0;
        this._clearItem = null;
        this._row?.destroy();
        this._row = null;
        for (const {item, index} of this._originals ?? [])
            this._menu.box.insert_child_at_index(item, index);
        this._originals = null;
        for (const {tab, label, accessibleName} of this._tabLabels ?? []) {
            tab.label = label;    // Replaces the icon with the name again
            tab.accessible_name = accessibleName;
        }
        this._tabLabels = null;
        this._menu.box.remove_style_class_name(LARGE_SPACING_CLASS);
        this._menu.actor?.remove_style_class_name(PANEL_CLASS);
        if (this._glass) {
            this._menu.box.remove_style_class_name(GLASS_CLASS);
            this._menu.actor?.remove_style_class_name(GLASS_PANEL_CLASS);
            this._menu.box.style = null;
            this._glass = false;
        }
        this._searchRow?.remove_style_class_name(SEARCH_ROW_CLASS);
        (this._flushRows ?? []).forEach(row => row.remove_style_class_name(FLUSH_ROW_CLASS));
        this._flushRows = null;
        this._searchRow = null;
        for (const {button, xExpand} of this._emojiButtons ?? [])
            button.x_expand = xExpand;
        this._emojiButtons = null;
        for (const {actor, xAlign} of this._centred ?? [])
            actor.x_align = xAlign;
        this._centred = null;
        (this._narrowRows ?? []).forEach(row => row.remove_style_class_name(NARROW_CELLS_CLASS));
        this._narrowRows = null;
        this._providerButtons = null;
        if (this._scrollView)
            this._scrollView.y_expand = this._scrollViewExpand;
        this._scrollView = null;
        this._applied = false;
    }

    /** [large-spacing:cleanup]
     * See docs/large-spacing.md#large-spacing-cleanup */
    destroy() {
        if (!this.active)
            return;
        if (this._applied)
            this._unapply();
        this._cancelFollowUps();
        this._settingsIds.forEach(id => this._settings.disconnect(id));
        this._menu.disconnect(this._openId);
        this._theme.unload_stylesheet(this._stylesheet);
        this._menu = null;
        this._settings = null;
        this._passwordManagers = null;
    }
}
