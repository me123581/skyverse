// Missions in free roam: a light over the next one's streets, a plate that
// says what to do, an arrow to it, and the villain on their disc.
import { Vector3 } from 'three'
import { makePlayer } from '../player/index.js'
import { applyDesign } from '../designer/apply.js'
import { shell } from '../game/routes/spheres.js'
import { missions, hearts, reach } from './story.js'
import { mission } from './run.js'
import { flight } from './flight.js'
import { nearest, speech, job } from './talk.js'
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
export function missionPlay({ctx,game,cast,city,go,bell = ()=>{},blocked = ()=>false,device = ()=>'keyboard',buttons = ()=>({left:'X'})}) {
  let done = []
  try { done = saved(localStorage.getItem(key)) } catch { /* This page only. */ }
  let at = missions.findIndex(m=>!done.includes(m.id))
  if (at < 0) at = 0
  let task = null, friend = null, chats = Math.floor(Math.random()*9)
  const plan_ = () => task ?? missions[at]
  let now = null, figure = null, coming = 0, dress = null, t = 0, note = '', noteEnd = 0, rest = 0, floor = null, hold = false
  const me = new Vector3(), v = new Vector3()
  const beacon = shell(ctx), through = shell(ctx,{ghost:true,order:8}), disc = shell(ctx), shield = shell(ctx), ghost = shell(ctx,{ghost:true,order:8})
  const lights = Array.from({length:8},()=>shell(ctx)), sparks = Array.from({length:8},()=>shell(ctx))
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

  let scareAt = 0
  // The villain, once per mission, made away from the first moment of it.
  async function invite(plan) {
    const mine = ++coming, {villain} = plan
    const {asset,look} = await cast(villain.model)
    if (mine !== coming) return
    const actor = makePlayer(asset,ctx.u,look)
    actor.wear(villain.set)
    applyDesign(actor,{on:true,set:villain.set,wear:villain.wear,colour:villain.colour})
    actor.root.visible = false
    actor.root.name = villain.name
    ctx.scene.add(actor.root)
    figure = actor
    hold = true
  }
  function dismiss() {
    coming++
    if (figure) {
      ctx.scene.remove(figure.root)
      figure.root.traverse(o=>{ if (o.isSkinnedMesh) { o.geometry.dispose(); o.customDepthMaterial?.dispose(); o.material.dispose() } })
      const u = figure.parts.uniforms
      for (const k of ['art','twill','scan']) u[k].value?.dispose?.()
    }
    figure = null
  }
  // Lights over the streets and roofs round about, apart from one another.
  function spots(count) {
    const found = []
    for (let i = 0; i < 160 && found.length < count; i++) {
      const a = i*2.399963, r = 45+190*Math.sqrt((i%24+.5)/24), x = me.x+r*Math.cos(a), z = me.z+r*Math.sin(a)
      if (!city().within(x,z,40)) continue
      const g = city().ground(x,z)
      if (!g || g.moving || g.y > 75 || found.some(f=>Math.hypot(f.x-x,f.z-z) < 60)) continue
      found.push({x,y:g.y+7,z})
    }
    return found.length === count ? found : null
  }
  function start() {
    const plan = plan_()
    now = mission(plan,{spots,flight:flight({ground:(x,z)=>city().within(x,z,30) ? city().ground(x,z) : null,home:plan})})
    if (!plan.errand) invite(plan).catch(()=>{ if (now) { now = null; say('The mission could not load. Try again.') } })
  }
  function end(rests = 4) { now = null; rest = rests; task = null; dismiss() }
  const place = s => ({x:s.x,z:s.z})
  function act(what) {
    if (blocked()) return
    if (what === 'go' && !now) { const {x,z} = place(missions[at]); go(x+90,z) }
    else if (what === 'skip' && !now) { at = (at+1)%missions.length; floor = null }
    else if (what === 'quit' && now) { say('Mission left'); end() }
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
    if (!w || lunge > -.4) return
    v.set(w.x-me.x,w.y-me.y,w.z-me.z)
    const d = v.length()
    if (d > 26) return
    game.wing.close()
    game.motor.velocity.copy(v.multiplyScalar(34/Math.max(1,d)))
    lunge = .45
  }

  function news() {
    for (const n of now.run.news.splice(0)) {
      if (n.type === 'part') say(n.part.say,7)
      else if (n.type === 'light') { say(n.left ? n.left+' to go' : 'All clear!',2); bell(now.run.hits,!n.left) }
      else if (n.type === 'hit') { say(n.left > 0 ? 'Got them! '+n.left+' more' : 'Got them!',2.5); bell(now.run.hits,n.left <= 0) }
      else if (n.type === 'blocked') say('Shield is up. Wait for it to drop!',2)
      else if (n.type === 'dropped') say('Shield down. Strike now!',2)
      else if (n.type === 'hurt') { say('Hit! '+n.left+(n.left === 1 ? ' heart' : ' hearts')+' left',2); ctx.flourish?.('burst',game.motor.position,.6) }
      else if (n.type === 'lost') { say(n.why+'. '+(task ? 'Ask again to try once more.' : 'Return to the light to try again.')  ,6); return end() }
      else if (n.type === 'won') {
        const plan = plan_()
        if (plan.errand) { bell(9,true); say(plan.end,6); return end(3) }
        if (!done.includes(plan.id)) done.push(plan.id)
        try { localStorage.setItem(key,JSON.stringify({done})) } catch { /* This page only. */ }
        bell(9,true)
        say(plan.end+(done.length === missions.length ? ' You saved New York! Play any mission again.' : ''),9)
        end(6)
        at = Math.max(0,missions.findIndex(m=>!done.includes(m.id)))
        floor = null
        return
      }
    }
  }

  function step(dt) {
    t += dt
    rest = Math.max(0,rest-dt)
    me.copy(game.motor.position)
    friend = !now?.run.villain && ['ground','land'].includes(game.motor.action.mode) ? nearest(ctx.passers,me) : null
    me.y += 1
    if (!now) {
      const plan = missions[at]
      if (!rest && Math.hypot(plan.x-me.x,plan.z-me.z) < reach.start) start()
      return
    }
    // The first part begins once the villain has come.
    if (!figure && !task) return
    lunge -= dt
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
    node.hidden = hidden
    const plan = plan_(), run = now?.run, glow = plan.villain.glow
    for (const s of all) { s.mesh.visible = false; s.uniforms.body.value.copy(me) }
    let target = null
    if (!run) {
      if (Math.hypot(plan.x-me.x,plan.z-me.z) < 400) floor ??= city().ground(plan.x,plan.z)?.y ?? null
      target = {x:plan.x,y:(floor ?? 0)+12,z:plan.z}
      if (!hidden && !rest) for (const s of [beacon,through]) { s.show({...target,r:12},1,1); paint(s,glow) }
    } else if (!hidden) {
      const near = run.lights.filter(l=>l.on).sort((a,b)=>Math.hypot(a.x-me.x,a.z-me.z)-Math.hypot(b.x-me.x,b.z-me.z))
      near.forEach((l,i)=>{ if (lights[i]) { lights[i].show({...l,r:4.5},1,1); paint(lights[i],glow) } })
      target = near[0] ?? run.villain
      if (near[0]) { through.show({...near[0],r:4.5},1,1); paint(through,glow) }
      const w = run.villain
      if (w) {
        disc.show({x:w.x,y:w.y-1.05,z:w.z,r:1.5},1,1)
        disc.mesh.scale.y = .28
        paint(disc,glow)
        ghost.show({x:w.x,y:w.y,z:w.z,r:2.4},1,.9); paint(ghost,glow)
        if (run.shield) { shield.show({x:w.x,y:w.y,z:w.z,r:2.6},1,1); paint(shield,0x8fb7ff) }
        run.sparks.forEach((s,i)=>{ if (sparks[i]) { sparks[i].show({x:s.x,y:s.y,z:s.z,r:.95},1,1); paint(sparks[i],glow) } })
      }
    }
    lead = target
    if (hidden) return
    const p = run?.plan.parts[run.part]
    write('.who',run ? plan.villain.name : (done.includes(plan.id) ? '✓ ' : '')+plan.name)
    write('.task',p ? p.title : 'Mission '+(at+1)+' of '+missions.length+' · '+plan.place)
    write('.count',!run ? Math.round(Math.hypot(plan.x-me.x,plan.z-me.z))+' m away' : !figure && !plan.errand ? 'Get ready…' :
      p?.kind === 'gather' ? run.hits+' / '+p.count+' · '+Math.ceil(run.left)+' s' :
      p ? 'Hits '+run.hits+' / '+p.hits+(p.kind === 'duel' ? ' · '+'♥'.repeat(run.hearts)+'♡'.repeat(hearts-run.hearts)+(run.shield ? ' · Shield up' : ' · Strike!') : ' · Get close!') : '')
    for (const b of node.querySelectorAll('[data-m]')) b.hidden = (b.dataset.m === 'quit') !== !!run
    const line = $('.line')
    line.hidden = t >= noteEnd
    write('.line',note)
    const ask = $('.ask')
    ask.hidden = !friend || friend.held > 0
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
  function leave() { if (now) end(0) }
  // Turn the view to where the mission leads.
  let lead = null
  function face() {
    if (!lead) return false
    const yaw = Math.atan2(me.x-lead.x,me.z-lead.z), d = yaw-game.lens.yaw
    game.lens.look({dx:Math.atan2(Math.sin(d),Math.cos(d))})
    return true
  }
  // For checks in the test build: put the player by a point, or at the start.
  const test = {ctx,game,camera:ctx.camera,talk,city,wet:(x,z)=>ctx.waterAt?.(x,z),people:()=>ctx.passers ?? [],friend:()=>friend,wing:() => ({open:game.wing.open,speed:Math.round(game.wing.speed),mode:game.motor.action.mode,y:Math.round(game.motor.position.y)}),warp(to,off = 0) {
    if (to === 'start') { const {x,z} = missions[at], g = city().ground(x,z); to = {x,y:(g?.y ?? 0)+1.2,z} }
    game.motor.position.set(to.x+off,to.y-1+off*.25,to.z+off*.3)
    game.motor.velocity.set(0,0,0)
  }}
  return {get places(){ return missions.map((m,i)=>({x:m.x,z:m.z,name:m.name,n:i+1,done:done.includes(m.id),here:i === at,
      glow:'#'+m.villain.glow.toString(16).padStart(6,'0')})) },
    step,draw,leave,test,act,strike,face,get on(){ return !!now },get run(){ return now?.run }}
}
