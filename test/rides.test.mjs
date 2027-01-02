import test from 'node:test'
import assert from 'node:assert/strict'
import {drive,near,wait,TOP,FAST,BACK} from '../src/rides/drive.js'

const car = () => ({x:0,y:0,z:0,yaw:0,speed:0,steer:0,travel:0})
const open = {clear:(c,yaw,step)=>Math.abs(step),floor:()=>({y:0,water:false})}
const go = (c,hands,seconds,place = open) => { let hit = 0; for (let t = 0; t < seconds*60; t++) hit = Math.max(hit,drive(c,hands,1/60,place)); return hit }

test('a car pulls away forward, keeps to its top speed, goes faster when asked and stops on the brake',()=>{
  const c = car()
  go(c,{gas:1},3)
  assert.ok(c.z < -20 && Math.abs(c.x) < 1e-9 && c.speed > 15)
  go(c,{gas:1},20); assert.ok(c.speed <= TOP+.01 && c.speed > TOP*.9)
  go(c,{gas:1,boost:true},20); assert.ok(c.speed > TOP && c.speed <= FAST+.01)
  go(c,{brake:true},1.5); assert.equal(Math.abs(c.speed),0)
  go(c,{gas:-1},3); assert.ok(c.speed < 0 && c.speed >= BACK)
})
test('it turns right when steered right, and not at all standing still',()=>{
  const c = car(); go(c,{turn:1},1); assert.equal(c.yaw,0)
  go(c,{gas:1,turn:1},1.2); assert.ok(c.x > 0 && c.yaw < 0)
})
test('walls, water and high ledges stop it; kerbs and drops do not',()=>{
  const c = car()
  const hit = go(c,{gas:1},6,{...open,clear:(c,yaw,step)=>Math.max(0,Math.min(Math.abs(step),c.z+30))})
  assert.ok(hit > 10 && c.z > -30.01)
  const w = car(); go(w,{gas:1},6,{...open,floor:(x,y,z)=>({y:z < -20 ? -3 : 0,water:z < -20})}); assert.ok(w.z >= -20)
  const l = car(); go(l,{gas:1},6,{...open,floor:(x,y,z)=>({y:z < -20 ? 2 : 0})}); assert.ok(l.z >= -20 && l.y < .1)
  const k = car(); go(k,{gas:1},3,{...open,floor:(x,y,z)=>({y:z < -10 ? .15 : 0})}); assert.ok(k.z < -15 && Math.abs(k.y-.15) < .01)
  const d = car(); d.y = 6; go(d,{},3); assert.equal(d.y,0)
})
test('the wait for the next one counts to when it stands still close by',()=>{
  const line = t => [{x:t < 20 ? -200+10*t : 0,z:0,w:18,d:3,vx:t < 20 ? 10 : 0,vz:0}]
  assert.equal(wait(line,0,{x:0,z:8},12),20)
  assert.equal(wait(line,0,{x:900,z:8},12),null)
  assert.equal(near({x:0,z:0,w:4,d:2,yaw:0},{x:5,z:1}),3)
  assert.ok(Math.abs(near({x:0,z:0,w:4,d:2,yaw:Math.PI/2},{x:5,z:0})-4) < 1e-9)
})
test('held on, the brake backs a car up; a slanted wall turns it along; hands off, it settles to the street',()=>{
  const c = car(); go(c,{gas:1},2); go(c,{brake:true},4); assert.ok(c.speed < -2 && c.speed >= BACK)
  const wall = car(); wall.yaw = -.3
  const room = {...open,clear:(c,yaw,step)=>{ const dx = -Math.sin(yaw)*Math.abs(step); return dx > 0 ? Math.max(0,Math.min(Math.abs(step),(6-c.x)/dx*Math.abs(step))) : Math.abs(step) }}
  go(wall,{gas:1},5,room); assert.ok(wall.z < -60 && wall.x < 6.1,JSON.stringify(wall))
  const s = car(); s.yaw = .2; s.speed = 20; go(s,{gas:1},4,{...open,lane:Math.PI/2}); assert.ok(Math.abs(s.yaw) < .01)
})
