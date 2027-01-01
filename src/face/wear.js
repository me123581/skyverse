// A scanned face on a hero: fitted to the head they have, its edge laid on
// their own skin, which takes the colour of the face. What it hides is set
// back, and all of it is put right again when the face comes off.
import * as T from 'three'
import { layers, depth } from '../player/layers.js'
import { FACE, HAND, COIL } from '../player/atelier.js'
import { triangles, places } from './mesh.js'
import { COUNT, rim } from './build.js'
import { cuts, grow, own } from './hair.js'

// The middle of the head, millimetres in bind space, and the line of the eyes.
const C = [0,1600,5], EYES = 1615
const COLS = 72, ROWS = 48

// How far out a surface is in each direction from the middle of the head, by
// the widest crossing; 0 where it is not.
export function radial(position,index) {
  const table = new Float32Array(COLS*(ROWS+1))
  const way = (i,j) => { const a = (i/COLS*2-1)*Math.PI, e = (j/ROWS-.5)*Math.PI; return [Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)] }
  for (let t = 0; t < index.length; t += 3) {
    const [A,B,D] = [0,1,2].map(k=>{ const i = 3*index[t+k]; return [position[i]-C[0],position[i+1]-C[1],position[i+2]-C[2]] })
    const u = B.map((v,k)=>v-A[k]), v = D.map((w,k)=>w-A[k]), n = [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
    const away = n[0]*A[0]+n[1]*A[1]+n[2]*A[2]
    // Only the directions this triangle can cover.
    const es = [A,B,D].map(p=>Math.asin(p[1]/(Math.hypot(...p) || 1))), as = [A,B,D].map(p=>Math.atan2(p[0],p[2]))
    const low = Math.max(0,Math.floor((Math.min(...es)/Math.PI+.5)*ROWS)-1), high = Math.min(ROWS,Math.ceil((Math.max(...es)/Math.PI+.5)*ROWS)+1)
    const wide = Math.max(...as)-Math.min(...as) > 2.5, first = wide ? 0 : Math.floor((Math.min(...as)/Math.PI+1)/2*COLS), last = wide ? COLS-1 : Math.ceil((Math.max(...as)/Math.PI+1)/2*COLS)
    for (let j = low; j <= high; j++) for (let i = first; i <= last; i++) {
      const d = way(i,j), f = n[0]*d[0]+n[1]*d[1]+n[2]*d[2]
      if (Math.abs(f) < 1e-9) continue
      const r = away/f
      if (r <= 0) continue
      const p = d.map((w,k)=>w*r-A[k]), uu = u[0]*u[0]+u[1]*u[1]+u[2]*u[2], vv = v[0]*v[0]+v[1]*v[1]+v[2]*v[2], uv = u[0]*v[0]+u[1]*v[1]+u[2]*v[2]
      const pu = p[0]*u[0]+p[1]*u[1]+p[2]*u[2], pv = p[0]*v[0]+p[1]*v[1]+p[2]*v[2], q = uu*vv-uv*uv
      const s = (pu*vv-pv*uv)/q, w = (pv*uu-pu*uv)/q
      if (s < -.001 || w < -.001 || s+w > 1.002) continue
      const at = j*COLS+(i%COLS+COLS)%COLS
      if (r > table[at]) table[at] = r
    }
  }
  return (x,y,z) => {
    const l = Math.hypot(x,y,z) || 1, a = (Math.atan2(x,z)/Math.PI+1)/2*COLS, e = (Math.asin(Math.max(-1,Math.min(1,y/l)))/Math.PI+.5)*ROWS
    const i = Math.floor(a), j = Math.min(ROWS-1,Math.floor(e)), u = a-i, v = e-j
    let sum = 0, weight = 0
    for (const [di,dj,w] of [[0,0,(1-u)*(1-v)],[1,0,u*(1-v)],[0,1,(1-u)*v],[1,1,u*v]]) { const r = table[(j+dj)*COLS+(i+di)%COLS]; if (r) { sum += w*r; weight += w } }
    return weight > .35 ? sum/weight : 0
  }
}

