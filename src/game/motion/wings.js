// Gliding on the wings: height is traded for speed and speed for height.
// It steers the motor's own velocity between its steps, so walls, water,
// roofs and the city's edges are the motor's as ever.
const {sin,cos,min,max,abs,PI} = Math
const wrap = a => { a = (a+PI)%(2*PI); return a < 0 ? a+PI : a-PI }
const flying = mode => mode === 'air' || mode === 'jump' || mode === 'swing'
export const CRUISE = 26, TOP = 66, STALL = 10
const LEVEL = .12, PULL = 17.5, DRAG = PULL*sin(LEVEL)/CRUISE**2

export function wings(motor,{edges = null} = {}) {
  const {position:p,velocity:v,action} = motor
  let open = false, speed = 0, pitch = 0, yaw = 0, age = 0
  // How fast the nose and the heading are turning: both build up and die
  // away, so the glide leans into a turn instead of snapping to it.
  let nose = 0, turning = 0, lean = 0, look = 0
  // What the flight had over the glide as they opened, let go of smoothly.
  let ox = 0, oy = 0, oz = 0
  function close() { open = action.wings = false }
  function toggle(view = 0) {
    if (open) return close(), false
    if (!flying(action.mode) || action.wall || action.mode === 'jump' && action.age < .15) return false
    const flat = Math.hypot(v.x,v.z)
    speed = min(TOP,max(14,v.length()))
    pitch = max(-.55,min(1,Math.atan2(-v.y,max(flat,1))))
    yaw = flat > 3 ? Math.atan2(-v.x,-v.z) : view
    age = nose = turning = lean = look = 0
    ox = v.x+sin(yaw)*speed*cos(pitch); oy = v.y+speed*sin(pitch); oz = v.z+cos(yaw)*speed*cos(pitch)
    return open = action.wings = true
  }
  // What the motor hears while they are open: a line or a jump folds them.
  function before(input) {
    if (!open) return input
    if (input.gripDown || input.jumpDown) { close(); return input }
    return {...input,grip:false,gripDown:false,gripUp:false,jump:false,dive:false,whip:0}
  }
  // After the motor's step. Answers how far the view turns with them.
  function after(dt,input,view) {
    if (!open) return 0
    age += dt
    if (!flying(action.mode) || action.wall || action.anchor && age > .1) { close(); return 0 }
    const x = input.x||0, y = input.y||0, ease = k => 1-Math.exp(-k*dt)
    let want = input.dive ? 1.1 : y > 0 ? LEVEL+y*.62 : LEVEL+y*.72
    // Too slow to climb: the nose comes down by itself, gently.
    const slow = max(0,min(1,(STALL+6-speed)/6))
    want += (max(want,.32)-want)*slow
    if (p.y > 500) want = max(want,.3)
    nose += (max(-1.5,min(1.8,(want-pitch)*3.4))-nose)*ease(7)
    pitch += nose*dt
    speed = max(6,min(TOP,speed+(PULL*sin(pitch)-DRAG*speed*speed)*dt))
    // Turned back at the city's edges.
    let aim = view-.6*x
    for (const [axis,limit,sign] of edges ?? []) if ((p[axis]-limit)*sign < 60) {
      const to = axis === 'x' ? -sign*PI/2 : sign > 0 ? PI : 0
      if ((axis === 'x' ? -sin(yaw) : -cos(yaw))*sign < .3) aim = to
    }
    // Slow wings turn tight, fast ones sweep.
    const most = 2.1-.9*min(1,speed/TOP)
    turning += (max(-most,min(most,wrap(aim-yaw)*3.6))-turning)*ease(5.5)
    yaw = wrap(yaw+turning*dt)
    const left = Math.exp(-4.2*age)
    v.set(-sin(yaw)*speed*cos(pitch)+ox*left,-speed*sin(pitch)+oy*left,-cos(yaw)*speed*cos(pitch)+oz*left)
    for (const [axis,limit,sign] of edges ?? []) if ((p[axis]-limit)*sign < 2 && v[axis]*sign < 0) v[axis] = 0
    motor.yaw = Math.atan2(v.x,v.z)
    lean += (max(-1,min(1,-turning/1.4))-lean)*ease(6)
    look += (x-look)*ease(6)
    return -look*1.15*dt
  }
  return {toggle,before,after,close,get open(){return open},get pitch(){return pitch},get lean(){return lean},get speed(){return speed}}
}
