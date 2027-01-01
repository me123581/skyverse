import test from 'node:test'
import assert from 'node:assert/strict'
import {sites,use} from '../src/world/reach.js'
import {reaches,inReach,reach,sidewalks,avenue} from '../src/world/street/map.js'
import {winds} from '../src/game/motion/wind.js'
import {edgesOf} from '../src/game/courses/place.js'

const world = {expanded:true,borough:true,crossing:true}
test('the reaches add as much city again on either side',()=>{
  const all = [...reaches()].filter(([,n])=>n >= -1), west = all.filter(([k])=>k < 0), east = all.filter(([k])=>k > 0)
  assert.equal(west.length,22*24)
  assert.equal(east.length,22*24+6)
  assert.equal(new Set(all.map(String)).size,all.length)
  assert.ok(all.every(([k,n])=>inReach(k,n)))
  const across = [...reaches()].filter(([,n])=>n < -1)
  assert.equal(across.length,2*21*7)
  assert.ok(across.every(([k,n])=>inReach(k,n)))
  const old = sidewalks(true).filter(e=>!e.reach)
  assert.ok(old.every(e=>!inReach(e.k,e.j)),'no street twice')
  for (const side of [west,east]) for (const kind of ['towers','lofts','houses']) assert.ok(side.some(([k,n])=>use(k,n) === kind))
})
test('every block is planned the same each time, solid and on its own ground',()=>{
  const plan = () => { const solids = []; const ctx = {solid:(...a)=>solids.push(a),contact(){},light(){}}; const blocks = [...sites(ctx)]; return {solids,blocks} }
  const a = plan(), b = plan()
  assert.deepEqual(a.solids,b.solids)
  assert.ok(a.solids.every(s=>s.slice(0,6).every(Number.isFinite)))
  for (const p of a.blocks) for (const m of p.masses) for (const [x,z] of m.points)
    assert.ok(x > -4 && x < 60 && z > -4 && z < 60,`${p.k},${p.n}`)
  const highest = Math.max(...a.blocks.map(p=>p.high))
  assert.ok(highest > 250 && highest < 480,String(highest))
})
test('the player can go to the far ends, over land only',()=>{
  const within = edgesOf(world), wind = winds(world), up = {x:0,z:0}
  for (const side of [reach.left+30,reach.right-30]) {
    assert.ok(within(side,400,0))
    assert.ok(!within(side,-400,0))
    const p = {x:side,y:50,z:400}, v = {x:Math.sign(side)*40,y:0,z:0}
    for (let i = 0; i < 240; i++) { wind.wind(p,v,1/60,true,up); p.x += v.x/60 }
    assert.ok(p.x >= reach.left && p.x <= reach.right)
  }
  // North off the quay, out of the old city's river mouth: held at the shore.
  const p = {x:2000,y:50,z:-60}, v = {x:0,y:0,z:-40}
  for (let i = 0; i < 240; i++) { wind.wind(p,v,1/60,true,up); p.z += v.z/60 }
  assert.ok(p.z > -135)
  assert.ok(within(0,-400,0))
})
