// The rope shot for its own sake: from a hand to whatever the view is on,
// with no swing and no pull. It catches, holds a moment and winds back in,
// and leaves a small knot behind for a while.
import * as T from 'three'

const STREET = -19.17
export const FAR = 62, WAIT = .22, HOLD = .42, KNOTS = 10, STAY = 12
const {min,max} = Math
const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z)
// How far the arm is up, t seconds after the shot: quickly out, slowly back.
export const raised = t => t < 0 ? 0 : t < .07 ? t/.07 : t < HOLD ? 1 : max(0,1-(t-HOLD)/.28)

export function shot(ctx,motor,lens,camera) {
  const shots = [], ahead = V(), from = V(), to = V(), a = V(), b = V(), dir = V()
  const turn = new T.Quaternion(), world = new T.Quaternion(), up = new T.Quaternion()
  let last = -9, hand = 1, kept = [], laid = 0
  const knot = new T.InstancedMesh(new T.IcosahedronGeometry(.085,1),new T.MeshBasicMaterial({color:0xbfe6ff}),KNOTS)
  knot.name = 'Rope knots'; knot.frustumCulled = false; knot.userData.dynamic = true; knot.visible = false
  const born = new Float32Array(KNOTS).fill(-99), places = Array.from({length:KNOTS},()=>V()), m = new T.Matrix4(), flat = V()
  ctx.scene.add(knot)

  // Where the middle of the view comes down, past the player's own body.
  function aim() {
    camera.getWorldDirection(ahead)
    // The eye is over the shoulder, looking down: aim a little above the middle.
    ahead.y += .24; ahead.normalize()
    const reach = camera.position.distanceTo(motor.position)+1
    from.copy(camera.position).addScaledVector(ahead,reach)
    to.copy(from).addScaledVector(ahead,FAR)
    let gone = min(FAR,motor.cast(from,to,.05))
    // The street is no solid of its own: the rope meets it at its height.
    if (ahead.y < -.01 && from.y > STREET) gone = min(gone,(from.y-STREET)/-ahead.y)
    const spot = from.clone().addScaledVector(ahead,gone)
    return {spot,hit:gone < FAR-.05}
  }
  function fire(t) {
    if (t-last < WAIT && t >= last) return false
    last = t
    // The hand that is free, or else each in turn.
    hand = motor.action.anchor && motor.action.hand ? -motor.action.hand : -hand
    const {spot,hit} = aim()
    shots[hand > 0 ? 0 : 1] = {t,spot,hit,told:false}
    return true
  }
  function before() { for (const [bone,q] of kept.reverse()) bone.quaternion.copy(q); kept = [] }
  function point(bone,child,k) {
    if (!bone || !child) return
    a.setFromMatrixPosition(bone.matrixWorld); b.setFromMatrixPosition(child.matrixWorld).sub(a).normalize()
    turn.setFromUnitVectors(b,dir)
    bone.getWorldQuaternion(world).premultiply(turn)
    bone.parent.getWorldQuaternion(up).invert()
    kept.push([bone,bone.quaternion.clone()])
    bone.quaternion.slerp(up.multiply(world),k)
    bone.updateMatrixWorld(true)
  }
  // After the figure's own pose: the arm out along the rope, and the rope.
  function after(actor,reels,dt,t,u) {
    const {parts:{actor:{skeleton:{bones}},index}} = actor, bone = n => bones[index[n]]
    for (let i = 0; i < 2; i++) {
      const s = shots[i], e = i ? '_r' : '_l'
      if (s && (t < s.t || t-s.t > 2)) shots[i] = null
      const live = shots[i], k = live ? raised(t-live.t) : 0
      if (k > 0 && !actor.dancing && !actor.posed) {
        actor.root.updateMatrixWorld(true)
        a.setFromMatrixPosition(bone('upperarm'+e).matrixWorld)
        dir.copy(live.spot).sub(a).normalize()
        point(bone('upperarm'+e),bone('lowerarm'+e),k)
        point(bone('lowerarm'+e),bone('hand'+e),k)
        point(bone('hand'+e),bone('middle_01'+e),k*.8)
      }
      const wrist = V().setFromMatrixPosition(bone('hand'+e).matrixWorld)
      const out = live && t-live.t < HOLD ? live.spot : null
      reels[i].step(t,dt,wrist,out,{velocity:motor.velocity,tension:live?.hit ? .8 : .1,slack:0},motor.yaw,u,0,.7)
      if (live?.hit && !live.told && t-live.t > .1) {
        live.told = true
        ctx.flourish?.('burst',live.spot,.22)
        places[laid].copy(live.spot); born[laid] = t; laid = (laid+1)%KNOTS
      }
    }
    let on = false
    for (let i = 0; i < KNOTS; i++) {
      const age = t-born[i], size = age < 0 || age > STAY ? 0 : min(1,(STAY-age)/2)*(1+.9*Math.exp(-age*14))
      if (size) on = true
      knot.setMatrixAt(i,m.makeScale(size,size,size).setPosition(flat.copy(places[i])))
    }
    knot.visible = on
    if (on) knot.instanceMatrix.needsUpdate = true
  }
  return {fire,before,after,aim,shots,get last(){return last},tint(c){ knot.material.color.setRGB(min(1,.8*c[0]),min(1,.85*c[1]),min(1,.95*c[2])) },
    reset(){ before(); shots.length = 0; last = -9; born.fill(-99); knot.visible = false }}
}
