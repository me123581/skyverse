// Fit a rigged model a player brings onto the game's own skeleton. The model
// is re-posed once, limb by limb, into our bind pose, and its skin weights
// are handed to our bones: from then on every move the game has moves it.
import { Vector2, Matrix3, Matrix4, Quaternion, Vector3 } from 'three'

const V = (x=0,y=0,z=0) => new Vector3(x,y,z)
const digits = {thumb:'thumb',index:'index',middle:'middle',ring:'ring',pinky:'pinky',little:'pinky'}

// Which part of a body a bone's name speaks of: 'calf_l', 'spine', 'head'...
// or null. Knows the usual exporters' habits (Mixamo, Unreal, Blender, 3ds Max).
export function part(name) {
  let n = name.replace(/^.*[:|]/,'').replace(/^mixamorig\d*_?/i,'').replace(/^(bip0*1?|def|org|valvebiped)[_\-. ]*/i,'')
    .replace(/_0\d+$/,'')
  if (/twist|roll|\bik\b|_ik|ik_|pole|target|nub|_end$|end$|helper|jiggle|breast|eye|jaw|hair|tongue|metacarpal/i.test(n)) return null
  let side = ''
  if (/left/i.test(n)) side = '_l'
  else if (/right/i.test(n)) side = '_r'
  else {
    const m = n.match(/(?:^|[_\-. ])([lr])(?=$|[_\-. ])/i) || n.match(/^([lr])(?=[A-Z])/) || n.match(/[a-z0-9]([LR])(?=$|[_\-. \d])/)
    if (m) side = '_'+m[1].toLowerCase()
  }
  n = n.toLowerCase()
  // Finger0 to Finger42, as 3ds Max counts them: the digit, then its joint.
  const counted = n.match(/finger[_\-. ]?([0-4])([12])?(?!\d)/)
  if (counted) return side && Object.values(digits).slice(0,5)[+counted[1]]+'_0'+(1+Number(counted[2]||0))+side
  const digit = Object.keys(digits).find(d=>n.includes(d))
  if (digit) {
    const at = Number(n.match(/\d+/)?.[0] ?? (/prox/.test(n) ? 1 : /inter/.test(n) ? 2 : /dist/.test(n) ? 3 : 0))
    return side && at >= 1 && at <= 3 ? digits[digit]+'_0'+at+side : null
  }
  if (/pelvis|hips?$|^hips?/.test(n)) return side ? null : 'pelvis'
  if (/spine|chest|torso|abdomen/.test(n)) return side ? null : 'spine'
  if (/neck/.test(n)) return 'neck_01'
  if (/head/.test(n)) return 'head'
  if (!side) return null
  const limb = /fore_?arm|lower_?arm|elbow/.test(n) ? 'lowerarm' : /shoulder|clavicle|collar/.test(n) ? 'clavicle' :
    /hand|wrist/.test(n) ? 'hand' : /arm/.test(n) ? 'upperarm' : /up(per)?_?leg|thigh/.test(n) ? 'thigh' :
    /calf|shin|knee|leg/.test(n) ? 'calf' : /toe|ball/.test(n) ? 'ball' : /foot|ankle/.test(n) ? 'foot' : null
  return limb && limb+side
}

const sides = ['_l','_r']
export const needed = ['pelvis','head',...sides.flatMap(s=>['upperarm','lowerarm','hand','thigh','calf','foot'].map(b=>b+s))]

