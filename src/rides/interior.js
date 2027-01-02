// What the insides look like: a railway coach, a city bus, a lift and the
// front of a car, each drawn when someone first gets in. In metres from the
// floor's middle; the front of a bus or a car is towards -Z.
import { Batch } from '../world/batch.js'

const p = (color,glow = 0)=>({kind:'paint',color,glow}), iron = color=>({kind:'iron',color}), zinc = color=>({kind:'zinc',color})
const cloth = color=>({kind:'cloth',color}), light = (color,glow)=>({kind:'light',color,glow})
const wall = p(0xe9dcc4,.1), ceil = p(0xf3e9d6,.16), teal = p(0x2f6f73,.06), navy = p(0x25304f,.04), dark = iron(0x23243a), chrome = zinc(0xd8d3cc), brass = zinc(0xc8884f)
const lamp = light(0xfff0cf,1.15), amber = light(0xffb04a,1.2), rubber = iron(0x34364a)
const signs = [-1,1]

function seat(b,x,z,w,yaw,color) {
  b.push(x,0,z,yaw)
  b.box(0,.2,.02,w,.36,.36,dark)
  b.box(0,.42,0,w,.09,.46,cloth(color))
  b.box(0,.72,-.21,w,.56,.08,cloth(color))
  b.box(0,1.01,-.21,w,.04,.1,chrome)
  b.pop()
}
const pole = (b,x,z,top)=>{ b.rod([x,0,z],[x,top,z],.02,chrome,8); b.box(x,.01,z,.1,.02,.1,dark) }
function strap(b,x,z,y) { b.rod([x,y,z],[x,y-.18,z],.008,dark,5); b.box(x,y-.24,z,.02,.12,.12,brass) }

// Seats run along both sides between the doors.
// The doors are where the coach's own are outside (rail/paint.js).
export const coach = {x0:-8.5,x1:8.5,z0:-1.38,z1:1.38,top:2.36,
  seats:[-4.6,0,4.6].flatMap(x=>signs.flatMap(s=>[0,1,2,3].map(i=>({x:x-.92+i*.615,z:s*1.14})))),
  block:[-4.6,0,4.6].flatMap(x=>signs.map(s=>[x-1.25,s > 0 ? .86 : -1.38,x+1.25,s > 0 ? 1.38 : -.86])),
  riders:[[-5.52,-1,0,'sit'],[-4.29,1,0,'sit'],[-.92,1,0,'sit'],[.31,-1,0,'sit'],[4.91,1,0,'sit'],[3.68,-1,0,'sit'],[5.52,1,0,'sit'],[8,-.8,0,'wait'],[-8,.8,1,'wait']]}
