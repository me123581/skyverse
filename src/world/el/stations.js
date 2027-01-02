// The stations of the elevated lines: a platform to either side of the
// tracks, four bays long, each with a lift down to the street. Local X runs
// along the track from the station's middle, Z across it.
import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import { Batch } from '../batch.js'
import { line } from './plan.js'

export const FLOOR = -1.6, REACH = 54, LIFT = line.bay/2, SHAFT = 7.4
const inner = 3.93, outer = 8.6, street = -19.2, sides = [-1,1]
const iron = color => ({kind:'iron',color}), stone = color => ({kind:'stone',color})
const green = iron(0x35625a), deep = iron(0x274a47), dark = iron(0x23243a), brass = iron(0xc8884f), cream = {kind:'paint',color:0xefe2c8,glow:.06}
const safety = {kind:'paint',color:0xffc44b,glow:.12}, lamp = {kind:'light',color:0xffe0a8,glow:1.25}, wood = {kind:'wood',color:0x9a6138}
const glass = {kind:'glass',color:0x7fa6b8,glow:.12}, orange = {kind:'paint',color:0xf2683b,glow:.25}

// One platform, out along +Z.
function platform(b) {
  const L = 2*REACH, w = outer-inner, z = (inner+outer)/2
  b.box(0,FLOOR-.16,z,L,.32,w,stone(0xa59383)); b.box(0,FLOOR-.42,z,L,.24,w-.5,deep)
  b.box(0,FLOOR+.006,inner+.3,L,.014,.42,safety)
  b.box(0,FLOOR-.2,outer+.03,L,.5,.08,green)
  for (let i = -4; i < 4; i++) {
    const x = (i+.5)*line.bay/2
    b.beam([x,line.under+1.5,6.4],[x,FLOOR-.5,8.3],.2,.2,green); b.box(x,(line.under+1.6+FLOOR)/2-.2,6.6,.3,1.9,.3,green)
  }
  // The railing at the back, glazed.
  for (let i = 0; i < 36; i++) {
    const x = -REACH+(i+.5)*L/36
    if (Math.abs(x-LIFT) < 1.9) continue
    b.box(x-L/72,FLOOR+.6,outer-.08,.07,1.2,.07,dark); b.box(x,FLOOR+1.2,outer-.08,L/36,.07,.1,brass); b.box(x,FLOOR+.62,outer-.08,L/36-.12,.92,.03,glass)
  }
  // The roof over its middle half, on posts, with lamps under.
  const R = 30
  b.box(-3,FLOOR+3.5,6.5,2*R,.12,4.5,green); b.box(-3,FLOOR+3.42,6.5,2*R-.3,.06,4.2,cream); b.box(-3,FLOOR+3.44,4.22,2*R,.3,.08,orange)
  for (let x = -33; x <= 27; x += 10) { b.box(x,FLOOR+1.7,7.95,.18,3.4,.18,green); b.beam([x,FLOOR+2.6,7.9],[x,FLOOR+3.4,6.6],.1,.1,green) }
  for (let x = -28; x <= 22; x += 10) b.box(x,FLOOR+3.36,6.1,2.4,.06,.2,lamp)
  for (const x of [-20,-10,0]) {
    for (const s of sides) b.box(x+s*.8,FLOOR+.22,7.6,.08,.44,.44,dark)
    for (let i = 0; i < 4; i++) b.box(x,FLOOR+.47,7.42+i*.12,2,.05,.09,wood)
    b.box(x,FLOOR+.85,7.86,2,.34,.05,wood)
  }
  // The lift: a glass shaft from the pavement, and its house on top.
  const top = FLOOR+2.7, h = top-street
  for (const sx of sides) for (const sz of sides) b.box(LIFT+sx,street+h/2,SHAFT+sz,.16,h,.16,green)
  for (let y = street+3; y < FLOOR-1; y += 3.6) { for (const s of sides) { b.box(LIFT,y,SHAFT+s,2,.14,.12,deep); b.box(LIFT+s,y,SHAFT,.12,.14,2,deep) } }
  for (const s of sides) b.box(LIFT+s*.97,street+h/2,SHAFT,.03,h,1.86,glass)
  b.box(LIFT,(street+2.6+top)/2,SHAFT+.97,1.86,top-street-2.6,.03,glass); b.box(LIFT,(street+FLOOR)/2-.2,SHAFT-.97,1.86,FLOOR-street-.4,.03,glass)
  b.box(LIFT,top+.08,SHAFT,2.4,.16,2.4,orange)
  for (const [y,z_,s] of [[street+1.15,SHAFT+1.02,1],[FLOOR+1.15,SHAFT-1.02,-1]]) {
    for (const k of sides) b.box(LIFT+k*.42,y,z_,.8,2.3,.05,{kind:'zinc',color:0xd8d3cc})
    b.box(LIFT,y,z_+s*.03,.03,2.3,.02,dark); b.box(LIFT,y+1.3,z_+s*.03,1.1,.2,.05,lamp); b.box(LIFT+.99,y,z_+s*.03,.12,.26,.05,safety)
  }
}

