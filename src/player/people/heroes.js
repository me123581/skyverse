// Vesper, Relay and Static, each with and without a mask. One module: what
// they share is the face over the free model (scripts/freerig.py) and the
// tools for hair, masks and the marks sewn on the jacket (tailor.js, trim).
import {V, PI, TAU, sin, cos, abs, max, min, mix, smooth, rng, COIL, CLOTH, METAL, STROKE, JACKET} from '../atelier.js'
import {skull, skinOf} from './scalp.js'
import {portrait as calm} from './tam-features.js'
import {portrait as bright} from './nia-features.js'
import {portrait as even} from './kai-features.js'

const deg = PI/180
const at = (a,e) => V(sin(a)*cos(e),sin(e),cos(a)*cos(e))
const blend = (a,b,t) => [16,8,0].reduce((c,k) => c | Math.round(mix(a>>k&255,b>>k&255,t))<<k, 0)
const curve = knots => a => {
  const b = abs(Math.atan2(sin(a),cos(a)))
  for (let k = 1; k < knots.length; k++) if (b <= knots[k][0]) {
    const [a0,e0] = knots[k-1], [a1,e1] = knots[k]
    return mix(e0,e1,smooth(a0,a1,b))
  }
  return knots.at(-1)[1]
}

// The socket smoothed into one convex surface for the painted eye.
function face(p, n, weights) {
  const {x,y,z} = p
  const ex = abs(x)-29, ey = y-1615
  const eye = smooth(22,10,abs(ey))*smooth(25,15,abs(ex))*smooth(70,88,z)
  p.z = mix(p.z,101-.18*ex-.016*ex*ex-.025*ey*ey,eye)
  n.lerp(V(Math.sign(x)*(.18+.032*ex),.043*ey,1).normalize(),eye).normalize()
  if (eye > .3) { weights.length = 0; weights.push('head',1) }
}

// Vesper's: a finer jaw and a slighter neck.
function fine(p, n, weights) {
  face(p,n,weights)
  p.x *= 1-.1*smooth(1590,1530,p.y)-.08*smooth(1515,1490,p.y)
}

const centre = V(0,1625,5)
const hairline = curve([[0,36],[.5,33],[.9,23],[1.15,7],[1.3,-3],[1.45,5],[1.7,8],[2.1,-6],[2.5,-26],[PI,-36]])

function fitting(table, face) {
  const n = V(0,0,1), w = []
  const drawn = {...table, vertex: i => { const p = table.vertex(i); face(p,n,w); return p }}
  const head = skull(drawn,centre), onSkin = skinOf(drawn,centre)
  const {panel, put, cord} = table
  // A cap over the head between two edges, given in degrees by azimuth.
  function shell(from, to, lift, colour, kind, {cols = 72, rows = 16, reach = PI, extra = [0,.3]} = {}) {
    panel(cols,rows,(u,v) => {
      const a = (2*u-1)*reach, e = mix(from(a),to(a),v)
      const l = typeof lift === 'function' ? lift(a,e,v) : lift
      return put(head.surface(at(a,e*deg),l),'head',typeof colour === 'function' ? colour(a,e,v) : colour,kind,[8*u,v],extra)
    },{closed:reach === PI})
  }
  // A cord laid along a path of [azimuth, elevation in degrees, lift].
  const line = (path, width, colour, kind = CLOTH, options) =>
    cord(path.map(([a,e,l]) => head.surface(at(a,e*deg),l)),width,'head',colour,kind,{n:6,...options})
  return {...table, head, onSkin, shell, line}
}
const top = () => 89.5
const steps = (n,f) => Array.from({length:n+1},(_,i) => f(i/n,i))

