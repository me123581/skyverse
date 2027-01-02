// The insides and fronts of the shops, drawn once each and shared. Metres in
// the shop's own frame: the street is towards +Z, the counter at the back.
import * as T from 'three'
import { Batch } from '../world/batch.js'
import { foods, slice, SLICES, kinds } from './menu.js'

const paint = (color,glow = .02) => ({kind:'paint',color,glow}), lamp = {kind:'light',color:0xffe2b0,glow:1.5}
const wood = {kind:'wood',color:0x8a5a38}, dark = {kind:'iron',color:0x34364a}, chrome = {kind:'zinc',color:0xd8d3cc}
export const shop = {x0:-4,x1:4,z0:-5,z1:5,top:3.3,counter:-2.3,block:[[-4,-2.75,2.5,-1.95]],seats:[]}
export const hall = {x0:-6,x1:6,z0:-9,z1:7,top:6.4,block:[],seats:[]}
for (const z of [-2.2,-.4,1.4,3.2]) for (const s of [-1,1]) {
  hall.block.push([s > 0 ? .9 : -4.9,z-.1,s > 0 ? 4.9 : -.9,z+.45])
  for (let i = 0; i < 4; i++) hall.seats.push({x:s*(1.4+i),z:z+.02})
}
const racks = [[-3.7,-1.2,-2.9,3.4],[2.9,-1.2,3.7,3.4]]
// Booths: two at the front window, two along the walls. Each is a table
// between two benches; `along` says which way the benches face.
export const booths = [{x:-2.45,z:4.25,along:'x'},{x:2.45,z:4.25,along:'x'},{x:-3.3,z:.95,along:'z'},{x:3.3,z:.95,along:'z'}]
// Where one sits: {x, z} on the bench and the way to the table.
export const places = booths.flatMap((t,i)=>[-1,1].map(e=>t.along === 'x' ? {x:t.x+e*.86,z:t.z+.12,dx:-e,dz:0,table:t,window:true,i} : {x:t.x,z:t.z+e*.86,dx:0,dz:-e,table:t,i}))
export const room = kind => kind === 'cinema' ? hall : {...shop,block:[...shop.block,
  ...kind === 'clothes' ? racks : kind === 'mart' ? [[-3.7,-.9,-2.8,3.4],[2.8,-.9,3.7,3.4]] : booths.map(({x,z,along})=>along === 'x' ? [x-1.15,z-.5,x+1.15,z+.75] : [x-.65,z-1.1,x+.7,z+1.1])]}