// The scan, sized and bent so its edge lies on the head. Millimetres.
export function fitted(points,head) {
  const place = (i,k,z) => [points[3*i]*k-C[0],EYES-C[1]+points[3*i+1]*k,points[3*i+2]*k+z-C[2]]
  let best = [1,90], least = Infinity
  for (let k = .84; k <= 1.06; k += .02) for (let z = 50; z <= 130; z += 2) {
    let sum = 9*((k-.96)/.1)**2, n = 0
    for (const i of rim.edge) { const p = place(i,k,z), r = head(...p); if (r) { sum += Math.min(900,(Math.hypot(...p)-r)**2)/rim.edge.length; n++ } }
    if (n > 24 && sum < least) { least = sum; best = [k,z] }
  }
  const out = new Float32Array(3*COUNT), bend = new Float32Array(3*COUNT)
  for (let i = 0; i < COUNT; i++) out.set(place(i,...best),3*i)
  for (const i of rim.edge) {
    const p = [out[3*i],out[3*i+1],out[3*i+2]], l = Math.hypot(...p), r = head(...p)
    if (r) for (let c = 0; c < 3; c++) bend[3*i+c] = p[c]/l*(r+.2)-p[c]
  }
  // The edge's shift fades towards the middle, where the face is its own.
  for (let pass = 0; pass < 160; pass++) for (let i = 0; i < COUNT; i++) {
    if (!rim.depth[i]) continue
    for (let c = 0; c < 3; c++) { let s = 0; for (const j of rim.near[i]) s += bend[3*j+c]; bend[3*i+c] = .93*s/rim.near[i].length }
  }
  for (let i = 0; i < out.length; i++) out[i] += bend[i]+C[i%3]
  return out
}

// Skin lit as the hero's own is, its colour taken from the picture.
function skinOf(uniforms) {
  const m = layers(uniforms), own = 'if(kind==FACE && rest.z>53.) c=portrait(c,mark,lamp,sky);', at = 'bool skin=kind==FACE||kind==HAND;'
  if (!m.fragmentShader.includes(at) || !m.fragmentShader.includes(own)) throw new Error('The skin has changed')
  // None of the painted features of the game's own heroes.
  m.fragmentShader = m.fragmentShader.replace(at,'dye=texture2D(art,tex).rgb; '+at).replace(own,'')
  return m
}

// A picture to draw with, a little lighter or darker if asked.
export async function picture(scan,light = 0) {
  const image = new Image()
  image.src = scan.texture
  await image.decode()
  if (image.naturalWidth > 2048 || image.naturalHeight > 2048) throw new Error('That face is too large.')
  const c = document.createElement('canvas'), k = 2**light
  c.width = image.naturalWidth; c.height = image.naturalHeight
  const g = c.getContext('2d')
  g.drawImage(image,0,0)
  if (light) {
    const all = g.getImageData(0,0,c.width,c.height), d = all.data
    for (let i = 0; i < d.length; i++) if (i%4 !== 3) d[i] = 255*(1-(1-d[i]/255)**k)
    g.putImageData(all,0,0)
  }
  return {canvas:c,skin:scan.skin.map(v=>light ? 255*(1-(1-v/255)**k) : v)}
}

