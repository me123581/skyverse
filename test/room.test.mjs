import test from 'node:test'
import assert from 'node:assert/strict'
import {walk,stand,shell,outward,inward,lifted,tripTime} from '../src/rides/room.js'

const room = {x0:-2,x1:2,z0:-4,z1:4,top:2.3,block:[[-2,-1,-1,1]]}
test('walking stops at the walls and slides along a seat',()=>{
  const me = {x:0,z:0}
  for (let i = 0; i < 300; i++) walk(room,me,.05,0)
  assert.ok(me.x < 2 && me.x > 1.6)
  for (let i = 0; i < 300; i++) walk(room,me,-.05,.01)
  assert.ok(me.z > 1 && me.x < -1,'round the seat')
  const s = stand(room,-1.5,0)
  assert.ok(s.x > -1 || Math.abs(s.z) > 1)
})
test('a room turns and moves with what carries it',()=>{
  const f = {x:10,y:3,z:-5,yaw:.7}, [x,z] = outward(f,1.2,-3), [u,v] = inward(f,x,z)
  assert.ok(Math.abs(u-1.2) < 1e-9 && Math.abs(v+3) < 1e-9)
  const parts = shell(room,f,900,{x:4})
  assert.equal(parts.length,6)
  assert.equal(parts.filter(p=>p.player).length,1)
  assert.ok(Math.abs(parts[0].y+parts[0].h/2-3) < 1e-9 && parts.every(p=>p.vx === 4 && p.yaw === .7))
})
test('the lift goes all the way, and never back',()=>{
  const high = 32, end = tripTime(high)
  let last = 0
  for (let t = 0; t <= end; t += .1) { const k = lifted(t,high); assert.ok(k >= last); last = k }
  assert.equal(lifted(end,high),1); assert.equal(lifted(0,high),0); assert.ok(end < 12)
})

test('no far building stands on the railway',async()=>{
  const {silhouettes} = await import('../src/world/blocks/distance/boroughs.js')
  silhouettes((x,z,w,d,lo,hi,color,kind,a = 0)=>{
    const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), deep = (s*w+c*d)/2
    if (Math.abs(x) < 3200 && hi > -6) assert.ok(Math.abs(z+42) > deep+4,`${x|0},${z|0}`)
  })
})
