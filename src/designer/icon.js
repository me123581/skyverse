// The icon maker: a portrait of a player's own model, posed, lit and framed
// here on their computer. Nothing is sent anywhere.
import * as T from 'three'
import { match } from './fit.js'

const V = a => new T.Vector3(...a)
// Where each limb points, [outward, up, forward]; `r` where the right differs.
export const poses = {
  ready:['Ready',{upperarm:[.45,-.88,0],lowerarm:[.12,-.92,.35]}],
  hero:['Hands on hips',{upperarm:[.72,-.62,-.15],lowerarm:[-.72,-.5,.42]}],
  swing:['Swinging',{upperarm:[.5,-.7,-.4],lowerarm:[.5,-.6,.3],r:{upperarm:[.3,.92,.2],lowerarm:[-.05,1,.12]}}],
  win:['Victory',{upperarm:[.75,.6,.1],lowerarm:[.3,.95,.1]}],
  fists:['Fists up',{upperarm:[.4,-.78,.45],lowerarm:[-.3,.72,.62]}],
  wave:['Wave',{upperarm:[.45,-.88,0],lowerarm:[.12,-.92,.35],r:{upperarm:[.85,.1,.2],lowerarm:[.25,.95,.15]}}],
  crouch:['Crouch',{upperarm:[.5,-.7,.5],lowerarm:[-.1,-.8,.6],thigh:[.55,-.1,.8],calf:[.05,-.85,-.5]}]
}
// How close the picture is taken: 1 as it comes, more is nearer. Going in,
// the middle moves up to the head, so the face stays in the picture.
export const zooms = [.5,3]
export const zoomed = v => Number.isFinite(v) ? Math.min(zooms[1],Math.max(zooms[0],v)) : 1
export function closer(centre,half,head,zoom) {
  const z = zoomed(zoom), k = z > 1 ? 1/z : 1
  return {centre:head.clone().lerp(centre,k),half:half/z}
}
export const views = {face:'Face',chest:'Chest',full:'Whole body'}
// How the game's own heroes stand for their pictures.
const stand = {upperarm:[.24,-.97,0],lowerarm:[.1,-.98,.16],thigh:[.1,-1,0],calf:[.02,-1,0]}
const next = {upperarm:'lowerarm',lowerarm:'hand',thigh:'calf',calf:'foot'}
const place = b => new T.Vector3().setFromMatrixPosition(b.matrixWorld)

// The way the body faces: its left, up and forward.
export function facing(anchors) {
  const up = place(anchors.get('head')).sub(place(anchors.get('pelvis'))).normalize()
  const left = place(anchors.get('upperarm_l')).sub(place(anchors.get('upperarm_r')))
  left.addScaledVector(up,-left.dot(up)).normalize()
  return {left,up,front:new T.Vector3().crossVectors(left,up)}
}
export function strike(root,anchors,frame,id) {
  const pose = id === 'stand' ? stand : poses[id][1]
  for (const [side,sign] of [['_l',1],['_r',-1]]) for (const limb of ['upperarm','lowerarm','thigh','calf']) {
    const aim = (side === '_r' && pose.r?.[limb]) || pose[limb]
    const bone = anchors.get(limb+side), tip = anchors.get(next[limb]+side)
    if (!aim || !bone || !tip) continue
    root.updateMatrixWorld(true)
    const to = new T.Vector3().addScaledVector(frame.left,aim[0]*sign).addScaledVector(frame.up,aim[1]).addScaledVector(frame.front,aim[2]).normalize()
    const turn = new T.Quaternion().setFromUnitVectors(place(tip).sub(place(bone)).normalize(),to)
    const world = bone.getWorldQuaternion(new T.Quaternion()).premultiply(turn)
    bone.quaternion.copy(bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(world))
  }
  root.updateMatrixWorld(true)
}

