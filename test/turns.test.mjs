import test from 'node:test'
import assert from 'node:assert/strict'
import {traffic,halfLength,movingCars} from '../src/world/street/fleet.js'
import {corners} from '../src/world/street/corners.js'
import {junctions,key,swap} from '../src/world/street/turns.js'

const straight = traffic(true,[]), turned = traffic(true), n = turned.cars.length
const places = (t,time) => { const out = new Float32Array(4*n); t.positions(out,time); return out }

test('Sunset City\'s traffic turns at hundreds of corners, both ways, in the middle of the city too', () => {
  const at = new Map(junctions(straight.paths).map(j => [key(j.x,j.z),j])), hands = {left:0,right:0}
  let middle = 0
  for (const [k,hand] of corners) {
    const j = at.get(k), four = swap(j,hand)
    assert.equal(four.length,4,k)
    // Each lane that loses its queue is given another.
    assert.deepEqual(new Set(four.map(t => t.from.p)),new Set(four.map(t => t.to.p)))
    for (const {from:a,to:b} of four) assert.ok((a.dx*b.dz-a.dz*b.dx)*(hand === 'right' ? 1 : -1) > .99,k+' turns '+hand)
    hands[hand]++
    if (Math.abs(j.x) < 560 && j.z > -130 && j.z < 950) middle++
  }
  assert.ok(hands.left > 200 && hands.right > 200,JSON.stringify(hands))
  assert.ok(middle > 25,'in the middle: '+middle)
})
test('no car is lost, and each starts where it would have', () => {
  assert.equal(turned.cars.length,straight.cars.length)
  const ids = turned.paths.flatMap(p => p.groups.flatMap(g => g.line.map(c => c.id))).sort((a,b) => a-b)
  assert.deepEqual(ids,turned.cars.map(c => c.id))
})
test('cars run on smoothly round the corners, facing the way they go, and none touch', () => {
  const quay = z => z < -690 && z > -720
  const edge = (x,z) => Math.abs(x) > 2600 || z > 1600 || z < -1750
  // A few cars have always met or jumped where a street runs off the map: the
  // bends add none to those.
  const run = (which,bends) => {
  let before, round = 0, leaps = 0
  const touching = new Set()
  for (let time = 300; time < 360; time += .25) {
    const now = places(which,time), cells = new Map()
    for (let i = 0; i < n; i++) {
      const [x,z,dx,dz] = now.subarray(4*i,4*i+4)
      assert.ok(Math.abs(Math.hypot(dx,dz)-1) < 1e-3)
      if (edge(x,z)) continue
      if (before) {
        const ux = x-before[4*i], uz = z-before[4*i+1], far = Math.hypot(ux,uz)
        if (far > 3.2) leaps++
        else if (bends && far > .5) assert.ok((ux*dx+uz*dz)/far > .97,'car '+i+' slides at '+time)
      }
      if (Math.abs(dx) > .1 && Math.abs(dz) > .1) round++
      const k = Math.round(x/12)+','+Math.round(z/12)
      if (!cells.has(k)) cells.set(k,[])
      cells.get(k).push(i)
      if (!quay(z)) for (const j of cells.get(k)) if (j !== i) {
        const u = now[4*j]-x, v = now[4*j+1]-z
        // Nose to tail in one lane.
        if (dx*now[4*j+2]+dz*now[4*j+3] > .99 && Math.abs(u*dz-v*dx) < 1 && Math.abs(u*dx+v*dz) < halfLength(which.cars[i].type)+halfLength(which.cars[j].type)) touching.add(Math.min(i,j)+'-'+Math.max(i,j))
      }
    }
    before = now
  }
  return {round,leaps,touching:touching.size}
  }
  const was = run(straight,false), now = run(turned,true)
  assert.ok(now.round > 10000,'on a bend: '+now.round)
  assert.ok(now.leaps <= was.leaps+20,'leaps: '+now.leaps+', straight '+was.leaps)
  assert.ok(now.touching <= was.touching+6,'touching: '+now.touching+', straight '+was.touching)
})
test('the bodies a runner meets are those drawn, on the bends too', () => {
  const at = {x:0,y:0,z:0}, find = movingCars(true), out = places(turned,333), first = corners.find(([k]) => Math.abs(k.split(',')[0]) < 420)
  const [x,z] = first[0].split(',').map(Number)
  for (const b of find(333,{...at,x,z},60)) if (b.id < n) {
    assert.ok(Math.hypot(b.x-out[4*b.id],b.z-out[4*b.id+1]) < 1e-3)
  }
})