// Fingers whose names say nothing are told by where they grow: the chains
// out of the hand, the thumb the one that starts nearest the wrist.
function fingers(anchors,side) {
  const hand = anchors.get('hand'+side)
  if (!hand || ['index','middle','ring','pinky'].some(d=>anchors.has(d+'_01'+side))) return
  const at = b => V().setFromMatrixPosition(b.matrixWorld), wrist = at(hand), named = new Set(anchors.values())
  const chains = []
  const climb = (b,line) => {
    const next = b.children.filter(c=>c.isBone && !named.has(c))
    if (!next.length) { if (line.length > 1) chains.push(line) }
    else for (const c of next) climb(c,line.length && next.length > 1 && line.length < 2 ? [c] : [...line,c])
  }
  climb(hand,[])
  if (chains.length < 2 || chains.length > 5) return
  // A palm bone before each finger: the last three joints are the finger.
  const list = chains.map(line=>line.length > 4 ? line.slice(-4,-1) : line.length > 3 ? line.slice(-3) : line)
  const tip = list.reduce((s,l)=>s.add(at(l.at(-1)).sub(wrist)),V()).normalize()
  const along = l => at(l[0]).sub(wrist).dot(tip)
  const thumb = list.length > 3 && !anchors.has('thumb_01'+side) ? [...list].sort((a,b)=>along(a)-along(b))[0] : null
  const rest = list.filter(l=>l !== thumb), near = thumb ? at(thumb[0]) : at(rest[0][0])
  rest.sort((a,b)=>at(a[0]).distanceTo(near)-at(b[0]).distanceTo(near))
  const put = (d,line) => line.slice(0,3).forEach((b,i)=>anchors.set(d+'_0'+(i+1)+side,b))
  if (thumb) put('thumb',thumb)
  const ways = {1:['middle'],2:['index','ring'],3:['index','middle','ring'],4:['index','middle','ring','pinky'],5:['index','middle','ring','pinky']}
  rest.slice(0,4).forEach((line,i)=>put(ways[rest.length][i],line))
}

// Our bone for each of the model's: {map: source bone → ours, anchors: ours → source bone}.
export function match(bones) {
  const all = new Set(bones), anchors = new Map(), spine = []
  const depthOf = b => { let d = 0; for (let p = b.parent; p; p = p.parent) d++; return d }
  for (const bone of [...bones].sort((a,b)=>depthOf(a)-depthOf(b))) {
    const p = part(bone.userData?.name || bone.name)
    if (p === 'spine') { if (!spine.length || spine.at(-1) !== bone && depthOf(bone) > depthOf(spine.at(-1))) spine.push(bone) }
    else if (p && !anchors.has(p)) anchors.set(p,bone)
  }
  const slots = spine.length === 1 ? ['spine_02'] : spine.length === 2 ? ['spine_01','spine_03'] : ['spine_01','spine_02','spine_03']
  if (spine.length) slots.forEach((s,i)=>anchors.set(s,spine[Math.round(i*(spine.length-1)/Math.max(1,slots.length-1))]))
  for (const side of sides) fingers(anchors,side)
  const missing = needed.filter(n=>!anchors.has(n))
  const own = new Map([...anchors].map(([k,b])=>[b,k])), map = new Map()
  for (const bone of all) {
    let at = bone
    while (at && !own.has(at)) at = at.parent
    map.set(bone,at ? own.get(at) : 'pelvis')
  }
  return {map,anchors,missing}
}

// The joint a bone points to, first one the model has.
const aims = side => ({
  ['clavicle'+side]:['upperarm'+side], ['upperarm'+side]:['lowerarm'+side], ['lowerarm'+side]:['hand'+side],
  ['hand'+side]:['middle_01'+side,'index_01'+side], ['thigh'+side]:['calf'+side], ['calf'+side]:['foot'+side],
  ['foot'+side]:['ball'+side],
  ...Object.fromEntries(['thumb','index','middle','ring','pinky'].flatMap(d=>[1,2].map(i=>[d+'_0'+i+side,[d+'_0'+(i+1)+side]])))
})
const aim = {spine_01:['spine_02','spine_03','neck_01','head'],spine_02:['spine_03','neck_01','head'],spine_03:['neck_01','head'],neck_01:['head'],...aims('_l'),...aims('_r')}
const parents = {spine_01:'pelvis',spine_02:'spine_01',spine_03:'spine_02',neck_01:'spine_03',head:'neck_01'}
for (const s of sides) {
  Object.assign(parents,{['clavicle'+s]:'spine_03',['upperarm'+s]:'clavicle'+s,['lowerarm'+s]:'upperarm'+s,['hand'+s]:'lowerarm'+s,
    ['thigh'+s]:'pelvis',['calf'+s]:'thigh'+s,['foot'+s]:'calf'+s,['ball'+s]:'foot'+s})
  for (const d of ['thumb','index','middle','ring','pinky']) for (let i=1;i<4;i++) parents[d+'_0'+i+s] = i===1 ? 'hand'+s : d+'_0'+(i-1)+s
}

