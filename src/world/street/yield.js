// Traffic that waits. The timetable alone knows nothing of what stands in
// the road, so a car that meets something runs late: it is drawn where the
// timetable had it `lag` seconds ago, and makes the time up once it is clear.
// Whoever comes up behind it waits in turn.
const {abs,min,max,sin,cos,hypot} = Math
export const ROOM = 1.6, EASE = 9, MOST = 28
// Metres from the nose of a car {x,z,dx,dz,w,d} to a box {x,z,yaw,w,d} in its
// way, or Infinity. A box's length `d` runs along (sin yaw, cos yaw).
export function gap(car,box) {
  const rx = box.x-car.x, rz = box.z-car.z, along = rx*car.dx+rz*car.dz
  if (along <= 0) return Infinity
  const side = abs(rx*car.dz-rz*car.dx), c = abs(sin(box.yaw)*car.dx+cos(box.yaw)*car.dz), s = Math.sqrt(max(0,1-c*c))
  if (side > car.w/2+(c*box.w+s*box.d)/2-.1) return Infinity
  return along-(c*box.d+s*box.w)/2-car.d/2
}
// How much of its speed a car keeps with that much room: all, down to none.
export const ease = room => min(1,max(0,(room-ROOM)/EASE))

// `at(i, seconds late, near)`: {x,z,dx,dz,v} or null. `size(i)`: [w,h,d].
export function yielding({at,size,late = new Map()}) {
  const box = (i,p) => { const [w,,d] = size(i); return {i,x:p.x,z:p.z,dx:p.dx,dz:p.dz,w,d,yaw:Math.atan2(p.dx,p.dz)} }
  function step(dt,near,blocks,unseen) {
    if (!blocks.length && !late.size) return late
    const waiting = [...late.entries()].map(([i,p])=>box(i,p))
    const todo = [...new Set([...late.keys(),...near.map(p=>p.i)])], now = new Map(near.map(p=>[p.i,p]))
    for (const i of todo) {
      const had = late.get(i), p = had ?? now.get(i)
      if (!p) continue
      const me = box(i,p)
      let room = Infinity
      for (const b of blocks) room = min(room,gap(me,b))
      for (const b of waiting) if (b.i !== i) {
        // Two that cross and wait on each other: the first by number goes.
        if (abs(b.dx*me.dx+b.dz*me.dz) < .5 && i < b.i) continue
        room = min(room,gap(me,b))
      }
      const keep = ease(room)
      if (!had && keep > .999) continue
      let lag = (had?.lag ?? 0)+dt*(1-keep)
      if (had && keep > .999) lag -= dt*.3
      if (lag <= 0 || lag > MOST && unseen(p)) { late.delete(i); continue }
      const next = at(i,lag,p)
      if (!next) { late.delete(i); continue }
      late.set(i,{...next,lag,v:dt > 0 ? min(40,hypot(next.x-p.x,next.z-p.z)/dt) : 0})
    }
    return late
  }
  return {step,late}
}

// A player's car pushed out of whatever box it overlaps: [x, z] to move, or null.
export function apart(a,b) {
  const ax = [[cos(a.yaw),-sin(a.yaw)],[sin(a.yaw),cos(a.yaw)]], bx = [[cos(b.yaw||0),-sin(b.yaw||0)],[sin(b.yaw||0),cos(b.yaw||0)]]
  const rx = a.x-b.x, rz = a.z-b.z
  let best = null, least = Infinity
  for (const [nx,nz] of [...ax,...bx]) {
    const reach = (o,e) => abs(e[0][0]*nx+e[0][1]*nz)*o.w/2+abs(e[1][0]*nx+e[1][1]*nz)*o.d/2
    const far = rx*nx+rz*nz, over = reach(a,ax)+reach(b,bx)-abs(far)
    if (over <= 0) return null
    if (over < least) { least = over; best = [nx*over*(far < 0 ? -1 : 1),nz*over*(far < 0 ? -1 : 1)] }
  }
  return best
}
