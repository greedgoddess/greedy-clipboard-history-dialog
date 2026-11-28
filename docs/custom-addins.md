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
| Shown | Where the add-in is shown: as a button in the panel (Large spacing), as a tile in the quick settings, or nowhere ([below](#custom-addins-place)). |
| Window to place | Part of the window's class, app ID or title; `*` for any window; empty if the add-in opens no window. Use [Identify a window](#window-identifier-listen) to find it. |
| Icon | An icon name from the icon theme (for example `audio-headphones-symbolic`), an app ID (for example `org.gnome.Calculator`), or an icon file, for the button in Large spacing. The button in the field chooses a file (see [icon files](#custom-addins-icon-store)). |
| Process name | If given, the button is greyed out with a red dot while no process of that name runs. |
| State command | Optional. A command whose output tells which state the add-in is in (see [states](#custom-addins-states)). |
| States | Each: the text the output must contain, the icon to show then, optionally a command to run in that state instead of the add-in's, and whether the icon is shown in the system's accent colour. |

The row's subtitle says what the add-in does, or why it cannot run yet.

<a id="custom-addins-states"></a>
### States

An add-in can show what state something is in before you click it, and do
something different depending on that state. Give it a **state command**: a
command that prints the current state. Then add **states**: for each, the
text to look for in what the command printed, and an icon. In Large spacing,
the add-in's button then shows the icon of the state it is in.

- The state command runs each time the panel opens, and again 0.4, 1 and 2
  seconds after the add-in was used while the panel stayed open, because
  some tools report a change only a moment later. The panel does not wait
  for it: it opens at once with the add-in's own icon, and the icon changes
  when the answer arrives.
- The first state whose text is contained in the output counts, without
  regard to case. If none matches, the add-in's own icon stays.
- A state can have a **command of its own**. Starting the add-in while it is
  in that state runs that command instead of the add-in's. That makes a
  toggle: in state "on", the command switches off, and the other way round.
  The second shortcut press reads the state the same way before it runs.
- A state can show its icon in the **accent colour** you chose in GNOME's
  settings, for example to mark "on". This works with symbolic icons (icon
  names ending in `-symbolic`, and files ending in `-symbolic.svg`).
  An icon file can limit the colour to some of its parts: give those
  elements `class="warning"` in the SVG, and only they take the accent
  colour ([how](large-spacing.md#large-spacing-state-accent-parts)). Shapes
  must be filled, not stroked: GNOME Shell recolours fills only.
- **Time limit:** the state command gets 2 seconds. After that it is stopped,
  and a GNOME error notification says that the add-in's state is not
  available and why. The same happens when the command cannot be started or
  fails. You are told once, not at every opening of the panel, until reading
  works again. The add-in itself still starts, with its own command.

### Example: EarPort

[EarPort](https://github.com/Anoryth/earport) shows AirPods in GNOME's quick
settings and has no window of its own; it is controlled by a keyboard
shortcut and over D-Bus. As an add-in whose button shows whether noise
cancelling is on, and toggles it:

| Field | Value |
| --- | --- |
| What it does | Runs a command |
| Command | `gdbus call --session --dest io.github.anoryth.EarPort --object-path /io/github/anoryth/EarPort --method io.github.anoryth.EarPort1.SetNoiseControlMode anc` |
| Keep the panel open | on, to see the icon change |
| Window to place | empty |
| Icon | `audio-headphones-symbolic` |
| Process name | `earport-daemon` |
| State command | `gdbus call --session --dest io.github.anoryth.EarPort --object-path /io/github/anoryth/EarPort --method org.freedesktop.DBus.Properties.Get io.github.anoryth.EarPort1 NoiseControlMode` |
| State 1 | output contains `'anc'`; icon `…/icons/earport-nc-anc-symbolic.svg`; command: the one above, ending in `off` instead of `anc` |
| State 2 | output contains `'off'`; icon `…/icons/earport-nc-off-symbolic.svg`; command: the one above (ending in `anc`) |

EarPort's extension ships a matching icon for each mode
(`earport-nc-off`, `-anc`, `-transparency`, `-adaptive`, each ending in
`-symbolic.svg`) in its `icons` folder; `…` stands for that extension's
folder, `~/.local/share/gnome-shell/extensions/earport@anoryth.github.io` or
`/usr/share/gnome-shell/extensions/earport@anoryth.github.io`, depending on
how it was installed.

The state command prints `(<'anc'>,)`, `(<'off'>,)`, `(<'transparency'>,)` or
`(<'adaptive'>,)`; add states for the last two if you use them. The simpler
alternative without states is an add-in that presses EarPort's own shortcut,
`<Super><Shift>n`, which cycles through the modes. The D-Bus names and the
shortcut are EarPort's, taken from its source and README; check them there if
they do not work.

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
<a id="custom-addins-add-row"></a>
## `custom-addins:preference`

The **Custom add-ins** group in the preferences: one row per add-in with
its name, what it does and its switch, then the row **Add an add-in**
(`custom-addins:add-row`), **Import and export**,
[Identify a window](#window-identifier-listen) and the activity log switch.

<a id="custom-addins-addin-page"></a>
## `custom-addins:addin-page`

Opening an add-in's row shows its settings on a page of their own (a
sub-page of the preferences window, with a back button), in groups:

| Group | What is in it |
|---|---|
| Add-in | Name, and the same switch as in the list. |
| States | The default state, the state command, and the further states (below). |
| Miscellaneous | Whether the panel stays open, the window to place where the panel was, and the process name. |
| Manage | Export this add-in, remove this add-in. |

The **States** group is one list of expandable rows. **Default** comes
first and cannot be removed: it holds what the add-in does (command or
keyboard shortcut) and its icon, which is what counts when no other state
applies or there are none. Below it are the state command and the further
states. **Add state** adds a row in place; each state is titled with its
number and the text it looks for, and holds its text, icon, accent colour
switch, a command instead of the default, and its remove button. A new
add-in opens its page right away.

<a id="custom-addins-place"></a>
<a id="custom-addins-place-preference"></a>
<a id="large-spacing-addin-place"></a>
## `custom-addins:place`, `custom-addins:place-preference`, `large-spacing:addin-place`

Each add-in has its own **Shown** setting, on its page (the field `place`):

| Shown | Field | Where |
|---|---|---|
| In the panel, as a button | `row` | Large spacing's row at the bottom of the panel. What an add-in gets if nothing is chosen. |
| In the quick settings, as a tile | `quick` | The [quick settings](quick-settings.md) card, after the switches. While the quick settings are switched off or not installed, it is a button in the row instead, so it does not vanish. |
| Nowhere | `none` | Not shown. |

Wherever it is shown, an enabled add-in can be chosen for the second
shortcut press. `shownIn()` decides this for both places; password managers
are always buttons in the row. The field is part of an export.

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

<a id="custom-addins-state-read"></a>
<a id="custom-addins-state-match"></a>
<a id="custom-addins-states-preference"></a>
## `custom-addins:state-read`, `custom-addins:state-match`, `custom-addins:states-preference`

How [states](#custom-addins-states) work in the code. `stateOf()` in the
switch starts the state command without a shell, collects what it prints,
and stops it with a timer after `STATE_TIMEOUT_MS` (2 seconds); the timer is
removed when the command answers in time and when the extension is disabled.
Reading is asynchronous throughout, so neither the panel nor GNOME Shell
waits on it. A timeout, a command that cannot be started and a command that
exits with an error go to `Main.notifyError()`, GNOME's error notification,
once per add-in until a read succeeds again. `matchState()` picks the first
state whose text the output contains. `addinAvailability()` takes the state
into account: a state's own command replaces the add-in's. The preferences
show the state command and three fields per state in the add-in's row, with
at most eight states.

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

<a id="custom-addins-icon-store"></a>
<a id="custom-addins-icon-picker"></a>
## `custom-addins:icon-store`, `custom-addins:icon-picker`

Every icon field (the add-in's and each state's) has a button that opens a
file chooser for an SVG or PNG file of at most 512 KB. The chosen file is
copied into this extension's own folder,
`~/.config/greedy-clipboard-history-dialog@greedgoddess/icons/`, and the
field is set to the copy. The add-in then no longer depends on where the
original was, for example another extension's folder that an update may
change. A file whose name ends in `-symbolic.svg` takes the theme's colour
and can be shown in the accent colour.

<a id="custom-addins-icon-numbering"></a>
`custom-addins:icon-numbering`: a second, different icon of the same name
gets a number. The number goes before the ending (`on-symbolic.svg` becomes
`on-2-symbolic.svg`), because GNOME Shell only treats a file as a symbolic
icon while its name ends in `-symbolic.svg`; with the number at the end the
icon would lose the theme's colour and the accent colour.

`storeIcon()` only ever writes inside that folder, under a plain file name:
the same icon stored twice is kept once, and a different icon of the same
name gets a number. `./uninstall.sh --purge` removes the folder together
with the settings; a plain uninstall keeps it. You can still type a path to
a file elsewhere (starting with `/` or `~/`) instead of choosing one.

<a id="custom-addins-export"></a>
<a id="custom-addins-import"></a>
<a id="custom-addins-transfer-preference"></a>
## `custom-addins:export`, `custom-addins:import`, `custom-addins:transfer-preference`

**Import and export** in the Custom add-ins group: **Export all…** writes
every add-in to a file you choose, **Export this add-in** in an add-in's row
writes just that one, and **Import…** adds the add-ins from such a file to
the ones you have.

- The file is JSON: the name of the format, its version, and the add-ins
  with all their fields and states. It does not contain an add-in's ID or
  whether it is switched on; those belong to the installation.
- **Icon files are part of the export.** Every icon that is a file is
  included in the export file itself, so the file is complete on its own.
  On import, the icons are put into this extension's
  [icon folder](#custom-addins-icon-store) and the add-ins point there.
  Only SVG and PNG icons are accepted, under plain names inside that folder,
  whatever the file says.
- An icon file that cannot be read keeps its path, written with `~/` inside
  your home folder, so the export does not carry your user name. Commands
  are written as they are: check them for paths or names of your own before
  sharing a file.
- Imported add-ins are **switched off**, whatever the file says, and get IDs
  of their own. A command from a file therefore never runs before you have
  looked at it and switched the add-in on. Fields are read like stored
  entries, with the same types and defaults; anything else in the file is
  ignored.
- A file that is not an export, comes from a newer version, or is larger
  than 1 MB is refused with a short message. At most fifty add-ins are
  imported at once.

<a id="custom-addins-diagnostics"></a>
<a id="custom-addins-diagnostics-preference"></a>
## `custom-addins:diagnostics`, `custom-addins:diagnostics-preference`

**Log add-in activity** in the Custom add-ins group (off by default) writes
one line to the system log for each state read (what the state command
printed and which state matched), each icon a button is given, and each
command run or shortcut pressed. Every line starts with `add-in:`. Watch them
with:

```bash
journalctl -f -o cat /usr/bin/gnome-shell | grep "add-in:"
```

The lines contain what your state commands print; switch the logging off
again when you are done.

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
window matching, availability, states and their commands, the key order and
the identifier's list.
`tests/js/passwordManagerSwitch.test.mjs` runs the switch itself against
stand-ins for GNOME Shell: the second shortcut press running a command,
pressing a shortcut after the panel has closed, keeping the panel open,
notifications for add-ins that cannot run, reading states (including a
state command that never answers: stopped after the time limit, one error
notification), placing the matching window and no other, and the identifier
listening only when asked.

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
6. An add-in with a state command and two states (for example a state
   command `cat /tmp/addin-state` with the states `on` and `off`, each with
   an icon; write `on` or `off` into that file): the button shows the icon
   of the state when the panel opens. With a command per state, starting the
   add-in runs the one for the current state.
7. A state command that does not answer (`sleep 30`): the panel opens at
   once, and after 2 seconds a GNOME error notification says the state is
   not available; opening the panel again does not repeat it.
8. Choose an icon with the button in an icon field: the field then points
   into `~/.config/greedy-clipboard-history-dialog@greedgoddess/icons/`, and
   the button shows the icon.
9. **Export all…**, remove the add-ins, **Import…** the file: they are back
   with every field, state and icon, switched off. The file does not contain
   your user name.
10. A command that does not exist: starting the add-in shows a notification
   that names the missing program.
