// A shop's window. Its room stands clear of the buildings, so the glass shows
// the real street from where the shop's door is: the city drawn once more,
// small, by a second eye that stands to the door as the first does to the room.
import { HalfFloatType, Mesh, PerspectiveCamera, Plane, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderTarget } from 'three'

// A projection whose near plane is `plane` (world), so that nothing behind
// the glass, the building's own wall above all, is drawn.
export function clipped(camera,plane,V = new Vector4()) {
  const q = plane.clone().applyMatrix4(camera.matrixWorldInverse), c = new Vector4(q.normal.x,q.normal.y,q.normal.z,q.constant), m = camera.projectionMatrix.elements
  if (q.constant > -.02) return false
  // The view's far corner on the plane's own side stays where it was.
  V.set((Math.sign(c.x)+m[8])/m[0],(Math.sign(c.y)+m[9])/m[5],-1,1/camera.far)
  const k = 1/c.dot(V)
  // Depth runs 1 to 0 when reversed, and -1 to 1 when not.
  if (camera.reversedDepth) { c.multiplyScalar(-k); m[2] = c.x; m[6] = c.y; m[10] = c.z-1; m[14] = c.w }
  else { c.multiplyScalar(2*k); m[2] = c.x; m[6] = c.y; m[10] = c.z+1; m[14] = c.w }
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  return true
}

let view = null
export function outlook(ctx) {
  if (view) return view
  const target = new WebGLRenderTarget(4,4,{type:HalfFloatType}), eye = new PerspectiveCamera(), size = new Vector2(), plane = new Plane(), n = new Vector3(), at = new Vector3()
  eye.matrixAutoUpdate = false
  const pane = new Mesh(new PlaneGeometry(1,1),new ShaderMaterial({uniforms:{map:{value:target.texture}},
    vertexShader:'varying vec4 p; void main(){ p = gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:'uniform sampler2D map; varying vec4 p; void main(){ gl_FragColor = vec4(texture2D(map,p.xy/p.w*.5+.5).rgb,1.); }'}))
  pane.name = 'Shop window'; pane.visible = false; ctx.scene.add(pane)
  let drop = 0, on = false, drawing = false
  ctx.tick((t,dt,camera)=>{
    if (!on || drawing || !camera) return
    n.set(Math.sin(pane.rotation.y),0,Math.cos(pane.rotation.y))
    camera.updateMatrixWorld()
    // Seen from in front only, with some of it ahead.
    if (at.copy(camera.position).sub(pane.position).dot(n) > -.05) return
    const r = ctx.renderer, before = r.getRenderTarget(); r.getDrawingBufferSize(size)
    const k = ctx.low ? .4 : .6, w = Math.max(64,Math.round(size.x*k)), h = Math.max(36,Math.round(size.y*k))
    if (target.width !== w || target.height !== h) target.setSize(w,h)
    eye.matrixWorld.copy(camera.matrixWorld); eye.matrixWorld.elements[13] -= drop
    eye.matrixWorldInverse.copy(eye.matrixWorld).invert(); eye.matrixWorldAutoUpdate = false
    eye._reversedDepth = camera.reversedDepth; eye.coordinateSystem = camera.coordinateSystem
    eye.projectionMatrix.copy(camera.projectionMatrix); eye.near = camera.near; eye.far = camera.far; eye.position.setFromMatrixPosition(eye.matrixWorld)
    at.copy(pane.position).addScaledVector(n,.75); at.y -= drop; plane.setFromNormalAndCoplanarPoint(n,at)
    if (!clipped(eye,plane)) return
    drawing = true; pane.visible = false
    try { r.setRenderTarget(target); r.clear(); r.render(ctx.scene,eye) } finally { r.setRenderTarget(before); pane.visible = true; drawing = false }
  })
  return view = {pane,target,
    // The glass at `x, y, z`, facing out along `yaw`, over a street `down` metres below.
    show(x,y,z,yaw,width,height,down) { pane.position.set(x,y,z); pane.rotation.set(0,yaw,0); pane.scale.set(width,height,1); pane.material.side = 2; drop = down; on = pane.visible = true },
    hide() { on = pane.visible = false }}
}
