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
  // Nine rows either side of the old blocks, and six right across behind.
  assert.equal(across.length,2*22*15+23*6)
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
  // And on behind the old blocks of the opposite bank.
  for (const x of [0,1500,-2000]) assert.ok(within(x,-1780,0) && !within(x,-1830,0))
})
test('the side bridges carry cars from hall to hall, on the road as it is laid',async()=>{
  const {sideTraffic,heightOn} = await import('../src/world/bridge/sideTraffic.js')
  const {context} = await import('./side-bridge-context.mjs')
  const ctx = context(), knots = [[-94,-19.03],[-70,-19.03],[0,-5],[400,16],[822,-19.03],[848,-19.03]]
  sideTraffic(ctx,[{offset:1430,slope:.2,knots},{offset:-1370,slope:-.25,knots}])
  const y = heightOn(knots)
  assert.equal(y(-94),-19.03)
  assert.ok(Math.abs(y(200)-5.5) < 1e-9)
  for (const t of [0,31.7,400]) for (const eye of [{x:1430,z:-400},{x:-1370,z:-300}]) {
    const near = ctx.sideCars(t,eye)
    assert.ok(near.length > 3,'cars about')
    for (const c of near) {
      const side = c.x > 0 ? [1430,.2] : [-1370,-.25]
      assert.ok(Math.abs(c.x-side[0]-side[1]*(-c.z-398)) < 14,'between the rails')
      assert.ok(Math.abs(c.y-c.h/2-y(-c.z)) < 1,'on the road')
    }
  }
  assert.equal(ctx.roadPoses(0,null).length,ctx.roadFleet.length)
})