// A background that sets the character off: the hue furthest from all they
// wear, and, of those as far, the one opposite their strongest colour.
export function backdrop(data) {
  const worn = new Float32Array(36), c = new T.Color(), h = {}
  for (let i = 0; i < data.length; i += 16) {
    if (data[i+3] < 200) continue
    c.setRGB(data[i]/255,data[i+1]/255,data[i+2]/255).getHSL(h)
    worn[Math.floor(h.h*36)%36] += h.s
  }
  const total = worn.reduce((a,b)=>a+b,0) || 1
  let best = 0, least = Infinity
  for (let k = 0; k < 36; k++) {
    let near = 0
    worn.forEach((w,i)=>{ const d = Math.min(Math.abs(i-k),36-Math.abs(i-k))*10; near += w/total*(Math.exp(-((d/45)**2))+.05*Math.cos(d*Math.PI/180)) })
    if (near < least) { least = near; best = k }
  }
  return '#'+c.setHSL((best+.5)/36,.68,.5).getHexString(T.LinearSRGBColorSpace)
}

const size = 512
let renderer = null, idle = 0
function card() {
  clearTimeout(idle)
  idle = setTimeout(()=>{ renderer?.dispose(); renderer?.forceContextLoss(); renderer = null },15000)
  if (!renderer) {
    renderer = new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
    renderer.setSize(size,size,false)
  }
  return renderer
}

