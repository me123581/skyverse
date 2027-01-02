import test from 'node:test'
import assert from 'node:assert/strict'
import { wait, endOf } from '../src/rides/skycar.js'
import { spaced, passed } from '../src/rides/stops.js'
import { motion } from '../src/world/tram/cars.js'

test('each cabin of the air tram reaches both stations, and the wait for one is found',()=>{
  const { dwelling } = motion()
  for (const car of [0,1]) for (const end of [0,1]) {
    const s = wait(dwelling,car,0,end)
    assert.ok(s !== null)
    assert.equal(endOf(car,dwelling(s)),end)
  }
  const d = dwelling(wait(dwelling,0,0,1)); assert.notEqual(endOf(0,d),endOf(1,d))
})
test('bus stops lie apart, and a bus calls only at those on its way, in order',()=>{
  const road = Array.from({length:200},(_,i)=>({x:i*10,z:0,dx:1,dz:0,s:i*10}))
  const all = spaced([...road,...road.map(p=>({...p,z:3}))],230)
  for (const a of all) for (const b of all) if (a !== b) assert.ok(Math.hypot(a.x-b.x,a.z-b.z) >= 230)
  const calls = passed(road,[...all,{x:500,z:80,dx:1,dz:0},{x:900,z:2,dx:-1,dz:0}],{from:100})
  assert.ok(calls.length > 3 && calls.every((c,i)=>c.s > 100 && (!i || c.s > calls[i-1].s)))
})
