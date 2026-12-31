// The rules of a mission, without the drawing: tested on its own.
// `spots(n)` answers n places for the lights, or null while the streets
// round about are still arriving; `flight` is the villain's (flight.js).
import { hearts, reach } from './story.js'

const far = (a,b) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
export const shieldUp = 4, shieldDown = 5

export function mission(plan,{spots,flight,random = Math.random}) {
  const run = {plan,part:-1,state:'play',news:[],lights:[],sparks:[],hits:0,hearts,left:0,shield:false,villain:null,safe:0}
  let wait = 0, clock = 0, fire = 0
  const tell = (type,more) => run.news.push({type,...more})
  function next() {
    run.part++
    run.hits = 0; run.sparks = []; run.lights = []; run.safe = 0
    clock = 0; wait = .6
    const p = plan.parts[run.part]
    if (!p) { run.state = 'won'; run.villain = null; return tell('won') }
    run.left = p.time ?? 0
    run.shield = p.kind === 'duel'
    tell('part',{part:p})
  }
  function lose(why) { run.state = 'lost'; run.villain = null; run.sparks = []; tell('lost',{why}) }
  function strike() {
    run.hits++
    run.safe = 2.2
    tell('hit',{left:part().hits-run.hits})
    if (run.hits >= part().hits) next()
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
      for (const l of run.lights) if (l.on && far(l,me) < reach.light) {
        l.on = false
        run.hits++
        tell('light',{left:run.lights.filter(l=>l.on).length})
      }
      if (run.lights.every(l=>!l.on)) return next()
      if (run.left <= 0) lose('Out of time')
      return
    }
    if (wait > 0) { wait -= dt; return }
    if (!run.villain) { if (!(run.villain = flight.enter(me))) return; fire = clock+2 }
    // A chase waits a little for a player left behind.
    const gap = far(run.villain,me)
    const pace = p.kind === 'duel' ? 4 : p.speed*(gap > 110 ? .35 : gap > 60 ? .7 : gap < 25 ? 1.12 : 1)
    flight.step(dt,pace,me)
    if (p.kind === 'duel') {
      const was = run.shield
      run.shield = clock%(shieldUp+shieldDown) < shieldUp
      if (was !== run.shield) tell(run.shield ? 'raised' : 'dropped')
      if (clock > fire && gap < 90 && gap > 10) {
        fire = clock+p.every*(.8+.4*random())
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
  return {run,step}
}
