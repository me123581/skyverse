// Put a player's own design on a figure: garment colours, the drawing on the
// jacket's back, things to wear over it, or a rigged model of their own.
import * as T from 'three'
import { print } from '../player/print.js'
import { layers, depth } from '../player/layers.js'
import { JACKET, PRINT } from '../player/atelier.js'
import { fit } from './fit.js'
import { OwnSkeleton } from './own.js'

const {sin,cos,PI} = Math
export const extras = [['cape','Cape'],['scarf','Scarf'],['pack','Backpack']]

// How far back the figure reaches at each place, millimetres, bind space.
function backOf(geometry) {
  const p = geometry.getAttribute('position'), step = 20, rows = new Map()
  for (let i = 0; i < p.count; i++) {
    const k = Math.round(p.getX(i)*1000/step)+','+Math.round(p.getY(i)*1000/step), z = p.getZ(i)*1000
    if (z < (rows.get(k) ?? 0)) rows.set(k,z)
  }
  return (x,y) => {
    let z = -70
    for (let a=-2;a<=2;a++) for (let b=-2;b<=2;b++) z = Math.min(z,rows.get((Math.round(x/step)+a)+','+(Math.round(y/step)+b)) ?? 0)
    return z
  }
}

function sheet() {
  const position=[],uv=[],pigment=[],brush=[],skinIndex=[],skinWeight=[],indices=[]
  return {position,uv,pigment,brush,skinIndex,skinWeight,indices,
    // `at(u,v)` gives {p:[x,y,z] in mm, w:[[bone,weight]...], c:[r,g,b], sway}.
    panel(cols,rows,at,index) {
      const first = position.length/3
      for (let j=0;j<=rows;j++) for (let i=0;i<=cols;i++) {
        const {p,w,c,sway=0} = at(i/cols,j/rows)
        position.push(...p.map(v=>v*.001)); uv.push(i/cols,j/rows); pigment.push(...c,JACKET)
        brush.push(sway,3*i/cols,0,0)
        for (let k=0;k<4;k++) { skinIndex.push(w[k] ? index[w[k][0]] : 0); skinWeight.push(w[k]?.[1] ?? 0) }
        if (i<cols && j<rows) { const a=first+j*(cols+1)+i, b=a+1, d=a+cols+1; indices.push(a,b,d,b,d+1,d) }
      }
    }}
}
function geometryOf(s) {
  const g = new T.BufferGeometry(), f = (k,n) => g.setAttribute(k,new T.Float32BufferAttribute(s[k],n))
  f('position',3); f('uv',2); f('pigment',4); f('brush',4); f('skinWeight',4)
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(s.skinIndex,4))
  g.setIndex(s.indices)
  if (s.normal) f('normal',3)
  else g.computeVertexNormals()
  g.setAttribute('occlusion',new T.Float32BufferAttribute(new Float32Array(s.position.length/3),1))
  return g
}
const rgb = hex => [hex>>16,hex>>8&255,hex&255].map(v=>v/255)
const white = new T.Color(1,1,1)
const dim = (c,k) => c.map(v=>v*k)

const makers = {
  cape(s,index,back,colour) {
    const c = rgb(colour)
    s.panel(28,34,(u,v)=>{
      const y = 1400-790*v, half = 150+130*v, x = (2*u-1)*half
      const fold = 14*v*sin(u*PI*9)
      const z = Math.min(back(x*.8,Math.max(y,930)),-90-45*v)-16-55*v*v+fold+50*(2*u-1)**2*(1-v)
      const low = Math.max(0,(v-.25)/.75)
      return {p:[x,y,z],c:dim(c,.86+.14*sin(u*PI*9)-(v>.97 ? .25 : 0)),sway:52*v*v,w:[['spine_03',1-low],['spine_01',low*.45],['hip',low*.55]]}
    },index)
  },
  scarf(s,index,back,colour) {
    const c = rgb(colour), w = [['neck',.45],['spine_03',.55]]
    s.panel(36,12,(u,v)=>{
      const a = u*2*PI, b = v*2*PI, r = 92+25*cos(b)+4*sin(5*a)
      return {p:[r*sin(a),1468+34*sin(b)+12*cos(a+PI),8+r*.95*cos(a)],w,c:dim(c,.88+.12*sin(9*a+b))}
    },index)
    for (const side of [-1,1]) s.panel(5,20,(u,v)=>{
      const x = side*42+(u-.5)*62, y = 1455-430*v
      return {p:[x+side*22*v,y,back(x,Math.max(y,1050))-22-30*v],sway:46*v*v,c:dim(c,v>.93 ? .6 : Math.floor(v*9)%2 ? .8 : 1),w:[['spine_03',1-.6*v],['spine_01',.6*v]]}
    },index)
  },
  pack(s,index,back,colour) {
    const c = rgb(colour), w = [['spine_02',.5],['spine_03',.5]], deep = Math.min(back(0,1200),back(90,1250),back(-90,1250))
    const soft = (t,e) => Math.sign(t)*Math.abs(t)**e
    const block = (cx,cy,cz,rx,ry,rz,tone) => s.panel(28,18,(u,v)=>{
      const a = u*2*PI, b = PI*(v-.5)
      return {p:[cx+rx*soft(cos(b),.35)*soft(sin(a),.45),cy+ry*soft(sin(b),.4),cz+rz*soft(cos(b),.35)*soft(cos(a),.45)],w,c:dim(c,tone)}
    },index)
    block(0,1205,deep-52,138,185,62,1)
    block(0,1130,deep-112,104,82,26,.78)
    block(0,1345,deep-60,120,26,66,.6)
  }
}

