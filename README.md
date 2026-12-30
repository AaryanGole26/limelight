<div align="center">

<img src="assets/icon.png" width="88" alt="">

# Limelight

**Lyrics, light and moving covers for the music you already play.**<br>
For Spotify, Apple Music and YouTube Music on Windows 10 and 11 (64-bit).

[![Download for Windows](https://img.shields.io/badge/Download_for_Windows-b06bff?style=for-the-badge&logoColor=white)](https://github.com/AaryanGole26/limelight/releases/latest/download/Limelight-Setup.exe)
[![Latest release](https://img.shields.io/github/v/release/AaryanGole26/limelight?style=for-the-badge&label=Latest&color=ff7a5c)](https://github.com/AaryanGole26/limelight/releases/latest)
[![MIT licence](https://img.shields.io/badge/Licence-MIT-ffcf6b?style=for-the-badge)](LICENSE)

[<img src="docs/pitch.webp" width="820" alt="A dull grey desktop with the words Your desktop is boring. Someone presses play, and the screen becomes a glowing galaxy that lights up the room">](docs/limelight-pitch.mp4)

[Watch it with sound](docs/limelight-pitch.mp4) (30 seconds)

</div>

Every lyric style, moving cover and light in the video is drawn by Limelight itself. The grey desktop, the room, the big titles, the album covers and the music were made for the film.

| | |
|---|---|
| **42 lyric styles** | Every word lights up the moment it is sung. Posters that open into the next line through a letter, words cut out of paper, glass notifications, karaoke lines, constellations, chat bubbles. |
| **18 fonts, any language** | Matching letters for Hindi and eight more Indian scripts, Urdu, Arabic, Hebrew, Thai, Cyrillic, Greek and Vietnamese. Chinese, Japanese and Korean use the fonts of Windows. Right-to-left lines run the right way. |
| **42 cover looks** | Drops of glass over a melted cover, folds of light, fluted glass, cracked glass, letter rain and more, each with its own sliders. Or a turntable, a DJ desk, a television, a koi pond, a galaxy and a set of visualisers, all moving with the music. |
| **A light round your screen** | 13 ways to move, in the album's colours or your own from two colour wheels. |
| **Where you want it** | On the desktop behind your apps, as the screensaver, over your apps, or on a TV. |

## Run it
Run `Limelight Setup` and follow it. It installs for your account only, so it doesn't ask for an administrator, and running a newer one updates Limelight and keeps your settings. To remove it, use **Settings → Apps** in Windows. Windows may warn that the app is from an unknown publisher, because it isn't signed.

Prefer no installer? Unzip the folder anywhere, open it and run `Limelight.exe`.
Play a song in Spotify, Apple Music (the Microsoft Store app) or YouTube Music (installed from the browser, a desktop app, or a tab). No sign-in is needed: Limelight reads what the player tells Windows. With several playing, the one that started last is shown. Switch players off under **Settings → Players**. Music sites in a browser tab work too; ordinary videos are skipped unless **YouTube videos** is on. To tell them apart, Limelight reads browser window titles on this PC. They are not sent anywhere.

- **Ctrl + Alt + L** hides or shows everything.
- **Settings → Where it shows**: on the desktop behind your apps, as a screensaver, over your apps, or any mix of these.
- **Desktop** has its own play and skip buttons above the taskbar. The **Aa** button changes the lyric style (in the players a right-click goes back one), and the wheel button opens colour wheels for the light. **Over apps** adds a floating player that you can drag and resize; double-click it for full screen.
- The screensaver closes at the first mouse movement or key.
- The moving cover sits behind your desktop icons while a song is open. Turn it off under **Cover**, or from the tray.
- **Side controls** sit at the left edge of the desktop, the full-screen player and the screensaver (with its buttons on): skip and play, a tall volume slider for the PC, a Bluetooth button that lists where the sound can go, a cup that keeps the screen on, and shrink. Tap the slider's picture to mute. **Settings → Side controls** moves them to the right or hides them.
- **Lyrics** has 42 styles and 18 fonts, and can be set in all capitals. Three fonts come with a finish that works in any style and any script: **LED board**, **Ink bleed** and **Worn print**. They bring their own colours until **Original colours** is switched off.
- **Settings → Clock and glass** sets the clock's font, look (glass, plain, outline or colour), size, thickness, place and hours, and how strongly the glass of the cards and buttons bends, frosts and whitens.
- **Light** has two colour wheels. They start with the album's colours; touch one to make them yours.
- **Cover** has 42 looks. Twenty-five are flat, and all but the original have their own sliders: dot and lamp size, mosaic mix, number of flutes, refraction, blur, shape, colours and so on. They include **Fluted glass**, **Glass bricks**, **Lenses** and **Cracked glass**, which really bend the picture, and **Dither**, **Duotone**, **Heat map**, **Letter rain**, **Marble**, **Kaleidoscope** and **Ember**. In the full-screen player the slider button opens the same controls. **Album page** fills the screen with the album's colour, with the cover on the left and the lyrics scrolling on the right. The rest are scenes: a **Television** that plays the cover on its tube, a **Turntable**, a **DJ desk** that mixes the next song in on its other deck, a **Cassette**, a **Heartbeat** that spikes on every beat, **Horizon**, a landscape drawn from the music, **Warp**, a flight at full speed past a glowing black hole, **Galaxy**, a black hole that bends the light of the disc around it, a **Koi pond** that follows the time of day, **Contour** lines, and the visualisers **Halo**, **Ring**, **Bars**, **Equaliser**, **Waves** and **Hills**. Scenes react to pausing, jumping and new songs. If the graphics card can't draw 3D, the flat cover is shown instead.
- **Click the cover** to fold it up to a small one on black, and click that to open it again. In the pond, click the water for ripples and a lily pad to make it bloom. In the players, the size button can also hide the cover, which leaves the words and the light.
- **Light** has thirteen ways to move: Rush, Beat, Spectrum, Ribbon, Chase, Neon, Stage, Fire, Aurora, Sparkle, Runway, Breathe and Still.
- **Settings → Project to another screen** sends the full-screen player to a TV, projector or second monitor (see below).
- Click the small cover (bottom left) for the full-screen player. Esc closes it; the arrow keys jump 15 seconds.
- Closing the window leaves Limelight in the tray. Right-click the tray icon to quit.
- "Try the demo" plays a pretend song, so you can test it without a player.

## Project to another screen
1. **HDMI, DisplayPort or USB-C:** plug it in. If the screen only mirrors your PC, press **Extend to a plugged-in screen**.
2. **Wireless:** press **Find a wireless screen** and pick it in the Windows Cast panel. This works with Miracast screens. Chromecast and AirPlay use other systems and won't be listed.
3. The screen then appears in the list with a **Project** button. **Stop**, Esc on that screen, the tray menu, or unplugging it ends it.

Turn on **Project as soon as a screen connects** to skip step 3.

## Change it
Needs Node.js 22.12 or newer.

    npm install
    npm start          (or: npm run demo)
    npm test
    npm run build      (writes dist/Limelight-win32-x64)

To make the setup file as well, install [NSIS](https://nsis.sourceforge.io) and run `npm run installer` after `npm run build`. It lands in `dist`.

The Microsoft Store package is made by `npm run store`; see [tools/store](tools/store/README.md).

| Part | File |
|---|---|
| Players: recognising and choosing | `core/players.js`, `core/tabs.js` |
| Pausing the Windows screensaver | `core/winsaver.js` |
| Making sure desktop button presses arrive | `core/press.js` |
| Reading the song from Windows | `core/players-worker.js` |
| Finding lyrics and timing words | `core/lyrics.js` |
| Album colours | `core/palette.js` |
| Desktop only and screensaver | `core/desktop.js`, `core/saver.js` |
| Beat detection | `ui/audio/beat-worklet.js` |
| Lyric styles | `ui/shared/styles.js`, `ui/shared/styles-more.js` |
| Edge glow | `ui/shared/glow.js` |
| Emoji beside words | `ui/shared/icons.js` |
| Real places and their maps | `tools/data/places.txt`, `ui/shared/map.js`, `core/tiles.js` |
| Moving cover and its flat looks | `ui/shared/motion.js` |
| 3D scenes | `ui/shared/scenes.js`, `ui/shared/scenes-more.js` |
| The small cover that opens with a click | `ui/shared/poster.js`, `ui/shared/poster.css` |
| Switching between flat looks and scenes | `ui/shared/art.js` |
| Placing the cover behind the icons | `core/wallpaper.js` |
| Sharper covers | `core/cover.js` |
| Song buttons and quick switches | `ui/shared/hud.js`, `ui/dock/` |
| Side controls, volume and sound output | `ui/shared/side.js`, `core/output.js`, `core/output.ps1` |
| Liquid glass | `ui/shared/glass.js`, `ui/shared/glass.css` |
| Jumping within a song | `core/remote.js`, `core/control.ps1` |
| Full-screen and floating player | `ui/player/` |
| Control panel | `ui/panel/` |

## What leaves your PC
Song title, artist, album and length go to lrclib.net to find lyrics, and artist and album go to Apple's public music search, and then Deezer's if needed, to find a large cover. When the Route style shows a real place, OpenFreeMap is asked for that map area; map pieces are kept on this PC. Sound is analysed on your PC and never saved. The full [privacy policy](PRIVACY.md) lists everything.

## Files it keeps
Settings, saved lyrics, covers and the log are in `%APPDATA%\limelight`.

## Credits
Lyrics from LRCLIB. Built with Electron, windows-smtc-monitor, koffi, three.js and Phosphor Icons (MIT), and MapLibre GL JS (BSD). Maps: OpenFreeMap © OpenMapTiles, data from OpenStreetMap. City positions: GeoNames (CC BY 4.0). Fonts are under the SIL Open Font License, except Yellowtail (Apache 2.0); the licences are in `assets/fonts`.

MIT licence. Everything it is built with is listed in [THIRD-PARTY.md](THIRD-PARTY.md).

Limelight by Aaryan Gole (Snib.bits). It is not connected to Spotify, Apple or Google.
