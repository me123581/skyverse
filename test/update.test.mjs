import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {blob,sum,characters,choose,game,played,version,waiting} from '../app/update.mjs'

const B=s=>Buffer.from(s)
function hub(pages){const asked=[];return {asked,get:async url=>{asked.push(url);const p=pages[url.replace(/^https:\/\/(api\.github\.com\/repos|raw\.githubusercontent\.com)\/me123581\/skyverse/,'')];return p===undefined?new Response(null,{status:404}):new Response(typeof p==='object'&&!Buffer.isBuffer(p)?JSON.stringify(p):p)}}}
const entry=(name,data,sha=blob(data))=>({type:'file',name,size:data.length,sha})
test('characters follow the shared folder, checked, and stay when offline',async()=>{
  const dir=await mkdtemp(tmpdir()+'/cast-'),a=B('glTF-a'),list='/contents/shared-characters?ref=main',at='/main/shared-characters/'
  const main=n=>({'/commits/main':{sha:String(n).repeat(40)}}),cast=async()=>(await readdir(dir)).filter(f=>/glb$/.test(f))
  let h=hub({...main(1),[list]:[entry('Sky Kid.glb',a),entry('Bad.glb',B('glTF-x')),entry('Page.glb',B('<html>')),entry('README.md',a),entry('../up.glb',a)],
    [at+'Sky%20Kid.glb']:a,[at+'Bad.glb']:B('glTF-y'),[at+'Page.glb']:B('<html>')})
  assert.equal(await characters(h.get,dir),true)
  assert.deepEqual(await cast(),['Sky Kid.glb'])
  await assert.rejects(characters(hub({}).get,dir))
  assert.deepEqual(await cast(),['Sky Kid.glb'])
  assert.equal(await characters(hub({...main(2),[list]:[entry('Sky Kid.glb',a)]}).get,dir),false)
  await characters(hub({...main(3),[list]:[entry('README.md',a)]}).get,dir)
  assert.deepEqual(await cast(),[])
  await rm(dir,{recursive:true})
})
test('a new game is taken whole, only what changed is fetched, and a broken one is let go',async()=>{
  const dir=await mkdtemp(tmpdir()+'/game-'),own=join(dir,'own'),games=join(dir,'games'),c='a'.repeat(40)
  await mkdir(own);await mkdir(games);await writeFile(join(own,'same.js'),'same')
  const files={'index.html':sum(B('new')),'same.js':sum(B('same')),'a/b.js':sum(B('b'))}
  const pages={'/commits/live':{sha:c},['/'+c+'/game.json']:{build:20,files},['/'+c+'/index.html']:'new',['/'+c+'/a/b.js']:'b'}
  const slow=hub(pages),no={ok:false,status:429},waits=[];let refused=0
  const busy=async url=>url.includes('/b.js')&&refused++<3?no:slow.get(url)
  const other=join(dir,'other');await mkdir(other)
  assert.equal(await game(busy,other,10,[own],async ms=>{waits.push(ms)}),20)
  assert.deepEqual(waits,[3000,8000,15000])
  assert.equal(await game(hub({...pages,['/'+c+'/a/b.js']:'cut'}).get,games,10,[own]).catch(()=>'failed'),'failed')
  assert.equal(await choose(games,10),null)
  const h=hub(pages)
  assert.equal(await game(h.get,games,10,[own]),20)
  assert(!h.asked.some(u=>/same\.js/.test(u)))
  assert.equal(await readFile(join(games,'20','a','b.js'),'utf8'),'b')
  assert.equal(await choose(games,30),null)
  assert.equal(await choose(games,10),join(games,'20'))
  await played(games)
  assert(await choose(games,10));assert(await choose(games,10));assert.equal(await choose(games,10),null)
  assert.equal(await game(hub(pages).get,games,10,[own]),null)
  await assert.rejects(game(hub({...pages,['/'+c+'/game.json']:{build:21,files:{...files,'../x':'1'}}}).get,games,10,[own]))
  await rm(dir,{recursive:true})
})
test('the newest version comes from git itself, and the lookup service is only the spare',async()=>{
  const sha='b'.repeat(40),asked=[],reply=(ok,text)=>({ok,status:ok?200:403,arrayBuffer:async()=>Buffer.from(text)})
  const get=git=>async url=>{asked.push(url);return url.includes('info/refs')?reply(git,'003d'+'c'.repeat(40)+' refs/heads/main\n003d'+sha+' refs/heads/live\n'):reply(true,JSON.stringify({sha:'d'.repeat(40)}))}
  assert.equal(await version(get(true),'live'),sha)
  assert(!asked.some(u=>u.includes('api.github.com')))
  assert.equal(await version(get(false),'live'),'d'.repeat(40))
  const dir=await mkdtemp(tmpdir()+'/wait-')
  assert.equal(await waiting(dir,10),false)
  await mkdir(join(dir,'20'));await writeFile(join(dir,'20','index.html'),'x');await writeFile(join(dir,'state.json'),'{"build":20}')
  assert.equal(await waiting(dir,10),true);assert.equal(await waiting(dir,20),false)
  await rm(dir,{recursive:true})
})
