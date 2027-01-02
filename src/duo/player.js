// The second player on this screen: a body, a view, a rope and wings of their
// own in the same city, moved by a second controller or half the keyboard.
import {PerspectiveCamera} from 'three'
import {createMotor} from '../game/motor.js'
import {createLens} from '../game/camera.js'
import {createFiber} from '../game/fiber.js'
import {shot} from '../game/shot.js'
import {wings} from '../game/motion/wings.js'
import {wingsuit} from '../player/wingsuit.js'
import {onSigns} from '../player/signs.js'
import {canyon} from '../render/canyon.js'
import {second,shared} from './second.js'

// Which controller is the second player's: the other one of two, or the only
// one, with the first player on the keyboard.
export function choose(pads,mine){
  const list=[...pads??[]].filter(g=>g?.connected&&g.mapping==='standard'&&g.axes.length>=4)
  if(!list.length)return null
  return (list.find(g=>g.index!==mine&&list.length>1)??list[0]).index
}
const A=1,B=2,X=4,Y=8,LB=16,RB=32,LT=64,RT=128,LS=1<<10,RS=1<<11,MENU=1<<9|1<<16|1<<17
const bent=(x,y,dead)=>{const d=Math.hypot(x,y);return d<dead?[0,0]:[x,y].map(v=>v*Math.min(1,(d-dead)/(1-dead))/d)}
// What a controller asks for, from its buttons as bits and its sticks.
export function padInput(bits,was,axes,ground){
  const [x,y]=bent(axes[0],axes[1],.16),[u,v]=bent(axes[2],axes[3],.14),zip=!!(bits&LT&&bits&RT)&&!ground,down=bits&~was
  return {x,y:-y,run:!!(bits&(LT|RT)),jump:!!(bits&A)||zip,grip:!!(bits&RT)&&!zip&&!ground,dive:!!(bits&(B|LS)),
    dx:-u*2.8,dy:v*1.6,wings:!!(down&Y),shoot:!!(down&(RB|X)),face:!!(down&RS),zoom:!!(down&LB),menu:!!(down&MENU)}
}
// And the keyboard's right side: arrows move, and the view follows by itself.
export function keyInput(keys,was){
  const on=c=>keys.has(c),hit=c=>on(c)&&!was.has(c)
  return {x:on('ArrowRight')-on('ArrowLeft'),y:on('ArrowUp')-on('ArrowDown'),run:true,jump:on('Enter'),grip:on('ShiftRight'),dive:on('Slash'),
    dx:(on('KeyK')-on('KeyL'))*2.2,dy:0,wings:hit('Period'),shoot:hit('Comma'),face:hit('Semicolon'),zoom:false,menu:false}
}
// Made once and kept: whoever plays comes in with enter() and goes with leave().
export function guest(ctx,game,{pause}){
  let actor=null
  const camera=new PerspectiveCamera(44,1,.097,7800)
  const motor=createMotor(ctx,{sticky:true}),lens=createLens(camera,motor,ctx)
  const wing=wings(motor,{edges:ctx.edges}),suit=wingsuit(ctx),fiber=createFiber(ctx),shoot=shot(ctx,motor,lens,camera)
  const shade=canyon(ctx.towers??ctx.kept,ctx.canyon),standoff=onSigns(Object.create(ctx,{shapes:{value:ctx.kept}}))
  const keys=new Set(),idle={x:0,y:0,zoom:0}
  let bits=0,old=new Set(),held={jump:false,grip:false},night=0,tick=0
  const press=e=>{
    if(!second.keys||!shared.has(e.code))return
    if(e.type==='keydown'&&!game.state.paused)keys.add(e.code);else keys.delete(e.code)
  }
  const clear=()=>keys.clear()
  function enter(next){
    actor=next
    bits=~0;old=new Set();held={jump:false,grip:false}
    addEventListener('keydown',press);addEventListener('keyup',press);addEventListener('blur',clear)
    actor.root.visible=true
    ctx.scene.add(actor.root)
  }
  function read(){
    const ground=['ground','land'].includes(motor.action.mode)
    if(second.pad!==null){
      const g=navigator.getGamepads?.()[second.pad]
      if(!g?.connected)return {...idle,lost:true}
      const was=bits
      bits=0
      for(let i=0;i<18;i++)if(g.buttons[i]?.pressed||g.buttons[i]?.value>.3)bits|=1<<i
      return padInput(bits,was,g.axes,ground)
    }
    const was=old
    old=new Set(keys)
    return keyInput(keys,was)
  }
  function reset(position,heading,view){
    wing.close();motor.reset(position,heading,game.t)
    actor.root.position.copy(motor.position);lens.reset(view);fiber.reset();shoot.reset()
    keys.clear()
  }
  // One beat of the game. `still`: held at the start of a race.
  function step(t,dt,still,target){
    let w=read()
    const lost=!!w.lost
    if(w.menu){bits=~0;pause();return {lost}}
    if(still)w={...w,x:0,y:0,jump:false,grip:false,dive:false,wings:false,shoot:false}
    if(w.zoom)lens.look({zoom:[2.4,-5.6,3.2][tick++%3]})
    if(w.face)lens.face()
    lens.assist=second.pad===null
    lens.look({dx:(w.dx||0)*dt,dy:(w.dy||0)*dt})
    if(w.wings)wing.toggle(lens.yaw)
    if(w.shoot)shoot.fire(t)
    const input={x:w.x||0,y:w.y||0,walk:false,run:!!w.run,jump:!!w.jump,jumpDown:!!w.jump&&!held.jump,
      grip:!!w.grip,gripDown:!!w.grip&&!held.grip,gripUp:!w.grip&&held.grip,dive:!!w.dive&&!w.grip,whip:0,aim:false}
    held={jump:input.jump,grip:input.grip}
    motor.step(t,dt,wing.before(input),lens.yaw,lens.pitch)
    const veer=wing.after(dt,input,lens.yaw)
    if(veer)lens.look({dx:veer})
    if(motor.action.swivel)lens.look({dx:motor.action.swivel})
    actor.root.position.copy(motor.position).add(standoff(motor.position,motor.action,dt))
    lens.update(dt,input,actor.root.position,target)
    night=shade(motor.position,motor.velocity,dt)
    shoot.before();suit.before(actor)
    actor.root.rotation.y=motor.yaw
    motor.limits.gather(motor.position)
    actor.limits=motor.limits
    actor.update(t,dt,motor.runSpeed,false,motor.action)
    suit.after(actor,wing,dt,t)
    fiber.step(t,dt,motor,actor,camera,shoot)
    return {lost}
  }
  // Their half of the picture, with the light and focus where they are.
  function draw(){
    const {u}=ctx,was=[u.focus.value,u.vision.value,u.night.value]
    u.focus.value=lens.focus;u.vision.value=lens.flight
    u.night.value=u.dusk.value+(1-u.dusk.value)*night*(1-.8*u.day.value)
    ctx.renderOther(camera,actor,motor.action)
    ;[u.focus.value,u.vision.value,u.night.value]=was
  }
  function leave(){
    removeEventListener('keydown',press);removeEventListener('keyup',press);removeEventListener('blur',clear)
    wing.close();suit.before(actor);shoot.reset();fiber.reset()
    suit.mesh.visible=false
    ctx.scene.remove(actor.root)
    keys.clear()
  }
  return {motor,lens,camera,enter,get actor(){return actor},reset,step,draw,leave}
}
