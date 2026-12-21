#!/bin/sh
# Creates the Xcode project in src-tauri/gen/apple for one app, and puts its icon in it. Safe to run again.
# Usage: prepare.sh [menu|blackjack|poker|chess|craps]. The default, menu, is the app with all four games.
set -eu
cd "$(dirname "$0")/src-tauri"
app=${1:-menu}

if [ "$app" = menu ]; then
  config='{}'
elif [ -f "../games/$app.json" ]; then
  config=$(cat "../games/$app.json")
else
  echo "There is no app called $app. Choose menu or one of: $(cd ../games && ls *.json | sed 's/\.json$//' | xargs)" >&2
  exit 1
fi

# Tauri merges tauri.ios.conf.json over tauri.conf.json. The Xcode project holds the app's name and ID, so
# start it again when the app changes. Cargo does not notice a new config file, so touch build.rs too:
# without that, the new app could open the previous game.
if [ "$config" != "$(cat tauri.ios.conf.json 2>/dev/null)" ]; then
  rm -rf gen/apple
  printf '%s\n' "$config" > tauri.ios.conf.json
  touch build.rs
fi
[ -d gen/apple ] || cargo tauri ios init --ci

icons=gen/apple/Assets.xcassets/AppIcon.appiconset
cp -f icons/ios/*.png "$icons/"
if [ "$app" != menu ]; then
  for icon in icons/ios/*.png; do
    size=$(sips -g pixelWidth "$icon" | awk '/pixelWidth/ { print $2 }')
    sips -z "$size" "$size" "../games/$app.png" --out "$icons/$(basename "$icon")" >/dev/null
  done
fi
