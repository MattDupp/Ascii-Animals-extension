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
- 🖱️ **A different game for every animal** — click empty space to plant flowers for the butterflies, feed the koi, toss the frogs a fly, call a turtle up close, send a hummingbird into a dive… Some animals also shy away from your cursor.
- 🔍 **Glass search bar** — search with your default search engine or type a web address and press Enter.
- ⭐ **Shortcuts** — your most visited sites, or a list of up to 8 sites you pick yourself, appear under the search bar, on two rows when they need the room.
- 🌗 **Light and dark** — follows your system appearance (macOS, Windows), or pick one. In light mode the animals keep their real colours and cast a soft shadow on paper.
- 🔋 **Battery friendly** — caps the frame rate at 60 fps (laptop screens often refresh at 120 Hz), drops to 30 fps on battery, and pauses after a few idle minutes.
- 👋 **Greeting and clock** — a time-of-day greeting with your name, plus date and time (12 h or 24 h).
- 🎛️ **Tweaks panel** — adjust speed, density, direction, size, cell size, ASCII trails, foreground blur and more.
- 🎲 **Random animal mode** — a different animal on every new tab, never the same one twice in a row.
- ☁️ **Synced settings** — your choices follow you across Chrome on every device signed in to the same profile.
- ⌨️ **Keyboard friendly** — shortcuts for everything, on any keyboard layout; press `?` to see them all. `Space` plays with the animals like a click.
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

*Screenshots were taken before version 1.3, which added scenes, time of day and four new animals.*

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

Click empty space to play (the table above says what each animal does), or press **Space** or **Enter** while nothing is focused: it acts at the pointer, or at a random spot. The **?** dialog lists every animal's game.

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
| `Space` or `Enter` | Play with the animals, like a click (when nothing is focused) |
| `/` | Focus the search box |
| `Enter` | Search / open the typed address |
| `⌘`/`Ctrl` + `Enter` | Search / open it in a new tab |
| `P` | Pause or resume the animation |
| `T` | Open or close Tweaks |
| `?` | Show shortcuts and tips |
| `Esc` | Close the help, then Tweaks, then any message; clear the search box |
| `⌘`/`Ctrl` + `Z` | Undo a Tweaks reset while its message is showing |
| `Home` `End` | First / last animal, while the picker has focus |

## Tweaks (settings)

Click **Tweaks** in the top-right corner (or press `T`) to open the settings panel. Changes apply instantly and are saved with Chrome sync. On a window too narrow to show both, the page slides over so the panel doesn't cover the search bar.

- **Double-click a slider** (or its value) to put it back to its default; the small tick on the track marks that default. `Backspace` does the same while the slider has focus.
- **Reset** restores the defaults for everything except the **You** section, your animal, Random animal and the pause. It offers **Undo** for a few seconds: the message waits while you point at it, and `⌘`/`Ctrl` + `Z` works too.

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
| | Click reach | How far a click reaches: which crabs dig in, how far koi notice food, how wide the minnows' ball pulls. |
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
| `storage` | Saves your Tweaks settings and syncs them across your devices. |
| `search` | Sends searches to **your** default search engine instead of a hard-coded one. |
| `topSites` | Shows your most visited sites as shortcuts. |
| `favicon` | Shows the little icons next to those shortcuts. |

## Privacy

- **No tracking, no analytics, no ads.**
- **No network requests.** The fonts and all code ship inside the extension.
- Settings are stored with `chrome.storage.sync`, which lives in your own Google account. Nothing is sent anywhere else.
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

**Adding a new animal:** add an entry to the `ANIMALS` array in `newtab.js` with an `id` (the plural name), `label`, colour `variants`, default `direction`/`spread`, a `scene` from `SCENES`, a `hint`, a `tapHelp` line for the help dialog, and its `prep`/`sample` functions. It shows up in the picker automatically; number keys go to the first ten, and `[` `]` reach the rest.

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
