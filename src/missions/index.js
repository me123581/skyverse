// Missions in free roam: a light over the next one's streets, a plate that
// says what to do, an arrow to it, and the villain on their disc.
import { Vector3 } from 'three'
import { makePlayer } from '../player/index.js'
import { applyDesign } from '../designer/apply.js'
import { shell } from '../game/routes/spheres.js'
import { missions, reach } from './story.js'
import { mission } from './run.js'
import { flight } from './flight.js'
import { nearest, speech, job, alarms, alarm } from './talk.js'
import { script, calls, parts as roles } from './script.js'
import { roster as makeRoster } from './cast.js'
import { voices } from './voice.js'
import { stage, level } from './scene.js'
import { storyPage } from './cards.js'
import './missions.css'

const key = 'swing-missions'
const tint = hex => [hex>>16,hex>>8&255,hex&255].map(v=>v/255)
const paint = (s,hex) => {
  const c = tint(hex)
  s.uniforms.deep.value.fromArray(c.map(v=>v*.5))
  s.uniforms.hot.value.fromArray(c.map(v=>v*1.25))
  s.uniforms.core.value.fromArray(c.map(v=>.55+v*.9))
}
export function saved(text) {
  let done
  try { done = JSON.parse(text)?.done } catch { done = null }
  return missions.map(m=>m.id).filter(id=>Array.isArray(done) && done.includes(id))
}