function shellOf(b,r,wall,tile) {
  const w = r.x1-r.x0, d = r.z1-r.z0, z = (r.z0+r.z1)/2
  b.box(0,-.04,z,w+.3,.08,d+.3,dark)
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) b.box(r.x0+i+.5,.004,r.z0+j+.5,.98,.01,.98,{kind:'stone',color:(i+j)%2 ? tile[0] : tile[1]})
  b.box(0,r.top+.04,z,w+.3,.08,d+.3,paint(0xb9a88e,.02))
  for (const s of [-1,1]) b.box(s*(w/2+.06),r.top/2,z,.12,r.top,d+.3,paint(wall,.02))
  b.box(0,r.top/2,r.z0-.06,w+.3,r.top,.12,paint(wall,.02))
  if (r !== hall) {
    // The street side is open glass: a low sill, slim frames, and the door.
    for (const s of [-1,1]) { b.box(s*2.33,.22,r.z1+.06,3.36,.44,.14,paint(wall)); for (const x of [.64,2.3,3.98]) b.box(s*x,1.5,r.z1+.06,.07,2.6,.1,dark); b.box(s*2.33,2.78,r.z1+.06,3.4,.07,.1,dark) }
    b.box(0,3.06,r.z1+.06,w+.3,.5,.12,paint(wall)); b.box(0,2.36,r.z1+.06,1.3,.07,.1,dark); b.box(.5,1.1,r.z1+.03,.03,.4,.06,chrome)
  } else { b.box(0,r.top/2,r.z1+.06,w+.3,r.top,.12,paint(wall)); b.box(0,1.15,r.z1-.02,1.2,2.3,.05,{kind:'light',color:0x7fa6b8,glow:.3}) }
}
function booth(b,t,color) {
  b.push(t.x,0,t.z,t.along === 'x' ? Math.PI/2 : 0)
  b.box(0,.73,0,1.25,.05,.72,paint(0xfff3dc)); b.box(0,.73,0,1.28,.03,.75,chrome); b.rod([0,0,0],[0,.72,0],.05,chrome,10)
  const c = {kind:'cloth',color}
  for (const e of [-1,1]) { b.box(0,.22,e*.84,1.28,.42,.5,dark); b.box(0,.45,e*.84,1.28,.1,.52,c); b.box(0,.78,e*1.08,1.28,.7,.12,c); b.box(0,1.14,e*1.08,1.3,.04,.14,chrome) }
  b.rod([-.45,.755,-.1],[-.45,.9,-.1],.03,paint(0xd8332f),8); b.rod([-.45,.755,.05],[-.45,.88,.05],.03,paint(0xf7c43c),8); b.box(-.42,.82,.2,.1,.13,.06,chrome)
  b.pop()
}
function inside(b,kind) {
  const {color} = kinds[kind], r = room(kind)
  if (kind === 'cinema') {
    shellOf(b,r,0x54263f,[0x3a2038,0x482844])
    b.box(0,3,r.z0+.08,9.4,5.3,.1,paint(0x17131f,0))
    for (const s of [-1,1]) { b.box(s*5.2,3.1,r.z0+.3,1.2,6,.3,{kind:'cloth',color:0xa12f3c}); for (let i = 0; i < 6; i++) b.box(s*5.93,2.6,-6+i*2.2,.06,.5,.16,lamp) }
    for (const [a,z0,c] of r.block) { b.box((a+c)/2,.2,z0+.3,c-a,.4,.5,dark); for (let i = 0; i < 4; i++) { const x = a+.5+i; b.box(x,.46,z0+.26,.62,.12,.5,{kind:'cloth',color:0xa12f3c}); b.box(x,.85,z0+.56,.62,.75,.1,{kind:'cloth',color:0x8c2834}) } }
    // The snack counter at the back, with its popcorn machine.
    b.box(-4.1,.5,4.9,2.6,1,.7,paint(0xd8332f)); b.box(-4.1,1.04,4.9,2.7,.07,.8,paint(0xfff3dc)); b.box(-5,1.45,4.9,.55,.75,.5,{kind:'light',color:0xffe3a0,glow:.9}); b.box(-5,1.88,4.9,.62,.1,.56,paint(0xd8332f)); b.box(-5,1.3,4.9,.5,.3,.45,paint(0xffeeb8,.3))
    for (let i = 0; i < 5; i++) { b.rod([-3.5+i*.16,1.08,4.75],[-3.5+i*.16,1.28,4.75],.05,paint([0xd8332f,0xfff3dc][i%2]),9); b.box(-4.1+(i-2)*.5,.5,5.27,.24,.9,.02,paint(i%2 ? 0xfff3dc : 0xf2b84b)) }
    for (const s of [-1,1]) for (let i = 0; i < 3; i++) { b.box(s*5.92,2.1,-4.4+i*3.6,.05,1.7,1.15,paint([0xf2b84b,0x2f9c95,0xe8674f][i],.2)); b.box(s*5.88,2.1,-4.4+i*3.6,.04,1.5,.95,paint([0x2f2a4a,0xfff3dc,0x3b3f7a][i],.1)); b.box(s*5.85,2.35,-4.4+i*3.6,.04,.5,.5,paint([0xe8674f,0xd8332f,0xf2b84b][i],.2)) }
    for (let i = 0; i < 16; i++) for (const s of [-.75,.75]) b.box(s,.03,-7+i*.85,.06,.03,.14,{kind:'light',color:0xffd37a,glow:1.2})
    return
  }
  // Behind the counter of anywhere that cooks: a griddle, pans, a hood, shelves of jars.
  if (kind !== 'clothes' && kind !== 'mart') {
    b.box(-2.2,.5,-4.55,2.2,1,.7,chrome); b.box(-2.2,1.02,-4.55,2.1,.04,.62,dark); b.beam([-3.3,2,-4.6],[-1.1,2,-4.6],.3,.7,chrome)
    for (let i = 0; i < 3; i++) { b.rod([-2.9+i*.7,1.04,-4.5],[-2.9+i*.7,1.11,-4.5],.17,dark,12); b.rod([-2.9+i*.7,1.1,-4.5],[-2.9+i*.7,1.125,-4.5],.13,paint([0xd9964c,0xc9432f,0xf7c43c][i]),10) }
    b.box(1,1.5,-4.8,2.2,.05,.3,wood); for (let i = 0; i < 7; i++) b.rod([.1+i*.3,1.53,-4.8],[.1+i*.3,1.75,-4.8],.08,paint([0xd8432f,0xf2b84b,0x62a53f,0xfff3dc][i%4],.1),9)
    b.box(1,.5,-4.6,1.9,1,.6,paint(0xfff3dc)); b.rod([.4,1,-4.5],[.4,1.4,-4.5],.14,chrome,12); b.box(1.4,1.2,-4.5,.5,.4,.4,dark)
    for (const s of [-1,1]) { b.box(s*3.95,1.9,-1.6,.04,.8,1.1,paint(0xfff3dc)); b.box(s*3.92,1.9,-1.6,.04,.62,.92,paint(s > 0 ? 0x2f9c95 : 0xf2b84b,.15)) }
    b.rod([1.9,1.06,-2.2],[1.9,1.5,-2.2],.16,{kind:'light',color:0xffe9c8,glow:.5},14); for (let i = 0; i < 3; i++) b.rod([1.9,1.1+i*.12,-2.2],[1.9,1.14+i*.12,-2.2],.11,paint([0xd9964c,0xf08fb0,0xe9b268][i],.2),12)
  }
  shellOf(b,r,kind === 'clothes' ? 0xa88f74 : 0xc49a62,kind === 'clothes' ? [0xc9a77c,0xd6b88f] : [0xf3e6cc,color])
  for (const x of [-2.4,0,2.4]) for (const z of [-3.4,.2,3]) { b.rod([x,r.top,z],[x,r.top-.6,z],.01,dark,5); b.rod([x,r.top-.85,z],[x,r.top-.6,z],.17,lamp,12,.06) }
  b.box(-.75,.5,shop.counter,6.5,1,.8,paint(color)); b.box(-.75,1.03,shop.counter,6.6,.06,.9,wood)
  b.box(-2.9,1.2,shop.counter,.4,.3,.35,dark); b.box(-2.9,1.37,shop.counter+.02,.34,.05,.26,{kind:'light',color:0x8fe0c8,glow:1})
  if (kind === 'clothes') {
    const cloths = [0x1f6478,0xa63c4a,0xd99a2b,0x5a6e36,0x3b3f7a,0xd8d0c0,0x7a4a8c,0x2f2f3f]
    for (const s of [-1,1]) { b.rod([s*3.3,1.62,-1],[s*3.3,1.62,3.3],.02,chrome,8); for (const z of [-1,1.1,3.3]) b.rod([s*3.3,0,z],[s*3.3,1.62,z],.022,chrome,8)
      for (let i = 0; i < 17; i++) { const z = -.85+i*.25; b.box(s*3.3,1.14,z,.52,.78,.07,{kind:'cloth',color:cloths[(i*3+(s > 0 ? 2 : 0))%8]}) } }
    b.box(2.9,1.3,-3.6,1.5,2.4,.08,wood); b.box(2.9,1.3,-3.54,1.3,2.2,.03,{kind:'light',color:0xcfe3ea,glow:.55})
    for (let i = 0; i < 4; i++) b.box(-3+i*1.3,2.3,-4.7,1,.1,.4,wood), b.box(-3+i*1.3,2.5,-4.7,.6,.28,.35,{kind:'cloth',color:cloths[i*2]})
  } else if (kind === 'mart') {
    for (const s of [-1,1]) for (const y of [.35,.85,1.35]) { b.box(s*3.25,y-.06,1.25,.85,.04,4.2,chrome); for (let i = 0; i < 12; i++) b.box(s*3.2,y+.11,-.6+i*.34,.6,.3-.05*(i%3),.24,paint([0xd8432f,0xf2b84b,0x3b8f8c,0xe9dcc2,0x6b4a9c][(i*2+y*10|0)%5])) }
  } else { for (const t of booths) booth(b,t,0xb5382a); for (let i = 0; i < 5; i++) { const x = -3.4+i*1.25; b.rod([x,0,-1.5],[x,.7,-1.5],.035,chrome,8); b.rod([x,.7,-1.5],[x,.78,-1.5],.19,{kind:'cloth',color:0xb5382a},12) } }
  if (kind !== 'clothes') { b.box(-.75,2.55,-4.85,5.6,1,.06,dark); for (let i = 0; i < 3; i++) { b.box(-2.5+i*1.75,2.72,-4.8,1.2,.12,.02,{kind:'light',color:0xffd37a,glow:1}); b.box(-2.5+i*1.75,2.45,-4.8,1.2,.05,.02,paint(0xfff3dc,.6)); b.box(-2.5+i*1.75,2.32,-4.8,.9,.05,.02,paint(0xfff3dc,.6)) } b.box(1.2,1.3,-4.6,1.6,.9,.6,chrome); b.box(1.2,1.3,-4.28,1.3,.6,.03,{kind:'light',color:0xff9a4a,glow:1}) }
}
const kept = new Map()
const once = (key,make) => { if (!kept.has(key)) kept.set(key,make()); return kept.get(key) }
const still = m => { m.traverse(o=>{ o.frustumCulled = false; o.userData.noReflect = true }); m.visible = false; return m }
export const interior = (ctx,kind) => once('in '+kind,()=>{ const b = new Batch(); inside(b,kind); return still(b.build(ctx,{dynamic:true,shadow:false,name:'Shop · '+kind},true)) })

