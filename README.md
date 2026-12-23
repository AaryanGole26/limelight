# Limelight

Word-by-word lyrics over your screen and a glow around its edge, for the Spotify desktop app on Windows 10 and 11 (64-bit).

## Run it
Unzip the folder anywhere, open it and run `Limelight.exe`. Windows may warn that the app is from an unknown publisher, because it isn't signed.
Play a song in the Spotify desktop app. The web player isn't supported.

- **Ctrl + Alt + L** hides or shows everything.
- **App → Show on** chooses where it appears: on the desktop behind your apps, as a screensaver, or over all apps.
- Closing the window leaves Limelight in the tray. Right-click the tray icon to quit.
- "Try the demo" plays a pretend song, so you can test it without Spotify.

## Change it
Needs Node.js 22.12 or newer.

    npm install
    npm start          (or: npm run demo)
    npm test
    npm run build      (writes dist/Limelight-win32-x64)

| Part | File |
|---|---|
| Reading Spotify from Windows | `core/spotify-worker.js` |
| Finding lyrics and timing words | `core/lyrics.js` |
| Album colours | `core/palette.js` |
| Desktop only and screensaver | `core/desktop.js`, `core/saver.js` |
| Beat detection | `ui/audio/beat-worklet.js` |
| Lyric styles | `ui/shared/styles.js` |
| Edge glow | `ui/shared/glow.js` |
| Cover looks | `ui/shared/cover.js` |
| Control panel | `ui/panel/` |

## What leaves your PC
Song title, artist, album and length go to lrclib.net to find lyrics. Sound is analysed on your PC and never saved.

## Files it keeps
Settings, saved lyrics and the log are in `%APPDATA%\limelight`.

## Credits
Lyrics from LRCLIB. Built with Electron, windows-smtc-monitor and koffi (MIT). Fonts are under the SIL Open Font License; the licences are in `assets/fonts`.
