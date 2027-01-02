// Getting about without a rope: any car can be driven, a taxi takes you
// along, and the trains, the buses and the air tram carry you inside, free to
// walk about. The tram's stations have a lift. One button gets in and out:
// the one that talks and strikes.
import { Vector3 } from 'three'
import { world as solids } from '../game/courses/place.js'
import { drive, near, wait } from './drive.js'
import { dressing, flash, wail, horn, PAINT, QUICK } from './patrol.js'
import { apart } from '../world/street/yield.js'
import { walk, stand, shell, outward, inward, lifted, tripTime } from './room.js'
import { journey } from './journey.js'
import { spaced } from './stops.js'
import { skycar } from './skycar.js'
import { trim } from './trim.js'
import { railway } from './rail.js'
import { clock as railClock } from '../world/rail/clock.js'
import { mapName } from '../map.js'
import { interior, coach, bus, lift, makes } from './interior.js'
import { streets, visit } from '../shops/index.js'
import { fair } from '../fair/index.js'
import { cast, palette } from '../world/sidewalk/wardrobe.js'
import './rides.css'

const SEAT = .35, FIRST = 900000, ROOM = 950000, PITCH = 18.6
// The air tram's own cabin has its people drawn in; they are in the way.
const cabin = number => { const f = number === 1 ? 1 : -1; return {x0:-1.56,x1:1.56,z0:-3.86,z1:3.86,top:2.1,
  block:[f > 0 ? [-1.5,-.75,-1,1.35] : [1,-1.35,1.5,.75],...[[-.49,3.26],[1.14,2.77],[1.12,1.61],[-1.16,2.37],[.42,.39],[-1.16,-1.64],[-.34,-3.43],[1.04,-2.87]].map(([x,z])=>[f*x-.16,f*z-.16,f*x+.16,f*z+.16])]} }
const blank = input => Object.fromEntries(Object.entries(input).map(([k,v])=>[k,typeof v === 'number' ? 0 : typeof v === 'boolean' ? false : v]))
const words = ['Where to, hero? Pick a spot on the map.','First time I had a hero in the back seat!','My sister saw you over the river. Nobody believed her.','No rope marks on the seats, please.','Traffic is easy. It is the pigeons you have to watch.']

