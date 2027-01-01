// How a villain's disc finds its way: a few metres over the street, always
// toward the lowest way ahead, so it follows the avenues and stays in reach.
// `ground(x,z)`: the highest floor there as {y}, or null.
export function flight({ground,home,range = 260,random = Math.random}) {
  const at = {x:home.x,y:0,z:home.z,yaw:0}
  let turn = 0, look = 0, high = 0, burst = 0, last = {x:0,z:0,since:0}
  const height = (x,z) => ground(x,z)?.y ?? 200
  function enter(me) {
    // Out in the open, thirty to sixty metres off.
    let best = null
    for (let i = 0; i < 40; i++) {
      const a = random()*2*Math.PI, r = 30+random()*30, x = me.x+r*Math.cos(a), z = me.z+r*Math.sin(a), g = ground(x,z)
      if (!g || g.moving) continue
      if (!best || g.y < best.y) best = {x,y:g.y,z}
    }
    if (!best) return null
    Object.assign(at,{x:best.x,y:best.y+9,z:best.z,yaw:Math.atan2(best.x-me.x,best.z-me.z)})
    home = {x:me.x,z:me.z}
    turn = at.yaw; look = 0; high = best.y; last = {x:at.x,z:at.z,since:0}
    return at
  }
  function step(dt,pace,me,hover = 8) {
    look -= dt
    if (look <= 0) {
      look = .25
      let best = Infinity
      for (const d of [0,.35,-.35,.8,-.8,1.5,-1.5,Math.PI]) {
        const a = at.yaw+d, s = Math.sin(a), c = Math.cos(a)
        const near = Math.max(height(at.x+12*s,at.z+12*c),height(at.x+22*s,at.z+22*c)), on = height(at.x+40*s,at.z+40*c)
        const out = Math.hypot(at.x+40*s-home.x,at.z+40*c-home.z)-range
        const toward = Math.hypot(at.x+20*s-me.x,at.z+20*c-me.z)-Math.hypot(at.x-me.x,at.z-me.z)
        const cost = 3*Math.max(0,near-high-4)+Math.max(0,on-high-4)+7*Math.abs(d)+Math.max(0,out)*2-.25*toward
        if (cost < best) { best = cost; turn = a }
      }
      high = Math.max(height(at.x,at.z),height(at.x+7*Math.sin(at.yaw),at.z+7*Math.cos(at.yaw)))
    }
    burst = Math.max(0,burst-dt)
    const lean = Math.atan2(Math.sin(turn-at.yaw),Math.cos(turn-at.yaw))
    at.yaw += Math.max(-2.6*dt,Math.min(2.6*dt,lean))
    // Slower into a sharp corner, so it does not swing wide into a wall.
    const v = pace*(burst ? 1.8 : 1)*(1-.6*Math.min(1,Math.abs(lean)/1.4))
    const x = at.x+v*dt*Math.sin(at.yaw), z = at.z+v*dt*Math.cos(at.yaw)
    const y = high+hover+1.2*Math.sin((at.t = (at.t||0)+dt)*1.3)
    // Never through a wall: rise beside it first.
    if (height(x,z) < at.y-1) { at.x = x; at.z = z }
    at.y += Math.max(-14*dt,Math.min(16*dt,Math.max(y,height(x,z)+3)-at.y))
    return at
  }
  return {at,enter,step,dash(){ burst = 2.5; turn = at.yaw+Math.PI*(random()-.5) }}
}