// Vesper: dark hair drawn up into a braid worn round the head as a crown.
const night = 0x24141a, umber = 0x4a2824, chestnut = 0x7a4030
const temple = curve([[0,29],[.35,26],[.8,19],[1.1,6],[1.3,-6],[1.45,3],[1.7,8],[2.1,-6],[2.5,-26],[PI,-36]])
function crown(t) {
  const {shell, line, head} = t, random = rng(41077)
  shell(temple,top,(a,e,v) => 1+9*smooth(0,.2,v)+.8*sin(31*a),(a,e,v) => blend(night,umber,.5+.5*sin(31*a+3*v)),COIL)
  const ring = a => 38+7*cos(a)
  for (let strand = 0; strand < 3; strand++) {
    const phase = strand*TAU/3
    const path = steps(180,u => {
      const a = u*TAU, s = 15*a+phase
      return [a,ring(a)+5.4*sin(s),18+5*sin(2*s)]
    })
    line(path,8,p => blend(umber,chestnut,.5+.5*sin(p.x*.4+strand*2)),COIL,{n:8,flat:.8,extra:[0,.45]})
  }
  // Fine hairs drawn up to the braid, and a few loose at the temples.
  for (let k = 0; k < 110; k++) {
    const a = (random()*2-1)*PI, low = temple(a)+1
    line(steps(7,u => [a+.05*u,mix(low,ring(a),u),3+9*smooth(0,.4,u)]),steps(7,u => .15+.75*sin(PI*u)),
      random() < .5 ? chestnut : night,COIL,{n:3,flat:.5,extra:[0,.5]})
  }
  for (const side of [-1,1]) for (let k = 0; k < 9; k++) {
    const root = head.surface(at(side*(.62+.055*k),(22-1.6*k)*deg),7)
    t.cord(steps(8,u => root.clone().add(V(side*(26+7*sin(PI*u)-1.5*k)*Math.pow(u,.6),-(58+7*k)*u,(8-2*k)*u+7*sin(2.6*u+k)))),steps(8,u => 2.3*(1-u)+.15),
      'head',umber,COIL,{n:4,extra:(p,v) => [.8*v*v,.4]})
  }
}
// Her half-visor: one smooth copper sweep from brow to cheekbone.
const copper = 0xc8713a, dawn = 0xf2a866, patina = 0x2c8f8a
function visor({shell, line}) {
  const low = curve([[0,-13],[.35,-15],[.8,-9],[1.3,1],[1.75,6]]), high = curve([[0,19],[.7,19],[1.3,13],[1.75,10]])
  shell(low,high,(a,e,v) => 9+4*sin(PI*v),(a,e,v) => blend(copper,dawn,smooth(.35,.75,v)*smooth(1.7,.2,abs(a))),METAL,{reach:1.75,cols:56,rows:12})
  for (const [edge,l] of [[low,7],[high,7]]) line(steps(56,u => { const a = (2*u-1)*1.75; return [a,edge(a),l] }),1.7,0x6b3218,METAL)
  // A single teal slit to see by, and the band that holds it on.
  const slit = a => 3+4*smooth(.1,1.2,abs(a))
  line(steps(48,u => { const a = (2*u-1)*1.2; return [a,slit(a),13.2] }),steps(48,u => 3.2*Math.pow(sin(PI*(.02+.96*u)),.5)),0x0d2b2e,CLOTH,{flat:.6})
  line(steps(48,u => { const a = (2*u-1)*1.1; return [a,slit(a)-.2,14.6] }),steps(48,u => 1.2*Math.pow(sin(PI*(.02+.96*u)),.5)),patina,STROKE,{flat:.6})
  line(steps(40,u => [1.7+u*(TAU-3.4),mix(8,2,sin(PI*u)),9]),3.4,0x6b3218,CLOTH,{flat:.5})
}

