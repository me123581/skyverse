#!/bin/bash
# Makes out/downloads/Skyverse-Android.apk from the built game, with the
# tools Ubuntu packages (aapt, zipalign, apksigner, dalvik-exchange and
# libandroid-23-java). KEYSTORE is the file that signs it, KEYPASS its
# password: a phone only takes a new version signed by the same one.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${KEYSTORE:?the signing file}" "${KEYPASS:?its password}"
jar=/usr/lib/android-sdk/platforms/android-23/android.jar work=out/android to=out/downloads/Skyverse-Android.apk
[ -f out/build/game.json ] || node scripts/manifest.mjs
rm -rf "$work"; mkdir -p "$work/classes" "$work/assets" out/downloads
cp -r out/build "$work/assets/game"
cp LICENSE "$work/assets/LICENSE.txt"
mkdir "$work/stubs"
javac -nowarn -source 8 -target 8 -bootclasspath "$jar" -d "$work/stubs" $(find app/android/stubs -name "*.java")
javac -nowarn -source 8 -target 8 -bootclasspath "$jar" -d "$work/classes" -cp "$work/stubs" app/android/src/app/skyverse/game/*.java
dalvik-exchange --dex --min-sdk-version=24 --output="$work/classes.dex" "$work/classes"
aapt package -f -M app/android/AndroidManifest.xml -S app/android/res -A "$work/assets" -I "$jar" -F "$work/raw.apk"
(cd "$work" && aapt add raw.apk classes.dex >/dev/null)
zipalign -f -p 4 "$work/raw.apk" "$work/aligned.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --out "$to" "$work/aligned.apk"
apksigner verify --min-sdk-version 24 --print-certs "$to" | head -2
rm -rf "$work"; rm -f "$to.idsig"
ls -la "$to"
