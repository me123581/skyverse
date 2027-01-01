// A scene of the story, played in the city itself: the two who talk stand on
// an open roof or square nearby, the camera cuts to whoever speaks, and the
// player holds still. Any line can be hurried, and the whole scene skipped.
import { Vector3, Quaternion } from 'three'

// An open, level place within a short flight: a low roof first, as no car
// crosses one. `ground(x,z)` is the highest floor there, or null.
export function level(ground,x,z,room = 6) {
  let best = null
  for (let i = 0; i < 420; i++) {
    const a = i*2.399963, r = 6+7.5*Math.sqrt(i), px = x+r*Math.cos(a), pz = z+r*Math.sin(a), g = ground(px,pz)
    if (!g || g.moving || g.y > 90) continue
    let flat = true, open = 0
    for (let k = 0; k < 16 && flat; k++) {
      const b = k*Math.PI/8, e = ground(px+(k%2 ? room : room*.5)*Math.cos(b),pz+(k%2 ? room : room*.5)*Math.sin(b))
      if (!e || e.moving || Math.abs(e.y-g.y) > .35) flat = false
    }
    if (!flat) continue
    for (let k = 0; k < 8; k++) { const e = ground(px+22*Math.cos(k*Math.PI/4),pz+22*Math.sin(k*Math.PI/4)); if (!e || e.y < g.y+3) open++ }
    const cost = r*.12+(g.y < 8 ? 9 : 0)-open*1.6
    if (!best || cost < best.cost) best = {x:px,y:g.y,z:pz,cost}
  }
  return best
}

const axis = new Vector3(0,1,0), from = new Vector3(), to = new Vector3(), turn = new Quaternion()
export function stage({ctx,game,voice}) {
  let on = null, t = 0
  // `lines`: [part, words]; `actors`: {part: figure} for all but the hero;
  // `names`, `voiceOf` by part; `spot`: {x,y,z}; `done()` once it is over.
  function play(scene) {
    const seen = [...new Set(scene.lines.map(l=>l[0]))], others = seen.filter(p=>p !== 'hero')
    const marks = {}, n = others.length, yaw = (scene.spot.x*7+scene.spot.z*3)%6.28
    const put = (part,a,r) => { marks[part] = {x:scene.spot.x+r*Math.sin(a),y:scene.spot.y,z:scene.spot.z+r*Math.cos(a)} }
    put('hero',yaw,1.15)
    others.forEach((p,i)=>put(p,yaw+Math.PI+(i-(n-1)/2)*1.1,1.15))
    for (const [p,m] of Object.entries(marks)) {
      const other = p === 'hero' ? marks[others[0]] : marks.hero
      m.yaw = Math.atan2(other.x-m.x,other.z-m.z)
    }
    on = {...scene,marks,others,at:-1,left:0,fov:ctx.camera.fov,shot:null}
    for (const p of others) { const a = scene.actors[p]; a.root.visible = true; a.root.position.set(marks[p].x,marks[p].y,marks[p].z); a.root.rotation.y = marks[p].yaw }
    game.wing.close()
    game.motor.reset(new Vector3(marks.hero.x,marks.hero.y,marks.hero.z),marks.hero.yaw,game.t)
    document.body.classList.add('in-scene')
    next()
  }
  function next() {
    if (!on) return
    const line = on.lines[++on.at]
    if (!line) return finish()
    const [part,words] = line
    on.left = voice.say(part,on.voiceOf(part),words)
    on.age = 0
    on.caption(part,words)
    frame(part)
  }
  // Where the camera stands for a line: wide for the first, then over the
  // shoulder of whoever listens, a little closer as the scene goes on.
  function frame(part) {
    const s = on.marks[part], o = part === 'hero' ? on.marks[on.others[0]] : on.marks.hero
    const clear = (x,y,z) => { const g = on.ground(x,z); return !g || g.y < y-.3 }
    const dx = o.x-s.x, dz = o.z-s.z, d = Math.hypot(dx,dz) || 1, fx = dx/d, fz = dz/d
    const tries = on.at === 0 ? [[3.4,5.2,1.9,34],[3.4,-5.2,1.9,34],[2,3.4,1.9,46]] : [[3.2,1.1,1.62,30],[3.2,-1.1,1.62,30],[1.9,.8,1.62,42]]
    if (on.at%2) tries.reverse().push(tries.shift())
    let best = tries[0]
    for (const k of tries) if (clear(s.x+fx*k[0]-fz*k[1],s.y+k[2],s.z+fz*k[0]+fx*k[1])) { best = k; break }
    const [f,side,h,fov] = best, wide = on.at === 0
    on.shot = {x:s.x+fx*f-fz*side,y:s.y+h,z:s.z+fz*f+fx*side,tx:wide ? (s.x+o.x)/2 : s.x,ty:s.y+(wide ? 1.15 : 1.5),tz:wide ? (s.z+o.z)/2 : s.z,fov,sx:-fz*Math.sign(side),sz:fx*Math.sign(side)}
  }
  function finish() {
    if (!on) return
    const was = on
    on = null
    voice.hush()
    for (const p of was.others) was.actors[p].root.visible = false
    ctx.camera.fov = was.fov
    ctx.camera.updateProjectionMatrix()
    document.body.classList.remove('in-scene')
    was.caption(null)
    was.done()
  }
  function step(dt) {
    if (!on) return
    t += dt
    on.age += dt
    on.left -= dt
    const h = on.marks.hero, speaker = on.lines[on.at][0]
    game.motor.position.set(h.x,h.y,h.z)
    game.motor.velocity.set(0,0,0)
    for (const p of on.others) { const a = on.actors[p]; a.update(t,dt,0,on.fresh !== false) }
    on.fresh = false
    for (const p of ['hero',...on.others]) gesture(p === 'hero' ? game.actor : on.actors[p],p === speaker && on.left > .3)
    if (on.left <= 0) next()
  }
  // A speaker's head moves with the words; a listener's hardly at all.
  function gesture(actor,talks) {
    const bones = actor.parts.actor.skeleton.bones, a = actor.root.rotation.y
    for (const [name,nod,way] of [['head',.07,.1],['spine_03',.025,.05]]) {
      const b = bones.find(x=>x.name === name)
      if (!b) continue
      const k = talks ? 1 : .15
      to.set(Math.cos(a),0,-Math.sin(a))
      turn.setFromAxisAngle(to,k*nod*Math.sin(t*5.1+a)).multiply(new Quaternion().setFromAxisAngle(axis,k*way*Math.sin(t*2.3+a*2)))
      const up = b.parent.getWorldQuaternion(new Quaternion())
      b.quaternion.premultiply(up.clone().invert().multiply(turn).multiply(up))
    }
    actor.root.updateMatrixWorld(true)
  }
  function look(camera) {
    const s = on?.shot
    if (!s) return
    const k = Math.min(1,on.age/7)
    from.set(s.x+s.sx*.5*k,s.y,s.z+s.sz*.5*k)
    camera.position.copy(from)
    camera.up.set(0,1,0)
    camera.lookAt(to.set(s.tx,s.ty,s.tz))
    camera.fov = s.fov-1.5*k
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
  }
  return {play,step,look,next,skip:finish,get on(){ return !!on }}
}