// Relay: untidy auburn hair, and stubble painted on the skin.
const rust = 0x6e2c14, auburn = 0x963f1c, ginger = 0xc2622c
const cowlick = a => hairline(a)-7*smooth(1,.2,abs(a))
function mop({shell, cord, head}) {
  const random = rng(90121)
  shell(cowlick,top,(a,e,v) => 1+13*smooth(0,.25,v)+2*sin(9*a+4*v),(a,e,v) => blend(rust,auburn,.5+.5*sin(17*a+5*v)),COIL)
  for (let k = 0; k < 330; k++) {
    const a = (random()*2-1)*PI, low = cowlick(a), e = low+2+(86-low)*Math.pow(random(),.75)
    const root = at(a,e*deg), p = head.surface(root,9)
    // Swept forward and to one side, each tuft with a mind of its own.
    const sweep = V(.55+.9*(random()-.5),-.25+.5*random(),.5+.9*(random()-.5))
    sweep.addScaledVector(root,-sweep.dot(root)).normalize()
    const long = (30+30*random())*(.45+.55*smooth(-10,40,e)), up = 10+16*random()*smooth(0,50,e)
    const points = steps(6,u => head.clear(p.clone().addScaledVector(sweep,long*u).addScaledVector(root,up*sin(PI*.75*u)),4))
    cord(points,steps(6,u => (4+3*(k%3)/2)*(1-u**1.6)+.2),'head',blend(random() < .4 ? rust : auburn,ginger,.6*random()),COIL,
      {n:4,flat:.5,extra:(q,v) => [.6*v*v,.25+.4*sin(PI*v)]})
  }
}
const fair = 0xe0a07c
const beard = p => {
  const jaw = smooth(1566,1540,p.y)*smooth(1488,1506,p.y)*smooth(-5,30,p.z)
  return blend(fair,0x9c6048,.55*jaw)
}
// His mask: canvas in stitched panels, with round goggles over the eyes.
const canvas = 0xb58a4e, hemp = 0x8c6636, ochre = 0xc98a1e, slate = 0x39444f
const neckline = curve([[0,-52],[.8,-50],[1.6,-46],[PI,-44]])
function sack(t) {
  const {shell, line, head, panel, put} = t
  shell(neckline,top,(a,e,v) => 5+.7*sin(7*a+6*v)*smooth(1,.6,v),(a,e) => abs(a) < .62 ? blend(canvas,hemp,.4+.2*sin(e*.3)) : e < -8 ? blend(ochre,hemp,.35) : blend(canvas,hemp,.75+.2*sin(5*a)),CLOTH,{rows:30})
  const seam = path => {
    line(path,.9,slate)
    for (let i = 1; i < path.length-1; i += 2) {
      const [a,e,l] = path[i], [b,f] = path[i+1]
      const d = Math.hypot(b-a,(f-e)*deg)||1, s = .035/d
      line([[a+(f-e)*deg*s,e-(b-a)/deg*s,l+.7],[a-(f-e)*deg*s,e+(b-a)/deg*s,l+.7]],1,0x8a4326,CLOTH,{n:4})
    }
  }
  seam(steps(44,u => [0,mix(20,88,u),6]))
  seam(steps(40,u => [PI,mix(-40,88,u),6]))
  // The panels meet down each cheek and along the jaw to the ear.
  for (const s of [-1,1]) {
    seam(steps(50,u => [s*.62,mix(-48,80,u),6]))
    seam(steps(30,u => [s*mix(.66,2.6,u),-8,6]))
  }
  goggles(t,0)
}
// Round goggles: over the eyes (raise 0) or pushed up on the brow.
function goggles({head, line, panel, put}, raise) {
  const strap = a => mix(raise ? 38 : -4,raise ? 20 : 4,smooth(.7,2.4,abs(a)))
  const lift = raise ? 20 : 8
  line(steps(80,u => { const a = (2*u-1)*PI; return [a,strap(a),lift] }),5,0x46525e,CLOTH,{flat:.35})
  for (const s of [-1,1]) {
    const mid = raise ? head.surface(at(s*.33,40*deg),25) : V(s*32,1614,131)
    const out = raise ? at(s*.33,34*deg) : V(s*.26,0,1).normalize()
    const right = V(0,1,0).cross(out).normalize(), up = out.clone().cross(right)
    const rings = [[27,-22,slate],[27,0,slate],[26,5,0x707c86],[22,6,0x707c86],[21,2,slate],[20,2.5,0xf2a62c],[12,5,0xffc85a],[.1,6,0xffe09a]]
    panel(28,rings.length-1,(u,v,i,j) => {
      const [r,h,c] = rings[j], a = u*TAU
      return put(mid.clone().addScaledVector(right,r*cos(a)).addScaledVector(up,r*sin(a)).addScaledVector(out,h),'head',
        c,j < 5 ? METAL : STROKE,[u,v],[0,.3])
    },{closed:true})
  }
  const y = raise ? 40 : -4
  line(steps(6,u => [mix(-.1,.1,u),y,raise ? 29 : 13]),3.4,slate,METAL)
}

