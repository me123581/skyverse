// Looks over the skeleton of a model a player brings, and makes one for a
// model that has none, or one that cannot be used. The maker reads the body's
// shape: it expects a person standing up, arms out or hanging a little away.
import { BufferAttribute, BufferGeometry, Bone, Box3, Group, Matrix3, Matrix4, Skeleton, SkinnedMesh, Vector3 } from 'three'
import { match, needed, most } from './fit.js'

const V = (x=0,y=0,z=0) => new Vector3(x,y,z)
const groups = {Head:['head'],Hips:['pelvis'],'Left arm':['upperarm_l','lowerarm_l','hand_l'],'Right arm':['upperarm_r','lowerarm_r','hand_r'],
  'Left leg':['thigh_l','calf_l','foot_l'],'Right leg':['thigh_r','calf_r','foot_r']}
const extras = {Spine:['spine_01','spine_02','spine_03'],Fingers:['index_01_l','middle_01_l','index_01_r','middle_01_r']}

// What a scene's skeleton has: {bones, parts:[[name, ok, needed]], good}.
export function check(scene) {
  const bones = new Set()
  scene.traverse(o=>{ if (o.isSkinnedMesh) for (const b of o.skeleton.bones) bones.add(b) })
  const {anchors,missing} = bones.size ? match(bones) : {anchors:new Map(),missing:needed}
  return {bones:bones.size,good:!missing.length,parts:[
    ...Object.entries(groups).map(([name,list])=>[name,list.every(n=>anchors.has(n)),true]),
    ...Object.entries(extras).map(([name,list])=>[name,list.some(n=>anchors.has(n)),false])]}
}

// Plain meshes hung on a bone (a helmet, a bag) become skinned to that bone.
export function hang(scene) {
  scene.updateMatrixWorld(true)
  const bones = new Set(), loose = []
  scene.traverse(o=>{ if (o.isSkinnedMesh) for (const b of o.skeleton.bones) bones.add(b) })
  scene.traverse(o=>{
    if (!o.isMesh || o.isSkinnedMesh) return
    let at = o.parent
    while (at && !bones.has(at)) at = at.parent
    if (at) loose.push([o,at])
  })
  for (const [mesh,bone] of loose) {
    const n = mesh.geometry.attributes.position.count, weight = new Float32Array(n*4)
    for (let i = 0; i < n; i++) weight[4*i] = 1
    const g = mesh.geometry.clone()
    g.setAttribute('skinIndex',new BufferAttribute(new Uint16Array(n*4),4))
    g.setAttribute('skinWeight',new BufferAttribute(weight,4))
    const made = new SkinnedMesh(g,mesh.material)
    made.applyMatrix4(mesh.matrixWorld)
    scene.add(made)
    made.updateMatrixWorld(true)
    // Put in the scene's space, should the scene itself be moved.
    made.matrix.copy(scene.matrixWorld).invert().multiply(mesh.matrixWorld).decompose(made.position,made.quaternion,made.scale)
    made.updateMatrixWorld(true)
    made.bind(new Skeleton([bone]),made.matrixWorld)
    mesh.removeFromParent()
  }
  return loose.length
}

const middle = list => { const s = [...list].sort((a,b)=>a-b); return s.length ? s[s.length>>1] : 0 }
const mean = (list,k) => list.reduce((s,p)=>s+p[k],0)/list.length

