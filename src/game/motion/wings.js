// Gliding on the wings: height is traded for speed and speed for height.
// It steers the motor's own velocity between its steps, so walls, water,
// roofs and the city's edges are the motor's as ever.
const {sin,cos,min,max,abs,PI} = Math
const wrap = a => { a = (a+PI)%(2*PI); return a < 0 ? a+PI : a-PI }
const flying = mode => mode === 'air' || mode === 'jump' || mode === 'swing'
export const CRUISE = 24, TOP = 58, STALL = 10
const LEVEL = .13, PULL = 15.7, DRAG = PULL*sin(LEVEL)/CRUISE**2

export function wings(motor,{edges = null} = {}) {
  const {position:p,velocity:v,action} = motor
  let open = false, speed = 0, pitch = 0, yaw = 0, age = 0
  function close() { open = action.wings = false }
  function toggle(view = 0) {
    if (open) return close(), false
    if (!flying(action.mode) || action.wall || action.mode === 'jump' && action.age < .15) return false
    const flat = Math.hypot(v.x,v.z)
    speed = min(TOP,max(16,v.length()))
    pitch = max(-.5,min(1,Math.atan2(-v.y,max(flat,1))))
    yaw = flat > 3 ? Math.atan2(-v.x,-v.z) : view
    age = 0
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
    const x = input.x||0, y = input.y||0
    let want = input.dive ? 1.05 : y > 0 ? LEVEL+y*.62 : LEVEL+y*.68
    if (speed < STALL || p.y > 500 && want < LEVEL) want = max(want,.3)
    pitch += max(-1.7*dt,min(1.9*dt,want-pitch))
    speed = max(6,min(TOP,speed+(PULL*sin(pitch)-DRAG*speed*speed)*dt))
    // Turned back at the city's edges.
    let aim = view-.55*x
    for (const [axis,limit,sign] of edges ?? []) if ((p[axis]-limit)*sign < 60) {
      const to = axis === 'x' ? -sign*PI/2 : sign > 0 ? PI : 0
      if ((axis === 'x' ? -sin(yaw) : -cos(yaw))*sign < .3) aim = to
    }
    const turn = max(-1.9*dt,min(1.9*dt,wrap(aim-yaw)*4*dt))
    yaw = wrap(yaw+turn)
    v.set(-sin(yaw)*speed*cos(pitch),-speed*sin(pitch),-cos(yaw)*speed*cos(pitch))
    for (const [axis,limit,sign] of edges ?? []) if ((p[axis]-limit)*sign < 2 && v[axis]*sign < 0) v[axis] = 0
    motor.yaw = Math.atan2(v.x,v.z)
    lean += (max(-1,min(1,-turn/dt/1.6))-lean)*min(1,5*dt)
    return -x*1.15*dt
  }
  let lean = 0
  return {toggle,before,after,close,get open(){return open},get pitch(){return pitch},get lean(){return lean},get speed(){return speed}}
}
