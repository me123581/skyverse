import test from 'node:test'
import assert from 'node:assert/strict'
import {Batch} from '../src/world/batch.js'
import {bay} from '../src/world/el/steel.js'
import {line,bents,west,east,schedule} from '../src/world/el/plan.js'

const triangles=level=>{
  const b=new Batch()
  bay(b,level)
  return b.indexCount/3
}

test('each step down in detail draws a bay of the elevated line far cheaper',()=>{
  const [far,mid,near]=[0,1,2].map(triangles)
  assert.ok(far>0 && far*8<mid,`far ${far}, mid ${mid}`)
  assert.ok(mid*4<near,`mid ${mid}, near ${near}`)
  assert.ok(far<=100,`far ${far}`)
})

test('the elevated line keeps a tall clear street under it',()=>{
  assert.ok(line.under+19.2>=12)
  assert.ok(bents.length>40)
  for (let i=1;i<bents.length;i++) assert.ok(Math.abs(bents[i]-bents[i-1]-line.bay)<1e-6)
})

test('the inland trains keep a fixed number of slots',()=>{
  for (const t of [0,17,59.5,61,119,240.25]) assert.equal(schedule(t).length,6)
})

test('an inland train runs from one car barn to the other without a jump',()=>{
  const step=.05
  for (let t=0;t<240;t+=step) {
    const now=schedule(t), then=schedule(t+step)
    for (const s of [0,1]) {
      const here=then.filter(b=>b.inside&&b.line===s).map(b=>b.x)
      for (const b of now.filter(b=>b.inside&&b.line===s)) {
        const x=b.x+b.vx*step, barn=b.direction>0 ? east+b.w*.5 : west-b.w*.5
        assert.ok(here.some(h=>Math.abs(h-x)<.01) || Math.abs(x-barn)<1,`line ${s} at ${t}`)
      }
    }
  }
})

test('every train calls at every station, stands still there, and keeps clear of the next',async()=>{
  const {timetable,halts,halt}=await import('../src/world/el/plan.js')
  const table=timetable(1000,[200,600])
  assert.ok(Math.abs(table.at(table.total).s-1000)<1e-6)
  for (let t=0;t<table.total;t+=.1) assert.ok(table.at(t+.1).s>=table.at(t).s-1e-9)
  const seen=new Set()
  for (let t=0;t<600;t+=.5) {
    const boxes=schedule(t).filter(b=>b.inside)
    for (const b of boxes) if (b.dwell>0 && b.dwell<halt-.1) {
      assert.ok(Math.abs(b.x-bents[halts[b.station]])<1e-6 && Math.abs(b.vx)<1e-6)
      seen.add(b.line+':'+b.station)
    }
    for (const a of boxes) for (const b of boxes) if (a!==b && a.line===b.line) assert.ok(Math.abs(a.x-b.x)>a.w+5)
  }
  assert.equal(seen.size,2*halts.length)
})
