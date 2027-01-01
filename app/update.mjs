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
// As in the game (src/place.js): these exact files are not ours to hand out.
const held=new Set(['3bbf453c03207d9ab594c0ec09380c221b2c90ee','040f715ed5724f26082eb01d8fa8b4cba17e4b5e','24dfe229426a30e13246a6efb4e3aa10f9acb868','852b2c37df8431a0baad468c52be8a0e9091e213','380d7c63d04225ef879d3a173fa61fc9af856d63'])
const quiet=path=>readFile(path).catch(()=>null)
async function take(get,url){
  const r=await get(url,{signal:AbortSignal.timeout(120000)})
  if(!r.ok)throw new Error(r.status+' '+url)
  return Buffer.from(await r.arrayBuffer())
}
const json=async(get,url)=>JSON.parse(await take(get,url))
// A file of the game. GitHub asks an address that fetches a lot to slow down
// (429): that, or a dropped line, is waited out instead of losing the update.
const pauses=[3000,8000,15000,30000,60000]
async function patient(get,url,wait){
  for(let i=0;;i++)try{return await take(get,url)}
  catch(error){
    if(i===pauses.length||/^(404|410) /.test(error.message))throw error
    await wait(pauses[i])
  }
}
// The newest version of a branch. Git's own list of branches comes first: it
// has no limit, where the lookup service turns away an address that asked
// sixty times in an hour, which a shared connection soon does.
export async function version(get,branch){
  try{
    const list=(await take(get,'https://github.com/'+repo+'.git/info/refs?service=git-upload-pack')).toString('latin1')
    const sha=new RegExp('([0-9a-f]{40}) refs/heads/'+branch+'\\n').exec(list)?.[1]
    if(sha)return sha
  }catch{/* The lookup service, then. */}
  const {sha}=await json(get,api+'/commits/'+branch)
  if(!/^[0-9a-f]{40}$/.test(sha))throw new Error('No version')
  return sha
}

// Makes `folder` hold what the shared folder holds; answers whether it changed.
export async function characters(get,folder){
  // Asked for only when the repository has changed since the last look.
  const now=await version(get,'main'),mark=join(folder,'version.txt')
  if(String(await quiet(mark))===now)return false
  const list=await json(get,api+'/contents/shared-characters?ref=main')
  if(!Array.isArray(list))throw new Error('No list')
  const want=new Map(list.filter(f=>f.type==='file'&&/^[\p{L}\p{N}_][\p{L}\p{M}\p{N}_ .()'!&-]{0,60}\.glb$/iu.test(f.name)&&!held.has(f.sha)&&f.size<=LARGEST).slice(0,MOST).map(f=>[f.name,f.sha]))
  await mkdir(folder,{recursive:true})
  let changed=false,whole=true
  for(const name of await readdir(folder))if(/\.glb$/i.test(name)&&!want.has(name)){await rm(join(folder,name));changed=true}
  for(const [name,sha] of want){
    const had=await quiet(join(folder,name))
    if(had&&blob(had)===sha)continue
    try{
      const data=await take(get,raw+'/main/shared-characters/'+encodeURIComponent(name))
      if(blob(data)!==sha||data.toString('latin1',0,4)!=='glTF'){whole=false;continue}
      await writeFile(join(folder,name),data)
      changed=true
    }catch{whole=false/* Tried again at the next look. */}
  }
  if(whole)await writeFile(mark,now)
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
// Whether a newer game than `playing` is here, whole, for the next start.
export async function waiting(folder,playing){const s=await read(folder);return s.build>playing&&!!await quiet(join(folder,String(s.build),'index.html'))}
export async function played(folder){const s=await read(folder);if(s.tries)await write(folder,{...s,tries:0})}

// Fetches a newer build than `playing`, taking files that have not changed
// from the folders in `from`. Answers its number once it is whole, or null.
export async function game(get,folder,playing,from,wait=ms=>new Promise(done=>setTimeout(done,ms))){
  const sha=await version(get,'live')
  const at=raw+'/'+sha+'/',next=JSON.parse(await patient(get,at+'game.json',wait)),state=await read(folder)
  if(!Number.isSafeInteger(next.build)||next.build<=playing||next.build===state.build||next.build===state.bad)return null
  const files=Object.entries(next.files)
  if(!next.files['index.html']||files.length>5000||files.some(([f])=>!/^[\w][\w.-]*(\/[\w][\w.-]*)*$/.test(f)))throw new Error('Bad manifest')
  const place=join(folder,String(next.build))
  const one=async([file,hash])=>{
    const to=join(place,file)
    let data=null
    for(const dir of [place,...from]){const d=await quiet(join(dir,file));if(d&&sum(d)===hash){if(dir===place)return;data=d;break}}
    if(!data){data=await patient(get,at+file,wait);if(sum(data)!==hash)throw new Error('Damaged '+file)}
    await mkdir(dirname(to),{recursive:true})
    await writeFile(to,data)
  }
  const queue=[...files]
  await Promise.all(Array.from({length:6},async()=>{while(queue.length)await one(queue.shift())}))
  await write(folder,{build:next.build})
  for(const old of await readdir(folder))if(/^\d+$/.test(old)&&Number(old)!==next.build&&Number(old)!==playing)await rm(join(folder,old),{recursive:true})
  return next.build
}