// The name boards: one picture for a line of stations, drawn again as the
// names come (rides/stops.js).
function boards(ctx,stations) {
  const H = 64, canvas = document.createElement('canvas')
  canvas.width = 512; canvas.height = H*stations.length
  const c = canvas.getContext('2d'), map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  const draw = () => {
    stations.forEach((s,i)=>{
      c.fillStyle = '#1b2240'; c.fillRect(0,i*H,512,H); c.fillStyle = '#f2683b'; c.fillRect(0,i*H+H-8,512,8)
      c.fillStyle = '#fff3dc'; c.textAlign = 'center'; c.textBaseline = 'middle'
      let size = 38; do c.font = 'italic 800 '+size+"px 'Barlow Condensed',sans-serif"; while (c.measureText(s.name || 'Metro').width > 480 && --size > 16)
      c.fillText(s.name || 'Metro',256,i*H+28)
    })
    map.needsUpdate = true
  }
  draw()
  return {map,draw}
}

// stations: [{x, z, yaw}] with what the rides need to know added to each.
export function stations(ctx,list) {
  if (!list.length) return
  const sign = typeof document === 'object' && document.createElement ? boards(ctx,list) : null
  const wood_ = sign && new MeshBasicMaterial({map:sign.map,color:0xded8ce})
  list.forEach((s,i)=>{
    const b = new Batch(), cos = Math.cos(s.yaw), sin = Math.sin(s.yaw)
    const at = (u,v) => [s.x+cos*u+sin*v,s.z+cos*v-sin*u]
    for (const k of sides) { b.push(s.x,0,s.z,s.yaw+(k < 0 ? Math.PI : 0)); platform(b); b.pop() }
    const mesh = b.build(ctx,{name:'Metro · station '+(i+1)},true)
    if (sign) {
      const faces = []
      for (const k of sides) for (const u of [-22,2]) {
        const g = new PlaneGeometry(4.4,.55), uv = g.attributes.uv
        for (let j = 0; j < uv.count; j++) uv.setY(j,1-(i+1-uv.getY(j))/list.length)
        const m = new Mesh(g,wood_), [x,z] = at(u,k*7.8)
        m.name = 'Metro · name'; m.position.set(x,FLOOR+2.55,z); m.rotation.y = s.yaw+(k > 0 ? Math.PI : 0)
        ctx.scene.add(m); faces.push(m)
      }
      ctx.tick((t,dt,camera)=>{
        const far = Math.hypot(camera.position.x-s.x,camera.position.z-s.z)
        mesh.visible = far < 620
        for (const m of faces) m.visible = far < 190
      })
    }
    // Solid: the floor, the railing, and the lift's shaft and house.
    for (const k of sides) {
      const solid = (u,y,v,w,h,d,o = {}) => { const [x,z] = at(k*u,k*v); ctx.solid(x,y,z,w,h,d,{tag:'platform',yaw:s.yaw,...o}) }
      for (const u of [-.75,-.25,.25,.75]) solid(u*REACH,FLOOR-.2,(inner+outer)/2,REACH/2,.4,outer-inner)
      solid((LIFT-1.1-REACH)/2,FLOOR+.6,outer-.08,REACH+LIFT-1.1,1.2,.12,{roof:false}); solid((LIFT+1.1+REACH)/2,FLOOR+.6,outer-.08,REACH-LIFT-1.1,1.2,.12,{roof:false})
      solid(LIFT,(street+FLOOR)/2-.2,SHAFT,2.1,FLOOR-street-.4,2.1); solid(LIFT,FLOOR+1.35,SHAFT,2.1,2.7,2.1)
      solid(-3,FLOOR+3.46,6.5,60,.14,4.5)
      const [x,z] = at(k*LIFT,k*SHAFT)
      ;(ctx.lifts ??= []).push({x,z_:z,yaw:s.yaw+(k < 0 ? Math.PI : 0),lo:-19.05,hi:FLOOR,z:1.1,down:[-2.7,-.9],metro:s})
    }
    s.y = FLOOR
    ;(ctx.metro ??= []).push(s)
  })
  ctx.metroSigns = [...ctx.metroSigns ?? [],...sign ? [sign.draw] : []]
}
