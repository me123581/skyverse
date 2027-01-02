// What the car being driven wears that the traffic does without: number
// plates, door handles, exhausts that puff, an aerial and a glow under the brake lights.
import * as T from 'three'

export function trim(ctx,cars) {
  const root = new T.Group(), made = new Map(), flat = (color,o = {}) => new T.MeshBasicMaterial({color,...o})
  root.name = 'Driven car'; root.visible = false; root.userData.dynamic = true
  const chrome = flat(0xb9b6c2), dark = flat(0x1c1a2c), stop = flat(0x6a1a22), smoke = flat(0xcfc8d6,{transparent:true,opacity:.3,depthWrite:false})
  const plate = (() => {
    const c = document.createElement('canvas'), g = c.getContext('2d')
    c.width = 256; c.height = 80; g.fillStyle = '#f2b632'; g.fillRect(0,0,256,80); g.strokeStyle = '#20315f'; g.lineWidth = 8; g.strokeRect(5,5,246,70)
    g.fillStyle = '#20315f'; g.font = '800 52px "Barlow Condensed",sans-serif'; g.textAlign = 'center'; g.fillText('SKY·042',128,58)
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace
    return new T.MeshBasicMaterial({map,color:0xd6d0c6})
  })()
  ctx.scene.add(root)
  function dress(type) {
    if (made.has(type)) return made.get(type)
    const [w,h,d] = cars.size(type), g = new T.Group(), keep = m => { m.userData.dynamic = true; m.frustumCulled = false; g.add(m); return m }
    const box = (x,y,z,a,b,c,mat) => { const m = keep(new T.Mesh(new T.BoxGeometry(a,b,c),mat)); m.position.set(x,y,z); return m }
    for (const s of [-1,1]) {
      const p = keep(new T.Mesh(new T.PlaneGeometry(.52,.16),plate)); p.position.set(0,.5,s*(d/2+.03)); p.rotation.y = s > 0 ? 0 : Math.PI
      for (const z of [-.05,.95]) box(s*(w/2+.01),.9,z,.03,.035,.17,chrome)
      box(s*(w/2-.1),.3,0,.06,.05,d*.52,dark)
      const pipe = keep(new T.Mesh(new T.CylinderGeometry(.045,.05,.2,10,1,true),chrome)); pipe.rotation.x = Math.PI/2; pipe.position.set(s*w*.28,.3,d/2+.06)
    }
    box(w*.3,h+.16,d*.2,.012,.34,.012,dark)
    const glow = box(0,.72,d/2+.02,w*.72,.035,.03,stop)
    const puffs = Array.from({length:6},(_,i)=>{ const m = keep(new T.Mesh(new T.IcosahedronGeometry(.09,1),smoke)); m.userData.i = i; return m })
    made.set(type,g); g.userData = {glow,puffs,w,d,dynamic:true}
    root.add(g)
    return g
  }
  return {
    // `outside`: the whole car is in view, not only the road from its seat.
    place(c,outside,t) {
      root.visible = !!c
      if (!c) return
      for (const g of made.values()) g.visible = false
      const g = dress(c.type), {puffs,w,d} = g.userData
      g.visible = true
      for (const m of g.children) m.visible = outside
      root.position.set(c.x,c.y,c.z); root.rotation.y = c.yaw
      stop.color.setHex(c.stood || c.speed < -.2 || c.braking ? 0xff4a3c : 0x6a1a22)
      const v = Math.abs(c.speed)
      for (const m of puffs) {
        const k = (t*1.7+m.userData.i/6)%1
        m.position.set((m.userData.i%2 ? 1 : -1)*w*.28,.3+k*.28,d/2+.15+k*(.5+v*.05)); m.scale.setScalar(.35+k*1.5); m.visible = outside && v < 30 && k < .8
      }
    }
  }
}
