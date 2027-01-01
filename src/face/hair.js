// Hair grown on a scanned head: a cap over the scalp and locks combed from
// it. Every style is the same few numbers, so the sliders, and the hair read
// from the person's own photographs, work on all of them. Millimetres in bind
// space; `radius(x,y,z)` is how far out the head is that way from `C`.
import {V, PI, sin, cos, max, min, mix, smooth, rng} from '../player/atelier.js'
import { comb, even } from '../player/people/scalp.js'

// top, side: how thick it is; end: how far under the eyes it hangs at the
// sides and back, null for hair that lies on the head; front: what falls over
// the forehead (0 to 1); part: where it is parted, -1 to 1; curl, wave;
// up: how far the front stands; tie: what it is gathered into.
export const cuts = {
  buzz:['Buzz cut',{top:3,side:2,locks:0}],
  crop:['Short crop',{top:12,side:5,front:.3}],
  pixie:['Pixie',{top:20,side:13,front:.7,part:.5}],
  side:['Side part',{top:20,side:7,part:.62}],
  slick:['Slicked back',{top:14,side:6,back:true}],
  quiff:['Quiff',{top:24,side:5,back:true,up:26}],
  curls:['Curls',{top:30,side:18,curl:1,front:.45}],
  afro:['Afro',{top:58,side:50,curl:1,round:true}],
  bob:['Bob',{top:15,side:13,end:70,part:.15}],
  long:['Long straight',{top:13,side:11,end:215,part:0}],
  waves:['Long waves',{top:20,side:18,end:205,part:.35,wave:1}],
  curly:['Long curls',{top:30,side:30,end:165,curl:1,part:.2}],
  tail:['Ponytail',{top:10,side:6,tie:'tail'}],
  bun:['Top bun',{top:10,side:6,tie:'bun'}],
  buns:['Two buns',{top:10,side:6,tie:'buns'}]
}
const kept = (v,a,b,d) => Number.isFinite(v) ? max(a,min(b,v)) : d
// Hair as the phone read it, or nothing: {rgb, top, side, end, curl, front}.
export function readHair(v) {
  if (!v || !Array.isArray(v.rgb) || v.rgb.length !== 3 || !v.rgb.every(n=>Number.isInteger(n) && n >= 0 && n < 256)) return null
  return {rgb:v.rgb,bald:v.bald === true,top:kept(v.top,2,90,14),side:kept(v.side,2,80,6),end:v.end == null ? null : kept(v.end,20,330,null),curl:kept(v.curl,0,1,0),front:kept(v.front,0,1,0)}
}
export const own = h => h.bald ? null : h.end == null && h.top > 38 && h.side > 30 ? {top:h.top,side:h.side,curl:1,round:true} : {top:h.top,side:h.side,end:h.end,front:h.front,curl:h.curl > .55 ? h.curl : 0,wave:h.curl > .25 ? h.curl : 0,part:.2}

const deg = PI/180, toward = (a,e) => V(sin(a)*cos(e),sin(e),cos(a)*cos(e))
// The hairline, degrees up from the middle of the head, by how far round.
const line = a => { const b = Math.abs(Math.atan2(sin(a),cos(a))), k = [[0,37],[.5,34],[.85,26],[1.1,8],[1.28,-2],[1.45,6],[1.75,8],[2.1,-8],[2.5,-26],[PI,-34]]
  for (let i = 1; i < k.length; i++) if (b <= k[i][0]) return mix(k[i-1][1],k[i][1],smooth(k[i-1][0],k[i][0],b)); return -34 }

