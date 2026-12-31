// The wings themselves: cloth from fingertip to ankle, opened by a pose laid
// over the falling one, the body flat to the wind.
import * as T from 'three'

const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z)
const COLS = 14, ROWS = 6

export function wingsuit(ctx) {
  const n = 2*(COLS+1)*(ROWS+1), geometry = new T.BufferGeometry()
  const position = new T.BufferAttribute(new Float32Array(n*3),3), place = new Float32Array(n*2), index = []
  position.setUsage(T.DynamicDrawUsage)
  for (let s = 0; s < 2; s++) for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) {
    const k = s*(COLS+1)*(ROWS+1)+j*(COLS+1)+i
    place.set([i/COLS,j/ROWS],2*k)
    if (i < COLS && j < ROWS) index.push(k,k+1,k+COLS+1,k+1,k+COLS+2,k+COLS+1)
  }
  geometry.setAttribute('position',position)
  geometry.setAttribute('place',new T.BufferAttribute(place,2))
  geometry.setIndex(index)
  const uniforms = {cloth:{value:new T.Color(0xed3523)},rib:{value:new T.Color(0x21213f)},
    sun:{value:V(.26,.225,-.94).normalize()},night:ctx.u?.night ?? {value:0}}
  const mesh = new T.Mesh(geometry,new T.ShaderMaterial({side:T.DoubleSide,uniforms,
    vertexShader:`attribute vec2 place; varying vec2 at; varying vec3 w;
      void main(){ at=place; w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader:`uniform vec3 cloth,rib,sun; uniform float night; varying vec2 at; varying vec3 w;
      void main(){
        vec3 N=normalize(cross(dFdx(w),dFdy(w)));
        float through=.5+.5*abs(dot(N,sun));
        float spar=min(abs(fract(at.x*4.)-.5)*2.,1.);
        float line=1.-smoothstep(.02,.02+2.5*fwidth(at.x*4.)+.05,1.-spar);
        float hem=step(.93,at.y)+step(at.y,.05);
        vec3 c=mix(cloth*(.55+.45*at.y),cloth*1.25,through*.6);
        c=mix(c,rib,clamp(line+hem,0.,1.)*.85);
        gl_FragColor=vec4(c*mix(1.,.55,night),0.);
      }`}))
  mesh.name = 'Wings'
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.userData.dynamic = true
  ctx.scene.add(mesh)

  let open = 0, kept = [], moved = null, dressed = null
  const a = V(), b = V(), want = V(), turn = new T.Quaternion(), world = new T.Quaternion(), up = new T.Quaternion()
  // Before the figure's own pose: put back what was laid over it.
  function before(actor) {
    for (const [bone,q] of kept) bone.quaternion.copy(q)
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
  function after(actor,wing,dt,t) {
    open = Math.max(0,Math.min(1,open+(wing.open ? 5 : -7)*dt))
    mesh.visible = open > .02
    if (!mesh.visible) return
    if (dressed !== actor.outfit) {
      dressed = actor.outfit
      // The shaders write display colours straight, as the figure's do.
      const set = (c,h) => c.setRGB((h>>16)/255,(h>>8&255)/255,(h&255)/255,T.ColorManagement.workingColorSpace)
      set(uniforms.cloth.value,dressed.lining); set(uniforms.rib.value,dressed.jacket)
    }
    const {root,parts:{actor:{skeleton:{bones}},index}} = actor, k = open*open*(3-2*open)
    const bone = name => bones[index[name]]
    root.updateMatrixWorld(true)
    const frame = new T.Quaternion().setFromAxisAngle(V(0,1,0),root.rotation.y), dir = (x,y,z) => V(x,y,z).applyQuaternion(frame)
    for (const [s,e] of [[1,'_l'],[-1,'_r']]) {
      const bob = .05*Math.sin(3.1*t+s)
      point(bone('upperarm'+e),bone('lowerarm'+e),dir(s,.16+bob,.06),k)
      point(bone('lowerarm'+e),bone('hand'+e),dir(s,.3+bob,.02),k)
      point(bone('hand'+e),bone('middle_01'+e),dir(s,.26,0),k)
      point(bone('upperleg'+e),bone('lowerleg'+e),dir(s*.2,-1,-.04),k)
      point(bone('lowerleg'+e),bone('foot'+e),dir(s*.16,-1,-.12),k)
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
    let o = 0
    for (const e of ['_l','_r']) {
      const shoulder = at('upperarm'+e), elbow = at('lowerarm'+e), wrist = at('hand'+e), hip = at('upperleg'+e), foot = at('foot'+e)
      const tip = wrist.clone().add(wrist.clone().sub(elbow).normalize().multiplyScalar(.5*k))
      const front = u => u < .33 ? shoulder.clone().lerp(elbow,u/.33) : u < .66 ? elbow.clone().lerp(wrist,(u-.33)/.33) : wrist.clone().lerp(tip,(u-.66)/.34)
      const back = hip.clone().lerp(foot,.9)
      for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) {
        const u = i/COLS, w = j/ROWS, l = front(u)
        // The trailing edge runs from the ankle to the fingertip, hollow between ribs.
        const hem = back.clone().lerp(tip,u**1.25).lerp(l,.1*Math.abs(Math.sin(u*4*Math.PI))+.12*Math.sin(u*Math.PI))
        const q = l.lerp(hem,w*k)
        q.y += .035*Math.sin(w*Math.PI)*Math.sin(9*t+7*u)+.07*Math.sin(w*Math.PI)*Math.sin(u*Math.PI)
        out[o++] = q.x; out[o++] = q.y; out[o++] = q.z
      }
    }
    position.needsUpdate = true
  }
  return {before,after,mesh}
}
