// A trip by bus or taxi, as it goes for a passenger: it pulls up, the door
// opens, the hero gets in, holds a ticket to the reader, finds a seat, picks a
// stop on the map, rides there or skips the ride, and steps out again.
import { along, roll, stations, way } from './line.js'
import { inward, outward } from './room.js'
import { passed } from './stops.js'
import { door } from './door.js'

export const ROAD = -19.2
// In each one's own frame, front towards -Z and the kerb at +X: where its door
// is, where one sits, and how high its floor is.
const makes = {
  bus:{door:[1.15,-4.34],inside:[.72,-4.34],floor:.78,top:11,seats:[[-1,-1.9],[1,-.9],[-1,1.1],[-1,2.1],[1,3.1]].map(([s,z])=>({x:s*.5,z}))},
  taxi:{door:[.95,.9],inside:[.42,.72],floor:.32,top:15,seats:[{x:.4,z:.76}]}
}
const ease = t => { const k = Math.min(1,Math.max(0,t)); return k*k*(3-2*k) }
const mix = (a,b,k) => a+(b-a)*k

// `h`: what the rides lend it (index.js).
export function journey(h,o) {
  const {ctx,cars,game} = h, {motor,lens} = game, make = makes[o.kind]
  const me = {s:0,v:cars.at(o.id).speed}, cleared = new Set()
  let id = o.id, line = cars.ahead(id), slot = cars.slot(o.kind,o.paint ?? cars.at(id).paint), stops = [], dest = null
  let phase = 'halt', t = 0, open = 0, wide = 0, from = null, gone = null, seat = null, count = 0, beeped = false, left = null, black = false
  cars.take(id)
  const gate = door(ctx,o.kind,o.paint ?? cars.at(id).paint)
  const shut = () => phase === 'away'
  const post = () => { const p = along(line,me.s); return {x:p.x,y:ROAD,z:p.z,dx:p.dx,dz:p.dz,yaw:Math.atan2(-p.dx,-p.dz),vx:p.dx*me.v,vz:p.dz*me.v,speed:me.v} }
  const local = (u,v) => outward(post(),u,v)
  const to = name => { phase = name; t = 0; from = null }
  const pose = name => { const a = game.actor; if (name) a.playDance(name); else if (a.posed) a.toggleDance() }
  const hero = (x,y,z,yaw,pace = 0) => { motor.position.set(x,y,z); motor.yaw = yaw; motor.runSpeed = pace; if (motor.action.mode !== 'ground') motor.stand() }
  const ground = (x,z) => h.floor(x,ROAD,z)?.y ?? ROAD
  const facing = () => post().yaw+Math.PI

  // The others on its road make room, and come back once it is past.
  function clear() {
    const p = post()
    for (const c of cars.near(p.x,p.z,62)) {
      if (c.i === id || cleared.has(c.i)) continue
      const [u,v] = inward(p,c.x,c.z)
      if (Math.abs(u) < 2.7 && v < 11 && v > -60 || Math.hypot(u,v) < 11) { cars.take(c.i); cleared.add(c.i) }
    }
    for (const i of cleared) { const c = cars.at(i), [,v] = inward(p,c.x,c.z); if (v > 24 || Math.hypot(c.x-p.x,c.z-p.z) > 90) { cars.give(i); cleared.delete(i) } }
  }
  function show() {
    const p = post()
    cars.place({slot,x:p.x,y:ROAD,z:p.z,yaw:p.yaw,travel:me.s},me.v < .2 || dest && dest.s-me.s < 20 ? 1 : 0,0)
    // Away with the door closed it is one body again; till then, its parts.
    cars.show(slot,shut())
    if (shut()) gate.hide(); else gate.place(p,open,outside(),me.s,me.v < .2 ? 1 : 0)
  }
  // Its floor, for whatever is drawn inside.
  const floor = () => { const p = post(); return {...p,y:ROAD+(o.kind === 'bus' ? make.floor : 0)} }
  const outside = () => ['halt','walk','in','off'].includes(phase) || phase === 'away'

  function step(dt,input) {
    t += dt
    if (++count%12 === 0) clear()
    if (phase === 'halt') {
      roll(me,dt,0)
      hero(motor.position.x,ground(motor.position.x,motor.position.z)+.02,motor.position.z,motor.yaw)
      if (me.v < .05) { me.v = 0; to('walk') }
    } else if (phase === 'walk') {
      open = ease(t/.7)
      const [dx,dz] = local(make.door[0]+.75,make.door[1])
      from ??= {x:motor.position.x,z:motor.position.z}
      const [u] = inward(post(),from.x,from.z), far = Math.hypot(dx-from.x,dz-from.z)
      // From the other side, or a way off: straight to the door in a blink.
      if (t < dt*1.5 && (u < make.door[0]+.2 || far > 9)) { from = {x:local(make.door[0]+2.4,make.door[1]+.6)[0],z:local(make.door[0]+2.4,make.door[1]+.6)[1]} }
      const long = Math.max(.01,Math.hypot(dx-from.x,dz-from.z)), k = Math.min(1,t*2.1/long), x = mix(from.x,dx,k), z = mix(from.z,dz,k)
      hero(x,ground(x,z)+.02,z,Math.atan2(dx-from.x,dz-from.z),k < 1 ? 2.1 : 0)
      if (k >= 1 && t > .8) { from = {x,z,y:motor.position.y}; phase = 'in'; t = 0 }
    } else if (phase === 'in' && o.kind === 'taxi') {
      // Ducks in backwards to the seat, turning to the front; the door shuts.
      const [x1,z1] = sitting(), k = ease((t-.1)/1), a = Math.atan2(local(0,0)[0]-local(1,0)[0],local(0,0)[1]-local(1,0)[1])
      seat = make.seats[0]
      if (t > .12 && !beeped) { beeped = true; pose('cab') }
      hero(mix(from.x,x1,k),mix(from.y,ROAD+make.floor,ease(t/.7)),mix(from.z,z1,k),a+h.turn(facing(),a)*ease((t-.25)/.7),0)
      open = 1-ease((t-1.25)/.55)
      if (t > 2) { h.stand(...make.inside); open = 0; wide = post().yaw; lens.look({dx:h.turn(wide,lens.yaw)}); to('seated'); choose() }
    } else if (phase === 'in') {
      const [x1,z1] = local(...make.inside), k = ease(t/1), y = mix(from.y,ROAD+make.floor+.01,ease(t/.75))
      hero(mix(from.x,x1,k),y,mix(from.z,z1,k),post().yaw-Math.PI/2,k < 1 ? 1.5 : 0)
      if (t > 1.05) { h.settle(o.kind); h.stand(...make.inside); pose('ticket'); to('scan') }
    } else if (phase === 'scan') {
      const [x,z] = local(...make.inside), p = post()
      hero(x,ROAD+make.floor+.01,z,p.yaw-.55)
      if (t > .85 && !beeped) { beeped = true; gate.ok(true); h.beep(); h.say('Ticket OK. Welcome aboard!',3) }
      open = 1-ease((t-1)/.6)
      if (t > 1.9) { gate.ok(false); pose(null); to('free'); lens.look({dx:h.turn(p.yaw+Math.PI,lens.yaw)}); h.say('Find an empty seat and sit down',5) }
    } else if (phase === 'free') {
      roll(me,dt,0)
      return h.room(dt,input)
    } else if (phase === 'sit') {
      // Across to the seat, turning about, and down.
      from ??= {...h.me(),yaw:motor.yaw}
      const k = ease(t/.8), u = mix(from.x,seat.x,k), v = mix(from.z,seat.z-.38,k), [x,z] = local(u,v)
      hero(x,ROAD+make.floor+.01,z,from.yaw+h.turn(facing(),from.yaw)*k,k < .6 ? 1 : 0)
      if (t > .25 && !beeped) { beeped = true; pose('sit') }
      if (t > 1.15) { to('seated'); choose() }
    } else if (phase === 'seated' || phase === 'ride') {
      roll(me,dt,make.top,phase === 'ride' ? dest.s : me.s)
      const yaw = post().yaw
      if (wide !== null && phase === 'ride') lens.look({dx:h.turn(yaw,wide)})
      wide = yaw
      rest()
      // After a skip: it waits for the street there to have come.
      if (black && t > .3 && (h.ready(...local(4,0)) || t > 7)) black = false
      if (phase === 'ride' && me.v === 0 && dest.s-me.s < .05 && !black) { h.say(dest.name,4); h.beep(); to('rise') }
    } else if (phase === 'rise') {
      if (!from) { from = {}; if (o.kind === 'bus') pose(null) }
      rest()
      if (o.kind === 'taxi' || t > .6) { h.unsettle(); to('off') }
    } else if (phase === 'off') {
      // Out of the door, across the kerb, to a clear place on the pavement.
      const cab = o.kind === 'taxi', wait = cab ? .55 : .5
      open = t < 2.7 ? ease(t/.6) : 1-ease((t-2.7)/.6)
      gone ??= h.kerb(post(),make.door)
      const [ax,az] = cab ? sitting() : local(...make.inside), [bx,bz] = local(make.door[0]+.8,make.door[1])
      const k = ease((t-wait)/.9), m = Math.min(1,Math.max(0,(t-wait-.9)/Math.max(.4,Math.hypot(gone.x-bx,gone.z-bz)/1.9)))
      const x = m ? mix(bx,gone.x,m) : mix(ax,bx,k), z = m ? mix(bz,gone.z,m) : mix(az,bz,k)
      const y = mix(ROAD+make.floor,ground(bx,bz),k), out = post().yaw+Math.PI/2
      const yaw = m ? Math.atan2(gone.x-bx,gone.z-bz) : cab ? facing()+h.turn(out,facing())*ease((t-.4)/.6) : out
      if (cab && t > .75 && game.actor.posed) pose(null)
      hero(x,m ? ground(x,z)+.02 : y+.02,z,yaw,m > 0 && m < 1 || !cab && k > 0 && k < 1 ? 1.9 : 0)
      if (m >= 1 && t > 3.4) { lens.look({dx:h.turn(yaw,lens.yaw)}); away(); h.finish(gone) }
    }
    gate.ticket(game.actor.root,phase === 'scan' && t > .25 && t < 1.6)
    show()
  }
  // In the seat, however the road turns.
  function rest() {
    if (phase !== 'rise' && !game.actor.posed) pose(o.kind === 'taxi' ? 'cab' : 'sit')
    const [x,z] = local(seat.x,seat.z-.38); hero(x,ROAD+make.floor+.01,z,facing()) }
  const sitting = () => local(make.seats[0].x,make.seats[0].z-.38)
  function sit() { to('sit'); beeped = false }
  function choose() {
    // A bus calls where the map marks its stops; a taxi anywhere.
    const marked = o.kind === 'bus' ? passed(line,h.busStops(),{from:me.s+30}) : []
    stops = marked.length > 1 ? marked : stations(line,h.name).filter(p=>p.s > me.s+30)
    h.map(stops)
  }
  // Picked on the map: one of its stops, or for a taxi anywhere at all.
  function pick(stop) {
    if (!stop || black || !['seated','ride'].includes(phase)) return
    dest = stop; to('ride')
    h.say((o.kind === 'taxi' ? '“'+dest.name+'? You got it.”' : 'Next stop for you: '+dest.name),4)
  }
  function anywhere(x,z) {
    if (o.kind !== 'taxi' || black || !['seated','ride'].includes(phase)) return false
    const i = cars.closest(x,z)
    if (i === null) { h.say('“No road goes there, sorry.”',4); return false }
    cars.give(id); id = i; cars.take(id)
    line = cars.ahead(id); me.s = 0; me.v = 7
    const end = Math.min(24,line.at(-1).s)
    dest = {...along(line,end),s:end,name:'Here we are!'}
    to('ride'); black = true
    return true
  }
  function skip() {
    if (phase !== 'ride' || black) return
    me.s = Math.max(me.s,dest.s-22); me.v = Math.min(me.v,7)
    t = 0; black = true
  }
  const spot = () => { if (phase !== 'free' || o.kind !== 'bus') return null; const m = h.me(); const far = s => Math.hypot(m.x-s.x*.3,m.z-s.z); const s = [...make.seats].sort((a,b)=>far(a)-far(b))[0]; return far(s) < 1.25 ? s : null }
  function off() {
    if (phase === 'ride' && me.v > .1) { const s = Math.min(line.at(-1).s,me.s+me.v*me.v/4.8+1); dest = {...along(line,s),s,name:'Here is fine.'}; return }
    if (phase === 'seated' || phase === 'ride') return to('rise')
    if (phase === 'free') { h.unsettle(); to('off') }
  }
  // The one button, and the one beside it: {text, do} or null.
  function buttons() {
    if (phase === 'free') { const s = spot(); return [s ? {text:'Sit down',do(){ seat = s; sit() }} : {text:'Get off',do:off},null] }
    if (phase === 'seated') return [{text:o.kind === 'bus' ? 'Choose a stop' : 'Where to?',do:choose},{text:o.kind === 'bus' ? 'Get off' : 'Get out',do:off}]
    if (phase === 'ride' && !black) return [{text:'Skip the ride',do:skip},{text:'Stop here',do:off}]
    return [null,null]
  }
  const hint = () => phase === 'ride' && !black ? dest.name+' · '+Math.max(0,Math.round((dest.s-me.s)/10)*10)+' m' : phase === 'seated' ? 'Pick where to go' : ''

  // The film of it: outside from the kerb, inside from up front.
  function view(camera,V) {
    const p = post(), at = (u,y,v) => { const [x,z] = outward(p,u,v); return V(x,ROAD+y,z) }
    if (outside()) {
      const [u,v] = make.door, bus = o.kind === 'bus'
      const eye = bus ? at(u+5.6,2.5,v-4.6) : at(u+4.4,2,v+3.6), look = bus ? at(u+.3,1.45,v+1.2) : at(u-.2,.95,v)
      return h.film(camera,eye,look,bus ? 52 : 48)
    }
    if (phase === 'scan') return h.film(camera,at(-.62,2.4,-3.05),at(.55,1.78,-4.1),62)
    if (o.kind === 'taxi') return h.film(camera,at(-.34,1.14,.4),at(.3+.3*Math.sin(lens.yaw-p.yaw),.9,.86),78)
    if (['sit','seated','ride','rise'].includes(phase)) {
      // Across the aisle and ahead; the view keys look round from there.
      const side = -Math.sign(seat.x), turn = lens.yaw-p.yaw
      return h.film(camera,at(side*.45,2.3,seat.z-2.1),at(seat.x*.9+.6*Math.sin(turn),1.75,seat.z-.1),60)
    }
  }
  // It drives on by itself once the hero is out, and is gone when out of sight.
  function away() {
    phase = 'away'; dest = null; open = 0
    for (const i of cleared) cars.give(i)
    cleared.clear()
    left = 0
  }
  function drift(dt) {
    left += dt
    roll(me,dt,make.top,line.at(-1).s)
    show()
    const p = post()
    if (left > 40 || me.s >= line.at(-1).s-.1 || Math.hypot(p.x-motor.position.x,p.z-motor.position.z) > 170) { end(); return false }
    return true
  }
  let over = false
  function end() {
    if (over) return
    over = true
    for (const i of cleared) cars.give(i)
    cleared.clear()
    cars.drop(slot); cars.give(id); gate.hide(); pose(null)
  }
  return {step,view,floor,buttons,hint,pick,anywhere,skip,drift,end,post,away,
    get phase(){return phase},get inside(){return !outside()},get kind(){return o.kind},get stops(){return stops.filter(p=>p.s > me.s+30)},get dest(){return dest},
    get picking(){return phase === 'seated' || phase === 'ride'},get light(){return gate.light}}
}