// The front on the street: an awning, a lit window either side of the door,
// and the name over it. The door swings on its own.
const order = Object.keys(kinds)
let signs = null
function board() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128*order.length
  const g = c.getContext('2d'), map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4
  const draw = () => { order.forEach((k,i)=>{
    g.fillStyle = '#201b34'; g.fillRect(0,i*128,1024,128); g.fillStyle = '#'+kinds[k].color.toString(16).padStart(6,'0'); g.fillRect(0,i*128+112,1024,16)
    g.font = "italic 800 92px 'Barlow Condensed','Arial Narrow',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff3dc'; g.fillText(kinds[k].names[0].toUpperCase(),512,i*128+60,960)
  }); map.needsUpdate = true }
  draw(); document.fonts?.load("italic 800 40px 'Barlow Condensed'").then(draw)
  return new T.MeshBasicMaterial({map,color:0xded8ce})
}
export function front(ctx,kind) {
  const color = kinds[kind].color
  const make = once('front '+kind,()=>{
    const b = new Batch()
    b.box(0,1.75,.05,6.2,3.5,.1,paint(0x2a2740,.05)); b.box(0,.25,.14,6,.5,.1,paint(color,.1))
    for (const s of [-1,1]) { b.box(s*1.9,1.55,.13,2.1,1.9,.06,{kind:'light',color:0xffd9a0,glow:1}); b.box(s*1.9,1.55,.17,.05,1.9,.04,dark); b.box(s*3.05,1.75,.14,.14,3.5,.14,paint(color,.1)); b.box(s*.62,1.2,.16,.1,2.4,.14,paint(color,.1)) }
    b.box(0,1.15,.11,1.14,2.3,.02,{kind:'light',color:0xffe6b8,glow:1.1})
    for (let i = 0; i < 10; i++) b.beam([-2.79+i*.62,2.72,.12],[-2.79+i*.62,2.32,1.25],.6,.04,paint(i%2 ? color : 0xfff3dc,.12))
    return still(b.build(ctx,{dynamic:true,shadow:false,name:'Shop front · '+kind},true))
  })
  const leaf = once('leaf',()=>{ const b = new Batch(); b.box(.54,1.15,0,1.08,2.28,.05,{kind:'light',color:0x9fc4d4,glow:.5}); for (const x of [.05,1.03]) b.box(x,1.15,0,.1,2.28,.07,dark); for (const y of [.08,2.24]) b.box(.54,y,0,1.08,.14,.07,dark); b.rod([.92,.95,.07],[.92,1.4,.07],.02,chrome,7); return still(b.build(ctx,{dynamic:true,shadow:false,name:'Shop door'},true)) })
  signs ??= board()
  const g = new T.Group(), body = make.clone(), swing = leaf.clone(), plane = new T.PlaneGeometry(6,.75), uv = plane.attributes.uv, n = order.indexOf(kind)
  for (let i = 0; i < uv.count; i++) uv.setY(i,1-(n+1-uv.getY(i))/order.length)
  const sign = new T.Mesh(plane,signs); sign.position.set(0,3.1,.16)
  body.visible = swing.visible = true; swing.position.set(-.54,0,.2)
  g.add(body,swing,sign); g.name = 'Shop'; g.traverse(o=>{ o.frustumCulled = false }); ctx.scene.add(g)
  return {group:g,open(k){ swing.rotation.y = -k*1.75 }}
}