// `tune`: {length, volume, curl}, each -1 to 1 from the sliders.
export function grow(cut,radius,centre,{length = 0,volume = 0,curl = 0} = {},detail = 1) {
  const full = 2**volume, hang = cut.end == null ? (length > .35 ? 30+190*(length-.35) : null) : max(12,cut.end*2**(length*1.1))
  const top = cut.top*full*(hang == null ? 1+.35*length : 1), side = cut.side*full
  const coil = max(0,min(1,(cut.curl || 0)+curl)), wave = max(cut.wave || 0,curl > 0 ? curl*.8 : 0), random = rng(7331)
  const pos = [], tint = [], brush = [], index = []
  const C = V(...centre), head = {centre:C,radius:d=>radius(d.x,d.y,d.z)}
  head.surface = (d,lift = 0) => C.clone().addScaledVector(d,head.radius(d)+lift)
  head.clear = (p,gap) => { const d = p.clone().sub(C), r = d.length(), need = head.radius(d.clone().normalize())+gap; return r < need ? C.clone().addScaledVector(d,need/r) : p }
  const put = (p,shade,loose,light) => { pos.push(p.x,p.y,p.z); tint.push(shade); brush.push(loose,light,0,0); return pos.length/3-1 }
  const tied = !!cut.tie, off = (cut.part ?? 0)*.55
  // How thick it is in a direction, thinner towards the hairline.
  const thick = d => mix(side,top,smooth(.1,.85,d.y))*(cut.round ? 1 : mix(.55,1,smooth(-.3,.5,d.y)))
  const lump = d => coil ? 1+.16*coil*(sin(9*d.x+3*d.y)*sin(8*d.z+2)+sin(17*d.y+11*d.x)*.5) : 1

  // The cap: covers the scalp, so nothing shows between the locks.
  const cols = 64, rows = 14, first = pos.length/3
  for (let j = 0; j <= rows; j++) for (let i = 0; i < cols; i++) {
    const a = (i/cols*2-1)*PI, v = j/rows, d = toward(a,mix(line(a),89.5,v)*deg), grain = .88+.12*sin(61*a+9*v)*sin(23*a-4*v)
    const l = cut.locks === 0 ? .8+cut.top*full*smooth(0,.16,v) : .8+(tied ? .8 : cut.round ? .8 : .62)*thick(d)*lump(d)*smooth(0,.3,v)
    put(head.surface(d,l),(cut.locks === 0 ? .9 : .72)*grain,0,.25)
    if (j) { const p = first+(j-1)*cols, q = first+j*cols, n = (i+1)%cols; index.push(p+i,p+n,q+i,p+n,q+n,q+i) }
  }
  // One lock: a flat cord, thin at its end.
  const sides = 5
  function lock(points,wide,shade,{loose = 0,flat = .45,tip = .12,light = .28} = {}) {
    const from = pos.length/3, n = points.length
    // The eyes stay clear: a fringe stops over the brows, longer hair parts.
    for (const p of points) if (p.z > 40 && p.y < 1637 && Math.abs(p.x) < 56) { if (hang == null) p.y = 1637; else p.x = p.x < 0 ? -56 : 56 }
    let right = null
    points.forEach((p,j)=>{
      const t = points[min(n-1,j+1)].clone().sub(points[max(0,j-1)]).normalize(), out = p.clone().sub(C).normalize(), v = j/(n-1)
      let r = t.clone().cross(out)
      if (r.lengthSq() < .01) r = right ?? V(1,0,0)
      r.normalize(); right = r
      const f = r.clone().cross(t).normalize(), w = wide*min(1,.45+4*v)*mix(1,tip,smooth(.45,1,v))
      for (let k = 0; k < sides; k++) { const s = 2*PI*k/sides; put(p.clone().addScaledVector(r,w*cos(s)).addScaledVector(f,w*flat*sin(s)),shade*mix(.8,1.12,v),loose*v*v,light*(.7+.4*v)) }
      if (j) for (let k = 0; k < sides; k++) { const a = from+(j-1)*sides, b = from+j*sides, m = (k+1)%sides; index.push(a+k,a+m,b+k,a+m,b+m,b+k) }
    })
  }
  const bent = (points,amount,turns,start) => points.map((p,i)=>{
    const v = i/(points.length-1), out = p.clone().sub(C).setY(0).normalize(), across = V(out.z,0,-out.x), s = start+turns*2*PI*v
    return p.clone().addScaledVector(across,amount*smooth(0,.3,v)*sin(s)).addScaledVector(out,amount*.7*smooth(0,.3,v)*cos(s))
  })
  const shade = () => .78+.5*random()
  // Fine hairs out of the skin along the hairline, up on to the cap.
  if (cut.locks !== 0) for (let i = 0; i < 210*detail; i++) {
    const a = (random()*2-1)*PI, low = line(a)-.6+2*random(), long = (16+12*random())*(.7+.3*Math.abs(cos(a))), lean = (tied ? 0 : .22*Math.sign(a-off || 1))*Math.abs(cos(a))
    const path = Array.from({length:6},(_,j)=>{ const v = j/5, d = toward(a+lean*v,(low+long*v)*deg); return head.surface(d,.4+(.92*thick(d)*lump(d)+1)*smooth(0,.75,v)) })
    lock(bent(path,4*coil+1.5*wave,1,6*random()),2.5,shade(),{tip:.5,light:.25})
  }
  // Roots spread evenly over everything above the hairline.
  const roots = [], count = Math.round((cut.locks ?? (coil ? 620 : hang != null ? 300 : 340))*detail)
  for (let i = 0; i < count*2 && roots.length < count; i++) {
    const y = 1-1.62*(i+.5)/(count*1.62), a = i*2.39996+.25*(random()-.5), d = V(Math.sqrt(max(0,1-y*y))*sin(a),y,Math.sqrt(max(0,1-y*y))*cos(a))
    if (Math.asin(y)/deg > line(a)+2) roots.push(d)
  }
  const tie = cut.tie === 'bun' ? [toward(PI,68*deg)] : cut.tie === 'buns' ? [toward(-1.05,58*deg),toward(1.05,58*deg)] : cut.tie === 'tail' ? [toward(PI,34*deg)] : []
  for (const d of tie.length ? roots : []) {
    // Drawn tight to where it is tied.
    const to = tie.reduce((a,b)=>a.distanceTo(d) < b.distanceTo(d) ? a : b), n = 7
    lock(Array.from({length:n},(_,i)=>{ const v = i/(n-1), q = d.clone().lerp(to,v*.97).normalize(); return head.surface(q,thick(q)*(.75+.35*random()*v)+2*smooth(.6,1,v)) }),3.1,shade(),{tip:.7,light:.35})
  }
  for (const d of tie) {
    const at = head.surface(d,cut.tie === 'tail' ? 8 : 20*full**.5)
    if (cut.tie === 'tail') {
      const long = 190*2**(length*.9), thickly = 17*full**.5
      for (let k = 0; k < 70; k++) {
        const s = 2.4*k, r = thickly*Math.sqrt((k+.5)/70), n = 12
        const path = Array.from({length:n},(_,i)=>{ const v = i/(n-1), o = r*(.45+1.1*sin(PI*min(1,v*1.15))*.7); return at.clone().add(V(o*cos(s),-long*v*v*.55-long*v*.45+14*sin(PI*min(1,2*v)),-34*Math.sqrt(v)+o*sin(s)*.8)) })
        lock(bent(path,(5*wave+7*coil)*(.6+.8*random()),1.5+3*coil,s),3.6,shade(),{loose:.9,light:.3})
      }
    } else {
      const big = (cut.tie === 'bun' ? 31 : 27)*full**.5, x = V(1,0,0).cross(d).normalize(), z = d.clone().cross(x)
      // Wound round and round.
      for (let k = 0; k < 46; k++) { const s = 2.4*k, tilt = .9*(random()-.5), n = 9, lat = Math.asin(1-2*(k+.5)/46)
        lock(Array.from({length:n},(_,i)=>{ const u = s+2.1*i/(n-1), e = lat+tilt*(i/(n-1)-.5), r = big*(.94+.1*random()); return at.clone().addScaledVector(x,r*cos(e)*cos(u)).addScaledVector(z,r*cos(e)*sin(u)).addScaledVector(d,r*.86*sin(e)) }),5,shade(),{tip:.5,flat:.6,light:.3}) }
    }
  }
  if (!tie.length) for (const d of roots) {
    const fringe = d.z > .55 && d.y > .3, lift = thick(d), high = lump(d)
    if (coil > .5 && hang == null) {
      // Little springs standing out of the cap.
      const out = d.clone(), a = V(out.z,.2,-out.x).cross(out).normalize(), b = out.clone().cross(a), r = mix(3.4,4.8,random())*min(1.5,full**.4), s = 6*random(), l = min(cut.round ? 17 : 24,lift*.75)*high, base = head.surface(d,(cut.round ? .72 : .5)*lift)
      const fall = cut.round ? 0 : lift*.35
      lock(Array.from({length:9},(_,i)=>{ const v = i/8, u = s+8*v; return base.clone().addScaledVector(out,l*v*(cut.round ? 1 : .8)).addScaledVector(a,r*cos(u)*v**.3).addScaledVector(b,r*sin(u)*v**.3).add(V(0,-fall*v*v,0)) }),4.4,shade(),{flat:.8,tip:.6,loose:.3,light:.16})
      continue
    }
    // Away from the parting; swept back; or forwards over the forehead.
    const way = d.x >= off*Math.max(0,d.y) ? 1 : -1
    const flow = cut.back ? q => V(.25*q.x,-.1,-1) : hang == null && d.z > .1 && cut.front && !cut.part ? q => V(.3*q.x,-.5,1) : q => V(way*(1.1-.5*Math.abs(q.x)),-.55,cut.front > .5 && q.z > .3 ? .25 : -.18)
    const jitter = .68+.4*random(), rise = cut.up ? cut.up*full*smooth(.15,.8,d.z)*smooth(.3,.7,d.y)*(1+.4*length) : 0
    if (hang != null && !(fringe && cut.front > .45)) {
      const end = 1615-hang*(d.z > .35 ? .94 : 1)*(.92+.14*random())
      const {points} = comb(head,d,flow,{lift:q=>jitter*thick(q),step:4,release:-.06,end,flare:coil ? .16 : .05,gap:max(3,side*jitter)})
      // Never across the eyes: what comes down in front goes to the side.
      for (const p of points) if (p.z > 45 && p.y < 1652) { const need = 66+side*.3; if (Math.abs(p.x) < need) p.x = (p.x || way) > 0 ? need : -need }
      const n = 15, path = even(points,n-1).map(q=>q.p)
      lock(bent(path,(7*wave+8*coil)*(.7+.6*random()),hang/62*(1+coil),6*random()),4.6,shade(),{loose:min(.9,hang/170),tip:.25})
    } else {
      // Short: it follows the head for a little, and lifts.
      const q = d.clone(), n = 7, l = (fringe && cut.front ? 26+34*cut.front : 24+.7*lift)*(1+.45*length)*(.8+.4*random()), pts = []
      for (let i = 0; i < n; i++) {
        const v = i/(n-1)
        pts.push(head.surface(q,jitter*thick(q)*high*(.75+.35*v)+rise*sin(PI*min(1,.25+.75*v))+(1-v)*.5))
        const f = flow(q); f.addScaledVector(q,-f.dot(q)).normalize()
        q.addScaledVector(f,l/(n-1)/head.radius(q)).normalize()
        // A fringe stops above the brows.
        if (q.z > .5 && q.y < .2) { q.y = .2; q.normalize() }
      }
      lock(bent(pts,3*wave+4*coil,1,6*random()),4.3,shade(),{loose:.22,tip:.2,light:.3})
    }
  }
  return {position:pos,tint,brush,index}
}
