#!/bin/bash
# Makes Skyverse as an app of its own (app/) for each computer, in
# out/downloads, from the built game (npm run build).
#   scripts/downloads.sh [mac-intel] [mac-apple] [windows] [linux]
# The Mac apps are signed ad hoc, which Apple chips need to run anything at
# all, with rcodesign (https://github.com/indygreg/apple-platform-rs), named
# in RCODESIGN if it is not on the path. An app Apple itself vouches for
# needs a paid developer account.
set -euo pipefail
cd "$(dirname "$0")/.."
ELECTRON=45.8.3 PACKAGER=20.3.1
work=out/downloads/work
[ -f out/build/game.json ] || node scripts/manifest.mjs
rm -rf "$work"; mkdir -p "$work/app/game" "$work/app/out"
cp -r app/main.mjs app/update.mjs app/preload.cjs app/package.json app/icon.png app/icons "$work/app/"
cp -r out/build "$work/app/out/build"
# Shared characters are fetched by the app itself (app/update.mjs).
mkdir "$work/app/shared-characters"
cp shared-characters/README.md "$work/app/shared-characters/"
cp LICENSE "$work/app/LICENSE"
npx esbuild scripts/serve.mjs --bundle --platform=node --format=esm --external:../test/d1.mjs --define:import.meta.main=false --outfile="$work/app/game/serve.mjs" --log-level=error
make() { # download's name, platform, processor
  local name=$1 platform=$2 arch=$3 to="$work/$1/Skyverse"
  npx --yes "@electron/packager@$PACKAGER" "$work/app" Skyverse --platform="$platform" --arch="$arch" --electron-version="$ELECTRON" \
    --icon=app/icon --asar --app-bundle-id=app.skyverse.game --app-category-type=public.app-category.action-games \
    --app-version=1.0.0 --out="$work/$name" --overwrite --quiet
  mkdir -p "$to"
  if [ "$platform" = darwin ]; then
    mv "$work/$name/Skyverse-$platform-$arch/Skyverse.app" "$to/"
    "${RCODESIGN:-rcodesign}" sign "$to/Skyverse.app" > "$work/$name.sign.log" 2>&1
    cp scripts/downloads/mac.txt "$to/READ ME FIRST.txt"
  else
    mv "$work/$name/Skyverse-$platform-$arch"/* "$to/"
    if [ "$platform" = win32 ]; then sed 's/$/\r/' scripts/downloads/windows.txt > "$to/READ ME FIRST.txt"; fi
  fi
  cp LICENSE "$to/Skyverse LICENSE.txt"
  if [ "$platform" != linux ]; then
    rm -f "out/downloads/$name.zip"
    (cd "$work/$name" && zip -qry "../../$name.zip" Skyverse)
  fi
}
for which in ${*:-mac-intel mac-apple windows}; do case $which in
  mac-intel) make Skyverse-Mac-Intel darwin x64;;
  mac-apple) make Skyverse-Mac-Apple-Silicon darwin arm64;;
  windows) make Skyverse-Windows win32 x64;;
  linux) make Skyverse-Linux linux x64;;
esac; done
ls -la out/downloads/*.zip
