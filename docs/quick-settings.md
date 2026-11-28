# Quick settings beside the panel

Optional and **not installed by default**. Install with
`./install.sh --with-quick-settings`, then switch on **Quick settings beside
the panel** in Preferences → **Quick settings**.

Whenever the clipboard panel is open, a second card sits beside it, as tall
as the panel, in the style of a phone's quick settings. It is on the panel's
far side, away from the pointer.

| Part | What |
|---|---|
| Two sliders, one above the other | Screen brightness, then volume. Drag up and down, or use the scroll wheel or the arrow keys. |
| Tiles beside them | The switches (Wi-Fi, Bluetooth, keyboard backlight, full screen; filled with the system's accent colour while on), then the audio output tile if you switch it on, then the custom add-ins you choose to show here. |
| At the bottom of the tile area | The [earbuds group](earbuds.md), if installed, and under it the media row (previous, play or pause, next) if you switch it on. Each is only there while it has something to show; the room between the tiles and these is left free. |

The tile area is as narrow as holds everything in the card's height: one
tile wide while that is enough, two or more when it is not.

A handle on the card's outer edge folds the card away, so that only the
handle shows; the same handle brings it back. The choice is kept.

Controls this computer does not have are left out, for example the keyboard
backlight on a keyboard without one, or the brightness slider on a desktop
screen that cannot be dimmed from the computer.

Everything is changed through the services GNOME's own quick settings use;
nothing is stored by this extension except the three settings below.

<a id="quick-settings-install-option"></a>
<a id="quick-settings-entry-point"></a>
<a id="quick-settings-install"></a>
<a id="quick-settings-cleanup"></a>
## `quick-settings:install-option`, `quick-settings:entry-point`, `quick-settings:install`, `quick-settings:cleanup`

`./install.sh --with-quick-settings` installs `quickSettings.js`,
`quickSettings.css` and `quickControls.js`; without the option (the default)
these files are not installed at all, and `--without-quick-settings` removes
them again and switches the setting off. A machine keeps what it has on
later installs.

`extension.js` loads the module only when installed. `QuickSettings` loads
its stylesheet and follows its settings and the panel opening and closing;
`destroy()` undoes all of it and puts the popup back as it was.

<a id="quick-settings-settings"></a>
<a id="quick-settings-preference"></a>
## `quick-settings:settings`, `quick-settings:preference`

| Setting | Meaning | Default |
|---|---|---|
| `quick-settings` | The card is shown beside the panel | off |
| `quick-settings-collapsed` | The card is folded away; only the handle shows | off |
| `quick-settings-media` | The media row at the bottom of the tile area | off |
| `quick-settings-output` | The audio output tile | off |

The **Quick settings** group in the preferences has a switch for each.
Which custom add-ins are tiles in the card is set for each add-in, on its
own page ([Shown](custom-addins.md#custom-addins-place)).

<a id="quick-settings-attach"></a>
<a id="quick-settings-detach"></a>
<a id="quick-settings-row"></a>
## `quick-settings:attach`, `quick-settings:detach`, `quick-settings:row`

GNOME Shell closes a popup on any press outside it. A card of its own next
to the panel would therefore close the panel at the first touch. So the card
is put **inside the panel's popup**: a popup shows one child, the panel's
box; `_attach()` replaces that child with a row that holds the box and the
card. `_detach()` puts the box back as the only child.

- The original's box, its contents and its code are not changed; the box
  only gets a new parent.
- The popup is rebuilt only while the panel is closed. Switching the
  setting while it is open takes effect when it has closed.
- **The card takes no room in the popup.** The row is exactly as large as
  the panel's box; the card lies on the box in the layout and is drawn
  shifted to one side of it (`quick-settings:position-side`: right by the
  box's width and the gap, or left by its own width and the gap). GNOME
  Shell therefore places the popup exactly as it would the panel alone, and
  nothing the card does (folding, growing, changing sides) ever moves the
  panel.
- If the popup is not built as expected (its child is not the panel's box),
  nothing is changed and a line in the log says so.

<a id="quick-settings-position-side"></a>
<a id="quick-settings-card"></a>
<a id="quick-settings-card-style"></a>
<a id="quick-settings-opened"></a>
<a id="quick-settings-reveal"></a>
<a id="quick-settings-tiles-per-column"></a>
<a id="quick-settings-vertical-box"></a>
## `quick-settings:card`, `quick-settings:card-style`, `quick-settings:opened`

The card is as tall as the panel. It holds a column with the two sliders
and, beside it, the tile area, 12 px apart, with 14 px around them. Sliders
and tiles are 48 px wide; a tile is 48 px tall, and the two sliders share
the card's height.

<a id="quick-settings-responsive"></a>
<a id="quick-settings-tile-columns"></a>
<a id="quick-settings-group-height"></a>
<a id="quick-settings-layout-tiles"></a>
<a id="quick-settings-tile-rows"></a>
<a id="quick-settings-top-and-bottom"></a>
### `quick-settings:layout-tiles`, `quick-settings:tile-columns`, `quick-settings:group-height`, `quick-settings:tile-rows`

The tile area adapts to what there is to show. The switches this computer
has come first, then the add-ins, in rows from the top; under them the
earbuds group, as wide as the area. `tileColumns()` picks the width: the
fewest tiles per row (up to four) with which everything fits the card's
height. The tiles fill the area from the top; the earbuds group and, under
it, the media row sit at its bottom; the room between is left free, for
more tiles (`quick-settings:top-and-bottom`). Rows start at the left, so a row that is not full stays on the
grid, and the tiles line up with those inside the earbuds group. `groupHeight()` gives the earbuds group's height for a width: one
tile wide, its two levels and its modes are above each other; wider, the
levels are side by side and the modes fill rows.

In Large spacing's panel, for example: three switches alone are one tile
wide; with the earbuds group, two wide (switches in two rows, the levels
side by side, the four modes in two rows); adding add-ins fills the rows
before the area gets any wider. The layout is worked out when the panel
opens and whenever a control, an add-in or the group comes or goes, and
nothing is rebuilt while it stays the same.

`quick-settings:tiles-per-column`: how many tiles fit above each other in
the card (seven in Large spacing's panel).

Each time the panel opens, the card

- takes the panel's own background colour, see-through by the same amount
  with the [glass look](large-spacing.md#large-spacing-glass);
- goes to the panel's far side (below);
- shows the current values and the add-ins' states.

<a id="quick-settings-side"></a>
<a id="quick-settings-place-side"></a>
<a id="quick-settings-predict-side"></a>
## `quick-settings:side`, `quick-settings:place-side`, `quick-settings:predict-side`

Placing works in two steps, in this order:

1. **The panel alone.** GNOME Shell places the popup, which is as large as
   the panel: to the right of the pointer with its bottom edge level with
   the pointer; to the pointer's left if there is no room on the right; and
   moved up or down only as far as needed to stay on the screen. This is
   the same as without the quick settings.
2. **The card, for where the panel is.** If the card fits on the screen to
   the right of the panel, it goes there; otherwise to the left of the
   panel (`cardOnLeft()`). If it fits on neither side, it goes to the
   right. The handle is on the card's outer edge.

<a id="quick-settings-unfolded-width"></a>
`quick-settings:unfolded-width`: the side is always chosen for the
**unfolded** card, also while it is folded away. Where the full card would
not fit on the right, the folded handle is on the left already, so
unfolding never changes sides.

GNOME Shell decides the panel's place while it lays the popup out, after the
panel has reported that it opened. `predictArrowSide()` works the place out
beforehand the way GNOME Shell does, so the card is on the right side from
the first frame.

`quick-settings:reveal`: the card is unseen at first. 80 ms after the panel
opened, its side is checked against where the panel really is, and the card
folds out from the panel's edge: it grows from that edge and fades in, in
180 ms.

<a id="quick-settings-collapse"></a>
<a id="quick-settings-handle"></a>
## `quick-settings:collapse`, `quick-settings:handle`

The handle is part of the card: its outer margin, as tall as the card,
with a small arrow in it and no shape or colour of its own (faintly lit
under the pointer). Pressing it changes the `quick-settings-collapsed` setting. Folded
away, the controls are hidden and the card is only the strip, next to the
panel, with its arrow pointing the other way; unfolding, the same shape
extends and the controls fade in. Because it is a setting, the choice is
still there after closing the panel, logging out or restarting.

Folding and unfolding change only the card, on the side it is on; the panel
stays where it is.

<a id="quick-settings-sliders"></a>
<a id="quick-settings-slider-value"></a>
<a id="quick-settings-slider-style"></a>
## `quick-settings:sliders`, `quick-settings:slider-value`, `quick-settings:slider-style`

GNOME Shell's own slider is horizontal, so the tall sliders are built here:
a track, a fill that grows from the bottom, and the control's icon at the
foot. `valueAt()` turns a point into a value: 1 at the top edge, 0 at the
bottom edge, and the nearest of the two beyond them.

- A press or a touch sets the value and starts following the pointer or the
  finger, also when it leaves the slider, until it is let go.
- The scroll wheel and the up and down arrow keys change the value by 5 %.
- While a slider is being dragged, a value reported from outside does not
  move it.
- The fill is as large as the track and shown from the bottom up to the
  value, so a slider's value has no effect on its size: the two sliders
  always share the card's height equally. The fill is set again whenever
  the slider is laid out, from the size it is drawn at.

<a id="quick-settings-media"></a>
<a id="quick-settings-media-row"></a>
<a id="quick-settings-media-style"></a>
<a id="quick-settings-media-setting"></a>
<a id="quick-settings-media-preference"></a>
## `quick-settings:media`, `quick-settings:media-row`, `quick-settings:media-style`, `quick-settings:media-setting`, `quick-settings:media-preference`

With **Media controls** on (setting `quick-settings-media`, off by default),
the tile area has a row at its very bottom, under the earbuds group, with
three buttons that share its width: previous, play or pause, and next. The
row has a card of its own around it, like the earbuds group. With the row,
the tile area is at least two tiles wide, so that the buttons have room,
and the tiles work with that much less height.

The row is only there while a media player is running. Players are found
through MPRIS, the D-Bus interface media players and browsers offer on the
session bus. If several are running, the one that is playing counts; if
none is, the one that played last, or else the newest. The play button
shows what pressing it does (play or pause) and changes at once when
pressed; previous and next are greyed out while the player has nothing to
skip to.

<a id="quick-settings-output"></a>
<a id="quick-settings-output-tile"></a>
<a id="quick-settings-output-chooser"></a>
<a id="quick-settings-chooser-style"></a>
<a id="quick-settings-output-setting"></a>
<a id="quick-settings-output-preference"></a>
## `quick-settings:output`, `quick-settings:output-tile`, `quick-settings:output-chooser`, `quick-settings:chooser-style`, `quick-settings:output-setting`, `quick-settings:output-preference`

With **Audio output** on (setting `quick-settings-output`, off by default),
a tile after the switches shows the icon of the audio output in use.
Pressing it shows the list of outputs **over the clipboard panel**, exactly
its size: a back row and one row per output, with its icon and its name; the output in use is filled with the system's
accent colour. The quick settings card stays as it is beside it.

The list is put away by choosing an output (which makes it the one in use),
by the back row, and by a press or touch anywhere on the quick settings
card, which then does nothing else. Each opening of the panel starts
without the list.

The tile is only there while there is more than one output to choose from.
The outputs are those of GNOME Shell's own mixer, the same as in GNOME's
sound settings, and choosing one sets the default output there. A name that
does not fit is cut short with an ellipsis, and the list scrolls if there
are more outputs than fit. Its background is the panel's own colour, solid
also with the glass look, so that the history under it does not show
through.

<a id="quick-settings-output-safe-calls"></a>
### `quick-settings:output-safe-calls`

An output is named and pictured only by what its stream says about itself:
its description, its name, its form factor (headphones, speakers, a
screen) and its icon name. Nothing is asked of the mixer before it has
heard from the sound service (its state is "ready").

Two calls into GNOME's sound library must **not** be made here: the mixer's
`lookup_device_from_stream()` and a stream's `get_port()`. For an output
that has ports but no port in use yet, for one a Bluetooth output while it
connects, the library follows an empty pointer. That is a crash in native
code: GNOME Shell itself ends, and the whole session with it; a `try` in
JavaScript cannot catch it. An earlier, unreleased state of this feature
used the first call for nicer names and crashed the session that way.
`tests/js/nativeCalls.test.mjs` fails if either call appears in our code
again.

<a id="quick-settings-outputs-hidden"></a>
<a id="quick-settings-outputs-seen"></a>
<a id="quick-settings-outputs-lists"></a>
<a id="quick-settings-outputs-preference"></a>
### Hiding and ordering outputs: `quick-settings:outputs-hidden`, `quick-settings:outputs-seen`, `quick-settings:outputs-lists`, `quick-settings:outputs-preference`

**Audio outputs offered** in the preferences has one row per output: a
switch to leave it out of the list, and buttons to move it up or down. The
list in the card shows the outputs that are switched on, in that order; an
output that is new comes last. The tile is hidden when fewer than two are
left to offer.

The preferences run apart from GNOME Shell and cannot ask the sound system
which outputs there are. So the extension notes the outputs it sees, each
with its lasting name in the sound system and the name shown, in the setting
`quick-settings-outputs-seen` (at most 24; ones that are not connected go
first when it is full). The preferences list these and store the order by
rearranging the same setting; hidden outputs are kept, by their lasting
names, in `quick-settings-outputs-hidden`. Both stay on this computer.

<a id="quick-settings-switches"></a>
<a id="quick-settings-tile-style"></a>
## `quick-settings:switches`, `quick-settings:tile-style`

A switch is a square tile with the control's icon. Pressing it changes the
control and shows the new state at once; what the service then reports is
shown when it arrives. A switch that is on is filled with the system's
accent colour, written out as a colour value.

<a id="quick-settings-closing-switch"></a>
<a id="quick-settings-unavailable"></a>
`quick-settings:unavailable`: the full screen switch stays in its place
while there is no window to act on, greyed out and not pressable, instead of
being left out like a control this computer does not have.

`quick-settings:closing-switch`: the full screen switch closes the panel
before anything else. The window is then given the focus, and 0.2 seconds
later the **F11** key is pressed for it: the key most apps use for full
screen themselves, and what a full screen key on the keyboard sends. Asked
this way, an app goes in and out of its own full screen mode cleanly; taken
out of full screen from outside, an app such as a browser can be left with
its own full screen hint stuck on the screen. If the window has not changed
0.4 seconds after the key, the app does not use F11 for this, and GNOME
Shell changes the window itself. The switch shows the window's state the
next time the panel opens.

<a id="quick-settings-controls"></a>
<a id="quick-settings-sync"></a>
<a id="quick-settings-dbus-property"></a>
<a id="quick-settings-volume"></a>
<a id="quick-settings-brightness"></a>
<a id="quick-settings-keyboard-backlight"></a>
<a id="quick-settings-wifi"></a>
<a id="quick-settings-bluetooth"></a>
<a id="quick-settings-fullscreen"></a>
<a id="quick-settings-control-failure"></a>
## `quick-settings:controls` and each control

`quickControls.js` has one small object per control, all of the same shape:
whether the computer has it (`available`), its `value`, `set()`, and
`destroy()`. `_syncControls()` shows what they report.

| Control | Read and changed through |
|---|---|
| Volume | GNOME Shell's own mixer: the default output. Raising it from zero also takes the mute off. |
| Brightness | GNOME Shell's brightness manager where there is one; otherwise the settings daemon's power service (`org.gnome.SettingsDaemon.Power.Screen`, a percentage). |
| Keyboard backlight | The settings daemon's power service (`org.gnome.SettingsDaemon.Power.Keyboard`). Off is 0; on is the brightness it last had while on. |
| Wi-Fi | NetworkManager's `WirelessEnabled`. Not offered while a hardware switch keeps Wi-Fi off. |
| Bluetooth | The settings daemon's radio switch service (`org.gnome.SettingsDaemon.Rfkill`, `BluetoothAirplaneMode`), as GNOME's own Bluetooth switch. |
| Full screen | The window that has the focus, or had it last (the clipboard panel is not a window). On, that window fills the screen; off, it is as it was before. Asked of the app with the F11 key, and done by GNOME Shell if the app does not react. Greyed out while there is no such window. |

The D-Bus ones (`quick-settings:dbus-property`) read a property from the
proxy's cache, write it with the standard `Properties.Set` call, and report
a change when the service does. A service that is not there leaves its
control out; a change that is refused is written to the log.

`quick-settings:control-failure`: a control that cannot be set up or read,
for example because a part of GNOME Shell works differently in this version,
is left out and named in the log; the others still work.

<a id="quick-settings-addins"></a>
<a id="quick-settings-earbuds"></a>
## `quick-settings:addins`

Each enabled [custom add-in](custom-addins.md) whose **Shown** setting says
"In the quick settings" is a tile in the card, after the switches, instead
of a button in Large spacing's row at the bottom of the panel
([where add-ins are shown](custom-addins.md#custom-addins-place)).
Password managers keep their buttons there.

A tile starts its add-in and shows the icon of the state it is in, with the
accent colour if the state asks for it, read when the panel opens and again
shortly after the tile was used. With the quick settings switched off, these
add-ins are buttons in the row instead.

`quick-settings:earbuds`: with the [earbuds group](earbuds.md) installed and
switched on, it is placed under the tiles and arranged for the area's width
([above](#quick-settings-responsive)).

<a id="testing"></a>
## Testing by hand

Automatic tests cover the values, the popup's structure, folding away, and
where the add-ins are shown. What only a desktop shows:

1. `./install.sh --with-quick-settings`, log out and back in, switch
   **Quick settings beside the panel** on.
2. Open the panel: the card is beside it, on the side away from the
   pointer, as tall as the panel, with the handle on its outer edge. Press a slider, a switch and
   the handle: the panel stays open.
3. Drag each slider: brightness and volume follow, and GNOME's own quick
   settings show the same values. Change them there: the card shows the new
   values the next time the panel opens.
4. Each switch changes Wi-Fi, Bluetooth and the keyboard backlight; a
   control the computer does not have is not shown.
5. Fold the card away with the handle, close the panel, log out and back
   in: it is still folded away.
6. Open the panel near the right edge of the screen: all of it stays on the
   screen, and the card is on the panel's left with the handle outermost.
7. With custom add-ins: set an add-in's **Shown** to "In the quick
   settings". It is a tile in the card and no longer a button in the row.
   The full screen switch makes the window in use fill the screen and back.
8. Switch the quick settings off: the panel looks as before.