// Where the joints of a standing body are, from its points alone. `points`
// are centred on x, feet at 0, facing +z. Answers our names → Vector3.
export function joints(points) {
  const tall = points.reduce((m,p)=>Math.max(m,p.y),0)
  const slice = (y,t = .012) => points.filter(p=>Math.abs(p.y-y*tall) < t*tall)
  // The neck: the narrowest place under the head, arms aside.
  let neck = .86, thin = Infinity
  for (let y = .62; y < .92; y += .006) {
    const row = slice(y,.008).filter(p=>Math.abs(p.x) < .2*tall)
    if (row.length < 4) continue
    const wide = Math.max(...row.map(p=>p.x))-Math.min(...row.map(p=>p.x))
    if (wide < thin*.985) { thin = wide; neck = y }
  }
  if (thin === Infinity) thin = .07*tall
  const out = new Map(), set = (n,x,y,z) => out.set(n,V(x,y,z))
  const depth = (y,x = 0,r = .05) => { const row = slice(y,.02).filter(p=>Math.abs(p.x-x) < r*tall); return row.length ? (Math.min(...row.map(p=>p.z))+Math.max(...row.map(p=>p.z)))/2 : 0 }
  // The crotch: the highest place where the legs part.
  let crotch = 0
  for (let y = .2; y < .58; y += .006) {
    const row = slice(y,.01)
    if (row.length > 5 && !row.some(p=>Math.abs(p.x) < .006*tall)) crotch = y
  }
  if (crotch < .3) crotch = .46
  const hip = Math.min(crotch+.045,neck-.25)
  for (const [side,k] of [['_l',1],['_r',-1]]) {
    const own = points.filter(p=>p.x*k > 0)
    // The arm: from the shoulder to the point furthest out.
    const far = Math.max(...own.filter(p=>p.y > .3*tall).map(p=>p.x*k))
    const tips = own.filter(p=>p.y > .3*tall && p.x*k > far-.02*tall)
    const tip = V(mean(tips,'x'),mean(tips,'y'),mean(tips,'z'))
    const sy = (neck-.045)*tall, sx = Math.min(.105*tall,far*.5)
    const shoulder = V(k*sx,sy,depth(neck-.06,k*sx,.03))
    // Hanging arms: the hand is the lowest of what lies outside the body.
    if (far < .3*tall) {
      const arm = own.filter(p=>p.x*k > far*.72 && p.y > .3*tall && p.y < sy)
      if (arm.length) { const low = Math.min(...arm.map(p=>p.y)), end = arm.filter(p=>p.y < low+.02*tall); tip.set(mean(end,'x'),mean(end,'y'),mean(end,'z')) }
    }
    const line = tip.clone().sub(shoulder), long = line.length(), dir = line.clone().normalize()
    const along = t => {
      const at = shoulder.clone().addScaledVector(line,t)
      const near = own.filter(p=>Math.abs(V(p.x,p.y,p.z).sub(at).dot(dir)) < .025*long && V(p.x,p.y,p.z).distanceTo(at) < .16*long)
      if (near.length < 6) return at
      const box = new Box3().setFromPoints(near)
      return box.getCenter(V())
    }
    out.set('clavicle'+side,V(k*.02*tall,sy,shoulder.z))
    out.set('upperarm'+side,shoulder)
    out.set('lowerarm'+side,along(.42))
    out.set('hand'+side,along(.755))
    out.set('middle_01'+side,shoulder.clone().addScaledVector(line,.86))
    // The leg, down the middle of what is below the hip on this side.
    const leg = y => { const row = slice(y,.02).filter(p=>p.x*k > 0 && p.x*k < .2*tall); return row.length ? V((Math.min(...row.map(p=>p.x))+Math.max(...row.map(p=>p.x)))/2,y*tall,(Math.min(...row.map(p=>p.z))+Math.max(...row.map(p=>p.z)))/2) : V(k*.06*tall,y*tall,0) }
    const knee = leg((hip+.045)*.52), ankle = leg(.05), top = leg(crotch-.03)
    const foot = own.filter(p=>p.y < .05*tall)
    const heel = foot.length ? Math.min(...foot.map(p=>p.z)) : -.03*tall, toe = foot.length ? Math.max(...foot.map(p=>p.z)) : .1*tall
    ankle.z = heel+(toe-heel)*.27
    set('thigh'+side,top.x*.92,hip*tall,depth(hip))
    out.set('calf'+side,knee)
    out.set('foot'+side,ankle)
    set('ball'+side,ankle.x,.015*tall,heel+(toe-heel)*.7)
  }
  const back = depth((hip+neck)/2)
  set('pelvis',0,(hip+.02)*tall,depth(hip))
  for (const [i,n] of ['spine_01','spine_02','spine_03'].entries()) { const y = hip+.02+(neck-hip-.02)*[.2,.42,.66][i]; set(n,0,y*tall,(depth(y)+back)/2) }
  set('neck_01',0,neck*tall-.01*tall,depth(neck))
  set('head',0,Math.min(neck*tall+.03*tall,.97*tall),depth(neck))
  set('head_top',0,tall,depth(neck))
  return {at:out,tall,thin}
}

const tree = [['pelvis',null],['spine_01','pelvis'],['spine_02','spine_01'],['spine_03','spine_02'],['neck_01','spine_03'],['head','neck_01'],
  ...['_l','_r'].flatMap(s=>[['clavicle'+s,'spine_03'],['upperarm'+s,'clavicle'+s],['lowerarm'+s,'upperarm'+s],['hand'+s,'lowerarm'+s],
    ['thigh'+s,'pelvis'],['calf'+s,'thigh'+s],['foot'+s,'calf'+s],['ball'+s,'foot'+s]])]