// `cast(id)`: a person's model and look, fresh. `ground(x,z)`: the highest
// floor. `begin()`: a mission takes over from a course. `go(x,z)`: travel.
export function missionPlay({ctx,game,cast,city,go,riding,bell = ()=>{},blocked = ()=>false,device = ()=>'keyboard',buttons = ()=>({left:'X'}),sound = ()=>{},people = ()=>[],playing = ()=>'rook',become = async ()=>{},clothe = async ()=>{}}) {
  let done = []
  try { done = saved(localStorage.getItem(key)) } catch { /* This page only. */ }
  let at = missions.findIndex(m=>!done.includes(m.id))
  if (at < 0) at = 0
  let task = null, friend = null, chats = Math.floor(Math.random()*9)
  const plan_ = () => task ?? missions[at]
  let now = null, figure = null, coming = 0, t = 0, note = '', noteEnd = 0, rest = 0, floor = null, hold = false
  const me = new Vector3(), v = new Vector3()
  const beacon = shell(ctx), through = shell(ctx,{ghost:true,order:8}), disc = shell(ctx), shield = shell(ctx), ghost = shell(ctx,{ghost:true,order:8})
  const lights = Array.from({length:8},()=>shell(ctx)), sparks = Array.from({length:14},()=>shell(ctx))
  const all = [beacon,through,disc,shield,ghost,...lights,...sparks]

  const node = document.createElement('section')
  node.className = 'ink-mission'
  node.setAttribute('aria-label','Mission')
  node.innerHTML = '<div class="plate"><b class="who"></b><span class="task"></span><span class="count"></span><div class="acts">'+
    '<button type="button" data-m="go">Go there <kbd>J</kbd></button><button type="button" data-m="skip">Next <kbd>B</kbd></button><button type="button" data-m="quit">Give up</button></div><div class="acts thumb"><button type="button" data-t="wings">Wings</button><button type="button" data-t="strike">Strike</button></div></div>'+
    '<button type="button" class="ask" data-t="strike" hidden><kbd>Z</kbd> Talk</button><p class="line" role="status" hidden></p><div class="point" hidden><i></i><span></span></div>'
  document.body.append(node)
  const $ = q => node.querySelector(q)
  const write = (q,text) => { const n = $(q); if (n.textContent !== text) n.textContent = text }
  const say = (text,time = 5) => { note = text; noteEnd = t+time }

  // The story: who is who, their voices, the scenes and the calls.
  const roster = makeRoster(), voice = voices({sound}), film = stage({ctx,game,voice})
  const screen = document.createElement('section')
  screen.className = 'ink-scene'
  screen.hidden = true
  screen.innerHTML = '<div class="phone" hidden><span class="pic"></span><div><b></b><span class="line-of"></span></div></div><p class="words" role="status" hidden><b></b><span></span></p>'+
    '<div class="tools" hidden><button type="button" data-s="next">Next</button><button type="button" data-s="skip">Skip scene</button></div>'
  document.body.append(screen)
  const part = q => screen.querySelector(q)
  const who = id => { const c = roster.get(id); return c.who === 'you' ? {...c,who:playing()} : c }
  const nameOf = id => { const c = roster.get(id); return id === 'hero' && c.who === 'you' && c.name === 'You' ? people().find(p=>p.id === playing())?.name ?? 'You' : c.name }
  const portrait = id => people().find(p=>p.id === who(id).who)
  function caption(id,words) {
    part('.words').hidden = !id
    if (id) { part('.words b').textContent = nameOf(id); part('.words span').textContent = words }
    screen.hidden = !id && part('.phone').hidden
  }
  // Calls and words in play, one after another: {part, words, phone}.
  const queue = []
  let talking = null, ringing = 0
  function tell(list,phone = false,after = null) { queue.push(...list.map(([id,words],i)=>({id,words,phone:phone && id !== 'hero',call:phone,start:phone && !i})),...after ? [{after}] : []) }
  function quiet() { queue.length = 0; talking = null; ringing = 0; voice.hush(); part('.phone').hidden = true; caption(null) }
  function chat(dt) {
    if (film.on) return
    if (ringing > 0) { ringing -= dt; if (ringing > 0) return; part('.phone').classList.remove('ringing'); speak(talking); return }
    if (talking) { talking.left -= dt; if (talking.left > 0) return; talking = null }
    const line = queue.shift()
    if (!line) { if (!part('.words').hidden || !part('.phone').hidden) { part('.phone').hidden = true; caption(null) } return }
    if (line.after) return line.after()
    talking = line
    if (!line.call) part('.phone').hidden = true
    if (line.phone) {
      const box = part('.phone'), p = portrait(line.id), had = box.dataset.who === line.id && !box.hidden
      box.hidden = screen.hidden = false
      box.dataset.who = line.id
      part('.pic').replaceChildren(p?.face ? Object.assign(new Image(),{src:p.face,alt:''}) : Object.assign(document.createElement('i'),{textContent:nameOf(line.id)[0]}))
      part('.phone b').textContent = nameOf(line.id)
      if (!had && line.start) { part('.line-of').textContent = 'Calling…'; box.classList.add('ringing'); ringing = .9; voice.ring(); return }
    }
    speak(line)
  }
  function speak(line) {
    if (!line) return
    part('.line-of').textContent = 'On the phone'
    line.left = voice.say(line.id,who(line.id).voice,line.words,{phone:line.phone})
    caption(line.id,line.words)
  }
  // A scene in the city, or the same words as a call where there is no room.
  let extras = [], wait = null
  const ground = (x,z)=>city().within(x,z,30) ? city().ground(x,z) : null
  async function perform(lines,near,done,known = {}) {
    const spot = level(ground,near.x,near.z), token = wait = {}
    if (!spot) { wait = null; return tell(lines,true,done) }
    try {
      const actors = {...known}
      for (const id of new Set(lines.map(l=>l[0]))) if (id !== 'hero' && !actors[id]) { const a = await build(id); extras.push(a); actors[id] = a }
      if (wait !== token) return
      wait = null
      screen.classList.add('film')
      part('.tools').hidden = false
      screen.hidden = false
      film.play({lines,actors,spot,ground,voiceOf:id=>who(id).voice,caption,done(){
        screen.classList.remove('film')
        part('.tools').hidden = true
        for (const a of extras.splice(0)) dispose(a)
        done()
      }})
    } catch (error) { console.warn('Scene',error); if (wait === token) { wait = null; tell(lines,true,done) } }
  }
  screen.addEventListener('click',e=>{ const b = e.target.closest('[data-s]'); if (b) { b.blur(); if (b.dataset.s === 'next') film.next(); else film.skip() } })

  let scareAt = 0
  // The villain, once per mission, made away from the first moment of it.
  async function invite(plan) {
    const mine = ++coming, actor = await build(plan.villain.part ?? plan.id,plan.villain)
    if (mine !== coming) return dispose(actor)
    figure = actor
    hold = true
    return actor
  }
  // Whoever plays `id`. A thief still played as written wears the thief's own things.
  async function build(id,villain = null) {
    const c = who(id), guest = c.who.startsWith('guest:'), {asset,look,set} = await cast(guest ? 'rook' : c.who)
    const actor = makePlayer(asset,ctx.u,look), costume = villain && c.who === roles[id].who
    actor.wear(costume ? villain.set : set)
    if (costume) applyDesign(actor,{on:true,set:villain.set,wear:villain.wear,colour:villain.colour})
    if (guest) await clothe(actor,c.who.slice(6)).catch(error=>console.warn('Part',error))
    actor.root.visible = false
    actor.root.name = c.name
    ctx.scene.add(actor.root)
    return actor
  }
  function dismiss() {
    coming++
    if (figure) dispose(figure)
    figure = null
  }
  function dispose(actor) {
    ctx.scene.remove(actor.root)
    actor.root.traverse(o=>{ if (o.isSkinnedMesh) { o.geometry.dispose(); o.customDepthMaterial?.dispose(); o.material.dispose() } })
    const u = actor.parts.uniforms
    for (const k of ['art','twill','scan']) u[k].value?.dispose?.()
  }
  // Lights over the streets and low roofs round about, apart from one
  // another. The real streets climb and fall, so heights count from the
  // lowest street near.
  function spots(count) {
    const floors = []
    for (let i = 0; i < 90; i++) {
      const a = i*2.399963, r = 30+150*Math.sqrt((i+.5)/90), x = me.x+r*Math.cos(a), z = me.z+r*Math.sin(a), g = ground(x,z)
      if (g && !g.moving && !ctx.waterAt?.(x,z)) floors.push({x,y:g.y,z})
    }
    if (floors.length < 20) return null
    const street = floors.map(f=>f.y).sort((a,b)=>a-b)[Math.floor(floors.length*.12)]
    for (const [high,apart] of [[22,45],[38,38],[70,28]]) {
      const found = []
      for (const f of floors) {
        // Not down a tunnel's mouth, nor high on a tower.
        if (f.y < street-5 || f.y > street+high || found.some(o=>Math.hypot(o.x-f.x,o.z-f.z) < apart)) continue
        found.push({x:f.x,y:f.y+6,z:f.z})
        if (found.length === count) return found
      }
    }
    return null
  }
  function start() {
    const plan = plan_(), id = plan.villain.part ?? plan.id
    const go = () => { opening = false; now = mission(plan,{spots,flight:flight({ground,home:plan}),hero:plan.errand ? [] : roster.get('hero').powers,foe:plan.errand || id === 'mentor' ? [] : roster.get(id).powers}) }
    if (plan.errand) return go()
    opening = true
    const told = script[plan.id], failed = error => { console.warn('Mission',error); opening = false; rest = 5; dismiss(); say('The mission could not load. Try again.') }
    for (const l of [...told.open,...told.parts]) voice.ready(l[0],who(l[0]).voice)
    invite(plan).then(actor=>{ if (actor && opening) return perform(told.open,plan_(),go,{[id]:actor}) }).catch(failed)
  }
  let opening = false, again = 0
  function end(rests = 4) { now = null; opening = false; wait = null; again = 0; rest = rests; task = null; offer = null; callAt = t+150; quiet(); dismiss() }
  // A chapter from the Story page: there at once, and begun on arrival.
  let bound = null
  async function begin(i) {
    if (now || opening) end(0)
    at = i; floor = null; bound = {i,left:40,tries:0,rest:1.5}
    const hero = roster.get('hero').who
    if (hero !== 'you' && hero !== playing()) await become(hero)
    travel(i)
  }
  // Round the light until there is a place to stand.
  const round = [[30,0],[0,30],[-30,0],[0,-30],[75,20],[-20,75],[-75,-20],[20,-75]]
  function travel(i) {
    const {x,z} = missions[i], [dx,dz] = round[bound.tries++%round.length]
    if (Math.hypot(x-me.x,z-me.z) > 60) go(x+dx,z+dz)
  }
  let sure = 0
  function act(what) {
    if (blocked()) return
    if (what === 'go' && !now && offer) { task = offer; offer = null; start() }
    else if (what === 'go' && !now) begin(at)
    else if (what === 'skip' && offer) { offer = null; callAt = t+150 }
    else if (what === 'skip' && !now) { at = (at+1)%reached(); floor = null }
    // By key or gamepad, asked twice, so no slip ends it.
    else if (what === 'leave') { if (t < sure) { sure = 0; act('quit') } else { sure = t+4; say('Press again to give up this mission',4) } }
    else if (what === 'quit' && (now || opening)) { say('Mission left'); end() }
  }
  node.addEventListener('click',e=>{ const b = e.target.closest('[data-m]'); if (b) { act(b.dataset.m); b.blur() }
    const h = e.target.closest('[data-t]'); if (h) { if (h.dataset.t === 'strike') strike(); else game.wing.toggle(game.lens.yaw); h.blur() } })
  // A strike: a lunge at the villain, if they are near enough to reach.
  let lunge = 0
  // A word with whoever is nearest: a line, the way to a mission, or an errand.
  function talk() {
    if (!friend || blocked()) return false
    const a = friend, plan = missions[at]
    a.held = 6
    const s = speech(chats++,now ? null : plan,Math.round(Math.hypot(plan.x-me.x,plan.z-me.z)/10)*10)
    if (s.errand && !now) { task = job(s.errand); start() }
    else { say('“'+(s.text ?? 'Good luck out there!')+'”',5); if (s.face) face() }
    return true
  }
  function strike() {
    const w = now?.run.villain
    if (!w && talk()) return
    if (!w || lunge > -.25) return
    v.set(w.x-me.x,w.y-me.y,w.z-me.z)
    const d = v.length()
    const far = 26+(roster.get('hero').powers.includes('leap') ? 14 : 0)
    if (d > far) return say('Get closer, then strike',1.5)
    game.wing.close()
    game.motor.velocity.copy(v.multiplyScalar(Math.max(34,d*1.9)/Math.max(1,d)))
    lunge = .7
  }

  function news() {
    for (const n of now.run.news.splice(0)) {
      if (n.type === 'part') {
        const plan = plan_(), line = script[plan.id]?.parts[now.run.part]
        if (plan.errand) say(n.part.say ?? n.part.title,7)
        else if (n.again) say('Try this part again',3)
        else if (line) { quiet(); tell([line],line[0] === 'partner') }
      }
      else if (n.type === 'light') { say(n.left ? n.left+' to go' : 'All clear!',2); bell(now.run.hits,!n.left) }
      else if (n.type === 'hit') { say(n.left > 0 ? 'Got them! '+n.left+' more' : 'Got them!',2.5); bell(now.run.hits,n.left <= 0) }
      else if (n.type === 'blocked') say('Shield is up. Wait for it to drop!',2)
      else if (n.type === 'dropped') say('Shield down. Strike now!',2)
      else if (n.type === 'hurt') { say('Hit! '+n.left+(n.left === 1 ? ' heart' : ' hearts')+' left',2); ctx.flourish?.('burst',game.motor.position,.6) }
      else if (n.type === 'lost') { if (task) { say(n.why+'. Ask again to try once more.',6); return end() } quiet(); say(n.why+'. Get ready to try again…',3); again = 2.5 }
      else if (n.type === 'tailed') { say('You found it!',2.5); bell(5,false) }
      else if (n.type === 'found') say('They turned up again, close by',2.5)
      else if (n.type === 'won') {
        const plan = plan_()
        if (plan.errand) { bell(9,true); say(plan.end,6); end(3); if (plan.call) tell([['partner',calls[plan.call].thanks]],true); return }
        if (!done.includes(plan.id)) done.push(plan.id)
        try { localStorage.setItem(key,JSON.stringify({done})) } catch { /* This page only. */ }
        bell(9,true)
        const {close} = script[plan.id], last = done.length === missions.length
        end(6)
        at = Math.max(0,missions.findIndex(m=>!done.includes(m.id)))
        floor = null
        const over = () => { rest = 2; say(plan.end+(last ? ' You saved New York! Play any chapter again from Story.' : ' Next: '+missions[at].name+'.'),8) }
        if (close.call) tell(close.call,true,over)
        else { rest = 30; perform(close.scene,me,over).catch(over) }
        return
      }
    }
  }

  // Now and then somebody needs help close by. Nothing starts unless the
  // player says yes, and the call goes away by itself.
  let offer = null, offerEnd = 0, callAt = 75, callNo = Math.floor(Math.random()*alarms.length)
  function ring() {
    if (offer) { if (t > offerEnd) { offer = null; callAt = t+150 } return }
    if (t < callAt || rest || bound || blocked() || queue.length || talking || !ground(me.x,me.z)) return
    offer = alarm(alarms[callNo++%alarms.length])
    offerEnd = t+28; callAt = Infinity
    tell([['partner',calls[offer.call].ask]],true)
  }
  function step(dt) {
    t += dt
    rest = Math.max(0,rest-dt)
    me.copy(game.motor.position)
    friend = !now?.run.villain && ['ground','land'].includes(game.motor.action.mode) ? nearest(ctx.passers,me) : null
    me.y += 1
    film.step(dt)
    chat(dt)
    if (film.on || opening || wait) return
    if (bound && !blocked()) {
      const plan = missions[bound.i]
      bound.left -= dt
      // Arrived from the Story page: it begins at once.
      if (Math.hypot(plan.x-me.x,plan.z-me.z) < 160 && ground(me.x,me.z)) { bound = null; rest = 0; return start() }
      // Nowhere to stand where it led: the next place round it.
      if ((bound.rest -= dt) <= 0) { bound.rest = 1.5; travel(bound.i) }
      if (bound.left <= 0) { bound = null; say('Could not get there. Fly to the light, or pick the chapter again.',5) }
    }
    if (!now) {
      ring()
      const plan = missions[at]
      if (!rest && Math.hypot(plan.x-me.x,plan.z-me.z) < reach.start) start()
      return
    }
    // The first part begins once the villain has come.
    if (!figure && !task) return
    lunge -= dt
    if (now.run.state === 'lost') { again -= dt; if (again <= 0) now.retry() }
    now.step(dt,me,lunge > 0)
    news()
    const at_ = now?.run.villain
    if (!figure) return
    figure.root.visible = !!at_
    if (at_) {
      figure.root.position.set(at_.x,at_.y-.9,at_.z)
      // They face the player in a duel, and the way they fly in a chase.
      const duel = now.run.plan.parts[now.run.part]?.kind === 'duel'
      // People in the street run from a fight.
      if (duel && t > scareAt) { scareAt = t+3; ctx.frighten?.(at_.x,at_.y-.9,at_.z,t,22) }
      figure.root.rotation.y = duel ? Math.atan2(me.x-at_.x,me.z-at_.z) : at_.yaw
      figure.update(t,dt,0,hold)
      hold = false
    }
  }

  function draw(camera,hidden) {
    node.hidden = hidden || !!riding?.() && riding() !== 'car' && !now
    const plan = !now && offer ? offer : plan_(), run = now?.run, glow = plan.villain.glow
    for (const s of all) { s.mesh.visible = false; s.uniforms.body.value.copy(me) }
    if (film.on) { lead = null; film.look(camera); return }
    let target = null
    if (!run) {
      if (Math.hypot(plan.x-me.x,plan.z-me.z) < 400) floor ??= city().ground(plan.x,plan.z)?.y ?? null
      target = {x:plan.x,y:(floor ?? 0)+12,z:plan.z}
      if (offer) target = null
      if (!hidden && !rest && target) for (const s of [beacon,through]) { s.show({...target,r:12},1,1); paint(s,glow) }
    } else if (!hidden) {
      const near = run.lights.filter(l=>l.on).sort((a,b)=>Math.hypot(a.x-me.x,a.z-me.z)-Math.hypot(b.x-me.x,b.z-me.z))
      const held = run.plan.parts[run.part]?.kind === 'hold'
      near.forEach((l,i)=>{ if (lights[i]) { lights[i].show({...l,r:held ? 3+.5*Math.sin(t*6) : 4.5},1,1); paint(lights[i],glow) } })
      target = near[0] ?? run.villain
      if (near[0]) { through.show({...near[0],r:4.5},1,1); paint(through,glow) }
      const w = run.villain
      if (w) {
        disc.show({x:w.x,y:w.y-1.05,z:w.z,r:1.5},1,1)
        disc.mesh.scale.y = .28
        paint(disc,glow)
        ghost.show({x:w.x,y:w.y,z:w.z,r:2.4},1,.9); paint(ghost,glow)
        if (run.shield) { shield.show({x:w.x,y:w.y,z:w.z,r:2.6},1,1); paint(shield,0x8fb7ff) }
      }
      run.sparks.forEach((s,i)=>{ if (sparks[i]) { sparks[i].show({x:s.x,y:s.y,z:s.z,r:.95},1,1); paint(sparks[i],glow) } })
    }
    lead = target
    if (hidden) return
    const p = run?.plan.parts[run.part]
    write('.who',run ? (plan.errand ? plan.villain.name : nameOf(plan.villain.part ?? plan.id)) : (done.includes(plan.id) ? '✓ ' : '')+plan.name)
    write('.task',p ? p.title : offer ? offer.parts[0].title+'?' : 'Chapter '+(at+1)+' of '+missions.length+' · '+plan.place)
    const hearts_ = run ? '♥'.repeat(run.hearts)+'♡'.repeat(run.full-run.hearts) : ''
    write('.count',!run && offer ? 'Close by · '+Math.max(0,Math.ceil(offerEnd-t))+' s to answer' : !run ? Math.round(Math.hypot(plan.x-me.x,plan.z-me.z))+' m away' : !figure && !plan.errand ? 'Get ready…' :
      p?.kind === 'hold' ? (run.close ? 'Hold on · ' : 'Get back to it · ')+Math.ceil(run.left)+' s · '+hearts_ :
      p?.kind === 'tail' ? (run.doubt > .05 ? 'Too close! Back off' : run.close ? 'In sight · '+Math.ceil(run.left)+' s' : 'Losing them. Get closer') :
      p?.kind === 'gather' ? run.hits+' / '+p.count+' · '+Math.ceil(run.left)+' s' :
      p ? 'Hits '+run.hits+' / '+run.need+(p.kind === 'duel' ? ' · '+'♥'.repeat(run.hearts)+'♡'.repeat(run.full-run.hearts)+(run.shield ? ' · Shield up' : ' · Strike with '+hitKey()+'!') : ' · Get close!') : '')
    for (const b of node.querySelectorAll('[data-m]')) b.hidden = (b.dataset.m === 'quit') !== !!run
    const line = $('.line')
    line.hidden = t >= noteEnd
    write('.line',note)
    const ask = $('.ask')
    ask.hidden = !friend || friend.held > 0 || !!riding?.()
    if (!ask.hidden) {
      v.set(friend.x,friend.y+2.15,friend.z).project(camera)
      ask.style.left = 50+50*v.x+'%'
      ask.style.top = 50-50*v.y+'%'
      const pad = device() === 'gamepad'
      write('.ask kbd',pad ? buttons().left : device() === 'touch' ? 'Tap' : 'Z')
    }
    const point = $('.point')
    point.hidden = !target
    if (target) {
      v.set(target.x,target.y,target.z).project(camera)
      const behind = v.z > 1, x = behind ? -v.x : v.x, y = behind ? -v.y : v.y
      const k = behind || Math.abs(x) > .86 || Math.abs(y) > .7 ? Math.min(.86/Math.max(.001,Math.abs(x)),.7/Math.max(.001,Math.abs(y))) : 1
      point.style.left = 50+50*x*k+'%'
      point.style.top = 50-50*y*k+'%'
      point.classList.toggle('edge',k !== 1)
      point.style.setProperty('--turn',Math.atan2(x,y)+'rad')
      point.style.setProperty('--glow','#'+glow.toString(16).padStart(6,'0'))
      write('.point span',Math.round(Math.hypot(target.x-me.x,target.y-me.y,target.z-me.z))+' m')
    }
  }
  // A course takes over: whatever mission was on is left.
  // How many chapters are open: those won, and the one after them.
  function reached() { const i = missions.findIndex(m=>!done.includes(m.id)); return i < 0 ? missions.length : i+1 }
  function leave() { if (film.on) film.skip(); if (now || opening || queue.length || talking) end(0) }
  const hitKey = () => device() === 'gamepad' ? buttons().left : device() === 'touch' ? 'Strike' : 'Z'
  const page = storyPage({people,playing,done:()=>done,begin,roster,changed(id){ if (id) { const l = Object.values(script).flatMap(s=>[...s.open,...s.parts]).find(l=>l[0] === id); voice.say(id,roster.get(id).voice,l[1]) } }})
  // Turn the view to where the mission leads.
  let lead = null
  function face() {
    if (!lead) return false
    const yaw = Math.atan2(me.x-lead.x,me.z-lead.z), d = yaw-game.lens.yaw
    game.lens.look({dx:Math.atan2(Math.sin(d),Math.cos(d))})
    return true
  }
  // For checks in the test build: put the player by a point, or at the start.
  const test = {begin,call(){ callAt = 0; rest = 0 },ctx,game,camera:ctx.camera,talk,city,wet:(x,z)=>ctx.waterAt?.(x,z),people:()=>ctx.passers ?? [],friend:()=>friend,wing:() => ({open:game.wing.open,speed:Math.round(game.wing.speed),mode:game.motor.action.mode,y:Math.round(game.motor.position.y)}),warp(to,off = 0) {
    if (to === 'start') { const {x,z} = missions[at], g = city().ground(x,z); to = {x,y:(g?.y ?? 0)+1.2,z} }
    game.motor.position.set(to.x+off,to.y-1+off*.25,to.z+off*.3)
    game.motor.velocity.set(0,0,0)
  }}
  return {get places(){ return missions.map((m,i)=>({i,x:m.x,z:m.z,name:m.name,n:i+1,done:done.includes(m.id),here:i === at,
      glow:'#'+m.villain.glow.toString(16).padStart(6,'0')})).slice(0,reached()) },
    page,begin,get scene(){ return film.on },hurry:()=>film.next(),step,draw,leave,test,act,strike,face,get underway(){ return !!now || opening }, get on(){ return !!now || opening || film.on }, get busy(){ return !!now?.run.villain || !!friend || opening || film.on || !!bound },get run(){ return now?.run }}
}

// The Story page where the story itself is not: Sunset City. Its parts are
// cast there just the same; `go(i)` takes the player to Manhattan for a chapter.
export function storyAway({people,playing,go}) {
  const roster = makeRoster()
  const done = () => { try { return saved(localStorage.getItem(key)) } catch { return [] } }
  return storyPage({people,playing,done,begin:go,roster,note:'The story happens in Manhattan. Press a chapter and you go straight there.'})
}