function drawCoach(b,glass) {
  const {x0,x1,z1,top} = coach, w = x1-x0
  b.box(0,-.02,0,w,.04,2.8,iron(0x57505f))
  for (let i = -16; i <= 16; i++) b.box(i*.52,.003,0,.025,.006,.9,brass)
  b.box(0,top+.02,0,w,.04,2.8,ceil)
  b.box(0,top-.03,0,w,.05,.34,lamp)
  for (const s of signs) {
    const z = s*z1
    b.box(0,top-.12,s*1.2,w,.26,.3,wall)
    b.box(0,top-.27,s*1.06,w,.035,.05,chrome)
    b.rod([x0,1.92,s*.72],[x1,1.92,s*.72],.018,chrome,7)
    for (let x = -8; x <= 8; x += .8) strap(b,x,s*.72,1.92)
    // Under the windows, over them, and the posts that part them.
    b.box(0,.22,z+s*.02,w,.44,.05,teal)
    b.box(0,1.98,z+s*.02,w,.22,.05,wall)
    for (const x of [-4.6,0,4.6]) {
      b.box(x,.66,z+s*.02,2.7,.46,.05,wall)
      for (const e of signs) b.box(x+e*1.3,1.3,z,.16,1.3,.09,wall)
      b.box(x,.9,z-s*.01,2.5,.04,.07,chrome)
      for (let i = 0; i < 4; i++) seat(b,x-.92+i*.615,s*1.14,.56,s > 0 ? Math.PI : 0,i%2 ? 0xd9652f : 0xe9a23b)
      for (const e of signs) { b.rod([x+e*1.28,.1,s*.86],[x+e*1.28,1.92,s*.86],.02,chrome,7); b.box(x+e*1.28,.62,s*1.12,.04,.5,.5,teal) }
      // Cards over the windows: stripes and a sun, no words.
      for (let i = 0; i < 3; i++) { const u = x-.8+i*.8; b.box(u,1.985,z-s*.02,.7,.17,.012,p([0xf2b84b,0x3b8f8c,0xc94f3d][i],.2)); b.box(u+.16,1.985,z-s*.03,.1,.1,.01,p(0xfff0cf,.3)) }
    }
    for (const x of [-6.9,-2.3,2.3,6.9]) for (const e of signs) {
      b.box(x+e*.88,1,z-s*.01,.14,2,.07,wall)
      b.box(x,2.0,z-s*.05,.5,.07,.02,amber)
      // The ticket reader, on a post by each door.
      if (e > 0) { b.rod([x+.98,0,s*.74],[x+.98,1.02,s*.74],.022,chrome,7); b.box(x+.98,1.08,s*.74,.15,.14,.13,amber); b.box(x+.98,1.08,s*.74-s*.07,.09,.07,.01,dark) }
    }
    b.box(s*8.1,.9,z+.0,.8,1.8,.05,wall)
  }
  for (const x of [-6.9,-2.3,2.3,6.9]) pole(b,x-.95,.0,top)
  for (const s of signs) {
    const x = s*8.5
    b.box(x,top/2,0,.06,top,2.8,wall)
    b.box(x-s*.04,1,0,.04,2,.86,teal)
    b.box(x-s*.065,1.35,0,.02,.8,.5,dark)
    glass.box(x-s*.08,1.35,0,.01,.76,.46,{kind:'glass',color:0x6886a1,glow:.17})
    b.box(x-s*.08,.98,.34,.03,.05,.14,brass)
    b.box(x-s*.05,2.15,0,.03,.16,1.1,navy)
    b.box(x-s*.07,2.15,0,.01,.06,.8,amber)
  }
}

export const bus = {x0:-1.06,x1:1.06,z0:-4.95,z1:4.95,top:2.12,
  block:[[-1.06,-4.95,.1,-3.5],[-1.06,-3.2,-.3,-2.6],...[-1.9,-.9,1.1,2.1,3.1].flatMap(z=>[[-1.06,z-.3,-.3,z+.3],...z === 1.1 ? [] : [[.3,z-.3,1.06,z+.3]]]),[-1.06,4.3,1.06,4.95]],
  riders:[[-.52,-4.05,2,'sit'],[-.7,-.88,2,'sit'],[.7,-1.88,2,'sit'],[.7,2.12,2,'sit'],[-.7,3.12,2,'sit'],[.3,4.6,2,'sit'],[.5,.6,3,'wait']]}