// Hair grown on the head, joined to it, in the same cloth as every hero's.
function hairOn(actor,uniforms,cut,mm,skins,cover,face,g) {
  const scalp = radial(mm,skins), W = 72, H = 36, far = new Float32Array(W*H), at = (a,e) => Math.min(H-1,Math.max(0,e))*W+(a%W+W)%W
  for (let e = 0; e < H; e++) for (let a = 0; a < W; a++) {
    const t = ((a+.5)/W*2-1)*Math.PI, p = ((e+.5)/H-.5)*Math.PI, d = [Math.sin(t)*Math.cos(p),Math.sin(p),Math.cos(t)*Math.cos(p)]
    far[at(a,e)] = Math.max(scalp(...d),d[2] > -.2 ? cover(...d) : 0) || 80
  }
  // Rounded, and clear of every bump.
  const ring = [-1,0,1].flatMap(y=>[-1,0,1].map(x=>[x,y])), over = f => (_,k) => f(ring.map(([x,y])=>[k%W+x,Math.floor(k/W)+y]))
  const wide = far.map(over(n=>.5*Math.max(...n.map(p=>far[at(...p)]))+.5*n.reduce((s,p)=>s+far[at(...p)],0)/9)), shell = wide.map(over(n=>n.reduce((s,p)=>s+wide[at(...p)],0)/9))
  const radius = (x,y,z) => {
    const l = Math.hypot(x,y,z) || 1, a = (Math.atan2(x,z)/Math.PI+1)/2*W-.5, e = Math.max(0,Math.min(H-1,(Math.asin(Math.max(-1,Math.min(1,y/l)))/Math.PI+.5)*H-.5)), i = Math.floor(a), j = Math.min(H-2,Math.floor(e)), u = a-i, v = e-j
    return (shell[at(i,j)]*(1-u)+shell[at(i+1,j)]*u)*(1-v)+(shell[at(i,j+1)]*(1-u)+shell[at(i+1,j+1)]*u)*v
  }
  const made = grow(cut,radius,C,face.tune), n = made.position.length/3, bone = actor.skeleton.bones.findIndex(b=>b.name === 'head')
  const colour = face.hair == null ? face.grown?.rgb ?? [58,36,24] : [face.hair>>16,face.hair>>8&255,face.hair&255]
  const q = new T.BufferGeometry(), f = (name,data,size) => q.setAttribute(name,new T.Float32BufferAttribute(data,size))
  f('position',made.position.map(v=>v/1000),3); f('uv',new Float32Array(2*n),2); f('brush',made.brush,4); f('occlusion',new Float32Array(n),1)
  f('pigment',made.tint.flatMap(t=>[...colour.map(v=>Math.min(1,v/255*t)),COIL]),4)
  f('skinWeight',Array.from({length:4*n},(_,i)=>i%4 ? 0 : 1),4)
  q.setAttribute('skinIndex',new T.Uint16BufferAttribute(Array.from({length:4*n},(_,i)=>i%4 ? 0 : bone),4))
  q.setIndex(made.index); q.computeVertexNormals()
  const mesh = new T.SkinnedMesh(q,layers(uniforms))
  mesh.name = 'Hair'; mesh.frustumCulled = false; mesh.castShadow = true; mesh.visible = actor.visible
  mesh.customDepthMaterial = depth(uniforms)
  mesh.bind(actor.skeleton,new T.Matrix4())
  actor.parent.add(mesh)
  return mesh
}

