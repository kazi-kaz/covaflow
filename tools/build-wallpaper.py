#!/usr/bin/env python3
"""Builds the Wallpaper Engine copy of CovaFlow in wallpaper/ from the main index.html.

The page is the same app; <html data-mode="wallpaper"> switches it to wallpaper behaviour
(pairing-code login, Windows now-playing events, pause when covered, drift back when idle).
Run after changing index.html:  python3 tools/build-wallpaper.py
"""
import json, pathlib, shutil

root = pathlib.Path(__file__).resolve().parent.parent
out = root / "wallpaper"
out.mkdir(exist_ok=True)

html = (root / "index.html").read_text(encoding="utf-8")
assert '<html lang="en">' in html
(out / "index.html").write_text(html.replace('<html lang="en">', '<html lang="en" data-mode="wallpaper">', 1), encoding="utf-8")
shutil.copy(root / "icon-180.png", out / "icon-180.png")

project = {
    "title": "CovaFlow",
    "description": "Cover Flow for your Spotify library and queue. Get a pairing code at https://kazi-kaz.github.io/covaflow/?wallpaper",
    "type": "web",
    "file": "index.html",
    "preview": "preview.jpg",
    "tags": ["Music"],
    "general": {
        "supportsaudioprocessing": False,
        "properties": {
            "pairingcode": {"order": 0, "text": "Spotify pairing code", "type": "textinput", "value": ""},
            "startview": {
                "order": 1, "text": "Start on", "type": "combo", "value": "queue",
                "options": [
                    {"label": "Queue", "value": "queue"},
                    {"label": "Albums", "value": "albums"},
                    {"label": "Playlists", "value": "playlists"},
                ],
            },
            "follow": {"order": 2, "text": "Drift back to what's playing when idle", "type": "bool", "value": True},
            "showchrome": {"order": 3, "text": "Show tabs and player bar", "type": "bool", "value": True},
            "reflections": {"order": 4, "text": "Reflections", "type": "bool", "value": True},
            "topoffset": {"order": 5, "text": "Top offset (for a bar at the top of the screen)", "type": "slider",
                          "value": 0, "min": 0, "max": 150, "step": 2},
        },
    },
}
(out / "project.json").write_text(json.dumps(project, indent=2), encoding="utf-8")
print("wallpaper/ updated")
