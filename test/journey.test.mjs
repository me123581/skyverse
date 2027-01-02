import test from 'node:test'
import assert from 'node:assert/strict'
import { cut } from '../src/rides/cut.js'
import { way, along, stations, roll } from '../src/rides/line.js'

// Down a street with a wait at a light, round a corner, and on.
const street = t => { const s = t < 20 ? 10*t : t < 50 ? 200 : 200+10*(t-50); return s < 600 ? [s,0,1,0] : s < 1500 ? [600,s-600,0,1] : [0,0,1,0] }
test('a way drops the waits and ends where the route starts afresh',()=>{
  const line = way(street)
  assert.ok(Math.abs(line.at(-1).s-1400) < 20)
  assert.ok(line.every((p,i)=>!i || p.s > line[i-1].s))
  assert.ok(Math.abs(along(line,302).x-302) < 1e-6)
  assert.equal(way(()=>null).length,0)
  assert.ok(way(t=>[t < 50 ? 10*t : 0,0,1,0]).at(-1).s < 500)
})
test('stops stand on straight road, apart, and each has its own name',()=>{
  const line = way(street), list = stations(line,()=>'Downtown')
  assert.ok(list.length >= 5 && list.length <= 8)
  assert.equal(new Set(list.map(s=>s.name)).size,list.length)
  list.forEach((s,i)=>{ assert.ok(Math.abs(s.s-600) > 10); assert.ok(!i || s.s-list[i-1].s >= 165) })
})
test('it stops exactly at its stop, gently, and keeps to its speed',()=>{
  const me = {s:0,v:0}; let worst = 0, t = 0
  for (; me.s < 300 && t < 120; t += 1/60) { const was = me.v; roll(me,1/60,11,300); worst = Math.max(worst,was-me.v); assert.ok(me.v <= 11.01) }
  assert.equal(me.s,300); assert.equal(me.v,0); assert.ok(t < 45 && worst < .2)
})

test('a door cut from a side leaves the rest whole, and nothing is lost',()=>{
  const wall = {attributes:{position:{size:3,array:new Float32Array([-1,0,0,-1,2,0,-1,2,4,-1,0,0,-1,2,4,-1,0,4])},uv:{size:2,array:new Float32Array([0,0,0,1,1,1,0,0,1,1,1,0])}}}
  const area = ({position:p}) => { let a = 0; for (let i = 0; i < p.length; i += 9) a += Math.abs((p[i+4]-p[i+1])*(p[i+8]-p[i+2])-(p[i+7]-p[i+1])*(p[i+5]-p[i+2]))/2; return a }
  const [rest,panel] = cut(wall,[[-2,.5,1,0,1.5,2]])
  assert.ok(Math.abs(area(panel)-1) < 1e-5 && Math.abs(area(rest)-7) < 1e-5)
  for (let i = 0; i < panel.position.length/3; i++) { const y = panel.position[3*i+1], z = panel.position[3*i+2]; assert.ok(y > .49 && y < 1.51 && z > .99 && z < 2.01); assert.ok(Math.abs(panel.uv[2*i]-z/4) < 1e-5) }
  const far = cut(wall,[[2,0,0,3,1,1]]); assert.equal(far[1].position.length,0); assert.equal(far[0].position.length,18)
})