// The move that carries each of the model's limbs onto ours. `from` and `to`
// give the joints, by our names, in metres; answers name → {matrix, turn}.
// `own`: every part keeps its own length, and its joints sit where it puts them.
export function moves(from,to,own = false) {
  const has = n => from.has(n) && to.has(n)
  // Stand the model as ours stands: up along the spine, its left on our left.
  const frame = j => {
    const y = j.get('head').clone().sub(j.get('pelvis')).normalize()
    const x = j.get('thigh_l').clone().sub(j.get('thigh_r'))
    x.addScaledVector(y,-x.dot(y)).normalize()
    return new Matrix4().makeBasis(x,y,V().crossVectors(x,y))
  }
  const align = new Quaternion().setFromRotationMatrix(frame(to).multiply(frame(from).transpose()))
  const span = j => ['_l','_r'].reduce((s,k)=>s+j.get('thigh'+k).distanceTo(j.get('calf'+k))+j.get('calf'+k).distanceTo(j.get('foot'+k)),0)/2+
    j.get('head').distanceTo(j.get('pelvis'))
  const size = span(to)/span(from)
  const out = new Map(), seat = new Map()
  const placeOf = n => seat.get(n) ?? to.get(n)
  const upright = n => n === 'pelvis' || n === 'head'
  function move(name) {
    if (out.has(name)) return out.get(name)
    let up = parents[name]
    while (up && !has(up)) up = parents[up]
    const base = upright(name) || !up ? align.clone() : move(up).turn.clone()
    let stretch = 1
    const next = (aim[name]||[]).find(has)
    const axis = V(0,1,0)
    if (next && !upright(name)) {
      const a = from.get(next).clone().sub(from.get(name)), b = to.get(next).clone().sub(to.get(name))
      if (a.length() > 1e-6 && b.length() > 1e-6) {
        stretch = own ? 1 : b.length()/(a.length()*size)
        // A neck keeps close to its own length, and the head sits where it
        // ends: pulled to ours, a short one thins out and a long one folds.
        if (!own && /^neck/.test(name)) {
          stretch = Math.min(1.2,Math.max(.8,stretch))
          seat.set(next,placeOf(name).clone().addScaledVector(b.clone().normalize(),a.length()*size*stretch))
        }
        axis.copy(a).normalize()
        const turned = axis.clone().applyQuaternion(base)
        base.premultiply(new Quaternion().setFromUnitVectors(turned,b.normalize()))
      }
    } else if (/^foot/.test(name)) base.copy(align)
    // Along the limb it stretches to our length; across, only to our size.
    // A part much shorter or longer than ours gets slimmer or fuller with
    // it, most of the way, so that it does not look squashed or drawn out.
    const wide = /^(spine|upperarm|lowerarm|thigh|calf)/.test(name) ? Math.min(1.3,Math.max(.72,stretch**.65)) : 1
    const k = stretch-wide, {x,y,z} = axis
    const pull = new Matrix4().set(wide+k*x*x,k*x*y,k*x*z,0, k*x*y,wide+k*y*y,k*y*z,0, k*x*z,k*y*z,wide+k*z*z,0, 0,0,0,1)
    // The neck says where its head goes, so it is placed first.
    if (name === 'head' && up && /^neck/.test(up)) move(up)
    const s = from.get(name), t = own && up && name !== 'pelvis' ? s.clone().applyMatrix4(move(up).matrix) : placeOf(name)
    if (own) seat.set(name,t)
    const matrix = new Matrix4().makeTranslation(t.x,t.y,t.z)
      .multiply(new Matrix4().makeRotationFromQuaternion(base)).multiply(new Matrix4().makeScale(size,size,size))
      .multiply(pull).multiply(new Matrix4().makeTranslation(-s.x,-s.y,-s.z))
    const made = {matrix,turn:base}
    out.set(name,made)
    return made
  }
  for (const n of from.keys()) if (to.has(n)) move(n)
  out.seats = seat
  return out
}

