// Lists the built game's files and their hashes in out/build/game.json, with
// a build number that only grows.
import {readFileSync,readdirSync,writeFileSync,rmSync} from 'node:fs'
import {createHash} from 'node:crypto'
const home=new URL('../out/build/',import.meta.url)
rmSync(new URL('game.json',home),{force:true})
// The page carries the number itself: inside an app only the game's own files
// are served, and not this list, so the page could not ask for it.
const build=Date.now(),page=new URL('index.html',home)
const html=readFileSync(page,'utf8').replace(/<meta name="build"[^>]*>/,'').replace("'website/home/'","'home/'").replace(/<!--source-->[^]*?<!--\/source-->\n?/,'').replace('<head>','<head><meta name="build" content="'+build+'">')
if(!html.includes('name="build"'))throw new Error('The page has no head')
writeFileSync(page,html)
const files={}
for(const e of readdirSync(home,{recursive:true,withFileTypes:true}))if(e.isFile()){
  const path=(e.parentPath+'/'+e.name).replaceAll('\\','/').split('/out/build/')[1].replace(/^\/+/,'')
  if(!/^\w/.test(path))continue
  files[path]=createHash('sha256').update(readFileSync(new URL(path,home))).digest('hex')
}
writeFileSync(new URL('game.json',home),JSON.stringify({build,news:JSON.parse(readFileSync(new URL('../news.json',import.meta.url))),files}))
console.log(Object.keys(files).length+' files')
