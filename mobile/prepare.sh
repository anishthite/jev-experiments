#!/bin/sh
# Creates the Xcode project in src-tauri/gen/apple and puts Jev's icon in it. Safe to run again.
set -eu
cd "$(dirname "$0")/src-tauri"
[ -d gen/apple ] || cargo tauri ios init --ci
cp -f icons/ios/*.png gen/apple/Assets.xcassets/AppIcon.appiconset/
