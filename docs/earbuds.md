# Earbuds in the quick settings

Optional and **not installed by default**. It is an integration with a
third-party program: [EarPort](https://github.com/Anoryth/earport) by
Anoryth, which connects wireless earbuds to the Linux desktop. EarPort is
not included and not changed; install it separately. Thanks to Anoryth.

Install with `./install.sh --with-quick-settings --with-earbuds`, then
switch on **Earbuds** in Preferences → **Quick settings**.

While EarPort is running, the [quick settings](quick-settings.md) card gets
a group with a soft card of its own around it (lighter under the pointer),
so that it reads as one thing. It sits at the bottom of the tile area
(above the media row, if that is shown), as wide as the area:

| From the top | What |
|---|---|
| Left and right earbud | Each one's icon and battery level: side by side when the area is two tiles wide or more, above each other when it is one wide |
| Mode tiles | Noise control: off, transparency, adaptive, noise cancelling, in rows as wide as the area. The mode in use is filled with the system's accent colour; pressing a tile switches to that mode. |

A level is green while that earbud is charging, and a dash while it is not
known, in the system's own font. The group is only shown while earbuds are
connected: without them, or without EarPort running, it is not there at
all, and the tiles above take the room.

<a id="earbuds-install"></a>
<a id="earbuds-install-option"></a>
<a id="earbuds-entry-point"></a>
<a id="earbuds-setting"></a>
<a id="earbuds-preference"></a>
## `earbuds:install-option`, `earbuds:entry-point`, `earbuds:setting`, `earbuds:preference`

`./install.sh --with-earbuds` installs `earbuds.js` and its six icons;
without the option (the default) they are not installed at all, and
`--without-earbuds` removes them and switches the column off. The column is
part of the quick settings' card, so the installer refuses `--with-earbuds`
without the quick settings. A machine keeps what it has on later installs.

`extension.js` loads the module only when installed and hands the quick
settings a way to create the column (`quick-settings:earbuds`). The column
is shown while the setting `quick-settings-earbuds` is on (off by default);
its switch is in the **Quick settings** group of the preferences.

<a id="earbuds-widget"></a>
<a id="earbuds-style"></a>
<a id="earbuds-group"></a>
<a id="earbuds-layout"></a>
## `earbuds:widget`, `earbuds:style`

`EarbudsWidget` builds the group (`earbuds:group`: the card around it) and
follows EarPort over D-Bus on the
session bus (name `io.github.anoryth.EarPort`, interface
`io.github.anoryth.EarPort1`). It does not start EarPort: the column
appears when EarPort is running and goes when it stops. The card adapts its
width when that happens. `earbuds:layout`: the quick settings tell the group
how many tiles wide the area is, and the group arranges its levels and
modes for that.

<a id="earbuds-state"></a>
<a id="earbuds-sync"></a>
<a id="earbuds-shown"></a>
## `earbuds:state`, `earbuds:sync`

`earbudsState()` turns EarPort's properties into what is shown:

| Property | Shown as |
|---|---|
| `Connected` | Whether the group is shown at all (`groupShown()`) |
| `BatteryLeft`, `BatteryRight` | The levels in per cent; a dash for a level that is not known (EarPort reports −1) |
| `ChargingLeft`, `ChargingRight` | The level in green |
| `NoiseControlMode` | The tile that is filled (`off`, `transparency`, `adaptive`, `anc`) |
| `SupportsANC`, `SupportsAdaptive` | Earbuds without noise control get no tiles; those without the adaptive mode get the other three |

EarPort reports changes itself, and the column is read again each time the
panel opens.

<a id="earbuds-modes"></a>
<a id="earbuds-set-mode"></a>
## `earbuds:modes`, `earbuds:set-mode`

Pressing a tile calls EarPort's `SetNoiseControlMode` with the mode's name
and fills the tile at once. EarPort reports the mode itself once the
earbuds have confirmed it, usually within a second; if the call fails, a
line is written to the log and the column shows what EarPort reports.

## Icons

The six icons are drawn for this project (`feature/earbuds-…-symbolic.svg`),
in the style of GNOME's symbolic icons, so they take the theme's colour: an
open-fit earbud seen from the side (the head reaching forward, the stem
hanging down, with its sound opening and a band near the stem's end) for
the left and for the right ear, and an ear for the
modes: alone (off), with sound coming in (transparency), with an A
(adaptive), and under a prohibition sign (noise cancelling). They are
generic drawings and show no product.

<a id="testing"></a>
## Testing by hand

Automatic tests cover what is shown for which state. What only a desktop
with EarPort and earbuds shows:

1. `./install.sh --with-quick-settings --with-earbuds`, log out and back
   in, switch **Earbuds** on.
2. With EarPort running and earbuds connected, open the panel: the column
   shows both levels and the mode in use.
3. Press each mode tile: the earbuds switch, and the tile stays filled.
4. Change the mode in EarPort or on the earbuds: the column shows it the
   next time the panel opens, or at once while it is open.
5. Disconnect the earbuds, or stop EarPort: the group is gone. Connect
   them again: it is back the next time the panel opens, or at once while
   it is open.
6. Switch **Earbuds** off: the column is gone, the rest of the card stays.
