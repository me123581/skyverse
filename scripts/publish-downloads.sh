#!/bin/bash
# Puts the installers in out/downloads on the website: on a branch of their
# own, `downloads`, which only ever holds the newest ones. GitHub takes no file
# over 100 MB there, so larger ones go in parts; the home page joins them and
# checks the whole against the sum in list.json.
#   bash scripts/publish-downloads.sh 1.7
set -euo pipefail
cd "$(dirname "$0")/.."
version=$1; to=$PWD/out/files; rm -rf "$to"; mkdir -p "$to/$version"
node --input-type=module - "$version" "$to" <<'N'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
const [version,to]=process.argv.slice(2),files={},part=45e6
for(const name of ['Skyverse-Mac-Apple-Silicon.dmg','Skyverse-Mac-Intel.dmg','Skyverse-Setup.exe','Skyverse-Android.apk']){
  const all=readFileSync('out/downloads/'+name),parts=[]
  for(let at=0;at<all.length;at+=part){const as=version+'/'+name+(all.length>part?'.'+parts.length:'');writeFileSync(to+'/'+as,all.subarray(at,at+part));parts.push(as)}
  files[name]={size:all.length,sha256:createHash('sha256').update(all).digest('hex'),parts}
}
writeFileSync(to+'/list.json',JSON.stringify({version,files},null,1))
N
export GIT_INDEX_FILE=$PWD/out/files.index; rm -f "$GIT_INDEX_FILE"
git --work-tree="$to" add -A -f "$to"
commit=$(git commit-tree "$(git write-tree)" -m "Skyverse $version installers

${TRAILER:-}")
git push --force origin "$commit:refs/heads/downloads"