// Static: short locs, and headphones made from an old radio set.
const coal = 0x17110f, cocoa = 0x33211a, violet = 0x5a3fb0, mint = 0x7dffc8
function locs({shell, cord, head}) {
  const random = rng(5150)
  shell(hairline,top,(a,e,v) => 1+4*smooth(0,.1,v),coal,COIL)
  const count = 120
  for (let k = 0; k < count; k++) {
    const e = Math.asin(1-(k+.5)/count*1.32), a = Math.atan2(sin(k*2.39996),cos(k*2.39996))
    if (e/deg < hairline(a)+4) continue
    const d = at(a,e), p = head.surface(d,3)
    const out = V(d.x,.15,d.z+.05).normalize(), long = 40+16*random(), turn = random()*TAU
    const points = steps(9,u => head.clear(p.clone().addScaledVector(d,16*sin(PI*.6*u)).addScaledVector(out,long*.62*u)
      .add(V(3*sin(5*u+turn),-long*.95*u*u,3*cos(4*u+turn))),6))
    // Clear of the eyes: those at the brow swing out to the side.
    for (const q of points) if (q.z > 70 && q.y < 1672) q.y = 1672+.15*(q.y-1672)
    const tip = k%9 === 0
    cord(points,steps(9,(u,i) => (5.4+(i%2 ? .5 : -.3))*(u > .95 ? .5 : 1)),'head',
      (q,v) => tip && v > .72 ? mint : blend(coal,cocoa,.35+.5*v),COIL,{n:7,extra:(q,v) => [.55*v*v,.4]})
  }
}
function headphones({head, cord, panel, put}) {
  const band = steps(40,u => { const a = mix(-8,188,u)*deg; return V(107*cos(a),1624+118*sin(a),-6) })
  cord(band,7,'head',violet,CLOTH,{n:8,flat:.45,axis:V(0,0,1)})
  cord(band.map(p => p.clone().add(V(p.x*.045,(p.y-1624)*.04,0))),2,'head',mint,STROKE,{n:5})
  for (const s of [-1,1]) {
    const rings = [[26,-14,0x1d1830],[33,-12,0x1d1830],[34,-2,0x2b2347],[32,6,violet],[27,11,violet],[25,11,mint],[21,12,mint],[20,10,0x1d1830],[7,12,0x1d1830],[.1,13,mint]]
    panel(28,rings.length-1,(u,v,i,j) => {
      const [r,h,c] = rings[j], a = u*TAU
      return put(V(s*(100+h),1608+r*1.12*sin(a),-4+r*cos(a)),'head',c,c === mint ? STROKE : CLOTH,[u,v],[0,.3])
    },{closed:true,reverse:s > 0})
  }
  // A stub of an aerial.
  cord([V(112,1640,-14),V(122,1700,-22),V(130,1756,-28)],[2,1.4,1],'head',0xaab4c4,METAL,{n:5})
}
// The wrap: matte cloth wound over the face, a signal running across it.
function wrap(t) {
  const {shell, line} = t
  const high = curve([[0,30],[.8,25],[1.3,10],[1.8,6],[PI,-4]])
  shell(neckline,high,(a,e,v) => 5.5+1.1*Math.pow(abs(sin(v*PI*6+a*.7)),.4),(a,e,v) => blend(0x2a2146,0x46358a,Math.pow(abs(sin(v*PI*6+a*.7)),.7)),CLOTH,{rows:42})
  line(steps(72,u => { const a = (2*u-1)*PI; return [a,high(a),6] }),2.2,0x1d1830)
  const wave = a => {
    const near = Math.exp(-(((abs(a)-.34)/.2)**2))
    return -3+near*11*sin(abs(a)*30+.6)
  }
  for (const [w,c,l,k] of [[3.6,0x120d22,8.4,CLOTH],[1.8,mint,10.4,STROKE]])
    line(steps(150,u => { const a = (2*u-1)*1.35; return [a,wave(a),l] }),w,c,k,{n:5})
}

