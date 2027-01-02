import {makePlayer} from '../player/index.js'
import {away} from '../player/cut.js'
import {onSigns} from '../player/signs.js'
import {createMotor} from './motor.js'
import {createLens} from './camera.js'
import {createFiber} from './fiber.js'
import {createRoutes} from './routes.js'
import {ends} from './dances.js'
import {wings} from './motion/wings.js'
import {shot} from './shot.js'
import {wingsuit} from '../player/wingsuit.js'
import {canyon} from '../render/canyon.js'
import {daylight} from '../render/day.js'

export const beat=1/60

// `first` is who plays from the start, {id,asset,look}, when it is not Rook.
export function play(ctx,asset,first,{sky='sunset'}={}){
  const {scene,u,camera}=ctx
  // Each person is built once, when first chosen, and kept for a change back.
  const cast=new Map()
  const build=(id,model,look,sewn=null)=>{
    if(!cast.has(id))cast.set(id,makePlayer(model,u,look,sewn))
    return cast.get(id)
  }
  // The same, with the costly cutting done in a worker first (player/cut.js):
  // for others in the city, made while the game plays. Anyone chosen in the
  // meantime is built at once, as before, and kept.
  const others=new Set()
  const later=async(id,model,look)=>{
    if(!cast.has(id)){
      const sewn=await away(model||asset,id)
      if(!cast.has(id))others.add(id)
      return build(id,model||asset,look,sewn)
    }
    return cast.get(id)
  }
  // Those built only for the others, let go when they are gone: out of the
  // GPU, and out of memory too but for Rook, whose model is the city's
  // own and cannot be cut again. Says who was let go, to be fetched again
  // if they are chosen.
  const textures=material=>new Set(Object.values(material?.uniforms??{}).map(u=>u?.value).filter(v=>v?.isTexture))
  function uncast(){
    const gone=[]
    for(const id of others){
      const made=cast.get(id)
      if(!made||made===actor)continue
      const body=made.root.getObjectByProperty('isSkinnedMesh',true)
      body?.geometry.dispose()
      if(id==='rook')continue
      others.delete(id)
      // Its paint, cloth and bones are its own; a texture the player is
      // drawn with too is left.
      const kept=textures(actor.root.getObjectByProperty('isSkinnedMesh',true)?.material)
      for(const texture of textures(body?.material))if(!kept.has(texture))texture.dispose()
      body?.skeleton.dispose()
      body?.customDepthMaterial?.dispose()
      body?.material.dispose()
      cast.delete(id)
      gone.push(id)
    }
    return gone
  }
  let playing=first?.id||'rook'
  let actor=build(playing,first?.asset||asset,first?.look)
  scene.add(actor.root)
  const motor=createMotor(ctx,{sticky:true})
  ctx.actor=actor
  ctx.action=motor.action
  const lens=createLens(camera,motor,ctx)
  const wing=wings(motor,{edges:ctx.edges}),suit=wingsuit(ctx)
  const fiber=createFiber(ctx),shoot=shot(ctx,motor,lens,camera)
  // The city's race, or a course a player made in its place (course below).
  const own=createRoutes(ctx)
  let routes=own
  const shade=canyon(ctx.towers??ctx.shapes,ctx.canyon)
  const standoff=onSigns(ctx)
  // What a second player's shade and footing are told by, kept small: the
  // whole list is emptied once the city has loaded (main.js).
  ctx.kept=ctx.shapes.filter(s=>s.tag==='trim'||s.tag==='building'&&s.w*s.d>=180&&s.y+s.h*.5>=44)
  const sun=daylight(ctx,{sky})
  const state={paused:false,paint:true,summit:false,
    get sky(){return sun.sky},set sky(next){sun.choose(next)},
    get night(){return sun.sky==='night'},set night(on){sun.choose(on?'night':'sunset')}}
  let frame=0,t=0,origin=0
  // What the player rides, if anything (rides/index.js).
  let seat=null
  // Whoever else is played here: a second player, friends, a past run (duo/).
  let pair=null

  function animate(first=false){
    const p=motor.position
    const wind=.50+Math.sin(t*.97+.052*p.x)*.13+Math.cos(t*1.59+.037*p.z)*.09
    u.time.value=t
    u.wind.value=Math.min(1,wind+.28*lens.flight+.118*Math.sin(2.19*t))
    u.focus.value=lens.focus
    u.vision.value=lens.flight
    const key=shade(p,motor.velocity,first?0:beat)
    const phase=sun.dusk
    u.dusk.value=phase
    u.night.value=phase+(1-phase)*key*(1-.8*sun.day)
    shoot.before()
    suit.before(actor)
    actor.root.rotation.y=motor.yaw
    // The solids the drawn figure may not enter, as the motor sees them now.
    motor.limits.gather(p)
    actor.limits=motor.limits
    actor.update(t,first?0:beat,motor.runSpeed,first,motor.action)
    suit.after(actor,wing,first?1:beat,t)
    actor.root.visible=!seat?.hidden
    if(!first&&Math.abs(p.y)<3.1&&actor.feet.contact)
      ctx.footfall?.(actor.feet,Math.min(1.,.3+motor.runSpeed*.113),t)
    fiber.step(t,first?0:beat,motor,actor,camera,shoot)
  }

  function reset({position,heading,view,start=0,scoreTime=start}={}){
    state.summit=false
    t=origin=start
    ctx.scoreOffset=scoreTime-start
    ctx.cut?.()
    frame=0
    sun.snap()
    routes.reset()
    wing.close()
    motor.reset(position,heading,start)
    actor.root.position.copy(motor.position).add(standoff(motor.position,motor.action,0))
    lens.reset(view)
    fiber.reset()
    shoot.reset()
    animate(true)
  }

  function step(input,look){
    if(state.paused)return
    t=origin+(++frame)*beat
    lens.look(look)
    if(look?.locked)input.locked=true
    // Dancing: any move, jump or swing ends it; the glide moves her back.
    if(actor.dancing){
      if(ends(input))actor.toggleDance()
      else {
        // On the spot while a race waits or runs: no dance moves her there.
        if(routes.state==='idle')input.glide=actor.travel
        // After each spin she faces the way she came: the next glide goes back.
        motor.yaw+=actor.flipDance()
      }
    }
    if(pair?.hold)input={...input,x:0,y:0,jump:false,jumpDown:false,grip:false,gripDown:false,gripUp:false,dive:false}
    if(seat)input=seat.before(input)
    // Carried through a door or in a seat, the body is moved for it.
    if(!seat?.still)motor.step(t,beat,wing.before(input),lens.yaw,lens.pitch)
    const veer=wing.after(beat,input,lens.yaw)
    if(veer)lens.look({dx:veer,locked:look?.locked})
    seat?.after(beat)
    // A thrown corner swing asks the view to come round with it.
    if(motor.action.swivel)lens.look({dx:motor.action.swivel,locked:look?.locked})
    // Climbing the face of an awning can carry the body well away
    // from the wall. The view and the rig must share that displacement.
    actor.root.position.copy(motor.position).add(standoff(motor.position,motor.action,beat))
    lens.update(beat,input,actor.root.position,routes.target)
    seat?.view?.(camera)
    routes.step(t,beat,motor,input)
    sun.step(beat)
    animate()
    pair?.step(t,beat)
  }

  function listen(){
    const {x,y,z}=motor.position
    const {mode,age,hand,tension,impact}=motor.action
    return {t,scoreTime:t+ctx.scoreOffset,x,y,z,yaw:lens.yaw,wind:u.wind.value,foot:actor.feet.contact,
      paused:state.paused,speed:mode==='ground'||mode==='land'||mode==='swim'?motor.runSpeed:motor.velocity.length(),
      mode,age,hand,tension,impact,vy:motor.velocity.y,act:actor.feet.act,peak:actor.pace.peak,
      corners:(motor.action.cornerLeft?1:0)|(motor.action.cornerRight?2:0),
      water:motor.action.water,splash:motor.action.splash,
      immersion:motor.action.immersion,splashAge:motor.action.splashAge,stroke:actor.feet.stroke??0,
      crossing:ctx.crossing===true,borough:ctx.borough===true,placed:ctx.placedSounds!==false,
      mark:routes.mark}
  }

  function render(dt,hide=false){
    u.paint.value=+(state.paint&&ctx.style!=='real')
    routes.draw(camera,{paused:state.paused,hide})
    ctx.render(t,dt,motor.position,actor)
    pair?.draw()
    routes.painted(dt,ctx.canvas)
  }

  // The race starts from the summit: the clock starts on leaving the roof.
  function summit(){
    // Look out toward the river, down at the first sphere. Keep Rook
    // aligned with forward input.
    const yaw=ctx.summit?.yaw??0
    reset({position:ctx.summit?.position??[94,460,294],heading:Math.PI+yaw,start:t,
      view:{yaw,pitch:.85,zoom:6.10}})
    state.summit=true
  }

  // Someone else takes the same place, pose and outfit. Without a model,
  // Rook from the scene pack.
  function swap(id,model,look){
    const next=build(id,model||asset,look)
    if(next===actor)return next
    // The one who leaves stops dancing, so they do not resume on return.
    if(actor.dancing)actor.toggleDance()
    next.root.position.copy(actor.root.position)
    next.root.rotation.copy(actor.root.rotation)
    next.wear(actor.outfit)
    scene.remove(actor.root)
    scene.add(next.root)
    actor=ctx.actor=next
    playing=id
    // The offline capture build measures whoever plays.
    if(typeof __CAPTURE__!=='undefined'&&__CAPTURE__)globalThis.rook=next
    animate(true)
    return next
  }

  // Race a course a player made (courses/) in place of the city's, or with
  // none the city's again. `race` and what the game reports stay the city's.
  function course(other){
    if((other||own)===routes)return
    routes.draw(camera,{hide:true})
    routes=other||own
  }

  reset()
  // A person built as the player is, without playing them: for others
  // drawn as the game's own character. The same one when they do play.
  const castOf=(id,model,look)=>build(id,model||asset,look)
  ctx.solidsNear=(x,z,r)=>motor.geo.query(x-r,z-r,x+r,z+r,[])
  return {lens,wing,shot:shoot,shoot:()=>!seat&&!state.paused&&!actor.dancing&&shoot.fire(t),sun,seat(next){seat=next},join(next){pair=next},get actor(){return actor},get playing(){return playing},swap,cast:castOf,castLater:later,uncast,motor,step,render,reset,summit,state,listen,race:own,web:fiber.dye,
    course,get routes(){return routes},get t(){return t},get challengeOn(){return own.active},get finished(){return own.finished}}
}
