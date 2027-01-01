#!/bin/bash
# Publishes the built game (npm run build) to the `live` branch, from which
# installed apps update themselves. Only the page's files travel this way; a
# change under app/ needs new downloads (scripts/downloads.sh).
set -euo pipefail
cd "$(dirname "$0")/.."
[ "${KEEP_MANIFEST:-}" ] || node scripts/manifest.mjs
# The home page goes beside the game for the website; the apps do not fetch it.
site=$PWD/out/live; rm -rf "$site"; cp -r out/build "$site"; cp -r site/home "$site/home"; cp -r site/scan "$site/scan"; mkdir "$site/scan/face"; cp src/face/{build,mesh,link,read}.js "$site/scan/face/"; touch "$site/.nojekyll"
# A new version has a new address, so no browser goes on with an old one.
v=$(cat site/home/home.js site/home/home.css | sha1sum | cut -c1-8); sed -i "s/home\.css\"/home.css?v=$v\"/; s/home\.js\"/home.js?v=$v\"/" "$site/home/index.html"
[ "${ONLY_SITE:-}" ] && exit
export GIT_INDEX_FILE=$PWD/out/live.index
rm -f "$GIT_INDEX_FILE"
git --work-tree="$site" add -f -A .
tree=$(git write-tree)
git fetch -q origin live 2>/dev/null && parent="-p $(git rev-parse FETCH_HEAD)" || parent=
commit=$(git commit-tree "$tree" $parent -m "${1:-Update the game}")
rm -f "$GIT_INDEX_FILE"
git push origin "$commit:refs/heads/live"
