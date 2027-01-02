// Shops to go into: where they stand along the streets, and what happens
// from the door in and out again. A visit has the shape of a ride's trip
// (rides/skycar.js), so the rides' own walking, buttons and prompts serve it.
import { Vector3, VideoTexture, Mesh, PlaneGeometry, MeshBasicMaterial, SRGBColorSpace, DoubleSide } from 'three'
import { inward, outward } from '../rides/room.js'
import { foods, kinds, sites, brawl, strike, SLICES } from './menu.js'
import { room, interior, front, plate, mouth, hall, places } from './room.js'
import { card } from './card.js'
import { cartoons, player } from './cartoons.js'
import { films, credit, programme } from './films.js'
import { outlook } from './window.js'
import { crunch, paper, thud, bell } from './sounds.js'

const SKY = 640, FRONT = 170
const ease = t => { const k = Math.min(1,Math.max(0,t)); return k*k*(3-2*k) }
const mix = (a,b,k) => a+(b-a)*k

// Where each shop's door is, found once its street has come in.
export function streets(ctx,motor,floor) {
  let all = null, wait = 0, clock = 0
  const from = new Vector3(), to = new Vector3()
  function look(s) {
    if (floor(s.x,-19.2,s.z) === null) return false
    for (const along of [0,7,-7,14,-14,21,-21]) for (const side of [1,-1]) {
      const nx = -s.dz*side, nz = s.dx*side, px = s.x+s.dx*along, pz = s.z+s.dz*along
      const reach = (o,y) => { from.set(px+s.dx*o,y,pz+s.dz*o); to.set(from.x+nx*34,y,from.z+nz*34); return motor.cast(from,to,.1) }
      const d = reach(0,-16.4)
      if (!(d > 4.5 && d < 32)) continue
      if (![-3.1,-1.5,1.5,3.1].every(o=>Math.abs(reach(o,-16.4)-d) < .35) || Math.abs(reach(0,-17.6)-d) > .5) continue
      const at = k => [px+nx*(d-k),pz+nz*(d-k)], g = floor(...[at(1.4)[0],-19.2,at(1.4)[1]])
      if (!g || g.water || g.moving || g.y < -19.15 || g.y > -18.3) continue
      const [x,z] = at(.34)
      s.door = {x,y:g.y,z,yaw:Math.atan2(-nx,-nz)}
      return true
    }
    // Its building may still be on the way: looked for again, a while
    // later each time, before the map lets go of it.
    s.tried = (s.tried ?? 0)+1; s.again = clock+1.5*s.tried
    if (s.tried > 7) s.gone = true
    return false
  }
  return {
    get all(){ return all ??= ctx.cars?.spread ? sites(ctx.cars.spread(()=>true,[0]).filter(p=>!p.dx !== !p.dz)) : [] },
    step(dt) {
      const me = motor.position
      clock += dt
      if ((wait -= dt) < 0) { wait = .4; let best = null, far = FRONT; for (const s of this.all) if (!s.door && !s.gone && !(s.again > clock)) { const d = Math.hypot(s.x-me.x,s.z-me.z); if (d < far) { far = d; best = s } } if (best) look(best) }
      for (const s of this.all) if (s.door) {
        const near = Math.hypot(s.x-me.x,s.z-me.z) < FRONT
        if (near && !s.front) { s.front = front(ctx,s.kind); s.front.group.position.set(s.door.x,s.door.y,s.door.z); s.front.group.rotation.y = s.door.yaw }
        if (s.front) s.front.group.visible = near && !s.front.hidden
      }
    },
    // The shop whose door this is, near enough to go in.
    at(me) { return this.all.find(s=>s.door && Math.abs(me.y-s.door.y) < 1.6 && Math.hypot(me.x-s.door.x-Math.sin(s.door.yaw)*1.1,me.z-s.door.z-Math.cos(s.door.yaw)*1.1) < 2.3) },
    get marks(){ return this.all.filter(s=>!s.gone).map(s=>({kind:kinds[s.kind].mark,x:s.door?.x ?? s.x,z:s.door?.z ?? s.z,name:s.name})) }
  }
}

