#!/usr/bin/env bash
# Derive the small emblem and installable-app icons from the original LUMIRAD logo.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

if ! command -v magick >/dev/null; then
  exec nix --extra-experimental-features 'nix-command flakes' shell --inputs-from . nixpkgs#imagemagick \
    --command bash "$0" "$@"
fi

mkdir -p public/icons
logo=src/assets/branding/logo.jpeg
# Crop the emblem only (no wordmark) to make the small icons legible.
magick "$logo" -crop 700x700+235+100 +repage -resize 192x192 -strip public/icons/icon-192.png
magick "$logo" -crop 700x700+235+100 +repage -resize 512x512 -strip public/icons/icon-512.png
# Extra padding keeps the emblem inside the maskable icon's safe area.
magick "$logo" -crop 700x700+235+100 +repage -resize 384x384 -background "#0a192b" -gravity center -extent 512x512 -strip public/icons/maskable-512.png
magick public/icons/maskable-512.png -resize 180x180 -strip public/icons/apple-touch-icon.png
cp public/icons/icon-192.png src/assets/branding/logo-mark.png
