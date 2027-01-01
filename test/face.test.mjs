import test from 'node:test'
import assert from 'node:assert/strict'
import {COUNT,align,outward,pack,paint,rim,shape,turned,unpack} from '../src/face/build.js'
import {average,places} from '../src/face/mesh.js'
import {address,fresh,read,seal,unseal} from '../src/face/link.js'

// A face unlike the average one, seen by a camera the head turns before.
const face = Float64Array.from(average,(v,i)=>{ const k = 3*Math.floor(i/3), x = average[k], y = average[k+1]; return i%3 === 0 ? v*1.07 : i%3 === 1 ? v*.95 : v+1.3*Math.exp(-(x*x+(y+1)**2)/4)+.02*x })
const turn = (p,yaw,pitch,s = 40,t = [300,-400,0],flat = 1) => {
  const a = yaw*Math.PI/180, b = pitch*Math.PI/180, out = new Float64Array(p.length)
  for (let i = 0; i < p.length; i += 3) {
    const [x,y,z] = p.slice(i,i+3), X = x*Math.cos(a)+z*Math.sin(a), Z = -x*Math.sin(a)+z*Math.cos(a)
    const Y = y*Math.cos(b)+Z*Math.sin(b), Q = -y*Math.sin(b)+Z*Math.cos(b)
    out.set([s*X+t[0],s*Y+t[1],s*Q*flat],i)
  }
  return out
}
const gap = (a,b) => { const m = align(a,b); let s = 0; for (let i = 0; i < a.length; i += 3) for (let r = 0; r < 3; r++) s += (m.s*(m.R[3*r]*a[i]+m.R[3*r+1]*a[i+1]+m.R[3*r+2]*a[i+2])+m.t[r]-b[i+r])**2; return Math.sqrt(s/COUNT) }

test('the mesh is one sheet with a single edge',()=>{
  assert.equal(rim.edge.length,36)
  assert.ok(rim.depth.every(d=>d >= 0))
  const n = outward(average); assert.ok(n[3*1+2] > .5,'the nose points forward')
})
test('turning the head recovers depth one camera only guesses',()=>{
  const flat = .6, views = [[0,0],[32,2],[-34,-1],[0,17],[1,-16]].map(([y,p])=>turn(face,y,p,40,[300,-400,0],flat))
  const many = gap(shape(views).points,face), one = gap(shape(views.slice(0,1)).points,face)
  assert.ok(many < .2,`${many} cm`); assert.ok(many < one*.5,`${many} against ${one}`)
  const p = shape(views).points
  assert.ok(Math.abs(Math.hypot((p[3*33]+p[3*133]-p[3*362]-p[3*263])/2,(p[3*33+1]+p[3*133+1]-p[3*362+1]-p[3*263+1])/2)-63) < 1,'millimetres')
})
test('it knows which way the head is turned',()=>{
  const v = turned(turn(face,30,0)), u = turned(turn(face,0,0)), d = turned(turn(face,0,-15))
  assert.ok(v.left > 22 && v.left < 38,String(v.left)); assert.ok(Math.abs(u.left) < 3)
  assert.ok(u.up-d.up > 9,'up')
})
test('the picture keeps the face and ends in plain skin',()=>{
  const width = 600, height = 800, data = new Uint8ClampedArray(width*height*4), v = turn(average,0,0,26)
  for (let i = 0; i < data.length; i += 4) { const x = i/4%width, red = x > 300; data.set(red ? [210,140,110,255] : [190,140,110,255],i) }
  const points = Float32Array.from({length:2*COUNT},(_,i)=>i%2 ? -v[3*((i-1)/2)+1] : v[3*(i/2)])
  const made = paint([{data,width,height,points}],shape([v]),128)
  assert.ok(made.skin[0] > 185 && made.skin[0] < 215 && made.skin[1] === 140)
  const at = i => { const o = 4*(Math.min(127,Math.floor(places[2*i+1]*128))*128+Math.min(127,Math.floor(places[2*i]*128))); return made.data[o] }
  assert.ok(at(425) > at(205)+12,'left and right stay put')
})
test('only a face gets in, and only with the key',async()=>{
  const good = pack({points:average,skin:[1,2,3],texture:'data:image/jpeg;base64,AAAA',face:'data:image/jpeg;base64,AAAA'})
  assert.equal(unpack(good).points.length,3*COUNT)
  for (const bad of [null,{},{...good,points:[1]},{...good,skin:[1,2,999]},{...good,texture:'https://x.y/z.jpg'},{...good,points:good.points.map(()=>NaN)}]) assert.equal(unpack(bad),null)
  const code = fresh(); assert.deepEqual(read(new URL(address(code)).hash),code); assert.equal(read('#here'),null)
  const sent = await seal(code.key,good); assert.deepEqual(await unseal(code.key,sent),good)
  await assert.rejects(unseal(fresh().key,sent))
})
test('every hairstyle grows, stays off the eyes and answers the sliders',async()=>{
  const {cuts,grow,own,readHair} = await import('../src/face/hair.js'), C = [0,1600,5], ball = ()=>95
  assert.ok(Object.keys(cuts).length >= 14)
  for (const [id,[,cut]] of Object.entries(cuts)) for (const tune of [{},{length:1,volume:1,curl:1},{length:-1,volume:-1,curl:-1}]) {
    const h = grow(cut,ball,C,tune), n = h.position.length/3
    assert.ok(n > 500 && n < 60000,id+' '+n); assert.ok(h.position.every(Number.isFinite),id); assert.ok(h.index.every(i=>i < n),id)
    for (let i = 0; i < n; i++) { const [x,y,z] = h.position.slice(3*i,3*i+3); assert.ok(!(Math.abs(x) < 40 && y > 1605 && y < 1628 && z > 70),id+' over the eyes') }
  }
  const low = (id,length) => { const y = grow(cuts[id][1],ball,C,{length}).position.filter((_,i)=>i%3 === 1); return y.reduce((a,b)=>Math.min(a,b)) }
  assert.ok(low('long',.5) < low('long',-.5)-60)
  assert.equal(readHair({rgb:[1,2,999]}),null); assert.equal(readHair(null),null)
  assert.equal(own(readHair({rgb:[1,2,3],bald:true})),null)
  assert.equal(readHair({rgb:[1,2,3],end:1e9}).end,330)
})
test('hair is read from a photograph: long, short and none',async()=>{
  const {measure} = await import('../src/face/read.js'), width = 500, height = 700, k = 1, points = new Float32Array(936)
  for (const [i,x] of [[33,-46],[133,-17],[362,17],[263,46]]) { points[2*i] = 250+k*x; points[2*i+1] = 300 }
  const draw = inside => { const mask = new Uint8Array(width*height), data = new Uint8ClampedArray(4*width*height).fill(200)
    for (let py = 0; py < height; py++) for (let px = 0; px < width; px++) if (inside(px-250,300-py)) { const o = py*width+px; mask[o] = 1; data.set([90,60,40,255],4*o) } return measure({data,width,height,mask,points}) }
  const cap = (x,y) => y > 45 && Math.hypot(x/85,y/125) < 1
  const short = draw(cap), long = draw((x,y)=>cap(x,y) || Math.abs(x) > 62 && Math.abs(x) < 92 && y < 60 && y > -150), none = draw(()=>false)
  assert.equal(short.end,null); assert.ok(Math.abs(long.end-150) < 12,String(long.end)); assert.deepEqual(long.rgb,[90,60,40]); assert.equal(none.bald,true)
})
