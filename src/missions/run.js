// The rules of a mission, without the drawing: tested on its own.
// `spots(n)` answers n places for the lights, or null while the streets
// round about are still arriving; `flight` is the villain's (flight.js).
// `hero` and `foe`: the powers of each (cast.js), lists of ids.
import { hearts, reach } from './story.js'

const far = (a,b) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
export const shieldUp = 3, shieldDown = 6

export function mission(plan,{spots,flight,hero = [],foe = [],random = Math.random}) {
  const has = id => hero.includes(id), full = hearts+(has('tough') ? 2 : 0)
  const up = (has('crack') ? .5 : 1)*(shieldUp+(foe.includes('wall') ? 1 : 0))
  const run = {plan,part:-1,state:'play',news:[],lights:[],sparks:[],hits:0,full,hearts:full,left:0,shield:false,villain:null,safe:0}
  let wait = 0, clock = 0, fire = 0, lost = 0
  const tell = (type,more) => run.news.push({type,...more})
  const needs = p => p.hits+(foe.includes('stout') ? 1 : 0)
  function next(again = false) {
    if (!again) run.part++
    run.hearts = full
    const kept = again && plan.parts[run.part].kind === 'gather'
    // Lights already found stay found when a part is tried again.
    if (!kept) { run.hits = 0; run.lights = [] }
    run.sparks = []; run.safe = 0
    clock = 0; wait = .6
    const p = plan.parts[run.part]
    if (!p) { run.state = 'won'; run.villain = null; return tell('won') }
    run.need = p.kind === 'gather' ? p.count : p.hits ? needs(p) : 1
    run.doubt = 0; run.close = true
    run.left = (p.time ?? 0)*(has('time') ? 1.33 : 1)
    run.shield = p.kind === 'duel'
    tell('part',{part:p,again})
  }
  function lose(why) { run.state = 'lost'; run.villain = null; run.sparks = []; tell('lost',{why}) }
  // Sparks on their way, and what they do to the player.
  function rain(dt,me) {
    for (const s of run.sparks) {
      s.age += dt
      s.x += s.vx*dt; s.y += s.vy*dt; s.z += s.vz*dt
      if (far(s,me) < reach.spark) {
        s.age = 99
        run.hearts--
        tell('hurt',{left:run.hearts})
        if (run.hearts <= 0) { lose('Knocked down'); return false }
      }
    }
    run.sparks = run.sparks.filter(s=>s.age < 6)
    return true
  }
  // One from `o` at the player, `aside` radians off the straight way.
  function spark(o,me,aside = 0,speed = 17) {
    const dx = me.x-o.x, dy = me.y-o.y, dz = me.z-o.z, d = Math.max(1,Math.hypot(dx,dy,dz)), c = Math.cos(aside), s = Math.sin(aside)
    run.sparks.push({x:o.x,y:o.y+1,z:o.z,vx:(dx*c-dz*s)/d*speed,vy:dy/d*speed,vz:(dx*s+dz*c)/d*speed,age:0})
    tell('spark')
  }
  function strike() {
    run.hits++
    run.safe = 2.2
    if (has('wind')) run.hearts = Math.min(full,run.hearts+1)
    tell('hit',{left:run.need-run.hits})
    if (run.hits >= run.need) next()
    else flight.dash()
  }
  const part = () => plan.parts[run.part]
  // `me`: the middle of the player's body.
  function step(dt,me,striking = false) {
    if (run.state !== 'play') return
    const p = part()
    clock += dt
    run.safe = Math.max(0,run.safe-dt)
    if (p.kind === 'gather') {
      if (!run.lights.length) {
        const at = spots(p.count)
        if (!at) return
        run.lights = at.map(s=>({...s,on:true}))
      }
      run.left -= dt
      for (const l of run.lights) if (l.on && far(l,me) < reach.light+(has('magnet') ? 5 : 0)) {
        l.on = false
        run.hits++
        // Each one buys a little more time for the next.
        run.left += 8
        tell('light',{left:run.lights.filter(l=>l.on).length})
      }
      if (run.lights.every(l=>!l.on)) return next()
      if (run.left <= 0) lose('Out of time')
      return
    }
    if (p.kind === 'hold') {
      // One machine to hold on to: its clock runs only while the player is by it.
      if (!run.lights.length) {
        const at = spots(1)
        if (!at) return
        run.lights = at.map(s=>({...s,on:true}))
        fire = clock+4
      }
      const l = run.lights[0], gap = far(l,me)
      run.close = gap < reach.hold
      if (run.close) run.left -= dt
      if (clock > fire && gap < 60) {
        fire = clock+p.every*1.7*(.8+.4*random())
        const a = random()*2*Math.PI
        spark({x:me.x+34*Math.cos(a),y:me.y+9,z:me.z+34*Math.sin(a)},me,0,13)
      }
      if (!rain(dt,me)) return
      if (run.left <= 0) { l.on = false; run.sparks = []; next() }
      return
    }
    if (wait > 0) { wait -= dt; return }
    if (!run.villain) { if (!(run.villain = flight.enter(me))) return; fire = clock+2 }
    // A chase waits a little for a player left behind.
    let gap = far(run.villain,me)
    // Left far behind, or lost from sight: the villain turns up near again.
    lost = gap > 150 ? lost+dt : 0
    if (lost > 5) { lost = 0; flight.enter(me); gap = far(run.villain,me); tell('found') }
    if (p.kind === 'tail') {
      // Followed without being noticed: near enough to see, never too near.
      flight.step(dt,p.speed*(gap > 70 ? .45 : 1),me,9)
      run.close = gap < reach.sight
      if (run.close) run.left -= dt
      run.doubt = Math.max(0,Math.min(1,run.doubt+(gap < reach.shy ? dt/2.2 : -dt/3)))
      if (run.doubt >= 1) return lose('They noticed you')
      if (run.left <= 0) { tell('tailed'); next() }
      return
    }
    const pace = p.kind === 'duel' ? 3 : p.speed*(foe.includes('fast') ? 1.1 : 1)*(gap > 110 ? .35 : gap > 60 ? .7 : gap < 25 ? 1.05 : 1)
    flight.step(dt,pace,me,p.kind === 'duel' ? 3.5 : 7)
    if (p.kind === 'duel') {
      const was = run.shield
      run.shield = clock%(up+shieldDown) < up
      if (was !== run.shield) tell(run.shield ? 'raised' : 'dropped')
      if (clock > fire && gap < 90 && gap > 10) {
        fire = clock+p.every*(foe.includes('sparks') ? .75 : 1)*(.8+.4*random())
        // Past half way a cornered villain throws three at once.
        for (const aside of p.storm && run.hits*2 >= run.need ? [-.3,0,.3] : [0]) spark(run.villain,me,aside)
      }
      if (!rain(dt,me)) return
    }
    if (gap < (striking ? reach.lunge : reach.strike) && !run.safe) {
      if (run.shield) { run.safe = 1; tell('blocked') }
      else strike()
    }
  }
  next()
  // After a part is lost: the same part again, hearts and time full.
  function retry() {
    if (run.state !== 'lost') return
    run.state = 'play'
    next(true)
  }
  return {run,step,retry}
}
