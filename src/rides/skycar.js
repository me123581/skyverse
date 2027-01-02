// A trip by air tram: in through the sliding doors from the platform, a ticket
// to the reader, a place on the bench, the far station on the map, and out
// again on the other side of the river. Like the train's (rail.js), with the
// cabin's own frame: across it in u, along it in v.
import { clock } from '../world/rail/clock.js'
import { inward, outward } from './room.js'
import { pass } from './door.js'

const ease = t => { const k = Math.min(1,Math.max(0,t)); return k*k*(3-2*k) }
const mix = (a,b,k) => a+(b-a)*k
// Which end a cabin stands at, 0 or 1, given where the first one is.
export const endOf = (car,d) => d ? car ? 1-d.end : d.end : null
// Seconds from now until `car` has just come to rest at `end`, or null.
export function wait(dwelling,car,t,end,most = 400) {
  for (let s = 0; s < most; s += .5) { const d = dwelling(t+s); if (d && endOf(car,d) === end && d.age < 1) return s }
  return null
}

export function skycar(h,o) {
  const {ctx,game} = h, {motor,lens} = game, car = o.id%100 === 0 ? 0 : 1, side = car ? -1 : 1
  const body = () => ctx.trams(game.t).find(b=>b.id === o.id), dwell = () => ctx.tramDwell(game.t)
  // The bench is along the wall across from the door; each cabin is the
  // other's mirror image.
  const bench = [-.35,.3,.95].map(z=>({x:-side*1.14,z:side*z}))
  let b = body(), d = dwell(), phase = o.walk ? 'walk' : 'free', t = 0, seat = null, dest = null, path = null, pace = 0, beeped = false, settling = false
  const ticket = pass(ctx)
  const to = name => { phase = name; t = 0; path = null; pace = 0; beeped = false }
  const pose = name => { const a = game.actor; if (name) a.playDance(name); else if (a.posed) a.toggleDance() }
  const floor = () => ({x:b.x,y:b.y-1.5+.27,z:b.z,yaw:b.yaw})
  const at = (u,v) => outward(floor(),u,v)
  const post = () => ({x:b.x,y:b.y,z:b.z,yaw:b.yaw,vx:b.vx,vz:b.vz,speed:Math.hypot(b.vx,b.vz)})
  const hero = (x,y,z,yaw,run = 0) => { motor.position.set(x,y,z); motor.yaw = yaw; motor.runSpeed = run; if (motor.action.mode !== 'ground') motor.stand() }
  const ground = (x,z) => h.floor(x,floor().y+.3,z)?.y ?? floor().y
  const standing = () => !!d && d.left > .6
  // The cabin does not leave while somebody is in its doorway.
  const hold = dt => { if (d && d.age > 1.7) clock.tram -= dt }
  const facing = (u,v,a,c) => { const [x,z] = at(u,v), [x1,z1] = at(a,c); return Math.atan2(x1-x,z1-z) }
  function stroll(points,dt) {
    path ??= {s:0,points:[inward(floor(),motor.position.x,motor.position.z),...points]}
    pace = Math.min(2.1,pace+dt*6); path.s += pace*dt
    let left = path.s
    for (let i = 1; i < path.points.length; i++) {
      const a = path.points[i-1], c = path.points[i], l = Math.hypot(c[0]-a[0],c[1]-a[1])
      if (left < l) {
        const k = left/l, u = mix(a[0],c[0],k), v = mix(a[1],c[1],k), [x,z] = at(u,v)
        hero(x,Math.abs(u) > 1.75 ? ground(x,z)+.02 : floor().y+.01,z,facing(...a,...c),1.9)
        return false
      }
      left -= l
    }
    const e = path.points.at(-1), [x,z] = at(...e); hero(x,Math.abs(e[0]) > 1.75 ? ground(x,z)+.02 : floor().y+.01,z,motor.yaw,0)
    return true
  }
  const inwards = () => facing(seat.x,seat.z,0,seat.z)
  const perch = s => [s.x+side*.3,s.z]
  function rest() {
    if (phase !== 'rise' && !game.actor.posed) pose('sit')
    const [x,z] = at(...perch(seat)); hero(x,floor().y+.01,z,inwards())
  }
  const ends = () => ctx.tramEnds ?? []
  // The stations in the order it calls at them, without the one it stands at.
  const stops = () => { const here = endOf(car,d); return ends().map((s,end)=>({...s,end,in:end === here ? null : wait(ctx.tramDwell,car,game.t,end)})).filter(s=>s.in !== null).sort((a,b)=>a.in-b.in).slice(0,1) }
  const choose = () => h.map(stops())
  function step(dt,input) {
    t += dt
    b = body() ?? b; d = dwell()
    if (settling && t > .3 && (h.ready(b.x,b.z) || t > 7)) settling = false
    if (phase === 'walk') {
      hold(dt)
      if (stroll([[side*2.5,0],[side*1.5,0]],dt)) { h.settle('tram'); h.stand(side*.95,0); to('in') }
    } else if (phase === 'in') {
      hold(dt)
      if (stroll([[side*.9,0]],dt)) { pose('ticket'); to('scan') }
    } else if (phase === 'scan') {
      hold(dt)
      const [x,z] = at(side*.9,0); hero(x,floor().y+.01,z,facing(side*.9,0,side*1.25,-side*.85))
      if (t > .85 && !beeped) { beeped = true; h.beep(); h.say('Ticket OK. Welcome aboard!',3) }
      if (t > 1.8) { pose(null); h.stand(side*.9,0); to('free'); h.say('Take a place on the bench',5) }
    } else if (phase === 'free') { ticket.hide(); return h.room(dt,input) }
    else if (phase === 'sit') {
      const [u0,v0] = path?.from ?? inward(floor(),motor.position.x,motor.position.z)
      path ??= {from:[u0,v0],yaw:motor.yaw}
      const k = ease(t/.9), [u,v] = perch(seat), [x,z] = at(mix(path.from[0],u,k),mix(path.from[1],v,k))
      hero(x,floor().y+.01,z,path.yaw+h.turn(inwards(),path.yaw)*k,k < .6 ? 1 : 0)
      if (t > .35 && !beeped) { beeped = true; pose('sit') }
      if (t > 1.2) { lens.look({dx:h.turn(inwards(),lens.yaw)}); to('seated'); choose() }
    } else if (phase === 'seated' || phase === 'ride') {
      rest()
      if (phase === 'ride' && !settling && d && endOf(car,d) === dest.end && d.age > .6) { h.say(dest.name,4); h.beep(); to('rise') }
    } else if (phase === 'rise') {
      hold(dt); rest()
      if (!beeped) { beeped = true; pose(null) }
      if (t > .6) leave()
    } else if (phase === 'off') {
      hold(dt)
      if (stroll([...seat ? [[0,seat.z],[0,0]] : [],[side*1.4,0],[side*2.5,0],[side*3.6,0]],dt) && t > .5) { lens.look({dx:h.turn(motor.yaw,lens.yaw)}); h.finish({x:motor.position.x,y:motor.position.y,z:motor.position.z}) }
    }
    ticket.ticket(game.actor.root,phase === 'scan' && t > .25 && t < 1.6)
    ticket.lamp(phase === 'scan' && beeped ? [...at(side*1.3,-side*.9),floor().y+1.16] : null)
  }
  function leave() { h.unsettle(); to('off') }
  function pick(stop) {
    if (!stop || settling || !['seated','ride'].includes(phase)) return
    dest = stop; to('ride'); h.say('Next stop for you: '+stop.name,4)
  }
  function skip() {
    if (phase !== 'ride' || settling) return
    const s = wait(ctx.tramDwell,car,game.t,dest.end)
    if (s > 3) { clock.tram += s; b = body() ?? b; h.moved(); settling = true; t = 0 }
  }
  const up = () => { dest = null; pose(null); h.stand(...perch(seat).map((v,i)=>i ? v : side*-.35)); seat = null; to('free') }
  const spot = () => { const m = h.me(); let best = null, far = 1.5; for (const s of bench) { const q = Math.hypot(m.x-s.x,m.z-s.z); if (q < far) { far = q; best = s } } return best }
  function buttons() {
    const off = {text:'Get off',do(){ if (game.actor.posed) pose(null); leave() }}, roof = {text:'Climb out on the roof',do(){ ticket.hide(); h.out() }}
    if (phase === 'free') { const s = spot(), go = standing() ? off : roof; return s ? [{text:'Sit down',do(){ seat = s; to('sit') }},go] : [go,null] }
    if (phase === 'seated') return [{text:'Choose a station',do:choose},{text:'Stand up',do:up}]
    if (phase === 'ride' && !settling) return [{text:'Skip the ride',do:skip},{text:'Stand up',do:up}]
    return [null,null]
  }
  const hint = () => phase === 'ride' && !settling ? 'To '+dest.name : phase === 'seated' ? 'Pick where to go' : ''
  function view(camera,V) {
    const f = floor(), p = (u,y,v) => { const [x,z] = at(u,v); return V(x,f.y+y,z) }
    if (['walk','off'].includes(phase)) return h.film(camera,p(side*4.3,1.9,3),p(side*1.4,1.1,0),58)
    if (['in','scan'].includes(phase)) return h.film(camera,p(-side*.75,1.75,-side*1.35),p(side*1.05,1.15,-side*.25),62)
    if (['sit','seated','ride','rise'].includes(phase)) {
      const turn = h.turn(lens.yaw,inwards())
      return h.film(camera,p(side*.5,1.75,seat.z-side*1.75),p(seat.x,.95,seat.z+.8*Math.sin(turn)*side),64)
    }
  }
  return {step,view,floor,buttons,hint,pick,skip,post,anywhere:()=>false,seats(){},leaves(){},drift:()=>false,away(){},end(){ ticket.hide(); pose(null) },
    get phase(){return phase},get inside(){return true},get kind(){return 'tram'},get box(){return b},
    get stops(){return phase === 'seated' || phase === 'ride' ? stops() : []},get dest(){return dest},get picking(){return phase === 'seated' || phase === 'ride'},get light(){return ticket.light}}
}