// One picture holding every texture of a brought model, side by side.
function atlas(groups) {
  const materials = [...new Set(groups.map(g=>g.material))]
  const n = Math.ceil(Math.sqrt(materials.length)), side = 2048, cell = Math.floor(side/n)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = side
  const g = canvas.getContext('2d')
  const places = new Map(materials.map((m,i)=>{
    const x = i%n*cell, y = Math.floor(i/n)*cell
    // A model that glows by its picture, as unlit ones do, has its colours there.
    const dark = m?.color && !m.map && m.color.r+m.color.g+m.color.b < .03, glow = dark ? m.emissiveMap : null
    const tone = glow ? m.emissive : dark && m.emissive && m.emissive.r+m.emissive.g+m.emissive.b > .1 ? m.emissive : m?.color
    const image = (m?.map ?? glow)?.image
    // Painted at its corners alone: the picture stays clear, and they show.
    const place = [x/side,y/side,!image && !!m?.vertexColors,null]
    if (place[2]) return [m,place]
    const hex = tone ? tone.getHexString(T.SRGBColorSpace) : 'bbbbbb'
    g.fillStyle = '#'+hex
    g.fillRect(x,y,cell,cell)
    if (image) {
      // Where a see-through material is clear, for what not to draw.
      if (m.transparent || m.alphaTest > 0) {
        const small = document.createElement('canvas'), k = small.width = small.height = 256
        const pen = small.getContext('2d',{willReadFrequently:true})
        pen.drawImage(image,0,0,k,k)
        const data = pen.getImageData(0,0,k,k).data
        place[3] = (u,v) => data[4*(Math.min(k-1,Math.floor((v-Math.floor(v))*k))*k+Math.min(k-1,Math.floor((u-Math.floor(u))*k)))+3]/255
      }
      g.globalCompositeOperation = 'multiply'
      g.drawImage(image,x,y,cell,cell)
      g.globalCompositeOperation = 'source-over'
    }
    return [m,place]
  }))
  const texture = new T.CanvasTexture(canvas)
  texture.flipY = false
  texture.anisotropy = 4
  return {texture,places,share:cell/side}
}

// The colour most of a model's upper body has, for its wings.
function chest(s,canvas) {
  const {width:w,height:h} = canvas, data = canvas.getContext('2d').getImageData(0,0,w,h).data, bins = new Map()
  for (let i = 0; i < s.position.length/3; i++) {
    const y = s.position[3*i+1]
    if (y < 1.02 || y > 1.42 || Math.abs(s.position[3*i]) > .24) continue
    const at = 4*(Math.min(h-1,Math.floor(s.uv[2*i+1]*h))*w+Math.min(w-1,Math.floor(s.uv[2*i]*w)))
    const key = (data[at]>>5)<<6|(data[at+1]>>5)<<3|data[at+2]>>5, b = bins.get(key) ?? [0,0,0,0]
    b[0]++; b[1] += data[at]; b[2] += data[at+1]; b[3] += data[at+2]
    bins.set(key,b)
  }
  const best = [...bins.values()].sort((a,b)=>b[0]-a[0])[0]
  return best ? Math.round(best[1]/best[0])<<16|Math.round(best[2]/best[0])<<8|Math.round(best[3]/best[0]) : null
}

