import test from 'node:test'
import assert from 'node:assert/strict'
import {gap,ease,yielding,apart} from '../src/world/street/yield.js'
// A street along +z: cars at 10 m/s, one every 30 m.
const at = (i,lag,p,t) => ({x:0,z:10*(t-lag)-30*i,dx:0,dz:1})
test('cars stop behind what stands in the road, queue, and make the time up after',()=>{
  let t = 0
  const size = () => [2,1.5,4.5], y = yielding({size,at:(i,lag,p)=>at(i,lag,p,t)}), block = {x:0,z:60,yaw:0,w:2,d:4.5}
  const run = (s,blocks)=>{ for (let k = 0; k < s*30; k++) { t += 1/30; y.step(1/30,[0,1,2].map(i=>({i,...at(i,0,null,t)})).filter(p=>!y.late.has(p.i) || true),blocks,()=>false) } }
  run(14,[block])
  const z = [0,1,2].map(i=>y.late.get(i)?.z ?? at(i,0,null,t).z)
  assert.ok(z[0] < 60-4.5 && z[0] > 45,z.join()); assert.ok(z[1] < z[0]-4.5,z.join()); assert.ok(z[2] < z[1]-4.5,z.join())
  run(70,[]); assert.equal(y.late.size,0)
})
test('the gap is to what is ahead and in the way only',()=>{
  const me = {x:0,z:0,dx:0,dz:1,w:2,d:4}
  assert.equal(gap(me,{x:0,z:10,yaw:0,w:2,d:4}),6); assert.equal(gap(me,{x:0,z:-10,yaw:0,w:2,d:4}),Infinity); assert.equal(gap(me,{x:5,z:10,yaw:0,w:2,d:4}),Infinity)
  assert.ok(Math.abs(gap(me,{x:3,z:10,yaw:Math.PI/2,w:2,d:5})-7) < 1e-9); assert.equal(ease(1),0); assert.equal(ease(50),1)
})
test('two cars that overlap are pushed apart the short way',()=>{
  const p = apart({x:1.5,z:0,yaw:0,w:2,d:4},{x:0,z:0,yaw:0,w:2,d:4}); assert.ok(Math.abs(p[0]-.5) < 1e-9 && Math.abs(p[1]) < 1e-9)
  assert.equal(apart({x:3,z:0,yaw:0,w:2,d:4},{x:0,z:0,yaw:0,w:2,d:4}),null)
})