// What is in the hero's hand, a slice less at every bite, and its box.
export function plate(ctx,id) {
  return once('food '+id,()=>{
    const g = new T.Group(), f = foods[id], settings = {dynamic:true,shadow:false}
    const bites = Array.from({length:SLICES},(_,i)=>{ const b = new Batch(); for (const s of slice(f,i)) b.box(s.x,s.y,s.z,s.w,s.h,s.d,paint(s.color,.12)); const m = b.build(ctx,{...settings,name:'Bite'},true); g.add(m); return m })
    const base = new Batch(), lid = new Batch(), card = paint(0xfff3dc,.15)
    for (const s of [-1,1]) { base.box(s*.12,.03,0,.006,.07,.22,card); base.box(0,.03,s*.11,.24,.07,.006,card) } base.box(0,-.006,0,.246,.008,.226,card)
    lid.box(0,.035,.113,.25,.008,.232,card); lid.box(0,.042,.113,.12,.006,.11,paint(0xf2683b,.2))
    const b = base.build(ctx,{...settings,name:'Box'},true), l = lid.build(ctx,{...settings,name:'Lid'},true)
    l.position.set(0,.035,-.113); g.add(b,l)
    ctx.scene.add(g); still(g); for (const m of g.children) m.visible = true
    return {group:g,bites,box:[b,l],lid:k=>{ l.rotation.x = -k*1.9 }}
  })
}
// A mouth that opens, for figures with no jaw of their own.
export const mouth = ctx => once('mouth',()=>{ const g = new T.Group()
  const lip = new T.Mesh(new T.SphereGeometry(1,16,10),new T.MeshBasicMaterial({color:0x3a1420})), tongue = new T.Mesh(new T.SphereGeometry(.62,12,8),new T.MeshBasicMaterial({color:0xc4505a}))
  tongue.position.set(0,-.42,.45); tongue.scale.set(1,.5,.6); g.add(lip,tongue); ctx.scene.add(g); return still(g) })
