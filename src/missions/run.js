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
    run.need = p.kind === 'gather' ? p.count : needs(p)
    run.left = (p.time ?? 0)*(has('time') ? 1.33 : 1)
    run.shield = p.kind === 'duel'
    tell('part',{part:p,again})
  }
  function lose(why) { run.state = 'lost'; run.villain = null; run.sparks = []; tell('lost',{why}) }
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
    if (wait > 0) { wait -= dt; return }
    if (!run.villain) { if (!(run.villain = flight.enter(me))) return; fire = clock+2 }
    // A chase waits a little for a player left behind.
    let gap = far(run.villain,me)
    // Left far behind, or lost from sight: the villain turns up near again.
    lost = gap > 150 ? lost+dt : 0
    if (lost > 5) { lost = 0; flight.enter(me); gap = far(run.villain,me); tell('found') }
    const pace = p.kind === 'duel' ? 3 : p.speed*(foe.includes('fast') ? 1.1 : 1)*(gap > 110 ? .35 : gap > 60 ? .7 : gap < 25 ? 1.05 : 1)
    flight.step(dt,pace,me,p.kind === 'duel' ? 3.5 : 7)
    if (p.kind === 'duel') {
      const was = run.shield
      run.shield = clock%(up+shieldDown) < up
      if (was !== run.shield) tell(run.shield ? 'raised' : 'dropped')
      if (clock > fire && gap < 90 && gap > 10) {
        fire = clock+p.every*(foe.includes('sparks') ? .75 : 1)*(.8+.4*random())
        const v = run.villain, d = Math.max(1,gap)
        run.sparks.push({x:v.x,y:v.y+1,z:v.z,vx:(me.x-v.x)/d*17,vy:(me.y-v.y)/d*17,vz:(me.z-v.z)/d*17,age:0})
        tell('spark')
      }
      for (const s of run.sparks) {
        s.age += dt
        s.x += s.vx*dt; s.y += s.vy*dt; s.z += s.vz*dt
        if (far(s,me) < reach.spark) {
          s.age = 99
          run.hearts--
          tell('hurt',{left:run.hearts})
          if (run.hearts <= 0) return lose('Knocked down')
        }
      }
      run.sparks = run.sparks.filter(s=>s.age < 6)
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