let film = null, robbed = 0, calls = 0
function projector(ctx) {
  if (film) return film
  const video = document.createElement('video'); video.playsInline = true; video.preload = 'none'
  const map = new VideoTexture(video); map.colorSpace = SRGBColorSpace
  const screen = new Mesh(new PlaneGeometry(1,1),new MeshBasicMaterial({map,side:DoubleSide})); screen.name = 'Cinema screen'; screen.frustumCulled = false; screen.visible = false; ctx.scene.add(screen)
  video.loop = false; video.crossOrigin = 'anonymous'
  const play = () => video.play().catch(()=>{ video.muted = true; return video.play().catch(()=>{}) })
  const show = programme([{name:'Skyverse: the trailer',file:new URL('../../art/trailer-film.mp3',import.meta.url).href},...films])
  let own = null, mine = false, tell = null
  // The trailer is a film (mp4) under a name that apps installed before there
  // was a cinema will serve; it is given its true type here.
  const reel = async f => f.src ??= URL.createObjectURL(new Blob([await (await fetch(f.file)).arrayBuffer()],{type:'video/mp4'}))
  const run = async f => {
    if (!f) return
    mine = false; tell?.(credit(f))
    try { await reel(f) } catch { if (screen.visible) run(show.failed()); return }
    if (mine || show.now !== f || !screen.visible) return
    video.src = f.src; video.muted = false; play()
  }
  video.addEventListener('ended',()=>mine ? play() : run(show.next()))
  video.addEventListener('playing',()=>{ if (!mine) show.fine() })
  video.addEventListener('error',()=>{ if (screen.visible && video.getAttribute('src')) run(show.failed()) })
  const pick = document.createElement('input'); pick.type = 'file'; pick.accept = 'video/*'; pick.hidden = true; document.body.append(pick)
  pick.addEventListener('change',()=>{ const f = pick.files[0]; if (!f) return; if (own) URL.revokeObjectURL(own); mine = true; own = URL.createObjectURL(f); video.src = own; video.muted = false; play(); pick.value = '' })
  let asked = false
  return film = {screen,video,
    start(say){ tell = say; asked = false; screen.visible = true; run(show.now) },
    // Each press the next film, and after the last a film of one's own.
    get offer(){ return !mine && !asked && show.now === films.at(-1) ? 'Play my own video' : 'Next film' },
    own(){ asked = true; pick.click() },
    skip(){ if (this.offer === 'Next film') { asked = false; run(mine ? show.now : show.next()) } else { asked = true; pick.click() } },
    fit(){ const k = video.videoWidth/video.videoHeight || 16/9, w = Math.min(9,5*k); screen.scale.set(w,w/k,1) },stop(){ tell = null; screen.visible = false; video.pause() }}
}

