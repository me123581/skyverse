// The wings themselves: a flying suit's cloth, from each arm to the side of
// the body and between the legs, in the colour of what its wearer has on.
// Every edge lies inside the body it is sewn to, so no gap shows, whatever
// the figure. Opened by a pose laid over the falling one.
import * as T from 'three'

const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z)
const COLS = 16, ROWS = 8, PANELS = 3

export function wingsuit(ctx) {
  const n = PANELS*(COLS+1)*(ROWS+1), geometry = new T.BufferGeometry()
  const position = new T.BufferAttribute(new Float32Array(n*3),3), place = new Float32Array(n*3), index = []
  position.setUsage(T.DynamicDrawUsage)
  for (let s = 0; s < PANELS; s++) for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) {
    const k = s*(COLS+1)*(ROWS+1)+j*(COLS+1)+i
    place.set([i/COLS,j/ROWS,s === 2 ? 1 : 0],3*k)
    if (i < COLS && j < ROWS) index.push(k,k+1,k+COLS+1,k+1,k+COLS+2,k+COLS+1)
  }
  geometry.setAttribute('position',position)
  geometry.setAttribute('place',new T.BufferAttribute(place,3))
  geometry.setIndex(index)
  const uniforms = {cloth:{value:new T.Color(0xed3523)},trim:{value:new T.Color(0x21213f)},
    sun:{value:V(.26,.225,-.94).normalize()},night:ctx.u?.night ?? {value:0}}
  const mesh = new T.Mesh(geometry,new T.ShaderMaterial({side:T.DoubleSide,uniforms,
    vertexShader:`attribute vec3 place; varying vec3 at; varying vec3 w;
      void main(){ at=place; w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader:`uniform vec3 cloth,trim,sun; uniform float night; varying vec3 at; varying vec3 w;
      void main(){
        vec3 N=normalize(cross(dFdx(w),dFdy(w)));
        // Two flat tones, as the figure's own cloth is painted.
        float lit=smoothstep(.34,.4,abs(dot(N,sun))+.25*abs(N.y));
        vec3 c=cloth*mix(.68,1.02,lit);
        // Piping along the free edge and one stitched seam across the sheet.
        float f=fwidth(at.x), hem=smoothstep(.955-f,.955,at.x);
        float seam=1.-smoothstep(.004,.004+1.5*f,abs(at.x-.56));
        c=mix(c,cloth*.5,seam*.55);
        c=mix(c,trim,hem);
        gl_FragColor=vec4(c*mix(1.,.55,night),0.);
      }`}))
  mesh.name = 'Wings'
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.userData.dynamic = true
  ctx.scene.add(mesh)

  let open = 0, kept = [], moved = null, dressed = null, tinted = null
  const a = V(), b = V(), want = V(), turn = new T.Quaternion(), world = new T.Quaternion(), up = new T.Quaternion()
  // Before the figure's own pose: put back what was laid over it.
  function before(actor) {
    for (const [bone,q] of kept.reverse()) bone.quaternion.copy(q)
    kept = []
    if (moved) { moved.rotation.x = moved.rotation.z = 0; moved = null }
  }
  function point(bone,child,dir,k) {
    if (!bone || !child) return
    a.setFromMatrixPosition(bone.matrixWorld); b.setFromMatrixPosition(child.matrixWorld).sub(a).normalize()
    turn.setFromUnitVectors(b,want.copy(dir).normalize())
    bone.getWorldQuaternion(world).premultiply(turn)
    bone.parent.getWorldQuaternion(up).invert()
    kept.push([bone,bone.quaternion.clone()])
    bone.quaternion.slerp(up.multiply(world),k)
    bone.updateMatrixWorld(true)
  }
  // Turns a bone about the upright until the line between two joints it
  // carries runs straight across: no twist is left from the fall.
  function square(bone,one,other,across,k) {
    a.setFromMatrixPosition(one.matrixWorld).sub(b.setFromMatrixPosition(other.matrixWorld)).setY(0).normalize()
    turn.setFromAxisAngle(b.set(0,1,0),Math.atan2(a.z*across.x-a.x*across.z,a.x*across.x+a.z*across.z))
    bone.getWorldQuaternion(world).premultiply(turn)
    bone.parent.getWorldQuaternion(up).invert()
    kept.push([bone,bone.quaternion.clone()])
    bone.quaternion.slerp(up.multiply(world),k)
    bone.updateMatrixWorld(true)
  }
  function after(actor,wing,dt,t) {
    open = Math.max(0,Math.min(1,open+(wing.open ? 5 : -7)*dt))
    mesh.visible = open > .02
    if (!mesh.visible) return
    // A model of the player's own brings the colour of its chest (apply.js).
    const tint = actor.parts.actor.userData.design?.tint ?? null
    if (dressed !== actor.outfit || tinted !== tint) {
      dressed = actor.outfit
      tinted = tint
      // The shaders write display colours straight, as the figure's do.
      const set = (c,h) => c.setRGB((h>>16)/255,(h>>8&255)/255,(h&255)/255,T.ColorManagement.workingColorSpace)
      set(uniforms.cloth.value,tint ?? dressed.jacket)
      if (tint == null) set(uniforms.trim.value,dressed.lining)
      else uniforms.trim.value.copy(uniforms.cloth.value).multiplyScalar(.55)
    }
    const {root,parts:{actor:{skeleton:{bones}},index}} = actor, k = open*open*(3-2*open)
    const bone = name => bones[index[name]]
    root.updateMatrixWorld(true)
    const frame = new T.Quaternion().setFromAxisAngle(V(0,1,0),root.rotation.y), dir = (x,y,z) => V(x,y,z).applyQuaternion(frame)
    // The back is laid straight first, the head up to see ahead.
    point(bone('hip'),bone('spine_01'),dir(0,1,0),k)
    square(bone('hip'),bone('upperleg_l'),bone('upperleg_r'),dir(1,0,0),k)
    point(bone('spine_01'),bone('spine_03'),dir(0,1,-.06),k)
    point(bone('spine_03'),bone('neck'),dir(0,1,-.14),k)
    square(bone('spine_03'),bone('upperarm_l'),bone('upperarm_r'),dir(1,0,0),k)
    point(bone('neck'),bone('head'),dir(0,1,-.5),k)
    for (const [s,e] of [[1,'_l'],[-1,'_r']]) {
      const bob = .03*Math.sin(3.1*t+s)
      point(bone('upperarm'+e),bone('lowerarm'+e),dir(s,-.3+bob,-.04),k)
      point(bone('lowerarm'+e),bone('hand'+e),dir(s,-.38+bob,.03),k)
      point(bone('hand'+e),bone('middle_01'+e),dir(s,-.5,.02),k)
      point(bone('upperleg'+e),bone('lowerleg'+e),dir(s*.3,-1,-.03),k)
      point(bone('lowerleg'+e),bone('foot'+e),dir(s*.26,-1,-.1),k)
    }
    // Flat to the wind, turned about the hips so the body stays on its path.
    root.rotation.order = 'YXZ'
    root.rotation.x = k*(1.32+.55*(wing.pitch-.13))
    root.rotation.z = -k*.75*wing.lean
    root.position.add(V(0,.98,0)).sub(V(0,.98,0).applyQuaternion(root.quaternion))
    moved = root
    root.updateMatrixWorld(true)
    const out = position.array
    const at = name => V().setFromMatrixPosition(bone(name).matrixWorld)
    const path = (points,u) => { const x = u*(points.length-1), i = Math.min(points.length-2,Math.floor(x)); return points[i].clone().lerp(points[i+1],x-i) }
    const hips = at('hip'), chest = at('spine_03'), waist = at('spine_01')
    const left = at('upperarm_l').sub(at('upperarm_r')).normalize(), spine = chest.clone().sub(hips).normalize()
    const back = V().crossVectors(spine,left).normalize()
    let o = 0
    // `near` and `far` are the two sewn edges, from where they meet to the
    // free edge, which curves in between them; the wind fills the cloth.
    function panel(near,far,hollow) {
      const root = near[0].clone().lerp(far[0],.5)
      for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) {
        const u = i/COLS, w = j/ROWS, belly = Math.sin(w*Math.PI)
        const q = path(near,u).lerp(path(far,u),w)
        q.lerp(root,hollow*belly*u*u)
        q.addScaledVector(back,k*belly*u*(.055+.012*Math.sin(11*t+5*w+3*u)))
        // Folding, the sheet draws in to the body.
        q.lerp(path(far,u),(1-k)*(1-w))
        out[o++] = q.x; out[o++] = q.y; out[o++] = q.z
      }
    }
    for (const [s,e] of [[1,'_l'],[-1,'_r']]) {
      const side = (p,r) => p.clone().addScaledVector(left,s*r)
      const shoulder = at('upperarm'+e), elbow = at('lowerarm'+e), wrist = at('hand'+e), thigh = at('upperleg'+e), knee = at('lowerleg'+e)
      const pit = shoulder.clone().addScaledVector(spine,-.07).addScaledVector(left,-s*.02)
      panel([pit,shoulder.clone().lerp(elbow,.6),elbow,elbow.clone().lerp(wrist,.5),wrist],
        [pit,side(chest,.1),side(waist,.085),side(hips,.1),thigh.clone().lerp(knee,.3)],.16)
    }
    const fork = hips.clone().addScaledVector(spine,-.06), leg = e => {
      const thigh = at('upperleg'+e), knee = at('lowerleg'+e), foot = at('foot'+e)
      return [fork,thigh.clone().lerp(knee,.5),knee,knee.clone().lerp(foot,.45),knee.clone().lerp(foot,.86)]
    }
    panel(leg('_l'),leg('_r'),.14)
    position.needsUpdate = true
  }
  return {before,after,mesh}
}