// Check and fit a loaded glTF scene; throws, in plain words, when it cannot.
export function tailorModel(scene,parts) {
  const made = fit(scene,parts)
  const {texture,places,share} = atlas(made.groups)
  // Each triangle's own corner of the picture; vertices two materials share are split.
  const s = {position:[],normal:[],uv:[],pigment:[],brush:[],skinIndex:[],skinWeight:[],indices:[]}
  for (const {start,count,material} of made.groups) {
    // All but invisible as a whole: a shadow plate, a helper, a lens.
    if (material?.transparent && material.opacity < .12) continue
    const [ox,oy,corners,clear] = places.get(material), seen = new Map()
    const both = material?.side === T.DoubleSide
    for (let t = start; t+2 < start+count; t += 3) {
      const tri = [0,1,2].map(k=>made.indices[t+k])
      if (clear) {
        const at = (k,a,b,c) => a*made.uv[2*tri[0]+k]+b*made.uv[2*tri[1]+k]+c*made.uv[2*tri[2]+k]
        if ([[.34,.33,.33],[.8,.1,.1],[.1,.8,.1],[.1,.1,.8]].every(w=>clear(at(0,...w),at(1,...w)) < .3)) continue
      }
      const ids = []
      const mid = k => Math.floor((made.uv[2*tri[0]+k]+made.uv[2*tri[1]+k]+made.uv[2*tri[2]+k])/3+1e-6)
      const du = mid(0), dv = mid(1)
      for (const i of tri) {
        const key = i+':'+du+':'+dv
        let id = seen.get(key)
        if (id === undefined) {
          seen.set(key,id = s.position.length/3)
          for (const [k,size] of [['position',3],['normal',3],['skinIndex',4],['skinWeight',4]])
            for (let c = 0; c < size; c++) s[k].push(made[k][size*i+c])
          const pin = v => Math.min(.998,Math.max(.002,v))
          s.uv.push(ox+share*pin(made.uv[2*i]-du),oy+share*pin(made.uv[2*i+1]-dv))
          const own = corners && new T.Color(made.colour[3*i],made.colour[3*i+1],made.colour[3*i+2]).multiply(material.color ?? white).convertLinearToSRGB()
          s.pigment.push(...own ? [own.r,own.g,own.b] : [.35,.33,.4],PRINT)
          s.brush.push(0,0,0,0)
        }
        ids.push(id)
      }
      // One side only, as its maker has it: a comic outline is a dark shell
      // turned inside out, and drawn from both sides it hides the body.
      if (made.mirrored) ids.reverse()
      s.indices.push(...ids)
      if (both) s.indices.push(ids[2],ids[1],ids[0])
    }
  }
  return {geometry:geometryOf(s),texture,tint:chest(s,texture.image),strain:made.strain,seats:made.seats,low:made.low}
}

// Dress `player` in a design: {on, set, art, wear, colour}, and a model
// tailored above, or null. Called again whenever anything changes.
export function applyDesign(player,design,model = null) {
  const {actor,uniforms,index,bind} = player.parts
  const had = actor.userData.design ??= {meshes:[],drawn:false}
  for (const mesh of had.meshes) {
    mesh.removeFromParent()
    if (!mesh.userData.brought) mesh.geometry.dispose()
    if (mesh.material !== actor.material) { mesh.material.dispose(); mesh.customDepthMaterial.dispose() }
  }
  had.meshes = []
  had.skeleton?.dispose(); had.skeleton = null
  const add = (geometry,material,shade,brought = false) => {
    const mesh = new T.SkinnedMesh(geometry,material)
    mesh.name = 'Design'
    mesh.frustumCulled = false
    mesh.castShadow = true
    mesh.customDepthMaterial = shade
    mesh.userData.brought = brought
    mesh.bind(had.skeleton ?? actor.skeleton,new T.Matrix4())
    actor.parent.add(mesh)
    had.meshes.push(mesh)
  }
  const own = design?.on && model
  actor.visible = !own
  had.tint = own ? model.tint : null
  if (own) {
    had.skeleton = new OwnSkeleton(actor.skeleton,bind,index,model.seats,model.low)
    const u = {...uniforms,art:{value:model.texture}}
    const skin = layers(u)
    skin.side = T.FrontSide
    add(model.geometry,skin,depth(u),true)
  }
  const worn = design?.on ? extras.map(([id])=>id).filter(id=>design.wear?.includes(id)) : []
  if (worn.length) {
    const back = backOf(own ? model.geometry : actor.geometry)
    for (const id of worn) {
      const s = sheet()
      makers[id](s,index,back,design.colour ?? design.set.lining)
      add(geometryOf(s),actor.material,actor.customDepthMaterial)
    }
  }
  const art = design?.on ? design.art : null
  if (art || had.drawn) {
    const canvas = art || print().image, texture = uniforms.art.value
    const held = texture.image
    // The canvas is let go once it is on the card (render/release.js).
    held.width = held.height = 1024
    held.getContext('2d').drawImage(canvas,0,0,1024,1024)
    texture.needsUpdate = true
    had.drawn = !!art
  }
}
