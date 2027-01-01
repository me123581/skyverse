import test from 'node:test'
import assert from 'node:assert/strict'
import {missions,hearts} from '../src/missions/story.js'
import {mission,shieldUp} from '../src/missions/run.js'
import {flight} from '../src/missions/flight.js'
import {part} from '../src/designer/fit.js'

const dt = 1/60
const spots = n=>Array.from({length:n},(_,i)=>({x:60*i,y:10,z:0}))
const still = ()=>{ const v = {x:100,y:10,z:0,yaw:0}; return {enter:()=>v,step(){},dash(){}} }

test('every mission can be won, part by part',()=>{
  for (const plan of missions) {
    const {run,step} = mission(plan,{spots,flight:still()})
    const me = {x:-500,y:10,z:0}
    for (let i = 0; i < 60*200 && run.state === 'play'; i++) {
      const light = run.lights.find(l=>l.on)
      const kind = plan.parts[run.part]?.kind
      if (light) Object.assign(me,{x:light.x,y:light.y,z:light.z})
      else if (kind === 'tail') me.x = (run.villain?.x ?? 0)-30
      else if (run.villain) me.x = !run.shield && !run.safe ? run.villain.x : 400
      run.hearts = run.full
      step(dt,me)
    }
    assert.equal(run.state,'won',plan.id)
  }
})
test('a mission is lost when time runs out, and when the last heart goes',()=>{
  const late = mission(missions[0],{spots,flight:still()})
  for (let i = 0; i < 60*(missions[0].parts[0].time+1); i++) late.step(dt,{x:-900,y:0,z:0})
  assert.equal(late.run.state,'lost')
  // The same part begins again, with its time.
  late.retry()
  assert.equal(late.run.state,'play'); assert.equal(late.run.part,0); assert.equal(late.run.left,missions[0].parts[0].time)
  const duel = {...missions[0],parts:[missions[0].parts[2]]}
  const {run,step} = mission(duel,{spots,flight:still()})
  for (let i = 0; i < 60*60 && run.state === 'play'; i++) step(dt,{x:70,y:10,z:0})
  assert.equal(run.state,'lost')
  assert.equal(run.hearts,0)
  assert.equal(hearts,4)
})
test('a shield turns a strike away',()=>{
  const {run,step} = mission({...missions[0],parts:[missions[0].parts[2]]},{spots,flight:still()})
  for (let i = 0; i < 60*(shieldUp-1); i++) step(dt,{x:100,y:10,z:0})
  assert.equal(run.hits,0)
})
test('a villain follows the streets, stays low and near home',()=>{
  // Blocks 60 m wide, 40 m high, streets 24 m between them.
  const block = v=>((v%84)+84)%84 < 60
  const ground = (x,z)=>({y:block(x)&&block(z) ? 40 : 0})
  let n = 7
  const f = flight({ground,home:{x:72,z:72},random:()=>(n = n*16807%2147483647)/2147483647})
  const at = f.enter({x:72,y:1,z:72})
  let top = 0, far = 0, path = 0
  for (let i = 0; i < 60*90; i++) {
    const {x,z} = at
    f.step(dt,17,{x:72,y:1,z:72})
    path += Math.hypot(at.x-x,at.z-z)
    if (i > 120) top = Math.max(top,at.y)
    far = Math.max(far,Math.hypot(at.x-72,at.z-72))
    assert(at.y > ground(at.x,at.z).y,'inside a building')
  }
  assert(path > 700,'stood still: '+path); assert(far < 420,'strayed '+far); assert(top < 60,'too high '+top)
})
test('bone names from the usual tools are understood',()=>{
  for (const [name,want] of [['mixamorig:LeftArm','upperarm_l'],['mixamorig:RightForeArm','lowerarm_r'],['mixamorig:LeftUpLeg','thigh_l'],
    ['mixamorig:LeftLeg','calf_l'],['Bip01 R Thigh','thigh_r'],['upper_arm.L','upperarm_l'],['shin.R','calf_r'],['calf_l_012','calf_l'],
    ['mixamorig:Hips','pelvis'],['LeftToeBase','ball_l'],['mixamorig:LeftHandIndex2','index_02_l'],['upperarm_twist_01_l',null],['Head','head']])
    assert.equal(part(name),want,name)
})
import {wings,CRUISE} from '../src/game/motion/wings.js'
import {Vector3} from 'three'
test('wings glide far, trade height for speed, and fold for a line or a landing',()=>{
  const motor = {position:new Vector3(0,300,0),velocity:new Vector3(0,-10,-20),yaw:0,action:{mode:'air',age:1}}
  const w = wings(motor), fly = (s,input)=>{ for (let i = 0; i < 60*s; i++) { w.before(input); w.after(dt,input,0); motor.position.addScaledVector(motor.velocity,dt) } }
  assert.equal(w.toggle(0),true)
  fly(20,{})
  assert(Math.abs(w.speed-CRUISE) < 2,'cruise '+w.speed)
  assert(-motor.position.z/(300-motor.position.y) > 5,'a glide goes at least five times as far as it falls')
  fly(3,{y:1}); const fast = w.speed, low = motor.position.y
  assert(fast > 32)
  fly(2,{y:-1}); assert(motor.position.y > low && w.speed < fast,'pulling up climbs and slows')
  w.before({gripDown:true}); assert.equal(w.open,false)
  w.toggle(0); motor.action.mode = 'ground'; w.after(dt,{},0); assert.equal(w.open,false)
  assert.equal(w.toggle(0),false,'never from the ground')
})

