#!/bin/sh
# Liquid Coverflow for Spotify (Spicetify) - macOS / Linux installer
#
#   Install:    curl -fsSL https://raw.githubusercontent.com/kazi-kaz/covaflow/main/spicetify/install.sh | sh
#   Uninstall:  curl -fsSL https://raw.githubusercontent.com/kazi-kaz/covaflow/main/spicetify/install.sh | sh -s -- --uninstall
set -e

NAME="liquid-coverflow.js"
URL="https://raw.githubusercontent.com/kazi-kaz/covaflow/main/spicetify/liquid-coverflow.js"

say()  { printf '%s\n' "$*"; }
fail() { printf '\n\033[31m%s\033[0m\n' "$*" >&2; exit 1; }

say ""
say "Liquid Coverflow for Spotify"

[ "$(id -u)" = "0" ] && fail "Please run this as your normal user, not with sudo."

find_spicetify() {
  if command -v spicetify >/dev/null 2>&1; then command -v spicetify; return; fi
  for p in "$HOME/.spicetify/spicetify" "$HOME/.local/bin/spicetify"; do
    [ -x "$p" ] && { echo "$p"; return; }
  done
}

SP="$(find_spicetify)"
if [ -z "$SP" ]; then
  say "Spicetify (the tool that lets Spotify load mods) isn't installed."
  printf "Install it now? [Y/n] "
  read -r ans </dev/tty || ans=y
  case "$ans" in [Nn]*) fail "Cancelled. Spicetify is needed: https://spicetify.app" ;; esac
  curl -fsSL https://raw.githubusercontent.com/spicetify/cli/main/install.sh | sh
  SP="$(find_spicetify)"
  [ -z "$SP" ] && fail "Spicetify didn't install. Try again, or install it from https://spicetify.app"
fi

USERDATA="$("$SP" path userdata 2>/dev/null | tail -n 1 || true)"
[ -d "$USERDATA" ] || USERDATA="$HOME/.config/spicetify"
EXT="$USERDATA/Extensions"
mkdir -p "$EXT"

apply() {
  if ! "$SP" apply; then
    say "First time setup: backing up Spotify, then applying..."
    "$SP" backup apply || fail "Spicetify couldn't apply. Make sure Spotify is installed and has been opened once.
On Linux, Spotify's folder must be writable: see https://spicetify.app/docs/advanced-usage/installation"
  fi
}

if [ "$1" = "--uninstall" ]; then
  "$SP" config extensions "$NAME-" >/dev/null
  rm -f "$EXT/$NAME"
  apply
  say ""
  say "Liquid Coverflow removed."
  exit 0
fi

say "Downloading Coverflow..."
curl -fsSL "$URL" -o "$EXT/$NAME"

say "Turning it on in Spicetify..."
"$SP" config extensions "$NAME" >/dev/null
apply

say ""
say "Done! Spotify will restart."
say "Open Coverflow with the cover-flow button in Spotify's top bar, or press Ctrl+Shift+F."
say "Run the same command again any time to update."