// How far each bone reaches: to which joint, and how thick, of the height.
const reach = {pelvis:['spine_01',.085],spine_01:['spine_02',.085],spine_02:['spine_03',.09],spine_03:['neck_01',.09],neck_01:['head',.035],head:['head_top',.08],
  clavicle:['upperarm',.05],upperarm:['lowerarm',.032],lowerarm:['hand',.028],hand:['middle_01',.03],thigh:['calf',.055],calf:['foot',.04],foot:['ball',.03],ball:[null,.03]}

function weigh(p,segments,tall) {
  const w = segments.map(({a,b,r,side})=>{
    // A limb never pulls on the other side of the body.
    if (side && p.x*side < -.012*tall) return 0
    const ab = b.clone().sub(a), t = Math.max(0,Math.min(1,p.clone().sub(a).dot(ab)/(ab.lengthSq()||1)))
    const d = Math.max(p.distanceTo(a.clone().addScaledVector(ab,t)),.002*tall)/(r*tall)
    return 1/d**5
  })
  const best = w.map((v,i)=>[i,v]).sort((x,y)=>y[1]-x[1]).slice(0,4), total = best.reduce((s,x)=>s+x[1],0)
  return best.map(([i,v])=>[i,v/total])
}

// A copy of the scene on a skeleton made for it. Throws, in plain words, when
// the shape is not one a person's skeleton could go in.
export function build(scene) {
  scene.updateMatrixWorld(true)
  const parts = []
  scene.traverse(o=>{ if (o.isMesh && !o.isInstancedMesh && o.geometry.attributes.position) parts.push(o) })
  if (!parts.length) throw new Error('This file has no 3D body in it.')
  const triangles = parts.reduce((s,m)=>s+(m.geometry.index?.count ?? m.geometry.attributes.position.count)/3,0)
  if (triangles > most*4) throw new Error('This model is far too detailed ('+Math.round(triangles/1000)+'k triangles).')
  const baked = parts.map(m=>{
    const n = m.geometry.attributes.position.count, p = V(), list = new Float32Array(n*3)
    for (let i = 0; i < n; i++) m.getVertexPosition(i,p).applyMatrix4(m.matrixWorld).toArray(list,3*i)
    return list
  })
  const box = new Box3(), p = V()
  for (const list of baked) for (let i = 0; i < list.length; i += 3) box.expandByPoint(p.fromArray(list,i))
  const size = box.getSize(V())
  const set = new Matrix4()
  // Lying down, as some programs leave it: stood up.
  if (size.z > size.y*1.6) set.makeRotationX(-Math.PI/2)
  const sample = turn => {
    const total = baked.reduce((s,l)=>s+l.length/3,0), step = Math.max(1,Math.floor(total/12000)), out = []
    for (const list of baked) for (let i = 0; i < list.length/3; i += step) out.push(V().fromArray(list,3*i).applyMatrix4(turn))
    return out
  }
  let points = sample(set)
  let b = new Box3().setFromPoints(points), s = b.getSize(V())
  // Arms stretched along z: turned to face the front.
  if (s.z > s.x*1.5) { set.premultiply(new Matrix4().makeRotationY(Math.PI/2)); points = sample(set); b = new Box3().setFromPoints(points); s = b.getSize(V()) }
  if (!(s.y > 0) || s.x < s.y*.15 || s.x > s.y*2.2) throw new Error('I could not find a standing person in this model, so I could not make a skeleton. It needs one character, standing up, arms a little out.')
  const centre = middle(points.filter(q=>q.y > b.min.y+.6*s.y).map(q=>q.x)), trunk = points.filter(q=>q.y > b.min.y+.5*s.y && Math.abs(q.x-centre) < .1*s.y)
  const mid = trunk.length ? (Math.min(...trunk.map(q=>q.x))+Math.max(...trunk.map(q=>q.x)))/2 : (b.min.x+b.max.x)/2
  // Both arms out to the same length say the middle best.
  const even = Math.abs((b.min.x+b.max.x)/2-mid) < .04*s.y ? (b.min.x+b.max.x)/2 : mid
  set.premultiply(new Matrix4().makeTranslation(-even,-b.min.y,0))
  points = sample(set)
  // Toes point to the front.
  const feet = points.filter(q=>q.y < .035*s.y), shin = points.filter(q=>q.y > .07*s.y && q.y < .13*s.y && Math.abs(q.x) < .2*s.y)
  if (feet.length > 5 && shin.length > 5) {
    const z = mean(shin,'z')
    if (Math.max(...feet.map(q=>q.z))-z < (z-Math.min(...feet.map(q=>q.z)))*.8) { set.premultiply(new Matrix4().makeRotationY(Math.PI)); points = sample(set) }
  }
  const {at,tall,thin} = joints(points)
  const root = new Group(), bones = [], made = new Map()
  for (const [name,parent] of tree) {
    const bone = new Bone()
    bone.name = name
    bone.position.copy(at.get(name))
    if (parent) { bone.position.sub(at.get(parent)); made.get(parent).add(bone) } else root.add(bone)
    made.set(name,bone); bones.push(bone)
  }
  root.updateMatrixWorld(true)
  const segments = tree.map(([name])=>{
    const side = name.match(/_[lr]$/)?.[0] ?? '', stem = side ? name.slice(0,-2) : name, [to,r] = reach[stem], a = at.get(name)
    return {a,b:to ? at.get(to+side) ?? at.get(to) : a.clone().add(V(0,0,.04*tall)),r:stem === 'neck_01' ? thin/tall/2 : r,side:side === '_l' ? 1 : side === '_r' ? -1 : 0}
  })
  const skeleton = new Skeleton(bones), turn = new Matrix3()
  parts.forEach((mesh,k)=>{
    const list = baked[k], n = list.length/3, g = new BufferGeometry(), from = mesh.geometry
    const index = new Uint16Array(n*4), weight = new Float32Array(n*4), seen = new Map()
    for (let i = 0; i < n; i++) {
      p.fromArray(list,3*i).applyMatrix4(set).toArray(list,3*i)
      // Corners that share a place share their weights, so no seam opens.
      const key = list[3*i]+','+list[3*i+1]+','+list[3*i+2]
      let w = seen.get(key)
      if (!w) seen.set(key,w = weigh(p,segments,tall))
      w.forEach(([j,v],c)=>{ index[4*i+c] = j; weight[4*i+c] = v })
    }
    g.setAttribute('position',new BufferAttribute(list,3))
    if (from.attributes.uv) g.setAttribute('uv',from.attributes.uv)
    if (from.index) g.setIndex(from.index)
    if (from.attributes.normal && !mesh.isSkinnedMesh) {
      turn.getNormalMatrix(new Matrix4().multiplyMatrices(set,mesh.matrixWorld))
      g.setAttribute('normal',from.attributes.normal.clone().applyNormalMatrix(turn))
    } else g.computeVertexNormals()
    for (const c of from.groups) g.addGroup(c.start,c.count,c.materialIndex)
    g.setAttribute('skinIndex',new BufferAttribute(index,4))
    g.setAttribute('skinWeight',new BufferAttribute(weight,4))
    const skinned = new SkinnedMesh(g,mesh.material)
    root.add(skinned)
    skinned.updateMatrixWorld(true)
    skinned.bind(skeleton,new Matrix4())
  })
  return root
}

