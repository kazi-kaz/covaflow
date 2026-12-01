# CovaFlow

Cover Flow for your Spotify library, as a home-screen web app. Browse your saved albums, playlists and queue as angled covers. Tap the centre cover to flip it over to its tracklist, then play a song, or Play / Shuffle the whole thing. It remote-controls the Spotify app, so the Spotify app does the actual playing.

## One-time setup

1. **Spotify app** (developer.spotify.com → Dashboard → Create app)
   - Redirect URI: `https://kazi-kaz.github.io/covaflow/` (exactly, with the trailing slash)
   - APIs: **Web API**
   - Copy the **Client ID** from the app's Settings
   - The account that owns the app needs Spotify Premium (required for developer apps since February 2026, and for playback control)
2. **GitHub Pages**: push this folder to `kazi-kaz/covaflow`, then go to Settings → Pages → Deploy from a branch → `main` / root.
3. **On the iPhone**: open `https://kazi-kaz.github.io/covaflow/` in Safari → Share → **Add to Home Screen**. Open it from the home screen, paste the Client ID, and log in. Do the login inside the home-screen app, because it keeps its own storage separate from Safari.

## Using it

- Swipe or drag to browse; tap a side cover to bring it to the centre
- Tap the centre cover to flip it; tap a song to play from there; Play / Shuffle for the whole album or playlist
- **Double-tap a song** (a Queue cover, or a song in one of your playlists) to flip to its whole album. The ‹ arrow goes back to the playlist.
- Queue tab: now playing in the middle, up next on the right, and the songs before it in the album / playlist / Liked Songs order on the left (tap one to play from there). For playlists Spotify won't share (made by someone else), the left side shows what you've played or skipped since opening CovaFlow instead. Tap an upcoming track to skip ahead to it.
- Built for landscape: turn the phone sideways for big covers and a two-column flip side (portrait still works)
- Sort (top right) cycles Recent → Title → Artist
- Sliders icon (top right): reflections on/off, log out, change Client ID

## Limits (Spotify's, not the app's)

- Spotify only lets developer apps read the songs in **playlists you made** (or collaborative ones). For other playlists, Play and Shuffle still work, but the flip side can't list the songs.
- Spotify's queue API returns about 20 upcoming tracks.
- If Spotify has been idle for a while, iOS may unload it. CovaFlow will ask you to open Spotify and play something, then it can take over again.

## Wallpaper Engine (Windows)

The `wallpaper/` folder is the same app set up as a Wallpaper Engine web wallpaper, for the PC that Spotify plays on.

1. **Get a pairing code**: on that PC, open `https://kazi-kaz.github.io/covaflow/?wallpaper` in your browser, log in with Spotify, and copy the code it shows. The wallpaper gets its own login, so your phone's login isn't affected.
2. **Install the wallpaper**: copy the `wallpaper` folder to `…\steamapps\common\wallpaper_engine\projects\myprojects\covaflow`, then restart Wallpaper Engine. CovaFlow appears in your installed wallpapers.
3. **Paste the code**: select CovaFlow in Wallpaper Engine and paste the code into **Spotify pairing code** on the right.
4. Make sure **Media integration** is on in Wallpaper Engine's settings (General tab). That's how it knows instantly when the song changes, without constantly asking Spotify.

How it behaves as a wallpaper:

- Controls play on the Spotify desktop app on the same PC
- Now playing comes from Windows, so song changes show up instantly; it only checks in with Spotify when something changes (plus every 30 seconds)
- It stops completely while a game or fullscreen app covers the desktop
- Leave it alone for about 45 seconds and it flips back and glides to whatever's playing (turn off with *Drift back to what's playing when idle*)
- Click and drag on an empty bit of desktop to browse; hiding desktop icons (Wallpaper Engine has a hotkey for this) makes it easier
- Settings: start view (Queue / Albums / Playlists), hide the tabs and player bar for a clean look, reflections on/off, and a top offset to clear a bar at the top of the screen

After changing `index.html`, run `python3 tools/build-wallpaper.py` to refresh `wallpaper/`.

## Spotify desktop (Spicetify)

Coverflow also runs right inside the Spotify desktop app, with no developer account or Client ID needed. It installs as a Spicetify extension and works alongside whatever theme you already use.

**Before you start:** install Spotify from spotify.com/download (the Microsoft Store version can't be modded), then open it once and log in.

**Windows:** open PowerShell normally (not as administrator) and paste:

```powershell
iwr -useb https://raw.githubusercontent.com/kazi-kaz/covaflow/main/spicetify/install.ps1 | iex
```

**macOS / Linux:** open a terminal and paste:

```sh
curl -fsSL https://raw.githubusercontent.com/kazi-kaz/covaflow/main/spicetify/install.sh | sh
```

If Spicetify isn't installed yet, the script offers to install it first. Spotify restarts when it's done. Open Coverflow with the cover-flow button in the top bar or **Ctrl+Shift+F**. Run the same command again to update. After a Spotify update, if Coverflow disappears, run `spicetify backup apply`.

**Uninstall:** Windows: `$env:LCF_UNINSTALL=1; iwr -useb https://raw.githubusercontent.com/kazi-kaz/covaflow/main/spicetify/install.ps1 | iex` · macOS / Linux: `curl -fsSL https://raw.githubusercontent.com/kazi-kaz/covaflow/main/spicetify/install.sh | sh -s -- --uninstall`

**Keys:** ← → browse · ↑ ↓ browse (or pick a song when flipped) · Page Up/Down jump 10 · Home/End · type to jump to a title · Enter flip / play · double-click a Queue cover to queue that song · Order button (Queue): group songs by artist, then Play this order to make Spotify play them that way · Space play-pause · F11 full screen · Esc back / close · right-click a song for its album
