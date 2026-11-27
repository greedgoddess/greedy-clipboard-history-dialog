# Custom add-ins

Optional, **not installed by default** (`./install.sh --with-custom-addins`;
`--without-custom-addins` removes them again and keeps your definitions).

A custom add-in is something of your own that you start from the clipboard
panel, the way 1Password Quick Access is started: with the second press of
the clipboard shortcut, or, in [Large spacing](large-spacing.md), with its own
button. You define add-ins in Preferences → **Custom add-ins**; nothing needs
to be programmed. Each add-in does one of two things:

- **Runs a command**, for example `gnome-calculator`, or a `gdbus call` that
  tells a background service to do something.
- **Presses a keyboard shortcut**, for example `<Super><Shift>n`, for tools
  that are controlled by a shortcut of their own.

If the add-in opens a window, that window can be placed where the panel was.
The built-in [password managers](password-managers.md) are the ready-made
counterpart, for apps that need more than this (detection, a running check,
their own icon).

## Defining an add-in

**Add** creates an add-in, switched off, and opens its fields. A changed
field is saved when you press Enter or its check mark.

| Field | Meaning |
| --- | --- |
| Switch | Enabled add-ins can be chosen under **Second shortcut press opens** (at the top of the preferences) and get a button in Large spacing. |
| Name | Shown in the preferences, in notifications and as the button's name. |
| What it does | Runs a command, or presses a keyboard shortcut. |
| Command | The program and its arguments. Quotes work as in a terminal; pipes, variables and `>` do not (see [command](#custom-addins-command)). |
| Keyboard shortcut | `<Super><Shift>n` or `Super+Shift+N` (see [shortcut](#custom-addins-shortcut)). |
| Keep the panel open | For a command that opens no window: the panel stays. |
| Window to place | Part of the window's class, app ID or title; `*` for any window; empty if the add-in opens no window. Use [Identify a window](#window-identifier-listen) to find it. |
| Icon | An icon name from the icon theme (for example `audio-headphones-symbolic`) or an app ID (for example `org.gnome.Calculator`), for the button in Large spacing. |
| Process name | If given, the button is greyed out with a red dot while no process of that name runs. |

The row's subtitle says what the add-in does, or why it cannot run yet.

### Example: EarPort

[EarPort](https://github.com/Anoryth/earport) shows AirPods in GNOME's quick
settings and has no window of its own; it is controlled by a keyboard
shortcut and over D-Bus. Either makes a small add-in:

| | As a shortcut | As a command |
| --- | --- | --- |
| What it does | Presses a keyboard shortcut | Runs a command |
| Value | `<Super><Shift>n` (EarPort's default for cycling noise control) | `gdbus call --session --dest io.github.anoryth.EarPort --object-path /io/github/anoryth/EarPort --method io.github.anoryth.EarPort1.SetNoiseControlMode anc` |
| Keep the panel open | (not offered) | on, if you like |
| Window to place | empty | empty |
| Icon | `audio-headphones-symbolic` | `audio-headphones-symbolic` |
| Process name | `earport-daemon` | `earport-daemon` |

The shortcut and the D-Bus names are EarPort's, taken from its README; check
them there if they do not work.

### What can be placed, and what cannot

Any ordinary window can be placed, whichever app opens it. Menus and panels
that another extension draws inside GNOME Shell (such as EarPort's quick
settings) are not windows, and cannot be moved. Windows are recognised when
they appear within 15 seconds of starting the add-in; a window that is
already open is not moved.

The code is in `feature/customAddins.js` (what needs no GNOME Shell),
`feature/passwordManagerSwitch.js` (starting and placing, shared with the
password managers) and `feature/windowIdentifier.js`; each section starts
with a tag:

```bash
grep -rn "\[custom-addins:\|\[window-placement:\|\[window-identifier:" feature/ install.sh
```

<a id="custom-addins-install"></a>
## `custom-addins:install`

Without `--with-custom-addins`, `install.sh` leaves `customAddins.js` and
`windowIdentifier.js` out of the installed copy and records
`customAddins: false` in its `features.js`. The switch and its helpers
(`passwordManagerSwitch.js`, `passwordManagers.js`, `roundedCorners.js`) are
shared with the password managers and are left out only when neither is
installed. Removing the add-ins keeps their definitions for a later
`--with-custom-addins`, but resets **Second shortcut press opens** if it
named an add-in.

<a id="custom-addins-settings"></a>
<a id="custom-addins-entries"></a>
## `custom-addins:settings`, `custom-addins:entries`

Key `custom-addins` in `feature/settings-keys.xml`: a list of strings, each
one add-in as a JSON object with the fields above and an `id` (`custom-1`,
`custom-2`, …). `parseAddins()` is the only reader: it gives every field its
type and default and skips entries that are damaged, lack an ID, or repeat
one, so a broken entry never takes the others down. New add-ins start
switched off.

<a id="custom-addins-entry-point"></a>
<a id="custom-addins-target"></a>
## `custom-addins:entry-point`, `custom-addins:target`

`feature/extension.js` loads the switch when the password managers or the
custom add-ins are installed, and hands it the `customAddins.js` module only
when the add-ins are; without it, the switch ignores the `custom-addins`
setting. `asTarget()` gives an add-in the same shape as a built-in password
manager (ID, name, icon, how to recognise its window), so the shortcut, the
buttons and the placement treat both alike
([`password-manager:targets`](password-managers.md#password-manager-targets)).

<a id="custom-addins-preference"></a>
## `custom-addins:preference`

The **Custom add-ins** group in the preferences: one expandable row per
add-in, **Add**, a remove button in each row, and
[Identify a window](#window-identifier-listen).

<a id="custom-addins-availability"></a>
<a id="custom-addins-command"></a>
## `custom-addins:availability`, `custom-addins:command`

`addinAvailability()`: a command add-in can run when its command can be read
and its program exists (on `PATH`, or at the path given); a shortcut add-in
when its shortcut is understood. Otherwise starting it shows a notification
with the reason, and the preferences show the same reason in the row.

`commandArgv()` splits the command into program and arguments the way a
terminal splits words and quotes. No shell runs it, so `|`, `>`, `$HOME` and
`~` mean nothing; for those, use `sh -c '…'` as the command. The program runs
with your own rights, like anything you start yourself.

<a id="custom-addins-shortcut"></a>
<a id="custom-addins-keys"></a>
<a id="custom-addins-press"></a>
## `custom-addins:shortcut`, `custom-addins:keys`, `custom-addins:press`

`parseShortcut()` understands `<Super><Shift>n` (the way GNOME writes
shortcuts) and `Super+Shift+N`. Modifiers: Control (Ctrl, Primary), Shift,
Alt, Super (Meta, Win). Keys are X key names (`n`, `space`, `Return`, `F5`,
`XF86AudioPlay`), with common aliases such as Enter and Esc.

The shortcut is pressed through a virtual keyboard, the way GNOME's on-screen
keyboard works and the original pastes: the panel closes first, and a quarter
of a second later the keys go down in order and up in reverse
(`shortcutSteps()`), 15 ms apart. GNOME Shell and the focused app receive
them like keys pressed by hand: a shortcut that GNOME or an extension listens
for is triggered; one that nothing listens for reaches the focused app as
typed keys. An unknown key name is reported in a notification, and nothing
is pressed.

<a id="window-placement-info"></a>
<a id="custom-addins-window-match"></a>
## `window-placement:info`, `custom-addins:window-match`

`windowInfo()` reads what identifies a window: its class and class instance
(X11 and XWayland apps), its app ID (Wayland and Flatpak apps) and its title.
`windowMatches()` compares an add-in's **Window to place** with all of them,
without regard to case: the text only has to be contained. `*` matches any
window; an empty field matches none.

<a id="window-placement-wait"></a>
<a id="window-placement-place"></a>
## `window-placement:wait`, `window-placement:place`

The placement that 1Password Quick Access gets works for any target now.
After starting a target that has a window to wait for, the switch watches the
windows GNOME creates for 15 seconds and checks each one when it is shown (a
window has no class or title yet when it is created). The first one that
matches is moved to [where the panel was](password-managers.md#password-manager-placement)
and kept there for 1.5 seconds, in case the app moves it itself; after that
you can move it freely. Built-in targets are recognised by their window
class, add-ins by their window field; an add-in without one waits for
nothing. Rounded corners (Large spacing) stay with the built-in targets.

<a id="window-identifier-listen"></a>
<a id="window-identifier-preference"></a>
## `window-identifier:listen`, `window-identifier:preference`

To fill in **Window to place** you need to know what identifies the window.
**Identify a window → Start** in the preferences asks the extension to listen
for 30 seconds: open the window, or click on one that is open, and it appears
in the list with its class, app ID and title, and a button that copies the
most useful of them.

The preferences run in their own process and cannot see other apps' windows,
so they write the time of the request into `identify-windows-request`; the
extension (`WindowIdentifier`) then notes every window that is shown or gets
the focus, writes the list to `identified-windows`, and sets the request back
to `0` when the time is up. A request older than five seconds is ignored, so
nothing starts listening by itself after a login. If the extension does not
answer (not running, or still the code from before an install), the
preferences say so.

<a id="window-identifier-list"></a>
<a id="window-identifier-cleanup"></a>
## `window-identifier:list`, `window-identifier:cleanup`

`addIdentified()` keeps the list short: newest first, each window once, at
most eight, never the preferences window itself. Window titles can be
private (a document's name, a web page), so nothing is noted outside those
30 seconds, the list is emptied at the next request, and it is removed when
the extension is disabled, which includes logging out.

<a id="testing"></a>
## Testing

`tests/js/customAddins.test.mjs` covers reading entries, shortcuts, commands,
window matching, availability, the key order and the identifier's list.
`tests/js/passwordManagerSwitch.test.mjs` runs the switch itself against
stand-ins for GNOME Shell: the second shortcut press running a command,
pressing a shortcut after the panel has closed, keeping the panel open,
notifications for add-ins that cannot run, placing the matching window and
no other, and the identifier listening only when asked.

By hand, on a GNOME desktop:

1. Not installed: no Custom add-ins group.
2. Add an add-in that runs `gnome-calculator`, with window `calculator`;
   switch it on and choose it under **Second shortcut press opens**. Open the
   panel and press the shortcut again: the panel closes and the calculator
   appears where the panel was.
3. **Identify a window → Start**, then open or click a window: it is listed
   with its class, app ID and title; the copy button copies one of them.
   After 30 seconds the button reads **Start** again.
4. Add an add-in that presses a shortcut GNOME knows (for example
   `<Super>a`, the app grid): starting it has the same effect as pressing
   the shortcut by hand.
5. With Large spacing on, each enabled add-in has a button with its icon;
   with a process name that is not running, the button is greyed out with a
   red dot and still works.
6. A command that does not exist: starting the add-in shows a notification
   that names the missing program.
