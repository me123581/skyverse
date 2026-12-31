#!/bin/bash
# Makes the three downloads in out/downloads from the built game (npm run
# build), each with its own copy of Node inside, so players install nothing.
set -euo pipefail
cd "$(dirname "$0")/.."
NODE=${NODE_RELEASE:-$(curl -fsS https://nodejs.org/dist/index.json | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).find(v=>v.version.startsWith('v24.')).version))")}
work=out/downloads/work
rm -rf out/downloads && mkdir -p "$work/get"
curl -fsS "https://nodejs.org/dist/$NODE/SHASUMS256.txt" -o "$work/get/sums"
npx esbuild scripts/play.mjs --bundle --platform=node --format=esm --external:../test/d1.mjs --define:import.meta.main=false --outfile="$work/play.mjs" --log-level=error
make() { # name, node's file, the program inside it
  local name=$1 file=$2 program=$3 to="$work/$1/Skyverse"
  curl -fsS "https://nodejs.org/dist/$NODE/$file" -o "$work/get/$file"
  (cd "$work/get" && grep " $file\$" sums | sha256sum -c --quiet)
  mkdir -p "$to/game" "$to/runtime" "$to/out" "$work/get/$name"
  if [[ $file == *.zip ]]; then unzip -q "$work/get/$file" -d "$work/get/$name"; else tar -xzf "$work/get/$file" -C "$work/get/$name"; fi
  cp "$work/get/$name"/*/"$program" "$to/runtime/"
  cp "$work/get/$name"/*/LICENSE "$to/runtime/NODE-LICENSE.txt"
  cp "$work/play.mjs" "$to/game/"; cp -r out/build "$to/out/build"; cp LICENSE "$to/LICENSE.txt"
  if [[ $name == *Windows* ]]; then
    printf '@echo off\r\ntitle Skyverse\r\ncd /d "%%~dp0"\r\nruntime\\node.exe game\\play.mjs\r\npause\r\n' > "$to/Play Skyverse.bat"
    sed 's/$/\r/' scripts/downloads/windows.txt > "$to/READ ME FIRST.txt"
  else
    printf '#!/bin/bash\ncd "$(dirname "$0")"\nexec ./runtime/node game/play.mjs\n' > "$to/Play Skyverse.command"
    chmod +x "$to/Play Skyverse.command" "$to/runtime/node"
    cp scripts/downloads/mac.txt "$to/READ ME FIRST.txt"
  fi
  (cd "$work/$name" && zip -qr "../../$name.zip" Skyverse)
}
make Skyverse-Mac-Intel "node-$NODE-darwin-x64.tar.gz" bin/node
make Skyverse-Mac-Apple-Silicon "node-$NODE-darwin-arm64.tar.gz" bin/node
make Skyverse-Windows "node-$NODE-win-x64.zip" node.exe
ls -la out/downloads/*.zip
