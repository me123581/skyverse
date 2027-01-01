// Keeps an installed game up to date from the owner's public repository:
// characters from its shared-characters folder, and the game itself from its
// `live` branch (scripts/live.sh). Everything is checked against the hash
// GitHub or the manifest gives before it is used, and without a connection
// the app plays what it already has.
import {createHash} from 'node:crypto'
import {mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises'
import {dirname,join} from 'node:path'

const repo='me123581/skyverse'
const api='https://api.github.com/repos/'+repo,raw='https://raw.githubusercontent.com/'+repo
const LARGEST=40e6,MOST=40
export const blob=data=>createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex')
export const sum=data=>createHash('sha256').update(data).digest('hex')
// As in the game (src/place.js): film and comic characters are not handed out.
const theirs=/spider.?(man|men|woman|verse|gwen|punk|ham)|gwen.?stacy|miles.?morales|peter.?park(er)?|venom|marvel|avengers|iron.?man|batman|superman/i
const offered=name=>!theirs.test(name.replace(/[_\W]+/g,' '))
const quiet=path=>readFile(path).catch(()=>null)
async function take(get,url){
  const r=await get(url,{signal:AbortSignal.timeout(120000)})
  if(!r.ok)throw new Error(r.status+' '+url)
  return Buffer.from(await r.arrayBuffer())
}
const json=async(get,url)=>JSON.parse(await take(get,url))

// Makes `folder` hold what the shared folder holds; answers whether it changed.
export async function characters(get,folder){
  const list=await json(get,api+'/contents/shared-characters?ref=main')
  if(!Array.isArray(list))throw new Error('No list')
  const want=new Map(list.filter(f=>f.type==='file'&&/^\w[\w .-]{0,60}\.glb$/i.test(f.name)&&offered(f.name)&&f.size<=LARGEST).slice(0,MOST).map(f=>[f.name,f.sha]))
  await mkdir(folder,{recursive:true})
  let changed=false
  for(const name of await readdir(folder))if(/\.glb$/i.test(name)&&!want.has(name)){await rm(join(folder,name));changed=true}
  for(const [name,sha] of want){
    const had=await quiet(join(folder,name))
    if(had&&blob(had)===sha)continue
    try{
      const data=await take(get,raw+'/main/shared-characters/'+encodeURIComponent(name))
      if(blob(data)!==sha||data.toString('latin1',0,4)!=='glTF')continue
      await writeFile(join(folder,name),data)
      changed=true
    }catch{/* Tried again at the next look. */}
  }
  return changed
}

// The game kept in `folder`: state.json names the build to play next.
const read=async folder=>{try{return JSON.parse(await readFile(join(folder,'state.json'),'utf8'))}catch{return {}}}
const write=(folder,state)=>writeFile(join(folder,'state.json'),JSON.stringify(state))

// Which build to play: a downloaded one newer than the app's own, unless it
// has twice failed to reach play. Answers its folder, or null for the app's.
export async function choose(folder,own){
  const state=await read(folder)
  if(!(state.build>own))return null
  if(state.tries>=2){await write(folder,{bad:state.build});return null}
  const place=join(folder,String(state.build))
  if(!await quiet(join(place,'index.html')))return null
  await write(folder,{...state,tries:(state.tries||0)+1})
  return place
}
export async function played(folder){const s=await read(folder);if(s.tries)await write(folder,{...s,tries:0})}

// Fetches a newer build than `playing`, taking files that have not changed
// from the folders in `from`. Answers its number once it is whole, or null.
export async function game(get,folder,playing,from){
  const {sha}=await json(get,api+'/commits/live')
  if(!/^[0-9a-f]{40}$/.test(sha))throw new Error('No version')
  const at=raw+'/'+sha+'/',next=await json(get,at+'game.json'),state=await read(folder)
  if(!Number.isSafeInteger(next.build)||next.build<=playing||next.build===state.build||next.build===state.bad)return null
  const files=Object.entries(next.files)
  if(!next.files['index.html']||files.length>5000||files.some(([f])=>!/^[\w][\w.-]*(\/[\w][\w.-]*)*$/.test(f)))throw new Error('Bad manifest')
  const place=join(folder,String(next.build))
  const one=async([file,hash])=>{
    const to=join(place,file)
    let data=null
    for(const dir of [place,...from]){const d=await quiet(join(dir,file));if(d&&sum(d)===hash){if(dir===place)return;data=d;break}}
    if(!data){data=await take(get,at+file);if(sum(data)!==hash)throw new Error('Damaged '+file)}
    await mkdir(dirname(to),{recursive:true})
    await writeFile(to,data)
  }
  const queue=[...files]
  await Promise.all(Array.from({length:6},async()=>{while(queue.length)await one(queue.shift())}))
  await write(folder,{build:next.build})
  for(const old of await readdir(folder))if(/^\d+$/.test(old)&&Number(old)!==next.build&&Number(old)!==playing)await rm(join(folder,old),{recursive:true})
  return next.build
}
