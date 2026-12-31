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
      if (light) Object.assign(me,{x:light.x,y:light.y,z:light.z})
      else if (run.villain) me.x = !run.shield && !run.safe ? run.villain.x : 400
      step(dt,me)
    }
    assert.equal(run.state,'won',plan.id)
  }
})
test('a mission is lost when time runs out, and when the last heart goes',()=>{
  const late = mission(missions[0],{spots,flight:still()})
  for (let i = 0; i < 60*(missions[0].parts[0].time+1); i++) late.step(dt,{x:-900,y:0,z:0})
  assert.equal(late.run.state,'lost')
  const duel = {...missions[0],parts:[missions[0].parts[2]]}
  const {run,step} = mission(duel,{spots,flight:still()})
  for (let i = 0; i < 60*60 && run.state === 'play'; i++) step(dt,{x:70,y:10,z:0})
  assert.equal(run.state,'lost')
  assert.equal(run.hearts,0)
  assert.equal(hearts,3)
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
