// A visit to Cloudtop Fair: through its door on the street and up, round its
// rides and games, and down again. It has the shape of a shop visit
// (shops/index.js), so the rides' own walking, buttons and prompts serve it.
import { Vector3, Quaternion } from 'three'
import { inward, outward } from '../rides/room.js'
import { ground, moving, park } from './park.js'
import { LAPS, PAR, TIME, track, heading, kart, steer, pace, ghost, good, boards, place, aim, needle, lift, wheel, gondola } from './rules.js'
import { paper, thud, bell } from '../shops/sounds.js'
const SKY = 640, SWING = 2*Math.PI, UP = new Vector3(0,1,0)
const ease = t => { const k = Math.min(1,Math.max(0,t)); return k*k*(3-2*k) }
const mix = (a,b,k) => a+(b-a)*k
const load = () => { try { const q = JSON.parse(localStorage.getItem('skyverse-fair') ?? '{}'); return q && typeof q === 'object' ? q : {} } catch { return {} } }
const save = q => { try { localStorage.setItem('skyverse-fair',JSON.stringify(q)) } catch { /* This visit only. */ } }
const clock = t => t.toFixed(1)+' s'

export function fair(h,o) {
  const {ctx,game} = h, {motor,lens} = game, s = o.shop, best = load()
  const f = {x:s.door.x-Math.sin(s.door.yaw)*park.z1,y:s.door.y+SKY,z:s.door.z-Math.cos(s.door.yaw)*park.z1,yaw:s.door.yaw}, post = {...f,vx:0,vz:0,speed:0}
  const street = {...s.door}
  let phase = 'walk', t = 0, time = 0, path = 0, turn = 0, rode = 0, list = boards(), score = 0, shots = 0, k = null, rows = [], rival = null, tries = 0, put = null, hit = 0, shown = 0
  const show = () => moving(ctx), to = name => { phase = name; t = 0; path = 0 }
  const pose = name => { const a = game.actor; if (name) a.playDance(name); else if (a.posed) a.toggleDance() }
  const hero = (x,y,z,yaw,run = 0) => { motor.position.set(x,y,z); motor.yaw = yaw; motor.runSpeed = run; if (motor.action.mode !== 'ground') motor.stand() }
  const at = (x,y,z) => { const [u,v] = outward(f,x,z); return [u,f.y+y,v] }
  const put_ = (x,y,z,yaw,run) => hero(...at(x,y,z),f.yaw+yaw,run)
  const look = yaw => lens.look({dx:h.turn(yaw,lens.yaw)})
  const tip = to => lens.look({dy:to-lens.pitch})
  const pave = (x,z) => (h.floor(x,street.y+.3,z)?.y ?? street.y)+.02
  const near = (x,z,r) => { const m = h.me(); return Math.hypot(m.x-x,m.z-z) < r }
  // A mark in the middle of the picture, while there is something to aim at.
  let mark = null
  const sight = on => { mark?.remove(); mark = null; if (on) { mark = document.createElement('div'); mark.className = 'fair-sight'; document.body.append(mark) } }
  const back = (x,z) => { sight(false); pose(null); h.stand(x,z); to('free') }
  function pavement(from,far,dt) { path += 1.9*dt; const d = Math.min(path,Math.abs(far-from)), v = from+Math.sign(far-from)*d, [x,z] = outward(street,0,v); hero(x,pave(x,z),z,street.yaw+(far < from ? Math.PI : 0),1.9); return d >= Math.abs(far-from) }
  function arrive() {
    h.inside(park,ground(ctx),[[14.9,5.5,1,'talk'],[-3,9,2,'talk'],[-2.1,9.3,3,'wait'],[6,6,0,'walk'],[-6.5,-11,1,'wait'],[7.5,-8.5,2,'talk'],[8.4,-8.8,3,'wait'],[-8.6,3.2,0,'wait'],[9.6,11.2,2,'walk']])
    h.people().forEach((a,i)=>{ a.home = [a.x,a.z]; a.n = i })
    const g = show().group; g.position.set(f.x,f.y,f.z); g.rotation.y = f.yaw; g.visible = true
    put_(0,.01,12.6,Math.PI); look(f.yaw); h.stand(0,12.4); h.sound?.(bell); h.say('“Welcome to Cloudtop Fair! Mind the edge.”',5)
  }
  const ready = (x,z) => near(x,z,2.4)
  const spots = [
    {x:0,z:-13.4,text:'Ride the big wheel',go(){ rode = 0; look(f.yaw); tip(.12); pose('sit'); to('wheel') }},
    {x:-10,z:-4,text:'Play Rope the Moon',go(){ list = boards(); score = shots = 0; look(f.yaw+Math.PI/2); tip(-.06); sight(true); h.say('Gold targets count for three!',2.5); to('targets') }},
    {x:13.1,z:-1.2,text:'Try the strength hammer',go(){ tries = 0; put = null; look(f.yaw); to('hammer') }},
    {x:-9.5,z:10.5,text:'Race the sky karts',go(){ k = kart(); rows = []; rival = good(best.run) ? best.run : pace(); look(f.yaw+k.yaw); tip(.16); pose('sit'); h.say(good(best.run) ? 'The pale kart is you, on your best run. Beat it!' : 'Follow the pale kart. Next time you race yourself!',5); to('ready') }},
    {x:12.2,z:5.5,text:'Get cloud candy',go(){ h.sound?.(paper); pose('hold'); to('snack') }}
  ]
  const eye = () => { const [x,z] = outward(f,-7.4,-4); return {x,y:f.y+1.95,z} }
  const ahead = () => { const p = -(lens.pitch-.02); return new Vector3(-Math.sin(lens.yaw)*Math.cos(p),Math.sin(p),-Math.cos(lens.yaw)*Math.cos(p)) }
  function shoot() {
    if (phase !== 'targets' || shown > .1) return
    shots++; shown = .22
    const d = ahead(), [dx,dz] = inward({...f,x:0,z:0},d.x,d.z), e = {x:-7.4,y:1.95,z:-4}, b = aim(list,time,e,{x:dx,y:d.y,z:dz})
    const end = b ? place(b,time) : {x:e.x+dx*8,y:e.y+d.y*8,z:e.z+dz*8}, a = new Vector3(-10.1,1.4,-2.3), c = new Vector3(end.x,end.y,end.z), m = show().line, l = a.distanceTo(c)
    m.position.copy(a).add(c).multiplyScalar(.5); m.scale.set(1,l,1); m.quaternion.copy(new Quaternion().setFromUnitVectors(UP,c.clone().sub(a).normalize())); m.visible = true
    pose('punch')
    if (b) { b.down = 1.5; score += b.gold ? 3 : 1; h.sound?.(bell) } else h.sound?.(paper)
  }
  function slam() {
    if (phase !== 'hammer' || put) return
    const power = lift(needle(t)); put = {power,t:0}; tries++; pose('punch'); h.sound?.(thud)
  }
  function wind(dt) {
    time += dt; turn += dt*SWING/wheel.time; shown = Math.max(0,shown-dt)
    const m = show()
    m.spin.rotation.z = turn; m.cars.forEach((c,i)=>{ const p = gondola(i,turn); c.position.set(p.x,p.y,p.z) }); m.round.rotation.y = time*.35; m.line.visible = shown > 0
    list.forEach((b,i)=>{ b.down = Math.max(0,b.down-dt); const p = place(b,time); m.plates[i].position.set(p.x,p.y,p.z); m.plates[i].rotation.z = Math.min(1,b.down*4)*Math.PI/2 })
    m.hammer.visible = phase !== 'hammer' || !!put; m.hammer.position.set(12.7,.02,-3.2); m.hammer.rotation.z = put ? -1.35 : -.25
    m.puck.position.y = .7+(put ? 7.9*put.power/100*Math.max(0,Math.sin(Math.min(1,put.t/1.5)*Math.PI)) : 0)
    m.mine.visible = true; const q = k ?? {...kart()}; m.mine.position.set(q.x,0,q.z); m.mine.rotation.y = q.yaw
    m.other.visible = !!k && !!rival; if (m.other.visible) { const g = ghost(rival,k.t); m.other.position.set(g.x,0,g.z); m.other.rotation.y = g.yaw }
    for (const a of h.people() ?? []) if (a.role === 'walk' && a.home) { const c = time*.5+a.n; a.x = a.home[0]+Math.sin(c)*1.6; a.z = a.home[1]+Math.cos(c)*1.6; a.turned = c+Math.PI/2; a.phase = (time*.62)%1 }
  }
  function finish() {
    k.done = true; const won = !good(best.run) ? k.t < PAR : k.t < best.time
    if (!(best.time <= k.t)) { best.time = +k.t.toFixed(2); best.run = rows; save(best) }
    h.sound?.(bell); h.say(won ? 'You win! '+clock(k.t)+'. That is the run to beat now.' : clock(k.t)+'. Best: '+clock(best.time)+'. Go again!',6); to('flag')
  }
  function step(dt,input) {
    t += dt
    const fire = !!input.grip, tap = fire && !h.was; h.was = fire
    if (phase === 'walk') { s.front?.open(ease((t-.15)/.6)); if (pavement(1.5,.35,dt) && t > .8) { s.front?.open(0); arrive(); to('free') } return }
    if (phase === 'off') { s.front?.open(1); if (pavement(.35,2.6,dt) && t > .5) { s.front?.open(0); look(s.door.yaw+Math.PI); h.finish({x:motor.position.x,y:motor.position.y-.03,z:motor.position.z}) } return }
    wind(dt)
    if (phase === 'free') return h.room(dt,input)
    motor.runSpeed = 0
    if (phase === 'wheel') {
      rode += dt; const i = 0, p = gondola(i,turn); put_(p.x,p.y-1.9,p.z+.35,Math.PI)
      if (!game.actor.posed) pose('sit')
      if (rode > wheel.time) { h.say('What a view!',3); back(0,-13) }
    } else if (phase === 'targets') {
      put_(-9.9,.01,-2.1,-Math.PI/2); if (shown <= 0 && game.actor.posed) pose(null)
      if (tap) shoot()
      if (t >= TIME) { const top = score > (best.score ?? 0); if (top) { best.score = score; save(best) } h.say((top ? 'New best! ' : '')+score+' points. Best: '+best.score+'.',5); h.sound?.(bell); back(-9.5,-4) }
    } else if (phase === 'hammer') {
      put_(13,.01,-2.3,Math.PI-.3); if (tap) slam()
      if (put) { put.t += dt; if (put.t > .5 && put.t-dt <= .5) pose(null); if (put.power >= 90 && put.t > .75 && put.t-dt <= .75) { h.sound?.(bell); h.say('Ding! You rang the bell!',3) }
        if (put.t > 2) { if (put.power > (best.hammer ?? 0)) { best.hammer = put.power; save(best) } put = null; t = 0; if (tries >= 3) { h.say('Best hit: '+best.hammer+' out of 100.',4); back(12,-.8) } } }
    } else if (phase === 'snack') { motor.yaw = f.yaw-Math.PI/2; if (tap || t > 2.2) { pose(null); h.say('Delicious! It tastes like rain and sugar.',3); to('free') } }
    else if (k) {
      const on = h.device?.() ?? 'keyboard', x = input.x||0, y = input.y||0
      const gas = y < -.5 || input.dive ? -1 : y > .25 || input.run || input.grip ? 1 : 0
      if (phase === 'ready') { if (t > 3) to('race') }
      else { steer(k,{gas,turn:Math.sign(x)*Math.abs(x)**1.3},dt); if (phase === 'race') { if (!rows.length || k.t-rows.at(-1)[0] >= .1) rows.push([+k.t.toFixed(2),+k.x.toFixed(2),+k.z.toFixed(2),+k.yaw.toFixed(3)]); if (k.done) finish() } else if (t > 4) { k = null; return back(-9.5,10) } }
      put_(k.x,.1,k.z,k.yaw+Math.PI); if (!game.actor.posed) pose('sit')
      const d = h.turn(f.yaw+k.yaw,lens.yaw); lens.look({dx:d*(1-Math.exp(-5*dt))})
    }
  }
  function end() { sight(false); const g = show().group; g.visible = false; if (s.front) { s.front.hidden = false; s.front.open(0) } pose(null); k = null }
  function leave() { end(); h.outside(); const [x,z] = outward(street,0,.35); hero(x,pave(x,z),z,street.yaw); to('off') }
  function buttons() {
    const quit = (x,z,text = 'Stop playing') => ({text,do(){ k = null; back(x,z) }})
    if (phase === 'wheel') return [null,quit(0,-13,'Get off')]
    if (phase === 'targets') return [{text:'Throw the rope',do:shoot},quit(-9.5,-4)]
    if (phase === 'hammer') return [put ? null : {text:'Hit it!',do:slam},quit(12,-.8)]
    if (phase === 'ready' || phase === 'race') return [null,quit(-9.5,10,'Leave the race')]
    if (phase !== 'free') return [null,null]
    const go = spots.find(q=>ready(q.x,q.z)), off = {text:'Leave the fair',do:leave}
    return go ? [{text:go.text,do:go.go},null] : near(0,13,2) ? [off,null] : [null,off]
  }
  const bar = () => { const n = Math.round((1-needle(t))*14); return '▮'.repeat(n)+'▯'.repeat(14-n) }
  const hint = () => phase === 'targets' ? score+' points · '+Math.ceil(TIME-t)+' s left<br>Look at a target and tap R2' : phase === 'hammer' ? put ? put.power+' out of 100' : 'Hit it when the bar is full · try '+(tries+1)+' of 3<br>'+bar() :
    phase === 'ready' ? 'Ready… '+Math.max(1,Math.ceil(3-t)) : phase === 'race' ? 'Lap '+k.lap+' of '+LAPS+' · '+clock(k.t)+(best.time ? ' · best '+clock(best.time) : '') : phase === 'wheel' ? 'Look around' : phase === 'free' && !spots.some(q=>ready(q.x,q.z)) ? 'Big wheel · sky karts · targets · hammer' : ''
  function view(camera,V) {
    const p = (F,x,y,z) => { const [u,v] = outward(F,x,z); return V(u,F.y+y,v) }
    if (phase === 'walk' || phase === 'off') return h.film(camera,p(street,3.1,1.9,5.2),p(street,0,1.15,.8),56)
    if (phase === 'targets') { const e = eye(), d = ahead(); return h.film(camera,V(e.x,e.y,e.z),V(e.x+d.x*5,e.y+d.y*5,e.z+d.z*5),58) }
    if (phase === 'hammer') return h.film(camera,p(f,10.6,2.2,2.2),p(f,14,3.4,-3.6),66)
    const u = Math.sin(lens.yaw), v = Math.cos(lens.yaw), q = motor.position
    const far = k ? 4.6 : phase === 'wheel' ? 3.1 : 4.2, up = (k ? 2 : 1.7)+Math.sin(lens.pitch)*far*.8
    return h.film(camera,V(q.x+u*far,Math.max(f.y+.5,q.y+up),q.z+v*far),V(q.x,q.y+(k ? .9 : 1.25),q.z),k ? 64+Math.min(8,k.speed*.4) : 62)
  }
  return {step,view,floor:()=>f,buttons,hint,pick(){},skip(){},post:()=>post,anywhere:()=>false,seats(){},leaves(){},drift:()=>false,away(){},end,
    get phase(){return phase},get kart(){return k},get score(){return score},get inside(){return true},get kind(){return 'shop'},get box(){return post},stops:[],dest:null,picking:false,light:null,spots}
}
