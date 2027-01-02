// Cars that turn at the corners of the city's grid. The timetable
// (fleet.js) gives every lane one queue a stretch, so one queue cannot
// simply leave its lane. But where all four ways into a junction turn
// alike, all right or all left, every lane that loses its queue is handed
// another, and the lanes are still full. Here the grid's straight paths are
// cut at such corners and joined the other way, once, as the city is laid out.
import {corners} from './corners.js'
const {abs,min,max,round,hypot,PI} = Math
// The pace of a queue with time to spare, and what it keeps of that time.
const SLOW = 4.9, AFTER = 26.5
const RADIUS = {right:8.5,left:10}
export const key = (x,z) => round(x)+','+round(z)

// Where a path's car stands at each of its stops, and which way it faces.
function posts(path) {
  const out = new Float64Array(4)
  return path.stops.map(([s]) => { path.at(out,0,s); return {x:out[0],z:out[1],dx:out[2],dz:out[3]} })
}
// Every junction with a lane in from all four sides: {x, z, ways}, each way
// {p, j, x, z, dx, dz, lane}: the path and the stop it waits at.
export function junctions(paths) {
  const streets = new Map(), cell = (x,z) => round(x/40)+'/'+round(z/40), all = paths.map(posts), found = new Map()
  const plain = p => abs(p.dx) > .999 || abs(p.dz) > .999
  const open = (path,j) => j > 0 && j < path.stops.length-2
  // The main avenue and the street by the river keep their buses' way.
  const keeps = paths.map(path => path.near && path.groups.some(g => g.line.some(c => c.type === 'bus')))
  all.forEach((list,p) => { list.forEach((a,j) => {
    if (!plain(a) || abs(a.dx) < .5 || !open(paths[p],j)) return
    const k = cell(a.x,a.z)
    if (!streets.has(k)) streets.set(k,[])
    streets.get(k).push({p,j,...a,kept:keeps[p]})
  }) })
  all.forEach((list,p) => { list.forEach((a,j) => {
    if (!plain(a) || abs(a.dz) < .5 || !open(paths[p],j)) return
    for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (const b of streets.get((round(a.x/40)+u)+'/'+(round(a.z/40)+v)) ?? []) {
      const on = (b.z-a.z)*a.dz, off = (a.x-b.x)*b.dx
      if (on < 5 || on > 26 || off < 5 || off > 26) continue
      // The middle of the junction: each lane lies to the right of its road's.
      const x = 82*round((a.x+29)/82)-29, z = round(b.z-1.82*b.dx), k = key(x,z)
      if (!found.has(k)) found.set(k,{x,z,ways:new Map()})
      const ways = found.get(k).ways
      ways.set(p+':'+j,{p,j,...a,kept:keeps[p],lane:abs(a.x-x)})
      ways.set(b.p+':'+b.j,{...b,lane:abs(b.z-z)})
    }
  }) })
  return [...found.values()].map(f => ({x:f.x,z:f.z,ways:[...f.ways.values()]}))
}
// Who takes whose way on: a right turn from the lanes by the kerb, a left
// one from those by the middle. Null where a side is missing.
export function swap({ways},hand) {
  const side = [[0,-1],[1,0],[0,1],[-1,0]].map(([dx,dz]) => ways.filter(w => w.dx*dx+w.dz*dz > .9).sort((a,b) => hand === 'right' ? b.lane-a.lane : a.lane-b.lane)[0])
  // Nor across a lane that goes straight on.
  if (side.some(w => !w || w.kept) || hand === 'left' && ways.some(w => w.lane > 4)) return null
  return side.map((from,i) => ({from,to:side[(i+(hand === 'right' ? 1 : 3))%4],hand}))
}

