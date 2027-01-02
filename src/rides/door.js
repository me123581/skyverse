// The doors of a bus and a taxi: the vehicle's own side, cut along the door's
// edges (cut.js), so the panel that opens is the one that was there, with the
// inside showing behind it. Measured in the body's frame: front towards +Z,
// the kerb at -X.
import { Matrix4, Vector3 } from 'three'
import { Batch } from '../world/batch.js'
import { outward } from './room.js'

const rubber = {kind:'iron',color:0x34364a}, chrome = {kind:'zinc',color:0xd8d3cc}
const hide = {kind:'cloth',color:0x7a4a38}, lining = {kind:'paint',color:0x45405a,glow:.05}
export const openings = {
  bus:[[-1.5,.34,4.34,-.8,2.72,4.84],[-1.5,.34,3.84,-.8,2.72,4.34]],
  taxi:[[-1.3,.34,-1.02,-.5,1.5,-.12]]
}
const made = new Map()
// The ticket in the hero's hand, and the reader's green light.
let read = null
export function pass(ctx) {
  if (!read) {
    const b = new Batch(); b.box(0,0,0,.16,.03,.16,{kind:'light',color:0x59e08a,glow:1.6})
    const c = new Batch(); c.box(0,0,0,.075,.13,.006,{kind:'paint',color:0xfff3dc,glow:.25}); c.box(0,.035,0,.077,.03,.008,{kind:'paint',color:0xf2683b})
    read = {lamp:b.build(ctx,{dynamic:true,shadow:false,name:'Ticket reader'},true),card:c.build(ctx,{dynamic:true,shadow:false,name:'Ticket'},true)}
    for (const m of Object.values(read)) { m.visible = false; m.matrixAutoUpdate = false; m.traverse(o=>{ o.frustumCulled = false; o.userData.noReflect = true }) }
  }
  const {lamp,card} = read
  return {
    light:lamp,
    lamp(at) { lamp.visible = !!at; if (at) { lamp.matrix.makeTranslation(at[0],at[2],at[1]); lamp.matrixWorldNeedsUpdate = true } },
    ticket(root,on) {
      const hand = on && root.getObjectByName('hand_r')
      card.visible = !!hand
      if (!hand) return
      card.matrix.makeRotationY(root.rotation.y).setPosition(hand.getWorldPosition(new Vector3()).add(new Vector3(0,-.02,.13).applyAxisAngle(new Vector3(0,1,0),root.rotation.y)))
      card.matrixWorldNeedsUpdate = true
    },
    hide() { lamp.visible = card.visible = false }
  }
}
function inner(ctx,kind) {
  const b = new Batch(), settings = {dynamic:true,shadow:false}
  // Each leaf's own inside, in the same frame as the panel it backs.
  if (kind === 'bus') {
    for (const y of [.42,1.18,2.6]) b.box(-1.1,y,0,.04,.09,.48,rubber)
    for (const z of [-.22,.22]) b.box(-1.1,1.5,z,.04,2.3,.05,rubber)
    b.box(-1.1,.8,0,.03,.7,.42,{kind:'paint',color:0x2f5f7c,glow:.05}); b.rod([-1.06,1.05,-.16],[-1.06,1.75,-.16],.016,chrome,7)
  } else {
    b.box(-.84,.62,-.57,.06,.52,.86,lining); b.box(-.82,.9,-.57,.07,.05,.86,hide); b.box(-.79,.72,-.4,.05,.05,.24,chrome)
  }
  return b.build(ctx,{...settings,name:'Door lining · '+kind},true)
}
export function door(ctx,kind,paint) {
  if (!made.has(kind)) {
    const parts = ctx.cars.parts(kind,openings[kind])
    const linings = kind === 'bus' ? [inner(ctx,kind),null] : [inner(ctx,kind)]
    if (kind === 'bus') { linings[1] = linings[0].clone(); linings[0].parent.add(linings[1]) }
    const b = new Batch(); b.box(0,0,0,.16,.03,.16,{kind:'light',color:0x59e08a,glow:1.6})
    const lamp = b.build(ctx,{dynamic:true,shadow:false,name:'Ticket reader'},true)
    const c = new Batch(); c.box(0,0,0,.075,.13,.006,{kind:'paint',color:0xfff3dc,glow:.25}); c.box(0,.035,0,.077,.03,.008,{kind:'paint',color:0xf2683b})
    const card = c.build(ctx,{dynamic:true,shadow:false,name:'Ticket'},true)
    for (const m of [...linings,lamp,card]) { m.visible = false; m.matrixAutoUpdate = false; m.traverse(o=>{ o.frustumCulled = false; o.userData.noReflect = true }) }
    made.set(kind,{parts,linings,lamp,card})
  }
  const {parts,linings,lamp,card} = made.get(kind), pose = new Matrix4(), leaf = new Matrix4(), part = new Matrix4(), step = new Matrix4()
  let ok = false
  return {
    // `outside`: the whole body is drawn too, not only the inside of the door.
    place(p,open,outside,travel,brake) {
      pose.set(p.dz,0,p.dx,p.x, 0,1,0,p.y, -p.dx,0,p.dz,p.z, 0,0,0,1)
      parts.place(0,pose,outside,paint,travel,brake)
      linings.forEach((m,i)=>{
        if (kind === 'bus') leaf.makeTranslation(-.07*Math.min(1,open*4),0,(i ? -1 : 1)*.47*open)
        else leaf.makeTranslation(-.93,0,-.12).multiply(part.makeRotationY(1.15*open)).multiply(step.makeTranslation(.93,0,.12))
        part.multiplyMatrices(pose,leaf)
        parts.place(i+1,part,outside,paint,travel,brake)
        if (kind === 'bus') part.multiply(step.makeTranslation(0,0,i ? 4.09 : 4.59))
        m.visible = true; m.matrix.copy(part); m.matrixWorldNeedsUpdate = true
      })
      const [x,z] = outward(p,.3,-3.62)
      lamp.visible = ok && kind === 'bus'
      lamp.matrix.makeRotationY(p.yaw).setPosition(x,p.y+.78+1.06,z); lamp.matrixWorldNeedsUpdate = true
    },
    ok(v) { ok = v },
    // The ticket, in the hero's right hand while it is held out.
    ticket(root,on) {
      const hand = on && root.getObjectByName('hand_r')
      card.visible = !!hand
      if (!hand) return
      card.matrix.makeRotationY(root.rotation.y).setPosition(hand.getWorldPosition(new Vector3()).add(new Vector3(0,-.02,.13).applyAxisAngle(new Vector3(0,1,0),root.rotation.y)))
      card.matrixWorldNeedsUpdate = true
    },
    hide() { for (const m of [...linings,lamp,card]) m.visible = false; parts.hide() }
  }
}