export function portrait(root) {
  const bones = new Set(), meshes = []
  root.traverse(o=>{ if (o.isSkinnedMesh) { meshes.push(o); for (const b of o.skeleton.bones) bones.add(b) } })
  root.updateMatrixWorld(true)
  const {anchors} = match(bones), frame = facing(anchors), rest = new Map([...bones].map(b=>[b,b.quaternion.clone()]))
  const steps = new T.DataTexture(new Uint8Array([95,95,175,255]),4,1,T.RedFormat)
  steps.needsUpdate = true
  const paint = m => new T.MeshToonMaterial({color:m.color ?? 0xbbbbbb,map:m.map ?? null,gradientMap:steps,side:m.side,
    alphaTest:m.alphaTest || (m.transparent ? .4 : 0)})
  for (const m of meshes) { m.frustumCulled = false; m.material = Array.isArray(m.material) ? m.material.map(paint) : paint(m.material) }
  const scene = new T.Scene(), sun = new T.DirectionalLight(0xfff0dc,2.6), rim = new T.DirectionalLight(0xff6fb5,2.2)
  scene.add(root,new T.HemisphereLight(0xdfe4ff,0x6a4a86,1.5),sun,sun.target,rim,rim.target)
  const camera = new T.PerspectiveCamera(24,1,.01,1000)

  // {pose, view, turn (degrees), back (css colour or null to choose one)} → {url, back}
  return {draw({pose = 'hero',view = 'chest',turn = 25,back = null,zoom = 1}) {
    for (const [b,q] of rest) b.quaternion.copy(q)
    strike(root,anchors,frame,pose)
    const head = place(anchors.get('head')), tall = head.distanceTo(place(anchors.get('pelvis')))
    let centre = head.clone().addScaledVector(frame.up,(view === 'face' ? .12 : -.12)*tall), half = (view === 'face' ? .42 : .82)*tall
    if (view === 'full') {
      const box = new T.Box3()
      for (const m of meshes) { m.computeBoundingBox(); box.union(m.boundingBox.clone().applyMatrix4(m.matrixWorld)) }
      const s = box.getSize(new T.Vector3())
      centre = box.getCenter(new T.Vector3()); half = Math.max(s.x,s.y,s.z)*.54
    }
    ;({centre,half} = closer(centre,half,head.clone().addScaledVector(frame.up,.1*tall),zoom))
    const a = turn*Math.PI/180, way = frame.front.clone().multiplyScalar(Math.cos(a)).addScaledVector(frame.left,Math.sin(a))
    const across = new T.Vector3().crossVectors(frame.up,way), far = half/Math.tan(12*Math.PI/180)
    camera.position.copy(centre).addScaledVector(way,far).addScaledVector(frame.up,-.12*half)
    camera.up.copy(frame.up); camera.near = far/50; camera.far = far*4
    camera.updateProjectionMatrix(); camera.lookAt(centre)
    const light = (l,x,y,z)=>{ l.target.position.copy(centre); l.position.copy(centre).addScaledVector(across,x*half).addScaledVector(frame.up,y*half).addScaledVector(way,z*half) }
    light(sun,-2,2.5,3); light(rim,3,1,-2)
    const r = card()
    r.setClearColor(0,0); r.render(scene,camera)
    const canvas = document.createElement('canvas'), g = canvas.getContext('2d',{willReadFrequently:true})
    canvas.width = canvas.height = size
    if (!back) { g.drawImage(r.domElement,0,0); back = backdrop(g.getImageData(0,0,size,size).data); g.clearRect(0,0,size,size) }
    g.save()
    g.beginPath(); g.roundRect(50,50,412,412,92); g.clip()
    g.fillStyle = back; g.fillRect(0,0,size,size)
    g.fillStyle = '#fff'; g.globalAlpha = .22
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const dot = (x+y)/62*7
      g.beginPath(); g.arc(50+x*14+(y%2)*7,50+y*14,dot,0,7); g.fill()
    }
    g.globalAlpha = 1; g.drawImage(r.domElement,50,50,412,412)
    g.restore()
    return {url:canvas.toDataURL('image/png'),back}
  },
  // The picture the main heroes have: the same stance, turn, framing and flat
  // colour. {poster} for the loading screen, {face} for the cards in Skins.
  // `zoom` as for the icon; `tint` keeps the colour it had.
  card(zoom = 1,tint = null) {
    for (const [b,q] of rest) b.quaternion.copy(q)
    strike(root,anchors,frame,'stand')
    const head = place(anchors.get('head')), tall = head.distanceTo(place(anchors.get('pelvis')))
    const {centre,half} = closer(head.clone().addScaledVector(frame.up,-.2*tall),.64*tall,head.clone().addScaledVector(frame.up,.1*tall),zoom), a = -32*Math.PI/180
    const way = frame.front.clone().multiplyScalar(Math.cos(a)).addScaledVector(frame.left,Math.sin(a))
    const across = new T.Vector3().crossVectors(frame.up,way), lens = new T.PerspectiveCamera(24,.75,half/10,half*40)
    lens.position.copy(centre).addScaledVector(way,half/Math.tan(12*Math.PI/180))
    lens.up.copy(frame.up); lens.lookAt(centre)
    const light = (l,x,y,z)=>{ l.target.position.copy(centre); l.position.copy(centre).addScaledVector(across,x*half).addScaledVector(frame.up,y*half).addScaledVector(way,z*half) }
    light(sun,-2,2.5,3); light(rim,3,1,-2)
    const r = card()
    try {
      r.setSize(600,800,false); r.setClearColor(0,0); r.render(scene,lens)
      const canvas = document.createElement('canvas'), g = canvas.getContext('2d',{willReadFrequently:true})
      canvas.width = 600; canvas.height = 800
      g.drawImage(r.domElement,0,0)
      tint ??= backdrop(g.getImageData(0,0,600,800).data)
      g.globalCompositeOperation = 'destination-over'
      g.fillStyle = tint; g.fillRect(0,0,600,800)
      const small = document.createElement('canvas')
      small.width = small.height = 112
      small.getContext('2d').drawImage(canvas,60,0,480,480,0,0,112,112)
      return {tint,zoom:zoomed(zoom),poster:canvas.toDataURL('image/webp',.82),face:small.toDataURL('image/webp',.85)}
    } finally { r.setSize(size,size,false) }
  },dispose() {
    steps.dispose()
    for (const m of meshes) { m.geometry.dispose(); for (const k of [m.material].flat()) k.dispose() }
  }}
}
