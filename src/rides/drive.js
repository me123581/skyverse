// How a car handles: plain arithmetic, so it runs in tests too. A car is
// {x, y, z, yaw, speed, steer, travel}; forward is (-sin yaw, -cos yaw).
// `clear(car, yaw, step)`: how far of `step` metres ahead is open.
// `floor(x, y, z)`: {y, water} under a point, or null.
export const TOP = 34, FAST = 46, BACK = -9
const {sin,cos,min,max,abs,sign} = Math

export function drive(car,{gas = 0, turn = 0, brake = false, boost = false},dt,{clear,floor}) {
  const top = boost ? FAST : TOP
  if (brake) car.speed -= sign(car.speed)*min(abs(car.speed),38*dt)
  else if (gas > 0) car.speed += (car.speed < 0 ? 34 : 17*max(0,1-car.speed/(top*gas)))*gas*dt
  else if (gas < 0) car.speed += (car.speed > 0 ? 34 : 12)*gas*dt
  else car.speed -= sign(car.speed)*min(abs(car.speed),5*dt)
  if (car.speed > top) car.speed -= min(car.speed-top,16*dt)
  car.speed = max(BACK,car.speed)
  // The wheels take a moment to come round, and turn less the faster it goes.
  car.steer += (turn-car.steer)*(1-Math.exp(-8*dt))
  const grip = min(1,abs(car.speed)/5)/(1+abs(car.speed)/26)
  const yaw = car.yaw-car.steer*grip*sign(car.speed)*2.35*dt
  const step = car.speed*dt, open = clear(car,yaw,step)
  const x = car.x-sin(yaw)*sign(step)*open, z = car.z-cos(yaw)*sign(step)*open
  const ground = floor(x,car.y,z)
  // A wall, the river, or a step too high: it stops with a bump.
  if (open < abs(step)-1e-6 || !ground || ground.water || ground.y-car.y > .75) {
    const hit = abs(car.speed)
    car.speed *= -.22
    if (abs(car.speed) < .6) car.speed = 0
    return hit
  }
  car.x = x; car.z = z; car.yaw = yaw; car.travel += step
  // Kerbs are ridden over smoothly, and a drop is fallen.
  if (ground.y >= car.y-.02) { car.y += (ground.y-car.y)*(1-Math.exp(-16*dt)); car.fall = 0 }
  else { car.fall = (car.fall ?? 0)+26*dt; car.y = max(ground.y,car.y-car.fall*dt) }
  return 0
}

// The first moment, in whole seconds from now, at which one of the bodies
// `at(t)` gives stands still within `reach` of the player; null if none soon.
export function wait(at,t,me,reach,most = 90) {
  for (let s = 0; s <= most; s++)
    if (at(t+s).some(b => Math.hypot(b.vx,b.vz) < .6 && near(b,me) < reach)) return s
  return null
}
// Metres from a point to a box on the map, turned by its yaw.
export function near(b,{x,z}) {
  const dx = x-b.x, dz = z-b.z, c = cos(b.yaw||0), s = sin(b.yaw||0)
  return Math.hypot(max(0,abs(dx*c-dz*s)-b.w/2),max(0,abs(dx*s+dz*c)-b.d/2))
}
