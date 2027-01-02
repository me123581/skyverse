// A trip by train or air tram. It runs by its own timetable: the hero walks
// in through the open doors, holds a ticket to the reader, finds a seat,
// picks a station on the map, rides there or skips the ride, and walks out
// on the platform. The train waits only while somebody is in its doorway.
import { clock } from '../world/rail/clock.js'
import { opened } from '../world/rail/doors.js'
import { inward, outward, stand } from './room.js'
import { coach } from './interior.js'
import { pass } from './door.js'

export const PITCH = 18.6, doors = [-6.9,-2.3,2.3,6.9]
const ease = t => { const k = Math.min(1,Math.max(0,t)); return k*k*(3-2*k) }
const mix = (a,b,k) => a+(b-a)*k
// Where a door is best to get in: which coach of `n`, which door, for a point
// `u` metres along the train from its middle.
export function nearest(n,u) {
  let best = null, far = Infinity
  for (let i = 0; i < n; i++) for (const d of doors) {
    const c = (i-(n-1)/2)*PITCH, w = Math.abs(c+d-u)
    if (w < far) { far = w; best = {coach:c,door:d} }
  }
  return best
}
// Seconds from now until box `i` of a timetable stands at `there`, or null.
export function until(boxes,i,t,there,most = 900) {
  for (let s = 0; s < most; s += .5) {
    const b = boxes(t+s)[i]
    if (b && b.inside !== false && there(b) && b.dwell !== null && b.dwell > -3.2 && b.dwell < 1) return s
  }
  return null
}

