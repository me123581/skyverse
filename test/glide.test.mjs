import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {wings,TOP} from '../src/game/motion/wings.js'
import {water} from '../src/game/motion/water.js'

const dt=1/60
function glide(velocity,input,seconds){
  const m={position:new Vector3(0,300,0),velocity:new Vector3(...velocity),action:{mode:'air',age:1},yaw:0},w=wings(m),seen=[]
  w.toggle(0)
  let last=m.velocity.clone(),jolt=0
  for(let i=0;i<seconds*60;i++){
    m.velocity.y-=23.5*dt;w.after(dt,input(i*dt),0)
    jolt=Math.max(jolt,m.velocity.distanceTo(last));last.copy(m.velocity);m.position.addScaledVector(m.velocity,dt)
    seen.push({y:m.position.y,speed:w.speed,lean:w.lean,pitch:w.pitch})
  }
  return {jolt,seen}
}
test('the wings open without a jolt, from a run of speed or a hard fall',()=>{
  for(const v of [[0,0,-30],[0,-45,-10],[12,8,-20]])assert(glide(v,()=>({}),3).jolt<2.2)
})
test('a dive is paid back in height, never in more than it gave',()=>{
  const {seen}=glide([0,0,-25],t=>t<2?{y:1}:t<4.5?{y:-1}:{},7),low=Math.min(...seen.map(s=>s.y)),after=Math.max(...seen.slice(150).map(s=>s.y))
  assert(after-low>15&&after<300);assert(seen.every(s=>s.speed<=TOP))
})
test('a turn leans in and comes level again',()=>{
  const {seen}=glide([0,0,-30],t=>t<1.5?{x:1}:{},4);assert(Math.max(...seen.map(s=>Math.abs(s.lean)))>.5&&Math.abs(seen.at(-1).lean)<.1)
})
test('a swimmer sprints, goes under while the dive is held and comes up again',()=>{
  const p=new Vector3(0,-22.2,0),v=new Vector3(),a={},go=new Vector3(0,0,-1)
  const w=water(()=>true,{below:()=>null,clear:()=>true,move:(p,v,dt)=>{p.addScaledVector(v,dt);return {}}},p,v,a)
  w.reset()
  const swim=(input,s)=>{for(let i=0;i<s*60;i++)w.swim(dt,go,input,()=>{},go);w.observe();return {pace:Math.hypot(v.x,v.z),deep:a.immersion}}
  const top=swim({run:true},2),under=swim({run:true,dive:true},2),up=swim({run:true},2)
  assert(top.pace>11&&top.deep<.8);assert(under.deep>2.2&&under.pace>top.pace);assert(up.deep<.85)
})