function drawBus(b) {
  const {x1,z0,z1,top} = bus, d = z1-z0
  b.box(0,-.03,0,2.2,.06,d,iron(0x4a4a5c)); b.box(0,.004,0,.5,.008,d-.6,iron(0x605c70))
  b.box(0,top+.02,0,2.2,.04,d,ceil)
  for (const s of signs) {
    b.box(s*.5,top-.03,0,.16,.05,d-.8,lamp)
    // The kerb side leaves room for the door, down a step to the street.
    const from = s > 0 ? -3.82 : z0, long = z1-from, mid = (z1+from)/2
    b.box(s*x1,.36,mid,.05,.78,long,navy); b.box(s*(x1-.03),.74,mid,.05,.04,long,chrome)
    b.box(s*x1,top-.17,mid,.06,.34,long,wall)
    for (let i = 0; i < 6; i++) b.box(s*(x1-.035),top-.17,-3.6+i*1.45,.012,.22,1.1,p([0xf2b84b,0x3b8f8c,0xc94f3d][i%3],.2))
    for (let z = z0; z <= z1+.01; z += 1.65) b.box(s*x1,1.26,z,.07,1.06,.09,dark)
    b.rod([s*.42,1.86,z0+1.6],[s*.42,1.86,z1-.5],.017,brass,7)
    for (let z = -2.8; z < 4; z += .9) strap(b,s*.42,z,1.86)
  }
  for (const z of [-2.9,-1.9,-.9,1.1,2.1,3.1]) for (const s of signs) if ((z !== 1.1 || s < 0) && (z !== -2.9 || s < 0))
    for (const e of signs) seat(b,s*(.69+e*.19),z+.02,.36,Math.PI,e > 0 ? 0x3f7d86 : 0x356b78)
  for (let i = 0; i < 5; i++) seat(b,-.84+i*.42,4.62,.4,Math.PI,0x3f7d86)
  for (const [x,z] of [[.3,-3.1],[-.25,.2],[.25,.2],[.25,2.6]]) pole(b,x,z,top)
  b.box(x1+.02,-.2,-4.34,.3,.05,.98,iron(0x605c70)); b.box(x1-.1,-.02,-4.34,.05,.05,.98,amber)
  for (const z of [-4.86,-3.82]) b.box(x1+.04,.85,z,.14,2.3,.05,dark)
  b.box(x1+.04,2.0,-4.34,.14,.05,1,dark); b.box(x1-.12,2.06,-4.34,.1,.03,.9,lamp)
  // The front: the driver's corner, the wheel, and the windscreen's frame.
  b.box(0,.42,z0+.1,2.1,.84,.36,dark); b.box(-.5,.88,z0+.34,1,.1,.24,rubber)
  for (let i = 0; i < 5; i++) b.box(-.84+i*.16,.95,z0+.34,.07,.02,.06,i%2 ? amber : light(0x7fe0cc,1))
  ring(b,-.52,.98,-4.42,.23,.55)
  b.box(0,1.99,z0,2.2,.26,.08,dark); b.box(0,1.99,z0+.05,1,.14,.02,amber)
  for (const x of [-1.03,0,1.03]) b.box(x,1.36,z0,x ? .09 : .05,1.04,.08,dark)
  b.box(-.5,.6,-3.5,1.1,1.2,.04,teal); b.box(-.5,1.22,-3.5,1.1,.04,.06,chrome)
  seat(b,-.52,-4.05,.5,Math.PI,0x8a3f3a)
  b.box(.3,.5,-3.62,.18,1,.18,chrome); b.box(.3,1.02,-3.62,.2,.05,.2,amber)
  b.box(0,1.06,z1,2.2,2.12,.06,wall); b.box(0,1.42,z1-.04,1.7,.56,.02,dark)
}

function ring(b,x,y,z,r,tilt) {
  const at = a=>[x+r*Math.cos(a),y+r*Math.sin(a)*Math.cos(tilt),z-r*Math.sin(a)*Math.sin(tilt)]
  for (let i = 0; i < 18; i++) b.rod(at(i*Math.PI/9),at((i+1)*Math.PI/9),.017,rubber,6)
  for (const a of [Math.PI*1.5,.35,Math.PI-.35]) b.rod([x,y,z],at(a),.014,dark,5)
  b.sphere(x,y,z,.05,.05,.03,dark,8,5)
}

export const lift = {x0:-1.3,x1:1.3,z0:-1.3,z1:1.3,top:2.5,block:[],riders:[]}
function drawLift(b) {
  const r = 1.34
  b.box(0,-.03,0,2.72,.06,2.72,dark)
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) b.box(-1.1+i*.44,.004,-1.1+j*.44,.43,.008,.43,{kind:'stone',color:(i+j)%2 ? 0xe2cda4 : 0x6a3b3a})
  b.box(0,2.53,0,2.72,.06,2.72,ceil)
  for (const x of [-.6,.6]) for (const z of [-.6,.6]) b.rod([x,2.47,z],[x,2.51,z],.16,lamp,14)
  for (let i = 0; i < 4; i++) {
    b.push(0,0,0,i*Math.PI/2)
    b.box(0,1.25,-r,2.72,2.5,.05,i ? {kind:'wood',color:0x8a4f34} : chrome)
    b.box(0,.1,-r+.04,2.7,.2,.05,brass); b.box(0,2.36,-r+.04,2.7,.1,.05,brass)
    if (i) {
      for (const x of [-.82,0,.82]) { b.box(x,1.52,-r+.035,.7,1.36,.03,{kind:'wood',color:0xa9663f}); b.box(x,.54,-r+.035,.7,.46,.03,{kind:'wood',color:0xa9663f}) }
      b.rod([-1.1,.92,-r+.1],[1.1,.92,-r+.1],.024,brass,8)
    } else {
      // The doors, and the strip beside them that the light climbs.
      for (const s of signs) { b.box(s*.42,1.06,-r+.045,.8,2.12,.04,zinc(0xbdb4ac)); b.box(s*.42,1.3,-r+.07,.5,1.1,.02,brass); b.box(s*.42,1.3,-r+.083,.44,1.04,.01,teal) }
      b.box(0,1.06,-r+.07,.02,2.12,.02,dark)
      b.box(1.06,1.3,-r+.05,.24,1.5,.03,dark)
      for (let k = 0; k < 9; k++) b.box(1.06,.62+k*.17,-r+.07,.1,.015,.01,brass)
    }
    b.pop()
  }
}

