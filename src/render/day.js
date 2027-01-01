// The time of day: a sun that goes from morning, over the south of the
// town, to the evening the city was painted for, and night until morning
// again. Or the clock is held at morning, sunset or night. At sunset every
// value is exactly the painting's own.
import {Vector3} from 'three'

export const skies = ['moving','morning','sunset','night']
export const names = {moving:'Moving',morning:'Morning',sunset:'Sunset',night:'Night'}
// Seconds for a whole day, and where in it each held hour is.
export const LENGTH = 960
const SUNSET = .56, DARK = .66, LATE = .92
export const held = {morning:.06,sunset:SUNSET+.02,night:.79}
const clamp = (x,a=0,b=1) => Math.max(a,Math.min(b,x))
const ease = (a,b,x) => (x = clamp((x-a)/(b-a)),x*x*(3-2*x))

// At c, a share of the day: how far round from sunset the sun is (radians),
// how high over its evening height (radians), daylight, morning and night.
export function hour(c) {
  c -= Math.floor(c)
  const up = clamp(c/SUNSET)
  return {round:c < SUNSET ? Math.PI*(1-up) : c < DARK ? 0 : -Math.PI*ease(DARK,LATE,c),
    rise:c < SUNSET ? .8*Math.sin(Math.PI*up) : 0,
    day:c < SUNSET ? 1-ease(.68,1,up) : c < DARK ? 0 : ease(DARK,LATE,c),
    dawn:c < SUNSET ? 1-ease(.05,.42,up) : ease(DARK,LATE,c),
    dusk:c < SUNSET+.04 ? 0 : c < DARK ? ease(SUNSET+.04,DARK,c) : c < LATE ? 1 : 1-ease(LATE,1,c)}
}

const turned = (flat,height,round,out) => {
  const a = Math.atan2(flat.x,flat.z)+round, h = Math.cos(height)
  return out.set(Math.sin(a)*h,Math.sin(height),Math.cos(a)*h)
}

export function daylight(ctx,{sky = 'sunset'} = {}) {
  const {u} = ctx, first = u.sun.value.clone(), low = Math.asin(first.y)
  // The shadows are cast from where the sun was when they were last baked.
  u.shadowSun ??= {value:first.clone()}
  const cast = u.shadowSun.value.clone(), slope = Math.asin(cast.y)
  const want = new Vector3()
  let c = held[sky] ?? held.morning, now = hour(c), due = 0, still = true
  function put() {
    now = hour(c)
    if (c === held.sunset) u.sun.value.copy(first)
    else turned(first,low+now.rise,now.round,u.sun.value)
    u.day.value = now.day
    u.dawn.value = now.dawn
  }
  const shade = () => c === held.sunset ? want.copy(cast) : turned(cast,Math.max(slope,low+now.rise),now.round,want)
  // Cast again once the sun has moved enough to see, never at night.
  const step = ctx.low ? .09 : .055
  function relight(at_once) {
    if (!ctx.rebake || now.dusk >= .995) return
    const off = shade().angleTo(u.shadowSun.value)
    if (off < 1e-5 || !at_once && off < step) return
    u.shadowSun.value.copy(want)
    if (ctx.relight) ctx.relight()
    else ctx.rebake()
  }
  put()
  return {
    get sky() { return sky }, get c() { return c }, get dusk() { return now.dusk }, get day() { return now.day },
    choose(next) { if (skies.includes(next)) { sky = next; still = false } },
    // Another sky at once, with no time passing between.
    snap() { if (sky !== 'moving') c = held[sky]; put(); relight(true); still = true },
    step(dt) {
      due -= dt
      if (sky === 'moving') c = (c+dt/LENGTH)%1
      else if (!still) {
        // Quickly to the hour chosen, whichever way round is shorter.
        const left = held[sky]-c-Math.round(held[sky]-c)
        if (Math.abs(left) <= dt*.3) { c = held[sky]; still = true }
        else c = (c+Math.sign(left)*dt*.3+1)%1
      } else return
      put()
      if (due <= 0 || still && sky !== 'moving') { relight(still && sky !== 'moving'); due = sky === 'moving' ? 2.5 : .5 }
    },
    set(at) { c = at; put(); relight(true) }
  }
}
