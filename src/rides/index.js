// Getting about without a rope: any car can be driven, a taxi takes you
// along, and the trains and the air tram carry you on the roof. One button
// gets on and off: the one that talks and strikes.
import { Vector3 } from 'three'
import { world as solids } from '../game/courses/place.js'
import { drive, near, wait } from './drive.js'
import './rides.css'

const SEAT = .35, FIRST = 900000
const blank = input => Object.fromEntries(Object.entries(input).map(([k,v])=>[k,typeof v === 'number' ? 0 : typeof v === 'boolean' ? false : v]))
const words = ['Where to, hero? Pick a spot on the map.','First time I had a hero in the back seat!','My sister saw you over the river. Nobody believed her.','No rope marks on the seats, please.','Traffic is easy. It is the pigeons you have to watch.']

export function rides({ctx,game,blocked = ()=>false,busy = ()=>false,device = ()=>'keyboard',pad = ()=>'X'}) {
  const {motor,lens} = game, cars = ctx.cars, left = []
  const node = document.createElement('section')
  node.className = 'ink-ride'; node.hidden = true
  node.setAttribute('aria-label','Rides')
  node.innerHTML = '<p role="status" hidden></p><button type="button"><kbd></kbd><span></span></button>'
  document.body.append(node)
  const button = node.querySelector('button'), line = node.querySelector('p'), label = button.querySelector('span'), kbd = button.querySelector('kbd')
  button.addEventListener('click',()=>{ act(); button.blur() })
  let here = null
  const world = () => here ??= solids(ctx,motor)
  let ride = null, offer = null, hint = '', note = '', noteEnd = 0, look = 0, idle = 0, scare = 0, chat = 0
  const at = new Vector3(), from = new Vector3(), to = new Vector3()

  // Cars left where the player got out are solid, and can be taken again.
  const before = ctx.movers
  const solid = c => { const [w,h,d] = cars.size(c.type); return {id:FIRST+c.slot,x:c.x,y:c.y+h/2,z:c.z,w,h,d,yaw:c.yaw,vx:0,vz:0,tag:'car',camera:true,player:true,roof:true,grip:false,r:0} }
  ctx.movers = (t,p) => {
    const list = before ? before(t,p) : []
    const own = left.filter(c=>!p || Math.hypot(c.x-p.x,c.z-p.z) < 120)
    return own.length ? [...list,...own.map(solid)] : list
  }
  const trains = t => ctx.railcars?.(t) ?? []
  const trams = (t,p) => (ctx.trams?.(t,p) ?? []).filter(b=>b.id%10 === 0)

  const say = (text,time = 5) => { note = text; noteEnd = game.t+time }
  const floor = (x,y,z) => world().under(x,y+1.1,z)
  // Feelers from the car's middle, at both sides, against the city and the traffic.
  function clear(car,yaw,step) {
    const way = Math.sign(step) || 1, fx = -Math.sin(yaw)*way, fz = -Math.cos(yaw)*way, [w,,d] = cars.size(car.type)
    let open = Math.abs(step)
    for (const side of [-1,0,1]) {
      const sx = -fz*side*(w/2-.3), sz = fx*side*(w/2-.3), far = d/2+Math.abs(step)
      from.set(car.x+sx,car.y+1.15,car.z+sz)
      to.set(from.x+fx*far,from.y,from.z+fz*far)
      const hit = motor.cast(from,to,.28)
      open = Math.min(open,Math.max(0,hit-d/2))
    }
    return open
  }

  function find() {
    const me = motor.position, t = game.t
    hint = ''
    if (!['ground','land'].includes(motor.action.mode)) return null
    for (const b of trams(t,me)) if (near(b,me) < 11 && Math.abs(b.y-me.y) < 16) return {kind:'tram',id:b.id,text:'Ride the air tram'}
    const list = trains(t), i = list.findIndex(b=>near(b,me) < 7 && Math.abs(b.y-me.y) < 9)
    if (i >= 0) return {kind:'train',id:i,text:'Ride the train'}
    const old = left.find(c=>Math.hypot(c.x-me.x,c.z-me.z) < 3.8 && Math.abs(c.y-me.y) < 2.4)
    if (old) return {kind:'car',car:old,text:'Drive'}
    const c = cars?.near(me.x,me.z,3.8).find(c=>Math.abs(me.y+19.2) < 2.4)
    if (c) return c.type === 'taxi' && !c.parked ? {kind:'taxi',id:c.i,text:'Get in the taxi'} : {kind:'car',take:c,text:c.type === 'bus' ? 'Drive the bus' : c.type === 'truck' || c.type === 'van' ? 'Drive the '+c.type : 'Drive'}
    // On a platform with nothing in: how long until the next one.
    for (const [name,at_,reach] of [['train',trains,40],['air tram',t=>trams(t,me),26]]) {
      const s = wait(at_,t,me,reach,80)
      if (s !== null && s > 0) { hint = 'Next '+name+' in '+s+' s'; break }
    }
    return null
  }

  function body() {
    if (ride.kind === 'tram') return ctx.trams(game.t).find(b=>b.id === ride.id)
    if (ride.kind === 'train') return trains(game.t)[ride.id]
    if (ride.kind === 'taxi') { const c = cars.at(ride.id); return c && {...c,y:-19.2+.7,h:1.4,w:1.9,d:4.5,vx:c.dx*c.speed,vz:c.dz*c.speed} }
  }
  function board(o) {
    ride = {...o}
    if (o.kind === 'car') {
      if (o.car) left.splice(left.indexOf(o.car),1)
      else {
        const c = o.take
        cars.take(c.i)
        ride.car = {slot:cars.slot(c.type,c.paint),type:c.type,x:c.x,y:-19.2,z:c.z,yaw:Math.atan2(-c.dx,-c.dz),speed:c.speed*.4,steer:0,travel:0,from:c.i}
      }
      lens.look({dx:turn(ride.car.yaw,lens.yaw)})
      say(device() === 'gamepad' ? 'Stick to steer, right trigger to go faster, Circle or B to brake' : device() === 'touch' ? 'Steer and go with the stick' : 'W and S to drive, A and D to steer, Shift to go faster, Q to brake',6)
    } else if (o.kind === 'taxi') say('“'+words[chat++%words.length]+'”',6)
    else say(o.kind === 'tram' ? 'Over the river we go! Jump off whenever you like.' : 'Next stop, anywhere. Jump off whenever you like.',5)
    game.wing.close()
    game.seat(seat)
    offer = null
  }
  // The shortest way for the view from one heading to another, in look()'s own units.
  const turn = (yaw,view) => { const d = yaw-view; return Math.atan2(Math.sin(d),Math.cos(d)) }

  function leave(hop = 0) {
    if (!ride) return
    const was = ride, me = motor.position
    ride = null
    game.seat(null)
    if (was.kind === 'car') {
      const c = was.car
      c.speed = 0
      cars.place(c,0,0)
      left.push(c)
      // Too many cars left about: the oldest goes back to its own street.
      if (left.length > 6) give(left.shift())
    }
    if (was.kind === 'car' || was.kind === 'taxi') {
      const c = was.car ?? body_(was), yaw = was.car ? c.yaw : Math.atan2(-c.dx,-c.dz)
      // Out at the side with room to stand, or over the roof.
      const spots = [[2,0],[-2,0],[2,2],[-2,2],[2,-2],[-2,-2],[0,4],[0,-4]].map(([u,v])=>[c.x+Math.cos(yaw)*u-Math.sin(yaw)*v,c.z-Math.sin(yaw)*u-Math.cos(yaw)*v])
      const y = was.car ? c.y : -19.2
      const spot = spots.find(([x,z])=>{ const g = floor(x,y,z); return g && !g.water && world().clear(x,g.y+.05,z) })
      if (spot) me.set(spot[0],floor(spot[0],y,spot[1]).y+.03,spot[1])
      else me.set(c.x,y+2.2,c.z)
      motor.velocity.set(0,hop*.6,0)
    } else if (hop) motor.velocity.y = hop
  }
  const body_ = was => cars.at(was.id)
  function give(c) { cars.drop(c.slot); cars.give(c.from) }

  const seat = {
    get hidden() { return ride?.kind === 'car' || ride?.kind === 'taxi' },
    before(input) {
      // Put somewhere else by the map or a mission: the ride is over.
      if (ride.set && motor.position.distanceTo(at) > 30) { const k = ride; ride = null; game.seat(null); if (k.kind === 'car') { cars.place(k.car,0,0); k.car.speed = 0; left.push(k.car) } return input }
      ride.input = input
      if (input.jumpDown || input.jump && !ride.jump) { leave(11); return {...blank(input)} }
      ride.jump = !!input.jump
      return blank(input)
    },
    after(dt) {
      if (!ride) return
      const {input} = ride
      if (ride.kind === 'car') {
        const c = ride.car, gas = input.y || (input.run && !input.x ? 1 : input.run && device() === 'gamepad' ? 1 : 0)
        const hit = drive(c,{gas,turn:input.x||0,brake:!!input.dive,boost:!!input.run},dt,{clear,floor})
        cars.place(c,input.dive || gas*c.speed < 0 ? 1 : 0,c.steer)
        if (hit > 7) ctx.flourish?.('burst',at.set(c.x-Math.sin(c.yaw)*2,c.y+1,c.z-Math.cos(c.yaw)*2),Math.min(.6,hit/40))
        at.set(c.x,c.y+SEAT,c.z)
        motor.velocity.set(-Math.sin(c.yaw)*c.speed,0,-Math.cos(c.yaw)*c.speed)
        motor.yaw = c.yaw
        // The view comes round behind the car when nobody is looking about.
        idle = Math.abs(look-lens.yaw) > .0005 ? 0 : idle+dt
        if (idle > .7 && Math.abs(c.speed) > 2) { const d = turn(c.yaw,lens.yaw)*(1-Math.exp(-2.6*dt)); lens.look({dx:d}) }
        look = lens.yaw
        scare -= dt
        if (Math.abs(c.speed) > 7 && scare <= 0) { scare = .8; ctx.frighten?.(c.x-Math.sin(c.yaw)*5,c.y,c.z-Math.cos(c.yaw)*5,game.t,7) }
      } else {
        const b = body()
        // The end of the line, or a taxi that turned out of sight.
        if (!b || ride.set && Math.hypot(b.x-at.x,b.z-at.z) > 90) return leave(6)
        if (ride.kind === 'tram') at.set(b.x+2.9*Math.sin(b.yaw),b.y+b.h/2+.02,b.z+2.9*Math.cos(b.yaw))
        else at.set(b.x,b.y+b.h/2+.02,b.z)
        if (ride.kind === 'train' && !world().within(at.x,at.z,30)) { say('End of the line!'); return leave(9) }
        motor.velocity.set(b.vx||0,0,b.vz||0)
        if (Math.hypot(b.vx||0,b.vz||0) > 1) motor.yaw = Math.atan2(-b.vx,-b.vz)
      }
      motor.position.copy(at)
      motor.runSpeed = 0
      ride.set = true
    }
  }

  function act() {
    if (blocked()) return false
    if (ride) { leave(ride.kind === 'car' || ride.kind === 'taxi' ? 0 : 9); return true }
    if (!offer || busy()) return false
    board(offer)
    return true
  }
  let count = 0
  function step() {
    if (!ride && ++count%12 === 0) offer = busy() ? null : find()
    if (ride) hint = ride.kind === 'car' ? '' : ride.kind === 'taxi' ? 'Open the map and pick a place to go there' : ''
    // Once far away, a car left behind goes back to its own street.
    const me = motor.position
    for (const c of [...left]) if (Math.hypot(c.x-me.x,c.z-me.z) > 420) { left.splice(left.indexOf(c),1); give(c) }
  }
  function draw(hide) {
    const text = noteEnd > game.t ? note : ride?.kind === 'car' ? '' : hint
    node.hidden = hide || !(ride || offer || text)
    if (node.hidden) return
    const speed = ride?.kind === 'car' ? '<b>'+Math.round(Math.abs(ride.car.speed)*2.237)+'</b> mph' : ''
    const html = speed+(speed && text ? '<br>' : '')+text
    if (line.dataset.is !== html) { line.dataset.is = html; line.innerHTML = html }
    line.hidden = !html
    button.hidden = !ride && !offer
    const say_ = ride ? 'Get '+(ride.kind === 'car' || ride.kind === 'taxi' ? 'out' : 'off') : offer?.text ?? ''
    if (label.textContent !== say_) label.textContent = say_
    const k = device() === 'gamepad' ? pad() : device() === 'touch' ? '' : 'Z'
    kbd.hidden = !k
    if (kbd.textContent !== k) kbd.textContent = k
  }
  return {act,step,draw,leave,get on(){return !!ride},get kind(){return ride?.kind ?? null},get offer(){return offer},get car(){return ride?.car ?? null},board,find}
}
