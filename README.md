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
- Queue tab: recently played on the left, now playing in the middle, up next on the right. Tap an upcoming track to skip ahead to it.
- Built for landscape: turn the phone sideways for big covers and a two-column flip side (portrait still works)
- Sort (top right) cycles Recent → Title → Artist
- Sliders icon (top right): reflections on/off, log out, change Client ID

## Limits (Spotify's, not the app's)

- Spotify only lets developer apps read the songs in **playlists you made** (or collaborative ones). For other playlists, Play and Shuffle still work, but the flip side can't list the songs.
- Spotify's queue API returns about 20 upcoming tracks.
- If Spotify has been idle for a while, iOS may unload it. CovaFlow will ask you to open Spotify and play something, then it can take over again.