// Thins a model out until the game can carry it. Answers whether it had to.
export async function slim(scene) {
  const meshes = []
  scene.traverse(o=>{ if (o.isSkinnedMesh) meshes.push(o) })
  const count = m => (m.geometry.index?.count ?? m.geometry.attributes.position.count)/3
  const total = meshes.reduce((s,m)=>s+count(m),0), goal = most*.6
  if (total <= most) return false
  const {MeshoptSimplifier} = await import('meshoptimizer/simplifier')
  await MeshoptSimplifier.ready
  for (const m of meshes) {
    const g = m.geometry, at = g.attributes.position, n = at.count
    // Corners in the same place are joined, or nothing could be taken away.
    const list = new Float32Array(n*3), first = new Map(), to = new Uint32Array(n), p = new Vector3()
    for (let i = 0; i < n; i++) {
      p.fromBufferAttribute(at,i).toArray(list,3*i)
      const key = p.x+','+p.y+','+p.z+(g.attributes.uv ? ','+g.attributes.uv.getX(i)+','+g.attributes.uv.getY(i) : '')
      if (!first.has(key)) first.set(key,i)
      to[i] = first.get(key)
    }
    const whole = g.index ? g.index.array : null, size = g.index?.count ?? n
    const cuts = Array.isArray(m.material) && g.groups.length ? g.groups.map(c=>({...c})) : [{start:0,count:size,materialIndex:0}]
    const out = [], groups = []
    for (const c of cuts) {
      const end = Math.min(size,c.start+c.count), part = new Uint32Array(end-c.start)
      for (let i = c.start; i < end; i++) part[i-c.start] = to[whole ? whole[i] : i]
      const want = Math.floor(part.length*goal/total/3)*3
      const [kept] = MeshoptSimplifier.simplify(part,list,3,want,1,[])
      const start = out.length
      for (const i of kept) out.push(i)
      groups.push({start,count:kept.length,materialIndex:c.materialIndex})
    }
    g.setIndex(new BufferAttribute(new Uint32Array(out),1))
    g.clearGroups()
    if (Array.isArray(m.material)) for (const c of groups) g.addGroup(c.start,c.count,c.materialIndex)
  }
  return true
}
