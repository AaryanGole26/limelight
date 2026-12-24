# Limelight

Moving album art, word-by-word lyrics and a light around the edge of your screen, for Spotify, Apple Music and YouTube Music on Windows 10 and 11 (64-bit).

![The Television scene with lyrics](docs/television.png)
![The floating player](docs/floating-player.png)

## Run it
Run `Limelight Setup` and follow it. It installs for your account only, so it doesn't ask for an administrator, and running a newer one updates Limelight and keeps your settings. To remove it, use **Settings → Apps** in Windows. Windows may warn that the app is from an unknown publisher, because it isn't signed.

Prefer no installer? Unzip the folder anywhere, open it and run `Limelight.exe`.
Play a song in Spotify, Apple Music (the Microsoft Store app) or YouTube Music (installed from the browser, a desktop app, or a tab). No sign-in is needed: Limelight reads what the player tells Windows. With several playing, the one that started last is shown. Switch players off under **Settings → Players**. Music sites in a browser tab work too; ordinary videos are skipped unless **YouTube videos** is on. To tell them apart, Limelight reads browser window titles on this PC. They are not sent anywhere.

- **Ctrl + Alt + L** hides or shows everything.
- **Settings → Where it shows**: on the desktop behind your apps, as a screensaver, over your apps, or any mix of these.
- **Desktop** has its own play and skip buttons above the taskbar. **Over apps** adds a floating player that you can drag and resize; double-click it for full screen.
- The screensaver closes at the first mouse movement or key.
- The moving cover sits behind your desktop icons while a song is open. Turn it off under **Cover**, or from the tray.
- **Cover** has fifteen looks. Six are flat (original, halftone, letters, mosaic, lamps, stitches). **Album page** fills the screen with the album's colour, with the cover on the left and the lyrics scrolling on the right. Eight are 3D scenes: a **Television** that plays the cover on its tube, a **Turntable**, a **DJ desk** that mixes the next song in on its other deck, a **Cassette**, a **Halo** of sound bars round the cover, **Bars** in a row beside it, a **Heartbeat** that spikes on every beat, and **Horizon**, a landscape drawn from the music. Scenes react to pausing, jumping and new songs: the turntable's arm parks itself, the television shows a paused tape, the cassette turns over. If the graphics card can't draw 3D, the flat cover is shown instead.
- **Light** has thirteen ways to move: Rush, Beat, Spectrum, Chase, Neon, Stage, Fire, Aurora, Sparkle, Runway, Breathe, Drift and Still.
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
| Lyric styles | `ui/shared/styles.js` |
| Edge glow | `ui/shared/glow.js` |
| Emoji beside words | `ui/shared/icons.js` |
| Real places and their maps | `tools/data/places.txt`, `ui/shared/map.js`, `core/tiles.js` |
| Moving cover and its flat looks | `ui/shared/motion.js` |
| 3D scenes | `ui/shared/scenes.js` |
| Switching between flat looks and scenes | `ui/shared/art.js` |
| Placing the cover behind the icons | `core/wallpaper.js` |
| Sharper covers | `core/cover.js` |
| Song buttons and quick switches | `ui/shared/hud.js`, `ui/dock/` |
| Jumping within a song | `core/remote.js`, `core/control.ps1` |
| Full-screen and floating player | `ui/player/` |
| Control panel | `ui/panel/` |

## What leaves your PC
Song title, artist, album and length go to lrclib.net to find lyrics, and artist and album go to Apple's public music search, and then Deezer's if needed, to find a large cover. When the Route style shows a real place, OpenFreeMap is asked for that map area; map pieces are kept on this PC. Sound is analysed on your PC and never saved.

## Files it keeps
Settings, saved lyrics, covers and the log are in `%APPDATA%\limelight`.

## Credits
Lyrics from LRCLIB. Built with Electron, windows-smtc-monitor, koffi, three.js and Phosphor Icons (MIT), and MapLibre GL JS (BSD). Maps: OpenFreeMap © OpenMapTiles, data from OpenStreetMap. City positions: GeoNames (CC BY 4.0). Fonts are under the SIL Open Font License; the licences are in `assets/fonts`.

MIT licence. Everything it is built with is listed in [THIRD-PARTY.md](THIRD-PARTY.md).

Limelight by Aaryan Gole (Snib.bits). It is not connected to Spotify, Apple or Google.