// `h`: what the rides lend it (index.js). `o`: {id, walk}: the train, and
// whether it is boarded from the platform or from its roof.
export function railway(h,o) {
  const {ctx,game} = h, {motor,lens} = game, seats = coach.seats
  const box = () => { const b = h.trains(game.t)[o.id]; return b && b.inside !== false ? b : null }
  let b = box(), phase = o.walk ? 'walk' : 'free', t = 0, seat = null, dest = null, stops = [], path = null, pace = 0, beeped = false, black = false, off = 0, door = 0, last = b, free = [], gone = false
  const ticket = pass(ctx), key = b.rail, side = b.direction
  const to = name => { phase = name; t = 0; path = null; pace = 0 }
  const pose = name => { const a = game.actor; if (name) a.playDance(name); else if (a.posed) a.toggleDance() }
  const local = () => inward({x:b.x,z:b.z,yaw:b.yaw||0},motor.position.x,motor.position.z)
  const n = Math.max(1,Math.round(b.w/PITCH))
  {
    const spot = nearest(n,local()[0])
    off = spot.coach; door = spot.door
  }
  const floor = () => ({x:b.x+Math.cos(b.yaw||0)*off,y:b.y-1.8+.86,z:b.z-Math.sin(b.yaw||0)*off,yaw:b.yaw||0})
  const at = (u,v) => outward(floor(),u,v)
  const post = () => ({x:b.x,y:b.y,z:b.z,yaw:b.yaw||0,vx:b.vx,vz:b.vz,speed:Math.hypot(b.vx,b.vz)})
  const hero = (x,y,z,yaw,run = 0) => { motor.position.set(x,y,z); motor.yaw = yaw; motor.runSpeed = run; if (motor.action.mode !== 'ground') motor.stand() }
  const standing = () => b.dwell !== null && b.dwell > 1.2 && b.dwell < 15
  // Nobody is shut in the doors: the clock of its railway stands meanwhile.
  const hold = dt => { if (b.dwell !== null && b.dwell > 1.6 && b.dwell < 16) clock[key] -= dt }
  const ground = (x,z) => h.floor(x,floor().y,z)?.y ?? floor().y
  // Along a way of [u, v] points in the coach's frame, at a walk. True once there.
  function stroll(points,dt) {
    path ??= {s:0,points:[inward(floor(),motor.position.x,motor.position.z),...points]}
    let left = path.s += 1.9*dt
    for (let i = 1; i < path.points.length; i++) {
      const [a,c] = [path.points[i-1],path.points[i]], l = Math.hypot(c[0]-a[0],c[1]-a[1])
      if (left < l) {
        const k = left/l, u = mix(a[0],c[0],k), v = mix(a[1],c[1],k), [x,z] = at(u,v), [x0,z0] = at(...a), [x1,z1] = at(...c)
        hero(x,Math.abs(v) > 1.45 ? ground(x,z)+.02 : floor().y+.01,z,Math.atan2(x1-x0,z1-z0),1.9)
        return false
      }
      left -= l
    }
    const [x,z] = at(...path.points.at(-1)); hero(x,Math.abs(path.points.at(-1)[1]) > 1.45 ? ground(x,z)+.02 : floor().y+.01,z,motor.yaw,0)
    return true
  }
  const across = s => { const [x0,z0] = at(s.x,0), [x1,z1] = at(s.x,-Math.sign(s.z)); return Math.atan2(x1-x0,z1-z0) }
  function rest() {
    if (phase !== 'rise' && !game.actor.posed) pose('sit')
    const [x,z] = at(seat.x,seat.z-Math.sign(seat.z)*.36); hero(x,floor().y+.01,z,across(seat))
  }
  const name = s => s?.name || 'Next station'
  function list() {
    const mine = (ctx.metro ?? []).filter(s=>s.rail === b.rail && (b.rail === 'main' || s.way === b.way))
    const along = s => (s.x-b.x)*Math.cos(b.yaw||0)*b.direction-(s.z-b.z)*Math.sin(b.yaw||0)*b.direction
    // In the order it calls at them, from the next one on.
    const next = b.rail === 'main' ? mine.filter(s=>along(s) > 30) : mine.filter(s=>b.dwell !== null && b.station !== null ? (s.station-b.station)*b.direction > 0 : along(s) > 60)
    return next.sort((p,q)=>b.rail === 'main' ? along(p)-along(q) : (p.station-q.station)*b.direction)
  }
  const there = s => x => b.rail === 'main' ? x.station === s.x : x.station === s.station && x.way === s.way
  function choose() { stops = list(); h.map(stops) }

  function step(dt,input) {
    last = b
    const now = box()
    t += dt
    // Into the barn at the end, or past the last of the city.
    if (!now || phase !== 'off' && phase !== 'walk' && !h.within(now)) { if (!gone) { gone = true; pose(null); h.say('End of the line!'); h.out() } return }
    b = now
    ctx.boarded = b
    if (phase === 'walk') {
      hold(dt)
      if (stroll([[door,side*2.35],[door,side*1.2]],dt)) { h.settle('train'); h.stand(door,side*.55); h.riders(list => list.filter(r=>Math.hypot(r.x-door,r.z-side*.5) > .9)); to('in') }
    } else if (phase === 'in') {
      hold(dt)
      if (stroll([[door,side*.5]],dt)) { pose('ticket'); beeped = false; to('scan') }
    } else if (phase === 'scan') {
      hold(dt)
      const [x,z] = at(door,side*.5), [x1,z1] = at(door+.8,side*.75); hero(x,floor().y+.01,z,Math.atan2(x1-x,z1-z))
      if (t > .85 && !beeped) { beeped = true; h.beep(); h.say('Ticket OK. Welcome aboard!',3) }
      if (t > 1.8) { pose(null); h.stand(door,side*.5); to('free'); h.say('Find an empty seat and sit down',5) }
    } else if (phase === 'free') { ticket.hide(); return h.room(dt,input) }
    else if (phase === 'sit') {
      const s = seat, [u0,v0] = path?.from ?? inward(floor(),motor.position.x,motor.position.z)
      path ??= {from:[u0,v0],yaw:motor.yaw}
      const k = ease(t/.9), [x,z] = at(mix(path.from[0],s.x,k),mix(path.from[1],s.z-Math.sign(s.z)*.36,k))
      hero(x,floor().y+.01,z,path.yaw+h.turn(across(s),path.yaw)*k,k < .6 ? 1 : 0)
      if (t > .35 && !beeped) { beeped = true; pose('sit') }
      if (t > 1.2) { lens.look({dx:h.turn(across(s),lens.yaw)}); to('seated'); choose() }
    } else if (phase === 'seated' || phase === 'ride') {
      rest()
      if (black && t > .3 && (h.ready(...at(door,side*3)) || t > 7)) black = false
      if (phase === 'ride' && !black && there(dest)(b) && b.dwell !== null && b.dwell > .5) { h.say(name(dest),4); h.beep(); to('rise') }
      // Carried past with no stop chosen: the list keeps up.
      else if (phase === 'seated' && b.dwell === null && last.dwell !== null) stops = list()
    } else if (phase === 'rise') {
      hold(dt); rest()
      if (!beeped) { beeped = true; pose(null) }
      if (t > .6) leave()
    } else if (phase === 'off') {
      hold(dt)
      if (stroll(path ? [] : [...seat ? [[seat.x,0]] : [],[door,0],[door,side*.6],[door,side*2.4],[door,side*3.3]],dt) && t > .5) { lens.look({dx:h.turn(motor.yaw,lens.yaw)}); h.finish({x:motor.position.x,y:motor.position.y,z:motor.position.z}) }
    }
    ticket.ticket(game.actor.root,phase === 'scan' && t > .25 && t < 1.6)
    ticket.lamp(phase === 'scan' && beeped ? [...at(door+.98,side*.74),floor().y+1.16] : null)
  }
  // Out by the door nearest to where the hero is.
  function leave() {
    const [u] = inward(floor(),motor.position.x,motor.position.z)
    door = [...doors].sort((p,q)=>Math.abs(p-u)-Math.abs(q-u))[0]
    h.unsettle(); to('off')
  }
  function pick(stop) {
    if (!stop || black || !['seated','ride'].includes(phase)) return
    dest = stop; beeped = false; to('ride'); h.say('Next stop for you: '+name(stop),4)
  }
  function skip() {
    if (phase !== 'ride' || black) return
    const s = until(h.trains,o.id,game.t,there(dest))
    if (s === null) return h.say('This one does not stop there any more. Pick another.',4)
    if (s > 3) { clock[key] += s; b = box() ?? b; h.moved(); black = true; t = 0 }
  }
  // Off at the next place it stops; on the roof if it is moving.
  function getOff() {
    if (standing()) { if (game.actor.posed) pose(null); beeped = true; return leave() }
    if (phase === 'free') { ticket.hide(); return h.out() }
    const next = list()[0]
    if (next) pick(next)
  }
  const spot = () => { const m = h.me(); let best = null, far = 1.55; for (const s of free) { const d = Math.hypot(m.x-s.x,m.z-s.z*.6); if (d < far) { far = d; best = s } } return best }
  function buttons() {
    if (phase === 'free') { const s = spot(); return [s ? {text:'Sit down',do(){ seat = s; beeped = false; to('sit') }} : {text:standing() ? 'Get off' : 'Climb out on the roof',do:getOff},s ? {text:standing() ? 'Get off' : 'Climb out on the roof',do:getOff} : null] }
    if (phase === 'seated') return [{text:'Choose a station',do:choose},{text:'Stand up',do(){ pose(null); h.stand(seat.x,0); seat = null; to('free') }}]
    if (phase === 'ride' && !black) return [{text:'Skip the ride',do:skip},{text:'Stand up',do(){ dest = null; pose(null); h.stand(seat.x,0); seat = null; to('free') }}]
    return [null,null]
  }
  const hint = () => phase === 'ride' && !black ? 'To '+name(dest)+' · '+Math.max(0,Math.round(Math.hypot(dest.x-b.x,dest.z-b.z)/10)*10)+' m' : phase === 'seated' ? 'Pick where to go' : ''
  function view(camera,V) {
    const f = floor(), p = (u,y,v) => { const [x,z] = at(u,v); return V(x,f.y+y,z) }
    if (['walk','in','off'].includes(phase)) return h.film(camera,p(door+4.6,2,side*4.7),p(door,1.15,side*1.2),56)
    if (phase === 'scan') return h.film(camera,p(door-1.5,1.9,-side*.55),p(door+.7,1.2,side*.75),62)
    if (['sit','seated','ride','rise'].includes(phase)) {
      const turn = h.turn(lens.yaw,across(seat)), s = Math.sign(seat.z)
      return h.film(camera,p(seat.x+1.9,1.95,-s*.55),p(seat.x-.25+.8*Math.sin(turn),1.05,seat.z*.95),62)
    }
  }
  return {step,view,floor,buttons,hint,pick,skip,post,anywhere:()=>false,
    // Who sits where is settled by the rides; the seats left over are free.
    seats(riders) { free = seats.filter(s=>!riders.some(r=>Math.hypot(r.x-s.x,r.z-s.z) < .5)) },
    leaves:mesh=>mesh.doors?.(side,opened(b.dwell)),
    drift:()=>false,away(){},end(){ ctx.boarded = null; ticket.hide(); pose(null) },
    get phase(){return phase},get inside(){return true},get kind(){return 'train'},get box(){return b},get coach(){return off},
    get stops(){return phase === 'seated' || phase === 'ride' ? stops : []},get dest(){return dest},get picking(){return phase === 'seated' || phase === 'ride'},get light(){return ticket.light}}
}
