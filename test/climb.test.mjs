// Hands that hold on: a wall is climbed with no rope and never let go by itself.
import test from 'node:test'
import assert from 'node:assert/strict'
import {createMotor} from '../src/game/motor.js'
const box=(x,y,z,w,h,d,o={})=>({x,y,z,w,h,d,yaw:0,tag:'building',grip:true,roof:true,camera:true,player:true,...o})
const ground=box(0,-1,0,400,2,400,{tag:'road',grip:false}),tower=box(0,30,-10,24,60,12)
const ctx=(...more)=>({shapes:[ground,tower,...more],waterAt:()=>false,edges:[['x',-4e3,1],['x',4e3,-1],['z',-4e3,1],['z',4e3,-1]]})
function climber(world,sticky=true){
  const motor=createMotor(world,{sticky});let t=0
  motor.reset([0,0,2],Math.PI)
  return {motor,run(seconds,hands={}){for(let i=0;i<seconds*60;i++,t+=1/60)motor.step(t,1/60,{x:0,y:0,run:false,walk:false,grip:false,jump:false,dive:false,...hands},0,0);return motor.position.clone()}}
}
test('it climbs, holds still for as long as the hands are off, edges along, comes down and kicks off',()=>{
  const {motor,run}=climber(ctx())
  const up=run(4,{y:1});assert.equal(motor.action.mode,'wall');assert.ok(up.y>8,up.y)
  const held=run(20);assert.equal(motor.action.mode,'wall');assert.ok(Math.abs(held.y-up.y)<.2&&Math.hypot(held.x-up.x,held.z-up.z)<.2)
  const along=run(1,{x:1});assert.equal(motor.action.mode,'wall');assert.ok(Math.abs(along.x-held.x)>2)
  run(6,{x:1});assert.equal(motor.action.mode,'wall');assert.ok(Math.abs(motor.position.x)<12.7,'no further than the edge')
  const y=motor.position.y,down=run(.6,{y:-1});assert.ok(down.y<y-2);assert.equal(motor.action.mode,'wall')
  run(.1,{jump:true,jumpDown:true});assert.notEqual(motor.action.mode,'wall')
})
test('it goes up and over the top, and down to the street',()=>{
  const a=climber(ctx());let top=0;for(let i=0;i<28;i++)top=Math.max(top,a.run(.5,{y:1}).y);assert.ok(top>=59.9,top)
  const b=climber(ctx());b.run(2,{y:1});b.run(6,{y:-1});assert.ok(b.motor.position.y<.3,b.motor.position.y);assert.equal(b.motor.action.mode,'ground')
})
test('a ledge that juts out is climbed around',()=>{
  const c=climber(ctx(box(0,12,-3,24,.6,2,{tag:'cornice',grip:false})))
  c.run(8,{y:1});assert.ok(c.motor.position.y>14,c.motor.position.y+' '+c.motor.action.mode)
})
test('a dive lets go',()=>{const c=climber(ctx());c.run(3,{y:1});c.run(.1,{dive:true});assert.equal(c.motor.action.mode,'air')})
