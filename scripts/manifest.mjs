// Lists the built game's files and their hashes in out/build/game.json, with
// a build number that only grows.
import {readFileSync,readdirSync,writeFileSync,rmSync} from 'node:fs'
import {createHash} from 'node:crypto'
const home=new URL('../out/build/',import.meta.url)
rmSync(new URL('game.json',home),{force:true})
// The number goes along as a file of its own: an app that fetched the game
// has every file listed here, but not the list.
const build=Date.now()
writeFileSync(new URL('version.json',home),JSON.stringify({build}))
const files={}
for(const e of readdirSync(home,{recursive:true,withFileTypes:true}))if(e.isFile()){
  const path=(e.parentPath+'/'+e.name).replaceAll('\\','/').split('/out/build/')[1].replace(/^\/+/,'')
  if(!/^\w/.test(path))continue
  files[path]=createHash('sha256').update(readFileSync(new URL(path,home))).digest('hex')
}
writeFileSync(new URL('game.json',home),JSON.stringify({build,news:JSON.parse(readFileSync(new URL('../news.json',import.meta.url))),files}))
console.log(Object.keys(files).length+' files')