export function visit(h,o) {
  const {ctx,game} = h, {motor,lens} = game, s = o.shop, type = kinds[s.kind], place = room(s.kind), cinema = s.kind === 'cinema'
  const f = {x:s.door.x-Math.sin(s.door.yaw)*place.z1,y:s.door.y+SKY,z:s.door.z-Math.cos(s.door.yaw)*place.z1,yaw:s.door.yaw}, post = {x:f.x,y:f.y,z:f.z,yaw:f.yaw,vx:0,vz:0,speed:0}
  let chosen = 0
  let phase = 'walk', t = 0, path = null, pace = 0, seat = null, meal = null, bites = 0, bite = 9, opened = 0, held = false, hits = 0, blow = 9, clap = 0, done = false
  const robbery = s.kind === 'mart' && robbed++%2 === 0 || s.kind !== 'mart' && !cinema && ++calls%5 === 0
  const crew = []
  const to = name => { phase = name; t = 0; path = null; pace = 0 }
  const pose = name => { const a = game.actor; if (name) a.playDance(name); else if (a.posed) a.toggleDance() }
  const hero = (x,y,z,yaw,run = 0) => { motor.position.set(x,y,z); motor.yaw = yaw; motor.runSpeed = run; if (motor.action.mode !== 'ground') motor.stand() }
  const street = {x:s.door.x,y:s.door.y,z:s.door.z,yaw:s.door.yaw}
  const facing = (F,a,b) => { const [x,z] = outward(F,...a), [x1,z1] = outward(F,...b); return Math.atan2(x1-x,z1-z) }
  const ahead = lensward => lens.look({dx:h.turn(lensward,lens.yaw)})
  // A walk through points of frame F; true once there.
  function stroll(F,points,dt,y) {
    path ??= {s:0,points:[inward(F,motor.position.x,motor.position.z),...points]}
    pace = Math.min(2.1,pace+dt*6); path.s += pace*dt
    let left = path.s
    for (let i = 1; i < path.points.length; i++) {
      const a = path.points[i-1], c = path.points[i], l = Math.hypot(c[0]-a[0],c[1]-a[1])
      if (left < l) { const k = left/l, [x,z] = outward(F,mix(a[0],c[0],k),mix(a[1],c[1],k)); hero(x,y(x,z),z,facing(F,a,c),1.9); return false }
      left -= l
    }
    const [x,z] = outward(F,...path.points.at(-1)); hero(x,y(x,z),z,motor.yaw,0)
    return true
  }
  const pave = (x,z) => (h.floor(x,street.y+.3,z)?.y ?? street.y)+.02, indoors = () => f.y+.01
  const staff = () => h.people().find(a=>a.staff)
  const walk = (r,x,z) => { const nx = Math.max(place.x0+.4,Math.min(place.x1-.4,r.x+x)), nz = Math.max(place.z0+.4,Math.min(place.z1-.4,r.z+z)); if (!place.block.some(([a,b,c,d])=>nx > a-.25 && nx < c+.25 && nz > b-.25 && nz < d+.25)) { r.x = nx; r.z = nz } }
  function arrive() {
    const list = cinema ? [hall.seats[1],hall.seats[7],hall.seats[18],hall.seats[28]].map(p=>[p.x,p.z,2,'sit']) :
      [[-.4,-3.3,0,'talk'],...robbery ? [[.4,-1.3,2,'walk'],[-1.4,-1.1,2,'walk'],[1.6,-.4,2,'walk']] : s.kind === 'clothes' ? [[2.2,.6,1,'wait']] : s.kind === 'mart' ? [[1.9,2.2,1,'wait']] : [[-3.3,1.55,2,'sit'],[3.3,.35,3,'sit'],[2.2,-1.2,2,'wait']]]
    h.inside(place,interior(ctx,s.kind),list)
    const people = h.people()
    if (!cinema) { people[0].staff = true; people[0].turned = 0 }
    for (const a of people) if (a.role === 'sit' && !cinema) a.turned = a.z < 1 ? 0 : Math.PI
    if (robbery) people.slice(1).forEach(a=>{ Object.assign(a,{hp:2,robber:true,phase:0}); crew.push(a) })
    const [x,z] = outward(f,0,place.z1-.35); hero(x,f.y+.01,z,f.yaw+Math.PI); ahead(f.yaw); h.stand(0,place.z1-.4)
    h.sound?.(bell)
    if (!cinema) { if (s.front) s.front.hidden = true; const [wx,wz] = outward(f,0,place.z1+.09); outlook(ctx).show(wx,f.y+1.6,wz,f.yaw,place.x1-place.x0,2.5,SKY) }
    if (cinema) { const q = projector(ctx), [sx,sz] = outward(f,0,place.z0+.2); q.screen.position.set(sx,f.y+3.05,sz); q.screen.rotation.y = f.yaw; q.screen.visible = true; q.start(text=>h.say(text,6)) }
    if (robbery) { h.say('Robbery! Stop them: press Strike when they are close.',6) } else { h.say('“'+type.hi+'”',5) }
  }
  const left = () => crew.filter(r=>!r.down)
  function punch() {
    if (blow < .38) return
    blow = 0; pose('punch')
    const m = h.me(), got = strike(crew,m,walk)
    const near = got ?? left().sort((a,b)=>Math.hypot(a.x-m.x,a.z-m.z)-Math.hypot(b.x-m.x,b.z-m.z))[0]
    if (near) motor.yaw = facing(f,[m.x,m.z],[near.x,near.z])
    if (!got) return
    h.sound?.(thud)
    const [x,z] = outward(f,got.x,got.z); ctx.flourish?.('burst',new Vector3(x,f.y+1.3,z),.35)
    if (got.down) { got.role = 'sit'; got.seatHeight = .12 }
    if (!left().length) { done = true; h.say('“You saved us! Anything you want, it’s on the house.”',6) }
  }
  function fight(dt) {
    blow += dt; clap -= dt
    const m = h.me()
    for (const n of brawl(crew,m,dt,walk)) if (blow > .25) {
      h.stand(m.x+n.x*.55,m.z+n.z*.55); hits++; h.sound?.(thud)
      if (hits%6 === 0) { h.say('Take a breath! They backed off.',2.5); for (const r of crew) r.next = 4 }
    }
    for (const r of crew) if (!r.down) { const d = Math.hypot(m.x-r.x,m.z-r.z); r.turned = Math.atan2(m.x-r.x,m.z-r.z); r.role = d > 1.3 && !(r.hurt > 0) ? 'walk' : 'talk'; r.phase = ((r.phase||0)+dt*1.1)%1 }
    if (blow > .5 && game.actor.posed) pose(null)
  }
  const choice = () => type.sells?.[chosen]
  // The menu, and then the dish itself brought out before the hero.
  const order_ = () => card.show({title:s.name,note:'Everything is free for heroes.',items:type.sells.map(id=>({name:foods[id].name[0].toUpperCase()+foods[id].name.slice(1),note:foods[id].drink ? 'Drink' : 'Food',food:id})),pick(it,i){ chosen = i; bring() }})
  function bring() {
    meal = plate(ctx,choice()); meal.bites.forEach(m=>{ m.visible = true }); meal.box.forEach(m=>{ m.visible = false }); meal.group.visible = true
    const [u,y,v] = seat ? [seat.table.x,.775,seat.table.z] : cinema ? [-4.1,1.12,4.9] : [Math.max(-3.6,Math.min(2,h.me().x)),1.08,-2.15], [x,z] = outward(f,u,v)
    meal.group.position.set(x,f.y+y,z); meal.group.rotation.set(0,f.yaw+Math.PI/2,0); h.sound?.(bell); to('served')
  }
  const films_ = () => card.show({title:'What shall we watch?',note:'Each film plays from its makers’ own YouTube channel, so it needs the internet.',items:[{name:'The Skyverse trailer, then Sintel',note:'On the big screen'},...cartoons.map(c=>({...c,note:c.minutes+' min · '+c.by})),{name:'My own video',note:'From this device'}],
    pick(it,i){ if (it.id) { film.video.pause(); film.screen.visible = false; player.show(it.id) } else { player.hide(); film.screen.visible = true; if (i) film.own(); else film.start(text=>h.say(text,6)) } }})
  // The player follows the screen's place in the picture.
  const corner = new Vector3()
  function cover() {
    if (!player.on) return
    const xs = [], ys = [], W = innerWidth, H = innerHeight
    for (const u of [-4.5,4.5]) for (const y of [.5,5.55]) { const [x,z] = outward(f,u,place.z0+.2); corner.set(x,f.y+y,z).project(ctx.camera); xs.push((corner.x+1)/2*W); ys.push((1-corner.y)/2*H) }
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), w = Math.max(240,x1-x0); player.fit(x0,Math.max(8,y0),w,w*9/16)
  }
  const snacks = () => cinema && near(-4.1,5.6,1.7)
  const near = (x,z,r) => { const m = h.me(); return Math.hypot(m.x-x,m.z-z) < r }
  const atTill = () => !cinema && h.me().z < -.6 && h.me().x < 2.9
  function serve() { meal = plate(ctx,choice()); bites = 0; bite = 9; opened = 0; meal.bites.forEach(m=>{ m.visible = true }); meal.box.forEach(m=>{ m.visible = true }); meal.lid(0); held = true; pose(seat ? 'dine' : 'hold'); if (!seat) { ahead(f.yaw+.35); motor.yaw = f.yaw } to('open'); h.say('“Here you go, one '+foods[choice()].name+'!”',3.5) }
  function munch() {
    if (phase === 'open') { if (!opened) { opened = .01; h.sound?.(paper) } return }
    if (phase !== 'eat' || bite < .42) return
    if (bites >= SLICES) return
    bite = 0; bites++; pose(seat ? 'dinebite' : 'bite')
  }
  function finished() { meal.group.visible = false; mouth(ctx).visible = false; meal = null; held = false; if (seat) { pose('sit'); to('booth') } else { pose(null); to('free') } }
  function eating(dt) {
    bite += dt; if (seat) rest(); else motor.yaw = f.yaw; motor.runSpeed = 0
    if (phase === 'open') { if (opened) { opened = Math.min(1,opened+dt*1.9); meal.lid(ease(opened)) } if (opened >= 1) { meal.box.forEach(m=>{ m.visible = false }); to('eat') } }
    else {
      if (bite >= .26 && bite-dt < .26) { meal.bites[SLICES-bites].visible = false; h.sound?.(crunch) }
      if (bite > .6 && bite-dt <= .6) pose(seat ? 'dine' : 'hold')
      if (bites >= SLICES && bite > 1) { h.say('Delicious!',2.5); return finished() }
    }
    // The food in the hand, and the mouth it goes to.
    const root = game.actor.root, hand = root.getObjectByName('hand_r'), head = root.getObjectByName('head'), yaw = root.rotation.y, up = new Vector3(0,1,0)
    if (hand) { meal.group.visible = true; hand.getWorldPosition(meal.group.position).add(new Vector3(.02,.03,.11).applyAxisAngle(up,yaw)); meal.group.rotation.set(0,yaw+Math.PI/2,0) }
    if (head) { const m = mouth(ctx), k = phase === 'eat' ? Math.max(0,Math.sin(Math.min(1,bite/.5)*Math.PI)) : 0; m.visible = k > .03; head.getWorldPosition(m.position).add(new Vector3(0,.035,.105).applyAxisAngle(up,yaw)); m.rotation.y = yaw; m.scale.set(.024,.006+.022*k,.014) }
  }
  function mirror(dir) { const list = h.clothes.list(), i = list.indexOf(h.clothes.worn()); const n = list[(i+dir+list.length)%list.length]; h.clothes.choose(n); h.say(h.clothes.name(),4); h.sound?.(paper) }
  // In a booth: by the window, over the table.
  const diner = !cinema && s.kind !== 'clothes' && s.kind !== 'mart'
  function rest() { const [x,z] = outward(f,seat.x+seat.dx*.3,seat.z+seat.dz*.3); hero(x,f.y+.01,z,f.yaw+Math.atan2(seat.dx,seat.dz)) }
  const bench = () => { let best = null, far = 1.6; if (diner) for (const q of places) { const d = Math.hypot(h.me().x-q.x*.8,h.me().z-q.z+(q.window ? .7 : 0)); if (d < far && !h.people().some(a=>a.role === 'sit' && Math.hypot(a.x-q.x,a.z-q.z) < .5)) { far = d; best = q } } return best }
  const spot = () => { let best = null, far = 1.15; for (const q of hall.seats) { const d = Math.hypot(h.me().x-q.x,h.me().z-q.z+.35); if (d < far && !h.people().some(a=>Math.abs(a.x-q.x) < .3 && Math.abs(a.z-q.z) < .3)) { far = d; best = q } } return best }
  function step(dt,input) {
    t += dt
    const fire = !!input.grip, tap = fire && !h.was; h.was = fire
    if (phase === 'walk') { s.front?.open(ease((t-.15)/.6)); if (stroll(street,[[0,1.5],[0,.35]],dt,pave) && t > .8) { arrive(); to('in') } }
    else if (phase === 'in') { if (stroll(f,[[0,place.z1-1.9]],dt,indoors)) { s.front?.open(0); h.stand(0,place.z1-1.9); to('free') } }
    else if (phase === 'free') {
      if (crew.length && !done) { fight(dt); if (tap) punch() }
      else if (clap > 0) clap -= dt
      const a = staff(); if (a) a.turned = mix(a.turned,Math.atan2(h.me().x-a.x,h.me().z-a.z),Math.min(1,dt*4))
      if (a) a.role = t < 4 || crew.length && !done ? 'talk' : 'wait'
      return h.room(dt,input)
    } else if (phase === 'served') { if (seat) rest(); if (tap && t > .3 || t > 1.6) serve() }
    else if (phase === 'open' || phase === 'eat') { if (tap) munch(); eating(dt) }
    else if (phase === 'booth') { rest(); if (!game.actor.posed) pose('sit') }
    else if (phase === 'try') { motor.yaw = f.yaw+.15; motor.runSpeed = 0 }
    else if (phase === 'seated') { const [x,z] = outward(f,seat.x,seat.z-.28); hero(x,f.y+.01,z,f.yaw+Math.PI); if (!game.actor.posed) pose('sit') }
    else if (phase === 'off') {
      s.front?.open(1)
      if (stroll(street,[[0,1.6],[0,2.6]],dt,pave) && t > .5) { s.front?.open(0); lens.look({dx:h.turn(s.door.yaw+Math.PI,lens.yaw)}); h.finish({x:motor.position.x,y:motor.position.y-.03,z:motor.position.z}) }
    }
    if (cinema && film) { film.fit(); cover() }
  }
  function leave() { end(); h.outside(); const [x,z] = outward(street,0,.35); hero(x,pave(x,z),z,s.door.yaw); to('off') }
  function end() { if (!cinema) outlook(ctx).hide(); if (s.front) s.front.hidden = false; s.front?.open(0); if (meal) meal.group.visible = false; if (held) mouth(ctx).visible = false; held = false; film?.stop(); player.hide(); card.hide(); pose(null) }
  const off = {text:'Leave',do:leave}
  function buttons() {
    if (card.open) return [null,null]
    if (phase === 'served') return [{text:'Pick it up',do:serve},null]
    if (phase === 'open') return [{text:'Open it',do:munch},null]
    if (phase === 'eat') return [{text:foods[choice()].drink ? 'Take a sip' : bites ? 'Take another bite' : 'Take a bite',do:munch},{text:'Put it down',do:finished}]
    if (phase === 'try') return [{text:'Next outfit',do:()=>mirror(1)},{text:'Keep this one',do(){ to('free'); h.say('Looking good!',3) }}]
    if (phase === 'booth') return [{text:'Look at the menu',do:order_},{text:'Stand up',do(){ pose(null); h.stand(seat.x*.5,seat.z-(seat.window ? 1.2 : 0)); seat = null; to('free') }}]
    if (phase === 'seated') return [{text:'Choose a film',do:films_},{text:'Stand up',do(){ pose(null); h.stand(seat.x,seat.z-.5); seat = null; to('free') }}]
    if (phase !== 'free') return [null,null]
    if (crew.length && !done) return [{text:'Strike',do:punch},null]
    const out = near(0,place.z1-.4,1.9)
    if (snacks()) return [{text:'Get a snack',do:order_},off]
    if (cinema) { const q = spot(); return q ? [{text:'Sit down',do(){ seat = q; to('seated') }},off] : out ? [off,null] : [null,off] }
    if (s.kind === 'clothes' && (atTill() || Math.abs(h.me().x) > 1.5) && !out) return [{text:'Try clothes on',do(){ to('try'); motor.runSpeed = 0; h.say(h.clothes.name(),4) }},off]
    if (type.sells && atTill()) return [{text:'Look at the menu',do:order_},off]
    const q = bench()
    if (q && !out) return [{text:'Sit by the window',do(){ seat = q; to('booth') }},off]
    return out ? [off,null] : [null,off]
  }
  const hint = () => phase === 'eat' ? 'Keep tapping R2 to eat' : phase === 'open' ? 'Tap R2 to open it' : phase === 'free' && crew.length && !done ? left().length+' left' : phase === 'free' && type.sells && !atTill() ? diner ? 'Order at the counter, or sit by the window' : 'Walk up to the counter' : phase === 'free' && s.kind === 'clothes' && !atTill() ? 'Have a look at the racks' : phase === 'free' && cinema && !spot() ? 'Find a seat' : ''
  // Walking about: behind the hero, and never past a wall.
  function follow(camera,p) {
    const m = h.me(), a = lens.yaw-f.yaw, u = Math.sin(a), v = Math.cos(a), in_ = (c,lo,hi) => Math.max(lo+.25,Math.min(hi-.25,c))
    let d = 2.9
    for (const [c,k,lo,hi] of [[m.x,u,place.x0,place.x1],[m.z,v,place.z0,place.z1]]) if (Math.abs(k) > .001) d = Math.min(d,((k > 0 ? hi-.25 : lo+.25)-c)/k)
    d = Math.max(.7,d)
    const up = 1.75+Math.sin(lens.pitch)*d*.7+(2.9-d)*.18
    h.film(camera,p(f,in_(m.x+u*d,place.x0,place.x1),Math.max(.4,Math.min(place.top-.25,up)),in_(m.z+v*d,place.z0,place.z1)),p(f,m.x,1.3,m.z),62)
  }
  function view(camera,V) {
    const p = (F,u,y,v) => { const [x,z] = outward(F,u,v); return V(x,F.y+y,z) }
    if (phase === 'walk' || phase === 'off') return h.film(camera,p(street,3.1,1.9,5.2),p(street,0,1.15,.8),56)
    if (phase === 'in') return h.film(camera,p(f,-2.3,2.1,place.z1-4.6),p(f,0,1.15,place.z1-1),62)
    if (seat && !cinema) { const q = seat.table; return h.film(camera,seat.window ? p(f,q.x+seat.dx*.95,1.5,q.z-1.05) : p(f,q.x-Math.sign(q.x)*1.2,1.5,q.z+seat.dz*.7),p(f,q.x-seat.dx*.55,.95,q.z+(seat.window ? .35 : 0)),seat.window ? 64 : 56) }
    if (phase === 'served') { const m = h.me(); return h.film(camera,p(f,m.x+.9,1.75,m.z+1.3),p(f,m.x,1,m.z-.7),50) }
    if (phase === 'open' || phase === 'eat') { const m = h.me(); return h.film(camera,p(f,m.x+.5,1.5,m.z+1.4),p(f,m.x,1.2,m.z),50) }
    if (phase === 'try') { const m = h.me(); return h.film(camera,p(f,m.x*.7+.3,1.5,m.z+3),p(f,m.x,.95,m.z),46) }
    if (phase === 'free') return follow(camera,(F,u,y,v)=>p(F,u,y,v))
    if (phase === 'seated') return h.film(camera,p(f,seat.x*.75,2.15,seat.z+1.6),p(f,0,2.55,place.z0),58)
  }
  return {step,view,floor:()=>f,buttons,hint,pick(){},skip(){},post:()=>post,anywhere:()=>false,seats(){},leaves(){},drift:()=>false,away(){},end,
    get phase(){return phase},get inside(){return true},get kind(){return 'shop'},get box(){return post},stops:[],dest:null,picking:false,light:null,crew}
}
