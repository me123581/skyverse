import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {blob,sum,characters,choose,game,played} from '../app/update.mjs'

const B=s=>Buffer.from(s)
function hub(pages){const asked=[];return {asked,get:async url=>{asked.push(url);const p=pages[url.replace(/^https:\/\/(api\.github\.com\/repos|raw\.githubusercontent\.com)\/me123581\/skyverse/,'')];return p===undefined?new Response(null,{status:404}):new Response(typeof p==='object'&&!Buffer.isBuffer(p)?JSON.stringify(p):p)}}}
const entry=(name,data,sha=blob(data))=>({type:'file',name,size:data.length,sha})
test('characters follow the shared folder, checked, and stay when offline',async()=>{
  const dir=await mkdtemp(tmpdir()+'/cast-'),a=B('glTF-a'),list='/contents/shared-characters?ref=main',at='/main/shared-characters/'
  let h=hub({[list]:[entry('Sky Kid.glb',a),entry('Bad.glb',B('glTF-x')),entry('Page.glb',B('<html>')),entry('README.md',a),entry('../up.glb',a)],
    [at+'Sky%20Kid.glb']:a,[at+'Bad.glb']:B('glTF-y'),[at+'Page.glb']:B('<html>')})
  assert.equal(await characters(h.get,dir),true)
  assert.deepEqual(await readdir(dir),['Sky Kid.glb'])
  await assert.rejects(characters(hub({}).get,dir))
  assert.deepEqual(await readdir(dir),['Sky Kid.glb'])
  assert.equal(await characters(hub({[list]:[entry('Sky Kid.glb',a)]}).get,dir),false)
  await characters(hub({[list]:[entry('README.md',a)]}).get,dir)
  assert.deepEqual(await readdir(dir),[])
  await rm(dir,{recursive:true})
})
test('a new game is taken whole, only what changed is fetched, and a broken one is let go',async()=>{
  const dir=await mkdtemp(tmpdir()+'/game-'),own=join(dir,'own'),games=join(dir,'games'),c='a'.repeat(40)
  await mkdir(own);await mkdir(games);await writeFile(join(own,'same.js'),'same')
  const files={'index.html':sum(B('new')),'same.js':sum(B('same')),'a/b.js':sum(B('b'))}
  const pages={'/commits/live':{sha:c},['/'+c+'/game.json']:{build:20,files},['/'+c+'/index.html']:'new',['/'+c+'/a/b.js']:'b'}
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