export function rides({ctx,game,blocked = ()=>false,busy = ()=>false,device = ()=>'keyboard',pad = ()=>'X',sound = null,beep = ()=>{},map = ()=>{},clothes = null}) {
  const {motor,lens} = game, cars = ctx.cars, left = []
  const node = document.createElement('section')
  node.className = 'ink-ride'; node.hidden = true
  node.setAttribute('aria-label','Rides')
  node.innerHTML = '<p role="status" hidden></p><button type="button"><kbd></kbd><span></span></button><button type="button" class="look" hidden><kbd></kbd><span></span></button>'
  const fade = document.createElement('div')
  fade.className = 'ink-fade'
  document.body.append(fade,node)
  const blink = () => fade.animate?.([{opacity:1},{opacity:1,offset:.25},{opacity:0}],{duration:520})
  const button = node.querySelector('button'), line = node.querySelector('p'), label = button.querySelector('span'), kbd = button.querySelector('kbd')
  button.addEventListener('click',()=>{ act(); button.blur() })
  const swap = node.querySelector('.look')
  swap.addEventListener('click',()=>{ view(); swap.blur() })
  let here = null
  const world = () => here ??= solids(ctx,motor)
  let ride = null, offer = null, hint = '', note = '', noteEnd = 0, look = 0, idle = 0, scare = 0, chat = 0, lane = null, laneWait = 0
  const at = new Vector3(), from = new Vector3(), to = new Vector3()

  // Cars left where the player got out are solid, and can be taken again.
  const before = ctx.movers
  const solid = c => { const [w,h,d] = cars.size(c.type); return {id:FIRST+c.slot,x:c.x,y:c.y+h/2,z:c.z,w,h,d,yaw:c.yaw,vx:0,vz:0,tag:'car',camera:true,player:true,roof:true,grip:false,r:0} }
  ctx.movers = (t,p) => {
    const list = before ? before(t,p) : []
    if (ride?.room && ride.frame) {
      // Inside, its solid body gives way to its floor, walls and ceiling.
      const k = list.findIndex(s=>ride.kind === 'tram' ? s.id === ride.id : ride.kind === 'train' && s.tag === 'train' && Math.hypot(s.x-ride.at.x,s.z-ride.at.z) < 9 && s.w === ride.at.w)
      const rest = k < 0 ? list : list.filter((s,i)=>i !== k)
      return [...rest,...left.filter(c=>!p || Math.hypot(c.x-p.x,c.z-p.z) < 120).map(solid),...shell(ride.room,ride.frame,ROOM,ride.speed)]
    }
    const own = left.filter(c=>!p || Math.hypot(c.x-p.x,c.z-p.z) < 120)
    return own.length ? [...list,...own.map(solid)] : list
  }
  // What traffic must wait for: cars left standing, the one driven, and a
  // bus or taxi that has stopped for the player.
  ctx.roadblocks = () => {
    const box = (type,x,z,yaw) => { const [w,,d] = cars.size(type); return {x,z,yaw:yaw+Math.PI,w,d} }
    const list = left.map(c=>box(c.type,c.x,c.z,c.yaw))
    if (ride?.kind === 'car' && ride.car) list.push(box(ride.car.type,ride.car.x,ride.car.z,ride.car.yaw))
    const p = ride?.trip && (ride.kind === 'bus' || ride.kind === 'taxi') && ride.trip.post()
    if (p) list.push(box(ride.kind,p.x,p.z,p.yaw))
    return list
  }
  const town = cars ? streets(ctx,motor,(x,y,z)=>floor(x,y,z)) : null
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
    const shop = town?.at(me)
    if (shop) return {kind:'shop',shop,text:'Go into '+shop.name}
    for (const s of ctx.lifts ?? []) {
      const [u,v] = inward({x:s.x,z:s.z_,yaw:s.yaw},me.x,me.z)
      if (Math.abs(me.y-s.lo) < 2.5 && Math.hypot(u,v) < s.z+3.6) return {kind:'lift',stop:s,up:true,text:'Take the elevator up'}
    }
    for (const b of trams(t,me)) if (near(b,me) < 11 && Math.abs(b.y-me.y) < 16) {
      // From the platform only while its doors are open; from the roof any time.
      if (me.y > b.y+1) return {kind:'tram',id:b.id,text:'Climb into the air tram'}
      const d = ctx.tramDwell?.(t)
      if (d && d.left > 1 && d.age > .8) return {kind:'tram',id:b.id,walk:true,text:'Get on the air tram'}
      hint = 'The doors open when it stops'
    }
    // The way down gives way to a cabin that is in.
    for (const s of ctx.lifts ?? []) {
      const [u,v] = inward({x:s.x,z:s.z_,yaw:s.yaw},me.x,me.z)
      if (Math.abs(me.y-s.hi) < 1.5 && Math.abs(u) < 1.7 && v > (s.down?.[0] ?? -.2) && v < (s.down?.[1] ?? 2.6)) return {kind:'lift',stop:s,up:false,text:'Take the elevator down'}
    }
    const list = trains(t), i = list.findIndex(b=>b.inside !== false && near(b,me) < 7 && Math.abs(b.y-me.y) < 9)
    if (i >= 0) {
      const b = list[i], level = Math.abs(me.y-(b.y-.94)) < .7, [,v] = inward({x:b.x,z:b.z,yaw:b.yaw||0},me.x,me.z)
      // On its platform: once the doors are open. On its roof: any time.
      if (!level) { if (me.y > b.y+1) return {kind:'train',id:i,text:'Ride the train'} }
      else if (v*b.direction > 0 && b.dwell != null && b.dwell > 1.3 && b.dwell < 14) return {kind:'train',id:i,walk:true,text:'Get on the train'}
      else if (v*b.direction > 0 && b.dwell != null && b.dwell < 1.4) { hint = 'The doors are opening…'; return null }
    }
    const old = left.find(c=>Math.hypot(c.x-me.x,c.z-me.z) < 3.8 && Math.abs(c.y-me.y) < 2.4)
    if (old) return {kind:'car',car:old,text:old.police ? 'Drive the police car' : 'Drive'}
    const c = cars?.near(me.x,me.z,3.8).find(c=>Math.abs(me.y+19.2) < 2.4)
    if (c) return c.type === 'taxi' && !c.parked ? {kind:'taxi',id:c.i,paint:c.paint,text:'Get in the taxi'} : c.type === 'bus' && !c.parked ? {kind:'bus',id:c.i,text:'Get on the bus'} : {kind:'car',take:c,text:c.type === 'bus' ? 'Drive the bus' : c.type === 'truck' || c.type === 'van' ? 'Drive the '+c.type : 'Drive'}
    // On a platform with nothing in: how long until the next one.
    for (const [name,at_,reach] of [['train',trains,40],['air tram',t=>trams(t,me),26]]) {
      const s = wait(at_,t,me,reach,80)
      if (s !== null && s > 0) { hint = 'Next '+name+' in '+s+' s'; break }
    }
    return null
  }

  // Names for the stops: the places on the city's map nearest to them.
  let places = []
  ;({manhattan:()=>import('../game/routes/places/manhattan.js'),sunset:()=>import('../game/routes/places/sunset.js')})[mapName]?.().then(m=>{ places = m.places.filter(p=>p[3] !== 'water' && p[3] !== 'line') }).catch(()=>{})
  function name(x,z,used) {
    let best = null, far = Infinity
    for (const p of places) { const d = Math.hypot(p[1]-x,p[2]-z)+(used.has(p[0]) ? 260 : 0); if (d < far) { far = d; best = p[0] } }
    return best
  }
  const film = (camera,eye,look_,fov) => {
    camera.position.copy(eye); camera.lookAt(look_)
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix() }
    camera.updateMatrixWorld()
  }
  // A clear place to step to from a door, on the pavement if there is one.
  function kerb(f,[u0,v0]) {
    let road = null
    for (const u of [2.2,3,3.8,4.6,1.3]) for (const v of [0,-1.5,1.5,-3,3]) {
      const [x,z] = outward(f,u0+u,v0+v), g = floor(x,-19.2,z)
      if (!g || g.water || g.moving || Math.abs(g.y+19.2) > .8 || !world().clear(x,g.y+.05,z)) continue
      if (g.y > -19.15) return {x,y:g.y,z}
      road ??= {x,y:g.y,z}
    }
    const [x,z] = outward(f,u0+1,v0)
    return road ?? {x,y:-19.2,z}
  }
  // What a trip by bus or taxi asks of the rides (journey.js).
  const host = {busStops:()=>busStops(),ctx,cars,game,floor,blink,say,beep,name,film,kerb,
    turn:(yaw,view)=>turn(yaw,view),me:()=>ride.me,stand(x,z){ ride.me = {x,z} },room:(dt,input)=>inRoom(dt,input),
    ready:(x,z)=>!!floor(x,-19.2,z),
    // The inside and who is in it, seen through the door from the start; and
    // the room to walk about in once aboard.
    furnish(kind){
      ride.mesh = interior(ctx,kind === 'bus' ? 'bus' : 'cab',kind === 'bus' ? undefined : ride.paint ?? 0xffae1a)
      ride.riders = guests(kind === 'bus' ? bus.riders : [[-.4,-.11,2,'sit']])
    },
    trains,within:b=>world().within(b.x,b.z,45),out:()=>out(),moved(){ ride.set = false },riders(pick){ ride.riders = pick(ride.riders); ride.trip.seats(ride.riders) },
    settle(kind){ if (kind === 'bus' || kind === 'train' || kind === 'tram') enter() },
    unsettle(){ ride.room = null },
    map(list){ if (list.length) map(); else say('This one ends here. Get off and take another.',5) },
    // A shop's room (shops/index.js) is no vehicle's: it brings its own.
    sound,clothes,people:()=>ride.riders ?? [],
    inside(room,mesh,people){ ride.room = room; ride.mesh = mesh; ride.riders = guests(people); ride.frame = frame(); ride.yaw = ride.frame.yaw; ride.speed = {x:0,y:0,z:0} },
    outside(){ if (ride.mesh) ride.mesh.visible = false; ride.room = ride.mesh = ride.riders = null },
    finish(p){
      const {trip} = ride
      if (ride.mesh) ride.mesh.visible = false
      ride = null; game.seat(null); going.push(trip)
      motor.position.set(p.x,p.y+.03,p.z); motor.velocity.set(0,0,0); motor.runSpeed = 0
    }}
  // The marks for the map: every station of the railways and the air tram,
  // and the bus stops, each with a name of its own.
  let buses = null
  function busStops() {
    if (buses || !cars?.spread) return buses ?? []
    buses = spaced(cars.spread(type=>type === 'bus',[0,30,60,90,120,150]),230)
    const used = new Map(), kinds = ['',' Square',' Market',' Corner',' Depot',' Gate',' Arcade',' Terrace']
    for (const s of buses) { const plain = name(s.x,s.z,new Map()) || 'City stop', n = (used.get(plain) ?? 0)+1; used.set(plain,n); s.name = plain+(kinds[n-1] ?? ' '+n) }
    return buses
  }
  let called = false
  function christen() {
    if (called || !places.length || !ctx.metro && mapName !== 'sunset') return
    called = true
    const all = ctx.metro ??= []
    if (mapName === 'sunset') all.push({x:-726,z:-42,rail:'main',name:'Bell Slip'},{x:750,z:-42,rail:'main',name:'Kiln Gardens'})
    // Named for the place nearby; those that share one are told apart by which
    // lies further south or north.
    const shared = new Map()
    for (const s of all) if (!s.name) { const plain = name(s.x,s.z,new Map()) || 'City'; (shared.get(plain) ?? shared.set(plain,[]).get(plain)).push(s) }
    for (const [plain,list] of shared) list.sort((a,b)=>a.x-b.x).forEach((s,i)=>{ s.name = plain+(list.length === 1 ? '' : i === 0 ? ' South' : i === list.length-1 ? ' North' : list.length === 3 ? ' Central' : ' '+(i+1)) })
    const ends = ctx.tramEnds ?? []
    for (const s of ends) s.name = (name(s.x,s.z,new Map()) || 'City')+' Air Tram'
    // Both by the same bridge: told apart by their side of the river.
    if (ends.length === 2 && ends[0].name === ends[1].name) ends.forEach((s,i)=>{ s.name = (s.z > ends[1-i].z ? 'Island' : 'City')+' Side Air Tram' })
    for (const draw of ctx.metroSigns ?? []) draw()
  }
  const marks = () => [...(ctx.metro ?? []).map(s=>({kind:'metro',x:s.x,z:s.z,name:s.name})),
    ...(ctx.tramEnds ?? []).map(s=>({kind:'tram',x:s.x,z:s.z,name:s.name})),
    ...busStops().map(s=>({kind:'bus',x:s.x,z:s.z,name:s.name})),...town?.marks ?? []]
  const going = []
  function body() {
    if (ride.trip) return ride.trip.post()
    if (ride.kind === 'tram') return ctx.trams(game.t).find(b=>b.id === ride.id)
    if (ride.kind === 'train') return trains(game.t)[ride.id]
  }
  // Where the room is now: its floor's middle, and how it is turned.
  function frame() {
    if (ride.kind === 'shop') return ride.trip.floor()
    if (ride.kind === 'lift') {
      // The cab has no windows: it is drawn in the open air over the
      // station, where no floor of the building can cut through it.
      const s = ride.stop
      return {x:s.x,y:s.hi+45,z:s.z_,yaw:s.yaw}
    }
    const b = ride.trip?.box ?? body()
    if (!b || b.inside === false) return null
    ride.at = b
    ride.speed = {x:b.vx,y:b.vy,z:b.vz}
    if (ride.kind === 'tram') return {x:b.x,y:b.y-1.5+.27,z:b.z,yaw:b.yaw}
    if (ride.kind === 'bus') return {x:b.x,y:b.y+.78,z:b.z,yaw:b.yaw}
    return {x:b.x+Math.cos(b.yaw)*ride.coach,y:b.y-1.8+.86,z:b.z-Math.sin(b.yaw)*ride.coach,yaw:b.yaw}
  }
  // Settle into a room: who else is in it, and where there is space to stand.
  function enter() {
    const me = motor.position, k = ride.kind
    ride.room = k === 'tram' ? cabin(ride.id%100 === 0 ? 1 : 2) : k === 'train' ? coach : k === 'bus' ? bus : lift
    if (k === 'train') {
      const b = ride.trip?.box ?? body(), n = Math.max(1,Math.round(b.w/PITCH)), [u] = inward({x:b.x,z:b.z,yaw:b.yaw||0},me.x,me.z)
      const i = Math.min(n-1,Math.max(0,Math.round(u/PITCH+(n-1)/2)))
      ride.coach = (i-(n-1)/2)*PITCH
    }
    if (k === 'lift') ride.t = 0
    ride.frame = frame()
    const [u,v] = inward(ride.frame,me.x,me.z)
    ride.me = k === 'lift' ? {x:0,z:.35} : k === 'bus' ? stand(bus,.5,-2.6) : k === 'train' ? stand(coach,[-6.9,-2.3,2.3,6.9].sort((a,b)=>Math.abs(a-u)-Math.abs(b-u))[0],0) : stand(ride.room,.2*Math.sign(u),v)
    ride.yaw = ride.frame.yaw
    if (k !== 'tram') ride.mesh = interior(ctx,k)
    ride.riders = guests(ride.room.riders ?? [])
    // Look down the length of it.
    const ahead = ride.frame.yaw+(k === 'train' ? Math.PI/2 : 0)
    lens.look({dx:turn(ahead,lens.yaw)})
  }
  function guests(list) {
    return list.map(([x,z,way,role],i)=>{
      const design = [18,4,12,10,21,20,13,25,14][(i+(ride.id??0))%9]
      const turned = way === 0 ? z > 0 ? Math.PI : 0 : way === 1 ? 1.3 : way === 2 ? Math.PI : .6
      return {design,role,x,z,turned,scale:cast[design].height,dyes:palette(design,(i+1)%4),side:i%2 ? 1 : -1,phase:0,seed:(i*3.727)%16,stride:1.25,
        aside:0,glance:0,noShadow:true,alpha:1,seatHeight:role === 'sit' ? .47 : undefined}
    })
  }
  // Passengers go through the crowd's own drawing.
  ;(ctx.sidewalkGuests ??= []).push((t,dt,camera,player,visible)=>{
    const f = ride?.trip ? ride.trip.floor() : ride?.frame
    if (!ride?.riders || !f) return
    for (const a of ride.riders) {
      const [x,z] = outward(f,a.x,a.z), eye = ctx.camera.position
      // Nobody stands in front of the lens.
      if (Math.hypot(x-eye.x,z-eye.z) < 1.3) continue
      visible.push(Object.assign(a.now ??= {...a},{x,z,y:f.y,yaw:a.turned+f.yaw}))
    }
  })
  function board(o) {
    ride = {...o}
    if (o.kind === 'shop') { ride.trip = (o.shop.kind === 'fair' ? fair : visit)(host,o); game.wing.close(); game.seat(seat); offer = null; return }
    if (o.kind === 'train') {
      // Before the trip starts: a train may be boarded from its roof.
      ride.trip = railway(host,o)
      ride.coach = ride.trip.coach
      ride.mesh = interior(ctx,'train')
      if (o.walk) ride.riders = guests(coach.riders); else { blink(); enter() }
      ride.trip.seats(ride.riders)
      game.wing.close(); game.seat(seat); offer = null
      return
    }
    if (o.kind === 'tram') {
      ride.trip = skycar(host,o)
      if (!o.walk) { blink(); enter() }
      game.wing.close(); game.seat(seat); offer = null
      return
    }
    if (o.kind === 'bus' || o.kind === 'taxi') {
      ride.trip = journey(host,o)
      host.furnish(o.kind)
      game.wing.close(); game.seat(seat); offer = null
      if (o.kind === 'taxi') say('“'+words[chat++%words.length]+'”',6)
      return
    }
    blink()
    if (o.kind === 'car') {
      ctx.calm = true
      if (o.car) left.splice(left.indexOf(o.car),1)
      else {
        const c = o.take
        cars.take(c.i)
        ride.car = {slot:cars.slot(c.type,c.paint),type:c.type,x:c.x,y:-19.2,z:c.z,yaw:Math.atan2(-c.dx,-c.dz),speed:c.speed*.4,steer:0,travel:0,from:c.i}
      }
      // A parked one pulls out into the road first, if that is clear.
      if (Math.abs(ride.car.speed) < .5) {
        const c = ride.car
        for (const u of [2.4,-2.4,2,-2]) {
          const spots = [0,2,-2,4].map(v=>[c.x+Math.cos(c.yaw)*u-Math.sin(c.yaw)*v,c.z-Math.sin(c.yaw)*u-Math.cos(c.yaw)*v])
          if (!spots.every(([x,z])=>{ const g = floor(x,c.y,z); return g && !g.water && g.y < c.y+.07 && world().clear(x,g.y+.05,z) })) continue
          c.x = spots[0][0]; c.z = spots[0][1]
          break
        }
      }
      lens.look({dx:turn(ride.car.yaw,lens.yaw)})
      const pipe = device() === 'gamepad' ? 'R1 or RB' : device() === 'touch' ? 'the rope button' : '1'
      say(ride.car.police ? 'The fastest car in town! Press '+pipe+' for the siren' : device() === 'gamepad' ? 'Right trigger to go, left trigger to brake and back up, stick to steer' : device() === 'touch' ? 'Push the stick to go and steer. Pull it back to reverse' : 'W and S to drive, A and D to steer, Shift to go faster, Q to brake and back up',6)
      dress(ride.car.type,ride.car.paint ?? o.take?.paint)
      ride.car.paint ??= o.take?.paint
    } else {
      enter()
      if (o.kind !== 'lift') say(o.kind === 'tram' ? 'Over the river we go! Have a walk around.' : 'Have a walk around while it drives.',5)
    }
    game.wing.close()
    game.seat(seat)
    offer = null
  }
  // The view from a car's seat; outside is a button away.
  let outside = false
  function dress(type,paint) {
    const make = makes[type] ?? {}, mesh = ride.mesh = interior(ctx,'car',paint ?? 0x3f5f8a)
    mesh.scale.set(make.wide ?? 1,make.tall ?? 1,1)
    ride.make = make
    ride.close = !outside
  }
  function view() {
    if (ride?.trip) { ride.trip.buttons()[1]?.do(); return true }
    if (ride?.kind !== 'car') return false
    ride.close = outside = !ride.close
    outside = !ride.close
    blink()
    return true
  }
  // Every way a ride ends comes through here.
  function done() {
    const was = ride
    ride = null
    game.seat(null)
    ctx.calm = false
    if (was.mesh) was.mesh.visible = false
    was.trip?.end()
    return was
  }
  const moving = () => Math.hypot(ride.speed?.x||0,ride.speed?.z||0) > 2.5
  // Out of a room: to a platform or the kerb beside it, else up on the roof.
  function out() {
    const {frame:f,room,kind,me:my} = ride, fast = moving(), me = motor.position
    const was = done()
    blink()
    if (kind === 'lift') {
      const s = was.stop, top = was.up, [x,z] = outward({x:s.x,z:s.z_,yaw:s.yaw},top ? 0 : .83,top ? -2.2 : s.z+1.9)
      me.set(x,(top ? s.hi : floor(x,s.lo,z)?.y ?? s.lo)+.03,z)
      motor.velocity.set(0,0,0)
      // Upstairs well inside the hall, the doors behind and the cabins ahead.
      lens.look({dx:turn(s.yaw+(top ? 0 : Math.PI),lens.yaw)})
      say(top ? s.metro ? (s.metro.name ? s.metro.name+'. ' : '')+'Wait here for the next train.' : 'The air tram stops on both sides of this platform.' : 'Street level.',5)
      return
    }
    const long = kind === 'train', half = long ? room.z1 : room.x1
    if (!fast || kind === 'bus') for (const away of [1.1,1.7,2.4,3.2]) for (const along of [0,1.5,-1.5,3,-3,5,-5]) for (const s of [1,-1]) {
      const u = (long ? my.x : 0)+along, [x,z] = outward(f,long ? u : s*(half+away),long ? s*(half+away) : my.z+along), g = world().under(x,f.y+1.2,z)
      if (g && !g.water && !g.moving && Math.abs(g.y-f.y) < 1.15 && world().clear(x,g.y+.05,z)) { me.set(x,g.y+.03,z); motor.velocity.set(0,0,0); return }
    }
    const [x,z] = outward(f,kind === 'tram' ? 1.1 : my.x,my.z)
    me.set(x,f.y+(kind === 'tram' ? 2.8 : kind === 'bus' ? 2.45 : 2.8),z)
    motor.velocity.set(was.speed?.x||0,0,was.speed?.z||0)
    say(kind === 'bus' ? '' : 'You are up on the roof. Jump off, or press again to go back inside.',5)
  }
  // The shortest way for the view from one heading to another, in look()'s own units.
  const turn = (yaw,view) => { const d = yaw-view; return Math.atan2(Math.sin(d),Math.cos(d)) }

  function leave(hop = 0) {
    if (!ride) return
    if (ride.room) return out()
    const spot_ = ride.kind === 'taxi' ? body() : null
    const was = done(), me = motor.position
    blink()
    if (was.kind === 'car') {
      const c = was.car
      c.speed = 0
      cars.place(c,0,0)
      left.push(c)
      // Too many cars left about: the oldest goes back to its own street.
      if (left.length > 6) give(left.shift())
    }
    if (was.kind === 'car' || was.kind === 'taxi') {
      const c = was.car ?? spot_, yaw = c.yaw
      // Out at the side with room to stand, or over the roof.
      const spots = [[2,0],[-2,0],[2,2],[-2,2],[2,-2],[-2,-2],[0,4],[0,-4]].map(([u,v])=>[c.x+Math.cos(yaw)*u-Math.sin(yaw)*v,c.z-Math.sin(yaw)*u-Math.cos(yaw)*v])
      const y = was.car ? c.y : -19.2
      const spot = spots.find(([x,z])=>{ const g = floor(x,y,z); return g && !g.water && world().clear(x,g.y+.05,z) })
      if (spot) me.set(spot[0],floor(spot[0],y,spot[1]).y+.03,spot[1])
      else me.set(c.x,y+2.2,c.z)
      motor.velocity.set(0,hop*.6,0)
    } else if (hop) motor.velocity.y = hop
  }
  function give(c) { cars.drop(c.slot); cars.give(c.from) }

  const seat = {
    get hidden() { return ride?.kind === 'car' },
    get still() { return !!ride?.trip && ride.trip.phase !== 'free' },
    before(input) {
      // Put somewhere else by the map or a mission: the ride is over.
      if (ride.set && motor.position.distanceTo(at) > 60) { const k = done(); if (k.kind === 'car') { cars.place(k.car,0,0); k.car.speed = 0; left.push(k.car) } return input }
      ride.input = input
      if (ride.trip) return blank(input)
      if (!ride.room && (input.jumpDown || input.jump && !ride.jump)) { leave(11); return {...blank(input)} }
      ride.jump = !!input.jump
      return blank(input)
    },
    after(dt) {
      if (!ride) return
      const {input} = ride
      if (ride.trip) {
        const {trip} = ride
        if (ride.room) ride.frame = frame()
        trip.step(dt,input)
        if (ride !== null) {
          if (ride.room) ride.frame = frame()
          const p = trip.post()
          motor.velocity.set(trip.inside ? p.vx : 0,0,trip.inside ? p.vz : 0)
          ride.set = true
        }
        at.copy(motor.position)
        return
      }
      if (ride.kind === 'car') {
        const c = ride.car, on = device(), x = input.x||0, y = input.y||0
        // A thumb's stick: pushed any way but back it goes, and it steers.
        // A gamepad: right trigger goes, left trigger brakes and backs up.
        const gas = on === 'touch' ? (Math.hypot(x,y) < .25 ? 0 : y > -.6 ? 1 : y) : on === 'gamepad' ? (input.run ? 1 : y > .55 || y < -.75 ? y : 0) : y || (input.run ? 1 : 0)
        const turning = Math.sign(x)*Math.abs(x)**1.5
        // Which way the street runs: as the nearest car on it.
        if ((laneWait -= dt) < 0) { laneWait = .5; const n = cars.near(c.x,c.z,30)[0]; lane = n ? Math.atan2(-n.dx,-n.dz) : null }
        const hit = drive(c,{gas,turn:turning,brake:!!input.dive,boost:!!input.run},dt,{clear,floor,lane,quick:c.police ? QUICK : 1})
        // No car goes through another: pushed out of any it touches.
        const [cw,ch,cd] = cars.size(c.type)
        let knock = 0
        for (const b of ctx.movers(game.t,c)) {
          if (b.h > 6 || b.y-b.h/2 > c.y+ch || b.y+b.h/2 < c.y+.4) continue
          const push = apart({x:c.x,z:c.z,yaw:c.yaw,w:cw,d:cd},b)
          if (!push) continue
          const k = Math.min(1,.6/Math.hypot(...push)), nx = c.x+push[0]*k, nz = c.z+push[1]*k, g = floor(nx,c.y,nz)
          if (g && !g.water && Math.abs(g.y-c.y) < .8) { c.x = nx; c.z = nz }
          const into = -(push[0]*-Math.sin(c.yaw)+push[1]*-Math.cos(c.yaw))/Math.hypot(...push)*Math.sign(c.speed)
          if (into > .5 && Math.abs(c.speed) > 3) { knock = Math.abs(c.speed); c.speed *= .45 }
        }
        c.braking = input.dive || gas*c.speed < 0
        cars.place(c,c.braking ? 1 : 0,c.steer)
        cars.show(c.slot,!ride.close)
        if (Math.max(hit,knock) > 7) ctx.flourish?.('burst',at.set(c.x-Math.sin(c.yaw)*2,c.y+1,c.z-Math.cos(c.yaw)*2),Math.min(.6,Math.max(hit,knock)/40))
        at.set(c.x,c.y+SEAT,c.z)
        motor.velocity.set(-Math.sin(c.yaw)*c.speed,0,-Math.cos(c.yaw)*c.speed)
        motor.yaw = c.yaw
        // The view comes round behind the car when nobody is looking about.
        idle = Math.abs(look-lens.yaw) > .0005 ? 0 : idle+dt
        if (idle > .7 && Math.abs(c.speed) > 2) { const d = turn(c.yaw,lens.yaw)*(1-Math.exp(-2.6*dt)); lens.look({dx:d}) }
        look = lens.yaw
        scare -= dt
        if (Math.abs(c.speed) > 7 && scare <= 0) { scare = .8; ctx.frighten?.(c.x-Math.sin(c.yaw)*5,c.y,c.z-Math.cos(c.yaw)*5,game.t,7) }
      } else if (ride.room) return inRoom(dt,input)
      else {
        const b = body()
        // The end of the line, or a taxi that turned out of sight.
        if (!b || ride.set && Math.hypot(b.x-at.x,b.z-at.z) > 90) return leave(6)
        at.set(b.x,b.y+SEAT,b.z)
        lens.look({dx:turn(b.yaw,ride.yaw)})
        ride.yaw = b.yaw
        motor.velocity.set(b.vx||0,0,b.vz||0)
        if (Math.hypot(b.vx||0,b.vz||0) > 1) motor.yaw = Math.atan2(-b.vx,-b.vz)
      }
      motor.position.copy(at)
      motor.runSpeed = 0
      ride.set = true
    },
    // From a seat the eye is the passenger's own.
    view(camera) {
      if (ride?.trip) return void ride.trip.view(camera,(x,y,z)=>new Vector3(x,y,z))
      if (!(ride?.kind === 'car' && ride.close)) return
      const c = ride.car
      const m = ride.make, back = m.back ?? 0, tall = m.tall ?? 1, f = {x:c.x,z:c.z,yaw:c.yaw}
      const [x,z] = outward(f,-.38*(m.wide ?? 1),back+.17)
      camera.position.set(x,c.y+1.2*tall,z)
      camera.rotation.set(Math.max(-.9,Math.min(.7,-(lens.pitch-.02))),lens.yaw,0,'YXZ')
      if (camera.fov !== 68) { camera.fov = 68; camera.updateProjectionMatrix() }
      camera.updateMatrixWorld()
    }
  }
  // One step of walking about inside.
  function inRoom(dt,input) {
    if (ride.kind === 'lift') ride.t += dt
    const f = frame()
    if (!f || ride.set && Math.hypot(f.x-ride.frame.x,f.z-ride.frame.z) > 90) return leave()
    if (ride.kind === 'train' && !ride.trip && !world().within(f.x,f.z,45)) { ride.frame = f; say('End of the line!'); return out() }
    if (f.yaw !== ride.yaw) { lens.look({dx:turn(f.yaw,ride.yaw)}); motor.yaw += turn(f.yaw,ride.yaw); ride.yaw = f.yaw }
    const move = Math.min(1,Math.hypot(input.x||0,input.y||0)), pace = move < .15 ? 0 : (input.run ? 3.2 : 1.75)*move*(ride.room.pace ?? 1)
    ride.pace = (ride.pace ?? 0)+(pace-(ride.pace ?? 0))*(1-Math.exp(-12*dt))
    if (pace) {
      const s = Math.sin(lens.yaw), c = Math.cos(lens.yaw), n = Math.hypot(input.x,input.y)
      ride.dir = [(c*input.x-s*input.y)/n,(-s*input.x-c*input.y)/n]
      motor.yaw += turn(Math.atan2(ride.dir[0],ride.dir[1]),motor.yaw)*(1-Math.exp(-12*dt))
    }
    const was = {...ride.me}
    if (ride.dir && ride.pace > .05) { const [u,v] = inward({...f,x:0,z:0},ride.dir[0],ride.dir[1]); walk(ride.room,ride.me,u*ride.pace*dt,v*ride.pace*dt) }
    const gone = Math.hypot(ride.me.x-was.x,ride.me.z-was.z)/dt
    ride.frame = f
    const [x,z] = outward(f,ride.me.x,ride.me.z)
    at.set(x,f.y+.01,z)
    motor.position.copy(at)
    motor.velocity.set(ride.speed?.x||0,0,ride.speed?.z||0)
    motor.runSpeed = gone < .05 ? 0 : gone
    // Dropped in from the roof, or in mid-stride: on their feet from here.
    if (motor.action.mode !== 'ground') motor.stand()
    ride.set = true
    if (ride.kind === 'lift' && ride.t > tripTime(ride.stop.hi-ride.stop.lo)+.5) out()
  }
  // The inside is drawn where the last step left it.
  function pose() {
    const m = ride?.mesh
    if (!m) return
    const f = ride.trip ? ride.trip.floor() : ride.room ? ride.frame : ride.car ?? body()
    m.visible = !!f && (!!ride.trip || !!ride.room || ride.close)
    if (!m.visible) return
    m.position.set(f.x,f.y,f.z); m.rotation.y = f.yaw
    ride.trip?.leaves?.(m)
    if (!ride.room && ride.make?.back) { const [x,z] = outward(f,0,ride.make.back); m.position.x = x; m.position.z = z }
    if (m.wheel) m.wheel.rotation.z = -(ride.car?.steer ?? 0)*1.6
    if (m.dials) m.dials(ride.car,game.t)
    if (m.light) { const k = lifted(ride.t,ride.stop.hi-ride.stop.lo); m.light.position.y = .62+1.36*(ride.up ? k : 1-k) }
  }

  function act() {
    if (blocked()) return false
    if (ride?.trip) { ride.trip.buttons()[0]?.do(); return true }
    if (ride) { if (ride.kind !== 'lift') leave(); return true }
    if (!offer || busy()) return false
    board(offer)
    return true
  }
  let count = 0, last = 0
  // A patrol car stands by the kerb somewhere near, in a parked one's place.
  let extras = null, bar = null, siren = false, wailAt = 0, seek = 3
  function patrol(dt) {
    if ((seek -= dt) < 0) {
      seek = 2
      const me = motor.position
      if (!ride && cars && !left.some(c=>c.police && Math.hypot(c.x-me.x,c.z-me.z) < 190)) {
        const fx = -Math.sin(lens.yaw), fz = -Math.cos(lens.yaw)
        const spot = cars.near(me.x,me.z,110).find(c=>{ const r = Math.hypot(c.x-me.x,c.z-me.z); return c.parked && c.type === 'sedan' && r > 12 && (r > 45 || (c.x-me.x)*fx+(c.z-me.z)*fz < -4) })
        if (spot) {
          const old = left.findIndex(c=>c.police)
          if (old >= 0) give(left.splice(old,1)[0])
          cars.take(spot.i)
          const c = {slot:cars.slot('sedan',PAINT),type:'sedan',paint:PAINT,police:true,x:spot.x,y:-19.2,z:spot.z,yaw:Math.atan2(-spot.dx,-spot.dz),speed:0,steer:0,travel:0,from:spot.i}
          left.push(c); cars.place(c,0,0)
        }
      }
    }
    const mine = ride?.kind === 'car' && ride.car.police
    if (!mine) siren = false
    ctx.siren = siren
    if (siren && game.t >= wailAt) { wailAt = game.t+1.25; sound?.(wail) }
    const at_ = mine ? !ride.close && ride.car : left.find(c=>c.police)
    if (at_ || bar) (bar ??= dressing(ctx,cars.size('sedan'))).place(at_ || null,siren,game.t)
  }
  // The siren in a patrol car, the horn in any other.
  function honk() {
    if (ride?.kind !== 'car') return false
    if (!ride.car.police) sound?.(horn)
    else { siren = !siren; wailAt = 0; say(siren ? 'Siren on' : 'Siren off',1.5) }
    return true
  }
  function step() {
    const dt = Math.min(.1,Math.max(0,game.t-last)); last = game.t
    for (const trip of [...going]) if (!trip.drift(dt)) going.splice(going.indexOf(trip),1)
    patrol(dt)
    christen()
    town?.step(dt)
    const c = ride?.kind === 'car' ? ride.car : null
    ctx.driven = c && {x:c.x,z:c.z,dx:-Math.sin(c.yaw),dz:-Math.cos(c.yaw)}
    if (c || extras) (extras ??= trim(ctx,cars)).place(c,c && !ride.close,game.t)
    if (!ride && ++count%12 === 0) offer = busy() ? null : find()
    if (ride) hint = ride.trip?.hint() ?? ''
    // Once far away, a car left behind goes back to its own street.
    const me = motor.position
    for (const c of [...left]) if (Math.hypot(c.x-me.x,c.z-me.z) > 420) { left.splice(left.indexOf(c),1); give(c) }
  }
  function draw(hide) {
    pose()
    const text = noteEnd > game.t ? note : ride?.kind === 'car' ? '' : hint
    node.hidden = hide || !(ride || offer || text)
    if (node.hidden) return
    const speed = ride?.kind === 'car' ? '<b>'+Math.round(Math.abs(ride.car.speed)*2.237)+'</b> mph' : ''
    const html = speed+(speed && text ? '<br>' : '')+text
    if (line.dataset.is !== html) { line.dataset.is = html; line.innerHTML = html }
    line.hidden = !html
    const two = ride?.trip?.buttons()
    button.hidden = !ride && !offer || ride?.kind === 'lift' || !!two && !two[0]
    const say_ = two ? two[0]?.text ?? '' : ride ? ride.kind === 'car' ? 'Get out' : moving() ? 'Climb out on the roof' : 'Get off' : offer?.text ?? ''
    if (label.textContent !== say_) label.textContent = say_
    const k = device() === 'gamepad' ? pad() : device() === 'touch' ? '' : 'Z'
    kbd.hidden = !k
    if (kbd.textContent !== k) kbd.textContent = k
    swap.hidden = two ? !two[1] : ride?.kind !== 'car'
    if (!swap.hidden) {
      const other = device() === 'gamepad' ? pad() === 'X' ? 'Y' : 'Triangle' : 'X'
      swap.children[0].hidden = !k; swap.children[0].textContent = other
      swap.children[1].textContent = two ? two[1].text : ride.close ? 'Outside view' : 'Inside view'
    }
  }
  // For the map: the stops to choose from, and a choice made.
  const trip = () => ride?.trip?.picking ? ride.trip : null
  return {get stops(){return trip()?.stops ?? null},get picking(){return trip()?.kind ?? null},pick:stop=>trip()?.pick(stop),anywhere:(x,z)=>trip()?.anywhere(x,z),
    get marks(){return marks()},get town(){return town},
    test:()=>left,railClock,act,honk,step,draw,leave,view,get ride(){return ride},get driving(){ return ride?.kind === 'car' }, get on(){return !!ride},get kind(){return ride?.kind ?? null},get offer(){return offer},get car(){return ride?.car ?? null},board,find}
}