// Some exporters leave the hips on the floor or bunch the spine together.
// Joints like that are put where the body around them says they belong.
export function settle(from,to) {
  const a = from.get('thigh_l'), b = from.get('thigh_r'), head = from.get('head'), at = from.get('pelvis')
  if (!a || !b || !head || !at) return
  const hips = a.clone().add(b).multiplyScalar(.5), tall = head.distanceTo(hips)
  const ours = to.get('thigh_l').clone().add(to.get('thigh_r')).multiplyScalar(.5)
  const lift = to.get('pelvis').distanceTo(ours)/Math.max(1e-6,to.get('head').distanceTo(ours))
  if (at.distanceTo(hips) > tall*.3) at.copy(hips).addScaledVector(head.clone().sub(hips),lift)
  // The spine's joints go along its own curve, spaced as ours are.
  const top = from.has('neck_01') && to.has('neck_01') ? 'neck_01' : 'head'
  const chain = ['spine_01','spine_02','spine_03'].filter(n=>from.has(n) && to.has(n))
  if (!chain.length) return
  const line = [at,...chain.map(n=>from.get(n)),from.get(top)].map(v=>v.clone())
  const axis = line.at(-1).clone().sub(line[0]), long = axis.lengthSq() || 1
  // Only those that go on up are part of the curve.
  let last = 0
  const path = line.filter((v,i)=>{
    const t = v.clone().sub(line[0]).dot(axis)/long
    if (i && i < line.length-1 && (t <= last+.02 || t > .97)) return false
    last = Math.max(last,t); return true
  })
  const steps = path.slice(1).map((v,i)=>v.distanceTo(path[i])), whole = steps.reduce((s,x)=>s+x,0)
  const run = [to.get('pelvis'),...chain.map(n=>to.get(n)),to.get(top)], gaps = run.slice(1).map((v,i)=>v.distanceTo(run[i])), all = gaps.reduce((s,x)=>s+x,0)
  let share = 0
  chain.forEach((n,i)=>{
    share += gaps[i]/all
    let left = share*whole, k = 0
    while (k < steps.length-1 && left > steps[k]) left -= steps[k++]
    from.get(n).copy(path[k]).lerp(path[k+1],Math.min(1,left/(steps[k]||1)))
  })
}

// How far a fitted body is squashed or pulled out of its own shape: about 0
// for none, over 1 for one that looks wrong.
export function strain(rest,made,indices) {
  const list = [], step = Math.max(3,3*Math.floor(indices.length/3/20000)), d = (v,i,j)=>Math.hypot(v[3*i]-v[3*j],v[3*i+1]-v[3*j+1],v[3*i+2]-v[3*j+2])
  for (let t = 0; t+2 < indices.length; t += step) for (const [a,b] of [[0,1],[1,2],[2,0]]) {
    const i = indices[t+a], j = indices[t+b], was = d(rest,i,j)
    if (was > 1e-9) list.push(d(made,i,j)/was)
  }
  if (list.length < 30) return 0
  list.sort((a,b)=>a-b)
  const at = q => Math.max(1e-6,list[Math.floor(q*(list.length-1))]), mid = at(.5)
  return Math.max(Math.log(mid/at(.04)),Math.log(at(.96)/mid))
}

// Our skeleton's own names, where they differ from the common ones used here.
const ours = {pelvis:'hip',neck_01:'neck',clavicle:'shoulder',thigh:'upperleg',calf:'lowerleg'}
const local = n => { const side = n.match(/_[lr]$/)?.[0] ?? '', stem = side ? n.slice(0,-2) : n; return (ours[stem] ?? stem)+side }

export const most = 250000 // triangles