// From the seat of a car: the bonnet, the dash, the pillars and the roof.
// y here is up from the road.
// `cab`: a taxi with a passenger in the back, its rear door drawn apart
// (door.js) and the seats a little further forward behind it.
function drawCar(b,paint,cab) {
  const body = p(paint,.05), lining = p(0x45405a,.05), hide = cloth(0x7a4a38)
  b.box(0,.84,-1.62,1.62,.16,1.3,body); b.box(0,.93,-1.55,.9,.03,1.1,body)
  for (const s of signs) { b.box(s*.74,.86,-1.62,.18,.2,1.34,body); b.box(s*.98,.98,-.62,.16,.13,.1,body); b.box(s*.98,.98,-.565,.12,.09,.01,zinc(0xbfd0d8)) }
  b.box(0,.72,-.82,1.66,.36,.34,lining); b.box(0,.92,-.86,1.6,.06,.3,rubber)
  b.box(-.38,.94,-.72,.46,.12,.12,rubber)
  for (const s of signs) { b.rod([-.38+s*.1,.95,-.655],[-.38+s*.1,.95,-.65],.045,light(0xffd9a0,.9),12); b.rod([-.38+s*.1,.95,-.652],[-.38+s*.1,.95,-.648],.037,dark,12) }
  b.box(.06,.78,-.645,.26,.16,.02,light(0x59b9b0,.7)); b.box(.06,.64,-.645,.26,.05,.02,chrome)
  for (const x of [-.66,.3,.66]) b.box(x,.84,-.645,.18,.07,.02,dark)
  b.box(.05,.42,-.1,.24,.36,1.1,lining)
  // Vents, knobs, a phone on its holder with the map, cups, the gear lever
  // and the glove box; lit buttons by the wheel.
  for (const x of [-.72,-.14,.26,.72]) for (let i = 0; i < 3; i++) b.box(x,.862-i*.018,-.642,.15,.006,.012,chrome)
  for (const x of [-.02,.06,.14]) { b.rod([x,.56,-.652],[x,.56,-.625],.018,chrome,10); b.rod([x,.56,-.627],[x,.56,-.622],.006,light(0xffd9a0,1),6) }
  b.box(.24,1.02,-.66,.085,.15,.01,rubber); b.box(.24,1.02,-.653,.074,.135,.004,light(0x2f5f8c,.9)); b.beam([.215,.97,-.65],[.25,1.07,-.65],.008,.002,light(0xffb04a,1.3)); b.rod([.24,.95,-.67],[.24,.9,-.7],.008,dark,6)
  for (const z of [.05,.17]) b.rod([.05,.6,z],[.05,.7,z],.04,z > .1 ? {kind:'paint',color:0xf2683b,glow:.1} : {kind:'paint',color:0xefe2c8,glow:.1},12,.034)
  b.rod([.05,.6,-.2],[.05,.75,-.22],.012,chrome,8); b.sphere(.05,.77,-.222,.03,.03,.03,rubber,8,6)
  b.box(.62,.7,-.645,.36,.13,.012,rubber); b.box(.62,.745,-.636,.08,.014,.012,chrome)
  for (let i = 0; i < 4; i++) b.box(-.62+i*.035,.78,-.643,.022,.016,.01,light([0xff6a4a,0x6fe0a0,0x6fb2ff,0xffd060][i],1))
  for (const s of signs) {
    b.beam([s*.8,.93,-.98],[s*.62,1.4,-.34],.06,.05,lining)
    for (const [z,d] of cab && s > 0 ? [[-.41,1.06],[1.2,.36]] : [[.2,2.3]]) { b.box(s*.84,.62,z,.08,.56,d,lining); b.box(s*.82,.92,z,.09,.05,d,hide) }
    b.box(s*.79,.74,-.2,.05,.05,.3,chrome)
    b.beam([s*.84,.93,cab ? .08 : .34],[s*.68,1.4,cab ? .08 : .34],.05,.1,lining)
    b.beam([s*.8,.93,1.42],[s*.62,1.4,1.02],.07,.07,lining)
    b.box(s*.64,1.4,.34,.07,.05,1.4,lining)
    for (const [z,y] of cab ? [[-.06,.44],[.82,.28]] : [[.32,.44],[1.12,.44]]) {
      b.box(s*.4,y,z-.05,.52,.16,.5,hide); b.beam([s*.4,y+.04,z+.2],[s*.4,y+.56,z+.36],.5,.12,hide,[0,0,1]); b.box(s*.4,y+.68,z+.4,.26,.16,.09,hide)
    }
  }
  // Sun visors, belts, stitched seats, speakers, mats, pedals, a dashboard
  // trim of wood and, on the back seat, the shopping.
  for (const s of signs) {
    b.beam([s*.36,1.385,-.36],[s*.36,1.37,-.2],.4,.018,hide,[0,1,0]); b.box(s*.36,1.362,-.24,.1,.006,.05,chrome)
    b.beam([s*.66,1.3,cab ? .1 : .4],[s*.2,.56,cab ? 0 : .34],.045,.008,dark,[0,0,1]); b.box(s*.17,.53,cab ? 0 : .3,.05,.09,.05,p(0xc9432f,.15))
    for (const x of [-.14,0,.14]) b.beam([s*.4+x,cab ? .62 : .62,cab ? .01 : .385],[s*.4+x,1,cab ? .1 : .475],.008,.008,p(0xe9c49a,.1))
    if (!cab || s < 0) { b.rod([s*.79,.56,-.42],[s*.765,.56,-.42],.085,rubber,14); b.rod([s*.766,.56,-.42],[s*.76,.56,-.42],.06,chrome,12) }
    b.box(s*.4,.325,-.3,.5,.012,.62,cloth(0x3f6f78)); for (let i = 0; i < 4; i++) b.box(s*.4,.334,-.5+i*.13,.42,.006,.02,cloth(0xe2c9a0))
  }
  b.box(0,.845,-.64,1.5,.02,.012,{kind:'wood',color:0xa9663f})
  for (const x of [-.5,-.36,-.26]) b.beam([x,.36,-.66],[x,.48,-.72],.07,.02,chrome)
  if (!cab) { b.box(.4,.66,1.08,.26,.3,.18,{kind:'paper',color:0xc99a62}); b.rod([.34,.8,1.08],[.3,.98,1.08],.03,p(0xd9964c),8); b.rod([.46,.8,1.06],[.5,.92,1.04],.05,{kind:'leaf',color:0x5f9a4a},7,.02) }
  if (cab) { b.box(0,1.4,.55,.3,.02,.14,light(0xffe2b0,1.2)); b.box(0,.34,.5,1.5,.03,.5,cloth(0x3a3444)) }
  b.box(0,1.43,.34,1.34,.035,1.42,p(0xb9a995,.08)); b.box(0,1.39,-.36,1.3,.05,.08,lining)
  b.box(0,1.33,-.36,.24,.07,.03,rubber); b.box(0,1.33,-.343,.21,.05,.005,zinc(0xbfd0d8))
  b.box(0,.3,.3,1.6,.04,2.4,dark); b.box(0,.9,1.55,1.5,.05,.4,lining)
}
// How each make differs: how much taller and wider, and where it sits.
export const makes = {sedan:{},wagon:{},taxi:{},van:{tall:1.32,wide:1.1,back:-.55},truck:{tall:1.5,wide:1.14,back:-1.5},bus:{tall:1.5,wide:1.14,back:-3}}

