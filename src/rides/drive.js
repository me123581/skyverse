// How a car handles: plain arithmetic, so it runs in tests too. A car is
// {x, y, z, yaw, speed, steer, travel}; forward is (-sin yaw, -cos yaw).
// `clear(car, yaw, step)`: how far of `step` metres ahead is open.
// `floor(x, y, z)`: {y, water} under a point, or null.
export const TOP = 44, FAST = 60, BACK = -12
const {sin,cos,min,max,abs,sign} = Math

export function drive(car,{gas = 0, turn = 0, brake = false, boost = false},dt,{clear,floor,lane = null,quick = 1}) {
  // It eases off by itself in a hard bend, so a corner is made without braking.
  const top = (boost ? FAST : TOP)*quick*(1-.5*min(1,abs(car.steer))**2)
  if (brake) {
    // Held on once it stands, the brake backs the car up.
    if (car.speed > .5) { car.speed -= min(car.speed,46*dt); car.stood = 0 }
    else if ((car.stood = (car.stood ?? 0)+dt) > .35) car.speed -= 13*dt
    else car.speed += min(0,-car.speed)+max(0,-car.speed)
  }
  else if (gas > 0) car.speed += (car.speed < 0 ? 40 : 26*quick*max(0,1-car.speed/(top*gas)))*gas*dt
  else if (gas < 0) car.speed += (car.speed > 0 ? 34 : 12)*gas*dt
  else car.speed -= sign(car.speed)*min(abs(car.speed),5*dt)
  if (!brake) car.stood = 0
  if (car.speed > top) car.speed -= min(car.speed-top,24*dt)
  car.speed = max(BACK,car.speed)
  // The wheels take a moment to come round, and turn less the faster it goes.
  car.steer += (turn-car.steer)*(1-Math.exp(-(abs(turn) < abs(car.steer) ? 14 : 7)*dt))
  const grip = min(1,abs(car.speed)/5)/(1+abs(car.speed)/32)
  // Hands off on a street, it settles straight along it (`lane`: the street's way).
  let help = 0
  if (abs(turn) < .12 && car.speed > 6 && lane != null) {
    const d = Math.atan2(sin(4*(lane-car.yaw)),cos(4*(lane-car.yaw)))/4
    if (abs(d) < .3) help = d*(1-Math.exp(-2.2*dt))
  }
  let yaw = car.yaw-car.steer*grip*(brake && car.speed > 4 ? 1.5 : 1)*sign(car.speed)*2.7*dt+help
  const step = car.speed*dt
  let open = clear(car,yaw,step)
  // A wall met at a slant turns the car along it, for a little speed.
  if (open < abs(step)-1e-6 && (car.speed > 2 || gas > 0 && car.speed >= 0)) for (const a of [.12,-.12,.3,-.3,.5,-.5]) {
    if (clear(car,yaw+a,step+1) < abs(step)+1-1e-6) continue
    yaw += a*min(1,10*dt+.25); open = clear(car,yaw,step)
    car.speed *= 1-1.2*dt
    if (open < abs(step)) { car.yaw = yaw; car.speed *= .9; return 0 }
    break
  }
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
