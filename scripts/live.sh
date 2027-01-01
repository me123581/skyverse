#!/bin/bash
# Publishes the built game (npm run build) to the `live` branch, from which
# installed apps update themselves. Only the page's files travel this way; a
# change under app/ needs new downloads (scripts/downloads.sh).
set -euo pipefail
cd "$(dirname "$0")/.."
[ "${KEEP_MANIFEST:-}" ] || node scripts/manifest.mjs
export GIT_INDEX_FILE=$PWD/out/live.index
rm -f "$GIT_INDEX_FILE"
touch out/build/.nojekyll
git --work-tree=out/build add -f -A .
tree=$(git write-tree)
git fetch -q origin live 2>/dev/null && parent="-p $(git rev-parse FETCH_HEAD)" || parent=
commit=$(git commit-tree "$tree" $parent -m "${1:-Update the game}")
rm -f "$GIT_INDEX_FILE"
git push origin "$commit:refs/heads/live"