import {script,lines,parts} from '../src/missions/script.js'
import {invent,parse,powers,kind} from '../src/missions/cast.js'
import {level} from '../src/missions/scene.js'
import {parse as skins} from '../src/skins.js'
import {readFileSync} from 'node:fs'
test('every chapter has its words, each recorded in both voices',()=>{
  for (const m of missions) assert.equal(script[m.id].parts.length,m.parts.length,m.id)
  for (const n of [0,1]) {
    const times = JSON.parse(readFileSync(new URL(`../art/voices/times${n}.json`,import.meta.url)))
    for (const l of lines) { assert(Object.hasOwn(parts,l.part)); assert(times[l.key]?.[1] > .4,l.words) }
  }
})
test('a cast is made up, kept and read back safely',()=>{
  for (const id of Object.keys(parts)) {
    const made = invent(id,['Nightlark'])
    assert(made.name && made.name !== 'Nightlark' && made.tale)
    assert.equal(new Set(made.powers).size,2)
    for (const p of made.powers) assert(Object.hasOwn(powers[kind(id)],p))
    assert.equal(parse(JSON.stringify({[id]:{who:'rook',...made}}))[id].name,made.name)
  }
  assert.equal(parse('{"hero":{"who":"<b>","powers":["nope"]}}').hero.who,'you')
})
test('the hero’s powers count in a mission',()=>{
  const run = (hero,plan = missions[0])=>mission(plan,{spots,flight:still(),hero}).run
  assert.equal(run(['tough']).hearts,hearts+2)
  assert(run(['time']).left > run([]).left*1.3)
  const duel = {...missions[0],parts:[missions[0].parts[2]]}, drop = hero=>{ const m = mission(duel,{spots,flight:still(),hero}); let t = 0; while (m.run.shield) { m.step(dt,{x:-900,y:0,z:0}); t += dt } return t }
  assert(drop(['crack']) < drop([])*.7)
})
test('a scene is set on open, level ground',()=>{
  const ground = (x,z)=>({y:Math.hypot(x-40,z) < 14 ? 30 : Math.abs(Math.sin(x)*Math.cos(z))*9})
  const s = level(ground,0,0)
  assert.equal(s.y,30)
  assert.equal(level(()=>null,0,0),null)
})
test('the owner’s list of skins is read safely',()=>{
  assert.deepEqual(skins('{"off":["tam","s:my hero.glb","<x>",4,"tam"]}'),['tam','s:my hero.glb'])
  assert.deepEqual(skins('oops'),[])
})

test('following is done in sight and never too near',()=>{
  const plan = {parts:[{kind:'tail',time:5,speed:10}]}, go = x=>{ const m = mission(plan,{spots,flight:still()}); for (let i = 0; i < 60*8 && m.run.state === 'play'; i++) m.step(dt,{x,y:10,z:0}); return m.run }
  assert.equal(go(60).state,'won'); assert.equal(go(95).state,'lost')
  const away = go(-60); assert.equal(away.state,'play'); assert.equal(Math.round(away.left),5)
})
test('a machine is held only while near it',()=>{
  const plan = {parts:[{kind:'hold',time:4,every:99}]}, go = x=>{ const m = mission(plan,{spots,flight:still()}); for (let i = 0; i < 60*6 && m.run.state === 'play'; i++) m.step(dt,{x,y:10,z:0}); return m.run }
  assert.equal(go(5).state,'won'); assert.equal(go(50).state,'play')
})