const drawn = new Map()
// A mesh, kept once made, except a car's, which is in its own paint.
export function interior(ctx,kind,paint) {
  const key = kind+(paint ?? '')
  if (drawn.has(key)) return drawn.get(key)
  const b = new Batch(), glass = new Batch(), settings = {dynamic:true,shadow:false}
  if (kind === 'train') drawCoach(b,glass); else if (kind === 'bus') drawBus(b); else if (kind === 'lift') drawLift(b); else drawCar(b,paint,kind === 'cab')
  const mesh = b.build(ctx,{...settings,name:'Inside · '+kind},true)
  if (kind === 'train') glass.build(ctx,{...settings,name:'Inside · panes',parent:mesh},true)
  // The sliding leaves, a pair of sets to either side; only the platform's move.
  if (kind === 'train') {
    const sets = signs.flatMap(s=>signs.map(e=>{
      const l = new Batch()
      for (const x of [-6.9,-2.3,2.3,6.9]) {
        const u = x+e*.38, z = s*1.36
        l.box(u,.5,z,.74,1,.04,chrome); l.box(u,1.86,z,.74,.16,.04,chrome)
        for (const k of signs) l.box(u+k*.32,1.4,z,.1,.9,.04,chrome)
        l.box(x+e*.02,.95,z-s*.02,.03,1.9,.03,rubber)
      }
      return {s,e,mesh:l.build(ctx,{...settings,name:'Inside · doors',parent:mesh},true)}
    }))
    mesh.doors = (side,open) => { for (const k of sets) k.mesh.position.x = k.s === side ? k.e*.7*open : 0 }
  }
  if (kind === 'car' || kind === 'cab') { const w = new Batch(); ring(w,0,0,0,.18,.35); mesh.wheel = w.build(ctx,{...settings,name:'Inside · wheel',parent:mesh},true); mesh.wheel.position.set(-.38,.92,-.5) }
  // What moves on the dashboard: the needles, and a little star on a string.
  if (kind === 'car') {
    const hand = color => { const w = new Batch(); w.box(0,.016,0,.005,.034,.003,light(color,1.3)); return w.build(ctx,{...settings,name:'Inside · needle',parent:mesh},true) }
    const quick = hand(0xff5a3c), turns = hand(0xffb04a), w = new Batch()
    w.rod([0,0,0],[0,-.1,0],.0022,rubber,4); for (let i = 0; i < 5; i++) { const a = i*Math.PI*.4; w.box(Math.sin(a)*.014,-.118+Math.cos(a)*.014,0,.014,.014,.008,light(0x59d0c4,.7)) }
    const star = w.build(ctx,{...settings,name:'Inside · star',parent:mesh},true)
    quick.position.set(-.48,.95,-.645); turns.position.set(-.28,.95,-.645); star.position.set(0,1.3,-.35)
    let sway = 0
    mesh.dials = (car,t) => {
      const v = Math.abs(car?.speed ?? 0)
      quick.rotation.z = 2.1-4.2*Math.min(1,v/96); turns.rotation.z = 2.1-4.2*(.18+.8*((v/15)%1)*Math.min(1,v/6))
      sway += ((car?.steer ?? 0)*Math.min(1,v/20)*.7-sway)*.12
      star.rotation.z = sway+.05*Math.sin(t*3.1); star.rotation.x = .04*Math.sin(t*2.3)
    }
  }
  if (kind === 'lift') { const w = new Batch(); w.box(0,0,0,.14,.05,.02,amber); mesh.light = w.build(ctx,{...settings,name:'Inside · floor light',parent:mesh},true); mesh.light.position.set(1.06,.62,-1.25) }
  mesh.frustumCulled = false; mesh.visible = false
  mesh.traverse(o=>{ o.userData.noReflect = true; o.frustumCulled = false })
  // Keep a few paints, not every one ever driven.
  if (kind === 'car' || kind === 'cab') for (const [k,m] of drawn) if (k.startsWith('ca') && drawn.size > 8) { m.parent?.remove(m); m.traverse(o=>o.geometry?.dispose()); drawn.delete(k); break }
  drawn.set(key,mesh)
  return mesh
}
