// Cloudtop Fair as it is drawn: a park on a floating deck high over the city.
import * as T from 'three'
import { Batch } from '../world/batch.js'
import { track, heading, wheel, WIDE, boards } from './rules.js'
const paint = (color,glow = .06) => ({kind:'paint',color,glow}), light = (color,glow = 1.3) => ({kind:'light',color,glow})
const cream = 0xfff3dc, plum = 0x5a3f7d, teal = 0x2f9c95, coral = 0xe8674f, gold = 0xf2b84b, dark = {kind:'iron',color:0x34364a}, wood = {kind:'wood',color:0x8a5a38}
export const park = {x0:-17,x1:17,z0:-22,z1:14,top:30,pace:1.9,block:[[-3.4,-20.5,3.4,-14.6],[-17,-9,-11,1],[12.2,-6,17,-2],[-4.6,-5.4,4.6,3.4],[10.5,3,17,8]]}
const made = new Map(), once = (k,f)=>{ if (!made.has(k)) made.set(k,f()); return made.get(k) }
const still = m => { m.traverse(o=>{ o.frustumCulled = false; o.userData.noReflect = true }); return m }
const build = (ctx,b,name) => still(b.build(ctx,{dynamic:true,shadow:false,name},true))
function stripes(b,x,y,z,w,d,colors,n = 8) { for (let i = 0; i < n; i++) b.box(x-w/2+(i+.5)*w/n,y,z,w/n,.1,d,paint(colors[i%colors.length])) }
function tree(b,x,z,c) { b.rod([x,0,z],[x,1.5,z],.12,wood,7); for (const [y,r] of [[1.3,1],[2,.78],[2.6,.5]]) b.rod([x,y,z],[x,y+.75,z],r,{kind:'leaf',color:c},9,r*.45) }
export const ground = ctx => once('ground',()=>{
  const b = new Batch()
  // The deck, in a chequer of warm stone, and its rim.
  for (let x = -17; x < 17; x += 2) for (let z = -22; z < 14; z += 2) b.box(x+1,-.06,z+1,1.98,.12,1.98,{kind:'stone',color:((x+z)/2|0)%2 ? 0xe7cfa8 : 0xd9b98d})
  b.box(0,-.7,-4,35,1.2,37,paint(plum))
  for (const [x,z,w,d] of [[0,-22.1,34.4,.2],[-17.1,-4,.2,36],[17.1,-4,.2,36],[-9.8,14.1,14.8,.2],[9.8,14.1,14.8,.2]]) { b.box(x,.5,z,w,.08,d,paint(gold)); b.box(x,1,z,w,.1,d,paint(cream)); const n = Math.round(Math.max(w,d)/1.5); for (let i = 0; i <= n; i++) b.box(x+(w > d ? -w/2+i*w/n : 0),.5,z+(d > w ? -d/2+i*d/n : 0),.1,1,.1,paint(cream)) }
  // The way in: an arch of lamps.
  for (const s of [-1,1]) b.box(s*2.3,2,13.6,.5,4,.5,paint(coral))
  b.box(0,4.3,13.6,5.6,.7,.5,paint(plum)); for (let i = 0; i < 9; i++) b.box(-2.4+i*.6,4.75,13.6,.16,.16,.16,light(i%2 ? 0xffe2b0 : 0x8fe0c8))
  // The track, laid in short planks with painted edges.
  const N = 220
  for (let i = 0; i < N; i++) { const a = i/N*2*Math.PI, [x,z] = track(a), yaw = heading(a); b.push(x,0,z,yaw); b.box(0,-.2,0,WIDE*2+1.6,.3,1.5,paint(i < 2 ? cream : 0x46425f,.03)); for (const s of [-1,1]) b.box(s*(WIDE+.75),.16,0,.36,.44,1.4,paint(i%4 < 2 ? coral : cream)); if (i%11 === 0) { const s = i%22 ? 1 : -1; b.rod([s*(WIDE+1.1),0,0],[s*(WIDE+1.1),3.4,0],.07,dark,6); b.box(s*(WIDE+1.1),3.5,0,.34,.3,.34,light(0xffe2b0)) } b.pop() }
  { const [x,z] = track(0); b.push(x,0,z,heading(0)); for (const s of [-1,1]) b.box(s*(WIDE+.9),2.4,0,.3,4.8,.3,paint(gold)); b.box(0,4.9,0,WIDE*2+2.2,.9,.3,paint(cream)); for (let i = 0; i < 12; i++) for (const r of [0,1]) b.box(-3.85+i*.7,-.03,r*.6-.3,.68,.02,.58,paint((i+r)%2 ? 0x2a2740 : cream)); b.pop() }
  // Clouds under and round about.
  for (let i = 0; i < 70; i++) { const a = i*2.4, r = 20+(i*37%50), s = 2.5+i%5; b.rod([Math.sin(a)*r,-7-i%4,-4+Math.cos(a)*r],[Math.sin(a)*r,-7-i%4+s*.55,-4+Math.cos(a)*r],s*1.5,paint(0xfff6ec,.35),9,s*.8) }
  // The carousel in the middle stands on this.
  b.rod([0,0,-1],[0,.35,-1],4.3,paint(plum),24); b.rod([0,.35,-1],[0,4.4,-1],.55,paint(gold),12)
  // The rope gallery: a deep stall of rails.
  b.box(-16.8,2.6,-4,.2,5.2,9.6,paint(plum)); for (const z of [-8.8,.8]) b.box(-14,2.6,z,5.8,5.2,.2,paint(coral)); stripes(b,-14,5.3,-4,6,10,[cream,teal])
  for (let i = 0; i < 3; i++) b.box(-16.35,.8+i*1.15,-4,.08,.06,8.8,paint(cream)); b.box(-11.2,.5,-4,.5,1,9,paint(teal)); b.box(-11.2,1.04,-4,.7,.08,9.2,wood)
  // The hammer tower.
  b.box(14.6,4.2,-4,1.2,8.4,.4,paint(cream)); for (let i = 0; i < 10; i++) b.box(14.6,.9+i*.75,-3.78,1,.56,.04,paint([teal,0x6fb36a,gold,0xee9445,coral][i/2|0])); b.rod([14.6,8.7,-4.1],[14.6,8.7,-3.7],.6,paint(gold,.5),16); b.rod([13.6,0,-3],[13.6,.3,-3],.55,paint(coral),14)
  // Wheel legs.
  for (const s of [-1,1]) for (const u of [-1,1]) b.beam([u*4.6,0,wheel.z+s*1.6],[0,wheel.y,wheel.z+s*1.1],.4,.4,paint(cream))
  // Food stall, lamps, trees, strings of flags.
  b.box(13.8,.55,5.5,.9,1.1,4.6,paint(coral)); b.box(16.4,1.6,5.5,.3,3.2,5,paint(cream)); stripes(b,14.6,3.2,5.5,4.6,5,[coral,cream]); for (const z of [3.1,7.9]) b.rod([12.4,0,z],[12.4,3.2,z],.07,dark,6)
  for (const [x,z] of [[-8,11],[8,11],[-15.5,11.5],[15.5,11.5],[-8,-12],[8,-12],[-15.5,-19.5],[15.5,-19.5],[15.5,-11]]) tree(b,x,z,z < 0 ? 0x4e9a62 : 0x6fb36a)
  for (const x of [-6.6,6.6]) for (const z of [8,-9]) { b.rod([x,0,z],[x,4.2,z],.08,dark,7); b.box(x,4.35,z,.44,.4,.44,light(0xffe2b0)) }
  for (const z of [8,-9]) for (let i = 0; i < 22; i++) { const k = i/21, x = -6.6+k*13.2; b.box(x,4.1-Math.sin(k*Math.PI)*.9,z,.34,.3,.03,paint([coral,gold,teal,cream][i%4],.3)) }
  for (const [x,z] of [[-9.5,7.5],[-5,10.5],[5,10.5]]) { b.box(x,.45,z,1.8,.08,.5,wood); for (const s of [-.7,.7]) b.box(x+s,.22,z,.08,.44,.44,dark) }
  const g = new T.Group(); g.add(build(ctx,b,'Cloudtop Fair')); g.visible = false; ctx.scene.add(g); return g
})
function kartOf(ctx,color,faint) {
  const b = new Batch(), body = paint(color)
  b.box(0,.28,0,1.1,.26,1.9,body); b.box(0,.42,-.72,.8,.2,.5,body); b.box(0,.5,.72,1,.6,.24,body); b.box(0,.3,-1.02,1.3,.16,.14,paint(cream)); b.box(0,.86,.84,1.2,.07,.3,paint(gold))
  for (const x of [-.62,.62]) for (const z of [-.62,.62]) b.rod([x-.11,.24,z],[x+.11,.24,z],.24,dark,12)
  b.rod([0,.5,-.5],[0,.78,-.3],.03,dark,6); b.rod([0,.76,-.33],[0,.8,-.3],.17,dark,12); for (const x of [-.34,.34]) b.box(x,.4,-.98,.18,.12,.04,light(0xffe9b0))
  const m = build(ctx,b,'Kart')
  if (faint) m.traverse(o=>{ if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .45; o.material.depthWrite = false } })
  return m
}
// Everything that moves, in the park's own frame.
export const moving = ctx => once('moving',()=>{
  const g = new T.Group(), ring = new Batch(), N = wheel.cars
  for (const s of [-1,1]) for (let i = 0; i < 40; i++) { const a = i/40*2*Math.PI, c = (i+1)/40*2*Math.PI; ring.beam([Math.sin(a)*wheel.r,Math.cos(a)*wheel.r,s*.9],[Math.sin(c)*wheel.r,Math.cos(c)*wheel.r,s*.9],.16,.16,paint(coral)); if (i%2) ring.box(Math.sin(a)*wheel.r,Math.cos(a)*wheel.r,s*1.02,.2,.2,.08,light(i%4 === 1 ? 0xffe2b0 : 0x8fe0c8)) }
  for (let i = 0; i < N; i++) { const a = i/N*2*Math.PI, x = Math.sin(a)*wheel.r, y = Math.cos(a)*wheel.r; for (const s of [-1,1]) ring.rod([0,0,s*.9],[x,y,s*.9],.06,paint(cream),6); ring.rod([x,y,-.9],[x,y,.9],.06,dark,6) }
  ring.rod([0,0,-1.3],[0,0,1.3],.5,paint(gold),16)
  const spin = build(ctx,ring,'Wheel'); spin.position.set(wheel.x,wheel.y,wheel.z); g.add(spin)
  const cars = Array.from({length:N},(_,i)=>{ const b = new Batch(), c = paint([teal,coral,gold,plum,0x6fb36a][i%5]); b.box(0,-1.95,0,1.7,.1,1.5,c); for (const s of [-1,1]) { b.box(s*.83,-1.6,0,.07,.65,1.5,c); b.box(0,-1.6,s*.73,1.7,.65,.07,c); for (const u of [-1,1]) b.rod([s*.8,-1.3,u*.7],[s*.8,-.3,u*.7],.03,dark,5) } b.box(0,-1.5,.45,1.5,.1,.45,wood); b.rod([0,-.3,0],[0,.12,0],1.25,paint(cream),12,.15); const m = build(ctx,b,'Gondola'); g.add(m); return m })
  const top = new Batch(); top.rod([0,4.2,0],[0,5.7,0],4.6,paint(coral),20,.3); for (let i = 0; i < 20; i++) { const a = i/20*2*Math.PI; top.box(Math.sin(a)*4.4,4.05,Math.cos(a)*4.4,.34,.34,.34,light(i%2 ? 0xffe2b0 : 0xf7a6b8)) }
  // Round and round go paper boats and moons, not horses.
  for (let i = 0; i < 8; i++) { const a = i/8*2*Math.PI, x = Math.sin(a)*3.2, z = Math.cos(a)*3.2; top.rod([x,.4,z],[x,4.2,z],.04,paint(gold),6); top.push(x,0,z,a+Math.PI/2); if (i%2) { top.box(0,1,0,.6,.4,1.5,paint(teal)); top.beam([0,1.25,-.1],[0,2.1,.1],.05,.7,paint(cream)) } else for (let j = 0; j < 7; j++) { const q = -1.3+j*.43; top.box(0,1.35-Math.cos(q)*.6,Math.sin(q)*.75,.4,.34*Math.cos(q*.8)+.08,.34,paint(gold)) } top.pop() }
  const round = build(ctx,top,'Carousel'); round.position.set(0,0,-1); g.add(round)
  const plates = boards().map(b=>{ const q = new Batch(); for (const [r,c,x] of [[.44,b.gold ? gold : coral,0],[.3,cream,.03],[.16,b.gold ? coral : teal,.06]]) q.rod([x-.03,0,0],[x+.03,0,0],r,paint(c,.25),18); const m = build(ctx,q,'Board'); g.add(m); return m })
  const pb = new Batch(); pb.box(0,0,0,.8,.24,.16,light(0xff7a5c,.9)); const puck = build(ctx,pb,'Puck'); puck.position.set(14.6,.7,-3.7); g.add(puck)
  const hb = new Batch(); hb.rod([0,0,0],[0,.95,0],.035,wood,7); hb.rod([-.24,1,0],[.24,1,0],.15,paint(teal),12); const hammer = build(ctx,hb,'Hammer'); g.add(hammer)
  const mine = kartOf(ctx,coral), other = kartOf(ctx,teal,true); g.add(mine,other)
  const line = new T.Mesh(new T.CylinderGeometry(.018,.018,1,5),new T.MeshBasicMaterial({color:0xfff6ec})); line.frustumCulled = false; line.visible = false; g.add(line)
  g.visible = false; ctx.scene.add(g)
  return {group:g,spin,cars,round,plates,puck,hammer,mine,other,line}
})