// The bent stretch from one lane into another: where it leaves and joins.
function bend(paths,{from,to,hand}) {
  const wide = hand === 'right' && max(from.lane,to.lane) > 4, r = wide ? 10.5 : RADIUS[hand], a = paths[from.p].stops[from.j][0], b = paths[to.p].stops[to.j][0]
  const ahead = (to.x-from.x)*from.dx+(to.z-from.z)*from.dz, before = (from.x-to.x)*to.dx+(from.z-to.z)*to.dz
  return {leave:a+ahead-r,join:b+before+r,r,sign:hand === 'right' ? 1 : -1}
}
// The paths again with these corners turned at: `list` of [key, hand].
// Every queue starts on the stretch it was laid out for.
export function weave(paths,list = corners) {
  const at = new Map(junctions(paths).map(j => [key(j.x,j.z),j])), turn = new Map()
  for (const [k,hand] of list) {
    const j = at.get(k), four = j && swap(j,hand)
    if (four) for (const t of four) turn.set(t.from.p+':'+t.from.j,t)
  }
  if (!turn.size) return paths
  const touched = new Set()
  for (const t of turn.values()) touched.add(t.from.p)
  const out = paths.filter((_,p) => !touched.has(p)), spare = new Float64Array(4), laid = new Set()
  for (const first of touched) {
    // From one path's beginning to whichever end its turns lead to.
    const pieces = [], stops = [], groups = [], bends = []
    let p = first, j = 0, s = 0, shift = -paths[p].stops[0][0]
    pieces.push({s:-Infinity,path:paths[p],shift})
    for (;;) {
      const path = paths[p], here = path.stops[j]
      stops.push([here[0]+shift,here[1]])
      if (j === path.stops.length-1) break
      laid.add(p+':'+j)
      for (const g of path.groups) if (((g.n%(path.stops.length-1))+path.stops.length-1)%(path.stops.length-1) === j) groups.push({...g,n:stops.length-1})
      const t = turn.get(p+':'+j)
      if (t) {
        const {leave,join,r,sign} = bend(paths,t), begin = leave+shift, arc = r*PI/2
        path.at(spare,0,leave)
        pieces.push({s:begin,r,sign,x:spare[0],z:spare[1],dx:spare[2],dz:spare[3]})
        bends.push([begin,begin+arc,sign,r])
        p = t.to.p; j = t.to.j
        shift = begin+arc-join
        pieces.push({s:begin+arc,path:paths[p],shift})
        // The time there is: up to the next green at the far end.
        const next = paths[p].stops[j+1], length = next[0]+shift-stops.at(-1)[0], room = 30+here[1]-next[1]
        // With time to spare it lets the queue ahead pull away first.
        const pace = room > 30 ? SLOW : min(9.8,max(5.2,length/(room-5.5)))
        const wait = room > 30 ? max(0,room-AFTER-length/pace) : 0
        stops.at(-1).push(wait,pace)
      }
      j++
    }
    const from = paths[first]
    out.push({stops,groups,bends,near:from.near,side:true,turn:0,center:NaN,pad:0,at:along(pieces),
      bounds:null,
      // Its turn signal (-1: right) at a distance along it, and how sharply it bends there.
      wind(d) { for (const [a,b,sign] of bends) if (d > a-19 && d < b+2) return -sign; return 0 },
      curve(d) { for (const [a,b,sign,r] of bends) if (d > a && d < b) return -sign/r; return 0 }})
    const last = out.at(-1), count = stops.length-1, axles = new Float64Array(8)
    // A long car turns on its wheels: each axle follows the lane, `half` metres
    // either side of the middle.
    last.follow = (to,i,d,half) => {
      if (!bends.some(([a,b]) => d > a-half && d < b+half)) return last.at(to,i,d)
      last.at(axles,0,d+half); last.at(axles,4,d-half)
      const dx = axles[0]-axles[4], dz = axles[1]-axles[5], n = hypot(dx,dz)
      to[i] = (axles[0]+axles[4])/2; to[i+1] = (axles[1]+axles[5])/2; to[i+2] = dx/n; to[i+3] = dz/n
    }
    last.bounds = new Float32Array(count*4)
    for (let k = 0; k < count; k++) {
      const a = stops[k][0]-30, b = stops[k+1][0]
      last.at(last.bounds,4*k,(a+b)/2)
      last.bounds[4*k+2] = (b-a)/2+1
    }
  }
  // A ring no path leads into would be lost: the corners are chosen so there is none.
  let all = 0
  for (const p of touched) all += paths[p].stops.length-1
  if (laid.size !== all) throw new Error('Corners leave a ring of '+(all-laid.size)+' stretches')
  return out
}
function along(pieces) {
  return (out,i,d) => {
    let a = 0, b = pieces.length
    while (b-a > 1) { const m = a+b>>1; if (pieces[m].s <= d) a = m; else b = m }
    const p = pieces[a]
    if (p.path) return p.path.at(out,i,d-p.shift)
    // Right of the way it goes is (-dz, dx).
    const t = (d-p.s)/p.r, c = Math.cos(t), s = Math.sin(t), rx = -p.dz*p.sign, rz = p.dx*p.sign
    out[i] = p.x+p.r*(s*p.dx+(1-c)*rx); out[i+1] = p.z+p.r*(s*p.dz+(1-c)*rz)
    out[i+2] = c*p.dx+s*rx; out[i+3] = c*p.dz+s*rz
  }
}
