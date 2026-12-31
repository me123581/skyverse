import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {Readable} from 'node:stream'
import {nearest,speech,job,errands} from '../src/missions/talk.js'
import {mission} from '../src/missions/run.js'
import {parse,first} from '../src/lineup.js'
import {padArt,kindOf} from '../src/game/input/pad-art.js'
import {shared} from '../scripts/shared.mjs'

test('the nearest person on the same level is the one spoken to',()=>{
  const me={x:0,y:0,z:0},a={x:2,y:0,z:0},b={x:1,y:9,z:0},c={x:3,y:0,z:0}
  assert.equal(nearest([c,b,a],me),a)
  assert.equal(nearest([{x:9,y:0,z:0}],me),null)
  assert(speech(1).errand && speech(0).text && speech(2,{place:'Harlem'},400).face)
})
test('an errand is won by catching everything in time',()=>{
  const m=mission(job(errands[0]),{spots:n=>Array.from({length:n},(_,i)=>({x:i*50,y:0,z:0})),flight:{}})
  m.step(.1,{x:-99,y:0,z:0})
  for(const l of [...m.run.lights])m.step(.1,l)
  assert.equal(m.run.state,'won')
})
test('the loading screen keeps to known heroes, three at most',()=>{
  assert.deepEqual(parse('junk'),first)
  assert.deepEqual(parse('["rook","rook","constructor","nia","tam","kai"]'),['rook','nia','tam'])
})
test('each pad is told apart and drawn with its own names',()=>{
  assert.equal(kindOf('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'),'playstation')
  assert.equal(kindOf('Xbox 360 Controller (XInput STANDARD GAMEPAD)'),'xbox')
  assert.match(padArt('playstation'),/Touchpad/); assert.match(padArt('xbox'),/LB: /)
})
test('only the owner, from the game itself, can share a character',async()=>{
  const dir=await mkdtemp(tmpdir()+'/shared-'),ask=shared(pathToFileURL(dir+'/'))
  const call=(method,url,{from='127.0.0.1',host='localhost:4173',origin='http://localhost:4173',body='glTFxxxx'}={})=>{
    const r=Readable.from([Buffer.from(body)]); return ask(Object.assign(r,{method,url,socket:{remoteAddress:from},headers:{host,origin,'content-length':String(body.length)}}))}
  assert.equal((await call('PUT','/shared/Hero.glb',{from:'10.0.0.9'})).status,403)
  assert.equal((await call('PUT','/shared/Hero.glb',{origin:'https://elsewhere.example'})).status,403)
  assert.equal((await call('PUT','/shared/Hero.glb',{host:'evil.example',origin:'http://evil.example'})).status,403)
  assert.equal((await call('PUT','/shared/Hero.glb',{body:'<html>'})).status,400)
  assert.equal((await call('PUT','/shared/My%20Hero.glb')).status,200)
  assert.deepEqual(JSON.parse((await call('GET','/shared/list',{from:'10.0.0.9'})).body),{names:['My Hero.glb'],owner:false})
  assert.equal(String((await call('GET','/shared/My%20Hero.glb')).body),'glTFxxxx')
  await writeFile(dir+'/Sky Kid.glb','glTFgithub')
  assert.equal(String((await call('GET','/shared/Sky%20Kid.glb')).body),'glTFgithub')
  process.env.SKYVERSE_OWNER='no'
  assert.equal((await call('PUT','/shared/Hero.glb')).status,403)
  delete process.env.SKYVERSE_OWNER
  assert.equal((await call('GET','/shared/..%2F..%2Fpackage.json')).status,404)
  await rm(dir,{recursive:true})
})
