<div align="center">

<img src="icons/icon128.png" width="96" height="96" alt="ASCII Animals icon" />

# ASCII Animals New Tab

**A calm, animated new tab page for Chrome.**
Pixel and ASCII animals drift through little scenes behind a frosted-glass search bar. Feed the koi, toss a fly to the frogs, plant flowers for the butterflies.

[![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![Version](https://img.shields.io/github/v/release/Pawan-webdeveloper/Ascii-Animals-extension?label=version&color=8b5cf6)](https://github.com/Pawan-webdeveloper/Ascii-Animals-extension/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e.svg)](LICENSE)
[![Vanilla JS](https://img.shields.io/badge/Vanilla-JavaScript-F7DF1E?logo=javascript&logoColor=black)](newtab.js)
[![No tracking](https://img.shields.io/badge/tracking-none-0ea5e9)](#privacy)

<img src="docs/screenshots/demo.gif" alt="Demo: switching between butterflies, koi, jellyfish, dragonflies, frogs, cranes and crabs" width="800" />

</div>

---

## Contents

- [Features](#features)
- [Gallery](#gallery)
- [Installation](#installation)
- [How to use](#how-to-use)
- [Tweaks (settings)](#tweaks-settings)
- [Permissions](#permissions)
- [Privacy](#privacy)
- [Project structure](#project-structure)
- [Development](#development)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [License](#license)

## Features

- 🦋 **Eleven animals** — butterflies, koi, jellyfish, dragonflies, frogs, cranes, crabs, fireflies, minnows, sea turtles and hummingbirds, each with its own movement and personality.
- 🏞️ **Scenes** — each animal has its own backdrop: a meadow, a koi pond with lily pads, the deep sea, reeds, open sky, a beach, a stream, a reef, a garden.
- 🌅 **Time of day** — dawn, dusk and night tint the scene to match your clock, with stars in the night sky.
- 🖱️ **Four ways to play with every animal** — click empty space, click an animal, drag, or press and hold, and each of the eleven answers in its own way: draw a route for the cranes to fly, play keep-away with the frogs, build the crabs a sandcastle, paint with fireflies… Some animals also shy away from your cursor.
- 🎁 **Surprises** — now and then something happens on its own: another species passes through and the residents react, a rare animal turns up, it rains, a paper boat drifts by, a bottle washes up with a note in it.
- 📓 **Field notes** — a journal of everything you have tried and found (71 entries), with one small challenge per animal. It syncs like your settings.
- 🔍 **Glass search bar** — search with your default search engine or type a web address and press Enter.
- ⭐ **Shortcuts** — your most visited sites, or a list of up to 8 sites you pick yourself, appear under the search bar, on two rows when they need the room.
- 🌗 **Light and dark** — follows your system appearance (macOS, Windows), or pick one. In light mode the animals keep their real colours and cast a soft shadow on paper.
- 🔋 **Battery friendly** — caps the frame rate at 60 fps (laptop screens often refresh at 120 Hz), drops to 30 fps on battery, and pauses after a few idle minutes.
- 👋 **Greeting and clock** — a time-of-day greeting with your name, plus date and time (12 h or 24 h).
- 🎛️ **Tweaks panel** — adjust speed, density, direction, size, cell size, ASCII trails, foreground blur and more.
- 🎲 **Random animal mode** — a different animal on every new tab, never the same one twice in a row.
- ☁️ **Synced settings** — your choices follow you across Chrome on every device signed in to the same profile.
- ⌨️ **Keyboard friendly** — shortcuts for everything, on any keyboard layout; press `?` to see them all. `Space` plays with the animals like the mouse button, `Enter` clicks the nearest animal.
- ⏯️ **Pause and shuffle buttons** — in the top-left corner: freeze the scene, or get a different animal on every new tab.
- ♿ **Accessible** — a pause button and key (`P`), screen-reader announcements, visible focus, and slower motion when your system's *reduce motion* setting is on. Follows the system's *increase contrast*, *reduce transparency* and forced-colours settings.
- 🪶 **Lightweight** — plain HTML, CSS and JavaScript. No frameworks, no build step, no network requests.

## Gallery

| Butterflies | Koi |
| :---: | :---: |
| <img src="docs/screenshots/butterflies.png" alt="Butterflies scene" width="420" /> | <img src="docs/screenshots/koi.png" alt="Koi scene" width="420" /> |
| **Jellyfish** | **Dragonflies** |
| <img src="docs/screenshots/jellyfish.png" alt="Jellyfish scene" width="420" /> | <img src="docs/screenshots/dragonflies.png" alt="Dragonflies scene" width="420" /> |
| **Frogs** | **Cranes** |
| <img src="docs/screenshots/frogs.png" alt="Frogs scene" width="420" /> | <img src="docs/screenshots/cranes.png" alt="Cranes scene" width="420" /> |
| **Crabs** | **Tweaks panel** |
| <img src="docs/screenshots/crabs.png" alt="Crabs scene" width="420" /> | <img src="docs/screenshots/tweaks.png" alt="Tweaks panel open over the koi scene" width="420" /> |

*Screenshots were taken before version 1.3, which added scenes, time of day and four new animals. Version 1.6 added a notebook button to the top bar.*

## Installation

The extension isn't on the Chrome Web Store yet, so you install it in **Developer mode**. It takes about a minute.

### Option 1: Download the ZIP (easiest)

1. Go to the [**latest release**](https://github.com/Pawan-webdeveloper/Ascii-Animals-extension/releases/latest) and download `ascii-animals-extension-vX.Y.Z.zip`.
2. Unzip it into a folder you'll keep (for example `Documents/ascii-animals`).
   > ⚠️ Chrome loads the extension from that folder every time, so don't delete or move it afterwards.
3. Open **`chrome://extensions`** in Chrome.
4. Turn on **Developer mode** (toggle in the top-right corner).
5. Click **Load unpacked** and select the unzipped folder (the one that contains `manifest.json`).
6. Open a new tab. 🎉
   If Chrome asks *"Change back to Google?"* or whether to keep the new tab page, choose **Keep it**.

### Option 2: Clone with Git

```bash
git clone https://github.com/Pawan-webdeveloper/Ascii-Animals-extension.git
```

Then follow steps 3–6 above and select the cloned `Ascii-Animals-extension` folder.

### Other Chromium browsers

It also works in **Microsoft Edge** (`edge://extensions`), **Brave** (`brave://extensions`), **Opera**, **Vivaldi** and **Arc**. The steps are the same: enable Developer mode, then *Load unpacked*.

### Updating

- **ZIP install:** download the new release, replace the files in your folder, then click the ↻ reload icon on the extension's card in `chrome://extensions`.
- **Git install:** run `git pull` in the folder, then click ↻ reload.

### Uninstalling

Open `chrome://extensions` and click **Remove** on *ASCII Animals New Tab*. Your normal new tab page comes back straight away.

## How to use

### Choosing an animal

Click an animal in the bar at the top of the page, or press its key. `[` and `]` (or `←` and `→`) step through all of them. The number keys go by position on the keyboard, so they work without Shift on layouts such as AZERTY.

| Key | Animal | Scene | What a click does |
| :-: | --- | --- | --- |
| `1` | 🦋 Butterflies | Meadow | Plants a few flowers. The nearest butterflies fly over and land on them for a while. They flutter away from your cursor. |
| `2` | 🐟 Koi | Koi pond | Drops food pellets. Nearby koi rush over, distant ones drift in, and they gather to eat. |
| `3` | 🪼 Jellyfish | Deep sea | Sends a ring of light out from the spot; each jellyfish glows and pulses as it passes. |
| `4` | 🪰 Dragonflies | Reeds | Calls the nearest dragonfly over: it hovers beside your cursor and follows it for a while. |
| `5` | 🐸 Frogs | Lily pond | Releases a fly. The nearest frog turns, hops closer and catches it with its tongue. |
| `6` | 🕊️ Cranes | Sky | The crane nearest the spot takes the lead and the rest of the flock forms a V behind it. |
| `7` | 🦀 Crabs | Beach | Nearby crabs dig into the sand, eyes peeking out, then pop back up. They scuttle away from your cursor. |
| `8` | ✨ Fireflies | Dusk | Every firefly flashes at once, then they drift out of step again. |
| `9` | 🐠 Minnows | Stream | The school swirls into a tight ball around the spot, then streams off. They avoid your cursor. |
| `0` | 🐢 Sea turtles | Reef | The nearest turtle swims up towards you, growing as it rises, then dives back down. |
| `[` `]` | 🐦 Hummingbirds | Garden | A hummingbird climbs above the spot and swoops down through it in a big U. They avoid your cursor. |

You can also use the arrow keys, `Home` and `End` while the animal bar has focus. On a narrow window the bar shows coloured dots, with the name of the current animal; point at a dot to see its name. On a very narrow window the bar scrolls sideways.

With **Random animal** on, picking an animal only lasts for that tab. The page says so and offers **Keep** to stay with your pick.

### Playing

There are four things to do in every scene, and each animal answers each of them differently:

- **Click empty space** — the table above says what each animal does.
- **Click an animal** itself.
- **Drag** across the scene.
- **Press and hold**, then let go. A ring grows around the pointer while you hold; the longer you hold, the bigger the result.

| Animal | Click the animal | Drag | Press and hold |
| --- | --- | --- | --- |
| 🦋 Butterflies | It lands on your pointer and rides along. | A gust sweeps them along the stroke. | Grows one big flower with room for three. |
| 🐟 Koi | A splash and a dart; the koi around it scatter. | A line of pellets; the koi eat their way along it. | Up to three koi leap out of the water. |
| 🪼 Jellyfish | It jets away with a flash of sparks. | Paints with light: each one glows as the pointer passes. | Gathers them in; letting go sends a bright wave out. |
| 🪰 Dragonflies | It flies a loop, then hovers face to face with you. | They race the route you drew, nose to tail. | A swarm gathers and picks up every dragonfly it passes; letting go bursts it apart. |
| 🐸 Frogs | It croaks and leaps; the others answer in turn. | Keep-away: a fly sits on your pointer and the frogs chase it. | Lets go a swarm of flies. |
| 🕊️ Cranes | That crane takes the lead of the V. | The V flies the route you draw. | A thermal: the flock circles and spirals up. |
| 🦀 Crabs | It snaps its claws and scuttles back. | A wave runs up the beach; the crabs duck under it. | Builds a sandcastle; the crabs gather round. |
| ✨ Fireflies | Caught: it glows steadily on your pointer. | Light painting: the fireflies your line passes trace it. | A lantern of fireflies; letting go is a firework. |
| 🐠 Minnows | The school bursts outward, then regroups. | The school streams along your route. | The ball follows the pointer; letting go scatters it. |
| 🐢 Sea turtles | It tucks in and drifts in a slow spin. | Sets the current: they turn and glide that way. | Bubbles rise, and up to three turtles swim up through them. |
| 🐦 Hummingbirds | It hovers face to face, then zips off. | A row of blossoms; the birds sip from each in turn. | Two birds spiral up in a duel. |

From the keyboard, with nothing focused: **Space** is the mouse button (tap it for a click on empty space, keep it down to press and hold) and **Enter** clicks the animal nearest the pointer. Both act at the pointer, or at a random spot if it isn't over the scene. Dragging needs a mouse, a trackpad or a finger. The **?** dialog lists all of this for the animal on show, and for every animal behind a fold.

### Surprises

Every so often (the first one 12 to 25 seconds after the tab opens, then every minute or so, never two at once) something happens by itself:

| Surprise | Where | What you can do |
| --- | --- | --- |
| A visitor from another scene | Most scenes | Watch the residents react: a koi leaps at a dragonfly, frogs snap at one, jellyfish light up as a turtle brushes past, crabs dig in until it has gone, a school parts around a koi, a shoal tags along behind a turtle. A visiting hummingbird sips from flowers you plant; visiting butterflies land on blossoms you draw. |
| A rare animal | Its own scene, about one tab in ten | Click it. There is one per species: a golden koi, a blue morpho, a comb jelly… It gives itself away with a glint. |
| Shooting star | Under an open sky, at night | Click anywhere while it crosses to make a wish. |
| Fireflies | Meadow, garden, reeds and lily pond, at night | They drift in after dark. |
| Rain shower | Ponds, reeds and the stream | Rings spread across the water, frogs hop more, koi come up. |
| Gust of wind | Meadow, garden, sky and dusk | Leaves and petals blow through and everyone is carried along. |
| Whale shadow | Deep sea and reef | Something very large passes overhead. |
| Paper boat | Stream and koi pond | Click it to nudge it along; the fish nose it too. |
| Message in a bottle | Beach and reef | Click it to read the note. |

Surprises stop while the animation is paused and when your system asks for reduced motion. They keep going on battery. You can turn them off in **Tweaks → Play**.

### Field notes

The notebook button next to **?** (or the `J` key) opens your field notes: every gesture you have tried on each animal, the rare animals, visitors and surprises you have come across, and one challenge per animal (five butterflies perched at once, keep the fly away from the frogs for 15 seconds…). Things you haven't found yet show a hint, or `???` for the ones that are meant to be a surprise. A dot on the button means something new was added.

The hint line at the bottom of the page uses the notes too: once you know what a click does, it suggests a gesture you haven't tried on that animal yet.

Your notes sync across your devices and stay in step between open tabs. **Clear notes** empties them (with an **Undo**); resetting Tweaks never touches them. To stop keeping notes, turn off **Field notes** in **Tweaks → Play**.

The two buttons in the top-left corner **pause / resume** the animation (same as `P`) and turn **Random animal** on or off. While the scene is paused a click can't do anything, so the page reminds you to press `P`.

### Searching

- Press **`/`** to jump into the search box (or just click it).
- Type a search and press **Enter** — it uses your browser's default search engine.
- Type a web address like `github.com` or `localhost:3000` and press **Enter** to go straight there.
- Hold **⌘** (Mac) or **Ctrl** while pressing **Enter** to open the result in a new tab. The same goes for a ⌘/Ctrl-click or a middle-click on the arrow button.
- While you type, the icon turns into a globe when Enter will open an address rather than search.
- **Esc** clears the box; press it again to leave the box.

> 💡 Chrome always puts the cursor in the address bar when you open a new tab, and extensions aren't allowed to take that focus away. Click the page or press `/` once it has focus.

### Keyboard shortcuts

Press **`?`** (or the **?** button next to Tweaks) to see these on the page.

| Shortcut | Action |
| --- | --- |
| `1` – `9`, `0` | Switch animal (`0` is the tenth) |
| `[` `]` or `←` `→` | Previous / next animal, through all of them |
| `Space` | Play with the animals like the mouse button: tap to click, keep it down to press and hold (when nothing is focused) |
| `Enter` | Click the animal nearest the pointer (when nothing is focused) |
| `/` | Focus the search box |
| `Enter` | Search / open the typed address |
| `⌘`/`Ctrl` + `Enter` | Search / open it in a new tab |
| `P` | Pause or resume the animation |
| `T` | Open or close Tweaks |
| `J` | Open or close your field notes |
| `?` | Show shortcuts and tips |
| `Esc` | Close the help or the field notes, then Tweaks, then any message; clear the search box |
| `⌘`/`Ctrl` + `Z` | Undo a Tweaks reset, or clearing the field notes, while its message is showing |
| `Home` `End` | First / last animal, while the picker has focus |

## Tweaks (settings)

Click **Tweaks** in the top-right corner (or press `T`) to open the settings panel. Changes apply instantly and are saved with Chrome sync. On a window too narrow to show both, the page slides over so the panel doesn't cover the search bar.

- **Double-click a slider** (or its value) to put it back to its default; the small tick on the track marks that default. `Backspace` does the same while the slider has focus.
- **Reset** restores the defaults for everything except the **You** section, your animal, Random animal, the pause and the Surprises and Field notes switches. It never touches the field notes themselves. It offers **Undo** for a few seconds: the message waits while you point at it, and `⌘`/`Ctrl` + `Z` works too.

| Section | Setting | What it does |
| --- | --- | --- |
| **You** | Your name | Adds your name to the greeting ("Good morning, Sam"). |
| | 24-hour clock | Switches the clock between `1:40 PM` and `13:40`. Starts out matching your system's region. |
| | Show site shortcuts | Shows or hides the shortcuts under the search bar. |
| | Shortcuts from | **Most visited** uses Chrome's top sites. **My sites** uses your own list: type an address (and an optional name), press **Add**. Click a site's name to edit it, use ↑ ↓ to reorder and ✕ to remove. An empty list offers **Copy my most visited sites** as a starting point. Up to 8 sites. |
| **Animals** | Random animal each new tab | Picks a different animal on every new tab, never the same twice in a row. Turn it off to go back to your own pick. Also the shuffle button in the top-left corner. |
| | Density | How many animals are on screen. |
| | Speed | How fast they move. |
| | Size | How big the animals are. |
| | Direction | The main direction of travel, shown as a compass arrow (remembered per animal; the label names the animal). |
| | Spread | How much individual animals stray from that direction (remembered per animal). |
| | Sway | How much they wobble and drift as they go. |
| **Play** | Click reach | How far a click, a drag or a hold reaches: which crabs dig in, how far koi notice food, how wide the minnows' ball pulls. |
| | Surprises | Visitors, rare animals, weather and things drifting by, now and then. On by default; the row says when reduced motion is holding them back. |
| | Field notes | Keeps the journal of what you have tried and found, and shows its button. On by default. |
| **Look** | Theme | **Auto** follows your system's light/dark appearance; **Dark** or **Light** fixes it. |
| | Scenery | Draws each animal's backdrop: meadow, pond, sky, sea floor… Off gives a plain background. |
| | Time of day | Tints the scene for dawn, dusk and night, following your clock. |
| | Depth | How much near and far animals differ in size and brightness. |
| | Cell size | The size of each pixel / ASCII cell. |
| | ASCII trails | Leaves fading ASCII characters behind moving animals. |
| | Foreground blur | Adds large, out-of-focus animals in front for a depth-of-field effect. |
| **Power** | Pause animation | Freezes the scene until you turn it back on. Same as pressing `P` or the pause button in the top-left corner. |
| | Frame rate | Caps how often the scene is drawn: **30 fps**, **60 fps** (default) or **Max** (your screen's refresh rate, e.g. 120 Hz on a MacBook Pro). |
| | Battery saver | When your laptop is unplugged, drops to 30 fps and turns off foreground blur and drifting particles. On by default; the row says when it is active. |
| | Pause when idle | Freezes the animation after this many minutes without mouse or keyboard input (default 3). Move the mouse to wake it. |

The bottom of the panel shows the version and a link back to the shortcuts and tips.

## Permissions

The extension asks for as little as possible:

| Permission | Why it's needed |
| --- | --- |
| `chrome_url_overrides.newtab` | Replaces the new tab page with this one. |
| `storage` | Saves your Tweaks settings and field notes and syncs them across your devices. |
| `search` | Sends searches to **your** default search engine instead of a hard-coded one. |
| `topSites` | Shows your most visited sites as shortcuts. |
| `favicon` | Shows the little icons next to those shortcuts. |

## Privacy

- **No tracking, no analytics, no ads.**
- **No network requests.** The fonts and all code ship inside the extension.
- Settings and field notes are stored with `chrome.storage.sync`, which lives in your own Google account. Nothing is sent anywhere else.
- Your top sites are read locally to draw the shortcuts and never leave your browser.

## Project structure

```
Ascii-Animals-extension/
├── manifest.json       # Extension manifest (Manifest V3)
├── newtab.html         # The new tab page markup
├── newtab.css          # Glass UI, layout and theming
├── newtab.js           # Animals, scenes, rendering, interaction, settings
├── theme-init.js       # Sets light/dark before the page paints (no flash)
├── icons/              # Toolbar and store icons (16, 32, 48, 128 px)
├── fonts/              # Geist and Geist Mono (SIL Open Font License)
└── docs/screenshots/   # Images used in this README
```

### How it works

- Each animal is drawn procedurally onto a grid of cells on a `<canvas>`. Every cell is either a solid pixel or an ASCII character, which gives the mixed pixel / text look.
- Each scene's backdrop is drawn once into a buffer (rebuilt on resize, theme change and once a minute for the time of day); only the swaying grass, bubbles and other particles move each frame.
- A second canvas holds the blurred foreground animals (the *Foreground blur* option).
- The frosted-glass surfaces use `backdrop-filter` plus an SVG displacement filter to bend what's behind them.
- Animation runs on `requestAnimationFrame` with frame-rate-independent movement, and respects `prefers-reduced-motion`.

## Development

There's no build step. Edit the files and reload:

1. Load the folder with **Load unpacked** (see [Installation](#installation)).
2. Make your changes to `newtab.html`, `newtab.css` or `newtab.js`.
3. Click ↻ **reload** on the extension's card in `chrome://extensions`, then open a new tab.

You can also open `newtab.html` directly in a browser for quick UI work. Chrome-only features (top sites, default search engine, synced settings) are skipped and settings fall back to `localStorage`.

**Adding a new animal:** add an entry to the `ANIMALS` array in `newtab.js` with an `id` (the plural name), `label`, colour `variants`, default `direction`/`spread`, a `scene` from `SCENES`, a `hint`, a `tapHelp` line for the help dialog, and its `prep`/`sample` functions. For the gestures and the field notes it also needs `help` and `ask` (what a click on it, a drag and a hold do, and how the hint line suggests them), a `goal` (its challenge) and a `rare` palette; the gestures themselves are the optional hooks `onPoke`, `onDragStart`/`onDrag`/`onDragEnd` and `onHoldStart`/`onHold`/`onRelease`, which can lean on the shared behaviours (`ride`, `route`, `orbit`, `seek`, `scare`, `push`…). It shows up in the picker automatically; number keys go to the first ten, and `[` `]` reach the rest.

**Trying a surprise without waiting:** in the page's console, `startSurprise("visit")` (or `"rare"`, `"rain"`, `"wind"`, `"whale"`, `"boat"`, `"bottle"`, `"star"`, `"glow"`) starts one if it can happen in the current scene, and returns `false` if it can't.

## Troubleshooting

<details>
<summary><b>My new tab still shows Google / the old page</b></summary>

Make sure the extension is turned on in `chrome://extensions`. Only one extension can control the new tab page at a time, so disable any other new-tab extension. If Chrome showed a "Change back?" prompt, choose **Keep it**.
</details>

<details>
<summary><b>"Manifest file is missing or unreadable"</b></summary>

You selected the wrong folder. Pick the folder that directly contains `manifest.json`, not its parent folder or the ZIP file itself.
</details>

<details>
<summary><b>The extension disappeared after I restarted Chrome / moved the folder</b></summary>

Unpacked extensions load from their folder on disk. If you moved, renamed or deleted it, load it again from its new location.
</details>

<details>
<summary><b>The search box isn't focused when I open a new tab</b></summary>

That's a Chrome restriction: the address bar always gets focus first. Press `/` or click the search box.
</details>

<details>
<summary><b>Animations feel slow or choppy</b></summary>

Open **Tweaks** and lower *Density*, turn off *Foreground blur*, or raise *Cell size*. Check *Frame rate* under **Power** too: at 30 fps, or on battery with *Battery saver* on, movement is less smooth by design. If your system has *Reduce motion* turned on, animals deliberately move slower.
</details>

<details>
<summary><b>The animals stopped moving</b></summary>

After a few minutes without input the scene pauses to save power ("Paused to save power" at the bottom). Move the mouse or press a key to wake it, or set *Pause when idle* to *never* in **Tweaks → Power**.

If it says "Animation paused", you (or the `P` key) paused it: the button in the top-left corner shows a play icon. Click it, press `P` again or turn off *Pause animation* in **Tweaks → Power**.
</details>

## Contributing

Ideas, bug reports and pull requests are welcome!

1. Fork the repository and create a branch: `git checkout -b my-feature`
2. Make your changes and test them with **Load unpacked**.
3. Commit, push and open a pull request describing what you changed (screenshots help!).

Found a bug or have an idea for a new animal? [Open an issue](https://github.com/Pawan-webdeveloper/Ascii-Animals-extension/issues).

## License

The code is released under the [MIT License](LICENSE).

The bundled fonts, [Geist and Geist Mono](https://vercel.com/font), are © Vercel and licensed under the SIL Open Font License 1.1 — see [`fonts/OFL.txt`](fonts/OFL.txt).

---

<div align="center">

If you enjoy it, consider giving the repo a ⭐ — it helps others find it!

</div>
