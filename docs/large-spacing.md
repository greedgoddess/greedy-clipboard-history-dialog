# Large spacing

An optional visual mode with larger touch targets, for touch screens. It is
**not installed by default**: see [installing it](#large-spacing-install-option). Once installed
and switched on (Preferences → Cursor-Follow → **Large spacing**):

- the panel has one fixed size, the same on every tab;
- the tab bar at the top shows [icons](#large-spacing-tab-icons) instead of the
  names Text, Images, Emoji, Kaomoji and Symbols, in the same compact
  format as the button row at the bottom;
- the clipboard entries are compact, with little vertical padding;
- the panel has [rounded corners](#large-spacing-corners) with a 15 px
  radius, and with the password manager integration installed, the search
  windows get the same corners, so both match;
- the menu entries at the bottom are replaced by a row of icon buttons:
  optional entries first, then **settings** (gear) and **clear** (trash
  can). With the [password manager integration](password-managers.md)
  installed, each enabled password manager gets a button first, with its app
  icon; see [password manager buttons](#large-spacing-provider-buttons).
  For 1Password it opens Quick
  Access the same way as the second press of the shortcut.

<p align="center">
  <img src="images/large-spacing-hover-preview.jpg" alt="The clipboard panel in Large spacing, with a hover preview next to it" width="460">
</p>
<p align="center">
  <img src="images/large-spacing-images.png" alt="The Images tab" width="150">
  <img src="images/large-spacing-emoji.png" alt="The Emoji tab, eight emoji per row" width="150">
  <img src="images/large-spacing-symbols.png" alt="The Symbols tab" width="150">
  <img src="images/large-spacing-kaomoji.png" alt="The Kaomoji tab" width="150">
  <br><sub>Images · Emoji · Symbols · Kaomoji</sub>
</p>

The buttons trigger the original entries, so settings and clearing behave
exactly as before. As in the original design, the trash can only shows when
"Clear (except pinned)" would: the original hides it when there is nothing
to clear (everything pinned, or the Emoji, Kaomoji and Symbols tabs). The
bottom buttons have a background and
outline of their own, to set them apart from the panel.

The code is in `feature/largeSpacing.js` and `feature/largeSpacing.css`; each
section starts with a tag:

```bash
grep -rn "\[large-spacing:" feature/ install.sh
```

<a id="large-spacing-install-option"></a>
## `large-spacing:install-option`

```bash
./install.sh --with-large-spacing      # include large spacing
./install.sh --without-large-spacing   # leave it out again (the default)
```

Large spacing was called touch mode before version 1.2.0 was released;
`install.sh` carries an earlier touch-mode choice and switch over.

Without `--with-large-spacing`, `install.sh` leaves `largeSpacing.js` and
`largeSpacing.css` out of the installed copy and records `largeSpacing: false` in
its `features.js`. The choice is independent of the password manager integration,
kept by later installs and updates until changed, and removing large spacing
also switches its setting off. `./verify.sh` shows whether it is installed.

<a id="large-spacing-setting"></a>
## `large-spacing:setting`

Boolean key `large-spacing` in `feature/settings-keys.xml`, default `false`.
It applies at once, without reopening anything.

<a id="large-spacing-preference"></a>
## `large-spacing:preference`

The **Large spacing** switch in the Cursor-Follow group, shown only when large
spacing is installed.

<a id="large-spacing-entry-point"></a>
## `large-spacing:entry-point`

When `features.js` says large spacing is installed, `feature/extension.js` loads
`largeSpacing.js` with a dynamic `import()` and creates `LargeSpacing` with the
panel menu, the settings, the stylesheet, and a way to reach the password manager
integration if it is loaded. It is destroyed on `disable()`.

<a id="large-spacing-install"></a>
## `large-spacing:install`

`LargeSpacing` loads `largeSpacing.css` into GNOME Shell's theme (unloaded again on
`disable()`) and follows the `large-spacing` and `password-managers`
settings.

<a id="large-spacing-find-actions"></a>
## `large-spacing:find-actions`

`findMenuActions()` finds the original's two entries among the menu's items
by their labels, "Extension Settings…" and "Clear (except pinned)". If a
release renames them, large spacing stays inactive and logs a warning, and
`build.sh` warns already when building that release.

<a id="large-spacing-button-order"></a>
## `large-spacing:button-order`

`orderButtons()`: optional entries first (the enabled password managers), then
settings, then clear.

<a id="large-spacing-apply"></a>
<a id="large-spacing-clear-keeps-open"></a>
## `large-spacing:apply`

Takes the two original entries out of the menu, keeping them and their
places, puts one row of buttons where the first of them was, and applies the
[layout](#large-spacing-layout). Each button
calls `activate()` on its original entry, which runs the original's own
action, as clicking the entry did; the gear closes the panel, the trash can
keeps it open (`large-spacing:clear-keeps-open`). The trash can follows
the visibility the original gives its "Clear" entry.

<a id="large-spacing-tab-icons"></a>
## `large-spacing:tab-icons`

`TAB_ICONS` in `feature/largeSpacing.js` gives each tab an icon, recognised by
the tab's name. Each has fallbacks, and the first one the icon theme has is
used:

| Tab | Icons, in order of preference |
| --- | --- |
| Text | `text-x-generic-symbolic`, `format-text-plaintext-symbolic`, `edit-paste-symbolic` |
| Images | `image-x-generic-symbolic`, `camera-photo-symbolic` |
| Emoji | `emoji-people-symbolic`, `face-smile-symbolic` |
| Kaomoji | `face-wink-symbolic`, `face-smile-big-symbolic`, `emoji-body-symbolic` |
| Symbols | `emoji-symbols-symbolic`, `insert-text-symbolic` |

The name stays as the tab's accessible name, for screen readers, and comes
back as the label when large spacing is switched off. A tab with a name not in
the table keeps its text.

<a id="large-spacing-addins-elsewhere"></a>
`large-spacing:addins-elsewhere`: a custom add-in that is shown as a tile in
the quick settings, or nowhere, gets no button in the row
([where add-ins are shown](custom-addins.md#custom-addins-place)).

<a id="large-spacing-same-width"></a>
## `large-spacing:same-width`

The tab bar, the search field and the row of buttons are equally wide, and
the line above the buttons is as wide as they are. Each of the three sits in
a row of the menu; the rows lose their side padding (class
`greedy-spacing-flush-row`, set and removed with Large spacing), and the tab
bar, the search field and the buttons have the same 6 px side margin.

<a id="large-spacing-glass"></a>
<a id="large-spacing-glass-setting"></a>
<a id="large-spacing-glass-preference"></a>
<a id="large-spacing-glass-background"></a>
<a id="large-spacing-glass-transparency"></a>
## `large-spacing:glass`, `large-spacing:glass-setting`, `large-spacing:glass-preference`, `large-spacing:glass-background`, `large-spacing:glass-transparency`

**Glass look** is an optional look for the Large spacing panel, off by
default (setting `glass-look`; the switch sits under **Large spacing** and
can only be used while that is on). It changes looks only, no sizes of the
panel and no behaviour:

- the panel's background is see-through, with a fine outline and a soft
  shadow; text and icons stay solid. How much is set with **Glass look:
  transparency** (setting `glass-transparency`, 0 to 60 per cent, 25 to
  start with);
- the tab bar is one rounded strip, the chosen tab a lighter pill in it
  instead of the blue highlight;
- the search field and the buttons at the bottom are filled and have no
  outline;
- entries are rounded and get a soft highlight; pin and delete are round
  and quiet until pointed at.

The styles are the `.greedy-glass` rules at the end of
`feature/largeSpacing.css`; they use greys with transparency, so they fit a
dark and a light style. The panel's background is the theme's own colour
with the transparency added (`glassBackground()`): it is read from the
panel before the look is applied, each time Large spacing is applied. If
the colour cannot be read, the background stays solid and the rest of the
look still applies.

What is behind the panel is **not blurred**: that needs an effect drawn by
GNOME Shell behind the panel, clipped to its rounded corners, which is not
part of this look.

<a id="large-spacing-corners"></a>
## `large-spacing:corners`

While Large spacing is on, the panel's corner radius is 15 px, set in
`feature/largeSpacing.css`. A GNOME panel menu is an invisible outer box
around the visible inner box; the radius is set on both
(`-arrow-border-radius` on the outer one, `border-radius` on the inner one),
so whichever the theme draws gets it. The radius sits between GNOME's 12 px
windows and the panel's usual theme radius, closer to the former.

With the password manager integration installed, a search window such as
1Password Quick Access gets rounded corners too, drawn by GNOME Shell without
changing the password manager; see
[rounded corners](password-managers.md#password-manager-rounded-corners).
Its radius, `CORNER_RADIUS` in `feature/roundedCorners.js`, is 3 px larger
than the panel's (`PANEL_CORNER_RADIUS`): the panel's outline and shadow make
its corners look rounder than a bare window's with the same radius, so this
way both look the same. A test keeps `PANEL_CORNER_RADIUS` equal to the
stylesheet. With Large spacing off, the panel has the theme's radius and
the search windows square corners.

<a id="large-spacing-provider-buttons"></a>
<a id="large-spacing-provider-indicator"></a>
## `large-spacing:provider-buttons`, `large-spacing:provider-indicator`

With the [password manager integration](password-managers.md) installed,
each enabled password manager gets a button at the start of the bottom row,
with its app icon (looked up through GNOME Shell's app registry, from either
its native package or its Flatpak). Tapping it opens the password manager's
search window where the panel was, like the second press of the shortcut.

Enabled [custom add-ins](custom-addins.md) get a button in the same way,
after the password managers, with the icon given in the add-in (an icon name
or an app ID), and the running indicator if the add-in names a process.

<a id="large-spacing-icon"></a>
`large-spacing:icon`: an icon can be an icon name from the icon theme, an
app ID, or a file: a path starting with `/` or `~/`. A file whose name ends
in `-symbolic.svg` takes the theme's colour, like the built-in icons.

<a id="large-spacing-provider-state"></a>
`large-spacing:provider-state`: an add-in with
[states](custom-addins.md#custom-addins-states) shows the icon of the state
it is in. The state is read when the panel opens, with a time limit and
without holding the panel up; until the answer is there, and when the state
is unknown, the button shows the add-in's own icon.

<a id="large-spacing-state-accent"></a>
`large-spacing:state-accent`: a state can ask for its icon to be shown in
the system's accent colour (Settings → Appearance), for example to mark
"on". The icon gets the class `greedy-spacing-accent`, which sets its colour
to `-st-accent-color`; symbolic icons take that colour, full-colour icons
ignore it. GNOME Shell before 47 has no accent colour and keeps the normal
one.

<a id="large-spacing-state-accent-parts"></a>
`large-spacing:state-accent-parts`: an icon file can mark the parts that
take the accent colour, so the rest keeps the normal colour (for example
only the finger of a "shh" icon). The mark is the class `warning` on an
element of a symbolic SVG file (`…-symbolic.svg`), the class symbolic icons
use for a highlighted part. For such a file the icon gets the class
`greedy-spacing-accent-parts` instead, which sets `warning-color` to
`-st-accent-color`. The file is read once to look for the mark, and again
after the buttons are rebuilt; a file that cannot be read is coloured as a
whole.

In both cases the colour is also set as the icon's own style, with the
system's accent colour written out (read each time the panel opens), so it
does not depend on the stylesheet or on a theme's rules for icons. With the
activity log on ([custom add-ins](custom-addins.md#custom-addins-diagnostics)),
each line about a button also says where the accent colour was asked for and
which colours GNOME Shell worked out for the icon.

<a id="large-spacing-state-follow-up"></a>
`large-spacing:state-follow-up`: after a button was used while the panel
stayed open, the states are read again after 0.4, 1 and 2 seconds. One early
read is not enough: a tool may report its new state only once a device has
confirmed it (AirPods take up to about a second), and the icon would then
stay one step behind. Reads are numbered per button, so a slow answer to an
older read never replaces a newer one.

Whether each password manager is running is checked whenever the panel opens.
While one is not running, its icon is greyed out (colours removed and faded)
and a small red dot shows in the button's corner. This is an indicator only: the button stays clickable,
and the shortcut keeps working; both then show a notification that the app is
not running.

<a id="large-spacing-rows"></a>
## `large-spacing:rows`

The tab bar at the top and the button row at the bottom share one format in
`feature/largeSpacing.css`: the same row margins and spacing, and buttons of
the same height, corners and hover colours, so the two look alike and take
little height. The tabs keep the original's highlight for the selected tab.

<a id="large-spacing-layout"></a>
<a id="large-spacing-emoji-rows"></a>
<a id="large-spacing-emoji-grid"></a>
## `large-spacing:layout`

All sizes are fixed in `feature/largeSpacing.css`; nothing is measured or
adjusted while the extension runs. Large spacing adds the class
`greedy-large-spacing` to the panel's box, which gives it:

| What | Size |
| --- | --- |
| Panel | 345 × 472 px, the same on every tab; the list takes all height the other parts leave |
| Font | normal size (`font-size: 1em`) |
| Tab bar and button row | the same format: buttons 38 px tall (24 px icons, 7 px above and below), 8 px corners, 3 px apart, same hover colours |
| Clipboard entries | text 1.25 × normal; 5 px above and below it, 10 px at the sides; 24 px pin and delete icons, the delete icon in the same grey as the star when off |
| Search field | nearly as wide as the list below (its row loses its side padding; 6 px margin at each side); text the same size as the list's (1.25 em), 24 px clear icon |
| Emoji and symbols | a centred grid of fixed cells, the glyph centred in each: 8 emoji per row (26 px glyphs, 37 px cells), 10 symbols per row (24 px glyphs, 29 px cells); a short last row stays in the grid's columns |
| Kaomoji | each row centred |
| Kaomoji | 13 px |
| Corner radius | panel 15 px; password manager search windows 18 px, which looks the same |

The list takes all the height the other parts leave. On tabs without the
search row, the list gets that row's height, so the panel keeps its size.
To change a size, change it in `largeSpacing.css` and reinstall.

<a id="large-spacing-unapply"></a>
## `large-spacing:unapply`

Switching large spacing off removes the row, puts the original entries back
where they were, and returns the panel to the original's sizes.

<a id="large-spacing-cleanup"></a>
## `large-spacing:cleanup`

On `disable()`: undoes everything above and unloads the stylesheet.

## Testing

`tests/js/largeSpacing.test.mjs` covers finding the entries, the button order,
the password manager buttons and their indicator, the buttons
triggering the original entries, the trash can following the original's
visibility, the tab icons, the layout being applied, and putting everything
back exactly.
The smoke test loads large spacing switched on.

By hand, on a GNOME desktop (with a touch screen if available):

1. Large spacing off: the panel looks exactly as before.
2. Switch it on: icons in the tab bar, compact entries; at the bottom, gear
   and trash can buttons replace the two entries. Switch between all five
   tabs: the panel keeps its size, and each tab shows its icon.
3. Tap the gear: the preferences open. Tap the trash can: the history is
   cleared except pinned entries, as before. With nothing to clear, and on
   the Emoji, Kaomoji and Symbols tabs, the trash can is hidden.
4. On the Emoji and Symbols tabs, every row fits the panel without being cut
   off on the right, and the emoji form a centred grid in each category.
5. With the password manager integration installed and 1Password enabled: a
   1Password button comes first and opens Quick Access where the panel was.
   With 1Password not running, its icon is greyed out with a small red dot,
   and tapping it still works (a notification says it is not running).
6. The panel has rounded corners; with the password manager integration, Quick
   Access has the same ones.
7. Switch large spacing off: everything is back as in step 1, and Quick
   Access has square corners again (the next time it opens).