// The skinned meshes of a loaded scene as one set of arrays on our skeleton.
// `bind`: our bones' places at rest; `index`: our bones' numbers.
export function fit(scene,{bind,index:own}) {
  const index = new Proxy(own,{get:(o,n)=>o[local(n)],has:(o,n)=>local(n) in o})
  scene.updateMatrixWorld(true)
  const meshes = [], bones = new Set()
  scene.traverse(o=>{
    if (o.isSkinnedMesh && o.visible) { meshes.push(o); for (const b of o.skeleton.bones) bones.add(b) }
  })
  if (!meshes.length) throw new Error('This model has no skeleton. Choose one that says "rigged".')
  const {map,anchors,missing} = match(bones)
  if (missing.length) throw new Error('This skeleton is missing parts I need: '+missing.slice(0,4).join(', ').replaceAll('_l',' (left)').replaceAll('_r',' (right)')+'.')
  const triangles = meshes.reduce((s,m)=>s+(m.geometry.index?.count ?? m.geometry.attributes.position.count)/3,0)
  if (triangles > most) throw new Error('This model is too detailed ('+Math.round(triangles/1000)+'k triangles; the most is '+most/1000+'k).')
  const from = new Map([...anchors].map(([n,b])=>[n,V().setFromMatrixPosition(b.matrixWorld)]))
  const to = new Map([...from.keys()].filter(n=>n in index).map(n=>[n,V().setFromMatrixPosition(bind[index[n]])]))
  settle(from,to)
  const carry = moves(from,to,true)
  // Where each of our bones sits in this body: its own joint, or, where it
  // has none, as far from the one before it as ours is.
  const seats = new Map(), chain = [...new Set(['pelvis',...Object.keys(parents)])].filter(n=>n in index)
  const seatOf = n => {
    if (seats.has(n)) return seats.get(n)
    let at = carry.seats.get(n)?.clone()
    if (!at) {
      at = V().setFromMatrixPosition(bind[index[n]])
      const up = parents[n]
      if (up && up in index) at.sub(V().setFromMatrixPosition(bind[index[up]])).add(seatOf(up))
    }
    seats.set(n,at)
    return at
  }
  chain.forEach(seatOf)
  const turns = new Map([...carry].map(([n,{matrix}])=>[n,new Matrix3().getNormalMatrix(matrix)]))
  // A hand with no finger bones at all still closes: what lies past its
  // knuckles goes to our fingers' joints, and its thumb to the thumb's.
  const spotOf = n => seatOf(n).clone()
  const mitts = sides.filter(s=>!['index','middle','ring'].some(d=>from.has(d+'_01'+s)) &&
    ['middle_01','middle_02','middle_03','thumb_01','thumb_02'].every(n=>n+s in index)).map(s=>({hand:'hand'+s,side:s,
    a:spotOf('middle_01'+s),b:spotOf('middle_02'+s),c:spotOf('middle_03'+s),t:spotOf('thumb_02'+s),wrist:spotOf('hand'+s)}))
  const soft = (v,a,b) => { const t = Math.min(1,Math.max(0,(v-a)/(b-a))); return t*t*(3-2*t) }
  function knuckles(list,at) {
    const held = list.find(([k])=>mitts.some(m=>m.hand === k))
    if (!held) return list
    const m = mitts.find(m=>m.hand === held[0]), d = m.b.clone().sub(m.a).normalize(), s = at.clone().sub(m.a).dot(d)
    const gap = m.b.distanceTo(m.a), first = soft(s,-.35*gap,.35*gap), second = first*soft(s,.65*gap,1.3*gap)
    const line = m.a.clone().addScaledVector(d,s), thumb = at.distanceTo(m.t) < at.distanceTo(line) ? soft(at.distanceTo(m.wrist),.02,.06) : 0
    const w = held[1], parts = thumb ? [['hand'+m.side,w*(1-thumb)],['thumb_01'+m.side,w*thumb]] :
      [['hand'+m.side,w*(1-first)],['middle_01'+m.side,w*(first-second)],['middle_02'+m.side,w*second]]
    return [...list.filter(x=>x !== held),...parts.filter(([,v])=>v > 1e-4)].sort((x,y)=>y[1]-x[1])
  }
  const colour = []
  let inside = 0
  const position = [], normal = [], uv = [], skinIndex = [], skinWeight = [], indices = [], groups = []
  const rest = []
  const spot = new Vector2(), p = V(), q = V(), n = V(), m = V(), sum = V(), lean = V(), blend = new Matrix4(), bone = new Matrix4()
  let low = Infinity
  for (const mesh of meshes) {
    const g = mesh.geometry, first = position.length/3, a = g.attributes
    if (!a.normal) g.computeVertexNormals()
    const names = mesh.skeleton.bones.map(b=>{ const k = map.get(b); return carry.has(k) ? k : 'pelvis' })
    for (let i = 0; i < a.position.count; i++) {
      mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld)
      n.fromBufferAttribute(g.attributes.normal,i)
      blend.elements.fill(0)
      const share = new Map()
      let total = 0
      for (let k = 0; k < 4; k++) {
        const w = a.skinWeight.getComponent(i,k), j = a.skinIndex.getComponent(i,k)
        if (!w || !names[j]) continue
        total += w
        share.set(names[j],(share.get(names[j])||0)+w)
        bone.multiplyMatrices(mesh.skeleton.bones[j].matrixWorld,mesh.skeleton.boneInverses[j])
        for (let e = 0; e < 16; e++) blend.elements[e] += w*bone.elements[e]
      }
      if (!total) { share.set('pelvis',1); total = 1; blend.copy(mesh.matrixWorld) }
      else n.transformDirection(mesh.bindMatrix)
      n.transformDirection(blend)
      sum.set(0,0,0); lean.set(0,0,0)
      let list = [...share].sort((x,y)=>y[1]-x[1])
      for (const [k,w] of list) {
        sum.addScaledVector(q.copy(p).applyMatrix4(carry.get(k).matrix),w/total)
        lean.addScaledVector(m.copy(n).applyMatrix3(turns.get(k)).normalize(),w/total)
      }
      lean.normalize()
      if (mitts.length) list = knuckles(list,sum)
      position.push(sum.x,sum.y,sum.z)
      rest.push(p.x,p.y,p.z)
      normal.push(lean.x,lean.y,lean.z)
      low = Math.min(low,sum.y)
      // The set of picture places its material reads, moved as it says.
      const look = [mesh.material].flat()[0]?.map, own = a[look?.channel ? 'uv'+look.channel : 'uv'] ?? a.uv
      spot.set(own ? own.getX(i) : .5,own ? own.getY(i) : .5)
      if (look?.matrix && own) { if (look.matrixAutoUpdate) look.updateMatrix(); spot.applyMatrix3(look.matrix) }
      uv.push(spot.x,spot.y)
      colour.push(...a.color ? [a.color.getX(i),a.color.getY(i),a.color.getZ(i)] : [1,1,1])
      inside += blend.determinant() < 0 ? 1 : -1
      const kept = list.slice(0,4).reduce((s,[,w])=>s+w,0) || total
      for (let k = 0; k < 4; k++) { skinIndex.push(list[k] ? index[list[k][0]] : 0); skinWeight.push(list[k] ? list[k][1]/kept : 0) }
    }
    const at = g.index, count = at?.count ?? a.position.count
    const cuts = Array.isArray(mesh.material) && g.groups.length ? g.groups : [{start:0,count,materialIndex:0}]
    for (const cut of cuts) {
      const start = indices.length
      for (let i = cut.start; i < Math.min(count,cut.start+cut.count); i++) indices.push(first+(at ? at.getX(i) : i))
      groups.push({start,count:indices.length-start,material:[mesh.material].flat()[cut.materialIndex||0]})
    }
  }
  return {position,normal,uv,skinIndex,skinWeight,indices,groups,low,colour,seats:new Map([...seats].map(([n,v])=>[local(n),v])),mirrored:inside > 0,strain:strain(rest,position,indices)}
}