// Marks sewn on the jacket: `front(angle, height, lift)` is its surface
// round the body, `sleeve` the same down an arm (tailor.js).
const strip = (braid, n, path, half, colour, lift, kind = JACKET) =>
  braid(n,(u,v) => { const [a,h,da = 0,dh = 1] = path(v); return [a+u*half*da/190,h+u*half*dh,lift] },colour,kind)
const vesperTrim = {
  body(braid) {
    for (const s of [-1,1]) for (const [w,c,l] of [[7,0x5a2a16,2.4],[4.2,copper,3.4]]) {
      strip(braid,60,v => [s*mix(.35,2.5,v),mix(1330,960,v)+42*sin(PI*v),.8,.8],w,c,l)
      strip(braid,40,v => [s*mix(1.1,2.7,v),mix(1120,1330,v)-20*sin(PI*v),.6,.8],w*.7,c,l)
    }
  },
  arm(braid, side) { for (const [w,c,l] of [[6,0x5a2a16,2],[3.6,copper,3]]) strip(braid,70,v => [side*(-1.2+v*4.4),mix(60,450,v),.5,.9],w,c,l) }
}
const shine = 0xe9eef2
const relayTrim = {
  body(braid) {
    for (const [w,c,l] of [[17,slate,2.6],[8,shine,3.8]]) {
      for (const s of [-1,1]) strip(braid,60,v => [s*mix(.1,PI,v),1085,0,1],w,c,l)
      strip(braid,60,v => [mix(-.75,.95,v),mix(1385,1010,v),1,.7],w*.9,c,l+1.4)
    }
  },
  arm(braid) { for (const [w,c,l] of [[15,slate,2.2],[7,shine,3.4]]) for (const h of [150,400]) strip(braid,44,v => [mix(-PI,PI,v),h,0,1],w,c,l) }
}
const pulse = (v, n) => { const x = v*n%1; return x < .5 ? 26*sin(x*4*PI)*sin(x*TAU) : 0 }
const staticTrim = {
  body(braid) {
    for (const [w,c,l] of [[6,0x1d1830,2.6],[3,mint,3.8]]) for (const s of [-1,1]) {
      strip(braid,180,v => [s*mix(.1,PI,v),1190+1.7*pulse(v,5)*(s > 0 ? 1 : -1),0,1],w,c,l)
      strip(braid,120,v => [s*mix(.1,PI,v),985+.8*pulse(v,8),0,1],w*.7,c,l)
    }
  },
  arm(braid) { for (const [w,c,l] of [[5,0x1d1830,2.2],[2.6,mint,3.4]]) for (const h of [120,350]) strip(braid,120,v => [mix(-PI,PI,v),h+.7*pulse(v,4),0,1],w,c,l) }
}

const style = (...pieces) => (table, sculpt = face) => { const t = fitting(table,sculpt); for (const piece of pieces) piece(t) }
const vesperLook = {face:fine, skin:0xc98260, portrait:bright, height:1, accent:0xe08a4a, trim:vesperTrim}
const relayLook = {face, skin:fair, shade:beard, portrait:calm, height:1.035, accent:0xe9eef2, trim:relayTrim}
const staticLook = {face, skin:0x74452f, portrait:even, height:.96, accent:mint, trim:staticTrim}

export const heroes = {
  vesper:{...vesperLook, hair:t => style(crown)(t,fine)},
  vespermasked:{...vesperLook, hair:t => style(crown,visor)(t,fine)},
  relay:{...relayLook, hair:style(mop,t => goggles(t,1))},
  relaymasked:{...relayLook, hair:style(sack)},
  static:{...staticLook, hair:style(locs,headphones)},
  staticmasked:{...staticLook, hair:style(locs,wrap,headphones)}
}
