import test from 'node:test'
import assert from 'node:assert/strict'
import {winds,SHORE,BANK} from '../src/game/motion/wind.js'
import {annex,reach} from '../src/world/street/map.js'

const west=reach.left+1, east=reach.right-1, last=annex.crossings.at(-1)

const heading={x:0,z:0}

// Fly in a straight line from a point and report where the edge holds you.
function fly(from,velocity,ctx={borough:true,crossing:true}){
  const {wind}=winds(ctx)
  const p={...from}, v={x:0,y:0,z:0}, dt=1/60
  for(let i=0;i<3600;i++){
    v.x=velocity.x; v.z=velocity.z
    wind(p,v,dt,true,heading)
    p.x+=v.x*dt; p.z+=v.z*dt
  }
  return p
}

test('the inland quarter can be entered between its outer avenues',()=>{
  const p=fly({x:422,y:60,z:1100},{x:0,z:30})
  assert.ok(p.z>1600,'travels deep into the inland streets')
  assert.ok(p.z<=annex.crossings.at(-1),'and stops at the last cross street')
})

test('the last inland street is the edge across the whole width',()=>{
  for(const x of [west+40,-1500,-900,452,482,1500,east-40]){
    const p=fly({x,y:60,z:1100},{x:0,z:30})
    assert.ok(Math.abs(p.z-last)<1.5,'reaches the last inland street from x='+x+' at '+p.z.toFixed(1))
  }
})

test('the city is closed at both far sides',()=>{
  for(const z of [0,700,1450]){
    const a=fly({x:-1500,y:60,z},{x:-60,z:0})
    const b=fly({x:1500,y:60,z},{x:60,z:0})
    assert.ok(Math.abs(a.x-west)<1,'west at '+a.x.toFixed(1))
    assert.ok(Math.abs(b.x-east)<1,'east at '+b.x.toFixed(1))
  }
})

test('the reaches stop at their quay, and the river keeps its old sides',()=>{
  for(const x of [-2000,-1000,1000,2000]){
    const p=fly({x,y:60,z:200},{x:0,z:-30})
    assert.ok(Math.abs(p.z-SHORE)<1.5,'held at the quay from x='+x+' at '+p.z.toFixed(1))
    const q=fly({x,y:60,z:-1000},{x:0,z:30})
    assert.ok(Math.abs(q.z-BANK)<1.5,'held across the river from x='+x+' at '+q.z.toFixed(1))
    const r=fly({x,y:60,z:-1000},{x:Math.sign(x)*60,z:-1})
    assert.ok(Math.abs(r.x-(x<0?west:east))<1&&r.z>=-1273)
  }
  const a=fly({x:0,y:60,z:-400},{x:-30,z:0}), b=fly({x:0,y:60,z:-400},{x:30,z:0})
  assert.ok(Math.abs(a.x+929)<2,'west bank at '+a.x.toFixed(1))
  assert.ok(Math.abs(b.x-953)<2,'east bank at '+b.x.toFixed(1))
})

test('a diagonal into the corners by the river cannot slip around them',()=>{
  for(const s of [-1,1]) for(const z of [-60,-100,-180,-300]){
    const p=fly({x:s*880,y:60,z},{x:s*30,z:-30})
    assert.ok(p.z>SHORE-2||p.z<BANK+2||p.x>-931&&p.x<955,'stayed inside from '+z+' at '+p.x.toFixed(1)+','+p.z.toFixed(1))
    const q=fly({x:s*880,y:60,z},{x:s*30,z:30})
    assert.ok(q.x>west-2&&q.x<east+2&&q.z<last+2)
  }
})

test('you can come back out of the inland quarter and across the city',()=>{
  const p=fly({x:422,y:60,z:1600},{x:-20,z:-30})
  assert.ok(p.z<0&&p.x<annex.avenues[0])
  const q=fly({x:-850,y:60,z:1600},{x:10,z:-30})
  assert.ok(q.z<0,'and from the west')
})

test('the smaller cities keep their limits',()=>{
  const p=fly({x:0,y:10,z:0},{x:0,z:30},{expanded:true})
  assert.ok(Math.abs(p.z-553)<1)
})
