import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {daylight,hour,held,LENGTH,skies} from '../src/render/day.js'
import {simulation,turnBack} from '../src/world/sidewalk/sim.js'

const prop=value=>({value})
const world=()=>({u:{sun:prop(new Vector3(.26,.225,-.94).normalize()),day:prop(0),dawn:prop(0)},bakes:0,rebake(){this.bakes++}})

test('sunset is exactly the sun the city was painted for',()=>{
  const ctx=world(),was=ctx.u.sun.value.clone();daylight(ctx,{sky:'sunset'})
  assert(ctx.u.sun.value.equals(was)&&ctx.u.day.value===0&&ctx.u.dawn.value===0)
})
test('the day has no jumps in it, and comes round to where it began',()=>{
  const n=4000,spin=a=>Math.atan2(Math.sin(a),Math.cos(a))
  for(let i=0;i<n;i++){
    const a=hour(i/n),b=hour((i+1)/n)
    for(const k of ['rise','day','dawn','dusk'])assert(Math.abs(a[k]-b[k])<.02,k+' at '+i/n)
    assert(Math.abs(spin(a.round-b.round))<.02,'round at '+i/n)
  }
  assert(hour(held.night).dusk===1&&hour(held.morning).day>.95&&hour(.28).rise>.75)
})
test('the moving sun crosses from one side to the other and casts its shadows again as it goes',()=>{
  const ctx=world(),sun=daylight(ctx,{sky:'moving'}),from=ctx.u.sun.value.clone()
  for(let i=0;i<LENGTH*.5*10;i++)sun.step(.1)
  assert(ctx.u.sun.value.z<-.8&&from.z>.5&&ctx.bakes>30&&ctx.bakes<250,ctx.bakes+' bakes')
})
test('each hour chosen is come to and then stays',()=>{
  const ctx=world(),sun=daylight(ctx,{sky:'moving'})
  for(const sky of [...skies.slice(1),'sunset']){
    sun.choose(sky);for(let i=0;i<300;i++)sun.step(1/60)
    assert.equal(sun.c,held[sky]);const n=ctx.bakes;for(let i=0;i<300;i++)sun.step(1/60);assert.equal(ctx.bakes,n)
  }
})
const walker=(x,seed)=>({x,y:0,z:0,yaw:Math.PI/2,dir:1,role:'walk',seed,speed:1.2,offset:x,stride:1.2,scale:1,phase:0,slip:0,route:{length:200}})
test('people run from a fright, and walk again after it',()=>{
  const sim=simulation(),near=walker(4,2.3),far=walker(60,2.3),p={x:200,y:0,z:0}
  p.x=30;sim.frighten(0,0,0,0)
  let ran=0
  for(let f=0;f<900;f++){sim.think([near,far],f/60,1/60,p,f);if(near.role==='jog')ran++;assert.notEqual(far.role,'jog')}
  assert(ran>120);assert.equal(near.role,'walk')
})
test('turning round leaves a walker where they are',()=>{
  const a=walker(30,1.7),at=(a,t)=>{const d=t*a.speed+a.offset+.739*Math.sin(a.seed+t*.173)+.46*Math.sin(a.seed*2+t*.131),m=(d%200+200)%200;return a.dir<0?200-m:m}
  for(const t of [3,50,333]){const was=at(a,t);turnBack(a,t);assert(Math.abs(at(a,t)-was)<1e-6)}
})