// Put `face` on `player`, or take it off (null): {points, canvas, skin, hair,
// bald}. `hair` is a colour, or null for the hero's own.
export function wearFace(player,face) {
  const {actor,uniforms} = player.parts, g = actor.geometry
  const position = g.getAttribute('position'), pigment = g.getAttribute('pigment')
  const had = actor.userData.face
  if (had) {
    for (const [i,...p] of had.moved) position.setXYZ(i,...p)
    had.at.forEach((i,k)=>{ pigment.array.set(had.dyes[k],4*i) })
    had.mesh.removeFromParent(); had.mesh.geometry.dispose(); had.mesh.material.uniforms.art.value.dispose(); had.mesh.material.dispose(); had.mesh.customDepthMaterial.dispose()
    for (const m of had.more) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); m.customDepthMaterial.dispose() }
    uniforms.scanned.value = 0
    actor.userData.face = null
    position.needsUpdate = pigment.needsUpdate = true
  }
  if (!face) return
  const kind = i => Math.round(pigment.array[4*i+3]), mm = Float32Array.from(position.array,v=>v*1000)
  const skins = [], index = g.index.array
  for (let t = 0; t < index.length; t += 3) if (kind(index[t]) === FACE && mm[3*index[t]+1] > 1480) skins.push(index[t],index[t+1],index[t+2])
  const shape = fitted(face.points,radial(mm,skins)), cover = radial(shape,triangles)
  // What it is joined to: the weights of the nearest skin of the head.
  const near = [...new Set(skins)], si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight')
  const made = new T.BufferGeometry(), skinIndex = [], skinWeight = [], dye = [], brush = [], shade = [], lean = []
  const pocket = g.getAttribute('occlusion'), normal = g.getAttribute('normal')
  for (let i = 0; i < COUNT; i++) {
    let best = near[0], least = Infinity
    for (const j of near) { const d = (mm[3*j]-shape[3*i])**2+(mm[3*j+1]-shape[3*i+1])**2+(mm[3*j+2]-shape[3*i+2])**2; if (d < least) { least = d; best = j } }
    for (let k = 0; k < 4; k++) { skinIndex.push(si.getComponent(best,k)); skinWeight.push(sw.getComponent(best,k)) }
    // In the shade of the hair just as the skin there is, and leaning with it
    // at the edge, so the light runs on from one to the other.
    shade.push(pocket ? pocket.getX(best) : 0); lean.push([normal.getX(best),normal.getY(best),normal.getZ(best)])
    dye.push(1,1,1,FACE); brush.push(shape[3*i],shape[3*i+1],0,0)
  }
  const f = (name,data,n) => made.setAttribute(name,new T.Float32BufferAttribute(data,n))
  f('position',Array.from(shape,v=>v/1000),3); f('uv',places,2); f('pigment',dye,4); f('brush',brush,4); f('skinWeight',skinWeight,4)
  f('occlusion',shade,1)
  made.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndex,4))
  made.setIndex(triangles)
  made.computeVertexNormals()
  const n = made.getAttribute('normal'), to = new T.Vector3()
  for (let i = 0; i < COUNT; i++) { const k = [1,.6,.25][rim.depth[i]]; if (k) { to.fromBufferAttribute(n,i).lerp(new T.Vector3(...lean[i]),k).normalize(); n.setXYZ(i,to.x,to.y,to.z) } }
  // A copy: the renderer empties a canvas once it is on the card.
  const sheet = document.createElement('canvas')
  sheet.width = face.canvas.width; sheet.height = face.canvas.height
  sheet.getContext('2d').drawImage(face.canvas,0,0)
  const art = new T.CanvasTexture(sheet)
  art.flipY = false; art.anisotropy = 8
  const u = {...uniforms,art:{value:art}}, mesh = new T.SkinnedMesh(made,skinOf(u))
  mesh.name = 'Face'
  mesh.frustumCulled = false
  mesh.castShadow = true
  mesh.customDepthMaterial = depth(u)
  mesh.bind(actor.skeleton,new T.Matrix4())
  actor.parent.add(mesh)
  mesh.visible = actor.visible
  const moved = [], at = [], dyes = [], more = []
  uniforms.scanned.value = 1
  let light = 0, hairs = 0
  for (let i = 0; i < pigment.count; i++) if (kind(i) === COIL) { const o = 4*i; light += .3*pigment.array[o]+.59*pigment.array[o+1]+.11*pigment.array[o+2]; hairs++ }
  light /= hairs || 1
  const set = (i,c) => { at.push(i); dyes.push(pigment.array.slice(4*i,4*i+3)); pigment.array.set(c,4*i) }
  const skin = face.skin.map(v=>v/255), hair = face.hair == null ? null : [face.hair>>16,face.hair>>8&255,face.hair&255].map(v=>v/255)
  for (let i = 0; i < pigment.count; i++) {
    const k = kind(i), o = 3*i
    if (k === FACE || k === HAND) set(i,skin)
    if (k === FACE) {
      const d = [mm[o]-C[0],mm[o+1]-C[1],mm[o+2]-C[2]], l = Math.hypot(...d), r = d[2] > -20 && mm[o+1] > 1470 ? cover(...d) : 0
      if (r && l > r-6) { moved.push([i,position.getX(i),position.getY(i),position.getZ(i)]); const q = Math.max(20,r-6)/l; position.setXYZ(i,...d.map((v,c)=>(v*q+C[c])/1000)) }
    } else if (k === COIL && mm[o+1] > 1400) {
      if (face.bald || face.style) { moved.push([i,position.getX(i),position.getY(i),position.getZ(i)]); position.setXYZ(i,...C.map(v=>v/1000)) }
      else if (hair) { const p = 4*i, a = pigment.array, m = Math.max(.35,Math.min(1.9,(.3*a[p]+.59*a[p+1]+.11*a[p+2])/(light || 1))); set(i,hair.map(v=>Math.min(1,v*m))) }
    }
  }
  position.needsUpdate = pigment.needsUpdate = true
  const cut = face.style === 'mine' ? face.grown && own(face.grown) : cuts[face.style]?.[1]
  if (cut && !face.bald) more.push(hairOn(actor,uniforms,cut,mm,skins,cover,face,g))
  actor.userData.face = {mesh,moved,at,dyes,more}
}
