import test from 'node:test'
import assert from 'node:assert/strict'
import { LAPS, PAR, track, heading, kart, steer, pace, ghost, good, nearest, WIDE, boards, place, aim, needle, lift } from '../src/fair/rules.js'
test('a kart driven along the track finishes its laps, and never leaves it',()=>{
  const k = kart(), rows = []
  for (let t = 0; t < 90 && !k.done; t += 1/60) { const q = track(k.a+.16), d = Math.atan2(-(q[0]-k.x),-(q[1]-k.z))-k.yaw; steer(k,{gas:1,turn:-Math.max(-1,Math.min(1,Math.atan2(Math.sin(d),Math.cos(d))*3))},1/60); rows.push([k.t,k.x,k.z,k.yaw]); assert.ok(nearest(k.x,k.z,k.a).d < WIDE+.1) }
  assert.ok(k.done); assert.ok(k.t > 15 && k.t < PAR,'time '+k.t); assert.ok(good(rows))
  const g = ghost(rows,k.t/2); assert.ok(nearest(g.x,g.z,Math.PI*LAPS).d < WIDE+.2)
})
test('driving backwards or standing still never wins',()=>{ for (const gas of [-1,0]) { const k = kart(); for (let i = 0; i < 4000; i++) steer(k,{gas},1/60); assert.ok(!k.done) } })
test('the first run to race is a whole one',()=>{ const r = pace(); assert.ok(good(r)); const g = ghost(r,PAR), [x,z] = track(0); assert.ok(Math.hypot(g.x-x,g.z-z) < .2); assert.ok(!good([[1,2,3]])); assert.ok(!good('x')) })
test('the rope finds the board looked at, and no other',()=>{
  const list = boards(), e = {x:-9.1,y:1.75,z:-4}
  for (const b of list) { const p = place(b,3), d = {x:p.x-e.x,y:p.y-e.y,z:p.z-e.z}, l = Math.hypot(d.x,d.y,d.z); assert.equal(aim(list,3,e,{x:d.x/l,y:d.y/l,z:d.z/l}),b) }
  assert.equal(aim(list,3,e,{x:1,y:0,z:0}),null)
})
test('the hammer can ring the bell',()=>{ let top = 0; for (let t = 0; t < 2; t += 1/60) top = Math.max(top,lift(needle(t))); assert.ok(top >= 95) })
