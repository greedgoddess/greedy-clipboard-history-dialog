/* addinIcons.js — icons and colours shared by Large spacing and the quick settings
 *
 * SPDX-License-Identifier: GPL-2.0-or-later
 *
 * The icon of an app, a password manager or an add-in (by app ID, icon name
 * or file), the system's accent colour for an icon or for its marked parts,
 * and the see-through background of the glass look. Always installed; used
 * only by the optional parts.
 * Explained in docs/large-spacing.md (the tags name the sections).
 */

// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';

export const GLASS_TRANSPARENCY_DEFAULT = 25;    // Per cent, of the panel's background; text and icons stay solid
export const GLASS_TRANSPARENCY_MAX = 60;

/** [large-spacing:icon]
 * A target's icon. An icon given as a file (a path starting with / or ~/,
 * for example another extension's own icon) is used as it is; a file whose
 * name ends in -symbolic.svg takes the theme's colour like built-in icons.
 * Otherwise its app icon, looked up in GNOME Shell's app registry, which
 * answers quietly when an ID is not installed (a native package and a
 * Flatpak use different IDs); otherwise the named icon from the icon theme.
 * See docs/large-spacing.md#large-spacing-icon */
export function appIcon(desktopIds, iconName = 'dialog-password-symbolic') {
    if (/^(~\/|\/)/.test(iconName)) {
        const path = iconName.startsWith('~/') ? `${GLib.get_home_dir()}${iconName.slice(1)}` : iconName;
        return new Gio.FileIcon({file: Gio.File.new_for_path(path)});
    }
    const appSystem = Shell.AppSystem?.get_default?.();
    for (const id of desktopIds ?? []) {
        const icon = appSystem?.lookup_app(id)?.get_icon();
        if (icon)
            return icon;
    }
    return new Gio.ThemedIcon({name: iconName});
}

const ACCENT_PARTS_MAX_BYTES = 512 * 1024;    // Larger files are not searched

/** [large-spacing:glass-background]
 * The panel's background for the glass look: the theme's own background
 * colour, made lightly see-through. Null if the colour is not known; the
 * panel then keeps its solid background.
 * See docs/large-spacing.md#large-spacing-glass */
export function glassBackground(colour, transparency = GLASS_TRANSPARENCY_DEFAULT) {
    const parts = [colour?.red, colour?.green, colour?.blue].map(part => Math.round(part));
    if (!parts.every(part => part >= 0 && part <= 255))
        return null;
    const percent = Number.isFinite(transparency)
        ? Math.min(Math.max(Math.round(transparency), 0), GLASS_TRANSPARENCY_MAX) : GLASS_TRANSPARENCY_DEFAULT;
    return `background-color: rgba(${parts.join(', ')}, ${(100 - percent) / 100});`;
}

/** The system's accent colour as #rrggbb, or null if GNOME Shell does not
 * tell (before GNOME 47). Read on every use, so a changed accent is picked up
 * the next time the panel opens. */
export function accentColour() {
    try {
        const [colour] = St.ThemeContext.get_for_stage(global.stage).get_accent_color();
        return `#${[colour.red, colour.green, colour.blue]
            .map(part => Math.round(part).toString(16).padStart(2, '0')).join('')}`;
    } catch {
        return null;
    }
}

/** The style an icon gets for the accent colour: on its marked parts, on the
 * whole icon, or none. The colour is written out; only where it cannot be
 * read is it left to the stylesheet keyword. */
export function accentStyle(accent, parts, colour = accentColour()) {
    if (!accent)
        return null;
    return `${parts ? 'warning-color' : 'color'}: ${colour ?? '-st-accent-color'};`;
}

/** [large-spacing:state-accent-parts]
 * Whether the text of an SVG icon marks parts for the accent colour: elements
 * with the class "warning", which symbolic icons use for a highlighted part.
 * See docs/large-spacing.md#large-spacing-state-accent */
export function marksAccentParts(svgText) {
    return /\bclass\s*=\s*(["'])(?:[^"']*\s)?warning(?:\s[^"']*)?\1/.test(svgText ?? '');
}

/** [large-spacing:addin-place]
 * Whether a target is shown in a place: 'row' (Large spacing's buttons) or
 * 'quick' (tiles in the quick settings). Password managers are buttons in
 * the row. A custom add-in goes where it says (its "place"); one meant for
 * the quick settings is a button in the row while there are no quick
 * settings, so it does not vanish; one with place "none" is shown nowhere.
 * See docs/custom-addins.md#custom-addins-place */
export function shownIn(provider, where, quickSettingsOn) {
    if (!provider.custom)
        return where === 'row';
    const place = provider.place ?? 'row';
    if (place === 'none')
        return false;
    if (place === 'quick')
        return where === (quickSettingsOn ? 'quick' : 'row');
    return where === 'row';
}

/** Whether the icon is a symbolic SVG file that marks parts for the accent
 * colour. Each file is read once per cache (icon files are small); the
 * caller starts a new cache when its buttons are rebuilt. */
export function hasAccentParts(cache, iconName) {
    if (!/-symbolic\.svg$/i.test(iconName ?? ''))
        return false;
    if (!cache.has(iconName)) {
        let marked = false;
        try {
            const path = iconName.startsWith('~/') ? `${GLib.get_home_dir()}${iconName.slice(1)}` : iconName;
            const [, bytes] = GLib.file_get_contents(path);
            marked = bytes.length <= ACCENT_PARTS_MAX_BYTES && marksAccentParts(new TextDecoder().decode(bytes));
        } catch {
            // Not readable: the whole icon takes the colour
        }
        cache.set(iconName, marked);
    }
    return cache.get(iconName);
}
